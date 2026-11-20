import { Injectable } from '@nestjs/common';
import type { Document, Element } from '@xmldom/xmldom';
import PizZip from 'pizzip';
import { DocxTemplateService } from '../docx-template.service';
import { detectImageKind, imageDimensions } from '../../report-data/evidence.util';

export type S27Device = {
  aliasRaw: string;
};

export type S27Evidence = {
  aliasRaw: string;
  // R-01-3: up to two images per category, indexed by slot 0/1 (null = empty).
  battery: (Buffer | null)[];
  wlan: (Buffer | null)[];
  gsm: (Buffer | null)[];
};

function relTarget(relsXml: string, rId: string): string | null {
  const re = new RegExp('Id="' + rId.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '"[^>]*Target="([^"]+)"');
  const m = re.exec(relsXml);
  return m ? m[1] : null;
}

// EMU geometry. 1 twip = 635 EMU. Cell content width from T7 tblGrid dxa values.
const EMU_PER_TWIP = 635;
// T7 evidence columns: Battery=2563, WLAN DataUsage=2235, GSM DataUsage=2134 twips.
const T7_SLOT_TWIPS: Record<number, number> = { 2: 2563, 3: 2235, 4: 2134 };
// Reserve for cell left/right margins (default 108 twips each side).
const CELL_MARGIN_TWIPS = 216;
// Cap height so tall evidence images cannot blow out a row.
const MAX_IMAGE_HEIGHT_EMU = Math.round(2.0 * 914400);

@Injectable()
export class Section27Service {
  constructor(private readonly tpl: DocxTemplateService) {}
  inject(doc: Document, reportDevices: S27Device[], evidences?: S27Evidence[], zip?: PizZip) {
    const t7 = this.tpl.findTableBySignature(doc, 5, 14);
    if (!t7) throw new Error('T7 Section 2.7 not found');

    // FIX T7 FLOATING LAYOUT & OVERLAP WITH SECTION 3 (PENUTUP):
    // In the master template, T7 has <w:tblpPr> (floating table anchor).
    // When the table expands across multiple pages (e.g. 30 devices in Medan),
    // Word/LibreOffice treats it as a floating object, causing the subsequent Section 3
    // paragraphs ("PENUTUP") to flow alongside and overlap the continued table on page 32!
    // Removing <w:tblpPr> restores inline flow so Section 3 cleanly follows the table.
    const tblPr = t7.getElementsByTagName('w:tblPr')[0];
    if (tblPr) {
      const tblpPr = tblPr.getElementsByTagName('w:tblpPr')[0];
      if (tblpPr) tblPr.removeChild(tblpPr);
    }

    // T.7.1: expand beyond the 13-row baseline when the snapshot is larger.
    const dataRows = this.tpl.ensureDataRows(t7, 1, 0, Math.max(reportDevices.length, 1));
    const byAlias = new Map((evidences ?? []).map(e => [e.aliasRaw, e]));
    for (let i = 0; i < dataRows.length; i++) {
      const tr = dataRows[i];
      const d = reportDevices[i];
      const cells = this.tpl.getLogicalCells(tr);
      if (!d) {
        // T.7 §12/§13: clear surplus rows for area-scoped snapshots.
        for (const c of cells) this.tpl.setCellText(c, '');
        continue;
      }
      if (cells[0]) this.tpl.setCellText(cells[0], String(i + 1), { isNumberCell: true });
      if (cells[1]) this.tpl.setCellText(cells[1], d.aliasRaw);
      const ev = d ? byAlias.get(d.aliasRaw) : undefined;
      // Swap media bytes behind existing floating anchors (geometry XML untouched):
      // cells[2]=Battery, cells[3]=WLAN, cells[4]=GSM. PNG replaces PNG part, JPEG replaces JPEG part.
      // EMPTY-REPORT RULE: a slot with no evidence gets its template token text cleared
      // ({GAMBAR ...} -> "") while the cell (widths/borders/geometry) is preserved.
      // T7 evidence cells contain no w:drawing anchors (text tokens only), so clearing
      // text cannot shift table geometry.
      // R-01-3: each category may hold up to two images (slot 0 and slot 1), stacked
      // vertically inside the same cell.
      const slots: [number, (Buffer | null)[]][] = [
        [2, ev?.battery ?? [null, null]],
        [3, ev?.wlan ?? [null, null]],
        [4, ev?.gsm ?? [null, null]],
      ];
      for (const [ci, byteList] of slots) {
        const cell = cells[ci];
        if (!cell) continue;
        const imgs = (byteList || []).filter((b): b is Buffer => !!b);
        if (imgs.length === 0) {
          this.tpl.setCellText(cell, '');
          continue;
        }
        if (!zip) continue;
        const el = cell.nodeName === 'w:tc' ? cell : cell.getElementsByTagName('w:tc')[0];
        if (!el) continue;
        const blips = Array.from(el.getElementsByTagName('a:blip')) as Element[];
        if (blips.length > 0) {
          // FALLBACK: template (or a future template) provides floating anchors.
          // Replace the media bytes behind the existing anchor; geometry untouched.
          // With two images we map them onto the first two anchors of matching kind.
          const relsXml = this.readRels(zip);
          if (!relsXml) continue;
          let applied = 0;
          for (const blip of blips) {
            if (applied >= imgs.length) break;
            const rId = blip.getAttribute('r:embed');
            if (!rId) continue;
            const target = relTarget(relsXml, rId);
            if (!target) continue;
            const partPath = 'word/' + target;
            const existing = zip.file(partPath);
            if (!existing) continue;
            const isPngPart = /\.png$/i.test(partPath);
            const looksPng = imgs[applied].length > 8 && imgs[applied][0] === 0x89 && imgs[applied][1] === 0x50;
            if (isPngPart !== looksPng) continue;
            zip.file(partPath, imgs[applied]);
            applied++;
          }
          continue;
        }
        // NO ANCHOR: official template T7 evidence cells hold only text tokens
        // ({GAMBAR ...}). Add an image part + relationship and insert an inline
        // drawing, then clear the token. Cell geometry/borders preserved.
        // Clear the token first (keeps w:tcPr/w:p first-paragraph structure).
        this.tpl.setCellText(cell, '');
        const tc = this.tpl.findDeepTc(cell);
        const hostP = tc?.getElementsByTagName('w:p')[0] as Element | undefined;
        // Per-image height budget: with 2 images in one cell, halve the cap so
        // the stack still fits a reasonable row height (aspect ratio preserved).
        const maxH = imgs.length > 1 ? Math.round(MAX_IMAGE_HEIGHT_EMU / 2) : MAX_IMAGE_HEIGHT_EMU;
        for (let k = 0; k < imgs.length; k++) {
          const relId = this.addImagePart(zip, imgs[k], ci);
          if (!relId) continue;
          const run = this.buildImageRun(el.ownerDocument!, relId, imgs[k], ci, maxH);
          if (run && hostP) hostP.appendChild(run);
          else if (run && tc) tc.appendChild(run);
          // Separate stacked images with a line break for a stable vertical layout.
          if (k < imgs.length - 1 && hostP) {
            const brRun = el.ownerDocument!.createElement('w:r');
            const br = el.ownerDocument!.createElement('w:br');
            brRun.appendChild(br);
            hostP.appendChild(brRun);
          }
        }
      }
    }
    // T.7.1 no-silent-loss: rendered aliases must equal the snapshot exactly.
    // (verify reads the alias column, so it holds with or without evidence bytes.)
    this.tpl.verifyRenderedDevices(t7, 1, 0, reportDevices.map(d => d.aliasRaw), '2.7');
  }

