/** Muestra el detalle de una tienda en un diálogo y coordina su cierre. */
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import type {
  Metric,
  StoreRow,
} from "../domain/store-analysis";
import { openingType } from "../domain/store-classification";
import { money, pct } from "../model/report-formatters";
import {
  monthOrder,
  monthShort,
} from "../model/report-periods";
import { ChartTooltip } from "./ChartTooltip";
import { YoY } from "./YoY";

type StoreModalProps = {
  store: StoreRow;
  onClose: () => void;
};

export function StoreModal({ 
    store, 
    onClose 
}: StoreModalProps) {
  const a26 = store.annual[2026], a27 = store.annual[2027];
  const rows: { label: string; key: keyof Metric; pct?: boolean }[] = [
    { label: "Ventas", key: "sales" },
    { label: "Margen", key: "margin" },
    { label: "Margen / venta", key: "margin", pct: true },
    { label: "Arriendos", key: "rent" },
    { label: "Remuneraciones", key: "payroll" },
    { label: "Costo operacional", key: "operatingCost" },
    { label: "Resultado operacional", key: "operatingResult" },
    { label: "Utilidad", key: "utility" },
    { label: "Four Walls", key: "fourWalls" },
  ];
  const monthly = monthOrder.map((month) => ({
    month: monthShort[month],
    sales26: store.monthly[2026][month]?.sales ?? 0,
    sales27: store.monthly[2027][month]?.sales ?? 0,
  }));
  return (
    <div className="modal-backdrop" role="presentation" onMouseDown={onClose}>
      <section className="store-modal" role="dialog" aria-modal="true" aria-label={`Detalle de ${store.name}`} onMouseDown={(e) => e.stopPropagation()}>
        <div className="modal-head">
          <div><label>DETALLE FOUR WALLS</label><h2>{store.name}</h2><p>#{store.code} · {store.chain} · <b>{openingType(store, 2027)} 2027P</b></p></div>
          <button onClick={onClose} aria-label="Cerrar detalle">×</button>
        </div>
        <div className="modal-grid">
          <div className="modal-table">
            <table>
              <thead><tr><th>CONCEPTO</th><th>2026E</th><th>2027P</th><th>VAR.</th></tr></thead>
              <tbody>{rows.map((row) => {
                const v26 = a26[row.key] as number | null;
                const v27 = a27[row.key] as number | null;
                const n26 = v26 ?? 0, n27 = v27 ?? 0;
                return <tr key={row.label} className={row.key === "fourWalls" ? "total-row" : ""}>
                  <td>{row.label}</td>
                  <td>{row.pct ? `${pct(a26.margin,a26.sales).toFixed(2)}%` : money(n26)}</td>
                  <td className={!row.pct && n27 < 0 ? "neg bold" : ""}>{row.pct ? `${pct(a27.margin,a27.sales).toFixed(2)}%` : money(n27)}</td>
                  <td><YoY current={row.pct ? pct(a27.margin,a27.sales) : n27} prior={row.pct ? pct(a26.margin,a26.sales) : n26} /></td>
                </tr>;
              })}</tbody>
            </table>
            <p className="fw-origin">{a27.fwAvailable ? "Four Walls oficial de columna V." : "Four Walls de respaldo por error/vacío en columna V."}</p>
          </div>
          <div>
            <label>VENTAS MENSUALES</label>
            <div className="modal-chart"><ResponsiveContainer><BarChart data={monthly}>
              <CartesianGrid stroke="#e7ebf1" vertical={false}/><XAxis dataKey="month"/><YAxis tickFormatter={(v) => `${(v/1000).toFixed(0)}`}/>
              <Tooltip content={<ChartTooltip/>}/><Legend/><Bar dataKey="sales26" name="2026E" fill="#9aabc3"/><Bar dataKey="sales27" name="2027P" fill="#285eb2"/>
            </BarChart></ResponsiveContainer></div>
          </div>
        </div>
      </section>
    </div>
  );
}