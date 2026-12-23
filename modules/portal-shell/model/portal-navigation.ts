/** Centraliza la resolución entre una sección del portal y su grupo de navegación. */
import type { PortalMenu } from "@/modules/identity/domain/menu-access";
import type {
  PortalGroup,
  PortalSection,
  PortalSectionId,
} from "./portal-types";

import { portalGroups } from "./portal-groups";
import {
  standalonePortalMenus,
  standalonePortalSections,
} from "./portal-special-sections";

export const forboxExternalUrl =
  "https://plan-flujo-financiero-276495805166.us-east4.run.app/";

export const menuForSection = (
  section: PortalSectionId,
): PortalMenu | undefined => {
  const standaloneMenu = standalonePortalMenus[section];
  if (standaloneMenu) {
    return standaloneMenu;
  }
  return portalGroups.find((group) =>
    group.items.some((item) => item.id === section),
  )?.id;
};

export function getPortalItem(
  section: PortalSectionId,
): PortalSection {
  const standaloneItem = standalonePortalSections.find(
    (item) => item.id === section,
  );

  if (standaloneItem) {
    return standaloneItem;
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
