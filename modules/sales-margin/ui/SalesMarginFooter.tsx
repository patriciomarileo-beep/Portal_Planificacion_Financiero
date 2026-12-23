"use client";

/** Muestra la fuente, el glosario y la referencia funcional del informe. */
import SalesMarginBrandGlossary from "@/modules/sales-margin/ui/SalesMarginBrandGlossary";
import type {
  SalesMarginPayload,
  SalesMarginView,
} from "@/modules/sales-margin/model/sales-margin-types";

type SalesMarginFooterProps = {
  payload: SalesMarginPayload | null;
  view: SalesMarginView;
};

export default function SalesMarginFooter({
  payload,
  view,
}: SalesMarginFooterProps) {
  return (
    <footer>
      <span>
        <b>FUENTE</b>{" "}
        {payload?.source ??
          "forus-analitica-test-datalake.silver.ft_cl_planificacion_TB_CONSOLIDADA_TOOLBOX_CL"}
      </span>

      <SalesMarginBrandGlossary payload={payload} view={view} />

      <span>Referencia funcional: {payload?.sourceSheet}</span>
    </footer>
  );
}