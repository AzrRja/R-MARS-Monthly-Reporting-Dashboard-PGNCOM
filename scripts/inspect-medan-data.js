const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function main() {
  const durations = await prisma.callDurationEntry.findMany({
    where: { reportId: 'cmv0erda100517k6kr07zv1h9' }
  });
  console.log('Durations count for report cmv0erda100517k6kr07zv1h9:', durations.length);
  durations.slice(0, 5).forEach(d => console.log(d));

  const schedules = await prisma.preventiveScheduleEntry.findMany({
    where: { reportId: 'cmv0erda100517k6kr07zv1h9' }
  });
  console.log('Schedules count:', schedules.length);

  const managements = await prisma.deviceManagementEntry.findMany({
    where: { reportId: 'cmv0erda100517k6kr07zv1h9' }
  });
  console.log('Managements count:', managements.length);

  const inspections = await prisma.preventiveInspectionEntry.findMany({
    where: { reportId: 'cmv0erda100517k6kr07zv1h9' }
  });
  console.log('Inspections count:', inspections.length);

  await prisma.$disconnect();
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});
