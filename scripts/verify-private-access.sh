#!/usr/bin/env bash
set -euo pipefail

: "${CLOUD_RUN_NAME:?Falta CLOUD_RUN_NAME}"
: "${GCP_PROJECT_ID:?Falta GCP_PROJECT_ID}"
: "${GCP_REGION:?Falta GCP_REGION}"

# Sin una configuración explícita, se exige acceso interno.
ENFORCED=${PRIVATE_INGRESS_ENFORCED:-true}
case "$ENFORCED" in
  true|false) ;;
  *) echo "ERROR: PRIVATE_INGRESS_ENFORCED debe ser true o false." >&2; exit 1 ;;
esac

INGRESS=$(gcloud run services describe "$CLOUD_RUN_NAME" \
  --project "$GCP_PROJECT_ID" --region "$GCP_REGION" \
  --format="value(metadata.annotations.'run.googleapis.com/ingress')")
IAP=$(gcloud run services describe "$CLOUD_RUN_NAME" \
  --project "$GCP_PROJECT_ID" --region "$GCP_REGION" \
  --format="value(metadata.annotations.'run.googleapis.com/iap-enabled')")

echo "ingress=${INGRESS} iap-enabled=${IAP} private-ingress-enforced=${ENFORCED}"

if [[ "$IAP" != "true" ]]; then
  echo "ERROR: IAP debe estar activo en el servicio Cloud Run." >&2
  exit 1
fi

case "$INGRESS" in
  internal)
    echo "OK: acceso interno e IAP activo."
    ;;
  all|internal-and-cloud-load-balancing)
    if [[ "$ENFORCED" == "true" ]]; then
      echo "ERROR: ingress debe ser 'internal' (acceso solo por el LB interno)." >&2
      exit 1
    fi
    echo "AVISO: ingress=${INGRESS}; el corte a acceso interno sigue pendiente."
    echo "OK: transición permitida por PRIVATE_INGRESS_ENFORCED=false, con IAP activo."
    ;;
  *)
    echo "ERROR: no se pudo verificar un ingress válido del servicio Cloud Run." >&2
    exit 1
    ;;
esac
