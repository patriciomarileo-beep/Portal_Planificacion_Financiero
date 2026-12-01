"use client";

import dynamic from "next/dynamic";
import {
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  AlertTriangle,
  Building2,
  ChevronDown,
  Filter,
  RefreshCw,
  Search,
  X,
} from "lucide-react";

import type { AuthUser } from "@/modules/identity/domain/auth-user";
import { UserMenu } from "@/modules/identity/ui/UserMenu";
import { UsersAdmin } from "@/modules/identity/ui/UsersAdmin";
import { EconomicIndicators } from "@/modules/market/ui/EconomicIndicators";
import {
  ProfitabilityBlDataContext,
} from "@/modules/profitability-bl/context/profitability-bl-data-context";
import {
  buildStores,
  type Year,
} from "@/modules/profitability-bl/domain/store-analysis";
import {
  fwBandOf,
  type FwBand,
  type ProfitMetric,
} from "@/modules/profitability-bl/model/four-walls-analysis";
import { yearLabel } from "@/modules/profitability-bl/model/report-periods";
import { BreakEven } from "@/modules/profitability-bl/ui/BreakEven";
import { Executive } from "@/modules/profitability-bl/ui/Executive";
import { M2Analysis } from "@/modules/profitability-bl/ui/M2Analysis";
import { StoreDetail } from "@/modules/profitability-bl/ui/StoreDetail";
import { StoreMonitor } from "@/modules/profitability-bl/ui/StoreMonitor";
import { usePortalNavigation } from "@/modules/portal-shell/hooks/usePortalNavigation";
import { PortalHome } from "@/modules/portal-shell/ui/PortalHome";
import { PortalReportbar } from "@/modules/portal-shell/ui/PortalReportbar";
import { PortalTopbar } from "@/modules/portal-shell/ui/PortalTopbar";
import {
  loadSalesMargin,
} from "@/app/sales-margin/sales-margin-data";
import type { SalesMarginView } from "@/app/sales-margin/SalesMargin";
import { formatSourceUpdatedAt } from "@/app/source-updated-at";

const reportLoading = () => (
  <div className="portal-data-status" role="status">
    <RefreshCw className="spin" />
    <p>Cargando informe…</p>
  </div>
);

const NationalBenchmark = dynamic(
  () => import("@/app/market/NationalBenchmark"),
  { loading: reportLoading },
);
const InternationalBenchmark = dynamic(
  () => import("@/app/market/InternationalBenchmark"),
  { loading: reportLoading },
);
const ImportacionesIndustria = dynamic(
  () => import("@/app/market/ImportacionesIndustria"),
  { loading: reportLoading },
);
const MacroeconomicsMarket = dynamic(
  () => import("@/app/market/MacroeconomicsMarket"),
  { loading: reportLoading },
);
const RetailCncMarket = dynamic(
  () => import("@/app/market/RetailCncMarket"),
  { loading: reportLoading },
);
const ChannelProfitability = dynamic(
  () => import("@/app/profitability/ChannelProfitability"),
  { loading: reportLoading },
);
const CountryProfitability = dynamic(
  () => import("@/app/profitability/CountryProfitability"),
  { loading: reportLoading },
);
const StoreSensitivity = dynamic(
  () => import("@/app/profitability/StoreSensitivity"),
  { loading: reportLoading },
);
const SalesMargin = dynamic(
  () => import("@/app/sales-margin/SalesMargin"),
  { loading: reportLoading },
);

const chains = [
  "Hush Puppies",
  "D.House",
  "Hush Puppies Kids",
  "Rockford",
  "Columbia",
  "Mountain Hardwear",
  "Merrell",
  "Funsport",
  "Bsoul",
  "Caterpillar",
  "Shoe Express",
  "Azaleia",
  "7Veinte",
  "Vans",
  "LOP",
  "Crocs",
  "Under Armour",
  "Parfois",
  "Billabong",
  "OTROS",
];

type PortalProps = {
  authUser: AuthUser;
  onLogout: () => Promise<void>;
  reportsError: string;
  onRetryReports: () => void;
  onRefreshReports: () => Promise<void>;
};

type BlView =
  | "annual"
  | "detail"
  | "m2"
  | "monitor"
  | "break-even"
  | "sensitivity";

