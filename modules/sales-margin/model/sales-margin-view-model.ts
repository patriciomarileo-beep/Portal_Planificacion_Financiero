/** Contiene transformaciones, filtros dependientes y reglas de presentación de las filas. */
import type {
  SalesMarginRow as ApiRow,
  SalesMarginView,
} from "./sales-margin-types";

export type SalesMarginQuarterFilter = "ANUAL" | "Q1" | "Q2" | "Q3" | "Q4" | "MES";
type Scenario = string;
export type SalesMarginComparisonDefinition = {
  label: string;
  current: string;
  previous: string;
};
export type VisibleSalesMarginComparison = {
  current: string;
  previous: string;
  label: string;
};
export type SalesMarginTableLayout = {
  hasMonthBreakdown: boolean;
  hasSecondary: boolean;
  hasTertiary: boolean;
  visibleDataColumnCount: number;
  needsExpandedYearLayout: boolean;
  expandedTableMinWidth: number;
  mergePrimaryCells: boolean;
};
export type Metric = { sales: number; marginAmount: number };
type ScenarioMetrics = Partial<Record<Scenario, Metric>>;
export type ChainSortKey = "chain" | "brand" | Scenario;
export type ChainSort = { key: ChainSortKey; direction: "asc" | "desc" };
export type DisplayRow = {
  key: string;
  primary: string;
  secondary: string;
  tertiary: string;
  metrics: ScenarioMetrics;
  total?: boolean;
  expandable?: boolean;
  parentKey?: string;
  depth?: number;
};

export const monthLabels = ["", "ENE", "FEB", "MAR", "ABR", "MAY", "JUN", "JUL", "AGO", "SEP", "OCT", "NOV", "DIC"];
export const allMonths = Array.from({ length: 12 }, (_, index) => index + 1);
export const quarterMonths: Record<Exclude<SalesMarginQuarterFilter, "ANUAL">, number[]> = {
  Q1: [1, 2, 3],
  Q2: [4, 5, 6],
  Q3: [7, 8, 9],
  Q4: [10, 11, 12],
  MES: [],
};

const validReportScenario = (scenario: string) => /^20\d{2}(?:PS|[RPEM])?$/.test(scenario);

const chainDisplayAliases: Record<string, string> = {
  "ACCESORIOS HP.CL": "HPA.CL",
  "CATERPILLAR": "CAT",
  "CATERPILLAR.CL": "CAT.CL",
  "DISCOUNT HOUSE": "DH",
  "HUSH PUPPIES": "HP",
  "HUSH PUPPIES KIDS": "HPK",
  "HUSH PUPPIES.CL": "HP.CL",
  "HUSH PUPPIES KIDS.CL": "HPK.CL",
  "MOUNTAIN HARDWEAR": "MH",
  "MOUNTAIN HARDWEAR.CL": "MH.CL",
  "UNDER ARMOUR": "UA",
  "UNDER ARMOUR.CL": "UA.CL",
};
export const salesMarginChainDisplayName = (chain: string) => {
  const normalized = chain.trim().toUpperCase();
  return chainDisplayAliases[normalized] ?? chain;
};

export const uniqueLabels = (values: string[]) => [...new Set(values.filter(Boolean))]
  .sort((left, right) => left.localeCompare(right, "es"));

/** Aplica los filtros de dimensión y temporalidad a las filas fuente del informe. */
export const filterSalesMarginRows = (
  rows: ApiRow[],
  filters: {
    brands: readonly string[];
    channels: readonly string[];
    chains: readonly string[];
    classes: readonly string[];
    quarter: SalesMarginQuarterFilter;
    months: readonly number[];
    chainView: boolean;
  },
) => rows.filter((row) =>
  (filters.brands.length === 0 || filters.brands.includes(row.brand))
  && (filters.chainView
    ? filters.channels.includes(row.business)
    : filters.channels.length === 0 || filters.channels.includes(row.business))
  && (!filters.chainView || (
    Boolean(row.chain)
    && (filters.chains.length === 0 || filters.chains.includes(row.chain))
  ))
  && (filters.classes.length === 0 || filters.classes.includes(row.class))
  && (filters.quarter === "ANUAL"
    || (filters.quarter === "MES"
      ? filters.months.includes(row.month)
      : row.quarter === filters.quarter)),
);

