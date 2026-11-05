const { PrismaClient } = require('@prisma/client');
const bcrypt = require('bcryptjs');

const p = new PrismaClient();
(async () => {
  try {
    const password = process.env.ADMIN_SEED_PASSWORD;
    if (!password) {
      throw new Error(
        'ADMIN_SEED_PASSWORD is not set. Configure it in .env (see .env.example) before running this script.'
      );
    }

    await p.$connect();
    const existing = await p.user.findUnique({ where: { username: 'admin' } });
    if (existing) {
      console.log('Admin user already exists:', existing.username, existing.role);
    } else {
      const hash = await bcrypt.hash(password, 12);
      const user = await p.user.create({
        data: { username: 'admin', email: 'admin@pgncom.co.id', passwordHash: hash, role: 'ADMIN' }
      });
      console.log('Created admin user:', user.username, user.role);
    }
  } catch (e) {
    console.error('Error:', e.message);
  } finally {
    await p.$disconnect();
  }
})();
