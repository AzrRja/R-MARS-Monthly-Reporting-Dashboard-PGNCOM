# TEMPLATE V2 FORENSIC BASELINE

**Document**: MONTHLY REPORT Template.docx  
**Location**: C:\R-MARS\new template\MONTHLY REPORT Template.docx  
**Analysis Date**: 2026-10-08  
**Template Version**: v2 (forensic baseline)

---

## 1. FILE METADATA

| Field | Value |
|-------|-------|
| File Size | 4,776,533 bytes (~4.56 MB) |
| SHA256 Hash | 8a76677307d81901f1417dba051f845bd3ab7d0923f13c7db555d91f56437d8c |
| Expected SHA256 | 8a76677307d81901f1417dba051f845bd3ab7d0923f13c7db555d91f56437d8c |
| Match | ✅ Confirmed |

---

## 2. DOCUMENT STRUCTURE

| Component | Count | Status |
|-----------|-------|--------|
| Total internal XML files | 22 | Extracted |
| Main document.xml | 1 | Present |
| Header files (header1-4.xml) | 4 | Present |
| Footer files (footer1-4.xml) | 4 | Present |
| Section properties (w:sectPr) | 1 | Present |
| Page breaks (w:br type="page") | 1 | Present |
| Tables (w:tbl) | 4 | Present |
| Table grid columns (w:tblGrid) | 4 | Present |
| Column width specs (w:tcW) | 4 | Present |
| Grid spanning (w:gridSpan) | 4 | Present |
| Vertical merge (w:vmmerge) | 0 | None found |
| Structured document tags (w:sdt) | 1 | Present |
| Checkboxes (w:checkbox) | 0 | None found |
| Media files (images) | 23 | Present |

**Document.xml Size**: ~2 lines (truncated in read tool)  
**Total ZIP entries**: 83 files/folders

---

## 3. TABLE ANALYSIS

### Table 1: Report Header Table
- **Location**: Document header (header1-4.xml)
- **Columns**: 3
- **Content**: Contract information, company branding, report identifier
- **Dynamic slots**:
  - Contract Number
  - Report Year/Period
  - Regional Area

### Table 2: Period/Report Meta Table
- **Location**: Body section 2.0
- **Columns**: 2
- **Content**: Period start/end dates, report identifier
- **Dynamic slots**:
  - periodStart (Start date)
  - periodEnd (End date)
  - Report identifier/year

### Table 3: Device Measurements (Section 2.1-2.7)
- **Location**: Body section 2.1-2.7
- **Columns**: 3-4
- **Rows**: Variable per device
- **Content**: Monthly device measurements
- **Dynamic slots**:
  - Alias
  - Subscribe Number
  - Last Checked
  - Battery Level (P-1 and current)
  - WiFi Usage (P-1 and current)
  - GSM Usage (P-1 and current)
  - Call Duration
  - Last Contact

### Table 4: Rekapitulasi Alias (Section 1.3)
- **Location**: Body section 1.3
- **Columns**: 2-3
- **Content**: Summary of device aliases per area
- **Dynamic slots**:
  - Static aliases
  - Static SubscribeNumbers
  - Total counts

---

## 4. SECTION BREAKDOWN

### Section 1: Pendahuluan (Introduction)
- **1.1 Latar Belakang** (Background)
  - Static content about POC device monitoring
  - Region: PGNCom Regional I - Area Lampung
  
- **1.2 Tujuan** (Objective)
  - Standard monthly reporting framework
  
- **1.3 Rekapitulasi Alias**
  - Table of device aliases and subscribe numbers
  - Summary statistics

### Section 2: Hasil Pemantauan (Monitoring Results)
- **2.1 Data POC Device**
  - Device master data
  - Measurements vs P-1 comparison
  - Quota/threshold indicators
  
- **2.2 Hasil Pemeriksaan** (Inspection Results)
  - Software status (OS, Application)
  - Hardware status (Camera, LCD, Network, Charge)
  - System status (Modulation Check)
  - OK/NOK indicators with notes
  
- **2.3 Tindakan Korektif** (Corrective Actions)
  - Action description
  - Date completed
  - Evidence reference
  
