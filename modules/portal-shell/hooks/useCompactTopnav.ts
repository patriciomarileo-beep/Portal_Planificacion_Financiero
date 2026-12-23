/** Detecta la barra compacta para cambiar la navegación a selección por clic. */
"use client";

import { useSyncExternalStore } from "react";

const compactTopnavQuery = "(max-width: 1280px)";

const subscribe = (onChange: () => void) => {
  const mediaQuery = window.matchMedia(compactTopnavQuery);
  mediaQuery.addEventListener("change", onChange);
  return () => mediaQuery.removeEventListener("change", onChange);
};

const getSnapshot = () => window.matchMedia(compactTopnavQuery).matches;
const getServerSnapshot = () => false;

export function useCompactTopnav() {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}
