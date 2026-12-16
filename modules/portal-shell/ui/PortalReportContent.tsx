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

import type {
  PortalGroup,
  PortalSection,
  PortalSectionId,
} from "../model/portal-types";

type PortalReportContentProps = {
  portalSection: PortalSectionId;

   access: {
    canManageUsers: boolean;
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

  onOpenHome: () => void;
};

export function PortalReportContent({
  portalSection,
  access,
  selection,
  salesMargin,
  bl,
  profitability,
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
