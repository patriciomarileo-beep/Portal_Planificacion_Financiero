import { requireMenuAuth } from "../_shared/auth";
import { runQuery, validatedTablePath, type BigQueryRowsPayload } from "../_shared/bigquery";
import { errorResponse, json } from "../_shared/http";
import type { ProfitabilityForecastPayload } from "../../profitability/profitability-types";
import { decodeProfitabilityForecast } from "./data";
import { profitabilityForecastQuery } from "./query";

export const runtime = "nodejs";

const defaultSourceTable = "forus-analitica-test-datalake.silver.ft_cl_planificacion_TB_FORECAST_ANUAL_MARCA_CANAL";
const cacheDurationMs = 5 * 60 * 1000;

type CachedPayload = {
  source: string;
  expiresAt: number;
  payload: ProfitabilityForecastPayload;
};

let cache: CachedPayload | null = null;

const profitabilityForecastTable = () => validatedTablePath(
  process.env.BIGQUERY_PROFITABILITY_FORECAST_TABLE || defaultSourceTable,
);

export async function GET(request: Request) {
  try {
    await requireMenuAuth(request, "forecast");
  } catch (error) {
    return errorResponse(error, "profitability-forecast.auth");
  }

  try {
    const source = profitabilityForecastTable();
    const forceRefresh = new URL(request.url).searchParams.has("refresh");
    if (!forceRefresh && cache && cache.source === source && cache.expiresAt > Date.now()) return json(cache.payload);

    const result = await runQuery<BigQueryRowsPayload>(profitabilityForecastQuery(source), [], { paginate: true });
    const rows = decodeProfitabilityForecast(result);
    if (!rows.length) throw new Error("BigQuery no devolvio registros para Rentabilidad Forecast.");

    const payload: ProfitabilityForecastPayload = {
      rows,
      source,
      // This source has no update timestamp column. Metadata access must not block financial data.
      refreshedAt: null,
      queriedAt: new Date().toISOString(),
      unit: "MM$",
    };
    cache = { source, expiresAt: Date.now() + cacheDurationMs, payload };
    return json(payload);
  } catch (error) {
    return errorResponse(error, "profitability-forecast.query");
  }
}
