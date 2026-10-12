# Bahan yang Dibutuhkan --- R-MARS

Folder ini menjadi tempat semua bahan referensi yang dipakai saat
merancang dan membangun R-MARS.

## Struktur Folder

``` text
R-MARS/
├── AGENTS.md
├── BLUEPRINT_R-MARS.docx
├── BAHAN_YANG_DIBUTUHKAN.md
├── bahan/
│   ├── 01-template-report/
│   ├── 02-header-footer-logo/
│   ├── 03-master-device/
│   ├── 04-grouping-channel/
│   ├── 05-device-management/
│   ├── 06-maintenance/
│   ├── 07-inspection/
│   ├── 08-evidence/
│   ├── 09-surat-izin/
│   ├── 10-contract-company/
│   └── 11-referensi/
└── README.md
```

## 01 --- Template Report

Wajib: - Monthly Report DOCX resmi/current. - Versi report terbaru yang
dianggap sebagai acuan. - Jika ada versi revisi, simpan dengan
nama/version yang jelas.

Tujuan: - Menjadi sumber layout, tabel, wording, header, footer, page
break, dan struktur output.

## 02 --- Header, Footer, Logo

Masukkan aset resolusi tertinggi: - Header image. - Footer image. - Logo
Pertamina Gas Negara. - Logo PGNCom. - Background/banner. - Elemen
visual lain yang memang digunakan oleh report.

Jangan melakukan kompresi berlebihan pada aset master.

## 03 --- Master Device

Masukkan: - `Database_Perangkat_Radio_POC_PGN.xlsx` -
`Rekapitulasi_Perangkat_Radio_POC.csv` - Database PDF jika masih
diperlukan sebagai referensi.

Data yang dicari: - Lokasi - Alias - Tipe Radio POC - SN - Subscribe
Number - GSM Number - IMEI 1 - IMEI 2

Catatan: - Identifier harus diperlakukan sebagai string. - Jika ada
perbedaan antar sumber, jangan memilih secara diam-diam; tandai untuk
validasi.

## 04 --- Grouping & Channel

Masukkan: - `Rekapitulasi_Grouping_Channel_POC.csv` - File Excel/PDF
grouping/channel lain jika ada.

Data yang dicari: - Alias - Lokasi - Grouping - Channel - Keterangan
perubahan jika ada

## 05 --- Device Management

Sangat membantu jika tersedia: - Excel/CSV hasil pengecekan battery. -
Data WiFi usage. - Data GSM usage. - Last Checked. - Data periode
sebelumnya (P-1). - Bukti/screenshot hasil testing alat jika memang
digunakan sebagai sumber.

Jika data masih ditulis manual oleh staff, simpan minimal 1--3 contoh
periode untuk memahami format kerja aktual.

## 06 --- Maintenance

Masukkan jika tersedia: - Jadwal Preventive Maintenance. - Realisasi
maintenance. - Jadwal periode berikutnya. - Excel/CSV dari SharePoint
yang digunakan saat ini. - Template jadwal maintenance. - Daftar status
maintenance yang resmi.

## 07 --- Inspection

Masukkan: - Checklist resmi jika ada. - Parameter inspeksi. - Aturan O/N
atau OK/NOK. - Contoh checklist yang sudah terisi. - Ketentuan kapan
corrective maintenance dibuat.

Report saat ini menunjukkan parameter: - Operating System -
Application - Camera - LCD - Network - Charge - Modulation Check

## 08 --- Evidence

Masukkan contoh foto asli jika tersedia: - Battery evidence. - WLAN data
usage evidence. - GSM data usage evidence. - Foto perangkat/lokasi jika
memang dimasukkan ke report.

Sebaiknya ada satu set foto lengkap dari satu report sebagai contoh.

## 09 --- Surat Izin

Masukkan: - Scan Surat Izin Masuk Instalasi PDF. - Scan JPG/PNG jika
ada. - Contoh surat lain jika formatnya pernah berbeda.

R-MARS memperlakukan surat ini sebagai attachment/upload, bukan form
yang direkonstruksi.

## 10 --- Contract & Company

Masukkan jika tersedia: - Nomor kontrak. - Nama resmi perusahaan. - Nama
pekerjaan. - Wording resmi yang harus dipertahankan. - Informasi
header/footer perusahaan. - Dokumen identitas pekerjaan yang memang
boleh digunakan untuk project.

Jangan memasukkan dokumen rahasia yang tidak dibutuhkan untuk
development.

## 11 --- Referensi

Tempat untuk: - Screenshot workflow staff. - Contoh hasil report lain. -
Catatan proses kerja. - Panduan internal yang boleh digunakan. - Catatan
hasil wawancara/observasi. - Requirement dari pembimbing/PIC.

## Bahan yang Belum Wajib

Belum perlu menyiapkan: - API POC/radio, karena belum ada sumber API
yang dikonfirmasi. - Data rahasia produksi yang tidak dibutuhkan. -
Semua foto historis; cukup beberapa contoh untuk desain. - Semua report
area lain jika formatnya memang sama.

## Prioritas Pengumpulan

### Prioritas A --- Wajib sekarang

1.  Monthly Report DOCX.
2.  Header/footer/logo/background.
3.  Master Device Excel/CSV.
4.  Grouping/Channel CSV.
5.  Surat Izin scan.

### Prioritas B --- Sangat membantu

6.  Contoh data Device Management.
7.  Contoh data Call Duration/Last Contact.
8.  Jadwal PM dan realisasi.
9.  Contoh checklist inspeksi.
10. Contoh evidence lengkap.

### Prioritas C --- Menunggu konfirmasi

11. User/role.
12. Approval workflow.
13. Format import resmi dari perusahaan.
14. Sumber data eksternal/API jika suatu saat tersedia.

## Aturan Nama File

Gunakan nama yang jelas dan konsisten, misalnya:

``` text
monthly-report-region1-lampung-2026-09.docx
master-device-radio-poc.xlsx
master-grouping-channel.csv
permit-surat-izin-masuk-sutami-2026-09.pdf
evidence-lamp-omm-battery-2026-09.jpg
```

Jangan memakai nama seperti: - `baru.xlsx` - `fix_final_banget.xlsx` -
`data2.csv` - `scan.jpg`

kecuali file tersebut hanya sementara.

## Tujuan Akhir Folder Bahan

Semua bahan di folder ini harus memungkinkan developer/AI agent
menjawab:

> "Data ini berasal dari mana, bagaimana cara memasukkannya ke sistem,
> dan bagaimana data tersebut muncul kembali di Monthly Report?"

Jika sumber sebuah field belum diketahui, tandai sebagai **TBD**, jangan
ditebak.
