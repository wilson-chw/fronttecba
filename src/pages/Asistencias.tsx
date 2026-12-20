import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ReporteRiesgoAsistenciaPanel } from "../components/ReporteRiesgoAsistenciaPanel";
import { ConsultaAsistenciasPanel } from "../components/ConsultaAsistenciasPanel";
import { PlanillaControlAsistencia } from "../components/PlanillaControlAsistencia";
import {
  Download,
  Edit3,
  Loader2,
  Save,
  X,
  CheckCircle2,
  XCircle,
  Clock,
  AlertTriangle,
  Plus,
  Search,
  Building2,
  Calendar,
  ShieldCheck,
  Check,
  FileCheck,
  ClipboardCheck,
  Users,
  Eye,
  FileText,
  UserX,
  UserCheck,
  Trash2,
  Filter,
  RotateCcw,
  Sparkles,
  Lock,
  BarChart3,
  TrendingDown,
} from "lucide-react";

import {
  api,
  fetchCarrerasLista,
  fetchEstadosAsistencia,
  fetchOfertasPorCarrera,
  fetchAlumnosPorSesion,
  confirmarAsistenciaAsistente,
  fetchLicencias,
  crearLicencia,
  anularLicencia,
  fetchEstudiantes,
  fetchSesionHoy,
  fetchPeriodosLista,
  fetchReporteAsistencias,
} from "../api/client";
import { PageHeader } from "../components/PageHeader";
import { PaginationControls } from "../components/PaginationControls";
import { useRealtimeRefresh } from "../realtime/useRealtimeRefresh";
import { useAuth } from "../hooks/AuthProvider";
import { getUserRoleCode, ROLE_ADMIN } from "../auth/roles";
import type {
  Asistencia,
  Carrera,
  EstadoAsistencia,
  OfertaAsignaturaResumen,
  PageMeta,
  SesionResumen,
  AlumnoParaSesion,
  LicenciaEstudiante,
  PeriodoAcademico,
  ReporteAsistenciaAlumno,
} from "../types/api";
import { formatFecha } from "../utils/format";
import { colorEstadoAsistencia } from "../utils/colors";

const defaultMeta: PageMeta = { page: 1, page_size: 20, total: 0, total_pages: 0 };
const PRIMARY = "#dc661f";
const AZUL = "#1e3a5f";
const ESTADOS_REPORTE_ASISTENCIA = [
  { id: "PRESENTE", label: "Presente" },
  { id: "FALTA", label: "Falta / Ausente" },
  { id: "JUSTIFICADO", label: "Ausente Justificado" },
  { id: "RETRASO", label: "Retraso / Tardanza" },
  { id: "LICENCIA", label: "Licencia / Permiso" },
  { id: "CONGELADO", label: "Congelado" },
  { id: "ABANDONO", label: "Abandono" },
] as const;
type EstadoReporteAsistencia = (typeof ESTADOS_REPORTE_ASISTENCIA)[number]["id"];

function getTodayIso() {
  return new Date().toISOString().slice(0, 10);
}

// ── helpers ───────────────────────────────────────────────────────────────────
function badgeEstado(nombre: string | null) {
  if (!nombre) return <span className="text-slate-300 text-xs">—</span>;
  const c = colorEstadoAsistencia(nombre);
  return (
    <span
      className="inline-block rounded-full border px-2 py-0.5 text-xs font-bold"
      style={{ background: c.bg, color: c.text, borderColor: c.border }}
    >
      {nombre}
    </span>
  );
}

/** Returns card border+bg color based on sesion estado */
function sesionCardStyle(estado: string | null): React.CSSProperties {
  if (estado === "CONFIRMADA") return { borderColor: "#10b981", background: "#f0fdf4" };
  if (estado === "CONFIRMADA_SIN_DOCENTE") return { borderColor: "#ef4444", background: "#fef2f2" };
  if (estado === "PENDIENTE_CONFIRMACION") return { borderColor: "#f59e0b", background: "#fffbeb" };
  return {};
}

