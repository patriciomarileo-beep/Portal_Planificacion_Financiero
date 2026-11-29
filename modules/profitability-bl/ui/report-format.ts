export const money = (n: number) =>
  `${n < 0 ? "-" : ""}$${Math.round(Math.abs(n) / 1000).toLocaleString("es-CL")}`;

export const pct = (n: number, d: number) => (d ? (n / d) * 100 : 0);

export const variation = (current: number, prior: number) =>
  prior ? ((current - prior) / Math.abs(prior)) * 100 : null;