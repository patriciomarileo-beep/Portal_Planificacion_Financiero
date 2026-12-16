/** Renderiza la matriz Four Walls y sus alertas a partir del análisis calculado. */
"use client";

import { useState } from "react";
import {
  CartesianGrid,
  Cell,
  ReferenceLine,
  ResponsiveContainer,
  Scatter,
  ScatterChart,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import {
  AlertTriangle,
  ChevronDown,
} from "lucide-react";

import type {
  Metric,
  StoreRow,
  Year,
} from "../domain/store-analysis";

import type { ClassificationFilter } from "../domain/store-classification";

import {
  type FwBand,
  type ProfitMetric,
} from "../model/four-walls-analysis";

import {
  type ReportPeriod,
  yearLabel,
  years,
} from "../model/report-periods";

import { money } from "../model/report-formatters";
import { downloadExcel } from "../services/export-excel";
import { ChartTooltip } from "./ChartTooltip";
import { StoreModal } from "./StoreModal";


type FourWallsProps = {
  universe: StoreRow[];
  period: ReportPeriod;
  classification: ClassificationFilter;
  periodMetric: (
    store: StoreRow,
    year: Year,
  ) => Metric;
  quadrantYear: Year;
  setQuadrantYear: (
    year: Year,
  ) => void;
  fwBand: FwBand;
  setFwBand: (
    band: FwBand,
  ) => void;
  analysisMetric: ProfitMetric;
  setAnalysisMetric: (
    metric: ProfitMetric,
  ) => void;
};

type ScatterPointClick = {
  payload?: {
    store?: StoreRow;
  };
  store?: StoreRow;
};

export function FourWalls({
  universe,
  period,
  classification,
  periodMetric,
  quadrantYear,
  setQuadrantYear,
  fwBand,
  setFwBand,
  analysisMetric,
  setAnalysisMetric,
}: FourWallsProps) {
  const [selected, setSelected] = useState<StoreRow | null>(null);
  const analysisLabel = analysisMetric === "utility" ? "Utilidad" : "Four Walls";
  const sectionTitle = analysisMetric === "utility" ? "Análisis de Utilidad" : "Rentabilidad Four Walls";
  const analysisYears: Year[] = period === "ANUAL" && classification === "TOTAL" ? years : [2026, 2027];
  const activeQuadrantYear = analysisYears.includes(quadrantYear) ? quadrantYear : 2027;
  const periodLabel = period === "MES" ? "meses seleccionados" : period === "ANUAL" ? "año" : period;
  const analysisValue = (store: StoreRow, year: Year) =>
    analysisMetric === "utility" ? periodMetric(store, year).utility : (periodMetric(store, year).fourWalls ?? 0);
  const bandForStore = (store: StoreRow, year: Year): FwBand => {
    const metric = periodMetric(store, year);
    if (metric.sales === 0) return null;
    const value = analysisMetric === "utility" ? metric.utility : (metric.fourWalls ?? 0);
    return value < 0 ? "negative" : value < 6000 ? "low" : "high";
  };
  const analyzedStores = fwBand ? universe.filter((store) => bandForStore(store, activeQuadrantYear) === fwBand) : universe;
  const points = analyzedStores.filter((s) => periodMetric(s, activeQuadrantYear).sales !== 0).map((s) => ({
      name: s.name,
      code: s.code,
      x: periodMetric(s, activeQuadrantYear).sales,
      y: analysisValue(s, activeQuadrantYear),
      store: s,
      official: periodMetric(s, activeQuadrantYear).fwAvailable > 0,
    }));
  const risk = analyzedStores
    .filter((s) => analysisYears.some((y) => periodMetric(s, y).sales !== 0 && analysisValue(s, y) < 0))
    .sort((a, b) => analysisValue(a, activeQuadrantYear) - analysisValue(b, activeQuadrantYear));
  const derived = analyzedStores.filter((s) => periodMetric(s, activeQuadrantYear).sales !== 0 && periodMetric(s, activeQuadrantYear).fwAvailable === 0).length;
  const bands = [
    { id: "negative" as const, label: "Pérdida estructural", help: `${analysisLabel} menor a 0`, color: "red", count: universe.filter((s) => bandForStore(s, activeQuadrantYear) === "negative").length },
    { id: "low" as const, label: "Rentabilidad baja", help: `${analysisLabel} entre 0 y < 6`, color: "amber", count: universe.filter((s) => bandForStore(s, activeQuadrantYear) === "low").length },
    { id: "high" as const, label: "Rentabilidad saludable", help: `${analysisLabel} desde 6`, color: "green", count: universe.filter((s) => bandForStore(s, activeQuadrantYear) === "high").length },
  ];
  const exportFourWalls = () => downloadExcel(
    `${analysisMetric}-${period}-${yearLabel(activeQuadrantYear)}`,
    ["CC", "TIENDA", "CADENA", ...analysisYears.map((y) => `${analysisLabel.toUpperCase()} ${yearLabel(y)}`), `VENTAS ${yearLabel(activeQuadrantYear)}`],
    analyzedStores
      .filter((s) => periodMetric(s, activeQuadrantYear).sales !== 0)
      .map((s) => [s.code, s.name, s.chain, ...analysisYears.map((y) => Math.round(analysisValue(s, y) / 1000)), Math.round(periodMetric(s, activeQuadrantYear).sales / 1000)]),
  );
  return (
    <>
      <div className="title">
        <div><i className="red">02</i><span><h2>{sectionTitle}</h2></span></div>
        <div className="title-actions"><strong className="neg">{risk.length} tiendas con alerta · {periodLabel}</strong><button className="export-button" onClick={exportFourWalls}>EXPORTAR A EXCEL</button></div>
      </div>
      {analysisMetric === "fourWalls" && derived > 0 && (
        <div className="data-warning compact-warning"><AlertTriangle /><span><b>{derived} tiendas usan respaldo en {yearLabel(activeQuadrantYear)} · {periodLabel}.</b> Se aplica la fórmula de negocio sólo cuando V devuelve error o vacío.</span></div>
      )}
      <section className="two">
        <section className="panel risk">
          <label>TIENDA CON {analysisLabel.toUpperCase()} NEGATIVA</label>
          <h3>Alertas críticas de {analysisLabel} · {periodLabel}</h3>
          <div className="scroll fw-scroll">
            <table className="compact-table">
              <thead><tr><th>TIENDA</th><th>CADENA</th>{analysisYears.map((y) => <th key={y}>{analysisMetric === "fourWalls" ? "FW" : "UTILIDAD"} {yearLabel(y)}</th>)}</tr></thead>
              <tbody>
                {risk.map((s) => (
                  <tr key={s.code} onClick={() => setSelected(s)} className="clickable-row">
                    <td><b>{s.name}</b><small>#{s.code}</small></td><td>{s.chain}</td>
                    {analysisYears.map((y) => {
                      const value = analysisValue(s, y);
                      return <td key={y} className={value < 0 ? "neg bold" : "pos"}>{money(value)}</td>;
                    })}
                  </tr>
                ))}
                {!risk.length && <tr><td colSpan={analysisYears.length + 2}>No hay alertas de {analysisLabel} en la selección.</td></tr>}
              </tbody>
            </table>
          </div>
        </section>
        <section className="panel quadrant-panel">
          <div className="panel-toolbar">
            <div><label>CUADRANTE {yearLabel(activeQuadrantYear)} · {periodLabel}</label><h3>Ventas vs {analysisLabel}</h3></div>
            <div className="quadrant-controls">
              <div className="profit-toggle" aria-label="Métrica de rentabilidad">
                <button className={analysisMetric === "fourWalls" ? "active" : ""} onClick={() => { setAnalysisMetric("fourWalls"); setFwBand(null); }}>FOUR WALLS</button>
                <button className={analysisMetric === "utility" ? "active" : ""} onClick={() => { setAnalysisMetric("utility"); setFwBand(null); }}>UTILIDAD</button>
              </div>
              <label className="year-select">AÑO<select value={activeQuadrantYear} onChange={(e) => setQuadrantYear(Number(e.target.value) as Year)}>{analysisYears.map((y) => <option key={y} value={y}>{yearLabel(y)}</option>)}</select><ChevronDown /></label>
            </div>
          </div>
          <div className="chart compact-chart">
            <ResponsiveContainer>
              <ScatterChart>
                <CartesianGrid stroke="#e7ebf1" />
                <XAxis type="number" dataKey="x" tickFormatter={(v) => Math.round(v / 1000).toLocaleString("es-CL")} />
                <YAxis type="number" dataKey="y" tickFormatter={(v) => Math.round(v / 1000).toLocaleString("es-CL")} />
                <ReferenceLine y={0} stroke="#d92d42" strokeDasharray="4 4" />
                <Tooltip content={<ChartTooltip  />} />
                <Scatter
                  data={points}
                  cursor="pointer"
                  onClick={(point: ScatterPointClick) => {
                    const store = point.payload?.store ?? point.store;
                    if (store) setSelected(store);
                  }}
                >
                  {points.map((p) => <Cell key={p.code} fill={p.y < 0 ? "#d92d42" : p.y < p.x * .03 ? "#e0a22f" : "#168a57"} />)}
                </Scatter>
              </ScatterChart>
            </ResponsiveContainer>
          </div>
          <p className="chart-help">Selecciona un punto para abrir el detalle financiero de la tienda.</p>
          <div className="quadrant-summary">
            {bands.map((band) => (
              <button
                key={band.id}
                className={`summary-band ${band.color} ${fwBand === band.id ? "active" : ""}`}
                onClick={() => setFwBand(fwBand === band.id ? null : band.id)}
                aria-pressed={fwBand === band.id}
              >
                <i>●</i><span><b>{band.count} tiendas</b><strong>{band.label}</strong><small>{band.help}</small></span>
              </button>
            ))}
          </div>
          {fwBand && <button className="clear-band" onClick={() => setFwBand(null)}>Quitar filtro de rentabilidad</button>}
        </section>
      </section>
      {selected && <StoreModal store={selected} onClose={() => setSelected(null)} />}
    </>
  );
}