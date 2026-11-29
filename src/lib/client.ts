"use client";

import { useEffect, useState } from "react";

export type Role = "PARTICIPANT" | "OPERATOR" | "RECYCLER" | "ADMIN";

export interface SessionUser {
  id: string;
  name: string;
  phone: string;
  role: Role;
  status?: string;
}

export class ApiClientError extends Error {
  status: number;
  code: string;
  issues?: unknown;
  constructor(status: number, code: string, message: string, issues?: unknown) {
    super(message);
    this.name = "ApiClientError";
    this.status = status;
    this.code = code;
    this.issues = issues;
  }
}

/** Thin fetch wrapper: same-origin cookies, JSON in/out, consistent errors. */
export async function apiFetch<T = unknown>(
  path: string,
  init?: RequestInit
): Promise<T> {
  const res = await fetch(path, {
    credentials: "same-origin",
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...(init?.headers ?? {}),
    },
  });

  const text = await res.text();
  let data: unknown = null;
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = text;
    }
  }

  if (!res.ok) {
    const d = data as { error?: string; message?: string; issues?: unknown } | null;
    throw new ApiClientError(
      res.status,
      d?.error ?? "ERROR",
      d?.message ?? "Request failed.",
      d?.issues
    );
  }

  return data as T;
}

export function errorMessage(err: unknown): string {
  if (err instanceof ApiClientError) return err.message;
  if (err instanceof Error) return err.message;
  return "Something went wrong.";
}

/** Loads the current session user (role + name) from /api/auth/me. */
export function useSession() {
  const [user, setUser] = useState<SessionUser | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let alive = true;
    apiFetch<{ user: SessionUser }>("/api/auth/me")
      .then((d) => {
        if (alive) setUser(d.user);
      })
      .catch(() => {
        if (alive) setUser(null);
      })
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, []);

  return { user, loading };
}

export const ROLE_HOME: Record<Role, string> = {
  PARTICIPANT: "/dashboard",
  OPERATOR: "/operator",
  RECYCLER: "/recycler",
  ADMIN: "/admin",
};

export async function logout(): Promise<void> {
  await apiFetch("/api/auth/logout", { method: "POST" });
}

/** Client-side idempotency key for safe collection submission retries. */
export function newIdempotencyKey(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }
  return `idem-${Date.now()}-${Math.random().toString(36).slice(2)}`;
}