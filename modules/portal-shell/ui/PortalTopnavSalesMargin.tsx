/** Presenta los accesos directos a las vistas propias de Venta & Margen. */
"use client";

import type {
  Dispatch,
  SetStateAction,
} from "react";

import {
  ChevronDown,
  ChevronRight,
  CircleDollarSign,
} from "lucide-react";

import type { PortalMenu } from "@/modules/identity/domain/menu-access";
import type { PortalSectionId } from "../model/portal-types";
import { usePortalTopnavInteraction } from "../hooks/usePortalTopnavInteraction";

export const salesMarginNavigationItems = [
  ["summary", "Consolidado"],
  ["channel", "Canal"],
  ["brand", "Marca"],
  ["brandChannel", "Marca × Canal"],
  ["brandClass", "Marca × Clase"],
  ["chainBrand", "Cadena × Marca"],
  ["budget", "Presupuesto 2028"],
] as const;

export type SalesMarginTargetView =
  (typeof salesMarginNavigationItems)[number][0];

type PortalTopnavSalesMarginProps = {
  portalSection: PortalSectionId;
  mobileNavOpen: boolean;
  openTopnavGroup: PortalMenu | null;
  setOpenTopnavGroup: Dispatch<
    SetStateAction<PortalMenu | null>
  >;
  openSalesMargin: (
    targetView: SalesMarginTargetView,
  ) => void;
};

export function PortalTopnavSalesMargin({
  portalSection,
  mobileNavOpen,
  openTopnavGroup,
  setOpenTopnavGroup,
  openSalesMargin,
}: PortalTopnavSalesMarginProps) {
  const {
    groupOpen,
    onMouseEnter,
    onMouseLeave,
    onToggleClick,
    onBlur,
  } = usePortalTopnavInteraction({
    menu: "sales-margin",
    openTopnavGroup,
    setOpenTopnavGroup,
    mobileNavOpen,
  });

  return (
    <div
      className={`portal-topnav-group sales-margin-topnav-group ${
        groupOpen ? "open" : ""
      }`}
      onMouseEnter={onMouseEnter}
      onMouseLeave={onMouseLeave}
      onBlur={onBlur}
    >
      <button
        type="button"
        className={
          portalSection === "sales-margin" ? "active" : ""
        }
        aria-haspopup="true"
        aria-expanded={groupOpen}
        onClick={onToggleClick}
      >
        <CircleDollarSign />
        <span>Venta &amp; Margen</span>
        <ChevronDown />
      </button>

      <div className="portal-mega-menu">
        <div className="portal-mega-intro">
          <CircleDollarSign />
          <small>ÁREA</small>
          <strong>Venta &amp; Margen</strong>
          <p>
            Ventas, margen y variaciones por período, canal,
            marca y clase.
          </p>
        </div>

        <div className="portal-mega-links">
          {salesMarginNavigationItems.map(
            ([targetView, label]) => (
              <button
                type="button"
                className="available"
                key={targetView}
                onClick={() => openSalesMargin(targetView)}
              >
                <span>
                  <b>{label}</b>
                  <small>Disponible</small>
                </span>
                <ChevronRight />
              </button>
            ),
          )}
        </div>
      </div>
    </div>
  );
}
