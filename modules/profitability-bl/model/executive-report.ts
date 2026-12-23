/** Define las métricas y el orden de presentación del resumen ejecutivo B&L. */
import type { Metric } from "../domain/store-analysis";

export type ExecutiveMetricRow = {
  label: string;
  key: keyof Metric;
  percent?: boolean;
};

export type ChainMetric =
  | keyof Metric
  | "marginPct";

export const executiveRows: ExecutiveMetricRow[] = [
  { label: "Ventas", key: "sales" },
  { label: "Margen", key: "margin" },
  {
    label: "Margen / venta",
    key: "margin",
    percent: true,
  },
  { label: "Arriendos", key: "rent" },
  { label: "Remuneraciones", key: "payroll" },
  {
    label: "Costo operacional",
    key: "operatingCost",
  },
  {
    label: "Resultado operacional",
    key: "operatingResult",
  },
  { label: "Utilidad", key: "utility" },
  { label: "EBITDA", key: "ebitda" },
];

export const chainMetricOptions: Array<{
  value: ChainMetric;
  label: string;
}> = [
  { value: "sales", label: "Ventas" },
  { value: "margin", label: "Margen" },
  {
    value: "marginPct",
    label: "Margen / venta",
  },
  { value: "rent", label: "Arriendos" },
  {
    value: "payroll",
    label: "Remuneraciones",
  },
  {
    value: "operatingCost",
    label: "Costo operacional",
  },
  {
    value: "operatingResult",
    label: "Resultado operacional",
  },
  { value: "utility", label: "Utilidad" },
  { value: "ebitda", label: "EBITDA" },
  { value: "fourWalls", label: "Four Walls" },
];

export const chainOrder = [
  "Hush Puppies",
  "D.House",
  "Hush Puppies Kids",
  "Rockford",
  "Columbia",
  "Mountain Hardwear",
  "Merrell",
  "Funsport",
  "Bsoul",
  "Caterpillar",
  "Shoe Express",
  "Azaleia",
  "7Veinte",
  "Vans",
  "LOP",
  "Crocs",
  "Under Armour",
  "Parfois",
  "Billabong",
  "OTROS",
];