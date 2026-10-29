const { PrismaClient } = require('@prisma/client');
const bcrypt = require('bcryptjs');

const prisma = new PrismaClient();

async function seed() {
  const password = process.env.ADMIN_SEED_PASSWORD;
  if (!password) {
    throw new Error(
      'ADMIN_SEED_PASSWORD is not set. Configure it in .env (see .env.example) before running this script.'
    );
  }

  const hash = await bcrypt.hash(password, 12);
  await prisma.user.create({
    data: { username: 'admin', passwordHash: hash, role: 'ADMIN' }
  });

  console.log('User admin created. Password is not printed.');
  await prisma.$disconnect();
}

seed().catch(console.error);