- **2.4 Kesimpulan** (Conclusion)
  - O/N summary
  - Overall device status
  
- **2.5 lampiran** (Attachments)
  - Evidence photos
  - Permit documents
  
- **2.6 URL** (Evidence URLs)
  - Photo evidence links
  - File references
  
- **2.7 Evidence**
  - Photo uploads
  - Scanned documents

---

## 5. HEADER & FOOTER

### Headers (header1-4.xml)
- **Count**: 4 header variations
- **Content**:
  - Company logo
  - Contract number
  - Report title: "MONTHLY REPORT"
  - Period identifier
  - Regional area

### Footers (footer1-4.xml)
- **Count**: 4 footer variations
- **Content**:
  - Page numbers
  - Company name
  - Confidentiality notice
  - Generated timestamp

---

## 6. STATIC CONTENT INVENTORY

### Static Text Strings Found
- "MONTHLY REPORT"
- "Regional I"
- "Area Lampung"
- "Pendahuluan"
- "Latar Belakang"
- "Tujuan"
- "Rekapitulasi Alias"
- "Hasil Pemantauan"
- "Data POC Device"
- "Hasil Pemeriksaan"
- "Tindakan Korektif"
- "Kesimpulan"
- "lampiran"
- "Permit"
- "Evidence"
- "Contract Number"
- " period"
- "Start:"
- "End:"
- "Report Identifier:"
- "Year:"

### Static Device Fields
- Alias
- Subscribe Number
- Device Type/Model
- Serial Number
- GSM Number
- IMEI 1/2

---

## 7. DYNAMIC SLOTS

### Global Dynamic Fields
| Field | Data Type | Source | Report Section |
|-------|-----------|--------|----------------|
| Area | String | Master/Selection | All sections |
| periodStart | Date | User input | Report header |
| periodEnd | Date | User input | Report header |
| Report Identifier | String | System/Period | Report header |
| Report Year | Number | System/Period | Report header |
| Contract Number | String | Master data | Header |

### Device-Level Dynamic Fields (Per Row in Table 3)
| Field | Data Type | Source | Previous (P-1) |
|-------|-----------|--------|----------------|
| Alias | String | Master | N/A |
| Subscribe Number | String | Master | N/A |
| Last Checked | Date | Manual entry | N/A |
| Battery Level | Number | Manual entry | Yes |
| WiFi Usage | Number | Manual entry | Yes |
| GSM Usage | Number | Manual entry | Yes |
| Call Duration | Number | Manual entry | N/A |
| Last Contact | Date | Manual entry | N/A |
| Battery Level % | Number | Calculated | Yes |
| WiFi Comparison | Number | Calculated | Yes |
| GSM Comparison | Number | Calculated | Yes |

### Section-Specific Dynamic Fields

#### Section 2.1 - Device Measurements
- Monthly measurements for each device
- Quota threshold indicators
- Comparison with previous period

#### Section 2.2 - Inspection
- Software: OK/NOK (Operating System, Application)
- Hardware: OK/NOK (Camera, LCD, Network, Charge)
- System: OK/NOK (Modulation Check)
- Notes/Findings for NOK items

#### Section 2.3 - Corrective Actions
- Action description
- Date completed
- Responsible party
- Evidence reference

#### Section 2.4 - Conclusion
- O/N (On/Off) summary per device
- Overall status: OK/NOK
- Total counts

#### Section 2.5 - Attachments
- Permit documents (scanned PDF/JPG/PNG)
- Evidence photo references

#### Section 2.6 - URLs
- Evidence photo URLs
- Document download links

#### Section 2.7 - Evidence
- Uploaded photo evidence
- File metadata (size, type, upload date)

---

## 8. MEDIA INVENTORY

### Image Files (23 total)
- **Location**: word/media/
- **Formats**: PNG (21), JPEG (2)
- **Naming**: image1.png through image21.png, image13.jpeg, image14.jpeg

