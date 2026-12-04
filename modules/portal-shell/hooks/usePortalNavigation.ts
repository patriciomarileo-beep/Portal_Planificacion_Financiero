"use client";

import { useCallback, useMemo, useState } from "react";

import type { AuthUser } from "@/modules/identity/domain/auth-user";
import {
  canAccessMenu,
  type PortalMenu,
} from "@/modules/identity/domain/menu-access";

import {
  getPortalGroup,
  getPortalItem,
  menuForSection,
} from "../model/portal-navigation";

import { portalGroups } from "../model/portal-groups";

import type { PortalSectionId } from "../model/portal-types";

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

  const visiblePortalGroups = useMemo(
    () =>
      portalGroups.filter((group) =>
        canAccessMenu(role, group.id),
      ),
    [role],
  );

  const canViewHome = canAccessMenu(role, "home");

  const canViewSalesMargin =
    canAccessMenu(role, "sales-margin");

  const canManageUsers =
    canAccessMenu(role, "users");

  const defaultSection: PortalSectionId = canViewHome
    ? "home"
    : visiblePortalGroups[0]?.items[0]?.id ?? "home";

  const requestedMenu =
    menuForSection(requestedPortalSection);

  const portalSection =
    requestedMenu && canAccessMenu(role, requestedMenu)
      ? requestedPortalSection
      : defaultSection;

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