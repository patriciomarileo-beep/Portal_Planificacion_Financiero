/** Define el usuario autenticado que comparten
 * la sesión, la navegación y los módulos
 * protegidos. */

export type AuthUser = {
  email: string;
  name: string;
  role: string;
  personId: string;
};

