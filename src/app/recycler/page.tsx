"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { Nav } from "@/components/nav";
import { apiFetch, errorMessage, useSession } from "@/lib/client";

interface Transfer {
  id: string;
  status: string;
  weightKg: number;
  wasteCategory: { name: string; code: string };
  collectionPoint: { name: string };
  organization: { name: string };
  transferredAt: string;
  confirmedAt: string | null;
}

export default function RecyclerPage() {
  const router = useRouter();
  const { user, loading } = useSession();

  const [transfers, setTransfers] = useState<Transfer[]>([]);
  const [filter, setFilter] = useState("PENDING");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!loading && !user) router.replace("/login");
    if (user && user.role !== "RECYCLER") router.replace("/");
  }, [user, loading, router]);

  const load = useCallback(async () => {
    setError(null);
    try {
      const data = await apiFetch<{ transfers: Transfer[] }>("/api/transfers/incoming");
      setTransfers(data.transfers);
    } catch (err) {
      setError(errorMessage(err));
    }
  }, []);

  useEffect(() => {
    if (user?.role === "RECYCLER") load();
  }, [user, load]);

  async function confirm(id: string) {
    setBusyId(id);
    setError(null);
    try {
      await apiFetch(`/api/transfers/${id}/confirm`, { method: "POST" });
      await load();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusyId(null);
    }
  }

  if (loading || !user) {
    return (
      <>
        <Nav user={user} />
        <main className="container">
          <p className="muted">
            <span className="spinner" /> Loading…
          </p>
        </main>
      </>
    );
  }

  const visible = transfers.filter((t) => (filter === "ALL" ? true : t.status === filter));

  return (
    <>
      <Nav user={user} />
      <main className="container">
        <div className="card">
          <h2>Incoming transfers</h2>
          <p className="card-subtitle">
            Material shipped to your organization. Confirm receipt once it
            arrives — this is what moves material to &ldquo;reached recycling&rdquo;.
          </p>
          <div className="form-group" style={{ maxWidth: 220 }}>
            <label className="label" htmlFor="rc-filter">
              Show
            </label>
            <select
              id="rc-filter"
              className="input"
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
            >
              <option value="PENDING">Pending</option>
              <option value="CONFIRMED">Confirmed</option>
              <option value="ALL">All</option>
            </select>
          </div>
          {error && <div className="error-text">{error}</div>}
        </div>

        <div className="card">
          {visible.length === 0 ? (
            <div className="empty">No {filter === "ALL" ? "" : filter.toLowerCase()} transfers.</div>
          ) : (
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <th>Sent</th>
                    <th>From</th>
                    <th>Material</th>
                    <th>Weight</th>
                    <th>Status</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {visible.map((t) => (
                    <tr key={t.id}>
                      <td>{new Date(t.transferredAt).toLocaleDateString()}</td>
                      <td>{t.collectionPoint.name}</td>
                      <td>
                        {t.wasteCategory.name} ({t.wasteCategory.code})
                      </td>
                      <td>{t.weightKg.toFixed(2)} kg</td>
                      <td>
                        <span className={`badge badge-${t.status.toLowerCase()}`}>
                          {t.status}
                        </span>
                      </td>
                      <td className="text-right">
                        {t.status === "PENDING" && (
                          <button
                            className="btn btn-success btn-sm"
                            disabled={busyId === t.id}
                            onClick={() => confirm(t.id)}
                          >
                            {busyId === t.id ? "Confirming…" : "Confirm receipt"}
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </main>
    </>
  );
}