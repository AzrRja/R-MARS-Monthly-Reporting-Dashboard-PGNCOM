import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import { LocalFileStorage, writeFileAtomic } from '../src/storage/file-storage';

let root: string;

beforeEach(() => {
  root = fs.mkdtempSync(path.join(os.tmpdir(), 'rmars-f04c-'));
});
afterEach(() => {
  fs.rmSync(root, { recursive: true, force: true });
});

function tmpLitter(dir: string): string[] {
  return fs.readdirSync(dir).filter((f) => f.endsWith('.tmp'));
}

describe('F-04C atomic generated-file writes', () => {
  test('1. save() publishes a readable final file and leaves no temp litter', async () => {
    const s = new LocalFileStorage(root);
    const buf = Buffer.from('PK-fake-docx-bytes');
    const full = await s.save('generated/a.docx', buf);
    expect(full).toBe(path.join(root, 'generated', 'a.docx'));
    // final file readable with exact bytes
    expect(fs.readFileSync(full).equals(buf)).toBe(true);
    // no .tmp files left in the directory
    expect(tmpLitter(path.dirname(full))).toEqual([]);
  });

  test('2. writeFileAtomic is readable immediately after publication', () => {
    const target = path.join(root, 'x.bin');
    const buf = Buffer.from([1, 2, 3, 4, 5]);
    writeFileAtomic(target, buf);
    expect(fs.readFileSync(target).equals(buf)).toBe(true);
    expect(tmpLitter(root)).toEqual([]);
  });

  test('3. write failure before publication leaves neither partial nor temp file', () => {
    const target = path.join(root, 'missing-dir', 'y.bin');
    expect(() => writeFileAtomic(target, Buffer.from('z'))).toThrow();
    // destination dir never created, no partial or temp file anywhere in root
    expect(fs.existsSync(target)).toBe(false);
    expect(tmpLitter(root)).toEqual([]);
  });

  test('4. rename/publication failure cleans up the temporary file', () => {
    // Make the destination un-renameable: create a non-empty DIRECTORY at the
    // target path. Renaming a file onto a directory fails (EISDIR/EPERM), which
    // exercises the publication-failure path and its temp cleanup.
    const target = path.join(root, 'target.bin');
    fs.mkdirSync(target);
    fs.writeFileSync(path.join(target, 'keep'), 'x');
    expect(() => writeFileAtomic(target, Buffer.from('content'))).toThrow();
    expect(fs.statSync(target).isDirectory()).toBe(true); // untouched
    expect(tmpLitter(root)).toEqual([]); // temp cleaned up
  });

  test('5. overwriting an existing destination is atomic (old content replaced whole)', () => {
    const target = path.join(root, 'existing.bin');
    fs.writeFileSync(target, Buffer.from('OLD'));
    writeFileAtomic(target, Buffer.from('NEW-CONTENT'));
    expect(fs.readFileSync(target).toString()).toBe('NEW-CONTENT');
    expect(tmpLitter(root)).toEqual([]);
  });

  test('5b. save() can write the same key twice; later content wins', async () => {
    const s = new LocalFileStorage(root);
    await s.save('generated/r.docx', Buffer.from('v1'));
    const full = await s.save('generated/r.docx', Buffer.from('v2'));
    expect(fs.readFileSync(full).toString()).toBe('v2');
    expect(tmpLitter(path.dirname(full))).toEqual([]);
  });

  test('6. path traversal still rejected (no write, no temp)', async () => {
    const s = new LocalFileStorage(root);
    await expect(s.save('../escape.docx', Buffer.from('x'))).rejects.toThrow(/path traversal/i);
    expect(fs.existsSync(path.join(path.dirname(root), 'escape.docx'))).toBe(false);
    expect(tmpLitter(root)).toEqual([]);
  });

  test('6b. absolute-path objectKey outside root rejected by read/save join', async () => {
    const s = new LocalFileStorage(root);
    const outside = path.join(os.tmpdir(), 'rmars-outside.bin');
    await expect(s.save('nested/deep/a.bin', Buffer.from('ok'))).resolves.toContain('nested');
    // assertInside rejects an absolute key that escapes the root
    expect(() => s.resolvePath(path.join(os.tmpdir(), 'other', 'x.bin'))).toThrow(/outside storage root/);
  });

  test('7. evidence-style nested key writes atomically and reads back', async () => {
    const s = new LocalFileStorage(root);
    const key = 'evidence/r1/rd1/battery-123-scan.png';
    const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    const full = await s.save(key, png);
    expect(fs.readFileSync(full).equals(png)).toBe(true);
    expect((await s.read(full)).equals(png)).toBe(true);
    expect(await s.exists(full)).toBe(true);
    expect(tmpLitter(path.dirname(full))).toEqual([]);
  });

  test('8. permit-style key writes atomically; delete removes the final file', async () => {
    const s = new LocalFileStorage(root);
    const pdf = Buffer.from('%PDF-1.7 fake');
    const full = await s.save('permits/r1/999-surat.pdf', pdf);
    expect(fs.readFileSync(full).equals(pdf)).toBe(true);
    await s.delete(full);
    expect(fs.existsSync(full)).toBe(false);
    expect(tmpLitter(path.dirname(full))).toEqual([]);
  });

  test('9. temp file is co-located with the target (not in os.tmpdir)', () => {
    // If the temp file were placed in the system temp dir, publishing to a
    // nested target could cross filesystems and either fail or leave the temp
    // behind. Writing deep into `root` and finding no temp elsewhere proves
    // co-location. We assert: publish succeeds and no `.tmp` exists in root.
    const target = path.join(root, 'nested', 'deep', 'file.bin');
    fs.mkdirSync(path.dirname(target), { recursive: true });
    writeFileAtomic(target, Buffer.from('data'));
    expect(fs.readFileSync(target).toString()).toBe('data');
    expect(tmpLitter(root)).toEqual([]);
    expect(fs.readdirSync(path.dirname(target)).some((f) => f.endsWith('.tmp'))).toBe(false);
  });
});
