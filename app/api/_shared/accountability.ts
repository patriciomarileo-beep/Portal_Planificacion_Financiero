import { parameter, validatedTablePath } from "./bigquery";
import { runCompletedQuery } from "./bigquery-write";
import { HttpError } from "./http";
import type { AuthSession } from "./session";

export const defaultAccountabilityTable = "forus-cl-planificacion.Planificacion.ft_cl_planificacion_TB_USUARIOS_ING_ACCOUNTABILITY";
export const accountabilityTable = () => validatedTablePath(process.env.BIGQUERY_ACCOUNTABILITY_TABLE || defaultAccountabilityTable);
type Actor = Pick<AuthSession, "email" | "name" | "personId" | "role">;
export type AuditEvent = {
  action: "LOGIN" | "LOGOUT" | "UPDATE_USER" | "CREATE_PLANNING";
  module: string;
  description: string;
  resource?: string;
  recordId?: string;
  before?: unknown;
  after?: unknown;
  operationId?: string;
  status?: "INICIADO" | "EXITO" | "ERROR" | "NO_CONFIRMADO";
};

export function accountabilityInsert(request: Request, actor: Actor, event: AuditEvent, beforeSql = "PARSE_JSON(@audit_before)") {
  const operationId = event.operationId || crypto.randomUUID();
  return {
    operationId,
    query: `INSERT INTO \`${accountabilityTable()}\`
      (evento_id, operacion_id, fecha_evento, usuario_email, usuario_id, usuario_nombre, usuario_rol,
       accion, modulo, descripcion, recurso, registro_id, estado, ruta, metodo, datos_anteriores, datos_nuevos)
      VALUES (@audit_id, @audit_operation, CURRENT_TIMESTAMP(), @audit_email, @audit_person,
       @audit_name, @audit_role, @audit_action, @audit_module, @audit_description, @audit_resource,
       @audit_record, @audit_status, @audit_path, @audit_method, ${beforeSql}, PARSE_JSON(@audit_after));`,
    parameters: [
      parameter("audit_id", "STRING", crypto.randomUUID()),
      parameter("audit_operation", "STRING", operationId),
      parameter("audit_email", "STRING", actor.email),
      parameter("audit_person", "STRING", actor.personId),
      parameter("audit_name", "STRING", actor.name),
      parameter("audit_role", "STRING", actor.role),
      parameter("audit_action", "STRING", event.action),
      parameter("audit_module", "STRING", event.module),
      parameter("audit_description", "STRING", event.description),
      parameter("audit_resource", "STRING", event.resource || ""),
      parameter("audit_record", "STRING", event.recordId || ""),
      parameter("audit_status", "STRING", event.status || "EXITO"),
      // Query strings, cookies, OAuth credentials and arbitrary headers are never recorded.
      parameter("audit_path", "STRING", new URL(request.url).pathname),
      parameter("audit_method", "STRING", request.method),
      parameter("audit_before", "STRING", JSON.stringify(event.before ?? null)),
      parameter("audit_after", "STRING", JSON.stringify(event.after ?? null)),
    ],
  };
}

export async function recordAccountability(request: Request, actor: Actor, event: AuditEvent) {
  const entry = accountabilityInsert(request, actor, event);
  await runCompletedQuery(entry.query, entry.parameters);
  return entry.operationId;
}

// For streaming writes, preserve a durable intent before calling the
// other system. Outcome reporting must never turn an already-saved record into
// a failed HTTP response, which could cause the user to insert it twice.
export async function beginAccountability(request: Request, actor: Actor, event: AuditEvent) {
  const operationId = crypto.randomUUID();
  try {
    await recordAccountability(request, actor, { ...event, operationId, status: "INICIADO" });
  } catch {
    throw new HttpError(503, "No se pudo registrar la auditoría. No se inició el guardado; intenta nuevamente.");
  }
  return async (status: "EXITO" | "ERROR" | "NO_CONFIRMADO", details: Partial<Pick<AuditEvent, "recordId" | "after">> = {}) => {
    try {
      await recordAccountability(request, actor, { ...event, ...details, operationId, status });
      return true;
    } catch {
      // A minimal recovery log contains no payload or credentials.
      console.error(JSON.stringify({ context: "accountability.outcome", operationId, action: event.action, status }));
      return false;
    }
  };
}
