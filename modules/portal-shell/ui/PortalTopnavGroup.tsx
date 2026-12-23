/** Presenta un grupo de navegación y sus submódulos seleccionables. */
"use client";

import type {
  Dispatch,
  SetStateAction,
} from "react";

import {
  ArrowUpRight,
  ChevronDown,
  ChevronRight,
} from "lucide-react";

import type { PortalMenu } from "@/modules/identity/domain/menu-access";
import type {
  PortalGroup,
  PortalSectionId,
} from "../model/portal-types";

import { usePortalTopnavInteraction } from "../hooks/usePortalTopnavInteraction";

type PortalTopnavGroupProps = {
  group: PortalGroup;
  mobileNavOpen: boolean;
  portalSection: PortalSectionId;
  openTopnavGroup: PortalMenu | null;
  setOpenTopnavGroup: Dispatch<
    SetStateAction<PortalMenu | null>
  >;
  openPortalSection: (
    groupId: PortalMenu,
    itemId: PortalSectionId,
  ) => void;
};

export function PortalTopnavGroup({
  group,
  mobileNavOpen,
  portalSection,
  openTopnavGroup,
  setOpenTopnavGroup,
  openPortalSection,
}: PortalTopnavGroupProps) {
  const GroupIcon = group.icon;
  const {
    groupOpen,
    onMouseEnter,
    onMouseLeave,
    onToggleClick,
    onBlur,
  } = usePortalTopnavInteraction({
    menu: group.id,
    openTopnavGroup,
    setOpenTopnavGroup,
    mobileNavOpen,
  });

  if (group.id === "forbox") {
    const item = group.items[0];

    return (
      <button
        type="button"
        className={`portal-topnav-link forbox-topnav-link ${item.id === portalSection ? "active" : ""}`}
        title="Abrir Forbox en una nueva pestaña"
        onClick={() => openPortalSection(group.id, item.id)}
      >
        <GroupIcon />
        <span>{group.label}</span>
        <ArrowUpRight />
      </button>
    );
  }



  return (
    <div
      className={`portal-topnav-group ${
        groupOpen ? "open" : ""
      }`}
      onMouseEnter={onMouseEnter}
      onMouseLeave={onMouseLeave}
      onBlur={onBlur}
    >
      <button
        type="button"
        className={
          group.items.some((item) => item.id === portalSection)
            ? "active"
            : ""
        }
        aria-haspopup="true"
        aria-expanded={groupOpen}
        onClick={onToggleClick}
      >
        <GroupIcon />
        <span>{group.label}</span>
        <ChevronDown />
      </button>

      <div className="portal-mega-menu">
        <div className="portal-mega-intro">
          <GroupIcon />
          <small>ÁREA</small>
          <strong>{group.label}</strong>
          <p>{group.description}</p>
        </div>

        <div className="portal-mega-links">
          {group.items.map((item) => (
            <button
              type="button"
              key={item.id}
              className={item.enabled ? "available" : ""}
              onClick={() => {
                openPortalSection(group.id, item.id);
              }}
            >
              <span>
                <b>{item.label}</b>
                <small>
                  {item.enabled ? "Disponible" : "Próximamente"}
                </small>
              </span>

              <ChevronRight />
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
