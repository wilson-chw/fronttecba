import { useState, useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import {
  ArrowLeft,
  CheckCircle2,
  FileText,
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
} from "lucide-react";
import {
  crearLicencia,
  fetchEstudiantes,
  fetchInscripcionesEstudiante,
  api,
  cambiarEstadoEstudiante,
  deleteBecaActiva,
  fetchBecaActiva,
  fetchTiposBeca,
  registrarAbandonoEstudiante,
  upsertBecaActiva,
} from "../api/client";
import type { Estudiante, Matriculacion } from "../types/api";

export type NuevoEstadoTipo = "CONGELADO" | "ABANDONO" | "RETIRADO" | "INACTIVO" | "LICENCIA";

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

  // Condición de Beca (Regular <-> Becado) independiente del estado académico
  const [tiposBeca, setTiposBeca] = useState<{ id: number; nombre: string; porcentaje_descuento?: number }[]>([]);
  const [condicionBeca, setCondicionBeca] = useState<"REGULAR" | "BECADO">("REGULAR");
  const [tipoBecaId, setTipoBecaId] = useState<number | "">("");
  const [porcentajeBeca, setPorcentajeBeca] = useState<number>(50);
  const [archivoBeca, setArchivoBeca] = useState<File | null>(null);
  const [guardandoBeca, setGuardandoBeca] = useState(false);
  const [msgBeca, setMsgBeca] = useState<string | null>(null);
  const [tabModo, setTabModo] = useState<"academico" | "beca">("academico");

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

    setGuardando(true);
    setErrorValidacion(null);

    try {
      // 1. Actualizar el estado del estudiante en la base de datos (sgetecba.estudiantes.estado_estudiante_id)
      await cambiarEstadoEstudiante(estudianteSeleccionado.id, estadoConfig.dbId);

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

      // 3. Si el nuevo estado es LICENCIA, registrar la licencia temporal en sesiones/licencias
      if (nuevoEstado === "LICENCIA") {
        try {
          await crearLicencia({
            estudiante_id: estudianteSeleccionado.id,
            fecha_inicio: fechaInicioLicencia,
            fecha_fin: fechaFinLicencia,
            motivo: observacion.trim() ? `${causa}: ${observacion.trim()}` : causa,
          });
        } catch (errLic) {
          console.warn("Nota: no se pudo registrar la licencia en el módulo de asistencias:", errLic);
        }
      }

      setResultadoMsg(`El estudiante ${estudianteSeleccionado.nombre_completo} fue actualizado a estado '${estadoConfig.label}' exitosamente.`);
      setShowExitoModal(true);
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
      <div className="max-w-3xl mx-auto">
        {/* Encabezado Institucional TECBA */}
        <div className="text-center mb-6">
          <p className="text-sm font-semibold tracking-wide text-slate-500 uppercase">
            TECNOLÓGICO BOLIVIANO ALEMÁN · ADMINISTRACIÓN
          </p>
          <div className="h-0.5 w-full bg-gradient-to-r from-transparent via-amber-400 to-transparent mt-2 mb-6" />
        </div>

        {/* Botón Volver */}
        <div className="mb-4">
          <button
            type="button"
            onClick={() => navigate(-1)}
            className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full border border-slate-300 bg-white text-xs font-semibold text-slate-700 shadow-sm hover:bg-slate-100 hover:text-slate-900 transition-colors"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Volver
          </button>
        </div>

        {/* Tarjeta Principal */}
        <div className="bg-white rounded-2xl border border-slate-200/90 shadow-sm overflow-visible p-6 sm:p-8">
          {/* Título de la sección */}
          <div className="flex items-center justify-center gap-2.5 pb-6 border-b border-slate-100 mb-6">
            <div className="p-2.5 rounded-xl bg-sky-50 text-sky-700 border border-sky-100">
              <UserCheck className="h-6 w-6 stroke-[2.2]" />
            </div>
            <div>
              <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
                Estado de Estudiante
              </h1>
              <p className="text-xs text-slate-500 text-center sm:text-left">
                Actualiza el estado académico y la condición de matrícula del estudiante
              </p>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="space-y-6">
            {/* 1. Cédula de Identidad con Búsqueda Reactiva */}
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
                    if (sugerencias.length > 0 && !estudianteSeleccionado) {
                      setMostrarDropdown(true);
                    }
                  }}
                  placeholder="Ingrese el C.I. o apellidos y nombres..."
                  className="w-full rounded-xl border border-slate-300 bg-white pl-10 pr-10 py-2.5 text-sm text-slate-800 placeholder-slate-400 shadow-sm focus:border-sky-500 focus:outline-none focus:ring-2 focus:ring-sky-500/20"
                />
                <Search className="absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
                {buscando && (
                  <Loader2 className="absolute right-3.5 top-3 h-4 w-4 text-sky-600 animate-spin" />
                )}
                {estudianteSeleccionado && (
                  <button
                    type="button"
                    onClick={handleLimpiarEstudiante}
                    className="absolute right-3 top-2.5 p-1 text-slate-400 hover:text-slate-600"
                  >
                    ✕
                  </button>
                )}
              </div>

              {/* Dropdown de sugerencias */}
              {mostrarDropdown && sugerencias.length > 0 && (
                <div className="absolute z-20 mt-1 w-full rounded-xl border border-slate-200 bg-white py-1 shadow-lg max-h-60 overflow-auto">
                  {sugerencias.map((est) => (
                    <div
                      key={est.id}
                      onClick={() => handleSelectEstudiante(est)}
                      className="px-4 py-2.5 hover:bg-sky-50 cursor-pointer border-b border-slate-100 last:border-b-0"
                    >
                      <div className="text-sm font-semibold text-slate-800">
                        {est.nombre_completo}
                      </div>
                      <div className="text-xs text-slate-500 flex gap-3 mt-0.5">
                        <span>
                          <strong>CI:</strong> {est.cedula_identidad} {est.emision_ci || ""}
                        </span>
                        {est.codigo_estudiante && (
                          <span>
                            <strong>Cod:</strong> {est.codigo_estudiante}
                          </span>
                        )}
                        {est.carrera_nombre && (
                          <span className="text-sky-700 font-medium">
                            {est.carrera_nombre}
                          </span>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {/* Pestañas separadas: Estado Académico vs Condición de Beca */}
              <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-3">
                <button
                  type="button"
                  onClick={() => setTabModo("academico")}
                  className={`rounded-xl px-4 py-2 text-xs font-bold transition ${
                    tabModo === "academico" ? "bg-slate-900 text-white" : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                  }`}
                >
                  Estado Académico (Abandono / Congelado)
                </button>
                <button
                  type="button"
                  onClick={() => setTabModo("beca")}
                  className={`rounded-xl px-4 py-2 text-xs font-bold transition ${
                    tabModo === "beca" ? "bg-amber-600 text-white" : "bg-amber-50 text-amber-800 hover:bg-amber-100"
                  }`}
                >
                  Condición de Beca (Regular ↔ Becado)
                </button>
              </div>

              {/* Tarjeta de Condición de Beca (Regular <-> Becado) */}
              {tabModo === "beca" && estudianteSeleccionado && (
                <div className="mt-3 p-4 rounded-xl bg-amber-50/60 border border-amber-200 text-xs space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h4 className="font-bold text-slate-800 text-xs uppercase tracking-wider">
                        Condición Financiera / Beca (No afecta estado académico)
                      </h4>
                      <p className="text-[11px] text-slate-500">
                        Cambia entre Regular y Becado para que Contabilidad aplique la cobertura correspondiente.
                      </p>
                    </div>
                    <div className="inline-flex rounded-xl border border-slate-200 bg-white p-0.5">
                      <button
                        type="button"
                        onClick={() => setCondicionBeca("REGULAR")}
                        className={`rounded-lg px-3 py-1 text-xs font-bold transition ${
                          condicionBeca === "REGULAR" ? "bg-slate-900 text-white" : "text-slate-600 hover:bg-slate-100"
                        }`}
                      >
                        Regular
                      </button>
                      <button
                        type="button"
                        onClick={() => setCondicionBeca("BECADO")}
                        className={`rounded-lg px-3 py-1 text-xs font-bold transition ${
                          condicionBeca === "BECADO" ? "bg-amber-600 text-white" : "text-slate-600 hover:bg-slate-100"
                        }`}
                      >
                        Becado
                      </button>
                    </div>
                  </div>

                  {condicionBeca === "BECADO" && (
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
                      <div>
                        <label className="block text-[11px] font-bold text-slate-600 mb-1">Tipo de Beca</label>
                        <select
                          value={tipoBecaId}
                          onChange={(e) => setTipoBecaId(e.target.value ? Number(e.target.value) : "")}
                          className="w-full rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-xs font-semibold text-slate-800"
                        >
                          <option value="">-- Seleccionar --</option>
                          {tiposBeca.map((tb) => (
                            <option key={tb.id} value={tb.id}>
                              {tb.nombre}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="block text-[11px] font-bold text-slate-600 mb-1">% Cobertura (50 - 100)</label>
                        <input
                          type="number"
                          min={1}
                          max={100}
                          value={porcentajeBeca}
                          onChange={(e) => setPorcentajeBeca(Math.min(100, Math.max(1, Number(e.target.value) || 50)))}
                          className="w-full rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-xs font-semibold text-slate-800"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-bold text-slate-600 mb-1">Carta Respaldo (PDF / Foto)</label>
                        <input
                          type="file"
                          accept=".pdf,image/*"
                          onChange={(e) => setArchivoBeca(e.target.files?.[0] || null)}
                          className="w-full text-[11px] text-slate-600 file:mr-2 file:rounded-lg file:border-0 file:bg-amber-100 file:px-2.5 file:py-1.5 file:text-xs file:font-bold file:text-amber-800"
                        />
                      </div>
                    </div>
                  )}

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                    {msgBeca ? (
                      <span className="text-xs font-bold text-emerald-700">{msgBeca}</span>
                    ) : (
                      <span />
                    )}
                    <button
                      type="button"
                      disabled={guardandoBeca}
                      onClick={() => void handleGuardarCondicionBeca()}
                      className="rounded-xl bg-slate-900 px-4 py-2 text-xs font-bold text-white hover:bg-slate-800 disabled:opacity-50"
                    >
                      {guardandoBeca ? "Guardando..." : condicionBeca === "REGULAR" ? "Guardar como Regular" : "Guardar Beca"}
                    </button>
                  </div>
                </div>
              )}

              {/* Tarjeta de información del estudiante seleccionado */}
              {estudianteSeleccionado && (
                <div className="mt-3 p-4 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-600 space-y-1.5">
                  <div className="font-bold text-slate-900 text-sm flex items-center justify-between">
                    <span>{estudianteSeleccionado.nombre_completo}</span>
                    <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-slate-200 text-slate-800">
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
            </div>

            {/* 2. Nuevo Estado en el Sistema (solo en pestaña académico) */}
            {tabModo === "academico" && (
            <>
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-2">
                Nuevo Estado en el Sistema
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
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
                      <div
                        style={{
                          backgroundColor: sel ? item.color : "#f1f5f9",
                          color: sel ? "#fff" : item.color,
                        }}
                        className="p-2 rounded-lg shrink-0 mt-0.5"
                      >
                        <Icon className="h-4 w-4" />
                      </div>
                      <div className="min-w-0">
                        <div
                          style={{ color: sel ? item.textColor : "#1e293b" }}
                          className="text-xs font-black truncate"
                        >
                          {item.label}
                        </div>
                        <div className="text-[10px] text-slate-500 leading-snug mt-0.5">
                          {item.sublabel}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
              <p className="mt-2 text-[11px] text-slate-400 italic">
                Al procesar el cambio, el nuevo estado se actualizará en tiempo real en la Base de Datos, impactando en Reportes Institucionales, Padrón y Nóminas.
              </p>
            </div>

            {/* 3. Fecha de Aplicación */}
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-2">
                Fecha del Cambio de Estado
              </label>
              <div className="relative">
                <input
                  type="date"
                  value={fechaEstado}
                  onChange={(e) => setFechaEstado(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm text-slate-800 shadow-sm focus:border-sky-500 focus:outline-none focus:ring-2 focus:ring-sky-500/20"
                />
              </div>
            </div>

            {nuevoEstado === "LICENCIA" && (
              <div className="rounded-xl border border-violet-200 bg-violet-50/60 p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-black uppercase tracking-wider text-violet-800">
                    Vigencia de la Licencia Temporal
                  </span>
                  <span className="text-[11px] font-semibold text-violet-600">
                    Permiso aprobado por secretaría/dirección
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-bold uppercase tracking-wider text-violet-700 mb-1">
                      Fecha de Inicio
                    </label>
                    <input
                      type="date"
                      value={fechaInicioLicencia}
                      onChange={(e) => setFechaInicioLicencia(e.target.value)}
                      className="w-full rounded-xl border border-violet-300 bg-white px-3.5 py-2 text-sm text-slate-800 shadow-sm focus:border-violet-500 focus:outline-none focus:ring-2 focus:ring-violet-500/20"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold uppercase tracking-wider text-violet-700 mb-1">
                      Fecha de Finalización
                    </label>
                    <input
                      type="date"
                      value={fechaFinLicencia}
                      min={fechaInicioLicencia}
                      onChange={(e) => setFechaFinLicencia(e.target.value)}
                      className="w-full rounded-xl border border-violet-300 bg-white px-3.5 py-2 text-sm text-slate-800 shadow-sm focus:border-violet-500 focus:outline-none focus:ring-2 focus:ring-violet-500/20"
                    />
                  </div>
                </div>
              </div>
            )}

            {/* 4. Causa */}
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-2">
                Causa o Motivo
              </label>
              <select
                value={causa}
                onChange={(e) => setCausa(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm text-slate-800 shadow-sm focus:border-sky-500 focus:outline-none focus:ring-2 focus:ring-sky-500/20"
              >
                <option value="">-- Seleccione una causa --</option>
                {CAUSAS_ESTADO.map((c) => (
                  <option key={c} value={c}>
                    {c.charAt(0).toUpperCase() + c.slice(1)}
                  </option>
                ))}
              </select>
            </div>

            {/* 5. Observación */}
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-2">
                Observación institucional
              </label>
              <textarea
                rows={3}
                value={observacion}
                onChange={(e) => setObservacion(e.target.value)}
                placeholder="Añada detalles adicionales sobre la solicitud o resolución aquí..."
                className="w-full rounded-xl border border-slate-300 bg-white p-3.5 text-sm text-slate-800 placeholder-slate-400 shadow-sm focus:border-sky-500 focus:outline-none focus:ring-2 focus:ring-sky-500/20"
              />
            </div>

            {/* 6. Carga de Carta Física Firmada / Comprobante */}
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
                Carta Física Firmada / Justificante
              </label>
              <p className="text-[11px] text-slate-500 mb-2.5">
                Sube la fotografía o escaneo de la carta de congelamiento o retiro firmada para respaldo administrativo y fiscalización.
              </p>

              <input
                ref={fileInputRef}
                type="file"
                accept="image/*,application/pdf"
                onChange={handleFileChange}
                className="hidden"
              />

              {!archivo ? (
                <div
                  onClick={() => fileInputRef.current?.click()}
                  className="border-2 border-dashed border-slate-300 rounded-2xl p-6 text-center cursor-pointer hover:border-sky-500 hover:bg-sky-50/40 transition-all flex flex-col items-center justify-center gap-2"
                >
                  <div className="p-3 rounded-full bg-slate-100 text-slate-600">
                    <UploadCloud className="h-6 w-6" />
                  </div>
                  <div>
                    <span className="text-xs font-bold text-sky-700 hover:underline">
                      Haga clic para subir la carta firmada
                    </span>
                    <span className="text-xs text-slate-500"> o arrastre el archivo aquí</span>
                  </div>
                  <p className="text-[10px] text-slate-400">
                    Formatos admitidos: PNG, JPG, JPEG o PDF (máx. 10 MB)
                  </p>
                </div>
              ) : (
                <div className="border border-slate-200 rounded-2xl p-4 bg-slate-50 flex items-center justify-between gap-4">
                  <div className="flex items-center gap-3 min-w-0">
                    {archivoPreview ? (
                      <img
                        src={archivoPreview}
                        alt="Vista previa carta"
                        className="h-12 w-12 rounded-lg object-cover border border-slate-200 shrink-0"
                      />
                    ) : (
                      <div className="h-12 w-12 rounded-lg bg-sky-100 text-sky-700 flex items-center justify-center shrink-0">
                        <FileText className="h-6 w-6" />
                      </div>
                    )}
                    <div className="min-w-0 truncate">
                      <p className="text-xs font-bold text-slate-800 truncate">{archivo.name}</p>
                      <p className="text-[10px] text-slate-500">
                        {(archivo.size / 1024).toFixed(1)} KB · Listo para adjuntar
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={handleRemoveFile}
                    className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 transition-colors shrink-0"
                    title="Eliminar archivo"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              )}
            </div>

            {/* Error de validación */}
            {errorValidacion && (
              <div className="flex items-center gap-2 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-medium">
                <AlertCircle className="h-4 w-4 shrink-0 text-rose-600" />
                <span>{errorValidacion}</span>
              </div>
            )}

            {/* Botones de Acción */}
            <div className="pt-4 flex flex-col sm:flex-row items-center justify-end gap-3 border-t border-slate-100">
              <button
                type="button"
                onClick={handleReiniciarFormulario}
                disabled={guardando}
                className="w-full sm:w-auto px-5 py-2.5 rounded-xl border border-slate-300 text-slate-700 text-xs font-bold hover:bg-slate-100 transition-colors"
              >
                Limpiar Formulario
              </button>

              <button
                type="submit"
                disabled={guardando}
                style={{ backgroundColor: estadoSeleccionadoConfig.color }}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-2.5 rounded-xl text-white text-xs font-bold shadow-sm opacity-95 hover:opacity-100 transition-opacity"
              >
                {guardando ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Actualizando estado en BD...
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="h-4 w-4" />
                    Actualizar Estado a {estadoSeleccionadoConfig.label}
                  </>
                )}
              </button>
            </div>
            </>
            )}
          </form>
        </div>
      </div>

      {/* Modal de Confirmación y Éxito */}
      {showExitoModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm animate-in fade-in duration-150">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-slate-200 relative">
            <div className="flex items-center justify-center w-12 h-12 rounded-full bg-emerald-100 text-emerald-600 mx-auto mb-4">
              <CheckCircle2 className="h-6 w-6" />
            </div>

            <h3 className="text-center text-lg font-bold text-slate-900 mb-1">
              Estado de Estudiante Actualizado
            </h3>
            <p className="text-center text-xs text-slate-500 mb-5">
              {resultadoMsg || "Los cambios se guardaron correctamente en la base de datos."}
            </p>

            <div className="bg-slate-50 rounded-xl p-4 border border-slate-200 text-xs space-y-2 mb-6">
              <div className="flex justify-between">
                <span className="text-slate-500">Estudiante:</span>
                <span className="font-bold text-slate-900">{estudianteSeleccionado?.nombre_completo}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Carnet CI:</span>
                <span className="font-semibold text-slate-800">
                  {estudianteSeleccionado?.cedula_identidad} {estudianteSeleccionado?.emision_ci || ""}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Carrera:</span>
                <span className="font-semibold text-slate-800">
                  {matriculaActual?.carrera_nombre || estudianteSeleccionado?.carrera_nombre}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Nuevo Estado Oficial:</span>
                <span
                  style={{
                    backgroundColor: estadoSeleccionadoConfig.bgColor,
                    color: estadoSeleccionadoConfig.textColor,
                    borderColor: estadoSeleccionadoConfig.borderColor,
                  }}
                  className="font-bold border px-2 py-0.5 rounded-md"
                >
                  {estadoSeleccionadoConfig.label}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Fecha de Registro:</span>
                <span className="font-medium text-slate-800">{fechaEstado}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Causa:</span>
                <span className="font-semibold text-slate-900 capitalize">{causa}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Documento Adjunto:</span>
                <span className="font-medium text-emerald-700">
                  {archivo ? `✓ ${archivo.name}` : "Sin archivo"}
                </span>
              </div>
            </div>

            <div className="flex gap-2.5">
              <button
                type="button"
                onClick={handleReiniciarFormulario}
                className="flex-1 py-2.5 px-4 rounded-xl border border-slate-300 text-xs font-bold text-slate-700 hover:bg-slate-50 transition-colors"
              >
                Actualizar Otro Estudiante
              </button>
              <button
                type="button"
                onClick={() => navigate("/admin/reportes")}
                className="flex-1 py-2.5 px-4 rounded-xl bg-slate-900 text-white text-xs font-bold hover:bg-slate-800 transition-colors"
              >
                Ver en Reportes
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
