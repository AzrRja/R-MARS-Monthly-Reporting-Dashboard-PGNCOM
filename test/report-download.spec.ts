import { ReportWorkflowService } from '../src/reports/report-workflow.service';
import { GotenbergClient } from '../src/reports/gotenberg.client';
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

function makeService(files: any[], data: Record<string, Buffer>, gotenberg: GotenbergClient = new GotenbergClient()) {
  return new ReportWorkflowService(
    fakePrisma(files),
    {} as any, {} as any, {} as any, {} as any, gotenberg, undefined, fakeStorage(data),
  );
}

const FILE = [{ id: 'f1', reportId: 'r1', fileName: 'a.docx', objectKey: 'generated/a.docx' }];

describe('Report file download + PDF', () => {
  test('downloadFile returns stored bytes with docx mime', async () => {
    const buf = Buffer.from('PK-fake-docx');
    const svc = makeService(FILE, { 'generated/a.docx': buf });
    const out = await svc.downloadFile('r1', 'f1');
    expect(out.fileName).toBe('a.docx');
    expect(out.mimeType).toContain('wordprocessingml');
    expect(out.buffer.equals(buf)).toBe(true);
  });

  test('downloadFile rejects cross-report fileId', async () => {
    const svc = makeService([{ id: 'f2', reportId: 'r2', fileName: 'b.docx', objectKey: 'generated/b.docx' }], {});
    await expect(svc.downloadFile('r1', 'f2')).rejects.toThrow();
  });

  test('downloadFile gives clear error when bytes missing on storage', async () => {
    const svc = makeService(FILE, {});
    const err = await svc.downloadFile('r1', 'f1').catch((e) => e);
    expect(err.getResponse()).toMatchObject({ code: 'FILE_NOT_FOUND' });
  });

  test('downloadPdf converts via Gotenberg (mocked fetch)', async () => {
    const svc = makeService(FILE, { 'generated/a.docx': Buffer.from('PK-fake-docx') });
    const origFetch = global.fetch;
    (global as any).fetch = jest.fn(async () => ({ ok: true, status: 200, arrayBuffer: async () => Buffer.from('%PDF-fake') }) as any);
    try {
      const out = await svc.downloadPdf('r1', 'f1');
      expect(out.fileName).toBe('a.pdf');
      expect(out.mimeType).toBe('application/pdf');
      expect(out.buffer.toString()).toContain('%PDF');
    } finally {
      (global as any).fetch = origFetch;
    }
  });

  test('downloadPdf fails cleanly when Gotenberg unreachable (connection failure)', async () => {
    const svc = makeService(FILE, { 'generated/a.docx': Buffer.from('PK') });
    const origFetch = global.fetch;
    (global as any).fetch = jest.fn(async () => { throw Object.assign(new Error('connect ECONNREFUSED'), { code: 'ECONNREFUSED' }); });
    try {
      const err = await svc.downloadPdf('r1', 'f1').catch((e) => e);
      expect(err.getResponse()).toMatchObject({ code: 'PDF_CONVERSION_FAILED' });
      expect(err.getResponse().message).toContain('download DOCX instead');
    } finally {
      (global as any).fetch = origFetch;
    }
  });

  test('downloadPdf treats non-2xx Gotenberg response as PDF_CONVERSION_FAILED', async () => {
    const svc = makeService(FILE, { 'generated/a.docx': Buffer.from('PK') });
    const origFetch = global.fetch;
    (global as any).fetch = jest.fn(async () => ({ ok: false, status: 503, arrayBuffer: async () => Buffer.from('') }) as any);
    try {
      const err = await svc.downloadPdf('r1', 'f1').catch((e) => e);
      expect(err.getResponse()).toMatchObject({ code: 'PDF_CONVERSION_FAILED' });
    } finally {
      (global as any).fetch = origFetch;
    }
  });

  test('downloadPdf aborts and fails with PDF_CONVERSION_FAILED on timeout', async () => {
    jest.useFakeTimers();
    const svc = makeService(FILE, { 'generated/a.docx': Buffer.from('PK') });
    const origFetch = global.fetch;
    // fetch that never resolves unless its signal aborts.
    (global as any).fetch = jest.fn((_url: string, init: any) => new Promise((_resolve, reject) => {
      if (init?.signal?.aborted) return reject(Object.assign(new Error('aborted'), { name: 'AbortError' }));
      init?.signal?.addEventListener('abort', () => reject(Object.assign(new Error('aborted'), { name: 'AbortError' })));
    }));
    try {
      const promise = svc.downloadPdf('r1', 'f1').catch((e) => e);
      await jest.advanceTimersByTimeAsync(90_000);
      const err = await promise;
      expect(err.getResponse()).toMatchObject({ code: 'PDF_CONVERSION_FAILED' });
    } finally {
      (global as any).fetch = origFetch;
      jest.useRealTimers();
    }
  });

  test('DOCX download still works when PDF conversion fails', async () => {
    const buf = Buffer.from('PK-docx-bytes');
    const svc = makeService(FILE, { 'generated/a.docx': buf });
    const origFetch = global.fetch;
    (global as any).fetch = jest.fn(async () => { throw new Error('down'); });
    try {
      const pdfErr = await svc.downloadPdf('r1', 'f1').catch((e) => e);
      expect(pdfErr.getResponse()).toMatchObject({ code: 'PDF_CONVERSION_FAILED' });
      const docx = await svc.downloadFile('r1', 'f1');
      expect(docx.buffer.equals(buf)).toBe(true);
      expect(docx.mimeType).toContain('wordprocessingml');
    } finally {
      (global as any).fetch = origFetch;
    }
  });

  test('downloadPdf normalizes a trailing slash in GOTENBERG_URL', async () => {
    const orig = process.env.GOTENBERG_URL;
    process.env.GOTENBERG_URL = 'http://gotenberg:3000/';
    const svc = makeService(FILE, { 'generated/a.docx': Buffer.from('PK') });
    const origFetch = global.fetch;
    const fetchMock = jest.fn(async () => ({ ok: true, status: 200, arrayBuffer: async () => Buffer.from('%PDF') }) as any);
    (global as any).fetch = fetchMock;
    try {
      await svc.downloadPdf('r1', 'f1');
      expect(fetchMock).toHaveBeenCalledWith('http://gotenberg:3000/forms/libreoffice/convert', expect.anything());
    } finally {
      (global as any).fetch = origFetch;
      if (orig === undefined) delete process.env.GOTENBERG_URL; else process.env.GOTENBERG_URL = orig;
    }
  });
});
