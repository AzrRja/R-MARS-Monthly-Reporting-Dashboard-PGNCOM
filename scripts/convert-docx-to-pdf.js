const fs = require('fs');
const path = require('path');

async function convert() {
  const docxPath = process.argv[2] || 'C:/R-MARS/generated/R-MARS_REGION-I_MEDAN_1-Apr-2027_30-Apr-2027_v3.docx';
  const pdfPath = process.argv[3] || 'C:/R-MARS/generated/R-MARS_REGION-I_MEDAN_1-Apr-2027_30-Apr-2027_v3.pdf';
  const buffer = fs.readFileSync(docxPath);
  const fileName = path.basename(docxPath);

  const form = new FormData();
  form.append('files', new Blob([new Uint8Array(buffer)], { type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' }), fileName);

  console.log('Sending DOCX to Gotenberg for conversion...');
  const res = await fetch('http://localhost:3000/forms/libreoffice/convert', { method: 'POST', body: form });
  if (!res.ok) {
    throw new Error(`Gotenberg responded ${res.status}: ${await res.text()}`);
  }
  const pdfBuf = Buffer.from(await res.arrayBuffer());
  fs.writeFileSync(pdfPath, pdfBuf);
  console.log(`Saved PDF to ${pdfPath} (${pdfBuf.length} bytes)`);
}

convert().catch(err => {
  console.error(err);
  process.exit(1);
});
