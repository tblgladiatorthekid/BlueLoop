"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { Nav } from "@/components/nav";
import {
  apiFetch,
  errorMessage,
  newIdempotencyKey,
  useSession,
} from "@/lib/client";

interface Material {
  id: string;
  name: string;
  code: string;
}
interface CollectionPoint {
  id: string;
  name: string;
  address: string | null;
  operatingHours: string | null;
  location: { name: string; region: string };
  acceptedMaterials: Material[];
}
interface Balance {
  balanceBbc: number;
  estimatedNgn: number | null;
  updatedAt: string | null;
}
interface HistoryItem {
  id: string;
  status: string;
  wasteCategory: string;
  collectionPoint: string;
  submittedWeightKg: number;
  verifiedWeightKg: number | null;
  rewardBbc: number;
  createdAt: string;
  verifiedAt: string | null;
}

function badgeClass(status: string): string {
  return `badge badge-${status.toLowerCase()}`;
}

export default function DashboardPage() {
  const router = useRouter();
  const { user, loading } = useSession();

  const [points, setPoints] = useState<CollectionPoint[]>([]);
  const [balance, setBalance] = useState<Balance | null>(null);
  const [history, setHistory] = useState<HistoryItem[]>([]);
  const [cursor, setCursor] = useState<string | null>(null);

  const [pointId, setPointId] = useState("");
  const [materialId, setMaterialId] = useState("");
  const [weight, setWeight] = useState("");
  const [notes, setNotes] = useState("");
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitOk, setSubmitOk] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  // Generated once per form session and reused across retries, so a re-submit
  // after a dropped response lands on the same idempotency key (no duplicate)
  // instead of minting a fresh one. Regenerated only after a successful submit.
  const [idemKey, setIdemKey] = useState<string>(() => newIdempotencyKey());

  useEffect(() => {
    if (!loading && !user) router.replace("/login");
    if (user && user.role !== "PARTICIPANT") router.replace("/");
  }, [user, loading, router]);

  const loadHistory = useCallback(async (nextCursor?: string | null) => {
    const q = nextCursor ? `?cursor=${encodeURIComponent(nextCursor)}` : "";
    const data = await apiFetch<{ collections: HistoryItem[]; nextCursor: string | null }>(
      `/api/participants/me/history${q}`
    );
    setHistory((prev) => (nextCursor ? [...prev, ...data.collections] : data.collections));
    setCursor(data.nextCursor);
  }, []);

  const loadAll = useCallback(async () => {
    const [pts, bal] = await Promise.all([
      apiFetch<{ collectionPoints: CollectionPoint[] }>("/api/collection-points"),
      apiFetch<Balance>("/api/participants/me/balance"),
    ]);
    setPoints(pts.collectionPoints);
    setBalance(bal);
    await loadHistory(null);
  }, [loadHistory]);

  useEffect(() => {
    if (user?.role === "PARTICIPANT") loadAll().catch(() => {});
  }, [user, loadAll]);

  const selectedPoint = points.find((p) => p.id === pointId) ?? null;

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitError(null);
    setSubmitOk(null);
    if (!selectedPoint || !materialId) {
      setSubmitError("Choose a collection point and material.");
      return;
    }
    setBusy(true);
    try {
      await apiFetch("/api/collections", {
        method: "POST",
        body: JSON.stringify({
          collectionPointId: pointId,
          wasteCategoryId: materialId,
          submittedWeightKg: Number(weight),
          notes: notes.trim() || undefined,
          idempotencyKey: idemKey,
        }),
      });
      setSubmitOk("Submission received — pending operator verification.");
      setWeight("");
      setNotes("");
      setIdemKey(newIdempotencyKey());
      await loadAll();
    } catch (err) {
      setSubmitError(errorMessage(err));
    } finally {
      setBusy(false);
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

  return (
    <>
      <Nav user={user} />
      <main className="container">
        <div className="grid grid-3">
          <div className="card">
            <div className="stat-label">BlueBank balance</div>
            <div className="stat-value">{balance ? balance.balanceBbc.toFixed(2) : "0.00"} BBC</div>
            <div className="text-sm muted">
              {balance?.estimatedNgn != null
                ? `≈ ₦${balance.estimatedNgn.toFixed(2)} (estimate)`
                : "NGN estimate unavailable"}
            </div>
          </div>
          <div className="card">
            <div className="stat-label">Collections logged</div>
            <div className="stat-value">{history.length}</div>
            <div className="text-sm muted">most recent shown</div>
          </div>
          <div className="card">
            <div className="stat-label">Verified weight</div>
            <div className="stat-value">
              {history
                .filter((h) => h.verifiedWeightKg != null)
                .reduce((s, h) => s + (h.verifiedWeightKg ?? 0), 0)
                .toFixed(2)}{" "}
              kg
            </div>
            <div className="text-sm muted">from listed collections</div>
          </div>
        </div>

        <div className="card">
          <h2>Log a collection</h2>
          <p className="card-subtitle">
            Submit what you collected at a drop-off point. An operator verifies
            the weight before any reward is issued.
          </p>
          <form onSubmit={onSubmit}>
            <div className="form-group">
              <label className="label" htmlFor="point">
                Collection point
              </label>
              <select
                id="point"
                className="input"
                value={pointId}
                onChange={(e) => {
                  setPointId(e.target.value);
                  setMaterialId("");
                }}
                required
              >
                <option value="">Select a point…</option>
                {points.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} — {p.location.name}
                  </option>
                ))}
              </select>
              {selectedPoint && (
                <p className="text-sm muted" style={{ marginTop: 6 }}>
                  {selectedPoint.address ?? selectedPoint.location.region}
                  {selectedPoint.operatingHours ? ` · ${selectedPoint.operatingHours}` : ""}
                </p>
              )}
            </div>

            <div className="row">
              <div className="form-group">
                <label className="label" htmlFor="material">
                  Material
                </label>
                <select
                  id="material"
                  className="input"
                  value={materialId}
                  onChange={(e) => setMaterialId(e.target.value)}
                  disabled={!selectedPoint}
                  required
                >
                  <option value="">Select material…</option>
                  {selectedPoint?.acceptedMaterials.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name} ({m.code})
                    </option>
                  ))}
                </select>
              </div>
              <div className="form-group">
                <label className="label" htmlFor="weight">
                  Weight (kg)
                </label>
                <input
                  id="weight"
                  type="number"
                  step="0.001"
                  min="0.001"
                  max="1000"
                  className="input"
                  value={weight}
                  onChange={(e) => setWeight(e.target.value)}
                  required
                />
              </div>
            </div>

            <div className="form-group" style={{ marginTop: 14 }}>
              <label className="label" htmlFor="notes">
                Notes (optional)
              </label>
              <textarea
                id="notes"
                className="input"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                maxLength={500}
              />
            </div>

            {submitError && <div className="error-text">{submitError}</div>}
            {submitOk && <div className="success-text">{submitOk}</div>}
            <button className="btn btn-primary" disabled={busy}>
              {busy ? "Submitting…" : "Submit collection"}
            </button>
          </form>
        </div>

        <div className="card">
          <h2>History</h2>
          {history.length === 0 ? (
            <div className="empty">No collections yet.</div>
          ) : (
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Material</th>
                    <th>Point</th>
                    <th>Submitted</th>
                    <th>Verified</th>
                    <th>Reward</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {history.map((h) => (
                    <tr key={h.id}>
                      <td>{new Date(h.createdAt).toLocaleDateString()}</td>
                      <td>{h.wasteCategory}</td>
                      <td>{h.collectionPoint}</td>
                      <td>{h.submittedWeightKg.toFixed(2)} kg</td>
                      <td>{h.verifiedWeightKg != null ? `${h.verifiedWeightKg.toFixed(2)} kg` : "—"}</td>
                      <td>{h.rewardBbc > 0 ? `${h.rewardBbc.toFixed(2)} BBC` : "—"}</td>
                      <td>
                        <span className={badgeClass(h.status)}>{h.status}</span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {cursor && (
            <div style={{ marginTop: 14 }}>
              <button
                className="btn btn-secondary btn-sm"
                onClick={() => loadHistory(cursor).catch(() => {})}
              >
                Load more
              </button>
            </div>
          )}
        </div>
      </main>
    </>
  );
}