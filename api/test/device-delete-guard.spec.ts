import { ConflictException, NotFoundException } from '@nestjs/common';
import { DevicesService } from '../src/devices/devices.service';
import { assertAreaAccess } from '../src/devices/area.guard';

/**
 * H3 — device deletion must not silently destroy the condition-history audit
 * trail.
 *
 * Defect under test: `DeviceConditionHistory.device` was declared
 * `onDelete: Cascade` and `DevicesService.remove()` called
 * `prisma.device.delete()` with no guard at all. Deleting a device therefore
 * deleted every row recording what its condition had been and who changed it,
 * with no error, no warning and no way to recover the trail.
 *
 * `ReportDevice.device` was already `ON DELETE RESTRICT`, but nothing in the
 * service pre-checked it either, so that case surfaced as a raw Prisma
 * foreign-key error that `SafeHttpFilter` could only report as an opaque 500.
 *
 * These tests pin the replacement: both dependencies are checked inside one
 * interactive transaction, each refusal carries an explicit count, and the
 * checks run INSIDE the transaction so a concurrent history insert cannot slip
 * between the check and the delete.
 */

type HistoryRow = { id: string; deviceId: string };

function makeDevice(over: Record<string, unknown> = {}) {
  return {
    id: 'd1',
    aliasRaw: '(REG 1) LAMP_OMM 1',
    aliasNormalized: '(REG 1) LAMP_OMM 1',
    location: 'Lampung',
    radioType: 'PNC460 UL',
    serialNumber: '23N07A0001',
    subscribeNumber: '0000161',
    gsmNumber: null,
    imei1: null,
    imei2: null,
    condition: 'BELUM_DIPERIKSA',
    maintenanceNotes: null,
    ...over,
  };
}

const ADMIN = { userId: 'u-admin', role: 'ADMIN', allowedAreas: ['LAMPUNG'] };
const PIC_LAMPUNG = { userId: 'u-pic', role: 'PIC', allowedAreas: ['LAMPUNG'] };
const PIC_MEDAN = { userId: 'u-pic2', role: 'PIC', allowedAreas: ['MEDAN'] };

/**
 * Fake Prisma with a staged interactive transaction.
 *
 * `device.delete` is the only writer, so a throw inside the callback discards
 * it — exactly the property the real `$transaction` provides.
 *
 * One set of model objects is shared between the base client and the `tx`
 * client; only the row store is swapped. That mirrors Prisma closely enough for
 * the tests to monkey-patch `count` and observe whether it was reached through
 * the transaction.
 */
function makePrisma(
  device: Record<string, unknown> | null,
  opts: { history?: HistoryRow[]; snapshots?: string[]; onDelete?: () => void } = {},
) {
  const history = [...(opts.history ?? [])];
  const snapshots = [...(opts.snapshots ?? [])];
  const store = { device, deleted: false };

  // `current` points at the store the shared model API reads. Outside a
  // transaction it is `store`; inside one it is the staged copy.
  let current: typeof store = store;

  const modelApi = {
    device: {
      findUnique: async ({ where }: any) => (current.device && current.device.id === where.id ? current.device : null),
      delete: async ({ where }: any) => {
        opts.onDelete?.();
        if (!current.device || current.device.id !== where.id) throw new Error('device not found');
        current.device = null;
        current.deleted = true;
        return { id: where.id };
      },
    },
    deviceConditionHistory: {
      count: async ({ where }: any) => history.filter((h) => h.deviceId === where.deviceId).length,
    },
    reportDevice: {
      count: async ({ where }: any) => snapshots.filter((d) => d === where.deviceId).length,
    },
  };

  const prisma: any = {
    ...modelApi,
    $transaction: async (arg: any) => {
      if (typeof arg !== 'function') {
        for (const op of arg) await op;
        return undefined;
      }
      // Stage the device row so a throw inside the callback discards the delete.
      const staged: typeof store = { ...store, device: store.device ? { ...store.device } : null };
      const previous = current;
      current = staged;
      try {
        const result = await arg(modelApi);
        store.device = staged.device;
        store.deleted = staged.deleted;
        return result;
      } finally {
        current = previous;
      }
    },
    _store: store,
    _history: history,
    _snapshots: snapshots,
  };
  return prisma;
}

