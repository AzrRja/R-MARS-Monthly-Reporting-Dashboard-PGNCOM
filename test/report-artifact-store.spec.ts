import { createHash } from 'crypto';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import { Test } from '@nestjs/testing';
import { ReportArtifactStore } from '../src/report-generator/report-artifact-store';
import { ReportGeneratorService } from '../src/report-generator/report-generator.service';
import { DocxTemplateService } from '../src/report-generator/docx-template.service';
import { PermitService } from '../src/report-generator/permit.service';
import { DocxStructureValidator } from '../src/report-generator/validation/docx-structure.validator';
import { DocxFidelityValidator } from '../src/report-generator/validation/docx-fidelity.validator';
import { Section21Service } from '../src/report-generator/section/section-21.service';
import { Section22Service } from '../src/report-generator/section/section-22.service';
import { Section23Service } from '../src/report-generator/section/section-23.service';
import { Section24Service } from '../src/report-generator/section/section-24.service';
import { Section25Service } from '../src/report-generator/section/section-25.service';
import { Section26Service } from '../src/report-generator/section/section-26.service';
import { Section27Service } from '../src/report-generator/section/section-27.service';
import { ReportAssemblyService } from '../src/report-assembly/report-assembly.service';
import { PrismaService } from '../src/prisma/prisma.service';
import { LocalFileStorage } from '../src/storage/file-storage';

const REPORT = {
  id: 'report-1',
  area: 'LAMPUNG BARAT',
  periodStart: new Date(2026, 7, 21),
  periodEnd: new Date(2026, 8, 20),
  reportVersion: 2,
};

const EXPECTED_NAME = 'R-MARS_REGION-I_LAMPUNG-BARAT_21-Agu-2026_20-Sep-2026_v2.docx';

function tempRoot(): string {
  return fs.mkdtempSync(path.join(os.tmpdir(), 'rmars-artifact-store-'));
}

const roots: string[] = [];

afterAll(() => {
  for (const root of roots) fs.rmSync(root, { recursive: true, force: true });
});

