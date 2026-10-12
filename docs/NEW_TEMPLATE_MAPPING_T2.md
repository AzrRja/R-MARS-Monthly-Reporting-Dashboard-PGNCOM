# NEW_TEMPLATE_MAPPING_T2.md

# R-MARS — PLAN T.2
# NEW MASTER TEMPLATE → CODEBASE MAPPING

**Date**: 2026-10-07  
**Version**: v2 (monthly-report-template-v2)

---

## 1. TEMPLATE IDENTITY REGISTRY

### File: `src/report-generator/template-registry.ts`

| Field | Value |
|-------|-------|
| ACTIVE_TEMPLATE_ID | `monthly-report-template-v2` |
| ACTIVE_TEMPLATE_NAME | `MONTHLY REPORT Template` |
| ACTIVE_TEMPLATE_VERSION | `2.0.0` |
| ACTIVE_TEMPLATE_PATH | `C:\R-MARS\new template\MONTHLY REPORT Template.docx` |
| ACTIVE_TEMPLATE_SHA256 | `8A76677307D81901F1417DBA051F845BD3AB7D0923F13C7DB555D91F56437D8C` |
| ACTIVE_TEMPLATE_SIZE | `4776533` |

### Updated `template-registry.ts` Content
```typescript
export const TEMPLATE_REGISTRY = {
  'monthly-report-template-v2': {
    id: 'monthly-report-template-v2',
    name: 'MONTHLY REPORT Template',
    version: '2.0.0',
    path: process.env.TEMPLATE_PATH || 'C:\\R-MARS\\new template\\MONTHLY REPORT Template.docx',
    sha256: '8A76677307D81901F1417DBA051F845BD3AB7D0923F13C7DB555D91F56437D8C',
    size: 4776533,
    created: '2026-10-07',
    updated: '2026-10-07',
    deprecated: false,
  },
  'monthly-report-september': {
    id: 'monthly-report-september',
    name: 'MONTHLY REPORT REGION I AREA LAMPUNG September',
    version: '1.0.0',
    path: 'C:\\R-MARS\\bahan\\01-template-report\\MONTHLY REPORT REGION I AREA LAMPUNG September.docx',
    sha256: 'E3D541A0F9EAE3394C738C70E48A54C934760C93F1B757DED1EEBCF58C9B187B',
    size: 6763476,
    created: '2026-10-01',
    updated: '2026-10-01',
    deprecated: true,
  },
};

export const ACTIVE_TEMPLATE_ID = 'monthly-report-template-v2';
export const ACTIVE_TEMPLATE_NAME = 'MONTHLY REPORT Template';
export const ACTIVE_TEMPLATE_VERSION = '2.0.0';
```

---

## 2. TABLE SIGNATURE MAPPING

### Current Codebase (section-21.service.ts to section-27.service.ts)

| Table | Section | GridCols | Rows | tcW Count | gridSpan | vMerge | Service |
|-------|---------|----------|------|-----------|----------|--------|---------|
| T0 | N/A (cover) | 9 | 76 | 684 | 0 | 0 | — |
| T1 | Section 1.3 (static) | 4 | 77 | 308 | 0 | 137 | — |
| T2 | Section 2.1 | 7 | 14 | 98 | 0 | 0 | section-21.service.ts |
| T3 | Section 2.2 | 4 | 15 | 59 | 1 | 0 | section-22.service.ts |
| T4 | Section 2.3 | 10 | 14 | 140 | 0 | 0 | section-23.service.ts |
| T5 | Section 2.4 | 16 | 16 | 238 | 10 | 6 | section-24.service.ts |
| T6 | Section 2.5 | 7 | 11 | 77 | 0 | 0 | section-25.service.ts |
| T7 | Section 2.7 | 5 | 14 | 70 | 0 | 0 | section-27.service.ts |

### Mapping Verification

✅ **All table signatures match existing codebase**

**Conclusion**: No structural code changes required for section services.

---

## 3. PLACEHOLDER → FIELD MAPPING

### Cover Page (Table 0)

