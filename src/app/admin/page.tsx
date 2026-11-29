"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { Nav } from "@/components/nav";
import { apiFetch, errorMessage, useSession } from "@/lib/client";

interface Summary {
  totalWeightRecoveredKg: number;
  byCategory: { wasteCategory: { name: string; code: string } | null; weightKg: number; transactionCount: number }[];
  activeParticipants: number;
  activeCollectionPoints: number;
  totalRewardsPaidBbc: number;
  rewardCostPerKgBbc: number | null;
  weightTransferredToRecyclingKg: number;
  hotspots: { collectionPoint: { name: string } | null; weightKg: number; transactionCount: number }[];
}
interface Rate {
  id: string;
  ratePerKgBbc: string;
  wasteCategory: { name: string; code: string };
  location: { name: string } | null;
  effectiveFrom: string;
  sourceNote: string | null;
}
interface Category {
  id: string;
  name: string;
  code: string;
  active: boolean;
}
interface Point {
  id: string;
  name: string;
  status: string;
  location: { name: string };
}
interface Org {
  id: string;
  name: string;
  type: string;
  status: string;
  isPlaceholder: boolean;
}

export default function AdminPage() {
  const router = useRouter();
  const { user, loading } = useSession();

  const [summary, setSummary] = useState<Summary | null>(null);
  const [rates, setRates] = useState<Rate[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [points, setPoints] = useState<Point[]>([]);
  const [orgs, setOrgs] = useState<Org[]>([]);
  const [loadError, setLoadError] = useState<string | null>(null);

  // reward rate form
  const [rateCategory, setRateCategory] = useState("");
  const [rateValue, setRateValue] = useState("");
  const [rateNote, setRateNote] = useState("");
  const [rateMsg, setRateMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [rateBusy, setRateBusy] = useState(false);

  // staff account form
  const [stName, setStName] = useState("");
  const [stPhone, setStPhone] = useState("");
  const [stPassword, setStPassword] = useState("");
  const [stRole, setStRole] = useState("OPERATOR");
  const [stScope, setStScope] = useState("");
  const [stMsg, setStMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [stBusy, setStBusy] = useState(false);

  // reverse form
  const [revId, setRevId] = useState("");
  const [revReason, setRevReason] = useState("");
  const [revMsg, setRevMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [revBusy, setRevBusy] = useState(false);

  // per-row approval busy
  const [rowBusy, setRowBusy] = useState<string | null>(null);

  useEffect(() => {
    if (!loading && !user) router.replace("/login");
    if (user && user.role !== "ADMIN") router.replace("/");
  }, [user, loading, router]);

  const loadAll = useCallback(async () => {
    setLoadError(null);
    try {
      const [sum, rt, cats, pts, orgs] = await Promise.all([
        apiFetch<Summary>("/api/analytics/summary"),
        apiFetch<{ rates: Rate[] }>("/api/admin/reward-rates"),
        apiFetch<{ categories: Category[] }>("/api/waste-categories"),
        apiFetch<{ collectionPoints: Point[] }>("/api/collection-points?include_inactive=true"),
        apiFetch<{ organizations: Org[] }>("/api/organizations?include_inactive=true"),
      ]);
      setSummary(sum);
      setRates(rt.rates);
      setCategories(cats.categories);
      setPoints(pts.collectionPoints);
      setOrgs(orgs.organizations);
    } catch (err) {
      setLoadError(errorMessage(err));
    }
  }, []);

  useEffect(() => {
    if (user?.role === "ADMIN") loadAll();
  }, [user, loadAll]);

  async function addRate(e: React.FormEvent) {
    e.preventDefault();
    setRateMsg(null);
    setRateBusy(true);
    try {
      await apiFetch("/api/admin/reward-rates", {
        method: "POST",
        body: JSON.stringify({
          wasteCategoryId: rateCategory,
          ratePerKgBbc: Number(rateValue),
          sourceNote: rateNote.trim() || undefined,
        }),
      });
      setRateMsg({ ok: true, text: "New rate is now active." });
      setRateValue("");
      setRateNote("");
      await loadAll();
    } catch (err) {
      setRateMsg({ ok: false, text: errorMessage(err) });
    } finally {
      setRateBusy(false);
    }
  }

  async function createStaff(e: React.FormEvent) {
    e.preventDefault();
    setStMsg(null);
    setStBusy(true);
    try {
      const body: Record<string, unknown> = {
        name: stName,
        phone: stPhone,
        password: stPassword,
        role: stRole,
      };
      if (stRole === "OPERATOR") body.collectionPointId = stScope;
      if (stRole === "RECYCLER") body.organizationId = stScope;
      await apiFetch("/api/admin/users", { method: "POST", body: JSON.stringify(body) });
      setStMsg({ ok: true, text: "Account created." });
      setStName("");
      setStPhone("");
      setStPassword("");
      setStScope("");
    } catch (err) {
      setStMsg({ ok: false, text: errorMessage(err) });
    } finally {
      setStBusy(false);
    }
  }

  async function setStatus(kind: "point" | "org", id: string, status: string) {
    setRowBusy(`${kind}-${id}`);
    try {
      const url =
        kind === "point"
          ? `/api/admin/collection-points/${id}/approve`
          : `/api/admin/organizations/${id}/approve`;
      await apiFetch(url, { method: "POST", body: JSON.stringify({ status }) });
      await loadAll();
    } catch (err) {
      setLoadError(errorMessage(err));
    } finally {
      setRowBusy(null);
    }
  }

  async function reverse(e: React.FormEvent) {
    e.preventDefault();
    setRevMsg(null);
    setRevBusy(true);
    try {
      await apiFetch(`/api/admin/transactions/${revId}/reverse`, {
        method: "POST",
        body: JSON.stringify({ reason: revReason.trim() }),
      });
      setRevMsg({ ok: true, text: "Transaction reversed (compensating entry written)." });
      setRevId("");
      setRevReason("");
      await loadAll();
    } catch (err) {
      setRevMsg({ ok: false, text: errorMessage(err) });
    } finally {
      setRevBusy(false);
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
        {loadError && <div className="card error-text">{loadError}</div>}

        <div className="grid grid-4">
          <div className="card">
            <div className="stat-label">Recovered</div>
            <div className="stat-value">{summary ? summary.totalWeightRecoveredKg.toFixed(1) : "0"} kg</div>
          </div>
          <div className="card">
            <div className="stat-label">Participants</div>
            <div className="stat-value">{summary?.activeParticipants ?? 0}</div>
          </div>
          <div className="card">
            <div className="stat-label">Rewards paid</div>
            <div className="stat-value">{summary ? summary.totalRewardsPaidBbc.toFixed(1) : "0"} BBC</div>
          </div>
          <div className="card">
            <div className="stat-label">Transferred</div>
            <div className="stat-value">{summary ? summary.weightTransferredToRecyclingKg.toFixed(1) : "0"} kg</div>
          </div>
        </div>

        <div className="grid grid-2">
          <div className="card">
            <h2>By material</h2>
            {summary && summary.byCategory.length > 0 ? (
              <table className="table">
                <thead>
                  <tr>
                    <th>Material</th>
                    <th className="text-right">Weight</th>
                    <th className="text-right">Txns</th>
                  </tr>
                </thead>
                <tbody>
                  {summary.byCategory.map((c) => (
                    <tr key={c.wasteCategory?.code ?? "unknown"}>
                      <td>{c.wasteCategory?.name ?? "Unknown"}</td>
                      <td className="text-right">{c.weightKg.toFixed(1)} kg</td>
                      <td className="text-right">{c.transactionCount}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <div className="empty">No verified collections yet.</div>
            )}
          </div>
          <div className="card">
            <h2>Hotspots</h2>
            {summary && summary.hotspots.length > 0 ? (
              <table className="table">
                <thead>
                  <tr>
                    <th>Point</th>
                    <th className="text-right">Weight</th>
                  </tr>
                </thead>
                <tbody>
                  {summary.hotspots.map((h) => (
                    <tr key={h.collectionPoint?.name ?? "unknown"}>
                      <td>{h.collectionPoint?.name ?? "Unknown"}</td>
                      <td className="text-right">{h.weightKg.toFixed(1)} kg</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <div className="empty">No data yet.</div>
            )}
          </div>
        </div>

        <div className="card">
          <h2>Reward rates</h2>
          <p className="card-subtitle">
            Setting a new rate closes the current one and opens a new version —
            historical rewards stay tied to the rate active when earned.
          </p>
          <form onSubmit={addRate}>
            <div className="row">
              <div className="form-group">
                <label className="label" htmlFor="rate-cat">
                  Material
                </label>
                <select
                  id="rate-cat"
                  className="input"
                  value={rateCategory}
                  onChange={(e) => setRateCategory(e.target.value)}
                  required
                >
                  <option value="">Select material…</option>
                  {categories.map((c) => (
                    <option key={c.id} value={c.id} disabled={!c.active}>
                      {c.name} ({c.code}){c.active ? "" : " — inactive"}
                    </option>
                  ))}
                </select>
              </div>
              <div className="form-group">
                <label className="label" htmlFor="rate-val">
                  BBC per kg
                </label>
                <input
                  id="rate-val"
                  type="number"
                  step="0.0001"
                  min="0"
                  className="input"
                  value={rateValue}
                  onChange={(e) => setRateValue(e.target.value)}
                  required
                />
              </div>
            </div>
            <div className="form-group" style={{ marginTop: 14 }}>
              <label className="label" htmlFor="rate-note">
                Source note (optional)
              </label>
              <input
                id="rate-note"
                className="input"
                value={rateNote}
                onChange={(e) => setRateNote(e.target.value)}
                maxLength={500}
              />
            </div>
            {rateMsg && (
              <div className={rateMsg.ok ? "success-text" : "error-text"} style={{ marginBottom: 12 }}>
                {rateMsg.text}
              </div>
            )}
            <button className="btn btn-primary" disabled={rateBusy}>
              {rateBusy ? "Saving…" : "Set rate"}
            </button>
          </form>

          <div className="divider" />
          {rates.length === 0 ? (
            <div className="empty">No active rates.</div>
          ) : (
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <th>Material</th>
                    <th>Scope</th>
                    <th className="text-right">BBC/kg</th>
                    <th>Since</th>
                  </tr>
                </thead>
                <tbody>
                  {rates.map((r) => (
                    <tr key={r.id}>
                      <td>{r.wasteCategory.name}</td>
                      <td>{r.location?.name ?? "Global"}</td>
                      <td className="text-right">{Number(r.ratePerKgBbc).toFixed(4)}</td>
                      <td>{new Date(r.effectiveFrom).toLocaleDateString()}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="grid grid-2">
          <div className="card">
            <h2>Collection points</h2>
            {points.length === 0 ? (
              <div className="empty">None.</div>
            ) : (
              <div className="table-wrap">
                <table className="table">
                  <thead>
                    <tr>
                      <th>Name</th>
                      <th>Status</th>
                      <th></th>
                    </tr>
                  </thead>
                  <tbody>
                    {points.map((p) => (
                      <tr key={p.id}>
                        <td>
                          {p.name}
                          <div className="text-sm muted">{p.location.name}</div>
                        </td>
                        <td>
                          <span className={`badge badge-${p.status.toLowerCase()}`}>{p.status}</span>
                        </td>
                        <td className="text-right">
                          {p.status !== "ACTIVE" && (
                            <button
                              className="btn btn-success btn-sm"
                              disabled={rowBusy === `point-${p.id}`}
                              onClick={() => setStatus("point", p.id, "ACTIVE")}
                            >
                              Approve
                            </button>
                          )}
                          {p.status === "ACTIVE" && (
                            <button
                              className="btn btn-secondary btn-sm"
                              disabled={rowBusy === `point-${p.id}`}
                              onClick={() => setStatus("point", p.id, "SUSPENDED")}
                            >
                              Suspend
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

          <div className="card">
            <h2>Partners</h2>
            {orgs.length === 0 ? (
              <div className="empty">None.</div>
            ) : (
              <div className="table-wrap">
                <table className="table">
                  <thead>
                    <tr>
                      <th>Name</th>
                      <th>Status</th>
                      <th></th>
                    </tr>
                  </thead>
                  <tbody>
                    {orgs.map((o) => (
                      <tr key={o.id}>
                        <td>
                          {o.name}
                          {o.isPlaceholder && (
                            <span className="badge badge-flag" style={{ marginLeft: 6 }}>
                              Demo
                            </span>
                          )}
                        </td>
                        <td>
                          <span className={`badge badge-${o.status.toLowerCase()}`}>{o.status}</span>
                        </td>
                        <td className="text-right">
                          {o.status !== "ACTIVE" ? (
                            <button
                              className="btn btn-success btn-sm"
                              disabled={rowBusy === `org-${o.id}`}
                              onClick={() => setStatus("org", o.id, "ACTIVE")}
                            >
                              Approve
                            </button>
                          ) : (
                            <button
                              className="btn btn-secondary btn-sm"
                              disabled={rowBusy === `org-${o.id}`}
                              onClick={() => setStatus("org", o.id, "SUSPENDED")}
                            >
                              Suspend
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
        </div>

        <div className="card">
          <h2>Provision staff account</h2>
          <p className="card-subtitle">
            Operators and recyclers are created here (never self-register) and
            scoped to a point or organization.
          </p>
          <form onSubmit={createStaff}>
            <div className="row">
              <div className="form-group">
                <label className="label" htmlFor="st-name">
                  Name
                </label>
                <input id="st-name" className="input" value={stName} onChange={(e) => setStName(e.target.value)} required />
              </div>
              <div className="form-group">
                <label className="label" htmlFor="st-phone">
                  Phone
                </label>
                <input id="st-phone" className="input" value={stPhone} onChange={(e) => setStPhone(e.target.value)} required />
              </div>
              <div className="form-group">
                <label className="label" htmlFor="st-pass">
                  Password
                </label>
                <input id="st-pass" type="password" className="input" value={stPassword} onChange={(e) => setStPassword(e.target.value)} minLength={8} required />
              </div>
            </div>
            <div className="row" style={{ marginTop: 14 }}>
              <div className="form-group">
                <label className="label" htmlFor="st-role">
                  Role
                </label>
                <select
                  id="st-role"
                  className="input"
                  value={stRole}
                  onChange={(e) => {
                    setStRole(e.target.value);
                    setStScope("");
                  }}
                >
                  <option value="OPERATOR">Operator</option>
                  <option value="RECYCLER">Recycler</option>
                  <option value="ADMIN">Admin</option>
                </select>
              </div>
              {stRole === "OPERATOR" && (
                <div className="form-group">
                  <label className="label" htmlFor="st-scope">
                    Collection point
                  </label>
                  <select id="st-scope" className="input" value={stScope} onChange={(e) => setStScope(e.target.value)} required>
                    <option value="">Select a point…</option>
                    {points.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                </div>
              )}
              {stRole === "RECYCLER" && (
                <div className="form-group">
                  <label className="label" htmlFor="st-scope">
                    Organization
                  </label>
                  <select id="st-scope" className="input" value={stScope} onChange={(e) => setStScope(e.target.value)} required>
                    <option value="">Select an organization…</option>
                    {orgs.map((o) => (
                      <option key={o.id} value={o.id}>
                        {o.name}
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>
            {stMsg && (
              <div className={stMsg.ok ? "success-text" : "error-text"} style={{ marginBottom: 12 }}>
                {stMsg.text}
              </div>
            )}
            <button className="btn btn-primary" disabled={stBusy}>
              {stBusy ? "Creating…" : "Create account"}
            </button>
          </form>
        </div>

        <div className="card">
          <h2>Reverse a reward transaction</h2>
          <p className="card-subtitle">
            Corrections are append-only: this writes a compensating reversal and
            leaves the original ledger row intact. Enter the transaction ID.
          </p>
          <form onSubmit={reverse}>
            <div className="form-group">
              <label className="label" htmlFor="rev-id">
                Transaction ID
              </label>
              <input id="rev-id" className="input" value={revId} onChange={(e) => setRevId(e.target.value)} required />
            </div>
            <div className="form-group">
              <label className="label" htmlFor="rev-reason">
                Reason
              </label>
              <textarea id="rev-reason" className="input" value={revReason} onChange={(e) => setRevReason(e.target.value)} required />
            </div>
            {revMsg && (
              <div className={revMsg.ok ? "success-text" : "error-text"} style={{ marginBottom: 12 }}>
                {revMsg.text}
              </div>
            )}
            <button className="btn btn-danger" disabled={revBusy}>
              {revBusy ? "Reversing…" : "Reverse transaction"}
            </button>
          </form>
        </div>
      </main>
    </>
  );
}