/** Renderiza las tarjetas KPI; recibe valores y variaciones ya calculados. */
import { BarChart3, TrendingDown, TrendingUp } from "lucide-react";

type SalesMarginKpisProps = {
  loading: boolean;
  salesValue: string;
  marginValue: string;
  salesGrowth: number | null;
  marginGrowth: number | null;
  salesGrowthLabel: string;
  marginGrowthLabel: string;
  salesGrowthClass: string;
  marginGrowthClass: string;
};

export default function SalesMarginKpis({
  loading,
  salesValue,
  marginValue,
  salesGrowth,
  marginGrowth,
  salesGrowthLabel,
  marginGrowthLabel,
  salesGrowthClass,
  marginGrowthClass,
}: SalesMarginKpisProps) {
  return (
    <div className="sales-margin-kpis" aria-busy={loading}>
      <article>
        <div className="sales-margin-kpi-head">
          <small>VENTA 2027P</small>
          <BarChart3 />
        </div>
        <div className="sales-margin-kpi-value">
          <b>{salesValue}</b>
          <span>MM$</span>
        </div>
        <div className={`sales-margin-kpi-variation ${salesGrowthClass}`}>
          <small>VAR. 27P / 26E</small>
          <strong>
            {salesGrowth !== null &&
              (salesGrowth < 0 ? <TrendingDown /> : <TrendingUp />)}{" "}
            {salesGrowthLabel}
          </strong>
        </div>
      </article>

      <article>
        <div className="sales-margin-kpi-head">
          <small>MARGEN 2027P</small>
          <BarChart3 />
        </div>
        <div className="sales-margin-kpi-value">
          <b>{marginValue}</b>
          <span>MG %</span>
        </div>
        <div className={`sales-margin-kpi-variation ${marginGrowthClass}`}>
          <small>VAR. 27P / 26E</small>
          <strong>
            {marginGrowth !== null &&
              (marginGrowth < 0 ? <TrendingDown /> : <TrendingUp />)}{" "}
            {marginGrowthLabel}
          </strong>
        </div>
      </article>
    </div>
  );
}