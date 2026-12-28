import assert from "node:assert/strict";
import { register } from "node:module";
import { afterEach, mock, test } from "node:test";
import { GoogleAuth } from "google-auth-library";

register("../scripts/test-typescript-loader.mjs", import.meta.url);
const { createSessionCookie } = await import("../app/api/_shared/session.ts");
const { GET } = await import("../app/api/usuarios/route.ts");

const original = { ...process.env };
afterEach(() => {
  mock.restoreAll();
  for (const key of Object.keys(process.env)) if (!(key in original)) delete process.env[key];
  Object.assign(process.env, original);
});

test("administración pagina y busca usuarios en BigQuery", async () => {
  Object.assign(process.env, { NODE_ENV: "production", AUTH_SESSION_SECRET: "test-" + "x".repeat(48), APP_ORIGIN: "https://portal.example.com" });
  mock.method(GoogleAuth.prototype, "getAccessToken", async () => "token");
  let usersQuery;
  mock.method(globalThis, "fetch", async (_url, options) => {
    const query = JSON.parse(options.body);
    if (query.query.startsWith("SELECT id_persona")) return Response.json({ rows: [{ f: ["42", "Admin", "", "", "ADMINISTRADOR"].map(v => ({ v })) }] });
    if (query.query.includes("TB_ROLES_PLT_FINAN")) return Response.json({ rows: [{ f: [{ v: "ADMINISTRADOR" }] }] });
    usersQuery = query;
    return Response.json({ schema: { fields: [{ name: "id_persona", type: "STRING" }, { name: "Rol", type: "STRING" }, { name: "Activo", type: "BOOL" }] }, rows: Array.from({ length: 51 }, (_, i) => ({ f: [String(i), "ADMINISTRADOR", "true"].map(v => ({ v })) })) });
  });
  const cookie = await createSessionCookie({ email: "admin@forus.cl", name: "Admin", personId: "42", role: "ADMINISTRADOR" });
  const response = await GET(new Request("https://portal.example.com/api/usuarios?page=2&search=Ana%2CBob", { headers: { cookie } }));
  assert.equal(response.status, 200);
  const body = await response.json();
  assert.equal(body.rows.length, 50);
  assert.equal(body.page, 2);
  assert.equal(body.hasMore, true);
  assert.deepEqual(Object.fromEntries(usersQuery.queryParameters.map(p => [p.name, p.parameterValue.value])), { search: '["ana","bob"]', limit: "51", offset: "50" });
  assert.match(usersQuery.query, /LIMIT @limit OFFSET @offset/);
  const invalid = await GET(new Request("https://portal.example.com/api/usuarios?page=0", { headers: { cookie } }));
  assert.equal(invalid.status, 400);
});
