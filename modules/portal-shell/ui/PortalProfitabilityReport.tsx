/** Enruta las vistas de Rentabilidad Forecast al informe correspondiente. */
"use client";

import dynamic from "next/dynamic";
import type { ReactNode } from "react";
import { RefreshCw } from "lucide-react";

import type { ForecastChannel } from "@/app/profitability/profitability-types";
import type { PortalSectionId } from "../model/portal-types";

type ProfitabilityReportId = PortalSectionId | "brick-life";

type PortalProfitabilityReportProps = {
  portalSection: ProfitabilityReportId;
  refreshKey: number;
  onRefreshComplete: () => void;
};

const reportLoading = () => (
  <div className="portal-data-status" role="status">
    <RefreshCw className="spin" />
    <p>Cargando informe…</p>
  </div>
);

const ChannelProfitability = dynamic(
  () => import("@/app/profitability/ChannelProfitability"),
  { loading: reportLoading },
);

const CountryProfitability = dynamic(
  () => import("@/app/profitability/CountryProfitability"),
  { loading: reportLoading },
);

const channelBySection: Partial<
  Record<ProfitabilityReportId, ForecastChannel>
> = {
  "brick-life": "Brick&Life",
  ecommerce: "Ecommerce",
  marketplace: "Marketplace",
  wholesale: "Wholesale",
  consolidada: "Consolidado",
};

export function getPortalProfitabilityReport({
  portalSection,
  refreshKey,
  onRefreshComplete,
}: PortalProfitabilityReportProps): ReactNode | null {
  if (portalSection === "paises") {
    return (
      <CountryProfitability
        refreshKey={refreshKey}
        onRefreshComplete={onRefreshComplete}
      />
    );
  }

  const channel = channelBySection[portalSection];

  if (!channel) {
    return null;
  }

  return (
    <ChannelProfitability
      channel={channel}
      refreshKey={refreshKey}
      onRefreshComplete={onRefreshComplete}
    />
  );
}
