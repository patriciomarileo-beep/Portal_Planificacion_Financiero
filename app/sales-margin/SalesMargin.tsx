"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  getSalesMarginSnapshot,
  loadSalesMargin,
  salesMarginDefaultYears,
  salesMarginYearOptions,
  SalesMarginRequestError,
  deriveDefaultScenarioYears,
  displayScenarioLabel,
  sortSalesMarginYears,
} from "@/modules/sales-margin/services/sales-margin-data";

import type {
  SalesMarginPayload as Payload,
  SalesMarginView,
  SalesMarginYearStatus,
} from "@/modules/sales-margin/model/sales-margin-types";

import {
  appendChainGroupedBrandDetails,
  buildDisplayRows,
  chainBrandRowsForAccordion,
  dependentSelectionLabel,
  groupedRows,
  monthLabels,
  quarterMonths,
  reconcileSalesMarginFilters,
  salesMarginBrandsForFilters,
  salesMarginChannelsForFilters,
  salesMarginChainsForFilters,
  salesMarginClassesForFilters,
  sortChainLabels,
  uniqueLabels,
  zeroMetric,
  type ChainSort,
  type ChainSortKey,
  type Metric,
  type SalesMarginFilterKey,
} from "@/modules/sales-margin/model/sales-margin-view-model";

import SalesMarginTable from "@/modules/sales-margin/ui/SalesMarginTable";
import SalesMarginBrandGlossary from "@/modules/sales-margin/ui/SalesMarginBrandGlossary";
import SalesMarginMultiSelectFilter from "@/modules/sales-margin/ui/SalesMarginMultiSelectFilter";

import {
  BarChart3,
  Boxes,
  Layers3,
  RefreshCw,
  Store,
  Tags,
  TrendingDown,
  TrendingUp,
  X,
} from "lucide-react";

import MonthPeriodFilter, {
  type MonthPeriod,
} from "@/modules/shared/ui/MonthPeriodFilter";


import { formatSourceUpdatedAt } from "../source-updated-at";

type Scenario = string;
type ScenarioLabel = string;

type QuarterFilter = MonthPeriod;



const EMPTY_YEAR_CATALOG: SalesMarginYearStatus[] = [];

const currentDefaultYears: ScenarioLabel[] = [...salesMarginDefaultYears];

const comparisons: { label: string; current: Scenario; previous: Scenario }[] = [
  { label: "18R/17R", current: "2018R", previous: "2017R" },
  { label: "19R/18R", current: "2019R", previous: "2018R" },
  { label: "20R/19R", current: "2020R", previous: "2019R" },
  { label: "21R/20R", current: "2021R", previous: "2020R" },
  { label: "22R/21R", current: "2022R", previous: "2021R" },
  { label: "23R/22R", current: "2023R", previous: "2022R" },
  { label: "24R/23R", current: "2024R", previous: "2023R" },
  { label: "25R/24R", current: "2025R", previous: "2024R" },
  { label: "26E/25R", current: "2026E", previous: "2025R" },
  { label: "26E/26P", current: "2026E", previous: "2026P" },
  { label: "27P/26E", current: "2027P", previous: "2026E" },
  { label: "27E/27P", current: "2027E", previous: "2027P" },
];

// Expone la apertura de cadena normalizada que entrega BigQuery.
const SHOW_CHAIN_BRAND_VIEW = true;

const tabs = [
  { id: "summary" as const, label: "Consolidado", icon: BarChart3 },
  { id: "channel" as const, label: "Canal", icon: Store },
  { id: "brand" as const, label: "Marca", icon: Tags },
  { id: "brandChannel" as const, label: "Marca × canal", icon: Layers3 },
  { id: "brandClass" as const, label: "Marca × clase", icon: Boxes },
  { id: "chainBrand" as const, label: "Cadena × marca", icon: Store },
];

const visibleTabs = SHOW_CHAIN_BRAND_VIEW
  ? tabs
  : tabs.filter((tab) => tab.id !== "chainBrand");

const monthOptionLabels = [
  "Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio",
  "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre",
];
const monthOptions = monthOptionLabels.map((label, index) => ({ value: index + 1, label }));
const chainPageSize = 8;
const chainBusiness = "BRICK & LIFE";

