import PizZip from 'pizzip';
import { ReportGeneratorService } from '../src/report-generator/report-generator.service';
import { DocxTemplateService } from '../src/report-generator/docx-template.service';

const DOC_XML =
  '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
  '<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">' +
  '<w:body><w:p/></w:body></w:document>';

const REPORT = {
  id: 'report-1',
  area: 'LAMPUNG',
  periodStart: new Date(2026, 7, 21),
  periodEnd: new Date(2026, 8, 20),
  reportVersion: 1,
};

const DEVICES = [{ id: 'd1', aliasRaw: 'ALIAS-1' }];

const EVIDENCE_ROWS = [{ aliasRaw: 'ALIAS-1', battery: [null, null], wlan: [null, null], gsm: [null, null] }];

function harness(overrides: {
  writeFails?: boolean;
  postValidation?: boolean;
  txFails?: boolean;
  deleteFails?: boolean;
} = {}) {
  const zip = new PizZip();
  zip.file('word/document.xml', DOC_XML);

  const tpl = new DocxTemplateService();
  const loadZip = jest.spyOn(tpl, 'loadZip').mockReturnValue({ zip, hash: 'SRC-HASH', buf: Buffer.alloc(0) });
  const clean = jest.spyOn(tpl, 'cleanPlaceholdersAndTrailingSpacers').mockImplementation(() => undefined);
  jest.spyOn(tpl, 'updateCoverParagraphs').mockImplementation(() => undefined);
  jest.spyOn(tpl, 'updateSectionAreaHeadings').mockImplementation(() => undefined);
  jest.spyOn(tpl, 'updatePeriodeParagraph').mockImplementation(() => undefined);
  jest.spyOn(tpl, 'normalizeAllTableHeaders').mockImplementation(() => undefined);
  jest.spyOn(tpl, 'applyTableTypography').mockImplementation(() => undefined);

  const mockTx = {
    reportFile: { create: jest.fn().mockResolvedValue({ id: 'file-row-1' }) },
    report: { update: jest.fn().mockResolvedValue({ reportVersion: 2, status: 'GENERATED', generatedAt: new Date() }) },
  };
  const prisma = {
    report: { findUnique: jest.fn().mockResolvedValue(REPORT) },
    reportDevice: { findMany: jest.fn().mockResolvedValue(DEVICES) },
    $transaction: overrides.txFails
      ? jest.fn().mockRejectedValue(new Error('DB transaction failed'))
      : jest.fn().mockImplementation(async (fn: (tx: typeof mockTx) => Promise<unknown>) => fn(mockTx)),
  };

  const assembly = {
    assemble: jest.fn().mockResolvedValue({ validation: { passed: true, checks: [] }, sections: {} }),
  };

  const artifacts = {
    readEvidenceSlots: jest.fn().mockResolvedValue(EVIDENCE_ROWS),
    readPermits: jest.fn().mockResolvedValue([]),
    writeArtifact: overrides.writeFails
      ? jest.fn().mockRejectedValue(new Error('storage down'))
      : jest.fn().mockResolvedValue({ outPath: '/tmp/out.docx', fileName: 'out.docx', generatedHash: 'GEN-HASH' }),
    recordMetadata: jest.fn().mockResolvedValue('file-row-1'),
    deleteArtifact: overrides.deleteFails
      ? jest.fn().mockRejectedValue(new Error('cleanup failed'))
      : jest.fn().mockResolvedValue(undefined),
  };

  const permit = { apply: jest.fn() };
  const sections = Array.from({ length: 7 }, () => ({ inject: jest.fn() }));

  const structValidator = { validate: jest.fn().mockReturnValue({ passed: true, checks: [] }) };
  const fidelityValidator = {
    validate: jest.fn().mockReturnValue({ passed: overrides.postValidation !== false, checks: [] }),
  };

  const generator = new ReportGeneratorService(
    prisma as any,
    tpl,
    structValidator as any,
    fidelityValidator as any,
    sections[0] as any,
    sections[1] as any,
    sections[2] as any,
    sections[3] as any,
    sections[4] as any,
    sections[5] as any,
    sections[6] as any,
    assembly as any,
    artifacts as any,
    permit as any,
  );

  return { generator, tpl, prisma, assembly, artifacts, permit, sections, loadZip, clean, structValidator, fidelityValidator, mockTx };
}

