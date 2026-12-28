"use client";

import AuditSummaryCard from "./AuditSummaryCard";

import { Fragment, useCallback, useEffect, useId, useMemo, useState, type KeyboardEvent } from "react";
import { AlertTriangle, CheckCircle2, ChevronDown, ChevronRight, Clock3, Database, FileSpreadsheet, FileText, RefreshCw, Search, X, XCircle } from "lucide-react";

type SourceStatus = "available" | "stale" | "empty" | "unavailable";
export type DataSourceFeed = { label: string; section: string; view?: string };
type Source = {
  id: string;
  name: string;
  module: string;
  type: string;
  resource: string;
  status: SourceStatus;
  updatedAt: string | null;
  checkedAt: string;
  rowCount: number | null;
  sizeBytes: number | null;
  staleAfterHours: number | null;
  details: string;
  technicalName: string;
  spreadsheetSource?: string;
  spreadsheetUrl?: string;
  upstreamSource?: {
    name: string;
    resource: string;
    spreadsheetSource: string;
    spreadsheetUrl: string;
  };
  frequency: string;
  description: string;
  feeds: DataSourceFeed[];
};

type SourcesPayload = { checkedAt: string; sources: Source[]; error?: string };
const CLIENT_CACHE_TTL_MS = 2 * 60 * 1000;
let clientSourcesCache: { payload: SourcesPayload; cachedAt: number } | null = null;

const statusLabel: Record<SourceStatus, string> = {
  available: "Disponible",
  stale: "Atrasada",
  empty: "Sin registros",
  unavailable: "No disponible",
};

const statusIcon = (status: SourceStatus) => {
  if (status === "available") return CheckCircle2;
  if (status === "stale") return Clock3;
  if (status === "empty") return AlertTriangle;
  return XCircle;
};

const formatDate = (value: string | null) => value
  ? new Intl.DateTimeFormat("es-CL", { dateStyle: "medium", timeStyle: "short", timeZone: "America/Santiago" }).format(new Date(value))
  : "Sin fecha disponible";

const formatSize = (value: number | null) => {
  if (value === null) return "—";
  if (value < 1024) return `${value} B`;
  if (value < 1024 * 1024) return `${(value / 1024).toFixed(1)} KB`;
  return `${(value / (1024 * 1024)).toFixed(1)} MB`;
};

