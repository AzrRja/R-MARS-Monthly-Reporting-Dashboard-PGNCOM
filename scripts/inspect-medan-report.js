const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function main() {
  const reports = await prisma.report.findMany({
    where: { area: 'MEDAN' },
    include: { reportDevices: true, reportFiles: true },
    orderBy: { createdAt: 'desc' }
  });
  console.log('Medan reports found:', reports.length);
  for (const r of reports) {
    console.log({
      id: r.id,
      area: r.area,
      periodStart: r.periodStart,
      periodEnd: r.periodEnd,
      deviceCount: r.reportDevices.length,
      reportVersion: r.reportVersion,
      status: r.status,
      files: r.reportFiles.map(f => f.fileName)
    });
  }
  await prisma.$disconnect();
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});
