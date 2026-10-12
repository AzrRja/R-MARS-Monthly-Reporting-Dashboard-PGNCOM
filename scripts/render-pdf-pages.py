import pymupdf as fitz
import os
import pathlib

pdf_path = "C:/R-MARS/generated/R-MARS_REGION-I_MEDAN_1-Apr-2027_30-Apr-2027_v3.pdf"
out_dir = pathlib.Path("C:/R-MARS/generated/medan_pages")
out_dir.mkdir(parents=True, exist_ok=True)

doc = fitz.open(pdf_path)
print(f"Total pages in regenerated Medan PDF: {len(doc)}")

for i, page in enumerate(doc):
    pix = page.get_pixmap(dpi=150)
    png_name = f"page_{i+1:02d}.png"
    pix.save(str(out_dir / png_name))
    txt = page.get_text().strip()
    words = len(txt.split())
    first_line = txt.split("\n")[0] if txt else "(EMPTY PAGE)"
    print(f"Page {i+1:02d}: {pix.width}x{pix.height}, words: {words:3d}, preview: {first_line[:60]}")

print("All pages rendered to PNG successfully.")
