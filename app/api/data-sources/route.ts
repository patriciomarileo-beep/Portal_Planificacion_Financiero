import { stat } from "node:fs/promises";
import { resolve } from "node:path";

import { errorResponse, json } from "../_shared/http";
import { googleAccessToken, runQuery, type BigQueryRowsPayload } from "../_shared/bigquery";
import { requireMenuAuth } from "../_shared/auth";
import { loadDollarHistory } from "../_shared/dollar-history";
import { parseMacroRows } from "../../market/executive/macro-data";

export const runtime = "nodejs";

type SourceStatus = "available" | "stale" | "empty" | "unavailable";
type MonitoredSource = {
  id: string;
  name: string;
  module: string;
  type: string;
  resource: string;
  status: SourceStatus;
  updatedAt: string | null;
  checkedAt: string;
  rowCount: number | null;
  sizeBytes: number | null;
  staleAfterHours: number | null;
  details: string;
};
type SourceFeed = { label: string; section: string; view?: string };
type DocumentedSource = MonitoredSource & {
  technicalName: string;
  spreadsheetSource?: string;
  spreadsheetUrl?: string;
  frequency: string;
  description: string;
  feeds: SourceFeed[];
};
type DataSourcesPayload = { checkedAt: string; sources: DocumentedSource[] };
const DATA_SOURCES_CACHE_TTL_MS = 2 * 60 * 1000;
let dataSourcesCache: { payload: DataSourcesPayload; expiresAt: number } | null = null;
let dataSourcesRefreshInFlight: Promise<DataSourcesPayload> | null = null;

// Las fuentes de secciones no habilitadas se conservan catalogadas abajo,
// pero no se consultan ni exponen hasta que esas vistas estén disponibles.
const upcomingSectionPrefixes = ["Forbox", "KPI Consolidado"];
const isUpcomingSection = (module: string) =>
  upcomingSectionPrefixes.some((prefix) => module === prefix || module.startsWith(`${prefix} ·`));

