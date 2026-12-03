"use client";

import dynamic from "next/dynamic";
import { Building2, RefreshCw } from "lucide-react";

import type { SalesMarginView } from "@/app/sales-margin/SalesMargin";
import { UsersAdmin } from "@/modules/identity/ui/UsersAdmin";
import type { ProfitabilityBlWorkspaceState } from "@/modules/profitability-bl/hooks/useProfitabilityBlWorkspace";
import { ProfitabilityBlWorkspace } from "@/modules/profitability-bl/ui/ProfitabilityBlWorkspace";

import type {
  PortalGroup,
  PortalSection,
  PortalSectionId,
} from "../model/portal-types";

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
const ChannelProfitability = dynamic(
  () => import("@/app/profitability/ChannelProfitability"),
  { loading: reportLoading },
);
const CountryProfitability = dynamic(
  () => import("@/app/profitability/CountryProfitability"),
  { loading: reportLoading },
);
const SalesMargin = dynamic(
  () => import("@/app/sales-margin/SalesMargin"),
  { loading: reportLoading },
);

type PortalReportContentProps = {
  portalSection: PortalSectionId;
  canManageUsers: boolean;
  canViewHome: boolean;
  selectedPortalGroup: PortalGroup;
  selectedPortalItem: PortalSection;
  salesMarginScope: string;
  salesMarginInitialView: SalesMarginView;
  salesMarginRefreshKey: number;
  onSalesMarginRefreshComplete: () => void;
  blWorkspace: ProfitabilityBlWorkspaceState;
  reportsError: string;
  onRetryReports: () => void;
  profitabilityRefreshKey: number;
  onProfitabilityRefreshComplete: () => void;
  onOpenHome: () => void;
};

export function PortalReportContent({
  portalSection,
  canManageUsers,
  canViewHome,
  selectedPortalGroup,
  selectedPortalItem,
  salesMarginScope,
  salesMarginInitialView,
  salesMarginRefreshKey,
  onSalesMarginRefreshComplete,
  blWorkspace,
  reportsError,
  onRetryReports,
  profitabilityRefreshKey,
  onProfitabilityRefreshComplete,
  onOpenHome,
}: PortalReportContentProps) {
  if (portalSection === "sales-margin") {
    return (
      <SalesMargin
        key={`${salesMarginScope}:${salesMarginInitialView}`}
        sessionScope={salesMarginScope}
        initialView={salesMarginInitialView}
        refreshKey={salesMarginRefreshKey}
        onRefreshComplete={onSalesMarginRefreshComplete}
      />
    );
  }

  if (portalSection === "users" && canManageUsers) {
    return (
      <div className="content">
        <UsersAdmin />
      </div>
    );
  }

  if (portalSection === "bl") {
    return (
      <ProfitabilityBlWorkspace
        state={blWorkspace}
        reportsError={reportsError}
        onRetryReports={onRetryReports}
      />
    );
  }

  switch (portalSection) {
    case "ecommerce":
      return (
        <ChannelProfitability
          channel="Ecommerce"
          refreshKey={profitabilityRefreshKey}
          onRefreshComplete={onProfitabilityRefreshComplete}
        />
      );
    case "marketplace":
      return (
        <ChannelProfitability
          channel="Marketplace"
          refreshKey={profitabilityRefreshKey}
          onRefreshComplete={onProfitabilityRefreshComplete}
        />
      );
    case "wholesale":
      return (
        <ChannelProfitability
          channel="Wholesale"
          refreshKey={profitabilityRefreshKey}
          onRefreshComplete={onProfitabilityRefreshComplete}
        />
      );
    case "consolidada":
      return (
        <ChannelProfitability
          channel="Consolidado"
          refreshKey={profitabilityRefreshKey}
          onRefreshComplete={onProfitabilityRefreshComplete}
        />
      );
    case "paises":
      return <CountryProfitability />;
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
  }

  return (
    <section className="construction-page">
      <div className="construction-card">
        <i>
          <Building2 />
        </i>
        <label>
          {portalSection === "forbox"
            ? "Planificación Financiera"
            : selectedPortalGroup.label}
        </label>
        <h1>{selectedPortalItem.label}</h1>
        <strong>
          {portalSection === "forbox"
            ? "PRÓXIMAMENTE"
            : "EN CONSTRUCCIÓN"}
        </strong>
        <p>
          Este informe formará parte de Accountability Portal. Su
          estructura y fuentes de datos todavía están en preparación.
        </p>
        {canViewHome && (
          <button type="button" onClick={onOpenHome}>
            VOLVER A LA PORTADA
          </button>
        )}
      </div>
    </section>
  );
}
