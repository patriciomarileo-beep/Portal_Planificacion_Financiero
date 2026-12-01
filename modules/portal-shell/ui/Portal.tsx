"use client";

import dynamic from "next/dynamic";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";
import {
  Building2,
  RefreshCw,
} from "lucide-react";

import type { AuthUser } from "@/modules/identity/domain/auth-user";
import { UserMenu } from "@/modules/identity/ui/UserMenu";
import { UsersAdmin } from "@/modules/identity/ui/UsersAdmin";
import { EconomicIndicators } from "@/modules/market/ui/EconomicIndicators";
import { useProfitabilityBlWorkspace } from "@/modules/profitability-bl/hooks/useProfitabilityBlWorkspace";
import {
  ProfitabilityBlNavigation,
  ProfitabilityBlWorkspace,
} from "@/modules/profitability-bl/ui/ProfitabilityBlWorkspace";
import { usePortalNavigation } from "@/modules/portal-shell/hooks/usePortalNavigation";
import { PortalHome } from "@/modules/portal-shell/ui/PortalHome";
import { PortalReportbar } from "@/modules/portal-shell/ui/PortalReportbar";
import { PortalTopbar } from "@/modules/portal-shell/ui/PortalTopbar";
import {
  loadSalesMargin,
} from "@/app/sales-margin/sales-margin-data";
import type { SalesMarginView } from "@/app/sales-margin/SalesMargin";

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
const SalesMargin = dynamic(
  () => import("@/app/sales-margin/SalesMargin"),
  { loading: reportLoading },
);

type PortalProps = {
  authUser: AuthUser;
  onLogout: () => Promise<void>;
  reportsError: string;
  onRetryReports: () => void;
  onRefreshReports: () => Promise<void>;
};

export function Portal({
  authUser,
  onLogout,
  reportsError,
  onRetryReports,
  onRefreshReports,
}: PortalProps) {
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
  const blWorkspace = useProfitabilityBlWorkspace(blActive);
  const profitabilityForecastActive = [
    "ecommerce",
    "marketplace",
    "wholesale",
    "consolidada",
  ].includes(portalSection);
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

  const openSalesMargin = (
    targetView: SalesMarginView = "summary",
  ) => {
    setSalesMarginInitialView(targetView);
    setPortalSection("sales-margin");
    setOpenTopnavGroup(null);
    setMobileNavOpen(false);
  };

  const reportNavigation = blActive ? (
    <ProfitabilityBlNavigation
      view={blWorkspace.view}
      onViewChange={blWorkspace.setView}
    />
  ) : undefined;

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
        ) : portalSection === "users" && canManageUsers ? (
          <div className="content">
            <UsersAdmin />
          </div>
        ) : blActive ? (
          <ProfitabilityBlWorkspace
            state={blWorkspace}
            reportsError={reportsError}
            onRetryReports={onRetryReports}
          />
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
