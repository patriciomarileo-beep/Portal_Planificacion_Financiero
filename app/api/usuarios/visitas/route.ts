import { requireAuth } from "../../_shared/auth";
import { accountabilityTable } from "../../_shared/accountability";
import { parameter, runQuery, tablePath, type BigQueryRowsPayload } from "../../_shared/bigquery";
import { errorResponse, HttpError, json } from "../../_shared/http";

export const runtime = "nodejs";

function validDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || Number(value.slice(0, 4)) < 1900 || Number(value.slice(0, 4)) > 9998) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

export async function GET(request: Request) {
  try {
    await requireAuth(request, true);
    const params = new URL(request.url).searchParams;
    const from = params.get("desde") || "";
    const to = params.get("hasta") || "";
    if ((from && !validDate(from)) || (to && !validDate(to)) || (from && to && from > to)) {
      throw new HttpError(400, "Selecciona un rango de fechas válido.");
    }
    const conditions = [
      from ? "fecha_evento >= TIMESTAMP(@desde, 'America/Santiago')" : "",
      to ? "fecha_evento < TIMESTAMP(DATE_ADD(@hasta, INTERVAL 1 DAY), 'America/Santiago')" : "",
    ].filter(Boolean);
    const result = await runQuery<BigQueryRowsPayload & { jobComplete?: boolean }>(
      `WITH eventos AS (
         SELECT evento_id, fecha_evento, usuario_email, usuario_nombre, usuario_rol, accion, modulo, descripcion, estado
         FROM \`${accountabilityTable()}\`
         ${conditions.length ? `WHERE ${conditions.join("\n         AND ")}` : ""}
         ORDER BY fecha_evento DESC, evento_id DESC LIMIT 501
       ), nombres AS (
         SELECT LOWER(TRIM(mail)) AS email,
           ARRAY_AGG(DISTINCT TRIM(CONCAT(COALESCE(nombre, ''), ' ', COALESCE(apellido_paterno, ''), ' ', COALESCE(apellido_materno, ''))) LIMIT 1)[OFFSET(0)] AS nombre_completo
         FROM \`${tablePath()}\`
         WHERE NULLIF(TRIM(nombre), '') IS NOT NULL
           AND LOWER(TRIM(mail)) IN (SELECT LOWER(TRIM(usuario_email)) FROM eventos)
         GROUP BY email
         HAVING COUNT(DISTINCT TRIM(CONCAT(COALESCE(nombre, ''), ' ', COALESCE(apellido_paterno, ''), ' ', COALESCE(apellido_materno, '')))) = 1
       )
       SELECT e.evento_id, FORMAT_TIMESTAMP('%Y-%m-%dT%H:%M:%E6SZ', e.fecha_evento, 'UTC'),
         e.usuario_email,
         CASE WHEN NULLIF(TRIM(e.usuario_nombre), '') IS NULL OR LOWER(TRIM(e.usuario_nombre)) = LOWER(TRIM(e.usuario_email))
           THEN COALESCE(n.nombre_completo, e.usuario_nombre) ELSE e.usuario_nombre END,
         e.usuario_rol, e.accion, e.modulo, e.descripcion, e.estado
       FROM eventos e LEFT JOIN nombres n ON LOWER(TRIM(e.usuario_email)) = n.email
       ORDER BY e.fecha_evento DESC, e.evento_id DESC`,
      [...(from ? [parameter("desde", "DATE", from)] : []), ...(to ? [parameter("hasta", "DATE", to)] : [])],
    );
    if (result.jobComplete === false || result.pageToken) throw new Error("La consulta de visitas no terminó. Intenta nuevamente.");
    const rows = result.rows ?? [];
    return json({
      capped: rows.length > 500,
      events: rows.slice(0, 500).map(({ f }) => {
        const [id, date, email, name, role, action, module, description, status] = f.map(cell => String(cell.v ?? ""));
        return { id, date, email, name, role, action, module, description, status };
      }),
    });
  } catch (error) {
    return errorResponse(error, "usuarios.visitas");
  }
}
