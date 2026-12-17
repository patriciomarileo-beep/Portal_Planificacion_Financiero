import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

import { reconciliationStatus } from "../app/api/sales-reconciliation/data.ts";

const salesMarginTable = "forus-analitica-test-datalake.silver.ft_cl_planificacion_TB_CONSOLIDADA_TOOLBOX_CL";
const forecastTable = "forus-analitica-test-datalake.silver.ft_cl_planificacion_TB_FORECAST_ANUAL_MARCA_CANAL";

test("la consulta concilia ambas tablas con la regla maestra de Forecast", () => {
  const route = readFileSync(new URL("../app/api/sales-reconciliation/route.ts", import.meta.url), "utf8");
  assert.match(route, new RegExp(salesMarginTable.replaceAll(".", "\\.")));
  assert.match(route, new RegExp(forecastTable.replaceAll(".", "\\.")));
  assert.match(route, /UPPER\(TRIM\(CAST\(MARCA AS STRING\)\)\) <> 'CONSOLIDADO'/);
  assert.match(route, /IF\(TRIM\(CAST\(ANO_2 AS STRING\)\) = '2025', '2025R'/);
  assert.match(route, /'2026P'/);
  assert.match(route, /'Wholesale'/);
  assert.match(route, /period IN \('2025R', '2026E', '2026P', '2027P'\)/);
  for (const excluded of ["2017R", "2023R", "2024P", "2024R", "2025P", "2027E"]) {
    assert.doesNotMatch(route, new RegExp(`period IN \\([^)]*${excluded}`));
  }
  assert.match(route, /WHEN UPPER\(TRIM\(CAST\(MARCA AS STRING\)\)\) IN \('NORSEG', 'SAFETY'\) THEN 'NORSEG'/);
  assert.match(route, /LEFT JOIN sales_margin USING \(period, month, channel, brand_key\)/);
  assert.match(route, /brands: \[\.\.\.new Set\(monthly\.map\(\(row\) => row\.brand\)\)\]/);
});

test("la consolidada suma los canales existentes sin exigir actividad por marca en los cuatro", () => {
  const route = readFileSync(new URL("../app/api/sales-reconciliation/route.ts", import.meta.url), "utf8");
  assert.match(route, /'Consolidada' AS channel/);
  assert.match(route, /SUM\(sales_margin\) AS sales_margin/);
  assert.doesNotMatch(route, /COUNT\(DISTINCT channel\) = 4/);
});

test("solo marca faltante cuando una fuente requerida no tiene un monto distinto de cero", () => {
  const route = readFileSync(new URL("../app/api/sales-reconciliation/route.ts", import.meta.url), "utf8");
  assert.match(route, /comparison_keys AS/);
  assert.match(route, /ABS\(forecast\.forecast\) <= 0\.0000001 THEN 0/);
  assert.match(route, /ABS\(sales_margin\.sales_margin\) <= 0\.0000001 THEN 0/);
  assert.match(route, /END AS comparison_complete/);
  assert.doesNotMatch(route, /CROSS JOIN UNNEST\(GENERATE_ARRAY\(1, 12\)\)/);
});

test("el control distingue tolerancia, descuadre y datos faltantes", () => {
  assert.equal(reconciliationStatus(62_096.949, 62_096.949, 0.01), "matched");
  assert.equal(reconciliationStatus(51_594.125018, 51_594.126392, 0.01), "matched");
  assert.equal(reconciliationStatus(62_096.949, 61_175.418, 0.01), "mismatch");
  assert.equal(reconciliationStatus(null, 10, 0.01), "missing");
  assert.equal(reconciliationStatus(10, 10, 0.01, false), "missing");
});

test("Auditoría usa el shell modular y conserva las dos vistas", () => {
  const portal = readFileSync(new URL("../modules/portal-shell/ui/Portal.tsx", import.meta.url), "utf8");
  const content = readFileSync(new URL("../modules/portal-shell/ui/PortalReportContent.tsx", import.meta.url), "utf8");
  const navigation = readFileSync(new URL("../modules/portal-shell/ui/PortalReportNavigation.tsx", import.meta.url), "utf8");
  const monitor = readFileSync(new URL("../modules/audit/ui/SalesReconciliationMonitor.tsx", import.meta.url), "utf8");
  assert.match(portal, /usePortalAudit\(\)/);
  assert.match(portal, /audit\.setView\("monitoring"\)/);
  assert.match(content, /portalSection === "data-sources" && access\.canManageDataSources/);
  assert.match(content, /<SalesReconciliationMonitor/);
  assert.match(content, /<DataSourcesMonitor/);
  assert.match(navigation, /aria-label="Secciones de Auditor\u00EDa"/);
  assert.doesNotMatch(content, /Esta secci\u00F3n est\u00E1 reservada para indicadores de control/);
  assert.match(monitor, /\/api\/sales-reconciliation\?force=1/);
  assert.match(monitor, /CONTROL ANUAL CON APERTURA MENSUAL/);
  assert.match(monitor, /<span>CANAL<strong>/);
  assert.match(monitor, /label="MARCA"/);
  assert.match(monitor, /expandedChannels/);
  assert.match(monitor, /monthNames\.map/);
  assert.match(monitor, /MonthPeriodFilter/);
  assert.match(monitor, /className="sales-margin-quarter-filter sales-reconciliation-period-filter"/);
  assert.match(monitor, /className="sales-margin-clear"/);
  assert.match(monitor, /const \[temporalPeriod, setTemporalPeriod\] = useState<MonthPeriod>\("ANUAL"\)/);
  assert.match(monitor, /const \[selectedMonths, setSelectedMonths\] = useState<number\[]>\(\[\]\)/);
  assert.match(monitor, /monitoringPeriods = \["2025R", "2026E", "2026P", "2027P"\]/);
});


test("Monitoreo y OrÃ­genes comparten el sistema visual de Venta & Margen", () => {
  const monitor = readFileSync(new URL("../modules/audit/ui/SalesReconciliationMonitor.tsx", import.meta.url), "utf8");
  const sources = readFileSync(new URL("../modules/audit/ui/DataSourcesMonitor.tsx", import.meta.url), "utf8");
  const styles = readFileSync(new URL("../app/globals.css", import.meta.url), "utf8");
  for (const className of ["sales-margin-module", "sales-margin-hero", "sales-margin-hero-meta", "sales-margin-kpis", "sales-margin-panel", "sales-margin-toolbar", "sales-margin-table"]) {
    assert.match(monitor, new RegExp(className));
    assert.match(sources, new RegExp(className));
  }
  assert.doesNotMatch(styles, /\.data-sources-heading\.audit-finance-heading/);
});

test("el endpoint de conciliaciÃ³n exige permiso de AuditorÃ­a", () => {
  const route = readFileSync(new URL("../app/api/sales-reconciliation/route.ts", import.meta.url), "utf8");
  assert.match(route, /requireMenuAuth\(request, "data-sources"\)/);
  assert.match(route, /cacheDurationMs = 2 \* 60 \* 1000/);
});
