/** Presenta los valores detallados de un punto seleccionado en los gráficos B&L. */
import { money } from "../model/report-formatters";

type TooltipPayloadItem = {
  dataKey: string;
  name: string;
  value: number;
  payload?: { 
    name?: string 
  };
};

type ChartTooltipProps = {
  active?: boolean;
  payload?: TooltipPayloadItem [];
  label?: string | number;
};

export function ChartTooltip({ 
    active,
    payload,
    label
}: ChartTooltipProps) {
  if (!active || !payload?.length) {
    return null;
  }

  return (
    <div className="tip">
      <b>{payload[0]?.payload?.name || label}</b>

      {payload.map((item) => (
        <span key={item.dataKey}>
          {item.name}:{" "}
          <strong>
            {item.dataKey === "variation"
              ? `${item.value.toFixed(1)}%`
              : money(item.value)}
          </strong>
        </span>
      ))}
    </div>
  );
}