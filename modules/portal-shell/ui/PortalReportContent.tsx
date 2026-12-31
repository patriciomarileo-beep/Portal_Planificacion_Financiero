/** Selecciona y renderiza el contenido del informe según la sección y vista activas. */
"use client";

import type { ProfitabilityBlWorkspaceState } from "@/modules/profitability-bl/hooks/useProfitabilityBlWorkspace";
import { PortalConstructionPage } from "./PortalConstructionPage";
import { getPortalMarketReport } from "./PortalMarketReport";
import { getPortalProfitabilityReport } from "./PortalProfitabilityReport";
import { PortalSalesMarginReport } from "./PortalSalesMarginReport";
import type { SalesMarginView } from "@/modules/sales-margin/model/sales-margin-types";
import { PortalUsersReport } from "./PortalUsersReport";
import { PortalBlReport } from "./PortalBlReport";
import DataSourcesMonitor, { type DataSourceFeed } from "@/modules/audit/ui/DataSourcesMonitor";
import SalesReconciliationMonitor from "@/modules/audit/ui/SalesReconciliationMonitor";
import Visitas from "@/modules/audit/ui/Visitas";
import ChannelProfitability from "@/app/profitability/ChannelProfitability";
import type { PortalAuditView } from "../hooks/usePortalAudit";

import type {
  PortalGroup,
  PortalSection,
  PortalSectionId,
} from "../model/portal-types";

type PortalReportContentProps = {
  portalSection: PortalSectionId;

   access: {
    canManageUsers: boolean;
    canManageDataSources: boolean;
    canViewHome: boolean;
  };

  selection: {
    portalGroup: PortalGroup;
    portalItem: PortalSection;
  };

  salesMargin: {
    scope: string;
    initialView: SalesMarginView;
    refreshKey: number;
    onRefreshComplete: () => void;
  };

  bl: {
    workspace: ProfitabilityBlWorkspaceState;
    reportsError: string;
    onRetry: () => void;
  };

  profitability: {
    refreshKey: number;
    onRefreshComplete: () => void;
  };

  audit: {
    view: PortalAuditView;
    refreshKey: number;
    onRefreshComplete: (view: PortalAuditView) => void;
    onOpenFeed: (feed: DataSourceFeed) => void;
  };

  onOpenHome: () => void;
};

export function PortalReportContent({
  portalSection,
  access,
  selection,
  salesMargin,
  bl,
  profitability,
  audit,
  onOpenHome,
}: PortalReportContentProps) {
  if (portalSection === "sales-margin") {
    return (
      <PortalSalesMarginReport
        salesMarginScope={salesMargin.scope}
        initialView={salesMargin.initialView}
        refreshKey={salesMargin.refreshKey}
        onRefreshComplete={salesMargin.onRefreshComplete}
      />
    );
  }

  if (portalSection === "users" && access.canManageUsers) {
    return <PortalUsersReport />;
  }

  if (portalSection === "visits" && access.canManageUsers) {
    return <Visitas />;
  }

  if (portalSection === "data-sources" && access.canManageDataSources) {
    if (audit.view === "sources") {
      return (
        <DataSourcesMonitor
          onOpenFeed={audit.onOpenFeed}
          refreshKey={audit.refreshKey}
          onRefreshComplete={() => audit.onRefreshComplete("sources")}
        />
      );
    }

    return (
      <SalesReconciliationMonitor
        refreshKey={audit.refreshKey}
        onRefreshComplete={() => audit.onRefreshComplete("monitoring")}
      />
    );
  }

  if (portalSection === "bl" && bl.workspace.view === "brick-life") {
    return <ChannelProfitability channel="Brick&Life" refreshKey={profitability.refreshKey} onRefreshComplete={profitability.onRefreshComplete} />;
  }

  if (portalSection === "bl") {
    return (
      <PortalBlReport
        state={bl.workspace}
        reportsError={bl.reportsError}
        onRetryReports={bl.onRetry}
      />
    );
  }

  const profitabilityReport = getPortalProfitabilityReport({
    portalSection,
    refreshKey: profitability.refreshKey,
    onRefreshComplete: profitability.onRefreshComplete,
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
      groupLabel={selection.portalGroup.label}
      itemLabel={selection.portalItem.label}
      canViewHome={access.canViewHome}
      onOpenHome={onOpenHome}
    />
  );
}
