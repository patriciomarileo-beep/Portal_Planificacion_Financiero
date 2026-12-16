/** Renderiza los grupos principales de navegación y su estado activo. */
"use client";

import type {
  Dispatch,
  SetStateAction,
} from "react";

import { Users } from "lucide-react";

import type { PortalMenu } from "@/modules/identity/domain/menu-access";
import type {
  PortalGroup,
  PortalSectionId,
} from "../model/portal-types";
import { PortalTopnavGroup } from "./PortalTopnavGroup";
import {
  PortalTopnavSalesMargin,
  type SalesMarginTargetView,
} from "./PortalTopnavSalesMargin";

export type PortalTopnavProps = {
  portalSection: PortalSectionId;
  canViewHome: boolean;
  canViewSalesMargin: boolean;
  canManageUsers: boolean;
  visiblePortalGroups: readonly PortalGroup[];
  mobileNavOpen: boolean;
  setMobileNavOpen: Dispatch<SetStateAction<boolean>>;
  openTopnavGroup: PortalMenu | null;
  setOpenTopnavGroup: Dispatch<
    SetStateAction<PortalMenu | null>
  >;
  setPortalSection: Dispatch<SetStateAction<PortalSectionId>>;
  openPortalSection: (
    groupId: PortalMenu,
    itemId: PortalSectionId,
  ) => void;
  openSalesMargin: (
    targetView: SalesMarginTargetView,
  ) => void;
};

export function PortalTopnav({
  portalSection,
  canViewHome,
  canViewSalesMargin,
  canManageUsers,
  visiblePortalGroups,
  mobileNavOpen,
  setMobileNavOpen,
  openTopnavGroup,
  setOpenTopnavGroup,
  setPortalSection,
  openPortalSection,
  openSalesMargin,
}: PortalTopnavProps) {
  const closeNavigation = () => {
    setOpenTopnavGroup(null);
    setMobileNavOpen(false);
  };

  const openHome = () => {
    setPortalSection("home");
    closeNavigation();
  };

  const openUsers = () => {
    setPortalSection("users");
    closeNavigation();
  };

  return (
    <nav
      className={`portal-topnav ${
        mobileNavOpen ? "open" : ""
      }`}
      aria-label="Informes financieros"
    >
      {canViewHome && (
        <button
          type="button"
          className={
            portalSection === "home" ? "active" : ""
          }
          onMouseEnter={() => setOpenTopnavGroup(null)}
          onClick={openHome}
        >
          Inicio
        </button>
      )}

      {canViewSalesMargin && (
        <PortalTopnavSalesMargin
          mobileNavOpen={mobileNavOpen}
          portalSection={portalSection}
          openTopnavGroup={openTopnavGroup}
          setOpenTopnavGroup={setOpenTopnavGroup}
          openSalesMargin={openSalesMargin}
        />
      )}

      {visiblePortalGroups.map((group) => (
        <PortalTopnavGroup
          mobileNavOpen={mobileNavOpen}
          key={group.id}
          group={group}
          portalSection={portalSection}
          openTopnavGroup={openTopnavGroup}
          setOpenTopnavGroup={setOpenTopnavGroup}
          setMobileNavOpen={setMobileNavOpen}
          openPortalSection={openPortalSection}
        />
      ))}

      {canManageUsers && (
        <button
          type="button"
          className={
            portalSection === "users" ? "active" : ""
          }
          aria-current={
            portalSection === "users" ? "page" : undefined
          }
          onMouseEnter={() => setOpenTopnavGroup(null)}
          onClick={openUsers}
        >
          <Users />
          Usuarios
        </button>
      )}
    </nav>
  );
}