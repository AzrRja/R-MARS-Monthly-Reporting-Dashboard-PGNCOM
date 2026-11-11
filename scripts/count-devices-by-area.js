const { PrismaClient } = require('@prisma/client');
const p = new PrismaClient();

(async () => {
  const devs = await p.device.findMany({ select: { aliasRaw: true, location: true } });
  const prefixes = {
    LAMPUNG: ['LAMP_'], MEDAN: ['MDN_'], BATAM: ['BTM_'],
    DUMAI: ['DUM_'], PALEMBANG: ['PLM_'],
  };
  const areas = {};
  devs.forEach(d => {
    let area = 'UNKNOWN';
    for (const [code, plist] of Object.entries(prefixes)) {
      if (plist.some(p => d.aliasRaw.includes(p))) { area = code; break; }
    }
    areas[area] = (areas[area] || 0) + 1;
  });
  console.log('Device counts by area prefix:');
  console.log(JSON.stringify(areas, null, 2));
  console.log('Total devices:', devs.length);
  await p.$disconnect();
})();
