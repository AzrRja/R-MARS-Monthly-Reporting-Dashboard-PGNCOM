# NEW_TEMPLATE_STATIC_DYNAMIC_T2.md

# R-MARS — PLAN T.2
# TEMPLATE STATIC vs DYNAMIC CLASSIFICATION

**Date**: 2026-10-07  
**Template**: MONTHLY REPORT Template (v2)  
**Source**: C:\R-MARS\new template\MONTHLY REPORT Template.docx

---

## 1. OVERVIEW

This document classifies all template elements as **STATIC** (preserve as-is) or **DYNAMIC** (injection candidates).

**Design Principle**: Preserve all static content to maintain fidelity to official report format.

---

## 2. STATIC CONTENT (PRESERVE AS-IS)

### 2.1 Headers & Footers

| Location | Content | Type | Status |
|----------|---------|------|--------|
| Header (all 4) | PT Perusahaan Gas Nusantara Tbk | Static | Preserve |
| Header (all 4) | PT PGAS Telekomunikasi Nusantara | Static | Preserve |
| Header (all 4) | Pekerjaan Penyediaan Layanan Sistem Radio Komunikasi | Static | Preserve |
| Header (all 4) | No. Kontrak: 061200.PK/HK.02 /OMM/2024 | Static | Preserve |
| Footer (all 4) | Page: PAGE \* MERGEFORMAT X of NUMPAGES | Static | Preserve |

**Note**: Header content may need to become dynamic per area if business rules change.

### 2.2 Section Labels

| Section | Label | Type | Status |
|---------|-------|------|--------|
| 1.1 | Pendahuluan | Static | Preserve |
| 1.2 | Latar Belakang | Static | Preserve |
| 1.3 | Daftar Peralatan | Static | Preserve |
| 2.1 | Jadwal Rencana Periode Berjalan | Static | Preserve |
| 2.2 | Call Activities | Static | Preserve |
| 2.3 | Device Managements | Static | Preserve |
| 2.4 | Preventive Inspections | Static | Preserve |
| 2.5 | Corrective Maintenances | Static | Preserve |
| 2.6 | Schedule Realization | Static | Preserve |
| 2.7 | evidences | Static | Preserve |

**Note**: Section labels must match exactly — no autocorrect allowed.

### 2.3 Column Headers

| Column | Text | Type | Status |
|--------|------|------|--------|
| T2 | No. | Static | Preserve |
| T2 | Alias | Static | Preserve |
| T2 | Jadwal Rencana Periode Berjalan | Static | Preserve (with typo) |
| T2 | Jadwal Realisasi Periode Berjalan | Static | Preserve (with typo) |
| T2 | Keterangan | Static | Preserve |
| T2 | Spacer (w=115) | Static | Preserve |
| T2 | Jawal Rencana Periode Berikutnya | Static | Preserve (with typo) |
| T3 | No. | Static | Preserve |
| T3 | Alias | Static | Preserve |
| T3 | SubscribeNumber | Static | Preserve |
| T3 | Call Duration(Minutes)Periode Saat Ini | Static | Preserve |
| T4 | No. | Static | Preserve |
| T4 | Alias | Static | Preserve |
| T4 | Last Checked | Static | Preserve |
| T4 | Battery Level (%) | Static | Preserve |
| T4 | Wifi Usage(MB) | Static | Preserve |
| T4 | Wifi Usage(MB) P-1 | Static | Preserve |
| T4 | Compiring Usage Wifi | Static | Preserve (with typo) |
| T4 | GSM Usage(MB) | Static | Preserve |
| T4 | GSM Usage(MB) P-1 | Static | Preserve |
| T4 | Compiring Usage GSM | Static | Preserve (with typo) |
| T4 | GSM 80% dari Maximum Quota GB | Static | Preserve |
| T5 | No. | Static | Preserve |
| T5 | Alias | Static | Preserve |
| T5 | Software | Static | Preserve |
| T5 | Hardware | Static | Preserve |
| T5 | System | Static | Preserve |
| T6 | No. | Static | Preserve |
| T6 | Alias | Static | Preserve |
| T6 | Tanggal | Static | Preserve |
| T6 | Kegiatan | Static | Preserve |
| T6 | Keterangan | Static | Preserve |
| T6 | Status | Static | Preserve |
| T7 | No. | Static | Preserve |
| T7 | Alias | Static | Preserve |
| T7 | Evidence type | Static | Preserve |
| T7 | Evidence file | Static | Preserve |

