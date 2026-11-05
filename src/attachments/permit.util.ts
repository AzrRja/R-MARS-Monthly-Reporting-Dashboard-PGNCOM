// Permit attachment policy — reused by upload validation and tests.
// Mirrors the existing CreatePermitAttachmentDto rules (AGENTS §15: permit is a
// scanned document, so PDF/image only) and the DTO `fileSize` @Max of 10MB.
export const PERMIT_MIME_ALLOW = ['application/pdf', 'image/jpeg', 'image/png'] as const;
export const PERMIT_MAX_BYTES = 10 * 1024 * 1024; // 10MB — matches DTO @Max

export type PermitKind = 'pdf' | 'png' | 'jpeg';

/**
 * Sniff the real content type from the leading bytes.
 * Extensions and client MIME are never trusted alone.
 */
export function detectPermitKind(buf: Buffer): PermitKind | null {
  if (buf.length >= 5 && buf[0] === 0x25 && buf[1] === 0x50 && buf[2] === 0x44 && buf[3] === 0x46) return 'pdf'; // %PDF
  if (buf.length > 8 && buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) return 'png';
  if (buf.length > 2 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'jpeg'; // JPEG SOI
  return null;
}

export const PERMIT_KIND_MIME: Record<PermitKind, string> = {
  pdf: 'application/pdf',
  png: 'image/png',
  jpeg: 'image/jpeg',
};

export const PERMIT_KIND_EXT: Record<PermitKind, string> = {
  pdf: 'pdf',
  png: 'png',
  jpeg: 'jpg',
};
