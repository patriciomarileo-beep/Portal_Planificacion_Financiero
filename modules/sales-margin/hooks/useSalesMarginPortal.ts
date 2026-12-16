/** Prefetches Venta & Margen y conserva la vista destino al abrir el informe desde el portal. */
"use client";

import {
  useCallback,
  useEffect,
  useState,
} from "react";

import { loadSalesMargin } from "@/modules/sales-margin/services/sales-margin-data";
import type { SalesMarginView } from "@/modules/sales-margin/model/sales-margin-types";

import type {
  AuthUser,
} from "@/modules/identity/domain/auth-user";

import type {
  PortalSectionId,
} from "@/modules/portal-shell/model/portal-types";

type UseSalesMarginPortalOptions = {
  authUser: AuthUser;
  canViewSalesMargin: boolean;
  onOpenSection: (section: PortalSectionId) => void;
  onCloseTopnav: () => void;
  onCloseMobileNav: () => void;
};


export function useSalesMarginPortal({
  authUser,
  canViewSalesMargin,
  onOpenSection,
  onCloseTopnav,
  onCloseMobileNav,
}: UseSalesMarginPortalOptions) {
  const [salesMarginInitialView, setSalesMarginInitialView] =
    useState<SalesMarginView>("summary");

  const salesMarginScope =
    `${authUser.personId}:${authUser.email}:${authUser.role}`;

  useEffect(() => {
    if (!canViewSalesMargin) {
      return;
    }

    void loadSalesMargin(salesMarginScope).catch(() => {
      // Retry when the report is opened.
    });
  }, [canViewSalesMargin, salesMarginScope]);

  const openSalesMargin = useCallback(
    (targetView: SalesMarginView = "summary") => {
      setSalesMarginInitialView(targetView);
      onOpenSection("sales-margin");
      onCloseTopnav();
      onCloseMobileNav();
    },
    [
      onCloseMobileNav,
      onCloseTopnav,
      onOpenSection,
    ],
  );

  return {
    salesMarginScope,
    salesMarginInitialView,
    openSalesMargin,
  };
}