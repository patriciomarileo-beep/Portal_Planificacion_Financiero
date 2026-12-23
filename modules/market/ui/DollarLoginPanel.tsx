/** Presenta el estado de acceso
 * requerido para consultar el historial
 * del dólar. */
"use client";

import {
  useEffect,
  useState,
} from "react";
import {
  AlertTriangle,
  BarChart3,
  RefreshCw,
} from "lucide-react";
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import type {
  DollarHistoryPayload,
} from "../domain/dollar-history-data";
import {
  fetchDollarHistory,
} from "../services/dollar-history-service";

export function DollarLoginPanel() {
  const [dollarData, setDollarData] = useState<DollarHistoryPayload | null>(null);
  const [dollarError, setDollarError] = useState("");
  const [loadAttempt, setLoadAttempt] = useState(0);

  useEffect(() => {
  const controller = new AbortController();

  fetchDollarHistory(controller.signal)
    .then(setDollarData)
    .catch((error: unknown) => {
      if (
        error instanceof DOMException &&
        error.name === "AbortError"
      ) {
        return;
      }

      setDollarError(
        error instanceof Error
          ? error.message
          : "Fuente no disponible",
      );
    });

  return () => controller.abort();
  }, [loadAttempt]);

  const peso = (value: number) => `$${new Intl.NumberFormat("es-CL", { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(value)}`;
  const shortDate = (date: string) => new Intl.DateTimeFormat("es-CL", { day: "2-digit", month: "short", timeZone: "UTC" }).format(new Date(`${date}T12:00:00Z`));
  const latest = dollarData?.points.at(-1);

  return <div className="finance-board dollar-board">
    <header><div><i><BarChart3 /></i><span><b>DÓLAR OBSERVADO</b><small>Comportamiento diario · Chile</small></span></div>{latest && <em>{peso(latest.value)} · {shortDate(latest.date)}</em>}</header>
    {dollarData ? <>
      <div className="dollar-months">{dollarData.months.map((month) => <article key={month.key} className={month.closed ? "closed" : "current"}><span>{month.label}</span><strong>{peso(month.average)}</strong><small>Promedio mensual · {month.observations} días</small><i>{month.closed ? "MES CERRADO" : "MES ACTUAL"}</i></article>)}</div>
      <div className="dollar-chart-head"><div><label>EVOLUCIÓN DIARIA</label><h2>Dos meses cerrados + mes actual</h2></div><span><i className="daily" />Valor diario <i className="average" />Promedio del mes</span></div>
      <div className="dollar-chart"><ResponsiveContainer width="100%" height="100%"><LineChart data={dollarData.points} margin={{ top: 16, right: 14, left: 4, bottom: 4 }}><CartesianGrid stroke="#e4e9ef" vertical={false} /><XAxis dataKey="date" tickFormatter={shortDate} minTickGap={34} tick={{ fontSize: 9, fill: "#748196" }} axisLine={{ stroke: "#ccd5df" }} tickLine={false} /><YAxis domain={["dataMin - 5", "dataMax + 5"]} tickFormatter={(value) => `$${new Intl.NumberFormat("es-CL", { maximumFractionDigits: 0 }).format(Number(value))}`} tick={{ fontSize: 9, fill: "#748196" }} axisLine={false} tickLine={false} width={52} /><Tooltip labelFormatter={(label) => shortDate(String(label))} formatter={(value, name) => [peso(Number(value)), name === "value" ? "Dólar observado" : "Promedio mensual"]} contentStyle={{ border: "1px solid #dce2e9", borderRadius: 3, fontSize: 11 }} /><Line type="stepAfter" dataKey="average" name="average" stroke="#23a3cb" strokeWidth={1.7} strokeDasharray="5 5" dot={false} activeDot={false} /><Line type="monotone" dataKey="value" name="value" stroke="#173b70" strokeWidth={3} dot={{ r: 2, fill: "#fff", stroke: "#173b70", strokeWidth: 1.5 }} activeDot={{ r: 5, fill: "#173b70" }} /></LineChart></ResponsiveContainer></div>
      <p className="dollar-observation">Última observación publicada: {new Intl.DateTimeFormat("es-CL", { day: "2-digit", month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${latest!.date}T12:00:00Z`))}. Promedios calculados con las observaciones disponibles.</p>
      <footer className="dollar-source"><span><i />FUENTE DE INFORMACIÓN</span><b>{dollarData.source}</b><a href={dollarData.sourceUrl} target="_blank" rel="noreferrer">Ver fuente de datos</a></footer>
    </> : <div className={`dollar-loading ${dollarError ? "error" : ""}`} aria-live="polite">{dollarError ? <><AlertTriangle /><strong>{dollarError}</strong><button type="button" onClick={() => { setDollarError(""); setLoadAttempt(current => current + 1); }}>Reintentar</button></> : <><RefreshCw className="spin" /><strong>Cargando historia del dólar…</strong></>}</div>}
  </div>;
}