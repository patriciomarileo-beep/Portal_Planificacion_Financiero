/** Conecta la administración de usuarios con la estructura de informes del portal. */
"use client";

import { UsersAdmin } from "@/modules/identity/ui/UsersAdmin";

export function PortalUsersReport() {
  return (
    <div className="content">
      <UsersAdmin />
    </div>
  );
}