export function Portal({
  authUser,
  onLogout,
  reportsError,
  onRetryReports,
  onRefreshReports,
}: PortalProps) {
  const privateData = useContext(
    ProfitabilityBlDataContext,
  );
  const baseSnapshotAt =
    privateData?.baseSnapshotAt ?? "";
  const snapshotLabel =
    formatSourceUpdatedAt(baseSnapshotAt);
  const [view, setView] =
    useState<BlView>("annual");
  const [selectedChains, setSelectedChains] =
    useState<string[]>([]);
  const [query, setQuery] = useState("");
  const [quadrantYear, setQuadrantYear] =
    useState<Year>(2027);
  const [fwBand, setFwBand] =
    useState<FwBand>(null);
  const [analysisMetric, setAnalysisMetric] =
    useState<ProfitMetric>("fourWalls");
  const [refreshing, setRefreshing] =
    useState(false);
  const [salesMarginRefreshKey, setSalesMarginRefreshKey] =
    useState(0);
  const [salesMarginInitialView, setSalesMarginInitialView] =
    useState<SalesMarginView>("summary");
  const [profitabilityRefreshKey, setProfitabilityRefreshKey] =
    useState(0);
  const workspaceRef = useRef<HTMLElement>(null);

  const {
    portalSection,
    setPortalSection,
    visiblePortalGroups,
    selectedPortalGroup,
    selectedPortalItem,
    defaultSection,
    canViewHome,
    canViewSalesMargin,
    canManageUsers,
    mobileNavOpen,
    setMobileNavOpen,
    openTopnavGroup,
    setOpenTopnavGroup,
    openPortalSection,
  } = usePortalNavigation({
    role: authUser.role,
  });

  const salesMarginScope =
    `${authUser.personId}:${authUser.email}:${authUser.role}`;

  useEffect(() => {
    if (canViewSalesMargin) {
      void loadSalesMargin(salesMarginScope).catch(() => {
        // Retry when the report is opened.
      });
    }
  }, [canViewSalesMargin, salesMarginScope]);

  const blActive = portalSection === "bl";
  const profitabilityForecastActive = [
    "ecommerce",
    "marketplace",
    "wholesale",
    "consolidada",
  ].includes(portalSection);
  const needsPrivateData = blActive;
  const stores = useMemo(
    () =>
      blActive && privateData
        ? buildStores(privateData.baseConsolidada)
        : [],
    [blActive, privateData],
  );

  useEffect(() => {
    const frameId = window.requestAnimationFrame(() => {
      window.scrollTo({
        top: 0,
        left: 0,
        behavior: "auto",
      });
      workspaceRef.current?.scrollTo({
        top: 0,
        left: 0,
        behavior: "auto",
      });
    });

    return () => window.cancelAnimationFrame(frameId);
  }, [portalSection]);

  const refreshView = () => {
    setRefreshing(true);

    if (portalSection === "sales-margin") {
      setSalesMarginRefreshKey(
        (current) => current + 1,
      );
      return;
    }

    if (profitabilityForecastActive) {
      setProfitabilityRefreshKey(
        (current) => current + 1,
      );
      return;
    }

    if (blActive) {
      void onRefreshReports().finally(() =>
        setRefreshing(false),
      );
      return;
    }

    setRefreshing(false);
  };

  const completeSalesMarginRefresh = useCallback(
    () => setRefreshing(false),
    [],
  );
  const completeProfitabilityRefresh = useCallback(
    () => setRefreshing(false),
    [],
  );

  const universe = useMemo(() => {
    const needles = query
      .split(/[,;\n\r]+/)
      .map((value) => value.trim().toLowerCase())
      .filter(Boolean);

    return stores.filter((store) => {
      const matchesChain =
        selectedChains.length === 0 ||
        selectedChains.includes(store.chain);
      const matchesQuery =
        needles.length === 0 ||
        needles.some(
          (needle) =>
            store.name.toLowerCase().includes(needle) ||
            store.code.toLowerCase().includes(needle),
        );

      return matchesChain && matchesQuery;
    });
  }, [query, selectedChains, stores]);

  const selection = useMemo(
    () =>
      fwBand
        ? universe.filter(
            (store) =>
              fwBandOf(
                store,
                quadrantYear,
                analysisMetric,
              ) === fwBand,
          )
        : universe,
    [analysisMetric, fwBand, quadrantYear, universe],
  );

  const toggleChain = (chain: string) => {
    setSelectedChains((current) =>
      current.includes(chain)
        ? current.filter((item) => item !== chain)
        : [...current, chain],
    );
  };

  const blActiveFilterCount =
    selectedChains.length +
    (query.trim() ? 1 : 0) +
    (fwBand ? 1 : 0);

  const clearBlFilters = () => {
    setSelectedChains([]);
    setQuery("");
    setFwBand(null);
  };

  const openSalesMargin = (
    targetView: SalesMarginView = "summary",
  ) => {
    setSalesMarginInitialView(targetView);
    setPortalSection("sales-margin");
    setOpenTopnavGroup(null);
    setMobileNavOpen(false);
  };

  const reportNavigation = blActive ? (
    <nav>
      <button
        type="button"
        className={view === "annual" ? "active" : ""}
        onClick={() => setView("annual")}
      >
        Comparativa anual
      </button>
      <button
        type="button"
        className={view === "detail" ? "active" : ""}
        onClick={() => setView("detail")}
      >
        Detalle tiendas
      </button>
      <button
        type="button"
        className={view === "break-even" ? "active" : ""}
        onClick={() => setView("break-even")}
      >
        Break-Even
      </button>
      <button
        type="button"
        className={view === "m2" ? "active" : ""}
        onClick={() => setView("m2")}
      >
        m2
      </button>
      <button
        type="button"
        className={view === "sensitivity" ? "active" : ""}
        onClick={() => setView("sensitivity")}
      >
        Sensibilidad tiendas
      </button>
      <button
        type="button"
        className={view === "monitor" ? "active" : ""}
        onClick={() => setView("monitor")}
      >
        Monitor tiendas
      </button>
    </nav>
  ) : undefined;

  const blContent = (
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
                {selectedChains.length === 0
                  ? "TODAS"
                  : selectedChains.length === 1
                    ? selectedChains[0]
                    : `${selectedChains.length} CADENAS`}
              </strong>
            </span>
            <ChevronDown />
          </summary>
          <div className="chain-options">
            <button
              type="button"
              className={
                selectedChains.length === 0
                  ? "active"
                  : ""
              }
              onClick={() => setSelectedChains([])}
            >
              TODAS
            </button>
            {chains.map((chain) => (
              <label key={chain}>
                <input
                  type="checkbox"
                  checked={selectedChains.includes(chain)}
                  onChange={() => toggleChain(chain)}
                />
                {chain}
              </label>
            ))}
          </div>
        </details>
        <div>
          <Search />
          <input
            value={query}
            onChange={(event) =>
              setQuery(event.target.value)
            }
            placeholder="BUSCAR UNO O VARIOS CC / TIENDAS, SEPARADOS POR COMA..."
          />
        </div>
        {fwBand && (
          <i className={`filter-chip band-${fwBand}`}>
            {analysisMetric === "utility"
              ? "Utilidad"
              : "Four Walls"}{" "}
            {yearLabel(quadrantYear)} ·{" "}
            {fwBand === "negative"
              ? "Pérdida"
              : fwBand === "low"
                ? "Baja"
                : "Saludable"}
          </i>
        )}
        {blActiveFilterCount > 0 && (
          <button
            className="sales-margin-clear bl-filter-clear"
            type="button"
            onClick={clearBlFilters}
            title="Limpiar filtros"
          >
            <X /> {blActiveFilterCount}
          </button>
        )}
      </section>
      <div className="content">
        {view === "annual" ? (
          <Executive
            selection={selection}
            universe={universe}
            quadrantYear={quadrantYear}
            setQuadrantYear={setQuadrantYear}
            fwBand={fwBand}
            setFwBand={setFwBand}
            analysisMetric={analysisMetric}
            setAnalysisMetric={setAnalysisMetric}
          />
        ) : view === "detail" ? (
          <StoreDetail selection={selection} />
        ) : view === "break-even" ? (
          <BreakEven selection={selection} />
        ) : view === "m2" ? (
          <M2Analysis selection={selection} />
        ) : view === "sensitivity" ? (
          <StoreSensitivity />
        ) : (
          <StoreMonitor selection={selection} />
        )}
      </div>
      <footer>
        Planificación Financiera · Forus
        <span>INFORME EN MM$</span>
      </footer>
    </>
  );

  return (
    <div className="portal-shell microsoft-shell">
      <PortalTopbar
        portalSection={portalSection}
        defaultSection={defaultSection}
        canViewHome={canViewHome}
        canViewSalesMargin={canViewSalesMargin}
        canManageUsers={canManageUsers}
        visiblePortalGroups={visiblePortalGroups}
        mobileNavOpen={mobileNavOpen}
        setMobileNavOpen={setMobileNavOpen}
        openTopnavGroup={openTopnavGroup}
        setOpenTopnavGroup={setOpenTopnavGroup}
        setPortalSection={setPortalSection}
        openPortalSection={openPortalSection}
        openSalesMargin={openSalesMargin}
        userMenu={
          <UserMenu
            user={authUser}
            onLogout={onLogout}
          />
        }
      />

      <main
        ref={workspaceRef}
        className="portal-workspace"
      >
        <PortalReportbar
          portalSection={portalSection}
          selectedPortalGroup={selectedPortalGroup}
          selectedPortalItem={selectedPortalItem}
          navigation={reportNavigation}
          showRefresh={
            blActive ||
            portalSection === "sales-margin" ||
            profitabilityForecastActive
          }
          refreshing={refreshing}
          onRefresh={refreshView}
        />

        {portalSection === "home" ? (
          <PortalHome
            canViewSalesMargin={canViewSalesMargin}
            visiblePortalGroups={visiblePortalGroups}
            onOpenSalesMargin={openSalesMargin}
            onOpenPortalSection={openPortalSection}
            economicIndicators={<EconomicIndicators />}
          />
        ) : portalSection === "sales-margin" ? (
          <SalesMargin
            key={`${salesMarginScope}:${salesMarginInitialView}`}
            sessionScope={salesMarginScope}
            initialView={salesMarginInitialView}
            refreshKey={salesMarginRefreshKey}
            onRefreshComplete={completeSalesMarginRefresh}
          />
        ) : needsPrivateData && !privateData ? (
          <section
            className="portal-data-status"
            aria-live="polite"
          >
            {reportsError ? (
              <>
                <AlertTriangle />
                <h2>No pudimos cargar este informe</h2>
                <p>{reportsError}</p>
                <button
                  type="button"
                  onClick={onRetryReports}
                >
                  Reintentar
                </button>
              </>
            ) : (
              <>
                <RefreshCw className="spin" />
                <h2>Preparando tu informe</h2>
                <p>
                  Puedes seguir navegando mientras termina la carga.
                </p>
              </>
            )}
          </section>
        ) : portalSection === "users" && canManageUsers ? (
          <div className="content">
            <UsersAdmin />
          </div>
        ) : blActive ? (
          blContent
        ) : portalSection === "ecommerce" ? (
          <ChannelProfitability
            channel="Ecommerce"
            refreshKey={profitabilityRefreshKey}
            onRefreshComplete={completeProfitabilityRefresh}
          />
        ) : portalSection === "marketplace" ? (
          <ChannelProfitability
            channel="Marketplace"
            refreshKey={profitabilityRefreshKey}
            onRefreshComplete={completeProfitabilityRefresh}
          />
        ) : portalSection === "wholesale" ? (
          <ChannelProfitability
            channel="Wholesale"
            refreshKey={profitabilityRefreshKey}
            onRefreshComplete={completeProfitabilityRefresh}
          />
        ) : portalSection === "consolidada" ? (
          <ChannelProfitability
            channel="Consolidado"
            refreshKey={profitabilityRefreshKey}
            onRefreshComplete={completeProfitabilityRefresh}
          />
        ) : portalSection === "paises" ? (
          <CountryProfitability />
        ) : portalSection === "benchmark-nacional" ? (
          <NationalBenchmark />
        ) : portalSection === "benchmark-internacional" ? (
          <InternationalBenchmark />
        ) : portalSection === "macroeconomia-ipom" ? (
          <MacroeconomicsMarket />
        ) : portalSection === "mercado-retail-cnc" ? (
          <RetailCncMarket />
        ) : portalSection === "importaciones-retail" ? (
          <ImportacionesIndustria key="retail" />
        ) : portalSection === "importaciones-cosmeticos" ? (
          <ImportacionesIndustria
            key="cosmetics"
            variant="cosmetics"
          />
        ) : (
          <section className="construction-page">
            <div className="construction-card">
              <i>
                <Building2 />
              </i>
              <label>
                {portalSection === "forbox"
                  ? "Planificación Financiera"
                  : selectedPortalGroup.label}
              </label>
              <h1>{selectedPortalItem.label}</h1>
              <strong>
                {portalSection === "forbox"
                  ? "PRÓXIMAMENTE"
                  : "EN CONSTRUCCIÓN"}
              </strong>
              <p>
                Este informe formará parte de Accountability Portal. Su
                estructura y fuentes de datos todavía están en preparación.
              </p>
              {canViewHome && (
                <button
                  type="button"
                  onClick={() => setPortalSection("home")}
                >
                  VOLVER A LA PORTADA
                </button>
              )}
            </div>
          </section>
        )}
      </main>
    </div>
  );
}