describe('ReportArtifactStore', () => {
  function setup(prisma: any = {}) {
    const root = tempRoot();
    roots.push(root);
    const storage = new LocalFileStorage(root);
    return { root, storage, store: new ReportArtifactStore(prisma as PrismaService, storage) };
  }

  test('artifact name preserves the legacy naming contract', () => {
    const { store } = setup();
    expect(store.fileNameFor(REPORT)).toBe(EXPECTED_NAME);
    expect(store.fileNameFor({ ...REPORT, area: 'REGION/I', reportVersion: 7 })).toBe(
      'R-MARS_REGION-I_REGION-I_21-Agu-2026_20-Sep-2026_v7.docx',
    );
  });

  test('writeArtifact publishes atomically with the sha256 of the bytes', async () => {
    const { root, store } = setup();
    const bytes = Buffer.from('docx-bytes');

    const result = await store.writeArtifact(REPORT, bytes);

    expect(result.fileName).toBe(EXPECTED_NAME);
    expect(result.outPath).toBe(path.join(root, EXPECTED_NAME));
    expect(fs.readFileSync(result.outPath).equals(bytes)).toBe(true);
    expect(result.generatedHash).toBe(createHash('sha256').update(bytes).digest('hex'));
    // No temp litter from the atomic write.
    expect(fs.readdirSync(root)).toEqual([EXPECTED_NAME]);
  });

  test('writeArtifact propagates storage failures', async () => {
    const root = tempRoot();
    roots.push(root);
    const blocked = path.join(root, 'not-a-dir');
    fs.writeFileSync(blocked, 'occupied');
    const store = new ReportArtifactStore({} as PrismaService, new LocalFileStorage(blocked));

    await expect(store.writeArtifact(REPORT, Buffer.from('x'))).rejects.toBeTruthy();
  });

  test('recordMetadata persists the report_files row and returns its id', async () => {
    const create = jest.fn().mockResolvedValue({ id: 'file-9' });
    const prisma = { reportFile: { create } };
    const { store } = setup(prisma);

    const id = await store.recordMetadata('report-1', {
      fileName: EXPECTED_NAME,
      objectKey: '/abs/generated/' + EXPECTED_NAME,
      fileSize: 1234,
      templateVersion: 'template-hash',
    });

    expect(id).toBe('file-9');
    expect(create).toHaveBeenCalledWith({
      data: {
        reportId: 'report-1',
        fileType: 'DOCX',
        fileName: EXPECTED_NAME,
        objectKey: '/abs/generated/' + EXPECTED_NAME,
        templateVersion: 'template-hash',
        fileSize: 1234,
      },
    });
  });

  test('recordMetadata propagates database failures', async () => {
    const prisma = { reportFile: { create: jest.fn().mockRejectedValue(new Error('db down')) } };
    const { store } = setup(prisma);

    await expect(
      store.recordMetadata('report-1', {
        fileName: EXPECTED_NAME,
        objectKey: 'x',
        fileSize: 1,
        templateVersion: 'h',
      }),
    ).rejects.toThrow('db down');
  });

  test('readEvidenceSlots groups by device and slot, tolerating missing bytes', async () => {
    const root = tempRoot();
    roots.push(root);
    const storage = new LocalFileStorage(root);
    await storage.save('evidence/a.png', Buffer.from('a'));
    await storage.save('evidence/w1.png', Buffer.from('w1'));
    await storage.save('evidence/g.png', Buffer.from('g'));

    const prisma = {
      reportEvidence: {
        findMany: jest.fn().mockResolvedValue([
          { reportDeviceId: 'd1', evidenceType: 'BATTERY', slotIndex: 0, objectKey: 'evidence/a.png' },
          { reportDeviceId: 'd1', evidenceType: 'BATTERY', slotIndex: 1, objectKey: 'evidence/missing.png' },
          { reportDeviceId: 'd1', evidenceType: 'WLAN', slotIndex: 1, objectKey: 'evidence/w1.png' },
          { reportDeviceId: 'd2', evidenceType: 'GSM', slotIndex: 0, objectKey: 'evidence/g.png' },
          { reportDeviceId: 'other', evidenceType: 'GSM', slotIndex: 0, objectKey: 'evidence/g.png' },
        ]),
      },
    };
    const store = new ReportArtifactStore(prisma as any, storage);

    const rows = await store.readEvidenceSlots('report-1', [
      { id: 'd1', aliasRaw: 'ALIAS-1' },
      { id: 'd2', aliasRaw: 'ALIAS-2' },
    ]);

    expect(rows).toHaveLength(2);
    expect(rows[0].aliasRaw).toBe('ALIAS-1');
    expect(rows[0].battery[0]?.toString()).toBe('a');
    expect(rows[0].battery[1]).toBeNull();
    expect(rows[0].wlan[1]?.toString()).toBe('w1');
    expect(rows[1].gsm[0]?.toString()).toBe('g');
    expect(rows[1].battery).toEqual([null, null]);
  });

  test('readEvidenceSlots returns no rows when the table is unavailable', async () => {
    const prisma = { reportEvidence: { findMany: jest.fn().mockRejectedValue(new Error('no table')) } };
    const { store } = setup(prisma);

    await expect(store.readEvidenceSlots('report-1', [{ id: 'd1', aliasRaw: 'A' }])).resolves.toEqual([]);
  });

  test('readPermits keeps newest-first order and skips missing bytes', async () => {
    const root = tempRoot();
    roots.push(root);
    const storage = new LocalFileStorage(root);
    await storage.save('permits/new.pdf', Buffer.from('%PDF-new'));
    await storage.save('permits/old.png', Buffer.from('png-old'));

    const prisma = {
      permitAttachment: {
        findMany: jest.fn().mockResolvedValue([
          { fileName: 'new.pdf', mimeType: 'application/pdf', objectKey: 'permits/new.pdf' },
          { fileName: 'gone.pdf', mimeType: 'application/pdf', objectKey: 'permits/gone.pdf' },
          { fileName: 'old.png', mimeType: 'image/png', objectKey: 'permits/old.png' },
        ]),
      },
    };
    const store = new ReportArtifactStore(prisma as any, storage);

    const permits = await store.readPermits('report-1');

    expect(prisma.permitAttachment.findMany).toHaveBeenCalledWith({
      where: { reportId: 'report-1' },
      orderBy: { createdAt: 'desc' },
    });
    expect(permits.map((p) => p.fileName)).toEqual(['new.pdf', 'old.png']);
    expect(permits[0].mimeType).toBe('application/pdf');
    expect(permits[0].bytes.toString()).toBe('%PDF-new');
  });

  test('readPermits returns no payloads when the table is unavailable', async () => {
    const prisma = { permitAttachment: { findMany: jest.fn().mockRejectedValue(new Error('no table')) } };
    const { store } = setup(prisma);

    await expect(store.readPermits('report-1')).resolves.toEqual([]);
  });
});

