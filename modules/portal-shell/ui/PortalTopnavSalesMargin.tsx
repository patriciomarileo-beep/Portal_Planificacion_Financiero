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

export const salesMarginNavigationItems = [
  ["summary", "Consolidado"],
  ["channel", "Canal"],
  ["brand", "Marca"],
  ["brandChannel", "Marca × Canal"],
  ["brandClass", "Marca × Clase"],
  ["chainBrand", "Cadena × Marca"],
] as const;

export type SalesMarginTargetView =
  (typeof salesMarginNavigationItems)[number][0];

type PortalTopnavSalesMarginProps = {
  portalSection: PortalSectionId;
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
  openTopnavGroup,
  setOpenTopnavGroup,
  openSalesMargin,
}: PortalTopnavSalesMarginProps) {
  return (
    <div
      className={`portal-topnav-group sales-margin-topnav-group ${
        openTopnavGroup === "sales-margin" ? "open" : ""
      }`}
      onMouseEnter={() =>
        setOpenTopnavGroup("sales-margin")
      }
      onMouseLeave={() =>
        setOpenTopnavGroup((current) =>
          current === "sales-margin" ? null : current,
        )
      }
      onBlur={(event) => {
        if (
          !event.currentTarget.contains(
            event.relatedTarget as Node | null,
          )
        ) {
          setOpenTopnavGroup((current) =>
            current === "sales-margin" ? null : current,
          );
        }
      }}
    >
      <button
        type="button"
        className={
          portalSection === "sales-margin" ? "active" : ""
        }
        aria-haspopup="true"
        aria-expanded={openTopnavGroup === "sales-margin"}
        onClick={() => setOpenTopnavGroup("sales-margin")}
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