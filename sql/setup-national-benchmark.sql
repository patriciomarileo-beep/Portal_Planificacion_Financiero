-- Crea la tabla nativa de Benchmark Nacional y el procedimiento que la refresca
-- desde la tabla externa conectada a la hoja BD.
-- Ejecutar en la ubicacion del dataset: us-east4.

CREATE TABLE IF NOT EXISTS
  `forus-analitica-test-datalake.silver.ft_cl_planificacion_TB_BENCHMARK_NACIONAL`
(
  EMPRESA_ORIGEN STRING,
  EMPRESA_CANONICA STRING,
  PERIODO_ORIGEN STRING,
  TIPO_PERIODO STRING,
  FECHA_INICIO DATE,
  FECHA_FIN DATE,
  METRICA_ORIGEN STRING,
  UNIDAD STRING,
  VALOR FLOAT64,
  VALOR_PP FLOAT64,
  PAIS_ORIGEN STRING,
  PAIS STRING,
  ALCANCE STRING,
  TITULO_HOJA_ORIGEN STRING,
  VALOR_PERIODO_ANT FLOAT64,
  VALOR_PERIODO_ACT FLOAT64,
  VAR_ABS_AA FLOAT64,
  VAR_PCT_AA_BD FLOAT64,
  INGRESOS_PERIODO FLOAT64,
  SYNCED_AT TIMESTAMP NOT NULL
)
PARTITION BY FECHA_INICIO
CLUSTER BY PAIS, ALCANCE, METRICA_ORIGEN
OPTIONS (
  description = 'Benchmark Nacional homologado desde la hoja BD de Google Sheets.'
);

CREATE OR REPLACE PROCEDURE
  `forus-analitica-test-datalake.silver.sp_refresh_benchmark_nacional`()
