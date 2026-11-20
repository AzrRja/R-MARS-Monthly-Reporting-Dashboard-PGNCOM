# PIC SIGN-OFF QUESTIONNAIRE — R-MARS (PLAN F.1)

**DESIGN / DECISION ONLY — NO CODE — NO Prisma — NO migration — NO PostgreSQL — NO NestJS — NO DOCX generator — NO UI — SOURCE FILES WERE NOT MODIFIED**

Generated: 2026-10-02 | Phase: PLAN F.1 (follow-up to PLAN F `PIC_DECISION_GATE.md`)

Sources (unchanged, `LastWriteTime` 10/1 04:24):
- `MONTHLY REPORT REGION I AREA LAMPUNG September.docx` 6,763,476 bytes — `word/document.xml` 3,391,904 bytes, 8 tables (T0 76×9, T1 77×4, T2 14×7, T3 15×4, T4 14×10, T5 16×16 PRIMARY, T6 11×7, T7 14×5) — grids/shading verbatim in `FORENSIC_REPORT §6`
- `Database_Perangkat_Radio_POC_PGN.xlsx` 2 sheets (`Rekapitulasi Perangkat` A1:I80, `Grouping & Channel Radio`) + `Rekapitulasi_Perangkat_Radio_POC.csv` 75 + `Rekapitulasi_Grouping_Channel_POC.csv` 76 + `Database_Perangkat.pdf` 7pp (`Microsoft Word LTSC`, author `Yopi Marjuki`) + `surat izin masuk installasi.pdf` 1pp Page 25/26
- Prior artifacts: `FORENSIC_REPORT.md`, `FIELD_MAPPING_2.1-2.4.md`, `CONFLICT_LOG.md`, `CHECKBOX_SPEC.md`, `DATA_DICTIONARY.md`, `DATA_CONFLICT_POLICY.md` (Rules 1–8), `ALIAS_MATCHING_RULES.md`, `CALCULATION_RULES.md`, `BLOCKER_REGISTER.md` (B01–B13), `DOMAIN_MODEL.md`, `DATABASE_SCHEMA_PROPOSAL.md`, `REPORT_DATA_CONTRACT.md`, `PRISMA_READINESS.md` (PRISMA = BLOCKED), `PIC_DECISION_GATE.md` (13 blockers, 4 classifications, Prisma gate)

> This sheet **transforms** `PIC_DECISION_GATE.md` into a plain-language checklist. PIC does **not** need to understand database architecture. PIC only answers what the source **means**.

**How to fill:**
1. For each B01–B13, tick **one** option box `[x]` (or write `OTHER`). Leave `KEEP RAW / TBD` only if you intentionally defer.
2. At the bottom, mark overall status per blocker: `CONFIRM` (agree with proposed handling), `CORRECT` (your choice differs), `DEFER` (decide later, stays BLOCKED), `PIC_REQUIRED` (need more source).
3. No implementation is allowed until PIC signs below — `PRISMA = BLOCKED` remains until this sheet is signed.

**Rule:** Never silently correct source terminology. `Jawal`, `Compiring`, `MDN_SECURITY_GLUGUR`, `MDN_ KOORD`, `BTM_ OMM`, `SKU`, `SKUD`, `0000175` gap keep `SOURCE_VALUE → NORMALIZED_VALUE → MATCHING_VALUE` separate (Policy Rule 2).

---

## B01 — T2: Kolom kosong abu-abu `BFBFBF` lebar 115

**Gambar sumber (apa yang terlihat):**
- Di tabel `2.1 Preventive Schedule` (T2), antara kolom `Keterangan` dan kolom `Jawal Rencana Periode Berikutnya` ada **kolom tipis kosong berwarna abu-abu** (lebar 1,15% tabel, `sh=BFBFBF w=115`).

**Pertanyaan untuk PIC (tanpa istilah DB):**
Kolom abu-abu tipis itu **sengaja** untuk tampilan, atau sebenarnya ada judul/kolom yang hilang?

```
[x] A — SPACER (sengaja, kosong, hanya pemisah visual) → dibuat sama di laporan hasil generate
[ ] B — FIELD (seharusnya ada judul/isi, sekarang kosong) → sebutkan judulnya: _________________________
[ ] C — HAPUS — di laporan baru kolom itu dihilangkan (tabel jadi 6 kolom)
[ ] D — DEFER / KEEP RAW / TBD (putuskan nanti, tetap diblok)
```

