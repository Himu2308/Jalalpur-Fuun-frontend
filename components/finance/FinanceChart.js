"use client";

import { useEffect, useRef } from "react";
import Chart from "chart.js/auto";

// Chart colours by role (validated categorical slots 1–3: CVD-safe; orange/aqua are < 3:1 on white,
// so every chart on these pages is paired with a table of the same numbers).
export const SERIES = { revenue: "#257de0", expenses: "#f47230", profit: "#00b894" };
const TEXT = "#66716b";
const GRID = "#ecebe5";

export const inr = (n) => {
  const v = Math.round(Number(n) || 0);
  return `${v < 0 ? "−" : ""}₹${Math.abs(v).toLocaleString("en-IN")}`;
};
export const shortInr = (n) => {
  const a = Math.abs(n);
  const s = n < 0 ? "−" : "";
  if (a >= 1e7) return `${s}₹${(a / 1e7).toFixed(2)} Cr`;
  if (a >= 1e5) return `${s}₹${(a / 1e5).toFixed(2)} L`;
  return `${s}₹${Math.round(a).toLocaleString("en-IN")}`;
};

// Thin wrapper: one canvas, rebuilt when the config changes.
export default function FinanceChart({ config, height = 280, label }) {
  const canvas = useRef(null);
  useEffect(() => {
    Chart.defaults.font.family = "inherit";
    Chart.defaults.color = TEXT;
    const chart = new Chart(canvas.current, {
      ...config,
      options: {
        responsive: true,
        maintainAspectRatio: false,
        interaction: { mode: "index", intersect: false },
        ...config.options,
        plugins: {
          legend: { position: "top", align: "start", labels: { boxWidth: 10, boxHeight: 10, usePointStyle: true, pointStyle: "rectRounded", color: TEXT } },
          tooltip: { callbacks: { label: (c) => `${c.dataset.label}: ${inr(c.parsed.y ?? c.parsed.x)}` } },
          ...config.options?.plugins,
        },
        scales: config.options?.scales,
      },
    });
    return () => chart.destroy();
  }, [config]);

  return (
    <div style={{ position: "relative", height, minWidth: 0 }}>
      <canvas ref={canvas} role="img" aria-label={label} />
    </div>
  );
}

export function moneyAxis({ horizontal = false } = {}) {
  const value = { ticks: { callback: (v) => shortInr(v), color: TEXT }, grid: { color: GRID }, border: { display: false } };
  const category = { grid: { display: false }, ticks: { color: TEXT }, border: { color: GRID } };
  return horizontal ? { x: value, y: category } : { x: category, y: value };
}

// 4px rounded data-end, square at the baseline; 2px gap between neighbouring bars.
export const barStyle = (color) => ({
  backgroundColor: color,
  borderRadius: 4,
  borderSkipped: "start",
  borderColor: "#ffffff",
  borderWidth: 1,
  maxBarThickness: 28,
});
