"use client";

import { useEffect, useState } from "react";
import { apiFetch } from "@/lib/api";
import { getAdminToken } from "@/lib/auth";

const EMPTY_ACTIVITY = { name: "", pricePerPerson: "", imageUrl: "", status: "live", badge: "", minAge: "", description: "" };

// Shared form → API body. A coming-soon activity can be saved without a price yet.
function activityBody(form) {
  return {
    name: form.name.trim(),
    pricePerPerson: form.pricePerPerson === "" ? 0 : Number(form.pricePerPerson),
    imageUrl: form.imageUrl.trim() || null,
    status: form.status,
    badge: form.badge.trim() || null,
    minAge: form.minAge.trim() || null,
    description: form.description.trim() || null,
  };
}

function activityError(form) {
  const price = form.pricePerPerson === "" ? 0 : Number(form.pricePerPerson);
  if (!form.name.trim()) return "Name is required";
  if (!Number.isFinite(price) || price < 0) return "Price must be a number";
  if (form.status === "live" && price <= 0) return "A live activity needs a price per person (or set it to Coming soon)";
  return "";
}

// Status + the details shown on the public home page's ride cards.
function HomePageFields({ form, setForm, idPrefix }) {
  return (
    <>
      <div className="field">
        <label className="label" htmlFor={`${idPrefix}-status`}>Status</label>
        <select id={`${idPrefix}-status`} className="input" value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
          <option value="live">Live: customers can book</option>
          <option value="coming_soon">Coming soon: shown, not bookable</option>
        </select>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <div className="field">
          <label className="label" htmlFor={`${idPrefix}-badge`}>Badge</label>
          <input id={`${idPrefix}-badge`} className="input" placeholder="e.g. Most loved" maxLength={30} value={form.badge} onChange={(e) => setForm({ ...form, badge: e.target.value })} />
        </div>
        <div className="field">
          <label className="label" htmlFor={`${idPrefix}-age`}>Min. age</label>
          <input id={`${idPrefix}-age`} className="input" placeholder="e.g. 8+" maxLength={10} value={form.minAge} onChange={(e) => setForm({ ...form, minAge: e.target.value })} />
        </div>
      </div>
      <div className="field">
        <label className="label" htmlFor={`${idPrefix}-desc`}>Description (home page)</label>
        <textarea id={`${idPrefix}-desc`} className="input" rows={2} maxLength={300} placeholder="One or two lines about the ride" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
      </div>
    </>
  );
}

