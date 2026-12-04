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