describe('ReportGeneratorService storage boundary', () => {
  test('publishes the artifact and records metadata after validation', async () => {
    const h = harness();

    const result = await h.generator.generateReportDocx('report-1');

    expect(result.outPath).toBe('/tmp/out.docx');
    expect(result.reportFileId).toBe('file-row-1');
    expect(result.sourceHash).toBe('SRC-HASH');
    expect(result.generatedHash).toBe('GEN-HASH');
    expect(result.status).toBe('GENERATED');

    expect(h.artifacts.readEvidenceSlots).toHaveBeenCalledWith('report-1', DEVICES);
    expect(h.sections[6].inject).toHaveBeenCalledWith(expect.anything(), DEVICES, EVIDENCE_ROWS, expect.anything());
    expect(h.artifacts.readPermits).toHaveBeenCalledWith('report-1');

    const written = h.artifacts.writeArtifact.mock.calls[0];
    expect(written[0]).toBe(REPORT);
    expect(Buffer.isBuffer(written[1])).toBe(true);

    expect(h.prisma.$transaction).toHaveBeenCalledTimes(1);
    expect(h.mockTx.reportFile.create).toHaveBeenCalledWith({
      data: {
        reportId: 'report-1',
        fileType: 'DOCX',
        fileName: 'out.docx',
        objectKey: '/tmp/out.docx',
        templateVersion: 'SRC-HASH',
        fileSize: written[1].length,
      },
    });
    expect(h.mockTx.report.update).toHaveBeenCalledWith({
      where: { id: 'report-1' },
      data: expect.objectContaining({ status: 'GENERATED' }),
    });
  });

  test('deletes artifact and skips metadata when post-validation fails', async () => {
    const h = harness({ postValidation: false });

    const result = await h.generator.generateReportDocx('report-1');

    expect(h.artifacts.writeArtifact).toHaveBeenCalledTimes(1);
    expect(h.artifacts.deleteArtifact).toHaveBeenCalledWith('/tmp/out.docx');
    expect(h.prisma.$transaction).not.toHaveBeenCalled();
    expect(result.reportFileId).toBeNull();
  });

  test('propagates storage failures without recording metadata', async () => {
    const h = harness({ writeFails: true });

    await expect(h.generator.generateReportDocx('report-1')).rejects.toThrow('storage down');
    expect(h.prisma.$transaction).not.toHaveBeenCalled();
  });

  test('preserves original error when cleanup also fails', async () => {
    const h = harness({ postValidation: false, deleteFails: true });

    const result = await h.generator.generateReportDocx('report-1');

    expect(h.artifacts.deleteArtifact).toHaveBeenCalledWith('/tmp/out.docx');
    expect(h.prisma.$transaction).not.toHaveBeenCalled();
    expect(result.reportFileId).toBeNull();
  });

  test('transaction failure leaves artifact for reconciliation', async () => {
    const h = harness({ txFails: true });

    await expect(h.generator.generateReportDocx('report-1')).rejects.toThrow('DB transaction failed');
    expect(h.artifacts.writeArtifact).toHaveBeenCalledTimes(1);
    expect(h.artifacts.deleteArtifact).not.toHaveBeenCalled();
  });

  test('transaction commits metadata and status atomically', async () => {
    const h = harness();

    await h.generator.generateReportDocx('report-1');

    expect(h.prisma.$transaction).toHaveBeenCalledTimes(1);
    const txCallback = (h.prisma.$transaction as jest.Mock).mock.calls[0][0];
    expect(typeof txCallback).toBe('function');
    expect(h.mockTx.reportFile.create).toHaveBeenCalled();
    expect(h.mockTx.report.update).toHaveBeenCalled();
  });

  test('applies permits after placeholder cleanup', async () => {
    const h = harness();

    await h.generator.generateReportDocx('report-1');

    expect(h.clean).toHaveBeenCalledTimes(1);
    expect(h.permit.apply).toHaveBeenCalledTimes(1);
    const cleanOrder = h.clean.mock.invocationCallOrder[0];
    const permitOrder = h.permit.apply.mock.invocationCallOrder[0];
    expect(permitOrder).toBeGreaterThan(cleanOrder);
  });
});
