const { PrismaClient } = require('@prisma/client');
const bcrypt = require('bcryptjs');

const prisma = new PrismaClient();

async function seed() {
  const hash = await bcrypt.hash('admin123', 12);
  await prisma.user.create({ 
    data: { username: 'admin', passwordHash: hash, role: 'ADMIN' } 
  });
  console.log('User admin created with password: admin123');
  await prisma.$disconnect();
}

seed().catch(console.error);
