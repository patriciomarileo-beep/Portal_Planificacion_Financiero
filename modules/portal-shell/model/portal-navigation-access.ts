/** Resuelve qué grupos e informes puede ver cada rol. */
import type { AuthUser } from "@/modules/identity/domain/auth-user";
import { canAccessMenu } from "@/modules/identity/domain/menu-access";

import { menuForSection } from "./portal-navigation";
import { portalGroups } from "./portal-groups";
import type { PortalSectionId } from "./portal-types";

export function resolvePortalNavigationAccess(
  role: AuthUser["role"],
  requestedSection: PortalSectionId,
) {
  const visiblePortalGroups = portalGroups.filter((group) =>
    canAccessMenu(role, group.id),
  );

  const canViewHome = canAccessMenu(role, "home");
  const canViewSalesMargin = canAccessMenu(role, "sales-margin");
  const canManageUsers = canAccessMenu(role, "users");
  const canManageDataSources = canAccessMenu(role, "data-sources");

  const defaultSection: PortalSectionId = canViewHome
    ? "home"
    : visiblePortalGroups[0]?.items[0]?.id ?? "home";

  const requestedMenu = menuForSection(requestedSection);

  const portalSection =
    requestedMenu && canAccessMenu(role, requestedMenu)
      ? requestedSection
      : defaultSection;

  return {
    visiblePortalGroups,
    canViewHome,
    canViewSalesMargin,
    canManageUsers,
    canManageDataSources,
    defaultSection,
    portalSection,
  };
}
