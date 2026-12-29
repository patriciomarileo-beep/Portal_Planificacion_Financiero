export const budgetSourceTable =
  "forus-analitica-test-datalake.silver.ft_cl_planificacion_TB_CONSOLIDADA_TOOLBOX_CL";

export const budgetQuery = `
WITH fuentes AS (
  SELECT
    CASE
      WHEN ORIGEN_DATO = 'REAL'
        AND ANO_2 = '2024'
        THEN '2024'

      WHEN ORIGEN_DATO = 'REAL'
        AND ANO_2 = '2025'
        THEN '2025'

      WHEN ORIGEN_DATO = 'PRESUPUESTO'
        AND ANO_2 = '2026P'
        THEN '2026_P'

      WHEN ORIGEN_DATO = 'REAL'
        AND ANO_2 = '2026E'
        AND MES BETWEEN 1 AND 11
        THEN '2026'

      WHEN ORIGEN_DATO = 'FORECAST'
        AND ANO_2 = '2026FR'
        AND MES = 12
        THEN '2026'
    END AS periodo,

    ORIGEN_DATO AS origen,
    MES AS mes,

    COALESCE(
      NULLIF(UPPER(TRIM(MARCA)), ''),
      'SIN MARCA'
    ) AS marca,

    UPPER(TRIM(NEGOCIO_DETALLE)) AS negocio,

    UPPER(TRIM(
      COALESCE(
        NULLIF(TRIM(CADENA_2), ''),
        NULLIF(TRIM(CADENA), ''),
        'SIN CADENA'
      )
    )) AS cadena,

    COALESCE(
      NULLIF(UPPER(TRIM(CLASE)), ''),
      'SIN CLASE'
    ) AS clase,

    COALESCE(VENTA_NETA, 0) AS venta_neta,
    COALESCE(VENTA_COSTO, 0) AS venta_costo,
    COALESCE(ROYALTY, 0) AS royalty,
    COALESCE(MARGEN_CONTABILIDAD, 0)
      AS margen_contabilidad,

    FECHA_EJECUCION AS fecha_ejecucion

  FROM \`${budgetSourceTable}\`

  WHERE MES BETWEEN 1 AND 12

    AND (
      (ORIGEN_DATO = 'REAL'
        AND ANO_2 IN ('2024', '2025'))

      OR (ORIGEN_DATO = 'PRESUPUESTO'
        AND ANO_2 = '2026P')

      OR (ORIGEN_DATO = 'REAL'
        AND ANO_2 = '2026E'
        AND MES BETWEEN 1 AND 11)

      OR (ORIGEN_DATO = 'FORECAST'
        AND ANO_2 = '2026FR'
        AND MES = 12)
    )

    AND UPPER(TRIM(NEGOCIO_DETALLE)) IN (
      'BRICK & LIFE',
      'ECOMMERCE',
      'MARKETPLACE',
      'WHOLESALE'
    )
)

SELECT
  periodo,
  origen,
  mes,
  marca,
  negocio,
  cadena,
  clase,

  SUM(venta_neta) AS venta_neta,
  SUM(venta_costo) AS venta_costo,
  SUM(royalty) AS royalty,

  SUM(margen_contabilidad - royalty)
    AS margen_comercial,

  SUM(margen_contabilidad)
    AS margen_contabilidad,

  CAST(MAX(fecha_ejecucion) AS STRING)
    AS fecha_ejecucion

FROM fuentes

WHERE periodo IS NOT NULL

GROUP BY
  periodo,
  origen,
  mes,
  marca,
  negocio,
  cadena,
  clase

ORDER BY
  marca,
  negocio,
  cadena,
  clase,
  periodo,
  mes
`;