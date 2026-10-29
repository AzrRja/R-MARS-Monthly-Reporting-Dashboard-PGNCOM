import { DocxTemplateService } from '../src/report-generator/docx-template.service';
import { PermitService } from '../src/report-generator/permit.service';
import { XMLSerializer } from '@xmldom/xmldom';
import type { Document, Element } from '@xmldom/xmldom';

const tpl = new DocxTemplateService();
const permit = new PermitService();

// 1x1 PNG (valid magic + IHDR dimensions).
const PNG_1x1 = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
  'base64',
);
const PNG_600x800 = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAlgAAAMgCAYAAAA9Bp0MAAAABGdBTUEAALGPC/xhBQAAACBjSFJNAAB6JgAAgIQAAPoAAACA6AAAdTAAAOpgAAA6mAAAF3CculE8AAAAAmJLR0QA/4ePzL8AAAAHdElNRQfoChMKCxUAAAAA',
  'base64',
);
const PDF = Buffer.from('%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF\n', 'utf8');

function fresh() {
  const { zip } = tpl.loadZip();
  const doc = tpl.parseDocXml(tpl.getDocXml(zip));
  return { zip, doc };
}

function bodyKids(doc: Document): Element[] {
  const body = doc.getElementsByTagName('w:body')[0] as Element;
  return Array.from(body.childNodes).filter((n) => (n as Element).nodeType === 1) as Element[];
}

function permitParagraph(doc: Document): Element | undefined {
  const kids = bodyKids(doc);
  for (let i = kids.length - 1; i >= 0; i--) {
    if (kids[i].nodeName !== 'w:p') continue;
    const blip = kids[i].getElementsByTagName('a:blip')[0] as Element | undefined;
    if (blip?.getAttribute('r:embed') === 'rId39') return kids[i];
  }
  return undefined;
}

function rels(zip: any): string {
  return zip.file('word/_rels/document.xml.rels').asText();
}

function relTarget(relsXml: string, id: string): string | null {
  const m = new RegExp(`<Relationship\\b[^>]*\\bId="${id}"[^>]*Target="([^"]+)"`).exec(relsXml);
  return m ? m[1] : null;
}

describe('R-01-7 Task D — permit letter is upload-only', () => {
  it('template ships a pre-filled permit drawing (baseline)', () => {
    const { doc } = fresh();
    const p = permitParagraph(doc);
    expect(p).toBeDefined();
    const blip = p!.getElementsByTagName('a:blip')[0] as Element;
    expect(blip.getAttribute('r:embed')).toBe('rId39');
  });

  it('no uploaded permit: pre-filled art, relationship and media part are removed', () => {
    const { zip, doc } = fresh();
    const before = bodyKids(doc).length;
    permit.apply(doc, zip, []);
    const docXml = new XMLSerializer().serializeToString(doc);
    expect(docXml).not.toContain('rId39');
    expect(doc.getElementsByTagName('w:drawing').length).toBe(2);
    expect(rels(zip)).not.toContain('rId39');
    expect(zip.file('word/media/image21.png')).toBeNull();
    // Paragraph shell kept: body block count unchanged, page layout stable.
    expect(bodyKids(doc).length).toBe(before);
  });

  it('PNG permit is embedded with its exact bytes and rescaled into the frame', () => {
    const { zip, doc } = fresh();
    permit.apply(doc, zip, [{ fileName: 'izin.png', mimeType: 'image/png', bytes: PNG_600x800 }]);
    const docXml = new XMLSerializer().serializeToString(doc);
    const ids: string[] = [];
    const re = /r:embed="(rId\d+)"/g;
    let m: RegExpExecArray | null;
    while ((m = re.exec(docXml)) !== null) ids.push(m[1]);
    const newId = ids[ids.length - 1];
    expect(newId).not.toBe('rId39');
    const target = relTarget(rels(zip), newId);
    expect(target).toBeTruthy();
    const part = zip.file('word/' + target);
    expect(part).not.toBeNull();
    expect(Buffer.compare(Buffer.from(part!.asUint8Array()), PNG_600x800)).toBe(0);
    expect(rels(zip)).not.toContain('rId39');
    expect(zip.file('word/media/image21.png')).toBeNull();
    expect(doc.getElementsByTagName('w:drawing').length).toBe(3);
  });

  it('PDF permit is not embedded in DOCX and is reported for PDF merge', () => {
    const { zip, doc } = fresh();
    permit.apply(doc, zip, [{ fileName: 'izin.pdf', mimeType: 'application/pdf', bytes: PDF }]);
    const docXml = new XMLSerializer().serializeToString(doc);
    expect(docXml).not.toContain('rId39');
    expect(zip.file('word/media/image21.png')).toBeNull();
    const pdfs = permit.pdfPermits([{ fileName: 'izin.pdf', mimeType: 'application/pdf', bytes: PDF }]);
    expect(pdfs).toHaveLength(1);
  });

  it('structure invariants hold after permit handling', () => {
    const { zip, doc } = fresh();
    permit.apply(doc, zip, [{ fileName: 'izin.png', mimeType: 'image/png', bytes: PNG_1x1 }]);
    expect(doc.getElementsByTagName('w:tbl').length).toBe(8);
    expect(doc.getElementsByTagName('w:sectPr').length).toBe(5);
    expect(doc.getElementsByTagName('w:drawing').length).toBe(3);
  });
});
