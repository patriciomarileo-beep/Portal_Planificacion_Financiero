-- Crea la tabla nativa de Benchmark Internacional y el procedimiento que
-- refresca sus datos desde la tabla externa conectada a BD_Internacional_BQ.
-- Ejecutar en la ubicacion del dataset: us-east4.

CREATE TABLE IF NOT EXISTS
  `forus-analitica-test-datalake.silver.ft_cl_planificacion_TB_BENCHMARK_INTERNACIONAL`
(
  EMPRESA STRING,
  INDICADOR STRING,
  UNIDAD STRING,
  PERIODO STRING,
  VALOR FLOAT64,
  PERIODO_COMPARACION STRING,
  VALOR_COMPARACION FLOAT64,
  VARIACION_PCT FLOAT64,
  SYNCED_AT TIMESTAMP NOT NULL
)
CLUSTER BY PERIODO, INDICADOR, EMPRESA
OPTIONS (
  description = 'Benchmark Internacional normalizado desde BD_Internacional_BQ en Google Sheets.'
);

CREATE OR REPLACE PROCEDURE
  `forus-analitica-test-datalake.silver.sp_refresh_benchmark_internacional`()
BEGIN
  DECLARE v_previous_rows INT64 DEFAULT 0;
  DECLARE v_source_rows INT64 DEFAULT 0;
  DECLARE v_company_count INT64 DEFAULT 0;
  DECLARE v_indicator_count INT64 DEFAULT 0;
  DECLARE v_period_count INT64 DEFAULT 0;
  DECLARE v_expected_rows INT64 DEFAULT 0;
  DECLARE v_invalid_rows INT64 DEFAULT 0;
  DECLARE v_duplicate_keys INT64 DEFAULT 0;
  DECLARE v_incomplete_company_periods INT64 DEFAULT 0;
  DECLARE v_synced_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP();

  SET v_previous_rows = (
    SELECT COUNT(*)
    FROM `forus-analitica-test-datalake.silver.ft_cl_planificacion_TB_BENCHMARK_INTERNACIONAL`
  );

  -- Una sola lectura de la externa para validar y publicar el mismo snapshot.
  -- Las filas completamente vacias se omiten; VALOR puede ser NULL cuando el
  -- indicador no fue publicado o no aplica para esa empresa y periodo.
  CREATE TEMP TABLE source_snapshot AS
  SELECT
    NULLIF(TRIM(REPLACE(CAST(EMPRESA AS STRING), CHR(160), ' ')), '') AS EMPRESA,
    NULLIF(TRIM(CAST(INDICADOR AS STRING)), '') AS INDICADOR,
    NULLIF(TRIM(CAST(UNIDAD AS STRING)), '') AS UNIDAD,
    NULLIF(TRIM(CAST(PERIODO AS STRING)), '') AS PERIODO,
    SAFE_CAST(VALOR AS FLOAT64) AS VALOR,
    NULLIF(TRIM(CAST(PERIODO_COMPARACION AS STRING)), '') AS PERIODO_COMPARACION,
    SAFE_CAST(VALOR_COMPARACION AS FLOAT64) AS VALOR_COMPARACION,
    SAFE_CAST(VARIACION_PCT AS FLOAT64) AS VARIACION_PCT
  FROM
    `forus-analitica-test-datalake.silver.ft_cl_planificacion_TB_EXT_BENCHMARK_INTERNACIONAL`
  WHERE COALESCE(
    NULLIF(TRIM(CAST(EMPRESA AS STRING)), ''),
    NULLIF(TRIM(CAST(INDICADOR AS STRING)), ''),
    NULLIF(TRIM(CAST(UNIDAD AS STRING)), ''),
    NULLIF(TRIM(CAST(PERIODO AS STRING)), ''),
    NULLIF(TRIM(CAST(VALOR AS STRING)), ''),
    NULLIF(TRIM(CAST(PERIODO_COMPARACION AS STRING)), ''),
    NULLIF(TRIM(CAST(VALOR_COMPARACION AS STRING)), ''),
    NULLIF(TRIM(CAST(VARIACION_PCT AS STRING)), '')
  ) IS NOT NULL;

  SET v_source_rows = (SELECT COUNT(*) FROM source_snapshot);
  SET v_company_count = (SELECT COUNT(DISTINCT EMPRESA) FROM source_snapshot);
  SET v_indicator_count = (SELECT COUNT(DISTINCT INDICADOR) FROM source_snapshot);
  SET v_period_count = (SELECT COUNT(DISTINCT PERIODO) FROM source_snapshot);
  SET v_expected_rows = v_company_count * 11 * 3;

  SET v_invalid_rows = (
    SELECT COUNTIF(
      EMPRESA IS NULL OR
      INDICADOR IS NULL OR
      UNIDAD IS NULL OR
      PERIODO IS NULL OR
      PERIODO NOT IN ('2023', '2024', '2025') OR
      (PERIODO = '2025' AND PERIODO_COMPARACION IS DISTINCT FROM '2024') OR
      (PERIODO = '2024' AND PERIODO_COMPARACION IS DISTINCT FROM '2023') OR
      (PERIODO = '2023' AND PERIODO_COMPARACION IS NOT NULL) OR
      (VALOR IS NOT NULL AND (IS_NAN(VALOR) OR IS_INF(VALOR))) OR
      (VALOR_COMPARACION IS NOT NULL AND (IS_NAN(VALOR_COMPARACION) OR IS_INF(VALOR_COMPARACION))) OR
      (VARIACION_PCT IS NOT NULL AND (IS_NAN(VARIACION_PCT) OR IS_INF(VARIACION_PCT)))
    )
    FROM source_snapshot
  );

  SET v_duplicate_keys = (
    SELECT COUNT(*)
    FROM (
      SELECT EMPRESA, INDICADOR, PERIODO
      FROM source_snapshot
      GROUP BY EMPRESA, INDICADOR, PERIODO
      HAVING COUNT(*) > 1
    )
  );

  -- Cada empresa debe tener los 11 indicadores en cada uno de los tres años.
  SET v_incomplete_company_periods = (
    SELECT COUNTIF(indicator_count != 11)
    FROM (
      SELECT EMPRESA, PERIODO, COUNT(DISTINCT INDICADOR) AS indicator_count
      FROM source_snapshot
      GROUP BY EMPRESA, PERIODO
    )
  );

  IF v_source_rows = 0 THEN
    RAISE USING MESSAGE = 'La tabla externa no contiene registros; se conserva la tabla nativa actual.';
  END IF;

  IF v_company_count = 0 OR v_indicator_count != 11 OR v_period_count != 3 THEN
    RAISE USING MESSAGE = FORMAT(
      'Estructura inesperada: %d empresas, %d indicadores y %d periodos. Se conserva la tabla nativa actual.',
      v_company_count,
      v_indicator_count,
      v_period_count
    );
  END IF;

  IF v_invalid_rows > 0 OR v_duplicate_keys > 0 OR
     v_incomplete_company_periods > 0 OR v_source_rows != v_expected_rows THEN
    RAISE USING MESSAGE = FORMAT(
      'Validacion fallida: %d filas invalidas, %d claves duplicadas, %d combinaciones empresa-periodo incompletas; filas recibidas %d, esperadas %d. Se conserva la tabla nativa actual.',
      v_invalid_rows,
      v_duplicate_keys,
      v_incomplete_company_periods,
      v_source_rows,
      v_expected_rows
    );
  END IF;

  -- Evita publicar un snapshot sospechosamente incompleto respecto de la
  -- ultima carga valida. El umbral permite cambios menores en el universo.
  IF v_previous_rows > 0 AND v_source_rows < CAST(FLOOR(v_previous_rows * 0.8) AS INT64) THEN
    RAISE USING MESSAGE = FORMAT(
      'La fuente disminuyo de %d a %d filas (mas de 20%%); se conserva la tabla nativa actual.',
      v_previous_rows,
      v_source_rows
    );
  END IF;

  -- Publicacion atomica: ante un fallo, se revierte el borrado y se conserva
  -- la version nativa anterior.
  BEGIN
    BEGIN TRANSACTION;

    DELETE FROM
      `forus-analitica-test-datalake.silver.ft_cl_planificacion_TB_BENCHMARK_INTERNACIONAL`
    WHERE TRUE;

    INSERT INTO
      `forus-analitica-test-datalake.silver.ft_cl_planificacion_TB_BENCHMARK_INTERNACIONAL`
    (
      EMPRESA,
      INDICADOR,
      UNIDAD,
      PERIODO,
      VALOR,
      PERIODO_COMPARACION,
      VALOR_COMPARACION,
      VARIACION_PCT,
      SYNCED_AT
    )
    SELECT
      EMPRESA,
      INDICADOR,
      UNIDAD,
      PERIODO,
      VALOR,
      PERIODO_COMPARACION,
      VALOR_COMPARACION,
      VARIACION_PCT,
      v_synced_at
    FROM source_snapshot;

    COMMIT TRANSACTION;
  EXCEPTION WHEN ERROR THEN
    ROLLBACK TRANSACTION;
    RAISE;
  END;
END;

-- Ejecutar manualmente despues de crear la tabla y el procedimiento:
-- CALL `forus-analitica-test-datalake.silver.sp_refresh_benchmark_internacional`();
