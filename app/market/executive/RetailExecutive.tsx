"use client";

import { useState } from "react";
import { ArrowUpRight, Download, Maximize2, X } from "lucide-react";
import ExecutiveChart, { downloadPoints, formatValue } from "./ExecutiveChart";
import RetailComparisonCharts from "./RetailComparisonCharts";
import { retailMetrics, type RetailMetric } from "./retail-data";

export default function RetailExecutive({ canDownload = false, canPresent = false }: { canDownload?: boolean; canPresent?: boolean }) {
  const [channel, setChannel] = useState<"online" | "rm">("online");
  const [metricId, setMetricId] = useState("online-share");
  const [categoryId, setCategoryId] = useState("apparel-footwear");
  const [windowSize, setWindowSize] = useState(0);
  const [presenting, setPresenting] = useState(false);
  const available = retailMetrics.filter(item => item.channel === channel);
  const metric: RetailMetric = available.find(item => item.id === metricId) ?? available[0];
  const category = metric.categories.find(item => item.id === categoryId) ?? metric.categories[0];
  const points = metric.periods.map((period, index) => ({ period, value: category.values[index] ?? null }));
  const filtered = windowSize ? points.slice(-windowSize) : points;
  const current = filtered.at(-1);
  const previous = filtered.at(-2);
  const delta = current?.value != null && previous?.value != null ? current.value - previous.value : null;
  const range = `${filtered[0]?.period ?? "—"} a ${current?.period ?? "—"}`;
  const selectChannel = (value: "online" | "rm") => {
    const first = retailMetrics.find(item => item.channel === value)!;
    setChannel(value);
    setMetricId(first.id);
    setCategoryId(first.categories[0].id);
    setWindowSize(0);
  };
  const selectMetric = (id: string) => {
    const next = available.find(item => item.id === id)!;
    setMetricId(id);
    setCategoryId(next.categories[0].id);
  };
  const reset = () => { setChannel("online"); setMetricId("online-share"); setCategoryId("apparel-footwear"); setWindowSize(0); };
  return <section className={`exec-page${presenting ? " exec-presenting" : ""}`}>
    <div className="exec-heading">
      <div><span className="exec-eyebrow">MERCADO / RETAIL · CNC</span><h1>Calzado, vestuario y omnicanalidad</h1><p>Una lectura por canal y métrica, con el período y la fuente a la vista.</p></div>
      <div className="exec-actions">
        {canDownload && <button type="button" onClick={() => downloadPoints(`mercado-cnc-${metric.id}-${category.id}.csv`, filtered, { fuente: "Cámara Nacional de Comercio", metrica: metric.label, categoria: category.label, canal: channel, unidad: metric.unit, periodo: range, informe: metric.report, pagina: String(metric.page) })}><Download /> Descargar corte</button>}
        {canPresent && <button type="button" onClick={() => setPresenting(!presenting)}>{presenting ? <X /> : <Maximize2 />}{presenting ? "Salir de presentación" : "Presentar"}</button>}
      </div>
    </div>
    <div className="exec-filters" aria-label="Filtros de Mercado Retail">
      <div className="exec-filter"><span>CANAL</span><div className="exec-segmented"><button type="button" className={channel === "online" ? "active" : ""} onClick={() => selectChannel("online")}>Online</button><button type="button" className={channel === "rm" ? "active" : ""} onClick={() => selectChannel("rm")}>Tiendas RM</button></div></div>
      <label className="exec-filter"><span>MÉTRICA</span><select value={metric.id} onChange={event => selectMetric(event.target.value)}>{available.map(item => <option value={item.id} key={item.id}>{item.label}</option>)}</select></label>
      <label className="exec-filter"><span>SERIE</span><select value={category.id} onChange={event => setCategoryId(event.target.value)}>{metric.categories.map(item => <option value={item.id} key={item.id}>{item.label}</option>)}</select></label>
      <label className="exec-filter"><span>HISTORIA</span><select value={windowSize} onChange={event => setWindowSize(Number(event.target.value))}>{metric.frequency === "trimestre" ? <><option value={0}>Toda la historia</option><option value={4}>4 trimestres</option><option value={8}>8 trimestres</option></> : <><option value={0}>Toda la historia</option><option value={3}>3 meses</option><option value={6}>6 meses</option></>}</select></label>
      <button type="button" className="exec-reset" onClick={reset}>Restablecer</button>
    </div>
    <div className="exec-kpis">
      <article><span>ÚLTIMO DATO · {current?.period}</span><strong>{formatValue(current?.value, metric.unit)}</strong><small>{category.label}</small></article>
      <article><span>VS PERÍODO ANTERIOR</span><strong className={delta != null && delta < 0 ? "down" : ""}>{delta == null ? "Sin dato" : `${delta > 0 ? "+" : ""}${formatValue(delta, metric.unit === "%" ? "p.p." : "puntos")}`}</strong><small>{previous?.period ?? "—"} a {current?.period ?? "—"}</small></article>
      <article><span>COBERTURA DEL GRÁFICO</span><strong>{range}</strong><small>{filtered.length} {metric.frequency === "mes" ? "meses" : "trimestres"}{metric.provisionalPeriod && filtered.some(point => point.period === metric.provisionalPeriod) ? " · último provisional" : ""}</small></article>
    </div>
    <div className="exec-main-grid">
      <article className="exec-chart-card"><div className="exec-card-head"><div><span>EVOLUCIÓN · {category.label.toUpperCase()}</span><h2>{metric.label}</h2><p>{metric.description}</p></div><b>{metric.unit}</b></div><ExecutiveChart points={filtered} unit={metric.unit} label={category.label} showZero={metric.id.startsWith("rm-")} /><div className="exec-chart-foot"><span>{metric.provisionalPeriod && filtered.some(point => point.period === metric.provisionalPeriod) ? `${metric.provisionalPeriod}: dato provisional` : "Datos según informe citado"}</span><a href={`${metric.report}#page=${metric.page}`} target="_blank" rel="noreferrer">Ver informe · página {metric.page}<ArrowUpRight /></a></div></article>
      <aside className="exec-insight"><span>LECTURA EJECUTIVA DEL CORTE</span><h2>{category.label}</h2><p>El último valor de <b>{metric.label.toLowerCase()}</b> es <b>{formatValue(current?.value, metric.unit)}</b> en {current?.period}. {delta == null ? "No hay comparación disponible para el período anterior." : `Frente a ${previous?.period}, ${delta > 0 ? "sube" : delta < 0 ? "baja" : "se mantiene"} ${formatValue(Math.abs(delta), metric.unit === "%" ? "p.p." : "puntos")}.`}</p><p className="exec-insight-meta">{metric.description}. Comparación descriptiva; no atribuye causalidad a las ventas de Forus.</p><a href={`${metric.report}#page=${metric.page}`} target="_blank" rel="noreferrer">Fuente CNC · página {metric.page}<ArrowUpRight /></a></aside>
    </div>
    <details className="exec-details"><summary>Ver puntos del gráfico y unidad</summary><div className="exec-table-wrap"><table><thead><tr><th>Período</th><th>{category.label} · {metric.unit}</th><th>Estado</th></tr></thead><tbody>{filtered.map(point => <tr key={point.period}><td>{point.period}</td><td>{formatValue(point.value, metric.unit)}</td><td>{point.period === metric.provisionalPeriod ? "Provisional" : "Reportado"}</td></tr>)}</tbody></table></div></details>
    <RetailComparisonCharts />
  </section>;
}
