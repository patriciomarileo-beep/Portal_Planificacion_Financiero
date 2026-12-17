/** Renderiza el monitor de tiendas con sus filtros, alertas e indicadores. */
"use client";

import { useMemo, useState } from "react";

import { useProfitabilityBlData } from "../context/profitability-bl-data-context";
import {
  normalizeStoreKey,
  type StoreRow,
} from "../domain/store-analysis";
import {
  openingType,
  type ClassificationFilter,
} from "../domain/store-classification";
import type { StoreClassification } from "../domain/profitability-bl-data";
import {
  monthOrder,
  monthShort,
  years,
} from "../model/report-periods";

type MonitorFilter = "TOTAL" | "CHAIN_OTHER" | "DUPLICATE" | "ACTIVE_YEAR" | "NO_CONTRACT" | "NO_M2" | "SSS_YEAR" | "NS_YEAR" | "REMODELED";

const classificationClass = (classification: string) =>
  classification
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase();
const mallOf = (name: string) => {
  const cleaned = name
    .replace(/^(H\.P\.|HUSH PUPPIES|HPK|D\.HOUSE|DH|RKF|ROCKFORD|MERRELL|COLUMBIA|VANS|CROCS|LOP|SE|SHOE EXPRESS|7VEINTE|BSOUL|CATERPILLAR|CAT)\s*/i, "")
    .trim();
  return cleaned || "Pendiente";
};

