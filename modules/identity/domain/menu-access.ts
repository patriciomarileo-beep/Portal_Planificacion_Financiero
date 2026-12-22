/** Centraliza la política de acceso al menú
 * según el rol; la interfaz consulta estas reglas,
 * pero no las redefine. */
export const portalMenus = ["home", "sales-margin", "forbox", "forecast", "mercado", "comex", "kpi", "risk-matrix", "users", "data-sources"] as const;
export type PortalMenu = typeof portalMenus[number];

export const menusForRole = (role: string): readonly PortalMenu[] => {
  switch (role.trim().toUpperCase()) {
    case "ADMINISTRADOR": return portalMenus;
    case "EJECUTIVO COMERCIAL": return ["home", "sales-margin", "forbox", "forecast", "mercado", "kpi"];
    case "ANALISTA COMERCIAL": return ["forbox"];
    case "ANALISTA FINANCIERO": return ["home", "sales-margin", "forecast", "mercado", "kpi", "risk-matrix"];
    case "PLANIFICADOR FINANCIERO": return ["home", "sales-margin", "forbox", "forecast", "mercado", "comex", "kpi", "risk-matrix"];
    case "COMEX": return ["comex"];
    default: return [];
  }
};

export const canAccessMenu = (role: string, menu: PortalMenu) => menusForRole(role).includes(menu);