  private readRels(zip: PizZip): string | null {
    const relsFile = zip.file('word/_rels/document.xml.rels');
    if (!relsFile) return null;
    return relsFile.asText();
  }

  private writeRels(zip: PizZip, relsXml: string) {
    zip.file('word/_rels/document.xml.rels', relsXml);
  }

  /** Next free numeric media filename in word/media/ (imageN.ext). */
  private nextMediaName(zip: PizZip, ext: string): string {
    let max = 0;
    for (const key of Object.keys(zip.files)) {
      const m = /^word\/media\/image(\d+)\./i.exec(key);
      if (m) max = Math.max(max, parseInt(m[1], 10));
    }
    return 'image' + (max + 1) + '.' + ext;
  }

  /** Next free rId (rIdN) in document.xml.rels. */
  private nextRelId(relsXml: string): string {
    let max = 0;
    const re = /Id="rId(\d+)"/g;
    let m: RegExpExecArray | null;
    while ((m = re.exec(relsXml)) !== null) max = Math.max(max, parseInt(m[1], 10));
    return 'rId' + (max + 1);
  }

  /**
   * Add image bytes as a new media part and register an image relationship.
   * Returns the new rId, or null when the bytes are not a supported image.
   */
  private addImagePart(zip: PizZip, bytes: Buffer, slotIndex: number): string | null {
    const kind = detectImageKind(bytes);
    if (!kind) return null;
    const ext = kind === 'png' ? 'png' : 'jpeg';
    const relsXml = this.readRels(zip);
    if (!relsXml) return null;
    const mediaName = this.nextMediaName(zip, ext);
    zip.file('word/media/' + mediaName, bytes);
    const rId = this.nextRelId(relsXml);
    const rel = '<Relationship Id="' + rId + '" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="media/' + mediaName + '"/>';
    const updated = relsXml.replace(/<\/Relationships>\s*$/, rel + '</Relationships>');
    const finalXml = updated === relsXml ? relsXml.replace('</Relationships>', rel + '</Relationships>') : updated;
    this.writeRels(zip, finalXml);
    void slotIndex;
    return rId;
  }

