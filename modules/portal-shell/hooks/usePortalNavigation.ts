/** Mantiene la selección de sección e informe y
 * resuelve la navegación del portal. */
"use client";

import { useCallback, useMemo, useState } from "react";

import type { AuthUser } from "@/modules/identity/domain/auth-user";
import {
  type PortalMenu,
} from "@/modules/identity/domain/menu-access";

import {
  getPortalGroup,
  getPortalItem,
} from "../model/portal-navigation";

import type { PortalSectionId } from "../model/portal-types";
import { resolvePortalNavigationAccess } from "../model/portal-navigation-access";

type UsePortalNavigationOptions = {
  role: AuthUser["role"];
  initialSection?: PortalSectionId;
};

export function usePortalNavigation({
  role,
  initialSection = "home",
}: UsePortalNavigationOptions) {
  const [requestedPortalSection, setPortalSection] =
    useState<PortalSectionId>(initialSection);

  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const [openTopnavGroup, setOpenTopnavGroup] =
    useState<PortalMenu | null>(null);

  const {
    visiblePortalGroups,
    canViewHome,
    canViewSalesMargin,
    canManageUsers,
    defaultSection,
    portalSection,
  } = useMemo(
    () => resolvePortalNavigationAccess(role, requestedPortalSection),
    [role, requestedPortalSection],
  );

  const selectedPortalItem = getPortalItem(portalSection);

  const selectedPortalGroup = getPortalGroup(portalSection);

  const openPortalSection = useCallback(
    (groupId: PortalMenu, itemId: PortalSectionId) => {
      const group = visiblePortalGroups.find(
        (candidate) => candidate.id === groupId,
      );

      if (
        !group?.items.some((item) => item.id === itemId)
      ) {
        return;
      }

      setPortalSection(itemId);
      setOpenTopnavGroup(null);
    },
    [visiblePortalGroups],
  );

  const openHome = useCallback(() => {
    setPortalSection("home");
    setOpenTopnavGroup(null);
    setMobileNavOpen(false);
  }, []);

  return {
    portalSection,
    setPortalSection,

    visiblePortalGroups,
    selectedPortalGroup,
    selectedPortalItem,
    defaultSection,

    canViewHome,
    canViewSalesMargin,
    canManageUsers,

    mobileNavOpen,
    setMobileNavOpen,

    openTopnavGroup,
    setOpenTopnavGroup,

    openPortalSection,
    openHome,
  };
}