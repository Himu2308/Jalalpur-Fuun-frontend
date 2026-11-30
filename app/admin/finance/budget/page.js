"use client";

import { useEffect, useState } from "react";
import { apiFetch } from "@/lib/api";
import { getAdminToken } from "@/lib/auth";
import { inr } from "@/components/finance/FinanceChart";

const toRow = (c) => ({ ...c, budgetValue: String(c.budgetValue), dirty: false });

export default function BudgetPage() {
  const token = getAdminToken();
  const [rows, setRows] = useState(null);
  const [target, setTarget] = useState("");
  const [savedTarget, setSavedTarget] = useState(0);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [saving, setSaving] = useState(false);
  const [newCat, setNewCat] = useState({ name: "", budgetBasis: "fixed", budgetValue: "" });

  async function load() {
    try {
      const d = await apiFetch("/finance/categories", { token });
      setRows(d.categories.map(toRow));
      setTarget(String(d.settings.revenueTarget || ""));
      setSavedTarget(d.settings.revenueTarget || 0);
    } catch (err) {
      setError(err.message || "Could not load the budget");
    }
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const update = (id, patch) => setRows((list) => list.map((r) => (r.id === id ? { ...r, ...patch, dirty: true } : r)));
  const targetNum = Number(target) || 0;
  const monthlyBudget = (r) => (r.budgetBasis === "percent" ? ((Number(r.budgetValue) || 0) / 100) * targetNum : Number(r.budgetValue) || 0);
  const totalBudget = (rows || []).filter((r) => r.isActive).reduce((s, r) => s + monthlyBudget(r), 0);
  const dirty = (rows || []).some((r) => r.dirty) || targetNum !== savedTarget;

  async function saveAll() {
    setError("");
    setNotice("");
    setSaving(true);
    try {
      if (targetNum !== savedTarget) await apiFetch("/finance/settings", { method: "PUT", token, body: { revenueTarget: target || 0 } });
      for (const r of rows.filter((x) => x.dirty)) {
        await apiFetch(`/finance/categories/${r.id}`, {
          method: "PATCH",
          token,
          body: { name: r.name, budgetBasis: r.budgetBasis, budgetValue: r.budgetValue || 0, isActive: r.isActive },
        });
      }
      setNotice("Budget saved");
      await load();
    } catch (err) {
      setError(err.message || "Could not save");
    } finally {
      setSaving(false);
    }
  }

  async function addCategory(e) {
    e.preventDefault();
    setError("");
    try {
      await apiFetch("/finance/categories", { method: "POST", token, body: { ...newCat, budgetValue: newCat.budgetValue || 0 } });
      setNewCat({ name: "", budgetBasis: "fixed", budgetValue: "" });
      setNotice("Category added");
      load();
    } catch (err) {
      setError(err.message || "Could not add the category");
    }
  }

  async function removeCategory(r) {
    if (!window.confirm(`Delete category "${r.name}"?`)) return;
    try {
      await apiFetch(`/finance/categories/${r.id}`, { method: "DELETE", token });
      load();
    } catch (err) {
      setError(err.message || "Could not delete");
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="card flex flex-wrap items-end justify-between gap-4">
        <div className="field max-w-xs flex-1">
          <label className="label" htmlFor="bg-target">Monthly revenue target (₹)</label>
          <input id="bg-target" className="input" type="number" min="0" step="1" placeholder="e.g. 400000" value={target} onChange={(e) => setTarget(e.target.value)} />
          <span className="muted text-xs">Categories set as “% of revenue” use this target.</span>
        </div>
        <div className="text-right">
          <p className="muted m-0 text-xs font-semibold">TOTAL MONTHLY EXPENSE BUDGET</p>
          <p className="m-0 text-2xl font-bold">{inr(totalBudget)}</p>
          {targetNum > 0 && <p className="muted m-0 text-xs">{((totalBudget / targetNum) * 100).toFixed(0)}% of the revenue target</p>}
        </div>
      </div>

      {notice && <div className="status-banner success">{notice}</div>}
      {error && <p className="error-text">{error}</p>}

      <div className="card">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="m-0">Expense budget by category</h3>
          <button className="btn w-auto px-5" style={{ minHeight: 40 }} onClick={saveAll} disabled={!dirty || saving}>
            {saving ? "Saving…" : dirty ? "Save changes" : "Saved"}
          </button>
        </div>
        <p className="muted mt-1 text-xs">The same budget applies every month. Switch a category off to hide it from new expenses (its history stays).</p>
        {!rows && !error && <p className="muted">Loading…</p>}
        {rows && (
          <div className="overflow-x-auto">
            <table>
              <thead>
                <tr><th>Category</th><th>Basis</th><th>Amount</th><th className="text-right">Per month</th><th>On</th><th></th></tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.id} style={r.dirty ? { background: "#fff6ef" } : undefined}>
                    <td className="min-w-[200px]">
                      <input className="input" style={{ minHeight: 38, padding: "6px 10px" }} value={r.name} onChange={(e) => update(r.id, { name: e.target.value })} aria-label="Category name" />
                    </td>
                    <td>
                      <select className="input" style={{ minHeight: 38, padding: "6px 8px" }} value={r.budgetBasis} onChange={(e) => update(r.id, { budgetBasis: e.target.value })} aria-label={`${r.name} budget basis`}>
                        <option value="fixed">Fixed ₹</option>
                        <option value="percent">% of revenue</option>
                      </select>
                    </td>
                    <td>
                      <div className="flex items-center gap-1">
                        <input className="input w-28" style={{ minHeight: 38, padding: "6px 10px" }} type="number" min="0" step="0.01" max={r.budgetBasis === "percent" ? 100 : undefined} value={r.budgetValue} onChange={(e) => update(r.id, { budgetValue: e.target.value })} aria-label={`${r.name} budget`} />
                        <span className="muted text-sm">{r.budgetBasis === "percent" ? "%" : "₹"}</span>
                      </div>
                    </td>
                    <td className="whitespace-nowrap text-right font-semibold">{inr(monthlyBudget(r))}</td>
                    <td>
                      <button type="button" role="switch" aria-checked={r.isActive} aria-label={`${r.name} active`} className={`worker-switch ${r.isActive ? "on" : ""}`} onClick={() => update(r.id, { isActive: !r.isActive })}>
                        <span />
                      </button>
                    </td>
                    <td>
                      {r.usedCount === 0 && (
                        <button type="button" className="rf-quick small" style={{ color: "var(--color-danger)" }} onClick={() => removeCategory(r)}>Delete</button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <form className="card flex flex-wrap items-end gap-2" onSubmit={addCategory}>
        <div className="field min-w-[200px] flex-1">
          <label className="label" htmlFor="bg-new">New category</label>
          <input id="bg-new" className="input" maxLength={60} placeholder="e.g. Food for staff" value={newCat.name} onChange={(e) => setNewCat({ ...newCat, name: e.target.value })} />
        </div>
        <div className="field">
          <label className="label" htmlFor="bg-new-basis">Basis</label>
          <select id="bg-new-basis" className="input" value={newCat.budgetBasis} onChange={(e) => setNewCat({ ...newCat, budgetBasis: e.target.value })}>
            <option value="fixed">Fixed ₹</option>
            <option value="percent">% of revenue</option>
          </select>
        </div>
        <div className="field w-32">
          <label className="label" htmlFor="bg-new-val">Budget</label>
          <input id="bg-new-val" className="input" type="number" min="0" step="0.01" value={newCat.budgetValue} onChange={(e) => setNewCat({ ...newCat, budgetValue: e.target.value })} />
        </div>
        <button className="btn w-auto px-5" style={{ minHeight: 48 }} type="submit" disabled={!newCat.name.trim()}>Add category</button>
      </form>
    </div>
  );
}
