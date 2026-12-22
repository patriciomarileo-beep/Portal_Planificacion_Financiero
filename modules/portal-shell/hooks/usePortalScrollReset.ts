/** Lleva la vista al inicio al cambiar de
 * informe para evitar heredar la posición de
 * scroll anterior. */
"use client";

import { useEffect, useRef } from "react";

import type { PortalSectionId } from "../model/portal-types";

export function usePortalScrollReset(
  portalSection: PortalSectionId,
) {
  const workspaceRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const frameId = window.requestAnimationFrame(() => {
      window.scrollTo({
        top: 0,
        left: 0,
        behavior: "auto",
      });

      workspaceRef.current?.scrollTo({
        top: 0,
        left: 0,
        behavior: "auto",
      });
    });

    return () => window.cancelAnimationFrame(frameId);
  }, [portalSection]);

  return workspaceRef;
}