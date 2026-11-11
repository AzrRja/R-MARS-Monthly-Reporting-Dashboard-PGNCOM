const { PrismaClient } = require('@prisma/client');
const p = new PrismaClient();

(async () => {
  // Verify FK constraints exist in actual DB by checking pg_constraint
  const constraints = await p.$queryRaw`
    SELECT 
      tc.table_name,
      tc.constraint_name,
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
      AND tc.table_name IN ('reports', 'report_devices', 'permit_attachments', 'user_areas', 'areas')
    ORDER BY tc.table_name, tc.constraint_name;
  `;

  console.log('=== FK Constraints involving key tables ===');
  constraints.forEach(c => {
    console.log(`  ${c.table_name}.${c.column_name} -> ${c.foreign_table_name}.${c.foreign_column_name} [${c.delete_rule}]`);
  });

  // Check if Area.code is referenced by any FK
  const areaRefs = await p.$queryRaw`
    SELECT tc.table_name, kcu.column_name, rc.delete_rule
    FROM information_schema.table_constraints AS tc
    JOIN information_schema.key_column_usage AS kcu
      ON tc.constraint_name = kcu.constraint_name
    JOIN information_schema.constraint_column_usage AS ccu
      ON ccu.constraint_name = tc.constraint_name
    LEFT JOIN information_schema.referential_constraints AS rc
      ON tc.constraint_name = rc.constraint_name
    WHERE tc.constraint_type = 'FOREIGN KEY'
      AND ccu.table_name = 'areas';
  `;
  console.log('\n=== Tables with FK referencing areas table ===');
  if (areaRefs.length === 0) {
    console.log('  NONE — no table has a foreign key to areas');
  } else {
    areaRefs.forEach(r => console.log(`  ${r.table_name}.${r.column_name} [${r.delete_rule}]`));
  }

  await p.$disconnect();
})();
