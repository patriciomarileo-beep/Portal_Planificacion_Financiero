/** Renderiza la navegación secundaria de las vistas disponibles en el informe activo. */
"use client";

import type {
  ProfitabilityBlWorkspaceState,
} from "@/modules/profitability-bl/hooks/useProfitabilityBlWorkspace";

import {
  ProfitabilityBlNavigation,
} from "@/modules/profitability-bl/ui/ProfitabilityBlWorkspace";

import type{ PortalSectionId } from "../model/portal-types";
import type { PortalAuditView } from "../hooks/usePortalAudit";

type PortalReportNavigationProps = {
  portalSection: PortalSectionId;
  blWorkspace: ProfitabilityBlWorkspaceState;
  auditView: PortalAuditView;
  onAuditViewChange: (view: PortalAuditView) => void;
};

export function PortalReportNavigation({
  portalSection,
  blWorkspace,
  auditView,
  onAuditViewChange,
}: PortalReportNavigationProps) {
  if (portalSection === "data-sources") {
    return (
      <nav aria-label="Secciones de Auditoría">
        <button
          type="button"
          className={auditView === "monitoring" ? "active" : ""}
          aria-current={auditView === "monitoring" ? "page" : undefined}
          onClick={() => onAuditViewChange("monitoring")}
        >
          Monitoreo
        </button>
        <button
          type="button"
          className={auditView === "sources" ? "active" : ""}
          aria-current={auditView === "sources" ? "page" : undefined}
          onClick={() => onAuditViewChange("sources")}
        >
          Orígenes
        </button>
      </nav>
    );
  }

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
