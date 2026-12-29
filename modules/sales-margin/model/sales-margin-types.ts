/** Define las estructuras de filas, métricas, períodos y vistas de Venta & Margen. */
export type SalesMarginView = "summary" | "channel" | "chainBrand" | "brand" | "brandChannel" | "brandClass" | "budget";

export type SalesMarginRow = {
  month: number;
  quarter: string;
  business: string;
  chain: string;
  brand: string;
  originalBrand?: string;
  class: string;
  scenario: string;
  sales: number;
  marginAmount: number;
};

export type SalesMarginYearStatus = {
  key: string;
  realOnly: boolean;
  realMonths: number;
};

export type SalesMarginPayload = {
  rows: SalesMarginRow[];
  yearCatalog?: SalesMarginYearStatus[];
  source: string;
  sourceSheet: string;
  refreshedAt: string | null;
  unit: string;
  years?: string[];
  chainYears?: string[];
  chainPeriodKey?: string;
  brandGrouping: {
    label: "OTRAS";
    thresholdMm: number;
    window: string[];
    brands: { name: string; totalSalesMm: number }[];
  };
  chainBrandGrouping?: {
    label: "OTRAS";
    thresholdMm: number;
    window: string[];
    chains: {
      chain: string;
      brands: { name: string; totalSalesMm: number }[];
    }[];
  };
  error?: string;
};
