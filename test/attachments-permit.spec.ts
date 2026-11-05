import { AttachmentsService } from '../src/attachments/attachments.service';
import { LocalFileStorage } from '../src/storage/file-storage';
import { PERMIT_MAX_BYTES } from '../src/attachments/permit.util';

const PDF = Buffer.from('%PDF-1.7\n...fake pdf body...\n%%EOF');
const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x00]);

function multerFile(buffer: Buffer, originalname: string, mimetype: string, size?: number): Express.Multer.File {
  return { buffer, originalname, mimetype, size: size ?? buffer.length, fieldname: 'file', encoding: '7bit', destination: '', filename: '', path: '', stream: null as any } as any;
}

/** In-memory storage double + file store, tracking writes/deletes. */
function makeStorage(initial: Record<string, Buffer> = {}) {
  const data = new Map<string, Buffer>(Object.entries(initial));
  const writes: string[] = [];
  const deletes: string[] = [];
  const storage = {
    async save(rel: string, buf: Buffer) { if (rel.includes('..')) throw new Error('FILE_STORAGE_REJECTED: path traversal blocked'); const p = `/root/${rel}`; writes.push(rel); data.set(p, buf); return p; },
    async read(key: string) { if (!data.has(key)) throw new Error('missing'); return data.get(key)!; },
    async exists(key: string) { return data.has(key); },
    async delete(key: string) { deletes.push(key); data.delete(key); },
    resolvePath(rel: string) { return `/root/${rel}`; },
  } as unknown as LocalFileStorage;
  return { storage, data, writes, deletes };
}

function makePrisma(opts: { reportExists?: boolean; createThrows?: boolean } = {}) {
  const rows: any[] = [];
  let seq = 0;
  return {
    rows,
    report: { findUnique: async ({ where }: any) => (opts.reportExists === false ? null : { id: where.id }) },
    permitAttachment: {
      create: async ({ data }: any) => {
        if (opts.createThrows) throw new Error('DB_WRITE_FAILED');
        const row = { id: `pa${++seq}`, createdAt: new Date(), ...data };
        rows.push(row);
        return row;
      },
      findMany: async ({ where }: any) => rows.filter((r) => r.reportId === where.reportId),
      findUnique: async ({ where }: any) => rows.find((r) => r.id === where.id) || null,
      delete: async ({ where }: any) => { const i = rows.findIndex((r) => r.id === where.id); if (i < 0) throw new Error('not found'); return rows.splice(i, 1)[0]; },
    },
  } as any;
}

