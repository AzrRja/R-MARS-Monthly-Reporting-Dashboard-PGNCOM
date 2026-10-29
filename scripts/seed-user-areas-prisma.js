const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

(async () => {
  const picAreaMap = {
    'pic_lampung': 'LAMPUNG',
    'pic_medan': 'MEDAN',
    'pic_palembang': 'PALEMBANG',
  };

  const adminUser = await prisma.user.findFirst({ where: { username: 'admin' } });
  if (!adminUser) { console.log('Admin not found!'); process.exit(1); }

  // Validate all target areas exist in the Area table before creating assignments
  const targetCodes = [...new Set(Object.values(picAreaMap))];
  const existingAreas = await prisma.area.findMany({ where: { code: { in: targetCodes } }, select: { code: true } });
  const existingCodes = new Set(existingAreas.map(a => a.code));
  const missing = targetCodes.filter(c => !existingCodes.has(c));
  if (missing.length > 0) {
    console.error(`ERROR: Areas not found in database: ${missing.join(', ')}`);
    console.error('Run scripts/seed-areas.js first to create these areas.');
    await prisma.$disconnect();
    process.exit(1);
  }

  for (const [username, areaCode] of Object.entries(picAreaMap)) {
    const user = await prisma.user.findFirst({ where: { username } });
    if (!user) { console.log(`User ${username} not found, skipping`); continue; }

    // Upsert to avoid duplicates
    const ua = await prisma.userArea.upsert({
      where: { userId_areaCode: { userId: user.id, areaCode } },
      create: { userId: user.id, areaCode, grantedBy: adminUser.id },
      update: {},
    });
    console.log(`✓ ${username} → ${areaCode} (${ua.id})`);
  }

  // Verify
  console.log('\nAll UserArea assignments:');
  const all = await prisma.userArea.findMany({ include: { user: { select: { username: true } } } });
  all.forEach(ua => console.log(`  ${ua.user.username} → ${ua.areaCode}`));

  await prisma.$disconnect();
})();
