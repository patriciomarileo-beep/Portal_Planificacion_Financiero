/** Calcula los cuadrantes y alertas Four Walls a partir de las métricas por tienda. */
import type {
  StoreRow,
  Year,
} from "../domain/store-analysis";

export type FwBand =
  | "negative"
  | "low"
  | "high"
  | null;

export type ProfitMetric =
  | "fourWalls"
  | "utility";

export const fwBandOf = (
  store: StoreRow,
  year: Year,
  metric: ProfitMetric,
): FwBand => {
  if (store.annual[year].sales === 0) {
    return null;
  }

  const value =
    metric === "utility"
      ? store.annual[year].utility
      : (store.annual[year].fourWalls ?? 0);

  if (value < 0) {
    return "negative";
  }

  return value < 6000
    ? "low"
    : "high";
};