/** Compone filtros, navegación y contenido de las vistas B&L. */
"use client";

import dynamic from "next/dynamic";
import {
  AlertTriangle,
  ChevronDown,
  Filter,
  RefreshCw,
  Search,
  X,
} from "lucide-react";

import { formatSourceUpdatedAt } from "@/app/source-updated-at";

import type {
  ProfitabilityBlView,
  ProfitabilityBlWorkspaceState,
} from "../hooks/useProfitabilityBlWorkspace";
import { chainOrder } from "../model/executive-report";
import { yearLabel } from "../model/report-periods";
import { BreakEven } from "./BreakEven";
import { Executive } from "./Executive";
import { M2Analysis } from "./M2Analysis";
import { StoreDetail } from "./StoreDetail";
import { StoreMonitor } from "./StoreMonitor";

const StoreSensitivity = dynamic(
  () => import("@/app/profitability/StoreSensitivity"),
  {
    loading: () => (
      <div className="portal-data-status" role="status">
        <RefreshCw className="spin" />
        <p>Cargando informe…</p>
      </div>
    ),
  },
);

type ProfitabilityBlNavigationProps = {
  view: ProfitabilityBlView;
  onViewChange: (view: ProfitabilityBlView) => void;
};

const navigationItems: Array<{
  id: ProfitabilityBlView;
  label: string;
}> = [
  { id: "brick-life", label: "Brick & Life" },
  { id: "annual", label: "Comparativa anual" },
  { id: "detail", label: "Detalle tiendas" },
  { id: "break-even", label: "Break-Even" },
  { id: "m2", label: "m2" },
  { id: "sensitivity", label: "Sensibilidad tiendas" },
  { id: "monitor", label: "Monitor tiendas" },
];

export function ProfitabilityBlNavigation({
  view,
  onViewChange,
}: ProfitabilityBlNavigationProps) {
  return (
    <nav>
      {navigationItems.map((item) => (
        <button
          key={item.id}
          type="button"
          className={view === item.id ? "active" : ""}
          onClick={() => onViewChange(item.id)}
        >
          {item.label}
        </button>
      ))}
    </nav>
  );
}

type ProfitabilityBlWorkspaceProps = {
  state: ProfitabilityBlWorkspaceState;
  reportsError: string;
  onRetryReports: () => void;
};

export function ProfitabilityBlWorkspace({
  state,
  reportsError,
  onRetryReports,
}: ProfitabilityBlWorkspaceProps) {
  if (!state.hasData) {
    return (
      <section
        className="portal-data-status"
        aria-live="polite"
      >
        {reportsError ? (
          <>
            <AlertTriangle />
            <h2>No pudimos cargar este informe</h2>
            <p>{reportsError}</p>
            <button type="button" onClick={onRetryReports}>
              Reintentar
            </button>
          </>
        ) : (
          <>
            <RefreshCw className="spin" />
            <h2>Preparando tu informe</h2>
            <p>Puedes seguir navegando mientras termina la carga.</p>
          </>
        )}
      </section>
    );
  }

  const snapshotLabel = formatSourceUpdatedAt(
    state.baseSnapshotAt,
  );

  return (
    <>
      <section className="hero">
        <div>
          <label>
            PLANIFICACIÓN FINANCIERA · PRESUPUESTO 2027P
          </label>
          <h1>Rentabilidad de tiendas.</h1>
          <p>EERR Retail y riesgo Four Walls por tienda.</p>
        </div>
        <span className="unit-badge">
          <b>INFORME EN MM$</b>
          <small>FUENTE · BIGQUERY</small>
          <small>ACTUALIZACIÓN FUENTE · {snapshotLabel}</small>
        </span>
      </section>

      <section className="filters">
        <b>
          <Filter /> Segmentar vista
        </b>
        <details
          data-dropdown
          name="portal-dropdown"
          className="chain-multiselect"
        >
          <summary>
            <span>
              CADENA
              <strong>
                {state.selectedChains.length === 0
                  ? "TODAS"
                  : state.selectedChains.length === 1
                    ? state.selectedChains[0]
                    : `${state.selectedChains.length} CADENAS`}
              </strong>
            </span>
            <ChevronDown />
          </summary>
          <div className="chain-options">
            <button
              type="button"
              className={
                state.selectedChains.length === 0
                  ? "active"
                  : ""
              }
              onClick={() => state.setSelectedChains([])}
            >
              TODAS
            </button>
            {chainOrder.map((chain) => (
              <label key={chain}>
                <input
                  type="checkbox"
                  checked={state.selectedChains.includes(chain)}
                  onChange={() => state.toggleChain(chain)}
                />
                {chain}
              </label>
            ))}
          </div>
        </details>
        <div>
          <Search />
          <input
            value={state.query}
            onChange={(event) =>
              state.setQuery(event.target.value)
            }
            placeholder="BUSCAR UNO O VARIOS CC / TIENDAS, SEPARADOS POR COMA..."
          />
        </div>
        {state.fwBand && (
          <i className={`filter-chip band-${state.fwBand}`}>
            {state.analysisMetric === "utility"
              ? "Utilidad"
              : "Four Walls"}{" "}
            {yearLabel(state.quadrantYear)} ·{" "}
            {state.fwBand === "negative"
              ? "Pérdida"
              : state.fwBand === "low"
                ? "Baja"
                : "Saludable"}
          </i>
        )}
        {state.activeFilterCount > 0 && (
          <button
            className="sales-margin-clear bl-filter-clear"
            type="button"
            onClick={state.clearFilters}
            title="Limpiar filtros"
          >
            <X /> {state.activeFilterCount}
          </button>
        )}
      </section>

      <div className="content">
        {state.view === "annual" ? (
          <Executive
            selection={state.selection}
            universe={state.universe}
            quadrantYear={state.quadrantYear}
            setQuadrantYear={state.setQuadrantYear}
            fwBand={state.fwBand}
            setFwBand={state.setFwBand}
            analysisMetric={state.analysisMetric}
            setAnalysisMetric={state.setAnalysisMetric}
          />
        ) : state.view === "detail" ? (
          <StoreDetail selection={state.selection} />
        ) : state.view === "break-even" ? (
          <BreakEven selection={state.selection} />
        ) : state.view === "m2" ? (
          <M2Analysis selection={state.selection} />
        ) : state.view === "sensitivity" ? (
          <StoreSensitivity />
        ) : (
          <StoreMonitor selection={state.selection} />
        )}
      </div>

      <footer>
        Planificación Financiera · Forus
        <span>INFORME EN MM$</span>
      </footer>
    </>
  );
}
