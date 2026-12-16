/** Renderiza la navegación secundaria de las vistas disponibles en el informe activo. */
"use client";

import type {
  ProfitabilityBlWorkspaceState,
} from "@/modules/profitability-bl/hooks/useProfitabilityBlWorkspace";

import {
  ProfitabilityBlNavigation,
} from "@/modules/profitability-bl/ui/ProfitabilityBlWorkspace";

import type{ PortalSectionId } from "../model/portal-types";

type PortalReportNavigationProps = {
  portalSection: PortalSectionId;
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