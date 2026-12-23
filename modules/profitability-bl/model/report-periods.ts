/** Define las reglas de selección de períodos y meses para las vistas B&L. */
import type { Year } from "../domain/store-analysis";

export const years: Year[] = [2023, 2024, 2025, 2026, 2027];

export const yearLabel = (year: Year) =>
  ({
    2023: "2023R",
    2024: "2024R",
    2025: "2025R",
    2026: "2026E",
    2027: "2027P",
  })[year];

export const monthOrder: string[] = [
  "ENERO",
  "FEBRERO",
  "MARZO",
  "ABRIL",
  "MAYO",
  "JUNIO",
  "JULIO",
  "AGOSTO",
  "SEPTIEMBRE",
  "OCTUBRE",
  "NOVIEMBRE",
  "DICIEMBRE",
] as const;

export const monthNames = [
  "Enero",
  "Febrero",
  "Marzo",
  "Abril",
  "Mayo",
  "Junio",
  "Julio",
  "Agosto",
  "Septiembre",
  "Octubre",
  "Noviembre",
  "Diciembre",
] as const;

export const monthPeriodOptions = monthOrder.map((month, index) => ({
  value: month,
  label: monthNames[index],
}));

export const monthShort: Record<string, string> = {
  ENERO: "Ene",
  FEBRERO: "Feb",
  MARZO: "Mar",
  ABRIL: "Abr",
  MAYO: "May",
  JUNIO: "Jun",
  JULIO: "Jul",
  AGOSTO: "Ago",
  SEPTIEMBRE: "Sep",
  OCTUBRE: "Oct",
  NOVIEMBRE: "Nov",
  DICIEMBRE: "Dic",
};

export type Quarter =
  | "ANUAL"
  | "Q1"
  | "Q2"
  | "Q3"
  | "Q4";

export type ReportPeriod =
  | Quarter
  | "MES";

export const quarterMonths: Record<
  Exclude<Quarter, "ANUAL">,
  string[]
> = {
  Q1: ["ENERO", "FEBRERO", "MARZO"],
  Q2: ["ABRIL", "MAYO", "JUNIO"],
  Q3: ["JULIO", "AGOSTO", "SEPTIEMBRE"],
  Q4: ["OCTUBRE", "NOVIEMBRE", "DICIEMBRE"],
};
