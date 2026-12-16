/** Presenta filtros de marca, canal, cadena, clase, año y período; recibe la lógica desde el contenedor. */
"use client";

import { X } from "lucide-react";

import type { MonthPeriod } from "@/modules/shared/ui/MonthPeriodFilter";
import MonthPeriodFilter from "@/modules/shared/ui/MonthPeriodFilter";
import SalesMarginMultiSelectFilter from "@/modules/sales-margin/ui/SalesMarginMultiSelectFilter";

type FilterConfig = {
  options: string[];
  selected: string[];
  onChange: (values: string[]) => void;
  emptySelectionLabel?: string;
  displayOption?: (value: string) => string;
  locked?: boolean;
};

type SalesMarginFilterBarProps = {
  title: string;
  showChainFilter: boolean;
  filters: {
    brands: FilterConfig;
    channels: FilterConfig;
    chains: FilterConfig;
    classes: FilterConfig;
    years: FilterConfig;
  };
  period: MonthPeriod;
  onPeriodChange: (period: MonthPeriod) => void;
  months: { value: number; label: string }[];
  selectedMonths: number[];
  onSelectedMonthsChange: (months: number[]) => void;
  activeFilterCount: number;
  onClear: () => void;
  onPeriodInteraction: () => void;
};

export default function SalesMarginFilterBar({
  title,
  showChainFilter,
  filters,
  period,
  onPeriodChange,
  months,
  selectedMonths,
  onSelectedMonthsChange,
  activeFilterCount,
  onClear,
  onPeriodInteraction,
}: SalesMarginFilterBarProps) {
  return (
    <div
      className={`sales-margin-toolbar${showChainFilter ? " with-chain-filter" : ""}`}
    >
      <div className="sales-margin-toolbar-title">
        <small>DETALLE DEL INFORME</small>
        <h2>{title}</h2>
      </div>

      <SalesMarginMultiSelectFilter
        {...filters.brands}
        label="MARCA"
        plural="MARCAS"
        allLabel="TODAS"
      />

      <SalesMarginMultiSelectFilter
        {...filters.channels}
        label="CANAL"
        plural="CANALES"
        allLabel="TODOS"
        locked={filters.channels.locked}
      />

      {showChainFilter && (
        <SalesMarginMultiSelectFilter
          {...filters.chains}
          label="CADENA"
          plural="CADENAS"
          allLabel="TODAS"
        />
      )}

      <SalesMarginMultiSelectFilter
        {...filters.classes}
        label="CLASE"
        plural="CLASES"
        allLabel="TODAS"
      />

      <SalesMarginMultiSelectFilter
        {...filters.years}
        label="AÑO"
        plural="AÑOS"
        allLabel="TODOS"
        displayOption={filters.years.displayOption}
      />

      <MonthPeriodFilter
        period={period}
        onPeriodChange={(nextPeriod) => {
          onPeriodInteraction();
          onPeriodChange(nextPeriod);
        }}
        months={months}
        selectedMonths={selectedMonths}
        onSelectedMonthsChange={(nextMonths) => {
          onPeriodInteraction();
          onSelectedMonthsChange(nextMonths);
        }}
        ariaLabel="Período de Venta y Margen"
        className="sales-margin-quarter-filter"
      />

      <div className="sales-margin-toolbar-right">
        {activeFilterCount > 0 && (
          <button
            className="sales-margin-clear"
            type="button"
            onClick={onClear}
            title="Limpiar filtros"
          >
            <X /> {activeFilterCount}
          </button>
        )}
      </div>
    </div>
  );
}