import zipfile

z = zipfile.ZipFile(r'C:\R-MARS\generated\R-MARS_REGION-I_LAMPUNG_21-Agu-2026_20-Sep-2026_v2.docx')

print('=== Checking for R-MARS namespace or custom metadata ===')

# Check all custom XML for R-MARS data
for i in range(1, 6):
    try:
        content = z.read(f'customXml/item{i}.xml').decode('utf-8')
        if 'R-MARS' in content or 'templateVersion' in content or 'reportVersion' in content or '8A766773' in content:
            print(f'item{i}.xml contains R-MARS metadata')
            print(content)
    except Exception as e:
        print(f'item{i}.xml error: {e}')

print()
print('=== Checking main document.xml for metadata ===')
doc = z.read('word/document.xml').decode('utf-8')
if 'R-MARS' in doc or 'templateVersion' in doc or 'reportVersion' in doc:
    print('document.xml contains R-MARS metadata')
else:
    print('document.xml does NOT contain R-MARS metadata')

print()
print('=== Checking for any embedded JSON or XML metadata ===')
if '</r:ReportFile' in doc or '</r:Report' in doc:
    print('Found embedded report metadata tags')
else:
    print('No embedded report metadata tags found')
