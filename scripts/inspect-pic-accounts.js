const { PrismaClient } = require('@prisma/client');
const p = new PrismaClient();

(async () => {
  const users = await p.user.findMany({
    where: { username: { in: ['pic_jambi', 'pic_bengkulu'] } },
    include: { userAreas: true }
  });

  console.log('=== PIC Account Details ===');
  for (const u of users) {
    console.log(`\n  Username: ${u.username}`);
    console.log(`  ID: ${u.id}`);
    console.log(`  Role: ${u.role}`);
    console.log(`  Email: ${u.email || 'null'}`);
    console.log(`  CreatedAt: ${u.createdAt.toISOString()}`);
    console.log(`  UserArea assignments: ${u.userAreas.map(a => a.areaCode).join(', ') || 'NONE'}`);

    const auditLogs = await p.auditLog.count({ where: { actorUserId: u.id } });
    console.log(`  AuditLog entries as actor: ${auditLogs}`);
  }

  // Check auth endpoints
  console.log('\n=== Auth Controller Endpoints ===');
  console.log('  POST /auth/login — authenticate (no area check)');
  console.log('  POST /auth/users — create user (ADMIN only)');
  console.log('  GET /auth/users — list users (ADMIN only)');
  console.log('  NO PATCH/PUT /auth/users/:id — no update/deactivate endpoint');
  console.log('  NO DELETE /auth/users/:id — no delete endpoint');

  console.log('\n=== Authorization with Empty allowedAreas ===');
  console.log('  AreaGuard.canActivate: loads UserArea, sets user.allowedAreas = []');
  console.log('  returns true (guard is passive — always allows)');
  console.log('  assertAreaAccess: !user.allowedAreas?.includes(code) → ForbiddenException');
  console.log('  reports.findAll: !user.allowedAreas?.length → returns []');
  console.log('  devices.findAll: !user.allowedAreas?.length → returns []');
  console.log('  CONCLUSION: User can authenticate but cannot access any area-scoped data');

  console.log('\n=== Account Deactivation Options ===');
  console.log('  Option A: Remove UserArea only → user authenticates, sees nothing (safe, reversible)');
  console.log('  Option B: Delete User → cascades UserArea via FK onDelete:Cascade (irreversible)');
  console.log('  Option C: Add isActive to User model → requires migration + code changes (future work)');

  await p.$disconnect();
})();