const sourceFeed = (label: string, section: string, view?: string): SourceFeed => ({ label, section, view });
const sourceDocumentation: Record<string, { description: string; feeds: SourceFeed[] }> = {
  "portal-users": { description: "Registros de usuarios y atributos de identidad que se utilizan para validar el acceso corporativo.", feeds: [sourceFeed("Administración de usuarios", "users")] },
  "portal-roles": { description: "Relación entre usuarios y roles autorizados para acceder a las secciones del portal.", feeds: [sourceFeed("Administración de usuarios", "users")] },
  "sales-margin": { description: "Ventas, margen, escenarios y dimensiones de marca, canal, clase y período para el informe consolidado.", feeds: [sourceFeed("Venta & Margen · Consolidado", "sales-margin", "summary")] },

  "profitability-forecast": {
    description:
      "Forecast anual con apertura por marca y canal, utilizado para analizar resultados y variaciones por escenario.",
    feeds: [
      sourceFeed("B&L · Brick & Life", "bl", "brick-life"),
      sourceFeed("Ecommerce", "ecommerce"),
      sourceFeed("Marketplace", "marketplace"),
      sourceFeed("Wholesale", "wholesale"),
      sourceFeed("Consolidada", "consolidada")
    ]
  },

  "bl-consolidated": {
    description:
      "Estado de resultados consolidado por tienda, período y clasificación para las vistas financieras de Brick & Life.",
    feeds: [
      sourceFeed("B&L · Comparativa anual", "bl", "annual"),
      sourceFeed("B&L · Detalle tiendas", "bl", "detail"),
      sourceFeed("B&L · Break-Even", "bl", "break-even"),
      sourceFeed("B&L · m2", "bl", "m2"),
      sourceFeed("B&L · Sensibilidad tiendas", "bl", "sensitivity"),
      sourceFeed("B&L · Monitor tiendas", "bl", "monitor")
    ]
  },
  "bl-store-classification": {
    description:
      "Clasificación mensual de tiendas por centro de costo (SSS, NS y movimientos asociados). Alimenta la apertura por clasificación de B&L y el monitor de tiendas.",
    feeds: [
      sourceFeed("B&L · Comparativa anual", "bl", "annual"),
      sourceFeed("B&L · Monitor tiendas", "bl", "monitor")
    ]
  },

  "imports-industry": { description: "Registros de importación de la industria retail usados en los análisis de mercado.", feeds: [sourceFeed("Importaciones Industria Retail", "importaciones-retail")] },
  "imports-cosmetics": { description: "Registros de importación de cosméticos usados en el análisis de mercado de esa categoría.", feeds: [sourceFeed("Importaciones Cosméticos", "importaciones-cosmeticos")] },
  "national-benchmark": { description: "Resultados y variaciones de empresas y retail nacional, publicados desde BigQuery.", feeds: [sourceFeed("Benchmark Nacional", "benchmark-nacional")] },
  "macro-indicators-sheet": { description: "Series mensuales de IPC, M1, DTC Forus, IMACEC, Ocupados y Fuerza de Trabajo. Es la fuente primaria del informe macroeconómico.", feeds: [sourceFeed("Macroeconomía e IPoM", "macroeconomia-ipom")] },
  "macro-indicators-snapshot": { description: "Copia local de respaldo de las series macroeconómicas. La vista la utiliza cuando la hoja de Google Sheets no está disponible.", feeds: [sourceFeed("Macroeconomía e IPoM", "macroeconomia-ipom")] },
  "international-benchmark": { description: "Datos de empresas internacionales comparables, con indicadores financieros para 2023–2025, leídos desde la tabla nativa de BigQuery.", feeds: [sourceFeed("Benchmark Internacional", "benchmark-internacional")] },
  "retail-cnc-snapshot": { description: "Indicadores CNC incorporados como datos versionados en el portal. Incluye series de comercio online y presencial; sus informes PDF asociados permiten consultar el respaldo y la página de origen.", feeds: [sourceFeed("Mercado Retail · CNC", "mercado-retail-cnc")] },
  "country-profitability": { description: "Resultados por país en miles de USD, con periodos, ventas, margen, GAV, ROP, utilidad neta y EBITDA.", feeds: [sourceFeed("Rentabilidad Forecast · Países", "paises")] },
  "imports-snapshot": { description: "Snapshot local de respaldo de los registros de importación.", feeds: [sourceFeed("Importaciones Industria Retail", "importaciones-retail"), sourceFeed("Importaciones Cosméticos", "importaciones-cosmeticos")] },
  "national-report-ipom": { description: "Documento IPoM utilizado como referencia para el análisis del escenario macroeconómico.", feeds: [sourceFeed("Macroeconomía e IPoM", "macroeconomia-ipom")] },
  "cnc-online-report": { description: "Informe CNC de ventas online usado en la sección de retail digital.", feeds: [sourceFeed("Mercado Retail · CNC", "mercado-retail-cnc")] },
  "cnc-rm-report": { description: "Informe CNC de ventas del comercio de la Región Metropolitana.", feeds: [sourceFeed("Mercado Retail · CNC", "mercado-retail-cnc")] },
  "cnc-comparable-report": { description: "Informe CNC de locales equivalentes utilizado para el seguimiento del comercio comparable.", feeds: [sourceFeed("Mercado Retail · CNC", "mercado-retail-cnc")] },
  "mindicador": { description: "Indicadores económicos publicados por Mindicador; se consultan para las series de UF y cobre.", feeds: [sourceFeed("Macroeconomía e IPoM", "macroeconomia-ipom")] },
  "fred-brent": { description: "Serie diaria de precio del petróleo Brent publicada por FRED.", feeds: [sourceFeed("Macroeconomía e IPoM", "macroeconomia-ipom")] },
  "dollar-history": { description: "Serie histórica del dólar observado obtenida de los proveedores configurados en el portal.", feeds: [sourceFeed("Macroeconomía e IPoM", "macroeconomia-ipom")] },
};

