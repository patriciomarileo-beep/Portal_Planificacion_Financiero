"use client";

import { useCallback, useEffect, useRef } from "react";

import type { AuthUser } from "@/modules/identity/domain/auth-user";
import { UserMenu } from "@/modules/identity/ui/UserMenu";
import { EconomicIndicators } from "@/modules/market/ui/EconomicIndicators";
import { useProfitabilityBlWorkspace } from "@/modules/profitability-bl/hooks/useProfitabilityBlWorkspace";
import { usePortalNavigation } from "@/modules/portal-shell/hooks/usePortalNavigation";
import { usePortalReportRefresh } from "@/modules/portal-shell/hooks/usePortalReportRefresh";
import { PortalHome } from "@/modules/portal-shell/ui/PortalHome";
import { PortalReportContent } from "@/modules/portal-shell/ui/PortalReportContent";
import { PortalReportNavigation } from "@/modules/portal-shell/ui/PortalReportNavigation";
import { PortalReportbar } from "@/modules/portal-shell/ui/PortalReportbar";
import { PortalTopbar } from "@/modules/portal-shell/ui/PortalTopbar";
import { useSalesMarginPortal } from "@/modules/sales-margin/hooks/useSalesMarginPortal";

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
  } = usePortalNavigation({ role: authUser.role });

  const {
    salesMarginScope,
    salesMarginInitialView,
    openSalesMargin,
  } = useSalesMarginPortal({
    authUser,
    canViewSalesMargin,
    onOpenSection: setPortalSection,
    onCloseTopnav: () => setOpenTopnavGroup(null),
    onCloseMobileNav: () => setMobileNavOpen(false),
  });

  const {
    refreshing,
    salesMarginRefreshKey,
    profitabilityRefreshKey,
    blActive,
    profitabilityForecastActive,
    refreshView,
    completeSalesMarginRefresh,
    completeProfitabilityRefresh,
  } = usePortalReportRefresh({
    portalSection,
    onRefreshReports,
  });

  const blWorkspace = useProfitabilityBlWorkspace(blActive);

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

  const openHome = useCallback(() => {
    setPortalSection("home");
    setOpenTopnavGroup(null);
    setMobileNavOpen(false);
  }, [setMobileNavOpen, setOpenTopnavGroup, setPortalSection]);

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
          <UserMenu user={authUser} onLogout={onLogout} />
        }
      />

      <main ref={workspaceRef} className="portal-workspace">
        <PortalReportbar
          portalSection={portalSection}
          selectedPortalGroup={selectedPortalGroup}
          selectedPortalItem={selectedPortalItem}
          navigation={
            <PortalReportNavigation
              portalSection={portalSection}
              blWorkspace={blWorkspace}
            />
          }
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
           access={{
             canManageUsers,
             canViewHome,
           }}
           selection={{
             portalGroup: selectedPortalGroup,
             portalItem: selectedPortalItem,
           }}
           salesMargin={{
             scope: salesMarginScope,
             initialView: salesMarginInitialView,
             refreshKey: salesMarginRefreshKey,
             onRefreshComplete: completeSalesMarginRefresh,
           }}
           bl={{
             workspace: blWorkspace,
             reportsError,
             onRetry: onRetryReports,
           }}
           profitability={{
             refreshKey: profitabilityRefreshKey,
             onRefreshComplete: completeProfitabilityRefresh,
           }}
           onOpenHome={openHome}
          />
        )}
      </main>
    </div>
  );
}