export default function AdminActivitiesPage() {
  const [games, setGames] = useState(null);

  const [gameForm, setGameForm] = useState(EMPTY_ACTIVITY);
  const [gameError, setGameError] = useState("");
  const [savingGame, setSavingGame] = useState(false);
  const [deletingGameId, setDeletingGameId] = useState(null);

  const [expandedGameId, setExpandedGameId] = useState(null);
  const [activityForm, setActivityForm] = useState(EMPTY_ACTIVITY);
  const [activityError, setActivityError] = useState("");
  const [savingActivity, setSavingActivity] = useState(false);
  const [variantForm, setVariantForm] = useState({ mode: "single", minutes: "", packageName: "", pricePerPerson: "", weekendPrice: "" });
  const [editingVariantId, setEditingVariantId] = useState(null);
  const [variantError, setVariantError] = useState("");
  const [savingVariant, setSavingVariant] = useState(false);
  const [deletingVariantId, setDeletingVariantId] = useState(null);

  useEffect(() => {
    loadGames().catch((err) => setGameError(err.message || "Could not load activities"));
  }, []);

  async function loadGames() {
    const data = await apiFetch("/games");
    setGames(data.games);
  }

  async function submitGame(e) {
    e.preventDefault();
    setGameError("");
    const problem = activityError(gameForm);
    if (problem) {
      setGameError(problem);
      return;
    }
    setSavingGame(true);
    try {
      await apiFetch("/games", {
        method: "POST",
        token: getAdminToken(),
        body: activityBody(gameForm),
      });
      setGameForm(EMPTY_ACTIVITY);
      loadGames();
    } catch (err) {
      setGameError(err.message || "Could not add activity");
    } finally {
      setSavingGame(false);
    }
  }

  async function deleteGame(game) {
    const confirmed = window.confirm(
      `Permanently delete "${game.name}" from the database?\n\nDeletion is allowed only if it has no booking history.`
    );
    if (!confirmed) return;

    setGameError("");
    setDeletingGameId(game.id);
    try {
      await apiFetch(`/games/${game.id}`, {
        method: "DELETE",
        token: getAdminToken(),
      });
      if (expandedGameId === game.id) setExpandedGameId(null);
      await loadGames();
    } catch (err) {
      setGameError(err.message || "Could not remove activity");
    } finally {
      setDeletingGameId(null);
    }
  }

  function toggleExpand(game) {
    const opening = expandedGameId !== game.id;
    setExpandedGameId(opening ? game.id : null);
    if (opening) {
      setActivityForm({
        name: game.name,
        pricePerPerson: Number(game.price_per_person) > 0 ? String(game.price_per_person) : "",
        imageUrl: game.image_url || "",
        status: game.status || "live",
        badge: game.badge || "",
        minAge: game.min_age || "",
        description: game.description || "",
      });
    }
    setActivityError("");
    setVariantForm({ mode: "single", minutes: "", packageName: "", pricePerPerson: "", weekendPrice: "" });
    setEditingVariantId(null);
    setVariantError("");
  }

  async function saveActivity(e, game) {
    e.preventDefault();
    setActivityError("");
    const problem = activityError(activityForm);
    if (problem) {
      setActivityError(problem);
      return;
    }

    setSavingActivity(true);
    try {
      await apiFetch(`/games/${game.id}`, {
        method: "PATCH",
        token: getAdminToken(),
        body: activityBody(activityForm),
      });
      await loadGames();
    } catch (err) {
      setActivityError(err.message || "Could not update activity");
    } finally {
      setSavingActivity(false);
    }
  }

  function startEditVariant(v) {
    setEditingVariantId(v.id);
    setVariantError("");
    setVariantForm({
      mode: v.mode,
      minutes: String(v.minutes),
      packageName: v.packageName || "",
      pricePerPerson: String(v.weekdayPrice),
      weekendPrice: v.weekendPrice == null ? "" : String(v.weekendPrice),
    });
  }

  function cancelEditVariant() {
    setEditingVariantId(null);
    setVariantError("");
    setVariantForm({ mode: "single", minutes: "", packageName: "", pricePerPerson: "", weekendPrice: "" });
  }

  // Adds a new tier, or saves the one being edited.
  async function submitVariant(e, game) {
    e.preventDefault();
    setVariantError("");
    const minutes = Number(variantForm.minutes);
    const price = Number(variantForm.pricePerPerson);
    const weekend = variantForm.weekendPrice === "" ? null : Number(variantForm.weekendPrice);
    if (!variantForm.mode || !Number.isInteger(minutes) || minutes <= 0 || !Number.isFinite(price) || price <= 0) {
      setVariantError("Mode, ride time in whole minutes, and a positive weekday price are required");
      return;
    }
    if (weekend !== null && (!Number.isFinite(weekend) || weekend <= 0)) {
      setVariantError("Weekend price must be a positive number, or leave it empty to use the weekday price");
      return;
    }
    setSavingVariant(true);
    try {
      await apiFetch(editingVariantId ? `/games/${game.id}/variants/${editingVariantId}` : `/games/${game.id}/variants`, {
        method: editingVariantId ? "PATCH" : "POST",
        token: getAdminToken(),
        body: {
          mode: variantForm.mode,
          minutes,
          packageName: variantForm.packageName.trim() || null,
          pricePerPerson: price,
          weekendPrice: weekend,
        },
      });
      cancelEditVariant();
      loadGames();
    } catch (err) {
      setVariantError(err.message || "Could not save pricing tier");
    } finally {
      setSavingVariant(false);
    }
  }

  async function deleteVariant(game, variantId) {
    setDeletingVariantId(variantId);
    try {
      await apiFetch(`/games/${game.id}/variants/${variantId}`, {
        method: "DELETE",
        token: getAdminToken(),
      });
      loadGames();
    } catch (err) {
      setVariantError(err.message || "Could not remove variant");
    } finally {
      setDeletingVariantId(null);
    }
  }

  return (
    <div className="admin-split">
      <div className="card self-start">
        <h3 style={{ marginTop: 0 }}>Add activity</h3>
        <form onSubmit={submitGame} style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          <div className="field">
            <label className="label">Name</label>
            <input
              className="input"
              placeholder="e.g. Bungee Jumping"
              value={gameForm.name}
              onChange={(e) => setGameForm({ ...gameForm, name: e.target.value })}
            />
          </div>
          <div className="field">
            <label className="label">Price per person (INR)</label>
            <input
              className="input"
              type="number"
              min="0"
              step="0.01"
              value={gameForm.pricePerPerson}
              onChange={(e) => setGameForm({ ...gameForm, pricePerPerson: e.target.value })}
            />
          </div>
          <div className="field">
            <label className="label">Image URL</label>
            <input
              className="input"
              placeholder="https://..."
              value={gameForm.imageUrl}
              onChange={(e) => setGameForm({ ...gameForm, imageUrl: e.target.value })}
            />
          </div>
          <HomePageFields form={gameForm} setForm={setGameForm} idPrefix="new-activity" />
          {gameError && <p className="error-text">{gameError}</p>}
          <button className="btn" type="submit" disabled={savingGame}>
            {savingGame ? "Saving..." : "Add activity"}
          </button>
        </form>
      </div>

      <div className="card self-start">
        <h3 style={{ marginTop: 0 }}>All activities{games ? ` (${games.length})` : ""}</h3>
        {!games && <p className="muted">Loading...</p>}
        {games && games.length === 0 && <p className="muted">No activities yet.</p>}

        {games && games.length > 0 && (
          <div className="flex flex-col gap-2.5">
            {games.map((g) => (
              <div className="card" key={g.key} style={{ padding: 10 }}>
                <div className="game-card">
                  <div className="info" style={{ display: "flex", alignItems: "center", gap: 10 }}>
                    {g.image_url && (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={g.image_url}
                        alt={g.name}
                        style={{ width: 44, height: 44, borderRadius: 6, objectFit: "cover" }}
                      />
                    )}
                    <div>
                      <h3 style={{ fontSize: "0.95rem" }}>
                        {g.name}
                        {g.status === "coming_soon" && <span className="activity-soon">Coming soon</span>}
                      </h3>
                      <p className="muted" style={{ margin: 0 }}>
                        {g.variants.length > 0
                          ? `${g.variants.length} pricing tier${g.variants.length > 1 ? "s" : ""}`
                          : Number(g.price_per_person) > 0
                            ? `₹${Number(g.price_per_person).toFixed(0)} / person`
                            : "No price yet"}
                      </p>
                    </div>
                  </div>
                  <div className="flex shrink-0 flex-col gap-1.5 sm:flex-row">
                    <button
                      className="btn btn-secondary"
                      style={{ width: "auto", minHeight: 32, padding: "4px 10px", fontSize: "0.72rem" }}
                      onClick={() => toggleExpand(g)}
                      disabled={deletingGameId === g.id}
                    >
                      {expandedGameId === g.id ? "Close" : "Manage activity"}
                    </button>
                    <button
                      className="flex min-h-8 items-center justify-center gap-1.5 rounded-xl border border-red-200 bg-red-50 px-2.5 text-[0.7rem] font-bold text-red-700 active:bg-red-100 disabled:opacity-50"
                      onClick={() => deleteGame(g)}
                      disabled={deletingGameId === g.id}
                    >
                      <svg aria-hidden="true" width="13" height="13" viewBox="0 0 24 24" fill="none">
                        <path d="M4 7h16M9 7V4h6v3M7 7l1 13h8l1-13M10 11v5M14 11v5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
                      </svg>
                      {deletingGameId === g.id ? "Removing…" : "Delete activity"}
                    </button>
                  </div>
                </div>

                {expandedGameId === g.id && (
                  <div className="mt-3 flex flex-col gap-3 border-t border-line pt-3">
                    <form onSubmit={(e) => saveActivity(e, g)} className="flex flex-col gap-2.5 rounded-2xl bg-paper p-3">
                      <div className="flex items-center justify-between">
                        <strong className="text-sm">Activity details</strong>
                        <span className="text-[0.65rem] text-ink-muted">Key: {g.key}</span>
                      </div>
                      <div className="field">
                        <label className="label" htmlFor={`activity-name-${g.id}`}>Activity name</label>
                        <input
                          id={`activity-name-${g.id}`}
                          className="input"
                          value={activityForm.name}
                          onChange={(e) => setActivityForm({ ...activityForm, name: e.target.value })}
                        />
                      </div>
                      <div className="field">
                        <label className="label" htmlFor={`activity-price-${g.id}`}>Base price per person (INR)</label>
                        <input
                          id={`activity-price-${g.id}`}
                          className="input"
                          type="number"
                          min="0"
                          step="0.01"
                          value={activityForm.pricePerPerson}
                          onChange={(e) => setActivityForm({ ...activityForm, pricePerPerson: e.target.value })}
                        />
                      </div>
                      <div className="field">
                        <label className="label" htmlFor={`activity-image-${g.id}`}>Image URL</label>
                        <input
                          id={`activity-image-${g.id}`}
                          className="input"
                          type="url"
                          placeholder="https://..."
                          value={activityForm.imageUrl}
                          onChange={(e) => setActivityForm({ ...activityForm, imageUrl: e.target.value })}
                        />
                      </div>
                      <HomePageFields form={activityForm} setForm={setActivityForm} idPrefix={`activity-${g.id}`} />
                      {activityError && <p className="error-text">{activityError}</p>}
                      <button className="btn" type="submit" disabled={savingActivity}>
                        {savingActivity ? "Saving changes…" : "Save activity details"}
                      </button>
                    </form>

                    {g.variants.length > 0 && (
                      <div className="overflow-x-auto">
                        <table>
                          <thead>
                            <tr>
                              <th>Mode</th>
                              <th>Time</th>
                              <th>Weekday</th>
                              <th>Weekend</th>
                              <th></th>
                            </tr>
                          </thead>
                          <tbody>
                            {g.variants.map((v) => (
                              <tr key={v.id} style={editingVariantId === v.id ? { background: "#fff6ef" } : undefined}>
                                <td>
                                  <span className="capitalize">{v.mode}</span>
                                  {v.packageName && <div className="muted text-xs">{v.packageName}</div>}
                                </td>
                                <td className="whitespace-nowrap">{v.minutes} min</td>
                                <td className="whitespace-nowrap">
                                  ₹{Number(v.weekdayPrice).toFixed(0)}
                                  <div className="muted text-xs">{v.mode === "double" ? "per kart" : "per person"}</div>
                                </td>
                                <td className="whitespace-nowrap">
                                  {v.weekendPrice == null ? <span className="muted">same</span> : `₹${Number(v.weekendPrice).toFixed(0)}`}
                                </td>
                                <td>
                                  <div className="flex justify-end gap-1.5">
                                    <button
                                      className="btn btn-secondary"
                                      style={{ width: "auto", minHeight: 28, padding: "2px 10px", fontSize: "0.75rem" }}
                                      onClick={() => startEditVariant(v)}
                                      disabled={savingVariant}
                                    >
                                      Edit
                                    </button>
                                    <button
                                      className="btn btn-danger"
                                      style={{ width: "auto", minHeight: 28, padding: "2px 10px", fontSize: "0.75rem" }}
                                      onClick={() => deleteVariant(g, v.id)}
                                      disabled={deletingVariantId === v.id}
                                    >
                                      {deletingVariantId === v.id ? "..." : "Remove"}
                                    </button>
                                  </div>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}

                    <form onSubmit={(e) => submitVariant(e, g)} className="grid grid-cols-2 items-end gap-2 sm:grid-cols-3">
                      <p className="col-span-2 m-0 text-sm font-bold sm:col-span-3">
                        {editingVariantId ? "Edit pricing tier" : "Add pricing tier"}
                      </p>
                      <div className="field">
                        <label className="label">Mode</label>
                        <select
                          className="input"
                          value={variantForm.mode}
                          onChange={(e) => setVariantForm({ ...variantForm, mode: e.target.value })}
                          style={{ minHeight: 40, padding: "6px 8px" }}
                        >
                          <option value="single">Single (per person)</option>
                          <option value="double">Double (per kart)</option>
                        </select>
                      </div>
                      <div className="field">
                        <label className="label">Minutes</label>
                        <input
                          className="input"
                          type="number"
                          min="1"
                          style={{ minHeight: 40, padding: "6px 8px" }}
                          value={variantForm.minutes}
                          onChange={(e) => setVariantForm({ ...variantForm, minutes: e.target.value })}
                        />
                      </div>
                      <div className="field col-span-2 sm:col-span-1">
                        <label className="label">Package name (optional)</label>
                        <input
                          className="input"
                          placeholder="e.g. Quick Ride"
                          maxLength={40}
                          style={{ minHeight: 40, padding: "6px 8px" }}
                          value={variantForm.packageName}
                          onChange={(e) => setVariantForm({ ...variantForm, packageName: e.target.value })}
                        />
                      </div>
                      <div className="field">
                        <label className="label">Weekday ₹ (Mon–Fri)</label>
                        <input
                          className="input"
                          type="number"
                          min="0"
                          step="0.01"
                          style={{ minHeight: 40, padding: "6px 8px" }}
                          value={variantForm.pricePerPerson}
                          onChange={(e) => setVariantForm({ ...variantForm, pricePerPerson: e.target.value })}
                        />
                      </div>
                      <div className="field">
                        <label className="label">Weekend ₹ (Sat–Sun)</label>
                        <input
                          className="input"
                          type="number"
                          min="0"
                          step="0.01"
                          placeholder="same as weekday"
                          style={{ minHeight: 40, padding: "6px 8px" }}
                          value={variantForm.weekendPrice}
                          onChange={(e) => setVariantForm({ ...variantForm, weekendPrice: e.target.value })}
                        />
                      </div>
                      {variantError && <p className="error-text col-span-2 sm:col-span-3">{variantError}</p>}
                      <div className="col-span-2 flex gap-2 sm:col-span-3">
                        <button className="btn" type="submit" style={{ minHeight: 38 }} disabled={savingVariant}>
                          {savingVariant ? "Saving..." : editingVariantId ? "Save changes" : "Add pricing tier"}
                        </button>
                        {editingVariantId && (
                          <button type="button" className="btn btn-secondary" style={{ minHeight: 38 }} onClick={cancelEditVariant}>
                            Cancel
                          </button>
                        )}
                      </div>
                    </form>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
