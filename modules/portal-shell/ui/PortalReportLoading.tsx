/** Presenta el estado de carga mientras se prepara el contenido de un informe. */
"use client";

import { RefreshCw } from "lucide-react";

export function PortalReportLoading() {
  return (
    <div className="portal-data-status" role="status">
      <RefreshCw className="spin" />
      <p>Cargando informe…</p>
    </div>
  );
}