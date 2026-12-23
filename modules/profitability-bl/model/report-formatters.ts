/** Centraliza el formato numérico y textual compartido por los informes B&L. */
export const money = (value: number) =>
  `${value < 0 ? "-" : ""}$${Math.round(Math.abs(value) / 1000).toLocaleString("es-CL")}`;

export const pct = (value: number, base: number) =>
  base ? (value / base) * 100 : 0;

export const variation = (current: number, prior: number) =>
  prior ? ((current - prior) / Math.abs(prior)) * 100 : null;