"use client";

import { useEffect, useMemo, useState } from "react";
import { apiFetch } from "@/lib/api";
import { getAdminToken } from "@/lib/auth";
import { inr } from "@/components/finance/FinanceChart";
import { PAYMENT_MODES, addMonths, dateLabel, isoDate, monthLabel, paymentLabel, thisMonth, todayIST } from "@/lib/finance";

const MAX_BILL_BYTES = 5 * 1024 * 1024;

const emptyExpense = () => ({ date: todayIST(), categoryId: "", gameId: "", description: "", amount: "", paymentMode: "cash", paidTo: "", notes: "" });
const emptyIncome = () => ({ date: todayIST(), gameId: "", description: "", amount: "", paymentMode: "cash", notes: "" });

// Photos are shrunk on the device (max 1600px, JPEG) before upload; PDFs go as they are.
async function fileToUpload(file) {
  const toBase64 = (blob) =>
    new Promise((resolve, reject) => {
      const r = new FileReader();
      r.onload = () => resolve(String(r.result).split(",")[1]);
      r.onerror = () => reject(new Error("Could not read the file"));
      r.readAsDataURL(blob);
    });
  if (file.type === "application/pdf") {
    if (file.size > MAX_BILL_BYTES) throw new Error("The PDF is larger than 5 MB");
    return { contentType: "application/pdf", dataBase64: await toBase64(file) };
  }
  if (!file.type.startsWith("image/")) throw new Error("Choose a photo or a PDF");
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise((resolve, reject) => {
      const i = new window.Image();
      i.onload = () => resolve(i);
      i.onerror = () => reject(new Error("This photo format isn't supported. Try a JPG or PNG."));
      i.src = url;
    });
    const scale = Math.min(1, 1600 / Math.max(img.naturalWidth, img.naturalHeight));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(img.naturalWidth * scale);
    canvas.height = Math.round(img.naturalHeight * scale);
    canvas.getContext("2d").drawImage(img, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.8));
    if (!blob) throw new Error("Could not process the photo");
    if (blob.size > MAX_BILL_BYTES) throw new Error("The photo is too large even after shrinking");
    return { contentType: "image/jpeg", dataBase64: await toBase64(blob) };
  } finally {
    URL.revokeObjectURL(url);
  }
}

