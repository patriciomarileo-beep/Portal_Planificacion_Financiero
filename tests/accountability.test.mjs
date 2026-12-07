import assert from "node:assert/strict";
import { afterEach, mock, test } from "node:test";
import { BigQuery } from "@google-cloud/bigquery";
import { GoogleAuth, OAuth2Client } from "google-auth-library";
import { recordAccountability } from "../app/api/_shared/accountability";
import { runCompletedQuery } from "../app/api/_shared/bigquery-write";
import { createSessionCookie } from "../app/api/_shared/session";
import { POST as login } from "../app/api/auth/google/route";
import { POST as logout } from "../app/api/auth/logout/route";
import { PATCH as updateUser } from "../app/api/usuarios/route";
import { POST as ingest } from "../app/api/ingesta-bigquery/route";

const originalEnv = { ...process.env };
const actor = { email: "persona@forus.cl", personId: "42", role: "ADMINISTRADOR", name: "María Muñoz" };
afterEach(() => {
  mock.restoreAll();
  for (const key of Object.keys(process.env)) if (!(key in originalEnv)) delete process.env[key];
  Object.assign(process.env, originalEnv);
});
function setup(onWrite = () => Response.json({ jobComplete: true })) {
  Object.assign(process.env, {
    NODE_ENV: "production", BIGQUERY_AUTH_MODE: "adc", BIGQUERY_PROJECT_ID: "forus-cl-planificacion",
    AUTH_SESSION_SECRET: "accountability-test-" + "x".repeat(48), APP_ORIGIN: "https://portal.example.com",
    GOOGLE_OAUTH_CLIENT_ID: "test.apps.googleusercontent.com", DISABLE_GOOGLE_LOGIN: "false",
    PROJECT_ID: "forus-cl-planificacion", DATASET_ID: "Planificacion", TABLE_ID: "toolbox_ap_ingesta",
  });
  delete process.env.BIGQUERY_ACCOUNTABILITY_TABLE;
  mock.method(GoogleAuth.prototype, "getAccessToken", async () => "test-token");
  mock.method(console, "error", () => {});
  const writes = [];
  mock.method(globalThis, "fetch", async (url, options) => {
    if (!options.body) return onWrite(null, writes, url, options);
    const body = JSON.parse(options.body);
    if (body.query.startsWith("SELECT id_persona")) return Response.json({ rows: [{ f: ["42", "María", "Muñoz", "", actor.role].map(v => ({ v })) }] });
    if (body.query.includes("TB_ROLES_PLT_FINAN")) return Response.json({ rows: ["ADMINISTRADOR", "ANALISTA FINANCIERO"].map(v => ({ f: [{ v }] })) });
    if (body.query.startsWith("SELECT *")) return Response.json({ schema: { fields: [{ name: "id_persona", type: "INTEGER" }, { name: "rol", type: "STRING" }, { name: "activo", type: "BOOLEAN" }] } });
    writes.push(body);
    return onWrite(body, writes, url, options);
  });
  return writes;
}
const request = (path, body = {}, cookie = "", method = "POST") => new Request("https://portal.example.com" + path, {
  method, headers: { origin: "https://portal.example.com", "content-type": "application/json", cookie }, body: JSON.stringify(body),
});
const values = body => Object.fromEntries(body.queryParameters.map(p => [p.name, p.parameterValue.value]));
const planning = { jerarquia: "Marca", canal: "Retail", periodo: "2027-01", valorProyectado: 1000, comentarios: "Nueva proyección" };
function streaming(insert = mock.fn(async () => {})) {
  mock.method(BigQuery.prototype, "dataset", () => ({ table: () => ({ insert }) }));
  return insert;
}

