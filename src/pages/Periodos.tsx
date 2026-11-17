import { useEffect, useState } from "react";
import { CalendarDays, CalendarRange } from "lucide-react";

import {
  createPeriodo,
  deletePeriodo,
  fetchModalidades,
  fetchPeriodos,
  fetchPensumVersiones,
  fetchMallas,
  type MallaItem,
  updatePeriodo,
} from "../api/client";
import { PageHeader } from "../components/PageHeader";
import { Toast } from "../components/Toast";
import { useToast } from "../hooks/useToast";
import { useRealtimeRefresh } from "../realtime/useRealtimeRefresh";
import type { Modalidad, PeriodoAcademico } from "../types/api";
import { formatFecha } from "../utils/format";
import { colorModalidad } from "../utils/colors";

const emptyForm = {
  codigo: "",
  nombre: "",
  modalidad_academica_id: "" as string | number,
  fecha_inicio: "",
  fecha_fin: "",
  anio_pensum: "" as string | number,
  malla_id: "" as string | number,
};

export function PeriodosPage() {
  const [rows, setRows]       = useState<PeriodoAcademico[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError]     = useState("");
  const [modalidades, setModalidades] = useState<Modalidad[]>([]);
  const [mallas, setMallas]           = useState<MallaItem[]>([]);

  const [pensumVersiones, setPensumVersiones] = useState<number[]>([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing]     = useState<PeriodoAcademico | null>(null);
  const [form, setForm]           = useState(emptyForm);
  const [saving, setSaving]       = useState(false);
  const [formError, setFormError] = useState("");

  const [confirmDelete, setConfirmDelete]   = useState<PeriodoAcademico | null>(null);
  const [confirmDelete2, setConfirmDelete2] = useState(false);
  const [deleting, setDeleting]             = useState(false);
  const [togglingId, setTogglingId]         = useState<number | null>(null);
  const { toast, showToast } = useToast();

  const load = async () => {
    setLoading(true);
    setError("");
    try {
      const res = await fetchPeriodos({ page: 1, pageSize: 100, search: "" });
      setRows(res.items);
    } catch {
      setError("No se pudieron cargar los períodos.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void fetchModalidades().then(setModalidades);
    void fetchPensumVersiones().then(setPensumVersiones);
    void fetchMallas().then(setMallas);
  }, []);
  useEffect(() => { void load(); }, []);
  useRealtimeRefresh({ modules: ["periodos"], onRefresh: () => void load() });

  const handleToggleActivo = async (item: PeriodoAcademico) => {
    setTogglingId(item.id);
    try {
      await updatePeriodo(item.id, { activo: !item.activo });
      void load();
    } catch {
      setError("No se pudo cambiar el estado del período.");
    } finally {
      setTogglingId(null);
    }
  };

  const openCreate = () => {
    setEditing(null);
    const activa = mallas.find((m) => m.activo);
    setForm({
      ...emptyForm,
      malla_id: activa ? activa.id : (mallas[0]?.id ?? ""),
    });
    setFormError("");
    setModalOpen(true);
  };

  const openEdit = (item: PeriodoAcademico) => {
    setEditing(item);
    const activa = mallas.find((m) => m.activo);
    setForm({
      codigo: item.codigo,
      nombre: item.nombre,
      modalidad_academica_id: item.modalidad_academica_id ?? "",
      fecha_inicio: item.fecha_inicio ?? "",
      fecha_fin: item.fecha_fin ?? "",
      anio_pensum: item.anio_pensum ?? "",
      malla_id: item.malla_id ?? (activa ? activa.id : ""),
    });
    setFormError("");
    setModalOpen(true);
  };

  const closeModal = () => {
    setModalOpen(false);
    setEditing(null);
    setForm(emptyForm);
    setFormError("");
  };

  const handleSave = async () => {
    if (!form.codigo.trim() || !form.nombre.trim()) {
      setFormError("Código y nombre son obligatorios.");
      return;
    }
    if (form.fecha_fin && form.fecha_inicio && form.fecha_fin < form.fecha_inicio) {
      setFormError("La fecha fin no puede ser anterior a la fecha inicio.");
      return;
    }
    setSaving(true);
    setFormError("");
    try {
      const payload = {
        codigo: form.codigo.trim().toUpperCase(),
        nombre: form.nombre.trim(),
        modalidad_academica_id: form.modalidad_academica_id !== "" ? Number(form.modalidad_academica_id) : null,
        fecha_inicio: form.fecha_inicio || null,
        fecha_fin: form.fecha_fin || null,
        anio_pensum: form.anio_pensum !== "" ? Number(form.anio_pensum) : null,
        malla_id: form.malla_id !== "" ? Number(form.malla_id) : null,
      };
      if (editing) {
        await updatePeriodo(editing.id, payload);
        showToast("Período actualizado");
      } else {
        await createPeriodo(payload);
        showToast("Período creado correctamente");
      }
      closeModal();
      void load();
    } catch (err: unknown) {
      const response = (err as { response?: { data?: unknown; status?: number } })?.response;
      const data = response?.data;
      const detail = (data as { detail?: unknown } | null)?.detail;
      const msg = typeof detail === "string"
        ? detail
        : Array.isArray(detail)
          ? (detail[0] as { msg?: string })?.msg ?? "Error de validación."
          : typeof data === "string"
            ? data
            : `Error al guardar (HTTP ${response?.status ?? "sin respuesta"}).`;
      setFormError(msg);
    } finally {
      setSaving(false);
    }
  };

  const openConfirmDelete = (item: PeriodoAcademico) => {
    setConfirmDelete(item);
    setConfirmDelete2(false);
  };

  const handleDelete = async () => {
    if (!confirmDelete) return;
    setDeleting(true);
    try {
      await deletePeriodo(confirmDelete.id);
      setConfirmDelete(null);
      setConfirmDelete2(false);
      void load();
      showToast("Período eliminado");
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { detail?: string } } })?.response?.data?.detail;
      setConfirmDelete(null);
      setConfirmDelete2(false);
      setError(msg ?? "No se pudo eliminar el período.");
    } finally {
      setDeleting(false);
    }
  };

  const grupos = ["Semestral", "Modular", "Anual"];
  const porModalidad = (nombre: string) =>
    rows.filter((r) => r.modalidad_nombre === nombre).sort((a, b) => b.codigo.localeCompare(a.codigo));
  const sinModalidad = rows
    .filter((r) => !r.modalidad_nombre || !grupos.includes(r.modalidad_nombre))
    .sort((a, b) => b.codigo.localeCompare(a.codigo));

  const inputCls = "w-full rounded-xl border border-slate-200 px-4 py-2.5 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-orange-400";
  const labelCls = "mb-1 block text-xs font-black uppercase tracking-[0.15em] text-slate-500";

  return (
    <section>
      <PageHeader
        eyebrow="Configuración"
        title="Períodos Académicos"
        description="Un período es el ciclo en que se inscriben los alumnos (ej: 2024 Primer Semestre, 2025 Módulo 1). Cuando un período está activo, los alumnos pueden inscribirse en sus materias."
      />

      {error ? (
        <div className="mb-4 rounded-2xl bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>
      ) : null}

      <div className="mb-6 flex justify-end">
        <button
          onClick={openCreate}
          className="rounded-xl px-4 py-2.5 text-sm font-semibold text-white"
          style={{ background: "#dc661f" }}
        >
          + Nuevo período
        </button>
      </div>

      {loading ? (
        <div className="py-16 text-center text-sm text-slate-400">Cargando...</div>
      ) : (
        <div className="flex flex-col gap-10">
          {sinModalidad.length > 0 && (
            <div>
              <div className="mb-4 flex items-center gap-3">
                <span className="rounded-full px-3 py-1 text-xs font-black uppercase tracking-widest"
                  style={{ background: "#f1f5f9", color: "#475569", border: "1px solid #e2e8f0" }}>
                  Sin modalidad
                </span>
                <span className="text-xs text-slate-400">{sinModalidad.length} período{sinModalidad.length !== 1 ? "s" : ""}</span>
              </div>
              <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                {sinModalidad.map((item) => (
                  <div key={item.id} className="rounded-2xl bg-white p-5"
                    style={{ border: item.actual ? "2px solid #475569" : "1px solid #f1f5f9", boxShadow: "0 2px 8px rgba(0,0,0,0.05)" }}>
                    <div className="mb-3 flex items-start justify-between gap-2">
                      <div>
                        <p className="text-xs font-bold uppercase tracking-widest text-slate-500">{item.codigo}</p>
                        <p className="mt-0.5 text-sm font-bold text-slate-900">{item.nombre}</p>
                      </div>
                      {item.anio_pensum && (
                        <span className="shrink-0 rounded-full px-2.5 py-0.5 text-xs font-bold"
                          style={{ background: "#eff6ff", color: "#1d4ed8", border: "1px solid #bfdbfe" }}>
                          P{item.anio_pensum}
                        </span>
                      )}
                    </div>
                    <div className="flex items-center justify-between">
                      <button onClick={() => void handleToggleActivo(item)} disabled={togglingId === item.id} className="flex items-center gap-2 disabled:opacity-50">
                        <div className="relative h-5 w-9 rounded-full transition-colors" style={{ background: item.activo ? "#dc661f" : "#e2e8f0" }}>
                          <div className="absolute top-0.5 h-4 w-4 rounded-full bg-white shadow transition-transform" style={{ transform: item.activo ? "translateX(16px)" : "translateX(2px)" }} />
                        </div>
                        <span className="text-xs font-semibold" style={{ color: item.activo ? "#dc661f" : "#94a3b8" }}>{item.activo ? "Activo" : "Inactivo"}</span>
                      </button>
                      <div className="flex gap-2">
                        <button onClick={() => openEdit(item)} className="rounded-lg px-3 py-1 text-xs font-semibold text-slate-600 hover:bg-slate-100">Editar</button>
                        <button onClick={() => openConfirmDelete(item)} className="rounded-lg px-3 py-1 text-xs font-semibold text-red-500 hover:bg-red-50">Eliminar</button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {grupos.map((grupo) => {
            const items = porModalidad(grupo);
            const cfg = colorModalidad(grupo);
            return (
              <div key={grupo}>
                <div className="mb-4 flex items-center gap-3">
                  <span
                    className="rounded-full px-3 py-1 text-xs font-black uppercase tracking-widest"
                    style={{ background: cfg.bg, color: cfg.text, border: `1px solid ${cfg.border}` }}
                  >
                    {grupo}
                  </span>
                  <span className="text-xs text-slate-400">{items.length} período{items.length !== 1 ? "s" : ""}</span>
                </div>

                {items.length === 0 ? (
                  <p className="rounded-2xl bg-slate-50 px-4 py-6 text-center text-sm text-slate-400">
                    No hay períodos {grupo.toLowerCase()}es registrados.
                  </p>
                ) : (
                  <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                    {items.map((item) => (
                      <div
                        key={item.id}
                        className="rounded-2xl bg-white p-5"
                        style={{
                          border: item.actual ? `2px solid ${cfg.text}` : "1px solid #f1f5f9",
                          boxShadow: item.actual ? `0 0 0 4px ${cfg.bg}` : "0 2px 8px rgba(0,0,0,0.05)",
                        }}
                      >
                        <div className="mb-3 flex items-start justify-between gap-2">
                          <div>
                            <p className="text-xs font-bold uppercase tracking-widest" style={{ color: cfg.text }}>
                              {item.codigo}
                            </p>
                            <p className="mt-0.5 text-sm font-bold text-slate-900">{item.nombre}</p>
                          </div>
                          <div className="flex flex-col items-end gap-1">
                            {item.anio_pensum && (
                              <span className="shrink-0 rounded-full px-2.5 py-0.5 text-xs font-bold"
                                style={{ background: "#eff6ff", color: "#1d4ed8", border: "1px solid #bfdbfe" }}>
                                P{item.anio_pensum}
                              </span>
                            )}
                            {item.actual && (
                              <span className="shrink-0 rounded-full bg-blue-50 px-2 py-0.5 text-xs font-bold text-blue-600">
                                En curso
                              </span>
                            )}
                          </div>
                        </div>

                        {item.malla_nombre && (
                          <div className="mb-3">
                            <span
                              className="inline-flex items-center gap-1 rounded-md bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-800 border border-emerald-200"
                              title={`Malla Curricular asignada: ${item.malla_nombre}`}
                            >
                              📚 {item.malla_codigo || item.malla_nombre}
                            </span>
                          </div>
                        )}

                        <div className="mb-4 flex items-center gap-4 text-xs text-slate-500">
                          <span className="flex items-center gap-1">
                            <CalendarDays size={12} />
                            {formatFecha(item.fecha_inicio)}
                          </span>
                          <span className="text-slate-300">→</span>
                          <span className="flex items-center gap-1">
                            <CalendarRange size={12} />
                            {formatFecha(item.fecha_fin)}
                          </span>
                        </div>

                        <div className="flex items-center justify-between">
                          <button
                            onClick={() => void handleToggleActivo(item)}
                            disabled={togglingId === item.id}
                            className="flex items-center gap-2 disabled:opacity-50"
                          >
                            <div
                              className="relative h-5 w-9 rounded-full transition-colors"
                              style={{ background: item.activo ? "#dc661f" : "#e2e8f0" }}
                            >
                              <div
                                className="absolute top-0.5 h-4 w-4 rounded-full bg-white shadow transition-transform"
                                style={{ transform: item.activo ? "translateX(16px)" : "translateX(2px)" }}
                              />
                            </div>
                            <span className="text-xs font-semibold" style={{ color: item.activo ? "#dc661f" : "#94a3b8" }}>
                              {item.activo ? "Activo" : "Inactivo"}
                            </span>
                          </button>

                          <div className="flex gap-2">
                            <button
                              onClick={() => openEdit(item)}
                              className="rounded-lg px-3 py-1 text-xs font-semibold text-slate-600 hover:bg-slate-100"
                            >
                              Editar
                            </button>
                            <button
                              onClick={() => openConfirmDelete(item)}
                              className="rounded-lg px-3 py-1 text-xs font-semibold text-red-500 hover:bg-red-50"
                            >
                              Eliminar
                            </button>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {modalOpen ? (
        <div className="fixed inset-0 z-50 flex items-start sm:items-center justify-center overflow-y-auto bg-black/40 px-4 py-6">
          <div className="w-full max-w-md rounded-3xl bg-white p-6 shadow-2xl sm:p-8">
            <h2 className="mb-6 text-lg font-bold text-slate-900">
              {editing ? "Editar período" : "Nuevo período"}
            </h2>

            <div className="flex flex-col gap-4">
              <div>
                <label className={labelCls}>Modalidad</label>
                <select
                  className={inputCls}
                  value={form.modalidad_academica_id}
                  onChange={(e) => setForm((f) => ({ ...f, modalidad_academica_id: e.target.value }))}
                >
                  <option value="">Sin modalidad</option>
                  {modalidades.map((m) => (
                    <option key={m.id} value={m.id}>{m.nombre}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className={labelCls}>Código</label>
                <input
                  className={inputCls}
                  value={form.codigo}
                  onChange={(e) => setForm((f) => ({ ...f, codigo: e.target.value }))}
                  placeholder="Ej: 2026-SEM-2"
                />
              </div>

              <div>
                <label className={labelCls}>Nombre</label>
                <input
                  className={inputCls}
                  value={form.nombre}
                  onChange={(e) => setForm((f) => ({ ...f, nombre: e.target.value }))}
                  placeholder="Ej: Segundo Semestre 2026"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className={labelCls}>Fecha inicio</label>
                  <input
                    type="date"
                    className={inputCls}
                    value={form.fecha_inicio}
                    onChange={(e) => setForm((f) => ({ ...f, fecha_inicio: e.target.value }))}
                  />
                </div>
                <div>
                  <label className={labelCls}>Fecha fin</label>
                  <input
                    type="date"
                    className={inputCls}
                    value={form.fecha_fin}
                    onChange={(e) => setForm((f) => ({ ...f, fecha_fin: e.target.value }))}
                  />
                </div>
              </div>

              <div>
                <label className={labelCls}>Malla Curricular</label>
                <select
                  className={inputCls}
                  value={form.malla_id}
                  onChange={(e) => setForm((f) => ({ ...f, malla_id: e.target.value }))}
                >
                  <option value="">-- Seleccionar Malla --</option>
                  {mallas.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.nombre} ({m.resolucion || m.codigo}){m.activo ? " ⭐ [ACTIVA / VIGENTE]" : ""}
                    </option>
                  ))}
                </select>
                <p className="mt-1 text-xs text-slate-500">
                  Malla oficial que regirá las asignaturas y pensums que se planificarán para este período.
                </p>
              </div>

              <div>
                <label className={labelCls}>Versión de Pensum</label>
                <select
                  className={inputCls}
                  value={form.anio_pensum}
                  onChange={(e) => setForm((f) => ({ ...f, anio_pensum: e.target.value }))}
                >
                  <option value="">Sin asignar</option>
                  {pensumVersiones.map((anio) => (
                    <option key={anio} value={anio}>Pensum {anio}</option>
                  ))}
                </select>
                <p className="mt-1 text-xs text-slate-400">
                  Define qué currículo usan los alumnos que se inscriben en este período.
                </p>
              </div>
            </div>

            {formError ? (
              <p className="mt-4 text-sm text-red-600">{formError}</p>
            ) : null}

            <div className="mt-6 flex justify-end gap-3">
              <button
                onClick={closeModal}
                className="rounded-xl px-4 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-100"
              >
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

      {confirmDelete ? (
        <div className="fixed inset-0 z-50 flex items-start sm:items-center justify-center overflow-y-auto bg-black/40 px-4 py-6">
          <div className="w-full max-w-sm rounded-3xl bg-white p-5 shadow-2xl sm:p-8">
            {!confirmDelete2 ? (
              <>
                <h2 className="mb-2 text-lg font-bold text-slate-900">Eliminar período</h2>
                <p className="mb-6 text-sm text-slate-600">
                  ¿Querés eliminar <strong>{confirmDelete.nombre}</strong>?
                  Si tiene ofertas asociadas no se podrá eliminar.
                </p>
                <div className="flex justify-end gap-3">
                  <button
                    onClick={() => setConfirmDelete(null)}
                    className="rounded-xl px-4 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-100"
                  >
                    Cancelar
                  </button>
                  <button
                    onClick={() => setConfirmDelete2(true)}
                    className="rounded-xl px-5 py-2 text-sm font-semibold text-white"
                    style={{ background: "#dc661f" }}
                  >
                    Sí, eliminar
                  </button>
                </div>
              </>
            ) : (
              <>
                <h2 className="mb-2 text-lg font-bold text-red-600">⚠ Confirmación final</h2>
                <p className="mb-2 text-sm text-slate-600">
                  Esta acción es <strong>irreversible</strong>. Se eliminará permanentemente:
                </p>
                <div className="mb-6 rounded-xl bg-red-50 px-4 py-3 text-sm font-bold text-red-700">
                  {confirmDelete.nombre} ({confirmDelete.codigo})
                </div>
                <div className="flex justify-end gap-3">
                  <button
                    onClick={() => setConfirmDelete(null)}
                    className="rounded-xl px-4 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-100"
                  >
                    Cancelar
                  </button>
                  <button
                    onClick={() => void handleDelete()}
                    disabled={deleting}
                    className="rounded-xl px-5 py-2 text-sm font-semibold text-white disabled:opacity-60"
                    style={{ background: "#b91c1c" }}
                  >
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