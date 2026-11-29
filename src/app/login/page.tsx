"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Nav } from "@/components/nav";
import {
  apiFetch,
  errorMessage,
  useSession,
  ROLE_HOME,
  type SessionUser,
} from "@/lib/client";

export default function LoginPage() {
  const router = useRouter();
  const { user, loading } = useSession();
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (user) router.replace(ROLE_HOME[user.role]);
  }, [user, router]);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const data = await apiFetch<{ user: SessionUser }>("/api/auth/login", {
        method: "POST",
        body: JSON.stringify({ phone, password }),
      });
      router.replace(ROLE_HOME[data.user.role]);
      router.refresh();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <Nav user={user} />
      <main className="container container-narrow">
        <div className="card">
          <h2>Sign in</h2>
          <p className="card-subtitle">Access your BlueLoop workspace.</p>
          <form onSubmit={onSubmit}>
            <div className="form-group">
              <label className="label" htmlFor="phone">
                Phone number
              </label>
              <input
                id="phone"
                className="input"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                autoComplete="tel"
                required
              />
            </div>
            <div className="form-group">
              <label className="label" htmlFor="password">
                Password
              </label>
              <input
                id="password"
                type="password"
                className="input"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete="current-password"
                required
              />
            </div>
            {error && <div className="error-text">{error}</div>}
            <button className="btn btn-primary btn-block" disabled={busy}>
              {busy ? "Signing in…" : "Sign in"}
            </button>
          </form>
          <div className="divider" />
          <p className="text-sm muted" style={{ margin: 0 }}>
            New participant?{" "}
            <Link href="/register">Create an account</Link>
          </p>
        </div>
      </main>
    </>
  );
}