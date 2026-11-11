import { useEffect, useState } from "react";
import { AlertTriangle, BookOpen, Info } from "lucide-react";

import {
  createNivelAcademico,
  deleteNivelAcademico,
  fetchNivelesAcademicos,
  updateNivelAcademico,
} from "../api/client";
import { PageHeader } from "../components/PageHeader";
import { Toast } from "../components/Toast";
import { useToast } from "../hooks/useToast";
import type { NivelAcademico } from "../types/api";

const emptyForm = { codigo: "", nombre: "", descripcion: "" };

const CARRERA_COLOR: Record<string, { bg: string; color: string }> = {
  INF: { bg: "#dbeafe", color: "#1d4ed8" },
  ELE: { bg: "#fce7f3", color: "#9d174d" },
  ENF: { bg: "#d1fae5", color: "#065f46" },
  MEC: { bg: "#fff7ed", color: "#c2410c" },
  ADM: { bg: "#ede9fe", color: "#6d28d9" },
  CON: { bg: "#fef3c7", color: "#92400e" },
  TUR: { bg: "#cffafe", color: "#0e7490" },
};

function CarreraChip({ nombre }: { nombre: string }) {
  const codigo = nombre.split(" ")[0].slice(0, 3).toUpperCase();
  const style = CARRERA_COLOR[codigo] ?? { bg: "#f1f5f9", color: "#475569" };
  return (
    <span
      className="inline-block rounded-full px-2.5 py-0.5 text-xs font-bold"
      style={{ background: style.bg, color: style.color }}
    >
      {nombre}
    </span>
  );
}

