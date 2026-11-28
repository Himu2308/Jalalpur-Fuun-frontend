"use client";

import { useEffect, useState } from "react";
import { apiFetch } from "@/lib/api";
import { getAdminToken } from "@/lib/auth";

const EMPTY = {
  title: "",
  code: "",
  description: "",
  type: "percent",
  percentOff: "",
  maxDiscount: "",
  flatOff: "",
  buyQty: "",
  freeQty: "",
  isPublic: true,
  isActive: true,
  usageLimit: "",
  perCustomerLimit: "",
};

const TYPES = [
  ["percent", "% off"],
  ["flat", "₹ off"],
  ["bxgy", "Buy X get Y"],
];

const str = (v) => (v == null ? "" : String(v));
const money = (n) => `₹${Number(n || 0).toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;

export default function AdminOffersPage() {
  const [offers, setOffers] = useState(null);
  const [form, setForm] = useState(EMPTY);
  const [editingId, setEditingId] = useState(null);
  const [error, setError] = useState("");
  const [listError, setListError] = useState("");
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState(null);

  async function load() {
    try {
      const data = await apiFetch("/offers", { token: getAdminToken() });
      setOffers(data.offers);
    } catch (err) {
      setListError(err.message || "Could not load offers");
    }
  }

  useEffect(() => {
    load();
  }, []);

  const set = (patch) => setForm((f) => ({ ...f, ...patch }));

  function startEdit(o) {
    setEditingId(o.id);
    setError("");
    setForm({
      title: o.title,
      code: o.code,
      description: o.description || "",
      type: o.type,
      percentOff: str(o.percentOff),
      maxDiscount: str(o.maxDiscount),
      flatOff: str(o.flatOff),
      buyQty: str(o.buyQty),
      freeQty: str(o.freeQty),
      isPublic: o.isPublic,
      isActive: o.isActive,
      usageLimit: str(o.usageLimit),
      perCustomerLimit: str(o.perCustomerLimit),
    });
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function cancelEdit() {
    setEditingId(null);
    setForm(EMPTY);
    setError("");
  }

  async function submit(e) {
    e.preventDefault();
    setError("");
    setSaving(true);
    try {
      await apiFetch(editingId ? `/offers/${editingId}` : "/offers", {
        method: editingId ? "PATCH" : "POST",
        token: getAdminToken(),
        body: form,
      });
      cancelEdit();
      load();
    } catch (err) {
      setError(err.message || "Could not save offer");
    } finally {
      setSaving(false);
    }
  }

  async function toggleActive(o) {
    setListError("");
    setBusyId(o.id);
    try {
      const data = await apiFetch(`/offers/${o.id}/active`, { method: "PATCH", token: getAdminToken(), body: { isActive: !o.isActive } });
      setOffers((list) => list.map((x) => (x.id === o.id ? { ...x, isActive: data.offer.isActive } : x)));
    } catch (err) {
      setListError(err.message || "Could not update offer");
    } finally {
      setBusyId(null);
    }
  }

  async function remove(o) {
    if (!window.confirm(`Delete offer ${o.code}?`)) return;
    setListError("");
    setBusyId(o.id);
    try {
      await apiFetch(`/offers/${o.id}`, { method: "DELETE", token: getAdminToken() });
      if (editingId === o.id) cancelEdit();
      load();
    } catch (err) {
      setListError(err.message || "Could not delete offer");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="admin-split">
      <form className="card self-start" onSubmit={submit} style={{ display: "flex", flexDirection: "column", gap: 12 }}>
        <h3 style={{ margin: 0 }}>{editingId ? `Edit ${form.code}` : "Create offer"}</h3>

        <div className="field">
          <label className="label" htmlFor="of-title">Title (customers see this)</label>
          <input id="of-title" className="input" maxLength={80} placeholder="e.g. Weekday special: 10% off" value={form.title} onChange={(e) => set({ title: e.target.value })} />
        </div>
        <div className="field">
          <label className="label" htmlFor="of-code">Coupon code</label>
          <input
            id="of-code"
            className="input font-mono tracking-wider uppercase"
            maxLength={20}
            placeholder="e.g. WEEKDAY10"
            value={form.code}
            onChange={(e) => set({ code: e.target.value.toUpperCase().replace(/[^A-Z0-9_-]/g, "") })}
          />
        </div>

        <div className="field">
          <span className="label">Discount type</span>
          <div className="grid grid-cols-3 gap-1.5 rounded-2xl border border-line bg-paper p-1">
            {TYPES.map(([key, label]) => (
              <button key={key} type="button" className={`counter-segment ${form.type === key ? "active" : ""}`} onClick={() => set({ type: key })}>
                {label}
              </button>
            ))}
          </div>
        </div>

        {form.type === "percent" && (
          <div className="grid grid-cols-2 gap-2">
            <div className="field">
              <label className="label" htmlFor="of-pct">Percent off</label>
              <input id="of-pct" className="input" type="number" min="1" max="100" step="0.01" placeholder="10" value={form.percentOff} onChange={(e) => set({ percentOff: e.target.value })} />
            </div>
            <div className="field">
              <label className="label" htmlFor="of-max">Max discount ₹ (optional)</label>
              <input id="of-max" className="input" type="number" min="1" step="0.01" placeholder="no cap" value={form.maxDiscount} onChange={(e) => set({ maxDiscount: e.target.value })} />
            </div>
          </div>
        )}
        {form.type === "flat" && (
          <div className="field">
            <label className="label" htmlFor="of-flat">₹ off the order</label>
            <input id="of-flat" className="input" type="number" min="1" step="0.01" placeholder="100" value={form.flatOff} onChange={(e) => set({ flatOff: e.target.value })} />
          </div>
        )}
        {form.type === "bxgy" && (
          <>
            <div className="grid grid-cols-2 gap-2">
              <div className="field">
                <label className="label" htmlFor="of-buy">Buy (tickets)</label>
                <input id="of-buy" className="input" type="number" min="1" step="1" placeholder="3" value={form.buyQty} onChange={(e) => set({ buyQty: e.target.value })} />
              </div>
              <div className="field">
                <label className="label" htmlFor="of-free">Get free</label>
                <input id="of-free" className="input" type="number" min="1" step="1" placeholder="1" value={form.freeQty} onChange={(e) => set({ freeQty: e.target.value })} />
              </div>
            </div>
            <p className="muted m-0 text-xs">The cheapest tickets in the cart are the free ones. Every {(Number(form.buyQty) || 0) + (Number(form.freeQty) || 0) || "X+Y"} tickets give {form.freeQty || "Y"} free.</p>
          </>
        )}

        <div className="field">
          <label className="label" htmlFor="of-desc">Description (optional)</label>
          <input id="of-desc" className="input" maxLength={200} placeholder="e.g. Valid on all go-kart rides" value={form.description} onChange={(e) => set({ description: e.target.value })} />
        </div>

        <div className="grid grid-cols-2 gap-2">
          <div className="field">
            <label className="label" htmlFor="of-limit">Total uses (optional)</label>
            <input id="of-limit" className="input" type="number" min="1" step="1" placeholder="unlimited" value={form.usageLimit} onChange={(e) => set({ usageLimit: e.target.value })} />
          </div>
          <div className="field">
            <label className="label" htmlFor="of-per">Uses per customer</label>
            <input id="of-per" className="input" type="number" min="1" step="1" placeholder="unlimited" value={form.perCustomerLimit} onChange={(e) => set({ perCustomerLimit: e.target.value })} />
          </div>
        </div>

        <label className="flex cursor-pointer items-start gap-2.5 text-sm">
          <input type="checkbox" className="mt-0.5 h-5 w-5 accent-[var(--color-primary)]" checked={form.isPublic} onChange={(e) => set({ isPublic: e.target.checked })} />
          <span>
            Show at checkout
            <span className="muted block text-xs">Off = hidden code that only works when typed (staff, friends, influencers).</span>
          </span>
        </label>
        <label className="flex cursor-pointer items-center gap-2.5 text-sm">
          <input type="checkbox" className="h-5 w-5 accent-[var(--color-primary)]" checked={form.isActive} onChange={(e) => set({ isActive: e.target.checked })} />
          Active (can be used now)
        </label>

        {error && <p className="error-text m-0">{error}</p>}
        <div className="flex gap-2">
          <button className="btn" type="submit" disabled={saving}>
            {saving ? "Saving…" : editingId ? "Save changes" : "Create offer"}
          </button>
          {editingId && (
            <button className="btn btn-secondary" type="button" onClick={cancelEdit}>
              Cancel
            </button>
          )}
        </div>
      </form>

      <div className="card self-start">
        <h3 style={{ marginTop: 0 }}>Offers{offers ? ` (${offers.length})` : ""}</h3>
        {listError && <p className="error-text">{listError}</p>}
        {!offers && !listError && <p className="muted">Loading…</p>}
        {offers && offers.length === 0 && <p className="muted m-0">No offers yet. Create one on the left.</p>}
        <div className="flex flex-col gap-2.5">
          {offers?.map((o) => (
            <div key={o.id} className={`offer-row ${o.isActive ? "" : "off"} ${editingId === o.id ? "editing" : ""}`}>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-1.5">
                  <code className="offer-code">{o.code}</code>
                  <span className="offer-chip">{o.summary}</span>
                  {!o.isPublic && <span className="offer-chip dark">Hidden</span>}
                  {!o.isActive && <span className="offer-chip grey">Off</span>}
                </div>
                <p className="m-0 mt-1 text-sm font-semibold">{o.title}</p>
                <p className="muted m-0 text-xs">
                  Used {o.usedCount}
                  {o.usageLimit ? ` / ${o.usageLimit}` : ""} time{(o.usageLimit || o.usedCount) === 1 ? "" : "s"} · {money(o.totalDiscount)} given
                  {o.perCustomerLimit ? ` · ${o.perCustomerLimit}× per customer` : ""}
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-1.5">
                <button
                  type="button"
                  role="switch"
                  aria-checked={o.isActive}
                  aria-label={`${o.isActive ? "Switch off" : "Switch on"} ${o.code}`}
                  className={`worker-switch ${o.isActive ? "on" : ""}`}
                  onClick={() => toggleActive(o)}
                  disabled={busyId === o.id}
                >
                  <span />
                </button>
                <button className="btn btn-secondary" style={{ width: "auto", minHeight: 30, padding: "2px 10px", fontSize: "0.75rem" }} onClick={() => startEdit(o)}>
                  Edit
                </button>
                <button className="btn btn-danger" style={{ width: "auto", minHeight: 30, padding: "2px 10px", fontSize: "0.75rem" }} onClick={() => remove(o)} disabled={busyId === o.id}>
                  Delete
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
