## 📌 Deskripsi Perubahan (Pull Request)

Mohon berikan ringkasan perubahan yang dilakukan dalam PR ini serta konteks terkait masalah/kebutuhan bisnis yang diselesaikan.

### 🏷️ Tipe Perubahan
Pilih salah satu atau beberapa opsi:
- [ ] 🚀 `feat`: Penambahan fitur baru
- [ ] 🐛 `fix`: Perbaikan bug
- [ ] ♻️ `refactor`: Perbaikan/pembersihan struktur kode tanpa merubah fungsi
- [ ] 📝 `docs`: Perubahan atau pembaruan dokumentasi
- [ ] 🎨 `style`: Penyesuaian format/tampilan (white-space, formatting, dll)
- [ ] 🧪 `test`: Penambahan atau perbaikan unit/integration tests
- [ ] 🔧 `chore`: Konfigurasi dependensi, build tooling, dll

---

## 🔍 Checklist Verifikasi Sebelum Mengajukan PR

Pastikan seluruh langkah verifikasi berikut telah dijalankan di lingkungan lokal Anda:

### 1. Backend (NestJS & Prisma)
- [ ] Skema Prisma valid: `npm run prisma:validate`
- [ ] Typecheck TypeScript tanpa error: `npm run typecheck`
- [ ] Unit & Integration Tests berstatus **PASS**: `npm run test`
- [ ] Build backend sukses tanpa error: `npm run build`

### 2. Frontend (Next.js & Tailwind CSS)
- [ ] Navigasi ke direktori `cd web`
- [ ] Typecheck frontend tanpa error: `npx tsc --noEmit`
- [ ] Unit test frontend berstatus **PASS**: `npm run test`
- [ ] Build frontend sukses: `npm run build`

### 3. Invarian Keamanan & Integritas Data
- [ ] Tidak ada berkas `.env`, kredensial, cookie, atau file rahasia yang ter-commit.
- [ ] Berkas master template resmi (`new template/MONTHLY REPORT Template.docx`) **tidak diubah**.
- [ ] Identifier perangkat (`serialNumber`, `subscribeNumber`, `imei`, `gsmNumber`) tetap diperlakukan sebagai **String**.
- [ ] Tidak ada mutasi destruktif terhadap data laporan historis (`report_devices`).

---

## 📸 Bukti Pengujian / Screenshot (Opsional)
*Sertakan tangkapan layar jika ada perubahan visual UI atau cuplikan hasil testing laporan jika relevan.*
