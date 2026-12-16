/** Presenta el título del informe y los metadatos de actualización de la fuente. */
type SalesMarginHeroProps = {
  updatedAt: string;
};

export default function SalesMarginHero({
  updatedAt,
}: SalesMarginHeroProps) {
  return (
    <header className="sales-margin-hero">
      <div>
        <label>PLANIFICACIÓN FINANCIERA · PRESUPUESTO 2027</label>
        <h1>
          Venta <em>&amp; Margen</em>
        </h1>
        <p>
          Lectura consolidada por período, canal, marca y clase con datos
          directos de BigQuery.
        </p>
      </div>

      <aside className="sales-margin-hero-meta">
        <b>INFORME EN MM$</b>
        <small>FUENTE · BIGQUERY</small>
        <small>ACTUALIZACIÓN FUENTE · {updatedAt}</small>
      </aside>
    </header>
  );
}