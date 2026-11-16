# R-MARS (Regional Maintenance & Automated Reporting System)

[![TypeScript](https://img.shields.io/badge/TypeScript-5.x-blue.svg)](https://www.typescriptlang.org/)
[![NestJS](https://img.shields.io/badge/NestJS-11.x-red.svg)](https://nestjs.com/)
[![Next.js](https://img.shields.io/badge/Next.js-16.x-black.svg)](https://nextjs.org/)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-16-blue.svg)](https://www.postgresql.org/)
[![Prisma](https://img.shields.io/badge/Prisma-6.x-darkblue.svg)](https://www.prisma.io/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-v4-38B2AC.svg)](https://tailwindcss.com/)

**R-MARS** adalah platform internal berbasis web enterprise yang dikembangkan untuk mengelola inventaris perangkat Radio POC (*Push-to-Talk over Cellular*), pemeliharaan bulanan (*preventive & corrective maintenance*), inspeksi teknis, dokumentasi bukti fisik (*evidence*), dan perizinan instalasi (*permit*). Sistem ini mengotomatisasi penyusunan serta penjaminan fidelitas tinggi (**100% template fidelity**) Dokumen Laporan Bulanan Resmi (*Monthly Maintenance Report*) ke format **Word (.docx)** dan **PDF**.

Target operasional saat ini mencakup **PGNCom Regional I (Area Lampung, Batam, Dumai, Medan, Palembang)**.

---

## 📌 Daftar Isi

1. [Fitur Utama Sistem](#-fitur-utama-sistem)
2. [Bahasa Pemrograman & Tech Stack](#-bahasa-pemrograman--tech-stack)
3. [Arsitektur & Struktur Direktori](#-arsitektur--struktur-direktori)
4. [Prasyarat Sistem (Prerequisites)](#-prasyarat-sistem-prerequisites)
5. [Panduan Instalasi & Menjalankan Sistem](#-panduan-instalasi--menjalankan-sistem)
6. [Manajemen Database & Seeding](#-manajemen-database--seeding)
7. [Akun Default & Hak Akses](#-akun-default--hak-akses)
8. [Pengujian & Validasi Kualitas (Testing)](#-pengujian--validasi-kualitas-testing)
9. [Panduan Kontribusi & Pull Request (PR Workflow)](#-panduan-kontribusi--pull-request-pr-workflow)
10. [Konfigurasi Environment Variables](#-konfigurasi-environment-variables)
11. [Invarian Bisnis & Security](#-invarian-bisnis--security)

---

## 🚀 Fitur Utama Sistem

### 1. Manajemen Master Device & Area
- Pencatatan spesifikasi lengkap radio POC: *Alias/Callsign*, *Subscribe Number*, *Serial Number*, *IMEI 1/2*, *GSM Number*, tipe radio, dan area/lokasi penempatan.
- Perlindungan integer identifier: Nomor seri, nomor GSM, IMEI, dan Subscribe Number selalu disimpan sebagai string (mencegah korupsi angka seperti *floating-point truncate*).

### 2. Mesin Impor Excel/CSV & Deteksi Konflik (Conflict Engine)
- Impor data master perangkat via spreadsheet XLSX dan file CSV.
- Validasi header, normalisasi data otomatis, dan deteksi duplikasi *real-time*.
- *Interactive Conflict Resolution*: Bila data impor berbeda dengan data master eksisting, sistem menyajikan antarmuka resolusi konflik (*Accept Incoming*, *Keep Existing*, atau modifikasi selektif) tanpa menimpa data sembarangan.
- Audit trail transaksi impor secara lengkap.

### 3. Snapshot Data Laporan (Report Snapshotting)
- Pembuatan laporan bulanan mengunci (*snapshot*) data perangkat ke tabel `report_devices`.
- **Reproducibility Guarantee**: Laporan masa lampau tidak akan berubah tampilannya meskipun data master di masa depan diperbarui atau dihapus.
- Periode pelaporan fleksibel (*custom reporting period*, misal: 21 Agustus s.d. 20 September), bukan sekadar bulan kalender kaku.

### 4. Input & Agregasi Data Pemeliharaan (Seksi 2.1 – 2.7)
- **2.1 Jadwal Rencana & Realisasi Pemeliharaan Preventif**: Tanggal pemeliharaan aktual, jam mulai/selesai, durasi otomatis, dan jadwal periode berikutnya.
- **2.2 Status Pemeriksaan Fisik & Operasional**: Inspeksi software (OS, Apps), hardware (Camera, LCD, Network, Charging), dan modulasi sistem (status `OK` / `NOK`).
- **2.3 Pengukuran Level Baterai**: Status level baterai masing-masing perangkat.
- **2.4 Penggunaan Data WLAN & GSM**: Pencatatan kuota pemakaian berjalan, perbandingan dengan periode P-1 (*calculated comparison*).
- **2.5 Pemeliharaan Korektif (Corrective Maintenance)**: Pencatatan kendala teknis, tindakan koreksi, waktu penanganan, dan status penyelesaian.
- **2.6 Kesimpulan & Catatan Rekomendasi**: Ringkasan performa dan rekomendasi teknis.
- **2.7 Dokumentasi Bukti Fisik (Evidences)**: Manajemen foto bukti baterai, pemakaian WLAN, dan GSM (Slot Index 0 & 1).

### 5. Surat Izin Masuk Instalasi (Permit Scans)
- Upload dokumen izin instalasi/kerja (format PDF, JPG, PNG).
- Preview terintegrasi dan otomatis digabungkan (*merge*) ke dalam PDF laporan akhir.

### 6. Pipeline Generator Laporan Berfidelitas Tinggi (.DOCX & .PDF)
- **DOCX Injection**: Memanipulasi OOXML tabel template resmi Word (`w:tbl`, `w:tr`, `w:tc`) secara presisi menggunakan DOM parser tanpa merusak tata letak, header, margin, watermark, atau logo korporat.
- **Dynamic Row Expansion**: Memperluas baris tabel otomatis sesuai jumlah perangkat di area terkait.
- **PDF Headless Engine**: Konversi DOCX ke PDF melalui server Gotenberg (LibreOffice Engine) serta *PDF stream merging* untuk melampirkan *permit*.
- Validasi struktural pasca-generasi sebelum file diserahkan ke pengguna.

---

## 💻 Bahasa Pemrograman & Tech Stack

### Bahasa Pemrograman
- **TypeScript** (~95%): Diimplementasikan dengan konfigurasi *Strict Mode* penuh pada Backend dan Frontend.
- **JavaScript & Shell / PowerShell** (~5%): Script automasi, runner CLI, dan database seeding.

### Backend (API Engine)
- **Framework**: [NestJS 11](https://nestjs.com/) (Modular architecture, Express platform)
- **ORM**: [Prisma ORM 6](https://www.prisma.io/)
- **Database**: [PostgreSQL 16](https://www.postgresql.org/)
- **Autentikasi & Keamanan**:
  - Passport.js (`passport-jwt`), JSON Web Tokens (HTTP-only cookies)
  - Role-Based Access Control (`ADMIN`, `PIC`)
  - `@nestjs/throttler` (Rate Limiting)
  - `helmet` (HTTP Security Headers)
  - Validasi DTO: `class-validator` & `class-transformer`
  - Enkripsi: `bcryptjs`
- **Manipulasi Dokumen & File**:
  - `docxtemplater`, `pizzip`, `@xmldom/xmldom` (Direct OOXML manipulation)
  - `exceljs`, `csv-parse`
- **Konverter PDF**: [Gotenberg 8](https://gotenberg.dev/) (Docker headless LibreOffice & QPDF)

### Frontend (Web Dashboard)
- **Framework**: [Next.js 16](https://nextjs.org/) (App Router, React 19)
- **Styling**: [Tailwind CSS v4](https://tailwindcss.com/)
- **Animasi & Interaktivitas**: [Motion (Framer Motion)](https://motion.dev/)
- **Ikonografi**: [Lucide React](https://lucide.dev/)
- **Desain UI**: Modern Enterprise Clean Dashboard (Palet Biru, Hijau, Netral)

### Testing & Kualitas
- **Backend**: [Jest](https://jestjs.io/) (Unit testing & Integration specs)
- **Frontend**: [Vitest](https://vitest.dev/) & [React Testing Library](https://testing-library.com/)

---

## 📂 Arsitektur & Struktur Direktori

Sistem menggunakan struktur monorepo terpadu:

```text
R-MARS/
├── src/                          # Backend NestJS Application
│   ├── auth/                     # Autentikasi JWT, guards, roles, strategies
│   ├── audit/                    # Audit logging & event tracking
│   ├── common/                   # Shared utilities (date/time helpers, decorators, errors)
│   ├── storage/                  # LocalFileStorage, atomic write, file verification
│   ├── devices/                  # Master device CRUD & querying
│   ├── areas/                    # Master area & user assignment
│   ├── imports/                  # Excel/CSV parser, dry-run & conflict engine
│   ├── reports/                  # Report lifecycle, workflow status machine, download
│   ├── report-assembly/          # Assembler ReportDataContract dari database
│   ├── report-data/              # CRUD data seksi 2.1 - 2.7, upload bukti foto
│   ├── report-files/             # File metadata & download stream handler
│   ├── report-generator/         # Core OOXML DOCX injection engine & section services
│   ├── attachments/              # Permit attachment handler & validation
│   ├── prisma/                   # Prisma service & database client wrapper
│   ├── app.module.ts             # Root application module
│   └── main.ts                   # Entry point backend (Port 3100)
├── web/                          # Frontend Next.js 16 App Router
│   ├── src/
│   │   ├── app/                  # App Router pages (/reports, /devices, /imports, /login, dll)
│   │   ├── components/           # Reusable UI components, tables, modals, cards
│   │   └── lib/
│   │       └── api/              # Typed API clients (reports, devices, imports, dll)
│   └── package.json
├── prisma/
│   ├── schema.prisma             # Schema database Prisma (Users, Devices, Reports, dll)
│   └── migrations/               # Riwayat migrasi PostgreSQL
├── new template/
│   └── MONTHLY REPORT Template.docx  # Master template laporan resmi (Golden Template)
├── bahan/                        # Bahan rujukan, spesifikasi, dan dokumen referensi
├── docker-compose.prod.yml       # Docker compose untuk lingkungan produksi
├── docker-compose.test.yml       # Docker compose untuk pengujian independen
├── Dockerfile.api                # Container build untuk NestJS API
├── package.json                  # Root dependencies & backend scripts
└── tsconfig.json                 # Strict TypeScript configuration
```

---

## ⚙️ Prasyarat Sistem (Prerequisites)

Pastikan lingkungan lokal atau server Anda memiliki utilitas berikut:

1. **Node.js**: Versi `20.x` LTS atau `22.x`
2. **npm**: Versi `10.x` atau lebih baru
3. **PostgreSQL**: Versi 15 atau 16
4. **Docker & Docker Compose** *(Opsional, direkomendasikan untuk Gotenberg PDF engine)*

---

## 🛠️ Panduan Instalasi & Menjalankan Sistem

### 1. Klon Repositori
```bash
git clone https://github.com/AzrRja/R-MARS-Monthly-Reporting-Dashboard-PGNCOM.git
cd R-MARS-Monthly-Reporting-Dashboard-PGNCOM
```

### 2. Instalasi Dependensi
Instal dependensi untuk Backend (root) dan Frontend (`web`):
```bash
# Instal dependensi backend & core tooling
npm install

# Instal dependensi frontend
cd web
npm install
cd ..
```

### 3. Konfigurasi Environment Variable
Salin template environment variable yang tersedia:
```bash
# Di folder root (Backend)
cp .env.example .env

# Di folder web (Frontend)
cd web
cp .env.example .env.local   # Atau sesuaikan NEXT_PUBLIC_API_URL
cd ..
```

Sesuaikan isi `.env` di root:
```env
PORT=3100
WEB_ORIGIN=http://localhost:3000,http://localhost:3001
DATABASE_URL="postgresql://username:password@localhost:5432/rmars_dev?schema=public&connection_limit=5"
JWT_SECRET=rahasia-jwt-key-anda-minimal-32-karakter
NODE_ENV=development
FILE_STORAGE_ROOT=generated/
TEMPLATE_PATH="new template/MONTHLY REPORT Template.docx"
GOTENBERG_URL=http://localhost:3000
```

---

## 🗄️ Manajemen Database & Seeding

### 1. Jalankan Migrasi Prisma
Terapkan skema database ke PostgreSQL:
```bash
# Menjalankan validasi skema
npm run prisma:validate

# Menghasilkan Prisma Client
npm run prisma:generate

# Menerapkan migrasi database
npm run prisma:migrate
```

### 2. Seeding Akun Awal
Jalankan script untuk membuat akun Administrator:
```bash
node seed-admin.js
```

---

## 👥 Akun Default & Hak Akses

Secara default, database terisi dengan role berikut:

| Username | Role | Default Password | Cakupan Area |
| :--- | :--- | :--- | :--- |
| `admin` | **ADMIN** | `admin123` | Semua Area (Lampung, Medan, Batam, Dumai, Palembang) |
| `pic_lampung` | **PIC** | *(Dikonfigurasi)* | Area Lampung |
| `pic_medan` | **PIC** | *(Dikonfigurasi)* | Area Medan |
| `pic_palembang` | **PIC** | *(Dikonfigurasi)* | Area Palembang |

*Catatan: Segera perbarui password default di lingkungan produksi.*

---

## 🚦 Menjalankan Aplikasi

### 1. Menjalankan Backend API
```bash
# Mode Development (Hot-Reload)
npm run start:dev

# Atau Build dan Jalankan Mode Produksi
npm run build
npm run start:prod
```
> Backend API akan aktif di `http://localhost:3100`.

### 2. Menjalankan Frontend Web
Di terminal terpisah:
```bash
cd web
npm run dev
```
> Web Dashboard akan aktif di `http://localhost:3001` (atau `http://localhost:3000`).

### 3. Menjalankan Service Gotenberg (PDF Converter)
Jika ingin melakukan konversi PDF secara lokal, jalankan container Gotenberg:
```bash
docker run --rm -p 3000:3000 gotenberg/gotenberg:8
```

---

## 🧪 Pengujian & Validasi Kualitas (Testing)

Sebelum melakukan commit atau push kode baru, seluruh pengujian wajib lolos (*Zero Regressions*):

### Backend Testing & Typecheck
```bash
# Typecheck TypeScript (Strict Mode)
npm run typecheck

# Unit Tests (Jest)
npm run test

# Integration Tests
npm run test:integration
```

### Frontend Testing & Build
```bash
cd web
# Jalankan test frontend (Vitest)
npm run test

# Typecheck frontend
npx tsc --noEmit

# Validasi build Next.js
npm run build
cd ..
```

---

## 🤝 Panduan Kontribusi & Pull Request (PR Workflow)

Untuk menjaga stabilitas sistem dan fidelitas dokumen laporan, seluruh kontribusi tim mengikuti protokol berikut:

### 1. Alur Percabangan (Branching Strategy)
- `main`: Branch utama (produksi stabil). Seluruh rilis resmi bersumber dari sini.
- `master`: Branch rilis historis.
- `feature/<nama-fitur>`: Untuk penambahan fitur baru (contoh: `feature/export-excel-v2`).
- `fix/<nama-bug>`: Untuk perbaikan bug atau refaktor aman (contoh: `fix/battery-percentage-validation`).

### 2. Aturan Penting Saat Kontribusi
1. **Dilarang Mengubah Template Resmi Sembarangan**: File `new template/MONTHLY REPORT Template.docx` adalah *Golden Source*. Jangan mengedit atau mengganti berkas ini tanpa verifikasi hash SHA-256.
2. **Jangan Menimpa Riwayat Snapshot**: Jangan pernah mengubah skema atau logika yang berakibat pada penimpaan data snapshot `report_devices` dari laporan lama.
3. **Identifier Selalu String**: Nomor seri, IMEI, GSM, dan Subscribe Number tidak boleh dikonversi ke tipe data numerik (`number` / `float`).
4. **Sensitivitas Kredensial**: Jangan pernah mengunggah file `.env`, cookie, token otentikasi, atau hasil render laporan yang memuat data sensitif.

### 3. Checklist Sebelum Mengajukan Pull Request (Pre-PR Checklist)
Pastikan Anda telah memeriksa poin-poin berikut sebelum membuat PR:
- [ ] `npm run typecheck` backend berhasil tanpa error.
- [ ] `npm run test` backend seluruhnya berstatus **PASS**.
- [ ] `npm run build` backend sukses mengompilasi folder `dist/`.
- [ ] Di dalam folder `web/`, `npm run test` dan `npm run build` sukses.
- [ ] Tidak ada penambahan dependency eksternal tanpa justifikasi kebutuhan.
- [ ] Pesan commit mematuhi konvensi *Conventional Commits* (contoh: `feat:`, `fix:`, `docs:`, `refactor:`).

### 4. Format Deskripsi Pull Request
Ketika membuka PR ke branch `main`, gunakan ringkasan berikut pada deskripsi PR:
```markdown
### 📝 Ringkasan Perubahan
Jelaskan secara singkat apa yang diubah atau ditambahkan.

### 🎯 Tipe Perubahan
- [ ] Fitur Baru (`feat`)
- [ ] Perbaikan Bug (`fix`)
- [ ] Refaktor Kode (`refactor`)
- [ ] Dokumentasi (`docs`)
- [ ] Pengujian (`test`)

### 🧪 Bukti Verifikasi Lokal
- Hasil output `npm run test`
- Hasil output `npm run build`
- Tangkapan layar UI / Hasil uji DOCX (bila terkait laporan)
```

---

## 🔒 Invarian Bisnis & Security

- **Pemisahan Hak Akses**: Pengguna role `PIC` hanya dapat melihat dan mengelola data di wilayah kerja area mereka masing-masing. Role `ADMIN` memiliki wewenang penuh lintas area.
- **Audit Logging**: Setiap aksi mutasi data penting (impor, update seksi, upload bukti, resolusi konflik, dan pembuatan laporan) dicatat di tabel audit log lengkap dengan timestamp dan metadata IP client.
- **Sanitasi File Storage**: Berkas yang diunggah divalidasi MIME type dan ukurannya di level server. Nama file fisik yang tersimpan di server menggunakan skema UUID hash yang terisolasi dari *arbitrary filesystem access*.

---

## 📄 Lisensi & Hak Cipta

Hak Cipta © 2026 **PGNCom Regional I**. Seluruh hak cipta dilindungi undang-undang. Sistem ini dikembangkan untuk kebutuhan operasional internal.