function buildPdfUrl(params: {
  fecha_desde?: string;
  fecha_hasta?: string;
  oferta_asignatura_id?: number | null;
  estudiante_q?: string;
}) {
  const q = new URLSearchParams();
  if (params.fecha_desde) q.set("fecha_desde", params.fecha_desde);
  if (params.fecha_hasta) q.set("fecha_hasta", params.fecha_hasta);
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

// ── modal edición historial ───────────────────────────────────────────────────
interface EditModalProps {
  row: Asistencia;
  estados: EstadoAsistencia[];
  onClose: () => void;
  onSaved: () => void;
}

function EditModal({ row, estados, onClose, onSaved }: EditModalProps) {
  const [estadoId, setEstadoId] = useState<number | null>(row.estado_asistencia_id ?? null);
  const [motivo, setMotivo] = useState(row.observacion ?? "");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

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
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-md rounded-3xl bg-white p-6 shadow-2xl sm:p-8">
        <div className="mb-5 flex items-start justify-between">
          <div>
            <p className="text-xs font-black uppercase tracking-[0.2em]" style={{ color: PRIMARY }}>
              Auditoría de Asistencia
            </p>
            <h2 className="text-lg font-black text-slate-900">{row.estudiante_nombre}</h2>
            <p className="text-xs text-slate-400">
              {row.asignatura_nombre} · {formatFecha(row.fecha)}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600 cursor-pointer"
          >
            <X size={18} />
          </button>
        </div>

        {error && (
          <div className="mb-4 rounded-xl border border-red-200 bg-red-50 p-3 text-xs font-semibold text-red-700">
            {error}
          </div>
        )}

        <div className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-black uppercase tracking-wider text-slate-500">
              Estado de Asistencia
            </label>
            <select
              value={estadoId ?? ""}
              onChange={(e) => setEstadoId(e.target.value ? Number(e.target.value) : null)}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-orange-400"
            >
              {estados.map((est) => (
                <option key={est.id} value={est.id}>
                  {est.nombre}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-black uppercase tracking-wider text-slate-500">
              Motivo del Cambio <span className="text-red-500">*</span>
            </label>
            <textarea
              rows={3}
              value={motivo}
              onChange={(e) => setMotivo(e.target.value)}
              placeholder="Explica la razón de la modificación para el registro de auditoría..."
              className="w-full rounded-xl border border-slate-200 p-3 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-orange-400 resize-none"
            />
          </div>
        </div>

        <div className="mt-6 flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl px-4 py-2 text-xs font-bold text-slate-600 hover:bg-slate-100 cursor-pointer"
          >
            Cancelar
          </button>
          <button
            type="button"
            onClick={guardar}
            disabled={saving}
            className="flex items-center gap-1.5 rounded-xl px-5 py-2 text-xs font-black uppercase tracking-wider text-white shadow-sm hover:brightness-110 cursor-pointer disabled:opacity-50"
            style={{ background: PRIMARY }}
          >
            {saving ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />}
            <span>Guardar</span>
          </button>
        </div>
      </div>
    </div>
  );
}

// ── PÁGINA PRINCIPAL ──────────────────────────────────────────────────────────
export function AsistenciasPage() {
  // Pestaña activa
  const [tabActiva, setTabActiva] = useState<
    "supervision" | "licencias" | "historial" | "reporte" | "consulta"
  >("reporte");

  // Rol del usuario
  const { user } = useAuth();
  const rolCode = getUserRoleCode(user);
  const esAdmin = rolCode === ROLE_ADMIN;

  // Catálogos generales
  const [periodos, setPeriodos] = useState<PeriodoAcademico[]>([]);
  const [periodoActivoId, setPeriodoActivoId] = useState<number | "">("");
  const [carreras, setCarreras] = useState<Carrera[]>([]);
  const [estados, setEstados] = useState<EstadoAsistencia[]>([]);

  // ═══════════════════════════════════════════════════════════════════════════
  // PESTAÑA 1: SUPERVISIÓN Y CONTROL DE AULAS (HOY)
  // ═══════════════════════════════════════════════════════════════════════════
  const [sesionesHoy, setSesionesHoy] = useState<SesionResumen[]>([]);
  const [loadingSesiones, setLoadingSesiones] = useState(false);

  // Filtros rápidos de Supervisión de Aulas de Hoy
  const [fechaSupervision, setFechaSupervision] = useState(getTodayIso());
  const [filtroPeriodoHoy, setFiltroPeriodoHoy] = useState<number | "">("");
  const [filtroCarreraHoy, setFiltroCarreraHoy] = useState<number | "">("");
  const [filtroTurnoHoy, setFiltroTurnoHoy] = useState<string>("TODOS");
  const [filtroEstadoHoy, setFiltroEstadoHoy] = useState<string>("TODOS");
  const [busquedaHoy, setBusquedaHoy] = useState<string>("");

  const kpisHoy = useMemo(() => {
    let total = sesionesHoy.length;
    let confirmadas = 0;
    let porConfirmar = 0;
    let ausentes = 0;
    sesionesHoy.forEach((s) => {
      if (s.estado_sesion === "CONFIRMADA") confirmadas++;
      else if (s.estado_sesion === "CONFIRMADA_SIN_DOCENTE") ausentes++;
      else if (s.estado_sesion === "PENDIENTE_CONFIRMACION") porConfirmar++;
    });
    return { total, confirmadas, porConfirmar, ausentes };
  }, [sesionesHoy]);

  const sesionesHoyFiltradas = useMemo(() => {
    return sesionesHoy.filter((s) => {
      if (filtroPeriodoHoy && s.periodo_academico_id !== filtroPeriodoHoy) return false;
      if (filtroCarreraHoy && s.carrera_id !== filtroCarreraHoy) return false;
      if (filtroTurnoHoy !== "TODOS" && s.turno_nombre !== filtroTurnoHoy) return false;
      if (filtroEstadoHoy !== "TODOS" && s.estado_sesion !== filtroEstadoHoy) return false;
      if (busquedaHoy.trim()) {
        const q = busquedaHoy.trim().toLowerCase();
        const mAsig = s.asignatura_nombre?.toLowerCase().includes(q);
        const mDoc = s.docente_nombre?.toLowerCase().includes(q);
        const mCarr = s.carrera_nombre?.toLowerCase().includes(q);
        if (!mAsig && !mDoc && !mCarr) return false;
      }
      return true;
    });
  }, [sesionesHoy, filtroPeriodoHoy, filtroCarreraHoy, filtroTurnoHoy, filtroEstadoHoy, busquedaHoy]);

  // Modal de supervisión
  const [modalSupervisionAbierto, setModalSupervisionAbierto] = useState(false);
  const [sesionSupervisada, setSesionSupervisada] = useState<SesionResumen | null>(null);
  const [alumnosSupervisados, setAlumnosSupervisados] = useState<AlumnoParaSesion[]>([]);
  const [busquedaSupervision, setBusquedaSupervision] = useState("");
  const [loadingAlumnos, setLoadingAlumnos] = useState(false);
  const [docenteAsistioInput, setDocenteAsistioInput] = useState(true);
  const [observacionAsistente, setObservacionAsistente] = useState("");
  const [rectificaciones, setRectificaciones] = useState<Record<number, number>>({});
  const [observacionesSupervision, setObservacionesSupervision] = useState<Record<number, string>>({});
  const [guardandoSupervision, setGuardandoSupervision] = useState(false);
  const [mensajeExitoSupervision, setMensajeExitoSupervision] = useState("");

  const alumnosSupervisadosFiltrados = useMemo(() => {
    if (!busquedaSupervision.trim()) return alumnosSupervisados;
    const q = busquedaSupervision.trim().toLowerCase();
    return alumnosSupervisados.filter(
      (a) =>
        a.nombre_completo.toLowerCase().includes(q) ||
        (a.cedula_identidad && a.cedula_identidad.toLowerCase().includes(q))
    );
  }, [alumnosSupervisados, busquedaSupervision]);

  // Modal para iniciar aula directa (cuando el docente faltó o no abrió lista)
  // Cascada: Periodo -> Carrera -> Turno -> Semestre -> Asignatura/Paralelo
  const [modalAbrirAulaAbierto, setModalAbrirAulaAbierto] = useState(false);
  const [periodoSelAbrir, setPeriodoSelAbrir] = useState<number | "">("");
  const [carreraSelAbrir, setCarreraSelAbrir] = useState<number | "">("");
  const [turnoSelAbrir, setTurnoSelAbrir] = useState<string>("TODOS");
  const [semestreSelAbrir, setSemestreSelAbrir] = useState<string>("TODOS");
  const [ofertasAbrir, setOfertasAbrir] = useState<OfertaAsignaturaResumen[]>([]);
  const [ofertaSelAbrir, setOfertaSelAbrir] = useState<number | "">("");
  const [loadingOfertasAbrir, setLoadingOfertasAbrir] = useState(false);
  const [docentePresenteAbrir, setDocentePresenteAbrir] = useState(false);
  const [abriendoAula, setAbriendoAula] = useState(false);

  // Turnos únicos de las materias cargadas
  const turnosDisponiblesAbrir = useMemo(() => {
    const t = new Set<string>();
    ofertasAbrir.forEach((o) => {
      if (o.turno_nombre) t.add(o.turno_nombre);
    });
    return Array.from(t);
  }, [ofertasAbrir]);

  // Semestres únicos de la carrera y periodo seleccionados
  const semestresDisponiblesAbrir = useMemo(() => {
    const s = new Set<string>();
    ofertasAbrir.forEach((o) => {
      if (o.nivel_nombre) s.add(o.nivel_nombre);
    });
    return Array.from(s);
  }, [ofertasAbrir]);

  // Materias filtradas por modalidad del período, turno y semestre en modal
  const ofertasFiltradasAbrir = useMemo(() => {
    const periodoActual = periodos.find((p) => p.id === periodoSelAbrir);
    return ofertasAbrir.filter((o) => {
      // Excluye materias que no coincidan con la modalidad del período (ej: si es Semestral, no Anual ni Modular)
      if (
        periodoActual?.modalidad_nombre &&
        o.modalidad_nombre &&
        o.modalidad_nombre.toLowerCase() !== periodoActual.modalidad_nombre.toLowerCase()
      ) {
        return false;
      }
      if (turnoSelAbrir !== "TODOS" && turnoSelAbrir && o.turno_nombre !== turnoSelAbrir) {
        return false;
      }
      if (semestreSelAbrir !== "TODOS" && semestreSelAbrir && o.nivel_nombre !== semestreSelAbrir) {
        return false;
      }
      return true;
    });
  }, [ofertasAbrir, semestreSelAbrir, turnoSelAbrir, periodoSelAbrir, periodos]);

  const handleAbrirSelectorAula = () => {
    setModalAbrirAulaAbierto(true);
    setPeriodoSelAbrir(periodoActivoId || "");
    setCarreraSelAbrir("");
    setTurnoSelAbrir("TODOS");
    setSemestreSelAbrir("TODOS");
    setOfertasAbrir([]);
    setOfertaSelAbrir("");
    setDocentePresenteAbrir(false);
  };

  const handleCambiarPeriodoAbrir = (pId: number | "") => {
    setPeriodoSelAbrir(pId);
    setCarreraSelAbrir("");
    setTurnoSelAbrir("TODOS");
    setSemestreSelAbrir("TODOS");
    setOfertasAbrir([]);
    setOfertaSelAbrir("");
  };

  const handleCambiarCarreraAbrir = async (cId: number | "") => {
    setCarreraSelAbrir(cId);
    setTurnoSelAbrir("TODOS");
    setSemestreSelAbrir("TODOS");
    setOfertaSelAbrir("");
    if (!cId) {
      setOfertasAbrir([]);
      return;
    }
    setLoadingOfertasAbrir(true);
    try {
      const ofs = await fetchOfertasPorCarrera(Number(cId), periodoSelAbrir ? Number(periodoSelAbrir) : undefined);
      setOfertasAbrir(ofs);
    } catch (err) {
      console.error("Error cargando materias de carrera:", err);
    } finally {
      setLoadingOfertasAbrir(false);
    }
  };

  const handleIniciarAulaDirecta = async () => {
    if (!ofertaSelAbrir) {
      alert("Por favor selecciona la materia a supervisar.");
      return;
    }
    setAbriendoAula(true);
    try {
      const ses = await fetchSesionHoy(Number(ofertaSelAbrir));
      setModalAbrirAulaAbierto(false);
      await handleAbrirSupervision(ses);
      setDocenteAsistioInput(docentePresenteAbrir);
    } catch (err) {
      console.error("Error iniciando aula:", err);
      alert("No se pudo abrir la sesión de clase. Verifica que el servidor esté activo.");
    } finally {
      setAbriendoAula(false);
    }
  };

  const cargarSesionesHoy = async (f?: string) => {
    setLoadingSesiones(true);
    try {
      const fecha = f || fechaSupervision || getTodayIso();
      const res = await api.get<SesionResumen[]>("/sesiones", {
        params: { fecha_desde: fecha, fecha_hasta: fecha },
      });
      setSesionesHoy(Array.isArray(res.data) ? res.data : []);
    } catch (err) {
      console.error("Error cargando sesiones:", err);
    } finally {
      setLoadingSesiones(false);
    }
  };

  useEffect(() => {
    void Promise.all([
      fetchPeriodosLista().then((pers) => {
        setPeriodos(pers);
        const activo = pers.find((p) => p.activo) || pers[0];
        if (activo) {
          setPeriodoActivoId(activo.id);
          setPeriodoSelAbrir(activo.id);
          setPeriodoHistorialId(activo.id);
        }
      }),
      fetchCarrerasLista().then(setCarreras),
      fetchEstadosAsistencia().then(setEstados),
      cargarSesionesHoy(),
      cargarLicencias(),
    ]);
  }, []);

  const handleAbrirSupervision = async (ses: SesionResumen) => {
    setSesionSupervisada(ses);
    setDocenteAsistioInput(ses.docente_asistio ?? true);
    setObservacionAsistente(ses.observacion_general || "");
    setBusquedaSupervision("");
    setLoadingAlumnos(true);
    setMensajeExitoSupervision("");
    try {
      const alumnos = await fetchAlumnosPorSesion(ses.id);
      setAlumnosSupervisados(alumnos);

      const inicial: Record<number, number> = {};
      const obsInicial: Record<number, string> = {};
      alumnos.forEach((a) => {
        if (a.tiene_licencia) {
          inicial[a.inscripcion_id] = 4; // Licencia oficial
        } else if (a.estado_asistencia_id) {
          inicial[a.inscripcion_id] = a.estado_asistencia_id;
        } else {
          inicial[a.inscripcion_id] = 1; // Presente
        }
        if (a.observacion) {
          obsInicial[a.inscripcion_id] = a.observacion;
        }
      });
      setRectificaciones(inicial);
      setObservacionesSupervision(obsInicial);
      setModalSupervisionAbierto(true);
    } catch (err) {
      console.error("Error cargando alumnos para supervisión:", err);
      alert("No se pudo cargar la nómina de estudiantes del aula.");
    } finally {
      setLoadingAlumnos(false);
    }
  };

  const handleGuardarSupervision = async () => {
    if (!sesionSupervisada) return;
    setGuardandoSupervision(true);
    try {
      const rectList = alumnosSupervisados.map((a) => {
        const estadoId = rectificaciones[a.inscripcion_id] || 1;
        return {
          inscripcion_id: a.inscripcion_id,
          estudiante_id: a.estudiante_id,
          nuevo_estado_id: estadoId,
          observacion:
            estadoId === 3 || estadoId === 4
              ? observacionesSupervision[a.inscripcion_id]?.trim() || null
              : null,
        };
      });

      await confirmarAsistenciaAsistente(sesionSupervisada.id, {
        docente_asistio: docenteAsistioInput,
        observacion_asistente: observacionAsistente.trim() || undefined,
        rectificaciones: rectList,
      });

      setMensajeExitoSupervision("¡Aula supervisada y confirmada con éxito!");
      await cargarSesionesHoy();
      setTimeout(() => {
        setModalSupervisionAbierto(false);
        setMensajeExitoSupervision("");
      }, 1300);
    } catch (err) {
      console.error("Error al confirmar asistencia de aula:", err);
      alert("Error al confirmar el aula.");
    } finally {
      setGuardandoSupervision(false);
    }
  };

  // ═══════════════════════════════════════════════════════════════════════════
  // PESTAÑA 2: LICENCIAS Y PERMISOS ESTUDIANTILES
  // ═══════════════════════════════════════════════════════════════════════════
  const [licencias, setLicencias] = useState<LicenciaEstudiante[]>([]);
  const [loadingLicencias, setLoadingLicencias] = useState(false);
  const [modalLicenciaAbierto, setModalLicenciaAbierto] = useState(false);

  // Formulario nueva licencia
  const [estudianteSel, setEstudianteSel] = useState<{ id: number; nombre: string; ci: string } | null>(null);
  const [busqEstudianteLic, setBusqEstudianteLic] = useState("");
  const [resultadosEstudiantes, setResultadosEstudiantes] = useState<{ id: number; nombre: string; ci: string }[]>([]);
  const [buscandoEstudiantes, setBuscandoEstudiantes] = useState(false);
  const [fechaInicioLic, setFechaInicioLic] = useState(getTodayIso());
  const [fechaFinLic, setFechaFinLic] = useState(getTodayIso());
  const [motivoLic, setMotivoLic] = useState("");
  const [guardandoLicencia, setGuardandoLicencia] = useState(false);

  const cargarLicencias = async () => {
    setLoadingLicencias(true);
    try {
      const data = await fetchLicencias();
      setLicencias(data);
    } catch (err) {
      console.error("Error cargando licencias:", err);
    } finally {
      setLoadingLicencias(false);
    }
  };

  const handleBuscarEstudiantesLic = async (q: string) => {
    setBusqEstudianteLic(q);
    if (q.trim().length < 2) {
      setResultadosEstudiantes([]);
      return;
    }
    setBuscandoEstudiantes(true);
    try {
      const resp = await fetchEstudiantes({ page: 1, pageSize: 8, search: q.trim() });
      setResultadosEstudiantes(
        resp.items.map((e) => ({
          id: e.id,
          nombre: e.nombre_completo,
          ci: e.cedula_identidad || "—",
        }))
      );
    } catch (err) {
      console.error("Error buscando estudiantes:", err);
    } finally {
      setBuscandoEstudiantes(false);
    }
  };

  const handleCrearLicencia = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!estudianteSel) {
      alert("Por favor selecciona un estudiante.");
      return;
    }
    if (!motivoLic.trim()) {
      alert("Por favor ingresa el motivo del permiso o licencia.");
      return;
    }
    setGuardandoLicencia(true);
    try {
      await crearLicencia({
        estudiante_id: estudianteSel.id,
        fecha_inicio: fechaInicioLic,
        fecha_fin: fechaFinLic,
        motivo: motivoLic.trim(),
      });
      alert("¡Permiso registrado con éxito! El sistema lo aplicará automáticamente al tomar asistencia.");
      setModalLicenciaAbierto(false);
      setEstudianteSel(null);
      setBusqEstudianteLic("");
      setMotivoLic("");
      await cargarLicencias();
    } catch (err: any) {
      console.error("Error al registrar licencia:", err);
      alert(err.response?.data?.detail || "No se pudo registrar la licencia.");
    } finally {
      setGuardandoLicencia(false);
    }
  };

  const handleAnularLicencia = async (id: number) => {
    if (!window.confirm("¿Seguro que deseas anular este permiso/licencia?")) return;
    try {
      await anularLicencia(id);
      await cargarLicencias();
    } catch {
      alert("Error al anular la licencia.");
    }
  };

  // ═══════════════════════════════════════════════════════════════════════════
  // PESTAÑA 3: HISTORIAL Y REPORTES GENERALES
  // ═══════════════════════════════════════════════════════════════════════════
  const [rows, setRows] = useState<Asistencia[]>([]);
  const [meta, setMeta] = useState<PageMeta>(defaultMeta);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  // ── Filtros en cascada: Periodo -> Carrera -> Turno -> Semestre -> Asignatura ──
  const [periodoHistorialId, setPeriodoHistorialId] = useState<number | "">("");
  const [carreraId, setCarreraId] = useState<number | null>(null);
  const [turnoHistorial, setTurnoHistorial] = useState<string>("TODOS");
  const [semestreHistorial, setSemestreHistorial] = useState<string>("TODOS");
  const [ofertas, setOfertas] = useState<OfertaAsignaturaResumen[]>([]);
  const [ofertaId, setOfertaId] = useState<number | null>(null);
  const [fechaDesde, setFechaDesde] = useState("");
  const [fechaHasta, setFechaHasta] = useState("");
  const [loadingOfertasHistorial, setLoadingOfertasHistorial] = useState(false);

  // Turnos únicos de las materias de historial
  const turnosDisponiblesHistorial = useMemo(() => {
    const t = new Set<string>();
    ofertas.forEach((o) => {
      if (o.turno_nombre) t.add(o.turno_nombre);
    });
    return Array.from(t);
  }, [ofertas]);

  // Semestres únicos de la carrera y periodo seleccionados
  const semestresDisponiblesHistorial = useMemo(() => {
    const s = new Set<string>();
    ofertas.forEach((o) => {
      if (o.nivel_nombre) s.add(o.nivel_nombre);
    });
    return Array.from(s);
  }, [ofertas]);

  // Ofertas filtradas por modalidad del período, turno y semestre
  const ofertasFiltradasHistorial = useMemo(() => {
    const periodoActual = periodos.find((p) => p.id === periodoHistorialId);
    return ofertas.filter((o) => {
      if (
        periodoActual?.modalidad_nombre &&
        o.modalidad_nombre &&
        o.modalidad_nombre.toLowerCase() !== periodoActual.modalidad_nombre.toLowerCase()
      ) {
        return false;
      }
      if (turnoHistorial !== "TODOS" && turnoHistorial && o.turno_nombre !== turnoHistorial) {
        return false;
      }
      if (semestreHistorial !== "TODOS" && semestreHistorial && o.nivel_nombre !== semestreHistorial) {
        return false;
      }
      return true;
    });
  }, [ofertas, semestreHistorial, turnoHistorial, periodoHistorialId, periodos]);

  const handleCambiarPeriodoHistorial = (pId: number | "") => {
    setPeriodoHistorialId(pId);
    setCarreraId(null);
    setTurnoHistorial("TODOS");
    setSemestreHistorial("TODOS");
    setOfertas([]);
    setOfertaId(null);
  };

  const handleCambiarCarreraHistorial = async (cId: number | null) => {
    setCarreraId(cId);
    setTurnoHistorial("TODOS");
    setSemestreHistorial("TODOS");
    setOfertaId(null);
    if (!cId) {
      setOfertas([]);
      return;
    }
    setLoadingOfertasHistorial(true);
    try {
      const ofs = await fetchOfertasPorCarrera(cId, periodoHistorialId ? Number(periodoHistorialId) : undefined);
      setOfertas(ofs);
    } catch (err) {
      console.error("Error cargando materias de historial:", err);
    } finally {
      setLoadingOfertasHistorial(false);
    }
  };

  const handleLimpiarFiltrosHistorial = () => {
    setPeriodoHistorialId(periodoActivoId || "");
    setCarreraId(null);
    setTurnoHistorial("TODOS");
    setSemestreHistorial("TODOS");
    setOfertas([]);
    setOfertaId(null);
    setFechaDesde("");
    setFechaHasta("");
    setEstudianteQ("");
    setEstudianteQDebounced("");
  };

  const [estudianteQ, setEstudianteQ] = useState("");
  const [estudianteQDebounced, setEstudianteQDebounced] = useState("");
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const handleEstudianteQ = (val: string) => {
    setEstudianteQ(val);
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => {
      setEstudianteQDebounced(val);
    }, 300);
  };

  useEffect(() => {
    if (tabActiva === "historial") load(1);
  }, [estudianteQDebounced, tabActiva]);

  const [editRow, setEditRow] = useState<Asistencia | null>(null);
  const [historialPlanilla, setHistorialPlanilla] = useState<{
    ofertaId: number;
    estudianteId: number;
    estudianteNombre: string;
    asignaturaNombre: string;
  } | null>(null);
  const [expInforme, setExpInforme] = useState(false);
  const [expPlanilla, setExpPlanilla] = useState(false);

  const load = (p: number) => {
    setLoading(true);
    setError("");
    const params = new URLSearchParams();
    params.set("page", String(p));
    params.set("page_size", "20");
    if (periodoHistorialId) params.set("periodo_academico_id", String(periodoHistorialId));
    if (carreraId) params.set("carrera_id", String(carreraId));
    if (ofertaId) params.set("oferta_asignatura_id", String(ofertaId));
    if (fechaDesde) params.set("fecha_desde", fechaDesde);
    if (fechaHasta) params.set("fecha_hasta", fechaHasta);
    if (estudianteQDebounced.trim()) params.set("estudiante_q", estudianteQDebounced.trim());
    api
      .get(`/asistencias?${params.toString()}`)
      .then((res) => {
        const data = res.data as { items: Asistencia[]; meta: PageMeta };
        setRows(data.items ?? []);
        setMeta(data.meta ?? defaultMeta);
        setPage(p);
      })
      .catch(() => setError("No se pudieron cargar las asistencias."))
      .finally(() => setLoading(false));
  };

  useRealtimeRefresh({
    modules: ["asistencias"],
    onRefresh: () => {
      void cargarSesionesHoy();
      if (tabActiva === "historial") load(page);
      if (tabActiva === "licencias") void cargarLicencias();
      if (tabActiva === "reporte") void loadReporte(reportePage);
    },
  });

  // ═══════════════════════════════════════════════════════════════════════════
  // PESTAÑA 4: REPORTE DE ASISTENCIA POR MATERIA / CARRERA
  // ═══════════════════════════════════════════════════════════════════════════
  const [reporteRows, setReporteRows] = useState<ReporteAsistenciaAlumno[]>([]);
  const [reporteDetalleEst, setReporteDetalleEst] = useState<any | null>(null);
  const [reportePlanilla, setReportePlanilla] = useState<{
    ofertaId: number;
    asignaturaNombre: string;
  } | null>(null);

  const reporteAgrupado = useMemo(() => {
    const map = new Map<string, any>();
    for (const r of reporteRows) {
      const key = String((r as any).estudiante_id || r.cedula_identidad || r.nombre_completo);
      const cur = map.get(key);
      if (!cur) {
        map.set(key, {
          ...r,
          total_sesiones: Number(r.total_sesiones || 0),
          total_presentes: Number(r.total_presentes || 0),
          total_faltas: Number(r.total_faltas || 0),
          total_licencias: Number(r.total_licencias || 0),
          materias: [r],
        });
      } else {
        cur.total_sesiones += Number(r.total_sesiones || 0);
        cur.total_presentes += Number(r.total_presentes || 0);
        cur.total_faltas += Number(r.total_faltas || 0);
        cur.total_licencias += Number(r.total_licencias || 0);
        cur.materias.push(r);
      }
    }
    return Array.from(map.values()).map((est) => {
      const ses = est.total_sesiones;
      const pct = ses > 0 ? Math.round(((ses - est.total_faltas) * 1000) / ses) / 10 : 0;
      return { ...est, porcentaje_asistencia: pct };
    });
  }, [reporteRows]);
  const [reporteMeta, setReporteMeta] = useState<{ page: number; page_size: number; total: number; total_pages: number }>(
    { page: 1, page_size: 25, total: 0, total_pages: 0 }
  );
  const [reportePage, setReportePage] = useState(1);
  const [loadingReporte, setLoadingReporte] = useState(false);
  const [errorReporte, setErrorReporte] = useState("");
  const [reportePeriodoId, setReportePeriodoId] = useState<number | "">("");
  const [reporteCarreraId, setReporteCarreraId] = useState<number | "">("");
  const [reporteNivelId, setReporteNivelId] = useState<number | "">("");
  const [reporteTurnoId, setReporteTurnoId] = useState<number | "">("");
  const [reporteOfertaId, setReporteOfertaId] = useState<number | "">("");
  const [reporteEstado, setReporteEstado] = useState<EstadoReporteAsistencia | "">("");
  const [reporteOfertas, setReporteOfertas] = useState<OfertaAsignaturaResumen[]>([]);
  const [reporteSoloRiesgo, setReporteSoloRiesgo] = useState(false);
  const [reporteUmbral, setReporteUmbral] = useState(75);
  const [loadingOfertasReporte, setLoadingOfertasReporte] = useState(false);
  const reporteRequestRef = useRef(0);

  const reporteNiveles = useMemo(() => {
    const niveles = new Map<number, string>();
    for (const oferta of reporteOfertas) {
      if (oferta.nivel_academico_id != null && oferta.nivel_nombre) {
        niveles.set(oferta.nivel_academico_id, oferta.nivel_texto || oferta.nivel_nombre);
      }
    }
    return Array.from(niveles, ([id, nombre]) => ({ id, nombre })).sort((a, b) =>
      a.nombre.localeCompare(b.nombre, "es")
    );
  }, [reporteOfertas]);

  const reporteTurnos = useMemo(() => {
    const turnos = new Map<number, string>();
    for (const oferta of reporteOfertas) {
      if (
        oferta.turno_id != null &&
        oferta.turno_nombre &&
        (!reporteNivelId || oferta.nivel_academico_id === Number(reporteNivelId))
      ) {
        turnos.set(oferta.turno_id, oferta.turno_nombre);
      }
    }
    return Array.from(turnos, ([id, nombre]) => ({ id, nombre })).sort((a, b) =>
      a.nombre.localeCompare(b.nombre, "es")
    );
  }, [reporteOfertas, reporteNivelId]);

  const reporteOfertasFiltradas = useMemo(
    () =>
      reporteOfertas.filter(
        (oferta) =>
          (!reporteNivelId || oferta.nivel_academico_id === Number(reporteNivelId)) &&
          (!reporteTurnoId || oferta.turno_id === Number(reporteTurnoId))
      ),
    [reporteOfertas, reporteNivelId, reporteTurnoId]
  );

  const handleCambiarCarreraReporte = async (cId: number | "") => {
    setReporteCarreraId(cId);
    setReporteNivelId("");
    setReporteTurnoId("");
    setReporteOfertaId("");
    setReporteOfertas([]);
    if (!cId) return;
    setLoadingOfertasReporte(true);
    setErrorReporte("");
    try {
      const { data } = await api.get<
        OfertaAsignaturaResumen[] | { items?: OfertaAsignaturaResumen[] }
      >("/oferta-asignaturas", {
        params: {
          page: 1,
          page_size: 300,
          carrera_id: Number(cId),
          ...(reportePeriodoId ? { periodo_academico_id: Number(reportePeriodoId) } : {}),
        },
      });
      setReporteOfertas(Array.isArray(data) ? data : data.items || []);
    } catch (err) {
      console.error("Error al cargar ofertas para el reporte de asistencia:", err);
      setErrorReporte("No se pudieron cargar las materias de la carrera seleccionada.");
    } finally {
      setLoadingOfertasReporte(false);
    }
  };

  const loadReporte = useCallback(async (p: number) => {
    const requestId = ++reporteRequestRef.current;
    setLoadingReporte(true);
    setErrorReporte("");
    try {
      const result = await fetchReporteAsistencias({
        page: p,
        page_size: 25,
        carrera_id: reporteCarreraId ? Number(reporteCarreraId) : null,
        oferta_asignatura_id: reporteOfertaId ? Number(reporteOfertaId) : null,
        periodo_academico_id: reportePeriodoId ? Number(reportePeriodoId) : null,
        nivel_academico_id: reporteNivelId ? Number(reporteNivelId) : null,
        turno_id: reporteTurnoId ? Number(reporteTurnoId) : null,
        estado: reporteEstado || null,
        solo_en_riesgo: reporteSoloRiesgo,
        umbral_riesgo: reporteUmbral,
      });
      if (requestId !== reporteRequestRef.current) return;
      setReporteRows(result.items ?? []);
      setReporteMeta(result.meta);
      setReportePage(p);
    } catch (err) {
      if (requestId !== reporteRequestRef.current) return;
      console.error("Error al cargar el reporte de asistencia:", err);
      setErrorReporte("No se pudo cargar el reporte.");
    } finally {
      if (requestId === reporteRequestRef.current) setLoadingReporte(false);
    }
  }, [
    reporteCarreraId,
    reporteEstado,
    reporteNivelId,
    reporteOfertaId,
    reportePeriodoId,
    reporteSoloRiesgo,
    reporteTurnoId,
    reporteUmbral,
  ]);

  useEffect(() => {
    void loadReporte(1);
  }, [loadReporte]);

  const [expReportePdf, setExpReportePdf] = useState(false);
  const handleExportarReporteCsv = () => {
    if (!reporteRows.length) return;
    const headers = [
      "Estudiante",
      "C.I.",
      "Código",
      "Carrera",
      "Asignatura",
      "Total Sesiones",
      "Presentes",
      "Faltas",
      "Licencias",
      "% Asistencia",
      "Alerta Abandono",
      "Estado",
    ];
    const rows = reporteRows.map((r) => [
      `"${(r.nombre_completo || "").replace(/"/g, '""')}"`,
      `"${(r.cedula_identidad || "").replace(/"/g, '""')}"`,
      `"${(r.codigo_estudiante || "").replace(/"/g, '""')}"`,
      `"${(r.carrera_nombre || "").replace(/"/g, '""')}"`,
      `"${(r.asignatura_nombre || "").replace(/"/g, '""')}"`,
      r.total_sesiones,
      r.total_presentes,
      r.total_faltas,
      r.total_licencias,
      `${(r.porcentaje_asistencia ?? 0).toFixed(1)}%`,
      (r.en_riesgo_abandono || (r.total_faltas >= 3 && (r.porcentaje_asistencia ?? 0) < 75)) ? "RIESGO DE ABANDONO" : "REGULAR",
      `"${(r.estado_estudiante || "Activo").replace(/"/g, '""')}"`,
    ]);
    const csvContent = "\uFEFF" + [headers.join(","), ...rows.map((e) => e.join(","))].join("\r\n");
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.setAttribute("href", url);
    link.setAttribute("download", `reporte_asistencia_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleExportarReportePdf = async () => {
    setExpReportePdf(true);
    try {
      let url = "";
      let nombre = "informe_asistencia.pdf";
      if (reporteOfertaId) {
        url = buildLibroUrl("historial-libro", Number(reporteOfertaId));
        nombre = `historial_asistencia_oferta_${reporteOfertaId}.pdf`;
      } else {
        url = buildPdfUrl({
          oferta_asignatura_id: reporteOfertaId ? Number(reporteOfertaId) : undefined,
        });
        nombre = `informe_general_asistencias_${new Date().toISOString().slice(0, 10)}.pdf`;
      }
      const href = await descargarPdf(url);
      if (!href) return;
      const a = document.createElement("a");
      a.href = href;
      a.download = nombre;
      a.click();
      URL.revokeObjectURL(href);
    } catch {
      alert("No se pudo generar el informe en PDF.");
    } finally {
      setExpReportePdf(false);
    }
  };

  const exportarInformeOHistorial = async () => {
    setExpInforme(true);
    try {
      const tieneFechas = fechaDesde || fechaHasta;
      let url = "";
      let nombre = "";
      if (tieneFechas || !ofertaId) {
        url = buildPdfUrl({
          fecha_desde: fechaDesde,
          fecha_hasta: fechaHasta,
          oferta_asignatura_id: ofertaId,
          estudiante_q: estudianteQDebounced,
        });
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

  return (
    <section className="space-y-6">
      <PageHeader
        eyebrow="Jefatura Académica y Asistencia"
        title="Control y Supervisión de Asistencias"
        description="Supervisá la presencia docente en aulas, confirmá listas, gestioná licencias estudiantiles y auditá el historial académico."
      />

      {/* ── BARRA DE PESTAÑAS PRINCIPALES ── */}
      <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 pb-3">
        <button
          type="button"
          onClick={() => {
            setTabActiva("supervision");
            void cargarSesionesHoy();
          }}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-2xl text-xs font-black uppercase tracking-wider transition-all cursor-pointer ${tabActiva === "supervision"
            ? "bg-[#dc661f] text-white shadow-md"
            : "bg-white text-slate-600 hover:bg-slate-100 border border-slate-200"
            }`}
        >
          <ClipboardCheck size={16} />
          <span>Listas Llamadas</span>
        </button>

        <button
          type="button"
          onClick={() => {
            setTabActiva("licencias");
            void cargarLicencias();
          }}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-2xl text-xs font-black uppercase tracking-wider transition-all cursor-pointer ${tabActiva === "licencias"
            ? "bg-[#dc661f] text-white shadow-md"
            : "bg-white text-slate-600 hover:bg-slate-100 border border-slate-200"
            }`}
        >
          <FileCheck size={16} />
          <span>Licencias y Permisos</span>
          {licencias.length > 0 && (
            <span className="rounded-full bg-slate-900/10 px-2 py-0.5 text-[10px] font-bold">
              {licencias.length}
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={() => {
            setTabActiva("historial");
            load(1);
          }}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-2xl text-xs font-black uppercase tracking-wider transition-all cursor-pointer ${tabActiva === "historial"
            ? "bg-[#dc661f] text-white shadow-md"
            : "bg-white text-slate-600 hover:bg-slate-100 border border-slate-200"
            }`}
        >
          <Calendar size={16} />
          <span>Historial y Libros PDF</span>
        </button>

        <button
          type="button"
          onClick={() => {
            setTabActiva("reporte");
            void loadReporte(1);
          }}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-2xl text-xs font-black uppercase tracking-wider transition-all cursor-pointer ${tabActiva === "reporte"
            ? "bg-[#dc661f] text-white shadow-md"
            : "bg-white text-slate-600 hover:bg-slate-100 border border-slate-200"
            }`}
        >
          <BarChart3 size={16} />
          <span>Reporte de Asistencia</span>
        </button>

        <button
          type="button"
          onClick={() => setTabActiva("consulta")}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-2xl text-xs font-black uppercase tracking-wider transition-all cursor-pointer ${tabActiva === "consulta"
            ? "bg-[#dc661f] text-white shadow-md"
            : "bg-white text-slate-600 hover:bg-slate-100 border border-slate-200"
            }`}
        >
          <Search size={16} />
          <span>Consulta</span>
        </button>
      </div>

      {tabActiva === "consulta" && <ConsultaAsistenciasPanel periodos={periodos} />}

      {/* ═══════════════════════════════════════════════════════════════════════ */}
      {/* VISTA 1: SUPERVISIÓN Y CONTROL DE AULAS DEL DÍA                         */}
      {/* ═══════════════════════════════════════════════════════════════════════ */}
      {tabActiva === "supervision" && (
        <div className="space-y-4">
          {/* Banner Informativo y Acciones de Hoy */}
          <div className="rounded-3xl border border-slate-200 bg-white p-5 sm:p-6 shadow-sm">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <span className="text-[10px] font-black uppercase tracking-wider text-[#dc661f]">
                  Control Presencial Diario
                </span>
                <h3 className="text-xl font-black text-slate-900 tracking-tight">
                  Aulas y Sesiones ({fechaSupervision === getTodayIso() ? `Hoy - ${fechaSupervision}` : fechaSupervision})
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Verificá si el docente asistió al aula y validá en 1 clic la asistencia de los estudiantes. Si el docente faltó, tomá la asistencia directamente.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {/* Selector de Fecha */}
                <div className="flex items-center gap-1.5 bg-slate-50 border border-slate-200 px-3 py-1.5 rounded-xl text-xs">
                  <Calendar size={14} className="text-[#dc661f]" />
                  <input
                    type="date"
                    value={fechaSupervision}
                    onChange={(e) => {
                      const f = e.target.value;
                      setFechaSupervision(f);
                      void cargarSesionesHoy(f);
                    }}
                    className="bg-transparent text-xs font-bold text-slate-700 outline-none cursor-pointer"
                  />
                  {fechaSupervision !== getTodayIso() && (
                    <button
                      type="button"
                      onClick={() => {
                        setFechaSupervision(getTodayIso());
                        void cargarSesionesHoy(getTodayIso());
                      }}
                      className="text-[10px] font-black text-[#dc661f] hover:underline cursor-pointer"
                      title="Volver a la fecha de hoy"
                    >
                      Hoy
                    </button>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => cargarSesionesHoy()}
                  disabled={loadingSesiones}
                  className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-slate-100 hover:bg-slate-200 text-slate-700 transition-colors cursor-pointer"
                >
                  <Clock size={14} className={loadingSesiones ? "animate-spin" : ""} />
                  <span>Actualizar</span>
                </button>

                <button
                  type="button"
                  onClick={handleAbrirSelectorAula}
                  className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-black uppercase tracking-wider text-white shadow-sm hover:brightness-110 active:scale-95 transition-all cursor-pointer"
                  style={{ background: PRIMARY }}
                >
                  <Plus size={14} />
                  <span>Iniciar Aula / Docente Ausente</span>
                </button>
              </div>
            </div>
          </div>

          {/* Barra de KPIs Resumen del Día */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <button
              type="button"
              onClick={() => setFiltroEstadoHoy("TODOS")}
              className={`p-4 rounded-2xl border text-left transition-all cursor-pointer ${filtroEstadoHoy === "TODOS"
                ? "bg-slate-900 text-white border-slate-900 shadow-sm"
                : "bg-white text-slate-800 border-slate-200 hover:bg-slate-50"
                }`}
            >
              <span className="text-[10px] font-black uppercase tracking-wider block opacity-70">Total Clases</span>
              <span className="text-2xl font-black">{kpisHoy.total}</span>
            </button>

            <button
              type="button"
              onClick={() => setFiltroEstadoHoy("CONFIRMADA")}
              className={`p-4 rounded-2xl border text-left transition-all cursor-pointer ${filtroEstadoHoy === "CONFIRMADA"
                ? "bg-emerald-600 text-white border-emerald-600 shadow-sm"
                : "bg-white text-slate-800 border-slate-200 hover:bg-emerald-50/50"
                }`}
            >
              <div className="flex items-center justify-between">
                <span className={`text-[10px] font-black uppercase tracking-wider block ${filtroEstadoHoy === "CONFIRMADA" ? "text-white/80" : "text-emerald-600"}`}>Confirmadas</span>
                <CheckCircle2 size={14} className={filtroEstadoHoy === "CONFIRMADA" ? "text-white" : "text-emerald-500"} />
              </div>
              <span className={`text-2xl font-black ${filtroEstadoHoy === "CONFIRMADA" ? "text-white" : "text-emerald-700"}`}>{kpisHoy.confirmadas}</span>
            </button>

            <button
              type="button"
              onClick={() => setFiltroEstadoHoy("PENDIENTE_CONFIRMACION")}
              className={`p-4 rounded-2xl border text-left transition-all cursor-pointer ${filtroEstadoHoy === "PENDIENTE_CONFIRMACION"
                ? "bg-amber-500 text-white border-amber-500 shadow-sm"
                : "bg-white text-slate-800 border-slate-200 hover:bg-amber-50/50"
                }`}
            >
              <div className="flex items-center justify-between">
                <span className={`text-[10px] font-black uppercase tracking-wider block ${filtroEstadoHoy === "PENDIENTE_CONFIRMACION" ? "text-white/80" : "text-amber-600"}`}>Por Revisar</span>
                <Clock size={14} className={filtroEstadoHoy === "PENDIENTE_CONFIRMACION" ? "text-white" : "text-amber-500"} />
              </div>
              <span className={`text-2xl font-black ${filtroEstadoHoy === "PENDIENTE_CONFIRMACION" ? "text-white" : "text-amber-700"}`}>{kpisHoy.porConfirmar}</span>
            </button>

            <button
              type="button"
              onClick={() => setFiltroEstadoHoy("CONFIRMADA_SIN_DOCENTE")}
              className={`p-4 rounded-2xl border text-left transition-all cursor-pointer ${filtroEstadoHoy === "CONFIRMADA_SIN_DOCENTE"
                ? "bg-rose-600 text-white border-rose-600 shadow-sm"
                : "bg-white text-slate-800 border-slate-200 hover:bg-rose-50/50"
                }`}
            >
              <div className="flex items-center justify-between">
                <span className={`text-[10px] font-black uppercase tracking-wider block ${filtroEstadoHoy === "CONFIRMADA_SIN_DOCENTE" ? "text-white/80" : "text-rose-600"}`}>Docente Ausente</span>
                <UserX size={14} className={filtroEstadoHoy === "CONFIRMADA_SIN_DOCENTE" ? "text-white" : "text-rose-500"} />
              </div>
              <span className={`text-2xl font-black ${filtroEstadoHoy === "CONFIRMADA_SIN_DOCENTE" ? "text-white" : "text-rose-700"}`}>{kpisHoy.ausentes}</span>
            </button>
          </div>

          {/* Barra de Filtros Rápidos de Hoy */}
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
            <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
              <div className="flex flex-wrap items-center gap-3">
                <span className="flex items-center gap-1 font-black text-slate-500 uppercase tracking-wider text-[11px]">
                  <Filter size={13} className="text-[#dc661f]" />
                  <span>Filtros Rápidos:</span>
                </span>

                {/* Filtro Período */}
                <select
                  value={filtroPeriodoHoy}
                  onChange={(e) => setFiltroPeriodoHoy(e.target.value ? Number(e.target.value) : "")}
                  className="rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-bold text-slate-700 focus:outline-none focus:ring-2 focus:ring-orange-400 bg-slate-50"
                >
                  <option value="">-- Todos los períodos --</option>
                  {periodos.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.modalidad_nombre ? `[${p.modalidad_nombre}] ` : ""}{p.nombre} {p.activo ? "(Vigente)" : ""}
                    </option>
                  ))}
                </select>

                {/* Filtro Carrera */}
                <select
                  value={filtroCarreraHoy}
                  onChange={(e) => setFiltroCarreraHoy(e.target.value ? Number(e.target.value) : "")}
                  className="rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-bold text-slate-700 focus:outline-none focus:ring-2 focus:ring-orange-400 bg-slate-50"
                >
                  <option value="">-- Todas las carreras --</option>
                  {carreras.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.nombre}
                    </option>
                  ))}
                </select>

                {/* Filtro Turno */}
                <select
                  value={filtroTurnoHoy}
                  onChange={(e) => setFiltroTurnoHoy(e.target.value)}
                  className="rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-bold text-slate-700 focus:outline-none focus:ring-2 focus:ring-orange-400 bg-slate-50"
                >
                  <option value="TODOS">-- Todos los turnos --</option>
                  <option value="Mañana">Mañana</option>
                  <option value="Tarde">Tarde</option>
                  <option value="Noche">Noche</option>
                  <option value="Sábado">Sábado</option>
                </select>

                {/* Filtro Estado */}
                <select
                  value={filtroEstadoHoy}
                  onChange={(e) => setFiltroEstadoHoy(e.target.value)}
                  className="rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-bold text-slate-700 focus:outline-none focus:ring-2 focus:ring-orange-400 bg-slate-50"
                >
                  <option value="TODOS">-- Todos los estados --</option>
                  <option value="PENDIENTE_CONFIRMACION">🟡 Por Confirmar (Lista tomada)</option>
                  <option value="CONFIRMADA">🟢 Confirmadas</option>
                  <option value="CONFIRMADA_SIN_DOCENTE">🔴 Docente Ausente</option>
                  <option value="ABIERTA">🔵 Abiertas</option>
                </select>
              </div>

              {/* Buscador en vivo de hoy */}
              <div className="flex items-center gap-2 w-full sm:w-auto">
                <div className="relative flex-1 sm:w-60">
                  <Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    value={busquedaHoy}
                    onChange={(e) => setBusquedaHoy(e.target.value)}
                    placeholder="Materia, docente, carrera..."
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 pl-8 pr-3 py-1.5 text-xs font-semibold text-slate-700 outline-none focus:bg-white focus:border-[#dc661f]"
                  />
                </div>

                {(filtroPeriodoHoy || filtroCarreraHoy || filtroTurnoHoy !== "TODOS" || filtroEstadoHoy !== "TODOS" || busquedaHoy) && (
                  <button
                    type="button"
                    onClick={() => {
                      setFiltroPeriodoHoy("");
                      setFiltroCarreraHoy("");
                      setFiltroTurnoHoy("TODOS");
                      setFiltroEstadoHoy("TODOS");
                      setBusquedaHoy("");
                    }}
                    className="p-1.5 rounded-xl text-slate-400 hover:text-slate-600 hover:bg-slate-100 cursor-pointer"
                    title="Restablecer filtros"
                  >
                    <RotateCcw size={14} />
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Grilla de Sesiones de Hoy */}
          {loadingSesiones ? (
            <div className="p-12 text-center text-slate-400 text-sm">Cargando clases del día...</div>
          ) : sesionesHoyFiltradas.length === 0 ? (
            <div className="rounded-3xl border border-slate-200 bg-white p-12 text-center text-slate-400 space-y-3">
              <ClipboardCheck size={36} className="mx-auto text-slate-300" />
              <p className="font-bold text-slate-700">
                {sesionesHoy.length === 0
                  ? "No hay sesiones de clase iniciadas hoy todavía."
                  : "No se encontraron aulas para los filtros seleccionados."}
              </p>
              <p className="text-xs text-slate-400 max-w-md mx-auto">
                Los docentes al ingresar a "Mis Materias" y presionar "Llamar Asistencia de Hoy" activarán automáticamente sus aulas aquí para tu supervisión. También podés iniciar el control de un aula directamente si el docente no asistió.
              </p>
              <div className="pt-2">
                <button
                  type="button"
                  onClick={handleAbrirSelectorAula}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-black uppercase tracking-wider text-white shadow-sm hover:brightness-110 cursor-pointer"
                  style={{ background: PRIMARY }}
                >
                  <Plus size={14} />
                  <span>Iniciar Control de Aula / Docente Ausente</span>
                </button>
              </div>
            </div>
          ) : (
            <div className="overflow-x-auto rounded-3xl border border-slate-200 bg-white shadow-sm">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 bg-slate-50 text-[10px] font-black uppercase tracking-wider text-slate-500">
                  <tr>
                    <th className="px-4 py-3">Sesión</th>
                    <th className="px-4 py-3">Asignatura / Carrera</th>
                    <th className="px-4 py-3">Docente / Turno</th>
                    <th className="px-4 py-3 text-center">Presentes</th>
                    <th className="px-4 py-3 text-center">Faltas</th>
                    <th className="px-4 py-3 text-center">Retrasos</th>
                    <th className="px-4 py-3 text-center">Licencias</th>
                    <th className="px-4 py-3 text-center">Estado</th>
                    <th className="px-4 py-3 text-center">Acciones</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {sesionesHoyFiltradas.map((ses) => {
                    const yaConfirmada = ses.estado_sesion === "CONFIRMADA" || ses.estado_sesion === "CONFIRMADA_SIN_DOCENTE";
                    return (
                      <tr key={ses.id} className="hover:bg-slate-50/70">
                        <td className="px-4 py-3 font-mono font-bold text-slate-700">#{ses.id}</td>
                        <td className="px-4 py-3">
                          <div className="font-bold text-slate-900">{ses.asignatura_nombre}</div>
                          <div className="text-[11px] text-slate-500">{ses.carrera_nombre}</div>
                        </td>
                        <td className="px-4 py-3">
                          <div className="font-semibold text-slate-800">{ses.docente_nombre || "Sin docente"}</div>
                          <div className="text-[11px] text-slate-500">
                            {ses.turno_nombre} {ses.grupo_codigo ? `• ${ses.grupo_codigo}` : ""}
                          </div>
                        </td>
                        <td className="px-4 py-3 text-center font-bold text-emerald-700">{ses.conteo_presentes}</td>
                        <td className="px-4 py-3 text-center font-bold text-rose-700">{ses.conteo_faltas}</td>
                        <td className="px-4 py-3 text-center font-bold text-amber-600">{ses.conteo_retrasos}</td>
                        <td className="px-4 py-3 text-center font-bold text-sky-700">{ses.conteo_licencias}</td>
                        <td className="px-4 py-3 text-center">
                          {yaConfirmada ? (
                            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-[10px] font-black text-emerald-800">
                              <CheckCircle2 size={12} /> Confirmado
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-0.5 text-[10px] font-black text-amber-800">
                              <Clock size={12} /> Revisar
                            </span>
                          )}
                        </td>
                        <td className="px-4 py-3 text-center">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => void handleAbrirSupervision(ses)}
                              className={`inline-flex items-center gap-1 rounded-xl px-3 py-1.5 text-[11px] font-bold text-white shadow-xs transition ${yaConfirmada ? "bg-emerald-600 hover:bg-emerald-700" : "bg-[#dc661f] hover:opacity-90"
                                }`}
                            >
                              <ClipboardCheck size={13} />
                              {yaConfirmada ? "Confirmado" : "Confirmar"}
                            </button>
                            <button
                              type="button"
                              onClick={async () => {
                                try {
                                  const href = await descargarPdf(
                                    `/docente/asignaturas/${ses.oferta_asignatura_id}/planilla-pdf`
                                  );
                                  if (!href) return;
                                  const a = document.createElement("a");
                                  a.href = href;
                                  a.download = `planilla_asistencia_${ses.oferta_asignatura_id}.pdf`;
                                  a.click();
                                  URL.revokeObjectURL(href);
                                } catch {
                                  alert("No se pudo descargar el PDF de la planilla.");
                                }
                              }}
                              title="Exportar PDF para firmar"
                              className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-bold text-slate-700 hover:bg-slate-100 cursor-pointer"
                            >
                              <Download size={13} />
                              PDF
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* ═══════════════════════════════════════════════════════════════════════ */}
      {/* VISTA 2: GESTIÓN DE LICENCIAS Y PERMISOS ESTUDIANTILES                  */}
      {/* ═══════════════════════════════════════════════════════════════════════ */}
      {tabActiva === "licencias" && (
        <div className="space-y-4">
          <div className="rounded-3xl border border-slate-200 bg-white p-5 sm:p-6 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <span className="text-[10px] font-black uppercase tracking-wider text-[#dc661f]">
                Permisos Oficiales
              </span>
              <h3 className="text-xl font-black text-slate-900 tracking-tight">
                Licencias y Permisos Estudiantiles
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Emití permisos anticipados para justificar inasistencias por motivos médicos, laborales o personales. El sistema los marcará solos en la lista.
              </p>
            </div>

            <button
              type="button"
              onClick={() => {
                setEstudianteSel(null);
                setBusqEstudianteLic("");
                setMotivoLic("");
                setModalLicenciaAbierto(true);
              }}
              className="flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-black uppercase tracking-wider text-white shadow-md hover:brightness-110 active:scale-95 transition-all cursor-pointer shrink-0"
              style={{ background: PRIMARY }}
            >
              <Plus size={16} />
              <span>Nueva Licencia</span>
            </button>
          </div>

          {/* Tabla de Licencias */}
          <div className="rounded-3xl border border-slate-200 bg-white overflow-hidden shadow-sm">
            {loadingLicencias ? (
              <div className="p-12 text-center text-slate-400 text-sm">Cargando licencias...</div>
            ) : licencias.length === 0 ? (
              <div className="p-12 text-center text-slate-400 text-sm">
                No hay licencias ni permisos registrados en el período actual.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-100 bg-slate-50 text-[11px] font-black uppercase tracking-wider text-slate-500">
                      <th className="py-3 px-4">Estudiante</th>
                      <th className="py-3 px-4">C.I.</th>
                      <th className="py-3 px-4">Desde</th>
                      <th className="py-3 px-4">Hasta</th>
                      <th className="py-3 px-4">Motivo</th>
                      <th className="py-3 px-4">Registrado Por</th>
                      <th className="py-3 px-4 text-center">Acción</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {licencias.map((lic) => (
                      <tr key={lic.id} className="hover:bg-slate-50/60 transition-colors">
                        <td className="py-3 px-4 font-extrabold text-slate-900">{lic.estudiante_nombre}</td>
                        <td className="py-3 px-4 font-mono font-bold text-slate-600">{lic.cedula_identidad || "—"}</td>
                        <td className="py-3 px-4 font-bold text-emerald-700">{formatFecha(lic.fecha_inicio)}</td>
                        <td className="py-3 px-4 font-bold text-rose-700">{formatFecha(lic.fecha_fin)}</td>
                        <td className="py-3 px-4 text-slate-700 font-medium max-w-xs truncate">{lic.motivo}</td>
                        <td className="py-3 px-4 text-slate-400 font-medium">{lic.registrado_por_nombre || "Asistente"}</td>
                        <td className="py-3 px-4 text-center">
                          <button
                            type="button"
                            onClick={() => handleAnularLicencia(lic.id)}
                            className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                            title="Anular permiso"
                          >
                            <Trash2 size={15} />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ═══════════════════════════════════════════════════════════════════════ */}
      {/* VISTA 3: HISTORIAL GENERAL Y REPORTES (CÓDIGO ORIGINAL)                 */}
      {/* ═══════════════════════════════════════════════════════════════════════ */}
      {tabActiva === "historial" && (
        <div className="panel overflow-hidden p-6 rounded-3xl bg-white border border-slate-200 shadow-sm">
          {/* ── Filtros en cascada: Periodo -> Carrera -> Turno -> Semestre -> Asignatura ── */}
          <div className="mb-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            {/* Periodo */}
            <div>
              <label className="mb-1 block text-xs font-black uppercase tracking-[0.15em] text-slate-500">
                1. Período Académico
              </label>
              <select
                value={periodoHistorialId}
                onChange={(e) => handleCambiarPeriodoHistorial(e.target.value ? Number(e.target.value) : "")}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs font-bold text-slate-700 focus:outline-none focus:ring-2 focus:ring-orange-400 bg-white"
              >
                <option value="">-- Todos los períodos --</option>
                {periodos.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.modalidad_nombre ? `[${p.modalidad_nombre}] ` : ""}{p.nombre} {p.activo ? "(Vigente)" : ""}
                  </option>
                ))}
              </select>
            </div>

            {/* Carrera */}
            <div>
              <label className="mb-1 block text-xs font-black uppercase tracking-[0.15em] text-slate-500">
                2. Carrera
              </label>
              <select
                value={carreraId ?? ""}
                onChange={(e) => void handleCambiarCarreraHistorial(e.target.value ? Number(e.target.value) : null)}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs font-bold text-slate-700 focus:outline-none focus:ring-2 focus:ring-orange-400 bg-white"
              >
                <option value="">-- Todas las carreras --</option>
                {carreras.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.nombre}
                  </option>
                ))}
              </select>
            </div>

            {/* Turno */}
            <div>
              <label className="mb-1 block text-xs font-black uppercase tracking-[0.15em] text-slate-500">
                3. Turno
              </label>
              <select
                value={turnoHistorial}
                onChange={(e) => {
                  setTurnoHistorial(e.target.value);
                  setOfertaId(null);
                }}
                disabled={!carreraId || turnosDisponiblesHistorial.length === 0}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs font-bold text-slate-700 focus:outline-none focus:ring-2 focus:ring-orange-400 bg-white disabled:opacity-50"
              >
                <option value="TODOS">-- Todos los turnos --</option>
                {turnosDisponiblesHistorial.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>

            {/* Semestre / Nivel */}
            <div>
              <label className="mb-1 block text-xs font-black uppercase tracking-[0.15em] text-slate-500">
                4. Semestre / Nivel
              </label>
              <select
                value={semestreHistorial}
                onChange={(e) => {
                  setSemestreHistorial(e.target.value);
                  setOfertaId(null);
                }}
                disabled={!carreraId || semestresDisponiblesHistorial.length === 0}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs font-bold text-slate-700 focus:outline-none focus:ring-2 focus:ring-orange-400 bg-white disabled:opacity-50"
              >
                <option value="TODOS">-- Todos los semestres --</option>
                {semestresDisponiblesHistorial.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>

            {/* Materia / Paralelo */}
            <div>
              <label className="mb-1 block text-xs font-black uppercase tracking-[0.15em] text-slate-500">
                5. Asignatura / Paralelo
              </label>
              <select
                value={ofertaId ?? ""}
                onChange={(e) => setOfertaId(e.target.value ? Number(e.target.value) : null)}
                disabled={!carreraId || ofertasFiltradasHistorial.length === 0}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs font-bold text-slate-700 focus:outline-none focus:ring-2 focus:ring-orange-400 bg-white disabled:opacity-50"
              >
                <option value="">
                  {!carreraId
                    ? "-- Primero selecciona una carrera --"
                    : ofertasFiltradasHistorial.length === 0
                      ? "-- Sin materias en este filtro --"
                      : "-- Todas las materias --"}
                </option>
                {ofertasFiltradasHistorial.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.asignatura_nombre} (Grupo {o.grupo_codigo || o.grupo_nombre || "U"} · {o.turno_nombre || "—"})
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* ── Fila 2: Fechas, Estudiante y Botones ── */}
          <div className="mb-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4 items-end border-t border-slate-100 pt-3">
            <div>
              <label className="mb-1 block text-xs font-black uppercase tracking-[0.15em] text-slate-500">
                Fecha Desde
              </label>
              <input
                type="date"
                value={fechaDesde}
                onChange={(e) => setFechaDesde(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs font-bold text-slate-700 focus:outline-none focus:ring-2 focus:ring-orange-400 bg-white"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-black uppercase tracking-[0.15em] text-slate-500">
                Fecha Hasta
              </label>
              <input
                type="date"
                value={fechaHasta}
                onChange={(e) => setFechaHasta(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs font-bold text-slate-700 focus:outline-none focus:ring-2 focus:ring-orange-400 bg-white"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-black uppercase tracking-[0.15em] text-slate-500">
                Buscar Estudiante
              </label>
              <input
                type="text"
                placeholder="Nombre, apellido o C.I..."
                value={estudianteQ}
                onChange={(e) => handleEstudianteQ(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs font-bold text-slate-700 focus:outline-none focus:ring-2 focus:ring-orange-400 bg-white"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => load(1)}
                className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-black uppercase tracking-wider text-white shadow-sm hover:brightness-110 cursor-pointer"
                style={{ background: PRIMARY }}
              >
                <Search size={14} />
                <span>Buscar</span>
              </button>

              <button
                type="button"
                onClick={handleLimpiarFiltrosHistorial}
                className="flex items-center gap-1 px-3 py-2 rounded-xl text-xs font-bold text-slate-600 bg-slate-100 hover:bg-slate-200 cursor-pointer"
                title="Limpiar filtros"
              >
                <RotateCcw size={13} />
                <span>Limpiar</span>
              </button>

              <button
                type="button"
                onClick={exportarInformeOHistorial}
                disabled={expInforme}
                className="flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-700 shadow-sm hover:bg-slate-50 cursor-pointer disabled:opacity-50"
              >
                {expInforme ? <Loader2 size={13} className="animate-spin text-orange-500" /> : <Download size={13} />}
                <span>Informe PDF</span>
              </button>

              {ofertaId && (
                <button
                  type="button"
                  onClick={exportarPlanilla}
                  disabled={expPlanilla}
                  className="flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold shadow-sm hover:brightness-110 cursor-pointer disabled:opacity-50 text-white"
                  style={{ background: AZUL }}
                >
                  {expPlanilla ? <Loader2 size={13} className="animate-spin" /> : <Download size={13} />}
                  <span>Planilla PDF</span>
                </button>
              )}
            </div>
          </div>

          {error && (
            <div className="mb-4 rounded-xl border border-red-200 bg-red-50 p-3 text-xs font-semibold text-red-700">
              {error}
            </div>
          )}

          {/* ── Tabla de Historial ── */}
          <div className="overflow-x-auto rounded-2xl border border-slate-100">
            <table className="w-full text-left text-xs text-slate-700">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50 text-[11px] font-black uppercase tracking-wider text-slate-400">
                  <th className="py-3 px-3">Fecha</th>
                  <th className="py-3 px-3">Estudiante</th>
                  <th className="py-3 px-3">C.I.</th>
                  <th className="py-3 px-3">Asignatura</th>
                  <th className="py-3 px-3">Estado</th>
                  <th className="py-3 px-3">Observación</th>
                  <th className="py-3 px-3 text-right">Acción</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {loading ? (
                  <tr>
                    <td colSpan={7} className="py-8 text-center text-slate-400">
                      Cargando historial...
                    </td>
                  </tr>
                ) : rows.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-8 text-center text-slate-400">
                      No se encontraron registros para los filtros aplicados.
                    </td>
                  </tr>
                ) : (
                  (() => {
                    const estudiantesConMaterias = new Set<number>();
                    return rows.map((r) => {
                      const mostrarMateriasDelEstudiante = !estudiantesConMaterias.has(r.estudiante_id);
                      estudiantesConMaterias.add(r.estudiante_id);
                      const materias = r.materias_con_asistencia?.length
                        ? r.materias_con_asistencia
                        : r.oferta_asignatura_id != null
                          ? [{
                              oferta_asignatura_id: r.oferta_asignatura_id,
                              asignatura_nombre: r.asignatura_nombre,
                            }]
                          : [];
                      const materiasParaMostrar = mostrarMateriasDelEstudiante
                        ? materias
                        : materias.filter((materia) => materia.oferta_asignatura_id === r.oferta_asignatura_id);

                      return (
                        <tr key={r.id} className="hover:bg-slate-50/60">
                      <td className="py-2.5 px-3 font-semibold whitespace-nowrap">{formatFecha(r.fecha)}</td>
                      <td className="py-2.5 px-3 font-bold text-slate-900">{r.estudiante_nombre}</td>
                      <td className="py-2.5 px-3 font-mono text-slate-500">{r.cedula_identidad || "—"}</td>
                      <td className="py-2.5 px-3">
                        <div className="flex min-w-48 flex-wrap gap-1">
                          {materiasParaMostrar.map((materia) => (
                            <button
                              key={materia.oferta_asignatura_id}
                              type="button"
                              onClick={() =>
                                setHistorialPlanilla({
                                  ofertaId: materia.oferta_asignatura_id,
                                  estudianteId: r.estudiante_id,
                                  estudianteNombre: r.estudiante_nombre,
                                  asignaturaNombre: materia.asignatura_nombre,
                                })
                              }
                              className={`rounded-lg border px-2 py-1 text-left font-bold transition-colors ${
                                materia.oferta_asignatura_id === r.oferta_asignatura_id
                                  ? "border-orange-200 bg-orange-50 text-orange-800 hover:border-orange-400 hover:bg-orange-100"
                                  : "border-slate-200 bg-white text-slate-700 hover:border-orange-300 hover:bg-orange-50 hover:text-orange-800"
                              }`}
                              title={`Ver la planilla de ${r.estudiante_nombre} en ${materia.asignatura_nombre}`}
                            >
                              {materia.asignatura_nombre}
                            </button>
                          ))}
                        </div>
                      </td>
                      <td className="py-2.5 px-3">
                        {r.estado_estudiante &&
                          ["CONGELADO", "ABANDONO", "LICENCIA", "RETIRADO", "INACTIVO"].some((est) =>
                            r.estado_estudiante!.toUpperCase().includes(est)
                          ) ? (
                          <span
                            className={`inline-flex items-center rounded-md px-2.5 py-0.5 text-[11px] font-black uppercase tracking-wider border ${r.estado_estudiante.toUpperCase().includes("CONGELA")
                              ? "bg-sky-50 text-sky-700 border-sky-200"
                              : r.estado_estudiante.toUpperCase().includes("ABANDONO")
                                ? "bg-rose-50 text-rose-700 border-rose-200"
                                : r.estado_estudiante.toUpperCase().includes("LICENCIA")
                                  ? "bg-violet-50 text-violet-700 border-violet-200"
                                  : "bg-slate-100 text-slate-700 border-slate-200"
                              }`}
                          >
                            {r.estado_estudiante}
                          </span>
                        ) : (
                          badgeEstado(r.estado_asistencia)
                        )}
                      </td>
                      <td className="py-2.5 px-3 max-w-xs truncate text-slate-500">{r.observacion || "—"}</td>
                      <td className="py-2.5 px-3 text-right">
                        <button
                          type="button"
                          onClick={() => setEditRow(r)}
                          className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-bold hover:bg-orange-50 cursor-pointer"
                          style={{ color: PRIMARY }}
                        >
                          <Edit3 size={13} />
                          <span>Editar</span>
                        </button>
                      </td>
                    </tr>
                      );
                    });
                  })()
                )}
              </tbody>
            </table>
          </div>

          <div className="mt-4">
            <PaginationControls
              page={page}
              totalPages={meta.total_pages}
              total={meta.total}
              onPrev={() => load(Math.max(1, page - 1))}
              onNext={() => load(Math.min(meta.total_pages, page + 1))}
            />
          </div>
        </div>
      )}

      {/* ═══════════════════════════════════════════════════════════════════════ */}
      {/* VISTA 4: REPORTE DE ASISTENCIA POR MATERIA / CARRERA                    */}
      {/* ═══════════════════════════════════════════════════════════════════════ */}
      {tabActiva === "reporte" && (
        <div className="space-y-4">
          <ReporteRiesgoAsistenciaPanel
            periodos={periodos}
            carreras={carreras}
          />
          {/* Encabezado */}
          <div className="rounded-3xl border border-slate-200 bg-white p-5 sm:p-6 shadow-sm">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <span className="text-[10px] font-black uppercase tracking-wider text-[#dc661f]">
                  Análisis Académico
                </span>
                <h3 className="text-xl font-black text-slate-900 tracking-tight">
                  Reporte de Asistencia por Materia
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Consultá el resumen acumulado de asistencia de estudiantes por carrera, materia y período. Identificá alumnos en riesgo de pérdida por inasistencia.
                </p>
              </div>
              <div className="flex items-center gap-2 text-xs font-bold text-slate-600 bg-amber-50 border border-amber-200 px-3 py-2 rounded-xl shrink-0">
                <TrendingDown size={15} className="text-amber-600" />
                <span>Umbral riesgo: &lt;{reporteUmbral}% asistencia</span>
                <input
                  type="number"
                  min={50}
                  max={99}
                  value={reporteUmbral}
                  onChange={(e) => setReporteUmbral(Number(e.target.value))}
                  className="w-14 rounded-lg border border-amber-300 bg-white px-2 py-1 text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-orange-400"
                />
              </div>
            </div>
          </div>

          {/* Filtros en Cascada */}
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
            <div className="grid min-w-0 grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-6">
              {/* Período */}
              <div className="min-w-0">
                <label className="mb-1 block whitespace-nowrap text-[10px] font-black uppercase tracking-[0.12em] text-slate-500">
                  1. Período Académico
                </label>
                <select
                  value={reportePeriodoId}
                  onChange={(e) => {
                    setReportePeriodoId(e.target.value ? Number(e.target.value) : "");
                    setReporteCarreraId("");
                    setReporteNivelId("");
                    setReporteTurnoId("");
                    setReporteOfertaId("");
                    setReporteOfertas([]);
                  }}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs font-bold text-slate-700 focus:outline-none focus:ring-2 focus:ring-orange-400 bg-white"
                >
                  <option value="">-- Todos los períodos --</option>
                  {periodos.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.modalidad_nombre ? `[${p.modalidad_nombre}] ` : ""}{p.nombre} {p.activo ? "(Vigente)" : ""}
                    </option>
                  ))}
                </select>
              </div>

              {/* Carrera */}
              <div className="min-w-0">
                <label className="mb-1 block whitespace-nowrap text-[10px] font-black uppercase tracking-[0.12em] text-slate-500">
                  2. Carrera
                </label>
                <select
                  value={reporteCarreraId}
                  onChange={(e) => void handleCambiarCarreraReporte(e.target.value ? Number(e.target.value) : "")}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs font-bold text-slate-700 focus:outline-none focus:ring-2 focus:ring-orange-400 bg-white"
                >
                  <option value="">-- Todas las carreras --</option>
                  {carreras.map((c) => (
                    <option key={c.id} value={c.id}>{c.nombre}</option>
                  ))}
                </select>
              </div>

              {/* Semestre / curso */}
              <div className="min-w-0">
                <label className="mb-1 block whitespace-nowrap text-[10px] font-black uppercase tracking-[0.12em] text-slate-500">
                  3. Semestre / Curso
                </label>
                <select
                  value={reporteNivelId}
                  onChange={(e) => {
                    setReporteNivelId(e.target.value ? Number(e.target.value) : "");
                    setReporteTurnoId("");
                    setReporteOfertaId("");
                  }}
                  disabled={!reporteCarreraId}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-700 focus:outline-none focus:ring-2 focus:ring-orange-400 disabled:opacity-50"
                >
                  <option value="">
                    {!reporteCarreraId ? "-- Selecciona carrera --" : "-- Todos los niveles --"}
                  </option>
                  {reporteNiveles.map((nivel) => (
                    <option key={nivel.id} value={nivel.id}>{nivel.nombre}</option>
                  ))}
                </select>
              </div>

              {/* Turno */}
              <div className="min-w-0">
                <label className="mb-1 block whitespace-nowrap text-[10px] font-black uppercase tracking-[0.12em] text-slate-500">
                  4. Turno
                </label>
                <select
                  value={reporteTurnoId}
                  onChange={(e) => {
                    setReporteTurnoId(e.target.value ? Number(e.target.value) : "");
                    setReporteOfertaId("");
                  }}
                  disabled={!reporteCarreraId}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-700 focus:outline-none focus:ring-2 focus:ring-orange-400 disabled:opacity-50"
                >
                  <option value="">
                    {!reporteCarreraId ? "-- Selecciona carrera --" : "-- Todos los turnos --"}
                  </option>
                  {reporteTurnos.map((turno) => (
                    <option key={turno.id} value={turno.id}>{turno.nombre}</option>
                  ))}
                </select>
              </div>

              {/* Materia / Oferta */}
              <div className="min-w-0">
                <label className="mb-1 block whitespace-nowrap text-[10px] font-black uppercase tracking-[0.12em] text-slate-500">
                  5. Materia / Paralelo
                </label>
                {loadingOfertasReporte ? (
                  <div className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-400">Cargando materias...</div>
                ) : (
                  <select
                    value={reporteOfertaId}
                    onChange={(e) => setReporteOfertaId(e.target.value ? Number(e.target.value) : "")}
                    disabled={!reporteCarreraId}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs font-bold text-slate-700 focus:outline-none focus:ring-2 focus:ring-orange-400 bg-white disabled:opacity-50"
                  >
                    <option value="">{!reporteCarreraId ? "-- Selecciona carrera --" : "-- Todas las materias --"}</option>
                    {reporteOfertasFiltradas.map((o) => (
                      <option key={o.id} value={o.id}>
                        {o.asignatura_nombre} (Gr.{o.grupo_codigo || "U"} · {o.turno_nombre || "—"})
                      </option>
                    ))}
                  </select>
                )}
              </div>

              {/* Estado */}
              <div className="min-w-0">
                <label className="mb-1 block whitespace-nowrap text-[10px] font-black uppercase tracking-[0.12em] text-slate-500">
                  6. Estado de asistencia
                </label>
                <select
                  value={reporteEstado}
                  onChange={(e) => {
                    const selected = ESTADOS_REPORTE_ASISTENCIA.find(
                      (estado) => estado.id === e.target.value
                    );
                    setReporteEstado(selected?.id || "");
                  }}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-700 focus:outline-none focus:ring-2 focus:ring-orange-400"
                >
                  <option value="">-- Todos los estados --</option>
                  {ESTADOS_REPORTE_ASISTENCIA.map((estado) => (
                    <option key={estado.id} value={estado.id}>{estado.label}</option>
                  ))}
                </select>
              </div>
            </div>

            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-3">
              <label className="flex items-center gap-2 text-xs font-bold text-slate-600 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={reporteSoloRiesgo}
                  onChange={(e) => setReporteSoloRiesgo(e.target.checked)}
                  className="rounded accent-orange-500"
                />
                Solo alumnos en riesgo
              </label>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleExportarReporteCsv}
                  disabled={reporteRows.length === 0}
                  className="flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-xs font-black text-emerald-700 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed shadow-2xs"
                  title="Exportar reporte a Excel/CSV"
                >
                  <Download size={13} />
                  <span className="hidden sm:inline">Excel/CSV</span>
                </button>
                <button
                  type="button"
                  onClick={handleExportarReportePdf}
                  disabled={reporteRows.length === 0 || expReportePdf}
                  className="flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-xs font-black text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed shadow-2xs"
                  title="Descargar informe oficial en PDF"
                >
                  {expReportePdf ? <Loader2 size={13} className="animate-spin text-rose-600" /> : <FileText size={13} />}
                  <span className="hidden sm:inline">Informe PDF</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setReportePeriodoId("");
                    setReporteCarreraId("");
                    setReporteNivelId("");
                    setReporteTurnoId("");
                    setReporteOfertaId("");
                    setReporteEstado("");
                    setReporteOfertas([]);
                    setReporteSoloRiesgo(false);
                    setReporteRows([]);
                  }}
                  className="px-3 py-2 rounded-xl text-xs font-bold text-slate-600 bg-slate-100 hover:bg-slate-200 cursor-pointer"
                  title="Limpiar filtros"
                >
                  <RotateCcw size={13} />
                </button>
              </div>
            </div>
          </div>

          {/* Error */}
          {errorReporte && (
            <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs font-semibold text-red-700">
              {errorReporte}
            </div>
          )}

          {/* Tabla de Resultados */}
          <div className="rounded-3xl border border-slate-200 bg-white overflow-hidden shadow-sm">
            {loadingReporte ? (
              <div className="p-12 text-center text-slate-400 text-sm flex flex-col items-center gap-3">
                <Loader2 size={28} className="animate-spin text-orange-400" />
                <span>Cargando reporte de asistencia...</span>
              </div>
            ) : reporteRows.length === 0 ? (
              <div className="p-12 text-center text-slate-400 text-sm space-y-2">
                <BarChart3 size={36} className="mx-auto text-slate-300" />
                <p className="font-bold text-slate-600">No hay datos para los filtros seleccionados.</p>
                <p className="text-xs max-w-sm mx-auto">Seleccioná un período y carrera, luego presioná Buscar.</p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-black uppercase tracking-wider text-slate-500">
                      <th className="py-3 px-3 text-center w-10">#</th>
                      <th className="py-3 px-3">Estudiante</th>
                      <th className="py-3 px-3">C.I.</th>
                      <th className="py-3 px-3">Carrera</th>
                      <th className="py-3 px-3 text-center">Materias</th>
                      <th className="py-3 px-3 text-center">Total Clases</th>
                      <th className="py-3 px-3 text-center text-emerald-700">P (Pres.)</th>
                      <th className="py-3 px-3 text-center text-rose-700">A (Aus.)</th>
                      <th className="py-3 px-3 text-center text-blue-700">J (Just.)</th>
                      <th className="py-3 px-3 text-center">% Asist.</th>
                      <th className="py-3 px-3">Estado</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {reporteAgrupado.map((r, idx) => {
                      const pct = r.porcentaje_asistencia ?? 0;
                      const pctColor =
                        pct >= 75
                          ? "text-white bg-emerald-600 border-emerald-600"
                          : pct >= 60
                            ? "text-white bg-amber-500 border-amber-500"
                            : "text-white bg-rose-600 border-rose-600";
                      return (
                        <tr key={idx} className="hover:bg-slate-50/60 transition-colors">
                          <td className="py-2.5 px-3 text-center font-bold text-slate-400">{idx + 1}</td>
                          <td className="py-2.5 px-3 font-extrabold text-slate-900 whitespace-nowrap">
                            <div>{r.nombre_completo}</div>
                            {(r.en_riesgo_abandono || (r.total_faltas >= 3 && pct < 75)) && (
                              <span className="inline-flex items-center gap-1 mt-0.5 px-1.5 py-0.5 rounded-md bg-rose-50 text-rose-700 text-[10px] font-black tracking-tight border border-rose-200 shadow-2xs">
                                <AlertTriangle size={10} className="shrink-0 text-rose-600" />
                                <span>Riesgo de Abandono ({r.total_faltas} faltas)</span>
                              </span>
                            )}
                          </td>
                          <td className="py-2.5 px-3 font-mono text-slate-500">{r.cedula_identidad || "—"}</td>
                          <td className="py-2.5 px-3 text-slate-600 font-medium max-w-[140px] truncate">{r.carrera_nombre}</td>
                          <td className="py-2.5 px-3 text-center">
                            <button
                              type="button"
                              onClick={() => setReporteDetalleEst(r)}
                              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-bold text-slate-700 hover:bg-slate-100 cursor-pointer"
                            >
                              {r.materias.length} materia(s) — Ver
                            </button>
                          </td>
                          <td className="py-2.5 px-3 text-center font-bold text-slate-700">{r.total_sesiones}</td>
                          <td className="py-2.5 px-3 text-center">
                            <span className="inline-flex min-w-[28px] items-center justify-center rounded-md bg-emerald-600 px-2 py-0.5 text-[11px] font-black text-white shadow-2xs">
                              {r.total_presentes}
                            </span>
                          </td>
                          <td className="py-2.5 px-3 text-center">
                            <span className="inline-flex min-w-[28px] items-center justify-center rounded-md bg-rose-600 px-2 py-0.5 text-[11px] font-black text-white shadow-2xs">
                              {r.total_faltas}
                            </span>
                          </td>
                          <td className="py-2.5 px-3 text-center">
                            <span className="inline-flex min-w-[28px] items-center justify-center rounded-md bg-blue-600 px-2 py-0.5 text-[11px] font-black text-white shadow-2xs">
                              {r.total_licencias}
                            </span>
                          </td>
                          <td className="py-2.5 px-3 text-center">
                            <span className={`inline-block rounded-full border px-2.5 py-0.5 text-[11px] font-black shadow-2xs ${pctColor}`}>
                              {pct.toFixed(0)}%
                            </span>
                          </td>
                          <td className="py-2.5 px-3">
                            <span className={`inline-block rounded-md px-2 py-0.5 text-[10px] font-black ${r.estado_estudiante === "ACTIVO"
                              ? "bg-emerald-100 text-emerald-800"
                              : r.estado_estudiante === "BAJA"
                                ? "bg-rose-100 text-rose-800"
                                : "bg-slate-100 text-slate-700"
                              }`}>
                              {r.estado_estudiante || "—"}
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
                <div className="mt-3 flex flex-wrap items-center gap-4 border-t border-slate-100 pt-3 px-2 text-[11px] font-bold text-slate-600">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="inline-flex h-5 w-5 items-center justify-center rounded bg-emerald-600 text-[10px] font-black text-white">P</span>
                    P: Presente (Verde)
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="inline-flex h-5 w-5 items-center justify-center rounded bg-rose-600 text-[10px] font-black text-white">A</span>
                    A: Ausente / Falta (Rojo)
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="inline-flex h-5 w-5 items-center justify-center rounded bg-blue-600 text-[10px] font-black text-white">J</span>
                    J: Justificado / Licencia (Azul)
                  </span>
                </div>
                {reporteDetalleEst && (
                  <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
                    <div className="w-full max-w-2xl rounded-2xl bg-white p-5 shadow-xl">
                      <div className="flex items-start justify-between border-b border-slate-100 pb-3">
                        <div>
                          <h4 className="text-sm font-bold text-slate-900">{reporteDetalleEst.nombre_completo}</h4>
                          <p className="text-xs text-slate-500">
                            C.I.: {reporteDetalleEst.cedula_identidad} • {reporteDetalleEst.carrera_nombre}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => setReporteDetalleEst(null)}
                          className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                        >
                          <X className="h-4 w-4" />
                        </button>
                      </div>
                      <div className="mt-4 max-h-80 overflow-y-auto">
                        <table className="w-full text-left text-xs">
                          <thead className="border-b border-slate-200 bg-slate-50 text-[10px] font-bold uppercase text-slate-500">
                            <tr>
                              <th className="px-3 py-2">Asignatura</th>
                              <th className="px-3 py-2 text-center">Sesiones</th>
                              <th className="px-3 py-2 text-center text-emerald-700">Presentes</th>
                              <th className="px-3 py-2 text-center text-rose-700">Faltas</th>
                              <th className="px-3 py-2 text-center text-blue-700">Licencias</th>
                              <th className="px-3 py-2 text-right">% Asist.</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100">
                            {reporteDetalleEst.materias.map((m: any, i: number) => (
                              <tr key={i}>
                                <td className="px-3 py-2">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setReportePlanilla({
                                        ofertaId: m.oferta_asignatura_id,
                                        asignaturaNombre: m.asignatura_nombre,
                                      })
                                    }
                                    className="rounded-lg border border-orange-200 bg-orange-50 px-3 py-1.5 text-left font-bold text-orange-800 transition-colors hover:border-orange-400 hover:bg-orange-100"
                                  >
                                    {m.asignatura_nombre}
                                  </button>
                                </td>
                                <td className="px-3 py-2 text-center">{m.total_sesiones}</td>
                                <td className="px-3 py-2 text-center font-semibold text-emerald-700">{m.total_presentes}</td>
                                <td className="px-3 py-2 text-center font-bold text-rose-700">{m.total_faltas}</td>
                                <td className="px-3 py-2 text-center font-semibold text-blue-700">{m.total_licencias}</td>
                                <td className="px-3 py-2 text-right font-bold">{m.porcentaje_asistencia}%</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  </div>
                )}
                {reportePlanilla && (
                  <PlanillaControlAsistencia
                    ofertaId={reportePlanilla.ofertaId}
                    asignaturaNombre={reportePlanilla.asignaturaNombre}
                    onClose={() => setReportePlanilla(null)}
                  />
                )}
              </div>
            )}
          </div>

          {/* Paginación */}
          {reporteMeta.total > 0 && (
            <div className="mt-2">
              <PaginationControls
                page={reportePage}
                totalPages={reporteMeta.total_pages}
                total={reporteMeta.total}
                onPrev={() => void loadReporte(Math.max(1, reportePage - 1))}
                onNext={() => void loadReporte(Math.min(reporteMeta.total_pages, reportePage + 1))}
              />
            </div>
          )}
        </div>
      )}

      {/* ═══════════════════════════════════════════════════════════════════════ */}
      {/* MODAL: SUPERVISIÓN Y CONFIRMACIÓN DE AULA                               */}
      {/* ═══════════════════════════════════════════════════════════════════════ */}
      {modalSupervisionAbierto && sesionSupervisada && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-black/60 backdrop-blur-xs overflow-y-auto"
          onClick={(e) => {
            if (e.target === e.currentTarget && !guardandoSupervision) setModalSupervisionAbierto(false);
          }}
        >
          <div className="w-full max-w-4xl rounded-3xl bg-white shadow-2xl border border-slate-200 overflow-hidden flex flex-col max-h-[92vh] animate-in fade-in zoom-in-95 duration-150">
            {/* Cabecera */}
            <div className="p-5 sm:p-6 bg-slate-900 text-white flex items-start justify-between gap-4">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <span className="rounded-md bg-[#dc661f] text-white px-2 py-0.5 text-[10px] font-black uppercase tracking-wider">
                    Supervisión Oficial de Aula
                  </span>
                  <span className="text-xs text-slate-400 font-bold">Fecha: {sesionSupervisada.fecha_clase}</span>
                </div>
                <h3 className="text-xl sm:text-2xl font-black text-white tracking-tight">
                  {sesionSupervisada.asignatura_nombre}
                </h3>
                <p className="text-xs text-slate-400">
                  Docente registrado: <strong>{sesionSupervisada.docente_nombre || "Sin docente"}</strong>
                </p>
              </div>

              <button
                type="button"
                onClick={() => !guardandoSupervision && setModalSupervisionAbierto(false)}
                className="rounded-full p-2 text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            {/* Panel de Control: Presencia Docente y Conteo */}
            <div className="p-4 bg-slate-50 border-b border-slate-200 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
                {/* Interruptor Docente Asistió */}
                <div className="flex items-center gap-2.5 bg-white px-3.5 py-2 rounded-2xl border border-slate-200 shadow-2xs">
                  <span className="font-bold text-slate-700">¿El docente asistió al aula?</span>
                  <div className="inline-flex rounded-xl bg-slate-100 p-0.5 border border-slate-200">
                    <button
                      type="button"
                      onClick={() => setDocenteAsistioInput(true)}
                      className={`flex items-center gap-1 px-3 py-1 rounded-lg text-xs font-black transition-all cursor-pointer ${docenteAsistioInput
                        ? "bg-emerald-600 text-white shadow-xs"
                        : "text-slate-600 hover:text-emerald-700"
                        }`}
                    >
                      <UserCheck size={13} />
                      <span>SÍ (Asistió)</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setDocenteAsistioInput(false)}
                      className={`flex items-center gap-1 px-3 py-1 rounded-lg text-xs font-black transition-all cursor-pointer ${!docenteAsistioInput
                        ? "bg-rose-600 text-white shadow-xs"
                        : "text-slate-600 hover:text-rose-700"
                        }`}
                    >
                      <UserX size={13} />
                      <span>NO (Faltó Docente)</span>
                    </button>
                  </div>
                </div>

                {/* Resumen de Conteo */}
                <div className="flex items-center gap-3 font-bold text-xs">
                  <span className="text-slate-600">Alumnos en aula:</span>
                  <span className="text-emerald-700 bg-emerald-100 px-2.5 py-1 rounded-xl">
                    Presentes: {Object.values(rectificaciones).filter((v) => v === 1).length}
                  </span>
                  <span className="text-amber-700 bg-amber-100 px-2.5 py-1 rounded-xl">
                    Retrasos: {Object.values(rectificaciones).filter((v) => v === 3).length}
                  </span>
                  <span className="text-rose-700 bg-rose-100 px-2.5 py-1 rounded-xl">
                    Faltas: {Object.values(rectificaciones).filter((v) => v === 2).length}
                  </span>
                  <span className="text-blue-700 bg-blue-100 px-2.5 py-1 rounded-xl">
                    Licencias: {Object.values(rectificaciones).filter((v) => v === 4).length}
                  </span>
                </div>
              </div>

              {/* Buscador interno + Observación de la Asistente */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                <div className="relative">
                  <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    value={busquedaSupervision}
                    onChange={(e) => setBusquedaSupervision(e.target.value)}
                    placeholder="Filtrar estudiante por nombre o C.I..."
                    className="w-full rounded-xl border border-slate-200 bg-white pl-8 pr-7 py-1.5 text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-orange-400"
                  />
                  {busquedaSupervision && (
                    <button
                      type="button"
                      onClick={() => setBusquedaSupervision("")}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 text-xs"
                      title="Limpiar búsqueda"
                    >
                      <X size={12} />
                    </button>
                  )}
                </div>
                <div>
                  <input
                    type="text"
                    value={observacionAsistente}
                    onChange={(e) => setObservacionAsistente(e.target.value)}
                    placeholder="Observación de la supervisión (opcional)..."
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-orange-400"
                  />
                </div>
              </div>
            </div>

            {mensajeExitoSupervision && (
              <div className="p-3 bg-emerald-50 border-b border-emerald-200 text-emerald-800 text-xs font-bold flex items-center gap-2">
                <CheckCircle2 size={16} className="text-emerald-600 shrink-0" />
                <span>{mensajeExitoSupervision}</span>
              </div>
            )}

            {/* Nómina de Alumnos para Rectificación o Confirmación */}
            <div className="flex-1 overflow-y-auto p-4 sm:p-6 divide-y divide-slate-100">
              {loadingAlumnos ? (
                <div className="py-12 text-center text-slate-400 text-sm">Cargando nómina del aula...</div>
              ) : alumnosSupervisados.length === 0 ? (
                <div className="py-12 text-center text-slate-400 text-sm">No hay alumnos inscritos.</div>
              ) : alumnosSupervisadosFiltrados.length === 0 ? (
                <div className="py-12 text-center text-slate-400 text-sm">
                  No se encontraron estudiantes para "{busquedaSupervision}".
                </div>
              ) : (
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 text-[11px] font-black uppercase tracking-wider text-slate-400">
                      <th className="py-2.5 px-3 w-10 text-center">#</th>
                      <th className="py-2.5 px-3">Estudiante</th>
                      <th className="py-2.5 px-3 w-28">C.I.</th>
                      <th className="py-2.5 px-3 text-right">Validación Asistente</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {alumnosSupervisadosFiltrados.map((a, idx) => {
                      const marca = rectificaciones[a.inscripcion_id] || 1;
                      return (
                        <tr key={a.inscripcion_id} className="hover:bg-slate-50/80 transition-colors">
                          <td className="py-3 px-3 text-center text-slate-400 font-bold">{idx + 1}</td>
                          <td className="py-3 px-3">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-extrabold text-slate-900 text-sm">{a.nombre_completo}</span>
                              {a.estado_estudiante_codigo &&
                                ["CONGELADO", "ABANDONO", "LICENCIA", "RETIRADO", "INACTIVO"].includes(
                                  a.estado_estudiante_codigo.toUpperCase()
                                ) && (
                                  <span
                                    className={`inline-flex items-center rounded-md px-2 py-0.5 text-[10px] font-black uppercase tracking-wider border ${a.estado_estudiante_codigo.toUpperCase() === "CONGELADO"
                                      ? "bg-sky-50 text-sky-700 border-sky-200"
                                      : a.estado_estudiante_codigo.toUpperCase() === "ABANDONO"
                                        ? "bg-rose-50 text-rose-700 border-rose-200"
                                        : a.estado_estudiante_codigo.toUpperCase() === "LICENCIA"
                                          ? "bg-violet-50 text-violet-700 border-violet-200"
                                          : "bg-slate-100 text-slate-700 border-slate-200"
                                      }`}
                                  >
                                    {a.estado_estudiante_nombre || a.estado_estudiante_codigo}
                                  </span>
                                )}
                            </div>
                            {a.estado_asistencia &&
                              !a.tiene_licencia &&
                              a.estado_estudiante_codigo?.toUpperCase() !== "LICENCIA" &&
                              a.estado_estudiante_codigo?.toUpperCase() !== "ABANDONO" &&
                              a.estado_estudiante_codigo?.toUpperCase() !== "CONGELADO" ? (
                              <span className="text-[10px] text-slate-500 font-medium block">
                                Docente marcó: <strong className={a.estado_asistencia_id === 1 ? "text-emerald-700" : "text-rose-700"}>{a.estado_asistencia}</strong>
                              </span>
                            ) : null}
                            {a.modificado_por_asistente && a.estado_original_docente && (
                              <span className="text-[10px] text-amber-600 font-bold block">
                                Rectificado: Docente puso {a.estado_original_docente}
                              </span>
                            )}
                          </td>
                          <td className="py-3 px-3 font-mono font-bold text-slate-600">{a.cedula_identidad || "—"}</td>
                          <td className="py-3 px-3 text-right">
                            {a.tiene_licencia ||
                              a.estado_estudiante_codigo?.toUpperCase() === "LICENCIA" ? (
                              <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-blue-50 border border-blue-200 text-blue-700 text-xs font-black shadow-2xs">
                                <FileCheck size={14} />
                                <span>LICENCIA OFICIAL</span>
                                {a.licencia_motivo && (
                                  <span className="font-normal text-blue-600 hidden sm:inline">
                                    ({a.licencia_motivo})
                                  </span>
                                )}
                              </div>
                            ) : a.estado_estudiante_codigo?.toUpperCase() === "CONGELADO" ? (
                              <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-sky-50 border border-sky-200 text-sky-700 text-xs font-black shadow-2xs">
                                <Lock size={14} />
                                <span>CONGELADO</span>
                              </div>
                            ) : a.estado_estudiante_codigo?.toUpperCase() === "ABANDONO" ? (
                              <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-black shadow-2xs">
                                <UserX size={14} />
                                <span>ABANDONO INSTITUCIONAL</span>
                              </div>
                            ) : (
                              <div className="flex flex-col items-end gap-2">
                                <div className="inline-flex flex-wrap items-center justify-end gap-1 bg-slate-100 p-1 rounded-xl border border-slate-200">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setRectificaciones((p) => ({ ...p, [a.inscripcion_id]: 1 }))
                                    }
                                    className={`flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-black transition-all cursor-pointer ${marca === 1
                                      ? "bg-emerald-600 text-white shadow-xs"
                                      : "text-slate-600 hover:text-emerald-700"
                                      }`}
                                    title="Presente en aula"
                                  >
                                    <Check size={12} />
                                    <span>Presente</span>
                                  </button>

                                  <button
                                    type="button"
                                    onClick={() =>
                                      setRectificaciones((p) => ({ ...p, [a.inscripcion_id]: 3 }))
                                    }
                                    className={`flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-black transition-all cursor-pointer ${marca === 3
                                      ? "bg-amber-600 text-white shadow-xs"
                                      : "text-slate-600 hover:text-amber-700"
                                      }`}
                                    title="Llegó tarde / retraso"
                                  >
                                    <Clock size={12} />
                                    <span>Retraso</span>
                                  </button>

                                  <button
                                    type="button"
                                    onClick={() =>
                                      setRectificaciones((p) => ({ ...p, [a.inscripcion_id]: 4 }))
                                    }
                                    className={`flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-black transition-all cursor-pointer ${marca === 4
                                      ? "bg-blue-600 text-white shadow-xs"
                                      : "text-slate-600 hover:text-blue-700"
                                      }`}
                                    title="Licencia / Ausente justificado"
                                  >
                                    <FileCheck size={12} />
                                    <span>Licencia</span>
                                  </button>

                                  <button
                                    type="button"
                                    onClick={() =>
                                      setRectificaciones((p) => ({ ...p, [a.inscripcion_id]: 2 }))
                                    }
                                    className={`flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-black transition-all cursor-pointer ${marca === 2
                                      ? "bg-rose-600 text-white shadow-xs"
                                      : "text-slate-600 hover:text-rose-700"
                                      }`}
                                    title="Falta confirmada"
                                  >
                                    <X size={12} />
                                    <span>Falta</span>
                                  </button>
                                </div>

                                {(marca === 3 || marca === 4) && (
                                  <div className="w-full max-w-xs">
                                    <input
                                      type="text"
                                      value={observacionesSupervision[a.inscripcion_id] || ""}
                                      onChange={(e) =>
                                        setObservacionesSupervision((p) => ({
                                          ...p,
                                          [a.inscripcion_id]: e.target.value,
                                        }))
                                      }
                                      placeholder={
                                        marca === 3
                                          ? "Observaciones (motivo del retraso)..."
                                          : "Observaciones (motivo de la licencia)..."
                                      }
                                      className={`w-full px-3 py-1.5 rounded-lg border text-xs font-medium text-slate-700 placeholder:text-slate-400 focus:outline-none focus:ring-2 ${marca === 3
                                        ? "border-amber-300 bg-amber-50/40 focus:ring-amber-400/40"
                                        : "border-blue-300 bg-blue-50/40 focus:ring-blue-400/40"
                                        }`}
                                    />
                                  </div>
                                )}
                              </div>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              )}
            </div>

            {/* Pie del Modal */}
            <div className="p-4 sm:p-5 bg-slate-50 border-t border-slate-200 flex items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => setModalSupervisionAbierto(false)}
                disabled={guardandoSupervision}
                className="px-4 py-2 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-200 transition-colors cursor-pointer"
              >
                Cerrar
              </button>

              <button
                type="button"
                onClick={handleGuardarSupervision}
                disabled={guardandoSupervision}
                className="flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-black uppercase tracking-wider text-white shadow-md hover:brightness-110 active:scale-95 transition-all cursor-pointer disabled:opacity-50"
                style={{ background: "#059669" }}
              >
                {guardandoSupervision ? (
                  <>
                    <div className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-white border-t-transparent" />
                    <span>Confirmando Aula...</span>
                  </>
                ) : (
                  <>
                    <CheckCircle2 size={16} />
                    <span>Confirmar Asistencia de Aula</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ═══════════════════════════════════════════════════════════════════════ */}
      {/* MODAL: REGISTRAR NUEVA LICENCIA O PERMISO ESTUDIANTIL                   */}
      {/* ═══════════════════════════════════════════════════════════════════════ */}
      {modalLicenciaAbierto && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-black/60 backdrop-blur-xs overflow-y-auto"
          onClick={(e) => {
            if (e.target === e.currentTarget && !guardandoLicencia) setModalLicenciaAbierto(false);
          }}
        >
          <div className="w-full max-w-lg rounded-3xl bg-white shadow-2xl border border-slate-200 overflow-hidden flex flex-col animate-in fade-in zoom-in-95 duration-150">
            <div className="p-5 sm:p-6 bg-slate-900 text-white flex items-start justify-between gap-4">
              <div>
                <span className="rounded-md bg-blue-500/30 text-blue-300 px-2 py-0.5 text-[10px] font-black uppercase tracking-wider">
                  Trámite Oficial
                </span>
                <h3 className="text-xl font-black text-white tracking-tight mt-1">
                  Nueva Licencia o Permiso
                </h3>
                <p className="text-xs text-slate-400">
                  Registrá el permiso para que el sistema marque automáticamente al alumno como justificado.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setModalLicenciaAbierto(false)}
                className="rounded-full p-2 text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleCrearLicencia} className="p-5 sm:p-6 space-y-4 text-xs">
              {/* Buscador de Estudiante */}
              <div>
                <label className="mb-1 block font-bold text-slate-700">
                  Estudiante <span className="text-red-500">*</span>
                </label>
                {estudianteSel ? (
                  <div className="flex items-center justify-between p-3 rounded-xl bg-orange-50 border border-orange-200">
                    <div>
                      <span className="font-extrabold text-slate-900 block text-sm">
                        {estudianteSel.nombre}
                      </span>
                      <span className="text-slate-500 text-xs font-mono">C.I.: {estudianteSel.ci}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setEstudianteSel(null)}
                      className="text-xs font-bold text-rose-600 hover:underline cursor-pointer"
                    >
                      Cambiar
                    </button>
                  </div>
                ) : (
                  <div className="relative">
                    <input
                      type="text"
                      value={busqEstudianteLic}
                      onChange={(e) => handleBuscarEstudiantesLic(e.target.value)}
                      placeholder="Escribí el nombre o C.I. del estudiante..."
                      className="w-full rounded-xl border border-slate-200 p-2.5 text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-orange-400"
                    />
                    {buscandoEstudiantes && (
                      <span className="absolute right-3 top-3 text-[10px] text-slate-400">Buscando...</span>
                    )}

                    {resultadosEstudiantes.length > 0 && (
                      <ul className="absolute z-50 left-0 right-0 top-full mt-1 bg-white border border-slate-200 rounded-xl shadow-lg max-h-48 overflow-y-auto divide-y divide-slate-100">
                        {resultadosEstudiantes.map((est) => (
                          <li
                            key={est.id}
                            onClick={() => {
                              setEstudianteSel(est);
                              setResultadosEstudiantes([]);
                            }}
                            className="p-2.5 hover:bg-orange-50 cursor-pointer flex items-center justify-between transition-colors"
                          >
                            <span className="font-bold text-slate-800">{est.nombre}</span>
                            <span className="text-slate-400 font-mono text-[11px]">C.I.: {est.ci}</span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                )}
              </div>

              {/* Rango de Fechas */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block font-bold text-slate-700">Fecha Inicio</label>
                  <input
                    type="date"
                    required
                    value={fechaInicioLic}
                    onChange={(e) => setFechaInicioLic(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 p-2 text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-orange-400"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-bold text-slate-700">Fecha Fin</label>
                  <input
                    type="date"
                    required
                    value={fechaFinLic}
                    onChange={(e) => setFechaFinLic(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 p-2 text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-orange-400"
                  />
                </div>
              </div>

              {/* Motivo */}
              <div>
                <label className="mb-1 block font-bold text-slate-700">
                  Motivo o Justificación <span className="text-red-500">*</span>
                </label>
                <textarea
                  required
                  rows={3}
                  value={motivoLic}
                  onChange={(e) => setMotivoLic(e.target.value)}
                  placeholder="Ej: Baja médica por reposo 48h, certificado médico presentado en secretaría..."
                  className="w-full rounded-xl border border-slate-200 p-2.5 text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-orange-400 resize-none"
                />
              </div>

              <div className="pt-3 flex justify-end gap-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setModalLicenciaAbierto(false)}
                  disabled={guardandoLicencia}
                  className="px-4 py-2 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-100 cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={guardandoLicencia}
                  className="flex items-center gap-1.5 px-5 py-2.5 rounded-xl text-xs font-black uppercase tracking-wider text-white shadow-md hover:brightness-110 cursor-pointer disabled:opacity-50"
                  style={{ background: PRIMARY }}
                >
                  {guardandoLicencia ? (
                    <>
                      <div className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-white border-t-transparent" />
                      <span>Guardando...</span>
                    </>
                  ) : (
                    <>
                      <CheckCircle2 size={15} />
                      <span>Registrar Permiso</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ═══════════════════════════════════════════════════════════════════════ */}
      {/* MODAL: INICIAR CONTROL DE AULA DIRECTA (DOCENTE AUSENTE / SUPERVISIÓN)  */}
      {/* ═══════════════════════════════════════════════════════════════════════ */}
      {modalAbrirAulaAbierto && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-black/60 backdrop-blur-xs overflow-y-auto"
          onClick={(e) => {
            if (e.target === e.currentTarget && !abriendoAula) setModalAbrirAulaAbierto(false);
          }}
        >
          <div className="w-full max-w-lg rounded-3xl bg-white shadow-2xl border border-slate-200 overflow-hidden flex flex-col animate-in fade-in zoom-in-95 duration-150">
            <div className="p-5 sm:p-6 bg-slate-900 text-white flex items-start justify-between gap-4">
              <div>
                <span className="rounded-md bg-amber-500/30 text-amber-300 px-2 py-0.5 text-[10px] font-black uppercase tracking-wider">
                  Supervisión In Situ
                </span>
                <h3 className="text-xl font-black text-white tracking-tight mt-1">
                  Iniciar Control de Aula Directa
                </h3>
                <p className="text-xs text-slate-400">
                  Seleccioná la carrera y la materia. Podés tomar lista directamente si el docente no asistió a su clase.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setModalAbrirAulaAbierto(false)}
                className="rounded-full p-2 text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            <div className="p-5 sm:p-6 space-y-4 text-xs">
              {/* 1. Selección de Período Académico */}
              <div>
                <label className="mb-1 block font-bold text-slate-700">
                  1. Período Académico <span className="text-red-500">*</span>
                </label>
                <select
                  value={periodoSelAbrir}
                  onChange={(e) => handleCambiarPeriodoAbrir(e.target.value ? Number(e.target.value) : "")}
                  className="w-full rounded-xl border border-slate-200 p-2.5 text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-orange-400 bg-white"
                >
                  <option value="">-- Todos los períodos --</option>
                  {periodos.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.modalidad_nombre ? `[${p.modalidad_nombre}] ` : ""}{p.nombre} {p.activo ? "(Vigente)" : ""}
                    </option>
                  ))}
                </select>
              </div>

              {/* 2. Selección de Carrera */}
              <div>
                <label className="mb-1 block font-bold text-slate-700">
                  2. Carrera <span className="text-red-500">*</span>
                </label>
                <select
                  value={carreraSelAbrir}
                  onChange={(e) => void handleCambiarCarreraAbrir(e.target.value ? Number(e.target.value) : "")}
                  className="w-full rounded-xl border border-slate-200 p-2.5 text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-orange-400 bg-white"
                >
                  <option value="">-- Selecciona una carrera --</option>
                  {(() => {
                    const pSel = periodoSelAbrir ? periodos.find((p) => p.id === Number(periodoSelAbrir)) : null;
                    const modId = pSel?.modalidad_academica_id;
                    const modNom = (pSel?.modalidad_nombre || "").toLowerCase().trim();
                    const filtradas = pSel
                      ? carreras.filter((c) => {
                        if (modId && c.modalidad_academica_id) return c.modalidad_academica_id === modId;
                        const cNom = (c.modalidad_nombre || "").toLowerCase().trim();
                        if (modNom && cNom) return cNom.includes(modNom) || modNom.includes(cNom);
                        return true;
                      })
                      : carreras;
                    return (filtradas.length > 0 ? filtradas : carreras).map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.nombre}
                      </option>
                    ));
                  })()}
                </select>
              </div>

              {/* 3. Selección de Turno */}
              <div>
                <label className="mb-1 block font-bold text-slate-700">
                  3. Turno
                </label>
                <select
                  value={turnoSelAbrir}
                  onChange={(e) => {
                    setTurnoSelAbrir(e.target.value);
                    setOfertaSelAbrir("");
                  }}
                  disabled={!carreraSelAbrir || turnosDisponiblesAbrir.length === 0}
                  className="w-full rounded-xl border border-slate-200 p-2.5 text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-orange-400 bg-white disabled:opacity-50"
                >
                  <option value="TODOS">-- Todos los turnos --</option>
                  {turnosDisponiblesAbrir.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </div>

              {/* 4. Selección de Semestre / Nivel */}
              <div>
                <label className="mb-1 block font-bold text-slate-700">
                  4. Semestre / Nivel
                </label>
                <select
                  value={semestreSelAbrir}
                  onChange={(e) => {
                    setSemestreSelAbrir(e.target.value);
                    setOfertaSelAbrir("");
                  }}
                  disabled={!carreraSelAbrir || semestresDisponiblesAbrir.length === 0}
                  className="w-full rounded-xl border border-slate-200 p-2.5 text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-orange-400 bg-white disabled:opacity-50"
                >
                  <option value="TODOS">-- Todos los semestres --</option>
                  {semestresDisponiblesAbrir.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>

              {/* 5. Selección de Oferta / Materia */}
              <div>
                <label className="mb-1 block font-bold text-slate-700">
                  5. Materia / Paralelo <span className="text-red-500">*</span>
                </label>
                {loadingOfertasAbrir ? (
                  <div className="p-2.5 rounded-xl border border-slate-200 bg-slate-50 text-slate-400">
                    Cargando materias activas de la carrera...
                  </div>
                ) : (
                  <select
                    value={ofertaSelAbrir}
                    onChange={(e) => setOfertaSelAbrir(e.target.value ? Number(e.target.value) : "")}
                    disabled={!carreraSelAbrir || ofertasFiltradasAbrir.length === 0}
                    className="w-full rounded-xl border border-slate-200 p-2.5 text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-orange-400 disabled:opacity-50 bg-white"
                  >
                    <option value="">
                      {!carreraSelAbrir
                        ? "-- Primero selecciona una carrera --"
                        : ofertasFiltradasAbrir.length === 0
                          ? "-- No hay materias en este filtro --"
                          : "-- Selecciona una materia --"}
                    </option>
                    {ofertasFiltradasAbrir.map((o) => (
                      <option key={o.id} value={o.id}>
                        {o.asignatura_nombre} (Grupo {o.grupo_codigo || o.grupo_nombre || "U"} · Turno {o.turno_nombre || "—"}) {o.docente_nombre ? `— Prof. ${o.docente_nombre}` : "— Sin docente asignado"}
                      </option>
                    ))}
                  </select>
                )}
              </div>

              {/* Toggle de Asistencia del Docente */}
              <div className="p-3.5 rounded-2xl border border-slate-200 bg-slate-50 space-y-2">
                <span className="block font-bold text-slate-700">Estado del Docente en Aula:</span>
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => setDocentePresenteAbrir(false)}
                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${!docentePresenteAbrir
                      ? "bg-rose-600 text-white shadow-xs"
                      : "bg-white text-slate-600 border border-slate-200 hover:bg-slate-100"
                      }`}
                  >
                    <UserX size={13} />
                    <span>Docente No Asistió (Falta)</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setDocentePresenteAbrir(true)}
                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${docentePresenteAbrir
                      ? "bg-emerald-600 text-white shadow-xs"
                      : "bg-white text-slate-600 border border-slate-200 hover:bg-slate-100"
                      }`}
                  >
                    <UserCheck size={13} />
                    <span>Docente Presente</span>
                  </button>
                </div>
                <p className="text-[11px] text-slate-400">
                  {!docentePresenteAbrir
                    ? "El sistema registrará que la asistencia fue tomada por la Asistente Académica debido a inasistencia docente."
                    : "El sistema marcará que el docente estuvo presente en el aula."}
                </p>
              </div>

              <div className="pt-3 flex justify-end gap-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setModalAbrirAulaAbierto(false)}
                  disabled={abriendoAula}
                  className="px-4 py-2 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-100 cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  onClick={handleIniciarAulaDirecta}
                  disabled={abriendoAula || !ofertaSelAbrir}
                  className="flex items-center gap-1.5 px-5 py-2.5 rounded-xl text-xs font-black uppercase tracking-wider text-white shadow-md hover:brightness-110 cursor-pointer disabled:opacity-50"
                  style={{ background: PRIMARY }}
                >
                  {abriendoAula ? (
                    <>
                      <div className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-white border-t-transparent" />
                      <span>Abriendo Aula...</span>
                    </>
                  ) : (
                    <>
                      <ClipboardCheck size={15} />
                      <span>Abrir y Tomar Asistencia</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modal Edición Auditoría Historial */}
      {editRow && (
        <EditModal
          row={editRow}
          estados={estados}
          onClose={() => setEditRow(null)}
          onSaved={() => load(page)}
        />
      )}
      {historialPlanilla && (
        <PlanillaControlAsistencia
          ofertaId={historialPlanilla.ofertaId}
          estudianteId={historialPlanilla.estudianteId}
          estudianteNombre={historialPlanilla.estudianteNombre}
          asignaturaNombre={historialPlanilla.asignaturaNombre}
          onClose={() => setHistorialPlanilla(null)}
        />
      )}
    </section>
  );
}
