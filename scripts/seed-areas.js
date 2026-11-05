const { PrismaClient } = require('@prisma/client');
const p = new PrismaClient();

const areas = [
  { code: 'LAMPUNG', name: 'Lampung', region: 'REGION I', sortOrder: 1 },
  { code: 'MEDAN', name: 'Medan', region: 'REGION I', sortOrder: 2 },
  { code: 'BATAM', name: 'Batam', region: 'REGION I', sortOrder: 3 },
  { code: 'DUMAI', name: 'Dumai', region: 'REGION I', sortOrder: 4 },
  { code: 'PALEMBANG', name: 'Palembang', region: 'REGION I', sortOrder: 5 },
];

(async () => {
  try {
    await p.$connect();
    for (const a of areas) {
      const existing = await p.area.findUnique({ where: { code: a.code } });
      if (existing) {
        console.log(`Area ${a.code} already exists`);
      } else {
        await p.area.create({ data: a });
        console.log(`Created area: ${a.code} — ${a.name}`);
      }
    }
    const count = await p.area.count();
    console.log(`Total areas in DB: ${count}`);
  } catch (e) {
    console.error('Error:', e.message);
  } finally {
    await p.$disconnect();
  }
})();
