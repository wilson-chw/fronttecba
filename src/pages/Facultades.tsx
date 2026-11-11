import { useEffect, useState } from "react";
import { Building2, Pencil, Trash2 } from "lucide-react";
import { Toast } from "../components/Toast";
import { useToast } from "../hooks/useToast";
import { createFacultad, deleteFacultad, fetchFacultades, updateFacultad } from "../api/client";
import { PageHeader } from "../components/PageHeader";
import { PaginationControls } from "../components/PaginationControls";
import { useRealtimeRefresh } from "../realtime/useRealtimeRefresh";
import type { Facultad, PageMeta } from "../types/api";

const PRIMARY     = "#dc661f";
const ACCENT_PALETTE = [
  { light: "#eff6ff", border: "#3b82f6", dark: "#1d4ed8" },
  { light: "#f0fdf4", border: "#16a34a", dark: "#166534" },
  { light: "#fdf4ff", border: "#9333ea", dark: "#7e22ce" },
  { light: "#fff7ed", border: "#ea580c", dark: "#9a3412" },
  { light: "#fff1f2", border: "#e11d48", dark: "#9f1239" },
];
const defaultMeta: PageMeta = { page: 1, page_size: 20, total: 0, total_pages: 0 };
const emptyForm   = { codigo: "", nombre: "", descripcion: "" };
const inputCls    = "w-full rounded-xl border border-slate-200 px-4 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-orange-400";
const labelCls    = "mb-1 block text-xs font-black uppercase tracking-[0.15em] text-slate-500";

