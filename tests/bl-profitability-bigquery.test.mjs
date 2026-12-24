import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const setupSql = readFileSync(new URL("../sql/setup-bl-profitability-tables.sql", import.meta.url), "utf8");
const refreshSql = readFileSync(new URL("../sql/refresh-bl-profitability.sql", import.meta.url), "utf8");
const portalReportNavigationSource = readFileSync(
  new URL("../modules/portal-shell/ui/PortalReportNavigation.tsx", import.meta.url),
  "utf8",
);
const workspaceSource = readFileSync(
  new URL("../modules/profitability-bl/ui/ProfitabilityBlWorkspace.tsx", import.meta.url),
  "utf8",
);
const workspaceHookSource = readFileSync(
  new URL("../modules/profitability-bl/hooks/useProfitabilityBlWorkspace.ts", import.meta.url),
  "utf8",
);
const executiveSource = readFileSync(
  new URL("../modules/profitability-bl/ui/Executive.tsx", import.meta.url),
  "utf8",
);
const m2Source = readFileSync(
  new URL("../modules/profitability-bl/ui/M2Analysis.tsx", import.meta.url),
  "utf8",
);
const reportPeriodsSource = readFileSync(
  new URL("../modules/profitability-bl/model/report-periods.ts", import.meta.url),
  "utf8",
);
const portalGroupsSource = readFileSync(
  new URL("../modules/portal-shell/model/portal-groups.ts", import.meta.url),
  "utf8",
);

const portalReportContentSource = readFileSync(
  new URL(
    "../modules/portal-shell/ui/PortalReportContent.tsx",
    import.meta.url,
  ),
  "utf8",
);

const portalProfitabilityReportSource = readFileSync(
  new URL("../modules/portal-shell/ui/PortalProfitabilityReport.tsx", import.meta.url),
  "utf8",
);

const adapterSource = readFileSync(new URL("../app/api/_shared/store-bigquery.ts", import.meta.url), "utf8");
const routeSource = readFileSync(new URL("../app/api/portal-data/route.ts", import.meta.url), "utf8");
const deploySource = readFileSync(new URL("../scripts/deploy-cloudrun.mjs", import.meta.url), "utf8");
const storeMonitorSource = readFileSync(
  new URL("../modules/profitability-bl/ui/StoreMonitor.tsx", import.meta.url),
  "utf8",
);

