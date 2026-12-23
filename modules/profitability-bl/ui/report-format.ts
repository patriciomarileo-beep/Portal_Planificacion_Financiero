/** Reúne utilidades de formato específicas de las tablas y vistas B&L. */
import type { Year } from "../domain/store-analysis";

export const money = (n: number) =>
  `${n < 0 ? "-" : ""}$${Math.round(Math.abs(n) / 1000).toLocaleString("es-CL")}`;

export const pct = (n: number, d: number) => (d ? (n / d) * 100 : 0);

export const variation = (current: number, prior: number) =>
  prior ? ((current - prior) / Math.abs(prior)) * 100 : null;

export const years: Year[] = [2023, 2024, 2025, 2026, 2027];

export const yearLabel = (year: Year) =>
  ({ 2023: "2023R", 2024: "2024R", 2025: "2025R", 2026: "2026E", 2027: "2027P" })[year];
