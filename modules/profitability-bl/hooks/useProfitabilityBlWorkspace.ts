/** Coordina vista, filtros y estado de trabajo del espacio B&L. */
"use client";

import {
  useContext,
  useMemo,
  useState,
  type Dispatch,
  type SetStateAction,
} from "react";

import {
  ProfitabilityBlDataContext,
} from "../context/profitability-bl-data-context";
import {
  buildStores,
  type StoreRow,
  type Year,
} from "../domain/store-analysis";
import {
  fwBandOf,
  type FwBand,
  type ProfitMetric,
} from "../model/four-walls-analysis";

export type ProfitabilityBlView =
  | "brick-life"
  | "annual"
  | "detail"
  | "m2"
  | "monitor"
  | "break-even"
  | "sensitivity";

export type ProfitabilityBlWorkspaceState = {
  hasData: boolean;
  baseSnapshotAt: string;
  view: ProfitabilityBlView;
  setView: Dispatch<SetStateAction<ProfitabilityBlView>>;
  selectedChains: string[];
  setSelectedChains: Dispatch<SetStateAction<string[]>>;
  query: string;
  setQuery: Dispatch<SetStateAction<string>>;
  quadrantYear: Year;
  setQuadrantYear: Dispatch<SetStateAction<Year>>;
  fwBand: FwBand;
  setFwBand: Dispatch<SetStateAction<FwBand>>;
  analysisMetric: ProfitMetric;
  setAnalysisMetric: Dispatch<SetStateAction<ProfitMetric>>;
  universe: StoreRow[];
  selection: StoreRow[];
  activeFilterCount: number;
  toggleChain: (chain: string) => void;
  clearFilters: () => void;
};

export function useProfitabilityBlWorkspace(
  active: boolean,
): ProfitabilityBlWorkspaceState {
  const privateData = useContext(
    ProfitabilityBlDataContext,
  );
  const [view, setView] =
    useState<ProfitabilityBlView>("brick-life");
  const [selectedChains, setSelectedChains] =
    useState<string[]>([]);
  const [query, setQuery] = useState("");
  const [quadrantYear, setQuadrantYear] =
    useState<Year>(2027);
  const [fwBand, setFwBand] =
    useState<FwBand>(null);
  const [analysisMetric, setAnalysisMetric] =
    useState<ProfitMetric>("fourWalls");

  const needsStoreData = active && view !== "brick-life";
  const stores = useMemo(
    () =>
      needsStoreData && privateData
        ? buildStores(privateData.baseConsolidada)
        : [],
    [needsStoreData, privateData],
  );

  const universe = useMemo(() => {
    const needles = query
      .split(/[,;\n\r]+/)
      .map((value) => value.trim().toLowerCase())
      .filter(Boolean);

    return stores.filter((store) => {
      const matchesChain =
        selectedChains.length === 0 ||
        selectedChains.includes(store.chain);
      const matchesQuery =
        needles.length === 0 ||
        needles.some(
          (needle) =>
            store.name.toLowerCase().includes(needle) ||
            store.code.toLowerCase().includes(needle),
        );

      return matchesChain && matchesQuery;
    });
  }, [query, selectedChains, stores]);

  const selection = useMemo(
    () =>
      fwBand
        ? universe.filter(
            (store) =>
              fwBandOf(
                store,
                quadrantYear,
                analysisMetric,
              ) === fwBand,
          )
        : universe,
    [analysisMetric, fwBand, quadrantYear, universe],
  );

  const activeFilterCount =
    selectedChains.length +
    (query.trim() ? 1 : 0) +
    (fwBand ? 1 : 0);

  const toggleChain = (chain: string) => {
    setSelectedChains((current) =>
      current.includes(chain)
        ? current.filter((item) => item !== chain)
        : [...current, chain],
    );
  };

  const clearFilters = () => {
    setSelectedChains([]);
    setQuery("");
    setFwBand(null);
  };

  return {
    hasData: Boolean(privateData),
    baseSnapshotAt: privateData?.baseSnapshotAt ?? "",
    view,
    setView,
    selectedChains,
    setSelectedChains,
    query,
    setQuery,
    quadrantYear,
    setQuadrantYear,
    fwBand,
    setFwBand,
    analysisMetric,
    setAnalysisMetric,
    universe,
    selection,
    activeFilterCount,
    toggleChain,
    clearFilters,
  };
}
