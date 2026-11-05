const http = require('http');
const BASE = 'http://localhost:3100';
let TOKEN = '';

function req(method, path, body) {
  return new Promise((resolve, reject) => {
    const url = new URL(path, BASE);
    const data = body ? JSON.stringify(body) : null;
    const opts = {
      method, hostname: url.hostname, port: url.port,
      path: url.pathname + url.search,
      headers: {
        'Content-Type': 'application/json',
        ...(TOKEN ? { Cookie: `rmars_token=${TOKEN}` } : {}),
        ...(data ? { 'Content-Length': Buffer.byteLength(data) } : {}),
      },
    };
    const r = http.request(opts, (res) => {
      if (res.headers['set-cookie']) {
        const m = res.headers['set-cookie'][0].match(/rmars_token=([^;]+)/);
        if (m) TOKEN = m[1];
      }
      let buf = '';
      res.on('data', d => buf += d);
      res.on('end', () => {
        try { resolve({ status: res.statusCode, data: JSON.parse(buf) }); }
        catch { resolve({ status: res.statusCode, data: buf }); }
      });
    });
    r.on('error', reject);
    if (data) r.write(data);
    r.end();
  });
}

(async () => {
  const adminPassword = process.env.ADMIN_SEED_PASSWORD;
  if (!adminPassword) {
    throw new Error(
      'ADMIN_SEED_PASSWORD is not set. Configure it in .env (see .env.example) before running this script.'
    );
  }

  await req('POST', '/auth/login', { username: 'admin', password: adminPassword });
  
  // Get all users
  const users = await req('GET', '/auth/users');
  console.log('Users:', users.data.length);
  users.data.forEach(u => console.log(`  ${u.id} ${u.username} ${u.role}`));
  
  // Map PIC usernames to area codes
  const picAreaMap = {
    'pic_lampung': 'LAMPUNG',
    'pic_medan': 'MEDAN',
    'pic_palembang': 'PALEMBANG',
  };
  
  // Check if there's an endpoint to assign areas, or use Prisma directly
  // For now, let's check existing endpoints
  console.log('\nChecking for area assignment endpoint...');
  
  // Try POST /auth/users/:id/areas
  const adminUser = users.data.find(u => u.username === 'admin');
  console.log('Admin ID:', adminUser?.id);
  
  // List user areas for pic_lampung
  const picLampung = users.data.find(u => u.username === 'pic_lampung');
  console.log('PIC Lampung ID:', picLampung?.id);
})();
