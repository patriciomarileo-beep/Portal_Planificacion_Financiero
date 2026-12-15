import { requireMenuAuth } from "../../_shared/auth";
import { runQuery, validatedTablePath, type BigQueryRowsPayload } from "../../_shared/bigquery";
import { errorResponse, HttpError, json } from "../../_shared/http";

export const runtime = "nodejs";

const defaultTable = "forus-analitica-test-datalake.silver.ft_cl_planificacion_TB_BENCHMARK_NACIONAL";
const cacheTtlMs = 5 * 60 * 1000;

type BenchmarkRow = {
  EMPRESA: string;
  PERIODO_ORIGEN: string;
  METRICA_ORIGEN: string;
  VALOR: string;
  VALOR_PERIODO_ANT: string;
  TITULO_HOJA_ORIGEN: string;
  ALCANCE: string;
  PAIS: string;
};
type BenchmarkPayload = {
  rows: BenchmarkRow[];
  refreshedAt: string;
  source: string;
};

let cache: { expiresAt: number; payload: BenchmarkPayload } | null = null;

const sourceTable = () => validatedTablePath(
  process.env.BIGQUERY_NATIONAL_BENCHMARK_TABLE || defaultTable,
);

const timestampIso = (value: unknown) => {
  if (value === null || value === undefined || value === "") return null;
  const raw = String(value);
  const numeric = Number(raw);
  const date = Number.isFinite(numeric) ? new Date(numeric * 1000) : new Date(raw);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
};

export async function GET(request: Request) {
  const localPreview = process.env.NODE_ENV === "development"
    && ["localhost", "127.0.0.1"].includes(new URL(request.url).hostname);
  if (!localPreview) {
    try {
      await requireMenuAuth(request, "mercado");
    } catch (error) {
      return errorResponse(error, "market.national-benchmark.auth");
    }
  }

  const forceRefresh = new URL(request.url).searchParams.has("refresh");
  if (!forceRefresh && cache && cache.expiresAt > Date.now()) return json(cache.payload);

  try {
    const table = sourceTable();
    const result = await runQuery<BigQueryRowsPayload>(
      `SELECT
        EMPRESA_CANONICA AS EMPRESA,
        PERIODO_ORIGEN,
        METRICA_ORIGEN,
        CAST(VALOR AS STRING) AS VALOR,
        CAST(VALOR_PERIODO_ANT AS STRING) AS VALOR_PERIODO_ANT,
        TITULO_HOJA_ORIGEN,
        ALCANCE,
        PAIS,
        MAX(SYNCED_AT) OVER() AS SYNCED_AT
      FROM \`${table}\`
      ORDER BY PERIODO_ORIGEN, EMPRESA_CANONICA, METRICA_ORIGEN`,
      [],
      { paginate: true, pageSize: 1000 },
    );

    const rows = (result.rows ?? []).map(({ f }) => {
      const [company, period, metric, value, previous, title, scope, country] = f.map((cell) => cell.v);
      return {
        EMPRESA: String(company ?? "").trim(),
        PERIODO_ORIGEN: String(period ?? "").trim(),
        METRICA_ORIGEN: String(metric ?? "").trim(),
        VALOR: String(value ?? ""),
        VALOR_PERIODO_ANT: String(previous ?? ""),
        TITULO_HOJA_ORIGEN: String(title ?? "").trim(),
        ALCANCE: String(scope ?? "").trim(),
        PAIS: String(country ?? "").trim(),
      };
    });
    if (!rows.length) throw new HttpError(503, "La tabla nativa de Benchmark Nacional no contiene registros para los alcances publicados.");

    const refreshedAt = timestampIso(result.rows?.[0]?.f[8]?.v);
    if (!refreshedAt) throw new HttpError(503, "La tabla nativa no tiene una fecha de sincronizacion valida.");

    const payload = { rows, refreshedAt, source: table };
    cache = { payload, expiresAt: Date.now() + cacheTtlMs };
    return json(payload);
  } catch (error) {
    return errorResponse(error, "market.national-benchmark");
  }
}
