import { NextRequest } from "next/server";

import { requireMenuAuth } from "../../_shared/auth";

import {
  runQuery,
  type BigQueryRowsPayload,
} from "../../_shared/bigquery";

import {
  errorResponse,
  json,
} from "../../_shared/http";

import type {
  BudgetPayload,
  BudgetRow,
} from "@/modules/sales-margin/model/budget-types";

import {
  budgetQuery,
  budgetSourceTable,
} from "./query";

const CACHE_DURATION = 5 * 60 * 1000;

let cache: {
  expiresAt: number;
  payload: BudgetPayload;
} | null = null;

export async function GET(request: NextRequest) {
  try {
    await requireMenuAuth(request, "sales-margin");
  } catch (error) {
    return errorResponse(error, "budget.auth");
  }

  try {
    const force =
      request.nextUrl.searchParams.get("refresh") === "1";

    if (!force && cache && cache.expiresAt > Date.now()) {
      return json(cache.payload);
    }

    const result = await runQuery<BigQueryRowsPayload>(
      budgetQuery,
      [],
      { paginate: true },
    );

    const records = (result.rows ?? []).map((row) =>
      Object.fromEntries(
        (result.schema?.fields ?? []).map(
          (field, index) => [
            field.name,
            row.f[index]?.v,
          ],
        ),
      ),
    );

    const rows: BudgetRow[] = records.map((row) => ({
      periodo: String(row.periodo) as BudgetRow["periodo"],
      origen: String(row.origen) as BudgetRow["origen"],

      mes: Number(row.mes),
      marca: String(row.marca),
      negocio: String(row.negocio),
      cadena: String(row.cadena),
      clase: String(row.clase),

      venta_neta: Number(row.venta_neta ?? 0),
      venta_costo: Number(row.venta_costo ?? 0),
      royalty: Number(row.royalty ?? 0),

      margen_comercial:
        Number(row.margen_comercial ?? 0),

      margen_contabilidad:
        Number(row.margen_contabilidad ?? 0),

      fecha_ejecucion:
        String(row.fecha_ejecucion ?? ""),
    }));

    if (rows.length === 0) {
      throw new Error(
        "La consulta de Presupuesto no devolvió registros.",
      );
    }

    const refreshedAt = rows
      .map((row) => row.fecha_ejecucion)
      .filter(Boolean)
      .sort()
      .at(-1) ?? null;

    const payload: BudgetPayload = {
      rows,
      source: budgetSourceTable,
      refreshedAt,
      unit: "CLP",
    };

    cache = {
      expiresAt: Date.now() + CACHE_DURATION,
      payload,
    };

    return json(payload);
  } catch (error) {
    return errorResponse(error, "budget.query");
  }
}