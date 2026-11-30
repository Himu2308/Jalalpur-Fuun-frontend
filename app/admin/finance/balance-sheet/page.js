"use client";

import { useEffect, useState } from "react";
import { apiFetch } from "@/lib/api";
import { getAdminToken } from "@/lib/auth";
import { inr } from "@/components/finance/FinanceChart";
import { isoDate, todayIST } from "@/lib/finance";

const emptyAsset = () => ({ name: "", gameId: "", quantity: "1", unitCost: "", purchaseDate: todayIST(), notes: "" });

function Line({ label, value, strong, indent, muted }) {
  return (
    <div className={`fin-bs-line ${strong ? "strong" : ""}`} style={indent ? { paddingLeft: 16 } : undefined}>
      <span className={muted ? "muted" : ""}>{label}</span>
      <span>{inr(value)}</span>
    </div>
  );
}

export default function BalanceSheetPage() {
  const token = getAdminToken();
  const [asOf, setAsOf] = useState(todayIST());
  const [bs, setBs] = useState(null);
  const [inputs, setInputs] = useState(null);
  const [assets, setAssets] = useState(null);
  const [rides, setRides] = useState([]);
  const [assetForm, setAssetForm] = useState(emptyAsset());
  const [editingAssetId, setEditingAssetId] = useState(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [saving, setSaving] = useState(false);

  async function loadSheet(date = asOf) {
    try {
      setBs(await apiFetch(`/finance/balance-sheet?asOf=${date}`, { token }));
    } catch (err) {
      setError(err.message || "Could not load the balance sheet");
    }
  }
  async function loadAssets() {
    const d = await apiFetch("/finance/assets", { token });
    setAssets(d);
  }

  useEffect(() => {
    apiFetch("/finance/settings", { token })
      .then((d) =>
        setInputs({
          ownerCapital: String(d.settings.ownerCapital || ""),
          loansReceived: String(d.settings.loansReceived || ""),
          loansRepaid: String(d.settings.loansRepaid || ""),
          actualCashBank: d.settings.actualCashBank == null ? "" : String(d.settings.actualCashBank),
        })
      )
      .catch((err) => setError(err.message));
    apiFetch("/games").then((d) => setRides(d.games)).catch(() => {});
    loadAssets().catch((err) => setError(err.message));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    loadSheet(asOf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [asOf]);

  async function saveInputs(e) {
    e.preventDefault();
    setError("");
    setSaving(true);
    try {
      await apiFetch("/finance/settings", {
        method: "PUT",
        token,
        body: {
          ownerCapital: inputs.ownerCapital || 0,
          loansReceived: inputs.loansReceived || 0,
          loansRepaid: inputs.loansRepaid || 0,
          actualCashBank: inputs.actualCashBank === "" ? null : inputs.actualCashBank,
        },
      });
      setNotice("Saved");
      loadSheet();
    } catch (err) {
      setError(err.message || "Could not save");
    } finally {
      setSaving(false);
    }
  }

  async function saveAsset(e) {
    e.preventDefault();
    setError("");
    try {
      await apiFetch(editingAssetId ? `/finance/assets/${editingAssetId}` : "/finance/assets", {
        method: editingAssetId ? "PATCH" : "POST",
        token,
        body: assetForm,
      });
      setAssetForm(emptyAsset());
      setEditingAssetId(null);
      setNotice(editingAssetId ? "Asset updated" : "Asset added");
      await loadAssets();
      loadSheet();
    } catch (err) {
      setError(err.message || "Could not save the asset");
    }
  }

  async function deleteAsset(a) {
    if (!window.confirm(`Delete asset "${a.name}"?`)) return;
    try {
      await apiFetch(`/finance/assets/${a.id}`, { method: "DELETE", token });
      await loadAssets();
      loadSheet();
    } catch (err) {
      setError(err.message || "Could not delete");
    }
  }

  const setIn = (patch) => setInputs((v) => ({ ...v, ...patch }));
  const setA = (patch) => setAssetForm((v) => ({ ...v, ...patch }));

  return (
    <div className="flex flex-col gap-4">
      {notice && <div className="status-banner success">{notice}</div>}
      {error && <p className="error-text">{error}</p>}

      <div className="grid gap-4 xl:grid-cols-[1fr_1.1fr]">
        <div className="flex flex-col gap-4">
          {inputs && (
            <form className="card flex flex-col gap-3" onSubmit={saveInputs}>
              <h3 className="m-0">Money in and loans</h3>
              <div className="grid grid-cols-2 gap-2">
                <div className="field">
                  <label className="label" htmlFor="bs-cap">Owner&apos;s capital put in (₹)</label>
                  <input id="bs-cap" className="input" type="number" min="0" step="1" value={inputs.ownerCapital} onChange={(e) => setIn({ ownerCapital: e.target.value })} />
                </div>
                <div className="field">
                  <label className="label" htmlFor="bs-loan">Loans / investment received (₹)</label>
                  <input id="bs-loan" className="input" type="number" min="0" step="1" value={inputs.loansReceived} onChange={(e) => setIn({ loansReceived: e.target.value })} />
                </div>
                <div className="field">
                  <label className="label" htmlFor="bs-repaid">Loan repaid so far (₹)</label>
                  <input id="bs-repaid" className="input" type="number" min="0" step="1" value={inputs.loansRepaid} onChange={(e) => setIn({ loansRepaid: e.target.value })} />
                  <span className="muted text-xs">Principal only. Interest goes in Expenses.</span>
                </div>
                <div className="field">
                  <label className="label" htmlFor="bs-actual">Actual cash + bank today (₹)</label>
                  <input id="bs-actual" className="input" type="number" step="1" placeholder="optional" value={inputs.actualCashBank} onChange={(e) => setIn({ actualCashBank: e.target.value })} />
                  <span className="muted text-xs">To check against the calculated cash.</span>
                </div>
              </div>
              <button className="btn" type="submit" disabled={saving}>{saving ? "Saving…" : "Save"}</button>
            </form>
          )}

          <div className="card flex flex-col gap-3">
            <h3 className="m-0">Assets (vehicles &amp; big purchases)</h3>
            <p className="muted m-0 text-xs">Shown on the balance sheet at cost. Not counted as monthly expenses, so profit stays accurate.</p>
            <form onSubmit={saveAsset} className="grid grid-cols-2 gap-2">
              <div className="field col-span-2">
                <label className="label" htmlFor="as-name">What was bought</label>
                <input id="as-name" className="input" maxLength={100} placeholder="e.g. Go-karts" value={assetForm.name} onChange={(e) => setA({ name: e.target.value })} />
              </div>
              <div className="field">
                <label className="label" htmlFor="as-ride">Ride</label>
                <select id="as-ride" className="input" value={assetForm.gameId} onChange={(e) => setA({ gameId: e.target.value })}>
                  <option value="">Track &amp; shared</option>
                  {rides.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
                </select>
              </div>
              <div className="field">
                <label className="label" htmlFor="as-date">Purchase date</label>
                <input id="as-date" className="input" type="date" value={assetForm.purchaseDate} onChange={(e) => setA({ purchaseDate: e.target.value })} />
              </div>
              <div className="field">
                <label className="label" htmlFor="as-qty">Quantity</label>
                <input id="as-qty" className="input" type="number" min="1" step="1" value={assetForm.quantity} onChange={(e) => setA({ quantity: e.target.value })} />
              </div>
              <div className="field">
                <label className="label" htmlFor="as-cost">Cost each (₹)</label>
                <input id="as-cost" className="input" type="number" min="0" step="0.01" value={assetForm.unitCost} onChange={(e) => setA({ unitCost: e.target.value })} />
              </div>
              <div className="col-span-2 flex gap-2">
                <button className="btn" type="submit">{editingAssetId ? "Save asset" : "Add asset"}</button>
                {editingAssetId && <button className="btn btn-secondary" type="button" onClick={() => { setEditingAssetId(null); setAssetForm(emptyAsset()); }}>Cancel</button>}
              </div>
            </form>
            {assets && assets.assets.length > 0 && (
              <div className="overflow-x-auto">
                <table>
                  <thead><tr><th>Asset</th><th>Bought</th><th className="text-right">Cost</th><th></th></tr></thead>
                  <tbody>
                    {assets.assets.map((a) => (
                      <tr key={a.id}>
                        <td><div className="font-semibold">{a.name}</div><div className="muted text-xs">{a.ride || "Track & shared"} · {a.quantity} × {inr(a.unitCost)}</div></td>
                        <td className="whitespace-nowrap">{new Date(a.purchaseDate).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" })}</td>
                        <td className="whitespace-nowrap text-right font-semibold">{inr(a.totalCost)}</td>
                        <td className="whitespace-nowrap text-right">
                          <button type="button" className="rf-quick small" onClick={() => { setEditingAssetId(a.id); setAssetForm({ name: a.name, gameId: a.gameId ? String(a.gameId) : "", quantity: String(a.quantity), unitCost: String(a.unitCost), purchaseDate: isoDate(a.purchaseDate), notes: a.notes || "" }); }}>Edit</button>{" "}
                          <button type="button" className="rf-quick small" style={{ color: "var(--color-danger)" }} onClick={() => deleteAsset(a)}>Delete</button>
                        </td>
                      </tr>
                    ))}
                    <tr><td className="font-bold">Total</td><td /><td className="text-right font-bold">{inr(assets.total)}</td><td /></tr>
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>

        <div className="card self-start">
          <div className="flex flex-wrap items-end justify-between gap-2">
            <h3 className="m-0">Balance sheet</h3>
            <div className="field">
              <label className="label" htmlFor="bs-asof">As of</label>
              <input id="bs-asof" className="input" type="date" max={todayIST()} value={asOf} onChange={(e) => setAsOf(e.target.value || todayIST())} />
            </div>
          </div>
          {!bs && <p className="muted">Loading…</p>}
          {bs && (
            <div className="mt-3 flex flex-col gap-4">
              <section>
                <p className="fin-bs-head">What the business owns</p>
                <Line label="Cash & bank (calculated)" value={bs.assets.cash} />
                {bs.assets.lines.map((l) => <Line key={l.label} label={`${l.label} (at cost)`} value={l.amount} />)}
                <Line label="Total assets" value={bs.assets.total} strong />
              </section>
              <section>
                <p className="fin-bs-head">What it owes</p>
                <Line label="Loan outstanding" value={bs.liabilities.loanOutstanding} />
                <Line label="Total liabilities" value={bs.liabilities.total} strong />
              </section>
              <section>
                <p className="fin-bs-head">Owner&apos;s share</p>
                <Line label="Owner's capital" value={bs.equity.ownerCapital} />
                <Line label="Profit kept in the business" value={bs.equity.retainedEarnings} />
                <Line label="Total equity" value={bs.equity.total} strong />
              </section>
              <div className={`fin-bs-check ${bs.check === 0 ? "ok" : "bad"}`}>
                {bs.check === 0 ? "✓ Balanced: assets = liabilities + equity" : `Not balanced by ${inr(bs.check)}`}
              </div>
              <section>
                <p className="fin-bs-head">How the profit is made up (up to {new Date(`${bs.asOf}T00:00:00`).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" })})</p>
                <Line label="Ticket sales" value={bs.running.ticketRevenue} indent muted />
                <Line label="− Refunds" value={bs.running.refunds} indent muted />
                <Line label="+ Other income" value={bs.running.otherIncome} indent muted />
                <Line label="− Expenses" value={bs.running.expenses} indent muted />
              </section>
              {bs.cashCheck ? (
                <div className={`fin-bs-check ${Math.abs(bs.cashCheck.difference) < 1 ? "ok" : "warn"}`}>
                  Cash check: calculated {inr(bs.cashCheck.calculated)}, actual {inr(bs.cashCheck.actual)}
                  {Math.abs(bs.cashCheck.difference) < 1
                    ? " ✓ matches"
                    : ` → difference ${inr(bs.cashCheck.difference)}. Some income or expense may be missing.`}
                </div>
              ) : (
                <p className="muted m-0 text-xs">Enter your actual cash + bank balance on the left to check it against this.</p>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
