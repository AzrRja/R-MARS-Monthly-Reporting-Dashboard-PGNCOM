import { Injectable } from '@nestjs/common';
import PizZip from 'pizzip';
import { Document, Element } from '@xmldom/xmldom';
import { detectImageKind, imageDimensions } from '../report-data/evidence.util';
import { detectPermitKind } from '../attachments/permit.util';

export type PermitPayload = {
  fileName: string;
  mimeType: string;
  bytes: Buffer;
};

/**
 * Task D — permit letter handling for generated reports.
 *
 * The master DOCX ships a pre-filled permit scan (one body-level drawing,
 * rId39 -> media/image21.png). That image must never appear in a generated
 * report unless the user actually uploaded a permit for that report:
 *   - no permit          -> remove the drawing (paragraph shell kept so the
 *                           following page layout/pagination is unchanged)
 *   - image permit (PNG/JPEG) -> replace the drawing's media bytes and
 *                           rescale into the original frame
 *   - PDF permit         -> not representable in DOCX; appended to the PDF
 *                           output by the workflow (Gotenberg merge)
 */
@Injectable()
export class PermitService {
  /** EMU per twip. */
  private static readonly EMU_PER_TWIP = 635;

  /**
   * Apply permits to the DOCX document. Must run AFTER
   * cleanPlaceholdersAndTrailingSpacers (that cleanup trims trailing empty
   * paragraphs relative to the last body-level drawing).
   */
  apply(doc: Document, zip: PizZip, permits: PermitPayload[]): void {
    const body = doc.getElementsByTagName('w:body')[0] as Element | undefined;
    if (!body) return;
    const kids = Array.from(body.childNodes).filter((n) => (n as Element).nodeType === 1) as Element[];

    let host: Element | undefined;
    for (let i = kids.length - 1; i >= 0; i--) {
      if (kids[i].nodeName !== 'w:p') continue;
      if (kids[i].getElementsByTagName('w:drawing').length === 0) continue;
      host = kids[i];
      break;
    }
    if (!host) return;

    const drawings = Array.from(host.getElementsByTagName('w:drawing')) as Element[];
    const blips = drawings
      .map((d) => d.getElementsByTagName('a:blip')[0] as Element | undefined)
      .filter((b): b is Element => !!b);
    const oldRIds = blips.map((b) => b.getAttribute('r:embed')).filter((v): v is string => !!v);

    const imagePermits = (permits || []).filter((p) => {
      const kind = detectImageKind(p.bytes);
      return kind === 'png' || kind === 'jpeg';
    });

    // The permit art lives in a run that also carries an mc:AlternateContent
    // (DrawingML + VML fallback), so the drawing's parent is mc:Choice — walk
    // up to the run instead of assuming a direct parent.
    const runOf = (el: Element): Element | null => {
      let cur: Element | null = el;
      while (cur && cur.nodeName !== 'w:r') cur = cur.parentNode as Element | null;
      return cur;
    };

    if (imagePermits.length === 0) {
      // Remove the pre-filled permit art entirely; keep the (now empty)
      // paragraph so section breaks/page flow stay exactly as before.
      const runs = new Set<Element>();
      for (const d of drawings) {
        const r = runOf(d);
        if (r) runs.add(r);
      }
      for (const r of runs) if (r.parentNode) r.parentNode.removeChild(r);
      this.dropMediaIfUnused(doc, zip, oldRIds);
      return;
    }

    const permit = imagePermits[0];
    const kind = detectImageKind(permit.bytes)!;
    const newRId = this.addImagePart(zip, permit.bytes, kind);
    if (!newRId) return;

    const blip = blips[0];
    if (!blip) return;
    blip.setAttribute('r:embed', newRId);

    // Rescale into the original frame, preserving the image aspect ratio.
    // The template anchor can be wp:anchor (floating) or wp:inline.
    const anchorHost = (drawings[0].getElementsByTagName('wp:inline')[0] ||
      drawings[0].getElementsByTagName('wp:anchor')[0]) as Element | undefined;
    const extent = anchorHost?.getElementsByTagName('wp:extent')[0] as Element | undefined;
    if (extent) {
      const boxW = parseInt(extent.getAttribute('cx') || '0', 10) || 0;
      const boxH = parseInt(extent.getAttribute('cy') || '0', 10) || 0;
      const dims = imageDimensions(permit.bytes, kind);
      if (boxW > 0 && boxH > 0) {
        let cx = boxW;
        let cy = boxH;
        if (dims && dims.width > 0 && dims.height > 0) {
          const ratio = dims.height / dims.width;
          cy = Math.round(cx * ratio);
          if (cy > boxH) {
            cy = boxH;
            cx = Math.round(cy / ratio);
          }
        }
        extent.setAttribute('cx', String(cx));
        extent.setAttribute('cy', String(cy));
        const ext = drawings[0].getElementsByTagName('a:ext')[0] as Element | undefined;
        if (ext) {
          ext.setAttribute('cx', String(cx));
          ext.setAttribute('cy', String(cy));
        }
      }
    }

    this.dropMediaIfUnused(doc, zip, oldRIds);
  }

