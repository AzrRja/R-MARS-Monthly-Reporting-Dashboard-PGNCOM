import { BadRequestException } from '@nestjs/common';
import { ReportsService } from '../src/reports/reports.service';

/**
 * H1 — Atomic report snapshot.
 *
 * Defect under test: `_executeSnapshot` ran the version bump and the
 * `report_devices` / `report_files` deletions inside `$transaction([...])`,
 * then called `reportDevice.createMany` AFTER the transaction had closed.
 * A failure in that trailing insert (unique violation, null in a NOT NULL
 * snapshot column, dropped connection, process restart) left the report with
 * zero devices, every section entry cascaded away, and reportVersion already
 * incremented.
 *
 * These tests use an in-memory fake Prisma that models the transaction
 * boundary: operations issued through the interactive `tx` client are staged
 * and only applied on commit, so a throw inside the callback discards them all.
 * They do NOT exercise real PostgreSQL transactional behaviour.
 */

type Dev = {
  id: string; aliasRaw: string; aliasNormalized: string | null; location: string;
  radioType: string; serialNumber: string; subscribeNumber: string; gsmNumber: string | null;
  imei1: string | null; imei2: string | null; condition: string; maintenanceNotes: string | null;
};

function dev(i: number, over: Partial<Dev> = {}): Dev {
  return {
    id: `d${i}`,
    aliasRaw: `(REG 1) LAMP_OMM ${i}`,
    aliasNormalized: `(REG 1) LAMP_OMM ${i}`,
    location: 'Lampung',
    radioType: 'PNC460 UL',
    serialNumber: `23N07A000${i}`,
    subscribeNumber: `000016${i}`,
    gsmNumber: `0811812793${String(i).padStart(2, '0')}`,
    imei1: null,
    imei2: null,
    condition: 'BELUM_DIPERIKSA',
    maintenanceNotes: null,
    ...over,
  };
}

/**
 * Fake Prisma with a staged transaction.
 *
 * `snapshot()` returns a deep copy of the report_devices rows so callers can
 * assert "previous data intact" after a rollback.
 */
function makePrisma(report: any, devices: Dev[], opts: {
  failCreateMany?: boolean;
  onDeviceFindMany?: () => void;
  onCreateMany?: (rows: any[]) => void;
} = {}) {
  const store = {
    reports: [report],
    devices,
    reportDevices: [] as any[],
    reportFiles: [] as any[],
    txDepth: 0,
  };

  const modelApi = (s: typeof store) => ({
    report: {
      findUnique: async ({ where }: any) => s.reports.find(r => r.id === where.id) || null,
      update: async ({ where, data }: any) => {
        const r = s.reports.find(x => x.id === where.id);
        if (!r) throw new Error('report not found');
        if (data.reportVersion?.increment) r.reportVersion += data.reportVersion.increment;
        return { ...r };
      },
    },
    device: {
      findMany: async () => {
        opts.onDeviceFindMany?.();
        return s.devices;
      },
    },
    reportDevice: {
      findMany: async ({ where }: any) =>
        s.reportDevices.filter(d => !where?.reportId || d.reportId === where.reportId).map(d => ({ ...d })),
      deleteMany: async ({ where }: any) => {
        const before = s.reportDevices.length;
        s.reportDevices = s.reportDevices.filter(d => !where?.reportId || d.reportId !== where.reportId);
        return { count: before - s.reportDevices.length };
      },
      createMany: async ({ data }: any) => {
        if (opts.failCreateMany) {
          // Mirrors Prisma P2002 (unique violation) / P2011 (null in NOT NULL).
          throw Object.assign(new Error('Unique constraint failed on report_devices'), { code: 'P2002' });
        }
        opts.onCreateMany?.(data);
        // Model the @@unique([reportId, deviceId]) index.
        for (const row of data) {
          if (s.reportDevices.some(e => e.reportId === row.reportId && e.deviceId === row.deviceId)) {
            throw Object.assign(new Error('Unique constraint failed on report_devices'), { code: 'P2002' });
          }
        }
        s.reportDevices.push(...data.map((d: any) => ({ ...d, id: `rd-${d.deviceId}` })));
        return { count: data.length };
      },
    },
    reportFile: {
      deleteMany: async ({ where }: any) => {
        const before = s.reportFiles.length;
        s.reportFiles = s.reportFiles.filter(f => !where?.reportId || f.reportId !== where.reportId);
        return { count: before - s.reportFiles.length };
      },
    },
  });

  const base = modelApi(store);
  const prisma: any = {
    ...base,
    $transaction: async (arg: any) => {
      // Interactive form: run the callback against a STAGED view. Every write
      // goes to a scratch copy; the real store is replaced only on success.
      // `devices` is staged too, because the snapshot now reads the device
      // master INSIDE the transaction (TOCTOU fix) — a staged read must observe
      // the same view the writes see.
      if (typeof arg === 'function') {
        const staged = JSON.parse(JSON.stringify({ reports: store.reports, devices: store.devices, reportDevices: store.reportDevices, reportFiles: store.reportFiles }));
        const scratch = { reports: staged.reports, devices: staged.devices, reportDevices: staged.reportDevices, reportFiles: staged.reportFiles };
        const tx = modelApi(scratch as any);
        const result = await arg(tx);
        store.reports = scratch.reports;
        store.devices = scratch.devices;
        store.reportDevices = scratch.reportDevices;
        store.reportFiles = scratch.reportFiles;
        return result;
      }
      for (const op of arg) await op;
    },
    _store: store,
    _snapshot: () => store.reportDevices.map(d => ({ ...d })),
    _reportVersion: () => store.reports[0].reportVersion,
  };
  return prisma;
}