**Dampak jika tidak diputuskan:** Jumlah kolom jadwal belum pasti.
**Rekomendasi awal:** A (spacer, dipertahankan visualnya, tidak menambah field).
**Catatan PIC:** —
**Status:** `[x] CONFIRM  [ ] CORRECT  [ ] DEFER  [ ] PIC_REQUIRED`

---

## B02 — T2: Tulisan `Jawal` pada header

**Gambar sumber:**
- Header tertulis persis: **`Jawal Rencana Periode Berikutnya`** (satu huruf `d` hilang).

**Pertanyaan untuk PIC:**
Mau tetap tertulis `Jawal` persis seperti template asli, atau diperbaiki jadi `Jadwal` di laporan baru?

```
[x] A — PRESERVE `Jawal` persis seperti sumber (fidelity ke template resmi)
[ ] B — CORRECT jadi `Jadwal` di laporan baru (template master diperbaiki, laporan lama tetap `Jawal`)
[ ] C — DEFER / KEEP RAW / TBD
```

**Catatan PIC:** —
**Status:** `[x] CONFIRM  [ ] CORRECT  [ ] DEFER  [ ] PIC_REQUIRED`

---

## B03 — T4: Tulisan `Compiring` pada header

**Gambar sumber:**
- Dua header tertulis: **`Compiring Usage Wifi`** dan **`Compiring Usage GSM`** (seharusnya `Comparing`).

**Pertanyaan untuk PIC:** Sama seperti B02.

```
[x] A — PRESERVE `Compiring` persis seperti sumber
[ ] B — CORRECT jadi `Comparing` di laporan baru
[ ] C — DEFER / KEEP RAW / TBD
```

**Catatan PIC:** —
**Status:** `[x] CONFIRM  [ ] CORRECT  [ ] DEFER  [ ] PIC_REQUIRED`

---

## B04 — Arti tanda `-` di tabel Device Management (T4) dan IMEI

**Gambar sumber:**
- Di tabel `2.3 Device Management` banyak sel berisi **`-`** (contoh baris `LAMP_AREA HEAD` sampai `LAMP_SECURITY` kolom `GSM 80%`).
- Di master perangkat, beberapa IMEI juga tertulis **`-`** (contoh `VM580D` tidak punya IMEI).

**Pertanyaan untuk PIC:**
Menurut proses kerja sebenarnya, tanda `-` itu artinya apa? (boleh beda arti untuk IMEI vs untuk baterai/wifi/GSM)

```
Untuk IMEI yang tertulis "-":
[ ] NOT APPLICABLE (memang tidak punya IMEI)
[ ] NOT MEASURED
[ ] UNAVAILABLE
[ ] ZERO
[ ] EMPTY / PLACEHOLDER (belum diisi)
[ ] OTHER: __________
[x] KEEP RAW / TBD

Untuk kolom Device Management yang berisi "-":
[ ] NOT APPLICABLE
[ ] NOT MEASURED (tidak diukur periode ini)
[ ] UNAVAILABLE
[ ] ZERO (nilainya 0)
[ ] EMPTY / PLACEHOLDER (belum diisi, biarkan kosong)
[ ] OTHER: __________
[x] KEEP RAW / TBD
```

**Kenapa penting:** Beda arti → beda cara simpan & hitung di sistem. Tidak boleh ditebak.

**Catatan PIC:**
- Kondisi saat ini: `"-"` muncul di T4 banyak sel dan di IMEI `VM580D`/`PNC360s`.
- Bukti yang tersedia: `FORENSIC T4` R09–R13 `"-"`, `devices.imei "-"` di XLSX/CSV/PDF.
- Yang belum diketahui: Apakah `"-"` = `null` / `0` / `N/A` / `not measured` / `not applicable` — beda arti per kolom (IMEI vs wifi/GSM/80%).
- Kebijakan sementara: Simpan `raw "-"` verbatim `STRING`; `parsed_*` tetap `null` (BLOCKED), kalkulasi anggap `"-"` bukan angka, bukan `0`.
- Dampak Prisma: Kolom `imei_1/2` nullable STRING, `device_managements.*_raw` STRING + `parsed_*` BLOCKED.

**Status:** `[ ] CONFIRM  [ ] CORRECT  [x] DEFER  [ ] PIC_REQUIRED`

---

