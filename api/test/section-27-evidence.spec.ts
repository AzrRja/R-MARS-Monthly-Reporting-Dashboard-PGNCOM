import { DocxTemplateService } from '../src/report-generator/docx-template.service';
import { Section27Service } from '../src/report-generator/section/section-27.service';
import { detectImageKind, imageDimensions } from '../src/report-data/evidence.util';
import { XMLSerializer } from '@xmldom/xmldom';
import type { Document, Element } from '@xmldom/xmldom';

const tpl = new DocxTemplateService();
const s27 = new Section27Service(tpl);

// Minimal valid 2x2 PNG (69 bytes header + IDAT). Width/height live at bytes 16/20.
const PNG_2x2 = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAYAAABytg0kAAAAEklEQVR42mNk+M9Qz0AEYBxVSFUAABq7BgfIf0b4AAAAAElFTkSuQmCC',
  'base64',
);
const PNG_4x2 = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAQAAAACCAYAAABv3g9dAAAAFElEQVR42mNkYPhfz0AEYBxVSFUAAJ+8B/8f9x0zAAAAAElFTkSuQmCC',
  'base64',
);

function mkDevices(n: number, prefix = 'LAMP') {
  return Array.from({ length: n }, (_, i) => ({
    aliasRaw: `(REG 1) ${prefix}_EV${String(i).padStart(2, '0')}`,
    subscribeNumberRaw: String(200 + i).padStart(7, '0'),
  }));
}

function fresh() {
  const { zip } = tpl.loadZip();
  const doc = tpl.parseDocXml(tpl.getDocXml(zip));
  return { zip, doc };
}

function t7Table(doc: Document): Element {
  const t = tpl.findTableBySignature(doc, 5, 14);
  if (!t) throw new Error('T7 not found');
  return t;
}

function dataTrs(t: Element): Element[] {
  const trs = Array.from(t.childNodes).filter(n => n.nodeName === 'w:tr') as Element[];
  return trs.slice(1);
}

function cellXml(el: Element): string {
  return new XMLSerializer().serializeToString(el);
}

function evidenceRow(aliasRaw: string, b: Buffer | null, w: Buffer | null, g: Buffer | null,
  b1: Buffer | null = null, w1: Buffer | null = null, g1: Buffer | null = null) {
  // R-01-3: each category carries up to two slots [slot0, slot1].
  return { aliasRaw, battery: [b, b1], wlan: [w, w1], gsm: [g, g1] };
}

function mediaParts(zip: any): string[] {
  return Object.keys(zip.files).filter(k => k.startsWith('word/media/'));
}

function relsXml(zip: any): string {
  return zip.file('word/_rels/document.xml.rels').asText();
}

