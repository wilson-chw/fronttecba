import { useEffect, useRef, useState } from "react";
import { Download, Edit3, Loader2, Save, X } from "lucide-react";

import { api, fetchCarrerasLista, fetchEstadosAsistencia, fetchOfertasPorCarrera } from "../api/client";
import { PageHeader } from "../components/PageHeader";
import { PaginationControls } from "../components/PaginationControls";
import { useRealtimeRefresh } from "../realtime/useRealtimeRefresh";
import type { Asistencia, EstadoAsistencia, OfertaAsignaturaResumen, PageMeta } from "../types/api";
import { formatFecha } from "../utils/format";
import { colorEstadoAsistencia } from "../utils/colors";

const defaultMeta: PageMeta = { page: 1, page_size: 20, total: 0, total_pages: 0 };
const PRIMARY = "#dc661f";
const AZUL    = "#1e3a5f";

// ── helpers ───────────────────────────────────────────────────────────────────
function badgeEstado(nombre: string | null) {
  if (!nombre) return <span className="text-slate-300 text-xs">—</span>;
  const c = colorEstadoAsistencia(nombre);
  return (
    <span className="inline-block rounded-full border px-2 py-0.5 text-xs font-bold"
      style={{ background: c.bg, color: c.text, borderColor: c.border }}>
      {nombre}
    </span>
  );
}

function buildPdfUrl(params: {
  fecha_desde?: string;
  fecha_hasta?: string;
  oferta_asignatura_id?: number | null;
  estudiante_q?: string;
}) {
  const q = new URLSearchParams();
  if (params.fecha_desde)          q.set("fecha_desde", params.fecha_desde);
  if (params.fecha_hasta)          q.set("fecha_hasta", params.fecha_hasta);
  if (params.oferta_asignatura_id) q.set("oferta_asignatura_id", String(params.oferta_asignatura_id));
  if (params.estudiante_q?.trim()) q.set("estudiante_q", params.estudiante_q.trim());
  return `/asistencias/informe/pdf?${q.toString()}`;
}

function buildLibroUrl(endpoint: "planilla-libro" | "historial-libro", oferta_asignatura_id: number) {
  return `/asistencias/${endpoint}/pdf?oferta_asignatura_id=${oferta_asignatura_id}`;
}

async function descargarPdf(url: string): Promise<string | null> {
  const res = await api.get(url, { responseType: "blob" });
  const blob = new Blob([res.data as BlobPart], { type: "application/pdf" });
  return URL.createObjectURL(blob);
}

// ── modal edición ─────────────────────────────────────────────────────────────
interface EditModalProps {
  row: Asistencia;
  estados: EstadoAsistencia[];
  onClose: () => void;
  onSaved: () => void;
}