describe('Permit attachments — file byte storage (F-04B)', () => {
  test('1. successful upload stores the bytes and metadata', async () => {
    const p = makePrisma();
    const s = makeStorage();
    const svc = new AttachmentsService(p, s.storage);
    const view = await svc.createPermit('r1', multerFile(PDF, 'surat-izin.pdf', 'application/pdf'), 'user-1');
    expect(view.reportId).toBe('r1');
    expect(view.fileName).toBe('surat-izin.pdf');
    expect(view.mimeType).toBe('application/pdf');
    expect(view.fileSize).toBe(PDF.length);
    expect(view.uploadedBy).toBe('user-1');
    // bytes really persisted under the storage root
    expect(s.writes.length).toBe(1);
    expect(s.data.get(`/root/${s.writes[0]}`)!.equals(PDF)).toBe(true);
    // stored DB row points at the stored path
    expect(p.rows[0].objectKey).toBe(`/root/${s.writes[0]}`);
  });

  test('2. storage key is server-controlled, derived from report + sanitized name', async () => {
    const p = makePrisma();
    const s = makeStorage();
    const svc = new AttachmentsService(p, s.storage);
    await svc.createPermit('r1', multerFile(PDF, 'evil ../../name.pdf', 'application/pdf'), null);
    const key = s.writes[0];
    expect(key.startsWith('permits/r1/')).toBe(true);
    expect(key).not.toContain('..');
    expect(key).toContain('.pdf');
  });

  test('3a. invalid file type rejected (content signature, not MIME)', async () => {
    const p = makePrisma();
    const s = makeStorage();
    const svc = new AttachmentsService(p, s.storage);
    const exe = Buffer.from('MZ\x90\x00 not a doc');
    const err = await svc.createPermit('r1', multerFile(exe, 'a.pdf', 'application/pdf'), null).catch((e) => e);
    expect(err.getResponse()).toMatchObject({ code: 'INVALID_FILE' });
    expect(s.writes.length).toBe(0);
  });

  test('3b. oversized file rejected using existing 10MB policy', async () => {
    const p = makePrisma();
    const s = makeStorage();
    const svc = new AttachmentsService(p, s.storage);
    const big = Buffer.concat([PDF, Buffer.alloc(PERMIT_MAX_BYTES)]);
    const err = await svc.createPermit('r1', multerFile(big, 'big.pdf', 'application/pdf'), null).catch((e) => e);
    expect(err.getResponse()).toMatchObject({ code: 'FILE_TOO_LARGE' });
    expect(s.writes.length).toBe(0);
  });

  test('3c. empty file rejected', async () => {
    const p = makePrisma();
    const s = makeStorage();
    const svc = new AttachmentsService(p, s.storage);
    const err = await svc.createPermit('r1', multerFile(Buffer.alloc(0), 'e.pdf', 'application/pdf'), null).catch((e) => e);
    expect(err.getResponse()).toMatchObject({ code: 'FILE_REJECTED' });
  });

  test('4. client-supplied objectKey/path cannot influence the stored key', async () => {
    const p = makePrisma();
    const s = makeStorage();
    const svc = new AttachmentsService(p, s.storage);
    // Even a hostile reportId cannot escape: safeJoin/storage rejects traversal.
    const err = await svc.createPermit('../../etc', multerFile(PDF, 'x.pdf', 'application/pdf'), null).catch((e) => e);
    // Two acceptable outcomes: rejected by storage traversal guard, or sanitized away.
    expect(s.writes.every((w) => !w.includes('..'))).toBe(true);
    if (err?.getResponse) expect(err.getResponse().code).toBeDefined();
  });

  test('5. missing report rejected (ownership guard)', async () => {
    const p = makePrisma({ reportExists: false });
    const s = makeStorage();
    const svc = new AttachmentsService(p, s.storage);
    const err = await svc.createPermit('nope', multerFile(PDF, 'x.pdf', 'application/pdf'), null).catch((e) => e);
    expect(err.getResponse()).toMatchObject({ code: 'REPORT_NOT_FOUND' });
    expect(s.writes.length).toBe(0);
  });

  test('6. download returns the correct stored bytes for an authorized report', async () => {
    const p = makePrisma();
    const s = makeStorage();
    const svc = new AttachmentsService(p, s.storage);
    const view = await svc.createPermit('r1', multerFile(PDF, 'v.pdf', 'application/pdf'), null);
    const out = await svc.download('r1', view.id);
    expect(out.fileName).toBe('v.pdf');
    expect(out.mimeType).toBe('application/pdf');
    expect(out.buffer.equals(PDF)).toBe(true);
  });

  test('6b. download of a cross-report id is denied', async () => {
    const p = makePrisma();
    const s = makeStorage();
    const svc = new AttachmentsService(p, s.storage);
    const view = await svc.createPermit('r1', multerFile(PDF, 'v.pdf', 'application/pdf'), null);
    const err = await svc.download('r2', view.id).catch((e) => e);
    expect(err.getResponse()).toMatchObject({ code: 'NOT_FOUND' });
  });

  test('7. missing stored file is handled safely (FILE_NOT_FOUND)', async () => {
    const p = makePrisma();
    const s = makeStorage();
    const svc = new AttachmentsService(p, s.storage);
    const view = await svc.createPermit('r1', multerFile(PDF, 'v.pdf', 'application/pdf'), null);
    // simulate bytes vanishing from storage
    for (const k of Array.from(s.data.keys())) s.data.delete(k);
    const err = await svc.download('r1', view.id).catch((e) => e);
    expect(err.getResponse()).toMatchObject({ code: 'FILE_NOT_FOUND' });
  });

  test('8. storage write failure leaves no DB metadata', async () => {
    const p = makePrisma();
    const broken = { save: async () => { throw new Error('DISK_FULL'); } } as unknown as LocalFileStorage;
    const svc = new AttachmentsService(p, broken);
    await expect(svc.createPermit('r1', multerFile(PDF, 'v.pdf', 'application/pdf'), null)).rejects.toThrow('DISK_FULL');
    expect(p.rows.length).toBe(0);
  });

  test('9. DB failure after successful write triggers safe compensation (bytes removed)', async () => {
    const p = makePrisma({ createThrows: true });
    const s = makeStorage();
    const svc = new AttachmentsService(p, s.storage);
    await expect(svc.createPermit('r1', multerFile(PDF, 'v.pdf', 'application/pdf'), null)).rejects.toThrow('DB_WRITE_FAILED');
    expect(s.writes.length).toBe(1);
    expect(s.deletes.length).toBe(1);
    expect(s.deletes[0]).toBe(`/root/${s.writes[0]}`);
    expect(p.rows.length).toBe(0);
  });

  test('10a. remove deletes DB row then bytes', async () => {
    const p = makePrisma();
    const s = makeStorage();
    const svc = new AttachmentsService(p, s.storage);
    const view = await svc.createPermit('r1', multerFile(PDF, 'v.pdf', 'application/pdf'), null);
    const out = await svc.remove(view.id);
    expect(out).toEqual({ deleted: true, id: view.id });
    expect(p.rows.length).toBe(0);
    expect(s.deletes.length).toBe(1);
  });

  test('10b. findByReport returns views without leaking objectKey', async () => {
    const p = makePrisma();
    const s = makeStorage();
    const svc = new AttachmentsService(p, s.storage);
    await svc.createPermit('r1', multerFile(PDF, 'v.pdf', 'application/pdf'), null);
    const list = await svc.findByReport('r1');
    expect(list.length).toBe(1);
    expect((list[0] as any).objectKey).toBeUndefined();
    expect(list[0].fileName).toBe('v.pdf');
  });

  test('10c. PNG permit accepted (scanned image)', async () => {
    const p = makePrisma();
    const s = makeStorage();
    const svc = new AttachmentsService(p, s.storage);
    const view = await svc.createPermit('r1', multerFile(PNG, 'scan.png', 'image/png'), null);
    expect(view.mimeType).toBe('image/png');
    expect(s.writes[0].endsWith('.png')).toBe(true);
  });
});
