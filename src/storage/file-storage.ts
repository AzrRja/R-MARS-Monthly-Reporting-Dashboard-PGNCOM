import { Inject, Injectable, Optional } from '@nestjs/common';
import * as fs from 'fs';
import * as path from 'path';
import * as crypto from 'crypto';

export interface FileStorage {
  save(relativePath: string, data: Buffer): Promise<string>;
  read(objectKey: string): Promise<Buffer>;
  exists(objectKey: string): Promise<boolean>;
  delete(objectKey: string): Promise<void>;
  resolvePath(objectKey: string): string;
}

const GENERATED_DIR = 'generated';

/**
 * Atomically publish `data` at `target`.
 *
 * Writes to a unique temporary file in the SAME directory (same filesystem),
 * fsyncs and closes it, then renames it onto the final path. A reader either
 * sees the previous file or the fully written file — never a partial one. On
 * failure the temporary file is removed best-effort so no `.tmp` litter remains.
 *
 * This guarantees atomic *filesystem* publication only. It does NOT make the
 * subsequent database write transactional with the file: a crash between the
 * rename and the DB commit can still leave a file without a matching row (or
 * vice-versa). Callers compensate where the architecture supports it.
 */
export function writeFileAtomic(target: string, data: Buffer): void {
  const dir = path.dirname(target);
  const tmp = path.join(dir, `.${path.basename(target)}.${process.pid}.${crypto.randomBytes(6).toString('hex')}.tmp`);
  let fd: number | undefined;
  try {
    fd = fs.openSync(tmp, 'wx');
    fs.writeSync(fd, data, 0, data.length, 0);
    fs.fsyncSync(fd);
    fs.closeSync(fd);
    fd = undefined;
    fs.renameSync(tmp, target);
  } catch (e) {
    if (fd !== undefined) {
      try { fs.closeSync(fd); } catch { /* already closed */ }
    }
    try { if (fs.existsSync(tmp)) fs.unlinkSync(tmp); } catch { /* tmp cleanup best-effort */ }
    throw e;
  }
}

function safeJoin(root: string, rel: string): string {
  const normalized = rel.replace(/\\/g, '/');
  if (normalized.includes('..') || path.isAbsolute(normalized)) {
    throw new Error('FILE_STORAGE_REJECTED: path traversal blocked');
  }
  return path.join(root, normalized);
}

@Injectable()
export class LocalFileStorage implements FileStorage {
  private readonly root: string;

  constructor(@Optional() @Inject('FILE_STORAGE_ROOT') root?: string) {
    this.root = root ?? path.join(process.cwd(), GENERATED_DIR);
  }

  /** Absolute storage root. Read-only accessor for diagnostics/reconciliation. */
  get storageRoot(): string {
    return this.root;
  }

  async save(relativePath: string, data: Buffer): Promise<string> {
    const full = safeJoin(this.root, relativePath);
    fs.mkdirSync(path.dirname(full), { recursive: true });
    // Atomic publish: never expose a partially written final file.
    writeFileAtomic(full, data);
    return full;
  }

  async read(objectKey: string): Promise<Buffer> {
    const full = this.assertInside(objectKey);
    return fs.readFileSync(full);
  }

  async exists(objectKey: string): Promise<boolean> {
    try {
      const full = this.assertInside(objectKey);
      return fs.existsSync(full);
    } catch {
      return false;
    }
  }

  async delete(objectKey: string): Promise<void> {
    const full = this.assertInside(objectKey);
    if (fs.existsSync(full)) fs.unlinkSync(full);
  }

  resolvePath(objectKey: string): string {
    return this.assertInside(objectKey);
  }

  private assertInside(objectKey: string): string {
    if (path.isAbsolute(objectKey)) {
      const rel = path.relative(this.root, objectKey);
      if (rel.startsWith('..') || path.isAbsolute(rel)) {
        throw new Error('FILE_STORAGE_REJECTED: objectKey outside storage root');
      }
      return objectKey;
    }
    return safeJoin(this.root, objectKey);
  }
}
