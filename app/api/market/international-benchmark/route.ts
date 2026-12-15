import { requireMenuAuth } from "../../_shared/auth";
import { runQuery, validatedTablePath, type BigQueryRowsPayload } from "../../_shared/bigquery";
import { errorResponse, HttpError, json } from "../../_shared/http";

export const runtime = "nodejs";

const defaultTable = "forus-analitica-test-datalake.silver.ft_cl_planificacion_TB_BENCHMARK_INTERNACIONAL";
const cacheTtlMs = 5 * 60 * 1000;

type InternationalRow = {
  EMPRESA: string;
  INDICADOR: string;
  UNIDAD: string;
  PERIODO: string;
  VALOR: number | null;
};

type InternationalPayload = {
  rows: InternationalRow[];
  refreshedAt: string;
  source: string;
};

let cache: { expiresAt: number; payload: InternationalPayload } | null = null;

const sourceTable = () => validatedTablePath(
  process.env.BIGQUERY_INTERNATIONAL_BENCHMARK_TABLE || defaultTable,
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
      return errorResponse(error, "market.international-benchmark.auth");
    }
  }

  const forceRefresh = new URL(request.url).searchParams.has("refresh");
  if (!forceRefresh && cache && cache.expiresAt > Date.now()) return json(cache.payload);

  try {
    const table = sourceTable();
    const result = await runQuery<BigQueryRowsPayload>(
      `SELECT
        EMPRESA,
        INDICADOR,
        UNIDAD,
        PERIODO,
        VALOR,
        MAX(SYNCED_AT) OVER() AS SYNCED_AT
      FROM \`${table}\`
      ORDER BY
        CASE INDICADOR
          WHEN 'VENTAS USD' THEN 1
          WHEN 'MARGEN %' THEN 2
          WHEN 'ROP' THEN 3
          WHEN 'UTILIDAD USD' THEN 4
          WHEN 'EBITDA MG%' THEN 5
          WHEN 'ROE %' THEN 6
          WHEN 'ROS %' THEN 7
          WHEN 'RAZÓN ÁCIDA' THEN 8
          WHEN 'LEVERAGE' THEN 9
          WHEN 'LIQUIDEZ' THEN 10
          WHEN 'ACTIVOS USD' THEN 11
          ELSE 99
        END,
        EMPRESA,
        SAFE_CAST(PERIODO AS INT64) DESC`,
      [],
      { paginate: true, pageSize: 1000 },
    );

    const rows = (result.rows ?? []).map(({ f }) => {
      const [company, indicator, unit, period, value] = f.map((cell) => cell.v);
      const numericValue = value === null || value === undefined || value === "" ? null : Number(value);
      return {
        EMPRESA: String(company ?? "").trim(),
        INDICADOR: String(indicator ?? "").trim(),
        UNIDAD: String(unit ?? "").trim(),
        PERIODO: String(period ?? "").trim(),
        VALOR: numericValue !== null && Number.isFinite(numericValue) ? numericValue : null,
      };
    }).filter((row) => row.EMPRESA && row.INDICADOR && row.PERIODO);

    if (!rows.length) throw new HttpError(503, "La tabla nativa de Benchmark Internacional no contiene registros.");

    const refreshedAt = timestampIso(result.rows?.[0]?.f[5]?.v);
    if (!refreshedAt) throw new HttpError(503, "La tabla nativa no tiene una fecha de sincronización válida.");

    const payload = { rows, refreshedAt, source: table };
    cache = { payload, expiresAt: Date.now() + cacheTtlMs };
    return json(payload);
  } catch (error) {
    return errorResponse(error, "market.international-benchmark");
  }
}
