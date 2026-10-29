import { Injectable } from '@nestjs/common';

/**
 * Client-side bound for every Gotenberg request.
 *
 * Rationale: Gotenberg is started with `--api-timeout=60s`, so it returns a
 * 503 at ~60s for a conversion that runs too long. The API previously had no
 * outer timeout at all, so a hung socket could block the request indefinitely.
 * 90s deliberately exceeds Gotenberg's 60s so the client waits for Gotenberg's
 * own 503 response (a diagnosable, structured failure) instead of aborting
 * first — while still bounding the request. No other server/proxy timeout
 * exists in this application (verified in `main.ts`), so this is the only
 * upper bound on the PDF request path.
 */
export const GOTENBERG_TIMEOUT_MS = 90_000;

export type GotenbergFailureKind = 'upstream' | 'timeout' | 'connection';

/** Transport-level failure. Carries no URL, headers, or upstream body. */
export class GotenbergError extends Error {
  constructor(
    readonly kind: GotenbergFailureKind,
    readonly status?: number,
    readonly causeCode?: string,
  ) {
    super(GotenbergError.describe(kind, status));
    this.name = 'GotenbergError';
  }

  private static describe(kind: GotenbergFailureKind, status?: number): string {
    if (kind === 'upstream') return `Gotenberg responded ${status}`;
    if (kind === 'timeout') return `Gotenberg request timed out after ${GOTENBERG_TIMEOUT_MS}ms`;
    return 'Gotenberg request failed';
  }
}

export class GotenbergConversionError extends GotenbergError {
  constructor(kind: GotenbergFailureKind, status?: number, causeCode?: string) {
    super(kind, status, causeCode);
    this.name = 'GotenbergConversionError';
  }
}

export class GotenbergMergeError extends GotenbergError {
  constructor(kind: GotenbergFailureKind, status?: number, causeCode?: string) {
    super(kind, status, causeCode);
    this.name = 'GotenbergMergeError';
  }
}

export interface PdfPermit {
  fileName: string;
  bytes: Buffer;
}

const DOCX_MIME = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
const PDF_MIME = 'application/pdf';

@Injectable()
export class GotenbergClient {
  /**
   * Reads `GOTENBERG_URL` per request so deployments (and tests) can change it
   * without rebuilding the client. Trailing slash is normalized once here.
   */
  baseUrl(): string {
    return (process.env.GOTENBERG_URL || 'http://localhost:3000').replace(/\/$/, '');
  }

  async convertDocxToPdf(docx: Buffer, fileName: string): Promise<Buffer> {
    const form = new FormData();
    form.append('files', new Blob([new Uint8Array(docx)], { type: DOCX_MIME }), fileName);
    return this.post('/forms/libreoffice/convert', form, (kind, status, causeCode) => new GotenbergConversionError(kind, status, causeCode));
  }

  /** Appends permit PDFs after the converted report PDF, preserving order. */
  async mergePdfs(reportPdf: Buffer, reportName: string, permits: PdfPermit[]): Promise<Buffer> {
    const form = new FormData();
    form.append('files', new Blob([new Uint8Array(reportPdf)], { type: PDF_MIME }), reportName);
    for (const permit of permits) {
      const safeName = (permit.fileName || 'permit.pdf').replace(/[^A-Za-z0-9._-]/g, '_');
      const name = safeName.endsWith('.pdf') ? safeName : `${safeName}.pdf`;
      form.append('files', new Blob([new Uint8Array(permit.bytes)], { type: PDF_MIME }), name);
    }
    return this.post('/forms/pdfengines/merge', form, (kind, status, causeCode) => new GotenbergMergeError(kind, status, causeCode));
  }

  private async post(
    endpoint: string,
    form: FormData,
    wrap: (kind: GotenbergFailureKind, status?: number, causeCode?: string) => GotenbergError,
  ): Promise<Buffer> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), GOTENBERG_TIMEOUT_MS);
    try {
      const res = await fetch(`${this.baseUrl()}${endpoint}`, {
        method: 'POST',
        body: form,
        signal: controller.signal,
      });
      if (!res.ok) throw wrap('upstream', res.status);
      return Buffer.from(await res.arrayBuffer());
    } catch (e) {
      if (e instanceof GotenbergError) throw e;
      const err = e as { name?: string; code?: string } | undefined;
      const kind: GotenbergFailureKind = err?.name === 'AbortError' ? 'timeout' : 'connection';
      throw wrap(kind, undefined, err?.code ?? err?.name);
    } finally {
      clearTimeout(timer);
    }
  }
}