function imageRelTargets(zip: any): string[] {
  const xml = relsXml(zip);
  return (xml.match(/<Relationship[^>]*Type="[^"]*\/image"[^>]*Target="([^"]+)"/g) || [])
    .map(r => (/Target="([^"]+)"/.exec(r) || [])[1]);
}

describe('KI-001 — Section 2.7 evidence image injection', () => {
  test('PNG fixture sanity: detectImageKind + imageDimensions parse', () => {
    expect(detectImageKind(PNG_2x2)).toBe('png');
    expect(imageDimensions(PNG_2x2, 'png')).toEqual({ width: 2, height: 2 });
    expect(detectImageKind(PNG_4x2)).toBe('png');
    expect(imageDimensions(PNG_4x2, 'png')).toEqual({ width: 4, height: 2 });
  });

  test('bytes present: image part + rel created, drawing embedded, token removed', () => {
    const { zip, doc } = fresh();
    const devices = mkDevices(1);
    const beforeMedia = mediaParts(zip).length;
    const beforeRels = imageRelTargets(zip).length;

    s27.inject(doc, devices, [evidenceRow(devices[0].aliasRaw, PNG_2x2, null, null)], zip);

    const tr = dataTrs(t7Table(doc))[0];
    const cells = tpl.getLogicalCells(tr);
    const xml = cellXml(cells[2]);
    expect(xml).toContain('<w:drawing');
    expect(xml).toContain('<a:blip');
    expect(xml).not.toContain('{GAMBAR');
    // r:embed resolves to a real relationship target
    const rId = (/r:embed="([^"]+)"/.exec(xml) || [])[1];
    expect(rId).toBeTruthy();
    const target = relsXml(zip).match(new RegExp('Id="' + rId + '"[^>]*Target="([^"]+)"'));
    expect(target).toBeTruthy();
    expect(zip.file('word/' + target![1])).toBeTruthy();
    expect(mediaParts(zip).length).toBe(beforeMedia + 1);
    expect(imageRelTargets(zip).length).toBe(beforeRels + 1);
  });

  test('bytes absent: token removed, cell blank, no new media part or rel', () => {
    const { zip, doc } = fresh();
    const devices = mkDevices(1);
    const beforeMedia = mediaParts(zip).length;
    const beforeRels = imageRelTargets(zip).length;

    s27.inject(doc, devices, [evidenceRow(devices[0].aliasRaw, null, null, null)], zip);

    const tr = dataTrs(t7Table(doc))[0];
    const cells = tpl.getLogicalCells(tr);
    for (const ci of [2, 3, 4]) {
      const xml = cellXml(cells[ci]);
      expect(xml).not.toContain('{GAMBAR');
      expect(xml).not.toContain('<w:drawing');
      expect(xml).not.toContain('<a:blip');
    }
    expect(mediaParts(zip).length).toBe(beforeMedia);
    expect(imageRelTargets(zip).length).toBe(beforeRels);
  });

  test('Battery, WLAN, GSM populated independently in same row', () => {
    const { zip, doc } = fresh();
    const devices = mkDevices(1);
    s27.inject(doc, devices, [evidenceRow(devices[0].aliasRaw, PNG_2x2, PNG_4x2, PNG_2x2)], zip);

    const cells = tpl.getLogicalCells(dataTrs(t7Table(doc))[0]);
    const rIds = [2, 3, 4].map(ci => (/r:embed="([^"]+)"/.exec(cellXml(cells[ci])) || [])[1]);
    expect(rIds.every(Boolean)).toBe(true);
    // Battery and WLAN must differ; GSM reuses the 2x2 bytes but gets its own rId/part.
    expect(rIds[0]).not.toBe(rIds[1]);
    expect(new Set(rIds).size).toBe(3);
    for (const ci of [2, 3, 4]) expect(cellXml(cells[ci])).not.toContain('{GAMBAR');
  });

  test('two devices with distinct bytes: correct device and slot mapping', () => {
    const { zip, doc } = fresh();
    const devices = mkDevices(2);
    s27.inject(doc, devices, [
      evidenceRow(devices[0].aliasRaw, PNG_2x2, null, null),
      evidenceRow(devices[1].aliasRaw, null, PNG_4x2, null),
    ], zip);

    const trs = dataTrs(t7Table(doc));
    // Device 0: only battery slot has a drawing.
    const c0 = tpl.getLogicalCells(trs[0]);
    expect(cellXml(c0[2])).toContain('<w:drawing');
    expect(cellXml(c0[3])).not.toContain('<w:drawing');
    const rId0 = (/r:embed="([^"]+)"/.exec(cellXml(c0[2])) || [])[1];
    const target0 = relsXml(zip).match(new RegExp('Id="' + rId0 + '"[^>]*Target="([^"]+)"'))![1];
    expect(imageDimensions(Buffer.from(zip.file('word/' + target0)!.asUint8Array()), 'png')).toEqual({ width: 2, height: 2 });

    // Device 1: only WLAN slot has a drawing, with the 4x2 bytes.
    const c1 = tpl.getLogicalCells(trs[1]);
    expect(cellXml(c1[2])).not.toContain('<w:drawing');
    expect(cellXml(c1[3])).toContain('<w:drawing');
    const rId1 = (/r:embed="([^"]+)"/.exec(cellXml(c1[3])) || [])[1];
    const target1 = relsXml(zip).match(new RegExp('Id="' + rId1 + '"[^>]*Target="([^"]+)"'))![1];
    expect(imageDimensions(Buffer.from(zip.file('word/' + target1)!.asUint8Array()), 'png')).toEqual({ width: 4, height: 2 });
    expect(rId0).not.toBe(rId1);
  });

  test('repeated generation: rIds and media names unique, no collisions across rows', () => {
    const { zip, doc } = fresh();
    const devices = mkDevices(4);
    s27.inject(doc, devices, devices.map(d => evidenceRow(d.aliasRaw, PNG_2x2, PNG_2x2, PNG_2x2)), zip);

    const rels = relsXml(zip);
    const allIds = (rels.match(/Id="(rId[0-9]+)"/g) || []).map(s => s.slice(4, -1));
    expect(new Set(allIds).size).toBe(allIds.length);

    const media = mediaParts(zip);
    expect(new Set(media).size).toBe(media.length);
    // 4 devices x 3 slots = 12 new media parts
    expect(media.length).toBeGreaterThanOrEqual(12);

    // Every embedded rId maps to a distinct existing media part.
    const embeds = [];
    for (const tr of dataTrs(t7Table(doc))) {
      for (const ci of [2, 3, 4]) {
        const m = /r:embed="([^"]+)"/.exec(cellXml(tpl.getLogicalCells(tr)[ci]));
        if (m) embeds.push(m[1]);
      }
    }
    expect(embeds.length).toBe(12);
    expect(new Set(embeds).size).toBe(12);
  });

  test('aspect ratio preserved and width fits cell; geometry/numbering/rows intact', () => {
    const { zip, doc } = fresh();
    const devices = mkDevices(13);
    const t7 = t7Table(doc);
    const beforeRows = Array.from(t7.childNodes).filter(n => n.nodeName === 'w:tr').length;
    const beforeGrid = t7.getElementsByTagName('w:tblGrid')[0]
      ? Array.from(t7.getElementsByTagName('w:gridCol')).map(c => c.getAttribute('w:w')).join(',')
      : '';

    s27.inject(doc, devices, devices.map(d => evidenceRow(d.aliasRaw, PNG_4x2, null, null)), zip);

    const afterRows = Array.from(t7.childNodes).filter(n => n.nodeName === 'w:tr').length;
    const afterGrid = Array.from(t7.getElementsByTagName('w:gridCol')).map(c => c.getAttribute('w:w')).join(',');
    expect(afterRows).toBe(beforeRows);
    expect(afterGrid).toBe(beforeGrid);

    const cell = tpl.getLogicalCells(dataTrs(t7)[0])[2];
    const xml = cellXml(cell);
    const cx = Number((/cx="(\d+)"/.exec(xml) || [])[1]);
    const cy = Number((/cy="(\d+)"/.exec(xml) || [])[1]);
    // Battery column 2563 twips - 216 margin = 2347 twips -> 1,490,345 EMU
    expect(cx).toBe(2347 * 635);
    // 4x2 image => height = width * (2/4)
    expect(cy).toBe(Math.round(cx / 2));
    // tcPr preserved
    expect(xml).toContain('<w:tcPr>');

    // numbering still sequential and no token leaks
    const nums = dataTrs(t7).map(tr => tpl.getCellText(tpl.getLogicalCells(tr)[0]).trim());
    expect(nums).toEqual(devices.map((_, i) => String(i + 1)));
  });

  test('R-01-3: two images in one category stack vertically (2 drawings, 1 cell)', () => {
    const { zip, doc } = fresh();
    const devices = mkDevices(1);
    const beforeMedia = mediaParts(zip).length;
    s27.inject(doc, devices, [evidenceRow(devices[0].aliasRaw, PNG_2x2, null, null, PNG_4x2, null, null)], zip);
    const cell = tpl.getLogicalCells(dataTrs(t7Table(doc))[0])[2];
    const xml = cellXml(cell);
    expect((xml.match(/<w:drawing/g) || []).length).toBe(2);
    expect(xml).toContain('<w:br');
    expect(xml).not.toContain('{GAMBAR');
    expect(mediaParts(zip).length).toBe(beforeMedia + 2);
    const cys = [...xml.matchAll(/cy="(\d+)"/g)].map(m => Number(m[1]));
    expect(cys.every(v => v <= 2.0 * 914400)).toBe(true);
  });

  test('existing-anchor fallback still swaps media behind an anchor', () => {
    const devices = mkDevices(1);
    const { zip, doc } = fresh();
    // First pass creates the image + anchor in the battery cell.
    s27.inject(doc, devices, [evidenceRow(devices[0].aliasRaw, PNG_2x2, null, null)], zip);
    const mediaAfterFirst = mediaParts(zip).length;
    const cell = tpl.getLogicalCells(dataTrs(t7Table(doc))[0])[2];
    const rId = (/r:embed="([^"]+)"/.exec(cellXml(cell)) || [])[1];
    const target = relsXml(zip).match(new RegExp('Id="' + rId + '"[^>]*Target="([^"]+)"'))![1];
    const partPath = 'word/' + target;
    expect(imageDimensions(Buffer.from(zip.file(partPath)!.asUint8Array()), 'png')).toEqual({ width: 2, height: 2 });

    // Second pass: same device, different bytes. Anchor now exists => swap path,
    // no new media part, and the bytes behind the anchor are replaced.
    s27.inject(doc, devices, [evidenceRow(devices[0].aliasRaw, PNG_4x2, null, null)], zip);
    expect(mediaParts(zip).length).toBe(mediaAfterFirst);
    expect(imageDimensions(Buffer.from(zip.file(partPath)!.asUint8Array()), 'png')).toEqual({ width: 4, height: 2 });
    // Cell still holds exactly one drawing and no token.
    const xml = cellXml(cell);
    expect(xml).toContain('<w:drawing');
    expect(xml).not.toContain('{GAMBAR');
    expect((xml.match(/<w:drawing/g) || []).length).toBe(1);
  });
});
