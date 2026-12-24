/** Renderiza el resumen ejecutivo B&L; los cálculos y el orden de métricas vienen del modelo. */
"use client";

import { useState } from "react";
import {
  ChevronDown,
  Store,
} from "lucide-react";

import MonthPeriodFilter from "@/modules/shared/ui/MonthPeriodFilter";

import {
  addMetric,
  emptyMetric,
  type Metric,
  type StoreRow,
  type Year,
} from "../domain/store-analysis";
import {
  openingType,
  type ClassificationFilter,
} from "../domain/store-classification";
import {
  type FwBand,
  type ProfitMetric,
} from "../model/four-walls-analysis";
import {
  chainMetricOptions,
  chainOrder,
  executiveRows,
  type ChainMetric,
  type ExecutiveMetricRow,
} from "../model/executive-report";
import {
  monthOrder,
  monthPeriodOptions,
  monthShort,
  quarterMonths,
  type ReportPeriod,
  yearLabel,
  years,
} from "../model/report-periods";
import {
  money,
  pct,
} from "../model/report-formatters";
import { FourWalls } from "./FourWalls";
import { YoY } from "./YoY";

type ExecutiveProps = {
  selection: StoreRow[];
  universe: StoreRow[];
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

export function Executive({
  selection,
  universe,
  quadrantYear,
  setQuadrantYear,
  fwBand,
  setFwBand,
  analysisMetric,
  setAnalysisMetric,
}: ExecutiveProps) {
  const [chainMetric, setChainMetric] =
    useState<ChainMetric>("utility");
  const [period, setPeriod] = useState<ReportPeriod>("ANUAL");
  const [classification, setClassification] = useState<ClassificationFilter>("TOTAL");
  const [selectedMonths, setSelectedMonths] = useState<string[]>([]);
  const displayedYears: Year[] = years;
  const activeMonths = period === "ANUAL"
    ? classification === "TOTAL" ? [] : monthOrder
    : period === "MES" ? selectedMonths : quarterMonths[period];
  const metricForMonths = (store: StoreRow, year: Year, months: string[]) =>
    months.reduce((sum, month) => {
      const historicalScenario = `${year}R`;
      const isHistorical = year <= 2025;
      const monthlyMetrics = isHistorical
        ? store.realMonthly[historicalScenario] ?? {}
        : store.monthly[year] ?? {};
      const sourceClassification = isHistorical
        ? store.realMonthlyClassification[historicalScenario]?.[month]
        : openingType(store, year as 2026 | 2027, month);
      const monthClassification = isHistorical && (
        !sourceClassification ||
        sourceClassification === "SIN CLASIFICAR" ||
        sourceClassification === "REMODELACIÓN"
      )
        ? "SSS"
        : sourceClassification;

      return classification === "TOTAL" || monthClassification === classification
        ? addMetric(sum, monthlyMetrics[month] ?? emptyMetric())
        : sum;
    }, emptyMetric());
  const storeMetric = (store: StoreRow, year: Year) => {
    if (period === "ANUAL" && classification === "TOTAL") return store.annual[year];
    return metricForMonths(store, year, activeMonths);
  };
  const total = (ss: StoreRow[], y: Year) =>
    ss.reduce((a, s) => addMetric(a, storeMetric(s, y)), emptyMetric());
  const totals = displayedYears.map((y) => total(selection, y));
  const selectedMetricLabel = chainMetricOptions.find((x) => x.value === chainMetric)?.label ?? "Utilidad";
  const metricValue = (metric: Metric) =>
    chainMetric === "marginPct"
      ? pct(metric.margin, metric.sales)
      : Number(metric[chainMetric] ?? 0);
  const breakdownPeriods = period === "ANUAL"
    ? []
    : [
        ...activeMonths.map((month) => ({ id: month, label: monthShort[month], months: [month] })),
        ...(activeMonths.length > 1 ? [{ id: "TOTAL", label: "TOTAL", months: activeMonths }] : []),
      ];
  const breakdownTotals = displayedYears.map((year) =>
    breakdownPeriods.map((item) =>
      selection.reduce((sum, store) => addMetric(sum, metricForMonths(store, year, item.months)), emptyMetric())
    )
  );
  const metricContent = (
      row: ExecutiveMetricRow,
      metric: Metric,
      prior?: Metric,
    ) => {
      const value = metric[row.key] as number;
      const displayedValue = row.percent ? pct(metric.margin, metric.sales) : value;
      const rawSalesWeight = row.percent ? displayedValue : pct(value, metric.sales);
      const salesWeight = (["rent", "payroll", "operatingCost"] as (keyof Metric)[]).includes(row.key)
        ? Math.abs(rawSalesWeight)
        : rawSalesWeight;
      const priorValue = prior
        ? row.percent ? pct(prior.margin, prior.sales) : (prior[row.key] as number)
        : null;
      const dollarVariation = priorValue !== null && !row.percent
        ? displayedValue - priorValue
        : null;
      return (
        <div className="metric-cell-layout">
          <div className="metric-value-stack">
            <b>{row.percent ? `${displayedValue.toFixed(2)}%` : money(value)}</b>
            {priorValue !== null && <div className="metric-change-line">
              <YoY current={displayedValue} prior={priorValue} />
              {dollarVariation !== null && <small className={dollarVariation >= 0 ? "pos metric-dollar-change" : "neg metric-dollar-change"}>{money(dollarVariation)}</small>}
            </div>}
          </div>
          <small className="sales-weight">{salesWeight.toLocaleString("es-CL", { minimumFractionDigits: 1, maximumFractionDigits: 1 })}%</small>
        </div>
      );
    };
    return (
      <>
        <section className="executive-matrix panel">
          <div className="matrix-title">
            <div>
              <label>RESUMEN EJECUTIVO</label>
              <h2>Estado de resultados B&amp;L</h2>
            </div>
            <div className="matrix-actions">
              <div className="classification-filter" aria-label="Clasificación mensual de tiendas">
                {(["TOTAL", "SSS", "NS"] as ClassificationFilter[]).map((item) => (
                  <button key={item} className={classification === item ? "active" : ""} onClick={() => setClassification(item)}>{item}</button>
                ))}
              </div>
              <MonthPeriodFilter
                period={period}
                onPeriodChange={setPeriod}
                months={monthPeriodOptions}
                selectedMonths={selectedMonths}
                onSelectedMonthsChange={setSelectedMonths}
                ariaLabel="Periodo del informe"
                className="bl-quarter-filter"
              />
              <strong><Store /> {selection.filter((s) => storeMetric(s, 2027).sales !== 0).length} tiendas</strong>
            </div>
          </div>
          <div className="scroll matrix-scroll">
            {period === "ANUAL" ? (
              <table>
                <thead><tr><th>CONCEPTO</th>{displayedYears.map((y) => <th key={y}><span className="year-weight-heading"><b>{yearLabel(y)}</b><span className="weight-heading">PESO %</span></span></th>)}</tr></thead>
                <tbody>{executiveRows.map((row) => (
                  <tr key={row.label} className={row.percent ? "margin-rate-row" : row.key === "utility" ? "total-row" : row.key === "ebitda" ? "ebitda-row" : ""}>
                    <td>{row.label}</td>
                    {totals.map((metric, index) => <td key={displayedYears[index]} className="metric-cell">{metricContent(row, metric, index ? totals[index - 1] : undefined)}</td>)}
                  </tr>
                ))}</tbody>
              </table>
            ) : activeMonths.length === 0 ? (
              <div className="empty-period">SELECCIONA AL MENOS UN MES PARA GENERAR EL INFORME.</div>
            ) : (
              <table className="period-breakdown-table">
                <thead>
                  <tr><th rowSpan={2}>CONCEPTO</th>{displayedYears.map((year) => <th key={year} colSpan={breakdownPeriods.length}>{yearLabel(year)}</th>)}</tr>
                  <tr>{displayedYears.flatMap((year) => breakdownPeriods.map((item) => <th key={`${year}-${item.id}`} className={item.id === "TOTAL" ? "period-total-head" : ""}>{item.label}</th>))}</tr>
                </thead>
                <tbody>{executiveRows.map((row) => (
                  <tr key={row.label} className={row.percent ? "margin-rate-row" : row.key === "utility" ? "total-row" : row.key === "ebitda" ? "ebitda-row" : ""}>
                    <td>{row.label}</td>
                    {breakdownTotals.flatMap((yearMetrics, yearIndex) => yearMetrics.map((metric, periodIndex) => (
                      <td key={`${yearIndex}-${breakdownPeriods[periodIndex].id}`} className={`metric-cell ${breakdownPeriods[periodIndex].id === "TOTAL" ? "period-total-cell" : ""}`}>
                        {metricContent(row, metric, yearIndex > 0 ? breakdownTotals[yearIndex - 1][periodIndex] : undefined)}
                      </td>
                    )))}
                  </tr>
                ))}</tbody>
              </table>
            )}
          </div>
          <div className="chain-divider">
            <div><h3>APERTURA POR CADENA</h3><span>Totales por cadena reconciliados con el resumen ejecutivo</span></div>
            <label className="metric-select">ÍTEM A MEDIR<select value={chainMetric} onChange={(event) => setChainMetric(event.target.value as ChainMetric)}>{chainMetricOptions.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}</select><ChevronDown /></label>
          </div>
          <div className="scroll matrix-scroll">
            <table>
              <thead><tr><th>CADENA</th>{displayedYears.map((y) => <th key={y}>{yearLabel(y)}</th>)}</tr></thead>
              <tbody>
                {chainOrder.filter((chain) => selection.some((store) => store.chain === chain)).map((chain) => {
                  const chainStores = selection.filter((s) => s.chain === chain);
                  return (
                    <tr key={chain}>
                      <td>{chain}</td>
                      {displayedYears.map((y, i) => {
                        const t = total(chainStores, y);
                        const prev = i ? total(chainStores, displayedYears[i - 1]) : null;
                        const value = metricValue(t);
                        return (
                          <td key={y}>
                            <b>{chainMetric === "marginPct" ? `${value.toFixed(2)}%` : money(value)}</b>
                            <small>{selectedMetricLabel}</small>
                            {prev && <YoY current={value} prior={metricValue(prev)} />}
                          </td>
                        );
                      })}
                    </tr>
                  );
                })}
                <tr className="grand-total">
                  <td>TOTAL</td>
                  {totals.map((t, i) => {
                    const value = metricValue(t);
                    return <td key={displayedYears[i]}><b>{chainMetric === "marginPct" ? `${value.toFixed(2)}%` : money(value)}</b><small>{selectedMetricLabel}</small></td>;
                  })}
                </tr>
              </tbody>
            </table>
          </div>
        </section>
        <FourWalls universe={universe} period={period} classification={classification} periodMetric={storeMetric} quadrantYear={quadrantYear} setQuadrantYear={setQuadrantYear} fwBand={fwBand} setFwBand={setFwBand} analysisMetric={analysisMetric} setAnalysisMetric={setAnalysisMetric} />
      </>
    );
}
