import { useEffect, useRef, useState } from "react";

import { Toast } from "../components/Toast";
import { useToast } from "../hooks/useToast";
import {
  createAsignatura,
  deleteAsignatura,
  fetchAsignaturas,
  updateAsignatura,
} from "../api/client";
import { PageHeader } from "../components/PageHeader";
import { PaginationControls } from "../components/PaginationControls";
import { useRealtimeRefresh } from "../realtime/useRealtimeRefresh";
import type { Asignatura, PageMeta } from "../types/api";

const defaultMeta: PageMeta = { page: 1, page_size: 20, total: 0, total_pages: 0 };
const emptyForm = { codigo: "", nombre: "" };
const inputCls = "w-full rounded-xl border border-slate-200 px-4 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-orange-400";
const labelCls = "mb-1 block text-xs font-black uppercase tracking-[0.15em] text-slate-500";
const PRIMARY = "#dc661f";

export function AsignaturasPage() {
  const [rows,    setRows]    = useState<Asignatura[]>([]);
  const [meta,    setMeta]    = useState<PageMeta>(defaultMeta);
  const [page,    setPage]    = useState(1);
  const [loading, setLoading] = useState(true);
  const [error,   setError]   = useState("");

  const [search,          setSearch]          = useState("");
  const [searchDebounced, setSearchDebounced] = useState("");
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [modalOpen,  setModalOpen]  = useState(false);
  const [editing,    setEditing]    = useState<Asignatura | null>(null);
  const [form,       setForm]       = useState(emptyForm);
  const [saving,     setSaving]     = useState(false);
  const [formError,  setFormError]  = useState("");

  const [confirmDelete, setConfirmDelete] = useState<Asignatura | null>(null);
  const [deleting,      setDeleting]      = useState(false);
  const { toast, showToast } = useToast();

  const load = async (p: number) => {
    setLoading(true); setError("");
    try {
      const res = await fetchAsignaturas({
        page: p, pageSize: 20,
        search: searchDebounced || undefined,
      });
      setRows(res.items); setMeta(res.meta);
    } catch { setError("No se pudieron cargar las asignaturas."); }
    finally { setLoading(false); }
  };

  useEffect(() => { void load(1); setPage(1); }, [searchDebounced]);
  useEffect(() => { if (page !== 1) void load(page); }, [page]);
  useRealtimeRefresh({ modules: ["asignaturas"], onRefresh: () => void load(page) });

  const handleSearch = (val: string) => {
    setSearch(val);
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => setSearchDebounced(val), 350);
  };

  const openCreate = () => {
    setEditing(null); setForm(emptyForm); setFormError(""); setModalOpen(true);
  };

  const openEdit = (item: Asignatura) => {
    setEditing(item);
    setForm({ codigo: item.codigo, nombre: item.nombre });
    setFormError(""); setModalOpen(true);
  };

  const closeModal = () => { setModalOpen(false); setEditing(null); setForm(emptyForm); setFormError(""); };

  const handleSave = async () => {
    if (!form.codigo.trim() || !form.nombre.trim()) {
      setFormError("Código y nombre son obligatorios."); return;
    }
    setSaving(true); setFormError("");
    try {
      if (editing) {
        await updateAsignatura(editing.id, { codigo: form.codigo.trim(), nombre: form.nombre.trim() });
        showToast("Asignatura actualizada");
      } else {
        await createAsignatura({ codigo: form.codigo.trim(), nombre: form.nombre.trim() });
        showToast("Asignatura creada");
        setPage(1); void load(1);
      }
      void load(page); closeModal();
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { detail?: string } } })?.response?.data?.detail;
      setFormError(msg ?? "Error al guardar.");
    } finally { setSaving(false); }
  };

  const handleDelete = async () => {
    if (!confirmDelete) return;
    setDeleting(true);
    try {
      await deleteAsignatura(confirmDelete.id);
      setConfirmDelete(null); void load(page); showToast("Asignatura eliminada");
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { detail?: string } } })?.response?.data?.detail;
      setError(msg ?? "No se pudo eliminar la asignatura.");
      setConfirmDelete(null);
    } finally { setDeleting(false); }
  };

  return (
    <section>
      <PageHeader
        eyebrow="Catálogo académico"
        title="Asignaturas"
        description="Gestioná el catálogo global de materias. Para asignarlas a una carrera y período, usá el drawer de Materias dentro de Carreras."
      />

      <div className="panel overflow-hidden p-6">

        <div className="mb-5 flex flex-wrap items-center gap-3">
          <input
            type="text"
            className="rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-orange-400 w-72"
            placeholder="Buscar por código o nombre..."
            value={search}
            onChange={(e) => handleSearch(e.target.value)}
          />
          {search && (
            <button onClick={() => { setSearch(""); setSearchDebounced(""); }}
              className="text-xs font-semibold text-slate-400 hover:text-slate-600">
              Limpiar
            </button>
          )}
          <div className="ml-auto">
            <button onClick={openCreate}
              className="rounded-xl px-4 py-2 text-sm font-semibold text-white"
              style={{ background: PRIMARY }}>
              + Nueva asignatura
            </button>
          </div>
        </div>

        {!loading && (
          <p className="mb-3 text-xs text-slate-400">
            {meta.total === 0 ? "Sin resultados"
              : `${meta.total} asignatura${meta.total !== 1 ? "s" : ""}${search ? " con ese filtro" : ""}`}
          </p>
        )}

        {error ? <div className="mb-4 rounded-2xl bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div> : null}

        {loading ? (
          <div className="py-12 text-center text-sm text-slate-400">Cargando...</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full text-left text-sm">
              <thead className="text-xs uppercase tracking-[0.18em] text-slate-500">
                <tr>
                  <th className="pb-3 pr-6">Código</th>
                  <th className="pb-3 pr-6">Nombre</th>
                  <th className="pb-3 pr-6">Carreras asignadas</th>
                  <th className="pb-3" />
                </tr>
              </thead>
              <tbody>
                {rows.map((item) => (
                  <tr key={item.id} className="border-t border-slate-100">
                    <td className="py-4 pr-6 font-mono text-sm font-semibold" style={{ color: PRIMARY }}>
                      {item.codigo}
                    </td>
                    <td className="py-4 pr-6 font-medium text-slate-900">{item.nombre}</td>
                    <td className="py-4 pr-6">
                      {item.carreras && item.carreras.length > 0 ? (
                        <div className="flex flex-wrap gap-1">
                          {item.carreras.map((c) => (
                            <span key={c} className="rounded-full bg-orange-50 px-2 py-0.5 text-xs font-semibold text-orange-700">{c}</span>
                          ))}
                        </div>
                      ) : (
                        <span className="text-xs text-slate-300">—</span>
                      )}
                    </td>
                    <td className="py-4">
                      <div className="flex justify-end gap-2">
                        <button onClick={() => openEdit(item)}
                          className="rounded-lg px-3 py-1 text-xs font-semibold text-slate-600 hover:bg-slate-100">
                          Editar
                        </button>
                        <button onClick={() => setConfirmDelete(item)}
                          className="rounded-lg px-3 py-1 text-xs font-semibold text-red-500 hover:bg-red-50">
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
            No hay asignaturas para ese filtro.
          </div>
        ) : null}

        <PaginationControls
          page={page} totalPages={meta.total_pages} total={meta.total}
          onPrev={() => setPage((c) => Math.max(c - 1, 1))}
          onNext={() => setPage((c) => (c < meta.total_pages ? c + 1 : c))}
        />
      </div>

      {/* ── Modal crear / editar ── */}
      {modalOpen ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-4">
          <div className="w-full max-w-sm rounded-3xl bg-white p-6 shadow-2xl">
            <h2 className="mb-1 text-lg font-bold text-slate-900">
              {editing ? "Editar asignatura" : "Nueva asignatura"}
            </h2>
            <p className="mb-5 text-xs text-slate-400">
              Para vincularla a una carrera, usá el drawer de <strong>Materias y oferta</strong> en Carreras.
            </p>

            <div className="flex flex-col gap-4">
              <div>
                <label className={labelCls}>Código</label>
                <input className={inputCls} placeholder="Ej: MAT-101"
                  value={form.codigo}
                  onChange={(e) => setForm((f) => ({ ...f, codigo: e.target.value }))} />
              </div>
              <div>
                <label className={labelCls}>Nombre</label>
                <input className={inputCls} placeholder="Ej: Álgebra Lineal"
                  value={form.nombre}
                  onChange={(e) => setForm((f) => ({ ...f, nombre: e.target.value }))} />
              </div>
            </div>

            {formError ? <p className="mt-4 text-sm text-red-600">{formError}</p> : null}

            <div className="mt-6 flex justify-end gap-3">
              <button onClick={closeModal}
                className="rounded-xl px-4 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-100">
                Cancelar
              </button>
              <button onClick={() => void handleSave()} disabled={saving}
                className="rounded-xl px-5 py-2 text-sm font-semibold text-white disabled:opacity-60"
                style={{ background: PRIMARY }}>
                {saving ? "Guardando..." : "Guardar"}
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {/* ── Confirmar eliminar ── */}
      {confirmDelete ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-4">
          <div className="w-full max-w-sm rounded-3xl bg-white p-6 shadow-2xl">
            <h2 className="mb-2 text-lg font-bold text-slate-900">Eliminar asignatura</h2>
            <p className="mb-6 text-sm text-slate-600">
              ¿Confirmás eliminar <strong>{confirmDelete.nombre}</strong>?
              Si tiene dictados activos no se podrá eliminar.
            </p>
            <div className="flex justify-end gap-3">
              <button onClick={() => setConfirmDelete(null)}
                className="rounded-xl px-4 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-100">
                Cancelar
              </button>
              <button onClick={() => void handleDelete()} disabled={deleting}
                className="rounded-xl px-5 py-2 text-sm font-semibold text-white disabled:opacity-60"
                style={{ background: "#b91c1c" }}>
                {deleting ? "Eliminando..." : "Eliminar"}
              </button>
            </div>
          </div>
        </div>
      ) : null}

      <Toast toast={toast} />
    </section>
  );
}
