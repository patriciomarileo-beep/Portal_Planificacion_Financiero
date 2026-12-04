"use client";

import { UsersAdmin } from "@/modules/identity/ui/UsersAdmin";
import type { ProfitabilityBlWorkspaceState } from "@/modules/profitability-bl/hooks/useProfitabilityBlWorkspace";
import { ProfitabilityBlWorkspace } from "@/modules/profitability-bl/ui/ProfitabilityBlWorkspace";
import { PortalConstructionPage } from "./PortalConstructionPage";
import { getPortalMarketReport } from "./PortalMarketReport";
import { getPortalProfitabilityReport } from "./PortalProfitabilityReport";
import { PortalSalesMarginReport } from "./PortalSalesMarginReport";
import type { SalesMarginView } from "@/app/sales-margin/SalesMargin";

import type {
  PortalGroup,
  PortalSection,
  PortalSectionId,
} from "../model/portal-types";

type PortalReportContentProps = {
  portalSection: PortalSectionId;
  canManageUsers: boolean;
  canViewHome: boolean;
  selectedPortalGroup: PortalGroup;
  selectedPortalItem: PortalSection;
  salesMarginScope: string;
  salesMarginInitialView: SalesMarginView;
  salesMarginRefreshKey: number;
  onSalesMarginRefreshComplete: () => void;
  blWorkspace: ProfitabilityBlWorkspaceState;
  reportsError: string;
  onRetryReports: () => void;
  profitabilityRefreshKey: number;
  onProfitabilityRefreshComplete: () => void;
  onOpenHome: () => void;
};

export function PortalReportContent({
  portalSection,
  canManageUsers,
  canViewHome,
  selectedPortalGroup,
  selectedPortalItem,
  salesMarginScope,
  salesMarginInitialView,
  salesMarginRefreshKey,
  onSalesMarginRefreshComplete,
  blWorkspace,
  reportsError,
  onRetryReports,
  profitabilityRefreshKey,
  onProfitabilityRefreshComplete,
  onOpenHome,
}: PortalReportContentProps) {
  if (portalSection === "sales-margin") {
    return (
      <PortalSalesMarginReport
        salesMarginScope={salesMarginScope}
        initialView={salesMarginInitialView}
        refreshKey={salesMarginRefreshKey}
        onRefreshComplete={onSalesMarginRefreshComplete}
      />
    );
  }

  if (portalSection === "users" && canManageUsers) {
    return (
      <div className="content">
        <UsersAdmin />
      </div>
    );
  }

  if (portalSection === "bl") {
    return (
      <ProfitabilityBlWorkspace
        state={blWorkspace}
        reportsError={reportsError}
        onRetryReports={onRetryReports}
      />
    );
  }



  const profitabilityReport = getPortalProfitabilityReport({
    portalSection,
    refreshKey: profitabilityRefreshKey,
    onRefreshComplete: onProfitabilityRefreshComplete,
  });

  if (profitabilityReport !== null) {
    return profitabilityReport;
  }

  const marketReport = getPortalMarketReport(portalSection);
  if (marketReport !== null) {
    return marketReport;
  }

  return (
    <PortalConstructionPage
      portalSection={portalSection}
      groupLabel={selectedPortalGroup.label}
      itemLabel={selectedPortalItem.label}
      canViewHome={canViewHome}
      onOpenHome={onOpenHome}
    />
  );
}
