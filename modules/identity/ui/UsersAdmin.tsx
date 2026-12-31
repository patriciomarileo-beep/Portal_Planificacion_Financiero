/** Presenta la administración de usuarios;
 * delega las operaciones de datos al servicio
 * correspondiente. */

"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useState,
} from "react";
import {
  AlertTriangle,
  RefreshCw,
  Save,
  Search,
} from "lucide-react";

import {
  displayUserCell,
  hiddenUserColumns,
  isActiveUserValue,
  type UserDraft,
  type UserRow,
  type UserActivationEmailPreview
} from "../domain/user-admin";
import {
  fetchUsers,
  updateUser,
} from "../services/users-service";


export function UsersAdmin () {
  const [users, setUsers] = useState<UserRow[]>([]);
  const [columns, setColumns] = useState<string[]>([]);
  const [keyColumn, setKeyColumn] = useState<string | null>(null);
  const [roleColumn, setRoleColumn] = useState("Rol");
  const [roleOptions, setRoleOptions] = useState<string[]>([]);
  const [activeColumn, setActiveColumn] = useState("Activo");
  const [query, setQuery] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);
  const [drafts, setDrafts] = useState<Record<string, UserDraft>>({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState<Record<string, boolean>>({});
  const [error, setError] = useState("");
  const [emailPreview, setEmailPreview] =
    useState<UserActivationEmailPreview | null>(null);

  const loadUsers = useCallback(async (signal: AbortSignal) => {
    setLoading(true);
    setError("");
    try {
      const payload = await fetchUsers(page, search, signal);
      if (signal.aborted) return;
      setUsers(payload.rows);
      setColumns(payload.columns);
      setKeyColumn(payload.keyColumn);
      setRoleColumn(payload.roleColumn);
      setRoleOptions(payload.roleOptions);
      setActiveColumn(payload.activeColumn);
      setHasMore(Boolean(payload.hasMore));
    } catch (err) {
      if (signal.aborted) return;
      setError(err instanceof Error ? err.message : "No se pudo cargar usuarios.");
    } finally {
      if (!signal.aborted) setLoading(false);
    }
  }, [page, search]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setPage(1);
      setSearch(query.trim());
    }, 350);
    return () => window.clearTimeout(timer);
  }, [query]);

  useEffect(() => {
    const controller = new AbortController();
    const timer = window.setTimeout(() => void loadUsers(controller.signal), 0);
    return () => { window.clearTimeout(timer); controller.abort(); };
  }, [loadUsers, refreshKey]);
  const visibleColumns = useMemo(
    () => columns.filter((column) => !hiddenUserColumns.has(column.toLowerCase())),
    [columns],
  );

  const editableValue = (row: UserRow): UserDraft => drafts[row.id] ?? {
    rol: displayUserCell(row.data[roleColumn]),
    activo: isActiveUserValue(row.data[activeColumn]),
  };
  const setDraft = (row: UserRow, patch: Partial<UserDraft>) =>
    setDrafts((current) => ({
      ...current,
      [row.id]: { ...editableValue(row), ...patch },
    }));
  const saveRow = async (row: UserRow) => {
    setEmailPreview(null);
    if (!keyColumn) {
      setError("No hay una columna llave confiable para guardar cambios.");
      return;
    }
    const draft = editableValue(row);
    setSaving((current) => ({ ...current, [row.id]: true }));
    setError("");
    try {
      const { emailPreview: preview } = await updateUser({
        keyColumn,
        keyValue: row.data[keyColumn],
        rol: draft.rol,
        activo: draft.activo,
      });
      setEmailPreview(preview ?? null);
      setUsers((current) => current.map((item) => item.id === row.id
        ? { ...item, data: { ...item.data, [roleColumn]: draft.rol, [activeColumn]: draft.activo } }
        : item));
      setDrafts((current) => {
        const next = { ...current };
        delete next[row.id];
        return next;
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo guardar el usuario.");
    } finally {
      setSaving((current) => ({ ...current, [row.id]: false }));
    }
  };

  const activeCount = users.filter((row) => isActiveUserValue(row.data[activeColumn])).length;
  const pendingCount = Object.keys(drafts).length;

  return (
    <>
      <div className="title">
        <div><i>06</i><span><h2>Usuarios</h2><p>Registros de Personas</p></span></div>
        <div className="title-actions">
          <strong>{pendingCount} cambios pendientes</strong>
          <button className="export-button" onClick={() => setRefreshKey(current => current + 1)} disabled={loading}><RefreshCw className={loading ? "spin" : ""} /> SINCRONIZAR</button>
        </div>
      </div>
      <section className="users-kpis">
        <article><label>REGISTROS EN PÁGINA</label><strong>{users.length}</strong><span>Página {page}</span></article>
        <article><label>USUARIOS ACTIVOS EN PÁGINA</label><strong>{activeCount}</strong><span>{users.length ? ((activeCount / users.length) * 100).toFixed(1) : "0.0"}% de esta página</span></article>
      </section>
      {error && <div className="data-warning"><AlertTriangle /><span>{error}</span></div>}
      {emailPreview && (
        <section className="panel" role="status" aria-label="Correo simulado">
          <div className="monitor-head">
            <div>
              <h3>Correo simulado</h3>
              <p><strong>Para</strong> {emailPreview.to}</p>
              <p><strong>Asunto</strong> {emailPreview.subject}</p>
              <p style={{ whiteSpace: "pre-line" }}>{emailPreview.body}</p>
            </div>
          </div>
        </section>
      )}
      <section className="panel users-panel">
        <div className="monitor-head">
          <div><label>ADMINISTRACION</label><h3>Roles y estado de acceso</h3></div>
          <div className="users-search"><Search /><input value={query} maxLength={200} onChange={(e) => setQuery(e.target.value)} placeholder="BUSCAR USUARIO, RUT, EMAIL O ROL..." aria-label="Buscar usuarios" /></div>
        </div>
        <div className="scroll users-scroll">
          <table className="detail-table compact-table users-table">
            <thead>
              <tr>
                {visibleColumns.map((column) => <th key={column}>{column}</th>)}
                <th>ACCION</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={visibleColumns.length + 1}>Cargando usuarios...</td></tr>
              ) : users.length ? users.map((row) => {
                const draft = editableValue(row);
                const changed = Boolean(drafts[row.id]);
                return (
                  <tr key={row.id}>
                    {visibleColumns.map((column) => {
                      if (column === roleColumn) {
                        return (
                          <td key={column}>
                            <select className="user-role-input" value={draft.rol} onChange={(e) => setDraft(row, { rol: e.target.value })}>
                              <option value="">Selecciona un rol</option>
                              {draft.rol && !roleOptions.includes(draft.rol) && <option value={draft.rol} disabled>{draft.rol} (no disponible)</option>}
                              {roleOptions.map((role) => <option key={role} value={role}>{role}</option>)}
                            </select>
                          </td>
                        );
                      }
                      if (column === activeColumn) {
                        return (
                          <td key={column}>
                            <label className="active-toggle">
                              <input type="checkbox" checked={draft.activo} onChange={(e) => setDraft(row, { activo: e.target.checked })} />
                              <span>{draft.activo ? "Activo" : "Inactivo"}</span>
                            </label>
                          </td>
                        );
                      }
                      return <td key={column}>{displayUserCell(row.data[column])}</td>;
                    })}
                    <td>
                      <button className="save-user-button" onClick={() => void saveRow(row)} disabled={!changed || saving[row.id] || !keyColumn}>
                        <Save /> {saving[row.id] ? "GUARDANDO" : "GUARDAR"}
                      </button>
                    </td>
                  </tr>
                );
              }) : (
                <tr><td colSpan={visibleColumns.length + 1}>No hay usuarios para la busqueda actual.</td></tr>
              )}
            </tbody>
          </table>
        </div>
        <div className="users-pagination" aria-label="Paginación de usuarios">
          <button type="button" onClick={() => setPage(current => Math.max(1, current - 1))} disabled={loading || query.trim() !== search || page === 1}>Anterior</button>
          <span>Página {page}</span>
          <button type="button" onClick={() => setPage(current => current + 1)} disabled={loading || query.trim() !== search || !hasMore || page >= 9999}>Siguiente</button>
        </div>
      </section>
    </>
  );
}
