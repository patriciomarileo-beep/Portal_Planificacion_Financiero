/** Registra secciones independientes que no siguen la estructura grupo-submenú. */
import type { PortalMenu } from "@/modules/identity/domain/menu-access";
import type {
  PortalSection,
  PortalSectionId,
} from "./portal-types";

export const standalonePortalSections = [
  {
    id: "home",
    label: "Portada",
    enabled: true,
  },
  {
    id: "sales-margin",
    label: "Venta & Margen",
    enabled: true,
  },
  {
    id: "users",
    label: "Usuarios",
    enabled: true,
  },
] satisfies readonly PortalSection[];

export const standalonePortalMenus: Partial<
  Record<PortalSectionId, PortalMenu>
> = {
  home: "home",
  "sales-margin": "sales-margin",
  users: "users",
};
