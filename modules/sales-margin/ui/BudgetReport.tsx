"use client";

import {
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { X } from "lucide-react";

import type {
  BudgetMetric,
  BudgetPayload,
  BudgetRow,
  BudgetView,
} from "../model/budget-types";

import { budgetBusinesses } from "../model/budget-types";
import SalesMarginFeedback from "./SalesMarginFeedback";
import SalesMarginMultiSelectFilter from "./SalesMarginMultiSelectFilter";
import SalesMarginHero from "./SalesMarginHero";

import {
  budgetMonths,
  budgetMetricLabels,
  budgetPeriodLabels,
  budgetPercentageRows,
  budgetBusinessOrder,
  buildBudgetComparison,
} from "../model/budget-view-model";

import "./budget-report.css";

const numberFormatter = new Intl.NumberFormat(
  "es-CL",
  {
    maximumFractionDigits: 0,
  },
);

const percentFormatter = new Intl.NumberFormat(
  "es-CL",
  {
    style: "percent",
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  },
);

const budgetValueColumns = [
  ...budgetMonths.map((label, index) => ({
    key: `month-${index + 1}`,
    label,
    period: index + 1,
  })),
  { key: "annual", label: "Total año", period: "annual" },
  { key: "h1", label: "H1", period: "H1" },
  { key: "h2", label: "H2", period: "H2" },
] as const;

const budgetViewItems = [
  ["TOTAL", "Consolidado"],
  ["B&L", "B&L"],
  ["ECOM", "Ecommerce"],
  ["MKP", "Marketplace"],
  ["WH", "Wholesale"],
] as const;

function selectionLabel(
  selected: string[],
  allLabel: string,
  plural: string,
) {
  if (selected.length === 0) return allLabel;
  if (selected.length === 1) return selected[0];
  return `${selected.length} ${plural}`;
}

function BudgetTable({
  title,
  rows,
  metric,
  isTotal = false,
}: {
  title: string;
  rows: BudgetRow[];
  metric: BudgetMetric;
  isTotal?: boolean;
}) {
  const columns = useMemo(
    () =>
      budgetValueColumns.map((column) =>
        buildBudgetComparison(rows, metric, column.period),
      ),
    [rows, metric],
  );

  return (
    <section
      className={
        isTotal
          ? "budget-block budget-block-total"
          : "budget-block"
      }
    >
      <h3>{title}</h3>

      <div className="budget-table-scroll">
        <table className="budget-table">
          <thead>
            <tr>
              <th>Período</th>

              {budgetValueColumns.map((column) => (
                <th
                  key={column.key}
                  className={column.period === "annual" ? "budget-total-column" : undefined}
                >
                  {column.label}
                </th>
              ))}
            </tr>
          </thead>

          <tbody>
            {budgetPeriodLabels.map((label, index) => {
              const isVariation =
                budgetPercentageRows.has(index);

              const isPercentage =
                isVariation || metric.endsWith("_pct");

              return (
                <tr
                  key={label}
                  className={
                    isVariation
                      ? "budget-variation"
                      : "budget-value-row"
                  }
                >
                  <th>{label}</th>

                  {columns.map((column, colIndex) => {
                    const value = column[index];
                    const displayColumn = budgetValueColumns[colIndex];

                    const colorClass = isVariation
                      ? value > 0
                        ? "budget-positive"
                        : value < 0
                          ? "budget-negative"
                          : ""
                      : "";

                    return (
                      <td
                        key={colIndex}
                        className={[
                          colorClass,
                          displayColumn.period === "annual" ? "budget-total-column" : "",
                        ].filter(Boolean).join(" ")}
                      >
                        {isPercentage
                          ? percentFormatter.format(value)
                          : numberFormatter.format(
                              value / 1000,
                            )}
                      </td>
                    );
                  })}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}

type BudgetDetailGroup = {
  cadena: string;
  clase: string;
  rows: BudgetRow[];
};

function BudgetDetailTable({
  groups,
  metric,
  brand,
  selectedClass,
  selectedChain,
}: {
  groups: BudgetDetailGroup[];
  metric: BudgetMetric;
  brand: string[];
  selectedClass: string[];
  selectedChain: string[];
}) {
  const details = useMemo(
    () =>
      groups.map((group) => ({
        ...group,
        columns: budgetValueColumns.map((column) =>
          buildBudgetComparison(group.rows, metric, column.period),
        ),
      })),
    [groups, metric],
  );

  if (details.length === 0) return null;

  return (
    <section className="budget-block">
      <div className="budget-detail-heading">
        <h3>Apertura por clase y cadena</h3>

        <div className="budget-detail-legend">
          <div>
            <span>Marca</span>
            <strong>{selectionLabel(brand, "TODAS", "MARCAS")}</strong>
          </div>

          <div>
            <span>Clase</span>
            <strong>{selectionLabel(selectedClass, "TODAS", "CLASES")}</strong>
          </div>

          <div>
            <span>Cadena</span>
            <strong>{selectionLabel(selectedChain, "TODAS", "CADENAS")}</strong>
          </div>

          <div>
            <span>INDICADOR</span>
            <strong>{budgetMetricLabels[metric].toLocaleUpperCase("es")}</strong>
          </div>
        </div>
      </div>

      <div className="budget-table-scroll">
        <table className="budget-table budget-detail-table">
          <colgroup>
            <col />
            <col />
            <col />
            {budgetValueColumns.map((column) => (
              <col key={column.key} />
            ))}
          </colgroup>
          <thead>
            <tr>
              <th className="budget-detail-class">Clase</th>
              <th className="budget-detail-chain">Cadena</th>
              <th className="budget-detail-period">Período</th>

              {budgetValueColumns.map((column) => (
                <th
                  key={column.key}
                  className={column.period === "annual" ? "budget-total-column" : undefined}
                >
                  {column.label}
                </th>
              ))}
            </tr>
          </thead>

          <tbody>
            {details.flatMap((group, groupIndex) => {
              const isClassStart =
                groupIndex === 0 || details[groupIndex - 1].clase !== group.clase;
              const groupBoundaryClass = isClassStart
                ? "budget-detail-group-start budget-detail-class-start"
                : "budget-detail-group-start";

              return budgetPeriodLabels.map((label, periodIndex) => {
                const isVariation = budgetPercentageRows.has(periodIndex);
                const isPercentage = isVariation || metric.endsWith("_pct");

                return (
                  <tr
                    key={JSON.stringify([group.clase, group.cadena, label])}
                    className={periodIndex === 0 ? groupBoundaryClass : undefined}
                  >
                    {periodIndex === 0 && (
                      <>
                        <th
                          className="budget-detail-class"
                          rowSpan={budgetPeriodLabels.length}
                          scope="rowgroup"
                        >
                          {group.clase}
                        </th>
                        <th
                          className="budget-detail-chain"
                          rowSpan={budgetPeriodLabels.length}
                          scope="rowgroup"
                        >
                          {group.cadena}
                        </th>
                      </>
                    )}

                    <th className="budget-detail-period" scope="row">
                      {label}
                    </th>

                    {group.columns.map((column, columnIndex) => {
                      const value = column[periodIndex];
                      const displayColumn = budgetValueColumns[columnIndex];
                      const colorClass = isVariation
                        ? value > 0
                          ? "budget-positive"
                          : value < 0
                            ? "budget-negative"
                            : ""
                        : "";

                      return (
                        <td
                          key={columnIndex}
                          className={[
                            colorClass,
                            displayColumn.period === "annual" ? "budget-total-column" : "",
                          ].filter(Boolean).join(" ")}
                        >
                          {isPercentage
                            ? percentFormatter.format(value)
                            : numberFormatter.format(value / 1000)}
                        </td>
                      );
                    })}
                  </tr>
                );
              });
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}

export default function BudgetReport({
  refreshKey = 0,
  onRefreshComplete,
}: {
  refreshKey?: number;
  onRefreshComplete?: () => void;
}) {
  const [payload, setPayload] =
    useState<BudgetPayload | null>(null);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [brand, setBrand] = useState<string[]>([]);
  const [classFilter, setClassFilter] = useState<string[]>([]);
  const [chainFilter, setChainFilter] = useState<string[]>([]);

  const [view, setView] = useState<BudgetView>("TOTAL");

  const [metric, setMetric] =
    useState<BudgetMetric>("venta_neta");

  const refreshCompleteRef =
    useRef(onRefreshComplete);

  useEffect(() => {
    refreshCompleteRef.current = onRefreshComplete;
  }, [onRefreshComplete]);

  useEffect(() => {
    const controller = new AbortController();

    async function loadBudget() {
      setLoading(true);
      setError("");

      try {
        const response = await fetch(
          `/api/sales-margin/budget?refresh=${
            refreshKey > 0 ? 1 : 0
          }`,
          {
            cache: "no-store",
            signal: controller.signal,
          },
        );

        const data =
          await response.json() as BudgetPayload;

        if (!response.ok) {
          throw new Error(
            data.error ||
              "No fue posible cargar Presupuesto.",
          );
        }

        if (!Array.isArray(data.rows)) {
          throw new Error(
            "La API devolvió una respuesta inválida.",
          );
        }

        if (controller.signal.aborted) return;

        setPayload(data);

        setBrand((current) =>
          current.filter((selectedBrand) =>
            data.rows.some((row) => row.marca === selectedBrand),
          ),
        );
      } catch (err) {
        if (!controller.signal.aborted) {
          setError(
            err instanceof Error
              ? err.message
              : "Error inesperado.",
          );
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
          refreshCompleteRef.current?.();
        }
      }
    }

    void loadBudget();

    return () => controller.abort();
  }, [refreshKey]);

  const brands = useMemo(
    () =>
      [...new Set(
        (payload?.rows ?? []).map(
          (row) => row.marca,
        ),
      )].sort((a, b) => a.localeCompare(b, "es")),
    [payload],
  );

  const scopedRows = useMemo(
    () =>
      (payload?.rows ?? []).filter(
        (row) =>
          (brand.length === 0 || brand.includes(row.marca)) &&
          (row.negocio !== "BRICK & LIFE" ||
            !["MARKETING", "SERVICIOS"].includes(
              row.clase.trim().toLocaleUpperCase("es"),
            )) &&
          (
            view === "TOTAL" ||
            row.negocio === budgetBusinesses[view]
          ),
      ),
    [payload, brand, view],
  );

  const classes = useMemo(
    () =>
      [...new Set(scopedRows.map((row) => row.clase))]
        .sort((a, b) => a.localeCompare(b, "es")),
    [scopedRows],
  );

  const chains = useMemo(
    () =>
      [...new Set(scopedRows.map((row) => row.cadena))]
        .sort((a, b) => a.localeCompare(b, "es")),
    [scopedRows],
  );

  const activeClasses = classFilter.filter((item) => classes.includes(item));
  const activeChains = chainFilter.filter((item) => chains.includes(item));
  const activeFilterCount =
    brand.length +
    activeClasses.length +
    activeChains.length +
    Number(metric !== "venta_neta");

  const clearFilters = () => {
    setBrand([]);
    setClassFilter([]);
    setChainFilter([]);
    setMetric("venta_neta");
  };

  const filteredRows = useMemo(
    () =>
      scopedRows.filter(
        (row) =>
          (activeClasses.length === 0 || activeClasses.includes(row.clase)) &&
          (activeChains.length === 0 || activeChains.includes(row.cadena)),
      ),
    [scopedRows, activeClasses, activeChains],
  );

  const businessGroups = useMemo(
    () =>
      budgetBusinessOrder.map((business) => ({
        business,
        rows: filteredRows.filter(
          (row) => row.negocio === business,
        ),
      })),
    [filteredRows],
  );

  const detailGroups = useMemo(() => {
    const groups = new Map<
      string,
      BudgetDetailGroup
    >();

    if (view === "TOTAL") {
      return [];
    }

    for (const row of filteredRows) {
      const key = JSON.stringify([row.clase, row.cadena]);

      let group = groups.get(key);

      if (!group) {
        group = {
          cadena: row.cadena,
          clase: row.clase,
          rows: [],
        };

        groups.set(key, group);
      }

      group.rows.push(row);
    }

    return [...groups.values()].sort(
      (a, b) =>
        a.clase.localeCompare(b.clase, "es") ||
        a.cadena.localeCompare(b.cadena, "es"),
    );
  }, [filteredRows, view]);

  return (
    <div className="sales-margin-module budget-report">
      <SalesMarginHero
        updatedAt={payload?.refreshedAt ?? "Consultando…"}
      />

      <div className="budget-filters">
        <SalesMarginMultiSelectFilter
          label="MARCA"
          plural="MARCAS"
          allLabel="TODAS"
          options={brands}
          selected={brand}
          onChange={setBrand}
          selectionMode="single"
        />

        <SalesMarginMultiSelectFilter
          label="CLASE"
          plural="CLASES"
          allLabel="TODAS"
          options={classes}
          selected={activeClasses}
          onChange={setClassFilter}
        />

        <SalesMarginMultiSelectFilter
          label="CADENA"
          plural="CADENAS"
          allLabel="TODAS"
          options={chains}
          selected={activeChains}
          onChange={setChainFilter}
        />

        <SalesMarginMultiSelectFilter
          label="INDICADOR"
          plural="INDICADORES"
          allLabel=""
          options={Object.keys(budgetMetricLabels) as BudgetMetric[]}
          selected={[metric]}
          onChange={(values) => {
            const selectedMetric = values.at(-1);
            if (selectedMetric) setMetric(selectedMetric);
          }}
          displayOption={(value) =>
            budgetMetricLabels[value].toLocaleUpperCase("es")
          }
          selectionMode="single"
        />

        {activeFilterCount > 0 && (
          <button
            className="sales-margin-clear"
            type="button"
            onClick={clearFilters}
            title="Limpiar filtros"
            aria-label={`Limpiar filtros (${activeFilterCount})`}
          >
            <X aria-hidden="true" /> {activeFilterCount}
          </button>
        )}
      </div>

      <nav
        className="budget-tabs"
        aria-label="Vistas de presupuesto"
      >
        {budgetViewItems.map(([item, label]) => (
            <button
              key={item}
              type="button"
              className={view === item ? "active" : ""}
              aria-pressed={view === item}
              onClick={() => setView(item)}
            >
              {label}
            </button>
          ))}
        
      </nav>

      <div className="budget-information">
        <span>
          {metric.endsWith("_pct")
            ? "Valores porcentuales"
            : "Importes en miles de CLP"}
        </span>

        <span>
          2026: Real ene–nov + Forecast dic
        </span>
      </div>

      {loading && (
        <SalesMarginFeedback
          variant="loading"
          hasPayload={Boolean(payload)}
        />
      )}

      {error && (
        <p role="alert" className="budget-error">
          {error}
        </p>
      )}

      {!error && payload && (
        <>
          {view === "TOTAL" ? (
            <>
              {businessGroups.map((group) => (
                <BudgetTable
                  key={group.business}
                  title={group.business}
                  rows={group.rows}
                  metric={metric}
                />
              ))}

              <BudgetTable
                title={
                  brand.length === 1
                    ? `TOTAL ${brand[0]}`
                    : brand.length > 1
                      ? `TOTAL ${brand.length} MARCAS`
                      : "TOTAL FORUS"
                }
                rows={filteredRows}
                metric={metric}
                isTotal
              />
            </>
          ) : (
            <>
              <BudgetTable
                title={`${budgetBusinesses[view]} · ${
                  selectionLabel(brand, "TODAS LAS MARCAS", "MARCAS")
                }`}
                rows={filteredRows}
                metric={metric}
                isTotal
              />
      
              <BudgetDetailTable
                groups={detailGroups}
                metric={metric}
                brand={brand}
                selectedClass={activeClasses}
                selectedChain={activeChains}
              />
            </>
          )}
        </>
      )}
    </div>
  );
}
