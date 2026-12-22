"use client";

import AuditSummaryCard from "./AuditSummaryCard";

import { useCallback, useEffect, useId, useMemo, useState, type KeyboardEvent } from "react";
import { AlertTriangle, CheckCircle2, ChevronDown, ChevronRight, Clock3, RefreshCw, Scale, Search, X, XCircle } from "lucide-react";
import MonthPeriodFilter, { type MonthPeriod } from "@/modules/shared/ui/MonthPeriodFilter";

type ReconciliationStatus = "matched" | "mismatch" | "missing";
type ReconciliationRow = {
  period: string;
  month: number;
  quarter: string;
  channel: string;
  brand: string;
  salesMargin: number | null;
  forecast: number | null;
  difference: number | null;
  absoluteDifference: number | null;
  differencePct: number | null;
  status: ReconciliationStatus;
};
type ReconciliationPayload = {
  checkedAt: string;
  unit: string;
  toleranceMm: number;
  sources: {
    salesMargin: string;
    forecast: string;
    salesMarginRefreshedAt: string | null;
    forecastRefreshedAt: string | null;
  };
  dimensions: { periods: string[]; channels: string[]; brands: string[] };
  monthly: ReconciliationRow[];
  error?: string;
};

const CLIENT_CACHE_TTL_MS = 2 * 60 * 1000;
const monthNames = ["Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio", "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre"];
const monthOptions = monthNames.map((label, index) => ({ value: index + 1, label }));
const monitoringPeriods = ["2025R", "2026E", "2026P", "2027P"];
const quarterMonths: Record<Exclude<MonthPeriod, "ANUAL" | "MES">, number[]> = { Q1: [1, 2, 3], Q2: [4, 5, 6], Q3: [7, 8, 9], Q4: [10, 11, 12] };
const channelOrder = ["Brick&Life", "Ecommerce", "Marketplace", "Wholesale"];
const channelDisplayName = (channel: string) => channel === "Brick&Life" ? "Brick & Life" : channel;
const statusLabel: Record<ReconciliationStatus, string> = { matched: "Conciliado", mismatch: "Con diferencia", missing: "Dato faltante" };
let clientCache: { payload: ReconciliationPayload; cachedAt: number } | null = null;

const formatAmount = (value: number | null) => value === null
  ? "â€”"
  : new Intl.NumberFormat("es-CL", { minimumFractionDigits: 3, maximumFractionDigits: 3 }).format(value);
