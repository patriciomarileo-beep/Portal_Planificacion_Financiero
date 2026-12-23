/** Agrupa la administración de usuarios y el registro de visitas en el último menú. */
"use client";

import type { Dispatch, SetStateAction } from "react";
import { ChevronDown, ChevronRight, Users } from "lucide-react";

import type { PortalMenu } from "@/modules/identity/domain/menu-access";
import type { PortalSectionId } from "../model/portal-types";
import { usePortalTopnavInteraction } from "../hooks/usePortalTopnavInteraction";

type PortalTopnavUsersProps = {
  portalSection: PortalSectionId;
  compactTopnav: boolean;
  canManageUsers: boolean;
  canManageDataSources: boolean;
  openTopnavGroup: PortalMenu | null;
  setOpenTopnavGroup: Dispatch<SetStateAction<PortalMenu | null>>;
  setPortalSection: Dispatch<SetStateAction<PortalSectionId>>;
  onOpenAudit: () => void;
};

export function PortalTopnavUsers({
  portalSection,
  compactTopnav,
  canManageUsers,
  canManageDataSources,
  openTopnavGroup,
  setOpenTopnavGroup,
  setPortalSection,
  onOpenAudit,
}: PortalTopnavUsersProps) {
  const userSections = [
    ...(canManageUsers ? [
      { id: "users" as const, label: "Usuarios" },
      { id: "visits" as const, label: "Visitas" },
    ] : []),
    ...(canManageDataSources ? [
      { id: "data-sources" as const, label: "Fuentes" },
    ] : []),
  ];

  const {
    groupOpen,
    onMouseEnter,
    onMouseLeave,
    onToggleClick,
    onBlur,
  } = usePortalTopnavInteraction({
    menu: "users",
    openTopnavGroup,
    setOpenTopnavGroup,
    mobileNavOpen: compactTopnav,
  });

  return (
    <div
      className={`portal-topnav-group ${groupOpen ? "open" : ""}`}
      onMouseEnter={onMouseEnter}
      onMouseLeave={onMouseLeave}
      onBlur={onBlur}
    >
      <button
        type="button"
        className={userSections.some((section) => section.id === portalSection) ? "active" : ""}
        aria-haspopup="true"
        aria-expanded={groupOpen}
        onClick={onToggleClick}
      >
        <Users />
        <span>Usuarios</span>
        <ChevronDown />
      </button>
      <div className="portal-mega-menu">
        <div className="portal-mega-intro">
          <Users />
          <small>ADMINISTRACIÓN</small>
          <strong>Usuarios</strong>
          <p>Administra los accesos y revisa la actividad del portal.</p>
        </div>
        <div className="portal-mega-links">
          {userSections.map((section) => (
            <button
              type="button"
              key={section.id}
              className="available"
              aria-current={portalSection === section.id ? "page" : undefined}
              onClick={() => {
                if (section.id === "data-sources") {
                  onOpenAudit();
                  return;
                }

                setPortalSection(section.id);
                setOpenTopnavGroup(null);
              }}
            >
              <span><b>{section.label}</b><small>Disponible</small></span>
              <ChevronRight />
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