/** Resuelve las comparaciones disponibles según los escenarios seleccionados. */
export const buildVisibleSalesMarginComparisons = (
  comparisons: readonly SalesMarginComparisonDefinition[],
  visibleScenarioKeys: readonly string[],
  labelForYear: (key: string) => string,
): VisibleSalesMarginComparison[] => {
  const selectedKeys = new Set(visibleScenarioKeys);
  return comparisons
    .filter(({ current, previous }) => selectedKeys.has(current) && selectedKeys.has(previous))
    .map(({ current, previous }) => ({
      current,
      previous,
      label: `${labelForYear(current).slice(2)}/${labelForYear(previous).slice(2)}`,
    }));
};

/** Calcula las dimensiones de tabla requeridas por la vista y su apertura temporal. */
export const getSalesMarginTableLayout = (
  view: SalesMarginView,
  quarterFilter: SalesMarginQuarterFilter,
  scenarioCount: number,
  comparisonCount: number,
): SalesMarginTableLayout => {
  const hasMonthBreakdown = quarterFilter !== "ANUAL";
  const hasSecondary = view === "channel"
    || view === "chainBrand"
    || view === "brandChannel"
    || view === "brandClass"
    || (hasMonthBreakdown && view === "brand");
  const hasTertiary = hasMonthBreakdown
    && (view === "chainBrand" || view === "brandChannel" || view === "brandClass");
  const visibleDataColumnCount = scenarioCount * 2 + comparisonCount;
  const primaryWidth = view === "summary" ? 100 : 140;
  const secondaryWidth = hasSecondary ? 100 : 0;
  const tertiaryWidth = hasTertiary ? 70 : 0;

  return {
    hasMonthBreakdown,
    hasSecondary,
    hasTertiary,
    visibleDataColumnCount,
    needsExpandedYearLayout: visibleDataColumnCount > 14,
    expandedTableMinWidth: primaryWidth
      + secondaryWidth
      + tertiaryWidth
      + scenarioCount * 120
      + comparisonCount * 72,
    mergePrimaryCells: view === "channel"
      || view === "chainBrand"
      || view === "brandChannel"
      || view === "brandClass"
      || (hasMonthBreakdown && view === "brand"),
  };
};
type SalesMarginFilters = {
  brands: string[];
  channels: string[];
  chains: string[];
  classes: string[];
};

export type SalesMarginFilterKey = keyof SalesMarginFilters;

const filterValue = (row: ApiRow, key: SalesMarginFilterKey) => ({
  brands: row.brand,
  channels: row.business,
  chains: row.chain,
  classes: row.class,
})[key];

const salesMarginOptionsFor = (
  rows: ApiRow[],
  filters: SalesMarginFilters,
  target: SalesMarginFilterKey,
) => uniqueLabels(rows
  .filter((row) => (Object.keys(filters) as SalesMarginFilterKey[]).every((key) =>
    key === target || filters[key].length === 0 || filters[key].includes(filterValue(row, key)),
  ))
  .map((row) => filterValue(row, target)));

export const dependentSelectionLabel = (
  options: readonly string[],
  plural: string,
  constrained: boolean,
) => constrained
  ? options.length === 1 ? options[0] : `${options.length} ${plural}`
  : undefined;

export const salesMarginBrandsForFilters = (
  rows: ApiRow[],
  selectedChannels: readonly string[],
  selectedClasses: readonly string[],
  selectedChains: readonly string[] = [],
) => salesMarginOptionsFor(rows, {
  brands: [],
  channels: [...selectedChannels],
  chains: [...selectedChains],
  classes: [...selectedClasses],
}, "brands");

