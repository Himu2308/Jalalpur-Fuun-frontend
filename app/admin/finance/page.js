"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { apiFetch } from "@/lib/api";
import { getAdminToken } from "@/lib/auth";
import FinanceChart, { SERIES, barStyle, inr, moneyAxis, shortInr } from "@/components/finance/FinanceChart";
import { addMonths, dateLabel, monthLabel, thisMonth } from "@/lib/finance";

const STATUS = {
  over: { label: "Over budget", icon: "▲", cls: "bad" },
  near: { label: "Almost used", icon: "!", cls: "warn" },
  ok: { label: "Within budget", icon: "✓", cls: "ok" },
  unbudgeted: { label: "No budget set", icon: "?", cls: "warn" },
  none: { label: "No budget", icon: "–", cls: "muted" },
};

function Delta({ cur, prev, goodWhenUp }) {
  if (!prev) return <span className="fin-delta flat">No earlier month to compare</span>;
  const pct = ((cur - prev) / Math.abs(prev)) * 100;
  const good = goodWhenUp ? pct >= 0 : pct <= 0;
  const cls = Math.abs(pct) < 0.5 ? "flat" : good ? "up" : "down";
  return <span className={`fin-delta ${cls}`}>{pct >= 0 ? "▲" : "▼"} {Math.abs(pct).toFixed(1)}% vs last month</span>;
}