**Pattern**: All column headers preserved exactly — no autocorrect for "Jadwal", "Jawal", "Compiring".

### 2.4 Narrative Text

| Location | Text | Type | Status |
|----------|------|------|--------|
| Section 1.1 | Pendahuluan | Static | Preserve |
| Section 1.2 | Latar Belakang | Static | Preserve |
| All sections | Section numbers (1.1, 1.2, etc.) | Static | Preserve |

### 2.5 Formatting Styles

| Element | Value | Type | Status |
|---------|-------|------|--------|
| Table borders | Standard (all sides) | Static | Preserve |
| Table shading | BFBFBF (light gray) | Static | Preserve |
| Header row shading | BFBFBF | Static | Preserve |
| Fonts | Standard (Arial/Calibri style) | Static | Preserve |
| Font sizes | Template default | Static | Preserve |
| Paragraph spacing | Template default | Static | Preserve |

### 2.6 Structural Elements

| Element | Count | Type | Status |
|---------|-------|------|--------|
| Tables | 8 | Static | Preserve |
| Section properties (w:sectPr) | 5 | Static | Preserve |
| Page breaks | 5 | Static | Preserve |
| tcW w=115 | T2 column 6 | Static | Preserve (spacer) |
| vMerge T1 | 137 | Static | Preserve |
| vMerge T5 | 6 | Static | Preserve |
| gridSpan T5 | 10 occurrences | Static | Preserve |

---

## 3. DYNAMIC CONTENT (INJECTION CANDIDATES)

### 3.1 Cover Page (Table 0)

| Field | Data Source | Type | Injection Method |
|-------|-------------|------|------------------|
| area | `report.area` | String | SDT tag |
| periodStart | `report.periodStart` | Date (DD/MM/YYYY) | SDT tag |
| periodEnd | `report.periodEnd` | Date (DD/MM/YYYY) | SDT tag |
| reportNumber | `report.id` | String (UUID) | SDT tag |
| year | `report.periodStart.getFullYear()` | Number | SDT tag |

**Example**:
```typescript
{
  'area': 'Area Lampung',
  'periodStart': '07/10/2026',
  'periodEnd': '20/10/2026',
  'reportNumber': 'abc123-def456...',
  'year': '2026',
}
```

### 3.2 Section 2.1 (Table 2 — Preventive Schedules)

| Field | Data Source | Type | Injection Method |
|-------|-------------|------|------------------|
| {plannedCurrent} | `schedule.plannedCurrent` | Date (DD/MM/YYYY) | SDT |
| {realizedCurrent} | `schedule.realizedCurrent` | Date (DD/MM/YYYY) | SDT |
| {description} | `schedule.description` | String | SDT |
| {plannedNext} | `schedule.plannedNext` | Date (DD/MM/YYYY) | SDT |

**Injection per device (13 rows)**:
```typescript
for (const d of devices) {
  const s = schedByDevice.get(d.id);
  return {
    aliasRaw: d.aliasRaw,
    plannedCurrent: fmtDate(s?.plannedCurrent),
    realizedCurrent: fmtDate(s?.realizedCurrent),
    description: s?.description ?? '',
    plannedNext: fmtDate(s?.plannedNext),
  };
}
```

### 3.3 Section 2.2 (Table 3 — Call Activities)

| Field | Data Source | Type | Injection Method |
|-------|-------------|------|------------------|
| {aliasRaw} | `reportDevice.aliasRaw` | String | SDT |
| {subscribeNumber} | `reportDevice.subscribeNumberRaw` | String | SDT |
| {rawDuration} | `callDuration.rawDuration` | String (HH:MM:SS) | SDT |

**Injection per device (13 rows)**:
```typescript
for (const d of devices) {
  const e = durByDevice.get(d.id);
  return {
    aliasRaw: d.aliasRaw,
    subscribeNumber: d.subscribeNumberRaw,
    rawDuration: e?.rawDuration ?? '',
  };
}
```

### 3.4 Section 2.3 (Table 4 — Device Managements)

