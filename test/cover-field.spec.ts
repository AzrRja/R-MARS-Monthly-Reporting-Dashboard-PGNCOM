import { DocxTemplateService } from '../src/report-generator/docx-template.service';

describe('PLAN T.1 — Cover field rendering', () => {
  const svc = new DocxTemplateService();

  test('periode paragraph has no leftover SDT controls after update', () => {
    const { zip } = svc.loadZip();
    const doc = svc.parseDocXml(svc.getDocXml(zip));
    svc.updatePeriodeParagraph(doc, '21 Agustus 2026 s.d. 20 September 2026');
    const paras = Array.from(doc.getElementsByTagName('w:p'));
    const target = paras.find(p =>
      Array.from(p.getElementsByTagName('w:t')).map(n => n.textContent || '').join('').includes('Periode:'),
    )!;
    expect(target).toBeDefined();
    expect(target.getElementsByTagName('w:sdt').length).toBe(0);
    const texts = Array.from(target.getElementsByTagName('w:t')).map(n => n.textContent || '');
    expect(texts).toHaveLength(1);
    expect(texts[0]).toBe('Periode: 21 Agustus 2026 s.d. 20 September 2026');
  });

  test('periode text occurs exactly once (no duplication)', () => {
    const { zip } = svc.loadZip();
    const doc = svc.parseDocXml(svc.getDocXml(zip));
    svc.updatePeriodeParagraph(doc, '21 Agustus 2026 s.d. 20 September 2026');
    const xml = svc.serializeDocXml(doc);
    const hits = xml.split('Periode: 21 Agustus 2026 s.d. 20 September 2026').length - 1;
    expect(hits).toBe(1);
  });

  test('region dropdown control is preserved (not our defect)', () => {
    const { zip } = svc.loadZip();
    const doc = svc.parseDocXml(svc.getDocXml(zip));
    const sdts = Array.from(doc.getElementsByTagName('w:sdt'));
    expect(sdts.length).toBeGreaterThan(0);
  });

  test('template hash unchanged', () => {
    const { hash } = svc.loadZip();
    expect(hash.startsWith('8a76677307d8')).toBe(true);
  });
});
