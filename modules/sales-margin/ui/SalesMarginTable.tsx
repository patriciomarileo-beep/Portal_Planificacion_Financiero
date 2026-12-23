/** Renderiza las tablas de las vistas de Venta & Margen y sus interacciones de desglose. */
"use client";

import type { ReactNode } from "react";
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  ChevronDown,
  ChevronRight,
} from "lucide-react";

import type { SalesMarginView } from "../model/sales-margin-types";
import {
  salesMarginChainDisplayName,
  type ChainSort,
  type ChainSortKey,
  type DisplayRow,
  type Metric,
} from "../model/sales-margin-view-model";

type Scenario = {
  key: string;
  label: string;
};

type Comparison = {
  current: string;
  previous: string;
  label: string;
};

type SalesMarginTableProps = {
  view: SalesMarginView;
  hasMonthBreakdown: boolean;
  hasSecondary: boolean;
  hasTertiary: boolean;
  mergePrimaryCells: boolean;
  needsExpandedYearLayout: boolean;
  expandedTableMinWidth: number;
  initialLoading: boolean;
  visibleScenarios: readonly Scenario[];
  visibleComparisons: readonly Comparison[];
  visibleRows: readonly DisplayRow[];

  chainSort: ChainSort;
  onSort: (key: ChainSortKey) => void;

  expandedTemporalRows: ReadonlySet<string>;
  expandedChains: ReadonlySet<string>;
  expandedGroupedBrands: ReadonlySet<string>;
  chainBrandCounts: ReadonlyMap<string, number>;
  chainsWithGroupedBrandDetails: ReadonlySet<string>;

  onToggleTemporalRow: (key: string) => void;
  onToggleChain: (chain: string) => void;
  onToggleGroupedBrands: (chain: string) => void;

  formatSales: (value: number) => string;
  marginPercent: (metric: Metric) => number | null;
  formatPercent: (value: number | null) => string;
  variation: (current: Metric, previous: Metric) => number | null;
  variationClass: (value: number | null) => string;
};

