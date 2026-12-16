-- Crea la tabla fisica y el procedimiento que publica los datos de paises
-- desde ft_cl_planificacion_TB_EXT_FORECAST_PAISES.
--
-- La tabla externa contiene datos en miles de USD ya calculados en las hojas
-- CONS, CH, PE, UR y COL. La validacion compara Consolidado contra los cuatro
-- paises antes de reemplazar la tabla fisica.

CREATE TABLE IF NOT EXISTS
  `forus-analitica-test-datalake.silver.ft_cl_planificacion_TB_FORECAST_PAISES`
(
  HOJA_ORIGEN STRING NOT NULL,
  PAIS STRING NOT NULL,
  PERIODO STRING NOT NULL,
  PERIODO_ORIGEN STRING,
  CUENTA STRING NOT NULL,
  VALOR_MILES_USD FLOAT64 NOT NULL,
  PORCENTAJE_VENTA FLOAT64 NOT NULL,
  SYNCED_AT TIMESTAMP NOT NULL
)
CLUSTER BY PAIS, PERIODO, CUENTA
OPTIONS (
  description = 'Forecast financiero por pais en miles de USD, publicado desde la tabla externa de Google Sheets.'
);

CREATE OR REPLACE PROCEDURE
  `forus-analitica-test-datalake.silver.sp_refresh_forecast_paises`()
