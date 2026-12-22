"use client";

import { useCallback } from "react";

import type { AuthUser } from "@/modules/identity/domain/auth-user";
import { canAccessMenu } from "@/modules/identity/domain/menu-access";
import { useAuthSession } from "@/modules/identity/hooks/useAuthSession";
import { LoginForm } from "@/modules/identity/ui/LoginForm";
import { DollarLoginPanel } from "@/modules/market/ui/DollarLoginPanel";
import {
  ProfitabilityBlDataContext,
} from "@/modules/profitability-bl/context/profitability-bl-data-context";
import { usePortalData } from "@/modules/profitability-bl/hooks/usePortalData";
import { Portal } from "@/modules/portal-shell/ui/Portal";
import {
  clearSalesMarginData,
} from "@/modules/sales-margin/services/sales-margin-data";

// B&L se actualiza desde la tabla nativa de BigQuery mediante /api/portal-data.
// El estado se reemplaza en memoria para conservar la vista y los filtros activos.
export default function Home() {
  const {
    user,
    checking,
    error,
    acceptUser: storeAuthenticatedUser,
    invalidateSession,
    logout: closeAuthenticatedSession,
  } = useAuthSession();

  const handleUnauthorized = useCallback(() => {
    clearSalesMarginData();

    invalidateSession(
      "Tu sesión ya no está disponible. Ingresa nuevamente.",
    );
  }, [invalidateSession]);

  const reportsEnabled = Boolean(
    user && canAccessMenu(user.role, "forecast"),
  );

  const {
    data,
    error: reportsError,
    refresh: refreshPortalData,
    reset: resetPortalData,
  } = usePortalData({
    enabled: reportsEnabled,
    onUnauthorized: handleUnauthorized,
  });

  const handleLogin = useCallback(
    (authenticatedUser: AuthUser) => {
      clearSalesMarginData();
      resetPortalData();
      storeAuthenticatedUser(authenticatedUser);
    },
    [resetPortalData, storeAuthenticatedUser],
  );

  const handleLogout = useCallback(async () => {
    await closeAuthenticatedSession();

    clearSalesMarginData();
    resetPortalData();
  }, [closeAuthenticatedSession, resetPortalData]);

  if (checking) {
    return (
      <main className="login-shell">
        <span className="login-status">
          Validando acceso...
        </span>
      </main>
    );
  }

  if (!user) {
    return (
      <>
        {error && <p role="alert">{error}</p>}
        <LoginForm
          onLogin={handleLogin}
          visual={<DollarLoginPanel />}
        />
      </>
    );
  }

  return (
    <ProfitabilityBlDataContext.Provider value={data}>
      <Portal
        authUser={user}
        onLogout={handleLogout}
        reportsError={reportsError}
        onRetryReports={() => void refreshPortalData()}
        onRefreshReports={refreshPortalData}
      />
    </ProfitabilityBlDataContext.Provider>
  );
}
