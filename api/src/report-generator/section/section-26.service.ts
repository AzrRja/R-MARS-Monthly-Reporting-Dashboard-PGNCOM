import { Injectable } from '@nestjs/common';
import type { Document, Element } from '@xmldom/xmldom';
import PizZip from 'pizzip';
import { DocxTemplateService } from '../docx-template.service';

@Injectable()
export class Section26Service {
  constructor(private readonly tpl: DocxTemplateService) {}
  inject(doc: Document, url?: string | null, displayName?: string | null, zip?: PizZip) {
    const paras = Array.from(doc.getElementsByTagName('w:p')) as Element[];
    for (const p of paras) {
      const txt = Array.from(p.getElementsByTagName('w:t')).map(n => n.textContent || '').join('');
      if (!(/sharepoint/i.test(txt) && /http/i.test(txt))) {
        // Also catch the bare URL paragraph (no "sharepoint" word in the same <w:p>)
        if (!/https?:\/\//.test(txt)) continue;
      }
      if (!url) {
        // EMPTY-REPORT RULE: clear sample URL text AND unwrap the hyperlink so no
        // external relationship (rId38 -> Jadwal PM SIRKOM 2025.xlsx) survives.
        // Paragraph structure preserved; other runs untouched.
        const hypers = Array.from(p.getElementsByTagName('w:hyperlink')) as Element[];
        for (const h of hypers) {
          const rId = h.getAttribute('r:id');
          const runs = Array.from(h.getElementsByTagName('w:r')) as Element[];
          for (const r of runs) {
            const ts = Array.from(r.getElementsByTagName('w:t')) as Element[];
            for (const t of ts) t.textContent = '';
          }
          // Unwrap: move (emptied) runs out, drop the hyperlink element entirely
          for (const r of runs) p.insertBefore(r.cloneNode(true), h);
          p.removeChild(h);
          if (rId && zip) this.removeExternalRel(zip, rId);
        }
        // Clear any remaining bare URL text runs in this paragraph
        const runs = Array.from(p.getElementsByTagName('w:r')) as Element[];
        for (const r of runs) {
          const ts = Array.from(r.getElementsByTagName('w:t')) as Element[];
          for (const t of ts) {
            if (/https?:\/\//.test(t.textContent || '')) t.textContent = '';
          }
        }
        return;
      }
      // URL supplied: replace display text AND retarget the relationship so the
      // link opens the supplied URL (not the template sample target).
      const runs = Array.from(p.getElementsByTagName('w:r')) as Element[];
      for (const r of runs) {
        const ts = Array.from(r.getElementsByTagName('w:t')) as Element[];
        for (const t of ts) {
          if (/https?:\/\//.test(t.textContent || '')) {
            t.textContent = url;
          }
        }
      }
      const hypers = Array.from(p.getElementsByTagName('w:hyperlink')) as Element[];
      for (const h of hypers) {
        const ts = Array.from(h.getElementsByTagName('w:t')) as Element[];
        for (const t of ts) {
          if (/https?:\/\//.test(t.textContent || '')) {
            t.textContent = displayName || url;
          }
        }
        const rId = h.getAttribute('r:id');
        if (rId && zip) this.retargetExternalRel(zip, rId, url);
      }
      return;
    }
  }

  private removeExternalRel(zip: PizZip, rId: string) {
    try {
      const relsFile = zip.file('word/_rels/document.xml.rels');
      if (!relsFile) return;
      let relsXml = relsFile.asText() as string;
      const esc = rId.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      relsXml = relsXml.replace(new RegExp('<Relationship[^>]*Id="' + esc + '"[^>]*/>', 'g'), '');
      zip.file('word/_rels/document.xml.rels', relsXml);
    } catch { /* rel cleanup best-effort */ }
  }

  private retargetExternalRel(zip: PizZip, rId: string, url: string) {
    try {
      const relsFile = zip.file('word/_rels/document.xml.rels');
      if (!relsFile) return;
      let relsXml = relsFile.asText() as string;
      const esc = rId.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const safe = url.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
      relsXml = relsXml.replace(
        new RegExp('(Id="' + esc + '"[^>]*Target=")[^"]*(")', 'g'),
        '$1' + safe + '$2',
      );
      zip.file('word/_rels/document.xml.rels', relsXml);
    } catch { /* rel retarget best-effort */ }
  }
}
