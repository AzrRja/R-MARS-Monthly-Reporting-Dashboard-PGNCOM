const { PrismaClient } = require('@prisma/client');
const p = new PrismaClient();

(async () => {
  const r1 = await p.report.findMany({ where: { area: 'JAMBI' }, select: { id: true, area: true } });
  const r2 = await p.report.findMany({ where: { area: 'BENGKULU' }, select: { id: true, area: true } });
  console.log('Reports with area JAMBI:', r1.length);
  console.log('Reports with area BENGKULU:', r2.length);

  const d1 = await p.device.findMany({ where: { location: { contains: 'Jambi', mode: 'insensitive' } }, select: { id: true, aliasRaw: true } });
  const d2 = await p.device.findMany({ where: { location: { contains: 'Bengkulu', mode: 'insensitive' } }, select: { id: true, aliasRaw: true } });
  console.log('Devices with location Jambi:', d1.length, d1.map(d => d.aliasRaw));
  console.log('Devices with location Bengkulu:', d2.length, d2.map(d => d.aliasRaw));

  const ua1 = await p.userArea.findMany({ where: { areaCode: 'JAMBI' }, include: { user: { select: { username: true } } } });
  const ua2 = await p.userArea.findMany({ where: { areaCode: 'BENGKULU' }, include: { user: { select: { username: true } } } });
  console.log('UserArea for JAMBI:', ua1.map(u => u.user.username));
  console.log('UserArea for BENGKULU:', ua2.map(u => u.user.username));

  const users1 = await p.user.findMany({ where: { username: { in: ['pic_jambi', 'pic_bengkulu'] } }, select: { id: true, username: true, role: true } });
  console.log('Users pic_jambi/pic_bengkulu:', users1.map(u => `${u.username}(${u.role})`));

  await p.$disconnect();
})();
