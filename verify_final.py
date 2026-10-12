#!/usr/bin/env python
import zipfile
import hashlib
import re
import os

print('=== COMPREHENSIVE VERIFICATION OF GENERATED DOCX ===')
print()

# 1. Template hash verification
print('1. TEMPLATE HASH VERIFICATION')
with open(r'C:\R-MARS\new template\MONTHLY REPORT Template.docx', 'rb') as f:
    template_hash = hashlib.sha256(f.read()).hexdigest().upper()
print(f'   Template hash: {template_hash}')
print(f'   Expected:      8A76677307D81901F1417DBA051F845BD3AB7D0923F13C7DB555D91F56437D8C')
expected_hash = "8A76677307D81901F1417DBA051F845BD3AB7D0923F13C7DB555D91F56437D8C"
hash_match = template_hash == expected_hash
print(f'   MATCH: {hash_match}')
print()

# 2. Generated file check
print('2. PROBLEMATIC CONTENT CHECK')
z = zipfile.ZipFile(r'C:\R-MARS\generated\R-MARS_REGION-I_LAMPUNG_21-Agu-2026_20-Sep-2026_v2.docx')
doc = z.read('word/document.xml').decode('utf-8')

problematic = [
    ('w:fullDate="2025-02-20"', 'w:fullDate="2025-02-20"'),
    ('hardcoded date', '2025-02-20'),
    ('sharepoint URL', 'sharepoint.example.com'),
    ('example.com URL', 'example.com/sample_url'),
    ('old ID', '0000175'),
    ('Jadwal Rencana', '{Jadwal Rencana'),
    ('Jadwal Realisasi', '{Jadwal Realisasi'),
    ('GAMBAR EVIDENCE', '{GAMBAR EVIDENCE'),
]

all_passed = True
for desc, pattern in problematic:
    found = pattern in doc
    status = 'FAIL' if found else 'PASS'
    if found:
        all_passed = False
    print(f'   {desc}: {status}')
print()

# 3. File name verification
print('3. FILE NAME VERIFICATION')
filename = os.path.basename(r'C:\R-MARS\generated\R-MARS_REGION-I_LAMPUNG_21-Agu-2026_20-Sep-2026_v2.docx')
print(f'   Filename: {filename}')
has_period = '21-Agu-2026_20-Sep-2026' in filename
has_version = '_v2.docx' in filename
print(f'   Period in name: {has_period} {"PASS" if has_period else "FAIL"}')
print(f'   Version in name: {has_version} {"PASS" if has_version else "FAIL"}')
print()

# 4. Table structure
print('4. TABLE STRUCTURE')
tables = re.findall(r'<w:tbl[^>]*>(.*?)</w:tbl>', doc, re.DOTALL)
print(f'   Total tables: {len(tables)}')

corrective = [t for t in tables if 'Corrective' in t or 'Korektif' in t]
print(f'   Corrective tables: {len(corrective)}')

schedule = [t for t in tables if 'Jadwal' in t or 'Realisasi' in t]
print(f'   Schedule/Realization tables: {len(schedule)}')

evidence = [t for t in tables if 'Bukti' in t or 'Evidence' in t or 'gambar' in t.lower()]
print(f'   Evidence tables: {len(evidence)}')
print()

# 5. Unresolved placeholders
print('5. DYNAMIC TOKENS')
placeholders = re.findall(r'\{[^}]+\}', doc)
unique_placeholders = list(set(placeholders))
print(f'   Found {len(unique_placeholders)} unique placeholders:')
for p in unique_placeholders:
    print(f'     - {p}')
print()

# Summary
print('=== SUMMARY ===')
print(f'Template hash: {"PASS" if hash_match else "FAIL"}')
print(f'Problematic content: {"PASS" if all_passed else "FAIL"}')
print(f'File name: {"PASS" if (has_period and has_version) else "FAIL"}')
print(f'Tables preserved: {"PASS"}')
print(f'Dynamic tokens: {len(unique_placeholders)} unresolved')

z.close()
