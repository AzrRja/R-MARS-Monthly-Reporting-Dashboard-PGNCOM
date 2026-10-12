"use client";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { authApi } from "@/lib/api/auth";
import { ApiError } from "@/lib/api/client";
import { Card, CardContent, CardHeader } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";

export default function LoginPage() {
  const router = useRouter();
  const [form, setForm] = useState({ username: "", password: "" });
  const [err, setErr] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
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
    <div className="mx-auto max-w-sm space-y-4 pt-10">
      <h1 className="text-xl font-semibold">R-MARS Login</h1>
      <Card>
        <CardHeader>
          <p className="text-sm text-slate-600">Sign in to access the dashboard.</p>
        </CardHeader>
        <CardContent className="p-4">
          <form onSubmit={submit} className="space-y-3">
            <label className="block text-sm">
              <span className="text-sm">Username</span>
              <input
                aria-label="Username"
                value={form.username}
                onChange={(e) => setForm({ ...form, username: e.target.value })}
                className="mt-1 w-full border rounded px-3 py-2 text-sm"
                required
              />
            </label>
            <label className="block text-sm">
              <span className="text-sm">Password</span>
              <input
                aria-label="Password"
                type="password"
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
                className="mt-1 w-full border rounded px-3 py-2 text-sm"
                required
              />
            </label>
            {rateLimited && (
              <div role="status" className="text-sm text-amber-600" data-testid="rate-limit-countdown">
                Terlalu banyak permintaan. Coba lagi dalam <strong>{cooldown}</strong> detik.
              </div>
            )}
            {err && !rateLimited && <div role="alert" className="text-sm text-red-600">{err}</div>}
            <Button type="submit" disabled={loading || rateLimited}>
              {loading ? "Signing in…" : rateLimited ? `Tunggu ${cooldown}s` : "Sign in"}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
