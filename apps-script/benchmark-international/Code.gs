/**
 * Convierte los 11 bloques de la pestana BD_Internacional en una tabla plana
 * lista para conectar como tabla externa de BigQuery.
 *
 * Integrar como archivo adicional en el proyecto Apps Script vinculado al
 * libro BENCHMARK Nacional TOTAL 2026 (BD). No declara onOpen() para no
 * reemplazar el menu del proceso existente.
 */

const BENCHMARK_INTERNACIONAL_CONFIG = {
  spreadsheetId: "1ATMcCrFAqa16ytnqu1IZgTHLkNdca5DAc8Q0mGd2jZA",
  sourceSheetName: "BD_Internacional",
  targetSheetName: "BD_Internacional_BQ",
  metricRow: 4,
  headerRow: 5,
  firstDataRow: 6,
  expectedMetricBlocks: 11,
  periods: ["2025", "2024", "2023"],
  outputHeaders: [
    "EMPRESA",
    "INDICADOR",
    "UNIDAD",
    "PERIODO",
    "VALOR",
    "PERIODO_COMPARACION",
    "VALOR_COMPARACION",
    "VARIACION_PCT",
  ],
};

/**
 * Lee los bloques de BD_Internacional y reemplaza el contenido de
 * BD_Internacional_BQ con una fila por empresa, indicador y periodo.
 *
 * La pestana fuente solo se lee. La pestana de salida se actualiza unicamente
 * despues de validar bloques, encabezados y valores.
 */
function poblarBenchmarkInternacionalBQ() {
  const config = BENCHMARK_INTERNACIONAL_CONFIG;
  const spreadsheet = SpreadsheetApp.openById(config.spreadsheetId);

  const source = spreadsheet.getSheetByName(config.sourceSheetName);
  if (!source) {
    throw new Error(`No se encontro la pestana fuente '${config.sourceSheetName}'.`);
  }

  const lastRow = source.getLastRow();
  const lastColumn = source.getLastColumn();
  if (lastRow < config.firstDataRow || lastColumn < 1) {
    throw new Error("La pestana fuente no contiene filas de datos para procesar.");
  }

  // Lee titulos, encabezados y datos en una sola operacion.
  const sourceValues = source
    .getRange(config.metricRow, 1, lastRow - config.metricRow + 1, lastColumn)
    .getValues();
  const metricTitles = sourceValues[0];
  const headers = sourceValues[config.headerRow - config.metricRow];
  const dataRows = sourceValues.slice(config.firstDataRow - config.metricRow);

  const blocks = findMetricBlocks_(metricTitles, headers, lastColumn, config);
  if (blocks.length !== config.expectedMetricBlocks) {
    throw new Error(
      `Se esperaban ${config.expectedMetricBlocks} bloques de indicadores y se detectaron ${blocks.length}. ` +
      "No se modifico la pestana de salida."
    );
  }

  const outputRows = [];
  const invalidCells = [];
  const sourceErrorCells = [];

  dataRows.forEach((row, rowOffset) => {
    blocks.forEach((block) => {
      const company = benchmarkInternacionalCleanText_(row[block.companyColumn]);
      if (!company || benchmarkInternacionalNormalizeHeader_(company) === "EMPRESA") return;

      config.periods.forEach((period) => {
        const valueColumn = block.periodColumns[period];
        const currentValue = benchmarkInternacionalParseMetricValue_(row[valueColumn], block.unit);
        if (currentValue.sourceError) {
          sourceErrorCells.push(benchmarkInternacionalCellAddress_(valueColumn + 1, config.firstDataRow + rowOffset));
        }
        if (currentValue.invalid) {
          invalidCells.push(benchmarkInternacionalCellAddress_(valueColumn + 1, config.firstDataRow + rowOffset));
          return;
        }

        const previousPeriod = period === "2025" ? "2024" : period === "2024" ? "2023" : "";
        const comparisonColumn = period === "2025" ? block.variationColumns["25/24"] :
          period === "2024" ? block.variationColumns["24/23"] : null;
        const previousValue = previousPeriod
          ? benchmarkInternacionalParseMetricValue_(row[block.periodColumns[previousPeriod]], block.unit)
          : { value: null, invalid: false };
        const variation = comparisonColumn === null
          ? { value: null, invalid: false }
          : benchmarkInternacionalParseMetricValue_(row[comparisonColumn], "PORCENTAJE");

        if (previousValue.sourceError) {
          sourceErrorCells.push(benchmarkInternacionalCellAddress_(
            block.periodColumns[previousPeriod] + 1,
            config.firstDataRow + rowOffset
          ));
        }
        if (variation.sourceError) {
          sourceErrorCells.push(benchmarkInternacionalCellAddress_(
            comparisonColumn + 1,
            config.firstDataRow + rowOffset
          ));
        }

        if (previousValue.invalid || variation.invalid) {
          invalidCells.push(benchmarkInternacionalCellAddress_(
            previousValue.invalid ? block.periodColumns[previousPeriod] + 1 : comparisonColumn + 1,
            config.firstDataRow + rowOffset
          ));
          return;
        }

        outputRows.push([
          company,
          block.metric,
          block.unit,
          period,
          currentValue.value,
          previousPeriod,
          previousValue.value,
          variation.value,
        ]);
      });
    });
  });

  const uniqueInvalidCells = [...new Set(invalidCells)];
  if (uniqueInvalidCells.length) {
    throw new Error(
      `Hay valores no numericos en la fuente (${uniqueInvalidCells.slice(0, 20).join(", ")}` +
      `${uniqueInvalidCells.length > 20 ? ` y ${uniqueInvalidCells.length - 20} mas` : ""}). ` +
      "No se modifico la pestana de salida."
    );
  }
  if (!outputRows.length) {
    throw new Error("No se generaron registros; se conservo la pestana de salida actual.");
  }

  let target = spreadsheet.getSheetByName(config.targetSheetName);
  if (!target) target = spreadsheet.insertSheet(config.targetSheetName);

  // La salida se actualiza en bloque para evitar escrituras parciales.
  const oldFilter = target.getFilter();
  if (oldFilter) oldFilter.remove();
  target.clearContents();
  const values = [config.outputHeaders, ...outputRows];
  target.getRange(1, 1, values.length, config.outputHeaders.length).setValues(values);
  target.setFrozenRows(1);
  target.getRange(1, 1, 1, config.outputHeaders.length).setFontWeight("bold");
  target.getRange(1, 1, values.length, config.outputHeaders.length).createFilter();
  target.autoResizeColumns(1, config.outputHeaders.length);
  SpreadsheetApp.flush();

  const summary = {
    ok: true,
    source: config.sourceSheetName,
    destination: config.targetSheetName,
    metricBlocks: blocks.length,
    indicators: blocks.map((block) => block.metric),
    records: outputRows.length,
    companies: new Set(outputRows.map((row) => row[0])).size,
    periods: config.periods,
    sourceErrorValuesStoredAsNull: new Set(sourceErrorCells).size,
    sourceErrorCells: [...new Set(sourceErrorCells)].slice(0, 30),
  };
  console.log(JSON.stringify(summary));
  return summary;
}