function documentSource(source: MonitoredSource): DocumentedSource {
  const documentation = sourceDocumentation[source.id];
  const spreadsheetSource: Record<string, string> = {
    "profitability-forecast": "MARCA_NEGOCIO_NEW · pestaña base · columnas C:L",
    "bl-consolidated": "TIENDAS 2024-2027 · pestaña BASE_CONSOLIDADA · columnas A:V",
    "bl-store-classification": "Informe consolidado - Movimiento de tiendas · pestaña Movimiento tiendas · columnas A:Q",
    "country-profitability": "FORECAST 2026 2029 Chile+Filiales · pestañas CONS, CH, PE, UR y COL",
    "national-benchmark": "BENCHMARK Nacional TOTAL 2026 · pestaña BD",
    "international-benchmark": "BENCHMARK Nacional TOTAL 2026 · pestaña BD_Internacional_BQ",
    "macro-indicators-sheet": "Archivo Google Sheets (título no registrado) · pestaña Macroeconómico · rango A1:AU1016",
    "ecommerce-pivot": "Pivote Ecommerce · pestaña ENERO_stg (consulta de pivotes)",
    "marketplace-pivot": "Pivote Marketplace · pestaña ENERO (consulta de pivotes)",
  };
  const spreadsheetUrl: Record<string, string> = {
    "profitability-forecast": "https://docs.google.com/spreadsheets/d/1FJlPwZ3oXFNOKcFvJk7S-kcGLENP5uRlaYL2rFtGqYo/edit",
    "bl-consolidated": "https://docs.google.com/spreadsheets/d/11HgKdwgtqvXdKnZDi7A7tXgCsIuqVZjmGkZE3i3BBAs/edit",
    "bl-store-classification": "https://docs.google.com/spreadsheets/d/1bucFNNPZeLg33XT8LWLg0gBG4iH6Y4wxmfwszKn5stM/edit?gid=258309351#gid=258309351",
    "country-profitability": "https://docs.google.com/spreadsheets/d/1davJpQ2wDvbQrc3i6pvuDLKARpClcZkvN2WIbyqHZXg/edit",
    "national-benchmark": "https://docs.google.com/spreadsheets/d/1ATMcCrFAqa16ytnqu1IZgTHLkNdca5DAc8Q0mGd2jZA/edit",
    "international-benchmark": "https://docs.google.com/spreadsheets/d/1ATMcCrFAqa16ytnqu1IZgTHLkNdca5DAc8Q0mGd2jZA/edit?gid=46076187#gid=46076187",
    "macro-indicators-sheet": "https://docs.google.com/spreadsheets/d/1PTFwixUMaQlJFNrUlUp2JviXmeQ8I-FiUX8YUSt_DSY/edit?gid=102334219#gid=102334219",
    "ecommerce-pivot": "https://docs.google.com/spreadsheets/d/1Iore0nWNmjo4izLaX06dbxtDs306-yu23oOrAPppqY4/edit",
    "marketplace-pivot": "https://docs.google.com/spreadsheets/d/13renb5VYnhpaihjaq4yyKuSaihJbOEDS_kBGudAN5jg/edit",
  };
  let technicalName = source.resource;
  if (source.type === "BigQuery") technicalName = source.resource.split(".").at(-1) || source.name;
  else if (!/^https?:\/\//i.test(source.resource)) technicalName = source.resource.split(/[\\/]/).at(-1) || source.resource;
  else {
    try {
      const url = new URL(source.resource);
      const sheet = url.searchParams.get("sheet");
      technicalName = source.id === "macro-indicators-sheet"
        ? "Google Sheets · Macroeconómico!A1:AU1016"
        : `${url.hostname}${url.pathname}${sheet ? ` · hoja ${sheet}` : ""}`;
    } catch {
      technicalName = source.name;
    }
  }

  const frequency = source.type === "BigQuery"
    ? source.id === "bl-consolidated"
      ? "Según la consulta programada del procedimiento de refresco; la frecuencia se configura fuera del portal."
      : source.id === "national-benchmark"
        ? "Carga mediante sp_refresh_benchmark_nacional; la frecuencia depende de la consulta programada."
      : source.id === "country-profitability"
        ? "Carga mediante sp_refresh_forecast_paises; la frecuencia depende de su ejecución."
      : source.id === "bl-store-classification"
        ? "Carga mediante sp_refresh_clasificacion_tienda_bl; la frecuencia depende de la consulta programada."
      : "Carga upstream del Data Lake; la periodicidad no está declarada en el portal."
    : source.type.includes("CSV local") || source.type.includes("PDF local") || source.type.includes("JSON de respaldo")
      ? "Al actualizar el archivo del portal y desplegar la aplicación."
      : source.type.includes("Snapshot en código")
        ? "Al actualizar el código y desplegar la aplicación."
        : source.id === "macro-indicators-sheet"
          ? "Consulta en vivo; la API del informe mantiene caché por una hora."
          : source.type.includes("Google Sheets")
            ? "Consulta en vivo; la fecha de cambio depende de la edición de la hoja."
            : "Consulta en vivo; disponibilidad y último dato dependen del proveedor.";

  return {
    ...source,
    technicalName,
    ...(spreadsheetSource[source.id] ? { spreadsheetSource: spreadsheetSource[source.id] } : {}),
    ...(spreadsheetUrl[source.id] ? { spreadsheetUrl: spreadsheetUrl[source.id] } : {}),
    frequency,
    description: documentation?.description ?? `Fuente consultada para el módulo ${source.module}.`,
    feeds: documentation?.feeds ?? [sourceFeed(source.module, "home")],
  };
}

async function loadDataSources(): Promise<DataSourcesPayload> {
  const checkedAt = new Date().toISOString();
  const [bigquery, files, remotes, dollar, macroSheet] = await Promise.all([
    inspectBigQuerySources(checkedAt),
    inspectLocalFiles(checkedAt),
    inspectRemoteSources(checkedAt),
    inspectDollarHistory(checkedAt),
    inspectMacroSheet(checkedAt),
  ]);
  const sources = [...bigquery, ...files, ...remotes, dollar, macroSheet]
    .sort((left, right) => left.module.localeCompare(right.module, "es") || left.name.localeCompare(right.name, "es"))
    .map(documentSource);
  return { checkedAt, sources };
}

const tableSources = [
  { id: "portal-users", name: "Usuarios del portal", module: "Acceso y administración", table: () => process.env.BIGQUERY_TABLE || "forus-cl-planificacion.Planificacion.ft_cl_planificacion_TB_STG_CL_TALANA_PERSONA" },
  { id: "portal-roles", name: "Roles del portal", module: "Acceso y administración", table: () => process.env.BIGQUERY_ROLES_TABLE || "forus-cl-planificacion.Planificacion.ft_cl_planificacion_TB_ROLES_PLT_FINAN" },
  { id: "sales-margin", name: "Planificación consolidada", module: "Venta & Margen", table: () => "forus-analitica-test-datalake.silver.ft_cl_planificacion_TB_CONSOLIDADA_TOOLBOX_CL", staleAfterHours: 72 },
  { id: "profitability-forecast", name: "Forecast anual marca × canal", module: "Rentabilidad Forecast", table: () => process.env.BIGQUERY_PROFITABILITY_FORECAST_TABLE || "forus-analitica-test-datalake.silver.ft_cl_planificacion_TB_FORECAST_ANUAL_MARCA_CANAL", staleAfterHours: 24 },
  { id: "national-benchmark", name: "Benchmark Nacional", module: "Mercado", table: () => process.env.BIGQUERY_NATIONAL_BENCHMARK_TABLE || "forus-analitica-test-datalake.silver.ft_cl_planificacion_TB_BENCHMARK_NACIONAL", staleAfterHours: 48 },
  { id: "international-benchmark", name: "Benchmark Internacional", module: "Mercado", table: () => process.env.BIGQUERY_INTERNATIONAL_BENCHMARK_TABLE || "forus-analitica-test-datalake.silver.ft_cl_planificacion_TB_BENCHMARK_INTERNACIONAL", staleAfterHours: 48 },
  { id: "country-profitability", name: "Rentabilidad por países", module: "Rentabilidad Forecast · Países", table: () => process.env.BIGQUERY_COUNTRY_PROFITABILITY_TABLE || "forus-analitica-test-datalake.silver.ft_cl_planificacion_TB_FORECAST_PAISES" },
  { id: "bl-consolidated", name: "Rentabilidad B&L consolidada", module: "Rentabilidad Forecast · B&L", table: () => process.env.BIGQUERY_BL_TABLE || "forus-analitica-test-datalake.silver.ft_cl_planificacion_TB_RENTABILIDAD_BL_CONSOLIDADA", staleAfterHours: 2 },
  { id: "bl-store-classification", name: "Clasificación mensual de tiendas", module: "Rentabilidad Forecast · B&L", table: () => "forus-analitica-test-datalake.silver.ft_cl_planificacion_TB_CLASIFICACION_TIENDA" },
  { id: "kpi-eerr-detail", name: "EEFF negocios detalle", module: "KPI Consolidado", table: () => "forus-analitica-test-datalake.silver.ft_cl_planificacion_TB_EEFF_NEGOCIOS_DETALLE" },
  { id: "kpi-eerr-brand", name: "EEFF marca negocio", module: "KPI Consolidado", table: () => "forus-analitica-test-datalake.silver.ft_cl_planificacion_TB_EEFF_MARCA_NEGOCIO" },
  { id: "kpi-inventory", name: "Inventario histórico", module: "KPI Consolidado", table: () => "forus-analitica-test-datalake.silver.ft_cl_planificacion_TB_INVENTARIO_HISTORICO" },
  { id: "kpi-store-history", name: "Estado de resultados histórico tiendas", module: "KPI Consolidado · Productividad", table: () => "forus-analitica-test-datalake.silver.ft_cl_planificacion_TB_EST_RE_HISTORICO_TIENDA" },
  { id: "kpi-uf", name: "UF diaria", module: "KPI Consolidado · Productividad", table: () => "forus-analitica-test-datalake.bronze.stg_cl_oracle_oracledba_uf" },
  { id: "imports-industry", name: "Importaciones industria retail", module: "Mercado", table: () => process.env.BIGQUERY_IMPORTS_TABLE || "forus-analitica-test-datalake.silver.ft_cl_planificacion_importaciones_industria" },
  { id: "imports-cosmetics", name: "Importaciones cosméticos", module: "Mercado", table: () => process.env.BIGQUERY_COSMETICS_TABLE || "forus-analitica-test-datalake.silver.ft_cl_planificacion_importaciones_industria_cosmeticos" },
  { id: "ecommerce-sales", name: "Ventas transaccionales", module: "KPI Consolidado · Ecommerce", table: () => "forus-analitica-prod-datalake.gold.agg_cl_reporte_ventas" },
  { id: "ecommerce-sessions", name: "Sesiones Ecommerce", module: "KPI Consolidado · Ecommerce", table: () => "forus-analitica-prod-datalake.bronze.stg_cl_ga_sitios" },
  { id: "ecommerce-sites", name: "Maestro de sitios y cadenas", module: "KPI Consolidado · Ecommerce", table: () => "forus-analitica-prod-datalake.bronze.dim_manual_cl_reporteria_maestro_sitios_cadenas" },
  { id: "marketplace-sales", name: "Ventas Marketplace", module: "KPI Consolidado · Marketplace", table: () => "forus-analitica-prod-datalake.silver.ft_cl_marketplace_ventas" },
  { id: "brick-sales", name: "Ventas Brick & Life", module: "KPI Consolidado · Brick & Life", table: () => "forus-analitica-prod-datalake.silver.ft_cl_reporteria_ventas_tablon" },
] as const;

const localFiles = [
  { id: "macro-indicators-snapshot", name: "Indicadores macroeconómicos · respaldo", module: "Mercado", path: "app/market/executive/macro-snapshot.json", type: "JSON de respaldo" },
  { id: "retail-cnc-snapshot", name: "Indicadores Mercado Retail · CNC", module: "Mercado", path: "app/market/executive/retail-data.ts", type: "Snapshot en código" },
  { id: "imports-snapshot", name: "Snapshot importaciones (respaldo)", module: "Mercado", path: "app/imports/importaciones-snapshot.json", type: "JSON de respaldo" },
  { id: "national-report-ipom", name: "Informe IPoM", module: "Mercado", path: "private-data/assets/market/reports/IPoM-Septiembre-2026.pdf", type: "PDF local" },
  { id: "cnc-online-report", name: "Ventas online retail · CNC", module: "Mercado", path: "private-data/assets/market/reports/cnc/ventas-online-retail-2T26.pdf", type: "PDF local" },
  { id: "cnc-rm-report", name: "Comercio RM · CNC", module: "Mercado", path: "private-data/assets/market/reports/cnc/ventas-comercio-rm-julio-2026.pdf", type: "PDF local" },
  { id: "cnc-comparable-report", name: "Locales equivalentes · CNC", module: "Mercado", path: "private-data/assets/market/reports/cnc/locales-equivalentes-julio-2026.pdf", type: "PDF local" },
  { id: "inventory-budget-snapshot", name: "Presupuesto inventario 2026", module: "KPI Consolidado", path: "app/api/kpi-consolidado/inventory-budget-2026.ts", type: "Snapshot en código" },
  { id: "productivity-snapshot-august", name: "Productividad · snapshot agosto 2026", module: "KPI Consolidado · Productividad", path: "app/api/kpi-consolidado/productivity-snapshot-2026-08.ts", type: "Snapshot en código" },
  { id: "productivity-snapshot-september", name: "Productividad · snapshot septiembre 2026", module: "KPI Consolidado · Productividad", path: "app/api/kpi-consolidado/productivity-snapshot-2026-09.ts", type: "Snapshot en código" },
] as const;

const remoteSources = [
  { id: "ecommerce-pivot", name: "Pivote Ecommerce", module: "KPI Consolidado · Ecommerce", type: "Google Sheets", url: "https://docs.google.com/spreadsheets/d/1Iore0nWNmjo4izLaX06dbxtDs306-yu23oOrAPppqY4/gviz/tq?tqx=out:csv&sheet=ENERO_stg" },
  { id: "marketplace-pivot", name: "Pivote Marketplace", module: "KPI Consolidado · Marketplace", type: "Google Sheets", url: "https://docs.google.com/spreadsheets/d/13renb5VYnhpaihjaq4yyKuSaihJbOEDS_kBGudAN5jg/gviz/tq?tqx=out:csv&sheet=ENERO" },
  { id: "mindicador", name: "Indicadores UF y cobre", module: "Mercado · Indicadores", type: "API externa", url: "https://mindicador.cl/api/uf" },
  { id: "fred-brent", name: "Petróleo Brent", module: "Mercado · Indicadores", type: "API externa", url: "https://fred.stlouisfed.org/graph/fredgraph.csv?id=DCOILBRENTEU" },
] as const;

const toIsoFromMillis = (value: unknown) => {
  const milliseconds = Number(value);
  return Number.isFinite(milliseconds) && milliseconds > 0
    ? new Date(milliseconds).toISOString()
    : null;
};

const decodeMetadata = (payload: BigQueryRowsPayload) => (payload.rows ?? []).map((row) =>
  Object.fromEntries((payload.schema?.fields ?? []).map((field, index) => [field.name, row.f[index]?.v])),
);

async function inspectDataset(projectId: string, datasetId: string, tableNames: string[]) {
  const names = tableNames.map((name) => `'${name.replaceAll("'", "''")}'`).join(", ");
  const result = await runQuery<BigQueryRowsPayload>(`
    SELECT table_id, row_count, last_modified_time, size_bytes
    FROM \`${projectId}.${datasetId}.__TABLES__\`
    WHERE table_id IN (${names})
  `);
  return new Map(decodeMetadata(result).map((row) => [String(row.table_id), row]));
}

async function inspectBigQuerySources(checkedAt: string): Promise<MonitoredSource[]> {
  const definitions = tableSources.filter((source) => !isUpcomingSection(source.module)).map((source) => ({
    ...source,
    table: source.table(),
  }));
  const grouped = new Map<string, typeof definitions>();
  for (const source of definitions) {
    if (!/^[a-zA-Z0-9_-]+\.[a-zA-Z0-9_]+\.[a-zA-Z0-9_]+$/.test(source.table)) continue;
    const [projectId, datasetId, tableId] = source.table.split(".");
    if (!projectId || !datasetId || !tableId) continue;
    const key = `${projectId}.${datasetId}`;
    grouped.set(key, [...(grouped.get(key) ?? []), source]);
  }

  const metadataByDataset = new Map<string, Map<string, Record<string, unknown>>>();
  await Promise.all([...grouped.entries()].map(async ([datasetPath, sources]) => {
    const [projectId, datasetId] = datasetPath.split(".");
    try {
      metadataByDataset.set(
        datasetPath,
        await inspectDataset(projectId, datasetId, sources.map((source) => source.table.split(".")[2])),
      );
    } catch {
      metadataByDataset.set(datasetPath, new Map());
    }
  }));

  return definitions.map((source) => {
    const [projectId, datasetId, tableId] = source.table.split(".");
    const metadata = metadataByDataset.get(`${projectId}.${datasetId}`)?.get(tableId);
    const updatedAt = toIsoFromMillis(metadata?.last_modified_time);
    const rowCount = Number(metadata?.row_count);
    const staleAfterHours = "staleAfterHours" in source ? source.staleAfterHours : null;
    const stale = Boolean(
      updatedAt && staleAfterHours &&
      Date.now() - Date.parse(updatedAt) > staleAfterHours * 60 * 60 * 1000,
    );
    const status: SourceStatus = !metadata
      ? "unavailable"
      : rowCount === 0
        ? "empty"
        : stale ? "stale" : "available";
    return {
      id: source.id,
      name: source.name,
      module: source.module,
      type: "BigQuery",
      resource: source.table,
      status,
      updatedAt,
      checkedAt,
      rowCount: Number.isFinite(rowCount) ? rowCount : null,
      sizeBytes: Number(metadata?.size_bytes) || null,
      staleAfterHours,
      details: !metadata
        ? "No fue posible leer los metadatos de la tabla o no existe."
        : rowCount === 0 ? "La tabla está disponible, pero no contiene filas." :
          stale ? `Última modificación fuera del umbral de ${staleAfterHours} horas.` : "Metadatos de BigQuery disponibles.",
    };
  });
}

async function inspectLocalFiles(checkedAt: string): Promise<MonitoredSource[]> {
  return Promise.all(localFiles.filter((source) => !isUpcomingSection(source.module)).map(async (source) => {
    try {
      const info = await stat(resolve(process.cwd(), source.path));
      return {
        id: source.id,
        name: source.name,
        module: source.module,
        type: source.type,
        resource: source.path,
        status: info.size > 0 ? "available" as const : "empty" as const,
        updatedAt: info.mtime.toISOString(),
        checkedAt,
        rowCount: null,
        sizeBytes: info.size,
        staleAfterHours: null,
        details: info.size > 0 ? "Archivo disponible en el despliegue." : "El archivo existe, pero está vacío.",
      };
    } catch {
      return {
        id: source.id,
        name: source.name,
        module: source.module,
        type: source.type,
        resource: source.path,
        status: "unavailable" as const,
        updatedAt: null,
        checkedAt,
        rowCount: null,
        sizeBytes: null,
        staleAfterHours: null,
        details: "No se encontró el archivo en este despliegue.",
      };
    }
  }));
}

async function inspectRemoteSources(checkedAt: string): Promise<MonitoredSource[]> {
  return Promise.all(remoteSources.filter((source) => !isUpcomingSection(source.module)).map(async (source) => {
    try {
      const response = await fetch(source.url, {
        cache: "no-store",
        signal: AbortSignal.timeout(8000),
        headers: { accept: source.type === "Google Sheets" ? "text/csv" : "application/json,text/csv" },
      });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const text = await response.text();
      if (!text.trim()) throw new Error("La fuente respondió sin contenido.");
      if (source.type === "Google Sheets" && /^\s*</.test(text)) {
        throw new Error("El proveedor no entregó el contenido CSV esperado.");
      }
      return {
        id: source.id,
        name: source.name,
        module: source.module,
        type: source.type,
        resource: source.url,
        status: "available" as const,
        updatedAt: null,
        checkedAt,
        rowCount: null,
        sizeBytes: null,
        staleAfterHours: null,
        details: "Conexión verificada; el proveedor no expone una fecha de actualización confiable en esta consulta.",
      };
    } catch (error) {
      return {
        id: source.id,
        name: source.name,
        module: source.module,
        type: source.type,
        resource: source.url,
        status: "unavailable" as const,
        updatedAt: null,
        checkedAt,
        rowCount: null,
        sizeBytes: null,
        staleAfterHours: null,
        details: error instanceof Error ? error.message : "No fue posible conectar con la fuente.",
      };
    }
  }));
}

async function inspectMacroSheet(checkedAt: string): Promise<MonitoredSource> {
  const spreadsheetId = "1PTFwixUMaQlJFNrUlUp2JviXmeQ8I-FiUX8YUSt_DSY";
  const sourceUrl = `https://docs.google.com/spreadsheets/d/${spreadsheetId}/edit?gid=102334219#gid=102334219`;
  const range = "'Macroeconómico'!A1:AU1016";
  try {
    const token = await googleAccessToken(true);
    const response = await fetch(
      `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/${encodeURIComponent(range)}?valueRenderOption=FORMATTED_VALUE`,
      {
        headers: { authorization: `Bearer ${token}` },
        cache: "no-store",
        signal: AbortSignal.timeout(8000),
      },
    );
    if (!response.ok) throw new Error(`Google Sheets: HTTP ${response.status}`);
    const payload = await response.json() as { values?: unknown[][] };
    const rows = payload.values ?? [];
    const series = parseMacroRows(rows);
    const observations = series.reduce((total, item) => total + item.points.length, 0);
    if (!observations) throw new Error("La pestaña Macroeconómico no devolvió observaciones reconocibles.");
    return {
      id: "macro-indicators-sheet",
      name: "Indicadores macroeconómicos",
      module: "Mercado",
      type: "Google Sheets",
      resource: `${sourceUrl} · ${range}`,
      status: "available",
      updatedAt: null,
      checkedAt,
      rowCount: rows.length,
      sizeBytes: null,
      staleAfterHours: null,
      details: `Conexión y estructura verificadas; ${observations.toLocaleString("es-CL")} observaciones parseables de IPC, M1, DTC Forus, IMACEC, Ocupados y Fuerza de Trabajo. La API de valores no informa la fecha de edición.`,
    };
  } catch (error) {
    return {
      id: "macro-indicators-sheet",
      name: "Indicadores macroeconómicos",
      module: "Mercado",
      type: "Google Sheets",
      resource: `${sourceUrl} · ${range}`,
      status: "unavailable",
      updatedAt: null,
      checkedAt,
      rowCount: null,
      sizeBytes: null,
      staleAfterHours: null,
      details: error instanceof Error ? error.message : "No fue posible consultar la hoja Macroeconómico.",
    };
  }
}

async function inspectDollarHistory(checkedAt: string): Promise<MonitoredSource> {
  try {
    const data = await loadDollarHistory();
    return {
      id: "dollar-history",
      name: "Histórico dólar observado",
      module: "Mercado · Indicadores",
      type: "Banco Central / SII / Mindicador",
      resource: data.sourceUrl,
      status: data.points.length ? "available" : "empty",
      updatedAt: data.points.at(-1)?.date ?? null,
      checkedAt,
      rowCount: data.points.length,
      sizeBytes: null,
      staleAfterHours: null,
      details: data.source,
    };
  } catch (error) {
    return {
      id: "dollar-history",
      name: "Histórico dólar observado",
      module: "Mercado · Indicadores",
      type: "Banco Central / SII / Mindicador",
      resource: "Proveedores oficiales configurados en el portal",
      status: "unavailable",
      updatedAt: null,
      checkedAt,
      rowCount: null,
      sizeBytes: null,
      staleAfterHours: null,
      details: error instanceof Error ? error.message : "No fue posible consultar la serie.",
    };
  }
}

export async function GET(request: Request) {
  try {
    await requireMenuAuth(request, "data-sources");
  } catch (error) {
    return errorResponse(error, "data-sources.auth");
  }

  const forceRefresh = new URL(request.url).searchParams.get("force") === "1";
  const cached = dataSourcesCache;
  if (!forceRefresh && cached && cached.expiresAt > Date.now()) {
    return json(cached.payload);
  }

  try {
    const refresh = dataSourcesRefreshInFlight ?? (dataSourcesRefreshInFlight = loadDataSources());
    const payload = await refresh;
    dataSourcesCache = { payload, expiresAt: Date.now() + DATA_SOURCES_CACHE_TTL_MS };
    return json(payload);
  } catch (error) {
    return errorResponse(error, "data-sources.query");
  } finally {
    dataSourcesRefreshInFlight = null;
  }
}
