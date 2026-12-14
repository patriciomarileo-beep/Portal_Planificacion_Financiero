import assert from "node:assert/strict";
import { afterEach, mock, test } from "node:test";
import { register } from "node:module";

register("../scripts/test-typescript-loader.mjs", import.meta.url);

const { GoogleAuth } = await import("google-auth-library");
const { NextRequest } = await import("next/server");
const { createSessionCookie } = await import("../app/api/_shared/session.ts");
const { GET: getForecast } = await import("../app/api/profitability-forecast/route.ts");
const { GET: getImports } = await import("../app/api/importaciones-industria/route.ts");

const originalEnv = { ...process.env };
afterEach(() => {
  mock.restoreAll();
  for (const key of Object.keys(process.env)) if (!(key in originalEnv)) delete process.env[key];
  Object.assign(process.env, originalEnv);
});

const queryResult = (fields, rows = []) => Response.json({
  schema: { fields: fields.map(name => ({ name, type: "STRING" })) },
  rows: rows.map(values => ({ f: values.map(v => ({ v })) })),
});

async function authenticatedRequest(path, respond) {
  Object.assign(process.env, {
    NODE_ENV: "production",
    AUTH_SESSION_SECRET: "test-reports-" + "x".repeat(48),
    APP_ORIGIN: "https://portal.example.com",
  });
  mock.method(GoogleAuth.prototype, "getAccessToken", async () => "test-access-token");
  mock.method(globalThis, "fetch", async (input, options) => {
    assert.equal(new URL(input).origin, "https://bigquery.googleapis.com");
    const query = JSON.parse(options.body).query;
    if (/__TABLES__|INFORMATION_SCHEMA/.test(query)) return Response.json({
      error: { message: "Access Denied: dataset metadata is unavailable." },
    }, { status: 403 });
    if (query.includes("TB_ROLES_PLT_FINAN")) return queryResult(["nombre"], [["ADMINISTRADOR"]]);
    if (query.startsWith("SELECT id_persona")) return queryResult(
      ["id_persona", "nombre", "apellido_paterno", "apellido_materno", "rol"],
      [["42", "Persona", "Prueba", "", "ADMINISTRADOR"]],
    );
    return respond(query);
  });
  const cookie = (await createSessionCookie({
    email: "persona@forus.cl", personId: "42", name: "Persona Prueba", role: "ADMINISTRADOR",
  })).split(";")[0];
  return new NextRequest(`https://portal.example.com${path}`, { headers: { cookie } });
}

test("all forecast channels load in production without dataset metadata access", async () => {
  const channels = ["Brick&Life", "Ecommerce", "Marketplace", "Wholesale", "Consolidado"];
  let financialQueries = 0;
  const request = await authenticatedRequest("/api/profitability-forecast?refresh=1", query => {
    assert.match(query, /CAST\(ANO_2 AS STRING\)/);
    financialQueries++;
    return queryResult([
      "year", "quarter", "month", "channel", "brand", "sales", "margin",
      "operating_cost", "operating_result", "utility",
    ], channels.map(channel => ["2026E", "Q1", "1", channel, "Consolidado", "100", "50", "-30", "20", "15"]));
  });
  const response = await getForecast(request);
  assert.equal(response.status, 200);
  const body = await response.json();
  assert.deepEqual(body.rows.map(row => row.channel), channels);
  assert.equal(body.rows[1].sales, 100);
  assert.equal(body.rows[1].utility, 15);
  assert.equal(body.refreshedAt, null);
  assert.ok(Number.isFinite(Date.parse(body.queriedAt)));
  assert.equal(financialQueries, 1);
});

test("industry imports discover column aliases from the table and return live data without metadata access", async () => {
  let schemaQueries = 0;
  const request = await authenticatedRequest("/api/importaciones-industria?period=H1&years=2025", query => {
    if (query.startsWith("SELECT *")) {
      assert.match(query, /LIMIT 0$/);
      schemaQueries++;
      return queryResult([
        "Clase_Homologada", "Unidad_Medida", "Marca", "Importador_Homologado",
        "Genero", "Tipo_Homologado", "US$ FOB", "Qty", "Fecha_Importacion",
      ]);
    }
    assert.match(query, /`US\$ FOB`/);
    assert.match(query, /`Fecha_Importacion`/);
    if (query.includes("ARRAY_AGG(DISTINCT anio")) return queryResult(
      ["years", "classes", "importers", "brands", "segments"],
      [[[2025], ["CALZADO"], ["FORUS S.A."], ["CAT"], []]],
    );
    assert.match(query, /mes BETWEEN 1 AND 6/);
    return queryResult(["overview_json", "trend_json"], [[
      JSON.stringify({ cantidad: 250, us_fob: 12500 }),
      JSON.stringify([{ anio: 2025, cantidad: 250, us_fob: 12500 }]),
    ]]);
  });
  const response = await getImports(request);
  assert.equal(response.status, 200);
  const body = await response.json();
  assert.equal(body.stale, undefined);
  assert.equal(body.errorId, undefined);
  assert.equal(body.overview.us_fob, 12500);
  assert.equal(body.trend[0].cantidad, 250);
  assert.deepEqual(body.options.years, [2025]);
  assert.equal(schemaQueries, 1);
});