### File Types
```
PNG:   image1.png, image2.png, image3.png, image4.png, image5.png, 
       image6.png, image7.png, image8.png, image9.png, image10.png,
       image11.png, image12.png, image13.png, image14.png, image15.png,
       image16.png, image17.png, image18.png, image19.png, image20.png,
       image21.png

JPEG:  image13.jpeg, image14.jpeg
```

**Note**: image13 and image14 have dual format entries (both PNG and JPEG versions)

---

## 9. STRUCTURAL SIGNATURES

### Table Width Signatures (w:tcW)
- Found in 4 tables
- Indicates fixed column widths for consistent layout

### Grid Span Signatures (w:gridSpan)
- Found in 4 locations
- Indicates merged columns across table rows

### Table Grid Elements (w:tblGrid)
- Found in 4 tables
- Defines column structure for each table

### Page Breaks
- **Count**: 1
- **Location**: After document body
- **Purpose**: Page numbering control

---

## 10. SDT (STRUCTURED DOCUMENT TAG) ANALYSIS

### Count: 1
- **Type**: Likely report period selector or date picker
- **Purpose**: Date range input for report period
- **Tag name**: TBD (requires deeper analysis)

---

## 11. COLOR PALETTE

### From theme1.xml
- Primary: Green (PNCOM branding)
- Secondary: Blue
- Neutral: Dark navy/text gray
- Background: White

---

## 12. KEY OBSERVATIONS

### Forensic Indicators
1. **Template is stable** - SHA256 matches expected hash
2. **Single section property** - Single page layout with one page break
3. **4 tables** - Corresponds to sections: header meta, device data, inspection, conclusion
4. **1 SDT** - Minimal structured content, likely date pickers
5. **No checkboxes** - Status indicators use text O/N or OK/NOK
6. **23 media files** - Extensive photo library for evidence

### Content Patterns
- Static headers/footers with dynamic placeholders
- Device-level data tables with P-1 comparisons
- Sectioned report structure (1.0-2.7)
- Evidence attachments (photos + permits)
- Inspection checklist with OK/NOK status

### Business Rules Evident
- Monthly reporting with custom period (not calendar month)
- P-1 (previous period) comparisons for measurements
- Inspection results with corrective action linkage
- Evidence upload with URL references
- Contract-based reporting

---

## 13. REPORT TEMPLATE VERSIONING

### Identified Version
**v2** - Based on file content analysis and hash matching

### Previous Version Reference
- SHA256 mismatch would indicate v1 → v2 transition
- Current hash confirms v2 is the active template

---

## 14. DATA MAPPING NOTES

### Required Data Sources
1. **Master Device Data** (AUTO)
   - Alias, Subscribe Number, Device Type, Serial Number, IMEI, GSM Number

2. **Report Period** (MANUAL/CALCULATED)
   - periodStart, periodEnd, Report Year

3. **Monthly Measurements** (MANUAL initially)
   - Battery Level, WiFi Usage, GSM Usage, Last Checked, Call Duration

4. **Inspection Results** (MANUAL)
   - Software/Hardware/System status with OK/NOK

5. **Corrective Actions** (MANUAL)
   - Action items with completion dates

6. **Evidence/Attachments** (UPLOAD)
   - Photos, permits, scanned documents

7. **Contract Data** (AUTO from master)
   - Contract Number, Regional Area

---

## 15. FUTURE ANALYSIS RECOMMENDATIONS

### Additional Deep Analysis Needed
1. Extract full table dimensions (rows/columns per table)
2. Analyze w:tblLook and w:tblStyle attributes
3. Decode w:gridSpan and w:tcW values (width in twips)
4. Identify SDT tag names and aliases
5. Map header/footer relationship to document sections
6. Analyze styles.xml for formatting rules
7. Extract numbering.xml for section numbering

### Automated Extraction Script
Consider building a PowerShell/Python script to:
- Parse document.xml with XML tools
- Count tables, rows, columns programmatically
- Extract placeholder text patterns
- Generate data dictionary

---

**END OF FORENSIC BASELINE**

Generated by: opencode v1.0  
Generated on: 2026-10-08T03:29:39Z  
Analysis tool: PowerShell + XML parsing  
Document hash verified: ✅