export default function DataSourcesMonitor({ onOpenFeed, refreshKey = 0, onRefreshComplete }: {
  onOpenFeed: (feed: DataSourceFeed) => void;
  refreshKey?: number;
  onRefreshComplete?: () => void;
}) {
  const [sources, setSources] = useState<Source[]>(() => clientSourcesCache?.payload.sources ?? []);
  const [checkedAt, setCheckedAt] = useState(() => clientSourcesCache?.payload.checkedAt ?? "");
  const [loading, setLoading] = useState(() =>
    !clientSourcesCache || Date.now() - clientSourcesCache.cachedAt >= CLIENT_CACHE_TTL_MS,
  );
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  const [selectedReports, setSelectedReports] = useState<string[]>([]);
  const [reportQuery, setReportQuery] = useState("");
  const [activeReportIndex, setActiveReportIndex] = useState(-1);
  const [expandedSourceId, setExpandedSourceId] = useState<string | null>(null);
  const reportOptionsId = useId();

  const fetchSources = useCallback(async (signal?: AbortSignal, force = false) => {
    const url = force ? "/api/data-sources?force=1" : "/api/data-sources";
    const response = await fetch(url, { cache: "no-store", signal });
    const payload = await response.json() as SourcesPayload;
    if (!response.ok) throw new Error(payload.error || "No fue posible consultar los orígenes.");
    return payload;
  }, []);

  useEffect(() => {
    if (refreshKey === 0 && clientSourcesCache && Date.now() - clientSourcesCache.cachedAt < CLIENT_CACHE_TTL_MS) {
      onRefreshComplete?.();
      return;
    }
    const controller = new AbortController();
    void Promise.resolve().then(() => {
      if (controller.signal.aborted) return;
      setLoading(true);
      setError("");
      return fetchSources(controller.signal, refreshKey > 0);
    })
      .then((payload) => {
        if (!payload || controller.signal.aborted) return;
        clientSourcesCache = { payload, cachedAt: Date.now() };
        setSources(payload.sources);
        setCheckedAt(payload.checkedAt);
      })
      .catch((loadError: unknown) => {
        if (controller.signal.aborted) return;
        setError(loadError instanceof Error ? loadError.message : "No fue posible consultar los orígenes.");
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setLoading(false);
          onRefreshComplete?.();
        }
      });
    return () => controller.abort();
  }, [fetchSources, onRefreshComplete, refreshKey]);

  const reportOptions = useMemo(() =>
    [
      ...[...new Set(sources.map((source) => source.module.trim()).filter(Boolean))]
        .sort((left, right) => left.localeCompare(right, "es"))
        .map((report) => ({ value: report, label: report })),
    ],
  [sources]);
  const visibleReportOptions = useMemo(() => {
    const normalized = reportQuery.trim().toLocaleLowerCase("es");
    return reportOptions.filter((option) => option.label.toLocaleLowerCase("es").includes(normalized));
  }, [reportOptions, reportQuery]);
  const selectedReportLabel = selectedReports.length === 0
    ? "TODOS"
    : selectedReports.length === 1
      ? reportOptions.find((option) => option.value === selectedReports[0])?.label ?? "1 INFORME"
      : `${selectedReports.length} INFORMES`;
  useEffect(() => {
    if (activeReportIndex < 0) return;
    document.getElementById(reportOptionsId)
      ?.querySelector<HTMLElement>("[data-keyboard-option].keyboard-active")
      ?.scrollIntoView({ block: "nearest", inline: "nearest", behavior: "auto" });
  }, [activeReportIndex, reportOptionsId, reportQuery]);
  const toggleReport = (value: string) => {
    setSelectedReports((current) => current.includes(value)
      ? current.filter((report) => report !== value)
      : [...current, value]);
  };
  const clearReportFilter = () => {
    setSelectedReports([]);
  };
  const clearFilters = () => {
    setSelectedReports([]);
    setQuery("");
    setReportQuery("");
    setActiveReportIndex(-1);
  };
  const handleReportSearchKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "Escape") {
      event.preventDefault();
      const details = event.currentTarget.closest("details");
      details?.removeAttribute("open");
      details?.querySelector("summary")?.focus();
      setActiveReportIndex(-1);
    } else if ((event.key === "Home" || event.key === "End") && visibleReportOptions.length) {
      event.preventDefault();
      setActiveReportIndex(event.key === "Home" ? 0 : visibleReportOptions.length - 1);
    } else if ((event.key === "ArrowDown" || event.key === "ArrowUp") && visibleReportOptions.length) {
      event.preventDefault();
      setActiveReportIndex((index) => event.key === "ArrowDown"
        ? index < 0 ? 0 : (index + 1) % visibleReportOptions.length
        : index < 0 ? visibleReportOptions.length - 1 : (index - 1 + visibleReportOptions.length) % visibleReportOptions.length);
    } else if (event.key === "Enter" && visibleReportOptions.length) {
      event.preventDefault();
      const index = activeReportIndex >= 0 && activeReportIndex < visibleReportOptions.length ? activeReportIndex : 0;
      toggleReport(visibleReportOptions[index].value);
    }
  };

  const visibleSources = useMemo(() => {
    const normalized = query.trim().toLocaleLowerCase("es");
    return sources.filter((source) => {
      if (selectedReports.length > 0 && !selectedReports.includes(source.module)) return false;
      if (!normalized) return true;

      const { upstreamSource } = source;
      return [
        source.name, source.module, source.type, source.resource,
        upstreamSource?.name, upstreamSource?.resource, upstreamSource?.spreadsheetSource,
      ].join(" ").toLocaleLowerCase("es").includes(normalized);
    });
  }, [query, selectedReports, sources]);

  const unavailableCount = sources.filter((source) => source.status === "unavailable" || source.status === "empty").length;
  const staleCount = sources.filter((source) => source.status === "stale").length;
  const availableCount = sources.filter((source) => source.status === "available").length;

  return (
    <section className="sales-margin-module data-sources-page audit-finance-page">
      <header className="sales-margin-hero data-sources-heading audit-finance-heading">
        <div>
          <label>ADMINISTRACIÓN · CONTROL OPERATIVO</label>
          <h1>Orígenes de <em>datos</em></h1>
          <p>Disponibilidad y última actualización de las fuentes que alimentan los informes del portal.</p>
        </div>
        <aside className="sales-margin-hero-meta data-sources-heading-meta">
          <b>{sources.length} FUENTES</b>
          <small>VERIFICACIÓN · {formatDate(checkedAt || null)}</small>
        </aside>
      </header>

      <div className="sales-margin-kpis data-sources-summary audit-finance-summary">
        <AuditSummaryCard label="FUENTES DISPONIBLES" value={availableCount} description="Conexiones operativas" icon={CheckCircle2} />
        <AuditSummaryCard label="REQUIEREN REVISIÓN" value={unavailableCount + staleCount} description="Sin datos, atrasadas o no disponibles" icon={AlertTriangle} />
        <AuditSummaryCard label="ÚLTIMA VERIFICACIÓN" value={formatDate(checkedAt || null)} description="Hora local · America/Santiago" icon={Clock3} date />
      </div>

      {error && <div className="data-warning" role="alert"><AlertTriangle /><span>{error}</span></div>}

      <section className="sales-margin-panel data-sources-panel audit-finance-panel">
        <div className="sales-margin-toolbar data-sources-toolbar audit-finance-toolbar">
          <div><small>DETALLE DEL INFORME</small><h2>Inventario de fuentes</h2></div>
          <div className="data-sources-actions">
            <div className="sales-reconciliation-filter-dropdown data-sources-report-filter">
              <details data-dropdown name="portal-dropdown" className="chain-multiselect sales-margin-multiselect">
                <summary><span>INFORME<strong>{selectedReportLabel}</strong></span><ChevronDown aria-hidden="true" /></summary>
                <div id={reportOptionsId} className="chain-options sales-margin-multiselect-options">
                  <div className="sales-margin-option-search">
                    <Search aria-hidden="true" />
                    <input
                      value={reportQuery}
                      onChange={(event) => { setReportQuery(event.target.value); setActiveReportIndex(0); }}
                      onKeyDown={handleReportSearchKeyDown}
                      role="combobox"
                      aria-autocomplete="list"
                      aria-controls={reportOptionsId}
                      aria-expanded="true"
                      placeholder="Buscar informe"
                      aria-label="Buscar informe"
                    />
                  </div>
                  <button type="button" className={selectedReports.length === 0 ? "active" : ""} onClick={clearReportFilter}>Todos los informes</button>
                  {visibleReportOptions.map((option, index) => <label
                    key={option.value}
                    data-keyboard-option
                    className={index === activeReportIndex ? "keyboard-active" : ""}
                    onMouseEnter={() => setActiveReportIndex(index)}
                  ><input type="checkbox" checked={selectedReports.includes(option.value)} onChange={() => toggleReport(option.value)} />{option.label}</label>)}
                  {visibleReportOptions.length === 0 && <small className="sales-margin-option-empty">Sin coincidencias</small>}
                </div>
              </details>
            </div>
            <label className="data-sources-search"><Search aria-hidden="true" /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Buscar fuente, módulo o ubicación…" /><button className="data-sources-clear" type="button" onClick={() => setQuery("")} aria-label="Limpiar búsqueda" disabled={!query}><X /></button></label>
            {(selectedReports.length > 0 || query.trim()) && <button className="sales-margin-clear" type="button" onClick={clearFilters} aria-label="Limpiar filtros de orígenes" title="Limpiar filtros"><X />{selectedReports.length + (query.trim() ? 1 : 0)}</button>}
          </div>
        </div>

        {loading && sources.length === 0 ? (
          <div className="data-sources-loading" role="status"><RefreshCw className="spin" /> Consultando BigQuery, archivos y conexiones externas…</div>
        ) : (
          <div className="data-sources-scroll">
            <table className="sales-margin-table data-sources-table audit-finance-table">
              <colgroup>
                <col className="data-sources-col-origin" />
                <col className="data-sources-col-module" />
                <col className="data-sources-col-type" />
                <col className="data-sources-col-updated" />
                <col className="data-sources-col-volume" />
                <col className="data-sources-col-status" />
              </colgroup>
              <thead><tr><th>ORIGEN</th><th>INFORME</th><th>TIPO</th><th>ÚLTIMA ACTUALIZACIÓN</th><th>VOLUMEN</th><th>ESTADO</th></tr></thead>
              <tbody>
                {visibleSources.map((source) => {
                  const Icon = source.spreadsheetUrl ? FileSpreadsheet : source.type === "BigQuery" ? Database : source.type.includes("Google") ? FileText : Clock3;
                  const StatusIcon = statusIcon(source.status);
                  const expanded = expandedSourceId === source.id;
                  const detailId = `data-source-detail-${source.id}`;
                  return <Fragment key={source.id}>
                    <tr className={expanded ? "data-source-row expanded" : "data-source-row"}>
                      <td>
                        <button
                          type="button"
                          className="data-source-expand"
                          aria-expanded={expanded}
                          aria-controls={detailId}
                          onClick={() => setExpandedSourceId(expanded ? null : source.id)}
                        >
                          <Icon aria-hidden="true" />
                          <span><b>{source.name}</b><small title={source.resource}>{source.technicalName}</small></span>
                          <ChevronDown className="data-source-chevron" aria-hidden="true" />
                        </button>
                      </td>
                      <td>{source.module}</td>
                      <td>{source.type}</td>
                      <td><span>{formatDate(source.updatedAt)}</span><small className="data-source-detail">{source.details}</small></td>
                      <td>{source.rowCount !== null ? `${source.rowCount.toLocaleString("es-CL")} filas` : formatSize(source.sizeBytes)}</td>
                      <td><span className={`data-source-status ${source.status}`}><StatusIcon />{statusLabel[source.status]}</span></td>
                    </tr>
                    {expanded && <tr className="data-source-detail-row"><td colSpan={6}>
                      <div className="data-source-detail-panel" id={detailId}>
                        <div><small>NOMBRE TÉCNICO</small><b>{source.technicalName}</b></div>
                        {source.spreadsheetSource && <div><small>HOJA DE CÁLCULO DE ORIGEN</small><b className="data-source-sheet-link"><FileSpreadsheet aria-hidden="true" />{source.spreadsheetUrl ? <a href={source.spreadsheetUrl} target="_blank" rel="noreferrer">{source.spreadsheetSource}</a> : source.spreadsheetSource}</b></div>}
                        <div className="data-source-detail-location"><small>RUTA O CONEXIÓN COMPLETA</small><code>{source.resource}</code></div>
                        <div><small>TIPO DE FUENTE</small><b>{source.type}</b></div>
                        <div><small>FRECUENCIA DE CARGA</small><b>{source.frequency}</b></div>
                        <div><small>DATOS Y USO</small><p>{source.description}</p></div>
                        {source.upstreamSource && (
                          <div>
                            <small>TABLA DE ORIGEN</small>
                            <b>{source.upstreamSource.name}</b>
                            <code>{source.upstreamSource.resource}</code>
                            <b className="data-source-sheet-link">
                              <FileSpreadsheet aria-hidden="true" />
                              <a href={source.upstreamSource.spreadsheetUrl} target="_blank" rel="noreferrer">
                                {source.upstreamSource.spreadsheetSource}
                              </a>
                            </b>
                          </div>
                        )}
                        <div><small>MÓDULOS ALIMENTADOS</small><div className="data-source-feed-links">{source.feeds.map((feed) => <button type="button" key={`${feed.section}-${feed.view ?? "default"}`} onClick={() => onOpenFeed(feed)}>{feed.label}<ChevronRight aria-hidden="true" /></button>)}</div></div>
                      </div>
                    </td></tr>}
                  </Fragment>;
                })}
                {visibleSources.length === 0 && <tr><td colSpan={6} className="data-sources-empty">No hay fuentes que coincidan con los filtros.</td></tr>}
              </tbody>
            </table>
          </div>
        )}
        <footer className="data-sources-footnote">Las tablas BigQuery muestran metadatos de modificación y volumen. Para CSV y hojas externas se informa la disponibilidad y la hora de verificación cuando el proveedor no publica una fecha de actualización.</footer>
      </section>
    </section>
  );
}