export function FacultadesPage() {
  const [rows,    setRows]    = useState<Facultad[]>([]);
  const [meta,    setMeta]    = useState<PageMeta>(defaultMeta);
  const [page,    setPage]    = useState(1);
  const [loading, setLoading] = useState(true);
  const [error,   setError]   = useState("");

  const [modalOpen,  setModalOpen]  = useState(false);
  const [editing,    setEditing]    = useState<Facultad | null>(null);
  const [form,       setForm]       = useState(emptyForm);
  const [saving,     setSaving]     = useState(false);
  const [formError,  setFormError]  = useState("");

  const [confirmDelete,  setConfirmDelete]  = useState<Facultad | null>(null);
  const [confirmDelete2, setConfirmDelete2] = useState(false);
  const [deleting,       setDeleting]       = useState(false);

  const { toast, showToast } = useToast();

  const load = async (p: number) => {
    setLoading(true); setError("");
    try {
      const res = await fetchFacultades({ page: p, pageSize: 20, soloActivas: false });
      setRows(res.items); setMeta(res.meta);
    } catch { setError("No se pudieron cargar las facultades."); }
    finally { setLoading(false); }
  };

  useEffect(() => { void load(page); }, [page]);
  useRealtimeRefresh({ modules: ["facultades"], onRefresh: () => void load(page) });

  const openCreate = () => {
    setEditing(null); setForm(emptyForm); setFormError(""); setModalOpen(true);
  };

  const openEdit = (item: Facultad) => {
    setEditing(item);
    setForm({ codigo: item.codigo, nombre: item.nombre, descripcion: item.descripcion ?? "" });
    setFormError(""); setModalOpen(true);
  };

  const closeModal = () => {
    setModalOpen(false); setEditing(null); setForm(emptyForm); setFormError("");
  };

  const handleSave = async () => {
    if (!form.codigo.trim() || !form.nombre.trim()) {
      setFormError("Código y nombre son obligatorios."); return;
    }
    setSaving(true); setFormError("");
    try {
      const payload = {
        codigo:      form.codigo.trim().toUpperCase(),
        nombre:      form.nombre.trim(),
        descripcion: form.descripcion.trim() || null,
      };
      const isEdit = !!editing;
      isEdit ? await updateFacultad(editing.id, payload) : await createFacultad(payload);
      closeModal();
      void load(isEdit ? page : 1);
      if (!isEdit) setPage(1);
      showToast(isEdit ? "Facultad actualizada" : "Facultad creada correctamente");
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { detail?: string } } })?.response?.data?.detail;
      setFormError(msg ?? "Error al guardar. Intentá de nuevo.");
    } finally { setSaving(false); }
  };

  const handleDelete = async () => {
    if (!confirmDelete) return;
    setDeleting(true);
    try {
      await deleteFacultad(confirmDelete.id);
      setConfirmDelete(null); setConfirmDelete2(false); void load(page);
      showToast("Facultad eliminada");
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { detail?: string } } })?.response?.data?.detail;
      setError(msg ?? "No se pudo eliminar la facultad.");
      setConfirmDelete(null); setConfirmDelete2(false);
    } finally { setDeleting(false); }
  };

  return (
    <section>
      <PageHeader
        eyebrow="Estructura académica"
        title="Facultades"
        description="Administrá las facultades de la institución. Las carreras pueden asignarse a una facultad."
      />

      <div className="panel p-6">
        <div className="mb-6 flex items-center justify-between">
          <span className="text-sm text-slate-500">{meta.total} facultad{meta.total !== 1 ? "es" : ""} registrada{meta.total !== 1 ? "s" : ""}</span>
          <button
            onClick={openCreate}
            className="rounded-xl px-4 py-2 text-sm font-semibold text-white"
            style={{ background: PRIMARY }}>
            + Nueva facultad
          </button>
        </div>

        {error ? (
          <div className="mb-4 rounded-2xl bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>
        ) : null}

        {loading ? (
          <div className="py-12 text-center text-sm text-slate-400">Cargando...</div>
        ) : (
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {rows.map((item, idx) => {
              const color = ACCENT_PALETTE[idx % ACCENT_PALETTE.length];
              return (
                <article
                  key={item.id}
                  className="flex flex-col rounded-2xl bg-white p-5 transition-shadow duration-200 hover:shadow-md"
                  style={{
                    boxShadow: "0 1px 4px rgba(0,0,0,0.06)",
                    border: "1px solid #e2e8f0",
                    borderLeft: `3px solid ${color.border}`,
                  }}>
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <div
                        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl"
                        style={{ background: color.light }}>
                        <Building2 size={17} style={{ color: color.border }} />
                      </div>
                      <div>
                        <span
                          className="block text-[11px] font-bold uppercase tracking-[0.15em]"
                          style={{ color: color.dark }}>
                          {item.codigo}
                        </span>
                        {!item.activo && (
                          <span className="rounded-full bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-400">
                            Inactiva
                          </span>
                        )}
                      </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-1">
                      <button
                        onClick={() => openEdit(item)}
                        className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700"
                        title="Editar">
                        <Pencil size={13} />
                      </button>
                      <button
                        onClick={() => { setConfirmDelete(item); setConfirmDelete2(false); }}
                        className="rounded-lg p-1.5 text-slate-300 transition-colors hover:bg-red-50 hover:text-red-500"
                        title="Eliminar">
                        <Trash2 size={13} />
                      </button>
                    </div>
                  </div>
                  <h3 className="mt-3 text-sm font-bold leading-snug text-slate-900">{item.nombre}</h3>
                  {item.descripcion ? (
                    <p className="mt-1.5 text-xs leading-relaxed text-slate-500 line-clamp-2">
                      {item.descripcion}
                    </p>
                  ) : (
                    <p className="mt-1.5 text-xs italic text-slate-300">Sin descripción</p>
                  )}
                </article>
              );
            })}
          </div>
        )}

        {!loading && rows.length === 0 && !error ? (
          <div className="flex flex-col items-center py-16 text-center">
            <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-slate-100">
              <Building2 size={28} className="text-slate-300" />
            </div>
            <p className="text-sm font-semibold text-slate-600">No hay facultades registradas</p>
            <p className="mt-1 text-xs text-slate-400">Creá la primera facultad para organizar las carreras</p>
            <button
              onClick={openCreate}
              className="mt-5 rounded-xl px-5 py-2.5 text-sm font-semibold text-white transition-opacity hover:opacity-90"
              style={{ background: PRIMARY }}>
              + Nueva facultad
            </button>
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

      {/* ── MODAL CREAR/EDITAR ─────────────────────────────────────────────── */}
      {modalOpen ? (
        <div className="fixed inset-0 z-50 flex items-start sm:items-center justify-center overflow-y-auto bg-black/40 px-4 py-6">
          <div className="w-full max-w-md overflow-hidden rounded-3xl bg-white shadow-2xl">
            {/* Header */}
            <div className="flex items-center gap-3 border-b border-slate-100 px-6 py-5">
              <div
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl"
                style={{ background: "#fff7f0" }}>
                <Building2 size={20} style={{ color: PRIMARY }} />
              </div>
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  {editing ? "Editar facultad" : "Nueva facultad"}
                </h2>
                <p className="text-xs text-slate-400">
                  {editing ? `Editando ${editing.nombre}` : "Completá los datos de la nueva facultad"}
                </p>
              </div>
            </div>
            {/* Body */}
            <div className="flex flex-col gap-4 p-6">
              <div>
                <label className={labelCls}>Código</label>
                <input
                  className={inputCls}
                  placeholder="Ej: FAC-SIS"
                  value={form.codigo}
                  onChange={(e) => setForm((f) => ({ ...f, codigo: e.target.value }))}
                />
              </div>
              <div>
                <label className={labelCls}>Nombre</label>
                <input
                  className={inputCls}
                  placeholder="Ej: Facultad de Informática"
                  value={form.nombre}
                  onChange={(e) => setForm((f) => ({ ...f, nombre: e.target.value }))}
                />
              </div>
              <div>
                <label className={labelCls}>Descripción (opcional)</label>
                <textarea
                  className={inputCls}
                  rows={3}
                  placeholder="Breve descripción del área..."
                  value={form.descripcion}
                  onChange={(e) => setForm((f) => ({ ...f, descripcion: e.target.value }))}
                />
              </div>
            </div>
            {/* Footer */}
            <div className="flex items-center justify-between border-t border-slate-100 px-6 py-4">
              <div>{formError ? <p className="text-sm text-red-600">{formError}</p> : null}</div>
              <div className="flex gap-3">
                <button
                  onClick={closeModal}
                  className="rounded-xl px-4 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-100">
                  Cancelar
                </button>
                <button
                  onClick={() => void handleSave()}
                  disabled={saving}
                  className="rounded-xl px-5 py-2 text-sm font-semibold text-white disabled:opacity-60"
                  style={{ background: PRIMARY }}>
                  {saving ? "Guardando..." : "Guardar"}
                </button>
              </div>
            </div>
          </div>
        </div>
      ) : null}

      {/* ── CONFIRM ELIMINAR ──────────────────────────────────────────────── */}
      {confirmDelete ? (
        <div className="fixed inset-0 z-50 flex items-start sm:items-center justify-center overflow-y-auto bg-black/40 px-4 py-6">
          <div className="w-full max-w-sm rounded-3xl bg-white p-5 shadow-2xl sm:p-8">
            {!confirmDelete2 ? (
              <>
                <h2 className="mb-2 text-lg font-bold text-slate-900">Eliminar facultad</h2>
                <p className="mb-6 text-sm text-slate-600">
                  ¿Querés eliminar <strong>{confirmDelete.nombre}</strong>?
                </p>
                <div className="flex justify-end gap-3">
                  <button
                    onClick={() => setConfirmDelete(null)}
                    className="rounded-xl px-4 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-100">
                    Cancelar
                  </button>
                  <button
                    onClick={() => setConfirmDelete2(true)}
                    className="rounded-xl px-5 py-2 text-sm font-semibold text-white"
                    style={{ background: PRIMARY }}>
                    Sí, eliminar
                  </button>
                </div>
              </>
            ) : (
              <>
                <h2 className="mb-2 text-lg font-bold text-red-600">⚠ Confirmación final</h2>
                <p className="mb-2 text-sm text-slate-600">
                  Esta acción es <strong>irreversible</strong>. No se podrá eliminar si tiene carreras activas.
                </p>
                <div className="mb-6 rounded-xl bg-red-50 px-4 py-3 text-sm font-bold text-red-700">
                  {confirmDelete.nombre} ({confirmDelete.codigo})
                </div>
                <div className="flex justify-end gap-3">
                  <button
                    onClick={() => setConfirmDelete(null)}
                    className="rounded-xl px-4 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-100">
                    Cancelar
                  </button>
                  <button
                    onClick={() => void handleDelete()}
                    disabled={deleting}
                    className="rounded-xl px-5 py-2 text-sm font-semibold text-white disabled:opacity-60"
                    style={{ background: "#b91c1c" }}>
                    {deleting ? "Eliminando..." : "Eliminar definitivamente"}
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      ) : null}

      <Toast toast={toast} />
    </section>
  );
}