export function StoreMonitor({ selection }: { selection: StoreRow[] }) {
  const { storeM2, storeContractEnd } = useProfitabilityBlData();
  const [classificationFilter, setClassificationFilter] = useState<ClassificationFilter>("TOTAL");
  const [monitorFilter, setMonitorFilter] = useState<MonitorFilter>("TOTAL");
  const [monitorYear, setMonitorYear] = useState<2026 | 2027>(2027);
  const m2ByCode = useMemo(() => new Map(storeM2.map((row) => [normalizeStoreKey(row.code), row])), [storeM2]);
  const m2ByName = useMemo(() => new Map(storeM2.map((row) => [normalizeStoreKey(row.name), row])), [storeM2]);
  const duplicateNames = new Set(
    selection
      .filter((s, _, all) => all.filter((x) => x.name.trim().toUpperCase() === s.name.trim().toUpperCase()).length > 1)
      .map((s) => s.name.trim().toUpperCase()),
  );
  const rows = selection.map((s) => {
    const active = years.filter((y) => Math.abs(s.annual[y].sales) > 0);
    const contractEnd = storeContractEnd[s.code] ?? null;
    const m2Source = m2ByCode.get(normalizeStoreKey(s.code)) ?? m2ByName.get(normalizeStoreKey(s.name));
    const squareMeters = m2Source?.squareMeters ?? 0;
    const issues = [
      s.chain === "OTROS" ? "Revisar cadena" : "",
      mallOf(s.name) === "Pendiente" ? "Completar mall" : "",
      duplicateNames.has(s.name.trim().toUpperCase()) ? "Nombre duplicado" : "",
      !active.length ? "Sin ventas" : "",
      !contractEnd && s.annual[monitorYear].sales !== 0 ? "Falta fecha contrato" : "",
    ].filter(Boolean);
    return { ...s, mall: mallOf(s.name), contractEnd, active, issues, squareMeters };
  });
  const hasClassificationInYear = (
    store: StoreRow,
    year: 2026 | 2027,
    classification: StoreClassification,
  ) => monthOrder.some(
    (month) => openingType(store, year, month) === classification,
  );
  const hasNsInYear = (store: StoreRow, year: 2026 | 2027) =>
    hasClassificationInYear(store, year, "NS");
  const nsMonthsInYear = (store: StoreRow, year: 2026 | 2027) =>
    monthOrder.filter((month) => openingType(store, year, month) === "NS");
  const isRemodeled = (store: StoreRow, year: 2026 | 2027) =>
    hasClassificationInYear(store, year, "REMODELACIÓN");
  const classificationCounts = {
    2026: {
      ns: rows.filter((store) => hasNsInYear(store, 2026)).length,
      sss: rows.filter((store) => !hasNsInYear(store, 2026)).length,
    },
    2027: {
      ns: rows.filter((store) => hasNsInYear(store, 2027)).length,
      sss: rows.filter((store) => !hasNsInYear(store, 2027)).length,
    },
  };
  const pending = rows.filter((r) => r.issues.length);
  const monitorRows = rows.filter((store) => {
    if (monitorFilter === "TOTAL") return true;
    if (monitorFilter === "CHAIN_OTHER") return store.chain === "OTROS";
    if (monitorFilter === "DUPLICATE") return duplicateNames.has(store.name.trim().toUpperCase());
    if (monitorFilter === "ACTIVE_YEAR") return store.annual[monitorYear].sales !== 0;
    if (monitorFilter === "NO_CONTRACT") return !store.contractEnd && store.annual[monitorYear].sales !== 0;
    if (monitorFilter === "NO_M2") return store.squareMeters <= 0;
    if (monitorFilter === "SSS_YEAR") return !hasNsInYear(store, monitorYear);
    if (monitorFilter === "NS_YEAR") return hasNsInYear(store, monitorYear);
    return isRemodeled(store, monitorYear);
  });
  const visibleRows = classificationFilter === "TOTAL"
    ? monitorRows
    : monitorRows.filter((store) => ([2026, 2027] as const).some(
        (year) => hasClassificationInYear(store, year, classificationFilter),
      ));
  const selectMonitorFilter = (filter: MonitorFilter) => {
    setMonitorFilter((current) => current === filter && filter !== "TOTAL" ? "TOTAL" : filter);
    setClassificationFilter("TOTAL");
  };
  return (
    <>
      <div className="title"><div><i>04</i><span><h2>Monitor maestro de tiendas</h2><p>Control preliminar para cuadratura de tiendas, cadenas y mall / ubicación</p></span></div><div className="monitor-year-control"><div className="classification-filter" aria-label="Año del monitor">{([2026, 2027] as const).map((year) => <button type="button" key={year} className={monitorYear === year ? "active" : ""} onClick={() => { setMonitorYear(year); setMonitorFilter("TOTAL"); setClassificationFilter("TOTAL"); }}>{year === 2026 ? "2026E" : "2027P"}</button>)}</div><strong>{pending.length} registros por revisar</strong></div></div>
      <section className="monitor-kpis">
        <button type="button" className={`monitor-kpi ${monitorFilter === "TOTAL" ? "active" : ""}`} onClick={() => selectMonitorFilter("TOTAL")}><label>TIENDAS / CC</label><strong>{rows.length}</strong><span>registros únicos</span></button>
        <button type="button" className={`monitor-kpi ${monitorFilter === "CHAIN_OTHER" ? "active" : ""}`} onClick={() => selectMonitorFilter("CHAIN_OTHER")}><label>CADENA OTROS</label><strong>{rows.filter((r) => r.chain === "OTROS").length}</strong><span>requieren clasificación</span></button>
        <button type="button" className={`monitor-kpi ${monitorFilter === "DUPLICATE" ? "active" : ""}`} onClick={() => selectMonitorFilter("DUPLICATE")}><label>NOMBRES DUPLICADOS</label><strong>{duplicateNames.size}</strong><span>posibles homologaciones</span></button>
        <button type="button" className={`monitor-kpi ${monitorFilter === "ACTIVE_YEAR" ? "active" : ""}`} onClick={() => selectMonitorFilter("ACTIVE_YEAR")}><label>ACTIVAS {monitorYear === 2026 ? "2026E" : "2027P"}</label><strong>{rows.filter((r) => r.annual[monitorYear].sales !== 0).length}</strong><span>con venta anual</span></button>
        <button type="button" className={`monitor-kpi ${monitorFilter === "NO_CONTRACT" ? "active" : ""}`} onClick={() => selectMonitorFilter("NO_CONTRACT")}><label>SIN FECHA CONTRATO</label><strong>{rows.filter((r) => !r.contractEnd && r.annual[monitorYear].sales !== 0).length}</strong><span>activas en el año seleccionado</span></button>
        <button type="button" className={`monitor-kpi missing-m2 ${monitorFilter === "NO_M2" ? "active" : ""}`} onClick={() => selectMonitorFilter("NO_M2")}><label>TIENDAS SIN M²</label><strong>{rows.filter((r) => r.squareMeters <= 0).length}</strong><span>requieren completar superficie</span></button>
        <button type="button" className={`monitor-kpi classification-kpi sss ${monitorFilter === "SSS_YEAR" ? "active" : ""}`} onClick={() => selectMonitorFilter("SSS_YEAR")}><label>SSS {monitorYear === 2026 ? "2026E" : "2027P"}</label><strong>{classificationCounts[monitorYear].sss}</strong><span>SSS los 12 meses</span></button>
        <button type="button" className={`monitor-kpi classification-kpi ns ${monitorFilter === "NS_YEAR" ? "active" : ""}`} onClick={() => selectMonitorFilter("NS_YEAR")}><label>NS {monitorYear === 2026 ? "2026E" : "2027P"}</label><strong>{classificationCounts[monitorYear].ns}</strong><span>al menos un mes NS</span></button>
        <button type="button" className={`monitor-kpi remodeled ${monitorFilter === "REMODELED" ? "active" : ""}`} onClick={() => selectMonitorFilter("REMODELED")}><label>REMODELADAS {monitorYear === 2026 ? "2026E" : "2027P"}</label><strong>{rows.filter((r) => isRemodeled(r, monitorYear)).length}</strong><span>entre 1 y 3 meses NS</span></button>
      </section>
      <section className="panel monitor-panel">
        <div className="monitor-head">
          <div><label>BASE DE CONTROL</label><h3>Listado de tiendas</h3></div>
          <div className="monitor-head-actions">
            <div className="classification-filter" aria-label="Filtrar clasificación del monitor">
              {(["TOTAL", "SSS", "NS", "REMODELACIÓN"] as ClassificationFilter[]).map((item) => (
                <button key={item} className={classificationFilter === item ? "active" : ""} onClick={() => setClassificationFilter(item)}>{item}</button>
              ))}
            </div>
            <span>{visibleRows.length} tiendas · clasificación mensual 2026–2027</span>
          </div>
        </div>
        <div className="scroll monitor-scroll">
          <table className="detail-table compact-table">
            <thead>
              <tr><th rowSpan={2}>CC REPORTE</th><th rowSpan={2}>TIENDA HOMOLOGADA</th><th rowSpan={2}>CADENA</th><th rowSpan={2}>MALL / UBICACIÓN</th><th rowSpan={2}>M²</th><th rowSpan={2}>MESES NS {monitorYear}</th><th rowSpan={2}>FIN CONTRATO</th><th colSpan={12}>CLASIFICACIÓN 2026E</th><th colSpan={12}>CLASIFICACIÓN 2027P</th><th rowSpan={2}>ESTADO CONTROL</th></tr>
              <tr>{([2026, 2027] as const).flatMap((year) => monthOrder.map((month) => <th key={`${year}-${month}`}>{monthShort[month]}</th>))}</tr>
            </thead>
            <tbody>{visibleRows.map((s) => <tr key={s.code}>
              <td><b>{s.code}</b></td><td><b>{s.name}</b></td><td className={s.chain === "OTROS" ? "neg bold" : ""}>{s.chain}</td><td>{s.mall}</td><td className={s.squareMeters <= 0 ? "missing-m2" : ""}>{s.squareMeters > 0 ? s.squareMeters.toLocaleString("es-CL", { maximumFractionDigits: 1 }) : "SIN M²"}</td><td>{nsMonthsInYear(s, monitorYear).length ? nsMonthsInYear(s, monitorYear).map((month) => monthShort[month]).join(" · ") : "—"}</td><td className={!s.contractEnd && s.annual[monitorYear].sales !== 0 ? "missing-contract" : ""}>{s.contractEnd ?? (s.annual[monitorYear].sales !== 0 ? "FALTA FECHA" : "NO REQUERIDA")}</td>
              {([2026, 2027] as const).flatMap((year) => monthOrder.map((month) => {
                const classification = openingType(s, year, month);
                return <td key={`${year}-${month}`}><i className={`tag classification-${classificationClass(classification)}`}>{classification}</i></td>;
              }))}
              <td>{s.issues.length ? <i className="status low">● {s.issues.join(" · ")}</i> : <i className="status good">● Cuadrada</i>}</td>
            </tr>)}</tbody>
          </table>
        </div>
      </section>
    </>
  );
}
