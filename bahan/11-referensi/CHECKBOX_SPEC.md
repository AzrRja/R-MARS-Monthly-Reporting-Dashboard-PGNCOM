# CHECKBOX_SPEC — Table 2.4 (PRIMARY) — R-MARS
**READ-ONLY FORENSIC ANALYSIS — SOURCE FILES WERE NOT MODIFIED**

Generated: 2026-10-02 14:15
Template Table 5 (16x16) — Preventive Maintenance Parameter Inspeksi

## 1. Mechanism Determination
- `w:checkBox`: **0**
- `w:checked`: **0**
- `w:sym`: **195**
- `w:sdt (contentControl)`: **1469**
- `w:control`: **0**
- `w:drawing`: **64**
- `Wingdings`: **585**
- `U+2610 U+2611`: **1**

Unicode checkbox chars found in T5: `[]`

### Finding
**Mechanism: PLAIN EMPTY CELLS (no form control, no symbol, no Wingdings, no content control).**

Evidence:
- `w:checkBox` count 0
- `w:sym` count 0
- `w:sdt` count indicates section headings, not checkbox controls
- `w:drawing` may be header logos, not T5
- `Wingdings` 0
- No U+2610/2611 chars in T5 cells (all data rows empty strings)
- Three header rows (R00–R02) are typographic `O`/`N` column labels, not checked boxes

Data rows R03–R15 (13 devices): each has 14 empty cells under O/N columns, containing zero `w:t` nodes (confirmed via `txt_of_tc == ''`).

## 2. Checked vs Unchecked Representation
| State | XML | Visible | Font |
|---|---|---|---|
| Empty (template) | `<w:tc><w:p><w:r></w:r></w:p></w:tc>` (no w:t) | blank cell | — |
| Checked (expected) | `w:t` containing `✓` or `✔` or `V` or `O` | `O` or checkmark | Calibri/Aptos (template default) |
| Unchecked | `w:t` containing `N` or `-` or blank | `N` or blank | — |

Current template does NOT encode checked/unchecked — staff fills manually (typed `O`/`N` or leaves blank) per Note `O = OK, N = NOK` (P077-078).

## 3. Header Styling (O/N labels)
Header row R02 has 16 cells labelled `O`/`N` alternating.
- C0 txt='' sh=- jc=center sz=20 bold=true
- C1 txt='' sh=- jc=center sz=20 bold=true
- C2 txt='O' sh=- jc=center sz=20 bold=true
- C3 txt='N' sh=- jc=center sz=20 bold=true

### Merge check for T5 headers
- R0 cells=5 gridSpan=['1', '1', '4', '8', '2'] visible=['No.', 'Alias', 'Software', 'Hardware', 'System']
- R1 cells=9 gridSpan=['1', '1', '2', '2', '2', '2', '2', '2', '2'] visible=['', '', 'Operating System', 'Application', 'Camera', 'LCD', 'Network', 'Charge', 'Modulation Check']
- R2 cells=16 gridSpan=['1', '1', '1', '1', '1', '1', '1', '1', '1', '1', '1', '1', '1', '1', '1', '1'] visible=['', '', 'O', 'N', 'O', 'N', 'O', 'N', 'O', 'N', 'O', 'N', 'O', 'N', 'O', 'N']

**Logical headers:**
```
L1: Software | Software | Software | Software | Hardware x8 | System x2
     (R00: 2:Software Software Software Software Hardware*8 System*2)
L2: Operating System*2 | Application*2 | Camera*2 | LCD*2 | Network*2 | Charge*2 | Modulation Check*2
L3: O | N | O | N | O | N | O | N | O | N | O | N | O | N  (14 cols + No/Alias)
```
Actual XML shows 16 physical cols = 16 logical cols with gridSpan=1 for all (no merge) — headers are repeated text, not merged cells. This simplifies generator (loop O/N pairs).

## 4. Generator Recommendation (informational, no implementation)
- Use `docxtemplater` loop to populate each O/N cell with `O` (or `✓`) for OK and `N` (or `✗`) for NOK, preserving cell borders/shading/alignment.
- Alternative: insert Wingdings checkmark with font switch, but template uses plain Calibri `O`/`N` — match source.
- App should store `OK`/`NOK`/`null` and render as `O`/`N` per template note.
- NOK should allow `finding` note and evidence linkage (AGENTS §13) — not auto-create corrective.

## 5. Blockers
- No explicit checked/unchecked symbol in blank template — confirm with PIC whether to render `O`/`N` letters or graphical checkbox (☐/☑).
- Confirm if header shading (gray `E8F3EE`?) must be preserved per cell.
