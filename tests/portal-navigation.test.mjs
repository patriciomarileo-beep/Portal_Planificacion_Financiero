import assert from "node:assert/strict";
import test from "node:test";
import { register } from "node:module";

register("../scripts/test-typescript-loader.mjs", import.meta.url);

const {
  getPortalGroup,
  getPortalItem,
  menuForSection,
} = await import("../modules/portal-shell/model/portal-navigation.ts");

const { portalGroups } = await import(
  "../modules/portal-shell/model/portal-groups.ts"
);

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