| Placeholder | Data Source | Field Type | Notes |
|-------------|-------------|------------|-------|
| `{area}` | `report.area` | String | Dynamic per report |
| `{periodStart}` | `report.periodStart` | Date (DD/MM/YYYY) | Custom period start |
| `{periodEnd}` | `report.periodEnd` | Date (DD/MM/YYYY) | Custom period end |
| `{reportNumber}` | `report.id` | String | Auto-generated UUID |
| `{year}` | `report.periodStart.getFullYear()` | Number | If cross-year |

### Section 2.1 (Table 2)

| Column | Placeholder | Data Source | Field Type |
|--------|-------------|-------------|------------|
| Jadwal Rencana Periode Berjalan | `{plannedCurrent}` | `schedule.plannedCurrent` | Date (DD/MM/YYYY) |
| Jadwal Realisasi Periode Berjalan | `{realizedCurrent}` | `schedule.realizedCurrent` | Date (DD/MM/YYYY) |
| Keterangan | `{description}` | `schedule.description` | String |
| Spacer | — | — | Static (w=115) |
| Jawal Rencana Periode Berikutnya | `{plannedNext}` | `schedule.plannedNext` | Date (DD/MM/YYYY) |

**Service**: `Section21Service.mapToDeviceTableRows()`

### Section 2.2 (Table 3)

| Column | Placeholder | Data Source | Field Type |
|--------|-------------|-------------|------------|
| No. | `{index}` | Loop index | Integer |
| Alias | `{aliasRaw}` | `reportDevice.aliasRaw` | String |
| SubscribeNumber | `{subscribeNumber}` | `reportDevice.subscribeNumberRaw` | String |
| Call Duration (Minutes) | `{rawDuration}` | `callDuration.rawDuration` | String (HH:MM:SS) |

**Service**: `Section22Service.mapToDeviceTableRows()`

### Section 2.3 (Table 4)

| Column | Placeholder | Data Source | Field Type |
|--------|-------------|-------------|------------|
| No. | `{index}` | Loop index | Integer |
| Alias | `{aliasRaw}` | `reportDevice.aliasRaw` | String |
| Last Checked | `{lastCheckedRaw}` | `deviceManagement.lastCheckedRaw` | Date STRING |
| Battery Level | `{batteryLevelRaw}` | `deviceManagement.batteryLevelRaw` | STRING |
| Wifi Usage | `{wifiCurrentRaw}` | `deviceManagement.wifiCurrentRaw` | STRING |
| Wifi Usage P-1 | `{wifiPrevRaw}` | `deviceManagement.wifiPrevRaw` | STRING |
| Compiring Usage Wifi | `{wifiComparisonRaw}` | `deviceManagement.wifiComparisonRaw` | STRING |
| GSM Usage | `{gsmCurrentRaw}` | `deviceManagement.gsmCurrentRaw` | STRING |
| GSM Usage P-1 | `{gsmPrevRaw}` | `deviceManagement.gsmPrevRaw` | STRING |
| Compiring Usage GSM | `{gsmComparisonRaw}` | `deviceManagement.gsmComparisonRaw` | STRING |
| GSM 80% dari Maximum Quota | `{gsm80PctRaw}` | `deviceManagement.gsm80PctRaw` | STRING |

**Service**: `Section23Service.mapToDeviceTableRows()`

**Note**: All fields are STRING type per spec — no type casting.

### Section 2.4 (Table 5)

| Parameter | SDT Tag | Data Source | Values |
|-----------|---------|-------------|--------|
| Software - OS | `{Check}` | `inspections.get('OS')` | O/N |
| Software - APP | `{Check}` | `inspections.get('APP')` | O/N |
| Hardware - Camera | `{Check}` | `inspections.get('CAMERA')` | O/N |
| Hardware - LCD | `{Check}` | `inspections.get('LCD')` | O/N |
| Hardware - Network | `{Check}` | `inspections.get('NETWORK')` | O/N |
| Hardware - Charge | `{Check}` | `inspections.get('CHARGE')` | O/N |
| System - Modulation | `{Check}` | `inspections.get('MODULATION')` | O/N |

**Service**: `Section24Service.mapToInspectionTableRows()`

