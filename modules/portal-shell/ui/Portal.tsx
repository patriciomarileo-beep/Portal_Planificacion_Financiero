/** Compone la estructura principal del portal y conecta navegación, encabezados e informes. */
"use client";

import type { AuthUser } from "@/modules/identity/domain/auth-user";
import { canAccessMenu } from "@/modules/identity/domain/menu-access";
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
import { usePortalScrollReset } from "@/modules/portal-shell/hooks/usePortalScrollReset";
import { usePortalAudit } from "@/modules/portal-shell/hooks/usePortalAudit";
import type { DataSourceFeed } from "@/modules/audit/ui/DataSourcesMonitor";
import type { ProfitabilityBlView } from "@/modules/profitability-bl/hooks/useProfitabilityBlWorkspace";
import { menuForSection } from "@/modules/portal-shell/model/portal-navigation";
import type { PortalSectionId } from "@/modules/portal-shell/model/portal-types";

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
    canManageDataSources,
    mobileNavOpen,
    openTopnavGroup,
    setOpenTopnavGroup,
    openPortalSection,
    openHome,
  } = usePortalNavigation({ role: authUser.role });

  const workspaceRef = usePortalScrollReset(portalSection);

  const {
    salesMarginScope,
    salesMarginInitialView,
    openSalesMargin,
  } = useSalesMarginPortal({
    authUser,
    canViewSalesMargin,
    onOpenSection: setPortalSection,
    onCloseTopnav: () => setOpenTopnavGroup(null),
  });

  const blWorkspace = useProfitabilityBlWorkspace(portalSection === "bl");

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
    blForecastActive: portalSection === "bl" && blWorkspace.view === "brick-life",
    onRefreshReports,
  });
  const audit = usePortalAudit();

  const openDataSourceFeed = (feed: DataSourceFeed) => {
    if (feed.section === "sales-margin") {
      openSalesMargin((feed.view ?? "summary") as Parameters<typeof openSalesMargin>[0]);
      return;
    }

    if (feed.section === "bl") {
      if (feed.view) blWorkspace.setView(feed.view as ProfitabilityBlView);
      setPortalSection("bl");
      setOpenTopnavGroup(null);
      return;
    }

    const target = feed.section as PortalSectionId;
    const targetMenu = menuForSection(target);
    if (targetMenu && canAccessMenu(authUser.role, targetMenu)) {
      setPortalSection(target);
    }
    setOpenTopnavGroup(null);
  };

  const handleRefresh = portalSection === "data-sources"
    ? audit.refresh
    : refreshView;

  return (
    <div className="portal-shell microsoft-shell">
      <PortalTopbar
        portalSection={portalSection}
        defaultSection={defaultSection}
        canViewHome={canViewHome}
        canViewSalesMargin={canViewSalesMargin}
        canManageUsers={canManageUsers}
        canManageDataSources={canManageDataSources}
        visiblePortalGroups={visiblePortalGroups}
        mobileNavOpen={mobileNavOpen}
        openTopnavGroup={openTopnavGroup}
        setOpenTopnavGroup={setOpenTopnavGroup}
        setPortalSection={setPortalSection}
        onOpenAudit={() => {
          audit.setView("monitoring");
          setPortalSection("data-sources");
          setOpenTopnavGroup(null);
        }}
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
              auditView={audit.view}
              onAuditViewChange={audit.setView}
            />
          }
          showRefresh={
            blActive ||
            portalSection === "sales-margin" ||
            profitabilityForecastActive
            || (portalSection === "data-sources" && canManageDataSources)
          }
          refreshing={portalSection === "data-sources" ? audit.refreshing : refreshing}
          onRefresh={handleRefresh}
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
             canManageDataSources,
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
           audit={{
             view: audit.view,
             refreshKey: audit.refreshKey,
             onRefreshComplete: audit.completeRefresh,
             onOpenFeed: openDataSourceFeed,
           }}
           onOpenHome={openHome}
          />
        )}
      </main>
    </div>
  );
}