test("audit takes its identity from the verified actor and preserves Unicode and JSON safely", async () => {
  const writes = setup();
  const malicious = "Cambio '); DROP TABLE datos; -- ñ";
  await recordAccountability(request("/api/test?credential=hidden", { email: "forged@forus.cl", credential: "hidden" }), actor, {
    action: "UPDATE_USER", module: "usuarios", description: malicious, before: { rol: "A" }, after: { rol: "B" },
  });
  const entry = values(writes[0]);
  assert.equal(entry.audit_email, actor.email);
  assert.equal(entry.audit_name, actor.name);
  assert.equal(entry.audit_description, malicious);
  assert.deepEqual(JSON.parse(entry.audit_before), { rol: "A" });
  assert.deepEqual(JSON.parse(entry.audit_after), { rol: "B" });
  assert.equal(entry.audit_path, "/api/test");
  assert.doesNotMatch(JSON.stringify(writes), /hidden|forged@/);
  assert.ok(!writes[0].query.includes(malicious));
  assert.match(writes[0].query, /ft_cl_planificacion_TB_USUARIOS_ING_ACCOUNTABILITY/);
});

test("invalid audit destinations are rejected before network writes", async () => {
  const writes = setup();
  process.env.BIGQUERY_ACCOUNTABILITY_TABLE = "project.dataset.table`; DROP TABLE x; --";
  await assert.rejects(recordAccountability(request("/api/test"), actor, { action: "LOGIN", module: "auth", description: "Login" }));
  assert.equal(writes.length, 0);
});

test("a write waits for the original BigQuery job, including its region, without resubmitting", async () => {
  let polls = 0;
  const writes = setup((body, _writes, url) => {
    if (body) return Response.json({ jobComplete: false, jobReference: { projectId: "forus-cl-planificacion", jobId: "job-1", location: "us-east4" } });
    polls++;
    assert.equal(new URL(url).searchParams.get("location"), "us-east4");
    assert.ok(new URL(url).pathname.endsWith("/queries/job-1"));
    return Response.json({ jobComplete: polls === 2 });
  });
  await runCompletedQuery("INSERT INTO target VALUES (1)");
  assert.equal(writes.length, 1);
  assert.equal(polls, 2);
});

test("late BigQuery failures propagate instead of reporting a successful write", async () => {
  setup(body => body ? Response.json({ jobComplete: false, jobReference: { projectId: "project", jobId: "job" } }) : Response.json({ error: { message: "write denied" } }, { status: 403 }));
  await assert.rejects(runCompletedQuery("INSERT INTO target VALUES (1)"), /write denied/);
});

test("a malformed BigQuery acknowledgement cannot count as a completed audit write", async () => {
  setup(() => Response.json({}));
  await assert.rejects(runCompletedQuery("INSERT INTO target VALUES (1)"), /identificador/);
});

test("verified login requires a confirmed audit record before issuing its cookie", async () => {
  const writes = setup(() => Response.json({ error: { message: "audit unavailable" } }, { status: 503 }));
  mock.method(OAuth2Client.prototype, "verifyIdToken", async () => ({ getPayload: () => ({ sub: "google-id", email: actor.email, email_verified: true, hd: "forus.cl" }) }));
  const response = await login(request("/api/auth/google", { credential: "x".repeat(50) }));
  assert.equal(response.status, 500);
  assert.equal(response.headers.get("set-cookie"), null);
  assert.equal(values(writes[0]).audit_action, "LOGIN");
  assert.doesNotMatch(JSON.stringify(writes), /credential/);
});

test("logout still clears a valid session when the audit store is unavailable", async () => {
  setup(() => Response.json({ error: { message: "audit unavailable" } }, { status: 503 }));
  const response = await logout(request("/api/auth/logout", {}, await createSessionCookie(actor)));
  assert.equal(response.status, 200);
  assert.match(response.headers.get("set-cookie"), /Max-Age=0/);
});

