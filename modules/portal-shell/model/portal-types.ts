/** Define los tipos compartidos por la navegación y la composición del portal. */
import type { LucideIcon } from "lucide-react";
import type { PortalMenu } from "@/modules/identity/domain/menu-access";

export type PortalSectionId =
  | "home"
  | "sales-margin"
  | "users"
  | "visits"
  | "data-sources"
  | "forbox"
  | "bl"
  | "ecommerce"
  | "marketplace"
  | "wholesale"
  | "consolidada"
  | "paises"
  | "benchmark-nacional"
  | "benchmark-internacional"
  | "macroeconomia-ipom"
  | "mercado-retail-cnc"
  | "importaciones-retail"
  | "importaciones-cosmeticos"
  | "programacion"
  | "email-no-emb-marca"
  | "oc-s-originales"
  | "seguimiento-fpago"
  | "oc-sin-originales-etd"
  | "responsables-comex"
  | "otb-oc-sin-originales-etd"
  | "proveedores-extranjeros"
  | "seg-importaciones-invoice"
  | "kpi-consolidado"
  | "risk-matrix";

export type PortalSection = {
  id: PortalSectionId;
  label: string;
  enabled?: boolean;
};

export type PortalGroup = {
  id: PortalMenu;
  label: string;
  description: string;
  icon: LucideIcon;
  items: PortalSection[];
};
