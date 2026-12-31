import type { UserActivationEmailPreview } from "../../../modules/identity/domain/user-admin";

const allowedRecipients = new Set([
  "alexis.parada@forus.cl",
  "patricio.marileo@forus.cl",
  "fabian.penailillo@forus.cl",
]);

export function buildUserActivationEmailPreview(
  email: string,
  role: string,
): UserActivationEmailPreview | undefined {
  const to = email.trim().toLowerCase();
  if (!allowedRecipients.has(to)) return undefined;

  return {
    to,
    subject: "Tu acceso a Accountability Portal está activo",
    body: [
      "Hola,",
      `Tu acceso a Accountability Portal fue activado con el rol ${role}.`,
      "Ya puedes ingresar con tu cuenta corporativa.",
    ].join("\n\n"),
  };
}