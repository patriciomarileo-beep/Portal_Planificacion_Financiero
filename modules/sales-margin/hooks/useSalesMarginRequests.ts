"use client";

/** Coordina la carga inicial y las actualizaciones de datos de Venta & Margen. */
import {
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";
import type {
  Dispatch,
  SetStateAction,
} from "react";

import {
  loadSalesMargin,
  SalesMarginRequestError,
} from "@/modules/sales-margin/services/sales-margin-data";
import type { SalesMarginPayload } from "@/modules/sales-margin/model/sales-margin-types";

type UseSalesMarginRequestsOptions = {
  sessionScope: string;
  requestedYears: string[];
  includeChain: boolean;
  chainMonths: number[] | null;
  refreshKey: number;
  onRefreshComplete?: () => void;
  setPayload: Dispatch<SetStateAction<SalesMarginPayload | null>>;
};

export function useSalesMarginRequests({
  sessionScope,
  requestedYears,
  includeChain,
  chainMonths,
  refreshKey,
  onRefreshComplete,
  setPayload,
}: UseSalesMarginRequestsOptions) {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const handledRefreshKey = useRef(refreshKey);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      setPayload(
        await loadSalesMargin(
          sessionScope,
          true,
          requestedYears,
          includeChain,
          chainMonths,
        ),
      );
    } catch (loadError) {
      if (
        loadError instanceof SalesMarginRequestError &&
        [401, 403].includes(loadError.status)
      ) {
        setPayload(null);
      }

      setError(
        loadError instanceof Error
          ? loadError.message
          : "No fue posible cargar Venta & Margen.",
      );
    } finally {
      setLoading(false);
    }
  }, [
    chainMonths,
    includeChain,
    requestedYears,
    sessionScope,
    setPayload,
  ]);

  useEffect(() => {
    let active = true;

    void loadSalesMargin(
      sessionScope,
      false,
      requestedYears,
      includeChain,
      chainMonths,
    )
      .then((body) => {
        if (active) setPayload(body);
      })
      .catch((loadError) => {
        if (!active) return;

        if (
          loadError instanceof SalesMarginRequestError &&
          [401, 403].includes(loadError.status)
        ) {
          setPayload(null);
        }

        setError(
          loadError instanceof Error
            ? loadError.message
            : "No fue posible cargar Venta & Margen.",
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [
    chainMonths,
    includeChain,
    requestedYears,
    sessionScope,
    setPayload,
  ]);

  useEffect(() => {
    if (refreshKey === handledRefreshKey.current) return;

    handledRefreshKey.current = refreshKey;
    void load().finally(() => onRefreshComplete?.());
  }, [refreshKey, load, onRefreshComplete]);

  return {
    loading,
    setLoading,
    error,
    setError,
    load,
  };
}