const formatDifference = (value: number | null) => value === null ? "â€”" : `${value > 0 ? "+" : ""}${formatAmount(value)}`;
const formatPercent = (value: number | null) => value === null
  ? "â€”"
  : new Intl.NumberFormat("es-CL", { style: "percent", minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(value);
const formatDate = (value: string | null) => value
  ? new Intl.DateTimeFormat("es-CL", { dateStyle: "medium", timeStyle: "short", timeZone: "America/Santiago" }).format(new Date(value))
  : "Sin fecha disponible";

const statusFor = (salesMargin: number | null, forecast: number | null, toleranceMm: number, complete: boolean): ReconciliationStatus => {
  if (!complete || salesMargin === null || forecast === null) return "missing";
  return Math.abs(salesMargin - forecast) <= toleranceMm ? "matched" : "mismatch";
};

const aggregate = (
  rows: ReconciliationRow[],
  base: Pick<ReconciliationRow, "period" | "month" | "quarter" | "channel">,
  toleranceMm: number,
): ReconciliationRow => {
  const complete = rows.every((row) => row.status !== "missing");
  const salesRows = rows.filter((row) => row.salesMargin !== null);
  const forecastRows = rows.filter((row) => row.forecast !== null);
  const salesMargin = rows.length === 0 ? 0 : salesRows.length > 0
    ? salesRows.reduce((total, row) => total + (row.salesMargin ?? 0), 0)
    : null;
  const forecast = rows.length === 0 ? 0 : forecastRows.length > 0
    ? forecastRows.reduce((total, row) => total + (row.forecast ?? 0), 0)
    : null;
  const difference = salesMargin === null || forecast === null ? null : salesMargin - forecast;
  return {
    ...base,
    brand: "",
    salesMargin,
    forecast,
    difference,
    absoluteDifference: difference === null ? null : Math.abs(difference),
    differencePct: difference === null || forecast === null || forecast === 0 ? null : difference / Math.abs(forecast),
    status: statusFor(salesMargin, forecast, toleranceMm, complete),
  };
};

const StatusIcon = ({ status }: { status: ReconciliationStatus }) => {
  const Icon = status === "matched" ? CheckCircle2 : status === "mismatch" ? XCircle : AlertTriangle;
  return <span className={`sales-reconciliation-status ${status}`}><Icon aria-hidden="true" />{statusLabel[status]}</span>;
};

function ReconciliationSingleSelect({
  label,
  value,
  options,
  placeholder,
  onChange,
}: {
  label: string;
  value: string;
  options: { value: string; label: string }[];
  placeholder: string;
  onChange: (value: string) => void;
}) {
  const optionsId = useId();
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(-1);
  const visibleOptions = useMemo(() => {
    const normalizedQuery = query.trim().toLocaleLowerCase("es");
    return options.filter((option) => option.label.toLocaleLowerCase("es").includes(normalizedQuery));
  }, [options, query]);
  const selectedLabel = options.find((option) => option.value === value)?.label ?? "â€”";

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
      if (details) {
        details.removeAttribute("open");
        details.querySelector("summary")?.focus();
      }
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

  return <div className="sales-reconciliation-filter-dropdown">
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

export default function SalesReconciliationMonitor({ refreshKey = 0, onRefreshComplete }: {
  refreshKey?: number;
  onRefreshComplete?: () => void;
}) {
  const [payload, setPayload] = useState<ReconciliationPayload | null>(() => clientCache?.payload ?? null);
  const [loading, setLoading] = useState(() => !clientCache || Date.now() - clientCache.cachedAt >= CLIENT_CACHE_TTL_MS);
  const [error, setError] = useState("");
  const [period, setPeriod] = useState("2026P");
  const [channels, setChannels] = useState<string[]>([]);
  const [channelQuery, setChannelQuery] = useState("");
  const [activeChannelOptionIndex, setActiveChannelOptionIndex] = useState(-1);
  const [brand, setBrand] = useState("all");
  const [status, setStatus] = useState<"all" | ReconciliationStatus>("all");
  const [temporalPeriod, setTemporalPeriod] = useState<MonthPeriod>("ANUAL");
  const [selectedMonths, setSelectedMonths] = useState<number[]>([]);
  const [expandedChannels, setExpandedChannels] = useState<Set<string>>(() => new Set());
  const channelOptionsId = useId();

  const fetchReconciliation = useCallback(async (signal?: AbortSignal, force = false) => {
    const response = await fetch(force ? "/api/sales-reconciliation?force=1" : "/api/sales-reconciliation", { cache: "no-store", signal });
    const result = await response.json() as ReconciliationPayload;
    if (!response.ok) throw new Error(result.error || "No fue posible ejecutar el control de cuadratura.");
    return result;
  }, []);

  const applyPayload = useCallback((result: ReconciliationPayload) => {
    clientCache = { payload: result, cachedAt: Date.now() };
    setPayload(result);
    const periods = monitoringPeriods.filter((item) => result.dimensions.periods.includes(item));
    setPeriod((current) => periods.includes(current) ? current : periods.at(-1) ?? "");
  }, []);

  useEffect(() => {
    if (refreshKey === 0 && clientCache && Date.now() - clientCache.cachedAt < CLIENT_CACHE_TTL_MS) {
      onRefreshComplete?.();
      return;
    }
    const controller = new AbortController();
    void Promise.resolve().then(() => {
      if (controller.signal.aborted) return;
      setLoading(true);
      setError("");
      return fetchReconciliation(controller.signal, refreshKey > 0);
    })
      .then((result) => { if (result && !controller.signal.aborted) applyPayload(result); })
      .catch((loadError: unknown) => {
        if (controller.signal.aborted) return;
        setError(loadError instanceof Error ? loadError.message : "No fue posible ejecutar el control de cuadratura.");
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setLoading(false);
          onRefreshComplete?.();
        }
      });
    return () => controller.abort();
  }, [applyPayload, fetchReconciliation, onRefreshComplete, refreshKey]);

  const periodRows = useMemo(() => (payload?.monthly ?? []).filter((row) => row.period === period), [payload, period]);
  const availablePeriods = useMemo(() => monitoringPeriods.filter((item) => payload?.dimensions.periods.includes(item)), [payload]);
  const brandOptions = useMemo(() => [...new Set(periodRows.map((row) => row.brand))].sort((left, right) => left.localeCompare(right, "es")), [periodRows]);
  const periodFilterOptions = useMemo(() => availablePeriods.map((item) => ({ value: item, label: item })), [availablePeriods]);
  const brandFilterOptions = useMemo(() => [
    { value: "all", label: "TODAS" },
    ...brandOptions.map((item) => ({ value: item, label: item })),
  ], [brandOptions]);
  const statusFilterOptions = [
    { value: "all", label: "TODOS" },
    { value: "mismatch", label: "Con diferencia" },
    { value: "missing", label: "Dato faltante" },
    { value: "matched", label: "Conciliado" },
  ];
  const effectiveBrand = brand === "all" || brandOptions.includes(brand) ? brand : "all";
  const selectedBrands = useMemo(() => effectiveBrand === "all" ? brandOptions : [effectiveBrand], [effectiveBrand, brandOptions]);
  const availableChannelOptions = useMemo(
    () => channelOrder.filter((item) => payload?.dimensions.channels.includes(item)),
    [payload],
  );
  const selectedChannelFilters = useMemo(
    () => channels.filter((item) => availableChannelOptions.includes(item)),
    [availableChannelOptions, channels],
  );
  const selectedChannels = selectedChannelFilters.length === 0 ? availableChannelOptions : selectedChannelFilters;
  const visibleChannelOptions = useMemo(() => {
    const query = channelQuery.trim().toLocaleLowerCase("es");
    return availableChannelOptions.filter((item) => item.toLocaleLowerCase("es").includes(query));
  }, [availableChannelOptions, channelQuery]);
  const activeMonths = useMemo(() => {
    if (temporalPeriod === "ANUAL") return monthOptions.map(({ value }) => value);
    if (temporalPeriod === "MES") return selectedMonths;
    return quarterMonths[temporalPeriod];
  }, [selectedMonths, temporalPeriod]);

  const monthlyByChannel = useMemo(() => {
    const selected = periodRows.filter((row) => selectedBrands.includes(row.brand) && selectedChannels.includes(row.channel));
    return selectedChannels.flatMap((currentChannel) => activeMonths.map((month) => {
      return aggregate(
        selected.filter((row) => row.channel === currentChannel && row.month === month),
        { period, month, quarter: `Q${Math.floor((month - 1) / 3) + 1}`, channel: currentChannel },
        payload?.toleranceMm ?? 0.01,
      );
    }));
  }, [activeMonths, payload, period, periodRows, selectedBrands, selectedChannels]);

  const annualRows = useMemo(() => selectedChannels.map((currentChannel) => aggregate(
    monthlyByChannel.filter((row) => row.channel === currentChannel),
    { period, month: 0, quarter: temporalPeriod, channel: currentChannel },
    payload?.toleranceMm ?? 0.01,
  )), [monthlyByChannel, payload, period, selectedChannels, temporalPeriod]);

  const visibleAnnualRows = useMemo(() => annualRows.filter((annual) => {
    if (status === "all") return true;
    const monthly = monthlyByChannel.filter((row) => row.channel === annual.channel);
    return annual.status === status || monthly.some((row) => row.status === status);
  }), [annualRows, monthlyByChannel, status]);

  const consolidatedAnnualRow = useMemo(() => {
    const visibleChannelNames = new Set(visibleAnnualRows.map((row) => row.channel));
    const visibleMonthlyRows = monthlyByChannel.filter((row) => visibleChannelNames.has(row.channel));
    if (visibleMonthlyRows.length === 0) return null;
    return aggregate(
      visibleMonthlyRows,
      { period, month: 0, quarter: temporalPeriod, channel: "Consolidado" },
      payload?.toleranceMm ?? 0.01,
    );
  }, [monthlyByChannel, payload, period, temporalPeriod, visibleAnnualRows]);

  const periodSummary = useMemo(() => ({
    total: annualRows.length,
    matched: annualRows.filter((row) => row.status === "matched").length,
    mismatch: annualRows.filter((row) => row.status === "mismatch").length,
    missing: annualRows.filter((row) => row.status === "missing").length,
  }), [annualRows]);

  const toggleChannel = (value: string) => setExpandedChannels((current) => {
    const next = new Set(current);
    if (next.has(value)) next.delete(value); else next.add(value);
    return next;
  });
  const toggleChannelFilter = (value: string) => {
    const next = selectedChannelFilters.includes(value)
      ? selectedChannelFilters.filter((item) => item !== value)
      : [...selectedChannelFilters, value];
    const nextSelection = next.length === availableChannelOptions.length ? [] : next;
    const nextVisibleChannels = nextSelection.length === 0 ? availableChannelOptions : nextSelection;
    const wasVisibleAccordionExpanded = selectedChannels.some((item) => expandedChannels.has(item));

    setChannels(nextSelection);
    if (wasVisibleAccordionExpanded && !nextVisibleChannels.some((item) => expandedChannels.has(item))) {
      const nextChannelToExpand = nextVisibleChannels[0];
      if (nextChannelToExpand) {
        setExpandedChannels((current) => new Set(current).add(nextChannelToExpand));
      }
    }
  };
  const handleChannelSearchKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "Escape") {
      event.preventDefault();
      const details = event.currentTarget.closest("details");
      if (details) {
        details.open = false;
        details.querySelector("summary")?.focus();
      }
      setActiveChannelOptionIndex(-1);
      return;
    }
    if ((event.key === "Home" || event.key === "End") && visibleChannelOptions.length) {
      event.preventDefault();
      setActiveChannelOptionIndex(event.key === "Home" ? 0 : visibleChannelOptions.length - 1);
      return;
    }
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      if (!visibleChannelOptions.length) return;
      setActiveChannelOptionIndex((index) => event.key === "ArrowDown"
        ? index < 0 ? 0 : (index + 1) % visibleChannelOptions.length
        : index < 0 ? visibleChannelOptions.length - 1 : (index - 1 + visibleChannelOptions.length) % visibleChannelOptions.length);
      return;
    }
    if (event.key === "Enter" && visibleChannelOptions.length) {
      event.preventDefault();
      const index = activeChannelOptionIndex >= 0 && activeChannelOptionIndex < visibleChannelOptions.length
        ? activeChannelOptionIndex
        : 0;
      toggleChannelFilter(visibleChannelOptions[index]);
    }
  };
  useEffect(() => {
    if (activeChannelOptionIndex < 0) return;
    document.getElementById(channelOptionsId)
      ?.querySelector<HTMLElement>("[data-keyboard-option].keyboard-active")
      ?.scrollIntoView({ block: "nearest", inline: "nearest", behavior: "auto" });
  }, [activeChannelOptionIndex, channelOptionsId, channelQuery]);
  const activeFilterCount = Number(period !== "2026P")
    + Number(selectedChannelFilters.length > 0)
    + Number(effectiveBrand !== "all")
    + Number(status !== "all")
    + Number(temporalPeriod !== "ANUAL");
  const temporalLabel = temporalPeriod === "MES"
    ? selectedMonths.length === 1 ? monthNames[selectedMonths[0] - 1] : `${selectedMonths.length} MESES`
    : temporalPeriod;
  const clearFilters = () => {
    setPeriod(availablePeriods.includes("2026P") ? "2026P" : availablePeriods.at(-1) ?? "");
    setChannels([]);
    setChannelQuery("");
    setActiveChannelOptionIndex(-1);
    setBrand("all");
    setStatus("all");
    setTemporalPeriod("ANUAL");
    setSelectedMonths([]);
    setExpandedChannels(new Set());
  };

  return (
    <section className="sales-margin-module sales-reconciliation-page audit-finance-page">
      <header className="sales-margin-hero sales-reconciliation-heading audit-finance-heading">
        <div><label>AUDITORÃA Â· MONITOREO</label><h1>Cuadratura de <em>ventas</em></h1><p>ConciliaciÃ³n automÃ¡tica entre Venta &amp; Margen y Rentabilidad Forecast por perÃ­odo, canal, marca y mes.</p></div>
        <aside className="sales-margin-hero-meta"><Scale aria-hidden="true" /><span><b>{periodSummary.mismatch + periodSummary.missing === 0 ? "CONTROL CONCILIADO" : "REQUIERE REVISIÃ“N"}</b><small>TOLERANCIA Â· {formatAmount(payload?.toleranceMm ?? 0.01)} MM$</small></span></aside>
      </header>

      <div className="sales-margin-kpis sales-reconciliation-summary audit-finance-summary">
        <AuditSummaryCard label="CONCILIADOS" value={periodSummary.matched} description={`de ${periodSummary.total} canales seleccionados`} icon={CheckCircle2} />
        <AuditSummaryCard label="CON DIFERENCIA" value={periodSummary.mismatch} description="Fuera de tolerancia" icon={XCircle} />
        <AuditSummaryCard label="DATOS FALTANTES" value={periodSummary.missing} description="Mes, marca o fuente incompleta" icon={AlertTriangle} />
        <AuditSummaryCard label="ÃšLTIMA EJECUCIÃ“N" value={formatDate(payload?.checkedAt ?? null)} description="America/Santiago" icon={Clock3} date />
      </div>

      {error && <div className="data-warning" role="alert"><AlertTriangle /><span>{error}</span></div>}

      <section className="sales-margin-panel sales-reconciliation-panel audit-finance-panel">
        <div className="sales-margin-toolbar sales-reconciliation-toolbar audit-finance-toolbar">
          <div><small>CONTROL ANUAL CON APERTURA MENSUAL</small><h2>Estado de conciliaciÃ³n</h2></div>
          <div className="sales-reconciliation-filters">
            <ReconciliationSingleSelect
              label="PERÃODO"
              value={period}
              options={periodFilterOptions}
              placeholder="Buscar perÃ­odo"
              onChange={setPeriod}
            />
            <div className="sales-reconciliation-filter-dropdown"><details data-dropdown name="portal-dropdown" className="chain-multiselect sales-margin-multiselect">
              <summary><span>CANAL<strong>{selectedChannelFilters.length === 0 ? "TODOS" : selectedChannelFilters.length === 1 ? channelDisplayName(selectedChannelFilters[0]).toLocaleUpperCase("es") : `${selectedChannelFilters.length} CANALES`}</strong></span><ChevronDown aria-hidden="true" /></summary>
              <div id={channelOptionsId} className="chain-options sales-margin-multiselect-options">
                <div className="sales-margin-option-search">
                  <Search aria-hidden="true" />
                  <input
                    value={channelQuery}
                    onChange={(event) => { setChannelQuery(event.target.value); setActiveChannelOptionIndex(0); }}
                    onKeyDown={handleChannelSearchKeyDown}
                    role="combobox"
                    aria-autocomplete="list"
                    aria-controls={channelOptionsId}
                    aria-expanded="true"
                    placeholder="Buscar canal"
                    aria-label="Buscar canal"
                  />
                </div>
                <button type="button" className={selectedChannelFilters.length === 0 ? "active" : ""} onClick={() => setChannels([])}>Todos los canales</button>
                {visibleChannelOptions.map((item, index) => <label
                  key={item}
                  data-keyboard-option
                  className={activeChannelOptionIndex === index ? "keyboard-active" : ""}
                  onMouseEnter={() => setActiveChannelOptionIndex(index)}
                >
                  <input type="checkbox" checked={selectedChannelFilters.includes(item)} onChange={() => toggleChannelFilter(item)} />
                  {channelDisplayName(item)}
                </label>)}
                {visibleChannelOptions.length === 0 && <small className="sales-margin-option-empty">Sin coincidencias</small>}
              </div>
            </details></div>
            <ReconciliationSingleSelect
              label="MARCA"
              value={effectiveBrand}
              options={brandFilterOptions}
              placeholder="Buscar marca"
              onChange={setBrand}
            />
            <ReconciliationSingleSelect
              label="ESTADO"
              value={status}
              options={statusFilterOptions}
              placeholder="Buscar estado"
              onChange={(value) => setStatus(value as typeof status)}
            />
            <MonthPeriodFilter
              period={temporalPeriod}
              onPeriodChange={setTemporalPeriod}
              months={monthOptions}
              selectedMonths={selectedMonths}
              onSelectedMonthsChange={setSelectedMonths}
              ariaLabel="PerÃ­odo del control de Monitoreo"
              className="sales-margin-quarter-filter sales-reconciliation-period-filter"
            />
            {activeFilterCount > 0 && <button className="sales-margin-clear" type="button" onClick={clearFilters} title="Limpiar filtros de Monitoreo"><X /> {activeFilterCount}</button>}
          </div>
        </div>

        {loading && !payload ? <div className="sales-reconciliation-loading" role="status"><RefreshCw className="spin" /> Comparando ambas fuentes en BigQueryâ€¦</div> : <div className="sales-reconciliation-scroll monthly">
          <table className="sales-margin-table sales-reconciliation-table expanded-months audit-finance-table">
            <thead><tr><th>CANAL / MES</th><th>QUARTER</th><th>MARCA</th><th>VENTA &amp; MARGEN</th><th>RENTABILIDAD FORECAST</th><th>DIFERENCIA</th><th>VARIACIÃ“N</th><th>ESTADO</th></tr></thead>
            <tbody>
              {visibleAnnualRows.flatMap((annual) => {
                const expanded = expandedChannels.has(annual.channel);
                const monthly = monthlyByChannel.filter((row) => row.channel === annual.channel);
                return [
                  <tr key={`${annual.channel}-annual`} className="sales-reconciliation-annual-row">
                    <th scope="row"><button type="button" onClick={() => toggleChannel(annual.channel)} aria-expanded={expanded}>{expanded ? <ChevronDown /> : <ChevronRight />}<span>{annual.channel}<small>{expanded ? "Ocultar meses" : "Mostrar meses"}</small></span></button></th>
                    <td>{temporalLabel}</td><td>{effectiveBrand === "all" ? "Todas" : effectiveBrand}</td><td className="number">{formatAmount(annual.salesMargin)}</td><td className="number">{formatAmount(annual.forecast)}</td><td className={annual.status === "mismatch" ? "difference" : ""}>{formatDifference(annual.difference)}</td><td>{formatPercent(annual.differencePct)}</td><td><StatusIcon status={annual.status} /></td>
                  </tr>,
                  ...(expanded ? monthly.map((row) => <tr key={`${annual.channel}-${row.month}`} className="sales-reconciliation-month-row">
                    <th scope="row"><span>{monthNames[row.month - 1]}</span></th><td>{row.quarter}</td><td>{effectiveBrand === "all" ? "Todas" : effectiveBrand}</td><td className="number">{formatAmount(row.salesMargin)}</td><td className="number">{formatAmount(row.forecast)}</td><td className={row.status === "mismatch" ? "difference" : ""}>{formatDifference(row.difference)}</td><td>{formatPercent(row.differencePct)}</td><td><StatusIcon status={row.status} /></td>
                  </tr>) : []),
                ];
              })}
              {consolidatedAnnualRow && <tr className="sales-reconciliation-total-row">
                <th scope="row">CONSOLIDADO</th>
                <td>{temporalLabel}</td>
                <td>{effectiveBrand === "all" ? "Todas" : effectiveBrand}</td>
                <td className="number">{formatAmount(consolidatedAnnualRow.salesMargin)}</td>
                <td className="number">{formatAmount(consolidatedAnnualRow.forecast)}</td>
                <td className={consolidatedAnnualRow.status === "mismatch" ? "difference" : ""}>{formatDifference(consolidatedAnnualRow.difference)}</td>
                <td>{formatPercent(consolidatedAnnualRow.differencePct)}</td>
                <td><StatusIcon status={consolidatedAnnualRow.status} /></td>
              </tr>}
              {visibleAnnualRows.length === 0 && <tr><td colSpan={8} className="sales-reconciliation-empty">No hay controles que coincidan con los filtros seleccionados.</td></tr>}
            </tbody>
          </table>
        </div>}

        <footer className="sales-reconciliation-sources">
          <div><b>Venta &amp; Margen</b><span title={payload?.sources.salesMargin}>{payload?.sources.salesMargin ?? "ft_cl_planificacion_TB_CONSOLIDADA_TOOLBOX_CL"}</span><small>ActualizaciÃ³n: {formatDate(payload?.sources.salesMarginRefreshedAt ?? null)}</small></div>
          <div><b>Rentabilidad Forecast</b><span title={payload?.sources.forecast}>{payload?.sources.forecast ?? "ft_cl_planificacion_TB_FORECAST_ANUAL_MARCA_CANAL"}</span><small>ActualizaciÃ³n: {formatDate(payload?.sources.forecastRefreshedAt ?? null)}</small></div>
        </footer>
      </section>
    </section>
  );
}
