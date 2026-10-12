import { ReportWorkflowService } from '../src/reports/report-workflow.service';
import { LocalFileStorage } from '../src/storage/file-storage';

function fakePrisma(files: any[]) {
  return {
    report: { findUnique: async ({ where }: any) => (where.id === 'r1' ? { id: 'r1' } : null) },
    reportFile: {
      findFirst: async ({ where }: any) => files.find((f) => f.id === where.id && f.reportId === where.reportId) || null,
      findMany: async () => [],
    },
    reportDevice: { findMany: async () => [] },
  } as any;
}

function fakeStorage(data: Record<string, Buffer>) {
  return {
    read: async (key: string) => {
      if (!(key in data)) throw new Error('missing');
      return data[key];
    },
    exists: async (key: string) => key in data,
  } as unknown as LocalFileStorage;
}

describe('Report file download + PDF', () => {
  test('downloadFile returns stored bytes with docx mime', async () => {
    const buf = Buffer.from('PK-fake-docx');
    const svc = new ReportWorkflowService(
      fakePrisma([{ id: 'f1', reportId: 'r1', fileName: 'a.docx', objectKey: 'generated/a.docx' }]),
      {} as any, {} as any, {} as any, {} as any, undefined, fakeStorage({ 'generated/a.docx': buf }),
    );
    const out = await svc.downloadFile('r1', 'f1');
    expect(out.fileName).toBe('a.docx');
    expect(out.mimeType).toContain('wordprocessingml');
    expect(out.buffer.equals(buf)).toBe(true);
  });

  test('downloadFile rejects cross-report fileId', async () => {
    const svc = new ReportWorkflowService(
      fakePrisma([{ id: 'f2', reportId: 'r2', fileName: 'b.docx', objectKey: 'generated/b.docx' }]),
      {} as any, {} as any, {} as any, {} as any, undefined, fakeStorage({}),
    );
    await expect(svc.downloadFile('r1', 'f2')).rejects.toThrow();
  });

  test('downloadFile gives clear error when bytes missing on storage', async () => {
    const svc = new ReportWorkflowService(
      fakePrisma([{ id: 'f1', reportId: 'r1', fileName: 'a.docx', objectKey: 'generated/a.docx' }]),
      {} as any, {} as any, {} as any, {} as any, undefined, fakeStorage({}),
    );
    const err = await svc.downloadFile('r1', 'f1').catch((e) => e);
    expect(err.getResponse()).toMatchObject({ code: 'FILE_NOT_FOUND' });
  });

  test('downloadPdf converts via Gotenberg (mocked fetch)', async () => {
    const buf = Buffer.from('PK-fake-docx');
    const svc = new ReportWorkflowService(
      fakePrisma([{ id: 'f1', reportId: 'r1', fileName: 'a.docx', objectKey: 'generated/a.docx' }]),
      {} as any, {} as any, {} as any, {} as any, undefined, fakeStorage({ 'generated/a.docx': buf }),
    );
    const origFetch = global.fetch;
    (global as any).fetch = jest.fn(async () => ({ ok: true, arrayBuffer: async () => Buffer.from('%PDF-fake') }) as any);
    try {
      const out = await svc.downloadPdf('r1', 'f1');
      expect(out.fileName).toBe('a.pdf');
      expect(out.mimeType).toBe('application/pdf');
      expect(out.buffer.toString()).toContain('%PDF');
    } finally {
      (global as any).fetch = origFetch;
    }
  });

  test('downloadPdf fails cleanly when Gotenberg unreachable', async () => {
    const svc = new ReportWorkflowService(
      fakePrisma([{ id: 'f1', reportId: 'r1', fileName: 'a.docx', objectKey: 'generated/a.docx' }]),
      {} as any, {} as any, {} as any, {} as any, undefined, fakeStorage({ 'generated/a.docx': Buffer.from('PK') }),
    );
    const origFetch = global.fetch;
    (global as any).fetch = jest.fn(async () => { throw new Error('down'); });
    try {
      const err = await svc.downloadPdf('r1', 'f1').catch((e) => e);
      expect(err.getResponse()).toMatchObject({ code: 'PDF_CONVERSION_FAILED' });
    } finally {
      (global as any).fetch = origFetch;
    }
  });
});
