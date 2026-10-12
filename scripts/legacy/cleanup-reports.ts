import { PrismaService } from './src/prisma/prisma.service';

async function main() {
  const prisma = new PrismaService();
  try {
    const result = await prisma.report.deleteMany();
    console.log(`Deleted ${result.count} reports`);
  } catch (e: any) {
    console.error('Error:', e.message);
  } finally {
    await prisma.$disconnect();
  }
}

main();
