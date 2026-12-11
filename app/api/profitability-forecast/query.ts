export const profitabilityForecastQuery = (sourceTable: string) => `WITH source_rows AS (
  SELECT
    CAST(ANO_2 AS STRING) AS year,
    TRIM(CAST(QUARTER AS STRING)) AS quarter,
    CAST(MES AS INT64) AS month,
    TRIM(CAST(NEGOCIO_DETALLE AS STRING)) AS channel,
    TRIM(CAST(MARCA AS STRING)) AS brand,
    CAST(VENTA_NETA AS FLOAT64) AS sales,
    CAST(MARGEN AS FLOAT64) AS margin,
    CAST(COSTO_OPERACIONAL AS FLOAT64) AS operating_cost,
    CAST(ROP AS FLOAT64) AS operating_result,
    CAST(UTILIDAD_NETA AS FLOAT64) AS utility
  FROM \`${sourceTable}\`
  WHERE CAST(ANO_2 AS STRING) IN ('2025', '2026E', '2026P', '2027P')
    AND TRIM(CAST(NEGOCIO_DETALLE AS STRING)) IN ('Brick&Life', 'Ecommerce', 'Marketplace', 'Wholesale', 'Consolidado')
), forecast_rows AS (
  SELECT *
  FROM source_rows
  WHERE NOT (
    year = '2026P'
    AND UPPER(channel) = 'WHOLESALE'
    AND UPPER(brand) = 'CONSOLIDADO'
  )

  UNION ALL

  SELECT
    year,
    quarter,
    month,
    channel,
    'Consolidado' AS brand,
    SUM(sales) AS sales,
    SUM(margin) AS margin,
    SUM(operating_cost) AS operating_cost,
    SUM(operating_result) AS operating_result,
    SUM(utility) AS utility
  FROM source_rows
  WHERE year = '2026P'
    AND UPPER(channel) = 'WHOLESALE'
    AND UPPER(brand) <> 'CONSOLIDADO'
  GROUP BY year, quarter, month, channel
)
SELECT *
FROM forecast_rows
ORDER BY year, month, channel, brand`;

