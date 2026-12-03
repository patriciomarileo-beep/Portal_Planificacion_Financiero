"use client";

import dynamic from "next/dynamic";
import type { ReactNode } from "react";
import { RefreshCw } from "lucide-react";

import type { PortalSectionId } from "../model/portal-types";

const reportLoading = () => (
  <div className="portal-data-status" role="status">
    <RefreshCw className="spin" />
    <p>Cargando informe…</p>
  </div>
);

const NationalBenchmark = dynamic(
  () => import("@/app/market/NationalBenchmark"),
  { loading: reportLoading },
);
const InternationalBenchmark = dynamic(
  () => import("@/app/market/InternationalBenchmark"),
  { loading: reportLoading },
);
const ImportacionesIndustria = dynamic(
  () => import("@/app/market/ImportacionesIndustria"),
  { loading: reportLoading },
);
const MacroeconomicsMarket = dynamic(
  () => import("@/app/market/MacroeconomicsMarket"),
  { loading: reportLoading },
);
const RetailCncMarket = dynamic(
  () => import("@/app/market/RetailCncMarket"),
  { loading: reportLoading },
);

export function getPortalMarketReport(
  portalSection: PortalSectionId,
): ReactNode | null {
  switch (portalSection) {
    case "benchmark-nacional":
      return <NationalBenchmark />;

    case "benchmark-internacional":
      return <InternationalBenchmark />;

    case "macroeconomia-ipom":
      return <MacroeconomicsMarket />;

    case "mercado-retail-cnc":
      return <RetailCncMarket />;

    case "importaciones-retail":
      return <ImportacionesIndustria key="retail" />;

    case "importaciones-cosmeticos":
      return (
        <ImportacionesIndustria
          key="cosmetics"
          variant="cosmetics"
        />
      );

    default:
      return null;
  }
}