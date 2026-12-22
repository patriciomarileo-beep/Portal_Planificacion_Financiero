/** Renderiza los grupos principales de navegación y su estado activo. */
"use client";

import type {
  Dispatch,
  SetStateAction,
} from "react";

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
import { PortalTopnavUsers } from "./PortalTopnavUsers";

export type PortalTopnavProps = {
  portalSection: PortalSectionId;
  canViewHome: boolean;
  canViewSalesMargin: boolean;
  canManageUsers: boolean;
  canManageDataSources: boolean;
  visiblePortalGroups: readonly PortalGroup[];
  mobileNavOpen: boolean;
  openTopnavGroup: PortalMenu | null;
  setOpenTopnavGroup: Dispatch<
    SetStateAction<PortalMenu | null>
  >;
  setPortalSection: Dispatch<SetStateAction<PortalSectionId>>;
  onOpenAudit: () => void;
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
  canManageDataSources,
  visiblePortalGroups,
  mobileNavOpen,
  openTopnavGroup,
  setOpenTopnavGroup,
  setPortalSection,
  onOpenAudit,
  openPortalSection,
  openSalesMargin,
}: PortalTopnavProps) {
  const closeNavigation = () => {
    setOpenTopnavGroup(null);
  };

  const openHome = () => {
    setPortalSection("home");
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
          openPortalSection={openPortalSection}
        />
      ))}

      {canManageDataSources && (
        <button
          type="button"
          className={portalSection === "data-sources" ? "active" : ""}
          aria-current={portalSection === "data-sources" ? "page" : undefined}
          onMouseEnter={() => setOpenTopnavGroup(null)}
          onClick={onOpenAudit}
        >
          Auditoría
        </button>
      )}

      {canManageUsers && (
        <PortalTopnavUsers
          portalSection={portalSection}
          compactTopnav={mobileNavOpen}
          openTopnavGroup={openTopnavGroup}
          setOpenTopnavGroup={setOpenTopnavGroup}
          setPortalSection={setPortalSection}
        />
      )}
    </nav>
  );
}
