"use client";

import AuditSummaryCard from "./AuditSummaryCard";

import { Fragment, useCallback, useEffect, useMemo, useState } from "react";
import { AlertTriangle, CheckCircle2, ChevronDown, ChevronRight, Clock3, Database, FileText, RefreshCw, Search, X, XCircle } from "lucide-react";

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
  const [expandedSourceId, setExpandedSourceId] = useState<string | null>(null);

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

  const visibleSources = useMemo(() => {
    const normalized = query.trim().toLocaleLowerCase("es");
    if (!normalized) return sources;
    return sources.filter((source) =>
      `${source.name} ${source.module} ${source.type} ${source.resource}`
        .toLocaleLowerCase("es")
        .includes(normalized),
    );
  }, [query, sources]);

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
            <label className="data-sources-search"><Search aria-hidden="true" /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Buscar fuente, módulo o ubicación…" /><button className="data-sources-clear" type="button" onClick={() => setQuery("")} aria-label="Limpiar búsqueda" disabled={!query}><X /></button></label>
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
                  const Icon = source.type === "BigQuery" ? Database : source.type.includes("Google") ? FileText : Clock3;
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
                        <div className="data-source-detail-location"><small>RUTA O CONEXIÓN COMPLETA</small><code>{source.resource}</code></div>
                        <div><small>TIPO DE FUENTE</small><b>{source.type}</b></div>
                        <div><small>FRECUENCIA DE CARGA</small><b>{source.frequency}</b></div>
                        <div><small>DATOS Y USO</small><p>{source.description}</p></div>
                        <div><small>MÓDULOS ALIMENTADOS</small><div className="data-source-feed-links">{source.feeds.map((feed) => <button type="button" key={`${feed.section}-${feed.view ?? "default"}`} onClick={() => onOpenFeed(feed)}>{feed.label}<ChevronRight aria-hidden="true" /></button>)}</div></div>
                      </div>
                    </td></tr>}
                  </Fragment>;
                })}
                {visibleSources.length === 0 && <tr><td colSpan={6} className="data-sources-empty">No hay fuentes que coincidan con la búsqueda.</td></tr>}
              </tbody>
            </table>
          </div>
        )}
        <footer className="data-sources-footnote">Las tablas BigQuery muestran metadatos de modificación y volumen. Para CSV y hojas externas se informa la disponibilidad y la hora de verificación cuando el proveedor no publica una fecha de actualización.</footer>
      </section>
    </section>
  );
}