export function NivelesAcademicosPage() {
  const [rows, setRows]       = useState<NivelAcademico[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError]     = useState("");

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing]     = useState<NivelAcademico | null>(null);
  const [form, setForm]           = useState(emptyForm);
  const [saving, setSaving]       = useState(false);
  const [formError, setFormError] = useState("");

  const [togglingId, setTogglingId]   = useState<number | null>(null);
  const [confirmDel, setConfirmDel]   = useState<NivelAcademico | null>(null);
  const [deleting, setDeleting]       = useState(false);

  const { toast, showToast } = useToast();

  const load = async () => {
    setLoading(true);
    setError("");
    try {
      setRows(await fetchNivelesAcademicos());
    } catch {
      setError("No se pudieron cargar los niveles académicos.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { void load(); }, []);

  const openCreate = () => {
    setEditing(null);
    setForm(emptyForm);
    setFormError("");
    setModalOpen(true);
  };

  const openEdit = (item: NivelAcademico) => {
    setEditing(item);
    setForm({ codigo: item.codigo, nombre: item.nombre, descripcion: item.descripcion ?? "" });
    setFormError("");
    setModalOpen(true);
  };

  const closeModal = () => { setModalOpen(false); setEditing(null); setForm(emptyForm); setFormError(""); };

  const handleSave = async () => {
    if (!form.codigo.trim()) { setFormError("El código es obligatorio."); return; }
    if (!form.nombre.trim()) { setFormError("El nombre es obligatorio."); return; }
    setSaving(true);
    setFormError("");
    try {
      const payload = {
        codigo: form.codigo.trim().toUpperCase(),
        nombre: form.nombre.trim(),
        descripcion: form.descripcion.trim() || null,
      };
      if (editing) {
        await updateNivelAcademico(editing.id, payload);
        showToast("Nivel actualizado");
      } else {
        await createNivelAcademico(payload);
        showToast("Nivel creado correctamente");
      }
      closeModal();
      void load();
    } catch (err: unknown) {
      const detail = (err as { response?: { data?: { detail?: string } } })?.response?.data?.detail;
      setFormError(detail ?? "Error al guardar.");
    } finally {
      setSaving(false);
    }
  };

  const handleToggle = async (item: NivelAcademico) => {
    setTogglingId(item.id);
    try {
      await updateNivelAcademico(item.id, { activo: !item.activo });
      void load();
    } catch {
      setError("No se pudo cambiar el estado.");
    } finally {
      setTogglingId(null);
    }
  };

  const handleDelete = async () => {
    if (!confirmDel) return;
    setDeleting(true);
    try {
      await deleteNivelAcademico(confirmDel.id);
      setConfirmDel(null);
      showToast("Nivel eliminado");
      void load();
    } catch (err: unknown) {
      const detail = (err as { response?: { data?: { detail?: string } } })?.response?.data?.detail;
      setConfirmDel(null);
      setError(detail ?? "No se pudo eliminar el nivel.");
    } finally {
      setDeleting(false);
    }
  };

  const inputCls = "w-full rounded-xl border border-slate-200 px-4 py-2.5 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-orange-400";
  const labelCls = "mb-1 block text-xs font-black uppercase tracking-[0.15em] text-slate-500";

  const sinUso   = rows.filter((r) => r.carreras.length === 0);
  const conUso   = rows.filter((r) => r.carreras.length > 0);

  return (
    <section>
      <PageHeader
        eyebrow="Configuración"
        title="Niveles Académicos"
        description="Los niveles son los semestres, módulos o años de una carrera (ej: Semestre 1, Módulo 2, Año 3). Se usan para indicar en qué etapa de la carrera se dicta cada materia."
      />

      {/* Aviso informativo */}
      <div className="mb-6 flex gap-3 rounded-2xl bg-blue-50 px-4 py-3 text-sm text-blue-700"
        style={{ border: "1px solid #bfdbfe" }}>
        <Info size={16} className="mt-0.5 shrink-0" />
        <span>
          Los niveles académicos se asignan al crear una <strong>Oferta</strong>.
          Un nivel <strong>sin uso</strong> aún no fue asignado a ninguna materia — puede eliminarse si no lo va a usar.
        </span>
      </div>

      {error ? (
        <div className="mb-4 rounded-2xl bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>
      ) : null}

      <div className="mb-6 flex justify-end">
        <button
          onClick={openCreate}
          className="rounded-xl px-4 py-2.5 text-sm font-semibold text-white"
          style={{ background: "#dc661f" }}
        >
          + Nuevo nivel
        </button>
      </div>

      {loading ? (
        <div className="py-16 text-center text-sm text-slate-400">Cargando...</div>
      ) : (
        <div className="flex flex-col gap-10">

          {/* Niveles en uso */}
          {conUso.length > 0 && (
            <div>
              <div className="mb-4 flex items-center gap-3">
                <span className="rounded-full px-3 py-1 text-xs font-black uppercase tracking-widest"
                  style={{ background: "#dcfce7", color: "#15803d", border: "1px solid #bbf7d0" }}>
                  En uso
                </span>
                <span className="text-xs text-slate-400">{conUso.length} nivel{conUso.length !== 1 ? "es" : ""}</span>
              </div>

              <div className="overflow-hidden rounded-2xl bg-white" style={{ border: "1px solid #f1f5f9", boxShadow: "0 2px 8px rgba(0,0,0,0.05)" }}>
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-slate-100 text-left">
                      <th className="px-5 py-3 text-xs font-black uppercase tracking-widest text-slate-400">Código</th>
                      <th className="px-5 py-3 text-xs font-black uppercase tracking-widest text-slate-400">Nombre</th>
                      <th className="hidden px-5 py-3 text-xs font-black uppercase tracking-widest text-slate-400 md:table-cell">Descripción</th>
                      <th className="px-5 py-3 text-xs font-black uppercase tracking-widest text-slate-400">Carreras que lo usan</th>
                      <th className="px-5 py-3 text-xs font-black uppercase tracking-widest text-slate-400">Estado</th>
                      <th className="px-5 py-3" />
                    </tr>
                  </thead>
                  <tbody>
                    {conUso.map((item, i) => (
                      <tr key={item.id}
                        className={i % 2 === 0 ? "bg-white" : "bg-slate-50/50"}
                        style={{ opacity: item.activo ? 1 : 0.5 }}>
                        <td className="px-5 py-3">
                          <span className="rounded-lg bg-slate-100 px-2 py-0.5 font-mono text-xs font-bold text-slate-600">
                            {item.codigo}
                          </span>
                        </td>
                        <td className="px-5 py-3 font-semibold text-slate-900">{item.nombre}</td>
                        <td className="hidden px-5 py-3 text-slate-500 md:table-cell">
                          {item.descripcion ?? <span className="text-slate-300">—</span>}
                        </td>
                        <td className="px-5 py-3">
                          <div className="flex flex-wrap gap-1">
                            {item.carreras.map((c) => <CarreraChip key={c} nombre={c} />)}
                          </div>
                        </td>
                        <td className="px-5 py-3">
                          <button
                            onClick={() => void handleToggle(item)}
                            disabled={togglingId === item.id}
                            className="flex items-center gap-2 disabled:opacity-50"
                          >
                            <div className="relative h-5 w-9 rounded-full transition-colors"
                              style={{ background: item.activo ? "#dc661f" : "#e2e8f0" }}>
                              <div className="absolute top-0.5 h-4 w-4 rounded-full bg-white shadow transition-transform"
                                style={{ transform: item.activo ? "translateX(16px)" : "translateX(2px)" }} />
                            </div>
                            <span className="text-xs font-semibold" style={{ color: item.activo ? "#dc661f" : "#94a3b8" }}>
                              {item.activo ? "Activo" : "Inactivo"}
                            </span>
                          </button>
                        </td>
                        <td className="px-5 py-3">
                          <div className="flex justify-end gap-2">
                            <button onClick={() => openEdit(item)}
                              className="rounded-lg px-3 py-1 text-xs font-semibold text-slate-600 hover:bg-slate-100">
                              Editar
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Niveles sin uso */}
          {sinUso.length > 0 && (
            <div>
              <div className="mb-4 flex items-center gap-3">
                <span className="flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-black uppercase tracking-widest"
                  style={{ background: "#fef3c7", color: "#92400e", border: "1px solid #fde68a" }}>
                  <AlertTriangle size={11} />
                  Sin uso
                </span>
                <span className="text-xs text-slate-400">{sinUso.length} nivel{sinUso.length !== 1 ? "es" : ""} sin asignar a ninguna materia</span>
              </div>

              <div className="overflow-hidden rounded-2xl bg-white" style={{ border: "1px solid #fde68a", boxShadow: "0 2px 8px rgba(0,0,0,0.05)" }}>
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-amber-100 text-left">
                      <th className="px-5 py-3 text-xs font-black uppercase tracking-widest text-slate-400">Código</th>
                      <th className="px-5 py-3 text-xs font-black uppercase tracking-widest text-slate-400">Nombre</th>
                      <th className="hidden px-5 py-3 text-xs font-black uppercase tracking-widest text-slate-400 md:table-cell">Descripción</th>
                      <th className="px-5 py-3 text-xs font-black uppercase tracking-widest text-amber-500">¿Para qué es?</th>
                      <th className="px-5 py-3 text-xs font-black uppercase tracking-widest text-slate-400">Estado</th>
                      <th className="px-5 py-3" />
                    </tr>
                  </thead>
                  <tbody>
                    {sinUso.map((item, i) => (
                      <tr key={item.id}
                        className={i % 2 === 0 ? "bg-white" : "bg-amber-50/30"}
                        style={{ opacity: item.activo ? 1 : 0.5 }}>
                        <td className="px-5 py-3">
                          <span className="rounded-lg bg-amber-100 px-2 py-0.5 font-mono text-xs font-bold text-amber-700">
                            {item.codigo}
                          </span>
                        </td>
                        <td className="px-5 py-3 font-semibold text-slate-900">{item.nombre}</td>
                        <td className="hidden px-5 py-3 text-slate-500 md:table-cell">
                          {item.descripcion ?? <span className="text-slate-300">—</span>}
                        </td>
                        <td className="px-5 py-3">
                          <span className="flex items-center gap-1 text-xs text-amber-600">
                            <AlertTriangle size={12} />
                            Todavía no se usa en ninguna oferta
                          </span>
                        </td>
                        <td className="px-5 py-3">
                          <button
                            onClick={() => void handleToggle(item)}
                            disabled={togglingId === item.id}
                            className="flex items-center gap-2 disabled:opacity-50"
                          >
                            <div className="relative h-5 w-9 rounded-full transition-colors"
                              style={{ background: item.activo ? "#dc661f" : "#e2e8f0" }}>
                              <div className="absolute top-0.5 h-4 w-4 rounded-full bg-white shadow transition-transform"
                                style={{ transform: item.activo ? "translateX(16px)" : "translateX(2px)" }} />
                            </div>
                            <span className="text-xs font-semibold" style={{ color: item.activo ? "#dc661f" : "#94a3b8" }}>
                              {item.activo ? "Activo" : "Inactivo"}
                            </span>
                          </button>
                        </td>
                        <td className="px-5 py-3">
                          <div className="flex justify-end gap-2">
                            <button onClick={() => openEdit(item)}
                              className="rounded-lg px-3 py-1 text-xs font-semibold text-slate-600 hover:bg-slate-100">
                              Editar
                            </button>
                            <button onClick={() => setConfirmDel(item)}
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
            </div>
          )}

          {rows.length === 0 && !loading && (
            <div className="flex flex-col items-center gap-3 py-16 text-center">
              <BookOpen size={32} className="text-slate-300" />
              <p className="text-sm text-slate-400">No hay niveles académicos registrados.</p>
            </div>
          )}
        </div>
      )}

      {/* Modal crear / editar */}
      {modalOpen ? (
        <div className="fixed inset-0 z-50 flex items-start sm:items-center justify-center overflow-y-auto bg-black/40 px-4 py-6">
          <div className="w-full max-w-md rounded-3xl bg-white p-6 shadow-2xl sm:p-8">
            <h2 className="mb-2 text-lg font-bold text-slate-900">
              {editing ? "Editar nivel" : "Nuevo nivel académico"}
            </h2>
            <p className="mb-6 text-sm text-slate-500">
              {editing
                ? "Modificá el nombre o descripción del nivel."
                : "Creá un nuevo nivel para asignarlo a materias en las Ofertas."}
            </p>

            <div className="flex flex-col gap-4">
              <div>
                <label className={labelCls}>Código interno</label>
                <input
                  className={inputCls}
                  value={form.codigo}
                  onChange={(e) => setForm((f) => ({ ...f, codigo: e.target.value.toUpperCase() }))}
                  placeholder="Ej: 4TO_ANO"
                />
                <p className="mt-1 text-xs text-slate-400">Se guarda en mayúsculas. Ej: 1ER_ANO, 4TO_SEM, MOD_7</p>
              </div>

              <div>
                <label className={labelCls}>Nombre que verán los usuarios</label>
                <input
                  className={inputCls}
                  value={form.nombre}
                  onChange={(e) => setForm((f) => ({ ...f, nombre: e.target.value }))}
                  placeholder="Ej: 4to Año"
                />
              </div>

              <div>
                <label className={labelCls}>Para qué se usa (descripción opcional)</label>
                <textarea
                  className={`${inputCls} resize-none`}
                  rows={2}
                  value={form.descripcion}
                  onChange={(e) => setForm((f) => ({ ...f, descripcion: e.target.value }))}
                  placeholder="Ej: Cuarto año formativo para carreras anuales de 4 años"
                />
                <p className="mt-1 text-xs text-slate-400">
                  Ayuda a recordar para qué carrera o régimen se creó este nivel.
                </p>
              </div>
            </div>

            {formError ? (
              <p className="mt-4 text-sm text-red-600">{formError}</p>
            ) : null}

            <div className="mt-6 flex justify-end gap-3">
              <button onClick={closeModal}
                className="rounded-xl px-4 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-100">
                Cancelar
              </button>
              <button
                onClick={() => void handleSave()}
                disabled={saving}
                className="rounded-xl px-5 py-2 text-sm font-semibold text-white disabled:opacity-60"
                style={{ background: "#dc661f" }}
              >
                {saving ? "Guardando..." : "Guardar"}
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {/* Confirm eliminar */}
      {confirmDel ? (
        <div className="fixed inset-0 z-50 flex items-start sm:items-center justify-center overflow-y-auto bg-black/40 px-4 py-6">
          <div className="w-full max-w-sm rounded-3xl bg-white p-5 shadow-2xl sm:p-8">
            <h2 className="mb-2 text-lg font-bold text-slate-900">Eliminar nivel</h2>
            <p className="mb-2 text-sm text-slate-600">
              ¿Querés eliminar <strong>{confirmDel.nombre}</strong>?
            </p>
            <p className="mb-6 text-xs text-slate-400">
              Solo se puede eliminar si no está asignado a ninguna oferta.
            </p>
            <div className="flex justify-end gap-3">
              <button onClick={() => setConfirmDel(null)}
                className="rounded-xl px-4 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-100">
                Cancelar
              </button>
              <button
                onClick={() => void handleDelete()}
                disabled={deleting}
                className="rounded-xl px-5 py-2 text-sm font-semibold text-white disabled:opacity-60"
                style={{ background: "#b91c1c" }}
              >
                {deleting ? "Eliminando..." : "Sí, eliminar"}
              </button>
            </div>
          </div>
        </div>
      ) : null}

      <Toast toast={toast} />
    </section>
  );
}
