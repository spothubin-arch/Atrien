import { interests } from './enquiries.js';

function validate(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input) || input.website) return;
  const fields = { id:36, name:120, email:254, company:160, interest:150, message:4000 };
  const data = {};
  for (const [field, limit] of Object.entries(fields)) {
    const value = input[field] ?? '';
    if (typeof value !== 'string' || value.length > limit || value.includes('\0')) return;
    if (field !== 'message' && /[\x00-\x1F\x7F]/.test(value)) return;
    data[field] = value.trim();
  }
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(data.id)) return;
  if (!data.name || !interests.includes(data.interest)) return;
  if (!/^[^\s@]+@[^\s@.]+(?:\.[^\s@.]+)+$/.test(data.email)) return;
  return data;
}

function reply(status) {
  const headers = { 'Cache-Control':'no-store' };
  if (status === 405) headers.Allow = 'POST';
  return Response.json({ saved:status === 201 || status === 200 }, {status, headers});
}

export async function contact(request, save) {
  if (request.method !== 'POST') return reply(405);
  const h = request.headers;
  const origin = h.get('origin');
  if ((origin && origin !== new URL(request.url).origin) || h.get('sec-fetch-site') === 'cross-site') return reply(403);
  if (h.get('content-type')?.split(';')[0].trim().toLowerCase() !== 'application/json') return reply(415);
  if (Number(h.get('content-length')) > 32768) return reply(413);
  let data;
  try {
    const body = await request.text();
    if (Buffer.byteLength(body) > 32768) return reply(413);
    data = validate(JSON.parse(body));
  } catch { return reply(400); }
  if (!data) return reply(400);
  const ip = (h.get('x-vercel-forwarded-for') || h.get('x-real-ip') || 'unknown').split(',')[0].trim();
  try {
    return reply(await save(data, ip));
  } catch {
    console.error('ATREIN enquiry write failed');
    return reply(503);
  }
}
