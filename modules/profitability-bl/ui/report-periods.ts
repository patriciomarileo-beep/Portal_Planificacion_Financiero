import type { MonthPeriod } from "@/app/components/MonthPeriodFilter";

export type ReportPeriod = MonthPeriod;

export const monthOrder = [
  "ENERO", "FEBRERO", "MARZO", "ABRIL", "MAYO", "JUNIO",
  "JULIO", "AGOSTO", "SEPTIEMBRE", "OCTUBRE", "NOVIEMBRE", "DICIEMBRE",
];

const monthNames = [
  "Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio",
  "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre",
];

export const monthPeriodOptions = monthOrder.map((month, index) => ({
  value: month,
  label: monthNames[index],
}));

export const monthShort: Record<string, string> = {
  ENERO: "Ene", FEBRERO: "Feb", MARZO: "Mar", ABRIL: "Abr",
  MAYO: "May", JUNIO: "Jun", JULIO: "Jul", AGOSTO: "Ago",
  SEPTIEMBRE: "Sep", OCTUBRE: "Oct", NOVIEMBRE: "Nov", DICIEMBRE: "Dic",
};

export const quarterMonths: Record<
  Exclude<ReportPeriod, "ANUAL" | "MES">,
  string[]
> = {
  Q1: ["ENERO", "FEBRERO", "MARZO"],
  Q2: ["ABRIL", "MAYO", "JUNIO"],
  Q3: ["JULIO", "AGOSTO", "SEPTIEMBRE"],
  Q4: ["OCTUBRE", "NOVIEMBRE", "DICIEMBRE"],
};