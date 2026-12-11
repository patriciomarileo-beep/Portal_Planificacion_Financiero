import { NextRequest } from "next/server";

import { requireMenuAuth } from "../_shared/auth";
import {
  runQuery,
  tableLastModifiedExpression,
  validatedTablePath,
  type BigQueryRowsPayload,
} from "../_shared/bigquery";
import { errorResponse, json } from "../_shared/http";
import { reconciliationStatus, type ReconciliationStatus } from "./data";

export const runtime = "nodejs";

const defaultSalesMarginTable = "forus-analitica-test-datalake.silver.ft_cl_planificacion_TB_CONSOLIDADA_TOOLBOX_CL";
const defaultForecastTable = "forus-analitica-test-datalake.silver.ft_cl_planificacion_TB_FORECAST_ANUAL_MARCA_CANAL";
const cacheDurationMs = 2 * 60 * 1000;
const defaultToleranceMm = 0.01;

type ReconciliationRow = {
  period: string;
  month: number;
  quarter: string;
  channel: string;
  brand: string;
  salesMargin: number | null;
  forecast: number | null;
  difference: number | null;
  absoluteDifference: number | null;
  differencePct: number | null;
  status: ReconciliationStatus;
};
type CachedPayload = { key: string; expiresAt: number; payload: unknown };

let cache: CachedPayload | null = null;

const scalar = (value: unknown): unknown => Array.isArray(value)
  ? value.map(scalar)
  : value && typeof value === "object" && "v" in value
    ? scalar((value as { v: unknown }).v)
    : value;

const rowsAsObjects = (payload: BigQueryRowsPayload) => (payload.rows ?? []).map((row) =>
  Object.fromEntries((payload.schema?.fields ?? []).map((field, index) => [field.name, scalar(row.f[index]?.v)])),
);

const nullableNumber = (value: unknown) => value === null || value === undefined || value === ""
  ? null
  : Number.isFinite(Number(value)) ? Number(value) : null;

export const reconciliationToleranceMm = () => {
  const configured = Number(process.env.SALES_RECONCILIATION_TOLERANCE_MM ?? defaultToleranceMm);
  return Number.isFinite(configured) && configured >= 0 ? configured : defaultToleranceMm;
};

const normalizeRow = (row: Record<string, unknown>, toleranceMm: number): ReconciliationRow => {
  const salesMargin = nullableNumber(row.sales_margin);
  const forecast = nullableNumber(row.forecast);
  const complete = row.comparison_complete === true || String(row.comparison_complete).toLowerCase() === "true";
  const difference = salesMargin === null || forecast === null ? null : salesMargin - forecast;
  return {
    period: String(row.period ?? ""),
    month: Number(row.month ?? 0),
    quarter: String(row.quarter ?? ""),
    channel: String(row.channel ?? ""),
    brand: String(row.brand ?? ""),
    salesMargin,
    forecast,
    difference,
    absoluteDifference: difference === null ? null : Math.abs(difference),
    differencePct: difference === null || forecast === 0 ? null : difference / Math.abs(forecast),
    status: reconciliationStatus(salesMargin, forecast, toleranceMm, complete),
  };
};

