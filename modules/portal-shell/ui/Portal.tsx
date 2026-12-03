"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";

import type { AuthUser } from "@/modules/identity/domain/auth-user";
import { UserMenu } from "@/modules/identity/ui/UserMenu";
import { EconomicIndicators } from "@/modules/market/ui/EconomicIndicators";
import { useProfitabilityBlWorkspace } from "@/modules/profitability-bl/hooks/useProfitabilityBlWorkspace";
import {
  ProfitabilityBlNavigation,
} from "@/modules/profitability-bl/ui/ProfitabilityBlWorkspace";
import { usePortalNavigation } from "@/modules/portal-shell/hooks/usePortalNavigation";
import { PortalHome } from "@/modules/portal-shell/ui/PortalHome";
import { PortalReportbar } from "@/modules/portal-shell/ui/PortalReportbar";
import { PortalTopbar } from "@/modules/portal-shell/ui/PortalTopbar";
import {
  loadSalesMargin,
} from "@/app/sales-margin/sales-margin-data";
import type { SalesMarginView } from "@/app/sales-margin/SalesMargin";

import {
  PortalReportContent,
} from "@/modules/portal-shell/ui/PortalReportContent";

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

  const openHome = useCallback(() => {
    setPortalSection("home");
    setOpenTopnavGroup(null);
    setMobileNavOpen(false);
  }, [setMobileNavOpen, setOpenTopnavGroup, setPortalSection]);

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
        ) : (
          <PortalReportContent
            portalSection={portalSection}
            canManageUsers={canManageUsers}
            canViewHome={canViewHome}
            selectedPortalGroup={selectedPortalGroup}
            selectedPortalItem={selectedPortalItem}
            salesMarginScope={salesMarginScope}
            salesMarginInitialView={salesMarginInitialView}
            salesMarginRefreshKey={salesMarginRefreshKey}
            onSalesMarginRefreshComplete={completeSalesMarginRefresh}
            blWorkspace={blWorkspace}
            reportsError={reportsError}
            onRetryReports={onRetryReports}
            profitabilityRefreshKey={profitabilityRefreshKey}
            onProfitabilityRefreshComplete={completeProfitabilityRefresh}
            onOpenHome={openHome}
          />
        )}
      </main>
    </div>
  );
}
