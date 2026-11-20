import { Injectable, Logger } from '@nestjs/common';
import * as fs from 'fs';
import * as path from 'path';
import { PrismaService } from '../prisma/prisma.service';
import { LocalFileStorage } from './file-storage';

export type ReconcileCategory =
  | 'ORPHAN_FILE'      // file on disk with no metadata row
  | 'MISSING_FILE'     // metadata row whose file is absent
  | 'OUT_OF_ROOT'      // metadata key escaping the storage root (absolute/traversal)
  | 'TEMP_FILE';       // leftover atomic-write temp file

export type ReconcileFinding = {
  category: ReconcileCategory;
  entity: 'ReportFile' | 'PermitAttachment' | 'ReportEvidence' | 'FILE';
  /** Safe, non-secret identifier: DB row id, or the relative file key. */
  ref: string;
  /** Relative path within the storage root. Never an absolute server path. */
  relativePath: string;
  /** Owning report id when the metadata row provides one. */
  reportId?: string;
  detail: string;
};

export type ReconcileResult = {
  rootConfigured: boolean;
  scannedFiles: number;
  metadataRows: number;
  findings: ReconcileFinding[];
  warnings: string[];
  generatedAt: string;
};

/** Matches the temp name produced by writeFileAtomic: .<name>.<pid>.<hex>.tmp */
const TEMP_RE = /^\..+\.[0-9]+\.[0-9a-f]{12}\.tmp$/;

/**
 * Read-only reconciliation between stored files and database metadata.
 *
 * This service NEVER mutates files or database rows. It only lists directories,
 * stat()s paths, and runs read-only queries. Symlinks are never followed: real
 * paths are resolved and any path whose real location escapes the storage root
 * is skipped (not followed).
 *
 * Race conditions: a file or row may change between the directory scan and the
 * metadata query, so a finding is a point-in-time observation, not a guarantee.
 * A file written after the scan but before the query can appear as ORPHAN_FILE,
 * and a row deleted mid-run can appear as MISSING_FILE. Re-run to confirm.
 */
@Injectable()
export class StorageReconciliationService {
  private readonly logger = new Logger('StorageReconcile');

  constructor(private readonly prisma: PrismaService, private readonly storage: LocalFileStorage) {}

  async reconcile(): Promise<ReconcileResult> {
    const findings: ReconcileFinding[] = [];
    const warnings: string[] = [];
    const root = this.storage.storageRoot;

    const rootOk = this.checkRoot(root, warnings);

    // 1. Filesystem scan (only if root is usable).
    const onDisk = new Set<string>();
    if (rootOk) {
      this.walk(root, root, onDisk, warnings);
    }

    // 2. Metadata collection (read-only). Each query failure is explicit.
    const referenced = new Map<string, { entity: ReconcileFinding['entity']; ref: string; reportId?: string }>();
    const metadata: { entity: ReconcileFinding['entity']; ref: string; objectKey: string; reportId?: string }[] = [];

    await this.collect('ReportFile', metadata, warnings, () =>
      this.prisma.reportFile.findMany({ select: { id: true, objectKey: true, reportId: true } }).then((r) => r.map((x) => ({ ref: x.id, objectKey: x.objectKey, reportId: x.reportId }))),
    );
    await this.collect('PermitAttachment', metadata, warnings, () =>
      this.prisma.permitAttachment.findMany({ select: { id: true, objectKey: true, reportId: true } }).then((r) => r.map((x) => ({ ref: x.id, objectKey: x.objectKey, reportId: x.reportId }))),
    );
    await this.collect('ReportEvidence', metadata, warnings, () =>
      this.prisma.reportEvidence.findMany({ select: { id: true, objectKey: true, reportId: true } }).then((r) => r.map((x) => ({ ref: x.id, objectKey: x.objectKey, reportId: x.reportId }))),
    );

    const seen = new Set<string>();
    const add = (f: ReconcileFinding) => {
      const key = `${f.category}|${f.entity}|${f.ref}|${f.relativePath}`;
      if (seen.has(key)) return; // duplicate suppression
      seen.add(key);
      findings.push(f);
    };

    // 3. Classify each metadata row.
    for (const m of metadata) {
      const rel = this.toRelative(root, m.objectKey);
      if (rel === null) {
        add({
          category: 'OUT_OF_ROOT',
          entity: m.entity,
          ref: m.ref,
          relativePath: this.safeDisplay(m.objectKey),
          reportId: m.reportId,
          detail: 'metadata key is absolute or escapes the storage root',
        });
        continue;
      }
      referenced.set(this.normKey(rel), { entity: m.entity, ref: m.ref, reportId: m.reportId });
      if (!onDisk.has(this.normKey(rel))) {
        add({
          category: 'MISSING_FILE',
          entity: m.entity,
          ref: m.ref,
          relativePath: rel,
          reportId: m.reportId,
          detail: 'metadata row has no corresponding file on storage',
        });
      }
    }

    // 4. Classify each file on disk.
    for (const rel of onDisk) {
      const base = path.basename(rel);
      if (TEMP_RE.test(base)) {
        add({
          category: 'TEMP_FILE',
          entity: 'FILE',
          ref: rel,
          relativePath: rel,
          detail: 'leftover atomic-write temp file from an interrupted operation',
        });
        continue;
      }
      if (!referenced.has(this.normKey(rel))) {
        add({
          category: 'ORPHAN_FILE',
          entity: 'FILE',
          ref: rel,
          relativePath: rel,
          detail: 'file on storage has no matching metadata row',
        });
      }
    }

    return {
      rootConfigured: rootOk,
      scannedFiles: onDisk.size,
      metadataRows: metadata.length,
      findings,
      warnings,
      generatedAt: new Date().toISOString(),
    };
  }

