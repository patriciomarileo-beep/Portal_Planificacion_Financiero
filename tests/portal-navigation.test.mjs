import assert from "node:assert/strict";
import test from "node:test";
import { register } from "node:module";

register("../scripts/test-typescript-loader.mjs", import.meta.url);

const {
  getPortalGroup,
  getPortalItem,
} = await import("../modules/portal-shell/model/portal-navigation.ts");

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