/** Instala un activador diario; se ejecuta una vez desde el editor. */
function instalarTriggerBenchmarkInternacionalBQ() {
  const handler = "poblarBenchmarkInternacionalBQ";
  ScriptApp.getProjectTriggers()
    .filter((trigger) => trigger.getHandlerFunction() === handler)
    .forEach((trigger) => ScriptApp.deleteTrigger(trigger));

  ScriptApp.newTrigger(handler)
    .timeBased()
    .everyDays(1)
    .atHour(6)
    .inTimezone("America/Santiago")
    .create();

  const result = {
    ok: true,
    handler,
    frequency: "daily",
    hour: 6,
    timeZone: "America/Santiago",
  };
  console.log(JSON.stringify(result));
  return result;
}

/** Encuentra cada columna EMPRESA y sus encabezados dentro del bloque. */
function findMetricBlocks_(metricTitles, headers, lastColumn, config) {
  const starts = [];
  headers.forEach((value, column) => {
    if (benchmarkInternacionalNormalizeHeader_(value) === "EMPRESA") starts.push(column);
  });

  return starts.map((companyColumn, index) => {
    const nextStart = starts[index + 1] ?? lastColumn;
    const metric = benchmarkInternacionalCleanText_(metricTitles[companyColumn]);
    if (!metric) {
      throw new Error(`Falta el nombre del indicador en la columna ${benchmarkInternacionalColumnName_(companyColumn + 1)}.`);
    }

    const columnsByHeader = {};
    for (let column = companyColumn + 1; column < nextStart; column += 1) {
      const label = benchmarkInternacionalNormalizeHeader_(headers[column]);
      if (["2025", "2024", "2023", "25/24", "24/23"].includes(label)) {
        columnsByHeader[label] = column;
      }
    }

    const required = ["2025", "2024", "2023", "25/24", "24/23"];
    const missing = required.filter((label) => columnsByHeader[label] === undefined);
    if (missing.length) {
      throw new Error(`El bloque '${metric}' no contiene los encabezados: ${missing.join(", ")}.`);
    }

    return {
      metric,
      unit: benchmarkInternacionalUnitForMetric_(metric),
      companyColumn,
      periodColumns: {
        "2025": columnsByHeader["2025"],
        "2024": columnsByHeader["2024"],
        "2023": columnsByHeader["2023"],
      },
      variationColumns: {
        "25/24": columnsByHeader["25/24"],
        "24/23": columnsByHeader["24/23"],
      },
    };
  });
}

