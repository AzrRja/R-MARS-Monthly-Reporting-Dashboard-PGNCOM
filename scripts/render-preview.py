import pymupdf
import os

pdf_path = "generated/R-MARS_REGION-I_LAMPUNG_21-Feb-2027_20-Mar-2027_v2.pdf"
doc = pymupdf.open(pdf_path)
print(f"Total Pages in Generated PDF: {len(doc)}")

out_dir = "generated/sample_preview"
os.makedirs(out_dir, exist_ok=True)

# Let's inspect some pages
pages_to_render = [0, 1, 2, 3, 4, len(doc) - 2, len(doc) - 1]
for idx in pages_to_render:
    if 0 <= idx < len(doc):
        page = doc[idx]
        pix = page.get_pixmap(dpi=130)
        out_file = os.path.join(out_dir, f"page_{idx+1}.png")
        pix.save(out_file)
        print(f"Rendered Page {idx+1}: {out_file} (Text preview: {page.get_text()[:120].strip()!r})")
