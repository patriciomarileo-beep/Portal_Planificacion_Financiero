"use client";

import { useEffect, useMemo, useState } from "react";
import { Activity, ArrowDownUp, Filter, LogIn, RefreshCw, Search, Users } from "lucide-react";
import { isCompletedChange } from "./visits-filter";
import "./visitas.css";

type Event = { id: string; date: string; email: string; name: string; role: string; action: string; module: string; description: string; status: string };
type Payload = { events: Event[]; capped: boolean };
type DateRange = { from: string; to: string };
const actionLabel: Record<string, string> = { LOGIN: "Inicio de sesión", LOGOUT: "Cierre de sesión", UPDATE_USER: "Cambio de usuario", CREATE_PLANNING: "Nueva proyección", RISK_WRITE: "Cambio en matriz de riesgo", GUARDAR_PLAN_ANUAL: "Guardado de plan anual" };
const statusLabel: Record<string, string> = { EXITO: "Exitoso", ERROR: "Error", INICIADO: "Iniciado", NO_CONFIRMADO: "Sin confirmar" };
const dateLabel = (value: string) => {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : new Intl.DateTimeFormat("es-CL", { dateStyle: "medium", timeStyle: "short", timeZone: "America/Santiago" }).format(date);
};
async function fetchVisits(range: DateRange, signal?: AbortSignal): Promise<Payload> {
  const params = new URLSearchParams();
  if (range.from) params.set("desde", range.from);
  if (range.to) params.set("hasta", range.to);
  const response = await fetch(`/api/usuarios/visitas${params.size ? `?${params}` : ""}`, { cache: "no-store", signal });
  const payload = await response.json();
  if (!response.ok) throw new Error(payload.error || "No se pudo cargar la actividad.");
  return payload as Payload;
}

