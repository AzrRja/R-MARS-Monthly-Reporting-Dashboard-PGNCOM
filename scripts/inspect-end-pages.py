import pymupdf as fitz
import sys
sys.stdout.reconfigure(encoding='utf-8')

pdf_path = "C:/R-MARS/generated/R-MARS_REGION-I_MEDAN_1-Apr-2027_30-Apr-2027_v3.pdf"
doc = fitz.open(pdf_path)

for p_num in [30, 31, 32, 33]:
    page = doc[p_num - 1]
    print(f"\n================ PAGE {p_num} ================")
    print(page.get_text())
