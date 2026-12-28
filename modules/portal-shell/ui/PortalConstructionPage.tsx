/** Presenta el estado de construcción para secciones aún no habilitadas. */
"use client";

import { Building2 } from "lucide-react";

import type { PortalSectionId } from "../model/portal-types";

type PortalConstructionPageProps = {
  portalSection: PortalSectionId;
  groupLabel: string;
  itemLabel: string;
  canViewHome: boolean;
  onOpenHome: () => void;
};

export function PortalConstructionPage({
  portalSection,
  groupLabel,
  itemLabel,
  canViewHome,
  onOpenHome,
}: PortalConstructionPageProps) {
  const isUpcoming = portalSection === "forbox" || portalSection === "risk-matrix";

  return (
    <section className="construction-page">
      <div className="construction-card">
        <i>
          <Building2 />
        </i>
        <label>
          {isUpcoming ? "Planificación Financiera" : groupLabel}
        </label>
        <h1>{itemLabel}</h1>
        <strong>
          {isUpcoming ? "PRÓXIMAMENTE" : "EN CONSTRUCCIÓN"}
        </strong>
        <p>
          Este informe formará parte de Accountability Portal. Su
          estructura y fuentes de datos todavía están en preparación.
        </p>
        {canViewHome && (
          <button type="button" onClick={onOpenHome}>
            VOLVER A LA PORTADA
          </button>
        )}
      </div>
    </section>
  );
}
