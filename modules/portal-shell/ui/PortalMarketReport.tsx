/** Adapta los informes de Mercado al contenedor común de navegación y actualización. */
"use client";

import dynamic from "next/dynamic";
import type { ReactNode } from "react";
import { PortalReportLoading } from "./PortalReportLoading";
import type { PortalSectionId } from "../model/portal-types";

const NationalBenchmark = dynamic(
  () => import("@/app/market/NationalBenchmark"),
  { loading: () => <PortalReportLoading /> }
);
const InternationalBenchmark = dynamic(
  () => import("@/app/market/InternationalBenchmark"),
  { loading: () => <PortalReportLoading /> }
);
const ImportacionesIndustria = dynamic(
  () => import("@/app/market/ImportacionesIndustria"),
  { loading: () => <PortalReportLoading /> },
);
const MacroeconomicsMarket = dynamic(
  () => import("@/app/market/executive/MacroExecutive"),
  { loading: () => <PortalReportLoading /> },
);
const RetailCncMarket = dynamic(
  () => import("@/app/market/executive/RetailExecutive"),
  { loading: () => <PortalReportLoading /> },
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
