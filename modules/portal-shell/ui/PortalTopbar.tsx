/** Compone la marca del portal, la navegación principal y los controles de sesión. */
"use client";

import type { ReactNode } from "react";

import Image from "next/image";
import { Menu } from "lucide-react";

import type { PortalSectionId } from "../model/portal-types";
import {
  PortalTopnav,
  type PortalTopnavProps,
} from "./PortalTopnav";


type PortalTopbarProps = PortalTopnavProps & {
  defaultSection: PortalSectionId;
  userMenu: ReactNode;
};

export function PortalTopbar({
  defaultSection,
  userMenu,
  ...navProps
}: PortalTopbarProps) {
  const {
    canViewHome,
    mobileNavOpen,
    setMobileNavOpen,
    setOpenTopnavGroup,
    setPortalSection,
  } = navProps;

  const closeNavigation = () => {
    setOpenTopnavGroup(null);
    setMobileNavOpen(false);
  };

  const openDefaultSection = () => {
    setPortalSection(defaultSection);
    closeNavigation();
  };

  return (
    <header className="portal-topbar">
      <button
        className="portal-brand"
        type="button"
        onClick={openDefaultSection}
        aria-label={
          canViewHome
            ? "Ir a la portada"
            : "Ir a Comex"
        }
      >
        <Image
          src="/forus.png"
          alt="Forus"
          width={54}
          height={34}
          preload
        />

        <span>
          <b>Accountability Portal</b>
          <small>Planificación · Forus</small>
        </span>
      </button>

      <button
        className="portal-mobile-toggle"
        type="button"
        onClick={() => {
          setMobileNavOpen((current) => !current);
          setOpenTopnavGroup(null);
        }}
        aria-expanded={mobileNavOpen}
        aria-label="Abrir menú"
      >
        <Menu />
      </button>

      <PortalTopnav {...navProps} />

      {userMenu}
    </header>
  );
}
