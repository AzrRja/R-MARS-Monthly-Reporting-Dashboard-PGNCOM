const { PrismaClient } = require('@prisma/client');
const p = new PrismaClient();

(async () => {
  const constraints = await p.$queryRaw`
    SELECT 
      tc.table_name,
      kcu.column_name,
      ccu.table_name AS foreign_table_name,
      ccu.column_name AS foreign_column_name,
      rc.delete_rule
    FROM information_schema.table_constraints AS tc
    JOIN information_schema.key_column_usage AS kcu
      ON tc.constraint_name = kcu.constraint_name
    JOIN information_schema.constraint_column_usage AS ccu
      ON ccu.constraint_name = tc.constraint_name
    LEFT JOIN information_schema.referential_constraints AS rc
      ON tc.constraint_name = rc.constraint_name
    WHERE tc.constraint_type = 'FOREIGN KEY'
      AND tc.table_name LIKE '%report%' OR tc.table_name LIKE '%evidence%' OR tc.table_name LIKE '%entry%' OR tc.table_name LIKE '%schedule%' OR tc.table_name LIKE '%file%'
    ORDER BY tc.table_name;
  `;

  console.log('=== All report-related FK Constraints ===');
  constraints.forEach(c => {
    console.log(`  ${c.table_name}.${c.column_name} -> ${c.foreign_table_name}.${c.foreign_column_name} [${c.delete_rule}]`);
  });

  await p.$disconnect();
})();
