/** Presenta el detalle financiero de una tienda para los períodos seleccionados. */
import type { StoreRow } from "../domain/store-analysis";
import { openingType } from "../domain/store-classification";
import {
  money,
  pct
} from "../model/report-formatters";
import { YoY } from "./YoY";

type StoreDetailProps = {
  selection: StoreRow[];
};

export function StoreDetail({ selection }: StoreDetailProps ) {
  const rows = selection.map((s) => {
    const m = s.annual[2027];
    const profitability = pct(m.utility, m.sales);
    const group = profitability >= 6 ? "Alta" : profitability >= 2 ? "Media" : "Baja";
    return { ...s, metric: m, profitability, group };
  }).sort((a, b) => b.profitability - a.profitability);
  return (
    <>
      {(["Alta","Media","Baja"] as const).map((group) => {
        const list = rows.filter((r) => r.group === group);
        return (
          <section className={`detail-group group-${group.toLowerCase()}`} key={group}>
            <div className="group-head"><div><h2>Rentabilidad {group}</h2><p>{group === "Alta" ? "Utilidad / venta ≥ 6%" : group === "Media" ? "Utilidad / venta entre 2% y 6%" : "Utilidad / venta < 2%"}</p></div><strong>{list.length} tiendas</strong></div>
            <div className="panel scroll">
              <table className="detail-table">
                <thead><tr><th>TIENDA</th><th>CADENA</th><th>APERTURA</th><th>VENTAS</th><th>MARGEN</th><th>MARGEN / VENTA</th><th>ARRIENDOS</th><th>REMUNERACIONES</th><th>COSTO OPERACIONAL</th><th>RESULTADO OPERACIONAL</th><th>UTILIDAD</th><th>VAR. UTILIDAD</th></tr></thead>
                <tbody>{list.map((s) => <tr key={s.code}>
                  <td><b>{s.name}</b><small>#{s.code}</small></td><td>{s.chain}</td><td><i className="tag">{openingType(s, 2027)}</i></td>
                  <td>{money(s.metric.sales)}</td><td>{money(s.metric.margin)}</td><td><b>{pct(s.metric.margin,s.metric.sales).toFixed(2)}%</b></td>
                  <td>{money(s.metric.rent)}</td><td>{money(s.metric.payroll)}</td><td>{money(s.metric.operatingCost)}</td>
                  <td className={s.metric.operatingResult >= 0 ? "pos" : "neg"}>{money(s.metric.operatingResult)}</td><td className={s.metric.utility >= 0 ? "pos bold" : "neg bold"}>{money(s.metric.utility)}</td>
                  <td><YoY current={s.metric.utility} prior={s.annual[2026].utility} /></td>
                </tr>)}</tbody>
              </table>
            </div>
          </section>
        );
      })}
    </>
  );
}
