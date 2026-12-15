import { retailMetrics } from "./retail-data";

const online = retailMetrics.find(metric => metric.id === "online-share");
const rmSales = retailMetrics.find(metric => metric.id === "rm-sales");
const rmComparable = retailMetrics.find(metric => metric.id === "rm-comparable");

export type OnlineComparisonPoint = {
  period: string;
  apparelFootwear: number | null;
  totalRetail: number | null;
  gap: number | null;
};

export type RmComparisonPoint = {
  period: string;
  totalStores: number | null;
  comparableStores: number | null;
  gap: number | null;
  provisional: boolean;
};

export function onlineComparison(windowSize = 0): OnlineComparisonPoint[] {
  if (!online) return [];
  const apparel = online.categories.find(category => category.id === "apparel-footwear");
  const total = online.categories.find(category => category.id === "total");
  const rows = online.periods.map((period, index) => {
    const apparelFootwear = apparel?.values[index] ?? null;
    const totalRetail = total?.values[index] ?? null;
    return {
      period, apparelFootwear, totalRetail,
      gap: apparelFootwear == null || totalRetail == null ? null : apparelFootwear - totalRetail,
    };
  });
  return windowSize ? rows.slice(-windowSize) : rows;
}

export function rmComparison(categoryId: string, windowSize = 0): RmComparisonPoint[] {
  if (!rmSales || !rmComparable) return [];
  const total = rmSales.categories.find(category => category.id === categoryId);
  const comparable = rmComparable.categories.find(category => category.id === categoryId);
  const rows = rmSales.periods.map((period, index) => {
    const comparableIndex = rmComparable.periods.indexOf(period);
    const totalStores = total?.values[index] ?? null;
    const comparableStores = comparableIndex < 0 ? null : comparable?.values[comparableIndex] ?? null;
    return {
      period, totalStores, comparableStores,
      gap: totalStores == null || comparableStores == null ? null : comparableStores - totalStores,
      provisional: period === rmComparable.provisionalPeriod,
    };
  });
  return windowSize ? rows.slice(-windowSize) : rows;
}

