"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Nav } from "@/components/nav";
import {
  apiFetch,
  errorMessage,
  useSession,
  type SessionUser,
} from "@/lib/client";

export default function RegisterPage() {
  const router = useRouter();
  const { user } = useSession();
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (user) router.replace("/dashboard");
  }, [user, router]);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      await apiFetch<{ user: SessionUser }>("/api/auth/register", {
        method: "POST",
        body: JSON.stringify({ name, phone, password }),
      });
      router.replace("/dashboard");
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
          <h2>Create a participant account</h2>
          <p className="card-subtitle">
            Self-registration is for participants only. Operator, recycler and
            admin accounts are provisioned by an administrator.
          </p>
          <form onSubmit={onSubmit}>
            <div className="form-group">
              <label className="label" htmlFor="name">
                Full name
              </label>
              <input
                id="name"
                className="input"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
              />
            </div>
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
                Password (min 8 characters)
              </label>
              <input
                id="password"
                type="password"
                className="input"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete="new-password"
                minLength={8}
                required
              />
            </div>
            {error && <div className="error-text">{error}</div>}
            <button className="btn btn-primary btn-block" disabled={busy}>
              {busy ? "Creating account…" : "Create account"}
            </button>
          </form>
          <div className="divider" />
          <p className="text-sm muted" style={{ margin: 0 }}>
            Already registered? <Link href="/login">Sign in</Link>
          </p>
        </div>
      </main>
    </>
  );
}