function EditModal({ row, estados, onClose, onSaved }: EditModalProps) {
  const [estadoId, setEstadoId] = useState<number | null>(row.estado_asistencia_id ?? null);
  const [motivo,   setMotivo]   = useState(row.observacion ?? "");
  const [saving,   setSaving]   = useState(false);
  const [error,    setError]    = useState("");

  const guardar = async () => {
    if (!motivo.trim()) {
      setError("El motivo es obligatorio para auditoría de cambios.");
      return;
    }
    setSaving(true);
    setError("");
    try {
      const res = await api.put(`/asistencias/${row.id}`, {
        estado_asistencia_id: estadoId,
        observacion: motivo.trim(),
      });
      const data = res.data as { ok?: boolean; error?: string };
      if (data?.ok === false) {
        setError(data.error ?? "Error al guardar.");
      } else {
        onSaved();
        onClose();
      }
    } catch {
      setError("Error de red al guardar.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-start sm:items-center justify-center overflow-y-auto bg-black/40 px-4 py-6"
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div className="w-full max-w-md rounded-3xl bg-white p-6 shadow-2xl sm:p-8">
        <div className="mb-5 flex items-start justify-between">
          <div>
            <p className="text-xs font-black uppercase tracking-[0.2em]" style={{ color: PRIMARY }}>
              Editar asistencia
            </p>
            <h2 className="mt-1 text-lg font-bold text-slate-900">{row.estudiante_nombre}</h2>
            <p className="mt-0.5 text-xs text-slate-400">{formatFecha(row.fecha)} · {row.asignatura_nombre}</p>
          </div>
          <button onClick={onClose} className="rounded-lg p-1 text-slate-400 hover:bg-slate-100">
            <X size={18} />
          </button>
        </div>

        <div className="mb-4">
          <label className="mb-2 block text-xs font-black uppercase tracking-[0.15em] text-slate-500">
            Estado de asistencia
          </label>
          <div className="flex flex-wrap gap-2">
            {estados.map((e) => {
              const sel = estadoId === e.id;
              return (
                <button
                  key={e.id}
                  type="button"
                  onClick={() => setEstadoId(sel ? null : e.id)}
                  className="rounded-full px-3 py-1 text-xs font-bold transition-all"
                  style={{
                    border: sel ? `2px solid ${PRIMARY}` : "1px solid #e2e8f0",
                    background: sel ? "#fff7f0" : "#fff",
                    color: sel ? PRIMARY : "#94a3b8",
                    transform: sel ? "scale(1.05)" : "scale(1)",
                  }}
                >
                  {e.nombre}
                </button>
              );
            })}
          </div>
        </div>

        <div className="mb-5">
          <label className="mb-1 block text-xs font-black uppercase tracking-[0.15em] text-slate-500">
            Motivo / Observación <span className="text-red-500">*</span>
          </label>
          <textarea
            value={motivo}
            onChange={(e) => { setMotivo(e.target.value); setError(""); }}
            rows={3}
            placeholder="Describí el motivo del cambio…"
            className="w-full rounded-xl border border-slate-200 px-4 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-orange-400 resize-none"
          />
          <p className="mt-1 text-xs text-slate-400">Requerido para auditoría de cambios.</p>
        </div>

        {error && (
          <div className="mb-4 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>
        )}

        <div className="flex justify-end gap-3">
          <button
            onClick={onClose}
            className="rounded-xl px-4 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-100"
          >
            Cancelar
          </button>
          <button
            onClick={() => void guardar()}
            disabled={saving}
            className="flex items-center gap-2 rounded-xl px-5 py-2 text-sm font-bold text-white disabled:opacity-60"
            style={{ background: PRIMARY }}
          >
            {saving
              ? <><Loader2 size={14} className="animate-spin" /> Guardando...</>
              : <><Save size={14} /> Guardar cambio</>
            }
          </button>
        </div>
      </div>
    </div>
  );
}

// ── página principal ──────────────────────────────────────────────────────────
export function AsistenciasPage() {
  const [rows,    setRows]    = useState<Asistencia[]>([]);
  const [meta,    setMeta]    = useState<PageMeta>(defaultMeta);
  const [page,    setPage]    = useState(1);
  const [loading, setLoading] = useState(false);
  const [error,   setError]   = useState("");

  const [carreras,   setCarreras]   = useState<{ id: number; nombre: string }[]>([]);
  const [ofertas,    setOfertas]    = useState<OfertaAsignaturaResumen[]>([]);
  const [estados,    setEstados]    = useState<EstadoAsistencia[]>([]);

  const [carreraId,  setCarreraId]  = useState<number | null>(null);
  const [ofertaId,   setOfertaId]   = useState<number | null>(null);
  const [fechaDesde, setFechaDesde] = useState("");
  const [fechaHasta, setFechaHasta] = useState("");

  const [carreraQ,    setCarreraQ]    = useState("");
  const [carreraOpen, setCarreraOpen] = useState(false);
  const [materiaQ,    setMateriaQ]    = useState("");
  const [materiaOpen, setMateriaOpen] = useState(false);

  // ── Tarea 1: filtro estudiante con debounce ───────────────────────────────
  const [estudianteQ,        setEstudianteQ]        = useState("");
  const [estudianteQDebounced, setEstudianteQDebounced] = useState("");
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const handleEstudianteQ = (val: string) => {
    setEstudianteQ(val);
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => {
      setEstudianteQDebounced(val);
    }, 300);
  };

  // disparar búsqueda automática cuando cambia el valor debounced
  useEffect(() => {
    load(1);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [estudianteQDebounced]);

  const [editRow, setEditRow] = useState<Asistencia | null>(null);

  // ── Tarea 2: un solo estado para el PDF unificado ─────────────────────────
  const [expInforme,  setExpInforme]  = useState(false);
  const [expPlanilla, setExpPlanilla] = useState(false);

  useEffect(() => {
    void Promise.all([
      fetchCarrerasLista().then(setCarreras),
      fetchEstadosAsistencia().then(setEstados),
    ]);
  }, []);

  useEffect(() => {
    setOfertas([]); setOfertaId(null);
    if (!carreraId) return;
    void fetchOfertasPorCarrera(carreraId).then(setOfertas);
  }, [carreraId]);

  const load = (p: number) => {
    setLoading(true);
    setError("");
    const params = new URLSearchParams();
    params.set("page", String(p));
    params.set("page_size", "20");
    if (fechaDesde)          params.set("fecha_desde", fechaDesde);
    if (fechaHasta)          params.set("fecha_hasta", fechaHasta);
    if (ofertaId)            params.set("oferta_asignatura_id", String(ofertaId));
    if (estudianteQDebounced.trim()) params.set("estudiante_q", estudianteQDebounced.trim());
    api.get(`/asistencias?${params.toString()}`)
      .then((res) => {
        const data = res.data as { items: Asistencia[]; meta: PageMeta };
        setRows(data.items ?? []);
        setMeta(data.meta ?? defaultMeta);
        setPage(p);
      })
      .catch(() => setError("No se pudieron cargar las asistencias."))
      .finally(() => setLoading(false));
  };

  useRealtimeRefresh({ modules: ["asistencias"], onRefresh: () => load(page) });

  // ── Tarea 2: exportar PDF unificado ──────────────────────────────────────
  // Sin fechas → historial completo de la oferta (historial-libro)
  // Con fechas → informe filtrado por rango (/informe/pdf)
  const exportarInformeOHistorial = async () => {
    setExpInforme(true);
    try {
      const tieneFechas = fechaDesde || fechaHasta;
      let url = "";
      let nombre = "";
      if (tieneFechas || !ofertaId) {
        url = buildPdfUrl({ fecha_desde: fechaDesde, fecha_hasta: fechaHasta, oferta_asignatura_id: ofertaId, estudiante_q: estudianteQDebounced });
        nombre = tieneFechas ? "informe_asistencias.pdf" : "historial_asistencias.pdf";
      } else {
        url = buildLibroUrl("historial-libro", ofertaId);
        nombre = "historial_asistencia.pdf";
      }
      const href = await descargarPdf(url);
      if (!href) return;
      const a = document.createElement("a");
      a.href = href;
      a.download = nombre;
      a.click();
      URL.revokeObjectURL(href);
    } catch {
      setError("No se pudo generar el PDF.");
    } finally {
      setExpInforme(false);
    }
  };

  const exportarPlanilla = async () => {
    if (!ofertaId) return;
    setExpPlanilla(true);
    try {
      const href = await descargarPdf(buildLibroUrl("planilla-libro", ofertaId));
      if (!href) return;
      const a = document.createElement("a");
      a.href = href;
      a.download = "planilla_periodo.pdf";
      a.click();
      URL.revokeObjectURL(href);
    } catch {
      setError("No se pudo generar el PDF.");
    } finally {
      setExpPlanilla(false);
    }
  };

  // ── label dinámico del botón PDF unificado ────────────────────────────────
  const labelInforme = (() => {
    if (expInforme) return "Generando...";
    if (fechaDesde || fechaHasta) return "Informe PDF (por fecha)";
    if (ofertaId) return "Libro de asistencia (PDF)";
    return "Historial completo (PDF)";
  })();

  return (
    <section>
      <PageHeader
        eyebrow="Asistencias"
        title="Control de asistencia"
        description="Filtrá por carrera, materia, fecha o estudiante. Editá registros con motivo para auditoría."
      />

      <div className="panel overflow-hidden p-6">
        {/* ── Filtros — fila 1: carrera / materia / desde / hasta ── */}
        <div className="mb-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {/* Carrera — combobox */}
          <div>
            <label className="mb-1 block text-xs font-black uppercase tracking-[0.15em] text-slate-500">
              Carrera
            </label>
            <div style={{ position: "relative" }}>
              <input
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-orange-400"
                placeholder="Buscar carrera..."
                value={carreraQ}
                autoComplete="off"
                onChange={(e) => { setCarreraQ(e.target.value); setCarreraOpen(true); }}
                onFocus={() => setCarreraOpen(true)}
                onBlur={() => setTimeout(() => setCarreraOpen(false), 150)}
              />
              {carreraId && !carreraOpen && (
                <div style={{ display: "flex", alignItems: "center", gap: 6, marginTop: 4 }}>
                  <span style={{ fontSize: 11, fontWeight: 700, background: "#fff7f0",
                    color: PRIMARY, borderRadius: 6, padding: "2px 8px" }}>
                    {carreras.find((c) => c.id === carreraId)?.nombre}
                  </span>
                  <button type="button"
                    onClick={() => { setCarreraId(null); setCarreraQ(""); setOfertas([]); setOfertaId(null); setMateriaQ(""); }}
                    style={{ fontSize: 11, color: "#94a3b8", background: "none", border: "none", cursor: "pointer" }}>✕</button>
                </div>
              )}
              {carreraOpen && (
                <ul style={{ position: "absolute", zIndex: 50, top: "100%", left: 0, right: 0,
                  background: "#fff", border: "1px solid #e2e8f0", borderRadius: 12,
                  boxShadow: "0 8px 24px rgba(0,0,0,0.1)", maxHeight: 200, overflowY: "auto",
                  margin: "4px 0 0", padding: 0, listStyle: "none" }}>
                  <li onMouseDown={() => { setCarreraId(null); setCarreraQ(""); setCarreraOpen(false); setOfertas([]); setOfertaId(null); setMateriaQ(""); }}
                    style={{ padding: "9px 14px", fontSize: 13, cursor: "pointer", color: "#94a3b8",
                      borderBottom: "1px solid #f1f5f9", fontStyle: "italic" }}
                    onMouseEnter={(e) => (e.currentTarget.style.background = "#f8fafc")}
                    onMouseLeave={(e) => (e.currentTarget.style.background = "#fff")}>
                    Todas las carreras
                  </li>
                  {carreras
                    .filter((c) => c.nombre.toLowerCase().includes(carreraQ.toLowerCase()))
                    .map((c) => (
                      <li key={c.id}
                        onMouseDown={() => { setCarreraId(c.id); setCarreraQ(c.nombre); setCarreraOpen(false); setOfertaId(null); setMateriaQ(""); }}
                        style={{ padding: "9px 14px", fontSize: 13, cursor: "pointer",
                          color: "#0f172a", borderBottom: "1px solid #f1f5f9" }}
                        onMouseEnter={(e) => (e.currentTarget.style.background = "#fff7f0")}
                        onMouseLeave={(e) => (e.currentTarget.style.background = "#fff")}>
                        {c.nombre}
                      </li>
                    ))}
                </ul>
              )}
            </div>
          </div>

          {/* Materia — combobox */}
          <div>
            <label className="mb-1 block text-xs font-black uppercase tracking-[0.15em] text-slate-500">
              Materia
            </label>
            <div style={{ position: "relative" }}>
              <input
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-orange-400"
                style={{ opacity: !carreraId ? 0.5 : 1 }}
                placeholder={!carreraId ? "Seleccioná carrera primero..." : "Buscar materia..."}
                disabled={!carreraId}
                value={materiaQ}
                autoComplete="off"
                onChange={(e) => { setMateriaQ(e.target.value); setMateriaOpen(true); }}
                onFocus={() => { if (carreraId) setMateriaOpen(true); }}
                onBlur={() => setTimeout(() => setMateriaOpen(false), 150)}
              />
              {ofertaId && !materiaOpen && (
                <div style={{ display: "flex", alignItems: "center", gap: 6, marginTop: 4 }}>
                  <span style={{ fontSize: 11, fontWeight: 700, background: "#fff7f0",
                    color: PRIMARY, borderRadius: 6, padding: "2px 8px" }}>
                    {ofertas.find((o) => o.id === ofertaId)?.asignatura_nombre}
                  </span>
                  <button type="button"
                    onClick={() => { setOfertaId(null); setMateriaQ(""); }}
                    style={{ fontSize: 11, color: "#94a3b8", background: "none", border: "none", cursor: "pointer" }}>✕</button>
                </div>
              )}
              {materiaOpen && carreraId && (
                <ul style={{ position: "absolute", zIndex: 50, top: "100%", left: 0, right: 0,
                  background: "#fff", border: "1px solid #e2e8f0", borderRadius: 12,
                  boxShadow: "0 8px 24px rgba(0,0,0,0.1)", maxHeight: 200, overflowY: "auto",
                  margin: "4px 0 0", padding: 0, listStyle: "none" }}>
                  <li onMouseDown={() => { setOfertaId(null); setMateriaQ(""); setMateriaOpen(false); }}
                    style={{ padding: "9px 14px", fontSize: 13, cursor: "pointer", color: "#94a3b8",
                      borderBottom: "1px solid #f1f5f9", fontStyle: "italic" }}
                    onMouseEnter={(e) => (e.currentTarget.style.background = "#f8fafc")}
                    onMouseLeave={(e) => (e.currentTarget.style.background = "#fff")}>
                    Todas las materias
                  </li>
                  {ofertas
                    .filter((o) => {
                      const q = materiaQ.toLowerCase();
                      return o.asignatura_nombre.toLowerCase().includes(q) ||
                        (o.nivel_texto ?? "").toLowerCase().includes(q) ||
                        (o.turno_nombre ?? "").toLowerCase().includes(q);
                    })
                    .map((o) => (
                      <li key={o.id}
                        onMouseDown={() => {
                          setOfertaId(o.id);
                          setMateriaQ(`${o.asignatura_nombre}${o.nivel_texto ? ` · ${o.nivel_texto}` : ""}`);
                          setMateriaOpen(false);
                        }}
                        style={{ padding: "9px 14px", fontSize: 13, cursor: "pointer",
                          color: "#0f172a", borderBottom: "1px solid #f1f5f9" }}
                        onMouseEnter={(e) => (e.currentTarget.style.background = "#fff7f0")}
                        onMouseLeave={(e) => (e.currentTarget.style.background = "#fff")}>
                        <span style={{ fontWeight: 700 }}>{o.asignatura_nombre}</span>
                        {o.nivel_texto && <span style={{ color: "#64748b", fontSize: 11 }}> · {o.nivel_texto}</span>}
                        {o.turno_nombre && <span style={{ color: "#64748b", fontSize: 11 }}> · {o.turno_nombre}</span>}
                      </li>
                    ))}
                </ul>
              )}
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-black uppercase tracking-[0.15em] text-slate-500">
              Desde
            </label>
            <input
              type="date"
              value={fechaDesde}
              onChange={(e) => setFechaDesde(e.target.value)}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-orange-400"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-black uppercase tracking-[0.15em] text-slate-500">
              Hasta
            </label>
            <input
              type="date"
              value={fechaHasta}
              onChange={(e) => setFechaHasta(e.target.value)}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-orange-400"
            />
          </div>
        </div>

        {/* ── Filtros — fila 2: búsqueda por estudiante (Tarea 1) ── */}
        <div className="mb-5">
          <label className="mb-1 block text-xs font-black uppercase tracking-[0.15em] text-slate-500">
            Buscar estudiante
          </label>
          <div style={{ position: "relative", maxWidth: 360 }}>
            <input
              type="text"
              value={estudianteQ}
              onChange={(e) => handleEstudianteQ(e.target.value)}
              placeholder="Nombre o CI del estudiante..."
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-orange-400"
            />
            {estudianteQ && (
              <button
                type="button"
                onClick={() => { setEstudianteQ(""); setEstudianteQDebounced(""); }}
                style={{
                  position: "absolute", right: 10, top: "50%", transform: "translateY(-50%)",
                  background: "none", border: "none", cursor: "pointer", color: "#94a3b8",
                  fontSize: 14, lineHeight: 1, padding: 2,
                }}
              >
                ✕
              </button>
            )}
          </div>
          {!carreraId && !ofertaId && estudianteQDebounced && (
            <p className="mt-1 text-xs text-slate-400">
              Buscando en todas las materias.
            </p>
          )}
        </div>

        {/* ── Acciones ── */}
        <div className="mb-5 flex flex-wrap gap-2">
          <button
            onClick={() => load(1)}
            disabled={loading}
            className="rounded-xl px-4 py-2 text-sm font-bold text-white disabled:opacity-60"
            style={{ background: PRIMARY }}
          >
            {loading ? "Buscando..." : "Buscar"}
          </button>

          {/* Planilla del período — solo en blanco para imprimir */}
          {ofertaId && (
            <button
              onClick={() => void exportarPlanilla()}
              disabled={expPlanilla}
              className="flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-bold text-white disabled:opacity-60"
              style={{ background: AZUL }}
            >
              <Download size={13} />
              {expPlanilla ? "Generando..." : "Imprimir horario"}
            </button>
          )}

          {/* Historial / Informe PDF — botón unificado (Tarea 2) */}
          <button
            onClick={() => void exportarInformeOHistorial()}
            disabled={expInforme}
            className="flex items-center gap-2 rounded-xl border px-4 py-2 text-sm font-bold disabled:opacity-60"
            style={{ borderColor: PRIMARY, color: PRIMARY }}
          >
            <Download size={13} />
            {labelInforme}
          </button>
        </div>

        {error && (
          <div className="mb-4 rounded-2xl bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>
        )}

        {/* ── Tabla ── */}
        {loading ? (
          <div className="py-12 text-center text-sm text-slate-400">Cargando...</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full text-left text-sm">
              <thead className="text-xs uppercase tracking-[0.18em] text-slate-500">
                <tr>
                  <th className="pb-3">Fecha</th>
                  <th className="pb-3">Estudiante</th>
                  <th className="pb-3">Código</th>
                  <th className="pb-3">Asignatura</th>
                  <th className="pb-3">Estado</th>
                  <th className="pb-3">Observación</th>
                  <th className="pb-3"></th>
                </tr>
              </thead>
              <tbody>
                {rows.map((item) => (
                  <tr key={item.id} className="border-t border-slate-100 hover:bg-slate-50">
                    <td className="py-3 text-slate-500 whitespace-nowrap">{formatFecha(item.fecha)}</td>
                    <td className="py-3 font-semibold text-slate-900">{item.estudiante_nombre}</td>
                    <td className="py-3 text-brand-ocean">{item.codigo_estudiante}</td>
                    <td className="py-3 text-slate-600">{item.asignatura_nombre}</td>
                    <td className="py-3">{badgeEstado(item.estado_asistencia ?? null)}</td>
                    <td className="py-3 max-w-[200px] truncate text-slate-400 text-xs">
                      {item.observacion || "—"}
                    </td>
                    <td className="py-3">
                      <button
                        onClick={() => setEditRow(item)}
                        className="flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-1 text-xs font-semibold text-slate-600 hover:bg-slate-100"
                      >
                        <Edit3 size={11} /> Editar
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {!loading && rows.length === 0 && (
          <div className="rounded-2xl bg-slate-50 px-4 py-8 text-center text-sm text-slate-500">
            No hay registros para los filtros aplicados.
          </div>
        )}

        <PaginationControls
          page={page}
          totalPages={meta.total_pages}
          total={meta.total}
          onPrev={() => { const p = Math.max(meta.page - 1, 1); setPage(p); load(p); }}
          onNext={() => { const p = Math.min(meta.page + 1, meta.total_pages); setPage(p); load(p); }}
        />
      </div>

      {editRow && (
        <EditModal
          row={editRow}
          estados={estados}
          onClose={() => setEditRow(null)}
          onSaved={() => load(page)}
        />
      )}
    </section>
  );
}