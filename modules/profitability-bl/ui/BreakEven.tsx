/** Renderiza el análisis Break-Even usando las métricas y períodos recibidos. */
import { useState } from "react";
import { ChevronDown } from "lucide-react";

import type { ProfitMetric, StoreRow, Year } from "../domain/store-analysis";
import { downloadExcel } from "./download-excel";
import { money, pct, variation, yearLabel, years } from "./report-format";


export function BreakEven({ selection }: { selection: StoreRow[] }) {
  const [breakEvenMetric, setBreakEvenMetric] = useState<ProfitMetric>("fourWalls");
  const [breakEvenYear, setBreakEvenYear] = useState<Year>(2027);
  const metricValue = (store: StoreRow, year: Year) => breakEvenMetric === "utility" ? store.annual[year].utility : store.annual[year].fourWalls;
  const metricLabel = breakEvenMetric === "utility" ? "Utilidad" : "Four Walls";
  const scenarioLabel = `${breakEvenYear}S`;
  const overallSales = selection.reduce((a, s) => a + Math.max(0, s.annual[breakEvenYear].sales), 0);
  const overallMargin = selection.reduce((a, s) => a + Math.max(0, s.annual[breakEvenYear].margin), 0);
  const overallRate = overallSales ? overallMargin / overallSales : 0;
  const chainRate = (chain: string) => {
    const peers = selection.filter((s) => s.chain === chain && s.annual[breakEvenYear].sales > 0 && s.annual[breakEvenYear].margin > 0);
    const sales = peers.reduce((a, s) => a + s.annual[breakEvenYear].sales, 0);
    return sales ? peers.reduce((a, s) => a + s.annual[breakEvenYear].margin, 0) / sales : overallRate;
  };
  const rows = selection
    .filter((s) => (metricValue(s, breakEvenYear) ?? 0) < 0)
    .map((s) => {
      const current = s.annual[breakEvenYear];
      const currentResult = metricValue(s, breakEvenYear) ?? 0;
      const ownRate = current.sales > 0 && current.margin > 0 ? current.margin / current.sales : 0;
      const rate = ownRate || chainRate(s.chain);
      const targetMargin = current.margin - currentResult;
      const targetSales = rate > 0 ? Math.max(current.sales, targetMargin / rate) : 0;
      return {
        ...s,
        current,
        currentResult,
        rate,
        rateSource: ownRate ? "Margen tienda 2027P" : "Margen promedio cadena",
        targetMargin,
        targetSales,
        salesGap: targetSales - current.sales,
        growth: variation(targetSales, current.sales),
      };
    })
    .sort((a, b) => b.salesGap - a.salesGap);
  const totalLoss = rows.reduce((a, s) => a + s.currentResult, 0);
  const totalCurrentSales = rows.reduce((a, s) => a + s.current.sales, 0);
  const totalTargetSales = rows.reduce((a, s) => a + s.targetSales, 0);
  const totalTargetMargin = rows.reduce((a, s) => a + s.targetMargin, 0);
  const exportBreakEven = () => downloadExcel(
    `break-even-${breakEvenMetric}-${scenarioLabel}`,
    ["CC", "TIENDA", "CADENA", ...years.flatMap((y) => [`VENTA ${yearLabel(y)}`, `MARGEN % ${yearLabel(y)}`, `${metricLabel.toUpperCase()} ${yearLabel(y)}`]), `VENTA ${scenarioLabel}`, `MARGEN ${scenarioLabel}`, `MARGEN % ${scenarioLabel}`, "BRECHA VENTA", `${metricLabel.toUpperCase()} ${scenarioLabel}`],
    rows.map((s) => [
      s.code, s.name, s.chain,
      ...years.flatMap((y) => [Math.round(s.annual[y].sales / 1000), pct(s.annual[y].margin, s.annual[y].sales).toFixed(2), Math.round((metricValue(s, y) ?? 0) / 1000)]),
      Math.round(s.targetSales / 1000), Math.round(s.targetMargin / 1000), (s.rate * 100).toFixed(2), Math.round(s.salesGap / 1000), 0,
    ]),
  );
  return (
    <>
      <div className="title"><div><i>05</i><span><h2>Break-Even</h2><p>Simulación de punto cero para tiendas con {metricLabel.toLowerCase()} negativo en {yearLabel(breakEvenYear)}</p></span></div><div className="title-actions"><div className="quadrant-controls be-controls"><div className="profit-toggle"><button className={breakEvenMetric === "fourWalls" ? "active" : ""} onClick={() => setBreakEvenMetric("fourWalls")}>FOUR WALLS</button><button className={breakEvenMetric === "utility" ? "active" : ""} onClick={() => setBreakEvenMetric("utility")}>UTILIDAD</button></div><label className="year-select">AÑO<select value={breakEvenYear} onChange={(e) => setBreakEvenYear(Number(e.target.value) as Year)}>{years.map((y) => <option key={y} value={y}>{yearLabel(y)}</option>)}</select><ChevronDown /></label></div><strong className="neg">{rows.length} tiendas bajo punto de equilibrio</strong><button className="export-button" onClick={exportBreakEven}>EXPORTAR A EXCEL</button></div></div>
      <section className="be-kpis">
        <article><label>{metricLabel.toUpperCase()} NEGATIVO · {yearLabel(breakEvenYear)}</label><strong className="neg">{money(totalLoss)}</strong><span>universo simulado</span></article>
        <article><label>VENTA ACTUAL · {yearLabel(breakEvenYear)}</label><strong>{money(totalCurrentSales)}</strong><span>tiendas con pérdida</span></article>
        <article><label>VENTA REQUERIDA · {scenarioLabel}</label><strong>{money(totalTargetSales)}</strong><span>punto de equilibrio {metricLabel}</span></article>
        <article><label>BRECHA DE VENTA</label><strong className="pos">{money(totalTargetSales - totalCurrentSales)}</strong><span>incremento requerido</span></article>
      </section>
      <div className="be-method">
        <b>Metodología {scenarioLabel} · {metricLabel}:</b> costos y tasa de margen de {yearLabel(breakEvenYear)} constantes. Margen requerido = margen actual − {metricLabel.toLowerCase()} actual; venta requerida = margen requerido / tasa de margen. Si la tienda no tiene una tasa válida, se usa el promedio ponderado de su cadena.
      </div>
      <section className="panel be-panel">
        <div className="monitor-head"><div><label>SIMULACIÓN BREAK-EVEN · {metricLabel.toUpperCase()}</label><h3>Historia y escenario {scenarioLabel}</h3></div><span>Ordenado por mayor brecha de venta</span></div>
        <div className="scroll be-scroll">
          <table className="compact-table break-even-table">
            <thead>
              <tr>
                <th rowSpan={2}>TIENDA</th><th rowSpan={2}>CADENA</th>
                {years.map((y) => <th key={y} colSpan={3}>{yearLabel(y)}</th>)}
                <th colSpan={5} className="sim-head">{scenarioLabel} · PUNTO CERO {metricLabel.toUpperCase()}</th>
              </tr>
              <tr>
                {years.flatMap((y) => [<th key={`${y}-v`}>VENTA</th>,<th key={`${y}-m`}>MARGEN %</th>,<th key={`${y}-u`}>{metricLabel.toUpperCase()}</th>])}
                <th>VENTA</th><th>MARGEN</th><th>MARGEN %</th><th>BRECHA VENTA</th><th>{metricLabel.toUpperCase()}</th>
              </tr>
            </thead>
            <tbody>{rows.map((s) => <tr key={s.code}>
              <td><b>{s.name}</b><small>#{s.code} · {s.rateSource}</small></td><td>{s.chain}</td>
              {years.flatMap((y) => {
                const m = s.annual[y];
                return [
                  <td key={`${y}-v`}>{money(m.sales)}</td>,
                  <td key={`${y}-m`}>{pct(m.margin,m.sales).toFixed(2)}%</td>,
                  <td key={`${y}-u`} className={(metricValue(s, y) ?? 0) < 0 ? "neg" : "pos"}>{money(metricValue(s, y) ?? 0)}</td>,
                ];
              })}
              <td className="sim-cell"><b>{money(s.targetSales)}</b></td>
              <td className="sim-cell">{money(s.targetMargin)}</td>
              <td className="sim-cell">{(s.rate * 100).toFixed(2)}%</td>
              <td className="sim-cell"><b>{money(s.salesGap)}</b><small>{s.growth === null ? "Base sin venta" : `+${s.growth.toFixed(1)}%`}</small></td>
              <td className="sim-cell pos bold">{money(0)}</td>
            </tr>)}</tbody>
            <tfoot><tr className="grand-total"><td>TOTAL</td><td>{rows.length} tiendas</td><td colSpan={12}></td><td>{money(totalTargetSales)}</td><td>{money(totalTargetMargin)}</td><td>{pct(totalTargetMargin,totalTargetSales).toFixed(2)}%</td><td>{money(totalTargetSales-totalCurrentSales)}</td><td>{money(0)}</td></tr></tfoot>
          </table>
        </div>
      </section>
    </>
  );
}