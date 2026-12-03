"use client";

import type {
  ProfitabilityBlWorkspaceState,
} from "@/modules/profitability-bl/hooks/useProfitabilityBlWorkspace";
import {
  ProfitabilityBlNavigation,
} from "@/modules/profitability-bl/ui/ProfitabilityBlWorkspace";

type PortalReportNavigationProps = {
  portalSection: string;
  blWorkspace: ProfitabilityBlWorkspaceState;
};

export function PortalReportNavigation({
  portalSection,
  blWorkspace,
}: PortalReportNavigationProps) {
  if (portalSection !== "bl") {
    return null;
  }

  return (
    <ProfitabilityBlNavigation
      view={blWorkspace.view}
      onViewChange={blWorkspace.setView}
    />
  );
}