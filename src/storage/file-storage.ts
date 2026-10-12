import { Inject, Injectable, Optional } from '@nestjs/common';
import * as fs from 'fs';
import * as path from 'path';

export interface FileStorage {
  save(relativePath: string, data: Buffer): Promise<string>;
  read(objectKey: string): Promise<Buffer>;
  exists(objectKey: string): Promise<boolean>;
  delete(objectKey: string): Promise<void>;
  resolvePath(objectKey: string): string;
}

const GENERATED_DIR = 'generated';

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

  async save(relativePath: string, data: Buffer): Promise<string> {
    const full = safeJoin(this.root, relativePath);
    fs.mkdirSync(path.dirname(full), { recursive: true });
    fs.writeFileSync(full, data);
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
