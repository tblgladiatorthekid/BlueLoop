"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { Nav } from "@/components/nav";
import { apiFetch, errorMessage, useSession } from "@/lib/client";

interface CollectionItem {
  id: string;
  status: string;
  participantName: string;
  participantPhoneLast4: string;
  wasteCategory: { name: string; code: string };
  submittedWeightKg: number;
  flagged: boolean;
  flagReason: string | null;
  createdAt: string;
}
interface Point {
  id: string;
  name: string;
  location: { name: string };
}
interface Org {
  id: string;
  name: string;
  isPlaceholder: boolean;
  acceptedMaterials: { id: string; name: string; code: string }[];
}
interface InventoryItem {
  wasteCategory: { id: string; name: string; code: string };
  availableKg: number;
}

export default function OperatorPage() {
  const router = useRouter();
  const { user, loading } = useSession();

  const [points, setPoints] = useState<Point[]>([]);
  const [orgs, setOrgs] = useState<Org[]>([]);
  const [pointId, setPointId] = useState("");
  const [status, setStatus] = useState("PENDING");
  const [flaggedOnly, setFlaggedOnly] = useState(false);

  const [queue, setQueue] = useState<CollectionItem[]>([]);
  const [queueError, setQueueError] = useState<string | null>(null);
  const [inventory, setInventory] = useState<InventoryItem[]>([]);

  // per-row action state
  const [verifyWeight, setVerifyWeight] = useState<Record<string, string>>({});
  const [rejectingId, setRejectingId] = useState<string | null>(null);
  const [rejectReason, setRejectReason] = useState("");
  const [rowBusy, setRowBusy] = useState<string | null>(null);
  const [rowError, setRowError] = useState<Record<string, string>>({});

  // transfer form
  const [orgId, setOrgId] = useState("");
  const [transferCategory, setTransferCategory] = useState("");
  const [transferWeight, setTransferWeight] = useState("");
  const [transferMsg, setTransferMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [transferBusy, setTransferBusy] = useState(false);

  useEffect(() => {
    if (!loading && !user) router.replace("/login");
    if (user && user.role !== "OPERATOR") router.replace("/");
  }, [user, loading, router]);

  useEffect(() => {
    if (user?.role !== "OPERATOR") return;
    apiFetch<{ collectionPoints: Point[] }>("/api/collection-points")
      .then((d) => setPoints(d.collectionPoints))
      .catch(() => {});
    apiFetch<{ organizations: Org[] }>("/api/organizations")
      .then((d) => setOrgs(d.organizations))
      .catch(() => {});
  }, [user]);

  const loadQueue = useCallback(async () => {
    if (!pointId) {
      setQueue([]);
      return;
    }
    setQueueError(null);
    try {
      const params = new URLSearchParams({ collection_point_id: pointId, status });
      if (flaggedOnly) params.set("flagged", "true");
      const data = await apiFetch<{ collections: CollectionItem[] }>(
        `/api/collections?${params.toString()}`
      );
      setQueue(data.collections);
    } catch (err) {
      setQueue([]);
      setQueueError(errorMessage(err));
    }
  }, [pointId, status, flaggedOnly]);

  const loadInventory = useCallback(async () => {
    if (!pointId) {
      setInventory([]);
      return;
    }
    try {
      const data = await apiFetch<{ inventory: InventoryItem[] }>(
        `/api/transfers?collection_point_id=${encodeURIComponent(pointId)}`
      );
      setInventory(data.inventory);
    } catch {
      setInventory([]);
    }
  }, [pointId]);

  useEffect(() => {
    if (user?.role === "OPERATOR") {
      loadQueue();
      loadInventory();
    }
  }, [user, loadQueue, loadInventory]);

  async function verify(id: string) {
    setRowError((e) => ({ ...e, [id]: "" }));
    const w = Number(verifyWeight[id]);
    if (!w || w <= 0) {
      setRowError((e) => ({ ...e, [id]: "Enter a valid weight." }));
      return;
    }
    setRowBusy(id);
    try {
      await apiFetch(`/api/collections/${id}/verify`, {
        method: "POST",
        body: JSON.stringify({ verifiedWeightKg: w }),
      });
      await Promise.all([loadQueue(), loadInventory()]);
    } catch (err) {
      setRowError((e) => ({ ...e, [id]: errorMessage(err) }));
    } finally {
      setRowBusy(null);
    }
  }

  async function reject(id: string) {
    setRowError((e) => ({ ...e, [id]: "" }));
    if (!rejectReason.trim()) {
      setRowError((e) => ({ ...e, [id]: "A reason is required." }));
      return;
    }
    setRowBusy(id);
    try {
      await apiFetch(`/api/collections/${id}/reject`, {
        method: "POST",
        body: JSON.stringify({ reason: rejectReason.trim() }),
      });
      setRejectingId(null);
      setRejectReason("");
      await loadQueue();
    } catch (err) {
      setRowError((e) => ({ ...e, [id]: errorMessage(err) }));
    } finally {
      setRowBusy(null);
    }
  }

  async function createTransfer(e: React.FormEvent) {
    e.preventDefault();
    setTransferMsg(null);
    setTransferBusy(true);
    try {
      await apiFetch("/api/transfers", {
        method: "POST",
        body: JSON.stringify({
          collectionPointId: pointId,
          organizationId: orgId,
          wasteCategoryId: transferCategory,
          weightKg: Number(transferWeight),
        }),
      });
      setTransferMsg({ ok: true, text: "Transfer created (pending partner confirmation)." });
      setTransferWeight("");
      await loadInventory();
    } catch (err) {
      setTransferMsg({ ok: false, text: errorMessage(err) });
    } finally {
      setTransferBusy(false);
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

  const selectedOrg = orgs.find((o) => o.id === orgId) ?? null;

  return (
    <>
      <Nav user={user} />
      <main className="container">
        <div className="card">
          <h2>Collection point</h2>
          <p className="card-subtitle">
            You only see collections at points you are assigned to. Pick a point
            to load its queue and inventory.
          </p>
          <div className="row">
            <div className="form-group">
              <label className="label" htmlFor="op-point">
                Point
              </label>
              <select
                id="op-point"
                className="input"
                value={pointId}
                onChange={(e) => setPointId(e.target.value)}
              >
                <option value="">Select a point…</option>
                {points.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} — {p.location.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="form-group">
              <label className="label" htmlFor="op-status">
                Status
              </label>
              <select
                id="op-status"
                className="input"
                value={status}
                onChange={(e) => setStatus(e.target.value)}
              >
                <option value="PENDING">Pending</option>
                <option value="VERIFIED">Verified</option>
                <option value="REJECTED">Rejected</option>
              </select>
            </div>
            <div className="form-group" style={{ flex: "0 0 auto" }}>
              <label className="label">
                <input
                  type="checkbox"
                  checked={flaggedOnly}
                  onChange={(e) => setFlaggedOnly(e.target.checked)}
                  style={{ width: "auto", marginRight: 6 }}
                />
                Flagged only
              </label>
            </div>
          </div>
        </div>

        <div className="card">
          <h2>Review queue</h2>
          {queueError && <div className="error-text">{queueError}</div>}
          {!pointId ? (
            <div className="empty">Select a collection point above.</div>
          ) : queue.length === 0 ? (
            <div className="empty">No {status.toLowerCase()} collections.</div>
          ) : (
            <div className="stack">
              {queue.map((c) => (
                <div key={c.id} className="card" style={{ margin: 0, boxShadow: "none" }}>
                  <div className="row" style={{ justifyContent: "space-between" }}>
                    <div>
                      <strong>{c.participantName}</strong>{" "}
                      <span className="muted text-sm">···{c.participantPhoneLast4}</span>
                      {c.flagged && (
                        <span className="badge badge-flag" style={{ marginLeft: 8 }}>
                          Flagged
                        </span>
                      )}
                      <div className="text-sm muted">
                        {c.wasteCategory.name} · {c.submittedWeightKg.toFixed(2)} kg ·{" "}
                        {new Date(c.createdAt).toLocaleString()}
                      </div>
                      {c.flagReason && (
                        <div className="text-sm" style={{ color: "var(--warning)" }}>
                          {c.flagReason}
                        </div>
                      )}
                    </div>
                    {c.status === "PENDING" && (
                      <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
                        <input
                          type="number"
                          step="0.001"
                          min="0.001"
                          placeholder="Verified kg"
                          className="input"
                          style={{ width: 130 }}
                          value={verifyWeight[c.id] ?? ""}
                          onChange={(e) =>
                            setVerifyWeight((v) => ({ ...v, [c.id]: e.target.value }))
                          }
                        />
                        <button
                          className="btn btn-success btn-sm"
                          disabled={rowBusy === c.id}
                          onClick={() => verify(c.id)}
                        >
                          Verify
                        </button>
                        <button
                          className="btn btn-danger btn-sm"
                          disabled={rowBusy === c.id}
                          onClick={() => {
                            setRejectingId(rejectingId === c.id ? null : c.id);
                            setRejectReason("");
                          }}
                        >
                          Reject
                        </button>
                      </div>
                    )}
                  </div>

                  {rejectingId === c.id && (
                    <div style={{ marginTop: 12 }}>
                      <input
                        className="input"
                        placeholder="Reason for rejection"
                        value={rejectReason}
                        onChange={(e) => setRejectReason(e.target.value)}
                      />
                      <div style={{ marginTop: 8, display: "flex", gap: 8 }}>
                        <button
                          className="btn btn-danger btn-sm"
                          disabled={rowBusy === c.id}
                          onClick={() => reject(c.id)}
                        >
                          Confirm reject
                        </button>
                        <button
                          className="btn btn-secondary btn-sm"
                          onClick={() => setRejectingId(null)}
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  )}
                  {rowError[c.id] && <div className="error-text">{rowError[c.id]}</div>}
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="card">
          <h2>Available inventory</h2>
          {!pointId || inventory.length === 0 ? (
            <div className="empty">No verified, unshipped material at this point.</div>
          ) : (
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <th>Material</th>
                    <th className="text-right">Available</th>
                  </tr>
                </thead>
                <tbody>
                  {inventory.map((i) => (
                    <tr key={i.wasteCategory.id}>
                      <td>
                        {i.wasteCategory.name} ({i.wasteCategory.code})
                      </td>
                      <td className="text-right">{i.availableKg.toFixed(2)} kg</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="card">
          <h2>Create a transfer</h2>
          <p className="card-subtitle">
            Ship verified material to a recycling partner. The partner confirms
            receipt on their side.
          </p>
          <form onSubmit={createTransfer}>
            <div className="form-group">
              <label className="label" htmlFor="tr-org">
                Recycling partner
              </label>
              <select
                id="tr-org"
                className="input"
                value={orgId}
                onChange={(e) => {
                  setOrgId(e.target.value);
                  setTransferCategory("");
                }}
                required
              >
                <option value="">Select a partner…</option>
                {orgs.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.name}
                    {o.isPlaceholder ? " (demo partner)" : ""}
                  </option>
                ))}
              </select>
            </div>
            <div className="row">
              <div className="form-group">
                <label className="label" htmlFor="tr-cat">
                  Material
                </label>
                <select
                  id="tr-cat"
                  className="input"
                  value={transferCategory}
                  onChange={(e) => setTransferCategory(e.target.value)}
                  disabled={!selectedOrg}
                  required
                >
                  <option value="">Select material…</option>
                  {selectedOrg?.acceptedMaterials.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name} ({m.code})
                    </option>
                  ))}
                </select>
              </div>
              <div className="form-group">
                <label className="label" htmlFor="tr-weight">
                  Weight (kg)
                </label>
                <input
                  id="tr-weight"
                  type="number"
                  step="0.001"
                  min="0.001"
                  className="input"
                  value={transferWeight}
                  onChange={(e) => setTransferWeight(e.target.value)}
                  required
                />
              </div>
            </div>
            {transferMsg && (
              <div className={transferMsg.ok ? "success-text" : "error-text"} style={{ marginBottom: 12 }}>
                {transferMsg.text}
              </div>
            )}
            <button className="btn btn-primary" disabled={transferBusy || !pointId}>
              {transferBusy ? "Creating…" : "Create transfer"}
            </button>
          </form>
        </div>
      </main>
    </>
  );
}