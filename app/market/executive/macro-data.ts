export type MacroPoint = {
  date: string;
  level: number | null;
  movingAverage: number | null;
  change: number | null;
};

export type MacroSeries = { id: string; label: string; unit: string; points: MacroPoint[] };

const definitions = [
  { id: "ipc", label: "IPC", unit: "índice", dateColumn: 10, valueColumn: 11 },
  { id: "m1", label: "M1", unit: "nivel", dateColumn: 31, valueColumn: 32 },
  { id: "dtc", label: "DTC Forus", unit: "nivel", dateColumn: 31, valueColumn: 35 },
  { id: "imacec", label: "IMACEC", unit: "índice", dateColumn: 31, valueColumn: 38 },
  { id: "ocupados", label: "Ocupados", unit: "personas", dateColumn: 31, valueColumn: 41 },
  { id: "fuerza", label: "Fuerza de Trabajo", unit: "personas", dateColumn: 31, valueColumn: 44 },
] as const;

export function parseMacroCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [], cell = "", quoted = false;
  for (let index = 0; index < text.length; index++) {
    const char = text[index];
    if (char === '"') {
      if (quoted && text[index + 1] === '"') { cell += '"'; index++; }
      else quoted = !quoted;
    } else if (!quoted && (char === "," || char === "\n")) {
      row.push(cell.replace(/\r$/, "")); cell = "";
      if (char === "\n") { rows.push(row); row = []; }
    } else cell += char;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  return rows;
}

function value(raw: unknown): number | null {
  if (typeof raw === "number") return Number.isFinite(raw) ? raw : null;
  const normalized = String(raw ?? "").trim().replace(/\./g, "").replace(",", ".").replace("%", "");
  return /^-?\d+(\.\d+)?$/.test(normalized) ? Number(normalized) : null;
}

function month(raw: unknown): string | null {
  const text = String(raw ?? "").trim();
  if (!/^\d{2}\/\d{4}$/.test(text)) return null;
  const number = Number(text.slice(0, 2));
  return number >= 1 && number <= 12 ? `${text.slice(3)}-${text.slice(0, 2)}` : null;
}

export function parseMacroRows(rows: unknown[][]): MacroSeries[] {
  const maps = definitions.map(() => new Map<string, MacroPoint>());
  let ipcSection = false;
  rows.forEach((row, index) => {
    if (String(row[10] ?? "").trim().toLowerCase() === "fecha") ipcSection = String(row[11] ?? "").trim().toUpperCase() === "IPC";
    definitions.forEach((definition, seriesIndex) => {
      if (definition.id === "ipc" ? !ipcSection : index < 13) return;
      const date = month(row[definition.dateColumn]);
      if (!date) return;
      const level = value(row[definition.valueColumn]);
      // Source rows can show -100% when their level is blank. They are missing observations.
      const movingAverage = level == null ? null : value(row[definition.valueColumn + 1]);
      const change = level == null ? null : value(row[definition.valueColumn + 2]);
      if (level == null && movingAverage == null && change == null) return;
      maps[seriesIndex].set(date, { date, level, movingAverage, change });
    });
  });
  return definitions.map((definition, index) => ({
    id: definition.id, label: definition.label, unit: definition.unit,
    points: [...maps[index].values()].sort((a, b) => a.date.localeCompare(b.date)),
  }));
}

export const parseMacroSource = (text: string): MacroSeries[] => parseMacroRows(parseMacroCsv(text));

export function monthsFromLatest(date: string, count: number) {
  if (!count) return "0000-00";
  const start = new Date(`${date}-01T00:00:00Z`);
  start.setUTCMonth(start.getUTCMonth() - count + 1);
  return start.toISOString().slice(0, 7);
}

