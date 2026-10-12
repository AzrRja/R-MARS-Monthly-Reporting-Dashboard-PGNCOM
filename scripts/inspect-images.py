import pymupdf as fitz

pdf_path = "C:/R-MARS/generated/R-MARS_REGION-I_MEDAN_1-Apr-2027_30-Apr-2027_v3.pdf"
doc = fitz.open(pdf_path)

for p_num in [32, 33]:
    page = doc[p_num - 1]
    images = page.get_images()
    drawings = page.get_drawings()
    print(f"Page {p_num}: images={len(images)}, drawings={len(drawings)}")
    for img in images:
        print("  image:", img)