export default function FinanceDashboardPage() {
  const [month, setMonth] = useState(thisMonth());
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [showTable, setShowTable] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setError("");
    apiFetch(`/finance/summary?month=${month}`, { token: getAdminToken() })
      .then((d) => !cancelled && setData(d))
      .catch((e) => !cancelled && setError(e.message || "Could not load finance data"));
    return () => {
      cancelled = true;
    };
  }, [month]);

  const months = useMemo(() => Array.from({ length: 18 }, (_, i) => addMonths(thisMonth(), -i)), []);

  const trendConfig = useMemo(() => {
    if (!data) return null;
    return {
      type: "bar",
      data: {
        labels: data.trend.map((t) => monthLabel(t.month, "short")),
        datasets: [
          { label: "Revenue", data: data.trend.map((t) => t.revenue), ...barStyle(SERIES.revenue), order: 2 },
          { label: "Expenses", data: data.trend.map((t) => t.expenses), ...barStyle(SERIES.expenses), order: 3 },
          {
            type: "line",
            label: "Profit",
            data: data.trend.map((t) => t.profit),
            borderColor: SERIES.profit,
            backgroundColor: SERIES.profit,
            borderWidth: 2,
            pointRadius: 4,
            pointHoverRadius: 6,
            pointBorderColor: "#ffffff",
            pointBorderWidth: 2,
            tension: 0.3,
            order: 1,
          },
        ],
      },
      options: { scales: moneyAxis() },
    };
  }, [data]);

  const spendConfig = useMemo(() => {
    if (!data) return null;
    const rows = data.categories.filter((c) => c.actual > 0).sort((a, b) => b.actual - a.actual);
    return {
      type: "bar",
      data: {
        labels: rows.map((c) => c.name),
        datasets: [{ label: "Spent", data: rows.map((c) => c.actual), ...barStyle(SERIES.expenses), maxBarThickness: 18 }],
      },
      options: { indexAxis: "y", scales: moneyAxis({ horizontal: true }), plugins: { legend: { display: false } } },
    };
  }, [data]);

  const rideConfig = useMemo(() => {
    if (!data) return null;
    return {
      type: "bar",
      data: {
        labels: data.rides.map((r) => r.name),
        datasets: [
          { label: "Revenue", data: data.rides.map((r) => r.revenue), ...barStyle(SERIES.revenue) },
          { label: "Direct costs", data: data.rides.map((r) => r.directCosts), ...barStyle(SERIES.expenses) },
        ],
      },
      options: { scales: moneyAxis() },
    };
  }, [data]);

  const spendRows = data ? data.categories.filter((c) => c.actual > 0).length : 0;
  const k = data?.kpis;
  const targetPct = k && k.revenueTarget ? Math.round((k.revenue / k.revenueTarget) * 100) : null;

  return (
    <div className="flex flex-col gap-4">
      <div className="card flex flex-wrap items-end justify-between gap-3">
        <div className="field">
          <label className="label" htmlFor="fin-month">Month</label>
          <select id="fin-month" className="input" value={month} onChange={(e) => setMonth(e.target.value)}>
            {months.map((m) => (
              <option key={m} value={m}>{monthLabel(m)}</option>
            ))}
          </select>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href="/admin/finance/expenses" className="btn w-auto px-4 no-underline" style={{ minHeight: 44 }}>+ Add expense</Link>
          <Link href="/admin/finance/budget" className="btn btn-secondary w-auto px-4 no-underline" style={{ minHeight: 44 }}>Budget</Link>
        </div>
      </div>

      {error && <p className="error-text">{error}</p>}
      {!data && !error && <p className="muted">Loading…</p>}

      {data && (
        <>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <div className="card fin-kpi">
              <small>Revenue</small>
              <b>{shortInr(k.revenue)}</b>
              <Delta cur={k.revenue} prev={k.prev.revenue} goodWhenUp />
              <span className="fin-sub">Tickets {shortInr(k.ticketRevenue)}{k.refunds ? ` − refunds ${shortInr(k.refunds)}` : ""}{k.otherIncome ? ` + other ${shortInr(k.otherIncome)}` : ""}</span>
            </div>
            <div className="card fin-kpi">
              <small>Expenses</small>
              <b>{shortInr(k.expenses)}</b>
              <Delta cur={k.expenses} prev={k.prev.expenses} goodWhenUp={false} />
              {k.expenseBudget > 0 && <span className="fin-sub">Budget {shortInr(k.expenseBudget)}</span>}
            </div>
            <div className="card fin-kpi">
              <small>Profit</small>
              <b className={k.profit < 0 ? "text-danger" : ""} style={k.profit >= 0 ? { color: "var(--color-success)" } : undefined}>{shortInr(k.profit)}</b>
              <Delta cur={k.profit} prev={k.prev.profit} goodWhenUp />
            </div>
            <div className="card fin-kpi">
              <small>Profit margin</small>
              <b>{k.margin.toFixed(1)}%</b>
              <span className="fin-sub">
                {k.revenueTarget ? `Target ${shortInr(k.revenueTarget)} · ${targetPct}% reached` : <Link href="/admin/finance/budget">Set a revenue target</Link>}
              </span>
            </div>
          </div>

          <div className="grid gap-4 xl:grid-cols-[1.4fr_1fr]">
            <div className="card">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="m-0">Revenue, expenses and profit</h3>
                <button type="button" className="rf-quick small" onClick={() => setShowTable((v) => !v)}>{showTable ? "Hide table" : "Show table"}</button>
              </div>
              <p className="muted m-0 mb-3 text-xs">Last 6 months up to {monthLabel(month)}</p>
              <FinanceChart config={trendConfig} label="Revenue, expenses and profit over the last six months" />
              {showTable && (
                <div className="mt-3 overflow-x-auto">
                  <table>
                    <thead><tr><th>Month</th><th>Revenue</th><th>Expenses</th><th>Profit</th></tr></thead>
                    <tbody>
                      {data.trend.map((t) => (
                        <tr key={t.month}><td>{monthLabel(t.month, "short")}</td><td>{inr(t.revenue)}</td><td>{inr(t.expenses)}</td><td>{inr(t.profit)}</td></tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            <div className="card">
              <h3 className="m-0">Where the money goes</h3>
              <p className="muted m-0 mb-3 text-xs">Expenses by category, {monthLabel(month)}</p>
              {spendRows === 0 ? (
                <p className="muted">No expenses this month.</p>
              ) : (
                <FinanceChart config={spendConfig} height={Math.max(160, spendRows * 34)} label="Expenses by category" />
              )}
            </div>
          </div>

          <div className="grid gap-4 xl:grid-cols-[1fr_1.4fr]">
            <div className="card">
              <h3 className="m-0">By ride</h3>
              <p className="muted m-0 mb-3 text-xs">Revenue and direct costs, {monthLabel(month)}. Shared costs ({inr(data.sharedCosts)}) are not split per ride.</p>
              <FinanceChart config={rideConfig} height={240} label="Revenue and direct costs by ride" />
              <div className="mt-3 overflow-x-auto">
                <table>
                  <thead><tr><th>Ride</th><th>Revenue</th><th>Direct costs</th><th>Profit</th></tr></thead>
                  <tbody>
                    {data.rides.map((r) => (
                      <tr key={r.gameId}><td>{r.name}</td><td>{inr(r.revenue)}</td><td>{inr(r.directCosts)}</td><td>{inr(r.profit)}</td></tr>
                    ))}
                    <tr><td className="muted">Shared</td><td>{inr(data.sharedIncome)}</td><td>{inr(data.sharedCosts)}</td><td>{inr(data.sharedIncome - data.sharedCosts)}</td></tr>
                  </tbody>
                </table>
              </div>
            </div>

            <div className="card">
              <div className="flex items-center justify-between gap-2">
                <h3 className="m-0">Budget vs actual</h3>
                <Link href="/admin/finance/budget" className="text-sm font-bold text-primary">Edit budget →</Link>
              </div>
              <p className="muted m-0 mb-3 text-xs">{monthLabel(month)}</p>
              <div className="flex flex-col gap-2.5">
                {data.categories.map((c) => {
                  const st = STATUS[c.status];
                  const pct = c.budget > 0 ? Math.min(100, (c.actual / c.budget) * 100) : c.actual > 0 ? 100 : 0;
                  return (
                    <div key={c.id} className="fin-budget-row">
                      <div className="flex items-baseline justify-between gap-2">
                        <span className="text-sm font-semibold">{c.name}</span>
                        <span className="text-xs">
                          <b>{inr(c.actual)}</b>
                          <span className="muted"> / {c.budget > 0 ? inr(c.budget) : "—"}</span>
                        </span>
                      </div>
                      <div className="fin-bar"><i className={st.cls} style={{ width: `${pct}%` }} /></div>
                      <span className={`fin-status ${st.cls}`}>
                        {st.icon} {st.label}
                        {c.budget > 0 && ` · ${c.remaining >= 0 ? `${inr(c.remaining)} left` : `${inr(-c.remaining)} over`}`}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="card">
            <div className="flex items-center justify-between gap-2">
              <h3 className="m-0">Recent entries</h3>
              <Link href="/admin/finance/expenses" className="text-sm font-bold text-primary">All entries →</Link>
            </div>
            {data.recent.length === 0 ? (
              <p className="muted mb-0">Nothing recorded in {monthLabel(month)} yet.</p>
            ) : (
              <div className="mt-2 overflow-x-auto">
                <table>
                  <thead><tr><th>Date</th><th>Entry</th><th>Category / ride</th><th className="text-right">Amount</th></tr></thead>
                  <tbody>
                    {data.recent.map((r) => (
                      <tr key={`${r.type}-${r.id}`}>
                        <td className="whitespace-nowrap">{dateLabel(r.date)}</td>
                        <td>{r.description}{r.hasBill && <span className="muted text-xs"> · bill</span>}</td>
                        <td className="text-xs">{r.type === "income" ? "Other income" : r.category}{r.ride ? ` · ${r.ride}` : ""}</td>
                        <td className="whitespace-nowrap text-right font-semibold" style={{ color: r.type === "income" ? "var(--color-success)" : undefined }}>
                          {r.type === "income" ? "+" : "−"}{inr(r.amount)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
