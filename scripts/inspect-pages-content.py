import pymupdf as fitz
import sys

# Ensure UTF-8 output
sys.stdout.reconfigure(encoding='utf-8')

pdf_path = "C:/R-MARS/generated/R-MARS_REGION-I_MEDAN_1-Apr-2027_30-Apr-2027_v3.pdf"
doc = fitz.open(pdf_path)

print(f"=== DETAILED CONTENT INSPECTION OF ALL {len(doc)} PAGES ===")
for i, page in enumerate(doc):
    txt = page.get_text()
    lines = [line.strip() for line in txt.split("\n") if line.strip()]
    body_lines = [l for l in lines if not ("PT Perusahaan Gas Negara" in l or "061200.PK" in l or "Halaman" in l or "Penyediaan Layanan" in l)]
    sample = " | ".join(body_lines[:5]).encode("ascii", errors="replace").decode("ascii")
    print(f"P{i+1:02d} (lines: {len(body_lines):3d}): {sample[:110]}")