| Field | Data Source | Type | Injection Method |
|-------|-------------|------|------------------|
| {lastCheckedRaw} | `deviceManagement.lastCheckedRaw` | String (date) | SDT |
| {batteryLevelRaw} | `deviceManagement.batteryLevelRaw` | String | SDT |
| {wifiCurrentRaw} | `deviceManagement.wifiCurrentRaw` | String | SDT |
| {wifiPrevRaw} | `deviceManagement.wifiPrevRaw` | String | SDT |
| {wifiComparisonRaw} | `deviceManagement.wifiComparisonRaw` | String (>, <, -, etc) | SDT |
| {gsmCurrentRaw} | `deviceManagement.gsmCurrentRaw` | String | SDT |
| {gsmPrevRaw} | `deviceManagement.gsmPrevRaw` | String | SDT |
| {gsmComparisonRaw} | `deviceManagement.gsmComparisonRaw` | String (>, <, -, etc) | SDT |
| {gsm80PctRaw} | `deviceManagement.gsm80PctRaw` | String | SDT |

**Injection per device (13 rows)**:
```typescript
for (const d of devices) {
  const e = mgmtByDevice.get(d.id);
  return {
    aliasRaw: d.aliasRaw,
    lastCheckedRaw: e?.lastCheckedRaw ?? '',
    batteryLevelRaw: e?.batteryLevelRaw ?? '',
    wifiCurrentRaw: e?.wifiCurrentRaw ?? '',
    wifiPrevRaw: e?.wifiPrevRaw ?? '',
    wifiComparisonRaw: e?.wifiComparisonRaw ?? '',
    gsmCurrentRaw: e?.gsmCurrentRaw ?? '',
    gsmPrevRaw: e?.gsmPrevRaw ?? '',
    gsmComparisonRaw: e?.gsmComparisonRaw ?? '',
    gsm80PctRaw: e?.gsm80PctRaw ?? '',
  };
}
```

**Note**: All fields are STRING type — no type casting per spec.

### 3.5 Section 2.4 (Table 5 — Preventive Inspections)

| Parameter | SDT Tag | Data Source | Values | Injection Method |
|-----------|---------|-------------|--------|------------------|
| Software - OS | Check | `inspections.get('OS')` | O/N | Checkbox (w14:checked) |
| Software - APP | Check | `inspections.get('APP')` | O/N | Checkbox (w14:checked) |
| Hardware - Camera | Check | `inspections.get('CAMERA')` | O/N | Checkbox (w14:checked) |
| Hardware - LCD | Check | `inspections.get('LCD')` | O/N | Checkbox (w14:checked) |
| Hardware - Network | Check | `inspections.get('NETWORK')` | O/N | Checkbox (w14:checked) |
| Hardware - Charge | Check | `inspections.get('CHARGE')` | O/N | Checkbox (w14:checked) |
| System - Modulation | Check | `inspections.get('MODULATION')` | O/N | Checkbox (w14:checked) |

**Injection per device (13 rows)**:
```typescript
for (const d of devices) {
  // 7 params × 2 leaves (O/N) = 14 checkbox SDT per device
  return [
    { sdt: sdtOS_O, checked: inspStatus(d.id, 'OS') === 'OK' },
    { sdt: sdtOS_N, checked: inspStatus(d.id, 'OS') === 'NOK' },
    { sdt: sdtAPP_O, checked: inspStatus(d.id, 'APP') === 'OK' },
    { sdt: sdtAPP_N, checked: inspStatus(d.id, 'APP') === 'NOK' },
    // ... 7 params × 2 leaves
  ];
}
```

**Checkbox Logic**:
- `OK` → `w14:checked="1"` (O checkbox checked)
- `NOK` → `w14:checked="0"` (N checkbox checked)
- Empty → `w14:checked="0"` (neither checked)

### 3.6 Section 2.5 (Table 6 — Corrective Maintenances)

| Field | Data Source | Type | Injection Method |
|-------|-------------|------|------------------|
| {aliasText} | `corrective.aliasText` | String | SDT |
| {entryDate} | `corrective.entryDate` | Date (DD/MM/YYYY) | SDT |
| {anomaly} | `corrective.anomaly` | String | SDT |
| {solution} | `corrective.solution` | String | SDT |
| {status} | `corrective.status` | String | SDT |

