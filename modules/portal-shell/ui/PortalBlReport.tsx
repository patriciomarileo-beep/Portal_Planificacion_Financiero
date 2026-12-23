/** Adapta las vistas de Brick & Life al contenedor de informes del portal. */
"use client";

import type { ProfitabilityBlWorkspaceState } from "@/modules/profitability-bl/hooks/useProfitabilityBlWorkspace";
import { ProfitabilityBlWorkspace } from "@/modules/profitability-bl/ui/ProfitabilityBlWorkspace";

type PortalBlReportProps = {
  state: ProfitabilityBlWorkspaceState;
  reportsError: string;
  onRetryReports: () => void;
};

export function PortalBlReport({
  state,
  reportsError,
  onRetryReports,
}: PortalBlReportProps) {
  return (
    <ProfitabilityBlWorkspace
      state={state}
      reportsError={reportsError}
      onRetryReports={onRetryReports}
    />
  );
}