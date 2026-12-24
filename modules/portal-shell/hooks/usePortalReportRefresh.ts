/** Coordina la solicitud de actualización del
 * informe activo y su finalización. */
"use client";

import {
  useCallback,
  useState,
} from "react";

import type { ProfitabilityBlView } from "@/modules/profitability-bl/hooks/useProfitabilityBlWorkspace";
import type { PortalSectionId } from "../model/portal-types";

type UsePortalReportRefreshOptions = {
  portalSection: PortalSectionId;
  blView: ProfitabilityBlView;
  onRefreshReports: () => Promise<void>;
};

const profitabilitySections = new Set([
  "ecommerce",
  "marketplace",
  "wholesale",
  "consolidada",
]);

export function usePortalReportRefresh({
  portalSection,
  blView,
  onRefreshReports,
}: UsePortalReportRefreshOptions) {
  const [refreshing, setRefreshing] = useState(false);
  const [salesMarginRefreshKey, setSalesMarginRefreshKey] =
    useState(0);
  const [
    profitabilityRefreshKey,
    setProfitabilityRefreshKey,
  ] = useState(0);

  const blActive = portalSection === "bl";
  const profitabilityForecastActive =
    (blActive && blView === "brick-life") ||
    profitabilitySections.has(portalSection);

  const refreshView = useCallback(() => {
    setRefreshing(true);

    if (portalSection === "sales-margin") {
      setSalesMarginRefreshKey((current) => current + 1);
      return;
    }

    if (profitabilityForecastActive) {
      setProfitabilityRefreshKey((current) => current + 1);
      return;
    }

    if (blActive) {
      void onRefreshReports().finally(() => {
        setRefreshing(false);
      });
      return;
    }

    setRefreshing(false);
  }, [
    blActive,
    onRefreshReports,
    portalSection,
    profitabilityForecastActive,
  ]);

  const completeSalesMarginRefresh = useCallback(() => {
    setRefreshing(false);
  }, []);

  const completeProfitabilityRefresh = useCallback(() => {
    setRefreshing(false);
  }, []);

  return {
    refreshing,
    salesMarginRefreshKey,
    profitabilityRefreshKey,
    blActive,
    profitabilityForecastActive,
    refreshView,
    completeSalesMarginRefresh,
    completeProfitabilityRefresh,
  };
}
