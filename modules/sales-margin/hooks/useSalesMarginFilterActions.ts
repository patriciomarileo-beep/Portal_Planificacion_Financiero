"use client";

import type { Dispatch, SetStateAction } from "react";

import type {
  SalesMarginRow,
  SalesMarginView,
} from "@/modules/sales-margin/model/sales-margin-types";
import {
  reconcileSalesMarginFilters,
  type SalesMarginFilterKey,
} from "@/modules/sales-margin/model/sales-margin-view-model";

type Options = {
  rows: SalesMarginRow[];
  view: SalesMarginView;
  chainBusiness: string;
  brandFilter: string[];
  channelFilter: string[];
  chainChannelFilter: string[];
  chainFilter: string[];
  classFilter: string[];
  setBrandFilter: Dispatch<SetStateAction<string[]>>;
  setChannelFilter: Dispatch<SetStateAction<string[]>>;
  setChainChannelFilter: Dispatch<SetStateAction<string[]>>;
  setChainFilter: Dispatch<SetStateAction<string[]>>;
  setClassFilter: Dispatch<SetStateAction<string[]>>;
  onFiltersChanged: () => void;
  setYearFilter: Dispatch<SetStateAction<string[] | null>>;
  setLoading: Dispatch<SetStateAction<boolean>>;
  setError: Dispatch<SetStateAction<string>>;
  onYearFilterChanged: () => void;
};

export function useSalesMarginFilterActions({
  rows,
  view,
  chainBusiness,
  brandFilter,
  channelFilter,
  chainChannelFilter,
  chainFilter,
  classFilter,
  setBrandFilter,
  setChannelFilter,
  setChainChannelFilter,
  setChainFilter,
  setClassFilter,
  onFiltersChanged,
  setYearFilter,
  setLoading,
  setError,
  onYearFilterChanged,
}: Options) {
  const includeChain = view === "chainBrand";
  const activeChannelFilter = includeChain ? chainChannelFilter : channelFilter;

  const changeFilter = (changed: SalesMarginFilterKey, values: string[]) => {
    const next = reconcileSalesMarginFilters(
      rows,
      {
        brands: brandFilter,
        channels: activeChannelFilter,
        chains: includeChain ? chainFilter : [],
        classes: classFilter,
        [changed]:
          includeChain && changed === "channels"
            ? [chainBusiness]
            : values,
      },
      changed,
    );

    setBrandFilter(next.brands);

    if (includeChain) {
      setChainChannelFilter([chainBusiness]);
    } else {
      setChannelFilter(next.channels);
    }

    if (includeChain) {
      setChainFilter(next.chains);
    }

    setClassFilter(next.classes);
    onFiltersChanged();
  };

  const changeYearFilter = (years: string[]) => {
    setLoading(true);
    setError("");
    setYearFilter(years);
    onYearFilterChanged();
  };

  return { changeFilter, changeYearFilter };
}
