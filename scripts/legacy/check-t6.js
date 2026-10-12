const fs = require('fs');
const PizZip = require('pizzip');
const { DOMParser, XMLSerializer } = require('@xmldom/xmldom');

const GENERATED_PATH = 'C:/R-MARS/generated/R-MARS_REGION-I_LAMPUNG_September-2026_v1.docx';

try {
  const buf = fs.readFileSync(GENERATED_PATH);
  const zip = new PizZip(buf);
  const docXml = zip.file('word/document.xml').asText();
  const doc = new DOMParser().parseFromString(docXml, 'text/xml');
  const serializer = new XMLSerializer();
  
  const allTables = Array.from(doc.getElementsByTagName('w:tbl'));
  
  for (let i = 0; i < allTables.length; i++) {
    const tbl = allTables[i];
    const grid = tbl.getElementsByTagName('w:tblGrid')[0];
    if (grid) {
      const cols = grid.getElementsByTagName('w:gridCol');
      if (cols.length === 16) {
        console.log('=== Section 2.5 (T6 - Corrective Maintenances) ===\n');
        console.log('Table index:', i);
        
        const tblXml = serializer.serializeToString(tbl);
        const trs = tbl.getElementsByTagName('w:tr');
        console.log('Total rows:', trs.length);
        
        const tr0 = trs[0];
        const tr0Xml = serializer.serializeToString(tr0);
        const cell0 = tr0.getElementsByTagName('w:tc')[0];
        const cell0Xml = serializer.serializeToString(cell0);
        const cell0Content = cell0Xml.match(/<w:t[^>]*>[\s\S]*?<\/w:t>/);
        if (cell0Content) {
          console.log('\nHeader row - Cell 0 content:', cell0Content[0]);
        }
        
        const cell1 = tr0.getElementsByTagName('w:tc')[1];
        const cell1Xml = serializer.serializeToString(cell1);
        const cell1Content = cell1Xml.match(/<w:t[^>]*>[\s\S]*?<\/w:t>/);
        if (cell1Content) {
          console.log('Header row - Cell 1 content:', cell1Content[0]);
        }
        
        const sdtBlocks = tblXml.match(/<w:sdt[^>]*>[\s\S]*?<\/w:sdt>/g);
        console.log('\nTotal w:sdt blocks:', sdtBlocks ? sdtBlocks.length : 0);
        
        const dateSdts = sdtBlocks.filter(b => b.includes('w:fullDate'));
        console.log('w:sdt blocks with w:fullDate:', dateSdts ? dateSdts.length : 0);
        
        const placeholderSdts = sdtBlocks.filter(b => b.includes('<w:placeholder>'));
        console.log('w:sdt blocks with placeholder:', placeholderSdts ? placeholderSdts.length : 0);
        
        if (placeholderSdts && placeholderSdts.length > 0) {
          console.log('\n=== Sample empty w:sdt (first 500 chars) ===');
          console.log(placeholderSdts[0].substring(0, 500));
        }
        
        const emptySdts = sdtBlocks.filter(b => {
          const hasPlaceholder = b.includes('<w:placeholder>');
          const hasContent = b.includes('<w:sdtContent>') && b.includes('<w:t>');
          return hasPlaceholder && !hasContent;
        });
        console.log('\n=== Empty w:sdt (has placeholder, no content) ===');
        console.log('Count:', emptySdts ? emptySdts.length : 0);
        if (emptySdts.length === 0) {
          console.log('All w:sdt blocks in T6 have content (no empty date cells)');
        } else {
          console.log('Sample (first 400 chars):');
          console.log(emptySdts[0].substring(0, 400));
        }
        
        break;
      }
    }
  }
  
  console.log('\n=== Summary ===');
  console.log('1. w:fullDate="2025-02-20" present:', docXml.includes('w:fullDate="2025-02-20"'));
  
} catch (e) {
  console.error('Error:', e.message);
}