export const salesMarginChannelsForFilters = (
  rows: ApiRow[],
  selectedBrands: readonly string[],
  selectedClasses: readonly string[],
  selectedChains: readonly string[] = [],
) => salesMarginOptionsFor(rows, {
  brands: [...selectedBrands],
  channels: [],
  chains: [...selectedChains],
  classes: [...selectedClasses],
}, "channels");

export const salesMarginChannelsForBrands = (
  rows: ApiRow[],
  selectedBrands: readonly string[],
) => salesMarginChannelsForFilters(rows, selectedBrands, []);

export const salesMarginClassesForFilters = (
  rows: ApiRow[],
  selectedBrands: readonly string[],
  selectedChannels: readonly string[],
  selectedChains: readonly string[] = [],
) => salesMarginOptionsFor(rows, {
  brands: [...selectedBrands],
  channels: [...selectedChannels],
  chains: [...selectedChains],
  classes: [],
}, "classes");

export const salesMarginChainsForFilters = (
  rows: ApiRow[],
  selectedBrands: readonly string[],
  selectedChannels: readonly string[],
  selectedClasses: readonly string[],
) => salesMarginOptionsFor(rows, {
  brands: [...selectedBrands],
  channels: [...selectedChannels],
  chains: [],
  classes: [...selectedClasses],
}, "chains");

export const reconcileSalesMarginFilters = (
  rows: ApiRow[],
  filters: SalesMarginFilters,
  changed: SalesMarginFilterKey,
): SalesMarginFilters => {
  const next: SalesMarginFilters = Object.fromEntries(
    Object.entries(filters).map(([key, values]) => [key, [...values]]),
  ) as SalesMarginFilters;
  const keys = Object.keys(next) as SalesMarginFilterKey[];

  for (let iteration = 0; iteration < keys.length; iteration += 1) {
    let stable = true;
    for (const key of keys) {
      if (key === changed || next[key].length === 0) continue;
      const allowed = new Set(salesMarginOptionsFor(rows, next, key));
      const valid = next[key].filter((value) => allowed.has(value));
      if (valid.length !== next[key].length) stable = false;
      next[key] = valid;
    }
    if (stable) break;
  }

  return next;
};

export const zeroMetric = (): Metric => ({ sales: 0, marginAmount: 0 });

/** Calcula el margen sobre ventas y la variación entre dos métricas. */
export const calculateMarginPercent = (metric: Metric) =>
  metric.sales ? metric.marginAmount / metric.sales : null;

export const calculateSalesVariation = (current: Metric, previous: Metric) =>
  previous.sales ? current.sales / previous.sales - 1 : null;

const addMetric = (target: ScenarioMetrics, scenario: Scenario, metric: Metric) => {
  const current = target[scenario] ?? zeroMetric();
  target[scenario] = {
    sales: current.sales + metric.sales,
    marginAmount: current.marginAmount + metric.marginAmount,
  };
};

const sumMetrics = (rows: DisplayRow[]): ScenarioMetrics => {
  const result: ScenarioMetrics = {};
  for (const row of rows) {
    for (const [scenario, metric] of Object.entries(row.metrics)) {
      if (metric) addMetric(result, scenario, metric);
    }
  }
  return result;
};

export const groupedRows = (
  rows: ApiRow[],
  primaryOf: (row: ApiRow) => string,
  secondaryOf: (row: ApiRow) => string = () => "",
  tertiaryOf: (row: ApiRow) => string = () => "",
): DisplayRow[] => {
  const grouped = new Map<string, DisplayRow>();
  for (const row of rows) {
    if (!validReportScenario(row.scenario)) continue;
    const primary = primaryOf(row);
    const secondary = secondaryOf(row);
    const tertiary = tertiaryOf(row);
    const key = `${primary}\u0000${secondary}\u0000${tertiary}`;
    const current = grouped.get(key) ?? {
      key,
      primary,
      secondary,
      tertiary,
      metrics: {},
    };
    addMetric(current.metrics, row.scenario as Scenario, {
      sales: Number(row.sales) || 0,
      marginAmount: Number(row.marginAmount) || 0,
    });
    grouped.set(key, current);
  }
  return [...grouped.values()];
};

