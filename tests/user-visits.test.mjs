import assert from "node:assert/strict";
import { afterEach, mock, test } from "node:test";
import { GoogleAuth } from "google-auth-library";
import { createSessionCookie } from "../app/api/_shared/session";
import { GET } from "../app/api/usuarios/visitas/route";
import { isCompletedChange } from "../modules/audit/ui/visits-filter";

const original = { ...process.env };
afterEach(() => { mock.restoreAll(); for (const key of Object.keys(process.env)) if (!(key in original)) delete process.env[key]; Object.assign(process.env, original); });
const actor = { email: "admin@forus.cl", name: "Admin", personId: "42", role: "ADMINISTRADOR" };
function setup(role = "ADMINISTRADOR", rows = []) {
  Object.assign(process.env, { NODE_ENV: "production", BIGQUERY_AUTH_MODE: "adc", AUTH_SESSION_SECRET: "test-" + "x".repeat(48), APP_ORIGIN: "https://portal.example.com" });
  delete process.env.BIGQUERY_ACCOUNTABILITY_TABLE;
  mock.method(GoogleAuth.prototype, "getAccessToken", async () => "token");
  const queries = [];
  queries.parameters = [];
  mock.method(globalThis, "fetch", async (_url, options) => {
    const { query, queryParameters } = JSON.parse(options.body); queries.push(query); queries.parameters.push(queryParameters);
    if (query.startsWith("SELECT id_persona")) return Response.json({ rows: [{ f: ["42", "Admin", "", "", role].map(v => ({ v })) }] });
    if (query.includes("TB_ROLES_PLT_FINAN")) return Response.json({ rows: ["ADMINISTRADOR", "ANALISTA FINANCIERO"].map(v => ({ f: [{ v }] })) });
    return Response.json({ jobComplete: true, rows });
  });
  return queries;
}
const request = (cookie, search = "") => new Request("https://portal.example.com/api/usuarios/visitas" + search, { headers: { cookie: cookie || "" } });

test("changes include successful writes only", () => {
  for (const action of ["UPDATE_USER", "CREATE_PLANNING", "RISK_WRITE", "GUARDAR_PLAN_ANUAL"]) {
    assert.equal(isCompletedChange({ action, status: "EXITO" }), true);
    for (const status of ["INICIADO", "ERROR", "NO_CONFIRMADO"]) assert.equal(isCompletedChange({ action, status }), false);
  }
  for (const action of ["LOGIN", "LOGOUT", "OTHER"]) assert.equal(isCompletedChange({ action, status: "EXITO" }), false);
});

test("visits requires an administrator and never reads audit data for other users", async () => {
  const queries = setup("ANALISTA FINANCIERO");
  assert.equal((await GET(request())).status, 401);
  assert.equal((await GET(request(await createSessionCookie(actor)))).status, 403);
  assert.equal(queries.some(query => query.includes("TB_USUARIOS_ING_ACCOUNTABILITY")), false);
});

test("date ranges are validated and applied in Santiago time using query parameters", async () => {
  const queries = setup();
  const cookie = await createSessionCookie(actor);
  for (const search of ["?desde=2026-02-30", "?desde=2026-12-10&hasta=2026-12-09", "?hasta=bad"]) {
    assert.equal((await GET(request(cookie, search))).status, 400);
  }
  assert.equal(queries.some(query => query.includes("TB_USUARIOS_ING_ACCOUNTABILITY")), false);
  const response = await GET(request(cookie, "?desde=2026-12-09&hasta=2026-12-09"));
  assert.equal(response.status, 200);
  assert.match(queries.at(-1), /fecha_evento >= TIMESTAMP\(@desde, 'America\/Santiago'\)/);
  assert.match(queries.at(-1), /fecha_evento < TIMESTAMP\(DATE_ADD\(@hasta, INTERVAL 1 DAY\), 'America\/Santiago'\)/);
  assert.deepEqual(queries.parameters.at(-1).map(p => [p.name, p.parameterType.type, p.parameterValue.value]), [["desde", "DATE", "2026-12-09"], ["hasta", "DATE", "2026-12-09"]]);
});

test("visits returns bounded, decoded events from the accountability table", async () => {
  const row = { f: ["evt", "2026-12-09T12:00:00Z", "m@forus.cl", "MarÃ­a", "ADMINISTRADOR", "GUARDAR_PLAN_ANUAL", "FLUJO_INVENTARIO", "Guardado", "EXITO"].map(v => ({ v })) };
  const queries = setup("ADMINISTRADOR", Array.from({ length: 501 }, () => row));
  const response = await GET(request(await createSessionCookie(actor)));
  const body = await response.json();
  assert.equal(response.status, 200);
  assert.match(response.headers.get("cache-control"), /no-store/);
  assert.equal(body.capped, true);
  assert.equal(body.events.length, 500);
  assert.equal(body.events[0].name, "MarÃ­a");
  assert.equal(body.events[0].status, "EXITO");
  assert.equal(body.events[0].action, "GUARDAR_PLAN_ANUAL");
  assert.equal(body.events[0].module, "FLUJO_INVENTARIO");
  assert.doesNotMatch(queries.at(-1), /accion\s+IN/i);
  assert.match(queries.at(-1), /LEFT JOIN nombres n ON LOWER\(TRIM\(e\.usuario_email\)\) = n\.email/);
  assert.match(queries.at(-1), /HAVING COUNT\(DISTINCT/);
  assert.match(queries.at(-1), /forus-cl-planificacion\.Planificacion\.ft_cl_planificacion_TB_USUARIOS_ING_ACCOUNTABILITY/);
});
