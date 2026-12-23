/** Conecta las vistas de Venta & Margen con la navegación y el ciclo de vida del portal. */
"use client";

import dynamic from "next/dynamic";
import { RefreshCw } from "lucide-react";

import type { SalesMarginView } from "@/modules/sales-margin/model/sales-margin-types";

type PortalSalesMarginReportProps = {
  salesMarginScope: string;
  initialView: SalesMarginView;
  refreshKey: number;
  onRefreshComplete: () => void;
};

const reportLoading = () => (
  <div className="portal-data-status" role="status">
    <RefreshCw className="spin" />
    <p>Cargando informe…</p>
  </div>
);

const SalesMargin = dynamic(
  () => import("@/app/sales-margin/SalesMargin"),
  { loading: reportLoading },
);

export function PortalSalesMarginReport({
  salesMarginScope,
  initialView,
  refreshKey,
  onRefreshComplete,
}: PortalSalesMarginReportProps) {
  return (
    <SalesMargin
      key={`${salesMarginScope}:${initialView}`}
      sessionScope={salesMarginScope}
      initialView={initialView}
      refreshKey={refreshKey}
      onRefreshComplete={onRefreshComplete}
    />
  );
}