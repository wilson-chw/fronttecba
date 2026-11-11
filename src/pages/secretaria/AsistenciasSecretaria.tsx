import { useEffect, useRef, useState } from "react";
import {
  CheckCircle,
  ChevronDown,
  Download,
  Edit3,
  Loader2,
  Save,
  X,
} from "lucide-react";
import { api } from "../../api/client";
import {
  fetchCarrerasLista,
  fetchEstadosAsistencia,
  fetchOfertasPorCarrera,
  fetchSesionesPorOferta,
  fetchAlumnosPorSesion,
  registrarAsistencia,
} from "../../api/client";
import type {
  AlumnoParaSesion,
  EstadoAsistencia,
  OfertaAsignaturaResumen,
  SesionResumen,
} from "../../types/api";
import { formatFecha } from "../../utils/format";
import { colorEstadoAsistencia } from "../../utils/colors";

// ── estilos base ─────────────────────────────────────────────────────────────
const selectStyle: React.CSSProperties = {
  width: "100%",
  padding: "10px 14px",
  borderRadius: 12,
  fontSize: 14,
  border: "1px solid #e2e8f0",
  background: "#fff",
  color: "#0f172a",
  appearance: "none",
  cursor: "pointer",
  outline: "none",
};
const labelStyle: React.CSSProperties = {
  display: "block",
  fontSize: 11,
  fontWeight: 800,
  letterSpacing: "0.18em",
  textTransform: "uppercase",
  color: "#64748b",
  marginBottom: 6,
};
const cardStyle: React.CSSProperties = {
  background: "#fff",
  borderRadius: 16,
  padding: "20px 24px",
  border: "1px solid #f1f5f9",
  boxShadow: "0 2px 12px rgba(0,0,0,0.05)",
};
const SPIN = "@keyframes spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }";
const PRIMARY = "#dc661f";
const AZUL    = "#1e3a5f";

// ── tipos locales ─────────────────────────────────────────────────────────────
interface HistorialRow {
  id: number;
  fecha: string;
  estudiante_nombre: string;
  cedula_identidad: string | null;
  asignatura_nombre: string;
  estado_asistencia: string | null;
  estado_asistencia_id: number | null;
  observacion: string | null;
}

interface HistorialMeta {
  page: number;
  page_size: number;
  total: number;
  total_pages: number;
}

// ── helpers ───────────────────────────────────────────────────────────────────
function colorEstado(nombre: string): { bg: string; color: string; border: string } {
  const c = colorEstadoAsistencia(nombre);
  return { bg: c.bg, color: c.text, border: c.border };
}

function buildLibroUrl(endpoint: "planilla-libro" | "historial-libro", oferta_asignatura_id: number): string {
  return `/asistencias/${endpoint}/pdf?oferta_asignatura_id=${oferta_asignatura_id}`;
}

function buildPdfUrl(params: {
  fecha_desde?: string;
  fecha_hasta?: string;
  oferta_asignatura_id?: number | null;
  estudiante_id?: number | null;
}): string {
  const q = new URLSearchParams();
  if (params.fecha_desde)           q.set("fecha_desde", params.fecha_desde);
  if (params.fecha_hasta)           q.set("fecha_hasta", params.fecha_hasta);
  if (params.oferta_asignatura_id)  q.set("oferta_asignatura_id", String(params.oferta_asignatura_id));
  if (params.estudiante_id)         q.set("estudiante_id", String(params.estudiante_id));
  return `/asistencias/informe/pdf?${q.toString()}`;
}

// ── modal de edición ──────────────────────────────────────────────────────────
interface EditModalProps {
  row: HistorialRow;
  estados: EstadoAsistencia[];
  onClose: () => void;
  onSaved: () => void;
}

