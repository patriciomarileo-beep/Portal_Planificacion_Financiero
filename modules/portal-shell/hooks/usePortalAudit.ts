/** Mantiene la subsección y las recargas independientes de Auditoría. */
"use client";

import { useCallback, useState } from "react";

export type PortalAuditView = "monitoring" | "sources";

export function usePortalAudit() {
  const [view, setView] = useState<PortalAuditView>("monitoring");
  const [refreshKeys, setRefreshKeys] = useState({ monitoring: 0, sources: 0 });
  const [refreshing, setRefreshing] = useState({ monitoring: false, sources: false });

  const refresh = useCallback(() => {
    setRefreshing((current) => ({ ...current, [view]: true }));
    setRefreshKeys((current) => ({ ...current, [view]: current[view] + 1 }));
  }, [view]);

  const completeRefresh = useCallback((completedView: PortalAuditView) => {
    setRefreshing((current) => current[completedView]
      ? { ...current, [completedView]: false }
      : current,
    );
  }, []);

  return {
    view,
    setView,
    refreshKey: refreshKeys[view],
    refreshing: refreshing[view],
    refresh,
    completeRefresh,
  };
}