export default function SalesMarginTable({
  view,
  hasMonthBreakdown,
  hasSecondary,
  hasTertiary,
  mergePrimaryCells,
  needsExpandedYearLayout,
  expandedTableMinWidth,
  initialLoading,
  visibleScenarios,
  visibleComparisons,
  visibleRows,
  chainSort,
  onSort,
  expandedTemporalRows,
  expandedChains,
  expandedGroupedBrands,
  chainBrandCounts,
  chainsWithGroupedBrandDetails,
  onToggleTemporalRow,
  onToggleChain,
  onToggleGroupedBrands,
  formatSales,
  marginPercent,
  formatPercent,
  variation,
  variationClass,
}: SalesMarginTableProps) {
  const sortAria = (
    key: ChainSortKey,
  ): "none" | "ascending" | "descending" => {
    if (chainSort.key !== key) return "none";
    return chainSort.direction === "asc" ? "ascending" : "descending";
  };

  const renderSortIcon = (sortKey: ChainSortKey): ReactNode => {
    if (chainSort.key !== sortKey) {
      return <ArrowUpDown aria-hidden="true" />;
    }

    return chainSort.direction === "asc"
      ? <ArrowUp aria-hidden="true" />
      : <ArrowDown aria-hidden="true" />;
};

  const primaryRowSpan = (index: number) => {
    if (!mergePrimaryCells) return 1;

    const row = visibleRows[index];
    if (index > 0 && visibleRows[index - 1].primary === row.primary) {
      return 0;
    }

    let span = 1;
    while (visibleRows[index + span]?.primary === row.primary) {
      span += 1;
    }
    return span;
  };

  const secondaryRowSpan = (index: number) => {
    if (!hasTertiary) return 1;

    const row = visibleRows[index];
    const previous = visibleRows[index - 1];

    if (
      previous?.primary === row.primary
      && previous.secondary === row.secondary
    ) {
      return 0;
    }

    let span = 1;
    while (
      visibleRows[index + span]?.primary === row.primary
      && visibleRows[index + span]?.secondary === row.secondary
    ) {
      span += 1;
    }
    return span;
  };

  const temporalCell = (row: DisplayRow, value: string): ReactNode => {
    if (!row.expandable) {
      return (
        <span className={row.depth ? "sales-margin-drilldown-label" : undefined}>
          {value || "—"}
        </span>
      );
    }

    const expanded = expandedTemporalRows.has(row.key);

    return (
      <button
        type="button"
        className="sales-margin-drilldown-toggle"
        aria-expanded={expanded}
        onClick={() => onToggleTemporalRow(row.key)}
      >
        {expanded
          ? <ChevronDown aria-hidden="true" />
          : <ChevronRight aria-hidden="true" />}
        <span>{value || "—"}</span>
      </button>
    );
  };

  const primaryCell = (row: DisplayRow): ReactNode => {
    if (view !== "chainBrand" || row.primary === "CONSOLIDADO") {
      return row.primary;
    }

    const expanded = expandedChains.has(row.primary);
    const brandCount = chainBrandCounts.get(row.primary) ?? 0;
    const displayName = salesMarginChainDisplayName(row.primary);

    return (
      <button
        type="button"
        className="sales-margin-chain-toggle"
        aria-expanded={expanded}
        aria-label={`${expanded ? "Contraer" : "Expandir"} marcas de ${row.primary}`}
        title={row.primary}
        onClick={() => onToggleChain(row.primary)}
      >
        {expanded
          ? <ChevronDown aria-hidden="true" />
          : <ChevronRight aria-hidden="true" />}
        <span className="sales-margin-chain-copy">
          <span>{displayName}</span>
          <small>{brandCount} {brandCount === 1 ? "marca" : "marcas"}</small>
        </span>
      </button>
    );
  };

  const secondaryCell = (row: DisplayRow): ReactNode => {
    if (
      view === "chainBrand"
      && row.secondary === "OTRAS"
      && !row.parentKey
      && chainsWithGroupedBrandDetails.has(row.primary)
    ) {
      const expanded = expandedGroupedBrands.has(row.primary);

      return (
        <button
          type="button"
          className="sales-margin-other-toggle"
          aria-expanded={expanded}
          onClick={() => onToggleGroupedBrands(row.primary)}
        >
          {expanded
            ? <ChevronDown aria-hidden="true" />
            : <ChevronRight aria-hidden="true" />}
          <span>OTRAS</span>
        </button>
      );
    }

    if (hasMonthBreakdown && (view === "channel" || view === "brand")) {
      return temporalCell(row, row.secondary);
    }

    return row.secondary || "—";
  };

  const primaryLabel =
    view === "summary"
      ? "Período"
      : view === "channel"
        ? "Canal"
        : view === "chainBrand"
          ? "Cadena"
          : "Marca";

  const secondaryLabel =
    view === "channel" || (view === "brand" && hasMonthBreakdown)
      ? "Período"
      : view === "chainBrand"
        ? "Marca"
        : view === "brandChannel"
          ? "Canal"
          : "Clase";

  return (
    <div className="sales-margin-table-wrap" aria-busy={initialLoading}>
      <table
        className={`sales-margin-table view-${view}${hasMonthBreakdown ? " period-breakdown" : ""}${needsExpandedYearLayout ? " expanded-years" : ""}`}
        style={
          needsExpandedYearLayout
            ? { minWidth: expandedTableMinWidth }
            : undefined
        }
      >
        <thead>
          <tr>
            <th
              rowSpan={2}
              aria-sort={view === "chainBrand" ? sortAria("chain") : undefined}
            >
              {view === "chainBrand" ? (
                <button
                  type="button"
                  className="sales-margin-sort-button dimension-sort"
                  onClick={() => onSort("chain")}
                >
                  <span>{primaryLabel}</span>
                  {renderSortIcon("chain")}
                </button>
              ) : primaryLabel}
            </th>

            {hasSecondary && (
              <th
                rowSpan={2}
                aria-sort={view === "chainBrand" ? sortAria("brand") : undefined}
                className={
                  hasMonthBreakdown && (view === "channel" || view === "brand")
                    ? "period-dimension"
                    : ""
                }
              >
                {view === "chainBrand" ? (
                  <button
                    type="button"
                    className="sales-margin-sort-button dimension-sort"
                    onClick={() => onSort("brand")}
                  >
                    <span>{secondaryLabel}</span>
                    {renderSortIcon("brand")}
                  </button>
                ) : secondaryLabel}
              </th>
            )}

            {hasTertiary && (
              <th rowSpan={2} className="period-dimension">
                Período
              </th>
            )}

            {visibleScenarios.map(({ key, label }) => (
              <th
                key={key}
                colSpan={2}
                className={`scenario scenario-${key.replace("_", "-")}`}
              >
                {label}
              </th>
            ))}

            {visibleComparisons.map((item) => (
              <th key={item.label} rowSpan={2} className="comparison">
                {item.label}
                <small>Var. venta</small>
              </th>
            ))}
          </tr>

          <tr>
            {visibleScenarios.flatMap(({ key }) => [
              <th
                key={`${key}-sales`}
                className="subhead"
                aria-sort={view === "chainBrand" ? sortAria(key) : undefined}
              >
                {view === "chainBrand" ? (
                  <button
                    type="button"
                    className="sales-margin-sort-button"
                    onClick={() => onSort(key)}
                  >
                    <span>Ventas</span>
                    {renderSortIcon(key)}
                  </button>
                ) : "Ventas"}
              </th>,
              <th key={`${key}-margin`} className="subhead">
                Mg %
              </th>,
            ])}
          </tr>
        </thead>

        <tbody>
          {initialLoading && Array.from({ length: 7 }, (_, index) => (
            <tr key={`loading-${index}`} aria-hidden="true">
              <th><span className="sales-margin-placeholder" /></th>
              {Array.from(
                {
                  length:
                    (hasSecondary ? 1 : 0)
                    + (hasTertiary ? 1 : 0)
                    + visibleScenarios.length * 2
                    + visibleComparisons.length,
                },
                (_, cell) => (
                  <td key={cell}>
                    <span className="sales-margin-placeholder" />
                  </td>
                ),
              )}
            </tr>
          ))}

          {visibleRows.map((row, index) => {
            const rowSpan = primaryRowSpan(index);
            const secondarySpan = secondaryRowSpan(index);
            const isChainRow =
              view === "chainBrand" && row.primary !== "CONSOLIDADO";
            const isExpandedChain =
              isChainRow && expandedChains.has(row.primary);
            const isChainTotal =
              isChainRow && row.total === true && row.secondary === "TOTAL";
            const isGroupedBrandDetail =
              row.key.startsWith("chain-brand-other-detail");
            const highlightTotal =
              row.total === true
              && (
                view !== "chainBrand"
                || row.primary === "CONSOLIDADO"
                || (isChainTotal && isExpandedChain)
              );

            const rowClassName = [
              highlightTotal ? "total" : "",
              isChainTotal ? "chain-total" : "",
              isChainTotal && isExpandedChain ? "is-expanded" : "",
              isGroupedBrandDetail ? "grouped-brand-child" : "",
              row.expandable ? "temporal-parent" : "",
              row.depth ? "temporal-child" : "",
            ].filter(Boolean).join(" ");

            return (
              <tr key={row.key} className={rowClassName}>
                {rowSpan > 0 && (
                  <th
                    scope={mergePrimaryCells ? "rowgroup" : "row"}
                    rowSpan={rowSpan}
                    className={
                      isChainRow
                        ? `sales-margin-chain-cell${isExpandedChain ? " is-expanded" : ""}`
                        : undefined
                    }
                  >
                    {primaryCell(row)}
                  </th>
                )}

                {hasSecondary && secondarySpan > 0 && (
                  <td
                    rowSpan={secondarySpan}
                    className={`dimension${hasMonthBreakdown && (view === "channel" || view === "brand") ? " period-dimension" : ""}`}
                  >
                    {secondaryCell(row)}
                  </td>
                )}

                {hasTertiary && (
                  <td className="dimension period-dimension">
                    {temporalCell(row, row.tertiary)}
                  </td>
                )}

                {visibleScenarios.flatMap(({ key }) => {
                  const metric = row.metrics[key];

                  return [
                    <td key={`${key}-sales`} className="number">
                      {metric ? formatSales(metric.sales) : "—"}
                    </td>,
                    <td key={`${key}-margin`} className="number margin">
                      {metric
                        ? formatPercent(marginPercent(metric))
                        : "—"}
                    </td>,
                  ];
                })}

                {visibleComparisons.map((item) => {
                  const current = row.metrics[item.current];
                  const previous = row.metrics[item.previous];
                  const value =
                    current && previous ? variation(current, previous) : null;

                  return (
                    <td
                      key={item.label}
                      className={`number variance ${variationClass(value)}`}
                    >
                      {formatPercent(value)}
                    </td>
                  );
                })}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}