export type SalesMarginSummaryMetrics = {
  totalMetrics: Partial<Record<string, Metric>>;
  metric2027: Metric;
  metric2026: Metric;
  salesGrowth: number | null;
  margin2027: number | null;
  margin2026: number | null;
  marginGrowth: number | null;
};

/** Calcula las métricas ejecutivas a partir de las filas ya filtradas. */
export const buildSalesMarginSummaryMetrics = (
  rows: ApiRow[],
): SalesMarginSummaryMetrics => {
  const totalMetrics = groupedRows(rows, () => "TOTAL")[0]?.metrics ?? {};
  const metric2027 = totalMetrics["2027P"] ?? zeroMetric();
  const metric2026 = totalMetrics["2026E"] ?? zeroMetric();

  const salesGrowth = metric2026.sales
    ? metric2027.sales / metric2026.sales - 1
    : null;

  const marginPercent = (metric: Metric) =>
    metric.sales ? metric.marginAmount / metric.sales : null;

  const margin2027 = marginPercent(metric2027);
  const margin2026 = marginPercent(metric2026);
  const marginGrowth = margin2027 !== null && margin2026
    ? margin2027 / margin2026 - 1
    : null;

  return {
    totalMetrics,
    metric2027,
    metric2026,
    salesGrowth,
    margin2027,
    margin2026,
    marginGrowth,
  };
};

const indexRows = (rows: ApiRow[], keyOf: (row: ApiRow) => string) => {
  const index = new Map<string, ApiRow[]>();
  for (const row of rows) {
    const key = keyOf(row);
    if (!key) continue;
    const group = index.get(key);
    if (group) group.push(row);
    else index.set(key, [row]);
  }
  return index;
};

export const sortChainLabels = (
  rows: ApiRow[],
  labels: readonly string[],
  sort: ChainSort,
  dimension: "chain" | "brand",
) => [...labels].sort((left, right) => {
  if (sort.key === dimension) {
    const comparison = left.localeCompare(right, "es");
    return sort.direction === "asc" ? comparison : -comparison;
  }
  if (/^20\d{2}(?:PS|[RPEM])?$/.test(sort.key)) {
    const total = (label: string) => rows.reduce((sum, row) =>
      (dimension === "chain" ? row.chain : row.brand) === label && row.scenario === sort.key
        ? sum + (Number(row.sales) || 0)
        : sum, 0);
    const comparison = total(left) - total(right);
    if (comparison !== 0) return sort.direction === "asc" ? comparison : -comparison;
  }
  return left.localeCompare(right, "es");
});