export const salesReconciliationQuery = (salesMarginTable: string, forecastTable: string) => `WITH
sales_margin_raw AS (
  SELECT
    TRIM(CAST(ANO_2 AS STRING)) AS source_period,
    UPPER(TRIM(CAST(ORIGEN_DATO AS STRING))) AS source_origin,
    SAFE_CAST(MES AS INT64) AS month,
    UPPER(TRIM(CAST(NEGOCIO_DETALLE AS STRING))) AS source_channel,
    CASE
      WHEN UPPER(TRIM(CAST(MARCA AS STRING))) IN ('NORSEG', 'SAFETY') THEN 'NORSEG'
      ELSE UPPER(TRIM(CAST(MARCA AS STRING)))
    END AS brand_key,
    CASE
      WHEN UPPER(TRIM(CAST(MARCA AS STRING))) IN ('NORSEG', 'SAFETY') THEN 'NORSEG'
      ELSE TRIM(CAST(MARCA AS STRING))
    END AS brand,
    CAST(VENTA_NETA AS FLOAT64) AS sales
  FROM \`${salesMarginTable}\`
),
sales_margin_mapped AS (
  SELECT
    CASE
      WHEN REGEXP_CONTAINS(source_period, r'^\\d{4}$') AND source_origin = 'REAL' THEN CONCAT(source_period, 'R')
      WHEN REGEXP_CONTAINS(source_period, r'^\\d{4}P$') AND source_origin = 'PRESUPUESTO' THEN source_period
      WHEN REGEXP_CONTAINS(source_period, r'^\\d{4}E$') AND source_origin IN ('REAL', 'TY_ESTIMADO', 'NY_ESTIMADO') THEN source_period
      WHEN REGEXP_CONTAINS(source_period, r'^\\d{4}FR$') AND source_origin = 'FORECAST' THEN CONCAT(SUBSTR(source_period, 1, 4), 'E')
    END AS period,
    CASE
      WHEN REGEXP_CONTAINS(source_period, r'^\\d{4}E$') AND source_origin = 'REAL' THEN 1
      WHEN REGEXP_CONTAINS(source_period, r'^\\d{4}FR$') AND source_origin = 'FORECAST' THEN 1
      WHEN REGEXP_CONTAINS(source_period, r'^\\d{4}E$') AND source_origin IN ('TY_ESTIMADO', 'NY_ESTIMADO') THEN 2
    END AS estimate_priority,
    month,
    CASE
      WHEN source_channel IN ('BRICK & LIFE', 'BRICK&LIFE') THEN 'Brick&Life'
      WHEN source_channel IN ('ECOMMERCE', 'E-COMMERCE') THEN 'Ecommerce'
      WHEN source_channel = 'MARKETPLACE' THEN 'Marketplace'
      WHEN source_channel = 'WHOLESALE' THEN 'Wholesale'
    END AS channel,

    brand_key,
    brand,
    sales

  FROM sales_margin_raw
),
sales_margin_selected AS (
  SELECT * EXCEPT (estimate_priority, selected_estimate_priority)
  FROM (
    SELECT
      sales_margin_mapped.*,
      MIN(estimate_priority) OVER (PARTITION BY period) AS selected_estimate_priority
    FROM sales_margin_mapped
    WHERE period IS NOT NULL
      AND period IN ('2025R', '2026E', '2026P', '2027P')
      AND channel IS NOT NULL
      AND month BETWEEN 1 AND 12
      AND brand_key NOT IN ('', 'CONSOLIDADO')
  )
  WHERE estimate_priority IS NULL OR estimate_priority = selected_estimate_priority
),
sales_margin_channels AS (
  SELECT period, month, channel, brand_key, ANY_VALUE(brand) AS brand,
    SUM(COALESCE(sales, 0)) / 1000000 AS sales_margin, TRUE AS sales_margin_present
  FROM sales_margin_selected
  GROUP BY period, month, channel, brand_key
),
sales_margin_consolidated AS (
  SELECT
    period,
    month,
    'Consolidada' AS channel,
    brand_key,
    ANY_VALUE(brand) AS brand,
    SUM(sales_margin) AS sales_margin,
    TRUE AS sales_margin_present
  FROM sales_margin_channels
  GROUP BY period, month, brand_key
),
sales_margin AS (
  SELECT * FROM sales_margin_channels
  UNION ALL
  SELECT * FROM sales_margin_consolidated
),
forecast_raw AS (
  SELECT
    IF(TRIM(CAST(ANO_2 AS STRING)) = '2025', '2025R', TRIM(CAST(ANO_2 AS STRING))) AS period,
    SAFE_CAST(MES AS INT64) AS month,
    CASE
      WHEN UPPER(TRIM(CAST(NEGOCIO_DETALLE AS STRING))) IN ('BRICK & LIFE', 'BRICK&LIFE') THEN 'Brick&Life'
      WHEN UPPER(TRIM(CAST(NEGOCIO_DETALLE AS STRING))) IN ('ECOMMERCE', 'E-COMMERCE') THEN 'Ecommerce'
      WHEN UPPER(TRIM(CAST(NEGOCIO_DETALLE AS STRING))) = 'MARKETPLACE' THEN 'Marketplace'
      WHEN UPPER(TRIM(CAST(NEGOCIO_DETALLE AS STRING))) = 'WHOLESALE' THEN 'Wholesale'
      WHEN UPPER(TRIM(CAST(NEGOCIO_DETALLE AS STRING))) = 'CONSOLIDADO' THEN 'Consolidada'
    END AS channel,

     -- Homologación Loccitane → LOP
    CASE
      WHEN UPPER(TRIM(CAST(MARCA AS STRING))) = 'LOCCITANE'
        THEN 'LOP'
      WHEN UPPER(TRIM(CAST(MARCA AS STRING))) IN ('NORSEG', 'SAFETY')
        THEN 'NORSEG'
      ELSE UPPER(TRIM(CAST(MARCA AS STRING)))
    END AS brand_key,

    CASE
      WHEN UPPER(TRIM(CAST(MARCA AS STRING))) = 'LOCCITANE'
        THEN 'LOP'
      WHEN UPPER(TRIM(CAST(MARCA AS STRING))) IN ('NORSEG', 'SAFETY')
        THEN 'NORSEG'
      ELSE TRIM(CAST(MARCA AS STRING))
    END AS brand,

    CAST(VENTA_NETA AS FLOAT64) AS forecast
  FROM \`${forecastTable}\`
  WHERE TRIM(CAST(ANO_2 AS STRING)) IN ('2025', '2026E', '2026P', '2027P')
    AND UPPER(TRIM(CAST(MARCA AS STRING))) <> 'CONSOLIDADO'
),
forecast AS (
  SELECT period, month, channel, brand_key, ANY_VALUE(brand) AS brand,
    SUM(COALESCE(forecast, 0)) AS forecast, TRUE AS forecast_present
  FROM forecast_raw
  WHERE channel IS NOT NULL AND month BETWEEN 1 AND 12 AND brand_key <> ''
  GROUP BY period, month, channel, brand_key
),
comparison_keys AS (
  SELECT
    period,
    month,
    channel,
    brand_key,
    (ARRAY_AGG(brand ORDER BY source_priority LIMIT 1))[OFFSET(0)] AS brand
  FROM (
    SELECT DISTINCT period, month, channel, brand_key, brand, 1 AS source_priority FROM forecast
    UNION ALL
    SELECT DISTINCT period, month, channel, brand_key, brand, 2 AS source_priority FROM sales_margin
  )
  GROUP BY period, month, channel, brand_key
)
SELECT
  comparison_keys.period,
  comparison_keys.month,
  CONCAT('Q', CAST(DIV(comparison_keys.month - 1, 3) + 1 AS STRING)) AS quarter,
  comparison_keys.channel,
  comparison_keys.brand,
  CASE
    WHEN COALESCE(sales_margin.sales_margin_present, FALSE) THEN sales_margin.sales_margin
    WHEN COALESCE(forecast.forecast_present, FALSE) AND ABS(forecast.forecast) <= 0.0000001 THEN 0
  END AS sales_margin,
  CASE
    WHEN COALESCE(forecast.forecast_present, FALSE) THEN forecast.forecast
    WHEN COALESCE(sales_margin.sales_margin_present, FALSE) AND ABS(sales_margin.sales_margin) <= 0.0000001 THEN 0
  END AS forecast,
  CASE
    WHEN COALESCE(sales_margin.sales_margin_present, FALSE) AND COALESCE(forecast.forecast_present, FALSE) THEN TRUE
    WHEN NOT COALESCE(sales_margin.sales_margin_present, FALSE)
      AND COALESCE(forecast.forecast_present, FALSE)
      AND ABS(forecast.forecast) <= 0.0000001 THEN TRUE
    WHEN COALESCE(sales_margin.sales_margin_present, FALSE)
      AND NOT COALESCE(forecast.forecast_present, FALSE)
      AND ABS(sales_margin.sales_margin) <= 0.0000001 THEN TRUE
    ELSE FALSE
  END AS comparison_complete,
  ${tableLastModifiedExpression(salesMarginTable)} AS sales_margin_refreshed_at,
  ${tableLastModifiedExpression(forecastTable)} AS forecast_refreshed_at
FROM comparison_keys
LEFT JOIN sales_margin USING (period, month, channel, brand_key)
LEFT JOIN forecast USING (period, month, channel, brand_key)
ORDER BY period, brand, channel, month`;

