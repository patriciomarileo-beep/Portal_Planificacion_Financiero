import { tableLastModifiedExpression } from "../_shared/bigquery";

export const profitabilityForecastQuery = (sourceTable: string) => `SELECT
  CAST(ANO_2 AS STRING) AS year,
  TRIM(CAST(QUARTER AS STRING)) AS quarter,
  CAST(MES AS INT64) AS month,
  TRIM(CAST(NEGOCIO_DETALLE AS STRING)) AS channel,
  TRIM(CAST(MARCA AS STRING)) AS brand,
  CAST(VENTA_NETA AS FLOAT64) AS sales,
  CAST(MARGEN AS FLOAT64) AS margin,
  CAST(COSTO_OPERACIONAL AS FLOAT64) AS operating_cost,
  CAST(ROP AS FLOAT64) AS operating_result,
  CAST(UTILIDAD_NETA AS FLOAT64) AS utility,
  ${tableLastModifiedExpression(sourceTable)} AS refreshed_at
FROM \`${sourceTable}\`
WHERE CAST(ANO_2 AS STRING) IN ('2025', '2026E', '2026P', '2027P')
  AND TRIM(CAST(NEGOCIO_DETALLE AS STRING)) IN ('Brick&Life', 'Ecommerce', 'Marketplace', 'Wholesale', 'Consolidado')
ORDER BY year, month, channel, brand`;
