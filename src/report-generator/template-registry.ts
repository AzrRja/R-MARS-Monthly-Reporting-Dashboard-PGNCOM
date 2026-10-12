import { createHash } from 'crypto';
import * as fs from 'fs';
import { DocxTemplateService } from './docx-template.service';

export type TemplateIdentity = {
  templateId: string;
  templateName: string;
  templateVersion: string;
  templateHash: string;
  shortHash: string;
};

export const ACTIVE_TEMPLATE_ID = 'monthly-report-template-v2';
export const ACTIVE_TEMPLATE_NAME = 'MONTHLY REPORT Template';
export const ACTIVE_TEMPLATE_VERSION = '2.0.0';

export function resolveActiveTemplate(tpl?: DocxTemplateService): TemplateIdentity {
  const service = tpl ?? new DocxTemplateService();
  const { hash } = service.loadZip();
  const shortHash = `${hash.slice(0, 8)}...${hash.slice(-6)}`;
  return {
    templateId: ACTIVE_TEMPLATE_ID,
    templateName: ACTIVE_TEMPLATE_NAME,
    templateVersion: ACTIVE_TEMPLATE_VERSION,
    templateHash: hash,
    shortHash,
  };
}

export function templateFileFingerprint(): { hash: string; bytes: number } {
  const buf = fs.readFileSync(DocxTemplateService.TEMPLATE_PATH);
  return { hash: createHash('sha256').update(buf).digest('hex'), bytes: buf.length };
}
