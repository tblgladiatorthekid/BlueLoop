"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { logout, ROLE_HOME, type SessionUser } from "@/lib/client";

const ROLE_LABEL: Record<string, string> = {
  PARTICIPANT: "Participant",
  OPERATOR: "Operator",
  RECYCLER: "Recycler",
  ADMIN: "Admin",
};

export function Nav({ user }: { user: SessionUser | null }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  async function onLogout() {
    setBusy(true);
    try {
      await logout();
      router.push("/login");
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  return (
    <nav className="nav">
      <div className="nav-inner">
        <Link href="/" className="nav-brand">
          BlueLoop
        </Link>
        {user && (
          <div className="nav-links">
            <Link href={ROLE_HOME[user.role]} className="nav-link">
              {ROLE_LABEL[user.role]}
            </Link>
          </div>
        )}
        <div className="nav-spacer" />
        {user ? (
          <>
            <span className="nav-user">
              {user.name} · {ROLE_LABEL[user.role]}
            </span>
            <button
              className="btn btn-secondary btn-sm"
              onClick={onLogout}
              disabled={busy}
            >
              {busy ? "Signing out…" : "Sign out"}
            </button>
          </>
        ) : (
          <div className="nav-links">
            <Link href="/login" className="nav-link">
              Sign in
            </Link>
            <Link href="/register" className="nav-link">
              Register
            </Link>
          </div>
        )}
      </div>
    </nav>
  );
}