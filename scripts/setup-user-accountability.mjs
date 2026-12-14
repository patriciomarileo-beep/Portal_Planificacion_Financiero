import { existsSync, readFileSync } from "node:fs";
import { loadEnvFile } from "node:process";
import { register } from "node:module";
import { localRuntimeEnv } from "./local-runtime-env.mjs";

// Run from the repository root. Uses the same credentials as the portal.
if (existsSync(".env.local")) loadEnvFile(".env.local");
Object.assign(process.env, localRuntimeEnv());
register("./test-typescript-loader.mjs", import.meta.url);
const { accountabilityTable } = await import("../app/api/_shared/accountability.ts");
const { runCompletedQuery } = await import("../app/api/_shared/bigquery-write.ts");
const { parameter } = await import("../app/api/_shared/bigquery.ts");

try {
  const table = accountabilityTable();
  const sql = readFileSync(new URL("../sql/setup-user-accountability.sql", import.meta.url), "utf8")
    .replaceAll("forus-cl-planificacion.Planificacion.ft_cl_planificacion_TB_USUARIOS_ING_ACCOUNTABILITY", table);
  if (process.argv.includes("--dry-run")) {
    console.log(sql);
  } else {
    await runCompletedQuery(sql);
    const [project, dataset, name] = table.split(".");
    const result = await runCompletedQuery(
      `SELECT column_name, data_type FROM \`${project}.${dataset}.INFORMATION_SCHEMA.COLUMNS\` WHERE table_name = @table ORDER BY ordinal_position`,
      [parameter("table", "STRING", name)],
    );
    const actual = Object.fromEntries((result.rows || []).map(row => row.f.map(cell => cell.v)));
    const expected = { evento_id: "STRING", operacion_id: "STRING", fecha_evento: "TIMESTAMP", usuario_email: "STRING", usuario_id: "STRING", usuario_nombre: "STRING", usuario_rol: "STRING", accion: "STRING", modulo: "STRING", descripcion: "STRING", recurso: "STRING", registro_id: "STRING", estado: "STRING", ruta: "STRING", metodo: "STRING", datos_anteriores: "JSON", datos_nuevos: "JSON" };
    if (Object.entries(expected).some(([column, type]) => actual[column] !== type)) throw new Error("La tabla existe pero su esquema no coincide con la bitácora. No se modificaron sus columnas.");
    console.log(JSON.stringify({ ok: true, table, columns: Object.keys(actual).length }));
  }
} catch (error) {
  if (/invalid_rapt|invalid_grant/.test(error.message)) console.error("La credencial local venció. Ejecuta gcloud auth application-default login con CLOUDSDK_CONFIG del proyecto y vuelve a ejecutar este instalador.");
  else console.error(error.message);
  process.exitCode = 1;
}
