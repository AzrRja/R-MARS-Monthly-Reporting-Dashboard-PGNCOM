/**
 * Manual read-only inspection tool: prints the 20 most recent reports.
 * Run with `npm run manual:reports`. Not a test (Jest ignores `scripts/`).
 */
import { PrismaService } from '../src/prisma/prisma.service';

async function main() {
  const prisma = new PrismaService();
    const reports = await prisma.$queryRaw`
    SELECT id, region, area, period_start, period_end, status, report_version, generated_at, created_at 
    FROM reports 
    ORDER BY created_at DESC 
    LIMIT 20
  `;
  console.log(JSON.stringify(reports, null, 2));
  await prisma.$disconnect();
}

main();
