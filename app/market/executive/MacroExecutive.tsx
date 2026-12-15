"use client";

import { useEffect, useState } from "react";
import { ArrowUpRight, Download, Maximize2, X } from "lucide-react";
import ExecutiveChart, { downloadPoints, formatValue } from "./ExecutiveChart";
import MacroOverviewChart from "./MacroOverviewChart";
import { monthsFromLatest, type MacroSeries } from "./macro-data";

const source = "https://docs.google.com/spreadsheets/d/1PTFwixUMaQlJFNrUlUp2JviXmeQ8I-FiUX8YUSt_DSY/edit?gid=102334219#gid=102334219";
const ipom = "/data/market/reports/IPoM-Septiembre-2026.pdf";
const themes = [
  { title: "Demanda y ventas", fact: "PIB 2026 proyectado en 0,25–0,75 % y consumo privado en 1,5 %.", impact: "Contrastar presupuesto por canal con escenarios de menor demanda.", page: 9 },
  { title: "Empleo y poder de compra", fact: "Desempleo informado de 9,5 % y menor dinamismo de la masa salarial real.", impact: "Seguir ticket, conversión y mix de entrada junto con ocupados.", page: 6 },
  { title: "Inflación, dólar y costos", fact: "Inflación alrededor de 4 %, con convergencia cercana a 3 % durante 2027.", impact: "Revisar costo aterrizado, fletes y precios por marca.", page: 5 },
  { title: "Financiamiento e inventario", fact: "Tasas de largo plazo al alza y evaluación de TPM reunión a reunión.", impact: "Evaluar capital de trabajo, cobertura cambiaria y rotación.", page: 6 },
  { title: "Horizonte de recuperación", fact: "Consumo privado proyectado en 2,1 % para 2027 y 2,7 % para 2028.", impact: "Condicionar compras y expansión a venta comparable y margen efectivos.", page: 9 },
];

