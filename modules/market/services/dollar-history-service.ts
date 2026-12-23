/** Obtiene el historial del dólar y
 * concentra el acceso a su fuente
 * de datos. */
import type {
  DollarHistoryPayload,
} from "../domain/dollar-history-data";

type DollarHistoryResponse =
  DollarHistoryPayload & {
    error?: string;
  };

export async function fetchDollarHistory(
  signal?: AbortSignal,
): Promise<DollarHistoryPayload> {
  const response = await fetch(
    "/api/dollar-history",
    { signal },
  );

  const payload =
    await response.json() as DollarHistoryResponse;

  if (!response.ok) {
    throw new Error(
      payload.error ||
        "No fue posible cargar el dólar observado.",
    );
  }

  if (
    !Array.isArray(payload.points) ||
    !payload.points.length ||
    !Array.isArray(payload.months) ||
    !payload.months.length
  ) {
    throw new Error(
      "No hay observaciones disponibles para este período.",
    );
  }

  return payload;
}