**Checkbox Pattern**:
- Each device has 7 parameters
- Each parameter has 2 leaves (O/N checkboxes)
- Total: 14 leaves per device × 13 devices = 182 checkboxes
- SDT tag: "Check" with w14:checked attribute

**Mapping Logic**:
```typescript
if (inspection.status === 'OK') {
  // Set w14:checked="1" for O checkbox
} else if (inspection.status === 'NOK') {
  // Set w14:checked="0" for N checkbox
}
```

### Section 2.5 (Table 6)

| Column | Placeholder | Data Source | Field Type |
|--------|-------------|-------------|------------|
| No. | `{index}` | Loop index | Integer |
| Alias | `{aliasText}` | `corrective.aliasText` | String |
| Tanggal | `{entryDate}` | `corrective.entryDate` | Date (DD/MM/YYYY) |
| Kegiatan | `{anomaly}` | `corrective.anomaly` | String |
| Keterangan | `{solution}` | `corrective.solution` | String |
| Status | `{status}` | `corrective.status` | String |

**Service**: `Section25Service.mapToCorrectiveTableRows()`

**Note**: 0..N rows (only populated when corrective data exists)

### Section 2.6 (External Link)

| Field | Placeholder | Data Source | Field Type |
|-------|-------------|-------------|------------|
| Display Name | `{displayName}` | `reportScheduleLink.displayName` | String |
| URL | `{url}` | `reportScheduleLink.url` | String |

**Storage**: Document relationships (not in document.xml)
**Service**: `Section26Service` (hypothetical)

### Section 2.7 (Table 7)

| Slot | Image Anchor | Data Source | Evidence Type |
|------|--------------|-------------|---------------|
| Slot 1 | `{image:battery}` | `reportEvidence` (type=BATTERY) | Battery |
| Slot 2 | `{image:wlan}` | `reportEvidence` (type=WLAN) | WLAN |
| Slot 3 | `{image:gsm}` | `reportEvidence` (type=GSM) | GSM |

**Service**: `Section27Service.mapToEvidenceTableRows()`

**Note**: Independent slots — no fallback between types

---

## 4. SDT TAG INJECTION MAPPING

### Current Template (New)

| SDT Tag | Data Source | Example |
|---------|-------------|---------|
| Check | `inspection.status` | 'OK' → O, 'NOK' → N |
| Maximum data limit | N/A (static) | — |
| Nomor laporan/dokumen | N/A (static) | — |
| Status | N/A (static) | — |
| Tahun | `report.periodStart.getFullYear()` | '2026' |
| Tanggal | `report.periodStart` | '07/10/2026' |
| Value | N/A (generic) | — |
| Ya/Tidak | N/A (static) | — |

### Injection Strategy

```typescript
const sdtMap = new Map([
  ['Check', (status: string) => status === 'OK' ? '1' : '0'],
  ['Tahun', (date: Date) => date.getFullYear().toString()],
  ['Tanggal', (date: Date) => date.toLocaleDateString('id-ID')],
]);
```

---

## 5. PLACEHOLDER INJECTION PATTERN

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

## 6. TEMPLATE PATH MIGRATION

### Step 1: Update `template-registry.ts`

**Before**:
```typescript
export const ACTIVE_TEMPLATE_ID = 'monthly-report-september';
export const ACTIVE_TEMPLATE_NAME = 'MONTHLY REPORT REGION I AREA LAMPUNG September';
export const ACTIVE_TEMPLATE_VERSION = '1.0.0';
```

**After**:
```typescript
export const ACTIVE_TEMPLATE_ID = 'monthly-report-template-v2';
export const ACTIVE_TEMPLATE_NAME = 'MONTHLY REPORT Template';
export const ACTIVE_TEMPLATE_VERSION = '2.0.0';
```

### Step 2: Update `DocxTemplateService.TEMPLATE_PATH`

**Before**:
```typescript
private readonly TEMPLATE_PATH = 'C:\\R-MARS\\bahan\\01-template-report\\MONTHLY REPORT REGION I AREA LAMPUNG September.docx';
```

**After**:
```typescript
private readonly TEMPLATE_PATH = process.env.TEMPLATE_PATH || 'C:\\R-MARS\\new template\\MONTHLY REPORT Template.docx';
```

