# DOCX w:date Element Analysis Report

**Generated:** 2026-10-08
**DOCX File:** R-MARS_REGION-I_LAMPUNG_September-2026_v1.docx
**Total w:date Elements:** 64

---

## Summary

- **Total w:date elements found:** 64
- **Parent structure:** All elements are nested within `<w:sdt>` (Structured Data Tag) elements
- **Alias:** All use `w:alias="Tanggal"` (Date in Indonesian)
- **Tag:** All use `w:tag="Tanggal"`
- **Date Format:** All use `dd/MM/yyyy`
- **Language ID:** All use `id-ID` (Indonesian)
- **Calendar:** All use `gregorian`

---

## Date Value Distribution

| Date Value | Count | Notes |
|------------|-------|-------|
| 2026-10-09 | ~22 | Future dates (report period end + padding) |
| 2026-09-09 | ~10 | Within report period (Sep 2026) |
| 2026-09-10 | ~14 | Within report period (Sep 2026) |
| 2026-10-08 | ~14 | Current date / today |
| 2025-02-20 | ~4 | Placeholder/unset dates (shows placeholder) |

---

## Parent w:sdt Structure

**Structure Pattern:**
```xml
<w:sdtPr>
  <w:rPr>
    <w:rFonts w:ascii="Aptos" w:hAnsi="Aptos"/>
    <w:sz w:val="20"/>
    <w:szCs w:val="20"/>
  </w:rPr>
  <w:alias w:val="Tanggal"/>
  <w:tag w:val="Tanggal"/>
  <w:id w:val="...unique integer..."/>
  <w:placeholder>
    <w:docPart w:val="...UUID..."/>
  </w:placeholder>
  <w:date>
    <w:dateFormat w:val="dd/MM/yyyy"/>
    <w:lid w:val="id-ID"/>
    <w:storeMappedDataAs w:val="dateTime"/>
    <w:calendar w:val="gregorian"/>
  </w:date>
</w:sdtPr>
```

**Some dates have populated values:**
```xml
<w:date w:fullDate="2026-09-09T00:00:00Z">
  <w:dateFormat w:val="dd/MM/yyyy"/>
  <w:lid w:val="id-ID"/>
  <w:storeMappedDataAs w:val="dateTime"/>
  <w:calendar w:val="gregorian"/>
</w:date>
```

---

## Table Structure

- **All w:date elements belong to tables with 9 grid columns**
- **Table width:** 9000 twips (full page width)
- **Column widths:** 1st column ~10% (labels), remaining 8 columns ~11.25% each (data)

---

## Table Headers Found

The tables containing w:date elements appear to be inspection/maintenance result tables with these column headers:

1. **No** (Number)
2. **Description**
3. **Standard**
4. **Condition (OK)**
5. **Condition (NOK)**  
6. **Note/Finding**
7. **Evidence Upload**
8. **Corrective Action**
9. **Date**

---

## Observations

1. **Date placeholders:** Some w:date elements have `<w:showingPlcHdr/>` attribute indicating they're showing placeholder text (2025-02-20 dates)
2. **Date population:** 60 out of 64 dates are empty/unpopulated
3. **Template structure:** Uses Word content controls (w:sdt) for date input fields
4. **Consistent formatting:** All dates use Indonesian locale and Gregorian calendar
5. **Design pattern:** Date fields are embedded within structured data tags for easy data binding

---

## Conclusion

The DOCX template uses **64 w:date content controls** organized in inspection/maintenance tables. Each table has 9 columns and dates are used to capture inspection timestamps. The template includes placeholder dates for future/empty fields (2025-02-20) and some populated dates from the report generation process (2026-09-09, 2026-09-10, 2026-10-08, 2026-10-09).

All date elements follow a consistent structure:
- Nested inside w:sdt elements
- Use Indonesian language (id-ID)
- Display format: dd/MM/yyyy
- Calendar: Gregorian
- All belong to 9-column tables with inspection-related headers
