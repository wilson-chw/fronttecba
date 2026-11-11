import { useEffect, useRef, useState } from "react";

import { Toast } from "../components/Toast";
import { useToast } from "../hooks/useToast";
import {
  fetchUsuarios,
  fetchRoles,
  createUsuario,
  updateUsuario,
  toggleUsuarioActivo,
  cambiarPasswordUsuario,
  deleteUsuario,
} from "../api/client";
import { PageHeader } from "../components/PageHeader";
import { PaginationControls } from "../components/PaginationControls";
import type { Usuario, Rol, PageMeta } from "../types/api";

const defaultMeta: PageMeta = { page: 1, page_size: 20, total: 0, total_pages: 0 };
const PRIMARY = "#dc661f";

const ROL_DESC: Record<string, { label: string; permisos: string; color: string; bg: string }> = {
  ADMIN:      { label: "Administrador",  permisos: "Acceso total: usuarios, carreras, ofertas, matriculaciones, asistencias y reportes.", color: "#b91c1c", bg: "#fef2f2" },
  ASISTENTE_ACADEMICO: { label: "Asistente Académico", permisos: "Puede matricular estudiantes, registrar asistencias e importar datos. No gestiona usuarios ni carreras.", color: "#0369a1", bg: "#eff6ff" },
  DOCENTE:    { label: "Docente",        permisos: "Solo ve su horario, pasa lista y registra clases planificadas.", color: "#15803d", bg: "#f0fdf4" },
  DIRECCION:  { label: "Dirección",      permisos: "Acceso de solo lectura a carreras, pensum y reportes. No puede modificar datos.", color: "#6d28d9", bg: "#f5f3ff" },
};
const inputCls = "rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-orange-400";
const fieldCls = "w-full rounded-xl border border-slate-200 px-4 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-orange-400";
const labelCls = "mb-1 block text-xs font-black uppercase tracking-[0.15em] text-slate-500";

type ModalMode = "create" | "edit" | "password" | "delete" | null;

