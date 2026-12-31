import assert from "node:assert/strict";
import test from "node:test";
import { register } from "node:module";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";

register("../scripts/test-typescript-loader.mjs", import.meta.url);

const {
  getPortalGroup,
  getPortalItem,
  menuForSection,
} = await import("../modules/portal-shell/model/portal-navigation.ts");

const { portalGroups } = await import(
  "../modules/portal-shell/model/portal-groups.ts"
);

const { resolvePortalNavigationAccess } = await import(
  "../modules/portal-shell/model/portal-navigation-access.ts"
);
const { PortalConstructionPage } = await import("../modules/portal-shell/ui/PortalConstructionPage.tsx");

test("Matriz Riesgo mantiene su presentación próximamente", () => {
  const html = renderToStaticMarkup(createElement(PortalConstructionPage, {
    portalSection: "risk-matrix",
    groupLabel: "Matriz Riesgo",
    itemLabel: "Matriz Riesgo",
    canViewHome: false,
    onOpenHome: () => {},
  }));
  assert.match(html, /Planificación Financiera/);
  assert.match(html, /PRÓXIMAMENTE/);
});

test("portal item selector resolves the special sections", () => {
  assert.equal(getPortalItem("home").label, "Portada");
  assert.equal(getPortalItem("sales-margin").label, "Venta & Margen");
  assert.equal(getPortalItem("users").label, "Usuarios");
});

test("portal selectors resolve configured items and their groups", () => {
  assert.equal(getPortalItem("ecommerce").label, "Ecommerce");
  assert.equal(getPortalGroup("ecommerce").id, "forecast");
  assert.equal(getPortalGroup("benchmark-nacional").id, "mercado");
});

test("every configured portal section resolves to its menu group", () => {
  for (const group of portalGroups) {
    for (const item of group.items) {
      assert.equal(
        menuForSection(item.id),
        group.id,
        `La sección "${item.id}" debería pertenecer al grupo "${group.id}"`,
      );
    }
  }
});

test("special portal sections resolve to their own menu entries", () => {
  assert.equal(menuForSection("home"), "home");
  assert.equal(menuForSection("sales-margin"), "sales-margin");
  assert.equal(menuForSection("users"), "users");
});

test("keeps an accessible requested section and defaults to home", () => {
  const access = resolvePortalNavigationAccess(
    "ADMINISTRADOR",
    "ecommerce",
  );

  assert.equal(access.portalSection, "ecommerce");
  assert.equal(access.defaultSection, "home");
  assert.equal(access.canViewHome, true);
});

test("falls back to the first accessible section for COMEX", () => {
  const access = resolvePortalNavigationAccess("COMEX", "home");

  assert.equal(access.portalSection, "programacion");
  assert.equal(access.defaultSection, "programacion");
  assert.equal(access.canViewHome, false);
  assert.deepEqual(
    access.visiblePortalGroups.map((group) => group.id),
    ["comex"],
  );
});