describe('ReportGeneratorModule dependency injection', () => {
  const prismaStub = {
    reportFile: { create: jest.fn() },
    reportEvidence: { findMany: jest.fn().mockResolvedValue([]) },
    permitAttachment: { findMany: jest.fn().mockResolvedValue([]) },
  };

  function generatorProviders(storage: LocalFileStorage) {
    return [
      DocxTemplateService,
      DocxStructureValidator,
      DocxFidelityValidator,
      Section21Service,
      Section22Service,
      Section23Service,
      Section24Service,
      Section25Service,
      Section26Service,
      Section27Service,
      PermitService,
      ReportArtifactStore,
      {
        provide: ReportAssemblyService,
        useValue: { assemble: jest.fn().mockResolvedValue({ validation: { passed: true, checks: [] }, sections: {} }) },
      },
      { provide: LocalFileStorage, useValue: storage },
      { provide: PrismaService, useValue: prismaStub },
      ReportGeneratorService,
    ];
  }

  test('resolves the generator with explicit storage and permit collaborators', async () => {
    const root = tempRoot();
    roots.push(root);

    const moduleRef = await Test.createTestingModule({
      providers: generatorProviders(new LocalFileStorage(root)),
    }).compile();

    try {
      const generator = moduleRef.get(ReportGeneratorService);
      expect(generator).toBeInstanceOf(ReportGeneratorService);
      expect(moduleRef.get(ReportArtifactStore)).toBeInstanceOf(ReportArtifactStore);
      expect(moduleRef.get(PermitService)).toBeInstanceOf(PermitService);
    } finally {
      await moduleRef.close();
    }
  });

  test('fails fast when the storage collaborator is missing (no optional fallback)', async () => {
    const providers = generatorProviders(new LocalFileStorage(tempRoot())).filter(
      (p) => (p as { provide?: unknown }).provide !== LocalFileStorage,
    );

    await expect(Test.createTestingModule({ providers }).compile()).rejects.toThrow(
      /ReportArtifactStore/,
    );
  });

  test('ReportGeneratorModule registers the artifact store and storage module', () => {
    // Static wiring check: importing ReportGeneratorModule pulls controller
    // guards (@nestjs/passport is ESM and is not transformed by this Jest
    // config), so the module file is inspected instead of instantiated.
    const source = fs.readFileSync(
      path.join(process.cwd(), 'src/report-generator/report-generator.module.ts'),
      'utf8',
    );
    expect(source).toMatch(/imports:\s*\[[^\]]*StorageModule/);
    expect(source).toMatch(/providers:\s*\[[^\]]*ReportArtifactStore/);
  });
});
