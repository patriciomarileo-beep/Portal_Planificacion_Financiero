/** Renderiza los estados de error, carga y ausencia de resultados sin controlar su estado. */
import { RefreshCw } from "lucide-react";

type SalesMarginFeedbackProps =
  | {
      variant: "error";
      message: string;
      onRetry: () => void;
    }
  | {
      variant: "loading";
      hasPayload: boolean;
    }
  | {
      variant: "empty";
    };

export default function SalesMarginFeedback(
  props: SalesMarginFeedbackProps,
) {
  if (props.variant === "error") {
    return (
      <div className="sales-margin-state error" role="alert">
        <strong>No pudimos cargar el informe</strong>
        <p>{props.message}</p>
        <button type="button" onClick={props.onRetry}>
          Reintentar
        </button>
      </div>
    );
  }

  if (props.variant === "loading") {
    return (
      <div className="sales-margin-loading-status" role="status">
        <RefreshCw className="spin" />
        {props.hasPayload
          ? "Actualizando datos… Puedes seguir revisando el informe."
          : "Cargando datos… Puedes elegir la vista y el período."}
      </div>
    );
  }

  return (
    <div className="sales-margin-empty">
      No hay registros que coincidan con la búsqueda.
    </div>
  );
}