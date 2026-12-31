/** Define los tipos y reglas de dominio usados
 * por la administración de usuarios. */

export type UserCell =
  | string
  | number
  | boolean
  | null;

export type UserRow = {
  id: string;
  data: Record<string, UserCell>;
};

export type UsersPayload = {
  columns: string[];
  rows: UserRow[];
  keyColumn: string | null;
  roleColumn: string;
  roleOptions: string[];
  activeColumn: string;
  totalRows: number;
  rowLimit?: number;
  capped?: boolean;
  page?: number;
  pageSize?: number;
  hasMore?: boolean;
  error?: string;
};

export type UserDraft = {
  rol: string;
  activo: boolean;
};

export type UpdateUserInput = {
  keyColumn: string;
  keyValue: UserCell;
  rol: string;
  activo: boolean;
};

export const hiddenUserColumns = new Set([
  "fecha_creacion",
  "sexo",
  "fecha_nacimiento",
  "nacionalidad",
  "username",
  "email_personal",
  "celular",
]);

export function displayUserCell(
  value: UserCell,
): string {
  if (value === null || value === undefined) {
    return "";
  }

  if (typeof value === "boolean") {
    return value ? "Si" : "No";
  }

  return String(value);
}

export function isActiveUserValue(
  value: UserCell,
): boolean {
  if (typeof value === "boolean") {
    return value;
  }

  const normalized = String(value ?? "")
    .trim()
    .toLowerCase();

  return [
    "true",
    "1",
    "si",
    "s",
    "yes",
    "y",
    "activo",
    "activa",
  ].includes(normalized);
}

export type UserActivationEmailPreview = {
  to: string;
  subject: string;
  body: string;
};