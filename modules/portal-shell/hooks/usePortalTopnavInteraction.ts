/** Gestiona apertura, cierre y selección de
 * grupos en la barra de navegación. */
import type { FocusEvent } from "react";
import type {
  Dispatch,
  SetStateAction,
} from "react";

import type { PortalMenu } from "@/modules/identity/domain/menu-access";
import { nextCompressedTopnavGroup } from "../model/topnav-state";

type UsePortalTopnavInteractionOptions = {
  menu: PortalMenu;
  openTopnavGroup: PortalMenu | null;
  setOpenTopnavGroup: Dispatch<
    SetStateAction<PortalMenu | null>
  >;
  mobileNavOpen: boolean;
};

export function usePortalTopnavInteraction({
  menu,
  openTopnavGroup,
  setOpenTopnavGroup,
  mobileNavOpen,
}: UsePortalTopnavInteractionOptions) {
  const groupOpen = openTopnavGroup === menu;

  const onMouseEnter = () => {
    if (!mobileNavOpen) {
      setOpenTopnavGroup(menu);
    }
  };

  const onMouseLeave = () => {
    if (mobileNavOpen) {
      return;
    }

    setOpenTopnavGroup((current) =>
      current === menu ? null : current,
    );
  };

  const onToggleClick = () => {
    setOpenTopnavGroup((current) => mobileNavOpen
      ? nextCompressedTopnavGroup(current, menu)
      : current === menu ? null : menu,
    );
  };

  const onBlur = (event: FocusEvent<HTMLDivElement>) => {
    if (
      !event.currentTarget.contains(
        event.relatedTarget as Node | null,
      )
    ) {
      setOpenTopnavGroup((current) =>
        current === menu ? null : current,
      );
    }
  };

  return {
    groupOpen,
    onMouseEnter,
    onMouseLeave,
    onToggleClick,
    onBlur,
  };
}
