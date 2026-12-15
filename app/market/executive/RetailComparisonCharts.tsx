"use client";

import { useState } from "react";
import { CartesianGrid, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { onlineComparison, rmComparison } from "./retail-comparison-data";
import { retailMetrics } from "./retail-data";

const number = new Intl.NumberFormat("es-CL", { maximumFractionDigits: 1 });
const pct = (value: number | null) => value == null ? "Sin dato" : `${number.format(value)}%`;
const points = (value: number | null) => value == null ? "Sin dato" : `${value > 0 ? "+" : ""}${number.format(value)} p.p.`;
const onlineSource = retailMetrics.find(metric => metric.id === "online-share")!;
const rmSalesSource = retailMetrics.find(metric => metric.id === "rm-sales")!;
const rmComparableSource = retailMetrics.find(metric => metric.id === "rm-comparable")!;

export default function RetailComparisonCharts() {
  const [onlineWindow, setOnlineWindow] = useState(0);
  const [rmWindow, setRmWindow] = useState(0);
  const [categoryId, setCategoryId] = useState("footwear");
  const onlineRows = onlineComparison(onlineWindow);
  const rmRows = rmComparison(categoryId, rmWindow);
  const onlineLast = onlineRows.at(-1);
  const rmLast = rmRows.at(-1);
  const category = rmSalesSource.categories.find(item => item.id === categoryId)?.label ?? "Calzado";

  return <section className="exec-comparisons" aria-label="Comparaciones complementarias de Mercado Retail">
    <div className="exec-comparisons-heading"><span className="exec-eyebrow">ANÁLISIS COMPLEMENTARIO · CNC</span><h2>Comparaciones por canal</h2><p>Cada gráfico usa una medida y frecuencia propias. Las brechas son diferencias en puntos porcentuales.</p></div>
    <div className="exec-comparisons-grid">
      <article className="exec-comparison-card">
        <header><div><span>CANAL ONLINE · TRIMESTRAL</span><h3>Brecha de participación online</h3><p>Participación de ventas online en vestuario y calzado frente al total retail.</p></div><strong>{points(onlineLast?.gap ?? null)}<small>Brecha · {onlineLast?.period ?? "—"}</small></strong></header>
        <div className="exec-comparison-controls"><label>Período <select value={onlineWindow} onChange={event => setOnlineWindow(Number(event.target.value))}><option value={0}>Toda la historia</option><option value={4}>Últimos 4 trimestres</option><option value={8}>Últimos 8 trimestres</option></select></label><span>{onlineRows[0]?.period ?? "—"} a {onlineLast?.period ?? "—"}</span></div>
        <div className="exec-comparison-legend"><span><i style={{ background: "#d37841" }} />Vestuario y calzado · %</span><span><i style={{ background: "#2670a7" }} />Total retail · %</span><span><i style={{ background: "#82976a" }} />Brecha · p.p.</span></div>
        <div className="exec-comparison-chart" role="img" aria-label={`Participación online y brecha, de ${onlineRows[0]?.period} a ${onlineLast?.period}`}>
          <ResponsiveContainer width="100%" height={300} minWidth={0}>
            <LineChart data={onlineRows} margin={{ top: 12, right: 4, bottom: 4, left: 2 }}>
              <CartesianGrid stroke="#e5ebf2" vertical={false} />
              <XAxis dataKey="period" tick={{ fontSize: 10, fill: "#657b91" }} tickLine={false} axisLine={false} />
              <YAxis yAxisId="share" width={42} tickFormatter={value => `${number.format(value)}%`} tick={{ fontSize: 10, fill: "#657b91" }} />
              <YAxis yAxisId="gap" orientation="right" width={49} tickFormatter={value => `${number.format(value)} pp`} tick={{ fontSize: 10, fill: "#657b91" }} />
              <ReferenceLine yAxisId="gap" y={0} stroke="#a9b6c3" />
              <Tooltip labelFormatter={period => `Trimestre: ${period}`} formatter={(value, name) => [name === "Brecha" ? points(Number(value)) : pct(Number(value)), String(name)]} contentStyle={{ borderRadius: 8, borderColor: "#dbe4ee" }} />
              <Line yAxisId="share" type="monotone" dataKey="apparelFootwear" name="Vestuario y calzado" stroke="#d37841" strokeWidth={2.5} dot={{ r: 2 }} connectNulls={false} isAnimationActive={false} />
              <Line yAxisId="share" type="monotone" dataKey="totalRetail" name="Total retail" stroke="#2670a7" strokeWidth={2.5} dot={{ r: 2 }} connectNulls={false} isAnimationActive={false} />
              <Line yAxisId="gap" type="monotone" dataKey="gap" name="Brecha" stroke="#82976a" strokeWidth={2.2} strokeDasharray="5 4" dot={{ r: 2 }} connectNulls={false} isAnimationActive={false} />
            </LineChart>
          </ResponsiveContainer>
        </div>
        <p className="exec-comparison-note">Brecha = participación de vestuario y calzado − participación del total retail. No representa volumen de ventas.</p>
        <details className="exec-comparison-data"><summary>Ver puntos y fuente</summary><div className="exec-table-wrap"><table><thead><tr><th>Trimestre</th><th>Vestuario y calzado</th><th>Total retail</th><th>Brecha</th></tr></thead><tbody>{onlineRows.map(row => <tr key={row.period}><td>{row.period}</td><td>{pct(row.apparelFootwear)}</td><td>{pct(row.totalRetail)}</td><td>{points(row.gap)}</td></tr>)}</tbody></table></div><a href={`${onlineSource.report}#page=${onlineSource.page}`} target="_blank" rel="noreferrer">Informe CNC · página {onlineSource.page}</a></details>
      </article>

      <article className="exec-comparison-card">
        <header><div><span>TIENDAS RM · MENSUAL</span><h3>Total locales frente a locales equivalentes</h3><p>Variación real anual para la misma categoría y el mismo mes.</p></div><strong>{points(rmLast?.gap ?? null)}<small>Brecha · {rmLast?.period ?? "—"}{rmLast?.provisional ? " · provisional" : ""}</small></strong></header>
        <div className="exec-comparison-controls"><label>Categoría <select value={categoryId} onChange={event => setCategoryId(event.target.value)}>{rmSalesSource.categories.map(item => <option value={item.id} key={item.id}>{item.label}</option>)}</select></label><label>Período <select value={rmWindow} onChange={event => setRmWindow(Number(event.target.value))}><option value={0}>Toda la historia</option><option value={3}>Últimos 3 meses</option><option value={6}>Últimos 6 meses</option></select></label></div>
        <div className="exec-comparison-legend"><span><i style={{ background: "#2670a7" }} />Total locales · % real A/A</span><span><i style={{ background: "#d37841" }} />Locales equivalentes · % real A/A</span></div>
        <div className="exec-comparison-chart" role="img" aria-label={`Ventas de ${category} en tiendas RM, de ${rmRows[0]?.period} a ${rmLast?.period}`}>
          <ResponsiveContainer width="100%" height={300} minWidth={0}>
            <LineChart data={rmRows} margin={{ top: 12, right: 14, bottom: 4, left: 2 }}>
              <CartesianGrid stroke="#e5ebf2" vertical={false} />
              <XAxis dataKey="period" tick={{ fontSize: 10, fill: "#657b91" }} tickLine={false} axisLine={false} />
              <YAxis width={48} tickFormatter={value => `${number.format(value)}%`} tick={{ fontSize: 10, fill: "#657b91" }} />
              <ReferenceLine y={0} stroke="#a9b6c3" />
              {rmRows.some(row => row.provisional) && <ReferenceLine x={rmComparableSource.provisionalPeriod} stroke="#d69b41" strokeDasharray="4 4" label={{ value: "Provisional", position: "insideTopRight", fill: "#a56b1d", fontSize: 10 }} />}
              <Tooltip labelFormatter={period => `Mes: ${period}${period === rmComparableSource.provisionalPeriod ? " · locales equivalentes provisional" : ""}`} formatter={(value, name) => [pct(Number(value)), String(name)]} contentStyle={{ borderRadius: 8, borderColor: "#dbe4ee" }} />
              <Line type="monotone" dataKey="totalStores" name="Total locales" stroke="#2670a7" strokeWidth={2.5} dot={{ r: 3 }} connectNulls={false} isAnimationActive={false} />
              <Line type="monotone" dataKey="comparableStores" name="Locales equivalentes" stroke="#d37841" strokeWidth={2.5} dot={{ r: 3 }} connectNulls={false} isAnimationActive={false} />
            </LineChart>
          </ResponsiveContainer>
        </div>
        <p className="exec-comparison-note">Brecha = variación de locales equivalentes − variación de total locales. Julio de locales equivalentes es provisional.</p>
        <details className="exec-comparison-data"><summary>Ver puntos y fuentes</summary><div className="exec-table-wrap"><table><thead><tr><th>Mes</th><th>Total locales</th><th>Locales equivalentes</th><th>Brecha</th><th>Estado</th></tr></thead><tbody>{rmRows.map(row => <tr key={row.period}><td>{row.period}</td><td>{pct(row.totalStores)}</td><td>{pct(row.comparableStores)}</td><td>{points(row.gap)}</td><td>{row.provisional ? "Locales equivalentes provisional" : "Reportado"}</td></tr>)}</tbody></table></div><div className="exec-comparison-links"><a href={`${rmSalesSource.report}#page=${rmSalesSource.page}`} target="_blank" rel="noreferrer">Ventas RM · página {rmSalesSource.page}</a><a href={`${rmComparableSource.report}#page=${rmComparableSource.page}`} target="_blank" rel="noreferrer">Locales equivalentes · página {rmComparableSource.page}</a></div></details>
      </article>
    </div>
  </section>;
}