/** Clasifica unidades; las celdas numericas se conservan como numeros. */
function benchmarkInternacionalUnitForMetric_(metric) {
  const name = benchmarkInternacionalNormalizeHeader_(metric);
  if (name.includes("USD")) return "USD";
  if (name.includes("%") || ["ROP", "MARGEN"].includes(name)) return "PORCENTAJE";
  return "INDICE";
}

/** Convierte porcentajes a fraccion (ej. 45,24% -> 0.4524). */
function benchmarkInternacionalParseMetricValue_(rawValue, unit) {
  if (rawValue === "" || rawValue === null || rawValue === undefined) {
    return { value: null, invalid: false, sourceError: false };
  }
  if (typeof rawValue === "number") {
    return { value: Number.isFinite(rawValue) ? rawValue : null, invalid: !Number.isFinite(rawValue), sourceError: false };
  }

  let text = String(rawValue).trim().replace(/[\u00A0\u202F\s]/g, "");
  const normalizedText = text.toUpperCase();
  const unavailableValues = ["", "-", "\u2014", "\u2013", "N/A", "NA", "N.D.", "ND"];
  const formulaErrors = ["#N/A", "#VALUE!", "#DIV/0!", "#REF!", "#NAME?", "#NUM!", "#NULL!"];
  if (unavailableValues.includes(normalizedText)) {
    return { value: null, invalid: false, sourceError: false };
  }
  if (formulaErrors.includes(normalizedText)) {
    return { value: null, invalid: false, sourceError: true };
  }

  const isPercent = text.endsWith("%");
  text = text.replace(/%$/, "").replace(/^[($]/, "").replace(/[)]$/, "");
  const negativeByParentheses = String(rawValue).trim().startsWith("(");

  if (text.includes(",") && text.includes(".")) {
    // El ultimo separador se interpreta como decimal y el otro como miles.
    const decimalSeparator = text.lastIndexOf(",") > text.lastIndexOf(".") ? "," : ".";
    const thousandsSeparator = decimalSeparator === "," ? /\./g : /,/g;
    text = text.replace(thousandsSeparator, "").replace(decimalSeparator, ".");
  } else if (text.includes(",")) {
    const groups = text.split(",");
    const commaIsThousands = groups.length > 1 && groups.slice(1).every((part) => part.length === 3);
    text = commaIsThousands ? groups.join("") : text.replace(",", ".");
  } else if ((text.match(/\./g) || []).length > 1) {
    text = text.replace(/\./g, "");
  } else if (/\.\d{3}$/.test(text) && unit !== "PORCENTAJE") {
    // Admite importes escritos como 3.136 en locale espanol.
    text = text.replace(".", "");
  }

  const parsed = Number(text);
  if (!Number.isFinite(parsed)) return { value: null, invalid: true, sourceError: false };
  const signed = negativeByParentheses ? -Math.abs(parsed) : parsed;
  return { value: isPercent ? signed / 100 : signed, invalid: false, sourceError: false };
}

function benchmarkInternacionalCleanText_(value) {
  return value === null || value === undefined ? "" : String(value).trim();
}

function benchmarkInternacionalNormalizeHeader_(value) {
  return benchmarkInternacionalCleanText_(value)
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\s+/g, " ")
    .toUpperCase();
}

function benchmarkInternacionalColumnName_(columnNumber) {
  let value = columnNumber;
  let name = "";
  while (value > 0) {
    const remainder = (value - 1) % 26;
    name = String.fromCharCode(65 + remainder) + name;
    value = Math.floor((value - 1) / 26);
  }
  return name;
}

function benchmarkInternacionalCellAddress_(columnNumber, rowNumber) {
  return `${benchmarkInternacionalColumnName_(columnNumber)}${rowNumber}`;
}
