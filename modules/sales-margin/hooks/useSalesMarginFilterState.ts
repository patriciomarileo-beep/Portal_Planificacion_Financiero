"use client";

import { useState } from "react";

import type { SalesMarginView } from "@/modules/sales-margin/model/sales-margin-types";
import type { MonthPeriod } from "@/modules/shared/ui/MonthPeriodFilter";

type Options = {
  initialView: SalesMarginView;
  chainBusiness: string;
};

export function useSalesMarginFilterState({
  initialView,
  chainBusiness,
}: Options) {
  const [view, setView] = useState<SalesMarginView>(initialView);
  const [brandFilter, setBrandFilter] = useState<string[]>([]);
  const [channelFilter, setChannelFilter] = useState<string[]>([]);
  const [chainChannelFilter, setChainChannelFilter] =
    useState<string[]>([chainBusiness]);
  const [chainFilter, setChainFilter] = useState<string[]>([]);
  const [classFilter, setClassFilter] = useState<string[]>([]);
  const [yearFilter, setYearFilter] = useState<string[] | null>(null);
  const [quarterFilter, setQuarterFilter] = useState<MonthPeriod>("ANUAL");
  const [selectedMonths, setSelectedMonths] = useState<number[]>([]);

  return {
    view,
    setView,
    brandFilter,
    setBrandFilter,
    channelFilter,
    setChannelFilter,
    chainChannelFilter,
    setChainChannelFilter,
    chainFilter,
    setChainFilter,
    classFilter,
    setClassFilter,
    yearFilter,
    setYearFilter,
    quarterFilter,
    setQuarterFilter,
    selectedMonths,
    setSelectedMonths,
  };
}