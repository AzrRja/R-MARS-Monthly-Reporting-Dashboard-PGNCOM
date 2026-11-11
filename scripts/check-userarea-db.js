const { PrismaClient } = require('@prisma/client');
const p = new PrismaClient();

(async () => {
  console.log('=== UserArea Assignments in DB ===');
  const uas = await p.userArea.findMany({ include: { user: { select: { username: true, role: true } } } });
  uas.forEach(ua => console.log(`  ${ua.user.username} (${ua.user.role}) -> ${ua.areaCode}`));

  // Check if pic_jambi has JAMBI assignment
  const jambiUser = await p.user.findFirst({ where: { username: 'pic_jambi' } });
  if (jambiUser) {
    const jambiAreas = await p.userArea.findMany({ where: { userId: jambiUser.id } });
    console.log(`\npic_jambi (id:${jambiUser.id}) areas:`, jambiAreas.map(a => a.areaCode));
  }

  await p.$disconnect();
})();