export default function ExpensesIncomePage() {
  const token = getAdminToken();
  const [tab, setTab] = useState("expenses");
  const [month, setMonth] = useState(thisMonth());
  const [categories, setCategories] = useState([]);
  const [rides, setRides] = useState([]);
  const [filters, setFilters] = useState({ categoryId: "", gameId: "" });
  const [list, setList] = useState(null);
  const [billPhotos, setBillPhotos] = useState(null);
  const [listError, setListError] = useState("");

  const [form, setForm] = useState(emptyExpense());
  const [editingId, setEditingId] = useState(null);
  const [billFile, setBillFile] = useState(null);
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState("");
  const [busyId, setBusyId] = useState(null);

  const months = useMemo(() => Array.from({ length: 18 }, (_, i) => addMonths(thisMonth(), -i)), []);

  useEffect(() => {
    apiFetch("/finance/categories", { token }).then((d) => setCategories(d.categories)).catch(() => {});
    apiFetch("/games").then((d) => setRides(d.games)).catch(() => {});
  }, [token]);

  async function load() {
    setListError("");
    try {
      if (tab === "expenses") {
        const q = new URLSearchParams({ month });
        if (filters.categoryId) q.set("categoryId", filters.categoryId);
        if (filters.gameId) q.set("gameId", filters.gameId);
        const d = await apiFetch(`/finance/expenses?${q}`, { token });
        setList({ rows: d.expenses, total: d.total });
        setBillPhotos(d.billPhotos);
      } else {
        const d = await apiFetch(`/finance/income?month=${month}`, { token });
        setList({ rows: d.income, total: d.total });
      }
    } catch (err) {
      setListError(err.message || "Could not load entries");
    }
  }

  useEffect(() => {
    setList(null);
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab, month, filters]);

  function switchTab(next) {
    setTab(next);
    cancelEdit();
  }

  function cancelEdit() {
    setEditingId(null);
    setForm(tab === "expenses" ? emptyExpense() : emptyIncome());
    setBillFile(null);
    setFormError("");
  }

  useEffect(() => {
    setForm(tab === "expenses" ? emptyExpense() : emptyIncome());
  }, [tab]);

  function startEdit(row) {
    setEditingId(row.id);
    setFormError("");
    setBillFile(null);
    setForm(
      tab === "expenses"
        ? {
            date: isoDate(row.date),
            categoryId: String(row.categoryId),
            gameId: row.gameId ? String(row.gameId) : "",
            description: row.description,
            amount: String(row.amount),
            paymentMode: row.paymentMode,
            paidTo: row.paidTo || "",
            notes: row.notes || "",
          }
        : {
            date: isoDate(row.date),
            gameId: row.gameId ? String(row.gameId) : "",
            description: row.description,
            amount: String(row.amount),
            paymentMode: row.paymentMode,
            notes: row.notes || "",
          }
    );
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function uploadBill(expenseId, file) {
    const body = await fileToUpload(file);
    await apiFetch(`/finance/expenses/${expenseId}/bill`, { method: "POST", token, body });
  }

  async function submit(e) {
    e.preventDefault();
    setFormError("");
    setNotice("");
    setSaving(true);
    const base = tab === "expenses" ? "/finance/expenses" : "/finance/income";
    try {
      const saved = await apiFetch(editingId ? `${base}/${editingId}` : base, {
        method: editingId ? "PATCH" : "POST",
        token,
        body: form,
      });
      let msg = editingId ? "Saved" : tab === "expenses" ? "Expense added" : "Income added";
      if (tab === "expenses" && billFile) {
        try {
          await uploadBill(saved.expense.id, billFile);
          msg += " with bill";
        } catch (err) {
          msg += `, but the bill didn't upload: ${err.message}`;
        }
      }
      setNotice(msg);
      cancelEdit();
      if (isoDate(form.date).slice(0, 7) !== month) setMonth(form.date.slice(0, 7));
      else load();
    } catch (err) {
      setFormError(err.message || "Could not save");
    } finally {
      setSaving(false);
    }
  }

  async function remove(row) {
    if (!window.confirm(`Delete "${row.description}" (${inr(row.amount)})?${row.hasBill ? " Its bill photo is deleted too." : ""}`)) return;
    setBusyId(row.id);
    try {
      await apiFetch(`${tab === "expenses" ? "/finance/expenses" : "/finance/income"}/${row.id}`, { method: "DELETE", token });
      if (editingId === row.id) cancelEdit();
      load();
    } catch (err) {
      setListError(err.message || "Could not delete");
    } finally {
      setBusyId(null);
    }
  }

  async function viewBill(row) {
    setBusyId(row.id);
    try {
      const d = await apiFetch(`/finance/expenses/${row.id}/bill`, { token });
      window.open(d.url, "_blank", "noopener");
    } catch (err) {
      setListError(err.message || "Could not open the bill");
    } finally {
      setBusyId(null);
    }
  }

  async function attachBill(row, file) {
    if (!file) return;
    setBusyId(row.id);
    setListError("");
    try {
      await uploadBill(row.id, file);
      setNotice(`Bill attached to "${row.description}"`);
      load();
    } catch (err) {
      setListError(err.message || "Could not upload the bill");
    } finally {
      setBusyId(null);
    }
  }

  const set = (patch) => setForm((f) => ({ ...f, ...patch }));
  const activeCategories = categories.filter((c) => c.isActive || String(c.id) === form.categoryId);
  const photosOn = billPhotos?.enabled;

  return (
    <div className="flex flex-col gap-4">
      <div className="grid max-w-md grid-cols-2 gap-1.5 rounded-2xl border border-line bg-surface p-1">
        {[
          ["expenses", "Expenses"],
          ["income", "Other income"],
        ].map(([key, label]) => (
          <button key={key} type="button" className={`counter-segment ${tab === key ? "active" : ""}`} onClick={() => switchTab(key)}>
            {label}
          </button>
        ))}
      </div>

      {notice && <div className="status-banner success">{notice}</div>}

      <div className="admin-split">
        <form className="card self-start" onSubmit={submit} style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          <h3 className="m-0">{editingId ? "Edit entry" : tab === "expenses" ? "Add expense" : "Add other income"}</h3>
          {tab === "income" && <p className="muted m-0 text-xs">Ticket sales are counted automatically. Add only income from outside the app (events, parties, sponsorship…).</p>}

          <div className="grid grid-cols-2 gap-2">
            <div className="field">
              <label className="label" htmlFor="fe-date">Date</label>
              <input id="fe-date" className="input" type="date" max={todayIST()} value={form.date} onChange={(e) => set({ date: e.target.value })} />
            </div>
            <div className="field">
              <label className="label" htmlFor="fe-amount">Amount (₹)</label>
              <input id="fe-amount" className="input" type="number" min="0.01" step="0.01" inputMode="decimal" value={form.amount} onChange={(e) => set({ amount: e.target.value })} />
            </div>
          </div>

          {tab === "expenses" && (
            <div className="field">
              <label className="label" htmlFor="fe-cat">Category</label>
              <select id="fe-cat" className="input" value={form.categoryId} onChange={(e) => set({ categoryId: e.target.value })}>
                <option value="">Choose a category</option>
                {activeCategories.map((c) => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </select>
            </div>
          )}

          <div className="field">
            <label className="label" htmlFor="fe-ride">Ride</label>
            <select id="fe-ride" className="input" value={form.gameId} onChange={(e) => set({ gameId: e.target.value })}>
              <option value="">Common / shared</option>
              {rides.map((g) => (
                <option key={g.id} value={g.id}>{g.name}</option>
              ))}
            </select>
          </div>

          <div className="field">
            <label className="label" htmlFor="fe-desc">Description</label>
            <input id="fe-desc" className="input" maxLength={200} placeholder={tab === "expenses" ? "e.g. Petrol for go-karts (20 litres)" : "e.g. Birthday party booking"} value={form.description} onChange={(e) => set({ description: e.target.value })} />
          </div>

          <div className="field">
            <span className="label">Payment mode</span>
            <div className="grid grid-cols-4 gap-1 rounded-2xl bg-paper p-1">
              {PAYMENT_MODES.map(([key, label]) => (
                <button key={key} type="button" className={`counter-segment ${form.paymentMode === key ? "active" : ""}`} style={{ fontSize: "0.75rem", padding: "6px 2px" }} onClick={() => set({ paymentMode: key })}>
                  {label === "Bank transfer" ? "Bank" : label}
                </button>
              ))}
            </div>
          </div>

          {tab === "expenses" && (
            <div className="field">
              <label className="label" htmlFor="fe-paidto">Paid to (optional)</label>
              <input id="fe-paidto" className="input" maxLength={100} placeholder="e.g. Local petrol pump" value={form.paidTo} onChange={(e) => set({ paidTo: e.target.value })} />
            </div>
          )}
          <div className="field">
            <label className="label" htmlFor="fe-notes">Notes (optional)</label>
            <input id="fe-notes" className="input" maxLength={500} value={form.notes} onChange={(e) => set({ notes: e.target.value })} />
          </div>

          {tab === "expenses" && photosOn && (
            <div className="field">
              <label className="label" htmlFor="fe-bill">Bill photo or PDF (optional{editingId ? ", replaces the current one" : ""})</label>
              <input id="fe-bill" className="input" type="file" accept="image/*,application/pdf" capture="environment" onChange={(e) => setBillFile(e.target.files?.[0] || null)} />
            </div>
          )}

          {formError && <p className="error-text m-0">{formError}</p>}
          <div className="flex gap-2">
            <button className="btn" type="submit" disabled={saving}>{saving ? "Saving…" : editingId ? "Save changes" : "Add"}</button>
            {editingId && <button className="btn btn-secondary" type="button" onClick={cancelEdit}>Cancel</button>}
          </div>
        </form>

        <div className="card self-start">
          <div className="flex flex-wrap items-end gap-2">
            <div className="field">
              <label className="label" htmlFor="fe-month">Month</label>
              <select id="fe-month" className="input" value={month} onChange={(e) => setMonth(e.target.value)}>
                {months.map((m) => <option key={m} value={m}>{monthLabel(m)}</option>)}
              </select>
            </div>
            {tab === "expenses" && (
              <>
                <div className="field">
                  <label className="label" htmlFor="fe-fcat">Category</label>
                  <select id="fe-fcat" className="input" value={filters.categoryId} onChange={(e) => setFilters({ ...filters, categoryId: e.target.value })}>
                    <option value="">All</option>
                    {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                  </select>
                </div>
                <div className="field">
                  <label className="label" htmlFor="fe-fride">Ride</label>
                  <select id="fe-fride" className="input" value={filters.gameId} onChange={(e) => setFilters({ ...filters, gameId: e.target.value })}>
                    <option value="">All</option>
                    <option value="shared">Common / shared</option>
                    {rides.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
                  </select>
                </div>
              </>
            )}
          </div>

          {tab === "expenses" && billPhotos && !billPhotos.enabled && (
            <p className="fin-note">
              Bill photos are off.
              {billPhotos.switchedOn
                ? ` Missing on the server: ${billPhotos.missing.join(", ")}.`
                : " Turn on with BILL_PHOTOS_ENABLED=true plus the R2 keys on the server."}
            </p>
          )}
          {listError && <p className="error-text">{listError}</p>}
          {!list && !listError && <p className="muted">Loading…</p>}
          {list && (
            <>
              <p className="m-0 mt-3 text-sm">
                <b>{inr(list.total)}</b> <span className="muted">{tab === "expenses" ? "spent" : "received"} in {monthLabel(month)} · {list.rows.length} entr{list.rows.length === 1 ? "y" : "ies"}</span>
              </p>
              {list.rows.length === 0 ? (
                <p className="muted">Nothing recorded yet.</p>
              ) : (
                <div className="mt-2 overflow-x-auto">
                  <table>
                    <thead>
                      <tr>
                        <th>Date</th>
                        <th>Entry</th>
                        <th className="text-right">Amount</th>
                        {tab === "expenses" && photosOn && <th>Bill</th>}
                        <th></th>
                      </tr>
                    </thead>
                    <tbody>
                      {list.rows.map((row) => (
                        <tr key={row.id} style={editingId === row.id ? { background: "#fff6ef" } : undefined}>
                          <td className="whitespace-nowrap">{dateLabel(row.date)}</td>
                          <td className="min-w-[180px]">
                            <div className="font-semibold">{row.description}</div>
                            <div className="muted text-xs">
                              {[tab === "expenses" ? row.category : null, row.ride || "Common / shared", paymentLabel(row.paymentMode), row.paidTo].filter(Boolean).join(" · ")}
                            </div>
                          </td>
                          <td className="whitespace-nowrap text-right font-semibold">{inr(row.amount)}</td>
                          {tab === "expenses" && photosOn && (
                            <td className="whitespace-nowrap">
                              {row.hasBill ? (
                                <button type="button" className="rf-quick small" onClick={() => viewBill(row)} disabled={busyId === row.id}>View</button>
                              ) : (
                                <label className="rf-quick small" style={{ display: "inline-block" }}>
                                  + Add
                                  <input type="file" accept="image/*,application/pdf" hidden onChange={(e) => attachBill(row, e.target.files?.[0])} />
                                </label>
                              )}
                            </td>
                          )}
                          <td className="whitespace-nowrap text-right">
                            <button type="button" className="rf-quick small" onClick={() => startEdit(row)}>Edit</button>{" "}
                            <button type="button" className="rf-quick small" style={{ color: "var(--color-danger)" }} onClick={() => remove(row)} disabled={busyId === row.id}>Delete</button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
