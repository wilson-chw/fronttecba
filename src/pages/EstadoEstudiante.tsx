import { useState, useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import {
  ArrowLeft,
  CheckCircle2,
  FileText,
  GraduationCap,
  Search,
  Trash2,
  UploadCloud,
  UserMinus,
  UserCheck,
  AlertCircle,
  Clock,
  Loader2,
  Snowflake,
  ShieldAlert,
  UserX,
  History,
  Pencil,
  Calendar,
  RefreshCw,
  X,
  Save,
  PlusCircle,
} from "lucide-react";
import {
  crearLicencia,
  actualizarLicencia,
  fetchEstudiantes,
  fetchInscripcionesEstudiante,
  fetchRegistrosEstado,
  api,
  cambiarEstadoEstudiante,
  deleteBecaActiva,
  fetchBecaActiva,
  fetchTiposBeca,
  registrarAbandonoEstudiante,
  upsertBecaActiva,
  type RegistroEstadoEstudiante,
} from "../api/client";
import type { Estudiante, Matriculacion } from "../types/api";

export type NuevoEstadoTipo = "CONGELADO" | "ABANDONO" | "RETIRADO" | "INACTIVO" | "LICENCIA" | "EGRESADO";

export const ESTADOS_DISPONIBLES: {
  id: NuevoEstadoTipo;
  dbId: number;
  label: string;
  sublabel: string;
  color: string;
  borderColor: string;
  bgColor: string;
  textColor: string;
  icon: React.ElementType;
}[] = [
  {
    id: "CONGELADO",
    dbId: 14,
    label: "Congela (Congelado)",
    sublabel: "Pausa temporal de semestre o carrera",
    color: "#0284c7",
    borderColor: "#38bdf8",
    bgColor: "#f0f9ff",
    textColor: "#0369a1",
    icon: Snowflake,
  },
  {
    id: "ABANDONO",
    dbId: 4,
    label: "Abandono Institucional",
    sublabel: "Deserción o retiro no formalizado",
    color: "#e11d48",
    borderColor: "#fb7185",
    bgColor: "#fff1f2",
    textColor: "#be123c",
    icon: UserMinus,
  },
  {
    id: "RETIRADO",
    dbId: 5, // SUSPENDIDO / RETIRADO
    label: "Retirado",
    sublabel: "Retiro voluntario formal con carta",
    color: "#d97706",
    borderColor: "#fbbf24",
    bgColor: "#fffbeb",
    textColor: "#b45309",
    icon: UserX,
  },
  {
    id: "INACTIVO",
    dbId: 2,
    label: "Inactivo (Faltas)",
    sublabel: "Inasistencias prolongadas o mora",
    color: "#64748b",
    borderColor: "#cbd5e1",
    bgColor: "#f8fafc",
    textColor: "#334155",
    icon: ShieldAlert,
  },
  {
    id: "LICENCIA",
    dbId: 7,
    label: "Licencia Temporal",
    sublabel: "Permiso aprobado por secretaría/dirección",
    color: "#8b5cf6",
    borderColor: "#c4b5fd",
    bgColor: "#f5f3ff",
    textColor: "#6d28d9",
    icon: Clock,
  },
  {
    id: "EGRESADO",
    dbId: 3,
    label: "Egresado (Titulado)",
    sublabel: "Finalizó sus estudios en la institución",
    color: "#0d9488",
    borderColor: "#5eead4",
    bgColor: "#f0fdfa",
    textColor: "#0f766e",
    icon: GraduationCap,
  },
];

const CAUSAS_ESTADO = [
  "trabajo",
  "familiar",
  "viaje",
  "salud",
  "sin motivo",
  "carta de licencia",
  "económico",
  "tiempo",
  "otra carrera",
  "otros motivos",
  "nivelación",
  "No hizo toma de materia",
  "Reprobado",
  "congelamiento voluntario",
  "finalización de estudios",
  "egreso",
];

const MAPA_MOTIVOS_BD: Record<string, number> = {
  económico: 1,
  trabajo: 2,
  salud: 3,
  familiar: 4,
  reprobado: 5,
  "otra carrera": 6,
  viaje: 7,
  "sin motivo": 8,
  "otros motivos": 8,
  "carta de licencia": 8,
  tiempo: 8,
  nivelación: 5,
  "no hizo toma de materia": 8,
  "congelamiento voluntario": 8,
};

function fmtFecha(value?: string | null) {
  if (!value) return "—";
  const [y, m, d] = value.slice(0, 10).split("-");
  return y && m && d ? `${d}/${m}/${y}` : value;
}

function fmtFechaHora(value?: string | null) {
  if (!value) return "—";
  const dt = new Date(value);
  if (Number.isNaN(dt.getTime())) return fmtFecha(value);
  return dt.toLocaleString("es-BO", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function EstadoEstudiantePage() {
  const navigate = useNavigate();

  // 1. Búsqueda y Estudiante Seleccionado
  const [searchTerm, setSearchTerm] = useState("");
  const [buscando, setBuscando] = useState(false);
  const [sugerencias, setSugerencias] = useState<Estudiante[]>([]);
  const [mostrarDropdown, setMostrarDropdown] = useState(false);
  const [estudianteSeleccionado, setEstudianteSeleccionado] = useState<Estudiante | null>(null);
  const [matriculaActual, setMatriculaActual] = useState<Matriculacion | null>(null);
  const [cargandoDetalle, setCargandoDetalle] = useState(false);
  const [modalGestionar, setModalGestionar] = useState(false);
  const [paginaRegistros, setPaginaRegistros] = useState(1);

  // Condición de Beca (Regular <-> Becado) independiente del estado académico
  const [tiposBeca, setTiposBeca] = useState<{ id: number; nombre: string; porcentaje_descuento?: number }[]>([]);
  const [condicionBeca, setCondicionBeca] = useState<"REGULAR" | "BECADO">("REGULAR");
  const [tipoBecaId, setTipoBecaId] = useState<number | "">("");
  const [porcentajeBeca, setPorcentajeBeca] = useState<number>(50);
  const [archivoBeca, setArchivoBeca] = useState<File | null>(null);
  const [guardandoBeca, setGuardandoBeca] = useState(false);
  const [msgBeca, setMsgBeca] = useState<string | null>(null);
  const [modalEstadoAbierto, setModalEstadoAbierto] = useState(false);
  const [modalBecaAbierto, setModalBecaAbierto] = useState(false);

  // Registros recientes e historial de licencias
  const [registros, setRegistros] = useState<RegistroEstadoEstudiante[]>([]);
  const [cargandoRegistros, setCargandoRegistros] = useState(false);
  const [errorRegistros, setErrorRegistros] = useState<string | null>(null);
  const [modalLicencia, setModalLicencia] = useState<RegistroEstadoEstudiante | null>(null);
  const [licFechaInicio, setLicFechaInicio] = useState("");
  const [licFechaFin, setLicFechaFin] = useState("");
  const [licMotivo, setLicMotivo] = useState("");
  const [guardandoLicencia, setGuardandoLicencia] = useState(false);
  const [errorLicencia, setErrorLicencia] = useState<string | null>(null);

  useEffect(() => {
    fetchTiposBeca().then((t) => setTiposBeca(t as any)).catch(() => {});
  }, []);

  useEffect(() => {
    if (!estudianteSeleccionado) return;
    setMsgBeca(null);
    fetchBecaActiva(estudianteSeleccionado.id)
      .then((res: any) => {
        if (res) {
          setCondicionBeca("BECADO");
          setTipoBecaId(res.tipo_beca_id || "");
          setPorcentajeBeca(Number(res.porcentaje_real || res.porcentaje_descuento || 50));
        } else {
          setCondicionBeca("REGULAR");
          setTipoBecaId("");
          setPorcentajeBeca(50);
        }
      })
      .catch(() => setCondicionBeca("REGULAR"));
  }, [estudianteSeleccionado]);

  const handleGuardarCondicionBeca = async () => {
    if (!estudianteSeleccionado) return;
    setGuardandoBeca(true);
    setMsgBeca(null);
    try {
      if (condicionBeca === "REGULAR") {
        await deleteBecaActiva(estudianteSeleccionado.id);
        setMsgBeca("Condición actualizada a REGULAR (beca desactivada).");
      } else {
        if (!tipoBecaId) {
          setMsgBeca("Selecciona el tipo de beca.");
          setGuardandoBeca(false);
          return;
        }
        await upsertBecaActiva(estudianteSeleccionado.id, Number(tipoBecaId), porcentajeBeca);
        if (archivoBeca) {
          const fd = new FormData();
          fd.append("file", archivoBeca);
          await api.post(`/estudiantes/${estudianteSeleccionado.id}/beca-activa/documento`, fd);
        }
        setMsgBeca(`Condición actualizada a BECADO (${porcentajeBeca}% de cobertura).`);
      }
    } catch {
      setMsgBeca("No se pudo actualizar la condición de beca.");
    } finally {
      setGuardandoBeca(false);
    }
  };

  // 2. Nuevo estado (por defecto CONGELADO como solicitado)
  const [nuevoEstado, setNuevoEstado] = useState<NuevoEstadoTipo>("CONGELADO");

  // 3. Fecha de aplicación
  const [fechaEstado, setFechaEstado] = useState(() => {
    return new Date().toISOString().split("T")[0];
  });
  const [fechaInicioLicencia, setFechaInicioLicencia] = useState(() => {
    return new Date().toISOString().split("T")[0];
  });
  const [fechaFinLicencia, setFechaFinLicencia] = useState(() => {
    return new Date().toISOString().split("T")[0];
  });

  // 4. Causa y Observaciones
  const [causa, setCausa] = useState("");
  const [observacion, setObservacion] = useState("");

  // 5. Archivo / Carta física firmada
  const [archivo, setArchivo] = useState<File | null>(null);
  const [archivoPreview, setArchivoPreview] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // 6. Estado de envío
  const [guardando, setGuardando] = useState(false);
  const [showExitoModal, setShowExitoModal] = useState(false);
  const [errorValidacion, setErrorValidacion] = useState<string | null>(null);
  const [resultadoMsg, setResultadoMsg] = useState<string>("");

  // Búsqueda en tiempo real (debounce 300ms)
  useEffect(() => {
    if (!searchTerm.trim() || estudianteSeleccionado) {
      setSugerencias([]);
      setMostrarDropdown(false);
      return;
    }

    const timer = setTimeout(async () => {
      setBuscando(true);
      try {
        const resp = await fetchEstudiantes({
          page: 1,
          pageSize: 8,
          search: searchTerm.trim(),
        });
        setSugerencias(resp.items || []);
        setMostrarDropdown(true);
      } catch (err) {
        console.error("Error al buscar estudiantes:", err);
      } finally {
        setBuscando(false);
      }
    }, 300);

    return () => clearTimeout(timer);
  }, [searchTerm, estudianteSeleccionado]);

  // Al seleccionar un estudiante, cargar su última matrícula/inscripción
  const handleSelectEstudiante = async (est: Estudiante) => {
    setEstudianteSeleccionado(est);
    setSearchTerm(
      est.cedula_identidad
        ? `${est.cedula_identidad} ${est.emision_ci || ""}`.trim()
        : est.nombre_completo
    );
    setMostrarDropdown(false);
    setErrorValidacion(null);

    setCargandoDetalle(true);
    try {
      const matriculas = await fetchInscripcionesEstudiante(est.id);
      if (matriculas && matriculas.length > 0) {
        setMatriculaActual(matriculas[0]);
      } else {
        setMatriculaActual(null);
      }
    } catch {
      setMatriculaActual(null);
    } finally {
      setCargandoDetalle(false);
    }
  };

  const cargarRegistros = async (eid?: number | null) => {
    setCargandoRegistros(true);
    setErrorRegistros(null);
    try {
      const data = await fetchRegistrosEstado({ estudiante_id: eid ?? null, limit: 30 });
      setRegistros(data);
    } catch (err) {
      console.error("Error al cargar registros de estado:", err);
      setErrorRegistros("No se pudieron cargar los registros recientes.");
    } finally {
      setCargandoRegistros(false);
    }
  };

  useEffect(() => {
    void cargarRegistros(estudianteSeleccionado?.id ?? null);
  }, [estudianteSeleccionado?.id]);

  const abrirEdicionLicencia = (registro: RegistroEstadoEstudiante) => {
    const hoy = new Date().toISOString().split("T")[0];
    const enUnaSemana = new Date(Date.now() + 7 * 86400000).toISOString().split("T")[0];
    setModalLicencia(registro);
    setLicFechaInicio(registro.fecha_inicio || hoy);
    setLicFechaFin(registro.fecha_fin || enUnaSemana);
    setLicMotivo(registro.motivo || "");
    setErrorLicencia(null);
  };

  const guardarEdicionLicencia = async () => {
    if (!modalLicencia) return;
    if (!licFechaInicio || !licFechaFin) {
      setErrorLicencia("Debe indicar fecha de inicio y fecha de fin.");
      return;
    }
    if (licFechaFin < licFechaInicio) {
      setErrorLicencia("La fecha de fin no puede ser anterior a la fecha de inicio.");
      return;
    }
    if (licFechaFin < new Date().toISOString().slice(0, 10)) {
      setErrorLicencia("La fecha de fin no puede ser anterior a hoy.");
      return;
    }
    setGuardandoLicencia(true);
    setErrorLicencia(null);
    try {
      if (modalLicencia.licencia_id) {
        await actualizarLicencia(modalLicencia.licencia_id, {
          fecha_inicio: licFechaInicio,
          fecha_fin: licFechaFin,
          motivo: licMotivo.trim() || null,
        });
      } else {
        await crearLicencia({
          estudiante_id: modalLicencia.estudiante_id,
          fecha_inicio: licFechaInicio,
          fecha_fin: licFechaFin,
          motivo: licMotivo.trim() || "Licencia temporal",
          actualizar_estado: true,
        });
      }
      setModalLicencia(null);
      await cargarRegistros(estudianteSeleccionado?.id ?? null);
    } catch (err: any) {
      setErrorLicencia(
        err?.response?.data?.detail || "No se pudo guardar la licencia temporal.",
      );
    } finally {
      setGuardandoLicencia(false);
    }
  };

  const handleLimpiarEstudiante = () => {
    setEstudianteSeleccionado(null);
    setMatriculaActual(null);
    setSearchTerm("");
    setSugerencias([]);
    setMostrarDropdown(false);
  };

  // Manejo de archivo / carta
  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setArchivo(file);
    if (file.type.startsWith("image/")) {
      const reader = new FileReader();
      reader.onload = (event) => {
        setArchivoPreview(event.target?.result as string);
      };
      reader.readAsDataURL(file);
    } else {
      setArchivoPreview(null);
    }
  };

  const handleRemoveFile = () => {
    setArchivo(null);
    setArchivoPreview(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  // Guardar en la Base de Datos
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!estudianteSeleccionado) {
      setErrorValidacion("Por favor busca y selecciona un estudiante por Cédula de Identidad o Nombre.");
      return;
    }
    if (!causa) {
      setErrorValidacion("Debe seleccionar una causa o motivo del cambio de estado.");
      return;
    }

    const estadoConfig = ESTADOS_DISPONIBLES.find((e) => e.id === nuevoEstado);
    if (!estadoConfig) {
      setErrorValidacion("Estado no válido.");
      return;
    }
    if (nuevoEstado === "LICENCIA") {
      if (!fechaInicioLicencia || !fechaFinLicencia) {
        setErrorValidacion("Debe registrar la fecha de inicio y la fecha de fin de la licencia.");
        return;
      }
      if (fechaFinLicencia < fechaInicioLicencia) {
        setErrorValidacion("La fecha de fin no puede ser anterior a la fecha de inicio.");
        return;
      }
    }

    setGuardando(true);
    setErrorValidacion(null);

    try {
      if (nuevoEstado === "LICENCIA") {
        // La licencia y el estado LICENCIA se guardan en una sola operación atómica.
        await crearLicencia({
          estudiante_id: estudianteSeleccionado.id,
          fecha_inicio: fechaInicioLicencia,
          fecha_fin: fechaFinLicencia,
          motivo: observacion.trim() ? `${causa}: ${observacion.trim()}` : causa,
          estado_anterior_id: estudianteSeleccionado.estado_estudiante_id,
          actualizar_estado: true,
        });
      } else {
        // 1. Actualizar el estado del estudiante en la base de datos
        await cambiarEstadoEstudiante(estudianteSeleccionado.id, estadoConfig.dbId, {
          causa,
          observacion: observacion.trim() || null,
        });

        // 2. Si el nuevo estado es ABANDONO, registrar en abandonos_estudiantes institucional
        if (nuevoEstado === "ABANDONO") {
          const motivoId = MAPA_MOTIVOS_BD[causa.toLowerCase()] || 8;
          try {
            await registrarAbandonoEstudiante({
              estudiante_id: estudianteSeleccionado.id,
              motivo_abandono_id: motivoId,
              fecha_abandono: fechaEstado,
              observacion: observacion ? `[Estado: ABANDONO] ${observacion}` : `[Estado: ABANDONO] Causa: ${causa}`,
              tipo_abandono: "INSTITUCIONAL",
            });
          } catch (errAb) {
            console.warn("Nota: el abandono institucional ya estaba registrado o se aplicó directamente:", errAb);
          }
        }
      }

      setResultadoMsg(`El estudiante ${estudianteSeleccionado.nombre_completo} fue actualizado a estado '${estadoConfig.label}' exitosamente.`);
      setModalEstadoAbierto(false);
      setShowExitoModal(true);
      void cargarRegistros(estudianteSeleccionado.id);
    } catch (err: any) {
      console.error("Error al actualizar estado:", err);
      setErrorValidacion(err?.response?.data?.detail || "No se pudo actualizar el estado del estudiante en el servidor.");
    } finally {
      setGuardando(false);
    }
  };

  const handleReiniciarFormulario = () => {
    setShowExitoModal(false);
    handleLimpiarEstudiante();
    setCausa("");
    setObservacion("");
    handleRemoveFile();
    setNuevoEstado("CONGELADO");
  };

  const estadoSeleccionadoConfig = ESTADOS_DISPONIBLES.find((e) => e.id === nuevoEstado)!;

  return (
    <div className="min-h-screen bg-slate-50/50 py-8 px-4 sm:px-6 lg:px-8">
      <div className="max-w-6xl mx-auto space-y-4">
        <div className="text-center mb-2">
          <p className="text-sm font-semibold tracking-wide text-slate-500 uppercase">
            TECNOLÓGICO BOLIVIANO ALEMÁN · ADMINISTRACIÓN
          </p>
          <div className="h-0.5 w-full bg-gradient-to-r from-transparent via-amber-400 to-transparent mt-2" />
        </div>

        <div className="flex items-center justify-between">
          <button
            type="button"
            onClick={() => navigate(-1)}
            className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full border border-slate-300 bg-white text-xs font-semibold text-slate-700 shadow-sm hover:bg-slate-100 hover:text-slate-900 transition-colors"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Volver
          </button>
          <div className="flex items-center gap-2 text-xs font-semibold text-slate-500">
            <UserCheck className="h-4 w-4 text-sky-600" />
            Estado de Estudiante
          </div>
        </div>

        <section className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 px-5 py-4">
            <div className="flex items-start gap-2.5">
              <div className="rounded-xl bg-violet-50 p-2 text-violet-700 border border-violet-100">
                <History className="h-5 w-5" />
              </div>
              <div>
                <h2 className="text-sm font-black text-slate-900">
                  Registros recientes de estado y licencias
                </h2>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  {estudianteSeleccionado
                    ? `Mostrando registros de ${estudianteSeleccionado.nombre_completo}. Limpiá la búsqueda para ver todos.`
                    : "Últimos cambios de estado académico y licencias temporales registradas."}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setModalGestionar(true)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#dc661f] px-3.5 py-2 text-xs font-bold text-white shadow-xs hover:opacity-90"
              >
                + Gestionar Estudiante
              </button>
              <button
                type="button"
                onClick={() => void cargarRegistros(estudianteSeleccionado?.id ?? null)}
              disabled={cargandoRegistros}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-[11px] font-bold text-slate-600 hover:bg-slate-50 disabled:opacity-50"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${cargandoRegistros ? "animate-spin" : ""}`} />
              Actualizar
            </button>
            </div>
          </div>

          <div className="p-4">
            {errorRegistros && (
              <div className="mb-3 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700">
                {errorRegistros}
              </div>
            )}
            {cargandoRegistros && registros.length === 0 ? (
              <div className="py-8 text-center text-xs text-slate-400">
                <Loader2 className="h-5 w-5 animate-spin mx-auto mb-2 text-violet-500" />
                Cargando registros...
              </div>
            ) : registros.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50 px-4 py-8 text-center text-xs text-slate-400">
                No hay registros recientes para mostrar.
              </div>
            ) : (
              <div className="overflow-x-auto rounded-xl border border-slate-200">
                <table className="w-full min-w-[820px] text-left text-xs">
                  <thead className="border-b border-slate-200 bg-slate-50 text-[10px] font-black uppercase tracking-wider text-slate-500">
                    <tr>
                      <th className="px-3 py-2.5">Fecha</th>
                      <th className="px-3 py-2.5">Estudiante</th>
                      <th className="px-3 py-2.5">Registro</th>
                      <th className="px-3 py-2.5">Detalle</th>
                      <th className="px-3 py-2.5">Registrado por</th>
                      <th className="px-3 py-2.5 text-center">Acción</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {registros.slice((paginaRegistros - 1) * 10, paginaRegistros * 10).map((r) => {
                      const esCambio = r.tipo === "CAMBIO_ESTADO";
                      const sinFechas = r.tipo === "LICENCIA_SIN_FECHAS";
                      const estadoLic = r.estado_licencia || "";
                      return (
                        <tr key={r.id} className="align-top hover:bg-slate-50/70">
                          <td className="px-3 py-2.5 whitespace-nowrap text-[10px] text-slate-500 font-mono">
                            {fmtFechaHora(r.fecha)}
                          </td>
                          <td className="px-3 py-2.5">
                            <p className="font-bold text-slate-900">{r.estudiante_nombre}</p>
                            <p className="text-[10px] text-slate-400 font-mono">
                              CI: {r.cedula_identidad || "—"}
                              {r.codigo_estudiante ? ` · ${r.codigo_estudiante}` : ""}
                            </p>
                          </td>
                          <td className="px-3 py-2.5">
                            {esCambio ? (
                              <span className="inline-flex rounded-full border border-sky-200 bg-sky-50 px-2 py-0.5 text-[9px] font-black uppercase text-sky-700">
                                Cambio de estado
                              </span>
                            ) : sinFechas ? (
                              <span className="inline-flex rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-[9px] font-black uppercase text-amber-700">
                                Licencia sin fechas
                              </span>
                            ) : (
                              <span className="inline-flex rounded-full border border-violet-200 bg-violet-50 px-2 py-0.5 text-[9px] font-black uppercase text-violet-700">
                                Licencia temporal
                              </span>
                            )}
                          </td>
                          <td className="px-3 py-2.5 max-w-[330px]">
                            {esCambio ? (
                              <div className="space-y-0.5">
                                <p className="font-bold text-slate-800">
                                  {r.estado_anterior_nombre || "—"} → {r.estado_nuevo_nombre || "—"}
                                </p>
                                {r.causa && <p className="text-[10px] text-slate-500">Causa: {r.causa}</p>}
                                {r.observacion && (
                                  <p className="text-[10px] text-slate-500 line-clamp-2" title={r.observacion}>
                                    {r.observacion}
                                  </p>
                                )}
                                {r.estado_actual_nombre && (
                                  <p className="text-[10px] text-slate-400">
                                    Estado actual: <b>{r.estado_actual_nombre}</b>
                                  </p>
                                )}
                              </div>
                            ) : sinFechas ? (
                              <div className="space-y-0.5">
                                <p className="font-semibold text-amber-700">Licencia sin fechas registradas.</p>
                                <p className="text-[10px] text-slate-500">
                                  Agregá la fecha de inicio y fin para que el estudiante pueda retornar automáticamente.
                                </p>
                              </div>
                            ) : (
                              <div className="space-y-0.5">
                                <p className="font-bold text-slate-800">
                                  {fmtFecha(r.fecha_inicio)} al {fmtFecha(r.fecha_fin)}
                                </p>
                                <p className="font-black text-violet-700">Retorna: {fmtFecha(r.retorno)}</p>
                                {r.motivo && (
                                  <p className="text-[10px] text-slate-500 line-clamp-2" title={r.motivo}>
                                    {r.motivo}
                                  </p>
                                )}
                                <p className="text-[10px] text-slate-400">
                                  Estado:{" "}
                                  <b className={
                                    estadoLic === "VIGENTE"
                                      ? "text-emerald-700"
                                      : estadoLic === "PROGRAMADA"
                                        ? "text-sky-700"
                                        : "text-slate-500"
                                  }>
                                    {estadoLic === "VIGENTE"
                                      ? "Vigente"
                                      : estadoLic === "PROGRAMADA"
                                        ? "Programada"
                                        : r.activo === false
                                          ? "Finalizada"
                                          : estadoLic || "—"}
                                  </b>
                                </p>
                              </div>
                            )}
                          </td>
                          <td className="px-3 py-2.5 text-[10px] text-slate-500">
                            {r.usuario_nombre || "—"}
                          </td>
                          <td className="px-3 py-2.5 text-center whitespace-nowrap">
                            {!esCambio && r.es_editable ? (
                              <button
                                type="button"
                                onClick={() => abrirEdicionLicencia(r)}
                                className="inline-flex items-center gap-1 rounded-lg border border-violet-200 bg-violet-50 px-2.5 py-1 text-[10px] font-bold text-violet-700 hover:bg-violet-100 transition-colors"
                              >
                                {sinFechas || !r.licencia_id ? <PlusCircle className="h-3 w-3" /> : <Pencil className="h-3 w-3" />}
                                {sinFechas || !r.licencia_id ? "Agregar fechas" : "Editar fechas"}
                              </button>
                            ) : (
                              <span className="text-slate-300">—</span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </section>

        {modalGestionar && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 overflow-y-auto">
            <div className="relative w-full max-w-3xl my-8">
              <button
                type="button"
                onClick={() => setModalGestionar(false)}
                className="absolute right-4 top-4 z-10 rounded-lg bg-slate-100 p-1.5 text-slate-500 hover:bg-slate-200 hover:text-slate-800"
                title="Cerrar"
              >
                <X className="h-4 w-4" />
              </button>
              <section className="bg-white rounded-2xl border border-slate-200/90 shadow-xl overflow-visible p-6 sm:p-8">
          <div className="flex items-center justify-center gap-2.5 pb-6 border-b border-slate-100 mb-6">
            <div className="p-2.5 rounded-xl bg-sky-50 text-sky-700 border border-sky-100">
              <UserCheck className="h-6 w-6 stroke-[2.2]" />
            </div>
            <div>
              <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">Gestionar Estudiante</h1>
              <p className="text-xs text-slate-500">
                Buscá un estudiante y elegí si querés cambiar su estado académico o su condición de beca.
              </p>
            </div>
          </div>

          <div className="relative">
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-2">
              Buscar Estudiante (Cédula de Identidad o Nombre)
            </label>
            <div className="relative">
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => {
                  setSearchTerm(e.target.value);
                  if (estudianteSeleccionado) setEstudianteSeleccionado(null);
                }}
                onFocus={() => {
                  if (sugerencias.length > 0 && !estudianteSeleccionado) setMostrarDropdown(true);
                }}
                placeholder="Ingrese el C.I. o apellidos y nombres..."
                className="w-full rounded-xl border border-slate-300 bg-white pl-10 pr-10 py-2.5 text-sm text-slate-800 placeholder-slate-400 shadow-sm focus:border-sky-500 focus:outline-none focus:ring-2 focus:ring-sky-500/20"
              />
              <Search className="absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
              {buscando && <Loader2 className="absolute right-3.5 top-3 h-4 w-4 text-sky-600 animate-spin" />}
              {estudianteSeleccionado && (
                <button type="button" onClick={handleLimpiarEstudiante} className="absolute right-3 top-2.5 p-1 text-slate-400 hover:text-slate-600">
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>

            {mostrarDropdown && sugerencias.length > 0 && (
              <div className="absolute z-30 mt-1 w-full rounded-xl border border-slate-200 bg-white py-1 shadow-xl max-h-60 overflow-auto">
                {sugerencias.map((est) => (
                  <div
                    key={est.id}
                    onClick={() => void handleSelectEstudiante(est)}
                    className="px-4 py-2.5 hover:bg-sky-50 cursor-pointer border-b border-slate-100 last:border-b-0"
                  >
                    <div className="text-sm font-semibold text-slate-800">{est.nombre_completo}</div>
                    <div className="text-xs text-slate-500 flex flex-wrap gap-3 mt-0.5">
                      <span><strong>CI:</strong> {est.cedula_identidad} {est.emision_ci || ""}</span>
                      {est.codigo_estudiante && <span><strong>Cod:</strong> {est.codigo_estudiante}</span>}
                      {est.carrera_nombre && <span className="text-sky-700 font-medium">{est.carrera_nombre}</span>}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {estudianteSeleccionado && (
            <div className="mt-4 p-4 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-600 space-y-1.5">
              <div className="font-bold text-slate-900 text-sm flex flex-wrap items-center justify-between gap-2">
                <span>{estudianteSeleccionado.nombre_completo}</span>
                <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-violet-100 text-violet-800 border border-violet-200">
                  Estado actual: {estudianteSeleccionado.estado_estudiante_nombre || "Inscripto"}
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-1 pt-1">
                <div>
                  <span className="text-slate-500 font-medium">Carrera:</span>{" "}
                  <span className="font-semibold text-slate-800">
                    {matriculaActual?.carrera_nombre || estudianteSeleccionado.carrera_nombre || "No asignada"}
                  </span>
                </div>
                <div>
                  <span className="text-slate-500 font-medium">Curso / Nivel:</span>{" "}
                  <span className="font-bold text-sky-700">
                    {cargandoDetalle ? "Cargando..." : (matriculaActual?.nivel_texto || "1er Semestre")}
                  </span>
                </div>
                {matriculaActual?.periodo && (
                  <div>
                    <span className="text-slate-500 font-medium">Gestión / Período:</span>{" "}
                    <span className="font-medium text-slate-700">{matriculaActual.periodo}</span>
                  </div>
                )}
                {estudianteSeleccionado.codigo_estudiante && (
                  <div>
                    <span className="text-slate-500 font-medium">Código:</span>{" "}
                    <span className="font-mono text-slate-700">{estudianteSeleccionado.codigo_estudiante}</span>
                  </div>
                )}
              </div>
            </div>
          )}

          {estudianteSeleccionado ? (
            <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => {
                  setErrorValidacion(null);
                  setModalEstadoAbierto(true);
                }}
                className="group rounded-2xl border border-sky-200 bg-sky-50/60 p-4 text-left hover:border-sky-400 hover:bg-sky-50 transition-all"
              >
                <div className="flex items-start gap-3">
                  <div className="rounded-xl bg-sky-100 p-2.5 text-sky-700">
                    <ShieldAlert className="h-5 w-5" />
                  </div>
                  <div>
                    <p className="text-sm font-black text-slate-900">Cambiar Estado Académico</p>
                    <p className="text-[11px] text-slate-500 mt-0.5">Abandono, congelado, retiro, inactivo o licencia temporal.</p>
                    <p className="mt-2 text-[10px] font-bold text-sky-700">Abrir ventana →</p>
                  </div>
                </div>
              </button>

              <button
                type="button"
                onClick={() => {
                  setMsgBeca(null);
                  setModalBecaAbierto(true);
                }}
                className="group rounded-2xl border border-amber-200 bg-amber-50/60 p-4 text-left hover:border-amber-400 hover:bg-amber-50 transition-all"
              >
                <div className="flex items-start gap-3">
                  <div className="rounded-xl bg-amber-100 p-2.5 text-amber-700">
                    <CheckCircle2 className="h-5 w-5" />
                  </div>
                  <div>
                    <p className="text-sm font-black text-slate-900">Condición de Beca</p>
                    <p className="text-[11px] text-slate-500 mt-0.5">Cambiar entre Regular y Becado y registrar la cobertura.</p>
                    <p className="mt-2 text-[10px] font-bold text-amber-700">Abrir ventana →</p>
                  </div>
                </div>
              </button>
            </div>
          ) : (
            <div className="mt-5 rounded-xl border border-dashed border-slate-200 bg-slate-50 px-4 py-4 text-center text-xs text-slate-400">
              Seleccioná un estudiante para habilitar el cambio de estado académico o de beca.
            </div>
          )}
        </section>
            </div>
          </div>
        )}
      </div>

      {modalEstadoAbierto && estudianteSeleccionado && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-sm" onClick={() => setModalEstadoAbierto(false)}>
          <div className="w-full max-w-3xl max-h-[92vh] overflow-y-auto rounded-2xl bg-white shadow-2xl border border-slate-200" onClick={(e) => e.stopPropagation()}>
            <div className="sticky top-0 z-10 flex items-start justify-between gap-3 border-b border-slate-100 bg-white px-5 py-4">
              <div>
                <h3 className="text-base font-black text-slate-900">Cambiar Estado Académico</h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  {estudianteSeleccionado.nombre_completo} · CI {estudianteSeleccionado.cedula_identidad || "—"}
                </p>
              </div>
              <button type="button" onClick={() => setModalEstadoAbierto(false)} className="rounded-xl p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700">
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-5 p-5">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-2">Nuevo Estado en el Sistema</label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {ESTADOS_DISPONIBLES.map((item) => {
                    const sel = nuevoEstado === item.id;
                    const Icon = item.icon;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => setNuevoEstado(item.id)}
                        style={{
                          borderColor: sel ? item.color : "#e2e8f0",
                          backgroundColor: sel ? item.bgColor : "#fff",
                          boxShadow: sel ? `0 0 0 2px ${item.borderColor}` : "none",
                        }}
                        className="p-3 text-left rounded-xl border transition-all flex items-start gap-2.5 hover:bg-slate-50"
                      >
                        <div style={{ backgroundColor: sel ? item.color : "#f1f5f9", color: sel ? "#fff" : item.color }} className="p-2 rounded-lg shrink-0 mt-0.5">
                          <Icon className="h-4 w-4" />
                        </div>
                        <div className="min-w-0">
                          <div style={{ color: sel ? item.textColor : "#1e293b" }} className="text-xs font-black truncate">{item.label}</div>
                          <div className="text-[10px] text-slate-500 leading-snug mt-0.5">{item.sublabel}</div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-2">Fecha del Cambio de Estado</label>
                <input type="date" value={fechaEstado} onChange={(e) => setFechaEstado(e.target.value)} className="w-full rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm text-slate-800 shadow-sm focus:border-sky-500 focus:outline-none" />
              </div>

              {nuevoEstado === "LICENCIA" && (
                <div className="rounded-xl border border-violet-200 bg-violet-50/60 p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-black uppercase tracking-wider text-violet-800">Vigencia de la Licencia Temporal</span>
                    <span className="text-[11px] font-semibold text-violet-600">Permiso aprobado por secretaría/dirección</span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] font-bold uppercase tracking-wider text-violet-700 mb-1">Fecha de Inicio</label>
                      <input type="date" value={fechaInicioLicencia} onChange={(e) => setFechaInicioLicencia(e.target.value)} className="w-full rounded-xl border border-violet-300 bg-white px-3.5 py-2 text-sm text-slate-800 shadow-sm focus:border-violet-500 focus:outline-none" />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold uppercase tracking-wider text-violet-700 mb-1">Fecha de Finalización</label>
                      <input type="date" value={fechaFinLicencia} min={fechaInicioLicencia} onChange={(e) => setFechaFinLicencia(e.target.value)} className="w-full rounded-xl border border-violet-300 bg-white px-3.5 py-2 text-sm text-slate-800 shadow-sm focus:border-violet-500 focus:outline-none" />
                    </div>
                  </div>
                  <p className="text-[10px] text-violet-600 font-semibold">El estudiante retorna automáticamente el día siguiente a la fecha de finalización.</p>
                </div>
              )}

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-2">Causa o Motivo</label>
                <select value={causa} onChange={(e) => setCausa(e.target.value)} className="w-full rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm text-slate-800 shadow-sm focus:border-sky-500 focus:outline-none">
                  <option value="">-- Seleccione una causa --</option>
                  {CAUSAS_ESTADO.map((c) => (
                    <option key={c} value={c}>{c.charAt(0).toUpperCase() + c.slice(1)}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-2">Observación institucional</label>
                <textarea rows={3} value={observacion} onChange={(e) => setObservacion(e.target.value)} placeholder="Añada detalles adicionales sobre la solicitud o resolución aquí..." className="w-full rounded-xl border border-slate-300 bg-white p-3 text-sm text-slate-800 placeholder-slate-400 shadow-sm focus:border-sky-500 focus:outline-none" />
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">Carta Física Firmada / Justificante</label>
                <p className="text-[11px] text-slate-500 mb-2">Sube la fotografía o escaneo de la carta firmada para respaldo administrativo.</p>
                <input ref={fileInputRef} type="file" accept="image/*,application/pdf" onChange={handleFileChange} className="hidden" />
                {!archivo ? (
                  <div onClick={() => fileInputRef.current?.click()} className="border-2 border-dashed border-slate-300 rounded-2xl p-4 text-center cursor-pointer hover:border-sky-500 hover:bg-sky-50/40 transition-all flex flex-col items-center justify-center gap-1.5">
                    <div className="p-2 rounded-full bg-slate-100 text-slate-600"><UploadCloud className="h-5 w-5" /></div>
                    <span className="text-xs font-bold text-sky-700">Haga clic para subir la carta firmada</span>
                    <p className="text-[10px] text-slate-400">PNG, JPG o PDF (máx. 10 MB)</p>
                  </div>
                ) : (
                  <div className="border border-slate-200 rounded-2xl p-3 bg-slate-50 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5 min-w-0">
                      {archivoPreview ? (
                        <img src={archivoPreview} alt="Vista previa" className="h-10 w-10 rounded-lg object-cover border border-slate-200 shrink-0" />
                      ) : (
                        <div className="h-10 w-10 rounded-lg bg-sky-100 text-sky-700 flex items-center justify-center shrink-0"><FileText className="h-5 w-5" /></div>
                      )}
                      <div className="min-w-0 truncate">
                        <p className="text-xs font-bold text-slate-800 truncate">{archivo.name}</p>
                        <p className="text-[10px] text-slate-500">{(archivo.size / 1024).toFixed(1)} KB · Listo para adjuntar</p>
                      </div>
                    </div>
                    <button type="button" onClick={handleRemoveFile} className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 shrink-0" title="Eliminar archivo">
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                )}
              </div>

              {errorValidacion && (
                <div className="flex items-center gap-2 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-medium">
                  <AlertCircle className="h-4 w-4 shrink-0 text-rose-600" />
                  <span>{errorValidacion}</span>
                </div>
              )}

              <div className="flex flex-col-reverse sm:flex-row items-center justify-end gap-2 border-t border-slate-100 pt-4">
                <button type="button" onClick={() => setModalEstadoAbierto(false)} disabled={guardando} className="w-full sm:w-auto px-4 py-2.5 rounded-xl border border-slate-300 text-slate-700 text-xs font-bold hover:bg-slate-50">Cancelar</button>
                <button type="submit" disabled={guardando} style={{ backgroundColor: estadoSeleccionadoConfig.color }} className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl text-white text-xs font-bold shadow-sm hover:opacity-95 disabled:opacity-60">
                  {guardando ? (<><Loader2 className="h-4 w-4 animate-spin" />Actualizando estado...</>) : (<><CheckCircle2 className="h-4 w-4" />Actualizar Estado</>)}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {modalBecaAbierto && estudianteSeleccionado && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-sm" onClick={() => setModalBecaAbierto(false)}>
          <div className="w-full max-w-2xl max-h-[92vh] overflow-y-auto rounded-2xl bg-white shadow-2xl border border-slate-200" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-start justify-between gap-3 border-b border-slate-100 bg-amber-50/60 px-5 py-4">
              <div>
                <h3 className="text-base font-black text-slate-900">Condición de Beca</h3>
                <p className="text-xs text-slate-500 mt-0.5">{estudianteSeleccionado.nombre_completo} · No modifica el estado académico.</p>
              </div>
              <button type="button" onClick={() => setModalBecaAbierto(false)} className="rounded-xl p-1.5 text-slate-400 hover:bg-white hover:text-slate-700"><X className="h-5 w-5" /></button>
            </div>
            <div className="p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50/50 p-4">
                <div>
                  <h4 className="font-black text-slate-800 text-xs uppercase tracking-wider">Condición Financiera / Beca</h4>
                  <p className="text-[11px] text-slate-500">Cambia entre Regular y Becado para que Contabilidad aplique la cobertura correspondiente.</p>
                </div>
                <div className="inline-flex rounded-xl border border-slate-200 bg-white p-0.5">
                  <button type="button" onClick={() => setCondicionBeca("REGULAR")} className={`rounded-lg px-3 py-1.5 text-xs font-bold transition ${condicionBeca === "REGULAR" ? "bg-slate-900 text-white" : "text-slate-600 hover:bg-slate-100"}`}>Regular</button>
                  <button type="button" onClick={() => setCondicionBeca("BECADO")} className={`rounded-lg px-3 py-1.5 text-xs font-bold transition ${condicionBeca === "BECADO" ? "bg-amber-600 text-white" : "text-slate-600 hover:bg-slate-100"}`}>Becado</button>
                </div>
              </div>

              {condicionBeca === "BECADO" && (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 mb-1">Tipo de Beca</label>
                    <select value={tipoBecaId} onChange={(e) => setTipoBecaId(e.target.value ? Number(e.target.value) : "")} className="w-full rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-xs font-semibold text-slate-800">
                      <option value="">-- Seleccionar --</option>
                      {tiposBeca.map((tb) => (<option key={tb.id} value={tb.id}>{tb.nombre}</option>))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 mb-1">% Cobertura</label>
                    <input type="number" min={1} max={100} value={porcentajeBeca} onChange={(e) => setPorcentajeBeca(Math.min(100, Math.max(1, Number(e.target.value) || 50)))} className="w-full rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-xs font-semibold text-slate-800" />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 mb-1">Carta Respaldo</label>
                    <input type="file" accept=".pdf,image/*" onChange={(e) => setArchivoBeca(e.target.files?.[0] || null)} className="w-full text-[11px] text-slate-600 file:mr-2 file:rounded-lg file:border-0 file:bg-amber-100 file:px-2.5 file:py-1.5 file:text-xs file:font-bold file:text-amber-800" />
                  </div>
                </div>
              )}

              {msgBeca && (
                <div className={`rounded-xl border px-3 py-2 text-xs font-semibold ${msgBeca.toLowerCase().includes("no se pudo") || msgBeca.toLowerCase().includes("selecciona") ? "border-rose-200 bg-rose-50 text-rose-700" : "border-emerald-200 bg-emerald-50 text-emerald-700"}`}>
                  {msgBeca}
                </div>
              )}

              <div className="flex items-center justify-end gap-2 border-t border-slate-100 pt-4">
                <button type="button" onClick={() => setModalBecaAbierto(false)} className="rounded-xl border border-slate-300 px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50">Cerrar</button>
                <button type="button" disabled={guardandoBeca} onClick={() => void handleGuardarCondicionBeca()} className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2 text-xs font-bold text-white hover:bg-slate-800 disabled:opacity-50">
                  <Save className="h-3.5 w-3.5" />
                  {guardandoBeca ? "Guardando..." : condicionBeca === "REGULAR" ? "Guardar como Regular" : "Guardar Beca"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {modalLicencia && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-sm" onClick={() => setModalLicencia(null)}>
          <div className="w-full max-w-lg rounded-2xl bg-white shadow-2xl border border-slate-200" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-start justify-between gap-3 border-b border-slate-100 bg-violet-50/60 px-5 py-4">
              <div className="flex items-start gap-2.5">
                <div className="rounded-xl bg-violet-100 p-2 text-violet-700"><Calendar className="h-5 w-5" /></div>
                <div>
                  <h3 className="text-base font-black text-slate-900">{modalLicencia.licencia_id ? "Editar fechas de licencia" : "Agregar fechas de licencia"}</h3>
                  <p className="text-xs text-slate-500 mt-0.5">{modalLicencia.estudiante_nombre} · CI {modalLicencia.cedula_identidad || "—"}</p>
                </div>
              </div>
              <button type="button" onClick={() => setModalLicencia(null)} className="rounded-xl p-1.5 text-slate-400 hover:bg-white hover:text-slate-700"><X className="h-5 w-5" /></button>
            </div>
            <div className="space-y-4 p-5">
              {modalLicencia.tipo === "LICENCIA_SIN_FECHAS" && (
                <div className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-[11px] font-semibold text-amber-800">
                  Este estudiante está en estado LICENCIA pero aún no tiene fechas registradas. Al guardar se creará el registro y se mantendrá su estado actual.
                </div>
              )}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-violet-700 mb-1">Fecha de Inicio</label>
                  <input type="date" value={licFechaInicio} onChange={(e) => setLicFechaInicio(e.target.value)} className="w-full rounded-xl border border-violet-300 bg-white px-3 py-2 text-sm text-slate-800 focus:border-violet-500 focus:outline-none" />
                </div>
                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-violet-700 mb-1">Fecha de Finalización</label>
                  <input type="date" value={licFechaFin} min={licFechaInicio} onChange={(e) => setLicFechaFin(e.target.value)} className="w-full rounded-xl border border-violet-300 bg-white px-3 py-2 text-sm text-slate-800 focus:border-violet-500 focus:outline-none" />
                </div>
              </div>
              {licFechaFin && (
                <p className="rounded-xl bg-violet-50 border border-violet-100 px-3 py-2 text-[11px] font-semibold text-violet-700">
                  El estudiante retornará automáticamente el{" "}
                  {fmtFecha(new Date(new Date(licFechaFin + "T12:00:00").getTime() + 86400000).toISOString().split("T")[0])}
                  {" "}(día siguiente a la fecha de finalización).
                </p>
              )}
              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-600 mb-1">Motivo / Observación</label>
                <textarea rows={2} value={licMotivo} onChange={(e) => setLicMotivo(e.target.value)} placeholder="Ej: el estudiante viajará y retornará antes de la fecha prevista..." className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 focus:border-violet-500 focus:outline-none" />
              </div>
              {errorLicencia && (
                <div className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700">
                  <AlertCircle className="h-4 w-4 shrink-0" />
                  {errorLicencia}
                </div>
              )}
              <div className="flex items-center justify-end gap-2 border-t border-slate-100 pt-4">
                <button type="button" onClick={() => setModalLicencia(null)} disabled={guardandoLicencia} className="rounded-xl border border-slate-300 px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50">Cancelar</button>
                <button type="button" onClick={() => void guardarEdicionLicencia()} disabled={guardandoLicencia} className="inline-flex items-center gap-1.5 rounded-xl bg-violet-600 px-4 py-2 text-xs font-bold text-white hover:bg-violet-700 disabled:opacity-50">
                  {guardandoLicencia ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
                  {guardandoLicencia ? "Guardando..." : "Guardar fechas"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {showExitoModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-slate-200 relative">
            <div className="flex items-center justify-center w-12 h-12 rounded-full bg-emerald-100 text-emerald-600 mx-auto mb-4"><CheckCircle2 className="h-6 w-6" /></div>
            <h3 className="text-center text-lg font-bold text-slate-900 mb-1">Estado de Estudiante Actualizado</h3>
            <p className="text-center text-xs text-slate-500 mb-5">{resultadoMsg || "Los cambios se guardaron correctamente en la base de datos."}</p>
            <div className="bg-slate-50 rounded-xl p-4 border border-slate-200 text-xs space-y-2 mb-6">
              <div className="flex justify-between">
                <span className="text-slate-500">Estudiante:</span>
                <span className="font-bold text-slate-900">{estudianteSeleccionado?.nombre_completo}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Nuevo Estado Oficial:</span>
                <span style={{ backgroundColor: estadoSeleccionadoConfig.bgColor, color: estadoSeleccionadoConfig.textColor, borderColor: estadoSeleccionadoConfig.borderColor }} className="font-bold border px-2 py-0.5 rounded-md">{estadoSeleccionadoConfig.label}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Causa:</span>
                <span className="font-semibold text-slate-900 capitalize">{causa}</span>
              </div>
            </div>
            <div className="flex gap-2.5">
              <button type="button" onClick={handleReiniciarFormulario} className="flex-1 py-2.5 px-4 rounded-xl border border-slate-300 text-xs font-bold text-slate-700 hover:bg-slate-50">Actualizar Otro Estudiante</button>
              <button type="button" onClick={() => setShowExitoModal(false)} className="flex-1 py-2.5 px-4 rounded-xl bg-slate-900 text-white text-xs font-bold hover:bg-slate-800">Cerrar</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