test("B&L opens on the Brick & Life channel forecast and keeps all six store views", () => {
  assert.match(portalGroupsSource, /id: "bl", label: "B&L", enabled: true/);
  for (const label of [
    "Comparativa anual",
    "Detalle tiendas",
    "Break-Even",
    "m2",
    "Sensibilidad tiendas",
    "Monitor tiendas",
  ]) {
    assert.match(workspaceSource, new RegExp(label));
  }
  assert.match(portalReportNavigationSource, /<ProfitabilityBlNavigation/);
  assert.match(workspaceSource, /id: "brick-life", label: "Brick & Life"/);
  assert.match(workspaceHookSource, /useState<ProfitabilityBlView>\("brick-life"\)/);
  assert.match(portalReportContentSource, /bl\.workspace\.view !== "brick-life"[\s\S]*<PortalBlReport/);
  assert.match(portalReportContentSource, /getPortalProfitabilityReport\(\{\s*portalSection: portalSection === "bl" \? "brick-life" : portalSection/);
  assert.match(portalProfitabilityReportSource, /"brick-life": "Brick&Life"/);
});

test("B&L annual comparison and M2 share the standardized empty monthly filter", () => {
  assert.match(
    reportPeriodsSource,
    /"Enero",\s*"Febrero",\s*"Marzo"/,
  );
  assert.match(
    reportPeriodsSource,
    /"Octubre",\s*"Noviembre",\s*"Diciembre"/,
  );
  assert.match(
    executiveSource,
    /\[selectedMonths, setSelectedMonths\] = useState<string\[\]>\(\[\]\)/,
  );
  assert.equal(
    (executiveSource.match(/<MonthPeriodFilter\b/g) ?? []).length,
    1,
  );
  assert.match(
    executiveSource,
    /ariaLabel="Periodo del informe"/,
  );

  assert.match(workspaceSource, /<M2Analysis selection=\{state\.selection\}\s*\/>/);

  assert.match(m2Source, /\[m2Months, setM2Months\] = useState<string\[\]>\(\[\]\)/);
  assert.equal((m2Source.match(/<MonthPeriodFilter\b/g) ?? []).length, 1);
  assert.match(m2Source, /ariaLabel="Periodo del análisis M2"/);
  assert.doesNotMatch(m2Source, /m2MonthFilterRef|toggleM2Month/);
});

test("B&L replicates the Sales and Margin clear-filter control", () => {
  assert.match(workspaceHookSource, /const activeFilterCount =/);
  assert.match(workspaceHookSource, /const clearFilters = \(\) => \{/);
  assert.match(workspaceHookSource, /setSelectedChains\(\[\]\)/);
  assert.match(workspaceHookSource, /setQuery\(""\)/);
  assert.match(workspaceHookSource, /setFwBand\(null\)/);
  assert.match(workspaceSource, /className="sales-margin-clear bl-filter-clear"/);
  assert.match(workspaceSource, /onClick=\{state\.clearFilters\}/);
});

test("B&L BigQuery setup separates the external and native tables", () => {
  assert.match(setupSql, /TB_EXT_RENTABILIDAD_BL/);
  assert.match(setupSql, /TB_RENTABILIDAD_BL/);
  assert.match(setupSql, /format\s*=\s*'GOOGLE_SHEETS'/i);
  assert.match(setupSql, /sheet_range\s*=\s*'BASE_CONSOLIDADA!A:V'/i);
  assert.match(setupSql, /CREATE TABLE IF NOT EXISTS/i);
});

test("B&L refresh validates before an atomic native publication", () => {
  assert.match(refreshSql, /CREATE OR REPLACE PROCEDURE[\s\S]*sp_refresh_rentabilidad_bl/i);
  assert.match(refreshSql, /CREATE TEMP TABLE raw_snapshot/i);
  assert.match(refreshSql, /CREATE TEMP FUNCTION parse_bl_float/i);
  assert.match(refreshSql, /REPLACE\(TRIM\(value\), ',', '\.'\)/i);
  assert.match(refreshSql, /v_duplicate_rows/);
  assert.match(refreshSql, /v_invalid_measure_rows/);
  assert.match(refreshSql, /BEGIN TRANSACTION/i);
  assert.match(refreshSql, /TRUNCATE TABLE[\s\S]*TB_RENTABILIDAD_BL/i);
  assert.match(refreshSql, /COMMIT TRANSACTION/i);
  assert.match(refreshSql, /ROLLBACK TRANSACTION/i);
  assert.doesNotMatch(refreshSql, /TB_RENTABILIDAD_BL_(STAGING|AUDIT)/i);
});

test("B&L portal endpoint reads the native table with full pagination", () => {
  assert.match(routeSource, /getStoreBigQueryData/);
  assert.doesNotMatch(routeSource, /getStoreSheetData|store-sheet/);
  assert.match(adapterSource, /BIGQUERY_BL_TABLE/);
  assert.match(adapterSource, /TB_RENTABILIDAD_BL_CONSOLIDADA/);
  assert.match(adapterSource, /paginate: true/);
  assert.match(adapterSource, /pageSize: 10000/);
  assert.match(adapterSource, /MAX\(SYNCED_AT\) OVER\(\)/);
  assert.match(adapterSource, /CURRENT_DATE\('America\/Santiago'\)/);
  assert.match(adapterSource, /CLASIFICACION/);
  assert.match(adapterSource, /activeYear - 2/);
  assert.match(adapterSource, /activeYear \+ 1/);
  assert.doesNotMatch(adapterSource, /sheets\.googleapis\.com|BL_SHEET_ID/);
});

test("Cloud Run exposes only the native B&L table setting", () => {
  assert.match(deploySource, /BIGQUERY_BL_TABLE/);
  assert.match(deploySource, /TB_RENTABILIDAD_BL_CONSOLIDADA/);
  assert.doesNotMatch(deploySource, /BL_SHEET_ID/);
});

test("B&L extracts the store monitor from the portal shell", () => {
  assert.match(
    workspaceSource,
    /import \{ StoreMonitor \} from "\.\/StoreMonitor"/,
  );
  assert.match(
    workspaceSource,
    /<StoreMonitor selection=\{state\.selection\}\s*\/>/,
  );
  assert.match(
    storeMonitorSource,
    /export function StoreMonitor/,
  );
  assert.match(
    storeMonitorSource,
    /useProfitabilityBlData\(\)/,
  );
});
