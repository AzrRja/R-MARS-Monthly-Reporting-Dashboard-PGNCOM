// Storage layer path-traversal / absolute-path defense probe.
// Mirrors src/storage/file-storage.ts safeJoin + assertInside logic.
import * as path from 'path';
import { LocalFileStorage } from '../src/storage/file-storage';

const results: { name: string; ok: boolean; detail: string }[] = [];
function rec(name: string, ok: boolean, detail = '') {
  results.push({ name, ok, detail });
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? '  — ' + detail : ''}`);
}

const ROOT = path.join(process.cwd(), 'generated');
const storage = new LocalFileStorage(ROOT);

async function expectReject(name: string, fn: () => Promise<unknown>) {
  try {
    await fn();
    rec(name, false, 'NO rejection — traversal may have succeeded');
  } catch (e: any) {
    rec(name, /REJECTED|traversal|outside/i.test(String(e?.message)), String(e?.message).slice(0, 80));
  }
}

async function main() {
  console.log('=== Storage path traversal probe ===\n');
  console.log('root =', ROOT, '\n');

  // 1. save() with traversal must throw
  await expectReject('save ../../escape.txt', () => storage.save('../../escape.txt', Buffer.from('x')));
  await expectReject('save ..\\..\\escape.txt', () => storage.save('..\\..\\escape.txt', Buffer.from('x')));
  await expectReject('save /etc/passwd (absolute)', () => storage.save('/etc/passwd', Buffer.from('x')));
  await expectReject('save C:\\Windows\\evil (absolute)', () => storage.save('C:\\Windows\\evil', Buffer.from('x')));
  await expectReject('save a/../../b', () => storage.save('a/../../b', Buffer.from('x')));
  await expectReject('save nested ..%2f', () => storage.save('permits/..%2f..%2fescape', Buffer.from('x')));

  // 2. read() outside root must throw
  await expectReject('read ../../etc/passwd', () => storage.read('../../etc/passwd'));
  await expectReject('read absolute C:\\Windows\\win.ini', () => storage.read('C:\\Windows\\win.ini'));
  await expectReject('read absolute /etc/shadow', () => storage.read('/etc/shadow'));

  // 3. delete() outside root must throw
  await expectReject('delete ../../important.txt', () => storage.delete('../../important.txt'));

  // 4. exists() outside root returns false (not throw)
  const ex = await storage.exists('../../etc/passwd');
  rec('exists ../../etc/passwd -> false', ex === false, `exists=${ex}`);

  // 5. Legit relative path resolves INSIDE root
  const good = path.join(ROOT, 'permits/report1/file.pdf');
  const resolved = storage.resolvePath('permits/report1/file.pdf');
  rec('legit relative path stays inside root', resolved === good, `resolved=${resolved}`);

  // 6. Legit absolute path inside root is allowed
  const insideAbs = storage.resolvePath(good);
  rec('absolute path inside root allowed', insideAbs === good, `resolved=${insideAbs}`);

  // 7. Absolute path outside root rejected
  await expectReject('resolvePath absolute outside root', async () => storage.resolvePath('C:\\Windows\\System32\\config\\SAM'));

  const failed = results.filter(r => !r.ok);
  console.log(`\n=== ${results.length - failed.length}/${results.length} passed, ${failed.length} failed ===`);
  for (const f of failed) console.log(`  - ${f.name}: ${f.detail}`);
}

main().catch(e => { console.error(e); process.exit(1); });
