import { clearSessionCookie, readSession } from "../../_shared/session";
import { recordAccountability } from "../../_shared/accountability";
import { errorResponse, json, requireSameOrigin } from "../../_shared/http";
export const runtime = "nodejs";
export async function POST(request: Request) {
  try {
    requireSameOrigin(request);
    const user = await readSession(request.headers.get("cookie"));
    if (user) {
      try {
        await recordAccountability(request, user, { action: "LOGOUT", module: "auth", description: "Cierre de sesión solicitado por el usuario." });
      } catch {
        // Always allow clearing the cookie, including for deactivated users.
        console.error(JSON.stringify({ context: "accountability.logout", status: "NO_CONFIRMADO" }));
      }
    }
    return json({ ok: true }, { headers: { "set-cookie": clearSessionCookie() } });
  } catch (error) { return errorResponse(error, "auth.logout"); }
}
