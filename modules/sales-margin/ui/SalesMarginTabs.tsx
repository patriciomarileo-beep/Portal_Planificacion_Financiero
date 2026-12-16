/** Presenta las pestañas de vista y delega al contenedor la selección y sus efectos. */
"use client";

import type { LucideIcon } from "lucide-react";

import type { SalesMarginView } from "@/modules/sales-margin/model/sales-margin-types";

type SalesMarginTab = {
  id: SalesMarginView;
  label: string;
  icon: LucideIcon;
};

type SalesMarginTabsProps = {
  tabs: SalesMarginTab[];
  activeView: SalesMarginView;
  onSelect: (view: SalesMarginView) => void;
};

export default function SalesMarginTabs({
  tabs,
  activeView,
  onSelect,
}: SalesMarginTabsProps) {
  return (
    <nav className="sales-margin-tabs" aria-label="Vistas de Venta y Margen">
      {tabs.map((tab) => {
        const Icon = tab.icon;

        return (
          <button
            type="button"
            key={tab.id}
            className={activeView === tab.id ? "active" : ""}
            onClick={() => onSelect(tab.id)}
          >
            <Icon />
            <span>{tab.label}</span>
          </button>
        );
      })}
    </nav>
  );
}