describe('H3 — device delete guard: condition history', () => {
  it('deletes a device with no condition history and no report snapshots', async () => {
    const prisma = makePrisma(makeDevice());
    const svc = new DevicesService(prisma);
    await expect(svc.remove('d1', ADMIN)).resolves.toEqual({ id: 'd1' });
    expect(prisma._store.deleted).toBe(true);
  });

  it('blocks deletion when a single condition-history row exists', async () => {
    const prisma = makePrisma(makeDevice(), {
      history: [{ id: 'h1', deviceId: 'd1' }],
    });
    const svc = new DevicesService(prisma);
    await expect(svc.remove('d1', ADMIN)).rejects.toThrow(ConflictException);
    expect(prisma._store.deleted).toBe(false);
  });

  it('returns the explicit record count for one entry (singular wording)', async () => {
    const prisma = makePrisma(makeDevice(), {
      history: [{ id: 'h1', deviceId: 'd1' }],
    });
    const svc = new DevicesService(prisma);
    await expect(svc.remove('d1', ADMIN)).rejects.toMatchObject({
      response: {
        code: 'DEVICE_HAS_CONDITION_HISTORY',
        message: expect.stringContaining('1 condition history entry'),
      },
    });
  });

  it('returns the explicit record count for many entries (plural wording)', async () => {
    const prisma = makePrisma(makeDevice(), {
      history: [
        { id: 'h1', deviceId: 'd1' },
        { id: 'h2', deviceId: 'd1' },
        { id: 'h3', deviceId: 'd1' },
        { id: 'h4', deviceId: 'd1' },
        { id: 'h5', deviceId: 'd1' },
      ],
    });
    const svc = new DevicesService(prisma);
    await expect(svc.remove('d1', ADMIN)).rejects.toMatchObject({
      response: {
        code: 'DEVICE_HAS_CONDITION_HISTORY',
        message: expect.stringContaining('5 condition history entries'),
      },
    });
    expect(prisma._store.deleted).toBe(false);
  });

  it('names the device alias in the refusal so the operator can identify it', async () => {
    const prisma = makePrisma(makeDevice({ aliasRaw: '(REG 1) LAMP_OMM 42' }), {
      history: [{ id: 'h1', deviceId: 'd1' }],
    });
    const svc = new DevicesService(prisma);
    await expect(svc.remove('d1', ADMIN)).rejects.toMatchObject({
      response: { message: expect.stringContaining('LAMP_OMM 42') },
    });
  });

  it('ignores condition history belonging to OTHER devices', async () => {
    // The guard must be scoped to this device only, or an unrelated device's
    // history would block a legitimate delete.
    const prisma = makePrisma(makeDevice(), {
      history: [
        { id: 'h1', deviceId: 'd2' },
        { id: 'h2', deviceId: 'd9' },
      ],
    });
    const svc = new DevicesService(prisma);
    await expect(svc.remove('d1', ADMIN)).resolves.toEqual({ id: 'd1' });
    expect(prisma._store.deleted).toBe(true);
  });

  it('leaves the condition-history rows themselves untouched when it refuses', async () => {
    const rows = [{ id: 'h1', deviceId: 'd1' }];
    const prisma = makePrisma(makeDevice(), { history: rows });
    const svc = new DevicesService(prisma);
    await expect(svc.remove('d1', ADMIN)).rejects.toThrow(ConflictException);
    expect(prisma._history).toEqual(rows);
    expect(prisma._store.deleted).toBe(false);
  });

  it('throws NotFoundException for an unknown device without opening a transaction', async () => {
    let txOpened = false;
    const prisma = makePrisma(null);
    const inner = prisma.$transaction;
    prisma.$transaction = async (arg: any) => {
      txOpened = true;
      return inner(arg);
    };
    const svc = new DevicesService(prisma);
    await expect(svc.remove('missing', ADMIN)).rejects.toThrow(NotFoundException);
    expect(txOpened).toBe(false);
  });

  it('runs the history check INSIDE the interactive transaction (concurrency fail-safe)', async () => {
    // A history row committed by a concurrent `updateCondition` after the check
    // ran but before the delete would be lost. Running the check inside the
    // transaction means the row lock taken by `device.delete` serialises the two,
    // and the count is observed at delete time.
    let insideTxAtCount = false;
    let txOpen = false;
    const prisma = makePrisma(makeDevice());
    const inner = prisma.$transaction;
    prisma.$transaction = async (arg: any) => {
      txOpen = true;
      try {
        return await inner(arg);
      } finally {
        txOpen = false;
      }
    };
    // Patch the SHARED model API, so this is the function `tx` calls too.
    const historyApi = prisma.deviceConditionHistory;
    historyApi.count = async (args: any) => {
      insideTxAtCount = txOpen;
      return prisma._history.filter((h: HistoryRow) => h.deviceId === args.where.deviceId).length;
    };
    const svc = new DevicesService(prisma);
    await svc.remove('d1', ADMIN);
    expect(insideTxAtCount).toBe(true);
  });

  it('blocks a delete that races a condition-history insert landing before the delete', async () => {
    // Model the race: the count is taken, and before `device.delete` runs a
    // concurrent request commits a history row. Because the count is re-read
    // inside the transaction, the guard still sees it.
    const prisma = makePrisma(makeDevice());
    const inner = prisma.$transaction;
    prisma.$transaction = async (arg: any) => {
      // Commit the racing row BEFORE the callback starts, i.e. before the
      // transaction's first statement runs.
      prisma._history.push({ id: 'h-raced', deviceId: 'd1' });
      return inner(arg);
    };
    const svc = new DevicesService(prisma);
    await expect(svc.remove('d1', ADMIN)).rejects.toMatchObject({
      response: { code: 'DEVICE_HAS_CONDITION_HISTORY' },
    });
    expect(prisma._store.deleted).toBe(false);
  });

  it('deletes through the interactive transaction form, not a bare call', async () => {
    const shapes: string[] = [];
    const prisma = makePrisma(makeDevice());
    const inner = prisma.$transaction;
    prisma.$transaction = async (arg: any) => {
      shapes.push(typeof arg === 'function' ? 'interactive' : 'array');
      return inner(arg);
    };
    const svc = new DevicesService(prisma);
    await svc.remove('d1', ADMIN);
    expect(shapes).toEqual(['interactive']);
  });
});