export default function Visitas() {
  const [data, setData] = useState<Payload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  const [kind, setKind] = useState("all");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [range, setRange] = useState<DateRange>({ from: "", to: "" });
  const [dateError, setDateError] = useState("");
  useEffect(() => {
    const controller = new AbortController();
    fetchVisits({ from: "", to: "" }, controller.signal).then(setData).catch(err => {
      if (!controller.signal.aborted) setError(err instanceof Error ? err.message : "No se pudo cargar la actividad.");
    }).finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, []);
  const loadRange = (next: DateRange) => {
    setRange(next); setData(null); setLoading(true); setError("");
    fetchVisits(next).then(setData).catch(err => setError(err instanceof Error ? err.message : "No se pudo cargar la actividad.")).finally(() => setLoading(false));
  };
  const refresh = () => loadRange(range);
  const applyDates = () => {
    if (from && to && from > to) { setDateError("La fecha inicial debe ser anterior o igual a la fecha final."); return; }
    setDateError(""); loadRange({ from, to });
  };
  const clearDates = () => { setFrom(""); setTo(""); setDateError(""); loadRange({ from: "", to: "" }); };
  const events = useMemo(() => data?.events ?? [], [data]);
  const visible = useMemo(() => events.filter(event => {
    const matchesKind = kind === "all" || (kind === "login" ? event.action === "LOGIN" : isCompletedChange(event));
    const text = [event.name, event.email, event.role, event.description, event.module, event.action, actionLabel[event.action], statusLabel[event.status]].join(" ").toLocaleLowerCase("es");
    return matchesKind && text.includes(query.trim().toLocaleLowerCase("es"));
  }), [events, kind, query]);
  const connected = new Set(events.filter(event => event.action === "LOGIN" && event.status === "EXITO").map(event => event.email.toLowerCase())).size;
  const editors = new Set(events.filter(isCompletedChange).map(event => event.email.toLowerCase())).size;

  return <div className="visits-page">
    <div className="visits-heading"><div><span>ADMINISTRACIÓN · ACTIVIDAD</span><h1>Visitas y cambios</h1><p>Seguimiento de accesos y operaciones registradas en el portal.</p></div><button type="button" onClick={refresh} disabled={loading}><RefreshCw className={loading ? "spin" : ""} /> Actualizar</button></div>
    <div className="visits-stats">
      <article><div><span>USUARIOS CON ACCESO</span><strong>{data ? connected : "—"}</strong><small>Inicios de sesión exitosos</small></div><i><Users /></i></article>
      <article><div><span>USUARIOS CON CAMBIOS</span><strong>{data ? editors : "—"}</strong><small>Operaciones exitosas</small></div><i><ArrowDownUp /></i></article>
      <article><div><span>EVENTOS REGISTRADOS</span><strong>{data ? events.length : "—"}</strong><small>Actividad de la fuente</small></div><i><Activity /></i></article>
    </div>
    <section className="visits-panel"><div className="visits-panel-heading"><div><span className="visits-eyebrow">REGISTRO DE ACTIVIDAD</span><h2>Actividad reciente</h2><p>{data?.capped ? "Últimos 500 eventos del período seleccionado." : "Consulta los accesos y las operaciones registradas."}</p></div><span className="visits-source"><span className="visits-dot" /> Fuente BigQuery</span></div>
      <div className="visits-filter-box"><div className="visits-filter-title"><div><Filter aria-hidden="true" /><strong>Filtros de consulta</strong></div><span>Selecciona un período para revisar la actividad</span></div>
      <div className="visits-filter-grid"><label className="visits-control visits-control-search"><span>Usuario o actividad</span><span className="visits-search"><Search aria-hidden="true" /><input value={query} onChange={e => setQuery(e.target.value)} placeholder="Buscar por nombre, correo o módulo" /></span></label><label className="visits-control"><span>Tipo de actividad</span><select value={kind} onChange={e => setKind(e.target.value)}><option value="all">Todas las actividades</option><option value="login">Accesos</option><option value="changes">Cambios</option></select></label><label className="visits-control"><span>Desde</span><input type="date" value={from} onChange={e => setFrom(e.target.value)} /></label><label className="visits-control"><span>Hasta</span><input type="date" value={to} onChange={e => setTo(e.target.value)} /></label><div className="visits-filter-actions"><button type="button" onClick={applyDates} disabled={loading}>Aplicar fechas</button><button type="button" className="visits-clear-dates" onClick={clearDates} disabled={loading || (!from && !to && !range.from && !range.to)}>Limpiar</button></div></div>
      <div className="visits-filter-note">Las fechas incluyen el día completo en horario de Chile.</div>
      {dateError && <div className="visits-date-error" role="alert">{dateError}</div>}
      </div>
      {data && <div className="visits-results-heading"><div><strong>Resultados</strong><span>{visible.length} {visible.length === 1 ? "evento" : "eventos"}</span></div><small>{range.from || range.to ? `Período aplicado: ${range.from || "inicio"} — ${range.to || "actualidad"}` : "Todo el período disponible"}</small></div>}
      {error && <div className="visits-message" role="alert">{error} <button type="button" onClick={refresh}>Reintentar</button></div>}
      {loading && !data ? <div className="visits-message" role="status">Cargando actividad…</div> : data && <div className="visits-table-wrap"><table className="visits-table"><thead><tr><th>USUARIO</th><th>ACTIVIDAD</th><th>ESTADO</th><th>FECHA Y HORA</th></tr></thead><tbody>
        {visible.map(event => <tr key={event.id}><td><div className="visits-person"><span>{(event.name || event.email || "?").charAt(0).toUpperCase()}</span><div><strong>{(event.name?.trim() || event.email?.trim() || "Usuario").toLocaleUpperCase("es-CL")}</strong><small>{event.email}{event.role ? ` · ${event.role}` : ""}</small></div></div></td><td><div className="visits-action"><i>{event.action === "LOGIN" ? <LogIn /> : <ArrowDownUp />}</i><div><strong>{actionLabel[event.action] || event.action}</strong><small>{[event.module, event.description].filter(Boolean).join(" · ")}</small></div></div></td><td><span className={`visits-status status-${event.status.toLowerCase()}`}>{statusLabel[event.status] || event.status}</span></td><td className="visits-date">{dateLabel(event.date)}</td></tr>)}
        {!visible.length && <tr><td colSpan={4} className="visits-empty">No hay actividad para mostrar con estos filtros.</td></tr>}
      </tbody></table></div>}
      {data && <div className="visits-footer">Mostrando {visible.length} de {events.length} eventos cargados. Los indicadores consideran los eventos cargados.</div>}
    </section>
  </div>;
}
