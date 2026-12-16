/** Obtiene los indicadores de mercado y
 * adapta la respuesta para sus
 * componentes. */
import {
  parseMarketIndicators,
  type MarketIndicator,
} from "../domain/indicator-data";

export async function fetchMarketIndicators(
  signal?: AbortSignal,
): Promise<MarketIndicator[]> {
  const response = await fetch(
    "/api/market-indicators",
    { signal },
  );

  if (!response.ok) {
    throw new Error(
      "Indicadores no disponibles",
    );
  }

  const payload = await response.json() as unknown;

  return parseMarketIndicators(payload);
}