"use client";

import { useCallback, useEffect, useId, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { ChevronDown, Globe2, RefreshCw, Search } from "lucide-react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

type Scenario = { label: string; metrics: Record<string, number>; margins: Record<string, number> };
type Country = { name: string; scenarios: Scenario[] };
type Payload = { countries?: Country[]; refreshedAt?: string; source?: string; error?: string; stale?: boolean; warning?: string };

const refreshMinutes = [480, 555, 630, 705, 780, 855, 930, 1005]; // 08:00 a 16:45, ocho ventanas.
const metrics = ["Ventas", "Margen", "GAV", "ROP", "Utilidad Neta", "EBITDA"];
const kpiMetrics = ["Ventas", "Margen", "ROP", "Utilidad Neta", "EBITDA"];
const number = (value: number) => new Intl.NumberFormat("es-CL", { maximumFractionDigits: 0 }).format(value);
const percent = (value: number) => `${new Intl.NumberFormat("es-CL", { minimumFractionDigits: 1, maximumFractionDigits: 1 }).format(value * 100)}%`;

const nextRefreshDelay = () => {
  const now = new Date();
  const current = now.getHours() * 60 + now.getMinutes();
  const next = refreshMinutes.find((minute) => minute > current);
  const target = new Date(now);
  if (next === undefined) { target.setDate(target.getDate() + 1); target.setHours(8, 0, 0, 0); }
  else target.setHours(Math.floor(next / 60), next % 60, 0, 0);
  return Math.max(30_000, target.getTime() - now.getTime());
};

function CountrySingleSelect({
  label,
  value,
  options,
  placeholder,
  onChange,
  className = "",
}: {
  label: string;
  value: string;
  options: { value: string; label: string }[];
  placeholder: string;
  onChange: (value: string) => void;
  className?: string;
}) {
  const optionsId = useId();
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(-1);
  const visibleOptions = useMemo(() => {
    const normalizedQuery = query.trim().toLocaleLowerCase("es");
    return options.filter((option) => option.label.toLocaleLowerCase("es").includes(normalizedQuery));
  }, [options, query]);
  const selectedLabel = options.find((option) => option.value === value)?.label ?? "—";

  const chooseOption = (nextValue: string) => {
    onChange(nextValue);
    setQuery("");
    setActiveIndex(-1);
    const details = document.getElementById(optionsId)?.closest("details");
    if (details) {
      details.removeAttribute("open");
      details.querySelector("summary")?.focus();
    }
  };

  const handleSearchKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "Escape") {
      event.preventDefault();
      const details = event.currentTarget.closest("details");
      details?.removeAttribute("open");
      details?.querySelector("summary")?.focus();
      setActiveIndex(-1);
      return;
    }
    if ((event.key === "Home" || event.key === "End") && visibleOptions.length) {
      event.preventDefault();
      setActiveIndex(event.key === "Home" ? 0 : visibleOptions.length - 1);
      return;
    }
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      if (!visibleOptions.length) return;
      setActiveIndex((index) => event.key === "ArrowDown"
        ? index < 0 ? 0 : (index + 1) % visibleOptions.length
        : index < 0 ? visibleOptions.length - 1 : (index - 1 + visibleOptions.length) % visibleOptions.length);
      return;
    }
    if (event.key === "Enter" && visibleOptions.length) {
      event.preventDefault();
      const index = activeIndex >= 0 && activeIndex < visibleOptions.length ? activeIndex : 0;
      chooseOption(visibleOptions[index].value);
    }
  };

  useEffect(() => {
    if (activeIndex < 0) return;
    document.getElementById(optionsId)
      ?.querySelector<HTMLElement>("[data-keyboard-option].keyboard-active")
      ?.scrollIntoView({ block: "nearest", inline: "nearest", behavior: "auto" });
  }, [activeIndex, optionsId, query]);

  return <div className={`sales-reconciliation-filter-dropdown ${className}`.trim()}>
    <details data-dropdown name="portal-dropdown" className="chain-multiselect sales-margin-multiselect">
      <summary><span>{label}<strong>{selectedLabel}</strong></span><ChevronDown aria-hidden="true" /></summary>
      <div id={optionsId} className="chain-options sales-margin-multiselect-options">
        <div className="sales-margin-option-search">
          <Search aria-hidden="true" />
          <input
            value={query}
            onChange={(event) => { setQuery(event.target.value); setActiveIndex(0); }}
            onKeyDown={handleSearchKeyDown}
            role="combobox"
            aria-autocomplete="list"
            aria-controls={optionsId}
            aria-expanded="true"
            placeholder={placeholder}
            aria-label={placeholder}
          />
        </div>
        {visibleOptions.map((option, index) => <button
          key={option.value}
          type="button"
          data-keyboard-option
          className={`${option.value === value ? "active" : ""} ${index === activeIndex ? "keyboard-active" : ""}`.trim()}
          onMouseEnter={() => setActiveIndex(index)}
          onClick={() => chooseOption(option.value)}
        >{option.label}</button>)}
        {visibleOptions.length === 0 && <small className="sales-margin-option-empty">Sin coincidencias</small>}
      </div>
    </details>
  </div>;
}