  private readRels(zip: PizZip): string | null {
    const f = zip?.file?.('word/_rels/document.xml.rels');
    return f ? f.asText() : null;
  }

  /** Remove relationships/parts that the document no longer references. */
  private dropMediaIfUnused(doc: Document, zip: PizZip, rIds: string[]): void {
    if (!zip || rIds.length === 0) return;
    const relsXml = this.readRels(zip);
    if (!relsXml) return;
    const docXml = new (require('@xmldom/xmldom').XMLSerializer)().serializeToString(doc);
    let rels = relsXml;
    for (const rId of rIds) {
      if (docXml.includes(`"${rId}"`) || docXml.includes(`='${rId}'`)) continue;
      const re = new RegExp(`<Relationship\\b[^>]*\\bId="${rId}"[^>]*/>`);
      const m = re.exec(rels);
      if (!m) continue;
      const target = /Target="([^"]+)"/.exec(m[0])?.[1];
      rels = rels.replace(m[0], '');
      if (target && /^media\//.test(target)) {
        const part = 'word/' + target;
        if (zip.file(part)) zip.remove(part);
      }
    }
    if (rels !== relsXml) zip.file('word/_rels/document.xml.rels', rels);
  }

  private nextMediaName(zip: PizZip, ext: string): string {
    let max = 0;
    for (const key of Object.keys(zip.files)) {
      const m = /^word\/media\/image(\d+)\./i.exec(key);
      if (m) max = Math.max(max, parseInt(m[1], 10));
    }
    return 'image' + (max + 1) + '.' + ext;
  }

  private nextRelId(relsXml: string): string {
    let max = 0;
    const re = /Id="rId(\d+)"/g;
    let m: RegExpExecArray | null;
    while ((m = re.exec(relsXml)) !== null) max = Math.max(max, parseInt(m[1], 10));
    return 'rId' + (max + 1);
  }

  private addImagePart(zip: PizZip, bytes: Buffer, kind: 'png' | 'jpeg'): string | null {
    const relsXml = this.readRels(zip);
    if (!relsXml) return null;
    const ext = kind === 'png' ? 'png' : 'jpeg';
    const mediaName = this.nextMediaName(zip, ext);
    zip.file('word/media/' + mediaName, bytes);
    const rId = this.nextRelId(relsXml);
    const rel =
      '<Relationship Id="' + rId + '" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="media/' +
      mediaName + '"/>';
    const updated = relsXml.replace(/<\/Relationships>\s*$/, rel + '</Relationships>');
    zip.file('word/_rels/document.xml.rels', updated === relsXml ? relsXml.replace('</Relationships>', rel + '</Relationships>') : updated);
    return rId;
  }

  /** Permits that cannot be embedded in DOCX and must be appended to the PDF. */
  pdfPermits(permits: PermitPayload[]): PermitPayload[] {
    return (permits || []).filter((p) => detectPermitKind(p.bytes) === 'pdf');
  }
}
