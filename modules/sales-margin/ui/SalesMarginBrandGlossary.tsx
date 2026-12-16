/** Explica la composición de OTRAS con el detalle de marcas agrupadas globalmente y por cadena. */
"use client";

import { useEffect, useState } from "react";
import {
  BookOpen,
  ChevronDown,
  Layers3,
  Store,
  X,
} from "lucide-react";

import type {
  SalesMarginPayload,
  SalesMarginView,
} from "../model/sales-margin-types";
import { salesMarginChainDisplayName } from "../model/sales-margin-view-model";

type SalesMarginBrandGlossaryProps = {
  payload: SalesMarginPayload | null;
  view: SalesMarginView;
};

const groupedBrandSalesFormatter = new Intl.NumberFormat("es-CL", {
  minimumFractionDigits: 0,
  maximumFractionDigits: 2,
});

export default function SalesMarginBrandGlossary({
  payload,
  view,
}: SalesMarginBrandGlossaryProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [section, setSection] = useState<"global" | "chain">("global");

  const chainGroups = payload?.chainBrandGrouping?.chains ?? [];
  const chainBrandCount = chainGroups.reduce(
    (total, group) => total + group.brands.length,
    0,
  );

  useEffect(() => {
    if (!isOpen) return;

    const closeWithEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setIsOpen(false);
    };

    document.addEventListener("keydown", closeWithEscape);
    return () => document.removeEventListener("keydown", closeWithEscape);
  }, [isOpen]);

  return (
    <>
      <button
        type="button"
        className="sales-margin-brand-glossary-trigger"
        onClick={() => {
          setSection(view === "chainBrand" ? "chain" : "global");
          setIsOpen(true);
        }}
        disabled={!payload}
        aria-haspopup="dialog"
      >
        <BookOpen aria-hidden="true" />
        OTRAS · {payload?.brandGrouping.brands.length ?? 0} MARCAS
      </button>

      {isOpen && payload && (
        <div
          className="sales-margin-brand-glossary-backdrop"
          role="presentation"
          onMouseDown={() => setIsOpen(false)}
        >
          <section
            className="sales-margin-brand-glossary"
            role="dialog"
            aria-modal="true"
            aria-labelledby="sales-margin-brand-glossary-title"
            onMouseDown={(event) => event.stopPropagation()}
          >
            <header>
              <div className="sales-margin-brand-glossary-heading">
                <i><BookOpen aria-hidden="true" /></i>
                <div>
                  <small>GLOSARIO DE AGRUPACIÓN</small>
                  <h2 id="sales-margin-brand-glossary-title">
                    Composición de “OTRAS”
                  </h2>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                aria-label="Cerrar glosario"
              >
                <X />
              </button>
            </header>

            <div className="sales-margin-brand-glossary-body">
              <p className="sales-margin-brand-glossary-intro">
                Consulta las marcas con ventas acumuladas inferiores a{" "}
                <b>MM${payload.brandGrouping.thresholdMm}</b>
                {payload.brandGrouping.window.length > 0 && (
                  <>
                    {" "}en la ventana{" "}
                    <b>{payload.brandGrouping.window.join(" · ")}</b>
                  </>
                )}
                .
              </p>

              <nav
                className="sales-margin-brand-glossary-tabs"
                role="tablist"
                aria-label="Nivel de agrupación"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={section === "global"}
                  className={section === "global" ? "active" : ""}
                  onClick={() => setSection("global")}
                >
                  <Layers3 aria-hidden="true" />
                  <span>
                    Vista general
                    <small>Agrupación transversal</small>
                  </span>
                  <b>{payload.brandGrouping.brands.length}</b>
                </button>

                <button
                  type="button"
                  role="tab"
                  aria-selected={section === "chain"}
                  className={section === "chain" ? "active" : ""}
                  onClick={() => setSection("chain")}
                >
                  <Store aria-hidden="true" />
                  <span>
                    Por cadena
                    <small>Composición específica</small>
                  </span>
                  <b>{chainGroups.length}</b>
                </button>
              </nav>

              {section === "global" ? (
                <>
                  <div className="sales-margin-brand-glossary-summary">
                    <span>
                      Marcas agrupadas globalmente
                      <small>Conservan sus ventas dentro de OTRAS</small>
                    </span>
                    <strong>{payload.brandGrouping.brands.length}</strong>
                  </div>

                  <div
                    className="sales-margin-brand-glossary-list"
                    role="list"
                    aria-label="Marcas agrupadas globalmente como OTRAS"
                  >
                    {payload.brandGrouping.brands.map((brand) => (
                      <div key={brand.name} role="listitem">
                        <span>{brand.name}</span>
                        <strong>
                          {groupedBrandSalesFormatter.format(
                            brand.totalSalesMm,
                          )}{" "}
                          MM$
                        </strong>
                      </div>
                    ))}

                    {payload.brandGrouping.brands.length === 0 && (
                      <p>No hay marcas agrupadas para la ventana vigente.</p>
                    )}
                  </div>
                </>
              ) : (
                <>
                  <div className="sales-margin-brand-glossary-summary">
                    <span>
                      Cadenas con agrupación
                      <small>
                        {chainBrandCount} relaciones marca–cadena bajo el umbral
                      </small>
                    </span>
                    <strong>{chainGroups.length}</strong>
                  </div>

                  <div
                    className="sales-margin-brand-glossary-chains"
                    aria-label="Marcas agrupadas como OTRAS por cadena"
                  >
                    {chainGroups.map((group) => {
                      const groupedSales = group.brands.reduce(
                        (total, brand) => total + brand.totalSalesMm,
                        0,
                      );

                      return (
                        <details key={group.chain}>
                          <summary title={group.chain}>
                            <Store aria-hidden="true" />
                            <span>
                              <b>
                                {salesMarginChainDisplayName(group.chain)}
                              </b>
                              <small>
                                {group.brands.length}{" "}
                                {group.brands.length === 1
                                  ? "marca agrupada"
                                  : "marcas agrupadas"}
                              </small>
                            </span>
                            <strong>
                              {groupedBrandSalesFormatter.format(
                                groupedSales,
                              )}{" "}
                              MM$
                            </strong>
                            <ChevronDown aria-hidden="true" />
                          </summary>

                          <div
                            role="list"
                            aria-label={`Marcas agrupadas en ${group.chain}`}
                          >
                            {group.brands.map((brand) => (
                              <div key={brand.name} role="listitem">
                                <span>{brand.name}</span>
                                <strong>
                                  {groupedBrandSalesFormatter.format(
                                    brand.totalSalesMm,
                                  )}{" "}
                                  MM$
                                </strong>
                              </div>
                            ))}
                          </div>
                        </details>
                      );
                    })}

                    {chainGroups.length === 0 && (
                      <p>
                        No hay agrupaciones por cadena para la ventana vigente.
                      </p>
                    )}
                  </div>
                </>
              )}
            </div>

            <footer>
              <small>
                Los montos corresponden a la ventana usada para aplicar la regla
                de agrupación.
              </small>
              <button type="button" onClick={() => setIsOpen(false)}>
                Cerrar
              </button>
            </footer>
          </section>
        </div>
      )}
    </>
  );
}