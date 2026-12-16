export type RetailMetric = {
  id: string;
  channel: "online" | "rm";
  label: string;
  description: string;
  unit: string;
  frequency: "trimestre" | "mes";
  periods: string[];
  categories: { id: string; label: string; values: number[] }[];
  report: string;
  page: number;
  provisionalPeriod?: string;
};

const quarters = ["1T24", "2T24", "3T24", "4T24", "1T25", "2T25", "3T25", "4T25", "1T26", "2T26"];
const months = ["Ene26", "Feb26", "Mar26", "Abr26", "May26", "Jun26", "Jul26"];

export const retailMetrics: RetailMetric[] = [
  {
    id: "online-index", channel: "online", label: "Índice de ventas online", description: "Índice nominal · promedio 2024 = 100 · sin alimentos", unit: "puntos", frequency: "trimestre", periods: quarters,
    categories: [{ id: "retail", label: "Retail online", values: [82.7, 118.5, 86.1, 112.6, 86.8, 121.6, 82.2, 126.1, 90.6, 126.2] }],
    report: "/data/market/reports/cnc/ventas-online-retail-2T26.pdf", page: 1,
  },
  {
    id: "online-share", channel: "online", label: "Participación online", description: "Ventas online sobre total · operadores omnicanal", unit: "%", frequency: "trimestre", periods: quarters,
    categories: [
      { id: "apparel-footwear", label: "Vestuario y calzado", values: [12.9, 18.2, 12.6, 12.7, 10.3, 15.2, 13, 16, 15, 18.4] },
      { id: "total", label: "Total retail", values: [21.4, 25, 24.2, 26.6, 22.5, 25.8, 23.4, 28.5, 24.2, 24.4] },
    ],
    report: "/data/market/reports/cnc/ventas-online-retail-2T26.pdf", page: 5,
  },
  {
    id: "rm-sales", channel: "rm", label: "Ventas presenciales RM", description: "Total locales · variación real anual", unit: "%", frequency: "mes", periods: months,
    categories: [
      { id: "footwear", label: "Calzado", values: [3.7, 2.3, -11.3, -12.5, 2.2, -2.5, 13.4] },
      { id: "apparel", label: "Vestuario", values: [8.6, 12.5, 3.6, 4.4, 6.2, 4, 9.6] },
      { id: "total", label: "Total comercio", values: [.5, 1.4, -3.3, -1.6, 1.2, -3.1, 4.3] },
    ],
    report: "/data/market/reports/cnc/ventas-comercio-rm-julio-2026.pdf", page: 5,
  },
  {
    id: "rm-comparable", channel: "rm", label: "Locales equivalentes RM", description: "Variación real anual · julio provisional", unit: "%", frequency: "mes", periods: months,
    categories: [
      { id: "footwear", label: "Calzado", values: [7.8, 7, -6.8, -11.6, 6.3, -2.3, 9.4] },
      { id: "apparel", label: "Vestuario", values: [17.3, 17.9, 9.6, 10.1, 10.7, 5.9, 5.7] },
      { id: "total", label: "Total comercio", values: [3.3, 3.7, -1, -.2, 1.8, -3.3, 2] },
    ],
    report: "/data/market/reports/cnc/locales-equivalentes-julio-2026.pdf", page: 2, provisionalPeriod: "Jul26",
  },
];