export function UsuariosPage() {
  const [rows, setRows] = useState<Usuario[]>([]);
  const [meta, setMeta] = useState<PageMeta>(defaultMeta);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [searchDebounced, setSearchDebounced] = useState("");
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [roles, setRoles] = useState<Rol[]>([]);
  const [modalMode, setModalMode] = useState<ModalMode>(null);
  const [selected, setSelected] = useState<Usuario | null>(null);

  const [createForm, setCreateForm] = useState({
    nombre_usuario: "", nombre_completo: "", correo: "", password: "", rol_id: "",
  });
  const [editForm, setEditForm] = useState({ nombre_completo: "", correo: "", rol_id: "" });
  const [passwordForm, setPasswordForm] = useState({ password: "" });

  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");
  const { toast, showToast } = useToast();

  const load = async (p: number) => {
    setLoading(true); setError("");
    try {
      const res = await fetchUsuarios({ page: p, pageSize: 20, search: searchDebounced || undefined });
      setRows(res.items);
      setMeta(res.meta);
    } catch {
      setError("No se pudieron cargar los usuarios.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { void fetchRoles().then(setRoles).catch(() => setRoles([])); }, []);
  useEffect(() => { void load(1); setPage(1); }, [searchDebounced]);
  useEffect(() => { if (page !== 1) void load(page); }, [page]);

  const handleSearch = (val: string) => {
    setSearch(val);
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => setSearchDebounced(val), 350);
  };

  const openCreate = () => {
    setCreateForm({ nombre_usuario: "", nombre_completo: "", correo: "", password: "", rol_id: roles[0]?.id.toString() ?? "" });
    setFormError(""); setModalMode("create");
  };
  const openEdit = (u: Usuario) => {
    setSelected(u);
    setEditForm({ nombre_completo: u.nombre_completo, correo: u.correo ?? "", rol_id: u.rol_id?.toString() ?? "" });
    setFormError(""); setModalMode("edit");
  };
  const openPassword = (u: Usuario) => { setSelected(u); setPasswordForm({ password: "" }); setFormError(""); setModalMode("password"); };
  const openDelete = (u: Usuario) => { setSelected(u); setFormError(""); setModalMode("delete"); };
  const closeModal = () => { setModalMode(null); setSelected(null); setFormError(""); };

  const handleCreate = async () => {
    if (!createForm.nombre_usuario.trim() || !createForm.nombre_completo.trim() || !createForm.password || !createForm.rol_id) {
      setFormError("Usuario, nombre, contraseña y rol son obligatorios."); return;
    }
    setSaving(true); setFormError("");
    try {
      await createUsuario({
        nombre_usuario: createForm.nombre_usuario.trim(),
        nombre_completo: createForm.nombre_completo.trim(),
        correo: createForm.correo.trim() || null,
        password: createForm.password,
        rol_id: Number(createForm.rol_id),
      });
      closeModal(); setPage(1); void load(1); showToast("Usuario creado correctamente");
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { detail?: string } } })?.response?.data?.detail;
      setFormError(msg ?? "Error al crear el usuario.");
    } finally { setSaving(false); }
  };

  const handleEdit = async () => {
    if (!editForm.nombre_completo.trim()) { setFormError("El nombre completo es obligatorio."); return; }
    setSaving(true); setFormError("");
    try {
      await updateUsuario(selected!.id, {
        nombre_completo: editForm.nombre_completo.trim(),
        correo: editForm.correo.trim() || null,
        rol_id: editForm.rol_id ? Number(editForm.rol_id) : null,
      });
      closeModal(); void load(page); showToast("Usuario actualizado");
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { detail?: string } } })?.response?.data?.detail;
      setFormError(msg ?? "Error al actualizar.");
    } finally { setSaving(false); }
  };

  const handlePassword = async () => {
    if (passwordForm.password.length < 4) { setFormError("La contraseña debe tener al menos 4 caracteres."); return; }
    setSaving(true); setFormError("");
    try {
      await cambiarPasswordUsuario(selected!.id, passwordForm.password);
      closeModal(); showToast("Contraseña actualizada");
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { detail?: string } } })?.response?.data?.detail;
      setFormError(msg ?? "Error al cambiar la contraseña.");
    } finally { setSaving(false); }
  };

  const handleToggleActivo = async (u: Usuario) => {
    try {
      await toggleUsuarioActivo(u.id, !u.activo);
      void load(page); showToast(u.activo ? "Usuario suspendido" : "Usuario activado");
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { detail?: string } } })?.response?.data?.detail;
      setError(msg ?? "Error al cambiar estado.");
    }
  };

  const handleDelete = async () => {
    if (!selected) return;
    setSaving(true);
    try {
      await deleteUsuario(selected.id);
      closeModal(); void load(page); showToast("Usuario eliminado");
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { detail?: string } } })?.response?.data?.detail;
      setFormError(msg ?? "No se pudo eliminar el usuario.");
    } finally { setSaving(false); }
  };

  return (
    <section>
      <PageHeader
        eyebrow="Usuarios"
        title="Gestión de usuarios"
        description="Administrá secretarias y docentes que acceden al sistema."
      />

      <div className="panel overflow-hidden p-6">

        {/* Filtros */}
        <div className="mb-5 flex flex-wrap items-center gap-2">
          <input
            type="text"
            className={`${inputCls} w-64`}
            placeholder="Buscar por usuario o nombre..."
            value={search}
            onChange={(e) => handleSearch(e.target.value)}
          />
          {search ? (
            <button
              onClick={() => { setSearch(""); setSearchDebounced(""); }}
              className="text-xs font-semibold text-slate-400 hover:text-slate-600"
            >
              Limpiar
            </button>
          ) : null}
          <div className="ml-auto">
            <button
              onClick={openCreate}
              className="rounded-xl px-4 py-2 text-sm font-semibold text-white"
              style={{ background: PRIMARY }}
            >
              + Nuevo usuario
            </button>
          </div>
        </div>

        {!loading && (
          <p className="mb-3 text-xs text-slate-400">
            {meta.total === 0 ? "Sin resultados" : `${meta.total} usuario${meta.total !== 1 ? "s" : ""}`}
          </p>
        )}

        {error ? (
          <div className="mb-4 rounded-2xl bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>
        ) : null}

        {loading ? (
          <div className="py-12 text-center text-sm text-slate-400">Cargando...</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full text-left text-sm">
              <thead className="text-xs uppercase tracking-[0.18em] text-slate-500">
                <tr>
                  <th className="pb-3 pr-6">Usuario</th>
                  <th className="pb-3 pr-6">Nombre completo</th>
                  <th className="pb-3 pr-6">Correo</th>
                  <th className="pb-3 pr-6">Rol</th>
                  <th className="pb-3 pr-6">Estado</th>
                  <th className="pb-3"></th>
                </tr>
              </thead>
              <tbody>
                {rows.map((u) => (
                  <tr key={u.id} className="border-t border-slate-100">
                    <td className="py-4 pr-6 font-mono text-sm font-semibold text-orange-600">
                      {u.nombre_usuario}
                    </td>
                    <td className="py-4 pr-6 text-slate-900">{u.nombre_completo}</td>
                    <td className="py-4 pr-6 text-slate-500 text-xs">{u.correo ?? "—"}</td>
                    <td className="py-4 pr-6">
                      <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs text-slate-600">
                        {u.rol_nombre ?? "—"}
                      </span>
                    </td>
                    <td className="py-4 pr-6">
                      <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${u.activo ? "bg-emerald-50 text-emerald-700" : "bg-red-50 text-red-600"}`}>
                        {u.activo ? "Activo" : "Suspendido"}
                      </span>
                    </td>
                    <td className="py-4">
                      <div className="flex justify-end gap-2">
                        <button
                          onClick={() => openEdit(u)}
                          className="rounded-lg px-3 py-1 text-xs font-semibold text-slate-600 hover:bg-slate-100"
                        >
                          Editar
                        </button>
                        <button
                          onClick={() => openPassword(u)}
                          className="rounded-lg px-3 py-1 text-xs font-semibold text-sky-600 hover:bg-sky-50"
                        >
                          Contraseña
                        </button>
                        <button
                          onClick={() => void handleToggleActivo(u)}
                          className={`rounded-lg px-3 py-1 text-xs font-semibold ${u.activo ? "text-amber-600 hover:bg-amber-50" : "text-emerald-600 hover:bg-emerald-50"}`}
                        >
                          {u.activo ? "Suspender" : "Activar"}
                        </button>
                        <button
                          onClick={() => openDelete(u)}
                          className="rounded-lg px-3 py-1 text-xs font-semibold text-red-500 hover:bg-red-50"
                        >
                          Eliminar
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {!loading && rows.length === 0 && !error ? (
          <div className="rounded-2xl bg-slate-50 px-4 py-8 text-center text-sm text-slate-500">
            No hay usuarios registrados.
          </div>
        ) : null}

        <PaginationControls
          page={page}
          totalPages={meta.total_pages}
          total={meta.total}
          onPrev={() => setPage((c) => Math.max(c - 1, 1))}
          onNext={() => setPage((c) => (c < meta.total_pages ? c + 1 : c))}
        />
      </div>

      {/* Modal — Crear */}
      {modalMode === "create" ? (
        <div className="fixed inset-0 z-50 flex items-start sm:items-center justify-center overflow-y-auto bg-black/40 px-4 py-6">
          <div className="w-full max-w-md rounded-3xl bg-white p-6 shadow-2xl sm:p-8">
            <h2 className="mb-6 text-lg font-bold text-slate-900">Nuevo usuario</h2>
            <div className="flex flex-col gap-4">
              <div>
                <label className={labelCls}>Usuario (login)</label>
                <input className={fieldCls} placeholder="Ej: maria.garcia"
                  value={createForm.nombre_usuario}
                  onChange={(e) => setCreateForm((f) => ({ ...f, nombre_usuario: e.target.value }))} />
              </div>
              <div>
                <label className={labelCls}>Nombre completo</label>
                <input className={fieldCls} placeholder="Ej: María García"
                  value={createForm.nombre_completo}
                  onChange={(e) => setCreateForm((f) => ({ ...f, nombre_completo: e.target.value }))} />
              </div>
              <div>
                <label className={labelCls}>Correo (opcional)</label>
                <input type="email" className={fieldCls} placeholder="Ej: maria@tecba.edu.bo"
                  value={createForm.correo}
                  onChange={(e) => setCreateForm((f) => ({ ...f, correo: e.target.value }))} />
              </div>
              <div>
                <label className={labelCls}>Contraseña inicial</label>
                <input type="password" className={fieldCls} placeholder="Mín. 4 caracteres"
                  value={createForm.password}
                  onChange={(e) => setCreateForm((f) => ({ ...f, password: e.target.value }))} />
              </div>
              <div>
                <label className={labelCls}>Rol</label>
                <select className={fieldCls} value={createForm.rol_id}
                  onChange={(e) => setCreateForm((f) => ({ ...f, rol_id: e.target.value }))}>
                  <option value="">— Seleccionar rol —</option>
                  {roles.map((r) => <option key={r.id} value={r.id}>{ROL_DESC[r.nombre]?.label ?? r.nombre}</option>)}
                </select>
                {createForm.rol_id && (() => {
                  const rol = roles.find((r) => String(r.id) === createForm.rol_id);
                  const desc = rol ? ROL_DESC[rol.nombre] : null;
                  return desc ? (
                    <div className="mt-2 rounded-xl px-3 py-2 text-xs" style={{ background: desc.bg, color: desc.color }}>
                      <strong>{desc.label}:</strong> {desc.permisos}
                    </div>
                  ) : null;
                })()}
              </div>
            </div>
            {formError ? <p className="mt-4 text-sm text-red-600">{formError}</p> : null}
            <div className="mt-6 flex justify-end gap-3">
              <button onClick={closeModal} className="rounded-xl px-4 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-100">
                Cancelar
              </button>
              <button onClick={() => void handleCreate()} disabled={saving}
                className="rounded-xl px-5 py-2 text-sm font-semibold text-white disabled:opacity-60"
                style={{ background: PRIMARY }}>
                {saving ? "Guardando..." : "Guardar"}
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {/* Modal — Editar */}
      {modalMode === "edit" && selected ? (
        <div className="fixed inset-0 z-50 flex items-start sm:items-center justify-center overflow-y-auto bg-black/40 px-4 py-6">
          <div className="w-full max-w-md rounded-3xl bg-white p-6 shadow-2xl sm:p-8">
            <h2 className="mb-1 text-lg font-bold text-slate-900">Editar usuario</h2>
            <p className="mb-5 font-mono text-xs text-slate-400">{selected.nombre_usuario}</p>
            <div className="flex flex-col gap-4">
              <div>
                <label className={labelCls}>Nombre completo</label>
                <input className={fieldCls} value={editForm.nombre_completo}
                  onChange={(e) => setEditForm((f) => ({ ...f, nombre_completo: e.target.value }))} />
              </div>
              <div>
                <label className={labelCls}>Correo (opcional)</label>
                <input type="email" className={fieldCls} value={editForm.correo}
                  onChange={(e) => setEditForm((f) => ({ ...f, correo: e.target.value }))} />
              </div>
              <div>
                <label className={labelCls}>Rol</label>
                <select className={fieldCls} value={editForm.rol_id}
                  onChange={(e) => setEditForm((f) => ({ ...f, rol_id: e.target.value }))}>
                  <option value="">— Sin rol —</option>
                  {roles.map((r) => <option key={r.id} value={r.id}>{ROL_DESC[r.nombre]?.label ?? r.nombre}</option>)}
                </select>
                {editForm.rol_id && (() => {
                  const rol = roles.find((r) => String(r.id) === editForm.rol_id);
                  const desc = rol ? ROL_DESC[rol.nombre] : null;
                  return desc ? (
                    <div className="mt-2 rounded-xl px-3 py-2 text-xs" style={{ background: desc.bg, color: desc.color }}>
                      <strong>{desc.label}:</strong> {desc.permisos}
                    </div>
                  ) : null;
                })()}
              </div>
            </div>
            {formError ? <p className="mt-4 text-sm text-red-600">{formError}</p> : null}
            <div className="mt-6 flex justify-end gap-3">
              <button onClick={closeModal} className="rounded-xl px-4 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-100">
                Cancelar
              </button>
              <button onClick={() => void handleEdit()} disabled={saving}
                className="rounded-xl px-5 py-2 text-sm font-semibold text-white disabled:opacity-60"
                style={{ background: PRIMARY }}>
                {saving ? "Guardando..." : "Guardar"}
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {/* Modal — Cambiar contraseña */}
      {modalMode === "password" && selected ? (
        <div className="fixed inset-0 z-50 flex items-start sm:items-center justify-center overflow-y-auto bg-black/40 px-4 py-6">
          <div className="w-full max-w-sm rounded-3xl bg-white p-5 shadow-2xl sm:p-8">
            <h2 className="mb-1 text-lg font-bold text-slate-900">Cambiar contraseña</h2>
            <p className="mb-5 text-xs text-slate-400">
              Usuario: <span className="font-mono font-semibold">{selected.nombre_usuario}</span>
            </p>
            <div>
              <label className={labelCls}>Nueva contraseña</label>
              <input type="password" className={fieldCls} placeholder="Mín. 4 caracteres"
                value={passwordForm.password}
                onChange={(e) => setPasswordForm({ password: e.target.value })} />
            </div>
            {formError ? <p className="mt-4 text-sm text-red-600">{formError}</p> : null}
            <div className="mt-6 flex justify-end gap-3">
              <button onClick={closeModal} className="rounded-xl px-4 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-100">
                Cancelar
              </button>
              <button onClick={() => void handlePassword()} disabled={saving}
                className="rounded-xl px-5 py-2 text-sm font-semibold text-white disabled:opacity-60"
                style={{ background: PRIMARY }}>
                {saving ? "Cambiando..." : "Cambiar"}
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {/* Modal — Eliminar */}
      {modalMode === "delete" && selected ? (
        <div className="fixed inset-0 z-50 flex items-start sm:items-center justify-center overflow-y-auto bg-black/40 px-4 py-6">
          <div className="w-full max-w-sm rounded-3xl bg-white p-5 shadow-2xl sm:p-8">
            <h2 className="mb-2 text-lg font-bold text-slate-900">Eliminar usuario</h2>
            <p className="mb-6 text-sm text-slate-600">
              ¿Confirmas eliminar a <strong>{selected.nombre_completo}</strong>{" "}
              (<span className="font-mono">{selected.nombre_usuario}</span>)?
              El acceso quedará desactivado permanentemente.
            </p>
            {formError ? <p className="mb-4 text-sm text-red-600">{formError}</p> : null}
            <div className="flex justify-end gap-3">
              <button onClick={closeModal} className="rounded-xl px-4 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-100">
                Cancelar
              </button>
              <button onClick={() => void handleDelete()} disabled={saving}
                className="rounded-xl px-5 py-2 text-sm font-semibold text-white disabled:opacity-60"
                style={{ background: "#ef4444" }}>
                {saving ? "Eliminando..." : "Eliminar"}
              </button>
            </div>
          </div>
        </div>
      ) : null}

      <Toast toast={toast} />
    </section>
  );
}
