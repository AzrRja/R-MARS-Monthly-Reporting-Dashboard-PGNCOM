import zipfile
import re

z = zipfile.ZipFile(r'C:\R-MARS\generated\R-MARS_REGION-I_LAMPUNG_21-Agu-2026_20-Sep-2026_v2.docx')
xml_content = z.read('word/document.xml').decode('utf-8')
z.close()

print('=== Analyzing document structure ===')
print()

# Find all headers
sample = re.findall(r'<w:t[^>]*>([^<]*)</w:t>', xml_content[:2000])
print('Sample text content from beginning:')
for s in sample[:10]:
    print(f'  {s}')

print()
print('=== Looking for key sections ===')

# Look for section headers
section_patterns = [
    r'2\.[57]',  # Section numbers
    r'Corrective',
    r'Korektif',
    r'Schedule',
    r'Realization',
    r'Bukti',
    r'Evidence',
    r'Jadwal',
]

for pattern in section_patterns:
    matches = re.findall(pattern, xml_content, re.IGNORECASE)
    if matches:
        print(f'{pattern}: {len(matches)} found')

print()
print('=== Checking table content ===')

# Get table content with headers
tables = re.findall(r'<w:tbl[^>]*>(.*?)</w:tbl>', xml_content, re.DOTALL)
print(f'Total tables: {len(tables)}')

for i, table in enumerate(tables[:3], 1):
    rows = re.findall(r'<w:tr[^>]*>(.*?)</w:tr>', table, re.DOTALL)
    print(f'Table {i}: {len(rows)} rows')
    for j, row in enumerate(rows[:2], 1):
        cells = re.findall(r'<w:tc[^>]*>(.*?)</w:tc>', row, re.DOTALL)
        print(f'  Row {j}: {len(cells)} cells')
        for k, cell in enumerate(cells[:1], 1):
            texts = re.findall(r'<w:t[^>]*>([^<]*)</w:t>', cell, re.DOTALL)
            if texts:
                print(f'    Cell {k}: {texts[0]}')