export const buildDisplayRows = (
  rows: ApiRow[],
  view: SalesMarginView,
  quarterFilter: SalesMarginQuarterFilter = "ANUAL",
  selectedMonths: number[] = allMonths,
  showConsolidated = true,
  visibleChains?: readonly string[],
  chainSort: ChainSort = { key: "chain", direction: "asc" },
): DisplayRow[] => {
  if (rows.length === 0) return [];

  if (quarterFilter !== "ANUAL") {
    const activeMonths = quarterFilter === "MES"
      ? [...selectedMonths].sort((left, right) => left - right)
      : quarterMonths[quarterFilter];
    const activeMonthSet = new Set(activeMonths);
    const periodRows = (
      sourceRows: ApiRow[],
      keyPrefix: string,
      primary: string,
      secondary = "",
      periodLevel: "primary" | "secondary" | "tertiary" = "secondary",
      total = false,
    ): DisplayRow[] => {
      const totalMetrics: ScenarioMetrics = {};
      const metricsByMonth = new Map<number, ScenarioMetrics>();
      for (const row of sourceRows) {
        if (!validReportScenario(row.scenario)) continue;
        if (!activeMonthSet.has(row.month)) continue;
        const scenario = row.scenario as Scenario;
        const metric = {
          sales: Number(row.sales) || 0,
          marginAmount: Number(row.marginAmount) || 0,
        };
        addMetric(totalMetrics, scenario, metric);
        const monthMetrics = metricsByMonth.get(row.month) ?? {};
        addMetric(monthMetrics, scenario, metric);
        metricsByMonth.set(row.month, monthMetrics);
      }
      const aggregateLabel = quarterFilter === "MES"
        ? activeMonths.length === 1 ? monthLabels[activeMonths[0]] : `${activeMonths.length} MESES`
        : quarterFilter;
      const childMonths = view === "summary" || activeMonths.length > 1 ? activeMonths : [];
      const parentKey = `${keyPrefix}\u0000aggregate-${quarterFilter}-${activeMonths.join("-")}`;
      const rowForPeriod = (period: string, metrics: ScenarioMetrics, keySuffix: string): DisplayRow => ({
        key: `${keyPrefix}\u0000${keySuffix}`,
        primary: periodLevel === "primary" ? period : primary,
        secondary: periodLevel === "secondary" ? period : secondary,
        tertiary: periodLevel === "tertiary" ? period : "",
        metrics,
      });
      return [
        {
          ...rowForPeriod(aggregateLabel, totalMetrics, `aggregate-${quarterFilter}-${activeMonths.join("-")}`),
          key: parentKey,
          total,
          expandable: childMonths.length > 0,
        },
        ...childMonths.map((month) => ({
          ...rowForPeriod(monthLabels[month], metricsByMonth.get(month) ?? {}, `month-${month}`),
          parentKey,
          depth: 1,
        })),
      ];
    };
    const rowForSelectedPeriod = (
      sourceRows: ApiRow[],
      keyPrefix: string,
      primary: string,
      secondary: string,
      total = false,
    ): DisplayRow => {
      const aggregate = periodRows(sourceRows, keyPrefix, primary, secondary, "tertiary", total)[0];
      return {
        ...aggregate,
        key: `${keyPrefix}\u0000${total ? "TOTAL" : "PERIOD"}`,
        tertiary: "",
        expandable: false,
        parentKey: undefined,
        depth: undefined,
      };
    };
    const totalForSelectedPeriod = (
      sourceRows: ApiRow[],
      keyPrefix: string,
      primary: string,
      secondary: string,
    ): DisplayRow => rowForSelectedPeriod(sourceRows, keyPrefix, primary, secondary, true);
    const unique = (values: string[]) => [...new Set(values)].sort((a, b) => a.localeCompare(b, "es"));

    if (view === "summary") {
      const parent = periodRows(rows, quarterFilter, "", "", "primary", true)[0];
      const children = periodRows(rows, quarterFilter, "", "", "primary").slice(1);
      return [
        ...children.map((row) => ({ ...row, parentKey: undefined, depth: undefined })),
        { ...parent, key: `summary\u0000TOTAL-${quarterFilter}`, primary: `TOTAL ${quarterFilter}`, expandable: false },
      ];
    }

    if (view === "channel") {
      const businesses = unique(rows.map((row) => row.business));
      const detail = businesses.flatMap((business) =>
        periodRows(rows.filter((row) => row.business === business), `channel-${business}`, business),
      );
      if (businesses.length <= 1) return detail;

      const total = periodRows(rows, "channel-total", "TOTAL", "", "secondary", true)[0];
      return [...detail, { ...total, expandable: false }];
    }

    if (view === "brand") {
      const consolidated = periodRows(rows, "brand-consolidated", "CONSOLIDADO", "", "secondary", true);
      const detail = unique(rows.map((row) => row.brand)).flatMap((brand) =>
        periodRows(rows.filter((row) => row.brand === brand), `brand-${brand}`, brand),
      );
      return showConsolidated ? [...detail, ...consolidated] : detail;
    }

    if (view === "chainBrand") {
      const rowsByChain = indexRows(rows, (row) => row.chain);
      const chains = visibleChains
        ? visibleChains.filter((chain) => rowsByChain.has(chain))
        : sortChainLabels(rows, unique([...rowsByChain.keys()]), chainSort, "chain");
      const consolidated = rowForSelectedPeriod(
        rows,
        "chain-brand-consolidated",
        "CONSOLIDADO",
        "TODAS",
        true,
      );
      const detail = chains.flatMap((chain) => {
        const chainRows = rowsByChain.get(chain) ?? [];
        const rowsByBrand = indexRows(chainRows, (row) => row.brand);
        const brands = sortChainLabels(chainRows, unique([...rowsByBrand.keys()]), chainSort, "brand");
        return [
          ...brands.flatMap((brand) => brand === "OTRAS"
            ? [{
                ...periodRows(
                  rowsByBrand.get(brand) ?? [],
                  `chain-brand-${chain}-${brand}`,
                  chain,
                  brand,
                  "tertiary",
                )[0],
                expandable: false,
              }]
            : periodRows(
                rowsByBrand.get(brand) ?? [],
                `chain-brand-${chain}-${brand}`,
                chain,
                brand,
                "tertiary",
              )),
          rowForSelectedPeriod(chainRows, `chain-brand-${chain}-total`, chain, "TOTAL", true),
        ];
      });
      return showConsolidated ? [...detail, consolidated] : detail;
    }

    const secondaryOf = view === "brandChannel" ? (row: ApiRow) => row.business : (row: ApiRow) => row.class;
    const consolidatedLabel = view === "brandChannel" ? "TODOS LOS CANALES" : "TODAS LAS CLASES";
    const pairs = [...new Map(rows.map((row) => {
      const secondary = secondaryOf(row);
      return [`${row.brand}\u0000${secondary}`, { primary: row.brand, secondary }] as const;
    })).values()].sort((a, b) =>
      a.primary.localeCompare(b.primary, "es") || a.secondary.localeCompare(b.secondary, "es"),
    );
    const consolidated = totalForSelectedPeriod(rows, `${view}-consolidated`, "CONSOLIDADO", consolidatedLabel);
    const brands = unique(pairs.map(({ primary }) => primary));
    const detail = brands.flatMap((brand) => {
      const brandPairs = pairs.filter(({ primary }) => primary === brand);
      const channelsOrClasses = brandPairs.flatMap(({ secondary }) => periodRows(
        rows.filter((row) => row.brand === brand && secondaryOf(row) === secondary),
        `${view}-${brand}-${secondary}`,
        brand,
        secondary,
        "tertiary",
      ));
      return [
        ...channelsOrClasses,
        totalForSelectedPeriod(
          rows.filter((row) => row.brand === brand),
          `${view}-${brand}-total`,
          brand,
          "TOTAL",
        ),
      ];
    });
    return showConsolidated ? [...detail, consolidated] : detail;
  }

  if (view === "summary") {
    const quarters = groupedRows(rows, (row) => row.quarter);
    const quarter = (name: string) => quarters.find((row) => row.primary === name) ?? {
      key: name,
      primary: name,
      secondary: "",
      tertiary: "",
      metrics: {},
    };
    const q1 = quarter("Q1"), q2 = quarter("Q2"), q3 = quarter("Q3"), q4 = quarter("Q4");
    const annualRows: DisplayRow[] = [
      q1,
      q2,
      { key: "H1", primary: "1ER SEMESTRE", secondary: "", tertiary: "", metrics: sumMetrics([q1, q2]), total: true },
      q3,
      q4,
      { key: "H2", primary: "2DO SEMESTRE", secondary: "", tertiary: "", metrics: sumMetrics([q3, q4]), total: true },
      { key: "TOTAL", primary: "TOTAL", secondary: "", tertiary: "", metrics: sumMetrics([q1, q2, q3, q4]), total: true },
    ];
    return annualRows;
  }

  if (view === "channel") {
    const quarterOrder = ["Q1", "Q2", "Q3", "Q4"];
    const detail = groupedRows(rows, (row) => row.business, (row) => row.quarter).sort((a, b) =>
      a.primary.localeCompare(b.primary, "es") || quarterOrder.indexOf(a.secondary) - quarterOrder.indexOf(b.secondary),
    );
    const businesses = [...new Set(detail.map((row) => row.primary))];
    const businessRows = businesses.flatMap((business) => {
      const rowsForBusiness = detail.filter((row) => row.primary === business);
      return [
        ...rowsForBusiness,
        { key: `${business}\u0000TOTAL`, primary: business, secondary: "TOTAL", tertiary: "", metrics: sumMetrics(rowsForBusiness), total: true },
      ];
    });
    if (businesses.length <= 1) return businessRows;

    const totalChannels = groupedRows(rows, () => "TOTAL")[0];
    return [
      ...businessRows,
      {
        key: "channel-total\u0000TOTAL",
        primary: "TOTAL",
        secondary: "TOTAL",
        tertiary: "",
        metrics: totalChannels?.metrics ?? {},
        total: true,
      },
    ];
  }

  if (view === "chainBrand") {
    const unique = (values: string[]) => [...new Set(values.filter(Boolean))].sort((a, b) => a.localeCompare(b, "es"));
    const rowsByChain = indexRows(rows, (row) => row.chain);
    const chains = visibleChains
      ? visibleChains.filter((chain) => rowsByChain.has(chain))
      : sortChainLabels(rows, unique([...rowsByChain.keys()]), chainSort, "chain");
    const consolidated = groupedRows(rows, () => "CONSOLIDADO", () => "TODAS")[0];
    const detail = chains.flatMap((chain) => {
      const chainRows = rowsByChain.get(chain) ?? [];
      const chainTotal = groupedRows(chainRows, () => chain, () => "TOTAL")[0];
      const brandOrder = sortChainLabels(
        chainRows,
        unique(chainRows.map((row) => row.brand)),
        chainSort,
        "brand",
      );
      const brandPosition = new Map(brandOrder.map((brand, index) => [brand, index]));
      const brands = groupedRows(chainRows, () => chain, (row) => row.brand).sort((a, b) =>
        (brandPosition.get(a.secondary) ?? 0) - (brandPosition.get(b.secondary) ?? 0),
      );
      return [
        ...brands,
        { ...chainTotal, key: `${chain}\u0000TOTAL`, total: true },
      ];
    });
    return showConsolidated
      ? [...detail, { ...consolidated, key: "chainBrand\u0000TOTAL", total: true }]
      : detail;
  }

  const detail = groupedRows(
    rows,
    (row) => row.brand,
    view === "brandChannel" ? (row) => row.business : view === "brandClass" ? (row) => row.class : undefined,
  ).sort((a, b) =>
    a.primary.localeCompare(b.primary, "es") || a.secondary.localeCompare(b.secondary, "es"),
  );
  if (view === "brandChannel" || view === "brandClass") {
    const brands = [...new Set(detail.map((row) => row.primary))];
    const rowsWithBrandTotals = brands.flatMap((brand) => {
      const brandRows = detail.filter((row) => row.primary === brand);
      return [
        ...brandRows,
        {
          key: `${view}\u0000${brand}\u0000TOTAL`,
          primary: brand,
          secondary: "TOTAL",
          tertiary: "",
          metrics: sumMetrics(brandRows),
          total: true,
        },
      ];
    });
    return [
      ...rowsWithBrandTotals,
      ...(showConsolidated
        ? [{ key: `${view}\u0000TOTAL`, primary: "CONSOLIDADO", secondary: "", tertiary: "", metrics: sumMetrics(detail), total: true }]
        : []),
    ];
  }
  if (!showConsolidated && view === "brand") return detail;
  return [
    ...detail,
    { key: `${view}\u0000TOTAL`, primary: "CONSOLIDADO", secondary: "", tertiary: "", metrics: sumMetrics(detail), total: true },
  ];
};