BEGIN
  DECLARE v_previous_rows INT64 DEFAULT 0;
  DECLARE v_source_rows INT64 DEFAULT 0;
  DECLARE v_invalid_rows INT64 DEFAULT 0;
  DECLARE v_synced_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP();

  SET v_previous_rows = (
    SELECT COUNT(*)
    FROM `forus-analitica-test-datalake.silver.ft_cl_planificacion_TB_BENCHMARK_NACIONAL`
  );

  -- Se materializa una sola lectura de la externa para validar y publicar
  -- exactamente el mismo conjunto. Se ignoran filas completamente vacias.
  CREATE TEMP TABLE source_snapshot AS
  WITH cleaned AS (
    SELECT
      NULLIF(TRIM(REPLACE(CAST(EMPRESA AS STRING), CHR(160), ' ')), '') AS EMPRESA_ORIGEN,
      NULLIF(TRIM(CAST(PERIODO_ORIGEN AS STRING)), '') AS PERIODO_ORIGEN,
      NULLIF(TRIM(CAST(TIPO_PERIODO AS STRING)), '') AS TIPO_PERIODO,
      SAFE_CAST(FECHA_INICIO AS DATE) AS FECHA_INICIO,
      SAFE_CAST(FECHA_FIN AS DATE) AS FECHA_FIN,
      NULLIF(TRIM(CAST(METRICA_ORIGEN AS STRING)), '') AS METRICA_ORIGEN,
      NULLIF(TRIM(CAST(UNIDAD AS STRING)), '') AS UNIDAD,
      SAFE_CAST(VALOR AS FLOAT64) AS VALOR,
      SAFE_CAST(VALOR_PP AS FLOAT64) AS VALOR_PP,
      NULLIF(TRIM(CAST(PAIS AS STRING)), '') AS PAIS_ORIGEN,
      NULLIF(TRIM(CAST(TITULO_HOJA_ORIGEN AS STRING)), '') AS TITULO_HOJA_ORIGEN,
      SAFE_CAST(VALOR_PERIODO_ANT AS FLOAT64) AS VALOR_PERIODO_ANT,
      SAFE_CAST(VALOR_PERIODO_ACT AS FLOAT64) AS VALOR_PERIODO_ACT,
      SAFE_CAST(VAR_ABS_AA AS FLOAT64) AS VAR_ABS_AA,
      SAFE_CAST(VAR_PCT_AA_BD AS FLOAT64) AS VAR_PCT_AA_BD,
      SAFE_CAST(INGRESOS_PERIODO AS FLOAT64) AS INGRESOS_PERIODO
    FROM
      `forus-analitica-test-datalake.silver.ft_cl_planificacion_TB_EXT_BENCHMARK_NACIONAL`
    WHERE COALESCE(
      NULLIF(TRIM(CAST(EMPRESA AS STRING)), ''),
      NULLIF(TRIM(CAST(PERIODO_ORIGEN AS STRING)), ''),
      NULLIF(TRIM(CAST(TIPO_PERIODO AS STRING)), ''),
      NULLIF(TRIM(CAST(FECHA_INICIO AS STRING)), ''),
      NULLIF(TRIM(CAST(FECHA_FIN AS STRING)), ''),
      NULLIF(TRIM(CAST(METRICA_ORIGEN AS STRING)), ''),
      NULLIF(TRIM(CAST(UNIDAD AS STRING)), ''),
      NULLIF(TRIM(CAST(VALOR AS STRING)), ''),
      NULLIF(TRIM(CAST(VALOR_PP AS STRING)), ''),
      NULLIF(TRIM(CAST(PAIS AS STRING)), ''),
      NULLIF(TRIM(CAST(TITULO_HOJA_ORIGEN AS STRING)), ''),
      NULLIF(TRIM(CAST(VALOR_PERIODO_ANT AS STRING)), ''),
      NULLIF(TRIM(CAST(VALOR_PERIODO_ACT AS STRING)), ''),
      NULLIF(TRIM(CAST(VAR_ABS_AA AS STRING)), ''),
      NULLIF(TRIM(CAST(VAR_PCT_AA_BD AS STRING)), ''),
      NULLIF(TRIM(CAST(INGRESOS_PERIODO AS STRING)), '')
    ) IS NOT NULL
  ),
  normalized AS (
    SELECT
      *,
      UPPER(REGEXP_REPLACE(TRIM(REPLACE(EMPRESA_ORIGEN, CHR(160), ' ')), r'\s+', ' ')) AS empresa_key,
      UPPER(REGEXP_REPLACE(TRIM(PAIS_ORIGEN), r'\s+', ' ')) AS pais_key,
      UPPER(REGEXP_REPLACE(TRIM(TITULO_HOJA_ORIGEN), r'\s+', ' ')) AS titulo_key
    FROM cleaned
  )
  SELECT
    EMPRESA_ORIGEN,
    CASE
      WHEN empresa_key IN ('ABC', 'ABC SA') THEN 'ABC SA'
      ELSE REGEXP_REPLACE(TRIM(REPLACE(EMPRESA_ORIGEN, CHR(160), ' ')), r'\s+', ' ')
    END AS EMPRESA_CANONICA,
    PERIODO_ORIGEN,
    TIPO_PERIODO,
    FECHA_INICIO,
    FECHA_FIN,
    METRICA_ORIGEN,
    UNIDAD,
    VALOR,
    VALOR_PP,
    PAIS_ORIGEN,
    CASE pais_key
      WHEN 'CHILE' THEN 'Chile'
      WHEN 'PERU' THEN 'Perú'
      WHEN 'PERÚ' THEN 'Perú'
      WHEN 'COLOMBIA' THEN 'Colombia'
      WHEN 'URUGUAY' THEN 'Uruguay'
      WHEN 'CONSOLIDADO' THEN 'Consolidado'
      ELSE pais_key
    END AS PAIS,
    CASE
      WHEN pais_key IN ('CHILE', 'PERU', 'PERÚ', 'COLOMBIA', 'URUGUAY') THEN 'RETAIL_PAIS'
      WHEN pais_key = 'CONSOLIDADO' AND STARTS_WITH(titulo_key, 'TOTAL EMPRESA') THEN 'TOTAL_EMPRESA'
      WHEN pais_key = 'CONSOLIDADO' AND STARTS_WITH(titulo_key, 'TOTAL RETAIL') THEN 'TOTAL_RETAIL'
      ELSE 'REVISAR'
    END AS ALCANCE,
    TITULO_HOJA_ORIGEN,
    VALOR_PERIODO_ANT,
    VALOR_PERIODO_ACT,
    VAR_ABS_AA,
    VAR_PCT_AA_BD,
    INGRESOS_PERIODO
  FROM normalized;

  SET v_source_rows = (SELECT COUNT(*) FROM source_snapshot);

  SET v_invalid_rows = (
    SELECT COUNTIF(
      EMPRESA_ORIGEN IS NULL OR
      PERIODO_ORIGEN IS NULL OR
      TIPO_PERIODO IS NULL OR
      FECHA_INICIO IS NULL OR
      FECHA_FIN IS NULL OR
      FECHA_FIN < FECHA_INICIO OR
      METRICA_ORIGEN IS NULL OR
      PAIS_ORIGEN IS NULL OR
      ALCANCE = 'REVISAR' OR
      VALOR IS NULL OR IS_NAN(VALOR) OR IS_INF(VALOR)
    )
    FROM source_snapshot
  );

  IF v_source_rows = 0 THEN
    RAISE USING MESSAGE = 'La tabla externa no contiene filas con datos; se conserva la tabla nativa actual.';
  END IF;

  IF v_invalid_rows > 0 THEN
    RAISE USING MESSAGE = FORMAT(
      'Se encontraron %d filas invalidas; se conserva la tabla nativa actual.',
      v_invalid_rows
    );
  END IF;

  -- Proteccion contra una fuente incompleta que pudiera borrar datos vigentes.
  IF v_previous_rows > 0 AND v_source_rows < CAST(FLOOR(v_previous_rows * 0.8) AS INT64) THEN
    RAISE USING MESSAGE = FORMAT(
      'La fuente disminuyo de %d a %d filas (mas de 20%%); se conserva la tabla nativa actual.',
      v_previous_rows,
      v_source_rows
    );
  END IF;

  -- Reemplazo atomico: si la insercion falla, la transaccion revierte el DELETE.
  BEGIN
    BEGIN TRANSACTION;

    DELETE FROM
      `forus-analitica-test-datalake.silver.ft_cl_planificacion_TB_BENCHMARK_NACIONAL`
    WHERE TRUE;

    INSERT INTO
      `forus-analitica-test-datalake.silver.ft_cl_planificacion_TB_BENCHMARK_NACIONAL`
    (
      EMPRESA_ORIGEN,
      EMPRESA_CANONICA,
      PERIODO_ORIGEN,
      TIPO_PERIODO,
      FECHA_INICIO,
      FECHA_FIN,
      METRICA_ORIGEN,
      UNIDAD,
      VALOR,
      VALOR_PP,
      PAIS_ORIGEN,
      PAIS,
      ALCANCE,
      TITULO_HOJA_ORIGEN,
      VALOR_PERIODO_ANT,
      VALOR_PERIODO_ACT,
      VAR_ABS_AA,
      VAR_PCT_AA_BD,
      INGRESOS_PERIODO,
      SYNCED_AT
    )
    SELECT
      EMPRESA_ORIGEN,
      EMPRESA_CANONICA,
      PERIODO_ORIGEN,
      TIPO_PERIODO,
      FECHA_INICIO,
      FECHA_FIN,
      METRICA_ORIGEN,
      UNIDAD,
      VALOR,
      VALOR_PP,
      PAIS_ORIGEN,
      PAIS,
      ALCANCE,
      TITULO_HOJA_ORIGEN,
      VALOR_PERIODO_ANT,
      VALOR_PERIODO_ACT,
      VAR_ABS_AA,
      VAR_PCT_AA_BD,
      INGRESOS_PERIODO,
      v_synced_at
    FROM source_snapshot;

    COMMIT TRANSACTION;
  EXCEPTION WHEN ERROR THEN
    ROLLBACK TRANSACTION;
    RAISE;
  END;
END;

-- Ejecucion manual de prueba despues de crear la tabla y el procedimiento:
-- CALL `forus-analitica-test-datalake.silver.sp_refresh_benchmark_nacional`();
