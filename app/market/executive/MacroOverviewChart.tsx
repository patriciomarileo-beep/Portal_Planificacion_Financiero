"use client";

import { useMemo, useState } from "react";
import { CartesianGrid, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { monthsFromLatest, type MacroSeries } from "./macro-data";

const lines = [
  { id: "dtc", label: "DTC Forus", color: "#9fbd59", axis: "right" },
  { id: "imacec", label: "IMACEC", color: "#8666a2", axis: "left" },
  { id: "ocupados", label: "Ocupados", color: "#bb5e61", axis: "left" },
  { id: "fuerza", label: "Fuerza de Trabajo", color: "#e9b72b", axis: "left" },
  { id: "m1", label: "M1", color: "#365577", axis: "right" },
] as const;
type Period = "reference" | "12" | "24" | "36" | "all" | "custom";
type ChartRow = { period: string } & Record<string, string | number | null>;
const number = new Intl.NumberFormat("es-CL", { maximumFractionDigits: 2 });
const dateLabel = (date: string) => new Intl.DateTimeFormat("es-CL", { month: "short", year: "2-digit", timeZone: "UTC" }).format(new Date(`${date}-01T12:00:00Z`));

export default function MacroOverviewChart({ series }: { series: MacroSeries[] }) {
  const [visible, setVisible] = useState<string[]>(lines.map(line => line.id));
  const [period, setPeriod] = useState<Period>("reference");
  const [customFrom, setCustomFrom] = useState("2022-06");
  const [customTo, setCustomTo] = useState("");
  const active = lines.filter(line => visible.includes(line.id));
  const availableDates = useMemo(() => [...new Set(series.filter(item => lines.some(line => line.id === item.id)).flatMap(item =>
    item.points.filter(point => point.movingAverage != null).map(point => point.date)))].sort(), [series]);
  const first = availableDates[0] ?? "";
  const latest = availableDates.at(-1) ?? "";
  const from = period === "reference" ? (first && first > "2022-06" ? first : "2022-06")
    : period === "all" ? first
    : period === "custom" ? customFrom || first
    : latest ? monthsFromLatest(latest, Number(period)) : "";
  const to = period === "custom" ? customTo || latest : latest;
  const selectedSeries = useMemo(() => new Map(series.map(item => [item.id, new Map(item.points.map(point => [point.date, point.movingAverage]))])), [series]);
  const points = useMemo<ChartRow[]>(() => availableDates.filter(date => date >= from && date <= to).map(date =>
    Object.assign({ period: date }, Object.fromEntries(active.map(line => [line.id, selectedSeries.get(line.id)?.get(date) ?? null])))),
    [availableDates, from, to, active, selectedSeries]);
  const hasValues = points.some(point => active.some(line => typeof point[line.id] === "number"));
  const toggle = (id: string) => setVisible(current => current.includes(id) ? current.filter(item => item !== id) : [...current, id]);
  const left = active.some(line => line.axis === "left");
  const right = active.some(line => line.axis === "right");

  return <section className="exec-overview">
    <div className="exec-overview-head">
      <div><span className="exec-eyebrow">VISIÓN GENERAL · MEDIA MÓVIL</span><h2>Indicadores macroeconómicos</h2><p>Variación reportada de la media móvil de 12 meses. Selecciona las líneas y el período para comparar tendencias.</p></div>
    </div>
    <div className="exec-overview-controls">
      <fieldset className="exec-line-filter"><legend>INDICADORES A MOSTRAR</legend><div>{lines.map(line => <label key={line.id}><input type="checkbox" checked={visible.includes(line.id)} onChange={() => toggle(line.id)} /><i style={{ backgroundColor: line.color }} />{line.label}</label>)}</div></fieldset>
      <label className="exec-filter"><span>PERÍODO</span><select value={period} onChange={event => setPeriod(event.target.value as Period)}><option value="reference">Jun 2022 al último dato</option><option value="12">Últimos 12 meses</option><option value="24">Últimos 24 meses</option><option value="36">Últimos 36 meses</option><option value="all">Toda la historia</option><option value="custom">Personalizado</option></select></label>
      {period === "custom" && <><label className="exec-filter"><span>DESDE</span><select value={customFrom} onChange={event => { const value = event.target.value; setCustomFrom(value); if (customTo && customTo < value) setCustomTo(value); }}>{availableDates.map(date => <option key={date} value={date}>{dateLabel(date)}</option>)}</select></label><label className="exec-filter"><span>HASTA</span><select value={customTo || latest} onChange={event => { const value = event.target.value; setCustomTo(value); if (customFrom > value) setCustomFrom(value); }}>{availableDates.map(date => <option key={date} value={date}>{dateLabel(date)}</option>)}</select></label></>}
    </div>
    <div className="exec-overview-meta"><span>{from || "—"} a {to || "—"}</span><span>{points.length} meses · {active.length} líneas visibles</span><span>Eje izquierdo: actividad y empleo · Eje derecho: DTC Forus y M1</span></div>
    {hasValues ? <div className="exec-overview-chart" role="img" aria-label={`Media móvil de indicadores macroeconómicos, ${from} a ${to}`}>
      <ResponsiveContainer width="100%" height={410} minWidth={0}>
        <LineChart data={points} margin={{ top: 20, right: 12, bottom: 8, left: 6 }}>
          <CartesianGrid stroke="#e2e8ef" vertical={false} />
          <XAxis dataKey="period" minTickGap={28} tickFormatter={dateLabel} tick={{ fontSize: 11, fill: "#63768d" }} />
          <YAxis yAxisId="left" hide={!left} width={64} tickFormatter={value => `${number.format(value)}%`} tick={{ fontSize: 11, fill: "#63768d" }} domain={["auto", "auto"]} />
          <YAxis yAxisId="right" hide={!right} orientation="right" width={64} tickFormatter={value => `${number.format(value)}%`} tick={{ fontSize: 11, fill: "#63768d" }} domain={["auto", "auto"]} />
          <ReferenceLine yAxisId={left ? "left" : "right"} y={0} stroke="#8494a6" />
          <Tooltip labelFormatter={date => `Mes: ${date}`} formatter={(value, name) => [`${number.format(Number(value))}%`, String(name)]} contentStyle={{ borderRadius: 8, borderColor: "#d7e0ea" }} />
          {active.map(line => <Line key={line.id} yAxisId={line.axis} type="monotone" dataKey={line.id} name={line.label} stroke={line.color} strokeWidth={2.7} dot={false} activeDot={{ r: 5 }} connectNulls={false} isAnimationActive={false} />)}
        </LineChart>
      </ResponsiveContainer>
    </div> : <div className="exec-empty" role="status">{active.length ? "No hay valores para los indicadores y el período seleccionados." : "Selecciona al menos un indicador para mostrar el gráfico."}</div>}
    <details className="exec-overview-data"><summary>Ver datos del gráfico</summary><div className="exec-table-wrap"><table><thead><tr><th>Mes</th>{active.map(line => <th key={line.id}>{line.label} · %</th>)}</tr></thead><tbody>{points.map(point => <tr key={point.period}><td>{point.period}</td>{active.map(line => <td key={line.id}>{point[line.id] == null ? "Sin dato" : `${number.format(Number(point[line.id]))}%`}</td>)}</tr>)}</tbody></table></div></details>
  </section>;
}