## B05 — Arti tanda `>` dan `<` di kolom `Compiring` dan `GSM 80%`

**Gambar sumber:**
- Di kolom `Compiring Usage Wifi`, `Compiring Usage GSM`, dan `GSM 80%` hanya terlihat **`>`** atau **`<`** (kadang `-`).

**Pertanyaan untuk PIC:**

```
Untuk kolom "Compiring Usage" (Wifi dan GSM), ">" / "<" artinya:

[ ] A — Dibandingkan dengan periode sebelumnya (P-1) → ">" = naik dari periode lalu, "<" = turun
[ ] B — Dibandingkan dengan ambang/batas tertentu (bukan P-1) → sebutkan ambangnya: __________
[ ] C — Artinya lain: __________
[x] D — DEFER / KEEP RAW / TBD

Untuk kolom "GSM 80% dari Maximum Quota":

[ ] A — ">" = sudah melewati 80% kuota, "<" = masih di bawah 80%
[ ] B — Aturan lain: __________
[ ] C — Sumber kuota (max GB) ada di mana? __________
[ ] D — Satuan kuota: [ ] 1 GB = 1024 MB  [ ] 1 GB = 1000 MB  [ ] TBD
[x] E — DEFER / KEEP RAW / TBD
```

**Catatan PIC:**
- Kondisi saat ini: Kolom `Compiring` dan `GSM 80%` hanya berisi `>` `<` `-` tanpa legenda; `GSM 80% dari  GB` kehilangan nilai kuota.
- Bukti yang tersedia: `FORENSIC T4` R01–R13 simbol `> < -`, `CALCULATION_RULES §2–4` semua `INFERRED`.
- Yang belum diketahui: Apakah `>` = `current > P-1` atau ambang lain; sumber & satuan kuota (`1024` vs `1000`).
- Kebijakan sementara: Simpan `raw STRING` `> < -`; enum `GT/LT` & `GsmQuotaFlag` BLOCKED, tidak ada formula.
- Dampak Prisma: Kolom comparison & quota tetap `raw STRING`, `parsed/enum` BLOCKED.

**Status:** `[ ] CONFIRM  [ ] CORRECT  [x] DEFER  [ ] PIC_REQUIRED`

---

## B06 — Angka `664` / `741` di baris `LAMP_KOORD PGASOL` — kolom mana yang benar?

**Gambar sumber:**
- Di baris `LAMP_KOORD PGASOL` (T4), sel `664` dan `741` muncul, tetapi judul kolom `Last Checked Battery Level (%)` tercampur (tidak jelas `Last Checked` atau `Battery` atau `Wifi`).

**Pertanyaan untuk PIC:**
Angka `664` dan `741` itu sebenarnya mengisi kolom mana?

```
[ ] 664 = Last Checked (tanggal), 741 = Battery (%)
[ ] 664 = Wifi Usage (MB),       741 = Wifi P-1 (MB)
[ ] Lain: 664 = ______________________ , 741 = ______________________
[ ] Tidak tahu — perlu contoh workbook Device Management 1 baris lengkap agar bisa pastikan
[x] DEFER / KEEP RAW / TBD
```

> **Minta tolong:** Jika ada **1 contoh workbook / screenshot** Device Management yang sudah terisi lengkap (header + 1 baris), lampirkan agar tim tidak salah kolom.

**Catatan PIC:**
- Kondisi saat ini: Header `Last Checked Battery Level (%)` menggabungkan dua konsep; angka `664`/`741` di R02 tidak jelas kolomnya.
- Bukti yang tersedia: `FORENSIC T4` R02 C2 `664` C3 `741`, `05-device-management/` kosong.
- Yang belum diketahui: Pemetaan `664` → `Battery` vs `Wifi` vs `Last Checked`.
- Kebijakan sementara: Simpan `raw STRING` verbatim `664`/`741`; `parsed INTEGER` BLOCKED agar tidak salah impor.
- Dampak Prisma: Kolom wifi/battery typed BLOCKED.

**Status:** `[ ] CONFIRM  [ ] CORRECT  [x] DEFER  [ ] PIC_REQUIRED`

---

## B07 — `Date-Time Last Contact` — ada atau tidak di laporan Lampung September?

