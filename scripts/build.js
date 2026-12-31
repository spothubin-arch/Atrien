import { mkdir, copyFile, readFile, writeFile } from 'node:fs/promises';
import { neon } from '@neondatabase/serverless';
import { schema } from '../lib/enquiries.js';

// Only ship public assets. The root api/ folder is handled separately by Vercel.
await mkdir('dist', { recursive:true });
for (const file of ['index.html','contact.js','favicon.svg','guide.css','logo.png','navigation.css',
  'navigation.js','typography.css','robots.txt','share.png','sitemap.xml',
  'googleb55fa6164f6ad082.html']) await copyFile(file, 'dist/' + file);
await mkdir('dist/fonts', { recursive:true });
for (const font of ['inter','manrope']) {
  for (const ext of ['.woff2','-LICENSE.txt']) await copyFile('fonts/'+font+ext, 'dist/fonts/'+font+ext);
}
for (const page of ['ai-engineering','api-intelligence','forward-deployed-engineering','quality-ai-assurance','services']) {
  await mkdir('dist/' + page, { recursive:true });
  await copyFile(page+'/share.png', 'dist/'+page+'/share.png');
}
await copyFile('services/directory.css', 'dist/services/directory.css');

// The sitemap is the source of public page routes, including solutions and guides.
const sitemap = await readFile('sitemap.xml', 'utf8');
const routes = [...sitemap.matchAll(/<loc>https:\/\/atrein\.com\/([a-z0-9-]+)\/<\/loc>/g)].map(match => match[1]);
for (const route of routes) {
  await mkdir('dist/' + route, {recursive:true});
  await copyFile(route + '/index.html', 'dist/' + route + '/index.html');
}

if (process.env.VERCEL_ENV === 'production') {
  const analytics = '<script defer src="/_vercel/insights/script.js"></script>';
  for (const file of ['dist/index.html', ...routes.map(route => 'dist/' + route + '/index.html')]) {
    const html = await readFile(file, 'utf8');
    await writeFile(file, html.replace('</head>', analytics + '\n</head>'));
  }

  if (!process.env.DATABASE_URL) throw new Error('Missing production Neon connection');
  const sql = neon(process.env.DATABASE_URL);
  try {
    await sql.transaction([
      sql.query("SELECT pg_advisory_xact_lock(48260475)"),
      ...schema.map(statement => sql.query(statement)),
      sql.query('SELECT submission_id,name,email,company,interest,message,status,created_at FROM atrein.enquiries LIMIT 0'),
      sql.query('SELECT bucket,attempts,expires_at FROM atrein.enquiry_limits LIMIT 0')
    ]);
    console.log('ATREIN enquiry and rate limit tables verified.');
  } catch (error) {
    console.error('ATREIN database migration failed', /^[A-Z0-9]{5}$/.test(error.code) ? error.code : 'connection or query error');
    process.exitCode = 1;
  }
}
