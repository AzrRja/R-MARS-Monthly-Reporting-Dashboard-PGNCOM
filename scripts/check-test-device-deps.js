const { PrismaClient } = require('@prisma/client');
const p = new PrismaClient();

(async () => {
  const ids = ['cmvq3oyi700007kewwv5cd808', 'cmvq3oyqi00017kew7mf69q8t'];
  
  for (const id of ids) {
    const d = await p.device.findUnique({ where: { id } });
    if (!d) { console.log(id + ': NOT FOUND'); continue; }
    
    console.log(`\n${d.aliasRaw} (${d.serialNumber})`);
    
    // Check all possible FK references
    const rd = await p.reportDevice.count({ where: { deviceId: id } });
    console.log(`  reportDevice refs: ${rd}`);
    
    const ch = await p.deviceConditionHistory.count({ where: { deviceId: id } });
    console.log(`  conditionHistory refs: ${ch}`);
    
    // Check evidence references
    const ev = await p.reportEvidence ? await p.reportEvidence.count({ where: { reportDeviceId: id } }).catch(() => 'N/A') : 'table not checked';
    console.log(`  evidence refs: ${ev}`);
    
    // Check import conflict references
    const ic = await p.importConflict ? await p.importConflict.count({ where: { existingDeviceId: id } }).catch(() => 'N/A') : 'table not checked';
    console.log(`  importConflict refs: ${ic}`);
  }
  
  // Also check schema for any other FK to Device
  console.log('\n=== Schema FK check ===');
  console.log('reportDevice.deviceId -> Device (cascade delete per schema)');
  console.log('deviceConditionHistory.deviceId -> Device (cascade delete per schema)');
  
  await p.$disconnect();
})();