describe('H3 — device delete guard: report snapshots', () => {
  it('blocks deletion when the device is snapshotted by a report', async () => {
    const prisma = makePrisma(makeDevice(), { snapshots: ['d1'] });
    const svc = new DevicesService(prisma);
    await expect(svc.remove('d1', ADMIN)).rejects.toMatchObject({
      response: {
        code: 'DEVICE_IN_USE_BY_REPORT',
        message: expect.stringContaining('1 report snapshot'),
      },
    });
    expect(prisma._store.deleted).toBe(false);
  });

  it('reports the snapshot count explicitly for many reports', async () => {
    const prisma = makePrisma(makeDevice(), { snapshots: ['d1', 'd1', 'd1'] });
    const svc = new DevicesService(prisma);
    await expect(svc.remove('d1', ADMIN)).rejects.toMatchObject({
      response: { message: expect.stringContaining('3 report snapshots') },
    });
  });

  it('reports condition history before report snapshots when both exist', async () => {
    // The audit trail is the more fundamental reason to refuse, and the count
    // must describe the blocker the caller should resolve first.
    const prisma = makePrisma(makeDevice(), {
      history: [{ id: 'h1', deviceId: 'd1' }],
      snapshots: ['d1'],
    });
    const svc = new DevicesService(prisma);
    await expect(svc.remove('d1', ADMIN)).rejects.toMatchObject({
      response: { code: 'DEVICE_HAS_CONDITION_HISTORY' },
    });
  });

  it('checks the snapshot count inside the same transaction as the delete', async () => {
    let insideTxAtCount = false;
    let txOpen = false;
    const prisma = makePrisma(makeDevice());
    const inner = prisma.$transaction;
    prisma.$transaction = async (arg: any) => {
      txOpen = true;
      try {
        return await inner(arg);
      } finally {
        txOpen = false;
      }
    };
    // Patch the SHARED model API, so this is the function `tx` calls too.
    prisma.reportDevice.count = async (args: any) => {
      insideTxAtCount = txOpen;
      return prisma._snapshots.filter((d: string) => d === args.where.deviceId).length;
    };
    const svc = new DevicesService(prisma);
    await svc.remove('d1', ADMIN);
    expect(insideTxAtCount).toBe(true);
  });
});

describe('H3 — device delete guard: authorization is unchanged', () => {
  it('still enforces area access before any destructive work', async () => {
    const prisma = makePrisma(makeDevice());
    const svc = new DevicesService(prisma);
    // PIC outside the device's area must be refused before a transaction opens.
    expect(() => assertAreaAccess(PIC_MEDAN, 'Lampung')).toThrow();
    await expect(svc.remove('d1', PIC_MEDAN)).rejects.toThrow();
    expect(prisma._store.deleted).toBe(false);
  });

  it('allows an authorized PIC to delete a history-free, unreferenced device', async () => {
    const prisma = makePrisma(makeDevice());
    const svc = new DevicesService(prisma);
    await expect(svc.remove('d1', PIC_LAMPUNG)).resolves.toEqual({ id: 'd1' });
    expect(prisma._store.deleted).toBe(true);
  });

  it('does not delete when authorization fails, even with no dependencies', async () => {
    const prisma = makePrisma(makeDevice());
    const svc = new DevicesService(prisma);
    await expect(svc.remove('d1', PIC_MEDAN)).rejects.toThrow();
    expect(prisma._store.deleted).toBe(false);
    expect(prisma._history).toEqual([]);
  });
});