**Gambar sumber:**
- Judul seksi tertulis **`Call Duration dan Date-Time Last Contact`** (dengan catatan `* Hapus jika tidak ada di lokasi.`), tetapi **tabelnya hanya 4 kolom** (`No. | Alias | Subscribe Number | Call Duration`), **tidak ada kolom `Last Contact`**.

**Pertanyaan untuk PIC:**

```
[x] A — Memang sengaja TIDAK ADA di versi September ini (sesuai catatan "Hapus jika tidak ada") → tidak perlu kolom Last Contact
[ ] B — Seharusnya ADA kolom Last Contact → formatnya: __________ (contoh: 2026-09-20 14:30, zona WIB)
      Sumber datanya dari: [ ] sistem POC  [ ] input manual  [ ] import Excel  [ ] TBD
[ ] C — DEFER / KEEP RAW / TBD
```

**Catatan PIC:** —
**Status:** `[x] CONFIRM  [ ] CORRECT  [ ] DEFER  [ ] PIC_REQUIRED`

---

## B08 — T5: Huruf `O` / `N` di tabel inspeksi — cara tampil & kaitannya dengan Corrective

**Gambar sumber:**
- Di tabel `2.4 Preventive Inspection` (T5), header kolom tertulis **`O`** dan **`N`** dengan catatan di bawah tabel: **`O = OK, N = NOK`**.
- Di template kosong, 13 baris data masih **kosong** (belum diisi `O`/`N`).

**Pertanyaan untuk PIC:**

```
1) Di laporan hasil generate, tampilannya mau:
[x] A — Huruf O / N saja (sesuai template sekarang)
[ ] B — Simbol kotak centang ☐ / ☑ (Wingdings)
[ ] C — Lain: __________

2) Jika ada yang NOK (N), apakah otomatis harus dibuat Corrective Maintenance?
[x] A — TIDAK otomatis, user yang putuskan manual (buat jika perlu)
[ ] B — YA otomatis buat Corrective jika ada NOK
[ ] C — DEFER / KEEP RAW / TBD
```

**Catatan PIC:** —
**Status:** `[x] CONFIRM  [ ] CORRECT  [ ] DEFER  [ ] PIC_REQUIRED`

---

## B09 — Warna abu-abu header `BFBFBF` — harus persis sama?

**Pertanyaan untuk PIC:**
Di laporan hasil generate, warna/shading header dan garis tabel **harus persis sama** dengan template asli (abu-abu `BFBFBF`, lebar kolom sesuai forensic), atau boleh disederhanakan?

```
[x] A — REPRODUCE persis (warna + lebar + border + font Aptos sama persis)
[ ] B — Boleh disederhanakan (yang penting O/N dan data benar)
[ ] C — DEFER / KEEP RAW / TBD
```

**Catatan PIC:** —
**Status:** `[x] CONFIRM  [ ] CORRECT  [ ] DEFER  [ ] PIC_REQUIRED`

---

## B10 — Subscribe terlewat `0000175` — memang kosong?

**Gambar sumber:**
- Daftar `Subscribe Number` berurutan `… 0000174 → 0000176`, **`0000175` tidak ada**. Di tabel Section 2 hanya ada **13 baris LAMPUNG**, bukan 14.
- Jumlah master: **75 perangkat**, bukan 76.

**Pertanyaan untuk PIC:**

```
[ ] A — RETIRED / sengaja kosong (perangkat 0000175 sudah tidak dipakai) → laporan tetap 13 baris LAMPUNG, jangan diisi
[ ] B — Harusnya ADA, tambahkan baris untuk _________________________ (sebutkan alias/SN)
[x] C — DEFER / KEEP RAW / TBD
```

**Catatan PIC:**
- Kondisi saat ini: `Subscribe 0000175` tidak ada; hanya 13 baris LAMPUNG di T2–T5.
- Bukti yang tersedia: `CONFLICT_LOG #7` `0000174→0000176` gap, DOCX 13 LAMP, XLSX 75 (`LastWriteTime` 10/1 04:24).
- Yang belum diketahui: Apakah 0000175 memang retired atau seharusnya ada.
- Kebijakan sementara: Pertahankan 13 baris, jangan buat perangkat baru; `subscribe_number` tetap `STRING` tanpa `@@unique`.
- Dampak Prisma: `@@unique` pada `subscribe_number`/`alias`/`serial_number` tetap BLOCKED.

**Status:** `[ ] CONFIRM  [ ] CORRECT  [x] DEFER  [ ] PIC_REQUIRED`

---