export default function MacroExecutive({ canDownload = false, canPresent = false }: { canDownload?: boolean; canPresent?: boolean }) {
  const [series, setSeries] = useState<MacroSeries[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [seriesId, setSeriesId] = useState("ipc");
  const [mode, setMode] = useState<"change" | "level">("change");
  const [months, setMonths] = useState(36);
  const [theme, setTheme] = useState(0);
  const [presenting, setPresenting] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/market-macro", { signal: controller.signal, cache: "no-store" })
      .then(async response => {
        if (!response.ok) throw new Error("No fue posible cargar las series macroeconómicas.");
        return response.json() as Promise<{ series: MacroSeries[] }>;
      })
      .then(payload => {
        setSeries(payload.series);
      })
      .catch(cause => { if (cause.name !== "AbortError") setError(cause.message); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, []);
  const selected = series.find(item => item.id === seriesId) ?? series[0];
  const measure = mode === "change" ? "change" : "level";
  const unit = mode === "change" ? "%" : selected?.unit ?? "";
  const valid = selected?.points.filter(point => point[measure] != null) ?? [];
  const lastValid = valid.at(-1);
  const cutoff = lastValid ? monthsFromLatest(lastValid.date, months) : "0000-00";
  const points = (selected?.points ?? []).filter(point => point.date >= cutoff && point.date <= (lastValid?.date ?? "9999-99")).map(point => ({ period: point.date, value: point[measure] }));
  const current = [...points].reverse().find(point => point.value != null);
  const previous = [...points].reverse().find(point => point.value != null && point.period < (current?.period ?? ""));
  const delta = current?.value != null && previous?.value != null ? current.value - previous.value : null;
  const range = `${points[0]?.period ?? "—"} a ${points.at(-1)?.period ?? "—"}`;
  const reset = () => { setSeriesId("ipc"); setMode("change"); setMonths(36); };
  return <section className={`exec-page${presenting ? " exec-presenting" : ""}`}>
    <div className="exec-heading"><div><span className="exec-eyebrow">MERCADO / CONTEXTO MACROECONÓMICO</span><h1>Macroeconomía e IPoM</h1><p>Series observadas para monitorear demanda, costos y empleo; informe IPoM como contexto editorial.</p></div><div className="exec-actions">
      {canDownload && <button type="button" disabled={!points.length} onClick={() => downloadPoints(`mercado-macro-${selected?.id}-${mode}.csv`, points, { fuente: "Base Macro", indicador: selected?.label ?? "", medida: mode === "change" ? "Variación reportada" : "Nivel", unidad: unit, periodo: range, origen: source })}><Download /> Descargar corte</button>}
      {canPresent && <button type="button" onClick={() => setPresenting(!presenting)}>{presenting ? <X /> : <Maximize2 />}{presenting ? "Salir de presentación" : "Presentar"}</button>}
    </div></div>
    {!loading && !error && <MacroOverviewChart series={series} />}
    <div className="exec-filters" aria-label="Filtros de Macroeconomía">
      <label className="exec-filter"><span>INDICADOR</span><select value={selected?.id ?? "ipc"} onChange={event => setSeriesId(event.target.value)}>{(series.length ? series : [{ id: "ipc", label: "IPC" }]).map(item => <option value={item.id} key={item.id}>{item.label}</option>)}</select></label>
      <label className="exec-filter"><span>MEDIDA</span><select value={mode} onChange={event => setMode(event.target.value as "change" | "level")}><option value="change">Variación reportada</option><option value="level">Nivel de la serie</option></select></label>
      <label className="exec-filter"><span>HISTORIA</span><select value={months} onChange={event => setMonths(Number(event.target.value))}><option value={12}>12 meses</option><option value={36}>36 meses</option><option value={0}>Toda la historia</option></select></label>
      <button type="button" className="exec-reset" onClick={reset}>Restablecer</button>
    </div>
    {loading ? <div className="exec-empty">Cargando series macroeconómicas…</div> : error ? <div className="exec-empty" role="alert">{error}</div> : <>
      <div className="exec-kpis"><article><span>ÚLTIMO DATO · {current?.period ?? "—"}</span><strong>{formatValue(current?.value, unit)}</strong><small>{selected?.label} · {mode === "change" ? "variación reportada" : "nivel"}</small></article><article><span>VS DATO ANTERIOR</span><strong className={delta != null && delta < 0 ? "down" : ""}>{delta == null ? "Sin dato" : `${delta > 0 ? "+" : ""}${formatValue(delta, mode === "change" ? "p.p." : unit)}`}</strong><small>{previous?.period ?? "—"} a {current?.period ?? "—"}</small></article><article><span>COBERTURA DEL GRÁFICO</span><strong>{range}</strong><small>{points.length} meses del intervalo · {points.filter(point => point.value == null).length} sin dato</small></article></div>
      <div className="exec-main-grid"><article className="exec-chart-card"><div className="exec-card-head"><div><span>EVOLUCIÓN MENSUAL</span><h2>{selected?.label} · {mode === "change" ? "variación reportada" : "nivel"}</h2><p>Los huecos de la serie se conservan; no se interpretan como cero.</p></div><b>{unit}</b></div><ExecutiveChart points={points} unit={unit} label={selected?.label ?? "Serie"} showZero={mode === "change"} /><div className="exec-chart-foot"><span>Último dato válido de la serie seleccionada</span><a href={source} target="_blank" rel="noreferrer">Ver base de origen<ArrowUpRight /></a></div></article><aside className="exec-insight"><span>LECTURA DEL CORTE</span><h2>{selected?.label}</h2><p>El último valor disponible es <b>{formatValue(current?.value, unit)}</b> en {current?.period ?? "—"}. {delta == null ? "No hay comparación anterior en el horizonte elegido." : `Frente a ${previous?.period}, ${delta > 0 ? "sube" : delta < 0 ? "baja" : "se mantiene"} ${formatValue(Math.abs(delta), mode === "change" ? "p.p." : unit)}.`}</p><p className="exec-insight-meta">Esta lectura usa solo la serie y medida seleccionadas. No atribuye causalidad al desempeño de Forus.</p></aside></div>
      <details className="exec-details"><summary>Ver puntos del gráfico y unidad</summary><div className="exec-table-wrap"><table><thead><tr><th>Mes</th><th>{selected?.label} · {unit}</th><th>Estado</th></tr></thead><tbody>{points.map(point => <tr key={point.period}><td>{point.period}</td><td>{formatValue(point.value, unit)}</td><td>{point.value == null ? "Sin dato" : "Reportado"}</td></tr>)}</tbody></table></div></details>
    </>}
    <div className="exec-ipom"><div className="exec-ipom-head"><div><span>CONTEXTO EDITORIAL · EDICIÓN SEPTIEMBRE 2026</span><h2>Lecturas del IPoM para Forus</h2><p>Estas afirmaciones pertenecen a la edición citada; no cambian con los filtros de la serie.</p></div><a href={ipom} target="_blank" rel="noreferrer">Abrir informe<ArrowUpRight /></a></div><div className="exec-theme-tabs">{themes.map((item, index) => <button key={item.title} type="button" className={theme === index ? "active" : ""} onClick={() => setTheme(index)}>{item.title}</button>)}</div><article className="exec-theme"><div><span>QUÉ SEÑALA EL INFORME</span><p>{themes[theme].fact}</p></div><div><span>IMPLICANCIA PARA FORUS</span><p>{themes[theme].impact}</p></div><a href={`${ipom}#page=${themes[theme].page}`} target="_blank" rel="noreferrer">Página {themes[theme].page}<ArrowUpRight /></a></article></div>
  </section>;
}
