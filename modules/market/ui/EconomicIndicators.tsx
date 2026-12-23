/** Renderiza los indicadores económicos
 * a partir de los datos entregados por los
 * servicios. */
"use client";

import {
  useEffect,
  useState,
} from "react";
import {
  Activity,
  CircleDollarSign,
  Landmark,
  Waves,
} from "lucide-react";

import {
  indicatorDateLabel,
  type MarketIndicator,
} from "../domain/indicator-data";
import {
  fetchMarketIndicators,
} from "../services/market-indicators-service";



export function EconomicIndicators() {
  const [indicators, setIndicators] = useState<MarketIndicator[]>([]);
  const [indicatorError, setIndicatorError] = useState(false);
  const [indicatorsLoading, setIndicatorsLoading] = useState(true);

  useEffect(() => {
    const controller = new AbortController();

  fetchMarketIndicators(controller.signal)
    .then((valid) => {
      setIndicators(valid);
      setIndicatorError(valid.length < 4);
    })
    .catch((error: unknown) => {
      if (
        !(error instanceof DOMException) ||
        error.name !== "AbortError"
      ) {
        setIndicatorError(true);
      }
    })
    .finally(() => {
      setIndicatorsLoading(false);
    });

    return () => controller.abort();
  }, []);

  const icons = {
    dolar: CircleDollarSign,
    uf: Landmark,
    petroleo: Waves,
    cobre: Activity,
  };
  const indicatorDefinitions: { id: MarketIndicator["id"]; label: string; unit: string }[] = [
    { id: "dolar", label: "Dólar observado", unit: "CLP" },
    { id: "uf", label: "Unidad de Fomento", unit: "CLP" },
    { id: "petroleo", label: "Petróleo Brent", unit: "USD/barril" },
    { id: "cobre", label: "Libra de cobre", unit: "USD/lb" },
  ];
  const indicatorsById = new Map(indicators.map((indicator) => [indicator.id, indicator]));
  const numberFormat = (indicator: MarketIndicator) => new Intl.NumberFormat("es-CL", {
    minimumFractionDigits: indicator.id === "uf" ? 2 : 2,
    maximumFractionDigits: 2,
  }).format(indicator.value);
  const chartPoints = (history: number[]) => {
    if (!history.length) return "";
    const low = Math.min(...history);
    const high = Math.max(...history);
    const range = high - low || 1;
    return history.map((value, index) => `${(index / Math.max(history.length - 1, 1)) * 100},${34 - ((value - low) / range) * 30}`).join(" ");
  };

  return <div className="economic-panel">
    <div className="economic-panel-head"><div><small>PULSO ECONÓMICO</small><h2>Indicadores diarios</h2></div><span className={indicatorError ? "partial" : ""}><i /> {indicatorError ? "Disponibilidad parcial" : "Datos actualizados"}</span></div>
    <div className="economic-grid">
      {indicatorsLoading ? Array.from({ length: 4 }, (_, index) => <article className="economic-card loading" key={index}><span /><b /><i /></article>) : indicatorDefinitions.map((definition) => {
        const indicator = indicatorsById.get(definition.id);
        const Icon = icons[definition.id];
        if (!indicator) return <article className="economic-card unavailable" key={definition.id}>
          <div className="economic-card-title"><i><Icon /></i><span><b>{definition.label}</b><small>{definition.unit}</small></span></div>
          <strong>Dato no disponible</strong>
          <div className="economic-trend"><span>Sin conexión</span><small>con la fuente</small></div>
          <time>Fuente temporalmente no disponible</time>
        </article>;
        const hasTrend = indicator.history.length > 1;
        const direction = indicator.change > 0.001 ? "up" : indicator.change < -0.001 ? "down" : "flat";
        return <article className={`economic-card ${direction}`} key={indicator.id}>
          <div className="economic-card-title"><i><Icon /></i><span><b>{indicator.label}</b><small>{indicator.unit}</small></span></div>
          <strong>{indicator.id === "dolar" || indicator.id === "uf" ? "$" : "US$"} {numberFormat(indicator)}</strong>
          <div className="economic-trend"><span>{hasTrend ? `${indicator.change >= 0 ? "+" : ""}${indicator.change.toFixed(2)}%` : "Último dato"}</span><small>{hasTrend ? "vs. dato anterior" : "disponible"}</small></div>
          <svg viewBox="0 0 100 38" preserveAspectRatio="none" aria-hidden="true"><polyline points={chartPoints(indicator.history)} /></svg>
          <time dateTime={indicator.date}>{indicatorDateLabel(indicator.date)}</time>
        </article>;
        })}
    </div>
    <div className="economic-source"><span>{indicatorError ? "Algunos indicadores no están disponibles temporalmente." : "Valores referenciales · última observación disponible"}</span><a href="https://www.bcentral.cl/es/areas/estadisticas" target="_blank" rel="noreferrer">BCCh</a><a href="https://fred.stlouisfed.org/series/DCOILBRENTEU" target="_blank" rel="noreferrer">FRED</a></div>
  </div>;
}