import type {
  BudgetMetric,
  BudgetPeriod,
  BudgetRow,
} from "./budget-types";

export const budgetMonths = [
  "Enero",
  "Febrero",
  "Marzo",
  "Abril",
  "Mayo",
  "Junio",
  "Julio",
  "Agosto",
  "Septiembre",
  "Octubre",
  "Noviembre",
  "Diciembre",
] as const;

export const budgetMetricLabels: Record<
  BudgetMetric,
  string
> = {
  venta_neta: "Venta neta",
  venta_costo: "Costo de venta",
  margen_comercial: "Margen comercial",
  royalty: "Royalty",
  margen_contabilidad: "Margen contable",
  margen_comercial_pct: "% Margen comercial",
  margen_contabilidad_pct: "% Margen contable",
};

export const budgetPeriodLabels = [
  "2024",
  "2025",
  "%25/24",
  "2026_P",
  "%26P/25",
  "2026",
  "%26/26P",
  "%26/25",
] as const;

export const budgetPercentageRows = new Set([
  2, 4, 6, 7,
]);

export const budgetBusinessOrder = [
  "BRICK & LIFE",
  "ECOMMERCE",
  "MARKETPLACE",
  "WHOLESALE",
] as const;

export function safeDivide(
  numerator: number,
  denominator: number,
): number {
  return denominator === 0
    ? 0
    : numerator / denominator;
}

export function variation(
  current: number,
  previous: number,
): number {
  return previous === 0
    ? 0
    : current / previous - 1;
}

export function calculateBudgetMetric(
  rows: BudgetRow[],
  metric: BudgetMetric,
): number {
  const sales = rows.reduce(
    (sum, row) => sum + row.venta_neta,
    0,
  );

  if (metric === "margen_comercial_pct") {
    const margin = rows.reduce(
      (sum, row) => sum + row.margen_comercial,
      0,
    );

    return safeDivide(margin, sales);
  }

  if (metric === "margen_contabilidad_pct") {
    const margin = rows.reduce(
      (sum, row) => sum + row.margen_contabilidad,
      0,
    );

    return safeDivide(margin, sales);
  }

  return rows.reduce(
    (sum, row) => sum + row[metric],
    0,
  );
}

export function buildBudgetComparison(
  rows: BudgetRow[],
  metric: BudgetMetric,
  column: number | "annual" | "H1" | "H2",
): number[] {
  const matchesColumn = (row: BudgetRow) => {
    if (column === "annual") return true;
    if (column === "H1") return row.mes >= 1 && row.mes <= 6;
    if (column === "H2") return row.mes >= 7 && row.mes <= 12;
    return row.mes === column;
  };

  const valueFor = (period: BudgetPeriod) =>
    calculateBudgetMetric(
      rows.filter(
        (row) =>
          row.periodo === period &&
          matchesColumn(row),
      ),
      metric,
    );

  const real2024 = valueFor("2024");
  const real2025 = valueFor("2025");
  const budget2026 = valueFor("2026_P");
  const estimate2026 = valueFor("2026");

  return [
    real2024,
    real2025,
    variation(real2025, real2024),
    budget2026,
    variation(budget2026, real2025),
    estimate2026,
    variation(estimate2026, budget2026),
    variation(estimate2026, real2025),
  ];
}