test("user updates put old values, update and audit in one transaction and await commit", async () => {
  const writes = setup();
  const response = await updateUser(request("/api/usuarios", { keyColumn: "id_persona", keyValue: "99", rol: "ANALISTA FINANCIERO", activo: false }, await createSessionCookie(actor), "PATCH"));
  assert.equal(response.status, 200);
  assert.equal(writes.length, 1);
  const transaction = writes[0];
  assert.match(transaction.query, /BEGIN TRANSACTION;/);
  assert.match(transaction.query, /SET previous_values = \(SELECT TO_JSON/);
  assert.match(transaction.query, /ASSERT @@row_count = 1/);
  assert.ok(transaction.query.indexOf("UPDATE `") < transaction.query.indexOf("INSERT INTO `"));
  assert.ok(transaction.query.indexOf("INSERT INTO `") < transaction.query.indexOf("COMMIT TRANSACTION;"));
  assert.equal(values(transaction).audit_email, actor.email);
  assert.equal(values(transaction).audit_record, "99");
  assert.deepEqual(JSON.parse(values(transaction).audit_after), { rol: "ANALISTA FINANCIERO", activo: false });
});

test("a failed transaction never reports the user update as successful", async () => {
  setup(() => Response.json({ error: { message: "audit insert failed; rolled back" } }, { status: 400 }));
  const response = await updateUser(request("/api/usuarios", { keyColumn: "id_persona", keyValue: "99", rol: "ANALISTA FINANCIERO", activo: false }, await createSessionCookie(actor), "PATCH"));
  assert.equal(response.status, 500);
});

test("Forbox writes correlate durable intent and success and capture only validated data", async () => {
  const writes = setup();
  const insert = streaming();
  const response = await ingest(request("/api/ingesta-bigquery", { ...planning, credential: "hidden", creadoPor: "forged" }, await createSessionCookie(actor)));
  assert.equal(response.status, 201);
  assert.equal((await response.json()).auditRecorded, true);
  assert.equal(insert.mock.callCount(), 1);
  assert.deepEqual(writes.map(body => values(body).audit_status), ["INICIADO", "EXITO"]);
  assert.equal(values(writes[0]).audit_operation, values(writes[1]).audit_operation);
  const data = JSON.parse(values(writes[1]).audit_after);
  assert.equal(data.creadoPor, actor.email);
  assert.equal(data.valorProyectado, 1000);
  assert.doesNotMatch(JSON.stringify(writes), /hidden|forged/);
});

test("an unavailable intent log blocks Forbox before any business data is saved", async () => {
  setup(() => Response.json({ error: { message: "unavailable" } }, { status: 503 }));
  const insert = streaming();
  const response = await ingest(request("/api/ingesta-bigquery", planning, await createSessionCookie(actor)));
  assert.equal(response.status, 503);
  assert.equal(insert.mock.callCount(), 0);
});

test("a saved Forbox row stays successful with a warning when final audit confirmation fails", async () => {
  setup((_body, writes) => writes.length === 1 ? Response.json({ jobComplete: true }) : Response.json({ error: { message: "unavailable" } }, { status: 503 }));
  const insert = streaming();
  const response = await ingest(request("/api/ingesta-bigquery", planning, await createSessionCookie(actor)));
  assert.equal(response.status, 201);
  const body = await response.json();
  assert.equal(body.ok, true);
  assert.equal(body.auditRecorded, false);
  assert.match(body.warning, /no repitas/);
  assert.equal(insert.mock.callCount(), 1);
});

test("failed streaming writes record an unconfirmed outcome rather than success", async () => {
  const writes = setup();
  streaming(mock.fn(async () => { throw Error("connection lost"); }));
  const response = await ingest(request("/api/ingesta-bigquery", planning, await createSessionCookie(actor)));
  assert.equal(response.status, 502);
  assert.match((await response.json()).error, /antes de repetir/);
  assert.deepEqual(writes.map(body => values(body).audit_status), ["INICIADO", "NO_CONFIRMADO"]);
});

test("anonymous and invalid Forbox requests do not create successful audit entries", async () => {
  const writes = setup();
  const insert = streaming();
  assert.equal((await ingest(request("/api/ingesta-bigquery", planning))).status, 401);
  assert.equal((await ingest(request("/api/ingesta-bigquery", {}, await createSessionCookie(actor)))).status, 400);
  assert.equal(writes.length, 0);
  assert.equal(insert.mock.callCount(), 0);
});