export default function CountryProfitability({ refreshKey, onRefreshComplete }: { refreshKey: number; onRefreshComplete: () => void }) {
  const [data, setData] = useState<Payload | null>(null);
  const [countryName, setCountryName] = useState("Consolidado");
  const [scenarioLabel, setScenarioLabel] = useState("2026E");
  const [selectedMetric, setSelectedMetric] = useState("Ventas");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const response = await fetch(`/api/country-profitability?refresh=${Date.now()}`, { cache: "no-store" });
      const payload = await response.json() as Payload;
      if (!response.ok) throw new Error(payload.error || "No se pudo actualizar Países.");
      setData(payload); setError(payload.stale ? "Actualización remota no disponible; se muestra el último corte guardado." : "");
    } catch (reason) { setError(reason instanceof Error ? reason.message : "No se pudo actualizar Países."); }
    finally { setLoading(false); onRefreshComplete(); }
  }, [onRefreshComplete]);

  useEffect(() => { void Promise.resolve().then(load); }, [load]);
  const lastRefreshKey = useRef(refreshKey);
  useEffect(() => {
    if (lastRefreshKey.current === refreshKey) return;
    lastRefreshKey.current = refreshKey;
    void load();
  }, [load, refreshKey]);
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const schedule = () => { timer = setTimeout(async () => { await load(); schedule(); }, nextRefreshDelay()); };
    schedule();
    return () => clearTimeout(timer);
  }, [load]);

  const countries = useMemo(() => data?.countries ?? [], [data]);
  const country = countries.find((item) => item.name === countryName) ?? countries[0];
  const scenario = country?.scenarios.find((item) => item.label === scenarioLabel) ?? country?.scenarios.at(-1);
  const selectedScenarioLabel = scenario?.label ?? scenarioLabel;
  const prior = country?.scenarios[Math.max(0, (country?.scenarios.findIndex((item) => item.label === scenario?.label) ?? 0) - 1)];
  const variation = (metric: string) => prior?.metrics[metric] ? (Number(scenario?.metrics[metric] ?? 0) / prior.metrics[metric]) - 1 : null;
  const countryComparison = useMemo(() => countries.filter((item) => item.name !== "Consolidado").map((item) => {
    const selected = item.scenarios.find((entry) => entry.label === selectedScenarioLabel);
    return { name: item.name, value: selected?.metrics[selectedMetric] ?? 0 };
  }), [countries, selectedScenarioLabel, selectedMetric]);
  const countryOptions = countries.map((item) => ({ value: item.name, label: item.name }));
  const scenarioOptions = (country?.scenarios ?? []).map((item) => ({ value: item.label, label: item.label }));
  const metricOptions = metrics.map((metric) => ({ value: metric, label: metric }));
  const sourceUpdatedAt = data?.refreshedAt
    ? new Intl.DateTimeFormat("es-CL", { dateStyle: "short", timeStyle: "short", timeZone: "America/Santiago" }).format(new Date(data.refreshedAt))
    : "Sin actualización disponible";
  const reportHeader = <header className="country-hero"><div><label>RENTABILIDAD FORECAST · VISIÓN REGIONAL</label><h1>Resultados por <em>Países</em></h1><p>Lectura ejecutiva del estado de resultados y proyección regional en miles de USD.</p></div><span><b>INFORME EN MILES USD</b><small>FUENTE · BIGQUERY</small><small>ACTUALIZACIÓN FUENTE · {loading ? "Consultando…" : sourceUpdatedAt}</small></span></header>;

  if (loading && !data) {
    return <section className="country-profitability">{reportHeader}<div className="portal-data-status" role="status"><RefreshCw className="spin" aria-hidden="true" /><p>Cargando Rentabilidad por Países desde BigQuery…</p></div></section>;
  }

  return <section className="country-profitability">
    {reportHeader}
    <section className="country-toolbar" aria-label="Filtros de países">
      <CountrySingleSelect label="PAÍS" value={country?.name ?? countryName} options={countryOptions} placeholder="Buscar país" onChange={setCountryName} />
      <CountrySingleSelect label="ESCENARIO" value={selectedScenarioLabel} options={scenarioOptions} placeholder="Buscar escenario" onChange={setScenarioLabel} />
    </section>
    {loading && !data ? <section className="country-loading channel-state" role="status" aria-live="polite"><RefreshCw className="spin" aria-hidden="true" /><p>Cargando Rentabilidad por Países desde BigQuery…</p></section> : error && !data ? <div className="channel-state error"><b>No se pudo cargar Países</b><p>{error}</p></div> : country && scenario && <>
      {error && <div className="country-warning">Se mantiene el último corte disponible · {error}</div>}
      <section className="country-kpis" aria-label="Indicadores regionales">{kpiMetrics.map((metric) => { const change = variation(metric); return <button type="button" key={metric} className={selectedMetric === metric ? "active" : ""} aria-pressed={selectedMetric === metric} onClick={() => setSelectedMetric(metric)}><small>{metric}</small><strong>{number(scenario.metrics[metric] ?? 0)}</strong><span className={change !== null && change < 0 ? "negative" : "positive"}>{change === null ? "Sin base" : `${change >= 0 ? "+" : ""}${percent(change)} A.A.`}</span><em>{metric === "Ventas" ? "Miles de USD" : `${percent(scenario.margins[metric] ?? 0)} sobre ventas`}</em></button>; })}</section>
      <section className="country-main-grid"><article className="country-panel"><header><div><label>ESTADO DE RESULTADOS</label><h2>{country.name}</h2></div><span>{scenario.label}</span></header><div className="country-table-wrap"><table><thead><tr><th>Concepto</th>{country.scenarios.map((item) => <th key={item.label}>{item.label}</th>)}</tr></thead><tbody>{metrics.map((metric) => <tr key={metric} className={selectedMetric === metric ? "active" : ""} onClick={() => setSelectedMetric(metric)}><td><button type="button" className="country-table-metric" aria-pressed={selectedMetric === metric}>{metric}</button></td>{country.scenarios.map((item) => <td key={item.label}><b>{number(item.metrics[metric] ?? 0)}</b><small>{metric === "Ventas" ? "100%" : percent(item.margins[metric] ?? 0)}</small></td>)}</tr>)}</tbody></table></div></article>
      <article className="country-panel country-chart-panel">
        <header className="country-chart-heading">
          <div><label>COMPARACIÓN REGIONAL</label><h2>{selectedMetric} por país</h2></div>
        </header>
        <div className="country-chart-toolbar">
          <div className="country-chart-controls">
            <CountrySingleSelect label="CUENTA" value={selectedMetric} options={metricOptions} placeholder="Buscar cuenta" className="country-account-filter" onChange={setSelectedMetric} />
            <span>{scenario.label}</span>
          </div>
        </div>
        <div className="country-chart"><ResponsiveContainer width="100%" height="100%"><BarChart data={countryComparison} margin={{ top: 18, right: 12, left: 4, bottom: 0 }}><CartesianGrid vertical={false} stroke="#e1e7ee" /><XAxis dataKey="name" tick={{ fontSize: 10 }} /><YAxis tickFormatter={(value) => number(Number(value))} width={68} /><Tooltip formatter={(value) => [`US$ ${number(Number(value))} mil`, selectedMetric]} /><Bar dataKey="value" name={selectedMetric} fill="#1d4f91" radius={[4, 4, 0, 0]} /></BarChart></ResponsiveContainer></div>
      </article></section>
      <section className="country-cards" aria-label="Selección rápida de país">{countries.map((item) => { const selected = item.scenarios.find((entry) => entry.label === selectedScenarioLabel) ?? item.scenarios.at(-1)!; const active = country.name === item.name; return <button type="button" key={item.name} className={active ? "active" : ""} aria-pressed={active} onClick={() => setCountryName(item.name)}><Globe2 /><span><small>{item.name}</small><strong>{number(selected.metrics.Ventas ?? 0)}</strong><em>ROP {percent(selected.margins.ROP ?? 0)} · EBITDA {percent(selected.margins.EBITDA ?? 0)}</em></span></button>; })}</section>
      <p className="country-source-note">Última actualización de la tabla: {data?.refreshedAt ? new Date(data.refreshedAt).toLocaleString("es-CL") : "—"} · carga mediante procedimiento de BigQuery.</p>
    </>}
  </section>;
}
