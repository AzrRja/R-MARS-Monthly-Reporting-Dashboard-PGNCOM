// Phase 2D-B: the facade must be a pure delegation layer. These tests compare
// the facade output against the extracted module output on identical inputs, so
// they fail if a delegation is dropped, reordered, or subtly reimplemented.
import * as fs from 'fs';
import * as crypto from 'crypto';
import { DocxTemplateService } from '../src/report-generator/docx-template.service';
import { TEMPLATE_PATH, inventory, readPackage } from '../src/report-generator/docx/docx-package';
import { findTableBySignature, getLogicalCells } from '../src/report-generator/docx/docx-table';
import { setCellText as setCellTextImpl } from '../src/report-generator/docx/docx-cell';
import { normalizeAllTableHeaders as normalizeAllImpl } from '../src/report-generator/docx/docx-header-layout';

const sha = (b: Buffer | string) => crypto.createHash('sha256').update(b).digest('hex');

describe('DocxTemplateService facade delegation', () => {
  const tpl = new DocxTemplateService();

  it('exposes the same template path and package hash as docx-package', () => {
    expect(DocxTemplateService.TEMPLATE_PATH).toBe(TEMPLATE_PATH);
    const viaFacade = tpl.loadZip();
    const viaModule = readPackage();
    expect(viaFacade.hash).toBe(viaModule.hash);
    expect(sha(viaFacade.buf)).toBe(sha(fs.readFileSync(TEMPLATE_PATH)));
    expect(viaFacade.buf.length).toBe(viaModule.buf.length);
  });

  it('inventory() is delegated unchanged', () => {
    expect(tpl.inventory()).toEqual(inventory());
  });

  it('table lookup returns the table the module finds', () => {
    const doc = tpl.parseDocXml(tpl.getDocXml(tpl.loadZip().zip));
    const viaFacade = tpl.findTableBySignature(doc, 5, 14);
    const viaModule = findTableBySignature(doc, 5, 14);
    expect(viaFacade).toBe(viaModule);
    expect(viaFacade).not.toBeNull();
    expect(tpl.gridWidths(viaFacade!)).toEqual(
      Array.from(viaFacade!.getElementsByTagName('w:gridCol')).map((c) => parseInt(c.getAttribute('w:w') || '0', 10)),
    );
  });

  it('setCellText through the facade matches the module writer byte-for-byte', () => {
    const xml =
      '<w:tr xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">' +
      '<w:tc><w:p><w:r><w:rPr><w:rStyle w:val="PlaceholderText"/></w:rPr><w:t>x</w:t></w:r></w:p></w:tc>' +
      '</w:tr>';
    const docA = tpl.parseDocXml(xml);
    const docB = tpl.parseDocXml(xml);
    const cellA = getLogicalCells(docA.documentElement!)[0];
    const cellB = getLogicalCells(docB.documentElement!)[0];

    tpl.setCellText(cellA, '300.2', { isNumberCell: true });
    setCellTextImpl(cellB, '300.2', { isNumberCell: true });

    expect(tpl.serializeDocXml(docA)).toBe(tpl.serializeDocXml(docB));
    expect(tpl.getCellText(getLogicalCells(docA.documentElement!)[0])).toBe('300.2');
  });

  it('normalizeAllTableHeaders through the facade matches the module output', () => {
    const source = tpl.loadZip();
    const docA = tpl.parseDocXml(tpl.getDocXml(source.zip));
    const docB = tpl.parseDocXml(tpl.getDocXml(source.zip));

    tpl.normalizeAllTableHeaders(docA);
    normalizeAllImpl(docB);

    expect(tpl.serializeDocXml(docA)).toBe(tpl.serializeDocXml(docB));
  });

  it('findDeepTc is reachable from the facade (section-27 compatibility)', () => {
    const doc = tpl.parseDocXml(
      '<w:tr xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:tc><w:p/></w:tc></w:tr>',
    );
    const tc = getLogicalCells(doc.documentElement!)[0];
    expect(tpl.findDeepTc(tc)).toBe(tc);
  });
});
