import zipfile

z = zipfile.ZipFile(r'C:\R-MARS\generated\R-MARS_REGION-I_LAMPUNG_21-Agu-2026_20-Sep-2026_v2.docx')

print('=== All custom XML items ===')
for i in range(1, 6):
    try:
        content = z.read(f'customXml/item{i}.xml').decode('utf-8')
        print(f'--- item{i}.xml ---')
        if len(content) > 500:
            print(content[:500] + '...')
        else:
            print(content)
        print()
    except Exception as e:
        print(f'item{i}.xml: {e}')
        print()

print('=== Checking customXml itemProps ===')
for i in range(1, 6):
    try:
        content = z.read(f'customXml/itemProps{i}.xml').decode('utf-8')
        print(f'--- itemProps{i}.xml ---')
        print(content)
        print()
    except Exception as e:
        print(f'itemProps{i}.xml: {e}')
        print()
