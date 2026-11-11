const { PrismaClient } = require('@prisma/client');
const p = new PrismaClient();

(async () => {
  console.log('=== Area Records After Seed ===');
  const areas = await p.area.findMany({ orderBy: { sortOrder: 'asc' } });
  areas.forEach(a => console.log(`  ${a.code} | ${a.name} | ${a.region} | active:${a.isActive} | sort:${a.sortOrder} | created:${a.createdAt.toISOString()}`));

  const jambi = await p.area.findFirst({ where: { code: 'JAMBI' } });
  const bkl = await p.area.findFirst({ where: { code: 'BENGKULU' } });
  console.log(`\nJAMBI exists: ${!!jambi}, active: ${jambi?.isActive}`);
  console.log(`BENGKULU exists: ${!!bkl}, active: ${bkl?.isActive}`);

  await p.$disconnect();
})();
