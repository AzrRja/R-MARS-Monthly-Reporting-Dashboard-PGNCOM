const { PrismaClient } = require('@prisma/client');
const p = new PrismaClient();

(async () => {
  const prefixes = {
    LAMPUNG: ['LAMP_'], MEDAN: ['MDN_'], BATAM: ['BTM_'],
    DUMAI: ['DUM_'], PALEMBANG: ['PLM_'],
  };

  // Count all devices by area prefix
  const devs = await p.device.findMany({ select: { id: true, aliasRaw: true, location: true, serialNumber: true, subscribeNumber: true, createdAt: true } });
  const byArea = {};
  const unmatched = [];

  devs.forEach(d => {
    let area = null;
    for (const [code, plist] of Object.entries(prefixes)) {
      if (plist.some(px => d.aliasRaw.toUpperCase().includes(px))) { area = code; break; }
    }
    if (!area) { unmatched.push(d); return; }
    if (!byArea[area]) byArea[area] = [];
    byArea[area].push(d);
  });

  console.log('=== Device Counts by Area ===');
  const config = { LAMPUNG: 13, MEDAN: 30, BATAM: 12, DUMAI: 10, PALEMBANG: 10 };
  for (const [area, list] of Object.entries(byArea).sort()) {
    const expected = config[area] ?? 'N/A';
    const diff = typeof expected === 'number' ? list.length - expected : '?';
    console.log(`${area}: ${list.length} devices (configured: ${expected}, diff: ${diff > 0 ? '+' : ''}${diff})`);
  }

  // Detail for areas with discrepancy
  console.log('\n=== LAMPUNG Devices (configured: 13) ===');
  (byArea['LAMPUNG'] || []).forEach((d, i) => {
    console.log(`  ${i+1}. ${d.aliasRaw} | SN:${d.serialNumber} | Sub:${d.subscribeNumber} | loc:${d.location} | created:${d.createdAt.toISOString().slice(0,10)}`);
  });

  console.log('\n=== MEDAN Devices (configured: 30) ===');
  (byArea['MEDAN'] || []).forEach((d, i) => {
    console.log(`  ${i+1}. ${d.aliasRaw} | SN:${d.serialNumber} | Sub:${d.subscribeNumber} | loc:${d.location} | created:${d.createdAt.toISOString().slice(0,10)}`);
  });

  // Check for any unmatched area records in DB
  console.log('\n=== All Areas in DB ===');
  const areas = await p.area.findMany({ orderBy: { sortOrder: 'asc' } });
  areas.forEach(a => console.log(`  ${a.code} | ${a.name} | ${a.region} | active:${a.isActive} | sort:${a.sortOrder}`));

  await p.$disconnect();
})();
