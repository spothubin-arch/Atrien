import { createHmac } from 'node:crypto';

export const interests = [
  "AI engineering / intelligent workflows",
  "Forward deployed engineering",
  "Quality and AI assurance",
  "ATREIN API Intelligence — API testing / API Time Machine",
  "Explore an opportunity"
];

export const schema = [
  'CREATE SCHEMA IF NOT EXISTS atrein',
  `CREATE TABLE IF NOT EXISTS atrein.enquiries (
    submission_id uuid PRIMARY KEY,
    name text NOT NULL CHECK (length(btrim(name)) BETWEEN 1 AND 120),
    email text NOT NULL CHECK (length(email) BETWEEN 3 AND 254),
    company text CHECK (length(company) <= 160),
    interest text NOT NULL CHECK (length(interest) BETWEEN 1 AND 150),
    message text CHECK (length(message) <= 4000),
    status text NOT NULL DEFAULT 'new' CHECK (status IN ('new','in_progress','closed','spam')),
    created_at timestamptz NOT NULL DEFAULT now()
  )`,
  'CREATE INDEX IF NOT EXISTS enquiries_inbox ON atrein.enquiries (status, created_at DESC)',
  `CREATE TABLE IF NOT EXISTS atrein.enquiry_limits (
    bucket text PRIMARY KEY,
    attempts integer NOT NULL CHECK (attempts BETWEEN 1 AND 8),
    expires_at timestamptz NOT NULL
  )`,
  'CREATE INDEX IF NOT EXISTS enquiry_limits_expiry ON atrein.enquiry_limits (expires_at)',
  'REVOKE ALL ON TABLE atrein.enquiries, atrein.enquiry_limits FROM PUBLIC'
];

// One atomic statement across concurrent functions. Retries use the original ID.
export const saveQuery = `
WITH expired AS (
  DELETE FROM atrein.enquiry_limits WHERE expires_at <= now()
), existing AS (
  SELECT name=$2 AND email=$3 AND company IS NOT DISTINCT FROM $4
    AND interest=$5 AND message IS NOT DISTINCT FROM $6 AS identical
  FROM atrein.enquiries WHERE submission_id=$1
), permitted AS (
  INSERT INTO atrein.enquiry_limits AS limits (bucket, attempts, expires_at)
  SELECT $7, 1, now() + interval '65 minutes' WHERE NOT EXISTS (SELECT FROM existing)
  ON CONFLICT (bucket) DO UPDATE SET attempts=limits.attempts+1
    WHERE limits.attempts < 8
  RETURNING 1
), saved AS (
  INSERT INTO atrein.enquiries (submission_id, name, email, company, interest, message)
  SELECT $1, $2, $3, $4, $5, $6 FROM permitted
  ON CONFLICT (submission_id) DO NOTHING
  RETURNING 1
)
SELECT CASE
  WHEN EXISTS (SELECT FROM saved) THEN 201
  WHEN (SELECT identical FROM existing) THEN 200
  WHEN EXISTS (SELECT FROM existing) OR EXISTS (SELECT FROM permitted) THEN 409
  ELSE 429 END AS status`;

export function values(data, ip, key) {
  // Rotate hourly. Never persist the source address or send it to Neon.
  const bucket = createHmac('sha256', key)
    .update(Math.floor(Date.now() / 3600000) + '/' + ip).digest('hex');
  return [data.id, data.name, data.email, data.company || null, data.interest, data.message || null, bucket];
}
