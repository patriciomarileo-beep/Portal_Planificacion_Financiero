"use client";

import { CartesianGrid, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

export type ChartPoint = { period: string; value: number | null };

const number = new Intl.NumberFormat("es-CL", { maximumFractionDigits: 2 });

export function formatValue(value: number | null | undefined, unit: string) {
  return value == null || !Number.isFinite(value) ? "Sin dato" : `${number.format(value)}${unit === "%" ? "%" : ` ${unit}`}`;
}

export function downloadPoints(filename: string, points: ChartPoint[], metadata: Record<string, string>) {
  const quote = (value: string) => `"${value.replaceAll('"', '""')}"`;
  const lines = [
    ...Object.entries(metadata).map(([key, value]) => `${quote(key)},${quote(value)}`),
    "",
    "periodo,valor",
    ...points.map(point => `${quote(point.period)},${point.value == null ? "" : point.value}`),
  ];
  const url = URL.createObjectURL(new Blob([`\uFEFF${lines.join("\r\n")}`], { type: "text/csv;charset=utf-8" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export default function ExecutiveChart({ points, unit, label, showZero = false }: { points: ChartPoint[]; unit: string; label: string; showZero?: boolean }) {
  if (!points.some(point => point.value != null)) return <div className="exec-empty">No hay valores para los filtros seleccionados.</div>;
  return <div className="exec-chart" role="img" aria-label={`${label}: ${points.length} períodos, de ${points[0]?.period} a ${points.at(-1)?.period}`}>
    <ResponsiveContainer width="100%" height={330} minWidth={0}>
      <LineChart data={points} margin={{ top: 18, right: 24, bottom: 8, left: 8 }}>
        <CartesianGrid stroke="#e4eaf2" strokeDasharray="3 5" vertical={false} />
        <XAxis dataKey="period" tick={{ fill: "#667991", fontSize: 11 }} tickLine={false} axisLine={false} minTickGap={24} />
        <YAxis tick={{ fill: "#667991", fontSize: 11 }} tickLine={false} axisLine={false} width={58} tickFormatter={value => number.format(value)} domain={["auto", "auto"]} />
        {showZero && <ReferenceLine y={0} stroke="#9eb0c4" strokeWidth={1.5} />}
        <Tooltip labelFormatter={period => `Período: ${period}`} formatter={value => [formatValue(Number(value), unit), label]} contentStyle={{ borderRadius: 10, borderColor: "#dbe5ef", fontSize: 12 }} />
        <Line type="monotone" dataKey="value" name={label} stroke="#246db5" strokeWidth={3} dot={{ r: 3, strokeWidth: 2, fill: "#fff" }} activeDot={{ r: 6 }} connectNulls={false} isAnimationActive={false} />
      </LineChart>
    </ResponsiveContainer>
  </div>;
}
