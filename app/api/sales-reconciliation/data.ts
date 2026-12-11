export type ReconciliationStatus = "matched" | "mismatch" | "missing";

export const reconciliationStatus = (
  salesMargin: number | null,
  forecast: number | null,
  toleranceMm: number,
  complete = true,
): ReconciliationStatus => {
  if (salesMargin === null || forecast === null || !complete) return "missing";
  return Math.abs(salesMargin - forecast) <= toleranceMm ? "matched" : "mismatch";
};
