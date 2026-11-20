const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();
async function main() {
  const reports = await prisma.report.findMany({
    include: {
      reportDevices: true,
      reportFiles: true
    },
    take: 5
  });
  console.log(reports.map(r => ({ id: r.id, title: r.title, deviceCount: r.reportDevices.length, filesCount: r.reportFiles.length })));
}
main().catch(console.error).finally(() => prisma.$disconnect());