  /** Explicitly report a missing/unreadable root rather than throwing. */
  private checkRoot(root: string, warnings: string[]): boolean {
    try {
      const st = fs.statSync(root);
      if (!st.isDirectory()) {
        warnings.push('storage root is not a directory');
        return false;
      }
      return true;
    } catch {
      warnings.push('storage root does not exist or is unreadable');
      return false;
    }
  }

  /**
   * Iteratively walk the root. Never follows symlinks: entries whose real path
   * escapes the root are skipped. Unreadable subdirectories are recorded as
   * warnings and skipped. Only directory entries are collected (no file reads).
   */
  private walk(root: string, dir: string, out: Set<string>, warnings: string[]): void {
    let entries: fs.Dirent[];
    try {
      entries = fs.readdirSync(dir, { withFileTypes: true });
    } catch {
      warnings.push(`unreadable directory: ${this.relFromRoot(root, dir)}`);
      return;
    }
    for (const e of entries) {
      const abs = path.join(dir, e.name);
      // Skip symlinks entirely — never follow outside the root.
      if (e.isSymbolicLink()) {
        warnings.push(`skipped symlink: ${this.relFromRoot(root, abs)}`);
        continue;
      }
      if (e.isDirectory()) {
        this.walk(root, abs, out, warnings);
      } else if (e.isFile()) {
        // Defense in depth: confirm the real path is still inside root.
        if (this.isInsideRoot(root, abs)) out.add(this.relFromRoot(root, abs));
      }
    }
  }

  private async collect(
    entity: ReconcileFinding['entity'],
    acc: { entity: ReconcileFinding['entity']; ref: string; objectKey: string; reportId?: string }[],
    warnings: string[],
    q: () => Promise<{ ref: string; objectKey: string; reportId?: string }[]>,
  ): Promise<void> {
    try {
      const rows = await q();
      for (const r of rows) acc.push({ entity, ref: r.ref, objectKey: r.objectKey, reportId: r.reportId });
    } catch (e: any) {
      warnings.push(`metadata query failed for ${entity}: ${e?.code ?? e?.name ?? 'error'}`);
    }
  }

  /** Convert a stored objectKey to a normalized relative key, or null if out of root. */
  private toRelative(root: string, objectKey: string): string | null {
    if (!objectKey || typeof objectKey !== 'string') return null;
    if (path.isAbsolute(objectKey)) {
      if (!this.isInsideRoot(root, objectKey)) return null;
      return this.relFromRoot(root, objectKey);
    }
    const norm = objectKey.replace(/\\/g, '/');
    if (norm.split('/').includes('..')) return null;
    return norm.replace(/^\.?\//, '');
  }

  private isInsideRoot(root: string, abs: string): boolean {
    const rel = path.relative(root, abs);
    return rel !== '' && !rel.startsWith('..') && !path.isAbsolute(rel);
  }

  private relFromRoot(root: string, abs: string): string {
    return path.relative(root, abs).split(path.sep).join('/');
  }

  private normKey(rel: string): string {
    return rel.replace(/\\/g, '/').replace(/^\.?\//, '');
  }

  /** Never echo an absolute path to callers; collapse to a safe label. */
  private safeDisplay(objectKey: string): string {
    const base = objectKey.replace(/\\/g, '/').split('/').pop() || '';
    return base ? `[outside-root]/${base}` : '[outside-root]';
  }
}
