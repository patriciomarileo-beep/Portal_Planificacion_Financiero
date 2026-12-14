import { requireMenuAuth } from "../_shared/auth";
import { errorResponse, HttpError, json } from "../_shared/http";
import { runQuery, validatedTablePath, type BigQueryRowsPayload } from "../_shared/bigquery";

const defaultTable = "forus-analitica-test-datalake.silver.ft_cl_planificacion_TB_FORECAST_PAISES";
const cacheTtlMs = 5 * 60 * 1000;
const scenarioOrder = ["2024R", "2025P", "2025E", "2026P", "2026E", "2027P", "2028P", "2029P"];
const periodLabels: Record<string, string> = {
  "2024": "2024R",
  "2025P": "2025P",
  "2025": "2025E",
  "2026P": "2026P",
  "2026E": "2026E",
  "2027P": "2027P",
  "2028": "2028P",
  "2029": "2029P",
};
const countryLabels: Record<string, string> = {
  CONSOLIDADO: "Consolidado",
  CHILE: "Chile",
  PERU: "Perú",
  COLOMBIA: "Colombia",
  URUGUAY: "Uruguay",
};
const accountOrder = ["Ventas", "Margen", "GAV", "ROP", "Utilidad Neta", "EBITDA"];

type CountryScenario = {
  label: string;
  metrics: Record<string, number>;
  margins: Record<string, number>;
};
type Country = { name: string; scenarios: CountryScenario[] };
type CountryPayload = {
  countries: Country[];
  refreshedAt: string;
  source: string;
  stale: false;
};

let cache: { expiresAt: number; payload: CountryPayload } | null = null;

const numberValue = (value: unknown) => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
};

const timestampIso = (value: unknown) => {
  if (value === null || value === undefined || value === "") return null;
  const raw = String(value);
  const numeric = Number(raw);
  const date = Number.isFinite(numeric)
    ? new Date(numeric * 1000)
    : new Date(raw);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
};

const sourceTable = () =>
  validatedTablePath(process.env.BIGQUERY_COUNTRY_PROFITABILITY_TABLE || defaultTable);

function parseCountryRows(payload: BigQueryRowsPayload): { countries: Country[]; refreshedAt: string } {
  const byCountry = new Map<string, Map<string, CountryScenario>>();
  let refreshedAt: string | null = null;

  for (const row of payload.rows ?? []) {
    const [rawCountry, rawPeriod, rawAccount, rawAmount, rawMargin, rawSyncedAt] =
      row.f.map((cell) => cell.v);
    const countryKey = String(rawCountry ?? "").trim().toUpperCase();
    const period = String(rawPeriod ?? "").trim();
    const account = String(rawAccount ?? "").trim();
    const label = periodLabels[period];
    if (!countryLabels[countryKey] || !label || !accountOrder.includes(account)) continue;

    const countryScenarios = byCountry.get(countryKey) ?? new Map<string, CountryScenario>();
    const scenario = countryScenarios.get(label) ?? {
      label,
      metrics: {},
      margins: {},
    };
    scenario.metrics[account] = numberValue(rawAmount);
    scenario.margins[account] = numberValue(rawMargin);
    countryScenarios.set(label, scenario);
    byCountry.set(countryKey, countryScenarios);
    refreshedAt ??= timestampIso(rawSyncedAt);
  }

  if (byCountry.size !== Object.keys(countryLabels).length || !refreshedAt) {
    throw new HttpError(503, "La tabla de rentabilidad por países está vacía o incompleta.");
  }

  const countries = Object.entries(countryLabels).map(([key, name]) => ({
    name,
    scenarios: scenarioOrder
      .map((label) => byCountry.get(key)?.get(label))
      .filter((scenario): scenario is CountryScenario => Boolean(scenario)),
  }));

  if (countries.some((country) => country.scenarios.length !== scenarioOrder.length)) {
    throw new HttpError(503, "La tabla no contiene todos los periodos requeridos para cada país.");
  }

  return { countries, refreshedAt };
}

export async function GET(request: Request) {
  try {
    await requireMenuAuth(request, "forecast");
  } catch (error) {
    return errorResponse(error, "countries.auth");
  }

  const forceRefresh = new URL(request.url).searchParams.has("refresh");
  if (!forceRefresh && cache && cache.expiresAt > Date.now()) {
    return json(cache.payload);
  }

  try {
    const table = sourceTable();
    const result = await runQuery<BigQueryRowsPayload>(
      `SELECT
        PAIS,
        PERIODO,
        CUENTA,
        VALOR_MILES_USD,
        PORCENTAJE_VENTA,
        MAX(SYNCED_AT) OVER() AS SYNCED_AT
      FROM \`${table}\`
      ORDER BY
        CASE PAIS
          WHEN 'CONSOLIDADO' THEN 0
          WHEN 'CHILE' THEN 1
          WHEN 'PERU' THEN 2
          WHEN 'COLOMBIA' THEN 3
          WHEN 'URUGUAY' THEN 4
          ELSE 5
        END,
        PERIODO,
        CUENTA`,
      [],
      { paginate: true, pageSize: 1000 },
    );
    const parsed = parseCountryRows(result);
    const payload: CountryPayload = {
      ...parsed,
      source: table,
      stale: false,
    };
    cache = { payload, expiresAt: Date.now() + cacheTtlMs };
    return json(payload);
  } catch (error) {
    return errorResponse(error, "countries");
  }
}