## B11 — `SKU` vs `SKUD` — mana yang benar?

**Gambar sumber:**
- Di daftar Grouping/Channel tertulis **`Lokal Offtake SKU`** (pendek), sedangkan alias perangkat tertulis **`LAMP_OFFTAKE_SKUD-1`** (ada huruf `D`).

**Pertanyaan untuk PIC:**
Nama lokasi yang benar:

```
[ ] A — SKUD (Sekampung Udik, pakai D) → Grouping yang tertulis SKU kependekan, nanti dibiarkan apa adanya (raw) tapi dipahami sebagai SKUD
[ ] B — SKU (tanpa D) memang yang benar
[ ] C — Lain: __________
[x] D — DEFER / KEEP RAW / TBD
```

**Catatan PIC:**
- Kondisi saat ini: Grouping `Lokal Offtake SKU` (tanpa D) vs alias `LAMP_OFFTAKE_SKUD-1` (pakai D).
- Bukti yang tersedia: `CONFLICT_LOG #11` SKU vs SKUD; `ALIAS_MATCHING_RULES §4` `SKU→SKUD` Unsafe — FORBIDDEN.
- Yang belum diketahui: Apakah singkatan resmi `SKU` atau `SKUD` untuk Sekampung Udik.
- Kebijakan sementara: Simpan `raw "Lokal Offtake SKU"` verbatim; `canonical_candidate="SKUD"` INFERRED tidak di-apply; join pakai exact/safe-normalized only.
- Dampak Prisma: Kolom `channel_raw` tetap `STRING raw`; join ternormalisasi BLOCKED.

**Status:** `[ ] CONFIRM  [ ] CORRECT  [x] DEFER  [ ] PIC_REQUIRED`

---

## B12 — `Wifi P-1` / `GSM P-1` — diambil dari laporan periode lalu atau dari workbook baru?

**Gambar sumber:**
- Di T4 ada kolom **`Wifi Usage P-1`** dan **`GSM Usage P-1`** (P-1 = periode sebelumnya), tetapi folder contoh `05-device-management/` kosong.

**Pertanyaan untuk PIC:**

```
Kolom P-1 itu diisi dari mana?
[ ] A — Otomatis diambil dari laporan periode sebelumnya (sistem cari laporan lalu untuk alias yang sama)
[ ] B — Staff isi manual / import dari workbook baru tiap periode (bukan dari laporan lalu)
[ ] C — Campuran / lain: __________
[x] D — DEFER / KEEP RAW / TBD
```

**Jika B, mohon lampirkan 1 contoh workbook P-1 jika ada.**
**Catatan PIC:**
- Kondisi saat ini: Kolom `Wifi P-1` / `GSM P-1` ada di T4 tetapi `05-device-management/` kosong.
- Bukti yang tersedia: `FIELD_MAPPING 2.3` P-1 sebagai `CALCULATED/AUTO` candidate; `CALCULATION_RULES §6` history lookup candidate.
- Yang belum diketahui: Apakah P-1 dari laporan lalu (history lookup) atau workbook baru tiap periode.
- Kebijakan sementara: Simpan `raw STRING` `wifi_prev_raw`/`gsm_prev_raw` nullable; `parsed INTEGER` BLOCKED.
- Dampak Prisma: Kolom P-1 `parsed` BLOCKED.

**Status:** `[ ] CONFIRM  [ ] CORRECT  [x] DEFER  [ ] PIC_REQUIRED`

---

## B13a — Link SharePoint `Jadwal PM SIRKOM 2025.xlsx` — REFERENCE vs IMPORTED

**Gambar sumber:**
- Di dokumen ada kalimat **`Jadwal dan Realisasi bisa di isi di link sharepoint berikut`** + URL `…/Jadwal PM SIRKOM 2025.xlsx` (file tidak terlampir, GUID `{0A799167-…}` P086).

**Pertanyaan untuk PIC:**

```
Link SharePoint Jadwal PM SIRKOM 2025.xlsx:
[x] A — Hanya REFERENCE (link saja, tidak di-import ke sistem)
[ ] B — IMPORTED (di-import ke sistem, perlu contoh file 1 lembar agar tau kolom & format tanggal)
[ ] C — DEFER / KEEP RAW / TBD
```

