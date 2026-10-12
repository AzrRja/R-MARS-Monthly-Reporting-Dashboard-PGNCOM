import zipfile

templates = [
    r'C:\R-MARS\bahan\01-template-report\MONTHLY REPORT REGION I AREA LAMPUNG September.docx',
    r'C:\R-MARS\new template\MONTHLY REPORT Template.docx',
    r'C:\R-MARS\temp\new_template\MONTHLY REPORT Template.docx',
    r'C:\R-MARS\BLUEPRINT_R-MARS.docx',
    r'C:\R-MARS\temp\test_empty_report.docx',
]

for template in templates:
    print(f'=== {template} ===')
    try:
        z = zipfile.ZipFile(template)
        doc = z.read('word/document.xml').decode('utf-8')
        
        has_rmar = 'R-MARS' in doc
        has_template_version = 'templateVersion' in doc
        has_report_version = 'reportVersion' in doc
        has_hash = '8A766773' in doc
        
        print(f'  Has R-MARS: {has_rmar}')
        print(f'  Has templateVersion: {has_template_version}')
        print(f'  Has reportVersion: {has_report_version}')
        print(f'  Has hash: {has_hash}')
        z.close()
    except Exception as e:
        print(f'  Error: {e}')
    print()
