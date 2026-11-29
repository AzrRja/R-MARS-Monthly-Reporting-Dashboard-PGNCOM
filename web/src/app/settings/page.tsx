"use client";

import { useEffect, useState } from "react";
import {
  Shield,
  KeyRound,
  UserPlus,
  Users,
  CheckCircle2,
  Server,
  Database,
  FileCheck,
  Lock,
  X,
  Loader2,
} from "lucide-react";
import { Card, CardContent, CardHeader } from "@/components/ui/Card";
import { PageHeader } from "@/components/ui/PageHeader";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { toast } from "@/components/ui/Toast";
import { authApi, type UserRecord } from "@/lib/api/auth";

export default function SettingsPage() {
  const [currentUser, setCurrentUser] = useState<{ role?: string; username?: string } | null>(null);
  const [users, setUsers] = useState<UserRecord[]>([]);
  const [loadingUsers, setLoadingUsers] = useState(false);
  const [showAddModal, setShowAddModal] = useState(false);
  const [resetUser, setResetUser] = useState<UserRecord | null>(null);

  // Form tambah user
  const [newUsername, setNewUsername] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [newEmail, setNewEmail] = useState("");
  const [newRole, setNewRole] = useState("PIC");
  const [submittingUser, setSubmittingUser] = useState(false);

  // Form reset password
  const [resetPasswordVal, setResetPasswordVal] = useState("");
  const [submittingReset, setSubmittingReset] = useState(false);

  useEffect(() => {
    authApi.me()
      .then((u) => {
        setCurrentUser(u);
        if (u.role === "ADMIN") {
          loadUsers();
        }
      })
      .catch(() => {});
  }, []);

  async function loadUsers() {
    setLoadingUsers(true);
    try {
      const list = await authApi.listUsers();
      setUsers(Array.isArray(list) ? list : []);
    } catch {
      toast.error("Gagal memuat daftar pengguna");
    } finally {
      setLoadingUsers(false);
    }
  }

  async function handleCreateUser(e: React.FormEvent) {
    e.preventDefault();
    if (!newUsername.trim() || !newPassword.trim()) {
      toast.error("Username dan password wajib diisi");
      return;
    }
    if (newPassword.length < 6) {
      toast.error("Password minimal 6 karakter");
      return;
    }

    setSubmittingUser(true);
    try {
      await authApi.createUser({
        username: newUsername.trim(),
        password: newPassword.trim(),
        email: newEmail.trim() || undefined,
        role: newRole,
      });
      toast.success(`Pengguna '${newUsername}' berhasil didaftarkan!`);
      setShowAddModal(false);
      setNewUsername("");
      setNewPassword("");
      setNewEmail("");
      setNewRole("PIC");
      loadUsers();
    } catch (err: any) {
      toast.error(err.message || "Gagal membuat pengguna baru");
    } finally {
      setSubmittingUser(false);
    }
  }

  async function handleResetPassword(e: React.FormEvent) {
    e.preventDefault();
    if (!resetUser || !resetPasswordVal.trim()) return;
    if (resetPasswordVal.length < 6) {
      toast.error("Password minimal 6 karakter");
      return;
    }

    setSubmittingReset(true);
    try {
      await authApi.resetPassword(resetUser.id, resetPasswordVal.trim());
      toast.success(`Password pengguna '${resetUser.username}' berhasil diperbarui!`);
      setResetUser(null);
      setResetPasswordVal("");
    } catch (err: any) {
      toast.error(err.message || "Gagal mereset password");
    } finally {
      setSubmittingReset(false);
    }
  }

  const isAdmin = currentUser?.role === "ADMIN";

  return (
    <div className="rp-animate-in max-w-4xl space-y-6">
      <PageHeader
        title="Pengaturan Sistem"
        description="Konfigurasi sistem, status layanan terintegrasi, dan manajemen akun pengguna."
      />

      {/* ── Status Layanan Terintegrasi ── */}
      <Card className="rounded-2xl border-slate-200 overflow-hidden">
        <CardHeader className="flex flex-row items-center justify-between border-b border-slate-100 bg-slate-50/60 px-5 py-4">
          <div className="flex items-center gap-2">
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-blue-100">
              <Server size={14} className="text-blue-600" />
            </span>
            <h2 className="text-sm font-semibold text-slate-900">Status Layanan Terintegrasi</h2>
          </div>
          <span className="flex items-center gap-1.5 text-xs font-medium text-emerald-600">
            <CheckCircle2 size={13} /> Seluruh Sistem Normal
          </span>
        </CardHeader>
        <CardContent className="p-5">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="flex items-start gap-3 rounded-xl border border-slate-200/80 bg-white p-3.5 shadow-2xs">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-emerald-100 text-emerald-600">
                <Database size={16} />
              </span>
              <div>
                <p className="text-xs font-semibold text-slate-800">Database Cloud</p>
                <p className="text-[11px] text-slate-500 mt-0.5">Supabase PostgreSQL</p>
                <span className="inline-flex items-center gap-1 mt-1 text-[10px] font-bold text-emerald-600">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" /> Terhubung
                </span>
              </div>
            </div>

            <div className="flex items-start gap-3 rounded-xl border border-slate-200/80 bg-white p-3.5 shadow-2xs">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-blue-100 text-blue-600">
                <FileCheck size={16} />
              </span>
              <div>
                <p className="text-xs font-semibold text-slate-800">PDF Generator</p>
                <p className="text-[11px] text-slate-500 mt-0.5">Gotenberg 8 Engine</p>
                <span className="inline-flex items-center gap-1 mt-1 text-[10px] font-bold text-emerald-600">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" /> Aktif (Port 3002)
                </span>
              </div>
            </div>

            <div className="flex items-start gap-3 rounded-xl border border-slate-200/80 bg-white p-3.5 shadow-2xs">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-violet-100 text-violet-600">
                <Shield size={16} />
              </span>
              <div>
                <p className="text-xs font-semibold text-slate-800">Akses Publik</p>
                <p className="text-[11px] text-slate-500 mt-0.5">Cloudflare Tunnel (HTTPS)</p>
                <span className="inline-flex items-center gap-1 mt-1 text-[10px] font-bold text-emerald-600">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" /> Aktif
                </span>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* ── Manajemen Pengguna (Khusus ADMIN) ── */}
      {isAdmin && (
        <Card className="rounded-2xl border-slate-200 overflow-hidden">
          <CardHeader className="flex flex-row items-center justify-between border-b border-slate-100 bg-slate-50/60 px-5 py-4">
            <div className="flex items-center gap-2">
              <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-violet-100">
                <Users size={14} className="text-violet-600" />
              </span>
              <div>
                <h2 className="text-sm font-semibold text-slate-900">Manajemen Pengguna</h2>
                <p className="text-xs text-slate-400">Kelola akun teknisi, PIC, dan hak akses pengguna sistem.</p>
              </div>
            </div>
            <Button
              size="sm"
              onClick={() => setShowAddModal(true)}
              className="gap-1.5 text-xs font-semibold"
            >
              <UserPlus size={14} />
              Tambah Pengguna
            </Button>
          </CardHeader>
          <CardContent className="p-0">
            {loadingUsers ? (
              <div className="flex items-center justify-center py-10 text-xs text-slate-400">
                <Loader2 className="h-4 w-4 animate-spin mr-2" /> Memuat data pengguna…
              </div>
            ) : (
              <div className="rp-scroll overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-slate-100 bg-slate-50/40 text-left text-xs font-medium uppercase tracking-wide text-slate-500">
                      <th className="px-5 py-3">Username</th>
                      <th className="px-5 py-3">Email</th>
                      <th className="px-5 py-3">Hak Akses / Peran</th>
                      <th className="px-5 py-3">Tanggal Dibuat</th>
                      <th className="px-5 py-3 text-right">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {users.map((u) => (
                      <tr key={u.id} className="hover:bg-slate-50/60 transition-colors">
                        <td className="px-5 py-3 font-semibold text-slate-800">{u.username}</td>
                        <td className="px-5 py-3 text-slate-500 text-xs">{u.email || "-"}</td>
                        <td className="px-5 py-3">
                          <span
                            className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-semibold ${
                              u.role === "ADMIN"
                                ? "bg-rose-50 text-rose-700 border border-rose-200"
                                : u.role === "PIC"
                                ? "bg-blue-50 text-blue-700 border border-blue-200"
                                : "bg-slate-100 text-slate-600 border border-slate-200"
                            }`}
                          >
                            {u.role}
                          </span>
                        </td>
                        <td className="px-5 py-3 text-xs text-slate-400">
                          {u.createdAt ? new Date(u.createdAt).toLocaleDateString("id-ID") : "-"}
                        </td>
                        <td className="px-5 py-3 text-right">
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => setResetUser(u)}
                            className="h-7 text-xs gap-1 border-slate-300 text-slate-600 hover:bg-slate-100"
                            title="Ganti password pengguna"
                          >
                            <KeyRound size={12} />
                            Reset Password
                          </Button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* ── Tentang Aplikasi ── */}
      <Card className="rounded-2xl border-slate-200 overflow-hidden">
        <CardHeader className="border-b border-slate-100 bg-slate-50/60 px-5 py-4">
          <h2 className="text-sm font-semibold text-slate-900">Tentang R-MARS</h2>
        </CardHeader>
        <CardContent className="p-5 text-sm text-slate-600 space-y-2">
          <p>
            <strong>R-MARS (Regional Maintenance &amp; Automated Reporting System)</strong> merupakan sistem internal
            pengelolaan data radio POC, kegiatan inspeksi berkala, lampiran bukti fisik, dan penerbitan laporan bulanan resmi
            sesuai template baku untuk <strong>PGNCom Regional I (Lampung, Medan, Batam, Dumai, Palembang)</strong>.
          </p>
          <div className="pt-2 text-xs text-slate-400">
            Versi 2.0 • Hak Cipta &copy; 2026 PGNCom Regional I
          </div>
        </CardContent>
      </Card>

      {/* ── Modal Tambah Pengguna ── */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl border border-slate-200 animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <UserPlus size={16} className="text-blue-600" />
                Tambah Pengguna Baru
              </h3>
              <button
                onClick={() => setShowAddModal(false)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X size={18} />
              </button>
            </div>
            <form onSubmit={handleCreateUser} className="space-y-4 pt-4">
              <div>
                <label className="block text-xs font-medium text-slate-700">Username *</label>
                <input
                  type="text"
                  required
                  value={newUsername}
                  onChange={(e) => setNewUsername(e.target.value)}
                  placeholder="Contoh: teknisi_lampung"
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700">Password Awal *</label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Minimal 6 karakter"
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700">Email (Opsional)</label>
                <input
                  type="email"
                  value={newEmail}
                  onChange={(e) => setNewEmail(e.target.value)}
                  placeholder="teknisi@pgncom.co.id"
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700">Peran / Hak Akses *</label>
                <select
                  value={newRole}
                  onChange={(e) => setNewRole(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none bg-white"
                >
                  <option value="PIC">PIC (Dapat menginput seksi, upload foto, dan generate laporan)</option>
                  <option value="ADMIN">ADMIN (Hak akses penuh termasuk tambah user dan hapus laporan)</option>
                  <option value="VIEWER">VIEWER (Hanya melihat dan mengunduh laporan)</option>
                </select>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setShowAddModal(false)}
                >
                  Batal
                </Button>
                <Button type="submit" disabled={submittingUser}>
                  {submittingUser ? "Menyimpan…" : "Simpan Pengguna"}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ── Modal Reset Password ── */}
      {resetUser && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-xs">
          <div className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-xl border border-slate-200 animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <KeyRound size={16} className="text-amber-600" />
                Reset Password Pengguna
              </h3>
              <button
                onClick={() => setResetUser(null)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X size={18} />
              </button>
            </div>
            <form onSubmit={handleResetPassword} className="space-y-4 pt-4">
              <p className="text-xs text-slate-500">
                Masukkan password baru untuk pengguna <strong>{resetUser.username}</strong> ({resetUser.role}).
              </p>
              <div>
                <label className="block text-xs font-medium text-slate-700">Password Baru *</label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={resetPasswordVal}
                  onChange={(e) => setResetPasswordVal(e.target.value)}
                  placeholder="Minimal 6 karakter"
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setResetUser(null)}
                >
                  Batal
                </Button>
                <Button type="submit" disabled={submittingReset}>
                  {submittingReset ? "Menyimpan…" : "Simpan Password Baru"}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