**Catatan PIC:**
- Kondisi saat ini: Link ada di P086 tetapi file tidak terlampir.
- Bukti yang tersedia: URL verbatim `https://pgascom.sharepoint.com/.../Jadwal%20PM%20SIRKOM%202025.xlsx`, `FORENSIC_REPORT §4` 5 `sectPr`.
- Yang belum diketahui: Tidak ada — keputusan REFERENCE didukung sumber (tanpa file).
- Kebijakan sementara: `sharepoint_references` = `REFERENCE` (link + display text), `source_type` `REFERENCE` CONFIRM provisional.
- Dampak Prisma: Kolom SharePoint typed BLOCKED; import tidak dilakukan.

**Status:** `[x] CONFIRM  [ ] CORRECT  [ ] DEFER  [ ] PIC_REQUIRED`

---

## B13b — Kolom `GSM 80% dari Maximum Quota GB` — sumber & satuan kuota

**Gambar sumber:**
- Header terakhir T4 tertulis **`GSM 80% dari  GB`** (angka kuota GB hilang, `FORENSIC T4` R00 C9).

**Pertanyaan untuk PIC:**

```
Nilai kuota maksimal (GB) ada di mana? __________ 
Satuan: [ ] 1 GB = 1024 MB  [ ] 1 GB = 1000 MB  [x] TBD
Jika IMPORTED SharePoint, lampirkan contoh file.
```

**Catatan PIC:**
- Kondisi saat ini: Header `GSM 80% dari  GB` kehilangan nilai kuota; tidak ada sumber kuota di DOCX/XLSX/CSV/PDF.
- Bukti yang tersedia: `CALCULATION_RULES §4` `quota_gb*1024*0.8` INFERRED, tidak ada nilai.
- Yang belum diketahui: Sumber kuota per perangkat/kontrak dan satuan `1024` vs `1000`.
- Kebijakan sementara: Simpan `gsm_80pct_raw` verbatim `> < -` `STRING`; `gsm_quota_gb`/`is_80pct_exceeded` tetap `TBD` `DECIMAL`/`BOOLEAN` BLOCKED.
- Dampak Prisma: Kolom quota & flag BLOCKED.

**Status:** `[ ] CONFIRM  [ ] CORRECT  [x] DEFER  [ ] PIC_REQUIRED`

---

## ASSISTANT-APPLIED DECISION NOTE

Keputusan di atas diisi oleh ChatGPT atas permintaan user, berdasarkan bukti
forensic/source yang sudah terdokumentasi. Ini BUKAN tanda tangan atau
persetujuan formal PIC manusia.

Prinsip yang dipakai:
- Jika source cukup kuat → dipilih keputusan konservatif yang menjaga fidelity.
- Jika source tidak cukup → DEFER / KEEP RAW / TBD.
- Tidak ada identifier/perangkat/angka yang dibuat hanya untuk melengkapi pola.
- B04, B05, B06, B10, B11, B12 dan detail kuota B13 sengaja tetap TBD karena
  sumber yang tersedia tidak membuktikan semantik/relasi tersebut.

## RINGKASAN KEPUTUSAN (diisi setelah semua B01–B13 terjawab)

