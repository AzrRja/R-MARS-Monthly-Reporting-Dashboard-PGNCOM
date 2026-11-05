import { Logger } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import {
  GOTENBERG_TIMEOUT_MS,
  GotenbergClient,
  GotenbergConversionError,
  GotenbergMergeError,
} from '../src/reports/gotenberg.client';
import { ReportWorkflowService } from '../src/reports/report-workflow.service';
import { PrismaService } from '../src/prisma/prisma.service';
import { ReportValidationService } from '../src/reports/report-validation.service';
import { ReportAssemblyService } from '../src/report-assembly/report-assembly.service';
import { DocxTemplateService } from '../src/report-generator/docx-template.service';
import { ReportGeneratorService } from '../src/report-generator/report-generator.service';
import { AuditService } from '../src/audit/audit.service';
import { LocalFileStorage } from '../src/storage/file-storage';

const DOCX = Buffer.from('PK-fake-docx');
const PDF = Buffer.from('%PDF-fake');

function jsonResponse(body: Buffer | string, status = 200) {
  const bytes = typeof body === 'string' ? Buffer.from(body) : body;
  return {
    ok: status >= 200 && status < 300,
    status,
    arrayBuffer: async () => bytes,
  } as unknown as Response;
}

function formNames(init: RequestInit): string[] {
  const form = init.body as FormData;
  return form.getAll('files').map((f) => (f as File).name);
}

describe('GotenbergClient', () => {
  const origFetch = global.fetch;
  const origUrl = process.env.GOTENBERG_URL;
  let fetchMock: jest.Mock;

  beforeEach(() => {
    process.env.GOTENBERG_URL = 'http://gotenberg:3000';
    fetchMock = jest.fn();
    (global as any).fetch = fetchMock;
  });

  afterEach(() => {
    (global as any).fetch = origFetch;
    if (origUrl === undefined) delete process.env.GOTENBERG_URL;
    else process.env.GOTENBERG_URL = origUrl;
  });

  test('converts DOCX to PDF and posts a multipart "files" field', async () => {
    fetchMock.mockResolvedValue(jsonResponse(PDF));

    const out = await new GotenbergClient().convertDocxToPdf(DOCX, 'report.docx');

    expect(out.equals(PDF)).toBe(true);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe('http://gotenberg:3000/forms/libreoffice/convert');
    expect(init.method).toBe('POST');
    expect(formNames(init)).toEqual(['report.docx']);
    expect((init.body as FormData).getAll('files')[0]).toBeInstanceOf(Blob);
  });

  test('merges report PDF first, then permits, sanitizing file names', async () => {
    fetchMock.mockResolvedValue(jsonResponse(PDF));
    const client = new GotenbergClient();

    const out = await client.mergePdfs(PDF, 'report.pdf', [
      { fileName: 'surat izin!.pdf', bytes: Buffer.from('%PDF-a') },
      { fileName: 'lampiran', bytes: Buffer.from('%PDF-b') },
    ]);

    expect(out.equals(PDF)).toBe(true);
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe('http://gotenberg:3000/forms/pdfengines/merge');
    expect(formNames(init)).toEqual(['report.pdf', 'surat_izin_.pdf', 'lampiran.pdf']);
  });

  test('normalizes a trailing slash in GOTENBERG_URL', async () => {
    process.env.GOTENBERG_URL = 'http://gotenberg:3000/';
    fetchMock.mockResolvedValue(jsonResponse(PDF));

    await new GotenbergClient().convertDocxToPdf(DOCX, 'report.docx');

    expect(fetchMock.mock.calls[0][0]).toBe('http://gotenberg:3000/forms/libreoffice/convert');
  });

  test('falls back to localhost when GOTENBERG_URL is unset', async () => {
    delete process.env.GOTENBERG_URL;
    fetchMock.mockResolvedValue(jsonResponse(PDF));

    await new GotenbergClient().convertDocxToPdf(DOCX, 'report.docx');

    expect(fetchMock.mock.calls[0][0]).toBe('http://localhost:3000/forms/libreoffice/convert');
  });

  test('non-2xx conversion response becomes an upstream failure with status', async () => {
    fetchMock.mockResolvedValue(jsonResponse('', 503));

    const err = await new GotenbergClient().convertDocxToPdf(DOCX, 'report.docx').catch((e) => e);

    expect(err).toBeInstanceOf(GotenbergConversionError);
    expect(err.kind).toBe('upstream');
    expect(err.status).toBe(503);
    expect(err.message).toBe('Gotenberg responded 503');
    expect(err.message).not.toContain('http://');
  });

  test('non-2xx merge response becomes a merge failure with status', async () => {
    fetchMock.mockResolvedValue(jsonResponse('', 500));

    const err = await new GotenbergClient().mergePdfs(PDF, 'report.pdf', []).catch((e) => e);

    expect(err).toBeInstanceOf(GotenbergMergeError);
    expect(err.kind).toBe('upstream');
    expect(err.status).toBe(500);
  });

  test('connection failure becomes a sanitized connection error', async () => {
    fetchMock.mockRejectedValue(Object.assign(new Error('connect ECONNREFUSED 127.0.0.1:3000'), { code: 'ECONNREFUSED' }));

    const err = await new GotenbergClient().convertDocxToPdf(DOCX, 'report.docx').catch((e) => e);

    expect(err).toBeInstanceOf(GotenbergConversionError);
    expect(err.kind).toBe('connection');
    expect(err.causeCode).toBe('ECONNREFUSED');
    expect(err.message).toBe('Gotenberg request failed');
    expect(err.message).not.toContain('127.0.0.1');
  });

  test('abort after the client timeout means a timeout failure', async () => {
    jest.useFakeTimers();
    try {
      fetchMock.mockImplementation(
        (_url: string, init: RequestInit) =>
          new Promise((_resolve, reject) => {
            const signal = init.signal as AbortSignal;
            if (signal.aborted) return reject(Object.assign(new Error('aborted'), { name: 'AbortError' }));
            signal.addEventListener('abort', () => reject(Object.assign(new Error('aborted'), { name: 'AbortError' })));
          }),
      );

      const promise = new GotenbergClient().convertDocxToPdf(DOCX, 'report.docx').catch((e) => e);
      await jest.advanceTimersByTimeAsync(GOTENBERG_TIMEOUT_MS);
      const err = await promise;

      expect(err).toBeInstanceOf(GotenbergConversionError);
      expect(err.kind).toBe('timeout');
      expect(err.message).toContain('90000ms');
    } finally {
      jest.useRealTimers();
    }
  });
});