function EditModal({ row, estados, onClose, onSaved }: EditModalProps) {
  const [estadoId, setEstadoId]   = useState<number | null>(row.estado_asistencia_id);
  const [motivo,   setMotivo]     = useState(row.observacion ?? "");
  const [saving,   setSaving]     = useState(false);
  const [error,    setError]      = useState("");
  const textareaRef               = useRef<HTMLTextAreaElement>(null);

  useEffect(() => { textareaRef.current?.focus(); }, []);

  const motivoFaltante = motivo.trim().length === 0;

  const guardar = async () => {
    if (motivoFaltante) {
      setError("El motivo / observación es obligatorio para editar una asistencia.");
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
      style={{
        position: "fixed", inset: 0, zIndex: 1000,
        background: "rgba(15,23,42,0.45)",
        display: "flex", alignItems: "center", justifyContent: "center",
        padding: 16,
      }}
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div
        style={{
          background: "#fff", borderRadius: 20, padding: "28px 28px 24px",
          width: "100%", maxWidth: 480,
          boxShadow: "0 20px 60px rgba(0,0,0,0.18)",
        }}
      >
        <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", marginBottom: 20 }}>
          <div>
            <p style={{ margin: 0, fontSize: 11, fontWeight: 800, letterSpacing: "0.2em",
              textTransform: "uppercase", color: PRIMARY }}>Editar asistencia</p>
            <h2 style={{ margin: "4px 0 0", fontSize: 17, fontWeight: 900, color: "#0f172a" }}>
              {row.estudiante_nombre}
            </h2>
            <p style={{ margin: "2px 0 0", fontSize: 12, color: "#64748b" }}>
              {row.fecha} · {row.asignatura_nombre}
            </p>
          </div>
          <button
            type="button" onClick={onClose}
            style={{ background: "none", border: "none", cursor: "pointer",
              color: "#94a3b8", padding: 4, borderRadius: 8, lineHeight: 0 }}
          >
            <X size={18} />
          </button>
        </div>

        <div style={{ marginBottom: 16 }}>
          <label style={labelStyle}>Estado de asistencia</label>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
            {estados.map((e) => {
              const sel = estadoId === e.id;
              const c = colorEstado(e.nombre);
              return (
                <button
                  key={e.id} type="button"
                  onClick={() => setEstadoId(sel ? null : e.id)}
                  style={{
                    padding: "6px 14px", borderRadius: 20, fontSize: 12,
                    fontWeight: 700, cursor: "pointer", transition: "all 0.1s",
                    border: sel ? `2px solid ${c.color}` : `1px solid ${c.border}`,
                    background: sel ? c.bg : "#fff",
                    color: sel ? c.color : "#94a3b8",
                    transform: sel ? "scale(1.05)" : "scale(1)",
                  }}
                >
                  {e.nombre}
                </button>
              );
            })}
          </div>
        </div>

        <div style={{ marginBottom: 20 }}>
          <label style={{ ...labelStyle, color: motivoFaltante && error ? "#dc2626" : "#64748b" }}>
            Motivo / Observación <span style={{ color: "#dc2626" }}>*</span>
          </label>
          <textarea
            ref={textareaRef}
            value={motivo}
            onChange={(e) => { setMotivo(e.target.value); setError(""); }}
            rows={3}
            placeholder="Describí el motivo del cambio o la observación relevante…"
            style={{
              width: "100%", padding: "10px 14px", borderRadius: 12, fontSize: 13,
              border: `1px solid ${motivoFaltante && error ? "#fca5a5" : "#e2e8f0"}`,
              background: motivoFaltante && error ? "#fff5f5" : "#fff",
              color: "#0f172a", outline: "none", resize: "vertical",
              fontFamily: "inherit", boxSizing: "border-box",
            }}
          />
          <p style={{ margin: "4px 0 0", fontSize: 11, color: "#94a3b8" }}>
            Requerido para auditoría de cambios.
          </p>
        </div>

        {error && (
          <div style={{ marginBottom: 16, padding: "10px 14px", borderRadius: 10,
            background: "#fff5f0", color: "#c0440f", border: "1px solid #fcd5bc", fontSize: 12 }}>
            ⚠ {error}
          </div>
        )}

        <div style={{ display: "flex", justifyContent: "flex-end", gap: 10 }}>
          <button
            type="button" onClick={onClose}
            style={{ padding: "10px 20px", borderRadius: 12, fontSize: 13,
              fontWeight: 700, border: "1px solid #e2e8f0", background: "#f8fafc",
              color: "#475569", cursor: "pointer" }}
          >
            Cancelar
          </button>
          <button
            type="button"
            onClick={() => void guardar()}
            disabled={saving}
            style={{
              display: "flex", alignItems: "center", gap: 8,
              padding: "10px 22px", borderRadius: 12, fontSize: 13,
              fontWeight: 800, border: "none", cursor: saving ? "not-allowed" : "pointer",
              background: saving ? "#e2e8f0" : PRIMARY,
              color: saving ? "#94a3b8" : "#fff",
            }}
          >
            {saving
              ? <><Loader2 size={14} style={{ animation: "spin 1s linear infinite" }} /> Guardando...</>
              : <><Save size={14} /> Guardar cambio</>
            }
          </button>
        </div>
      </div>
    </div>
  );
}

// ── modal registro sesión pasada ──────────────────────────────────────────────
interface RegistrarSesionModalProps {
  sesion: SesionResumen;
  estados: EstadoAsistencia[];
  onClose: () => void;
  onSaved: () => void;
}

function RegistrarSesionModal({ sesion, estados, onClose, onSaved }: RegistrarSesionModalProps) {
  const [alumnos,   setAlumnos]   = useState<AlumnoParaSesion[]>([]);
  const [marcas,    setMarcas]    = useState<Record<number, number | null>>({});
  const [loading,   setLoading]   = useState(true);
  const [guardando, setGuardando] = useState(false);
  const [error,     setError]     = useState("");

  useEffect(() => {
    void fetchAlumnosPorSesion(sesion.id)
      .then((lista) => {
        const seg = Array.isArray(lista) ? lista : [];
        setAlumnos(seg);
        const init: Record<number, number | null> = {};
        for (const a of seg) init[a.estudiante_id] = a.estado_asistencia_id ?? null;
        setMarcas(init);
      })
      .catch(() => setError("No se pudieron cargar los alumnos."))
      .finally(() => setLoading(false));
  }, [sesion.id]);

  const guardar = async () => {
    const conMarca = alumnos.filter((a) => (marcas[a.estudiante_id] ?? null) !== null);
    if (conMarca.length === 0) {
      setError("Seleccioná el estado de al menos un alumno antes de guardar.");
      return;
    }
    setGuardando(true);
    setError("");
    let ok = 0, err = 0;
    for (const a of conMarca) {
      const res = await registrarAsistencia({
        sesion_asistencia_id: sesion.id,
        estudiante_id: a.estudiante_id,
        estado_asistencia_id: marcas[a.estudiante_id],
      });
      if (res.ok) ok++; else err++;
    }
    setGuardando(false);
    if (err === 0) {
      onSaved();
      onClose();
    } else {
      setError(`${err} registro(s) no se pudieron guardar. Los ${ok} restantes sí se guardaron.`);
    }
  };

  return (
    <div
      style={{ position: "fixed", inset: 0, zIndex: 1000, background: "rgba(15,23,42,0.45)",
        display: "flex", alignItems: "center", justifyContent: "center", padding: 16 }}
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div style={{ background: "#fff", borderRadius: 20, padding: "28px 28px 24px",
        width: "100%", maxWidth: 520, boxShadow: "0 20px 60px rgba(0,0,0,0.18)",
        maxHeight: "85vh", display: "flex", flexDirection: "column" }}>

        <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", marginBottom: 20 }}>
          <div>
            <p style={{ margin: 0, fontSize: 11, fontWeight: 800, letterSpacing: "0.2em",
              textTransform: "uppercase", color: PRIMARY }}>Registrar asistencia</p>
            <h2 style={{ margin: "4px 0 0", fontSize: 17, fontWeight: 900, color: "#0f172a" }}>
              Clase del {formatFecha(sesion.fecha_clase)}
            </h2>
            {sesion.asignatura_nombre && (
              <p style={{ margin: "2px 0 0", fontSize: 12, color: "#64748b" }}>{sesion.asignatura_nombre}</p>
            )}
          </div>
          <button type="button" onClick={onClose}
            style={{ background: "none", border: "none", cursor: "pointer",
              color: "#94a3b8", padding: 4, borderRadius: 8, lineHeight: 0 }}>
            <X size={18} />
          </button>
        </div>

        <div style={{ overflowY: "auto", flex: 1 }}>
          {loading && (
            <div style={{ display: "flex", justifyContent: "center", padding: 32 }}>
              <Loader2 size={24} style={{ animation: "spin 1s linear infinite", color: PRIMARY }} />
            </div>
          )}
          {!loading && alumnos.length === 0 && (
            <p style={{ color: "#94a3b8", textAlign: "center", padding: 24 }}>No hay alumnos inscriptos en esta clase.</p>
          )}
          {!loading && alumnos.map((a) => {
            const marcaActual = marcas[a.estudiante_id] ?? null;
            return (
              <div key={a.estudiante_id} style={{ padding: "14px 0", borderBottom: "1px solid #f1f5f9" }}>
                <p style={{ margin: "0 0 10px", fontWeight: 700, color: "#0f172a", fontSize: 14 }}>
                  {a.nombre_completo}
                  {a.cedula_identidad && (
                    <span style={{ fontWeight: 400, color: "#94a3b8", fontSize: 12, marginLeft: 8 }}>
                      CI: {a.cedula_identidad}
                    </span>
                  )}
                </p>
                <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
                  {estados.map((e) => {
                    const sel = marcaActual === e.id;
                    const c = colorEstado(e.nombre);
                    return (
                      <button key={e.id} type="button"
                        onClick={() => setMarcas((prev) => ({ ...prev, [a.estudiante_id]: sel ? null : e.id }))}
                        style={{ padding: "7px 16px", borderRadius: 20, fontSize: 12, fontWeight: 700,
                          cursor: "pointer", transition: "all 0.1s",
                          border: sel ? `2px solid ${c.color}` : `1px solid ${c.border}`,
                          background: sel ? c.bg : "#fff", color: sel ? c.color : "#94a3b8",
                          transform: sel ? "scale(1.05)" : "scale(1)" }}>
                        {e.nombre}
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>

        {error && (
          <div style={{ marginTop: 12, padding: "10px 14px", borderRadius: 10,
            background: "#fff5f0", color: "#c0440f", border: "1px solid #fcd5bc", fontSize: 12 }}>
            ⚠ {error}
          </div>
        )}

        <div style={{ display: "flex", justifyContent: "flex-end", gap: 10, marginTop: 20 }}>
          <button type="button" onClick={onClose}
            style={{ padding: "10px 20px", borderRadius: 12, fontSize: 13, fontWeight: 700,
              border: "1px solid #e2e8f0", background: "#f8fafc", color: "#475569", cursor: "pointer" }}>
            Cancelar
          </button>
          <button type="button" onClick={() => void guardar()}
            disabled={guardando || loading}
            style={{ display: "flex", alignItems: "center", gap: 8,
              padding: "10px 22px", borderRadius: 12, fontSize: 13, fontWeight: 800, border: "none",
              cursor: (guardando || loading) ? "not-allowed" : "pointer",
              background: (guardando || loading) ? "#e2e8f0" : PRIMARY,
              color: (guardando || loading) ? "#94a3b8" : "#fff" }}>
            {guardando
              ? <><Loader2 size={14} style={{ animation: "spin 1s linear infinite" }} /> Guardando...</>
              : <><Save size={14} /> Guardar asistencia</>
            }
          </button>
        </div>
      </div>
    </div>
  );
}

// ── tab Historial ─────────────────────────────────────────────────────────────
interface TabHistorialProps {
  estados: EstadoAsistencia[];
}

function TabHistorial({ estados }: TabHistorialProps) {
  const [carreras,   setCarreras]   = useState<{ id: number; nombre: string }[]>([]);
  const [ofertas,    setOfertas]    = useState<OfertaAsignaturaResumen[]>([]);
  const [carreraId,  setCarreraId]  = useState<number | null>(null);
  const [ofertaId,   setOfertaId]   = useState<number | null>(null);
  const [fechaDesde, setFechaDesde] = useState("");
  const [fechaHasta, setFechaHasta] = useState("");

  // combobox state
  const [carreraQuery, setCarreraQuery] = useState("");
  const [carreraOpen,  setCarreraOpen]  = useState(false);
  const [materiaQuery, setMateriaQuery] = useState("");
  const [materiaOpen,  setMateriaOpen]  = useState(false);
  const [loadingOfertas, setLoadingOfertas] = useState(false);

  // ── Tarea 1: filtro estudiante con debounce ───────────────────────────────
  const [estudianteQ,          setEstudianteQ]          = useState("");
  const [estudianteQDebounced, setEstudianteQDebounced] = useState("");
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const handleEstudianteQ = (val: string) => {
    setEstudianteQ(val);
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => setEstudianteQDebounced(val), 300);
  };

  const [rows,    setRows]    = useState<HistorialRow[]>([]);
  const [meta,    setMeta]    = useState<HistorialMeta | null>(null);
  const [page,    setPage]    = useState(1);
  const [loading, setLoading] = useState(false);
  const [error,   setError]   = useState("");

  const [editRow,      setEditRow]      = useState<HistorialRow | null>(null);
  const [sesionesPend, setSesionesPend] = useState<SesionResumen[]>([]);
  const [loadingPend,  setLoadingPend]  = useState(false);
  const [regSesion,    setRegSesion]    = useState<SesionResumen | null>(null);
  const [toastH,       setToastH]       = useState<string | null>(null);

  // ── Tarea 2: estados PDF unificado ────────────────────────────────────────
  const [exportando,    setExportando]    = useState(false);
  const [expPlanilla,   setExpPlanilla]   = useState(false);

  // catálogos
  useEffect(() => {
    void fetchCarrerasLista()
      .then((data) => setCarreras(Array.isArray(data) ? data : []))
      .catch(() => setError("No se pudieron cargar las carreras."));
  }, []);

  useEffect(() => {
    setOfertas([]); setOfertaId(null); setMateriaQuery("");
    setRows([]); setMeta(null);
    if (!carreraId) return;
    setLoadingOfertas(true);
    void fetchOfertasPorCarrera(carreraId)
      .then((data) => setOfertas(Array.isArray(data) ? data : []))
      .catch(() => {})
      .finally(() => setLoadingOfertas(false));
  }, [carreraId]);

  useEffect(() => {
    setRows([]); setMeta(null);
  }, [ofertaId]);

  useEffect(() => {
    setSesionesPend([]);
    if (!ofertaId) return;
    setLoadingPend(true);
    void fetchSesionesPorOferta(ofertaId, true)
      .then((data) => setSesionesPend(Array.isArray(data) ? data : []))
      .catch(() => {})
      .finally(() => setLoadingPend(false));
  }, [ofertaId]);

  const buscar = (p = 1) => {
    setLoading(true);
    setError("");
    const params = new URLSearchParams();
    params.set("page", String(p));
    params.set("page_size", "15");
    if (fechaDesde)                    params.set("fecha_desde", fechaDesde);
    if (fechaHasta)                    params.set("fecha_hasta", fechaHasta);
    if (ofertaId)                      params.set("oferta_asignatura_id", String(ofertaId));
    if (estudianteQDebounced.trim())   params.set("estudiante_q", estudianteQDebounced.trim());

    api
      .get(`/asistencias?${params.toString()}`)
      .then((res) => {
        const data = res.data as { items: HistorialRow[]; meta: HistorialMeta };
        setRows(data.items ?? []);
        setMeta(data.meta ?? null);
        setPage(p);
      })
      .catch(() => setError("No se pudo cargar el historial."))
      .finally(() => setLoading(false));
  };

  // disparar búsqueda automática cuando cambia el debounce del estudiante
  useEffect(() => {
    if (estudianteQDebounced !== "") buscar(1);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [estudianteQDebounced]);

  // ── Tarea 2: exportar PDF unificado ──────────────────────────────────────
  // Sin fechas + ofertaId → historial completo (historial-libro)
  // Con fechas O sin ofertaId → informe filtrado (/informe/pdf)
  const exportarInformeOHistorial = () => {
    const tieneFechas = fechaDesde || fechaHasta;
    setExportando(true);
    let url = "";
    let nombre = "";
    if (tieneFechas || !ofertaId) {
      url = buildPdfUrl({
        fecha_desde: fechaDesde || undefined,
        fecha_hasta: fechaHasta || undefined,
        oferta_asignatura_id: ofertaId,
      });
      nombre = tieneFechas ? "informe_asistencias.pdf" : "historial_asistencias.pdf";
    } else {
      url = buildLibroUrl("historial-libro", ofertaId);
      nombre = "historial_asistencia.pdf";
    }
    api
      .get(url, { responseType: "blob" })
      .then((res) => {
        const blob = new Blob([res.data as BlobPart], { type: "application/pdf" });
        const href = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = href;
        a.download = nombre;
        a.click();
        URL.revokeObjectURL(href);
      })
      .catch(() => setError("No se pudo generar el PDF. Intentá de nuevo."))
      .finally(() => setExportando(false));
  };

  const exportarPlanilla = () => {
    if (!ofertaId) return;
    setExpPlanilla(true);
    api
      .get(buildLibroUrl("planilla-libro", ofertaId), { responseType: "blob" })
      .then((res) => {
        const blob = new Blob([res.data as BlobPart], { type: "application/pdf" });
        const href = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = href;
        a.download = "planilla_periodo.pdf";
        a.click();
        URL.revokeObjectURL(href);
      })
      .catch(() => setError("No se pudo generar la planilla. Intentá de nuevo."))
      .finally(() => setExpPlanilla(false));
  };

  const labelPdf = (() => {
    if (exportando) return "Generando...";
    if (fechaDesde || fechaHasta) return "Informe PDF (por fecha)";
    if (ofertaId) return "Libro de asistencia (PDF)";
    return "Historial completo (PDF)";
  })();

  return (
    <div>
      {/* ── filtros carrera / materia / fechas ── */}
      <div style={{ display: "grid", gap: 16,
        gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", marginBottom: 16 }}>

        {/* carrera — combobox */}
        <div style={cardStyle}>
          <label style={labelStyle}>Carrera</label>
          <div style={{ position: "relative" }}>
            <input
              style={selectStyle}
              placeholder="Buscar carrera..."
              value={carreraQuery}
              autoComplete="off"
              onChange={(e) => { setCarreraQuery(e.target.value); setCarreraOpen(true); }}
              onFocus={() => setCarreraOpen(true)}
              onBlur={() => setTimeout(() => setCarreraOpen(false), 150)}
            />
            {carreraId && !carreraOpen && (
              <div style={{ marginTop: 4, display: "flex", alignItems: "center", gap: 6 }}>
                <span style={{ fontSize: 11, fontWeight: 700, background: "#fff7f0",
                  color: PRIMARY, borderRadius: 6, padding: "2px 8px" }}>
                  {carreras.find((c) => c.id === carreraId)?.nombre}
                </span>
                <button type="button"
                  onClick={() => { setCarreraId(null); setCarreraQuery(""); setOfertaId(null); setMateriaQuery(""); }}
                  style={{ fontSize: 11, color: "#94a3b8", background: "none", border: "none", cursor: "pointer" }}>✕</button>
              </div>
            )}
            {carreraOpen && (
              <ul style={{ position: "absolute", zIndex: 50, top: "100%", left: 0, right: 0,
                background: "#fff", border: "1px solid #e2e8f0", borderRadius: 12,
                boxShadow: "0 8px 24px rgba(0,0,0,0.1)", maxHeight: 200, overflowY: "auto",
                margin: "4px 0 0", padding: 0, listStyle: "none" }}>
                <li
                  onMouseDown={() => { setCarreraId(null); setCarreraQuery(""); setCarreraOpen(false); setOfertaId(null); setMateriaQuery(""); }}
                  style={{ padding: "9px 14px", fontSize: 13, cursor: "pointer",
                    color: "#94a3b8", borderBottom: "1px solid #f1f5f9", fontStyle: "italic" }}
                  onMouseEnter={(e) => (e.currentTarget.style.background = "#f8fafc")}
                  onMouseLeave={(e) => (e.currentTarget.style.background = "#fff")}
                >Todas las carreras</li>
                {carreras
                  .filter((c) => c.nombre.toLowerCase().includes(carreraQuery.toLowerCase()))
                  .map((c) => (
                    <li key={c.id}
                      onMouseDown={() => { setCarreraId(c.id); setCarreraQuery(c.nombre); setCarreraOpen(false); setOfertaId(null); setMateriaQuery(""); }}
                      style={{ padding: "9px 14px", fontSize: 13, cursor: "pointer",
                        color: "#0f172a", borderBottom: "1px solid #f1f5f9" }}
                      onMouseEnter={(e) => (e.currentTarget.style.background = "#fff7f0")}
                      onMouseLeave={(e) => (e.currentTarget.style.background = "#fff")}
                    >{c.nombre}</li>
                  ))}
              </ul>
            )}
          </div>
        </div>

        {/* materia — combobox */}
        <div style={cardStyle}>
          <label style={labelStyle}>Materia</label>
          <div style={{ position: "relative" }}>
            {loadingOfertas
              ? <div style={{ display: "flex", alignItems: "center", gap: 8, color: "#94a3b8", fontSize: 13 }}>
                  <Loader2 size={14} style={{ animation: "spin 1s linear infinite" }} /> Cargando...
                </div>
              : <>
                  <input
                    style={{ ...selectStyle, opacity: !carreraId ? 0.5 : 1 }}
                    placeholder={!carreraId ? "Seleccioná carrera primero..." : "Buscar materia..."}
                    disabled={!carreraId}
                    value={materiaQuery}
                    autoComplete="off"
                    onChange={(e) => { setMateriaQuery(e.target.value); setMateriaOpen(true); }}
                    onFocus={() => { if (carreraId) setMateriaOpen(true); }}
                    onBlur={() => setTimeout(() => setMateriaOpen(false), 150)}
                  />
                  {ofertaId && !materiaOpen && (
                    <div style={{ marginTop: 4, display: "flex", alignItems: "center", gap: 6 }}>
                      <span style={{ fontSize: 11, fontWeight: 700, background: "#fff7f0",
                        color: PRIMARY, borderRadius: 6, padding: "2px 8px" }}>
                        {ofertas.find((o) => o.id === ofertaId)?.asignatura_nombre}
                      </span>
                      <button type="button"
                        onClick={() => { setOfertaId(null); setMateriaQuery(""); }}
                        style={{ fontSize: 11, color: "#94a3b8", background: "none", border: "none", cursor: "pointer" }}>✕</button>
                    </div>
                  )}
                  {materiaOpen && carreraId && (
                    <ul style={{ position: "absolute", zIndex: 50, top: "100%", left: 0, right: 0,
                      background: "#fff", border: "1px solid #e2e8f0", borderRadius: 12,
                      boxShadow: "0 8px 24px rgba(0,0,0,0.1)", maxHeight: 200, overflowY: "auto",
                      margin: "4px 0 0", padding: 0, listStyle: "none" }}>
                      <li
                        onMouseDown={() => { setOfertaId(null); setMateriaQuery(""); setMateriaOpen(false); }}
                        style={{ padding: "9px 14px", fontSize: 13, cursor: "pointer",
                          color: "#94a3b8", borderBottom: "1px solid #f1f5f9", fontStyle: "italic" }}
                        onMouseEnter={(e) => (e.currentTarget.style.background = "#f8fafc")}
                        onMouseLeave={(e) => (e.currentTarget.style.background = "#fff")}
                      >Todas las materias</li>
                      {ofertas
                        .filter((o) => {
                          const q = materiaQuery.toLowerCase();
                          return o.asignatura_nombre.toLowerCase().includes(q) ||
                            (o.nivel_texto ?? "").toLowerCase().includes(q) ||
                            (o.turno_nombre ?? "").toLowerCase().includes(q);
                        })
                        .map((o) => (
                          <li key={o.id}
                            onMouseDown={() => {
                              setOfertaId(o.id);
                              setMateriaQuery(`${o.asignatura_nombre}${o.nivel_texto ? ` · ${o.nivel_texto}` : ""}${o.turno_nombre ? ` · ${o.turno_nombre}` : ""}`);
                              setMateriaOpen(false);
                            }}
                            style={{ padding: "9px 14px", fontSize: 13, cursor: "pointer",
                              color: "#0f172a", borderBottom: "1px solid #f1f5f9" }}
                            onMouseEnter={(e) => (e.currentTarget.style.background = "#fff7f0")}
                            onMouseLeave={(e) => (e.currentTarget.style.background = "#fff")}
                          >
                            <span style={{ fontWeight: 700 }}>{o.asignatura_nombre}</span>
                            {o.nivel_texto && <span style={{ color: "#64748b", fontSize: 11 }}> · {o.nivel_texto}</span>}
                            {o.turno_nombre && <span style={{ color: "#64748b", fontSize: 11 }}> · {o.turno_nombre}</span>}
                          </li>
                        ))}
                    </ul>
                  )}
                </>
            }
          </div>
        </div>

        {/* fecha desde */}
        <div style={cardStyle}>
          <label style={labelStyle}>Desde</label>
          <input
            type="date"
            value={fechaDesde}
            onChange={(e) => setFechaDesde(e.target.value)}
            style={{ ...selectStyle, appearance: "auto" }}
          />
        </div>

        {/* fecha hasta */}
        <div style={cardStyle}>
          <label style={labelStyle}>Hasta</label>
          <input
            type="date"
            value={fechaHasta}
            onChange={(e) => setFechaHasta(e.target.value)}
            style={{ ...selectStyle, appearance: "auto" }}
          />
        </div>
      </div>

      {/* ── Tarea 1: búsqueda por estudiante con debounce ── */}
      <div style={{ marginBottom: 20 }}>
        <label style={labelStyle}>Buscar estudiante</label>
        <div style={{ position: "relative", maxWidth: 360 }}>
          <input
            type="text"
            value={estudianteQ}
            onChange={(e) => handleEstudianteQ(e.target.value)}
            placeholder="Nombre o CI del estudiante..."
            style={{
              ...selectStyle,
              paddingRight: estudianteQ ? 36 : 14,
            }}
          />
          {estudianteQ && (
            <button
              type="button"
              onClick={() => { setEstudianteQ(""); setEstudianteQDebounced(""); }}
              style={{
                position: "absolute", right: 10, top: "50%", transform: "translateY(-50%)",
                background: "none", border: "none", cursor: "pointer",
                color: "#94a3b8", fontSize: 14, lineHeight: 1, padding: 2,
              }}
            >
              ✕
            </button>
          )}
        </div>
        {!carreraId && !ofertaId && estudianteQDebounced && (
          <p style={{ margin: "4px 0 0", fontSize: 11, color: "#94a3b8" }}>
            Buscando en todas las materias.
          </p>
        )}
      </div>

      {/* ── acciones ── */}
      <div style={{ display: "flex", gap: 10, marginBottom: 20, flexWrap: "wrap" }}>
        <button
          type="button"
          onClick={() => buscar(1)}
          disabled={loading}
          style={{
            display: "flex", alignItems: "center", gap: 8,
            padding: "10px 20px", borderRadius: 12, fontSize: 13,
            fontWeight: 800, border: "none", cursor: loading ? "not-allowed" : "pointer",
            background: loading ? "#e2e8f0" : PRIMARY,
            color: loading ? "#94a3b8" : "#fff",
          }}
        >
          {loading
            ? <><Loader2 size={14} style={{ animation: "spin 1s linear infinite" }} /> Buscando...</>
            : "Buscar"
          }
        </button>

        {/* Planilla del período — en blanco para imprimir, solo si hay oferta */}
        {ofertaId && (
          <button
            type="button"
            onClick={exportarPlanilla}
            disabled={expPlanilla}
            style={{
              display: "flex", alignItems: "center", gap: 8,
              padding: "10px 20px", borderRadius: 12, fontSize: 13,
              fontWeight: 800, border: "none",
              background: expPlanilla ? "#e2e8f0" : AZUL,
              color: expPlanilla ? "#94a3b8" : "#fff",
              cursor: expPlanilla ? "not-allowed" : "pointer",
            }}
          >
            {expPlanilla
              ? <><Loader2 size={14} style={{ animation: "spin 1s linear infinite" }} /> Generando...</>
              : <><Download size={14} /> Imprimir horario</>
            }
          </button>
        )}

        {/* Historial / Informe PDF — botón unificado (Tarea 2) */}
        <button
          type="button"
          onClick={exportarInformeOHistorial}
          disabled={exportando}
          style={{
            display: "flex", alignItems: "center", gap: 8,
            padding: "10px 20px", borderRadius: 12, fontSize: 13,
            fontWeight: 800, border: `1px solid ${PRIMARY}`,
            background: exportando ? "#fff7f0" : "#fff",
            color: exportando ? "#c45a1a" : PRIMARY,
            cursor: exportando ? "not-allowed" : "pointer",
          }}
        >
          {exportando
            ? <><Loader2 size={14} style={{ animation: "spin 1s linear infinite" }} /> Generando...</>
            : <><Download size={14} /> {labelPdf}</>
          }
        </button>
      </div>

      {error && (
        <div style={{ marginBottom: 16, padding: "10px 16px", borderRadius: 10,
          background: "#fff5f0", color: "#c0440f", border: "1px solid #fcd5bc", fontSize: 13 }}>
          ⚠ {error}
        </div>
      )}

      {/* ── Sesiones sin asistencia cargada ── */}
      {ofertaId && (
        <div style={{ ...cardStyle, marginBottom: 20 }}>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 10 }}>
            <p style={{ margin: 0, fontSize: 11, fontWeight: 800, letterSpacing: "0.18em",
              textTransform: "uppercase", color: "#64748b" }}>
              Clases sin asistencia cargada
            </p>
            {loadingPend && <Loader2 size={15} style={{ animation: "spin 1s linear infinite", color: "#94a3b8" }} />}
          </div>
          {!loadingPend && sesionesPend.length === 0 && (
            <p style={{ margin: 0, fontSize: 13, color: "#16a34a", fontWeight: 700 }}>
              ✓ Todas las clases tienen asistencia registrada
            </p>
          )}
          {!loadingPend && sesionesPend.length > 0 && (
            <>
              <p style={{ margin: "0 0 12px", fontSize: 12, color: "#92400e" }}>
                {sesionesPend.length} clase(s) aún no tienen asistencia — hacé clic en <strong>Registrar</strong> para cargarlas.
              </p>
              <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                {sesionesPend.map((s) => (
                  <div key={s.id} style={{ display: "flex", alignItems: "center",
                    justifyContent: "space-between", padding: "10px 16px",
                    borderRadius: 10, background: "#fff7ed", border: "1px solid #fed7aa" }}>
                    <span style={{ fontWeight: 700, color: "#0f172a", fontSize: 13 }}>
                      {formatFecha(s.fecha_clase)}
                      {s.asignatura_nombre && (
                        <span style={{ fontWeight: 400, color: "#64748b", marginLeft: 10, fontSize: 12 }}>
                          {s.asignatura_nombre}
                        </span>
                      )}
                    </span>
                    <button type="button" onClick={() => setRegSesion(s)}
                      style={{ padding: "7px 18px", borderRadius: 10, fontSize: 12, fontWeight: 800,
                        border: "none", background: PRIMARY, color: "#fff", cursor: "pointer" }}>
                      Registrar
                    </button>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>
      )}

      {/* tabla */}
      {rows.length > 0 && (
        <div style={{ ...cardStyle, padding: 0, overflow: "hidden" }}>
          <div style={{ overflowX: "auto" }}>
            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
              <thead>
                <tr style={{ background: "#f8fafc", borderBottom: "2px solid #e2e8f0" }}>
                  {["Fecha", "Estudiante", "Asignatura", "Estado", "Observación", "Acciones"].map((h) => (
                    <th key={h} style={{ padding: "12px 16px", textAlign: "left",
                      fontSize: 10, fontWeight: 800, letterSpacing: "0.15em",
                      textTransform: "uppercase", color: "#64748b", whiteSpace: "nowrap" }}>
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map((row, idx) => {
                  const c = row.estado_asistencia ? colorEstado(row.estado_asistencia) : null;
                  return (
                    <tr key={row.id}
                      style={{ background: idx % 2 === 0 ? "#fff" : "#f8fafc",
                        borderBottom: "1px solid #f1f5f9" }}>
                      <td style={{ padding: "11px 16px", whiteSpace: "nowrap", color: "#475569" }}>
                        {row.fecha}
                      </td>
                      <td style={{ padding: "11px 16px" }}>
                        <p style={{ margin: 0, fontWeight: 700, color: "#0f172a" }}>
                          {row.estudiante_nombre}
                        </p>
                        {row.cedula_identidad && (
                          <p style={{ margin: 0, fontSize: 11, color: "#94a3b8" }}>
                            CI: {row.cedula_identidad}
                          </p>
                        )}
                      </td>
                      <td style={{ padding: "11px 16px", color: "#475569" }}>
                        {row.asignatura_nombre}
                      </td>
                      <td style={{ padding: "11px 16px" }}>
                        {c && row.estado_asistencia ? (
                          <span style={{ fontSize: 11, fontWeight: 700, padding: "3px 10px",
                            borderRadius: 20, background: c.bg, color: c.color,
                            border: `1px solid ${c.border}`, whiteSpace: "nowrap" }}>
                            {row.estado_asistencia}
                          </span>
                        ) : (
                          <span style={{ color: "#cbd5e1", fontSize: 12 }}>—</span>
                        )}
                      </td>
                      <td style={{ padding: "11px 16px", color: "#64748b", maxWidth: 200,
                        overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                        {row.observacion || <span style={{ color: "#cbd5e1" }}>—</span>}
                      </td>
                      <td style={{ padding: "11px 16px" }}>
                        <button
                          type="button"
                          onClick={() => setEditRow(row)}
                          style={{ display: "flex", alignItems: "center", gap: 6,
                            padding: "6px 12px", borderRadius: 8, fontSize: 12,
                            fontWeight: 700, border: "1px solid #e2e8f0",
                            background: "#f8fafc", color: "#475569", cursor: "pointer" }}
                        >
                          <Edit3 size={12} /> Editar
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* paginación */}
          {meta && meta.total_pages > 1 && (
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between",
              padding: "14px 20px", borderTop: "1px solid #f1f5f9" }}>
              <span style={{ fontSize: 12, color: "#94a3b8" }}>
                {meta.total} registros · página {meta.page} de {meta.total_pages}
              </span>
              <div style={{ display: "flex", gap: 8 }}>
                <button
                  type="button"
                  disabled={page <= 1}
                  onClick={() => buscar(page - 1)}
                  style={{ padding: "6px 14px", borderRadius: 8, fontSize: 12,
                    fontWeight: 700, border: "1px solid #e2e8f0",
                    background: page <= 1 ? "#f8fafc" : "#fff",
                    color: page <= 1 ? "#cbd5e1" : "#475569", cursor: page <= 1 ? "not-allowed" : "pointer" }}
                >
                  ← Anterior
                </button>
                <button
                  type="button"
                  disabled={page >= meta.total_pages}
                  onClick={() => buscar(page + 1)}
                  style={{ padding: "6px 14px", borderRadius: 8, fontSize: 12,
                    fontWeight: 700, border: "1px solid #e2e8f0",
                    background: page >= meta.total_pages ? "#f8fafc" : "#fff",
                    color: page >= meta.total_pages ? "#cbd5e1" : "#475569",
                    cursor: page >= meta.total_pages ? "not-allowed" : "pointer" }}
                >
                  Siguiente →
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {!loading && rows.length === 0 && meta !== null && (
        <div style={{ ...cardStyle, color: "#94a3b8", fontSize: 13, textAlign: "center", padding: 32 }}>
          No se encontraron registros para los filtros aplicados.
        </div>
      )}

      {editRow && (
        <EditModal
          row={editRow}
          estados={estados}
          onClose={() => setEditRow(null)}
          onSaved={() => buscar(page)}
        />
      )}

      {regSesion && (
        <RegistrarSesionModal
          sesion={regSesion}
          estados={estados}
          onClose={() => setRegSesion(null)}
          onSaved={() => {
            setSesionesPend((prev) => prev.filter((s) => s.id !== regSesion.id));
            setToastH(`Asistencia guardada · clase del ${formatFecha(regSesion.fecha_clase)}`);
            setTimeout(() => setToastH(null), 3000);
            buscar(page);
          }}
        />
      )}

      {toastH && (
        <div style={{ position: "fixed", bottom: 28, right: 28, zIndex: 9999,
          background: "#16a34a", color: "#fff", padding: "12px 20px", borderRadius: 14,
          fontSize: 13, fontWeight: 700, boxShadow: "0 8px 24px rgba(0,0,0,0.25)",
          display: "flex", alignItems: "center", gap: 10, animation: "slideUp 0.2s ease" }}>
          <CheckCircle size={16} color="#4ade80" />
          {toastH}
        </div>
      )}
    </div>
  );
}

// ── tab Registro ──────────────────────────────────────────────────────────────
interface TabRegistroProps {
  estados: EstadoAsistencia[];
}

function TabRegistro({ estados }: TabRegistroProps) {
  const [carreras,  setCarreras]  = useState<{ id: number; nombre: string }[]>([]);
  const [ofertas,   setOfertas]   = useState<OfertaAsignaturaResumen[]>([]);
  const [sesiones,  setSesiones]  = useState<SesionResumen[]>([]);

  const [carreraId, setCarreraId] = useState<number | null>(null);
  const [ofertaId,  setOfertaId]  = useState<number | null>(null);
  const [sesionId,  setSesionId]  = useState<number | null>(null);

  const [carreraQuery,  setCarreraQuery]  = useState("");
  const [carreraOpen,   setCarreraOpen]   = useState(false);
  const [materiaQuery,  setMateriaQuery]  = useState("");
  const [materiaOpen,   setMateriaOpen]   = useState(false);
  const [sesionQuery,   setSesionQuery]   = useState("");
  const [sesionOpen,    setSesionOpen]    = useState(false);

  const [alumnos, setAlumnos] = useState<AlumnoParaSesion[]>([]);
  const [marcas,  setMarcas]  = useState<Record<number, number | null>>({});

  const [loadingOfertas,  setLoadingOfertas]  = useState(false);
  const [loadingSesiones, setLoadingSesiones] = useState(false);
  const [loadingAlumnos,  setLoadingAlumnos]  = useState(false);
  const [guardando,       setGuardando]       = useState(false);
  const [resultado,       setResultado]       = useState<{ ok: number; err: number } | null>(null);
  const [error,           setError]           = useState("");
  const [toast,           setToast]           = useState<string | null>(null);

  const [exportando,          setExportando]          = useState(false);
  const [exportandoPlanilla,  setExportandoPlanilla]  = useState(false);
  const [exportandoLibro,     setExportandoLibro]     = useState(false);
  const [exportandoHistorial, setExportandoHistorial] = useState(false);

  const [focusedIdx, setFocusedIdx] = useState(-1);
  const rowRefs = useRef<(HTMLDivElement | null)[]>([]);

  const handleRowKeyDown = (e: React.KeyboardEvent, idx: number) => {
    const num = parseInt(e.key, 10);
    if (!isNaN(num) && num >= 1 && num <= estados.length) {
      e.preventDefault();
      const estado = estados[num - 1];
      if (estado) {
        marcar(alumnos[idx].estudiante_id, estado.id);
        const next = idx + 1;
        if (next < alumnos.length) setTimeout(() => rowRefs.current[next]?.focus(), 0);
      }
      return;
    }
    if (e.key === "ArrowDown" || e.key === "Enter") {
      e.preventDefault();
      const next = idx + 1;
      if (next < alumnos.length) rowRefs.current[next]?.focus();
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      const prev = idx - 1;
      if (prev >= 0) rowRefs.current[prev]?.focus();
    }
  };

  useEffect(() => {
    void fetchCarrerasLista()
      .then((data) => setCarreras(Array.isArray(data) ? data : []))
      .catch(() => setError("No se pudieron cargar las carreras."));
  }, []);

  useEffect(() => {
    setOfertas([]); setOfertaId(null);
    setSesiones([]); setSesionId(null);
    setAlumnos([]); setMarcas({});
    setError("");
    if (!carreraId) return;
    setLoadingOfertas(true);
    void fetchOfertasPorCarrera(carreraId)
      .then((data) => setOfertas(Array.isArray(data) ? data : []))
      .catch(() => setError("No se pudieron cargar las materias."))
      .finally(() => setLoadingOfertas(false));
  }, [carreraId]);

  useEffect(() => {
    setSesiones([]); setSesionId(null);
    setAlumnos([]); setMarcas({});
    setError("");
    if (!ofertaId) return;
    setLoadingSesiones(true);
    void fetchSesionesPorOferta(ofertaId, true)
      .then((data) => setSesiones(Array.isArray(data) ? data : []))
      .catch(() => setError("No se pudieron cargar las sesiones."))
      .finally(() => setLoadingSesiones(false));
  }, [ofertaId]);

  useEffect(() => {
    setAlumnos([]); setMarcas({});
    setResultado(null); setError("");
    if (!sesionId) return;
    setLoadingAlumnos(true);
    void fetchAlumnosPorSesion(sesionId)
      .then((lista) => {
        const listaSegura = Array.isArray(lista) ? lista : [];
        setAlumnos(listaSegura);
        const init: Record<number, number | null> = {};
        for (const a of listaSegura) init[a.estudiante_id] = a.estado_asistencia_id ?? null;
        setMarcas(init);
      })
      .catch(() => setError("No se pudo cargar la lista de alumnos."))
      .finally(() => setLoadingAlumnos(false));
  }, [sesionId]);

  const marcar = (estudianteId: number, estadoId: number) => {
    setMarcas((prev) => ({
      ...prev,
      [estudianteId]: prev[estudianteId] === estadoId ? null : estadoId,
    }));
  };

  const recargarAlumnos = async () => {
    if (!sesionId) return;
    const lista = await fetchAlumnosPorSesion(sesionId);
    const listaSegura = Array.isArray(lista) ? lista : [];
    setAlumnos(listaSegura);
    const updated: Record<number, number | null> = {};
    for (const a of listaSegura) updated[a.estudiante_id] = a.estado_asistencia_id ?? null;
    setMarcas(updated);
  };

  const guardar = async () => {
    if (!sesionId) return;
    setGuardando(true); setError(""); setResultado(null);
    let ok = 0; let err = 0;

    for (const alumno of alumnos) {
      const estadoId = marcas[alumno.estudiante_id] ?? null;
      if (alumno.ya_tiene_detalle && alumno.detalle_id) {
        try {
          await api.put(`/asistencias/${alumno.detalle_id}`, { estado_asistencia_id: estadoId });
          ok++;
        } catch { err++; }
      } else {
        try {
          const res = await registrarAsistencia({
            sesion_asistencia_id: sesionId,
            estudiante_id: alumno.estudiante_id,
            estado_asistencia_id: estadoId,
          });
          if (res.ok) ok++; else { err++; if (res.error) setError(res.error); }
        } catch { err++; }
      }
    }

    setResultado({ ok, err });
    setGuardando(false);

    if (err === 0) {
      setToast(`Asistencia guardada · ${ok} ${ok === 1 ? "registro" : "registros"}`);
      setTimeout(() => setToast(null), 3000);
      setSesiones((prev) => prev.filter((s) => s.id !== sesionId));
      setSesionId(null);
      setSesionQuery("");
    } else {
      try { await recargarAlumnos(); } catch { /* ignorar */ }
    }
  };

  const exportarLibroPdf = (endpoint: "planilla-libro" | "historial-libro") => {
    if (!ofertaId) return;
    const setter = endpoint === "planilla-libro" ? setExportandoLibro : setExportandoHistorial;
    setter(true);
    const url = buildLibroUrl(endpoint, ofertaId);
    const nombre = endpoint === "planilla-libro" ? "planilla_periodo.pdf" : "historial_asistencia.pdf";
    api
      .get(url, { responseType: "blob" })
      .then((res) => {
        const blob = new Blob([res.data as BlobPart], { type: "application/pdf" });
        const href = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = href;
        a.download = nombre;
        a.click();
        URL.revokeObjectURL(href);
      })
      .catch(() => setError("No se pudo generar el PDF. Intentá de nuevo."))
      .finally(() => setter(false));
  };

  const exportarPlanillaSesion = () => {
    if (!sesionId) return;
    setExportandoPlanilla(true);
    api
      .get(`/sesiones/${sesionId}/planilla-pdf`, { responseType: "blob" })
      .then((res) => {
        const blob = new Blob([res.data as BlobPart], { type: "application/pdf" });
        const href = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = href;
        a.download = "planilla_sesion.pdf";
        a.click();
        URL.revokeObjectURL(href);
      })
      .catch(() => setError("No se pudo generar la planilla. Intentá de nuevo."))
      .finally(() => setExportandoPlanilla(false));
  };

  const exportarPdf = () => {
    const url = buildPdfUrl({ oferta_asignatura_id: ofertaId });
    setExportando(true);
    api
      .get(url, { responseType: "blob" })
      .then((res) => {
        const blob = new Blob([res.data as BlobPart], { type: "application/pdf" });
        const href = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = href;
        a.download = "informe_asistencias.pdf";
        a.click();
        URL.revokeObjectURL(href);
      })
      .catch(() => setError("No se pudo generar el PDF. Intentá de nuevo."))
      .finally(() => setExportando(false));
  };

  return (
    <div>
      {toast && (
        <div style={{
          position: "fixed", bottom: 28, right: 28, zIndex: 9999,
          background: "#16a34a", color: "#fff",
          padding: "12px 20px", borderRadius: 14,
          fontSize: 13, fontWeight: 700,
          boxShadow: "0 8px 24px rgba(0,0,0,0.25)",
          display: "flex", alignItems: "center", gap: 10,
          animation: "slideUp 0.2s ease",
        }}>
          <CheckCircle size={16} color="#4ade80" />
          {toast}
        </div>
      )}

      {/* selectores */}
      <div style={{ display: "grid", gap: 16,
        gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", marginBottom: 24 }}>

        {/* carrera — combobox */}
        <div style={cardStyle}>
          <label style={labelStyle}>Carrera</label>
          <div style={{ position: "relative" }}>
            <input
              style={selectStyle}
              placeholder="Buscar carrera..."
              value={carreraQuery}
              autoComplete="off"
              onChange={(e) => { setCarreraQuery(e.target.value); setCarreraOpen(true); }}
              onFocus={() => setCarreraOpen(true)}
              onBlur={() => setTimeout(() => setCarreraOpen(false), 150)}
            />
            {carreraId && !carreraOpen ? (
              <div style={{ marginTop: 4, display: "flex", alignItems: "center", gap: 6 }}>
                <span style={{ fontSize: 11, fontWeight: 700, background: "#fff7f0",
                  color: PRIMARY, borderRadius: 6, padding: "2px 8px" }}>
                  {carreras.find((c) => c.id === carreraId)?.nombre}
                </span>
                <button type="button"
                  onClick={() => { setCarreraId(null); setCarreraQuery(""); setSesiones([]); setSesionId(null); setOfertas([]); setOfertaId(null); }}
                  style={{ fontSize: 11, color: "#94a3b8", background: "none", border: "none", cursor: "pointer" }}>✕</button>
              </div>
            ) : null}
            {carreraOpen ? (
              <ul style={{ position: "absolute", zIndex: 50, top: "100%", left: 0, right: 0,
                background: "#fff", border: "1px solid #e2e8f0", borderRadius: 12,
                boxShadow: "0 8px 24px rgba(0,0,0,0.1)", maxHeight: 200, overflowY: "auto",
                margin: "4px 0 0", padding: 0, listStyle: "none" }}>
                {carreras
                  .filter((c) => c.nombre.toLowerCase().includes(carreraQuery.toLowerCase()))
                  .map((c) => (
                    <li key={c.id}
                      onMouseDown={() => {
                        setCarreraId(c.id); setCarreraQuery(c.nombre); setCarreraOpen(false);
                        setOfertaId(null); setMateriaQuery(""); setSesionId(null);
                      }}
                      style={{ padding: "9px 14px", fontSize: 13, cursor: "pointer",
                        color: "#0f172a", borderBottom: "1px solid #f1f5f9" }}
                      onMouseEnter={(e) => (e.currentTarget.style.background = "#fff7f0")}
                      onMouseLeave={(e) => (e.currentTarget.style.background = "#fff")}
                    >{c.nombre}</li>
                  ))}
              </ul>
            ) : null}
          </div>
        </div>

        {/* materia — combobox */}
        <div style={cardStyle}>
          <label style={labelStyle}>Materia</label>
          <div style={{ position: "relative" }}>
            {loadingOfertas
              ? <div style={{ display: "flex", alignItems: "center", gap: 8, color: "#94a3b8", fontSize: 13 }}>
                  <Loader2 size={14} style={{ animation: "spin 1s linear infinite" }} /> Cargando...
                </div>
              : <>
                  <input
                    style={{ ...selectStyle, opacity: !carreraId ? 0.5 : 1 }}
                    placeholder={!carreraId ? "Seleccioná carrera primero..." : "Buscar materia..."}
                    disabled={!carreraId}
                    value={materiaQuery}
                    autoComplete="off"
                    onChange={(e) => { setMateriaQuery(e.target.value); setMateriaOpen(true); }}
                    onFocus={() => { if (carreraId) setMateriaOpen(true); }}
                    onBlur={() => setTimeout(() => setMateriaOpen(false), 150)}
                  />
                  {ofertaId && !materiaOpen ? (
                    <div style={{ marginTop: 4, display: "flex", alignItems: "center", gap: 6 }}>
                      <span style={{ fontSize: 11, fontWeight: 700, background: "#fff7f0",
                        color: PRIMARY, borderRadius: 6, padding: "2px 8px" }}>
                        {ofertas.find((o) => o.id === ofertaId)?.asignatura_nombre}
                      </span>
                      <button type="button"
                        onClick={() => { setOfertaId(null); setMateriaQuery(""); setSesionId(null); setSesiones([]); }}
                        style={{ fontSize: 11, color: "#94a3b8", background: "none", border: "none", cursor: "pointer" }}>✕</button>
                    </div>
                  ) : null}
                  {materiaOpen && carreraId ? (
                    <ul style={{ position: "absolute", zIndex: 50, top: "100%", left: 0, right: 0,
                      background: "#fff", border: "1px solid #e2e8f0", borderRadius: 12,
                      boxShadow: "0 8px 24px rgba(0,0,0,0.1)", maxHeight: 200, overflowY: "auto",
                      margin: "4px 0 0", padding: 0, listStyle: "none" }}>
                      {ofertas
                        .filter((o) => {
                          const q = materiaQuery.toLowerCase();
                          return o.asignatura_nombre.toLowerCase().includes(q) ||
                            (o.nivel_texto ?? "").toLowerCase().includes(q) ||
                            (o.turno_nombre ?? "").toLowerCase().includes(q);
                        })
                        .map((o) => (
                          <li key={o.id}
                            onMouseDown={() => {
                              setOfertaId(o.id);
                              setMateriaQuery(`${o.asignatura_nombre}${o.nivel_texto ? ` · ${o.nivel_texto}` : ""}${o.turno_nombre ? ` · ${o.turno_nombre}` : ""}`);
                              setMateriaOpen(false); setSesionId(null);
                            }}
                            style={{ padding: "9px 14px", fontSize: 13, cursor: "pointer",
                              color: "#0f172a", borderBottom: "1px solid #f1f5f9" }}
                            onMouseEnter={(e) => (e.currentTarget.style.background = "#fff7f0")}
                            onMouseLeave={(e) => (e.currentTarget.style.background = "#fff")}
                          >
                            <span style={{ fontWeight: 700 }}>{o.asignatura_nombre}</span>
                            {o.nivel_texto ? <span style={{ color: "#64748b", fontSize: 11 }}> · {o.nivel_texto}</span> : null}
                            {o.turno_nombre ? <span style={{ color: "#64748b", fontSize: 11 }}> · {o.turno_nombre}</span> : null}
                          </li>
                        ))}
                    </ul>
                  ) : null}
                </>
            }
          </div>
        </div>

        {/* sesión — combobox */}
        <div style={cardStyle}>
          <label style={labelStyle}>Sesión / Fecha</label>
          <div style={{ position: "relative" }}>
            {loadingSesiones
              ? <div style={{ display: "flex", alignItems: "center", gap: 8, color: "#94a3b8", fontSize: 13 }}>
                  <Loader2 size={14} style={{ animation: "spin 1s linear infinite" }} /> Cargando...
                </div>
              : <>
                  <input
                    style={{ ...selectStyle, opacity: !ofertaId ? 0.5 : 1 }}
                    placeholder={!ofertaId ? "Seleccioná materia primero..." : "Buscar fecha..."}
                    disabled={!ofertaId}
                    value={sesionQuery}
                    autoComplete="off"
                    onChange={(e) => { setSesionQuery(e.target.value); setSesionOpen(true); }}
                    onFocus={() => { if (ofertaId) setSesionOpen(true); }}
                    onBlur={() => setTimeout(() => setSesionOpen(false), 150)}
                  />
                  {sesionId && !sesionOpen ? (
                    <div style={{ marginTop: 4, display: "flex", alignItems: "center", gap: 6 }}>
                      <span style={{ fontSize: 11, fontWeight: 700, background: "#fff7f0",
                        color: PRIMARY, borderRadius: 6, padding: "2px 8px" }}>
                        {formatFecha(sesiones.find((s) => s.id === sesionId)?.fecha_clase ?? "")}
                      </span>
                      <button type="button"
                        onClick={() => { setSesionId(null); setSesionQuery(""); setAlumnos([]); setMarcas({}); }}
                        style={{ fontSize: 11, color: "#94a3b8", background: "none", border: "none", cursor: "pointer" }}>✕</button>
                    </div>
                  ) : null}
                  {sesionOpen && ofertaId ? (
                    <ul style={{ position: "absolute", zIndex: 50, top: "100%", left: 0, right: 0,
                      background: "#fff", border: "1px solid #e2e8f0", borderRadius: 12,
                      boxShadow: "0 8px 24px rgba(0,0,0,0.1)", maxHeight: 220, overflowY: "auto",
                      margin: "4px 0 0", padding: 0, listStyle: "none" }}>
                      {sesiones.length === 0
                        ? <li style={{ padding: "12px 14px", fontSize: 13, color: "#94a3b8" }}>
                            No hay sesiones pendientes
                          </li>
                        : sesiones
                            .filter((s) => s.fecha_clase.includes(sesionQuery) ||
                              (s.docente_nombre ?? "").toLowerCase().includes(sesionQuery.toLowerCase()))
                            .map((s) => (
                              <li key={s.id}
                                onMouseDown={() => {
                                  setSesionId(s.id);
                                  setSesionQuery(formatFecha(s.fecha_clase));
                                  setSesionOpen(false);
                                }}
                                style={{ padding: "9px 14px", fontSize: 13, cursor: "pointer",
                                  color: "#0f172a", borderBottom: "1px solid #f1f5f9" }}
                                onMouseEnter={(e) => (e.currentTarget.style.background = "#fff7f0")}
                                onMouseLeave={(e) => (e.currentTarget.style.background = "#fff")}
                              >
                                <span style={{ fontWeight: 700 }}>{formatFecha(s.fecha_clase)}</span>
                                {s.docente_nombre
                                  ? <span style={{ color: "#64748b", fontSize: 11 }}> · {s.docente_nombre}</span>
                                  : null}
                              </li>
                            ))
                      }
                    </ul>
                  ) : null}
                </>
            }
          </div>
        </div>
      </div>

      {/* botones de exportar */}
      {(ofertaId || sesionId) && (
        <div style={{ display: "flex", gap: 10, marginBottom: 16, flexWrap: "wrap" }}>
          {sesionId && (
            <button
              type="button"
              onClick={exportarPlanillaSesion}
              disabled={exportandoPlanilla}
              style={{
                display: "inline-flex", alignItems: "center", gap: 8,
                padding: "9px 18px", borderRadius: 12, fontSize: 13,
                fontWeight: 800, border: "none",
                background: exportandoPlanilla ? "#e2e8f0" : PRIMARY,
                color: exportandoPlanilla ? "#94a3b8" : "#fff",
                cursor: exportandoPlanilla ? "not-allowed" : "pointer",
                boxShadow: exportandoPlanilla ? "none" : "0 4px 14px rgba(220,102,31,0.3)",
              }}
            >
              {exportandoPlanilla
                ? <><Loader2 size={13} style={{ animation: "spin 1s linear infinite" }} /> Generando...</>
                : <><Download size={13} /> Planilla esta sesión</>
              }
            </button>
          )}
          {ofertaId && (
            <button
              type="button"
              onClick={() => exportarLibroPdf("planilla-libro")}
              disabled={exportandoLibro}
              style={{
                display: "inline-flex", alignItems: "center", gap: 8,
                padding: "9px 18px", borderRadius: 12, fontSize: 13,
                fontWeight: 800, border: "none",
                background: exportandoLibro ? "#e2e8f0" : AZUL,
                color: exportandoLibro ? "#94a3b8" : "#fff",
                cursor: exportandoLibro ? "not-allowed" : "pointer",
                boxShadow: exportandoLibro ? "none" : "0 4px 14px rgba(30,58,95,0.3)",
              }}
            >
              {exportandoLibro
                ? <><Loader2 size={13} style={{ animation: "spin 1s linear infinite" }} /> Generando...</>
                : <><Download size={13} /> Imprimir horario</>
              }
            </button>
          )}
          {ofertaId && (
            <button
              type="button"
              onClick={() => exportarLibroPdf("historial-libro")}
              disabled={exportandoHistorial}
              style={{
                display: "inline-flex", alignItems: "center", gap: 8,
                padding: "9px 18px", borderRadius: 12, fontSize: 13,
                fontWeight: 800, border: `1px solid ${AZUL}`,
                background: exportandoHistorial ? "#f0f4f8" : "#fff",
                color: exportandoHistorial ? "#718096" : AZUL,
                cursor: exportandoHistorial ? "not-allowed" : "pointer",
              }}
            >
              {exportandoHistorial
                ? <><Loader2 size={13} style={{ animation: "spin 1s linear infinite" }} /> Generando...</>
                : <><Download size={13} /> Historial de asistencia</>
              }
            </button>
          )}
          {ofertaId && (
            <button
              type="button"
              onClick={exportarPdf}
              disabled={exportando}
              style={{
                display: "inline-flex", alignItems: "center", gap: 8,
                padding: "9px 18px", borderRadius: 12, fontSize: 13,
                fontWeight: 800, border: `1px solid ${PRIMARY}`,
                background: exportando ? "#fff7f0" : "#fff",
                color: exportando ? "#c45a1a" : PRIMARY,
                cursor: exportando ? "not-allowed" : "pointer",
              }}
            >
              {exportando
                ? <><Loader2 size={13} style={{ animation: "spin 1s linear infinite" }} /> Generando...</>
                : <><Download size={13} /> Informe PDF</>
              }
            </button>
          )}
        </div>
      )}

      {error && (
        <div style={{ marginBottom: 16, padding: "10px 16px", borderRadius: 10,
          background: "#fff5f0", color: "#c0440f", border: "1px solid #fcd5bc", fontSize: 13 }}>
          ⚠ {error}
        </div>
      )}

      {resultado && (
        <div style={{ marginBottom: 16, padding: "10px 16px", borderRadius: 10,
          background: "#f0fdf4", color: "#166534", border: "1px solid #bbf7d0",
          fontSize: 13, display: "flex", alignItems: "center", gap: 8 }}>
          <CheckCircle size={15} />
          Guardado: {resultado.ok} registros correctos
          {resultado.err > 0 && ` · ${resultado.err} con error`}
        </div>
      )}

      {loadingAlumnos && (
        <div style={{ ...cardStyle, display: "flex", alignItems: "center", gap: 10, color: "#94a3b8" }}>
          <Loader2 size={16} style={{ animation: "spin 1s linear infinite" }} />
          <span style={{ fontSize: 13 }}>Cargando alumnos...</span>
        </div>
      )}

      {!loadingAlumnos && alumnos.length > 0 && (
        <div style={cardStyle}>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 16 }}>
            <div>
              <h3 style={{ margin: 0, fontSize: 13, fontWeight: 800,
                letterSpacing: "0.15em", textTransform: "uppercase", color: "#475569" }}>
                Lista de alumnos
              </h3>
              <p style={{ margin: "2px 0 0", fontSize: 12, color: "#94a3b8" }}>
                {alumnos.length} inscriptos · seleccioná el estado para cada alumno
              </p>
            </div>
            <button
              type="button"
              onClick={() => void guardar()}
              disabled={guardando}
              style={{
                display: "flex", alignItems: "center", gap: 8,
                padding: "10px 20px", borderRadius: 12, cursor: "pointer",
                border: "none", fontSize: 13, fontWeight: 800,
                background: guardando ? "#e2e8f0" : PRIMARY,
                color: guardando ? "#94a3b8" : "#fff",
                transition: "all 0.15s",
              }}
            >
              {guardando
                ? <><Loader2 size={14} style={{ animation: "spin 1s linear infinite" }} /> Guardando...</>
                : <><Save size={14} /> Guardar todo</>
              }
            </button>
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
            <p style={{ margin: "0 0 6px", fontSize: 11, color: "#94a3b8" }}>
              Clic en una fila para activarla · <b>1–{estados.length}</b> marca el estado · <b>↑↓ / Enter</b> avanza al siguiente
            </p>

            <div style={{
              display: "grid",
              gridTemplateColumns: `28px 1fr repeat(${estados.length}, 80px)`,
              gap: 8, padding: "6px 16px", borderRadius: 8,
              background: "#f8fafc", border: "1px solid #e2e8f0", marginBottom: 2,
            }}>
              <span style={{ fontSize: 10, fontWeight: 800, letterSpacing: "0.1em",
                textTransform: "uppercase", color: "#94a3b8" }}>#</span>
              <span style={{ fontSize: 10, fontWeight: 800, letterSpacing: "0.1em",
                textTransform: "uppercase", color: "#94a3b8" }}>Estudiante</span>
              {estados.map((e, ei) => {
                const c = colorEstado(e.nombre);
                return (
                  <span key={e.id} style={{ fontSize: 10, fontWeight: 800,
                    letterSpacing: "0.1em", textTransform: "uppercase",
                    color: c.color, textAlign: "center" }}>
                    <span style={{ opacity: 0.55, marginRight: 2 }}>[{ei + 1}]</span>{e.nombre}
                  </span>
                );
              })}
            </div>

            {alumnos.map((alumno, idx) => {
              const idEstado = marcas[alumno.estudiante_id] ?? null;
              const isFocused = focusedIdx === idx;
              const bgRow = idEstado === null
                ? (idx % 2 === 0 ? "#fff" : "#f8fafc")
                : colorEstado(estados.find((e) => e.id === idEstado)?.nombre ?? "").bg;

              return (
                <div
                  key={alumno.estudiante_id}
                  ref={el => { rowRefs.current[idx] = el; }}
                  tabIndex={0}
                  onFocus={() => setFocusedIdx(idx)}
                  onBlur={() => setFocusedIdx(-1)}
                  onKeyDown={(e) => handleRowKeyDown(e, idx)}
                  style={{
                    display: "grid",
                    gridTemplateColumns: `28px 1fr repeat(${estados.length}, 80px)`,
                    gap: 8, alignItems: "center", padding: "10px 16px",
                    borderRadius: 10, background: bgRow,
                    border: isFocused ? `2px solid ${PRIMARY}` : "1px solid #f1f5f9",
                    transition: "background 0.15s, border-color 0.1s",
                    outline: "none",
                  }}
                >
                  <span style={{ fontSize: 12, fontWeight: 700, color: "#94a3b8", textAlign: "right" }}>
                    {idx + 1}
                  </span>
                  <div style={{ minWidth: 0 }}>
                    <p style={{ margin: 0, fontSize: 13, fontWeight: 700, color: "#0f172a",
                      overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                      {alumno.nombre_completo}
                    </p>
                    <p style={{ margin: 0, fontSize: 11, color: "#94a3b8" }}>
                      {alumno.cedula_identidad ? `CI: ${alumno.cedula_identidad}` : ""}
                      {alumno.codigo_estudiante ? ` · Cód: ${alumno.codigo_estudiante}` : ""}
                    </p>
                  </div>
                  {estados.map((e) => {
                    const sel = idEstado === e.id;
                    const c = colorEstado(e.nombre);
                    return (
                      <label key={e.id} style={{ display: "flex", alignItems: "center",
                        justifyContent: "center", cursor: "pointer" }}>
                        <input
                          type="radio"
                          name={`asistencia-${alumno.estudiante_id}`}
                          checked={sel}
                          onChange={() => marcar(alumno.estudiante_id, e.id)}
                          tabIndex={-1}
                          style={{ width: 18, height: 18, accentColor: c.color, cursor: "pointer" }}
                        />
                      </label>
                    );
                  })}
                </div>
              );
            })}
          </div>

          <div style={{ marginTop: 20, display: "flex", justifyContent: "flex-end" }}>
            <button
              type="button"
              onClick={() => void guardar()}
              disabled={guardando}
              style={{ display: "flex", alignItems: "center", gap: 8,
                padding: "12px 28px", borderRadius: 12, cursor: "pointer",
                border: "none", fontSize: 14, fontWeight: 800,
                background: guardando ? "#e2e8f0" : PRIMARY,
                color: guardando ? "#94a3b8" : "#fff" }}>
              {guardando
                ? <><Loader2 size={15} style={{ animation: "spin 1s linear infinite" }} /> Guardando...</>
                : <><Save size={15} /> Guardar asistencias</>
              }
            </button>
          </div>
        </div>
      )}

      {!loadingAlumnos && sesionId && alumnos.length === 0 && (
        <div style={{ ...cardStyle, color: "#94a3b8", fontSize: 13, textAlign: "center", padding: 32 }}>
          No hay alumnos inscriptos en esta sesión.
        </div>
      )}
    </div>
  );
}

// ── componente principal ──────────────────────────────────────────────────────
export function AsistenciasSecretariaPage() {
  const [tab,     setTab]     = useState<"registro" | "historial">("registro");
  const [estados, setEstados] = useState<EstadoAsistencia[]>([]);

  useEffect(() => {
    void fetchEstadosAsistencia().then(setEstados).catch(() => {});
  }, []);

  const tabBtn = (id: "registro" | "historial", label: string) => {
    const active = tab === id;
    return (
      <button
        type="button"
        onClick={() => setTab(id)}
        style={{
          padding: "9px 22px", borderRadius: 10, fontSize: 13,
          fontWeight: 800, border: "none", cursor: "pointer",
          background: active ? PRIMARY : "transparent",
          color: active ? "#fff" : "#64748b",
          transition: "all 0.15s",
        }}
      >
        {label}
      </button>
    );
  };

  return (
    <section>
      <style>{SPIN}</style>

      <div className="mb-6">
        <p style={{ margin: 0, fontSize: 11, fontWeight: 800, letterSpacing: "0.25em",
          textTransform: "uppercase", color: PRIMARY }}>
          Asistente Académico
        </p>
        <h1 style={{ margin: "4px 0 0", fontSize: 22, fontWeight: 900, color: "#0f172a" }}>
          Asistencias
        </h1>
        <p style={{ margin: "4px 0 0", fontSize: 13, color: "#64748b" }}>
          Registrá asistencias o consultá el historial y editá con motivo.
        </p>
      </div>

      <div style={{ display: "inline-flex", background: "#f1f5f9", borderRadius: 12,
        padding: 4, marginBottom: 24, gap: 2 }}>
        {tabBtn("registro",  "Registro")}
        {tabBtn("historial", "Historial")}
      </div>

      {tab === "registro"  && <TabRegistro  estados={estados} />}
      {tab === "historial" && <TabHistorial estados={estados} />}
    </section>
  );
}