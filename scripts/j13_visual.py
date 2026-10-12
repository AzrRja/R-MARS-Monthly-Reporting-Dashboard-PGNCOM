import fitz, pathlib, json, hashlib, os, re, sys
tpl_path="C:/R-MARS/generated/visual/tpl.pdf"
gen_path="C:/R-MARS/generated/visual/gen.pdf"
tpl=fitz.open(tpl_path)
gen=fitz.open(gen_path)
print(f"tpl pages {len(tpl)} gen pages {len(gen)}")
for i in range(min(len(tpl), len(gen))):
    r1=tpl[i].rect
    r2=gen[i].rect
    orient1="L" if r1.width>r1.height else "P"
    orient2="L" if r2.width>r2.height else "P"
    print(f"P{i+1:02d} tpl {r1.width:.0f}x{r1.height:.0f} {orient1} gen {r2.width:.0f}x{r2.height:.0f} {orient2} {'OK' if r1==r2 else 'DIFF'}")
# Find sections via text search
sections=[
    ("2.1", "Jadwal Rencana"),
    ("2.2", "Call Duration"),
    ("2.3", "Device Management"),
    ("2.4", "Preventive Maintenance"),
    ("2.5", "Corrective Maintenance"),
    ("2.6", "Jadwal dan Realisasi"),
    ("2.7", "Foto Dokumentasi"),
]
def find_sections(doc):
    res={}
    for i, page in enumerate(doc):
        txt=page.get_text()
        for sid, kw in sections:
            if kw.lower() in txt.lower() and sid not in res:
                # capture first occurrence
                res[sid]=i+1
                # also check if appears later again, store all
    # also find all occurrences
    all_occ={}
    for sid, kw in sections:
        pages=[]
        for i, page in enumerate(doc):
            if kw.lower() in page.get_text().lower():
                pages.append(i+1)
        all_occ[sid]=pages
    return res, all_occ

tpl_first, tpl_all=find_sections(tpl)
gen_first, gen_all=find_sections(gen)
print("tpl first", tpl_first)
print("gen first", gen_first)
print("tpl all", tpl_all)
print("gen all", gen_all)

# Detailed T5 check on gen
# Find page containing Preventive Maintenance Parameter Inspeksi
for i, page in enumerate(gen):
    txt=page.get_text()
    if "Preventive Maintenance" in txt and "Parameter Inspeksi" in txt:
        print(f"\n--- gen page {i+1} is T5 page ---")
        # Count O and N occurrences in text
        o_count=txt.count(" O ") + txt.count("\nO\n")
        # More precise: search for standalone O and N in T5 header row
        # Extract words
        words=page.get_text("words")
        # Find header Software Hardware System
        for w in words:
            if w[4] in ("Software","Hardware","System","Operating","Application","Camera","LCD","Network","Charge","Modulation"):
                print(f"  word {w[4]} at {w[0]:.0f},{w[1]:.0f}")
        # Check that page has 13 LAMP aliases
        lamp_count=sum(1 for w in words if "LAMP_" in w[4])
        print(f"  LAMP alias words on T5 page: {lamp_count}")
        # Render rect info for drawings
        drawings=page.get_drawings()
        print(f"  drawings (borders/lines) count {len(drawings)}")
        break

# Render thumbnails for visual evidence (150 dpi)
out_dir=pathlib.Path("C:/R-MARS/generated/visual/thumbs")
out_dir.mkdir(parents=True, exist_ok=True)
for doc, name in [(tpl,"tpl"),(gen,"gen")]:
    for i, page in enumerate(doc):
        if i>=12: break
        pix=page.get_pixmap(dpi=90)
        pix.save(str(out_dir / f"{name}_p{i+1:02d}.png"))
        print(f"thumb {name}_p{i+1:02d}.png {pix.width}x{pix.height}")

# Check text invariants
for doc_path, label in [(tpl_path,"tpl"),(gen_path,"gen")]:
    doc=fitz.open(doc_path)
    full=" ".join([p.get_text() for p in doc])
    print(f"\n--- {label} invariants ---")
    print(f" has Jawal: {'Jawal' in full}")
    print(f" has Compiring: {'Compiring' in full}")
    print(f" has 0000175: {'0000175' in full}")
    print(f" has 0000163: {'0000163' in full}")
    print(f" has SKU: {'SKU' in full}")
    # Check T2 alias count
    lamp_occ=full.count("LAMP_")
    print(f" LAMP_ occurrences total {lamp_occ}")

# Compare page counts for fidelity
print(f"\npage count tpl={len(tpl)} gen={len(gen)} {'PASS' if len(tpl)==len(gen) else 'FAIL'}")
