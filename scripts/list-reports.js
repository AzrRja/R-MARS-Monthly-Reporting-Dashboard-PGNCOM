const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();
async function main() {
  const reports = await prisma.report.findMany({
    select: {
      id: true,
      area: true,
      periodStart: true,
      periodEnd: true,
      status: true,
      reportDevices: { select: { id: true } },
      reportFiles: true,
    },
    orderBy: { createdAt: 'desc' }
  });
  console.log(JSON.stringify(reports, null, 2));
}
main().catch(console.error).finally(() => prisma.$disconnect());