| ID | Keputusan PIC | Status Akhir | Catatan |
|---|---|---|---|
| B01 — C5 `BFBFBF` | A SPACER | [x] CONFIRM [ ] CORRECT [ ] DEFER [ ] PIC_REQUIRED | Detail Status CONFIRM, konsisten |
| B02 — `Jawal` | A PRESERVE `Jawal` | [x] CONFIRM [ ] CORRECT [ ] DEFER [ ] PIC_REQUIRED | Detail Status CONFIRM |
| B03 — `Compiring` | A PRESERVE `Compiring` | [x] CONFIRM [ ] CORRECT [ ] DEFER [ ] PIC_REQUIRED | Detail Status CONFIRM |
| B04 — `-` | KEEP RAW / TBD | [ ] CONFIRM [ ] CORRECT [x] DEFER [ ] PIC_REQUIRED | Detail Status DEFER; Catatan 5 poin terisi |
| B05 — `> / <` & 80% | DEFER | [ ] CONFIRM [ ] CORRECT [x] DEFER [ ] PIC_REQUIRED | Detail Status DEFER; Catatan 5 poin terisi |
| B06 — `664/741` | DEFER | [ ] CONFIRM [ ] CORRECT [x] DEFER [ ] PIC_REQUIRED | Detail Status DEFER; Catatan 5 poin terisi |
| B07 — Last Contact | A OMITTED | [x] CONFIRM [ ] CORRECT [ ] DEFER [ ] PIC_REQUIRED | Detail Status CONFIRM |
| B08 — O/N | A O/N + manual | [x] CONFIRM [ ] CORRECT [ ] DEFER [ ] PIC_REQUIRED | Detail Status CONFIRM |
| B09 — `BFBFBF` shading | A REPRODUCE | [x] CONFIRM [ ] CORRECT [ ] DEFER [ ] PIC_REQUIRED | Detail Status CONFIRM |
| B10 — 0000175 | DEFER | [ ] CONFIRM [ ] CORRECT [x] DEFER [ ] PIC_REQUIRED | Detail Status DEFER; Catatan 5 poin terisi |
| B11 — SKU/SKUD | DEFER | [ ] CONFIRM [ ] CORRECT [x] DEFER [ ] PIC_REQUIRED | Detail Status DEFER; Catatan 5 poin terisi |
| B12 — P-1 | DEFER | [ ] CONFIRM [ ] CORRECT [x] DEFER [ ] PIC_REQUIRED | Detail Status DEFER; Catatan 5 poin terisi |
| B13a — SharePoint REFERENCE | A REFERENCE | [x] CONFIRM [ ] CORRECT [ ] DEFER [ ] PIC_REQUIRED | Detail Status CONFIRM (B13a) |
| B13b — GSM 80% quota | TBD | [ ] CONFIRM [ ] CORRECT [x] DEFER [ ] PIC_REQUIRED | Detail Status DEFER (B13b); Catatan 5 poin terisi |

---

## DAMPAK KE PRISMA (diisi tim setelah PIC tanda tangan)

- `device_managements` (B03–B06/B12/B13) = 6 blocker → semua `wifi/gsm/comparison/quota` tetap `raw STRING` sampai B04–B06 diputuskan → **BLOCKED** sampai sheet ini ditandatangani.
- `preventive_schedules` (B01/B02/B13) → **BLOCKED** sampai B01 spacer dipastikan.
- `call_activities.last_contact` + `total` → **BLOCKED** sampai B07.
- Unique `alias/subscribe_number/serial_number` → **BLOCKED** sampai B10/B11 + spasi ganda diselesaikan (`CONFLICT_LOG` #1–2).
- Enum `ComparisonOperator/GsmQuotaFlag/CorrectiveStatus/SharePointSourceType` → **BLOCKED** sampai B05/B13.

**PRISMA = BLOCKED** sampai minimal **B04–B06** + **B07/B13** terjawab `CONFIRM`/`CORRECT`. `B08/B09` hanya rendering, tidak menghalangi storage.

---

## TANDA TANGAN PIC

| Peran | Nama | Tanggal | Tanda Tangan | Catatan |
|---|---|---|---|---|
| PIC Pelaporan / Area Lampung |  |  |  |  |
| PIC Template / Owner DOCX |  |  |  |  |
| Tim R-MARS |  |  |  |  |

> Catatan: file ini adalah hasil pengisian desain oleh ChatGPT atas permintaan user. Tanda tangan PIC manusia tetap kosong. Semua `TBD / PIC_REQUIRED` yang masih `DEFER` tetap **TBD** dan **BLOCKED** untuk Prisma.

---

## TRACEABILITY

Tiap pertanyaan merujuk:
- `FORENSIC_REPORT §6` (grid `536/3365/…`, `BFBFBF w=115`, `gridSpan [1,1,4,8,2]`), `word/media` 84, `sectPr` 5, `w:checkBox 0` plain cells
- `FIELD_MAPPING 2.1–2.4` (`SOURCE_AMBIGUITY`, `O=OK` P077)
- `CONFLICT_LOG` (75 vs 76, `MDN_SECURITY_GLUGUR` double space, `MDN_ KOORD`, `BTM_ OMM`, gap 0000175, SKU/SKUD)
- `CHECKBOX_SPEC` (`w:checkBox 0`, `w:sym` 195 bukan T5, `U+2610` 1 bukan T5)
- `CALCULATION_RULES` (status TBD semua formula), `AGENTS §5/§6/§7/§11/§15/§17/§24`

Tidak ada sumber baru yang dikarang. Tidak ada file sumber yang dimodifikasi. `115` adalah `tcW w=115 type=pct` (lebar), bukan nilai.