describe('ReportWorkflowService Gotenberg delegation', () => {
  const FILE = [{ id: 'f1', reportId: 'r1', fileName: 'a.docx', objectKey: 'generated/a.docx' }];

  function makeWorkflow(opts: {
    client: Pick<GotenbergClient, 'convertDocxToPdf' | 'mergePdfs'>;
    files?: any[];
    storage?: Record<string, Buffer>;
    permits?: any[];
  }) {
    const prisma = {
      report: { findUnique: async ({ where }: any) => (where.id === 'r1' ? { id: 'r1' } : null) },
      reportFile: {
        findFirst: async ({ where }: any) => (opts.files ?? FILE).find((f) => f.id === where.id && f.reportId === where.reportId) || null,
        findMany: async () => [],
      },
      reportDevice: { findMany: async () => [] },
      permitAttachment: { findMany: async () => opts.permits ?? [] },
    } as any;
    const storage = {
      read: async (key: string) => {
        if (!opts.storage || !(key in opts.storage)) throw new Error('missing');
        return opts.storage[key];
      },
      exists: async (key: string) => !!opts.storage && key in opts.storage,
    } as any;
    return new ReportWorkflowService(
      prisma,
      {} as any,
      {} as any,
      {} as any,
      {} as any,
      opts.client as GotenbergClient,
      undefined,
      storage,
    );
  }

  const bytes = { 'generated/a.docx': DOCX, 'permit/p1.pdf': Buffer.from('%PDF-permit') };

  test('delegates DOCX conversion to the client and returns the PDF', async () => {
    const convertDocxToPdf = jest.fn(async () => PDF);
    const mergePdfs = jest.fn();
    const svc = makeWorkflow({ client: { convertDocxToPdf, mergePdfs }, storage: bytes });

    const out = await svc.downloadPdf('r1', 'f1');

    expect(convertDocxToPdf).toHaveBeenCalledWith(DOCX, 'a.docx');
    expect(mergePdfs).not.toHaveBeenCalled();
    expect(out).toMatchObject({ fileName: 'a.pdf', mimeType: 'application/pdf' });
    expect(out.buffer.equals(PDF)).toBe(true);
  });

  test('merges permit PDFs through the client, oldest first', async () => {
    const convertDocxToPdf = jest.fn(async () => PDF);
    const merged = Buffer.from('%PDF-merged');
    const mergePdfs = jest.fn(async () => merged);
    const permits = [
      { id: 'p1', objectKey: 'permit/p1.pdf', fileName: 'p1.pdf', createdAt: new Date('2026-09-01') },
      { id: 'p2', objectKey: 'permit/p2.pdf', fileName: 'p2.pdf', createdAt: new Date('2026-09-02') },
    ];
    const svc = makeWorkflow({
      client: { convertDocxToPdf, mergePdfs },
      storage: { ...bytes, 'permit/p2.pdf': Buffer.from('%PDF-permit-2') },
      permits,
    });

    const out = await svc.downloadPdf('r1', 'f1');

    expect(mergePdfs).toHaveBeenCalledTimes(1);
    const [reportPdf, name, payload] = mergePdfs.mock.calls[0] as unknown as [Buffer, string, { fileName: string }[]];
    expect(reportPdf.equals(PDF)).toBe(true);
    expect(name).toBe('a.pdf');
    expect(payload.map((p) => p.fileName)).toEqual(['p1.pdf', 'p2.pdf']);
    expect(out.buffer.equals(merged)).toBe(true);
  });

  test('merge failure maps to PERMIT_MERGE_FAILED with sanitized logging', async () => {
    const warn = jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
    try {
      const client = {
        convertDocxToPdf: async () => PDF,
        mergePdfs: async () => {
          throw new GotenbergMergeError('upstream', 500);
        },
      };
      const svc = makeWorkflow({
        client,
        storage: { ...bytes, 'permit/p1.pdf': Buffer.from('%PDF-permit') },
        permits: [{ id: 'p1', objectKey: 'permit/p1.pdf', fileName: 'p1.pdf' }],
      });

      const err = await svc.downloadPdf('r1', 'f1').catch((e) => e);

      expect(err.getStatus()).toBe(400);
      expect(err.getResponse()).toMatchObject({ code: 'PERMIT_MERGE_FAILED' });
      const logged = warn.mock.calls.map((c) => String(c[0])).join('\n');
      expect(logged).toContain('PDF permit merge failed for fileId=f1');
      expect(logged).not.toContain('http://');
      expect(logged).not.toContain('GOTENBERG_URL=');
    } finally {
      warn.mockRestore();
    }
  });

  test.each([
    ['upstream', 503, 'Gotenberg responded non-2xx (status=503)'],
    ['timeout', undefined, 'timed out after 90000ms'],
    ['connection', undefined, 'connection failure'],
  ])('conversion %s failure maps to PDF_CONVERSION_FAILED (400)', async (kind, status, expectedLog) => {
    const warn = jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
    try {
      const client = {
        convertDocxToPdf: async () => {
          throw new GotenbergConversionError(kind as any, status);
        },
        mergePdfs: jest.fn(),
      };
      const svc = makeWorkflow({ client, storage: bytes });

      const err = await svc.downloadPdf('r1', 'f1').catch((e) => e);

      expect(err.getStatus()).toBe(400);
      expect(err.getResponse()).toMatchObject({
        code: 'PDF_CONVERSION_FAILED',
        message: 'PDF conversion failed: Gotenberg is unreachable. Check GOTENBERG_URL or download DOCX instead.',
      });
      expect(String(warn.mock.calls.map((c) => c[0]).join('\n'))).toContain(expectedLog);
    } finally {
      warn.mockRestore();
    }
  });

  test('does not call the client when the DOCX bytes are missing', async () => {
    const convertDocxToPdf = jest.fn();
    const svc = makeWorkflow({ client: { convertDocxToPdf, mergePdfs: jest.fn() }, storage: {} });

    const err = await svc.downloadPdf('r1', 'f1').catch((e) => e);

    expect(err.getResponse()).toMatchObject({ code: 'FILE_NOT_FOUND' });
    expect(convertDocxToPdf).not.toHaveBeenCalled();
  });

  test('resolves the client through Nest DI and fails fast without it', async () => {
    const baseProviders = [
      { provide: PrismaService, useValue: {} },
      { provide: ReportValidationService, useValue: {} },
      { provide: ReportAssemblyService, useValue: {} },
      { provide: DocxTemplateService, useValue: {} },
      { provide: ReportGeneratorService, useValue: {} },
      { provide: AuditService, useValue: {} },
      { provide: LocalFileStorage, useValue: {} },
    ];


    const moduleRef = await Test.createTestingModule({
      providers: [ReportWorkflowService, GotenbergClient, ...baseProviders],
    }).compile();

    try {
      expect(moduleRef.get(GotenbergClient)).toBeInstanceOf(GotenbergClient);
      expect(moduleRef.get(ReportWorkflowService)).toBeInstanceOf(ReportWorkflowService);
    } finally {
      await moduleRef.close();
    }

    await expect(
      Test.createTestingModule({ providers: [ReportWorkflowService, ...baseProviders] }).compile(),
    ).rejects.toThrow(/GotenbergClient/);
  });
});