const LAMP_REPORT = {
  id: 'r-lamp', region: 'REGION I', area: 'LAMPUNG',
  periodStart: new Date('2026-08-21'), periodEnd: new Date('2026-09-20'),
  contractNumber: '061200.PK/HK.02/OMM/2024', templateVersion: 'tplhash',
  reportVersion: 1, status: 'DRAFT', generatedAt: null, createdAt: new Date(), updatedAt: new Date(),
};

describe('H1 — atomic report snapshot', () => {
  it('1. successful snapshot replaces the previous snapshot in one transaction', async () => {
    const prisma = makePrisma({ ...LAMP_REPORT }, [dev(1), dev(2), dev(3)]);
    const svc = new ReportsService(prisma);
    const out = await svc.snapshotReportInternal('r-lamp');
    expect(out).toHaveLength(3);
    expect(out.map((d: any) => d.deviceId).sort()).toEqual(['d1', 'd2', 'd3']);
    // Version bumped exactly once, and the new rows are the only rows present.
    expect(prisma._reportVersion()).toBe(2);
    expect(prisma._store.reportDevices).toHaveLength(3);
    // Snapshot fields copied verbatim (AGENTS §7).
    expect(out[0]).toMatchObject({
      aliasRaw: '(REG 1) LAMP_OMM 1', serialNumberRaw: '23N07A0001',
      subscribeNumberRaw: '0000161', locationRaw: 'Lampung', radioTypeRaw: 'PNC460 UL',
      groupingChannelRaw: null, conditionSnapshot: 'BELUM_DIPERIKSA',
    });
  });

  it('2. re-snapshot replaces rows rather than accumulating them', async () => {
    const prisma = makePrisma({ ...LAMP_REPORT }, [dev(1), dev(2)]);
    const svc = new ReportsService(prisma);
    await svc.snapshotReportInternal('r-lamp');
    // Master shrinks to one device.
    prisma._store.devices = [dev(1)];
    const out = await svc.snapshotReportInternal('r-lamp');
    expect(out).toHaveLength(1);
    expect(out[0].deviceId).toBe('d1');
    expect(prisma._reportVersion()).toBe(3);
  });

  it('3. invalid snapshot row (missing subscribeNumber) aborts BEFORE deleting', async () => {
    const prisma = makePrisma({ ...LAMP_REPORT }, [
      dev(1),
      dev(2, { subscribeNumber: '' }),
      dev(3),
    ]);
    const svc = new ReportsService(prisma);
    await expect(svc.snapshotReportInternal('r-lamp')).rejects.toThrow(BadRequestException);
    // Nothing was written and no version bump happened.
    expect(prisma._store.reportDevices).toHaveLength(0);
    expect(prisma._reportVersion()).toBe(1);
  });

  it('4. null in a NOT NULL snapshot column (aliasRaw) is rejected pre-delete', async () => {
    // An area with no configured alias prefixes resolves by location, so the
    // corrupted row is not filtered out and reaches the snapshot builder.
    const report = { ...LAMP_REPORT, area: 'JAMBI' };
    const prisma = makePrisma(report, [
      { ...dev(1), location: 'Jambi' },
      { ...dev(2), location: 'Jambi', aliasRaw: null as any },
    ]);
    const svc = new ReportsService(prisma);
    await expect(svc.snapshotReportInternal('r-lamp')).rejects.toThrow(/aliasRaw/);
    expect(prisma._store.reportDevices).toHaveLength(0);
    expect(prisma._reportVersion()).toBe(1);
  });

  it('4b. null subscribeNumber via the alias-prefix path is also rejected', async () => {
    const prisma = makePrisma({ ...LAMP_REPORT }, [
      dev(1),
      dev(2, { subscribeNumber: null as any }),
    ]);
    const svc = new ReportsService(prisma);
    await expect(svc.snapshotReportInternal('r-lamp')).rejects.toThrow(/subscribeNumberRaw/);
    expect(prisma._store.reportDevices).toHaveLength(0);
    expect(prisma._reportVersion()).toBe(1);
  });

  it('5. duplicate device in the batch is rejected, never silently skipped', async () => {
    const prisma = makePrisma({ ...LAMP_REPORT }, [dev(1), dev(1)]);
    const svc = new ReportsService(prisma);
    await expect(svc.snapshotReportInternal('r-lamp')).rejects.toThrow(/d1/);
    expect(prisma._store.reportDevices).toHaveLength(0);
    expect(prisma._reportVersion()).toBe(1);
  });

  it('6. createMany failure rolls back the deletion AND the version bump', async () => {
    // Seed a previous snapshot that must survive the failure.
    const prisma = makePrisma({ ...LAMP_REPORT }, [dev(1), dev(2)], { failCreateMany: true });
    prisma._store.reportDevices = [
      { id: 'rd-old-1', reportId: 'r-lamp', deviceId: 'd9', aliasRaw: 'OLD', subscribeNumberRaw: '0000169' },
    ];
    const svc = new ReportsService(prisma);

    await expect(svc.snapshotReportInternal('r-lamp')).rejects.toThrow(/Unique constraint/);

    // The previous snapshot is intact — this is the H1 data-loss regression.
    expect(prisma._store.reportDevices).toHaveLength(1);
    expect(prisma._store.reportDevices[0].id).toBe('rd-old-1');
    expect(prisma._store.reportDevices[0].aliasRaw).toBe('OLD');
    // reportVersion must NOT have advanced.
    expect(prisma._reportVersion()).toBe(1);
  });

  it('7. reportFile rows are deleted in the same transaction (rolled back together)', async () => {
    const prisma = makePrisma({ ...LAMP_REPORT }, [dev(1)], { failCreateMany: true });
    prisma._store.reportFiles = [{ id: 'rf1', reportId: 'r-lamp', fileName: 'x.docx' }];
    const svc = new ReportsService(prisma);
    await expect(svc.snapshotReportInternal('r-lamp')).rejects.toThrow();
    expect(prisma._store.reportFiles).toHaveLength(1);
  });

  it('8. empty device set still produces a consistent (empty) snapshot', async () => {
    const prisma = makePrisma({ ...LAMP_REPORT }, []);
    const svc = new ReportsService(prisma);
    const out = await svc.snapshotReportInternal('r-lamp');
    expect(out).toEqual([]);
    expect(prisma._reportVersion()).toBe(2);
  });

  it('9. authorization is still enforced before any destructive work', async () => {
    const prisma = makePrisma({ ...LAMP_REPORT }, [dev(1)]);
    const svc = new ReportsService(prisma);
    await expect(svc.snapshotReport('r-lamp', { role: 'VIEWER', allowedAreas: ['LAMPUNG'] }))
      .rejects.toThrow('No access to this report');
    await expect(svc.snapshotReport('r-lamp', { role: 'PIC', allowedAreas: ['MEDAN'] }))
      .rejects.toThrow('No access to this report');
    await expect(svc.snapshotReport('r-lamp', { role: 'PIC' }))
      .rejects.toThrow('No access to this report');
    // No transaction ran at all.
    expect(prisma._store.reportDevices).toHaveLength(0);
    expect(prisma._reportVersion()).toBe(1);
  });

  it('10. PIC with the assigned area can still snapshot', async () => {
    const prisma = makePrisma({ ...LAMP_REPORT }, [dev(1)]);
    const svc = new ReportsService(prisma);
    const out = await svc.snapshotReport('r-lamp', { role: 'PIC', allowedAreas: ['LAMPUNG'] });
    expect(out).toHaveLength(1);
    expect(prisma._reportVersion()).toBe(2);
  });

  it('11. unknown report is rejected before any destructive work', async () => {
    const prisma = makePrisma({ ...LAMP_REPORT }, [dev(1)]);
    const svc = new ReportsService(prisma);
    await expect(svc.snapshotReportInternal('missing')).rejects.toThrow('report not found');
    expect(prisma._reportVersion()).toBe(1);
  });

  it('12. snapshot uses the interactive transaction form (single atomic unit)', async () => {
    const prisma = makePrisma({ ...LAMP_REPORT }, [dev(1)]);
    const shapes: string[] = [];
    const wrapped = {
      ...prisma,
      $transaction: async (arg: any) => {
        shapes.push(typeof arg === 'function' ? 'interactive' : 'array');
        return prisma.$transaction(arg);
      },
    };
    const svc = new ReportsService(wrapped);
    await svc.snapshotReportInternal('r-lamp');
    expect(shapes).toEqual(['interactive']);
  });

  it('13. snapshot reads the device master INSIDE the transaction (no TOCTOU window)', async () => {
    // The device read used to happen before the transaction opened, so a
    // concurrent master write could land between validation and the destructive
    // statements and the rows inserted were not the rows that were validated.
    let reads = 0;
    let insideTxAtRead = false;
    let txOpen = false;
    const prisma = makePrisma({ ...LAMP_REPORT }, [dev(1)], {
      onDeviceFindMany: () => { reads++; insideTxAtRead = txOpen; },
    });
    const wrapped = {
      ...prisma,
      $transaction: async (arg: any) => {
        txOpen = true;
        try {
          return await prisma.$transaction(arg);
        } finally {
          txOpen = false;
        }
      },
    };
    const svc = new ReportsService(wrapped);
    await svc.snapshotReportInternal('r-lamp');
    // Exactly one master read, issued while the transaction is open.
    expect(reads).toBe(1);
    expect(insideTxAtRead).toBe(true);
  });

  it('14. rows inserted are exactly the rows that were validated', async () => {
    // Validation must run against the same row objects that get inserted, not a
    // stale copy taken before the transaction.
    const inserted: any[] = [];
    const prisma = makePrisma({ ...LAMP_REPORT }, [dev(1), dev(2)], {
      onCreateMany: (rows) => inserted.push(...rows),
    });
    const svc = new ReportsService(prisma);
    const out = await svc.snapshotReportInternal('r-lamp');
    expect(out).toHaveLength(2);
    expect(inserted).toHaveLength(2);
    expect(inserted.map((r) => r.deviceId).sort()).toEqual(['d1', 'd2']);
    // Every inserted row carries the snapshotted condition/maintenance columns.
    for (const row of inserted) {
      expect(row.conditionSnapshot).toBe('BELUM_DIPERIKSA');
      expect(row.maintenanceNotesSnapshot).toBeNull();
    }
  });
});
