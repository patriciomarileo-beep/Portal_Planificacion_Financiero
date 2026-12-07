"use client";

import type {
  Dispatch,
  SetStateAction,
} from "react";

import {
  ChevronDown,
  ChevronRight,
} from "lucide-react";

import type { PortalMenu } from "@/modules/identity/domain/menu-access";
import type {
  PortalGroup,
  PortalSectionId,
} from "../model/portal-types";

type PortalTopnavGroupProps = {
  group: PortalGroup;
  portalSection: PortalSectionId;
  openTopnavGroup: PortalMenu | null;
  setOpenTopnavGroup: Dispatch<
    SetStateAction<PortalMenu | null>
  >;
  setMobileNavOpen: Dispatch<SetStateAction<boolean>>;
  openPortalSection: (
    groupId: PortalMenu,
    itemId: PortalSectionId,
  ) => void;
};

export function PortalTopnavGroup({
  group,
  portalSection,
  openTopnavGroup,
  setOpenTopnavGroup,
  setMobileNavOpen,
  openPortalSection,
}: PortalTopnavGroupProps) {
  const GroupIcon = group.icon;
  const groupOpen = openTopnavGroup === group.id;

  return (
    <div
      className={`portal-topnav-group ${
        groupOpen ? "open" : ""
      }`}
      onMouseEnter={() => setOpenTopnavGroup(group.id)}
      onMouseLeave={() =>
        setOpenTopnavGroup((current) =>
          current === group.id ? null : current,
        )
      }
      onBlur={(event) => {
        if (
          !event.currentTarget.contains(
            event.relatedTarget as Node | null,
          )
        ) {
          setOpenTopnavGroup((current) =>
            current === group.id ? null : current,
          );
        }
      }}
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
        onClick={() => setOpenTopnavGroup(group.id)}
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
                setMobileNavOpen(false);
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