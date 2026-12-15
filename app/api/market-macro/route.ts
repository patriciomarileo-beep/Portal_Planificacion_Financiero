import { requireMenuAuth } from "../_shared/auth";
import { googleAccessToken } from "../_shared/bigquery";
import { errorResponse, reportError } from "../_shared/http";
import { parseMacroRows } from "../../market/executive/macro-data";
import macroSnapshot from "../../market/executive/macro-snapshot.json";

export const runtime = "nodejs";

const spreadsheetId = "1PTFwixUMaQlJFNrUlUp2JviXmeQ8I-FiUX8YUSt_DSY";
const sourceUrl = `https://docs.google.com/spreadsheets/d/${spreadsheetId}/edit?gid=102334219#gid=102334219`;
const range = "'Macroeconómico'!A1:AU1016";
let cache: { expires: number; payload: unknown } | null = null;

export async function GET(request: Request) {
  const localPreview = process.env.NODE_ENV === "development"
    && ["localhost", "127.0.0.1"].includes(new URL(request.url).hostname);
  if (!localPreview) {
    try { await requireMenuAuth(request, "mercado"); }
    catch (error) { return errorResponse(error, "market.macro.auth"); }
  }
  if (cache && cache.expires > Date.now()) return Response.json(cache.payload, { headers: { "cache-control": "private, no-store" } });
  try {
    const token = await googleAccessToken(true);
    const response = await fetch(
      `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/${encodeURIComponent(range)}?valueRenderOption=FORMATTED_VALUE`,
      { headers: { authorization: `Bearer ${token}` }, cache: "no-store", signal: AbortSignal.timeout(12000), redirect: "manual" },
    );
    if (!response.ok) throw new Error(`Google Sheets: ${response.status}`);
    const source = await response.json() as { values?: unknown[][] };
    const series = parseMacroRows(source.values ?? []);
    if (!series.some(item => item.points.length)) throw new Error("La hoja Macroeconómico no devolvió observaciones.");
    const payload = { series, source: "Google Sheets · Macroeconómico", sourceUrl, stale: false };
    cache = { expires: Date.now() + 60 * 60 * 1000, payload };
    return Response.json(payload, { headers: { "cache-control": "private, no-store" } });
  } catch (error) {
    const errorId = reportError(error, "market.macro.source");
    return Response.json({
      series: macroSnapshot.series, source: "Copia de Google Sheets · Macroeconómico", sourceUrl, stale: true,
      warning: `Sin conexión en vivo; copia consultada el ${new Intl.DateTimeFormat("es-CL", { dateStyle: "short", timeZone: "America/Santiago" }).format(new Date(macroSnapshot.capturedAt))}.`, errorId,
    }, { headers: { "cache-control": "private, no-store" } });
  }
}