const salesFormatter = new Intl.NumberFormat("es-CL", { maximumFractionDigits: 0 });
const percentFormatter = new Intl.NumberFormat("es-CL", { minimumFractionDigits: 1, maximumFractionDigits: 1 });

const formatSales = (value: number) => Number.isFinite(value) ? salesFormatter.format(value) : "—";
const marginPercent = (metric: Metric) => metric.sales ? metric.marginAmount / metric.sales : null;
const formatPercent = (value: number | null) => value === null || !Number.isFinite(value)
  ? "—"
  : `${percentFormatter.format(value * 100)}%`;
const variation = (current: Metric, previous: Metric) => previous.sales ? current.sales / previous.sales - 1 : null;

const variationClass = (value: number | null) => value === null
  ? "neutral"
  : value > 0.0005
    ? "positive"
    : value < -0.0005
      ? "negative"
      : "neutral";

export default function SalesMargin({
  sessionScope,
  initialView = "summary",
  refreshKey = 0,
  onRefreshComplete,
}: {
  sessionScope: string;
  initialView?: SalesMarginView;
  refreshKey?: number;
  onRefreshComplete?: () => void;
}) {
  const [payload, setPayload] = useState<Payload | null>(() => getSalesMarginSnapshot(sessionScope));
  const [view, setView] = useState<SalesMarginView>(initialView);
  const [brandFilter, setBrandFilter] = useState<string[]>([]);
  const [channelFilter, setChannelFilter] = useState<string[]>([]);
  const [chainChannelFilter, setChainChannelFilter] = useState<string[]>([chainBusiness]);
  const [chainFilter, setChainFilter] = useState<string[]>([]);
  const [classFilter, setClassFilter] = useState<string[]>([]);
  const [yearFilter, setYearFilter] = useState<ScenarioLabel[] | null>(null);
  const [quarterFilter, setQuarterFilter] = useState<QuarterFilter>("ANUAL");
  const [selectedMonths, setSelectedMonths] = useState<number[]>([]);
  const [expandedTemporalRows, setExpandedTemporalRows] = useState<Set<string>>(() => new Set());
  const [expandedChains, setExpandedChains] = useState<Set<string>>(() => new Set());
  const [expandedGroupedBrands, setExpandedGroupedBrands] = useState<Set<string>>(() => new Set());
  const [chainSort, setChainSort] = useState<ChainSort>({ key: "chain", direction: "asc" });
  const [chainPage, setChainPage] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const handledRefreshKey = useRef(refreshKey);
  

  const yearCatalog =
    payload?.yearCatalog ?? EMPTY_YEAR_CATALOG;

  const yearOptions = useMemo(
    () => yearCatalog.length > 0
      ? sortSalesMarginYears(
          yearCatalog.map((item) => item.key)
        )
      : [...salesMarginYearOptions],
    [yearCatalog],
  );

  const defaultYearFilter = useMemo(
    () => yearCatalog.length > 0
      ? deriveDefaultScenarioYears(yearCatalog)
      : currentDefaultYears,
    [yearCatalog],
  );

  const labelForYear = useCallback(
    (key: string) => displayScenarioLabel(key, yearCatalog),
    [yearCatalog],
  );

  const scenarioDefinitions = useMemo(
    () => yearOptions.map((key) => ({
      key,
      label: labelForYear(key),
    })),
    [yearOptions, labelForYear],
  );

  const effectiveYearFilter =
    yearFilter ?? defaultYearFilter;

  const requestedYears = effectiveYearFilter.length === 0
    ? yearOptions
    : effectiveYearFilter;



  const includeChain = view === "chainBrand";
  const activeChannelFilter = includeChain ? chainChannelFilter : channelFilter;
  const hasActiveChainFilter = includeChain && chainFilter.length > 0;
  const desiredChainMonths = useMemo(() => {
    if (!includeChain || quarterFilter === "ANUAL") return null;
    if (quarterFilter === "MES") return selectedMonths.length > 0 ? selectedMonths : null;
    return quarterMonths[quarterFilter];
  }, [includeChain, quarterFilter, selectedMonths]);
  const desiredChainPeriodKey = desiredChainMonths?.length ? desiredChainMonths.join("-") : "annual";
  const [chainRequest, setChainRequest] = useState<{ key: string; months: number[] | null }>({
    key: "annual",
    months: null,
  });
  useEffect(() => {
    const next = {
      key: desiredChainPeriodKey,
      months: desiredChainMonths ? [...desiredChainMonths] : null,
    };
    const commit = () => setChainRequest((current) => current.key === next.key ? current : next);
    if (!includeChain || quarterFilter !== "MES") {
      commit();
      return;
    }
    const timeout = window.setTimeout(commit, 250);
    return () => window.clearTimeout(timeout);
  }, [desiredChainMonths, desiredChainPeriodKey, includeChain, quarterFilter]);
  const chainMonthsForRequest = includeChain ? chainRequest.months : null;
  const payloadMatchesPeriod = !includeChain || payload?.chainPeriodKey === desiredChainPeriodKey;
  const payloadRows = useMemo(
    () => payloadMatchesPeriod ? payload?.rows ?? [] : [],
    [payload, payloadMatchesPeriod],
  );

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      setPayload(await loadSalesMargin(sessionScope, true, requestedYears, includeChain, chainMonthsForRequest));
    } catch (loadError) {
      if (loadError instanceof SalesMarginRequestError && [401, 403].includes(loadError.status)) setPayload(null);
      setError(loadError instanceof Error ? loadError.message : "No fue posible cargar Venta & Margen.");
    } finally {
      setLoading(false);
    }
  }, [chainMonthsForRequest, includeChain, requestedYears, sessionScope]);

  useEffect(() => {
    let active = true;
    void loadSalesMargin(sessionScope, false, requestedYears, includeChain, chainMonthsForRequest)
      .then((body) => { if (active) setPayload(body); })
      .catch((loadError) => {
        if (active) {
          if (loadError instanceof SalesMarginRequestError && [401, 403].includes(loadError.status)) setPayload(null);
          setError(loadError instanceof Error ? loadError.message : "No fue posible cargar Venta & Margen.");
        }
      })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [chainMonthsForRequest, includeChain, requestedYears, sessionScope]);

  useEffect(() => {
    if (refreshKey === handledRefreshKey.current) return;
    handledRefreshKey.current = refreshKey;
    void load().finally(() => onRefreshComplete?.());
  }, [refreshKey, load, onRefreshComplete]);

  const filterOptions = useMemo(() => {
    const rows = payloadRows;
    const activeChains = view === "chainBrand" ? chainFilter : [];
    return {
      brands: salesMarginBrandsForFilters(rows, activeChannelFilter, classFilter, activeChains),
      channels: includeChain
        ? [chainBusiness]
        : salesMarginChannelsForFilters(rows, brandFilter, classFilter, activeChains),
      chains: salesMarginChainsForFilters(rows, brandFilter, activeChannelFilter, classFilter),
      classes: salesMarginClassesForFilters(rows, brandFilter, activeChannelFilter, activeChains),
    };
  }, [activeChannelFilter, payloadRows, view, brandFilter, chainFilter, classFilter, includeChain]);
  const changeFilter = (changed: SalesMarginFilterKey, values: string[]) => {
    const rows = payloadRows;
    const next = reconcileSalesMarginFilters(rows, {
      brands: brandFilter,
      channels: activeChannelFilter,
      chains: view === "chainBrand" ? chainFilter : [],
      classes: classFilter,
      [changed]: includeChain && changed === "channels" ? [chainBusiness] : values,
    }, changed);
    setBrandFilter(next.brands);
    if (includeChain) setChainChannelFilter([chainBusiness]);
    else setChannelFilter(next.channels);
    if (view === "chainBrand") setChainFilter(next.chains);
    setClassFilter(next.classes);
    setExpandedChains(new Set());
    setExpandedGroupedBrands(new Set());
    setChainPage(0);
  };
  const filteredSourceRows = useMemo(() => payloadRows.filter((row) =>
    (brandFilter.length === 0 || brandFilter.includes(row.brand))
    && (includeChain
      ? activeChannelFilter.includes(row.business)
      : activeChannelFilter.length === 0 || activeChannelFilter.includes(row.business))
    && (view !== "chainBrand" || (Boolean(row.chain) && (chainFilter.length === 0 || chainFilter.includes(row.chain))))
    && (classFilter.length === 0 || classFilter.includes(row.class))
    && (quarterFilter === "ANUAL"
      || (quarterFilter === "MES" ? selectedMonths.includes(row.month) : row.quarter === quarterFilter))
  ), [payloadRows, view, brandFilter, activeChannelFilter, includeChain, chainFilter, classFilter, quarterFilter, selectedMonths]);
  const chainNames = useMemo(() => view === "chainBrand"
    ? sortChainLabels(
        filteredSourceRows,
        uniqueLabels(filteredSourceRows.map((row) => row.chain)),
        chainSort,
        "chain",
      )
    : [], [chainSort, filteredSourceRows, view]);
  const chainPageCount = Math.max(1, Math.ceil(chainNames.length / chainPageSize));
  const safeChainPage = Math.min(chainPage, chainPageCount - 1);
  const chainPageStart = chainNames.length === 0 ? 0 : safeChainPage * chainPageSize + 1;
  const chainPageEnd = Math.min((safeChainPage + 1) * chainPageSize, chainNames.length);
  const visibleChainNames = useMemo(() => {
    if (view !== "chainBrand") return undefined;
    const firstChain = safeChainPage * chainPageSize;
    return chainNames.slice(firstChain, firstChain + chainPageSize);
  }, [chainNames, safeChainPage, view]);
  const allRows = useMemo(
    () => buildDisplayRows(
      filteredSourceRows,
      view,
      quarterFilter,
      selectedMonths,
      view === "chainBrand" ? chainFilter.length !== 1 : brandFilter.length !== 1,
      visibleChainNames,
      chainSort,
    ),
    [filteredSourceRows, view, quarterFilter, selectedMonths, brandFilter.length, chainFilter.length, visibleChainNames, chainSort],
  );
  const accordionRows = useMemo(() => {
    if (view !== "chainBrand") return allRows;
    const groupedBrandPeriodLabel = quarterFilter === "ANUAL"
      ? ""
      : quarterFilter === "MES"
        ? selectedMonths.length === 1
          ? monthLabels[selectedMonths[0]]
          : `${selectedMonths.length} MESES`
        : quarterFilter;
    const groupedBrandPeriodMonths = quarterFilter === "ANUAL"
      ? []
      : quarterFilter === "MES"
        ? selectedMonths
        : quarterMonths[quarterFilter];
    return appendChainGroupedBrandDetails(
      chainBrandRowsForAccordion(allRows, expandedChains),
      filteredSourceRows,
      expandedGroupedBrands,
      groupedBrandPeriodLabel,
      groupedBrandPeriodMonths,
    );
  }, [allRows, expandedChains, expandedGroupedBrands, filteredSourceRows, quarterFilter, selectedMonths, view]);
  const visibleRows = useMemo(() => accordionRows.filter((row) =>
    !row.parentKey || expandedTemporalRows.has(row.parentKey)
  ), [accordionRows, expandedTemporalRows]);
  const chainBrandCounts = useMemo(() => {
    const brandsByChain = new Map<string, Set<string>>();
    for (const row of filteredSourceRows) {
      if (!row.chain) continue;
      const brands = brandsByChain.get(row.chain) ?? new Set<string>();
      brands.add(row.originalBrand || row.brand);
      brandsByChain.set(row.chain, brands);
    }
    return new Map([...brandsByChain].map(([chain, brands]) => [chain, brands.size]));
  }, [filteredSourceRows]);
  const chainsWithGroupedBrandDetails = useMemo(() => new Set(
    filteredSourceRows.flatMap((row) =>
      row.brand === "OTRAS"
      && Boolean(row.originalBrand)
      && row.originalBrand !== "OTRAS"
        ? [row.chain]
        : []
    ),
  ), [filteredSourceRows]);

  const visibleScenarios = useMemo(
    () => effectiveYearFilter.length === 0
      ? scenarioDefinitions
      : scenarioDefinitions.filter(({ key }) =>
          effectiveYearFilter.includes(key)
        ),
    [effectiveYearFilter, scenarioDefinitions],
  );

  const visibleComparisons = useMemo(() => {
  const selectedKeys = new Set(
    visibleScenarios.map(({ key }) => key)
  );

  return comparisons
    .filter(({ current, previous }) =>
      selectedKeys.has(current) &&
      selectedKeys.has(previous)
    )
    .map(({ current, previous }) => ({
      current,
      previous,
      label:
        `${labelForYear(current).slice(2)}/` +
        `${labelForYear(previous).slice(2)}`,
    }));
}, [visibleScenarios, labelForYear]);


  
  const totalMetrics = useMemo(() => {
    const rows = groupedRows(filteredSourceRows, () => "TOTAL");
    return rows[0]?.metrics ?? {};
  }, [filteredSourceRows]);
  const metric2027 = totalMetrics["2027P"] ?? zeroMetric();
  const metric2026 = totalMetrics["2026E"] ?? zeroMetric();
  const salesGrowth = variation(metric2027, metric2026);
  const margin2027 = marginPercent(metric2027);
  const margin2026 = marginPercent(metric2026);
  const marginGrowth = margin2027 !== null && margin2026
    ? margin2027 / margin2026 - 1
    : null;
  const refreshedAt = formatSourceUpdatedAt(payload?.refreshedAt);
  const hasMonthBreakdown = quarterFilter !== "ANUAL";
  const hasSecondary = view === "channel" || view === "chainBrand" || view === "brandChannel" || view === "brandClass" || (hasMonthBreakdown && view === "brand");
  const hasTertiary = hasMonthBreakdown && (view === "chainBrand" || view === "brandChannel" || view === "brandClass");
  const visibleDataColumnCount = visibleScenarios.length * 2 + visibleComparisons.length;
  const needsExpandedYearLayout = visibleDataColumnCount > 14;
  const expandedTableMinWidth = (() => {
    const primaryWidth = view === "summary" ? 100 : 140;
    const secondaryWidth = hasSecondary ? 100 : 0;
    const tertiaryWidth = hasTertiary ? 70 : 0;
    return primaryWidth
      + secondaryWidth
      + tertiaryWidth
      + visibleScenarios.length * 120
      + visibleComparisons.length * 72;
  })();
  const mergePrimaryCells = view === "channel" || view === "chainBrand" || view === "brandChannel" || view === "brandClass" || (hasMonthBreakdown && view === "brand");
  const toggleTemporalRow = (key: string) => setExpandedTemporalRows((current) => {
    const next = new Set(current);
    if (next.has(key)) next.delete(key);
    else next.add(key);
    return next;
  });
  const toggleChain = (chain: string) => setExpandedChains((current) => {
    const next = new Set(current);
    if (next.has(chain)) next.delete(chain);
    else next.add(chain);
    return next;
  });
  const toggleGroupedBrands = (chain: string) => setExpandedGroupedBrands((current) => {
    const next = new Set(current);
    if (next.has(chain)) next.delete(chain);
    else next.add(chain);
    return next;
  });
  const changeChainSort = (key: ChainSortKey) => {
    setChainSort((current) => current.key === key
      ? { key, direction: current.direction === "asc" ? "desc" : "asc" }
      : { key, direction: key === "chain" || key === "brand" ? "asc" : "desc" });
    setChainPage(0);
  };
  const activeFilterCount = brandFilter.length
    + (includeChain ? 0 : channelFilter.length)
    + (view === "chainBrand" ? chainFilter.length : 0)
    + classFilter.length
    + (yearFilter === null ? 0 : Math.max(yearFilter.length, 1))
    + (quarterFilter === "ANUAL" ? 0 : 1);
  const changeYearFilter = (years: ScenarioLabel[]) => {
    setLoading(true);
    setError("");
    setYearFilter(years);
    setExpandedChains(new Set());
    setExpandedGroupedBrands(new Set());
    setChainPage(0);
  };
  const clearFilters = () => {
    setBrandFilter([]);
    setChannelFilter([]);
    setChainChannelFilter([chainBusiness]);
    setChainFilter([]);
    setClassFilter([]);
    setYearFilter(null);
    setQuarterFilter("ANUAL");
    setSelectedMonths([]);
    setExpandedTemporalRows(new Set());
    setExpandedChains(new Set());
    setExpandedGroupedBrands(new Set());
    setChainPage(0);
  };
  const initialLoading = loading && (!payload || !payloadMatchesPeriod);

  return <section className="sales-margin-module">
    <header className="sales-margin-hero">
      <div>
        <label>PLANIFICACIÓN FINANCIERA · PRESUPUESTO 2027</label>
        <h1>Venta <em>& Margen</em></h1>
        <p>Lectura consolidada por período, canal, marca y clase con datos directos de BigQuery.</p>
      </div>
      <aside className="sales-margin-hero-meta">
        <b>INFORME EN MM$</b>
        <small>FUENTE · BIGQUERY</small>
        <small>ACTUALIZACIÓN FUENTE · {payload ? refreshedAt : "Consultando…"}</small>
      </aside>
    </header>

    {error && <div className="sales-margin-state error" role="alert">
      <strong>No pudimos cargar el informe</strong><p>{error}</p><button type="button" onClick={() => void load()}>Reintentar</button>
    </div>}
    <>
      <div className="sales-margin-kpis" aria-busy={loading}>
        <article>
          <div className="sales-margin-kpi-head"><small>VENTA 2027P</small><BarChart3 /></div>
          <div className="sales-margin-kpi-value"><b>{!payload ? "…" : `$${formatSales(metric2027.sales)}`}</b><span>MM$</span></div>
          <div className={`sales-margin-kpi-variation ${variationClass(salesGrowth)}`}>
            <small>VAR. 27P / 26E</small>
            <strong>{salesGrowth !== null && (salesGrowth < 0 ? <TrendingDown /> : <TrendingUp />)} {!payload ? "…" : formatPercent(salesGrowth)}</strong>
          </div>
        </article>
        <article>
          <div className="sales-margin-kpi-head"><small>MARGEN 2027P</small><BarChart3 /></div>
          <div className="sales-margin-kpi-value"><b>{!payload ? "…" : formatPercent(margin2027)}</b><span>MG %</span></div>
          <div className={`sales-margin-kpi-variation ${variationClass(marginGrowth)}`}>
            <small>VAR. 27P / 26E</small>
            <strong>{marginGrowth !== null && (marginGrowth < 0 ? <TrendingDown /> : <TrendingUp />)} {!payload ? "…" : formatPercent(marginGrowth)}</strong>
          </div>
        </article>
      </div>

      <div className="sales-margin-panel">
        <nav className="sales-margin-tabs" aria-label="Vistas de Venta y Margen">
          {visibleTabs.map((tab) => {
            const Icon = tab.icon;
            return <button type="button" key={tab.id} className={view === tab.id ? "active" : ""} onClick={() => {
              if (tab.id === "chainBrand" && (
                payload?.chainPeriodKey !== "annual"
                || !requestedYears.every((year) => payload?.chainYears?.includes(year))
              )) setLoading(true);
              setExpandedTemporalRows(new Set());
              setExpandedChains(new Set());
              setExpandedGroupedBrands(new Set());
              setChainPage(0);
              setView(tab.id);
            }}>
              <Icon /><span>{tab.label}</span>
            </button>;
          })}
        </nav>
        <div className={`sales-margin-toolbar${view === "chainBrand" ? " with-chain-filter" : ""}`}>
          <div className="sales-margin-toolbar-title"><small>DETALLE DEL INFORME</small><h2>{visibleTabs.find((tab) => tab.id === view)?.label}</h2></div>
          <SalesMarginMultiSelectFilter
            label="MARCA"
            plural="MARCAS"
            allLabel="TODAS"
            options={filterOptions.brands}
            selected={brandFilter}
            onChange={(values) => changeFilter("brands", values)}
            emptySelectionLabel={dependentSelectionLabel(filterOptions.brands, "MARCAS", activeChannelFilter.length > 0 || hasActiveChainFilter || classFilter.length > 0)}
          />
          <SalesMarginMultiSelectFilter
            label="CANAL"
            plural="CANALES"
            allLabel="TODOS"
            options={filterOptions.channels}
            selected={activeChannelFilter}
            onChange={(values) => changeFilter("channels", values)}
            emptySelectionLabel={includeChain ? chainBusiness : dependentSelectionLabel(filterOptions.channels, "CANALES", brandFilter.length > 0 || hasActiveChainFilter || classFilter.length > 0)}
            locked={includeChain}
          />
          {view === "chainBrand" && <SalesMarginMultiSelectFilter
            label="CADENA"
            plural="CADENAS"
            allLabel="TODAS"
            options={filterOptions.chains}
            selected={chainFilter}
            onChange={(values) => changeFilter("chains", values)}
            emptySelectionLabel={dependentSelectionLabel(filterOptions.chains, "CADENAS", brandFilter.length > 0 || activeChannelFilter.length > 0 || classFilter.length > 0)}
          />}
          <SalesMarginMultiSelectFilter
            label="CLASE"
            plural="CLASES"
            allLabel="TODAS"
            options={filterOptions.classes}
            selected={classFilter}
            onChange={(values) => changeFilter("classes", values)}
            emptySelectionLabel={dependentSelectionLabel(filterOptions.classes, "CLASES", brandFilter.length > 0 || activeChannelFilter.length > 0 || hasActiveChainFilter)}
          />
          <SalesMarginMultiSelectFilter
            label="AÑO" 
            plural="AÑOS" 
            allLabel="TODOS" 
            options={yearOptions} 
            selected={effectiveYearFilter} 
            onChange={changeYearFilter}
            displayOption={labelForYear}/>
          <MonthPeriodFilter
            period={quarterFilter}
            onPeriodChange={(period) => {
              setExpandedTemporalRows(new Set());
              setExpandedChains(new Set());
              setExpandedGroupedBrands(new Set());
              if (includeChain) setLoading(true);
              setChainPage(0);
              setQuarterFilter(period);
            }}
            months={monthOptions}
            selectedMonths={selectedMonths}
            onSelectedMonthsChange={(months) => {
              setExpandedTemporalRows(new Set());
              setExpandedChains(new Set());
              setExpandedGroupedBrands(new Set());
              if (includeChain) setLoading(true);
              setChainPage(0);
              setSelectedMonths(months);
            }}
            ariaLabel="Período de Venta y Margen"
            className="sales-margin-quarter-filter"
          />
          <div className="sales-margin-toolbar-right">
            {activeFilterCount > 0 && <button className="sales-margin-clear" type="button" onClick={clearFilters} title="Limpiar filtros"><X /> {activeFilterCount}</button>}
          </div>
        </div>

        {loading && <div className="sales-margin-loading-status" role="status"><RefreshCw className="spin" />{payload ? "Actualizando datos… Puedes seguir revisando el informe." : "Cargando datos… Puedes elegir la vista y el período."}</div>}
        <SalesMarginTable
          view={view}
          hasMonthBreakdown={hasMonthBreakdown}
          hasSecondary={hasSecondary}
          hasTertiary={hasTertiary}
          mergePrimaryCells={mergePrimaryCells}
          needsExpandedYearLayout={needsExpandedYearLayout}
          expandedTableMinWidth={expandedTableMinWidth}
          initialLoading={initialLoading}
          visibleScenarios={visibleScenarios}
          visibleComparisons={visibleComparisons}
          visibleRows={visibleRows}
          chainSort={chainSort}
          onSort={changeChainSort}
          expandedTemporalRows={expandedTemporalRows}
          expandedChains={expandedChains}
          expandedGroupedBrands={expandedGroupedBrands}
          chainBrandCounts={chainBrandCounts}
          chainsWithGroupedBrandDetails={chainsWithGroupedBrandDetails}
          onToggleTemporalRow={toggleTemporalRow}
          onToggleChain={toggleChain}
          onToggleGroupedBrands={toggleGroupedBrands}
          formatSales={formatSales}
          marginPercent={marginPercent}
          formatPercent={formatPercent}
          variation={variation}
          variationClass={variationClass}
        />
        {view === "chainBrand" && chainPageCount > 1 && <nav className="sales-margin-chain-pagination" aria-label="Paginación de cadenas">
          <span>Cadenas {chainPageStart}–{chainPageEnd} de {chainNames.length}</span>
          <div>
            <button type="button" onClick={() => setChainPage(Math.max(0, safeChainPage - 1))} disabled={safeChainPage === 0}>Anterior</button>
            <b>{safeChainPage + 1} / {chainPageCount}</b>
            <button type="button" onClick={() => setChainPage(Math.min(chainPageCount - 1, safeChainPage + 1))} disabled={safeChainPage >= chainPageCount - 1}>Siguiente</button>
          </div>
        </nav>}
        {!loading && !error && payload && visibleRows.length === 0 && <div className="sales-margin-empty">No hay registros que coincidan con la búsqueda.</div>}
        <footer>
          <span><b>FUENTE</b> {payload?.source ?? "forus-analitica-test-datalake.silver.ft_cl_planificacion_TB_CONSOLIDADA_TOOLBOX_CL"}</span>
          <SalesMarginBrandGlossary payload={payload} view={view} />
          <span>Referencia funcional: {payload?.sourceSheet}</span>
        </footer>
      </div>
    </>
  </section>;
}