BEGIN
  DECLARE v_previous_rows INT64 DEFAULT 0;
  DECLARE v_source_rows INT64 DEFAULT 0;
  DECLARE v_duplicate_rows INT64 DEFAULT 0;
  DECLARE v_invalid_dimension_rows INT64 DEFAULT 0;
  DECLARE v_invalid_period_rows INT64 DEFAULT 0;
  DECLARE v_invalid_measure_rows INT64 DEFAULT 0;
  DECLARE v_invalid_reconciliation_rows INT64 DEFAULT 0;
  DECLARE v_reconciliation_groups INT64 DEFAULT 0;
  DECLARE v_tolerance FLOAT64 DEFAULT 0.01;
  DECLARE v_synced_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP();
  DECLARE v_validation_message STRING DEFAULT '';

  SET v_previous_rows = (
    SELECT COUNT(*)
    FROM `forus-analitica-test-datalake.silver.ft_cl_planificacion_TB_FORECAST_PAISES`
  );

  -- Se excluyen las filas completamente vacias que devuelve el rango abierto
  -- de Google Sheets. Las filas parciales permanecen para que la validacion
  -- las rechace antes de publicar.
  CREATE TEMP TABLE source_snapshot AS
  SELECT
    TRIM(CAST(HOJA_ORIGEN AS STRING)) AS HOJA_ORIGEN,
    TRIM(CAST(PAIS AS STRING)) AS PAIS,
    TRIM(CAST(PERIODO AS STRING)) AS PERIODO,
    NULLIF(TRIM(CAST(PERIODO_ORIGEN AS STRING)), '') AS PERIODO_ORIGEN,
    TRIM(CAST(CUENTA AS STRING)) AS CUENTA,
    SAFE_CAST(VALOR_MILES_USD AS FLOAT64) AS VALOR_MILES_USD,
    SAFE_CAST(PORCENTAJE_VENTA AS FLOAT64) AS PORCENTAJE_VENTA
  FROM
    `forus-analitica-test-datalake.silver.ft_cl_planificacion_TB_EXT_FORECAST_PAISES`
  WHERE COALESCE(
    NULLIF(TRIM(CAST(HOJA_ORIGEN AS STRING)), ''),
    NULLIF(TRIM(CAST(PAIS AS STRING)), ''),
    NULLIF(TRIM(CAST(PERIODO AS STRING)), ''),
    NULLIF(TRIM(CAST(PERIODO_ORIGEN AS STRING)), ''),
    NULLIF(TRIM(CAST(CUENTA AS STRING)), ''),
    NULLIF(TRIM(CAST(VALOR_MILES_USD AS STRING)), ''),
    NULLIF(TRIM(CAST(PORCENTAJE_VENTA AS STRING)), '')
  ) IS NOT NULL;

  SET v_source_rows = (SELECT COUNT(*) FROM source_snapshot);

  SET v_duplicate_rows = (
    SELECT COALESCE(SUM(key_rows - 1), 0)
    FROM (
      SELECT COUNT(*) AS key_rows
      FROM source_snapshot
      GROUP BY HOJA_ORIGEN, PAIS, PERIODO, CUENTA
      HAVING COUNT(*) > 1
    )
  );

  SET v_invalid_dimension_rows = (
    SELECT COUNTIF(
      HOJA_ORIGEN IS NULL OR HOJA_ORIGEN = '' OR
      PAIS IS NULL OR PAIS = '' OR
      PERIODO IS NULL OR PERIODO = '' OR
      CUENTA IS NULL OR CUENTA = '' OR
      NOT (
        (HOJA_ORIGEN = 'CONS' AND PAIS = 'CONSOLIDADO') OR
        (HOJA_ORIGEN = 'CH' AND PAIS = 'CHILE') OR
        (HOJA_ORIGEN = 'PE' AND PAIS = 'PERU') OR
        (HOJA_ORIGEN = 'UR' AND PAIS = 'URUGUAY') OR
        (HOJA_ORIGEN = 'COL' AND PAIS = 'COLOMBIA')
      ) OR
      CUENTA NOT IN ('Ventas', 'Margen', 'GAV', 'ROP', 'Utilidad Neta', 'EBITDA')
    )
    FROM source_snapshot
  );

  SET v_invalid_period_rows = (
    SELECT COUNTIF(
      PERIODO NOT IN (
        '2024', '2025P', '2025', '2026P', '2026E', '2027P', '2028', '2029'
      )
    )
    FROM source_snapshot
  );

  SET v_invalid_measure_rows = (
    SELECT COUNTIF(
      VALOR_MILES_USD IS NULL OR
      IS_NAN(VALOR_MILES_USD) OR IS_INF(VALOR_MILES_USD) OR
      PORCENTAJE_VENTA IS NULL OR
      IS_NAN(PORCENTAJE_VENTA) OR IS_INF(PORCENTAJE_VENTA)
    )
    FROM source_snapshot
  );

  -- Cada combinacion periodo/cuenta debe tener un consolidado y cuatro
  -- paises; el valor consolidado debe coincidir con la suma de los paises.
  SET v_invalid_reconciliation_rows = (
    WITH grouped AS (
      SELECT
        PERIODO,
        CUENTA,
        COUNTIF(PAIS = 'CONSOLIDADO') AS consolidated_rows,
        COUNTIF(PAIS IN ('CHILE', 'PERU', 'URUGUAY', 'COLOMBIA')) AS country_rows,
        SUM(IF(PAIS = 'CONSOLIDADO', VALOR_MILES_USD, 0)) AS consolidated_value,
        SUM(IF(PAIS != 'CONSOLIDADO', VALOR_MILES_USD, 0)) AS countries_value
      FROM source_snapshot
      GROUP BY PERIODO, CUENTA
    )
    SELECT COUNTIF(
      consolidated_rows != 1 OR
      country_rows != 4 OR
      ABS(consolidated_value - countries_value) > v_tolerance
    )
    FROM grouped
  );

  SET v_reconciliation_groups = (
    SELECT COUNT(*)
    FROM (
      SELECT PERIODO, CUENTA
      FROM source_snapshot
      GROUP BY PERIODO, CUENTA
    )
  );

  SET v_validation_message = CONCAT(
    IF(v_source_rows != 240, FORMAT('Se esperaban 240 filas y se recibieron %d. ', v_source_rows), ''),
    IF(v_duplicate_rows > 0, FORMAT('Se detectaron %d filas duplicadas. ', v_duplicate_rows), ''),
    IF(v_invalid_dimension_rows > 0, FORMAT('Se detectaron %d filas con dimensiones invalidas. ', v_invalid_dimension_rows), ''),
    IF(v_invalid_period_rows > 0, FORMAT('Se detectaron %d filas con periodos no permitidos. ', v_invalid_period_rows), ''),
    IF(v_invalid_measure_rows > 0, FORMAT('Se detectaron %d filas con medidas invalidas. ', v_invalid_measure_rows), ''),
    IF(
      v_reconciliation_groups != 48,
      FORMAT('Se esperaban 48 combinaciones periodo/cuenta y se encontraron %d. ', v_reconciliation_groups),
      ''
    ),
    IF(
      v_invalid_reconciliation_rows > 0,
      FORMAT('Se detectaron %d combinaciones donde Consolidado no coincide con la suma de los paises (tolerancia %.2f). ', v_invalid_reconciliation_rows, v_tolerance),
      ''
    ),
    IF(
      v_previous_rows > 0 AND v_source_rows < CAST(FLOOR(v_previous_rows * 0.8) AS INT64),
      FORMAT('La fuente disminuyo de %d a %d filas y excede el limite de seguridad del 20%%. ', v_previous_rows, v_source_rows),
      ''
    )
  );

  IF v_validation_message != '' THEN
    RAISE USING MESSAGE = v_validation_message;
  END IF;

  -- Publica todo el nuevo snapshot en una transaccion; un fallo conserva la
  -- version anterior de la tabla fisica.
  BEGIN
    BEGIN TRANSACTION;

    DELETE FROM
      `forus-analitica-test-datalake.silver.ft_cl_planificacion_TB_FORECAST_PAISES`
    WHERE TRUE;

    INSERT INTO
      `forus-analitica-test-datalake.silver.ft_cl_planificacion_TB_FORECAST_PAISES`
    (
      HOJA_ORIGEN,
      PAIS,
      PERIODO,
      PERIODO_ORIGEN,
      CUENTA,
      VALOR_MILES_USD,
      PORCENTAJE_VENTA,
      SYNCED_AT
    )
    SELECT
      HOJA_ORIGEN,
      PAIS,
      PERIODO,
      PERIODO_ORIGEN,
      CUENTA,
      VALOR_MILES_USD,
      PORCENTAJE_VENTA,
      v_synced_at
    FROM source_snapshot;

    COMMIT TRANSACTION;
  EXCEPTION WHEN ERROR THEN
    ROLLBACK TRANSACTION;
    RAISE;
  END;
END;