  /**
   * Build a <w:r> carrying an inline DrawingML image anchored to rId.
   * Unsized/unknown images fall back to a 4:3 box. Aspect ratio preserved;
   * image never exceeds the available cell width. `maxHeightEmu` caps height
   * (halved when two images share one cell so the stack still fits).
   */
  private buildImageRun(doc: Document, rId: string, bytes: Buffer, slotIndex: number, maxHeightEmu: number = MAX_IMAGE_HEIGHT_EMU): Element | null {
    const kind = detectImageKind(bytes);
    const dims = kind ? imageDimensions(bytes, kind) : null;
    const availTwips = (T7_SLOT_TWIPS[slotIndex] ?? 2000) - CELL_MARGIN_TWIPS;
    const availW = Math.max(1, availTwips) * EMU_PER_TWIP;
    let w = availW;
    let h = Math.round(availW * 3 / 4);
    if (dims && dims.width > 0 && dims.height > 0) {
      const ratio = dims.height / dims.width;
      h = Math.round(w * ratio);
      if (h > maxHeightEmu) {
        h = maxHeightEmu;
        w = Math.round(h / ratio);
      }
    }
    const docId = Math.floor(Math.random() * 100000) + 1000;

    const r = doc.createElement('w:r');
    const drawing = doc.createElement('w:drawing');
    drawing.setAttribute('xmlns:wp', 'http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing');
    drawing.setAttribute('xmlns:a', 'http://schemas.openxmlformats.org/drawingml/2006/main');
    drawing.setAttribute('xmlns:pic', 'http://schemas.openxmlformats.org/drawingml/2006/picture');
    drawing.setAttribute('xmlns:r', 'http://schemas.openxmlformats.org/officeDocument/2006/relationships');

    const inline = doc.createElement('wp:inline');
    inline.setAttribute('distT', '0');
    inline.setAttribute('distB', '0');
    inline.setAttribute('distL', '0');
    inline.setAttribute('distR', '0');

    const extent = doc.createElement('wp:extent');
    extent.setAttribute('cx', String(w));
    extent.setAttribute('cy', String(h));
    inline.appendChild(extent);

    const effect = doc.createElement('wp:effectExtent');
    effect.setAttribute('l', '0');
    effect.setAttribute('t', '0');
    effect.setAttribute('r', '0');
    effect.setAttribute('b', '0');
    inline.appendChild(effect);

    const docPr = doc.createElement('wp:docPr');
    docPr.setAttribute('id', String(docId));
    docPr.setAttribute('name', 'Evidence Image ' + docId);
    inline.appendChild(docPr);

    const cNvFrame = doc.createElement('wp:cNvGraphicFramePr');
    const locks = doc.createElement('a:graphicFrameLocks');
    locks.setAttribute('xmlns:a', 'http://schemas.openxmlformats.org/drawingml/2006/main');
    locks.setAttribute('noChangeAspect', '1');
    cNvFrame.appendChild(locks);
    inline.appendChild(cNvFrame);

    const graphic = doc.createElement('a:graphic');
    graphic.setAttribute('xmlns:a', 'http://schemas.openxmlformats.org/drawingml/2006/main');
    const graphicData = doc.createElement('a:graphicData');
    graphicData.setAttribute('uri', 'http://schemas.openxmlformats.org/drawingml/2006/picture');

    const pic = doc.createElement('pic:pic');
    pic.setAttribute('xmlns:pic', 'http://schemas.openxmlformats.org/drawingml/2006/picture');

    const nvPicPr = doc.createElement('pic:nvPicPr');
    const cNvPr = doc.createElement('pic:cNvPr');
    cNvPr.setAttribute('id', String(docId));
    cNvPr.setAttribute('name', 'Evidence ' + docId);
    nvPicPr.appendChild(cNvPr);
    const cNvPicPr = doc.createElement('pic:cNvPicPr');
    const picLocks = doc.createElement('a:picLocks');
    picLocks.setAttribute('noChangeAspect', '1');
    cNvPicPr.appendChild(picLocks);
    nvPicPr.appendChild(cNvPicPr);
    pic.appendChild(nvPicPr);

    const blipFill = doc.createElement('pic:blipFill');
    const blip = doc.createElement('a:blip');
    blip.setAttribute('r:embed', rId);
    blipFill.appendChild(blip);
    const stretch = doc.createElement('a:stretch');
    stretch.appendChild(doc.createElement('a:fillRect'));
    blipFill.appendChild(stretch);
    pic.appendChild(blipFill);

    const spPr = doc.createElement('pic:spPr');
    const xfrm = doc.createElement('a:xfrm');
    const off = doc.createElement('a:off');
    off.setAttribute('x', '0');
    off.setAttribute('y', '0');
    const ext = doc.createElement('a:ext');
    ext.setAttribute('cx', String(w));
    ext.setAttribute('cy', String(h));
    xfrm.appendChild(off);
    xfrm.appendChild(ext);
    spPr.appendChild(xfrm);
    const prstGeom = doc.createElement('a:prstGeom');
    prstGeom.setAttribute('prst', 'rect');
    prstGeom.appendChild(doc.createElement('a:avLst'));
    spPr.appendChild(prstGeom);
    pic.appendChild(spPr);

    graphicData.appendChild(pic);
    graphic.appendChild(graphicData);
    inline.appendChild(graphic);
    drawing.appendChild(inline);
    r.appendChild(drawing);
    return r;
  }
}
