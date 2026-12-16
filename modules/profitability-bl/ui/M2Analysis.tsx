/** Presenta el análisis de ventas y rentabilidad por superficie de tienda. */
import { AlertTriangle, ChevronDown, Download } from "lucide-react";
import { useMemo, useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import MonthPeriodFilter from "@/modules/shared/ui/MonthPeriodFilter";
import { useProfitabilityBlData } from "../context/profitability-bl-data-context";
import {
  addMetric,
  emptyMetric,
  normalizeStoreKey,
  type StoreRow,
  type Year,
} from "../domain/store-analysis";
import { downloadExcel } from "./download-excel";
import { pct, yearLabel, years } from "./report-format";
import {
  monthPeriodOptions,
  monthShort,
  quarterMonths,
  type ReportPeriod,
} from "../model/report-periods";
export function M2Analysis({ selection }: { selection: StoreRow[] }) {
  const { storeM2, catM2SnapshotStores, catM2SnapshotTotals } = useProfitabilityBlData();
  const [m2Year, setM2Year] = useState<Year>(2027);
  const [m2Period, setM2Period] = useState<ReportPeriod>("ANUAL");
  const [m2Months, setM2Months] = useState<string[]>([]);

  const activeM2Months = m2Period === "ANUAL" ? [] : m2Period === "MES" ? m2Months : quarterMonths[m2Period];
  const m2PeriodLabel = m2Period === "ANUAL"
    ? yearLabel(m2Year)
    : m2Period === "MES"
      ? `${yearLabel(m2Year)} · ${m2Months.length === 1 ? monthShort[m2Months[0]] : `${m2Months.length} meses`}`
      : `${yearLabel(m2Year)} · ${m2Period}`;
  const metricForM2Period = (store: StoreRow) => {
    if (m2Period === "ANUAL") return store.annual[m2Year];
    if (m2Year !== 2026 && m2Year !== 2027) return emptyMetric();
    return activeM2Months.reduce((sum, month) => addMetric(sum, store.monthly[m2Year][month] ?? emptyMetric()), emptyMetric());
  };
  const selectM2Period = (period: ReportPeriod) => {
    setM2Period(period);
    if (period !== "ANUAL" && m2Year !== 2026 && m2Year !== 2027) setM2Year(2027);
  };
  const m2ByCode = useMemo(() => new Map(storeM2.map((row) => [normalizeStoreKey(row.code), row])), [storeM2]);
  const m2ByName = useMemo(() => new Map(storeM2.map((row) => [normalizeStoreKey(row.name), row])), [storeM2]);
  const rows = selection.map((store) => {
    const source = m2ByCode.get(normalizeStoreKey(store.code)) ?? m2ByName.get(normalizeStoreKey(store.name));
    const squareMeters = source?.squareMeters ?? 0;
    return { ...store, metric: metricForM2Period(store), squareMeters };
  });
  const matched = rows.filter((row) => row.squareMeters > 0);
  const missing = rows.filter((row) => row.squareMeters <= 0);
  const totalM2 = matched.reduce((sum, row) => sum + row.squareMeters, 0);
  const totals = matched.reduce((sum, row) => addMetric(sum, row.metric), emptyMetric());
  const perM2 = (value: number, squareMeters: number) => squareMeters ? value / squareMeters : 0;
  const m2Money = (value: number) => `${value < 0 ? "-" : ""}$${(Math.abs(value) / 1000).toLocaleString("es-CL", { minimumFractionDigits: 1, maximumFractionDigits: 1 })}`;
  const exportM2 = () => downloadExcel(
    `analisis-m2-tiendas-${yearLabel(m2Year)}-${m2Period.toLowerCase()}`,
    ["CC", "TIENDA", "CADENA", "M2", "VENTA", "VENTA / M2", "MARGEN", "MARGEN / M2", "MARGEN %", "ARRIENDO", "ARRIENDO / M2", "REMUNERACIONES", "REMUNERACIONES / M2", "GASTOS GENERALES", "GASTOS GENERALES / M2", "COSTO OPERACIONAL", "COSTO OPERACIONAL / M2", "RESULTADO OPERACIONAL", "RESULTADO OPERACIONAL / M2", "RESULTADO NO OPERACIONAL", "RESULTADO NO OPERACIONAL / M2", "EBITDA", "EBITDA / M2", "UTILIDAD", "UTILIDAD / M2", "FOUR WALLS", "FOUR WALLS / M2"],
    matched.map((row) => [
      row.code, row.name, row.chain, row.squareMeters,
      row.metric.sales, perM2(row.metric.sales, row.squareMeters),
      row.metric.margin, perM2(row.metric.margin, row.squareMeters), pct(row.metric.margin, row.metric.sales).toFixed(2),
      row.metric.rent, perM2(row.metric.rent, row.squareMeters),
      row.metric.payroll, perM2(row.metric.payroll, row.squareMeters),
      row.metric.general, perM2(row.metric.general, row.squareMeters),
      row.metric.operatingCost, perM2(row.metric.operatingCost, row.squareMeters),
      row.metric.operatingResult, perM2(row.metric.operatingResult, row.squareMeters),
      row.metric.nonOperating, perM2(row.metric.nonOperating, row.squareMeters),
      row.metric.ebitda, perM2(row.metric.ebitda, row.squareMeters),
      row.metric.utility, perM2(row.metric.utility, row.squareMeters),
      row.metric.fourWalls ?? 0, perM2(row.metric.fourWalls ?? 0, row.squareMeters),
    ]),
  );
  const chartRows = [...matched]
    .filter((row) => row.metric.sales !== 0)
    .sort((a, b) => perM2(b.metric.sales, b.squareMeters) - perM2(a.metric.sales, a.squareMeters))
    .slice(0, 12)
    .map((row) => ({ name: row.name, sales: perM2(row.metric.sales, row.squareMeters) / 1000, margin: perM2(row.metric.margin, row.squareMeters) / 1000 }));
  const catSnapshotVisible = selection.some((store) => store.chain === "Caterpillar");
  const catActiveStores = catM2SnapshotStores.filter((store) => store.sales > 0);
  const catSalesPerM2Benchmark = catM2SnapshotTotals.sales * 1000 / catM2SnapshotTotals.squareMeters;
  const correlation = (xValues: number[], yValues: number[]) => {
    const xMean = xValues.reduce((sum, value) => sum + value, 0) / xValues.length;
    const yMean = yValues.reduce((sum, value) => sum + value, 0) / yValues.length;
    const numerator = xValues.reduce((sum, value, index) => sum + (value - xMean) * (yValues[index] - yMean), 0);
    const xVariance = xValues.reduce((sum, value) => sum + (value - xMean) ** 2, 0);
    const yVariance = yValues.reduce((sum, value) => sum + (value - yMean) ** 2, 0);
    return xVariance && yVariance ? numerator / Math.sqrt(xVariance * yVariance) : 0;
  };
  const catAreaResultCorrelation = correlation(
    catActiveStores.map((store) => store.squareMeters),
    catActiveStores.map((store) => store.operatingResult),
  );
  const catAreaSalesDensityCorrelation = correlation(
    catActiveStores.map((store) => store.squareMeters),
    catActiveStores.map((store) => store.salesPerM2),
  );
  const catClusterForStore = (store: (typeof catM2SnapshotStores)[number]) => {
    if (store.sales === 0) return "S";
    if (store.operatingResult > 0) return store.salesPerM2 >= catSalesPerM2Benchmark ? "A" : "B";
    return store.salesPerM2 >= catSalesPerM2Benchmark ? "C" : "D";
  };
  const catClusterOrder = ["A", "B", "C", "D"];
  const catClusters = catClusterOrder.map((cluster) => {
    const storesInCluster = catM2SnapshotStores.filter((store) => catClusterForStore(store) === cluster);
    const clusterArea = storesInCluster.reduce((sum, store) => sum + store.squareMeters, 0);
    const clusterSales = storesInCluster.reduce((sum, store) => sum + store.sales, 0);
    const clusterResult = storesInCluster.reduce((sum, store) => sum + store.operatingResult, 0);
    const mixStores = storesInCluster.filter((store) => store.productMix !== null);
    const averageMix = [0, 1, 2].map((index) => mixStores.length
      ? mixStores.reduce((sum, store) => sum + (store.productMix?.[index] ?? 0), 0) / mixStores.length
      : 0);
    return {
      id: cluster,
      stores: storesInCluster,
      count: storesInCluster.length,
      area: clusterArea,
      salesPerM2: clusterArea ? clusterSales * 1000 / clusterArea : 0,
      operatingResult: clusterResult,
      mix: averageMix,
    };
  });
  const catInactiveStore = catM2SnapshotStores.find((store) => store.sales === 0);
  const catFormatNumber = (value: number) => Math.round(value).toLocaleString("es-CL");
  const exportCatM2 = () => downloadExcel(
    "cat-analisis-m2-2025",
    ["TIENDA", "CLUSTER", "M2", "VENTA", "VENTA / M2", "RESULTADO OPERACIONAL", "RESULTADO OPERACIONAL / M2", "CALZADO %", "VESTUARIO %", "ACCESORIOS %"],
    catM2SnapshotStores.map((store) => [
      store.name,
      catClusterForStore(store),
      store.squareMeters,
      store.sales,
      store.salesPerM2,
      store.operatingResult,
      store.operatingResultPerM2,
      ...(store.productMix ?? ["", "", ""]),
    ]),
  );
  return (
    <>
      <div className="title m2-title"><div><i>M2</i><span><h2>Productividad por metro cuadrado</h2><p>Venta, margen, arriendo y estructura completa del resultado normalizada por superficie</p></span></div><div className="title-actions m2-title-actions"><label className="year-select">AÑO<select value={m2Year} onChange={(e) => setM2Year(Number(e.target.value) as Year)}>{(m2Period === "ANUAL" ? years : ([2026, 2027] as Year[])).map((year) => <option key={year} value={year}>{yearLabel(year)}</option>)}</select><ChevronDown /></label><MonthPeriodFilter period={m2Period} onPeriodChange={selectM2Period} months={monthPeriodOptions} selectedMonths={m2Months} onSelectedMonthsChange={setM2Months} ariaLabel="Periodo del análisis M2" /><button className="export-button" onClick={exportM2} disabled={!matched.length}><Download /> EXPORTAR DETALLE EXCEL</button></div></div>
      <section className="m2-kpis">
        <article><label>SUPERFICIE ANALIZADA</label><strong>{totalM2.toLocaleString("es-CL", { maximumFractionDigits: 1 })} m²</strong><span>{matched.length} tiendas con superficie</span></article>
        <article><label>VENTA / M²</label><strong>{m2Money(perM2(totals.sales, totalM2))}</strong><span>MM$ por m² · {m2PeriodLabel}</span></article>
        <article><label>MARGEN / M²</label><strong>{m2Money(perM2(totals.margin, totalM2))}</strong><span>{pct(totals.margin, totals.sales).toFixed(1)}% sobre venta</span></article>
        <article><label>ARRIENDO / M²</label><strong className="neg">{m2Money(perM2(totals.rent, totalM2))}</strong><span>costo del período por m²</span></article>
        <article><label>UTILIDAD / M²</label><strong className={totals.utility >= 0 ? "pos" : "neg"}>{m2Money(perM2(totals.utility, totalM2))}</strong><span>resultado final por m²</span></article>
      </section>
      {catSnapshotVisible && <section className="m2-cat-analysis">
        <div className="m2-cat-heading"><div><label>DECISIÓN COMERCIAL · B&L</label><h3>CAT · desempeño por m² y mix de producto</h3><p>Corte 2025 del archivo recibido · unidades informadas por la fuente · el mix no cambia con el período del filtro superior</p></div><div className="m2-cat-heading-actions"><details className="m2-cat-decision"><summary>¿Conviene aumentar los m²?<ChevronDown /></summary><div><b>Respuesta ejecutiva: no como regla general.</b><p>La correlación entre superficie y ROP total es {catAreaResultCorrelation.toFixed(2)}; entre superficie y venta/m² es {catAreaSalesDensityCorrelation.toFixed(2)}. El corte no demuestra que una tienda de mayor tamaño sea más rentable. Una ampliación solo debiera aprobarse cuando el margen incremental esperado cubra el arriendo y los demás costos adicionales del espacio.</p><small>Validar por local: venta incremental/m² · margen incremental · arriendo/m² · ROP posterior a la ampliación.</small></div></details><button className="export-button" onClick={exportCatM2}><Download /> EXPORTAR CAT 2025</button></div></div>
        <div className="m2-cat-kpis">
          <div><label>TIENDAS RENTABLES</label><strong>27 / 35</strong><span>8 tiendas con ROP negativo</span></div>
          <div><label>VENTA / M² DE RED</label><strong>{catFormatNumber(catSalesPerM2Benchmark)}</strong><span>referencia ponderada 2025</span></div>
          <div><label>ROP / M² DE RED</label><strong>{catFormatNumber(catM2SnapshotTotals.operatingResult * 1000 / catM2SnapshotTotals.squareMeters)}</strong><span>resultado operacional ponderado</span></div>
          <div><label>TIENDA SIN VENTA</label><strong>{catInactiveStore?.name.replace("CAT ", "") ?? "—"}</strong><span>mix no informado en la fuente</span></div>
        </div>
        <div className="m2-cat-section-head"><div><label>SEGMENTACIÓN DE LA RED</label><h4>Clústeres por productividad y ROP</h4></div><span>Referencia de venta/m²: {catFormatNumber(catSalesPerM2Benchmark)} · ROP positivo/negativo</span></div>
        <div className="scroll m2-cat-scroll"><table className="detail-table compact-table m2-cat-clusters"><thead><tr><th>GRUPO</th><th>CRITERIO</th><th>TIENDAS</th><th>VENTA / M²</th><th>ROP AGREGADO</th><th>CALZADO</th><th>VESTUARIO</th><th>ACCESORIOS</th></tr></thead><tbody>{catClusters.map((cluster) => <tr key={cluster.id}><td><b className={`m2-cat-badge cluster-${cluster.id}`}>{cluster.id}</b></td><td>{({ A: "Rentable · productividad sobre red", B: "Rentable · productividad bajo red", C: "Pérdida · productividad sobre red", D: "Pérdida · productividad bajo red" })[cluster.id as "A" | "B" | "C" | "D"]}</td><td>{cluster.count}</td><td>{cluster.count ? catFormatNumber(cluster.salesPerM2) : "—"}</td><td className={cluster.operatingResult >= 0 ? "pos" : "neg"}>{cluster.count ? catFormatNumber(cluster.operatingResult) : "—"}</td><td>{cluster.count ? `${(cluster.mix[0] ?? 0).toFixed(1)}%` : "—"}</td><td>{cluster.count ? `${(cluster.mix[1] ?? 0).toFixed(1)}%` : "—"}</td><td>{cluster.count ? `${(cluster.mix[2] ?? 0).toFixed(1)}%` : "—"}</td></tr>)}</tbody></table></div>
        <p className="m2-cat-mix-note">El mix por sí solo no explica el resultado: en este corte la participación promedio de calzado varía poco entre grupos rentables y deficitarios. Contrastar cada categoría con margen, rotación y venta/m² antes de cambiar surtido o espacio.</p>
        <div className="m2-cat-section-head"><div><label>TIENDAS CAT · 2025</label><h4>Detalle y clasificación</h4></div><span>Promedio de red ponderado · fuente: análisis CAT m² 2025</span></div>
        <div className="scroll m2-cat-scroll"><table className="detail-table compact-table m2-cat-table"><thead><tr><th>TIENDA</th><th>GRUPO</th><th>M²</th><th>VENTA / M²</th><th>ROP</th><th>ROP / M²</th><th>CALZADO</th><th>VESTUARIO</th><th>ACCESORIOS</th></tr></thead><tbody>{[...catM2SnapshotStores].sort((a, b) => b.salesPerM2 - a.salesPerM2).map((store) => <tr key={store.name}><td><b>{store.name}</b></td><td><b className={`m2-cat-badge cluster-${catClusterForStore(store)}`}>{catClusterForStore(store)}</b></td><td>{store.squareMeters}</td><td>{catFormatNumber(store.salesPerM2)}</td><td className={store.operatingResult >= 0 ? "pos" : "neg"}>{catFormatNumber(store.operatingResult)}</td><td className={store.operatingResultPerM2 >= 0 ? "pos" : "neg"}>{catFormatNumber(store.operatingResultPerM2)}</td>{store.productMix ? store.productMix.map((share, index) => <td key={`${store.name}-${index}`}>{share}%</td>) : <td colSpan={3}>Sin mix informado</td>}</tr>)}</tbody></table></div>
      </section>}
      {missing.length > 0 && <div className="data-warning compact-warning"><AlertTriangle /><span><b>{missing.length} tiendas sin M2 homologado.</b> Se excluyen de los indicadores por superficie hasta completar el cruce en la hoja maestra.</span></div>}
      <section className="panel m2-chart-panel"><div className="monitor-head"><div><label>PRODUCTIVIDAD COMERCIAL</label><h3>Top tiendas por venta / m²</h3></div><span>Valores en MM$ por m² · {m2PeriodLabel}</span></div><div className="m2-chart"><ResponsiveContainer width="100%" height="100%"><BarChart data={chartRows} layout="vertical" margin={{ left: 36, right: 24 }}><CartesianGrid stroke="#e7ebf1" horizontal={false} /><XAxis type="number" /><YAxis type="category" dataKey="name" width={150} tick={{ fontSize: 9 }} /><Tooltip formatter={(value) => [`$${Number(value).toFixed(1)}`, "MM$ / m²"]} /><Legend /><Bar dataKey="sales" name="Venta / m²" fill="#285eb2" radius={[0, 4, 4, 0]} /><Bar dataKey="margin" name="Margen / m²" fill="#18a06b" radius={[0, 4, 4, 0]} /></BarChart></ResponsiveContainer></div></section>
      <section className="panel m2-table-panel"><div className="monitor-head"><div><label>DETALLE POR TIENDA</label><h3>EERR normalizado por superficie</h3></div><span>{matched.length} tiendas · usa scroll horizontal para ver todos los ítems</span></div><div className="scroll m2-scroll"><table className="detail-table compact-table"><thead><tr><th>TIENDA</th><th>CADENA</th><th>M²</th><th>VENTA / M²</th><th>MARGEN / M²</th><th>MARGEN %</th><th>ARRIENDO / M²</th><th>REMUN. / M²</th><th>G. GENERALES / M²</th><th>COSTO OP. / M²</th><th>RESULTADO OP. / M²</th><th>EBITDA / M²</th><th>UTILIDAD / M²</th><th>FOUR WALLS / M²</th></tr></thead><tbody>{matched.sort((a, b) => perM2(b.metric.sales, b.squareMeters) - perM2(a.metric.sales, a.squareMeters)).map((row) => <tr key={row.code}><td><b>{row.name}</b><small>#{row.code}</small></td><td>{row.chain}</td><td><b>{row.squareMeters.toLocaleString("es-CL", { maximumFractionDigits: 1 })}</b></td><td>{m2Money(perM2(row.metric.sales, row.squareMeters))}</td><td>{m2Money(perM2(row.metric.margin, row.squareMeters))}</td><td>{pct(row.metric.margin, row.metric.sales).toFixed(1)}%</td><td className="neg">{m2Money(perM2(row.metric.rent, row.squareMeters))}</td><td className="neg">{m2Money(perM2(row.metric.payroll, row.squareMeters))}</td><td>{m2Money(perM2(row.metric.general, row.squareMeters))}</td><td className="neg">{m2Money(perM2(row.metric.operatingCost, row.squareMeters))}</td><td className={row.metric.operatingResult >= 0 ? "pos" : "neg"}>{m2Money(perM2(row.metric.operatingResult, row.squareMeters))}</td><td className={row.metric.ebitda >= 0 ? "pos" : "neg"}>{m2Money(perM2(row.metric.ebitda, row.squareMeters))}</td><td className={row.metric.utility >= 0 ? "pos bold" : "neg bold"}>{m2Money(perM2(row.metric.utility, row.squareMeters))}</td><td className={(row.metric.fourWalls ?? 0) >= 0 ? "pos" : "neg"}>{m2Money(perM2(row.metric.fourWalls ?? 0, row.squareMeters))}</td></tr>)}</tbody></table></div></section>
    </>
  );
}
