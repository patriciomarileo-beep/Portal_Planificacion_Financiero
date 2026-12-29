export type BudgetPeriod =
  | "2024"
  | "2025"
  | "2026_P"
  | "2026";

export type BudgetOrigin =
  | "REAL"
  | "PRESUPUESTO"
  | "FORECAST";

export type BudgetView =
  | "TOTAL"
  | "B&L"
  | "ECOM"
  | "MKP"
  | "WH";

export type BudgetRow = {
  periodo: BudgetPeriod;
  origen: BudgetOrigin;
  mes: number;
  marca: string;
  negocio: string;
  cadena: string;
  clase: string;

  venta_neta: number;
  venta_costo: number;
  royalty: number;
  margen_comercial: number;
  margen_contabilidad: number;

  fecha_ejecucion: string;
};

export type BudgetPayload = {
  rows: BudgetRow[];
  source: string;
  refreshedAt: string | null;
  unit: "CLP";
  error?: string;
};

export type BudgetMetric =
  | "venta_neta"
  | "venta_costo"
  | "royalty"
  | "margen_comercial"
  | "margen_contabilidad"
  | "margen_comercial_pct"
  | "margen_contabilidad_pct";

export const budgetBusinesses = {
  "B&L": "BRICK & LIFE",
  ECOM: "ECOMMERCE",
  MKP: "MARKETPLACE",
  WH: "WHOLESALE",
} as const;