export async function GET(request: NextRequest) {
  try {
    await requireMenuAuth(request, "data-sources");
  } catch (error) {
    return errorResponse(error, "sales-reconciliation.auth");
  }

  try {
    const salesMarginTable = validatedTablePath(process.env.BIGQUERY_SALES_MARGIN_TABLE || defaultSalesMarginTable);
    const forecastTable = validatedTablePath(process.env.BIGQUERY_PROFITABILITY_FORECAST_TABLE || defaultForecastTable);
    const toleranceMm = reconciliationToleranceMm();
    const key = `${salesMarginTable}:${forecastTable}:${toleranceMm}`;
    const force = request.nextUrl.searchParams.get("force") === "1";
    if (!force && cache?.key === key && cache.expiresAt > Date.now()) return json(cache.payload);

    const result = await runQuery<BigQueryRowsPayload>(salesReconciliationQuery(salesMarginTable, forecastTable), [], { paginate: true });
    const records = rowsAsObjects(result);
    const monthly = records.map((row) => normalizeRow(row, toleranceMm));
    const payload = {
      checkedAt: new Date().toISOString(),
      unit: "MM$",
      toleranceMm,
      sources: {
        salesMargin: salesMarginTable,
        forecast: forecastTable,
        salesMarginRefreshedAt: records[0]?.sales_margin_refreshed_at ?? null,
        forecastRefreshedAt: records[0]?.forecast_refreshed_at ?? null,
      },
      dimensions: {
        periods: [...new Set(monthly.map((row) => row.period))],
        channels: [...new Set(monthly.map((row) => row.channel))],
        brands: [...new Set(monthly.map((row) => row.brand))].sort((left, right) => left.localeCompare(right, "es")),
      },
      monthly,
    };
    cache = { key, expiresAt: Date.now() + cacheDurationMs, payload };
    return json(payload);
  } catch (error) {
    return errorResponse(error, "sales-reconciliation.query");
  }
}
