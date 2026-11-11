import { useEffect, useState } from "react";

import { createGrupo, deleteGrupo, fetchGruposAdmin, updateGrupo } from "../api/client";
import { PageHeader } from "../components/PageHeader";
import { colorActivo } from "../utils/colors";
import type { Grupo } from "../types/api";

const inputCls = "w-full rounded-xl border border-slate-200 px-4 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-orange-200";
const labelCls = "mb-1 block text-xs font-black uppercase tracking-[0.15em] text-slate-500";
const PRIMARY = "#dc661f";

export function GruposPage() {
  const [rows, setRows]           = useState<Grupo[]>([]);
  const [loading, setLoading]     = useState(true);
  const [error, setError]         = useState("");

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing]     = useState<Grupo | null>(null);
  const [form, setForm]           = useState({ codigo: "", nombre: "", activo: true });
  const [saving, setSaving]       = useState(false);
  const [formError, setFormError] = useState("");

  const [confirmDelete, setConfirmDelete] = useState<Grupo | null>(null);
  const [deleting, setDeleting]           = useState(false);
  const [deleteError, setDeleteError]     = useState("");

  const load = async () => {
    setLoading(true);
    setError("");
    try {
      setRows(await fetchGruposAdmin());
    } catch {
      setError("No se pudieron cargar los grupos.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { void load(); }, []);

  const openCreate = () => {
    setEditing(null);
    setForm({ codigo: "", nombre: "", activo: true });
    setFormError("");
    setModalOpen(true);
  };

  const openEdit = (g: Grupo) => {
    setEditing(g);
    setForm({ codigo: g.codigo, nombre: g.nombre, activo: g.activo });
    setFormError("");
    setModalOpen(true);
  };

  const closeModal = () => {
    setModalOpen(false);
    setEditing(null);
    setFormError("");
  };

  const handleSave = async () => {
    if (!form.codigo.trim()) { setFormError("El código es obligatorio."); return; }
    if (!form.nombre.trim()) { setFormError("El nombre es obligatorio."); return; }
    setSaving(true);
    setFormError("");
    try {
      if (editing) {
        await updateGrupo(editing.id, { codigo: form.codigo.trim(), nombre: form.nombre.trim(), activo: form.activo });
      } else {
        await createGrupo({ codigo: form.codigo.trim(), nombre: form.nombre.trim() });
      }
      closeModal();
      void load();
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { detail?: string } } })?.response?.data?.detail;
      setFormError(msg ?? "Error al guardar.");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!confirmDelete) return;
    setDeleting(true);
    setDeleteError("");
    try {
      await deleteGrupo(confirmDelete.id);
      setConfirmDelete(null);
      void load();
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { detail?: string } } })?.response?.data?.detail;
      setDeleteError(msg ?? "No se pudo eliminar el grupo.");
    } finally {
      setDeleting(false);
    }
  };

  return (
    <section>
      <PageHeader
        eyebrow="Configuración"
        title="Grupos"
        description="Grupos de cursada que se asignan a las aperturas de materias. Ej: Grupo A, Grupo B, Paralelo 1."
      />

      <div className="panel p-6">
        <div className="mb-6 flex items-center justify-between">
          <p className="text-sm text-slate-500">{rows.length} grupos registrados</p>
          <button
            onClick={openCreate}
            className="rounded-xl px-4 py-2 text-sm font-semibold text-white"
            style={{ background: PRIMARY }}
          >
            + Nuevo grupo
          </button>
        </div>

        {error && (
          <div className="mb-4 rounded-2xl bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>
        )}

        {loading ? (
          <div className="py-12 text-center text-sm text-slate-400">Cargando...</div>
        ) : rows.length === 0 ? (
          <div className="rounded-2xl bg-slate-50 px-4 py-8 text-center text-sm text-slate-500">
            No hay grupos registrados. Creá el primero con el botón de arriba.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-100">
                  <th className="py-3 pr-4 text-left text-xs font-black uppercase tracking-[0.12em] text-slate-400">Código</th>
                  <th className="py-3 pr-4 text-left text-xs font-black uppercase tracking-[0.12em] text-slate-400">Nombre</th>
                  <th className="py-3 pr-4 text-left text-xs font-black uppercase tracking-[0.12em] text-slate-400">Estado</th>
                  <th className="py-3 text-right text-xs font-black uppercase tracking-[0.12em] text-slate-400">Acciones</th>
                </tr>
              </thead>
              <tbody>
                {rows.map(g => (
                  <tr key={g.id} className="border-b border-slate-50 hover:bg-slate-50">
                    <td className="py-3 pr-4 font-mono text-xs font-bold text-slate-600">{g.codigo}</td>
                    <td className="py-3 pr-4 font-semibold text-slate-800">{g.nombre}</td>
                    <td className="py-3 pr-4">
                      <span className="rounded-full px-2 py-0.5 text-xs font-semibold"
                        style={{ background: colorActivo(g.activo).bg, color: colorActivo(g.activo).text }}>
                        {g.activo ? "Activo" : "Inactivo"}
                      </span>
                    </td>
                    <td className="py-3 text-right">
                      <button
                        onClick={() => openEdit(g)}
                        className="mr-2 rounded-lg px-3 py-1 text-xs font-semibold text-slate-600 hover:bg-slate-200"
                      >
                        Editar
                      </button>
                      <button
                        onClick={() => { setDeleteError(""); setConfirmDelete(g); }}
                        className="rounded-lg px-3 py-1 text-xs font-semibold text-red-500 hover:bg-red-50"
                      >
                        Eliminar
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Modal crear / editar */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-4">
          <div className="w-full max-w-sm rounded-3xl bg-white p-6 shadow-2xl">
            <h2 className="mb-5 text-lg font-bold text-slate-900">
              {editing ? "Editar grupo" : "Nuevo grupo"}
            </h2>

            <div className="space-y-4">
              <div>
                <label className={labelCls}>Código *</label>
                <input
                  className={inputCls}
                  placeholder="Ej: A, B, P1"
                  value={form.codigo}
                  onChange={e => setForm(f => ({ ...f, codigo: e.target.value.toUpperCase() }))}
                />
              </div>
              <div>
                <label className={labelCls}>Nombre *</label>
                <input
                  className={inputCls}
                  placeholder="Ej: Grupo A, Paralelo 1"
                  value={form.nombre}
                  onChange={e => setForm(f => ({ ...f, nombre: e.target.value }))}
                />
              </div>
              {editing && (
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => setForm(f => ({ ...f, activo: !f.activo }))}
                    className="relative inline-flex h-6 w-11 items-center rounded-full transition-colors"
                    style={{ background: form.activo ? PRIMARY : "#cbd5e1" }}
                  >
                    <span
                      className="inline-block h-4 w-4 transform rounded-full bg-white transition-transform"
                      style={{ transform: form.activo ? "translateX(22px)" : "translateX(2px)" }}
                    />
                  </button>
                  <label className="text-sm font-semibold text-slate-700">
                    {form.activo ? "Activo" : "Inactivo"}
                  </label>
                </div>
              )}
            </div>

            {formError && <p className="mt-4 text-sm text-red-600">{formError}</p>}

            <div className="mt-6 flex justify-end gap-3">
              <button onClick={closeModal} className="rounded-xl px-4 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-100">
                Cancelar
              </button>
              <button
                onClick={() => void handleSave()}
                disabled={saving}
                className="rounded-xl px-5 py-2 text-sm font-semibold text-white disabled:opacity-60"
                style={{ background: PRIMARY }}
              >
                {saving ? "Guardando..." : "Guardar"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal confirmar eliminar */}
      {confirmDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-4">
          <div className="w-full max-w-sm rounded-3xl bg-white p-6 shadow-2xl">
            <h2 className="mb-2 text-lg font-bold text-slate-900">Eliminar grupo</h2>
            <p className="mb-4 text-sm text-slate-600">
              ¿Confirmás eliminar el grupo <strong>{confirmDelete.nombre}</strong>?
              Si está en uso en alguna apertura de materia no se podrá eliminar.
            </p>
            {deleteError && (
              <div className="mb-4 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{deleteError}</div>
            )}
            <div className="flex justify-end gap-3">
              <button onClick={() => setConfirmDelete(null)} className="rounded-xl px-4 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-100">
                Cancelar
              </button>
              <button
                onClick={() => void handleDelete()}
                disabled={deleting}
                className="rounded-xl px-5 py-2 text-sm font-semibold text-white disabled:opacity-60"
                style={{ background: "#dc2626" }}
              >
                {deleting ? "Eliminando..." : "Eliminar"}
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
