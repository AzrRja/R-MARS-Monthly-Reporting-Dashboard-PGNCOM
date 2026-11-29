"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Eye, EyeOff, Loader2, LogIn } from "lucide-react";
import { authApi } from "@/lib/api/auth";
import { ApiError } from "@/lib/api/client";
import { Button } from "@/components/ui/Button";
import { VideoBackground } from "@/components/background/VideoBackground";

export default function LoginPage() {
  const router = useRouter();
  const [form, setForm] = useState({ username: "", password: "" });
  const [err, setErr] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [cooldown, setCooldown] = useState(0);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const rateLimited = cooldown > 0;

  useEffect(() => {
    if (!rateLimited) {
      if (timerRef.current) {
        clearInterval(timerRef.current);
        timerRef.current = null;
      }
      return;
    }
    timerRef.current = setInterval(() => {
      setCooldown((c) => (c <= 1 ? 0 : c - 1));
    }, 1000);
    return () => {
      if (timerRef.current) {
        clearInterval(timerRef.current);
        timerRef.current = null;
      }
    };
  }, [rateLimited]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (rateLimited || loading) return;
    setLoading(true);
    setErr(null);
    try {
      await authApi.login(form);
      router.push("/dashboard");
    } catch (e) {
      if (e instanceof ApiError && e.status === 429) {
        const seconds = typeof e.retryAfter === "number" && e.retryAfter > 0 ? e.retryAfter : 60;
        setErr(e.message);
        setCooldown(seconds);
      } else {
        setErr(e instanceof Error ? e.message : String(e));
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <>
      {/* Video background with light overlay */}
      <div className="fixed inset-0 z-0">
        <VideoBackground
          src="/network-bg.mp4"
          overlayOpacity={0.55}
          overlayColor="rgb(248 250 252)"
        />
      </div>

      <div className="relative z-10 mx-auto flex min-h-[100dvh] max-w-sm flex-col justify-center px-4 py-10">
        <div className="rp-animate-in">
          {/* Identity */}
          <div className="mb-6 text-center">
            <Link
              href="/"
              title="Kembali ke Beranda"
              className="inline-block rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-primary-600)] transition-transform duration-200 hover:scale-105"
            >
              <img
                src="/pgncom_logo.png"
                alt="PGNCOM"
                className="mx-auto mb-3 h-16 w-auto sm:h-20"
              />
            </Link>
            <p className="mt-1 text-sm text-[var(--color-ink-secondary)]">Regional Maintenance &amp; Automated Reporting</p>
          </div>

          <div className="rounded-xl border border-[var(--color-border)] bg-white p-6 shadow-[var(--shadow-raised)]">
            <div className="mb-4 space-y-0.5">
              <h2 className="text-base font-semibold text-[var(--color-ink)]">Sign in</h2>
              <p className="text-sm text-[var(--color-ink-secondary)]">Access the operations dashboard.</p>
            </div>

            <form onSubmit={submit} className="space-y-4" noValidate>
              <label className="block">
                <span className="mb-1 block text-sm font-medium text-[var(--color-ink-secondary)]">Username</span>
                <input
                  aria-label="Username"
                  name="username"
                  autoComplete="username"
                  autoFocus
                  value={form.username}
                  onChange={(e) => setForm({ ...form, username: e.target.value })}
                  className="w-full rounded-lg border border-[var(--color-border)] bg-white px-3 py-2 text-sm text-[var(--color-ink)] placeholder:text-[var(--color-ink-muted)] transition-colors duration-[var(--duration-fast)] focus:border-[var(--color-primary-500)] focus:outline-none focus:ring-2 focus:ring-[var(--color-primary-500)]/20 disabled:cursor-not-allowed disabled:bg-slate-50 disabled:text-slate-500"
                  placeholder="e.g. uat_admin"
                  required
                  disabled={loading}
                />
              </label>

              <label className="block">
                <span className="mb-1 block text-sm font-medium text-[var(--color-ink-secondary)]">Password</span>
                <span className="relative block">
                  <input
                    aria-label="Password"
                    name="password"
                    type={showPassword ? "text" : "password"}
                    autoComplete="current-password"
                    value={form.password}
                    onChange={(e) => setForm({ ...form, password: e.target.value })}
                    className="w-full rounded-lg border border-[var(--color-border)] bg-white px-3 py-2 pr-10 text-sm text-[var(--color-ink)] placeholder:text-[var(--color-ink-muted)] transition-colors duration-[var(--duration-fast)] focus:border-[var(--color-primary-500)] focus:outline-none focus:ring-2 focus:ring-[var(--color-primary-500)]/20 disabled:cursor-not-allowed disabled:bg-slate-50 disabled:text-slate-500"
                    required
                    disabled={loading}
                  />
                  <button
                    type="button"
                    aria-label={showPassword ? "Hide password" : "Show password"}
                    aria-pressed={showPassword}
                    onClick={() => setShowPassword((v) => !v)}
                    className="absolute right-1 top-1/2 -translate-y-1/2 rounded p-2 text-[var(--color-ink-muted)] transition-colors duration-[var(--duration-fast)] hover:text-[var(--color-ink-secondary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-primary-500)]"
                    tabIndex={0}
                  >
                    {showPassword ? <EyeOff size={16} aria-hidden="true" /> : <Eye size={16} aria-hidden="true" />}
                  </button>
                </span>
              </label>

              {rateLimited && (
                <div
                  role="status"
                  className="rounded-lg border border-[var(--color-warning-200)] bg-[var(--color-warning-50)] px-3 py-2 text-sm text-[var(--color-warning-700)]"
                  data-testid="rate-limit-countdown"
                >
                  Terlalu banyak permintaan. Coba lagi dalam <strong>{cooldown}</strong> detik.
                </div>
              )}

              {err && !rateLimited && (() => {
                const match = err.match(/^(\d+\s+[^:]+):\s*(.*)$/);
                const mainMsg = match ? match[2] : err;
                const statusInfo = match ? match[1] : null;
                return (
                  <div role="alert" className="rounded-lg border border-[var(--color-danger-200)] bg-[var(--color-danger-50)] px-3 py-2 text-sm text-[var(--color-danger-700)]">
                    <div className="font-semibold">{mainMsg}</div>
                    {statusInfo && <div className="text-xs opacity-60 mt-0.5">{statusInfo}</div>}
                  </div>
                );
              })()}

              <Button type="submit" className="w-full" disabled={loading || rateLimited}>
                {loading ? (
                  <>
                    <Loader2 size={16} className="animate-spin" aria-hidden="true" />
                    Signing in…
                  </>
                ) : rateLimited ? (
                  `Tunggu ${cooldown}s`
                ) : (
                  <>
                    <LogIn size={16} aria-hidden="true" />
                    Sign in
                  </>
                )}
              </Button>
            </form>
          </div>

          <p className="mt-6 text-center text-xs text-[var(--color-ink-muted)]">
            Internal system — authorized personnel only.
          </p>
        </div>
      </div>
    </>
  );
}
