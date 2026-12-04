import type { PortalMenu } from "@/modules/identity/domain/menu-access";
import type {
  PortalGroup,
  PortalSection,
  PortalSectionId,
} from "./portal-types";

import { portalGroups } from "./portal-groups";

export const menuForSection = (
  section: PortalSectionId,
): PortalMenu | undefined => {
  if (
    section === "home" ||
    section === "sales-margin" ||
    section === "users"
  ) {
    return section;
  }

  return portalGroups.find((group) =>
    group.items.some((item) => item.id === section),
  )?.id;
};

export function getPortalItem(
  section: PortalSectionId,
): PortalSection {
  if (section === "home") {
    return {
      id: "home",
      label: "Portada",
      enabled: true,
    };
  }

  if (section === "sales-margin") {
    return {
      id: "sales-margin",
      label: "Venta & Margen",
      enabled: true,
    };
  }

  if (section === "users") {
    return {
      id: "users",
      label: "Usuarios",
      enabled: true,
    };
  }

  return (
    portalGroups
      .flatMap((group) => group.items)
      .find((item) => item.id === section) ??
    portalGroups[0].items[0]
  );
}

export function getPortalGroup(
  section: PortalSectionId,
): PortalGroup {
  return (
    portalGroups.find((group) =>
      group.items.some((item) => item.id === section),
    ) ?? portalGroups[0]
  );
}