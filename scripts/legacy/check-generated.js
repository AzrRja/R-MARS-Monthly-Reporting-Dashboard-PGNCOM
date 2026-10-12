const fs = require('fs');
const PizZip = require('pizzip');
const { DOMParser, XMLSerializer } = require('@xmldom/xmldom');

const GENERATED_PATH = 'C:/R-MARS/generated/R-MARS_REGION-I_LAMPUNG_September-2026_v1.docx';

try {
  const buf = fs.readFileSync(GENERATED_PATH);
  const zip = new PizZip(buf);
  const docXml = zip.file('word/document.xml').asText();
  const doc = new DOMParser().parseFromString(docXml, 'text/xml');
  
  const allTables = Array.from(doc.getElementsByTagName('w:tbl'));
  console.log('=== Total tables:', allTables.length, '===\n');
  
  for (let i = 0; i < allTables.length; i++) {
    const tbl = allTables[i];
    const grid = tbl.getElementsByTagName('w:tblGrid')[0];
    if (grid) {
      const cols = grid.getElementsByTagName('w:gridCol');
      if (cols.length === 16) {
        console.log('T6 found at table index:', i);
        
        const serializer = new XMLSerializer();
        const tblXml = serializer.serializeToString(tbl);
        console.log('\n=== T6 table content (first 3000 chars) ===');
        console.log(tblXml.substring(0, 3000));
        
        const trs = tbl.getElementsByTagName('w:tr');
        console.log('\n=== Number of rows:', trs.length, '===\n');
        
        const tds = tbl.getElementsByTagName('w:tc');
        console.log('Number of cells:', tds.length);
        
        const dates = tblXml.match(/w:fullDate="[^"]+"/g);
        console.log('\nAll w:fullDate occurrences in T6:', dates ? dates.length : 0);
        if (dates) {
          dates.forEach(d => console.log('  -', d));
        }
        
        const sdtContents = tblXml.match(/<w:sdtContent>[\s\S]*?<\/w:sdtContent>/g);
        console.log('\nNumber of w:sdtContent blocks:', sdtContents ? sdtContents.length : 0);
        
        for (let j = 0; j < Math.min(5, sdtContents ? sdtContents.length : 0); j++) {
          const content = sdtContents[j];
          const dateMatch = content.match(/w:fullDate="([^"]+)"/);
          if (dateMatch) {
            console.log('sdtContent ' + (j+1) + ' date:', dateMatch[1]);
          } else {
            console.log('sdtContent ' + (j+1) + ': no date field');
          }
        }
        
        break;
      }
    }
  }
  
  console.log('\n=== Checking for 2025-02-20 in entire doc ===');
  console.log('w:fullDate="2025-02-20" present:', docXml.includes('w:fullDate="2025-02-20"'));
  
} catch (e) {
  console.error('Error:', e.message);
}
