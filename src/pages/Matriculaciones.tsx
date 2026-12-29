import { useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import {
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  ChevronRight,
  Download,
  Eye,
  FileText,
  GraduationCap,
  Loader2,
  Pencil,
  Plus,
  Search,
  Trash2,
  Upload,
  UserRound,
  Users,
  X,
} from "lucide-react";

import {
  api,
  deleteBecaActiva,
  deleteMatriculacion,
  downloadKardexPdf,
  fetchCarrerasActivas,
  fetchCarrerasLista,
  fetchEstadosInscripcion,
  fetchEstudiantesDropdown,
  fetchFichaMatriculaEstudiante,
  fetchGrupos,
  fetchPensum,
  fetchPlanificacion,
  fetchPeriodosLista,
  fetchTiposBeca,
  fetchTurnos,
  inscribirMatricula,
  resolveUploadUrl,
  updateMatriculacion,
  uploadBecaActivaDocumento,
  upsertBecaActiva,
  verificarDeudaEstudiante,
  type CarreraActivaItem,
  type EstudianteDropdownItem,
  type FichaMatriculaEstudiante,
  type InscribirMatriculaResponse,
  type PensumItem,
  type VerificarDeudaEstudianteData,
} from "../api/client";
import { PageHeader } from "../components/PageHeader";
import { PaginationControls } from "../components/PaginationControls";
import { Toast } from "../components/Toast";
import { useRealtimeRefresh } from "../realtime/useRealtimeRefresh";
import { useToast } from "../hooks/useToast";
import type { Carrera, CatalogoItem, Matriculacion, PageMeta, PeriodoAcademico, PlanificacionMateria } from "../types/api";
import { formatFecha } from "../utils/format";

const DIAS = ["", "Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado", "Domingo"];

type EstadoCatalogo = { id: number; nombre: string };
type GrupoPensum = { nivel_id: number | null; nivel_nombre: string; materias: PensumItem[] };
type HorarioOpcion = {
  id: number;
  oferta_id: number;
  turno_id: number | null;
  turno_nombre: string | null;
  grupo_id: number | null;
  grupo_nombre: string | null;
  cupo_maximo: number | null;
  total_inscritos: number;
  dia_semana: number;
  hora_inicio: string;
  hora_fin: string;
};

const defaultMeta: PageMeta = { page: 1, page_size: 20, total: 0, total_pages: 0 };

function modalidadVisible(item: CarreraActivaItem): string {
  const niveles = item.niveles.map((nivel) => nivel.nombre.toLowerCase());
  if (niveles.some((nombre) => nombre.includes("semestre"))) return "Semestral";
  if (niveles.some((nombre) => nombre.includes("año"))) return "Anual";
  if (niveles.some((nombre) => nombre.includes("módulo") || nombre.includes("modulo"))) return "Modular";
  return item.modalidad ?? "Sin modalidad";
}

function agruparPensum(items: PensumItem[]): GrupoPensum[] {
  const mapa = new Map<string, GrupoPensum>();
  for (const item of items) {
    const key = String(item.nivel_academico_id ?? "sin-nivel");
    const nombre = item.nivel_nombre ?? "Sin nivel";
    if (!mapa.has(key)) {
      mapa.set(key, { nivel_id: item.nivel_academico_id ?? null, nivel_nombre: nombre, materias: [] });
    }
    mapa.get(key)!.materias.push(item);
  }
  return Array.from(mapa.values()).sort((a, b) => (a.nivel_id ?? 999) - (b.nivel_id ?? 999));
}

function codigoMateria(item: PensumItem): string {
  return item.codigo_en_carrera || item.asignatura_codigo || "—";
}

function prerequisitoVisible(item: PensumItem): string | null {
  const valor = (item.prerrequisito ?? "").trim();
  if (!valor || valor === "0" || valor.toUpperCase() === "NINGUNO") return null;
  return valor;
}

function formatearNotaHistorial(nota: number | null | undefined): string {
  if (nota === null || nota === undefined || Number.isNaN(Number(nota))) return "—";
  const valor = Number(nota);
  return Number.isInteger(valor) ? String(valor) : valor.toFixed(2).replace(/\.?0+$/, "");
}

function badgeEstadoMateria(estado: string): string {
  if (estado === "APROBADO") return "bg-emerald-50 text-emerald-700 border-emerald-200";
  if (estado === "REPROBADO") return "bg-red-50 text-red-700 border-red-200";
  if (estado === "ABANDONO") return "bg-amber-50 text-amber-700 border-amber-200";
  return "bg-slate-100 text-slate-600 border-slate-200";
}

function etiquetaEstadoMateria(estado: string): string {
  if (estado === "APROBADO") return "Aprobado";
  if (estado === "REPROBADO") return "Reprobado";
  if (estado === "ABANDONO") return "Abandono";
  return "Sin nota";
}

function badgeEstadoGestion(estado: string): { label: string; className: string } {
  if (estado === "APROBO_TODAS") {
    return {
      label: "Aprobó todas las materias",
      className: "bg-emerald-50 text-emerald-700 border-emerald-200",
    };
  }
  if (estado === "CON_REPROBADAS") {
    return {
      label: "Tiene materias reprobadas",
      className: "bg-red-50 text-red-700 border-red-200",
    };
  }
  if (estado === "CON_PENDIENTES") {
    return {
      label: "Tiene materias sin nota",
      className: "bg-amber-50 text-amber-800 border-amber-200",
    };
  }
  return {
    label: "Sin materias registradas",
    className: "bg-slate-100 text-slate-600 border-slate-200",
  };
}

function obtenerDetalleError(err: unknown, fallback: string): string {
  const detalle = (err as { response?: { data?: { detail?: unknown } } })?.response?.data?.detail;
  return typeof detalle === "string" && detalle.trim() ? detalle : fallback;
}

export function MatriculacionesPage() {
  const [searchParams] = useSearchParams();

  const [rows, setRows] = useState<Matriculacion[]>([]);
  const [meta, setMeta] = useState<PageMeta>(defaultMeta);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [carreras, setCarreras] = useState<Carrera[]>([]);
  const [careers, setCareers] = useState<CarreraActivaItem[]>([]);
  const [periodos, setPeriodos] = useState<PeriodoAcademico[]>([]);
  const [estados, setEstados] = useState<EstadoCatalogo[]>([]);

  const [search, setSearch] = useState("");
  const [searchDebounced, setSearchDebounced] = useState("");
  const [carreraFiltro, setCarreraFiltro] = useState<number | null | "">(() => {
    const id = searchParams.get("carrera_id");
    return id ? Number(id) : "";
  });
  const [periodoFiltro, setPeriodoFiltro] = useState<number | "">("");
  const [fechaDesde, setFechaDesde] = useState("");
  const [fechaHasta, setFechaHasta] = useState("");
  const [exportando, setExportando] = useState(false);
  const searchTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [wizardOpen, setWizardOpen] = useState(false);
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [student, setStudent] = useState<EstudianteDropdownItem | null>(null);
  const [studentQuery, setStudentQuery] = useState("");
  const [suggestions, setSuggestions] = useState<EstudianteDropdownItem[]>([]);
  const [showSuggest, setShowSuggest] = useState(false);
  const [career, setCareer] = useState<CarreraActivaItem | null>(null);
  const [careerQuery, setCareerQuery] = useState("");
  const [periodId, setPeriodId] = useState<number | "">("");
  const [turnoId, setTurnoId] = useState<number | "">("");
  const [grupoId, setGrupoId] = useState<number | "">("");
  const [turnos, setTurnos] = useState<CatalogoItem[]>([]);
  const [grupos, setGrupos] = useState<CatalogoItem[]>([]);
  const [pensumGroups, setPensumGroups] = useState<GrupoPensum[]>([]);
  const [selectedLevelId, setSelectedLevelId] = useState<number | null>(null);
  const [selection, setSelection] = useState<Set<number>>(new Set());
  const [planificacion, setPlanificacion] = useState<PlanificacionMateria[]>([]);
  const [selectedHorarioIds, setSelectedHorarioIds] = useState<Set<number>>(new Set());
  const [loadingHorarios, setLoadingHorarios] = useState(false);
  const [loadingPensum, setLoadingPensum] = useState(false);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [result, setResult] = useState<InscribirMatriculaResponse | null>(null);
  const [deudaInfo, setDeudaInfo] = useState<VerificarDeudaEstudianteData | null>(null);
  const [verificandoDeuda, setVerificandoDeuda] = useState(false);
  const [fichaMatricula, setFichaMatricula] = useState<FichaMatriculaEstudiante | null>(null);
  const [cargandoFichaMatricula, setCargandoFichaMatricula] = useState(false);
  const [gestionSeleccionadaId, setGestionSeleccionadaId] = useState<number | null>(null);
  const fichaRequestRef = useRef(0);

  // Gestión de condición de beca desde el propio modal de matrícula
  const [tiposBeca, setTiposBeca] = useState<
    { id: number; codigo: string; nombre: string; porcentaje_descuento: number }[]
  >([]);
  const [procesandoBeca, setProcesandoBeca] = useState(false);
  const [subiendoDocBeca, setSubiendoDocBeca] = useState(false);
  const [modalAsignarBeca, setModalAsignarBeca] = useState(false);
  const [becaFormTipoId, setBecaFormTipoId] = useState<number | "">("");
  const [becaFormPorcentaje, setBecaFormPorcentaje] = useState<number>(50);
  const [becaFormArchivo, setBecaFormArchivo] = useState<File | null>(null);

  const gestionSeleccionada = useMemo(() => {
    if (!fichaMatricula) return null;
    return (
      fichaMatricula.gestiones.find((g) => g.periodo_id === gestionSeleccionadaId) ??
      fichaMatricula.gestiones[0] ??
      null
    );
  }, [fichaMatricula, gestionSeleccionadaId]);

  const [editItem, setEditItem] = useState<Matriculacion | null>(null);
  const [editEstado, setEditEstado] = useState<number | "">("");
  const [editSaving, setEditSaving] = useState(false);
  const [editError, setEditError] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<Matriculacion | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [viewMateriasItem, setViewMateriasItem] = useState<Matriculacion | null>(null);

  const { toast, showToast } = useToast();

  const load = async (targetPage = page) => {
    setLoading(true);
    setError(null);
    try {
      const { data } = await api.get<{ items: Matriculacion[]; meta: PageMeta }>("/matriculaciones", {
        params: {
          page: targetPage,
          page_size: 20,
          search: searchDebounced || undefined,
          carrera_id: carreraFiltro !== "" && carreraFiltro !== null ? carreraFiltro : undefined,
          cursos_libres: carreraFiltro === null ? true : undefined,
          periodo_academico_id: periodoFiltro || undefined,
          fecha_desde: fechaDesde || undefined,
          fecha_hasta: fechaHasta || undefined,
        },
      });
      setRows(data.items);
      setMeta(data.meta);
    } catch {
      setError("No se pudieron cargar las matriculaciones.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load(1);
    setPage(1);
  }, [searchDebounced, carreraFiltro, periodoFiltro, fechaDesde, fechaHasta]);

  useEffect(() => {
    if (page !== 1) void load(page);
  }, [page]);

  useEffect(() => {
    fetchTiposBeca()
      .then((tipos) => setTiposBeca(tipos))
      .catch(() => setTiposBeca([]));
  }, []);

  useEffect(() => {
    const cargar = async () => {
      try {
        const [estadosData, carrerasData, periodosData, activasData, turnosData, gruposData] = await Promise.all([
          fetchEstadosInscripcion(),
          fetchCarrerasLista(),
          fetchPeriodosLista(),
          fetchCarrerasActivas(),
          fetchTurnos().catch(() => []),
          fetchGrupos().catch(() => []),
        ]);
        setEstados(estadosData);
        setCarreras(carrerasData);
        setPeriodos(periodosData);
        setCareers(activasData);
        setTurnos(turnosData);
        setGrupos(gruposData);
        if (turnosData.length > 0 && turnoId === "") {
          setTurnoId(turnosData[0].id);
        }
        const actual = periodosData.find((periodo) => periodo.actual) ?? periodosData[0];
        if (actual) setPeriodId(actual.id);
      } catch {
        /* los catálogos se reintentan al abrir el asistente */
      }
    };
    void cargar();
  }, []);

  useEffect(() => {
    if (!wizardOpen || !career || periodId === "") {
      setPlanificacion([]);
      setLoadingHorarios(false);
      return;
    }
    let active = true;
    setLoadingHorarios(true);
    void fetchPlanificacion(Number(periodId), career.id)
      .then((data) => {
        if (active) setPlanificacion(data);
      })
      .catch(() => {
        if (active) setPlanificacion([]);
      })
      .finally(() => {
        if (active) setLoadingHorarios(false);
      });
    return () => {
      active = false;
    };
  }, [wizardOpen, career, periodId]);

  useRealtimeRefresh({ modules: ["matriculaciones", "estudiantes"], onRefresh: () => void load() });

  const handleSearch = (value: string) => {
    setSearch(value);
    if (searchTimer.current) clearTimeout(searchTimer.current);
    searchTimer.current = setTimeout(() => setSearchDebounced(value), 350);
  };

  const buscarEstudiantes = (query: string) => {
    setStudentQuery(query);
    setStudent(null);
    setFichaMatricula(null);
    setGestionSeleccionadaId(null);
    setCargandoFichaMatricula(false);
    fichaRequestRef.current += 1;
    setShowSuggest(true);
    if (searchTimer.current) clearTimeout(searchTimer.current);
    searchTimer.current = setTimeout(async () => {
      try {
        const data = await fetchEstudiantesDropdown(query);
        setSuggestions(data);
        setShowSuggest(true);
      } catch {
        setSuggestions([]);
      }
    }, 250);
  };

  const elegirEstudiante = (item: EstudianteDropdownItem) => {
    setStudent(item);
    setStudentQuery(`${item.nombre_completo}${item.cedula_identidad ? ` · ${item.cedula_identidad}` : ""}`);
    setShowSuggest(false);
    setSuggestions([]);
    setCareer(null);
    setCareerQuery("");
    setPensumGroups([]);
    setSelection(new Set());
    setSelectedHorarioIds(new Set());
    setPlanificacion([]);
    setSelectedLevelId(null);
    setResult(null);
    setFormError(null);
    setDeudaInfo(null);
    setVerificandoDeuda(true);
    setFichaMatricula(null);
    setGestionSeleccionadaId(null);
    setCargandoFichaMatricula(true);
    verificarDeudaEstudiante(item.id)
      .then((res) => {
        setDeudaInfo(res);
      })
      .catch((err) => {
        console.error("Error al verificar deuda del estudiante:", err);
      })
      .finally(() => {
        setVerificandoDeuda(false);
      });

    const requestId = ++fichaRequestRef.current;
    fetchFichaMatriculaEstudiante(item.id)
      .then((res) => {
        if (fichaRequestRef.current !== requestId) return;
        setFichaMatricula(res);
        const conNotas = res.gestiones.find((g) => g.resumen.con_nota > 0);
        setGestionSeleccionadaId((conNotas ?? res.gestiones[0])?.periodo_id ?? null);
      })
      .catch((err) => {
        console.error("Error al cargar ficha del estudiante:", err);
        if (fichaRequestRef.current === requestId) setFichaMatricula(null);
      })
      .finally(() => {
        if (fichaRequestRef.current === requestId) setCargandoFichaMatricula(false);
      });
  };

  const refrescarFichaMatricula = async (estudianteId: number) => {
    const res = await fetchFichaMatriculaEstudiante(estudianteId);
    setFichaMatricula(res);
    setGestionSeleccionadaId((prev) => {
      if (prev && res.gestiones.some((g) => g.periodo_id === prev)) return prev;
      const conNotas = res.gestiones.find((g) => g.resumen.con_nota > 0);
      return (conNotas ?? res.gestiones[0])?.periodo_id ?? null;
    });
    return res;
  };

  const handleCambiarARegular = async () => {
    if (!student || !fichaMatricula?.beca) return;
    const beca = fichaMatricula.beca;
    const porcentaje = beca.porcentaje_real ? ` (${Math.round(beca.porcentaje_real)}%)` : "";
    const avisoPlan = beca.aplicada_en_plan
      ? "\n\nLa beca ya tiene descuentos aplicados en planes de pago anteriores. Esos descuentos se conservarán; el estudiante quedará como Regular para las nuevas matrículas."
      : "";
    const confirmado = window.confirm(
      `¿Cambiar la condición de ${student.nombre_completo} a estudiante Regular?\n\nSe desactivará la beca activa: ${beca.tipo_beca_nombre}${porcentaje}.${avisoPlan}`,
    );
    if (!confirmado) return;
    setProcesandoBeca(true);
    try {
      await deleteBecaActiva(student.id, true);
      await refrescarFichaMatricula(student.id);
      showToast("Condición actualizada a estudiante Regular");
    } catch (err) {
      showToast(obtenerDetalleError(err, "No se pudo cambiar la condición a Regular."), "error");
    } finally {
      setProcesandoBeca(false);
    }
  };

  const handleSubirDocumentoBeca = async (file: File) => {
    if (!student) return;
    setSubiendoDocBeca(true);
    try {
      await uploadBecaActivaDocumento(student.id, file);
      await refrescarFichaMatricula(student.id);
      showToast("Documento de beca cargado correctamente");
    } catch (err) {
      showToast(obtenerDetalleError(err, "No se pudo subir el documento de beca."), "error");
    } finally {
      setSubiendoDocBeca(false);
    }
  };

  const abrirModalAsignarBeca = () => {
    if (!student) return;
    const primero = tiposBeca[0];
    setBecaFormTipoId(primero?.id ?? "");
    setBecaFormPorcentaje(Number(primero?.porcentaje_descuento || 50));
    setBecaFormArchivo(null);
    setModalAsignarBeca(true);
  };

  const handleGuardarBecaAsignada = async () => {
    if (!student) return;
    if (!becaFormTipoId) {
      showToast("Seleccioná el tipo de beca.", "error");
      return;
    }
    setProcesandoBeca(true);
    try {
      await upsertBecaActiva(student.id, Number(becaFormTipoId), becaFormPorcentaje);
      if (becaFormArchivo) {
        try {
          await uploadBecaActivaDocumento(student.id, becaFormArchivo);
        } catch (err) {
          showToast(obtenerDetalleError(err, "Beca asignada, pero no se pudo subir el documento."), "error");
        }
      }
      await refrescarFichaMatricula(student.id);
      setModalAsignarBeca(false);
      showToast("Condición actualizada a Becado");
    } catch (err) {
      showToast(obtenerDetalleError(err, "No se pudo asignar la beca."), "error");
    } finally {
      setProcesandoBeca(false);
    }
  };

  const cargarPensum = async (item: CarreraActivaItem) => {
    setLoadingPensum(true);
    setFormError(null);
    try {
      const items = await fetchPensum({ carrera_id: item.id });
      const grupos = agruparPensum(items);
      setPensumGroups(grupos);
      setSelectedLevelId(grupos[0]?.nivel_id ?? null);
      setSelection(new Set());
      setSelectedHorarioIds(new Set());
      if (grupos.length === 0) {
        setFormError("Esta carrera no tiene materias cargadas en la malla activa.");
      }
    } catch {
      setFormError("No se pudo cargar la malla curricular de la carrera.");
    } finally {
      setLoadingPensum(false);
    }
  };

  const elegirCarrera = (item: CarreraActivaItem) => {
    setCareer(item);
    setCareerQuery(item.nombre);
    void cargarPensum(item);
  };

  const abrirWizard = () => {
    setWizardOpen(true);
    setStep(1);
    setStudent(null);
    setStudentQuery("");
    setSuggestions([]);
    setShowSuggest(false);
    setCareer(null);
    setCareerQuery("");
    setPensumGroups([]);
    setSelection(new Set());
    setSelectedHorarioIds(new Set());
    setPlanificacion([]);
    setSelectedLevelId(null);
    setResult(null);
    setFormError(null);
    setDeudaInfo(null);
    setVerificandoDeuda(false);
    setFichaMatricula(null);
    setGestionSeleccionadaId(null);
    setCargandoFichaMatricula(false);
    setModalAsignarBeca(false);
    setBecaFormArchivo(null);
    fichaRequestRef.current += 1;
    const actual = periodos.find((periodo) => periodo.actual) ?? periodos[0];
    if (actual) setPeriodId(actual.id);
  };

  const cerrarWizard = () => {
    setWizardOpen(false);
    setSelectedHorarioIds(new Set());
    setResult(null);
    setFormError(null);
    setDeudaInfo(null);
    setVerificandoDeuda(false);
    setFichaMatricula(null);
    setGestionSeleccionadaId(null);
    setCargandoFichaMatricula(false);
    setModalAsignarBeca(false);
    setBecaFormArchivo(null);
    fichaRequestRef.current += 1;
  };

  const avanzarAPaso2 = () => {
    setFormError(null);
    if (!student) {
      setFormError("Seleccioná un estudiante para continuar.");
      return;
    }
    setStep(2);
  };

  const autoSeleccionarHorarios = (materiaIds: number[], preferTurnoId?: number | "") => {
    setSelectedHorarioIds((prev) => {
      const next = new Set(prev);
      const targetTurno = preferTurnoId !== undefined && preferTurnoId !== ""
        ? Number(preferTurnoId)
        : (turnoId !== "" ? Number(turnoId) : null);
      for (const id of materiaIds) {
        const opciones = horariosPorMateria.get(id) ?? [];
        if (opciones.length > 0) {
          // Si hay turno preferido, buscar la opción de ese turno primero (con o sin docente)
          let elegida = targetTurno ? opciones.find((o) => o.turno_id === targetTurno) : null;
          if (!elegida) {
            elegida = opciones[0];
          }
          if (elegida) {
            // Limpiar otras opciones de esta misma materia para evitar choques
            for (const o of opciones) {
              next.delete(o.id);
            }
            next.add(elegida.id);
          }
        }
      }
      return next;
    });
  };

  const avanzarAPaso3 = () => {
    setFormError(null);
    if (!career) {
      setFormError("Seleccioná una carrera para continuar.");
      return;
    }
    if (periodId === "") {
      setFormError("Seleccioná un período académico.");
      return;
    }
    if (selectedLevelId === null) {
      setFormError("Seleccioná un semestre o año.");
      return;
    }
    const grupo = pensumGroups.find((item) => item.nivel_id === selectedLevelId);
    const ids = grupo?.materias.map((materia) => materia.asignatura_id) ?? [];
    if (ids.length === 0) {
      setFormError("El nivel seleccionado no tiene materias en la malla.");
      return;
    }
    setSelection(new Set(ids));
    autoSeleccionarHorarios(ids);
    setStep(3);
  };

  const quitarHorariosDeMaterias = (ids: number[]) => {
    setSelectedHorarioIds((prev) => {
      const next = new Set(prev);
      for (const id of ids) {
        for (const horario of horariosPorMateria.get(id) ?? []) {
          next.delete(horario.id);
        }
      }
      return next;
    });
  };

  const toggleGrupo = (grupo: GrupoPensum) => {
    const ids = grupo.materias.map((materia) => materia.asignatura_id);
    const todos = ids.length > 0 && ids.every((id) => selection.has(id));
    setSelection((prev) => {
      const next = new Set(prev);
      if (todos) ids.forEach((id) => next.delete(id));
      else ids.forEach((id) => next.add(id));
      return next;
    });
    if (todos) {
      quitarHorariosDeMaterias(ids);
    } else {
      autoSeleccionarHorarios(ids);
    }
  };

  const toggleMateria = (materia: PensumItem) => {
    const id = materia.asignatura_id;
    const activa = selection.has(id);
    setSelection((prev) => {
      const next = new Set(prev);
      if (activa) next.delete(id);
      else next.add(id);
      return next;
    });
    if (activa) {
      quitarHorariosDeMaterias([id]);
    } else {
      autoSeleccionarHorarios([id]);
    }
  };

  const toggleHorario = (asignaturaId: number, horarioId: number) => {
    const horariosDeMateria = horariosPorMateria.get(asignaturaId) ?? [];
    setSelectedHorarioIds((prev) => {
      const next = new Set(prev);
      if (next.has(horarioId)) {
        next.delete(horarioId);
      } else {
        for (const h of horariosDeMateria) {
          next.delete(h.id);
        }
        next.add(horarioId);
      }
      return next;
    });
    setSelection((prev) => {
      if (prev.has(asignaturaId)) return prev;
      const next = new Set(prev);
      next.add(asignaturaId);
      return next;
    });
  };

  const marcarPorTurno = (turnoFiltro: "mañana" | "tarde" | "noche") => {
    if (!grupoSeleccionado) return;
    const nextSel = new Set<number>();
    const nextHor = new Set<number>();
    for (const mat of grupoSeleccionado.materias) {
      const list = horariosPorMateria.get(mat.asignatura_id) ?? [];
      const match = list.find((h) =>
        String(h.turno_nombre || "").toLowerCase().includes(turnoFiltro)
      );
      if (match) {
        nextSel.add(mat.asignatura_id);
        nextHor.add(match.id);
      }
    }
    setSelection(nextSel);
    setSelectedHorarioIds(nextHor);
  };

  const limpiarSeleccion = () => {
    setSelection(new Set());
    setSelectedHorarioIds(new Set());
  };

  const confirmarMatricula = async () => {
    setFormError(null);
    if (!student || !career || periodId === "" || selection.size === 0) {
      setFormError("Faltan datos para confirmar la matrícula.");
      return;
    }
    setSaving(true);
    try {
      const response = await inscribirMatricula({
        estudiante_id: student.id,
        carrera_id: career.id,
        periodo_academico_id: Number(periodId),
        asignatura_ids: Array.from(selection),
        nivel_academico_id: selectedLevelId,
        turno_id: turnoId !== "" ? Number(turnoId) : null,
        grupo_id: grupoId !== "" ? Number(grupoId) : null,
        selecciones: Array.from(selection).map((asignaturaId) => ({
          asignatura_id: asignaturaId,
          horario_ids: (horariosPorMateria.get(asignaturaId) ?? [])
            .filter((horario) => selectedHorarioIds.has(horario.id))
            .map((horario) => horario.id),
        })),
      });
      setResult(response);
      setStep(3);
      void load(1);
      setPage(1);
      showToast("Matrícula registrada");
    } catch (err: unknown) {
      const detail = (err as { response?: { data?: { detail?: string } } })?.response?.data?.detail;
      setFormError(detail ?? "No se pudo registrar la matrícula.");
    } finally {
      setSaving(false);
    }
  };

  const descargarKardex = async () => {
    if (!result) return;
    try {
      await downloadKardexPdf(result.matriculacion_id, result.numero_matricula);
    } catch {
      showToast("No se pudo generar el kardex.", "error");
    }
  };

  const exportarReporte = async () => {
    setExportando(true);
    const params = new URLSearchParams();
    if (searchDebounced) params.set("search", searchDebounced);
    if (carreraFiltro !== "" && carreraFiltro !== null) params.set("carrera_id", String(carreraFiltro));
    if (carreraFiltro === null) params.set("cursos_libres", "true");
    if (periodoFiltro) params.set("periodo_academico_id", String(periodoFiltro));
    if (fechaDesde) params.set("fecha_desde", fechaDesde);
    if (fechaHasta) params.set("fecha_hasta", fechaHasta);
    try {
      const response = await api.get(`/reportes/matriculaciones/pdf?${params.toString()}`, { responseType: "blob" });
      const href = URL.createObjectURL(new Blob([response.data as BlobPart], { type: "application/pdf" }));
      const anchor = document.createElement("a");
      anchor.href = href;
      anchor.download = "reporte_matriculaciones.pdf";
      anchor.click();
      URL.revokeObjectURL(href);
    } catch {
      setError("No se pudo generar el reporte.");
    } finally {
      setExportando(false);
    }
  };

  const guardarEdicion = async () => {
    if (!editItem) return;
    setEditSaving(true);
    setEditError(null);
    try {
      await updateMatriculacion(editItem.id, {
        estado_inscripcion_id: editEstado !== "" ? Number(editEstado) : null,
      });
      setEditItem(null);
      void load();
      showToast("Estado de la inscripción actualizado");
    } catch {
      setEditError("No se pudo actualizar la inscripción.");
    } finally {
      setEditSaving(false);
    }
  };

  const eliminarInscripcion = async () => {
    if (!confirmDelete) return;
    setDeleting(true);
    try {
      await deleteMatriculacion(confirmDelete.matriculacion_id || confirmDelete.id);
      setConfirmDelete(null);
      void load();
      showToast("Matrícula eliminada exitosamente");
    } catch {
      setError("No se pudo eliminar la matrícula.");
      setConfirmDelete(null);
    } finally {
      setDeleting(false);
    }
  };

  const periodoActual = periodos.find((periodo) => periodo.id === periodId);
  const [horariosResumen, setHorariosResumen] = useState<Record<string, number>>({});

  useEffect(() => {
    if (!periodId) {
      setHorariosResumen({});
      return;
    }
    api
      .get<Record<string, number>>("/matriculaciones/resumen-horarios", { params: { periodo_id: periodId } })
      .then((res) => setHorariosResumen(res.data || {}))
      .catch(() => setHorariosResumen({}));
  }, [periodId]);
  const regimenPeriodo = (() => {
    const mod = (periodoActual?.modalidad_nombre || periodoActual?.nombre || "").toUpperCase();
    if (mod.includes("ANUAL")) return "ANUAL";
    if (mod.includes("MODU")) return "MODULAR";
    if (mod.includes("SEMEST")) return "SEMESTRAL";
    return "";
  })();

  const carrerasFiltradas = careers.filter((item) => {
    const matchRegimen =
      !regimenPeriodo ||
      (item.modalidad || "").toUpperCase().includes(regimenPeriodo);
    const matchQuery =
      !careerQuery ||
      item.nombre.toLowerCase().includes(careerQuery.toLowerCase()) ||
      (item.facultad ?? "").toLowerCase().includes(careerQuery.toLowerCase()) ||
      item.codigo.toLowerCase().includes(careerQuery.toLowerCase());
    return matchRegimen && matchQuery;
  });

  const totalSeleccionadas = selection.size;
  const grupoSeleccionado = pensumGroups.find((grupo) => grupo.nivel_id === selectedLevelId);

  const horariosPorMateria = useMemo(() => {
    const mapa = new Map<number, HorarioOpcion[]>();
    for (const materia of planificacion) {
      const opciones = new Map<number, HorarioOpcion>();
      for (const grupo of materia.grupos) {
        const agregar = (horario: {
          id: number;
          dia_semana: number;
          hora_inicio: string;
          hora_fin: string;
        }) => {
          if (opciones.has(horario.id)) return;
          opciones.set(horario.id, {
            id: horario.id,
            oferta_id: grupo.oferta_id,
            turno_id: grupo.turno_id,
            turno_nombre: grupo.turno_nombre,
            grupo_id: grupo.grupo_id,
            grupo_nombre: grupo.grupo_nombre,
            cupo_maximo: grupo.cupo_maximo ?? null,
            total_inscritos: grupo.total_inscritos ?? 0,
            dia_semana: horario.dia_semana,
            hora_inicio: horario.hora_inicio.slice(0, 5),
            hora_fin: horario.hora_fin.slice(0, 5),
          });
        };
        for (const horario of grupo.horarios_sin_docente ?? []) agregar(horario);
        for (const docente of grupo.docentes) {
          for (const horario of docente.horarios) agregar(horario);
        }
      }
      mapa.set(
        materia.asignatura_id,
        Array.from(opciones.values()).sort(
          (a, b) => a.dia_semana - b.dia_semana || a.hora_inicio.localeCompare(b.hora_inicio),
        ),
      );
    }
    return mapa;
  }, [planificacion]);

  const nivelesDisponibles = pensumGroups.map((grupo) => ({
    id: grupo.nivel_id,
    nombre: grupo.nivel_nombre,
    total: grupo.materias.length,
    conHorario: grupo.materias.filter((m) => (horariosPorMateria.get(m.asignatura_id) || []).length > 0).length,
  }));

  const resumenTurnoGrupo = useMemo(() => {
    const turnos = new Map<string, number>();
    const grupos = new Map<string, number>();
    for (const [asignaturaId, opciones] of horariosPorMateria) {
      if (!selection.has(asignaturaId)) continue;
      const turnosVistos = new Set<string>();
      const gruposVistos = new Set<string>();
      for (const horario of opciones) {
        if (!selectedHorarioIds.has(horario.id)) continue;
        if (horario.turno_nombre && !turnosVistos.has(horario.turno_nombre)) {
          turnosVistos.add(horario.turno_nombre);
          turnos.set(horario.turno_nombre, (turnos.get(horario.turno_nombre) ?? 0) + 1);
        }
        if (horario.grupo_nombre && !gruposVistos.has(horario.grupo_nombre)) {
          gruposVistos.add(horario.grupo_nombre);
          grupos.set(horario.grupo_nombre, (grupos.get(horario.grupo_nombre) ?? 0) + 1);
        }
      }
    }
    const mayor = (valores: Map<string, number>) =>
      Array.from(valores.entries()).sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;
    return { turno: mayor(turnos), grupo: mayor(grupos) };
  }, [horariosPorMateria, selection, selectedHorarioIds]);

  useEffect(() => {
    if (step === 3 && selection.size > 0 && planificacion.length > 0 && selectedHorarioIds.size === 0) {
      autoSeleccionarHorarios(Array.from(selection));
    }
  }, [planificacion, step, selection]);

  useEffect(() => {
    if (step === 3 && selection.size > 0 && selectedHorarioIds.size === 0 && horariosPorMateria.size > 0) {
      const auto = new Set<number>();
      for (const id of selection) {
        const opciones = horariosPorMateria.get(id) ?? [];
        if (opciones.length > 0) auto.add(opciones[0].id);
      }
      if (auto.size > 0) setSelectedHorarioIds(auto);
    }
  }, [step, selection, horariosPorMateria, selectedHorarioIds.size]);

  return (
    <section className="space-y-4 pb-8">
      <PageHeader
        eyebrow="Operación"
        title="Matriculaciones"
        description="Buscá al estudiante, seleccioná la carrera y el nivel, inscribí las materias de la malla y generá el kardex oficial."
        action={
          <button type="button" className="app-btn app-btn-primary" onClick={abrirWizard}>
            <Plus size={14} />
            Nueva matrícula
          </button>
        }
      />

      <div className="app-card p-4">
        <div className="flex flex-wrap items-end gap-2">
          <div className="min-w-[220px] flex-1">
            <label className="app-label">Buscar</label>
            <div className="relative">
              <Search size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                className="app-input pl-8"
                placeholder="Alumno, CI o materia..."
                value={search}
                onChange={(event) => handleSearch(event.target.value)}
              />
            </div>
          </div>
          <div className="w-full sm:w-56">
            <label className="app-label">Carrera</label>
            <select
              className="app-input"
              value={carreraFiltro === null ? "libres" : String(carreraFiltro)}
              onChange={(event) => {
                const value = event.target.value;
                setCarreraFiltro(value === "" ? "" : value === "libres" ? null : Number(value));
              }}
            >
              <option value="">Todas las carreras</option>
              <option value="libres">Cursos libres</option>
              {carreras.map((item) => (
                <option key={item.id} value={item.id}>{item.nombre}</option>
              ))}
            </select>
          </div>
          <div className="w-full sm:w-44">
            <label className="app-label">Período</label>
            <select
              className="app-input"
              value={periodoFiltro}
              onChange={(event) => setPeriodoFiltro(event.target.value ? Number(event.target.value) : "")}
            >
              <option value="">Todos los períodos</option>
              {periodos.map((periodo) => (
                <option key={periodo.id} value={periodo.id}>{periodo.nombre}</option>
              ))}
            </select>
          </div>
          <div className="w-full sm:w-36">
            <label className="app-label">Desde</label>
            <input type="date" className="app-input" value={fechaDesde} onChange={(event) => setFechaDesde(event.target.value)} />
          </div>
          <div className="w-full sm:w-36">
            <label className="app-label">Hasta</label>
            <input type="date" className="app-input" value={fechaHasta} onChange={(event) => setFechaHasta(event.target.value)} />
          </div>
          <button
            type="button"
            className="app-btn app-btn-secondary sm:ml-auto"
            onClick={() => void exportarReporte()}
            disabled={exportando}
          >
            <Download size={14} />
            {exportando ? "Generando..." : "Reporte PDF"}
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-[12px] text-red-700">{error}</div>
      )}

      <div className="app-card overflow-hidden">
        <div className="app-card-head">
          <div>
            <h2 className="app-card-title">Matrículas registradas</h2>
            <p className="app-card-sub">{meta.total} matrícula{meta.total !== 1 ? "s" : ""}</p>
          </div>
        </div>

        {loading ? (
          <div className="px-4 py-10 text-center text-[12.5px] text-slate-400">Cargando...</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full text-left text-sm">
              <thead>
                <tr>
                  <th>Nº Matrícula</th>
                  <th>Fecha</th>
                  <th>Estudiante</th>
                  <th>Carrera / Período</th>
                  <th>Materias inscritas</th>
                  <th>Tipo / Pago</th>
                  <th className="text-right">Acciones</th>
                </tr>
              </thead>
              <tbody>
                {rows.length === 0 && (
                  <tr>
                    <td colSpan={7} className="py-10 text-center text-[12.5px] text-slate-400">
                      No hay matrículas registradas para los filtros seleccionados.
                    </td>
                  </tr>
                )}
                {rows.map((item) => {
                  const cantMaterias = item.total_materias ?? item.materias?.length ?? 1;
                  return (
                    <tr key={item.id} className="hover:bg-slate-50/60 transition-colors">
                      <td className="whitespace-nowrap">
                        <span className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-mono font-semibold bg-blue-50 text-blue-700 border border-blue-200/60">
                          {item.numero_matricula || `MAT-${item.id}`}
                        </span>
                      </td>
                      <td className="whitespace-nowrap text-[11.5px] text-slate-500">
                        {formatFecha(item.fecha_registro)}
                      </td>
                      <td>
                        <p className="text-[12.5px] font-semibold text-slate-900">{item.estudiante_nombre}</p>
                        <p className="text-[10.5px] text-slate-400">{item.codigo_estudiante || "Sin código"}</p>
                      </td>
                      <td>
                        <p className="text-[12px] font-medium text-slate-700">{item.carrera_nombre ?? "—"}</p>
                        <p className="text-[10.5px] text-slate-400">{item.periodo}</p>
                      </td>
                      <td>
                        <div className="flex flex-col items-start gap-1">
                          <button
                            type="button"
                            onClick={() => setViewMateriasItem(item)}
                            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200/80 hover:bg-emerald-100 transition-colors"
                            title="Ver listado de materias cursadas"
                          >
                            <BookOpen size={12} className="text-emerald-600" />
                            <span>{cantMaterias} materia{cantMaterias !== 1 ? "s" : ""}</span>
                          </button>
                          {item.asignatura_nombre && (
                            <p className="text-[10.5px] text-slate-400 max-w-[210px] truncate" title={item.asignatura_nombre}>
                              {item.asignatura_nombre}
                            </p>
                          )}
                        </div>
                      </td>
                      <td>
                        <div className="flex flex-col gap-1 items-start">
                          <span className="app-badge app-badge-info text-[10px]">
                            {item.tipo_inscripcion || "NUEVO"}
                          </span>
                          <span className="text-[10.5px] text-slate-500 font-medium">
                            {item.estado_pago_nombre || "Pendiente"}
                          </span>
                        </div>
                      </td>
                      <td>
                        <div className="flex justify-end gap-1">
                          <button
                            type="button"
                            className="grid h-7 w-7 place-items-center rounded-md border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 hover:text-slate-900 transition-colors"
                            title="Ver materias inscritas"
                            aria-label="Ver materias inscritas"
                            onClick={() => setViewMateriasItem(item)}
                          >
                            <Eye size={13} />
                          </button>
                          {(item.matriculacion_id || item.id) && (
                            <button
                              type="button"
                              className="grid h-7 w-7 place-items-center rounded-md border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 hover:text-slate-900 transition-colors"
                              title="Descargar programación estudiantil PDF"
                              aria-label="Descargar programación estudiantil PDF"
                              onClick={() => void downloadKardexPdf(item.matriculacion_id || item.id, item.numero_matricula)}
                            >
                              <FileText size={13} />
                            </button>
                          )}
                          <button
                            type="button"
                            className="grid h-7 w-7 place-items-center rounded-md border border-red-200 bg-white text-red-600 hover:bg-red-50 transition-colors"
                            title="Eliminar matrícula"
                            aria-label="Eliminar matrícula"
                            onClick={() => setConfirmDelete(item)}
                          >
                            <Trash2 size={13} />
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

        <div className="px-4 pb-3">
          <PaginationControls
            page={page}
            totalPages={meta.total_pages}
            total={meta.total}
            onPrev={() => setPage((current) => Math.max(current - 1, 1))}
            onNext={() => setPage((current) => (current < meta.total_pages ? current + 1 : current))}
          />
        </div>
      </div>

      {/* ── Asistente de matrícula ─────────────────────────────────────────── */}
      {wizardOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-2 sm:p-4">
          <div className="flex h-[94vh] max-h-[96vh] w-full max-w-6xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl border border-slate-200">
            <div className="flex items-start justify-between gap-4 border-b border-slate-200 px-6 py-4">
              <div>
                <p className="pg-eyebrow">Matriculación</p>
                <h2 className="text-[18px] font-semibold text-slate-900">
                  {result ? "Matrícula registrada" : "Nueva matrícula"}
                </h2>
                <p className="mt-0.5 text-[11.5px] text-slate-500">
                  Estudiante → carrera y nivel → materias de la malla.
                </p>
              </div>
              <button type="button" className="app-btn app-btn-ghost h-8 w-8 p-0" onClick={cerrarWizard} aria-label="Cerrar">
                <X size={16} />
              </button>
            </div>

            {!result && (
              <div className="flex items-center gap-2 border-b border-slate-100 bg-slate-50/60 px-5 py-2.5">
                {[1, 2, 3].map((number) => (
                  <div key={number} className="flex items-center gap-2">
                    <span
                      className={`grid h-5 w-5 place-items-center rounded-full text-[10px] font-bold ${
                        step >= number ? "bg-[#dc661f] text-white" : "bg-slate-200 text-slate-500"
                      }`}
                    >
                      {step > number ? "✓" : number}
                    </span>
                    <span className={`text-[11px] font-semibold ${step >= number ? "text-slate-800" : "text-slate-400"}`}>
                      {number === 1 ? "Estudiante" : number === 2 ? "Carrera y nivel" : "Materias"}
                    </span>
                    {number < 3 && <ChevronRight size={13} className="text-slate-300" />}
                  </div>
                ))}
              </div>
            )}

            <div className="flex-1 overflow-y-auto px-5 py-4">
              {result ? (
                <div className="mx-auto max-w-2xl space-y-4 py-2 text-center">
                  <div className="mx-auto grid h-12 w-12 place-items-center rounded-full bg-emerald-50 text-emerald-600">
                    <CheckCircle2 size={24} />
                  </div>
                  <div>
                    <h3 className="text-[16px] font-semibold text-slate-900">Matrícula completada</h3>
                    <p className="mt-1 text-[12px] text-slate-500">
                      {result.creadas} materia{result.creadas !== 1 ? "s" : ""} inscripta{result.creadas !== 1 ? "s" : ""}
                      {result.omitidas > 0 ? ` · ${result.omitidas} ya existían` : ""}
                    </p>
                  </div>

                  <div className="mx-auto w-full max-w-md rounded-lg border border-slate-200 bg-slate-50 px-4 py-3 text-left">
                    <div className="flex items-center justify-between gap-3">
                      <span className="text-[10px] font-bold uppercase tracking-[0.1em] text-slate-400">N° de matrícula</span>
                      <span className="font-mono text-[12.5px] font-semibold text-slate-900">{result.numero_matricula}</span>
                    </div>
                    <div className="mt-2 flex items-center justify-between gap-3">
                      <span className="text-[10px] font-bold uppercase tracking-[0.1em] text-slate-400">Estudiante</span>
                      <span className="text-[12px] font-medium text-slate-700">{result.estudiante.nombre_completo}</span>
                    </div>
                    <div className="mt-2 flex items-center justify-between gap-3">
                      <span className="text-[10px] font-bold uppercase tracking-[0.1em] text-slate-400">Carrera</span>
                      <span className="text-[12px] font-medium text-slate-700">{result.carrera.nombre}</span>
                    </div>
                    <div className="mt-2 flex items-center justify-between gap-3">
                      <span className="text-[10px] font-bold uppercase tracking-[0.1em] text-slate-400">Período</span>
                      <span className="text-[12px] font-medium text-slate-700">{result.periodo.nombre}</span>
                    </div>
                  </div>

                  <div className="mx-auto max-w-md rounded-lg border border-slate-200 text-left">
                    <p className="border-b border-slate-100 bg-slate-50 px-4 py-2 text-[10px] font-bold uppercase tracking-[0.1em] text-slate-400">
                      Materias inscritas
                    </p>
                    <div className="max-h-52 divide-y divide-slate-100 overflow-y-auto">
                      {result.materias.map((materia) => (
                        <div key={materia.asignatura_id} className="flex items-center justify-between gap-3 px-4 py-2">
                          <div>
                            <p className="text-[12px] font-medium text-slate-800">{materia.nombre}</p>
                            <p className="text-[10.5px] text-slate-400">
                              {materia.codigo}{materia.nivel ? ` · ${materia.nivel}` : ""}
                            </p>
                          </div>
                          <CheckCircle2 size={14} className="text-emerald-600" />
                        </div>
                      ))}
                    </div>
                  </div>

                  <p className="text-[11px] text-slate-400">
                    El turno y grupo se asignan posteriormente en Períodos y Horarios.
                  </p>

                  <div className="flex flex-wrap justify-center gap-2 pt-1">
                    <button type="button" className="app-btn app-btn-primary" onClick={() => void descargarKardex()}>
                      <FileText size={14} />
                      Descargar programación estudiantil PDF
                    </button>
                    <button type="button" className="app-btn app-btn-secondary" onClick={abrirWizard}>
                      Nueva matrícula
                    </button>
                    <button type="button" className="app-btn app-btn-ghost" onClick={cerrarWizard}>
                      Cerrar
                    </button>
                  </div>
                </div>
              ) : step === 1 ? (
                <div className="mx-auto w-full max-w-4xl space-y-5 py-2">
                  <div>
                    <label className="app-label">Buscar estudiante</label>
                    <div className="relative">
                      <Search size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                      <input
                        className="app-input pl-8"
                        placeholder="Nombre, cédula o código del estudiante..."
                        value={studentQuery}
                        onChange={(event) => buscarEstudiantes(event.target.value)}
                        onFocus={() => setShowSuggest(true)}
                        onBlur={() => setTimeout(() => setShowSuggest(false), 150)}
                        autoFocus
                      />
                      {showSuggest && suggestions.length > 0 && (
                        <div className="absolute left-0 right-0 top-full z-20 mt-1 max-h-[500px] overflow-y-auto rounded-xl border border-slate-200 bg-white shadow-2xl divide-y divide-slate-100">
                          {suggestions.map((item) => (
                            <button
                              type="button"
                              key={item.id}
                              className="flex w-full items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-slate-50"
                              onMouseDown={(event) => {
                                event.preventDefault();
                                elegirEstudiante(item);
                              }}
                            >
                              {item.foto_perfil_url ? (
                                <img src={resolveUploadUrl(item.foto_perfil_url) ?? undefined} alt="" className="h-8 w-8 rounded-md object-cover" />
                              ) : (
                                <span className="grid h-8 w-8 place-items-center rounded-md bg-slate-100 text-[10px] font-bold text-slate-500">
                                  {item.nombre_completo.charAt(0)}
                                </span>
                              )}
                              <span className="min-w-0 flex-1">
                                <span className="block truncate text-[12.5px] font-semibold text-slate-800">{item.nombre_completo}</span>
                                <span className="block text-[10.5px] text-slate-400">
                                  {[item.codigo_estudiante, item.cedula_identidad, item.carrera_nombre].filter(Boolean).join(" · ")}
                                </span>
                              </span>
                              <span className="app-badge app-badge-neutral">{item.estado_estudiante ?? "Sin estado"}</span>
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>

                  {student ? (
                    <>
                    <div className="rounded-lg border border-slate-200 bg-slate-50/60 p-4">
                      <div className="flex items-start gap-3">
                        {student.foto_perfil_url ? (
                          <img src={resolveUploadUrl(student.foto_perfil_url) ?? undefined} alt="" className="h-14 w-14 rounded-lg object-cover" />
                        ) : (
                          <span className="grid h-14 w-14 place-items-center rounded-lg bg-white text-slate-400">
                            <UserRound size={22} />
                          </span>
                        )}
                        <div className="min-w-0 flex-1">
                          <p className="text-[14px] font-semibold text-slate-900">{student.nombre_completo}</p>
                          <p className="mt-0.5 text-[11.5px] text-slate-500">
                            {[student.codigo_estudiante, student.cedula_identidad].filter(Boolean).join(" · ") || "Sin código ni CI"}
                          </p>
                          <div className="mt-1.5 flex flex-wrap gap-1.5">
                            <span className="app-badge app-badge-neutral">{student.estado_estudiante ?? "Sin estado"}</span>
                            {student.carrera_nombre && <span className="app-badge app-badge-brand">{student.carrera_nombre}</span>}
                            {cargandoFichaMatricula ? (
                              <span className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-white px-2.5 py-0.5 text-[10.5px] font-bold text-slate-500">
                                <span className="h-3 w-3 animate-spin rounded-full border-2 border-slate-400 border-t-transparent" />
                                Consultando beca...
                              </span>
                            ) : fichaMatricula ? (
                              fichaMatricula.es_becado ? (
                                <span
                                  className="inline-flex items-center gap-1 rounded-full border border-amber-300 bg-amber-50 px-2.5 py-0.5 text-[10.5px] font-bold text-amber-800"
                                  title={
                                    fichaMatricula.beca
                                      ? `${fichaMatricula.beca.tipo_beca_nombre}${fichaMatricula.beca.observacion ? ` · ${fichaMatricula.beca.observacion}` : ""}`
                                      : "Estudiante becado"
                                  }
                                >
                                  <GraduationCap size={12} />
                                  Becado · {fichaMatricula.beca?.tipo_beca_nombre ?? "Beca activa"}
                                  {fichaMatricula.beca?.porcentaje_real
                                    ? ` (${Math.round(fichaMatricula.beca.porcentaje_real)}%)`
                                    : ""}
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-white px-2.5 py-0.5 text-[10.5px] font-bold text-slate-600">
                                  Regular · No becado
                                </span>
                              )
                            ) : null}
                          </div>
                        </div>
                      </div>

                      {/* Condición de beca: documento de respaldo y cambio a Regular/Becado */}
                      {fichaMatricula && (
                        <div
                          className={`mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border p-3 ${
                            fichaMatricula.es_becado
                              ? "border-amber-200 bg-amber-50/60"
                              : "border-slate-200 bg-slate-50"
                          }`}
                        >
                          <div className="flex min-w-0 items-center gap-2">
                            <span
                              className={`grid h-8 w-8 shrink-0 place-items-center rounded-lg ${
                                fichaMatricula.es_becado
                                  ? "bg-amber-100 text-amber-700"
                                  : "border border-slate-200 bg-white text-slate-500"
                              }`}
                            >
                              <GraduationCap size={15} />
                            </span>
                            <div className="min-w-0">
                              <p className="text-[11.5px] font-bold text-slate-800">
                                {fichaMatricula.es_becado && fichaMatricula.beca
                                  ? `Becado · ${fichaMatricula.beca.tipo_beca_nombre}${
                                      fichaMatricula.beca.porcentaje_real
                                        ? ` (${Math.round(fichaMatricula.beca.porcentaje_real)}%)`
                                        : ""
                                    }`
                                  : "Estudiante Regular · Sin beca activa"}
                              </p>
                              {fichaMatricula.es_becado && fichaMatricula.beca && (
                                <p className="truncate text-[10.5px] text-slate-500">
                                  {fichaMatricula.beca.periodo_nombre
                                    ? `Gestión: ${fichaMatricula.beca.periodo_nombre} · `
                                    : ""}
                                  {fichaMatricula.beca.documento_url
                                    ? "Documento de respaldo adjunto"
                                    : "Documento de respaldo pendiente"}
                                  {fichaMatricula.beca.aplicada_en_plan ? " · Aplicada en plan de pagos" : ""}
                                </p>
                              )}
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center gap-1.5">
                            {fichaMatricula.es_becado && fichaMatricula.beca ? (
                              <>
                                {fichaMatricula.beca.documento_url && (
                                  <a
                                    href={resolveUploadUrl(fichaMatricula.beca.documento_url) ?? "#"}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="inline-flex items-center gap-1 rounded-lg border border-amber-300 bg-white px-2.5 py-1.5 text-[11px] font-bold text-amber-800 hover:bg-amber-50 transition-colors"
                                  >
                                    <FileText size={12} />
                                    Ver PDF beca
                                  </a>
                                )}
                                <label
                                  className={`inline-flex cursor-pointer items-center gap-1 rounded-lg border border-amber-300 bg-white px-2.5 py-1.5 text-[11px] font-bold text-amber-800 hover:bg-amber-50 transition-colors ${
                                    subiendoDocBeca ? "pointer-events-none opacity-60" : ""
                                  }`}
                                >
                                  {subiendoDocBeca ? (
                                    <Loader2 size={12} className="animate-spin" />
                                  ) : (
                                    <Upload size={12} />
                                  )}
                                  {subiendoDocBeca
                                    ? "Subiendo..."
                                    : fichaMatricula.beca.documento_url
                                      ? "Reemplazar PDF"
                                      : "Subir PDF beca"}
                                  <input
                                    type="file"
                                    accept=".pdf,image/*"
                                    className="hidden"
                                    disabled={subiendoDocBeca}
                                    onChange={(event) => {
                                      const file = event.target.files?.[0];
                                      if (file) void handleSubirDocumentoBeca(file);
                                      event.currentTarget.value = "";
                                    }}
                                  />
                                </label>
                                <button
                                  type="button"
                                  onClick={() => void handleCambiarARegular()}
                                  disabled={procesandoBeca}
                                  className="inline-flex items-center gap-1 rounded-lg border border-red-300 bg-white px-2.5 py-1.5 text-[11px] font-bold text-red-700 hover:bg-red-50 transition-colors disabled:opacity-50"
                                  title="Desactivar la beca activa y dejar al estudiante como Regular"
                                >
                                  {procesandoBeca && <Loader2 size={12} className="animate-spin" />}
                                  {procesandoBeca ? "Cambiando..." : "Pasar a Regular"}
                                </button>
                              </>
                            ) : (
                              <button
                                type="button"
                                onClick={abrirModalAsignarBeca}
                                className="inline-flex items-center gap-1 rounded-lg border border-amber-300 bg-amber-50 px-2.5 py-1.5 text-[11px] font-bold text-amber-800 hover:bg-amber-100 transition-colors"
                              >
                                <Plus size={12} />
                                Asignar beca
                              </button>
                            )}
                          </div>
                        </div>
                      )}

                      {/* Estado Financiero en Caja */}
                      {verificandoDeuda ? (
                        <div className="mt-3 flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs text-slate-500">
                          <div className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-orange-500 border-t-transparent" />
                          <span>Consultando balance y estado de deudas en Caja...</span>
                        </div>
                      ) : deudaInfo && deudaInfo.tiene_deuda ? (
                        <div className="mt-3 rounded-xl border border-amber-300 bg-amber-50 p-4 text-xs text-amber-950 shadow-sm space-y-2.5">
                          <div className="flex items-center gap-2 font-bold text-amber-800">
                            <AlertTriangle size={16} />
                            <span>Aviso Financiero: Deuda Pendiente de Gestión Anterior</span>
                          </div>
                          <p className="leading-relaxed">
                            El estudiante registra un saldo pendiente total de{" "}
                            <strong className="text-amber-900 font-extrabold text-sm">
                              Bs. {deudaInfo.total_deuda.toFixed(2)}
                            </strong>
                            {deudaInfo.tiene_deuda_anterior ? " (de gestiones anteriores)" : ""}.{" "}
                            Puede <strong>matricularse normalmente</strong> en esta gestión; el saldo pendiente quedará disponible en{" "}
                            <strong>Administración de Cajas</strong> para su regularización.
                          </p>
                          <div className="space-y-1.5 border-t border-amber-200 pt-2 text-[11px]">
                            {deudaInfo.detalles.map((d) => (
                              <div key={d.plan_id} className="flex justify-between items-center rounded-lg bg-amber-100/70 px-2.5 py-1 text-slate-800">
                                <span className="font-medium">• {d.periodo_nombre} ({d.carrera_nombre})</span>
                                <span className="font-bold text-amber-900 font-mono">
                                  Bs. {d.saldo.toFixed(2)} ({d.cuotas_adeudadas} cuota{d.cuotas_adeudadas !== 1 ? "s" : ""})
                                </span>
                              </div>
                            ))}
                          </div>
                        </div>
                      ) : deudaInfo && !deudaInfo.tiene_deuda ? (
                        <div className="mt-3 rounded-xl border border-emerald-200 bg-emerald-50/70 p-3 text-xs text-emerald-800 flex items-center gap-2">
                          <CheckCircle2 size={16} className="text-emerald-600 shrink-0" />
                          <span className="font-medium">Estado financiero al día en Caja: Habilitado para matriculación sin deuda previa.</span>
                        </div>
                      ) : null}

                      {/* Aviso independiente de Deuda Histórica (Importada de gestiones antiguas) */}
                      {!verificandoDeuda && deudaInfo && deudaInfo.tiene_deuda_historica ? (
                        <div className="mt-2.5 rounded-xl border border-rose-300 bg-rose-50/90 p-3.5 text-xs text-rose-950 shadow-sm space-y-2">
                          <div className="flex items-center gap-2 font-bold text-rose-800">
                            <AlertTriangle size={16} className="shrink-0 text-rose-600" />
                            <span>Aviso de Deuda Histórica (Gestión Antigua)</span>
                          </div>
                          <p className="leading-relaxed">
                            Este estudiante registra una deuda histórica pendiente de{" "}
                            <strong className="text-rose-900 font-extrabold text-sm">
                              Bs. {(deudaInfo.total_deuda_historica ?? 0).toFixed(2)}
                            </strong>
                            . Puede continuar con la matriculación normalmente; esta deuda se gestiona en{" "}
                            <strong>Administración de Cajas → Recuperación de Deuda</strong>.
                          </p>
                          <div className="space-y-1 border-t border-rose-200 pt-2 text-[11px]">
                            {(deudaInfo.deudas_historicas || []).map((dh) => (
                              <div
                                key={dh.id}
                                className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-white/80 px-2.5 py-1.5 text-slate-800 border border-rose-100"
                              >
                                <span className="font-medium">
                                  • Gestión {dh.gestion} — {dh.carrera} ({dh.estado_academico})
                                </span>
                                <span className="font-mono font-bold text-rose-700">
                                  Bs. {dh.saldo.toFixed(2)}
                                  {dh.deuda_pasada_2025 > 0 || dh.saldo_1_2026 > 0 || dh.saldo_2_2026 > 0 ? (
                                    <span className="ml-1.5 font-normal text-[10px] text-slate-500">
                                      ({dh.deuda_pasada_2025 > 0 ? `2025: ${dh.deuda_pasada_2025} ` : ""}
                                      {dh.saldo_1_2026 > 0 ? `1/2026: ${dh.saldo_1_2026} ` : ""}
                                      {dh.saldo_2_2026 > 0 ? `2/2026: ${dh.saldo_2_2026}` : ""})
                                    </span>
                                  ) : null}
                                </span>
                              </div>
                            ))}
                          </div>
                        </div>
                      ) : !verificandoDeuda && deudaInfo && !deudaInfo.tiene_deuda_historica ? (
                        <div className="mt-2 rounded-xl border border-slate-200 bg-slate-50/80 px-3 py-2 text-[11px] text-slate-600 flex items-center gap-2">
                          <CheckCircle2 size={14} className="text-slate-400 shrink-0" />
                          <span>Deuda Histórica: Sin deuda antigua registrada.</span>
                        </div>
                      ) : null}
                    </div>

                    {/* Historial académico por gestión y carrera */}
                    {cargandoFichaMatricula ? (
                      <div className="mt-3 flex items-center gap-2 rounded-lg border border-slate-200 bg-white p-4 text-[11.5px] text-slate-500">
                        <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-[#dc661f] border-t-transparent" />
                        <span>Cargando historial académico y condición de beca del estudiante...</span>
                      </div>
                    ) : fichaMatricula ? (
                      <div className="mt-3 rounded-lg border border-slate-200 bg-white p-4">
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <span className="grid h-8 w-8 place-items-center rounded-lg bg-slate-100 text-slate-600">
                              <BookOpen size={16} />
                            </span>
                            <div>
                              <p className="text-[12.5px] font-semibold text-slate-900">Historial académico del estudiante</p>
                              <p className="text-[10.5px] text-slate-500">
                                Notas finales por gestión y carrera. Seleccioná la gestión que querés revisar.
                              </p>
                            </div>
                          </div>
                          <span className="app-badge app-badge-neutral">
                            {fichaMatricula.total_gestiones} gestión{fichaMatricula.total_gestiones !== 1 ? "es" : ""}
                          </span>
                        </div>

                        {fichaMatricula.gestiones.length === 0 ? (
                          <p className="mt-3 rounded-lg border border-dashed border-slate-200 bg-slate-50 px-3 py-2 text-[11.5px] text-slate-500">
                            Sin historial académico registrado en gestiones anteriores para este estudiante.
                          </p>
                        ) : (
                          <>
                            <div className="mt-3 flex flex-wrap items-center gap-1.5">
                              <span className="text-[10px] font-bold uppercase tracking-[0.08em] text-slate-400">Gestión:</span>
                              {fichaMatricula.gestiones.map((gestion) => {
                                const active = gestionSeleccionada?.periodo_id === gestion.periodo_id;
                                return (
                                  <button
                                    key={gestion.periodo_id}
                                    type="button"
                                    onClick={() => setGestionSeleccionadaId(gestion.periodo_id)}
                                    className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-bold transition-colors ${
                                      active
                                        ? "border-[#dc661f] bg-[#fdf1e9] text-[#b84f15]"
                                        : "border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100"
                                    }`}
                                  >
                                    {gestion.periodo_nombre}
                                    {gestion.periodo_actual
                                      ? " · Actual"
                                      : !gestion.periodo_activo
                                        ? " · Cerrada"
                                        : ""}
                                    <span className="font-normal opacity-70">
                                      ({gestion.resumen.con_nota}/{gestion.resumen.total_materias})
                                    </span>
                                  </button>
                                );
                              })}
                            </div>

                            {gestionSeleccionada && (() => {
                              const res = gestionSeleccionada.resumen;
                              const estado = badgeEstadoGestion(res.estado_gestion);
                              return (
                                <div className="mt-3 space-y-3">
                                  <div className="flex flex-wrap items-center gap-1.5">
                                    <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[10.5px] font-bold ${estado.className}`}>
                                      {estado.label}
                                    </span>
                                    <span className="rounded-md border border-slate-200 bg-slate-50 px-1.5 py-0.5 text-[10.5px] font-bold text-slate-600">
                                      {res.total_materias} materia{res.total_materias !== 1 ? "s" : ""}
                                    </span>
                                    <span className="rounded-md border border-emerald-200 bg-emerald-50 px-1.5 py-0.5 text-[10.5px] font-bold text-emerald-700">
                                      {res.aprobadas} aprobada{res.aprobadas !== 1 ? "s" : ""}
                                    </span>
                                    <span className="rounded-md border border-red-200 bg-red-50 px-1.5 py-0.5 text-[10.5px] font-bold text-red-700">
                                      {res.reprobadas} reprobada{res.reprobadas !== 1 ? "s" : ""}
                                    </span>
                                    {res.sin_nota > 0 && (
                                      <span className="rounded-md border border-amber-200 bg-amber-50 px-1.5 py-0.5 text-[10.5px] font-bold text-amber-800">
                                        {res.sin_nota} sin nota
                                      </span>
                                    )}
                                    {res.promedio !== null && (
                                      <span className="rounded-md border border-slate-200 bg-slate-50 px-1.5 py-0.5 text-[10.5px] font-bold text-slate-700">
                                        Promedio: {formatearNotaHistorial(res.promedio)}
                                      </span>
                                    )}
                                  </div>

                                  {gestionSeleccionada.carreras.map((carrera) => (
                                    <div
                                      key={`${gestionSeleccionada.periodo_id}-${carrera.carrera_id ?? carrera.carrera_nombre}`}
                                      className="overflow-hidden rounded-lg border border-slate-200"
                                    >
                                      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-50 px-3 py-2">
                                        <span className="text-[11.5px] font-bold text-slate-800">{carrera.carrera_nombre}</span>
                                        <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-bold">
                                          <span className="rounded-md border border-emerald-200 bg-emerald-50 px-1.5 py-0.5 text-emerald-700">
                                            {carrera.resumen.aprobadas} aprob.
                                          </span>
                                          <span className="rounded-md border border-red-200 bg-red-50 px-1.5 py-0.5 text-red-700">
                                            {carrera.resumen.reprobadas} reprob.
                                          </span>
                                          {carrera.resumen.sin_nota > 0 && (
                                            <span className="rounded-md border border-slate-200 bg-slate-100 px-1.5 py-0.5 text-slate-600">
                                              {carrera.resumen.sin_nota} sin nota
                                            </span>
                                          )}
                                          {carrera.resumen.promedio !== null && (
                                            <span className="rounded-md border border-slate-200 bg-white px-1.5 py-0.5 text-slate-700">
                                              Prom. {formatearNotaHistorial(carrera.resumen.promedio)}
                                            </span>
                                          )}
                                        </div>
                                      </div>
                                      <div className="overflow-x-auto">
                                        <table className="w-full text-left text-[11px]">
                                          <thead className="bg-slate-50/70 text-[9.5px] uppercase tracking-wide text-slate-400">
                                            <tr>
                                              <th className="px-3 py-1.5 font-bold">Código</th>
                                              <th className="px-3 py-1.5 font-bold">Asignatura</th>
                                              <th className="px-3 py-1.5 font-bold">Nivel</th>
                                              <th className="px-3 py-1.5 text-center font-bold">Nota final</th>
                                              <th className="px-3 py-1.5 text-center font-bold">Estado</th>
                                            </tr>
                                          </thead>
                                          <tbody className="divide-y divide-slate-100">
                                            {carrera.materias.map((materia) => (
                                              <tr key={materia.inscripcion_id} className="hover:bg-slate-50/60">
                                                <td className="px-3 py-1.5 font-mono text-[10.5px] text-slate-500">
                                                  {materia.asignatura_codigo || "—"}
                                                </td>
                                                <td className="px-3 py-1.5 font-medium text-slate-800">
                                                  {materia.asignatura_nombre}
                                                  {(materia.turno_nombre || materia.grupo_codigo) && (
                                                    <span className="ml-1.5 text-[10px] font-normal text-slate-400">
                                                      {[materia.turno_nombre, materia.grupo_codigo ? `Grupo ${materia.grupo_codigo}` : ""]
                                                        .filter(Boolean)
                                                        .join(" · ")}
                                                    </span>
                                                  )}
                                                </td>
                                                <td className="px-3 py-1.5 text-slate-500">{materia.nivel_nombre || "—"}</td>
                                                <td className="px-3 py-1.5 text-center font-bold text-slate-800">
                                                  {formatearNotaHistorial(materia.nota_final)}
                                                </td>
                                                <td className="px-3 py-1.5 text-center">
                                                  <span
                                                    className={`inline-flex rounded-full border px-2 py-0.5 text-[10px] font-bold ${badgeEstadoMateria(materia.estado)}`}
                                                  >
                                                    {etiquetaEstadoMateria(materia.estado)}
                                                  </span>
                                                </td>
                                              </tr>
                                            ))}
                                          </tbody>
                                        </table>
                                      </div>
                                    </div>
                                  ))}
                                </div>
                              );
                            })()}
                          </>
                        )}
                      </div>
                    ) : null}
                    </>
                  ) : (
                    <div className="app-empty rounded-lg border border-dashed border-slate-200">
                      <UserRound size={22} className="text-slate-300" />
                      <p className="app-empty-title">Buscá y seleccioná al estudiante</p>
                      <p className="app-empty-text">Podés buscar por nombre, cédula o código.</p>
                    </div>
                  )}

                  {formError && <p className="text-[12px] font-medium text-red-600">{formError}</p>}
                </div>
              ) : step === 2 ? (
                <div className="grid gap-4 lg:grid-cols-[1.15fr_0.85fr]">
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <h3 className="text-[13px] font-semibold text-slate-900">Carrera</h3>
                        <p className="text-[11px] text-slate-500">Carreras activas con pensum en la malla vigente.</p>
                      </div>
                      <span className="app-badge app-badge-neutral">{careers.length} activas</span>
                    </div>
                    <input
                      className="app-input"
                      placeholder="Buscar carrera o facultad..."
                      value={careerQuery}
                      onChange={(event) => setCareerQuery(event.target.value)}
                    />
                    <div className="max-h-[50vh] space-y-2 overflow-y-auto pr-1">
                      {carrerasFiltradas.map((item) => {
                        const active = career?.id === item.id;
                        return (
                          <button
                            type="button"
                            key={item.id}
                            onClick={() => elegirCarrera(item)}
                            className={`w-full rounded-lg border p-3 text-left transition-colors ${
                              active ? "border-[#dc661f] bg-[#fdf1e9]" : "border-slate-200 bg-white hover:border-slate-300"
                            }`}
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div className="min-w-0">
                                <p className="truncate text-[12.5px] font-semibold text-slate-900">{item.nombre}</p>
                                <p className="mt-0.5 text-[10.5px] text-slate-500">
                                  {[item.facultad, modalidadVisible(item)].filter(Boolean).join(" · ") || "Sin facultad"}
                                </p>
                                {(horariosResumen[String(item.id)] ?? 0) > 0 && (
                                  <span className="mt-1 inline-flex rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
                                    {horariosResumen[String(item.id)]} materia(s) con horario
                                  </span>
                                )}
                              </div>
                              <span className={`app-badge ${active ? "app-badge-brand" : "app-badge-neutral"}`}>
                                {item.codigo}
                              </span>
                            </div>
                            <p className="mt-1.5 text-[10.5px] text-slate-400">{item.total_materias} materias en pensum</p>
                          </button>
                        );
                      })}
                      {carrerasFiltradas.length === 0 && (
                        <p className="py-6 text-center text-[12px] text-slate-400">No hay carreras que coincidan.</p>
                      )}
                    </div>
                  </div>

                  <div className="space-y-3">
                    <div>
                      <label className="app-label">Período académico</label>
                      <select
                        className="app-input"
                        value={periodId}
                        onChange={(event) => setPeriodId(event.target.value ? Number(event.target.value) : "")}
                      >
                        <option value="">Seleccionar período</option>
                        {periodos.map((periodo) => (
                          <option key={periodo.id} value={periodo.id}>
                            {periodo.nombre}{periodo.actual ? " (actual)" : ""}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <div className="mb-1.5 flex items-center justify-between gap-2">
                        <label className="app-label mb-0">Semestre o año</label>
                        {career && <span className="text-[10.5px] text-slate-400">{modalidadVisible(career)}</span>}
                      </div>
                      {loadingPensum ? (
                        <p className="py-6 text-center text-[12px] text-slate-400">Cargando malla...</p>
                      ) : career ? (
                        <div className="grid grid-cols-2 gap-2">
                          {nivelesDisponibles.map((nivel) => {
                            const active = selectedLevelId === nivel.id;
                            return (
                              <button
                                type="button"
                                key={nivel.id ?? "sin-nivel"}
                                onClick={() => setSelectedLevelId(nivel.id)}
                                className={`rounded-lg border px-3 py-2 text-left transition-colors ${
                                  active ? "border-[#dc661f] bg-[#fdf1e9]" : "border-slate-200 bg-white hover:border-slate-300"
                                }`}
                              >
                                <span className="block text-[11.5px] font-semibold text-slate-800">{nivel.nombre}</span>
                                <span className="block text-[10px] text-slate-400">{nivel.total} materias en la malla</span>
                                <span
                                  className={`mt-1 inline-flex rounded-full px-2 py-0.5 text-[10px] font-bold ${
                                    nivel.conHorario > 0
                                      ? "bg-emerald-50 text-emerald-700"
                                      : "bg-slate-100 text-slate-500"
                                  }`}
                                >
                                  {nivel.conHorario} con horario
                                </span>
                              </button>
                            );
                          })}
                          {nivelesDisponibles.length === 0 && (
                            <p className="col-span-2 py-4 text-center text-[12px] text-slate-400">
                              No hay niveles con materias en la malla activa.
                            </p>
                          )}
                        </div>
                      ) : (
                        <div className="app-empty rounded-lg border border-dashed border-slate-200 py-6">
                          <GraduationCap size={20} className="text-slate-300" />
                          <p className="app-empty-title">Seleccioná una carrera</p>
                          <p className="app-empty-text">Después vas a poder elegir el semestre o año.</p>
                        </div>
                      )}
                    </div>

                    {false && (
                    <div>
                      <div className="mb-1.5 flex items-center justify-between gap-2">
                        <label className="app-label mb-0">Turno preferente de cursada</label>
                        <span className="text-[10px] text-slate-400">Asignará los horarios de este turno</span>
                      </div>
                      <div className="grid grid-cols-3 gap-2">
                        {turnos.map((t) => {
                          const active = turnoId === t.id;
                          return (
                            <button
                              type="button"
                              key={t.id}
                              onClick={() => setTurnoId(t.id)}
                              className={`rounded-lg border px-3 py-2 text-center text-xs font-semibold transition-colors ${
                                active
                                  ? "border-[#dc661f] bg-[#fdf1e9] text-[#dc661f]"
                                  : "border-slate-200 bg-white text-slate-700 hover:border-slate-300"
                              }`}
                            >
                              {t.nombre}
                            </button>
                          );
                        })}
                        {turnos.length === 0 && (
                          <p className="col-span-3 text-[11px] text-slate-400">Cargando turnos...</p>
                        )}
                      </div>
                    </div>
                    )}

                    <div className="rounded-lg border border-sky-200 bg-sky-50/60 px-3 py-2.5">
                      <p className="text-[10px] font-bold uppercase tracking-[0.08em] text-sky-700">Materias de la malla</p>
                      <p className="mt-1 text-[11px] leading-relaxed text-sky-800">
                        Las materias salen del pensum y los horarios/grupos se cargan desde Períodos y Horarios.
                        Podés elegir uno o varios bloques por materia.
                      </p>
                    </div>

                    {career && periodoActual && (
                      <div className="rounded-lg border border-slate-200 bg-slate-50/60 px-3 py-2.5">
                        <p className="text-[10px] font-bold uppercase tracking-[0.08em] text-slate-400">Resumen</p>
                        <p className="mt-1 text-[11.5px] font-medium text-slate-700">{career.nombre}</p>
                        <p className="text-[10.5px] text-slate-500">{periodoActual.nombre}</p>
                      </div>
                    )}

                    {formError && <p className="text-[12px] font-medium text-red-600">{formError}</p>}
                  </div>
                </div>
              ) : (
                <div className="space-y-3">
                  <div className="rounded-lg border border-slate-200 bg-slate-50/60 px-4 py-3">
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11.5px] text-slate-600">
                      <span className="font-semibold text-slate-900">{student?.nombre_completo}</span>
                      <span>{career?.nombre}</span>
                      <span>{periodoActual?.nombre}</span>
                      <span className="app-badge app-badge-brand">
                        {grupoSeleccionado?.nivel_nombre ?? "Nivel"}
                      </span>
                      <span className="app-badge app-badge-neutral">
                        {resumenTurnoGrupo.turno || resumenTurnoGrupo.grupo
                          ? `${resumenTurnoGrupo.turno ?? "Turno por asignar"} · ${resumenTurnoGrupo.grupo ?? "Grupo por asignar"}`
                          : "Turno y grupo: por asignar"}
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50/70 p-2.5">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="text-[10.5px] font-bold text-slate-500 uppercase tracking-wider mr-1">Turno:</span>
                      <button
                        type="button"
                        onClick={() => {
                          setTurnoId("");
                          autoSeleccionarHorarios(Array.from(selection), "");
                        }}
                        className={`px-2.5 py-1 text-[11px] rounded-md font-semibold transition ${
                          turnoId === ""
                            ? "bg-slate-800 text-white shadow-sm"
                            : "bg-white border border-slate-200 text-slate-700 hover:bg-slate-100"
                        }`}
                      >
                        Todos
                      </button>
                      {turnos.map((t) => {
                        const active = turnoId === t.id;
                        return (
                          <button
                            type="button"
                            key={t.id}
                            onClick={() => {
                              setTurnoId(t.id);
                              autoSeleccionarHorarios(Array.from(selection), t.id);
                            }}
                            className={`px-2.5 py-1 text-[11px] rounded-md font-semibold transition ${
                              active
                                ? "bg-[#dc661f] text-white shadow-sm"
                                : "bg-white border border-slate-200 text-slate-700 hover:bg-slate-100"
                            }`}
                          >
                            {t.nombre}
                          </button>
                        );
                      })}
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#dc661f] hover:underline"
                        onClick={() => autoSeleccionarHorarios(Array.from(selection))}
                      >
                        ⚡ Re-asignar horarios establecidos
                      </button>
                      <button
                        type="button"
                        className="text-[10.5px] font-semibold text-slate-500 hover:text-slate-800"
                        onClick={limpiarSeleccion}
                      >
                        Limpiar
                      </button>
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-2 px-1 text-[11.5px] text-slate-500">
                    <p>
                      <span className="font-semibold text-slate-900">{totalSeleccionadas}</span> materia{totalSeleccionadas !== 1 ? "s" : ""} seleccionada{totalSeleccionadas !== 1 ? "s" : ""}
                    </p>
                    {selectedHorarioIds.size > 0 && (
                      <span className="text-[10.5px] font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-md">
                        ✓ {selectedHorarioIds.size} horario{selectedHorarioIds.size === 1 ? "" : "s"} asignado{selectedHorarioIds.size === 1 ? "" : "s"}
                      </span>
                    )}
                  </div>

                  <div className="max-h-[55vh] overflow-y-auto pr-1">
                    {grupoSeleccionado ? (
                      <div className="overflow-hidden rounded-lg border border-slate-200">
                        <div className="flex items-center gap-2 bg-slate-50/60 px-3 py-2">
                          <input
                            type="checkbox"
                            checked={selection.size === grupoSeleccionado.materias.length}
                            onChange={() => toggleGrupo(grupoSeleccionado)}
                            className="h-3.5 w-3.5 accent-[#dc661f]"
                          />
                          <div className="flex flex-1 items-center justify-between gap-2">
                            <span className="text-[11.5px] font-semibold text-slate-800">{grupoSeleccionado.nivel_nombre}</span>
                            <span className="text-[10px] text-slate-400">{grupoSeleccionado.materias.length} materias</span>
                          </div>
                        </div>
                        <div className="divide-y divide-slate-100">
                          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 bg-slate-50/70 px-3 py-2">
                            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                              Selección rápida por turno:
                            </span>
                            <div className="flex flex-wrap items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => marcarPorTurno("mañana")}
                                className="rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1 text-[10px] font-bold text-amber-800 hover:bg-amber-100"
                              >
                                Solo Mañana
                              </button>
                              <button
                                type="button"
                                onClick={() => marcarPorTurno("tarde")}
                                className="rounded-lg border border-orange-200 bg-orange-50 px-2.5 py-1 text-[10px] font-bold text-orange-800 hover:bg-orange-100"
                              >
                                Solo Tarde
                              </button>
                              <button
                                type="button"
                                onClick={() => marcarPorTurno("noche")}
                                className="rounded-lg border border-indigo-200 bg-indigo-50 px-2.5 py-1 text-[10px] font-bold text-indigo-800 hover:bg-indigo-100"
                              >
                                Solo Noche
                              </button>
                              <button
                                type="button"
                                onClick={limpiarSeleccion}
                                className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[10px] font-bold text-slate-600 hover:bg-slate-100"
                              >
                                Desmarcar todo
                              </button>
                            </div>
                          </div>
                          {grupoSeleccionado.materias.map((materia) => {
                            const activa = selection.has(materia.asignatura_id);
                            const prerequisito = prerequisitoVisible(materia);
                            const horarios = horariosPorMateria.get(materia.asignatura_id) ?? [];
                            return (
                              <div
                                key={materia.asignatura_id}
                                className={`px-3 py-2.5 transition-colors ${activa ? "bg-orange-50/20" : "hover:bg-slate-50/60"}`}
                              >
                                <label className="flex cursor-pointer items-start gap-2.5">
                                  <input
                                    type="checkbox"
                                    checked={activa}
                                    onChange={() => toggleMateria(materia)}
                                    className="mt-0.5 h-3.5 w-3.5 accent-[#dc661f]"
                                  />
                                  <span className="min-w-0 flex-1">
                                    <span className="flex flex-wrap items-center gap-1.5">
                                      <span className="text-[11.5px] font-semibold text-slate-900">{materia.asignatura_nombre}</span>
                                      <span className="app-badge app-badge-neutral font-mono">{codigoMateria(materia)}</span>
                                      {materia.horas ? (
                                        <span className="app-badge app-badge-neutral">{materia.horas} h</span>
                                      ) : null}
                                    </span>
                                    {prerequisito && (
                                      <span className="mt-0.5 block text-[10px] text-slate-400">
                                        Prerrequisito: {prerequisito}
                                      </span>
                                    )}
                                  </span>
                                </label>

                                {activa && (
                                  <div className="ml-6 mt-2 mb-1">
                                    {loadingHorarios ? (
                                      <p className="text-[10.5px] text-slate-400 py-1">Cargando horarios disponibles...</p>
                                    ) : horarios.length === 0 ? (
                                      <p className="text-[10px] text-slate-400 italic">
                                        Sin horarios registrados. Se usará la oferta base.
                                      </p>
                                    ) : (
                                      <div className="flex flex-col gap-1.5 max-w-xl">
                                        {horarios.map((horario) => {
                                          const marcado = selectedHorarioIds.has(horario.id);
                                          return (
                                            <label
                                              key={horario.id}
                                              className={`flex cursor-pointer items-center justify-between gap-3 rounded-lg border px-3 py-1.5 text-[11px] transition-all ${
                                                marcado
                                                  ? "border-emerald-400 bg-emerald-50 text-emerald-950 shadow-sm"
                                                  : "border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50/80"
                                              }`}
                                            >
                                              <div className="flex items-center gap-2.5 min-w-0">
                                                <input
                                                  type="checkbox"
                                                  checked={marcado}
                                                  onChange={() => toggleHorario(materia.asignatura_id, horario.id)}
                                                  className="h-3.5 w-3.5 rounded accent-emerald-600 shrink-0"
                                                />
                                                <div className="flex items-center gap-2 truncate">
                                                  <span className="font-bold text-slate-900">
                                                    {DIAS[horario.dia_semana] ?? `Día ${horario.dia_semana}`}
                                                  </span>
                                                  <span className="font-mono text-slate-600 text-[10.5px]">
                                                    {horario.hora_inicio}–{horario.hora_fin}
                                                  </span>
                                                </div>
                                              </div>

                                              <div className="flex items-center gap-1.5 shrink-0">
                                                <span
                                                  className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[10px] font-semibold ${
                                                    horario.cupo_maximo && horario.total_inscritos >= horario.cupo_maximo
                                                      ? "bg-rose-50 border border-rose-200 text-rose-700"
                                                      : horario.total_inscritos > 0
                                                      ? "bg-emerald-50 border border-emerald-200 text-emerald-800"
                                                      : "bg-slate-100 border border-slate-200 text-slate-600"
                                                  }`}
                                                  title={
                                                    horario.cupo_maximo
                                                      ? `${horario.total_inscritos} estudiantes inscritos de ${horario.cupo_maximo} cupos disponibles`
                                                      : `${horario.total_inscritos} estudiante${horario.total_inscritos === 1 ? "" : "s"} inscrito${horario.total_inscritos === 1 ? "" : "s"}`
                                                  }
                                                >
                                                  <Users className="h-3 w-3 shrink-0" />
                                                  <span>
                                                    {horario.cupo_maximo
                                                      ? `${horario.total_inscritos}/${horario.cupo_maximo} est.`
                                                      : `${horario.total_inscritos} est.`}
                                                  </span>
                                                </span>
                                                {horario.turno_nombre && (
                                                  <span className="rounded-md bg-amber-50 border border-amber-200 px-2 py-0.5 text-[10px] font-semibold text-amber-800">
                                                    {horario.turno_nombre}
                                                  </span>
                                                )}
                                                {horario.grupo_nombre && (
                                                  <span className="rounded-md bg-sky-50 border border-sky-200 px-2 py-0.5 text-[10px] font-semibold text-sky-800">
                                                    {horario.grupo_nombre}
                                                  </span>
                                                )}
                                              </div>
                                            </label>
                                          );
                                        })}
                                      </div>
                                    )}
                                  </div>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    ) : (
                      <p className="py-6 text-center text-[12px] text-slate-400">No hay materias para este nivel.</p>
                    )}
                  </div>

                  {formError && <p className="text-[12px] font-medium text-red-600">{formError}</p>}
                </div>
              )}
            </div>

            {!result && (
              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 px-5 py-3">
                <div>
                  {step > 1 && (
                    <button type="button" className="app-btn app-btn-secondary" onClick={() => setStep((current) => (current === 3 ? 2 : 1))}>
                      Volver
                    </button>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  <button type="button" className="app-btn app-btn-ghost" onClick={cerrarWizard}>
                    Cancelar
                  </button>
                  {step === 1 && (
                    <button
                      type="button"
                      className="app-btn app-btn-primary"
                      onClick={avanzarAPaso2}
                      disabled={verificandoDeuda}
                    >
                      Siguiente <ChevronRight size={14} />
                    </button>
                  )}
                  {step === 2 && (
                    <button type="button" className="app-btn app-btn-primary" onClick={avanzarAPaso3} disabled={loadingPensum}>
                      Siguiente <ChevronRight size={14} />
                    </button>
                  )}
                  {step === 3 && (
                    <button
                      type="button"
                      className="app-btn app-btn-primary"
                      onClick={() => void confirmarMatricula()}
                      disabled={saving || totalSeleccionadas === 0}
                    >
                      {saving ? "Registrando..." : `Confirmar matrícula (${totalSeleccionadas})`}
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ── Editar estado ─────────────────────────────────────────────────── */}
      {editItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4">
          <div className="w-full max-w-md rounded-xl bg-white p-5 shadow-2xl">
            <div className="mb-3 flex items-start justify-between gap-3">
              <div>
                <h2 className="text-[15px] font-semibold text-slate-900">Editar inscripción</h2>
                <p className="mt-0.5 text-[11.5px] text-slate-500">{editItem.estudiante_nombre} · {editItem.asignatura_nombre}</p>
              </div>
              <button type="button" className="app-btn app-btn-ghost h-8 w-8 p-0" onClick={() => setEditItem(null)} aria-label="Cerrar">
                <X size={16} />
              </button>
            </div>
            <label className="app-label">Estado de la inscripción</label>
            <select className="app-input" value={editEstado} onChange={(event) => setEditEstado(event.target.value ? Number(event.target.value) : "")}>
              <option value="">Sin estado</option>
              {estados.map((estado) => (
                <option key={estado.id} value={estado.id}>{estado.nombre}</option>
              ))}
            </select>
            {editError && <p className="mt-2 text-[12px] font-medium text-red-600">{editError}</p>}
            <div className="mt-4 flex justify-end gap-2">
              <button type="button" className="app-btn app-btn-secondary" onClick={() => setEditItem(null)}>Cancelar</button>
              <button type="button" className="app-btn app-btn-primary" onClick={() => void guardarEdicion()} disabled={editSaving}>
                {editSaving ? "Guardando..." : "Guardar"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── Ver materias inscritas de la matrícula ─────────────────────────── */}
      {viewMateriasItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4">
          <div className="w-full max-w-xl rounded-xl bg-white p-6 shadow-2xl animate-in fade-in zoom-in-95 duration-150">
            <div className="mb-4 flex items-start justify-between gap-3 border-b border-slate-100 pb-3">
              <div>
                <div className="flex items-center gap-2">
                  <span className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-mono font-bold bg-blue-50 text-blue-700 border border-blue-200">
                    {viewMateriasItem.numero_matricula || `MAT-${viewMateriasItem.id}`}
                  </span>
                  <h2 className="text-[15px] font-bold text-slate-900">Materias de la matrícula</h2>
                </div>
                <p className="mt-1 text-[12.5px] font-semibold text-slate-800">
                  {viewMateriasItem.estudiante_nombre}
                  <span className="text-slate-400 font-normal"> · {viewMateriasItem.codigo_estudiante || "Sin código"}</span>
                </p>
                <p className="text-[11.5px] text-slate-500">
                  {viewMateriasItem.carrera_nombre} · {viewMateriasItem.periodo}
                </p>
              </div>
              <button
                type="button"
                className="app-btn app-btn-ghost h-8 w-8 p-0"
                onClick={() => setViewMateriasItem(null)}
                aria-label="Cerrar"
              >
                <X size={16} />
              </button>
            </div>

            <div className="mb-4">
              <div className="flex items-center justify-between mb-2">
                <span className="text-[12px] font-semibold text-slate-700">
                  Materias cursadas ({viewMateriasItem.materias?.length ?? viewMateriasItem.total_materias ?? 0})
                </span>
                <span className="text-[11px] text-slate-400">
                  Fecha matrícula: {formatFecha(viewMateriasItem.fecha_registro)}
                </span>
              </div>
              
              <div className="max-h-72 overflow-y-auto rounded-lg border border-slate-200">
                <table className="min-w-full text-left text-xs">
                  <thead className="bg-slate-50 sticky top-0 border-b border-slate-200">
                    <tr>
                      <th className="py-2 px-3 text-[11px] font-semibold text-slate-600">#</th>
                      <th className="py-2 px-3 text-[11px] font-semibold text-slate-600">Código</th>
                      <th className="py-2 px-3 text-[11px] font-semibold text-slate-600">Asignatura</th>
                      <th className="py-2 px-3 text-[11px] font-semibold text-slate-600 text-right">Estado</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {(viewMateriasItem.materias && viewMateriasItem.materias.length > 0) ? (
                      viewMateriasItem.materias.map((mat, idx) => (
                        <tr key={mat.id || idx} className="hover:bg-slate-50/70">
                          <td className="py-2 px-3 text-slate-400">{idx + 1}</td>
                          <td className="py-2 px-3 font-mono text-[11px] text-slate-600 font-medium">
                            {mat.asignatura_codigo || "—"}
                          </td>
                          <td className="py-2 px-3 font-medium text-slate-800">
                            {mat.asignatura_nombre}
                          </td>
                          <td className="py-2 px-3 text-right">
                            <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10.5px] font-medium bg-emerald-50 text-emerald-700 border border-emerald-200/60">
                              {mat.estado || "Activa"}
                            </span>
                          </td>
                        </tr>
                      ))
                    ) : (
                      <tr>
                        <td colSpan={4} className="py-6 text-center text-slate-400 text-[12px]">
                          No se encontraron materias detalladas.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="flex items-center justify-between border-t border-slate-100 pt-3">
              <button
                type="button"
                className="app-btn app-btn-secondary gap-1.5 text-xs"
                onClick={() => {
                  void downloadKardexPdf(
                    viewMateriasItem.matriculacion_id || viewMateriasItem.id,
                    viewMateriasItem.numero_matricula
                  );
                }}
              >
                <FileText size={13} />
                Descargar programación estudiantil PDF
              </button>
              <button
                type="button"
                className="app-btn app-btn-primary text-xs"
                onClick={() => setViewMateriasItem(null)}
              >
                Cerrar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── Confirmar eliminación ─────────────────────────────────────────── */}
      {confirmDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4">
          <div className="w-full max-w-sm rounded-xl bg-white p-5 shadow-2xl">
            <h2 className="text-[15px] font-semibold text-slate-900">Eliminar matrícula</h2>
            <p className="mt-1 text-[12px] text-slate-500">
              ¿Eliminar la matrícula <span className="font-semibold text-slate-800">{confirmDelete.numero_matricula || `MAT-${confirmDelete.id}`}</span> de <span className="font-semibold text-slate-800">{confirmDelete.estudiante_nombre}</span> y sus <span className="font-semibold text-slate-800">{confirmDelete.total_materias ?? confirmDelete.materias?.length ?? 0} materias</span> asociadas?
            </p>
            <div className="mt-4 flex justify-end gap-2">
              <button type="button" className="app-btn app-btn-secondary" onClick={() => setConfirmDelete(null)}>Cancelar</button>
              <button type="button" className="app-btn app-btn-primary bg-red-600 hover:bg-red-700" onClick={() => void eliminarInscripcion()} disabled={deleting}>
                {deleting ? "Eliminando..." : "Eliminar matrícula"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── Modal: Asignar condición de beca ──────────────────────────────── */}
      {modalAsignarBeca && student && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-950/50 p-4"
          onClick={() => {
            if (!procesandoBeca) setModalAsignarBeca(false);
          }}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="mb-4 flex items-start justify-between gap-3">
              <div>
                <h2 className="text-[15px] font-semibold text-slate-900">Asignar beca</h2>
                <p className="mt-0.5 text-[11.5px] text-slate-500">{student.nombre_completo}</p>
              </div>
              <button
                type="button"
                className="app-btn app-btn-ghost h-8 w-8 p-0"
                onClick={() => setModalAsignarBeca(false)}
                disabled={procesandoBeca}
                aria-label="Cerrar"
              >
                <X size={16} />
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <label className="app-label">Tipo de beca</label>
                <select
                  className="app-input"
                  value={becaFormTipoId}
                  onChange={(event) => {
                    const id = event.target.value ? Number(event.target.value) : "";
                    setBecaFormTipoId(id);
                    if (id) {
                      const tipo = tiposBeca.find((tb) => tb.id === id);
                      const pct = Number(tipo?.porcentaje_descuento || 0);
                      if (pct > 0) setBecaFormPorcentaje(pct);
                    }
                  }}
                >
                  <option value="">-- Seleccionar --</option>
                  {tiposBeca.map((tipo) => (
                    <option key={tipo.id} value={tipo.id}>
                      {tipo.nombre}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="app-label">% de cobertura</label>
                <input
                  type="number"
                  min={1}
                  max={100}
                  className="app-input"
                  value={becaFormPorcentaje}
                  onChange={(event) =>
                    setBecaFormPorcentaje(
                      Math.min(100, Math.max(1, Number(event.target.value) || 50)),
                    )
                  }
                />
              </div>
              <div>
                <label className="app-label">Documento de respaldo (PDF o imagen)</label>
                <input
                  type="file"
                  accept=".pdf,image/*"
                  onChange={(event) => setBecaFormArchivo(event.target.files?.[0] || null)}
                  className="w-full text-[11px] text-slate-600 file:mr-2 file:rounded-lg file:border-0 file:bg-amber-100 file:px-2.5 file:py-1.5 file:text-xs file:font-bold file:text-amber-800"
                />
                <p className="mt-1 text-[10.5px] text-slate-400">
                  Se adjuntará como justificación de la beca. Podés subirlo ahora o después.
                </p>
              </div>
            </div>

            <div className="mt-5 flex justify-end gap-2 border-t border-slate-100 pt-4">
              <button
                type="button"
                className="app-btn app-btn-secondary"
                onClick={() => setModalAsignarBeca(false)}
                disabled={procesandoBeca}
              >
                Cancelar
              </button>
              <button
                type="button"
                className="app-btn app-btn-primary"
                onClick={() => void handleGuardarBecaAsignada()}
                disabled={procesandoBeca}
              >
                {procesandoBeca && <Loader2 size={13} className="animate-spin" />}
                {procesandoBeca ? "Guardando..." : "Guardar beca"}
              </button>
            </div>
          </div>
        </div>
      )}

      <Toast toast={toast} />
    </section>
  );
}
