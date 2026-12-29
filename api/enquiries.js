import { neon } from '@neondatabase/serverless';
import { contact } from '../lib/contact.js';
import { saveQuery, values } from '../lib/enquiries.js';

export default {
  fetch(request) {
    return contact(request, async (data, ip) => {
      const url = process.env.DATABASE_URL;
      if (!url || process.env.VERCEL_ENV === 'preview') return 503;
      const sql = neon(url, { fetchOptions: { signal: AbortSignal.timeout(10000) } });
      const [row] = await sql.query(saveQuery, values(data, ip, url));
      return row.status;
    });
  }
};
