import zipfile
import xml.etree.ElementTree as ET
import re

z = zipfile.ZipFile(r'C:\R-MARS\generated\R-MARS_REGION-I_LAMPUNG_21-Agu-2026_20-Sep-2026_v2.docx')
xml_content = z.read('word/document.xml').decode('utf-8')
z.close()

print('=== Checking template version markers ===')
print()

# Search for R-MARS specific patterns
patterns = {
    'templateVersion': re.findall(r'templateVersion[\s=][\"\']?([^\"\'\s>]+)', xml_content, re.IGNORECASE),
    'reportVersion': re.findall(r'reportVersion[\s=][\"\']?([^\"\'\s>]+)', xml_content, re.IGNORECASE),
    'fileName': re.findall(r'fileName[\s=][\"\']?([^\"\'\s>]+)', xml_content, re.IGNORECASE),
    'ReportFile': re.findall(r'ReportFile[\s=][\"\']?([^\"\'\s>]+)', xml_content, re.IGNORECASE),
}

for pattern_name, matches in patterns.items():
    if matches:
        print(f'{pattern_name}: {matches}')
    else:
        print(f'{pattern_name}: NOT FOUND')

# Look for R-MARS specific content type
print()
print('=== Checking for R-MARS content type ===')
if 'R-MARS' in xml_content:
    print('R-MARS FOUND in document.xml')
else:
    print('R-MARS NOT FOUND in document.xml')

# Look for period dates in document
print()
print('=== Checking period date references ===')
period_dates = re.findall(r'21-Agu-2026|20-Sep-2026', xml_content)
if period_dates:
    print(f'Found period dates: {period_dates}')
else:
    print('No period dates found')

# Count tables
print()
print('=== Table count ===')
tables = xml_content.count('<w:tbl')
print(f'Tables in document: {tables}')

# Check hash in custom XML
print()
print('=== Checking for template hash ===')
if '8A76677307D81901F1417DBA051F845BD3AB7D0923F13C7DB555D91F56437D8C' in xml_content:
    print('HASH FOUND in document.xml')
else:
    print('HASH NOT FOUND in document.xml')

# Check for version markers in document
print()
print('=== Checking for version markers ===')
if '_v2.docx' in xml_content:
    print('_v2.docx FOUND')
elif '_v2' in xml_content:
    print('_v2 FOUND (without .docx)')
else:
    print('Version marker NOT FOUND')

# Check SharePoint URLs
print()
print('=== Checking for SharePoint/Example URLs ===')
if 'sharepoint.example.com' in xml_content:
    print('sharepoint.example.com FOUND - FAIL')
else:
    print('sharepoint.example.com absent - PASS')
    
if 'example.com/sample_url' in xml_content:
    print('example.com/sample_url FOUND - FAIL')
else:
    print('example.com/sample_url absent - PASS')

# Check for date 2025-02-20
print()
print('=== Checking for hardcoded date ===')
if '2025-02-20' in xml_content:
    print('2025-02-20 FOUND - FAIL')
else:
    print('2025-02-20 absent - PASS')

# Check w:fullDate attribute
print()
print('=== Checking for w:fullDate attribute ===')
if 'w:fullDate=' in xml_content:
    print('w:fullDate attribute FOUND - FAIL')
else:
    print('w:fullDate attribute absent - PASS')

# Count specific table sections
print()
print('=== Table Structure Analysis ===')
import re

tables_found = re.findall(r'<w:tbl[^>]*>.*?</w:tbl>', xml_content, re.DOTALL)
print(f'Total tables: {len(tables_found)}')

# Check for Corrective Maintenance table
corrective_found = False
for i, table in enumerate(tables_found, 1):
    if 'Corrective' in table or 'Korektif' in table:
        corrective_found = True
        rows = table.count('<w:tr')
        print(f'Corrective Maintenance table found at position {i}, rows: {rows}')

if not corrective_found:
    print('Corrective Maintenance table NOT FOUND')

# Check for Schedule/Realization tables
schedule_tables = []
for i, table in enumerate(tables_found, 1):
    if 'Jadwal' in table or 'Realisasi' in table:
        rows = table.count('<w:tr')
        schedule_tables.append((i, rows))
        
print(f'Schedule/Realization tables found: {len(schedule_tables)}')

# Check for Evidence table
evidence_tables = []
for i, table in enumerate(tables_found, 1):
    if 'Bukti' in table or 'Evidence' in table or 'gambar' in table.lower():
        rows = table.count('<w:tr')
        evidence_tables.append((i, rows))

print(f'Evidence tables found: {len(evidence_tables)}')

# Check for unresolved placeholders
print()
print('=== Checking for unresolved placeholders ===')
placeholders = re.findall(r'\{[^}]+\}', xml_content)
unique_placeholders = list(set(placeholders))
print(f'Found {len(unique_placeholders)} unique placeholders')
for p in unique_placeholders[:20]:
    print(f'  - {p}')