export const chainBrandRowsForAccordion = (
  rows: DisplayRow[],
  expandedChains: ReadonlySet<string>,
) => rows.filter((row) =>
  row.primary === "CONSOLIDADO"
  || expandedChains.has(row.primary)
  || (row.total === true && row.secondary === "TOTAL" && !row.parentKey)
);

/** Cuenta las marcas originales visibles por cadena. */
export const countChainBrandDetails = (rows: ApiRow[]) => {
  const brandsByChain = new Map<string, Set<string>>();

  for (const row of rows) {
    if (!row.chain) continue;

    const brands = brandsByChain.get(row.chain) ?? new Set<string>();
    brands.add(row.originalBrand || row.brand);
    brandsByChain.set(row.chain, brands);
  }

  return new Map(
    [...brandsByChain].map(([chain, brands]) => [chain, brands.size]),
  );
};

/** Identifica las cadenas que tienen marcas agrupadas bajo OTRAS. */
export const findChainsWithGroupedBrandDetails = (rows: ApiRow[]) =>
  new Set(
    rows.flatMap((row) =>
      row.brand === "OTRAS"
      && Boolean(row.originalBrand)
      && row.originalBrand !== "OTRAS"
        ? [row.chain]
        : [],
    ),
  );

export const appendChainGroupedBrandDetails = (
  rows: DisplayRow[],
  sourceRows: ApiRow[],
  expandedGroups: ReadonlySet<string>,
  periodLabel = "",
  periodMonths: readonly number[] = [],
) => {
  if (expandedGroups.size === 0) return rows;
  const detailsByChain = new Map<string, DisplayRow[]>();
  for (const chain of expandedGroups) {
    const groupedSourceRows = sourceRows.filter((row) =>
      row.chain === chain
      && row.brand === "OTRAS"
      && Boolean(row.originalBrand)
      && row.originalBrand !== "OTRAS"
    );
    const rowsByOriginalBrand = indexRows(groupedSourceRows, (row) => row.originalBrand ?? row.brand);
    const detailRows = uniqueLabels([...rowsByOriginalBrand.keys()]).flatMap((brand) => {
      const brandRows = rowsByOriginalBrand.get(brand) ?? [];
      const parentKey = `chain-brand-other-detail\u0000${chain}\u0000${brand}`;
      const parent = groupedRows(brandRows, () => chain, () => brand)[0];
      const expandableMonths = periodMonths.length > 1 ? periodMonths : [];
      return [{
        ...parent,
        key: parentKey,
        tertiary: periodLabel,
        expandable: expandableMonths.length > 0,
        depth: 1,
      }, ...expandableMonths.map((month) => ({
        key: `${parentKey}\u0000month-${month}`,
        primary: chain,
        secondary: brand,
        tertiary: monthLabels[month],
        metrics: groupedRows(
          brandRows.filter((row) => row.month === month),
          () => chain,
        )[0]?.metrics ?? {},
        parentKey,
        depth: 2,
      }))];
    });
    if (detailRows.length > 0) detailsByChain.set(chain, detailRows);
  }
  return rows.flatMap((row, index) => {
    const next = rows[index + 1];
    const isLastOtherRow = row.secondary === "OTRAS"
      && (next?.primary !== row.primary || next.secondary !== "OTRAS");
    return isLastOtherRow ? [row, ...(detailsByChain.get(row.primary) ?? [])] : [row];
  });
};