**Injection (0..N rows)**:
```typescript
for (const c of correctiveEntries) {
  return {
    aliasText: c.aliasText ?? '',
    entryDate: fmtDate(c.entryDate),
    anomaly: c.anomaly ?? '',
    solution: c.solution ?? '',
    status: c.status ?? '',
  };
}
```

**Note**: Only populated when user enters corrective data.

### 3.7 Section 2.6 (External Link)

| Field | Data Source | Type | Injection Method |
|-------|-------------|------|------------------|
| displayName | `reportScheduleLink.displayName` | String | Document relationship |
| url | `reportScheduleLink.url` | String | Document relationship |

**Storage**: Not in document.xml — external hyperlink in relationships

**Injection**:
```typescript
{
  displayName: link?.displayName ?? '',
  url: link?.url ?? '',
}
```

### 3.8 Section 2.7 (Table 7 — Evidence)

| Slot | Data Source | Type | Injection Method |
|------|-------------|------|------------------|
| Battery | `evidence.find(type=BATTERY)` | Image anchor | Floating anchor |
| WLAN | `evidence.find(type=WLAN)` | Image anchor | Floating anchor |
| GSM | `evidence.find(type=GSM)` | Image anchor | Floating anchor |

**Injection**:
```typescript
for (const d of devices) {
  const bat = evidenceByType.get(`${d.id}:BATTERY`);
  const wln = evidenceByType.get(`${d.id}:WLAN`);
  const gsm = evidenceByType.get(`${d.id}:GSM`);
  return {
    batteryImage: bat ? base64Image(bat) : null,
    wlanImage: wln ? base64Image(wln) : null,
    gsmImage: gsm ? base64Image(gsm) : null,
  };
}
```

**Independent Slots**:
- Battery evidence only in Battery slot
- WLAN evidence only in WLAN slot
- GSM evidence only in GSM slot
- Missing evidence leaves slot empty (no fallback)

---

## 4. INJECTION PATTERN SUMMARY

### Text Injection (SDT)
```typescript
template.attach('docxtemplater', {
  text: { mode: 'default' },
  sdt: { mode: 'tag', tagType: 'text' },
});
```

### Checkbox Injection (w14:checkbox)
```typescript
template.attach('docxtemplater-checkbox', {
  mode: 'state',
  stateMap: {
    'OK': '1',
    'NOK': '0',
    '': '0',
  },
});
```

### Image Injection (drawing anchor)
```typescript
template.attach('docxtemplater-image', {
  mode: 'base64',
  contentTypeMap: {
    'png': 'image/png',
    'jpeg': 'image/jpeg',
  },
});
```

---

## 5. PRESERVATION RULES

### Must Preserve
1. **Headers/Footers** — PT PGN branding
2. **Section Labels** — No autocorrect allowed
3. **Column Headers** — "Jadwal", "Jawal", "Compiring" typos preserved
4. **Formatting** — BFBFBF shading, borders, fonts
5. **Table Structure** — gridCols, rows, tcW, gridSpan, vMerge

### Must Inject
1. **Cover values** — area, period dates, report number
2. **2.1 schedules** — plannedCurrent, realizedCurrent, description, plannedNext
3. **2.2 call activities** — subscribeNumber, rawDuration
4. **2.3 device management** — all raw STRING fields
5. **2.4 inspections** — O/N checkboxes per device
6. **2.5 corrective** — 0..N rows of corrective data
7. **2.6 SharePoint** — optional URL
8. **2.7 evidence** — Battery/WLAN/GSM images

---

## 6. WILDCARD ELEMENTS

| Element | Status | Notes |
|---------|--------|-------|
| Section 1.3 (device list) | STATIC (temporary) | Per spec: remain static |
| Contract number in header | STATIC (hardcoded) | May need dynamic if per-area |
| SharePoint URL | DYNAMIC (optional) | External relationship |

---

## 7. UNKNOWN / TBD

| Element | Status | Notes |
|---------|--------|-------|
| Area in cover | STATIC or DYNAMIC? | Need confirmation — template may have placeholder |
| Contract number | STATIC or DYNAMIC? | Header shows hardcoded number |
| Section 1.3 device list | STATIC or DYNAMIC? | Per spec: remain static for now |

---

*End of Static/Dynamic Classification Document*  
*Date: 2026-10-07*  
*Version: v2*
