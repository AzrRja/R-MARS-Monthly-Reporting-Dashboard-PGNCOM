import { Injectable } from '@nestjs/common';

export type PreviewEntry = { buffer: Buffer; sourceFileName: string; at: number };

export interface PreviewStore {
  save(key: string, entry: PreviewEntry): void;
  get(key: string): PreviewEntry | undefined;
  delete(key: string): void;
  exists(key: string): boolean;
}

const PREVIEW_TTL_MS = 30 * 60 * 1000;

@Injectable()
export class MemoryPreviewStore implements PreviewStore {
  private readonly cache = new Map<string, PreviewEntry>();

  private prune() {
    const now = Date.now();
    for (const [k, v] of this.cache) {
      if (now - v.at > PREVIEW_TTL_MS) this.cache.delete(k);
    }
  }

  save(key: string, entry: PreviewEntry): void {
    this.prune();
    this.cache.set(key, { buffer: Buffer.from(entry.buffer), sourceFileName: entry.sourceFileName, at: Date.now() });
  }

  get(key: string): PreviewEntry | undefined {
    const e = this.cache.get(key);
    if (!e) return undefined;
    if (Date.now() - e.at > PREVIEW_TTL_MS) {
      this.cache.delete(key);
      return undefined;
    }
    return e;
  }

  delete(key: string): void {
    this.cache.delete(key);
  }

  exists(key: string): boolean {
    return this.get(key) !== undefined;
  }
}
