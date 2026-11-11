const { PrismaClient } = require('@prisma/client');
const p = new PrismaClient();
(async () => {
  await p.$connect();
  const c = await p.device.count();
  console.log('Devices:', c);
  if (c === 0) {
    console.log('No devices found. Creating sample device...');
    await p.device.create({
      data: {
        alias: 'TEST-POC-01',
        subscribeNumber: 'SUB-2026-001',
        serialNumber: 'SN-TEST-001',
        radioType: 'Motorola DP4800',
        gsmNumber: '081234567890',
        imei1: '354678901234567',
        imei2: '354678901234568',
        groupingChannel: 'GROUP-A / CH-01',
        area: 'LAMPUNG',
        location: 'Kantor Pusat Lampung',
      },
    });
    console.log('Sample device created.');
  } else {
    const devs = await p.device.findMany({ take: 3, select: { id: true, alias: true, subscribeNumber: true, area: true } });
    console.log('Sample devices:', JSON.stringify(devs));
  }
  await p.$disconnect();
})();
