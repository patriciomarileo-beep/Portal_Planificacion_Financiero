/** Compone la marca del portal, la navegaciÃ³n principal y los controles de sesiÃ³n. */
"use client";

import type { ReactNode } from "react";

import Image from "next/image";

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
    setOpenTopnavGroup,
    setPortalSection,
  } = navProps;

  const closeNavigation = () => {
    setOpenTopnavGroup(null);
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
          <small>PlanificaciÃ³n Â· Forus</small>
        </span>
      </button>


      <PortalTopnav {...navProps} />

      {userMenu}
    </header>
  );
}