### Step 3: Update Structural Validator

**Before**:
```typescript
private readonly STRUCTURAL_SIGNATURES = {
  tblCount: 8,
  sectCount: 5,
  pbCount: 5,
  tblGrids: [7, 4, 10, 16, 7, 5],
};
```

**After**:
```typescript
private readonly STRUCTURAL_SIGNATURES = {
  tblCount: 8,
  sectCount: 5,
  pbCount: 5,
  tblGrids: [9, 4, 7, 4, 10, 16, 7, 5],
  tblRows: [76, 77, 14, 15, 14, 16, 11, 14],
  tblCols: [9, 4, 7, 4, 10, 16, 7, 5],
  vMergeCounts: [0, 137, 0, 0, 0, 6, 0, 0],
  gridSpanCounts: [0, 0, 0, 1, 0, 10, 0, 0],
};
```

### Step 4: Update Fidelity Validator

**Before**:
```typescript
private readonly FIDELITY_REQUIREMENTS = {
  jawal: 'Jawal',
  compiring: 'Compiring',
  oN: ['O', 'N'],
  missingSubscribe: ['0000175'],
};
```

**After** (unchanged):
```typescript
private readonly FIDELITY_REQUIREMENTS = {
  jawal: 'Jawal',
  compiring: 'Compiring',
  oN: ['O', 'N'],
  missingSubscribe: ['0000175'],
};
```

**Note**: Fidelity requirements unchanged — all patterns preserved.

---

## 7. API ENDPOINTS (NO CHANGES)

### Report Generation Endpoint
```
POST /reports/{id}/generate
```

**Request Body**: None (uses template registry)

**Response**: { success: boolean, docxUrl: string, pdfUrl: string }

### Template Info Endpoint
```
GET /templates/active
```

**Response**:
```json
{
  "id": "monthly-report-template-v2",
  "name": "MONTHLY REPORT Template",
  "version": "2.0.0",
  "path": "C:\\R-MARS\\new template\\MONTHLY REPORT Template.docx",
  "sha256": "8A76677307D81901F1417DBA051F845BD3AB7D0923F13C7DB555D91F56437D8C",
  "size": 4776533,
  "created": "2026-10-07",
  "updated": "2026-10-07",
  "deprecated": false
}
```

---

## 8. SECTION SERVICE MAPPING (UNCHANGED)

| Section | Service | Tables | Status |
|---------|---------|--------|--------|
| 2.1 Preventive Schedules | Section21Service | T2 | ✅ Compatible |
| 2.2 Call Activities | Section22Service | T3 | ✅ Compatible |
| 2.3 Device Managements | Section23Service | T4 | ✅ Compatible |
| 2.4 Preventive Inspections | Section24Service | T5 | ✅ Compatible |
| 2.5 Corrective Maintenances | Section25Service | T6 | ✅ Compatible |
| 2.6 Schedule Realization | Section26Service | — | ✅ External |
| 2.7 Evidences | Section27Service | T7 | ✅ Compatible |

**Conclusion**: All section services compatible with new template.

---

## 9. CODE CHANGES SUMMARY

### Files to Modify

| File | Changes | Lines |
|------|---------|-------|
| `src/report-generator/template-registry.ts` | Update ACTIVE_TEMPLATE_ID, path, hash | ~15 |
| `src/report-generator/docx-template.service.ts` | Update TEMPLATE_PATH env var | ~2 |
| `src/report-generator/validation/docx-structure.validator.ts` | Update STRUCTURAL_SIGNATURES | ~10 |
| `src/report-generator/validation/docx-fidelity.validator.ts` | No changes | 0 |

### Total Code Changes: ~27 lines

---

## 10. DEPRECATION STRATEGY

### Old Template
- Status: DEPRECATED (not removed)
- Reason: Historical reference
- Usage: Only for historical report generation (if needed)
- Migration: Complete → Phase 3 done

### New Template
- Status: ACTIVE
- Reason: Master template for production
- Usage: All new report generation
- Migration: In progress → Phase 3

---

*End of Template Mapping Document*  
*Date: 2026-10-07*  
*Version: v2*
