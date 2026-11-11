const { Prisma } = require('@prisma/client');
const s = Prisma.sql`test ${'hello'} AND ${42}`;
console.log('strings:', JSON.stringify(s.strings));
console.log('values:', JSON.stringify(s.values));

const joined = Prisma.join([Prisma.sql`${'LAMPUNG'}`, Prisma.sql`${'MEDAN'}`]);
console.log('joined strings:', JSON.stringify(joined.strings));
console.log('joined values:', JSON.stringify(joined.values));
