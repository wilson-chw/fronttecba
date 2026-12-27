import { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  BookOpen,
  CalendarDays,
  CheckCircle2,
  Clock,
  FileSpreadsheet,
  FileText,
  Filter,
  GraduationCap,
  Layers,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  Upload,
  User,
  UserPlus,
  Users,
  X,
} from "lucide-react";

import {
  cargarMallaPlanificacion,
  createAsignacionDocente,
  createHorarioClase,
  deleteAsignacionDocente,
  deleteHorarioClase,
  deleteOferta,
  downloadHorarioClasesPdf,
  egresarEstudiantesLote,
  fetchDocentesLista,
  fetchEstudiantesPlanificacion,
  fetchGrupos,
  fetchPeriodosClase,
  fetchPlanificacion,
  fetchTurnos,
  obtenerOCrearGrupo,
  updateHorarioClase,
} from "../api/client";
import type { EstudiantePlanificacionItem } from "../api/client";
import type {
  Carrera,
  CatalogoItem,
  Docente,
  PeriodoAcademico,
  PeriodoClase,
  PlanificacionDocente,
  PlanificacionGrupo,
  PlanificacionHorarioSlot,
  PlanificacionMateria,
} from "../types/api";

const DIAS = ["", "Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado", "Domingo"];

interface Props {
  periodo: PeriodoAcademico;
  carrera: Carrera;
  onBack: () => void;
  onFinalize: () => void;
  onExportExcel?: () => void;
  onImportExcel?: () => void;
  descargandoExcel?: boolean;
}

function modalidadMalla(data: PlanificacionMateria[], fallback?: string | null): string {
  const niveles = data.map((materia) => (materia.nivel_nombre ?? "").toLowerCase());
  if (niveles.some((nivel) => nivel.includes("semestre"))) return "Semestral";
  if (niveles.some((nivel) => nivel.includes("año"))) return "Anual";
  if (niveles.some((nivel) => nivel.includes("módulo") || nivel.includes("modulo"))) return "Modular";
  return fallback || "Según malla";
}

function agruparPorNivel(data: PlanificacionMateria[]): [string, PlanificacionMateria[]][] {
  const mapa = new Map<string, PlanificacionMateria[]>();
  for (const materia of data) {
    const key = materia.nivel_nombre ?? "Sin nivel";
    if (!mapa.has(key)) mapa.set(key, []);
    mapa.get(key)!.push(materia);
  }
  return Array.from(mapa.entries()).sort(([a], [b]) => a.localeCompare(b, "es", { numeric: true }));
}

function nombreDocente(docente: Docente): string {
  return [docente.nombres, docente.apellidos].filter(Boolean).join(" ") || docente.codigo_docente || `Docente ${docente.id}`;
}

function resumenGrupo(grupo: PlanificacionGrupo): string {
  return [grupo.turno_nombre, grupo.grupo_nombre].filter(Boolean).join(" · ") || "Sin turno ni grupo";
}

interface HorarioDetalle {
  materia: PlanificacionMateria;
  grupo: PlanificacionGrupo | null;
  docente: PlanificacionDocente | null;
  pendiente: Docente | null;
  sinDocente?: boolean;
}

interface AsignarDocenteHorario {
  materia: PlanificacionMateria;
  grupo: PlanificacionGrupo;
  horario: PlanificacionHorarioSlot;
}

function grupoTieneHorario(grupo: PlanificacionGrupo): boolean {
  return (grupo.horarios_sin_docente ?? []).length > 0 || grupo.docentes.some((docente) => docente.horarios.length > 0);
}

function materiaTieneHorario(materia: PlanificacionMateria): boolean {
  return materia.grupos.some(grupoTieneHorario);
}

function materiaTieneDocente(materia: PlanificacionMateria): boolean {
  return materia.grupos.some((grupo) => grupo.docentes.length > 0);
}

export function PlanificacionMalla({
  periodo,
  carrera,
  onBack,
  onFinalize,
  onExportExcel,
  onImportExcel,
  descargandoExcel,
}: Props) {
  const [data, setData] = useState<PlanificacionMateria[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [mensaje, setMensaje] = useState<string | null>(null);
  const [cargandoMalla, setCargandoMalla] = useState(false);

  const [turnos, setTurnos] = useState<CatalogoItem[]>([]);
  const [grupos, setGrupos] = useState<CatalogoItem[]>([]);
  const [docentes, setDocentes] = useState<Docente[]>([]);
  const [bloques, setBloques] = useState<PeriodoClase[]>([]);

  // Filtros interactivos para evitar scroll infinito y permitir ver por semestre / año / módulo
  const [nivelFiltro, setNivelFiltro] = useState<string>("TODOS");
  const [busqueda, setBusqueda] = useState<string>("");
  const [filtroEstado, setFiltroEstado] = useState<"todos" | "pendientes" | "planificadas">("todos");

  // Docente que se está agregando a una materia (todavía sin grupo/horario).
  const [docenteMateria, setDocenteMateria] = useState<PlanificacionMateria | null>(null);
  const [docenteId, setDocenteId] = useState<number | "">("");
  const [docenteBuscar, setDocenteBuscar] = useState("");
  const [pendingTeachers, setPendingTeachers] = useState<Record<number, Docente[]>>({});

  // Horario: para un docente pendiente se elige turno/grupo;
  // para un docente ya asignado se usan los del grupo.
  const [horarioDetalle, setHorarioDetalle] = useState<HorarioDetalle | null>(null);
  const [horarioTurnoId, setHorarioTurnoId] = useState<number | "">("");
  const [horarioGrupoId, setHorarioGrupoId] = useState<number | "">("");
  const [horarioDia, setHorarioDia] = useState<number | "">(1);
  const [horarioBloqueId, setHorarioBloqueId] = useState<number | "">("");

  const [modalError, setModalError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  // Asignación posterior de un docente a un horario que se creó sin docente.
  const [asignarHorario, setAsignarHorario] = useState<AsignarDocenteHorario | null>(null);
  const [docenteAsignarId, setDocenteAsignarId] = useState<number | "">("");
  const [docenteAsignarBuscar, setDocenteAsignarBuscar] = useState("");
  const [errorAsignar, setErrorAsignar] = useState<string | null>(null);
  const [asignandoDocente, setAsignandoDocente] = useState(false);
  const [descargandoPdf, setDescargandoPdf] = useState(false);

  // Estudiantes matriculados en el período/carrera (contador y modal de egreso masivo)
  const [estudiantesPlan, setEstudiantesPlan] = useState<EstudiantePlanificacionItem[]>([]);
  const [loadingEstudiantesPlan, setLoadingEstudiantesPlan] = useState(false);
  const [modalMatriculadosOpen, setModalMatriculadosOpen] = useState(false);
  const [matBusqueda, setMatBusqueda] = useState("");
  const [matNivel, setMatNivel] = useState("TODOS");
  const [matTurno, setMatTurno] = useState("TODOS");
  const [matGrupo, setMatGrupo] = useState("TODOS");
  const [matEstado, setMatEstado] = useState("TODOS");
  const [matSeleccionados, setMatSeleccionados] = useState<Set<number>>(new Set());
  const [matCambiando, setMatCambiando] = useState(false);
  const [matMensaje, setMatMensaje] = useState<string | null>(null);
  const [matError, setMatError] = useState<string | null>(null);

  const handleDescargarHorarioPdf = async (nivelId?: number | null, nivelNombre?: string | null) => {
    try {
      setDescargandoPdf(true);
      const nivelTarget = nivelId ?? (nivelFiltro !== "TODOS" ? (data.find((m) => m.nivel_nombre === nivelFiltro)?.nivel_id ?? null) : null);
      const etiqueta = nivelNombre || (nivelFiltro !== "TODOS" ? nivelFiltro : "General");
      const nombreArchivo = `Horario_${carrera.codigo}_${etiqueta.replace(/\s+/g, "_")}.pdf`;

      await downloadHorarioClasesPdf({
        periodo_id: periodo.id,
        carrera_id: carrera.id,
        nivel_id: nivelTarget,
        nombre_archivo: nombreArchivo,
      });
    } catch (err: any) {
      const errorMsg = err?.response?.data?.detail || "No se pudo generar el horario en PDF. Verifique que existan materias con horarios asignados.";
      alert(errorMsg);
    } finally {
      setDescargandoPdf(false);
    }
  };

  const cargarEstudiantesPlan = async () => {
    setLoadingEstudiantesPlan(true);
    try {
      const res = await fetchEstudiantesPlanificacion(periodo.id, carrera.id);
      setEstudiantesPlan(res.items ?? []);
    } catch {
      setEstudiantesPlan([]);
    } finally {
      setLoadingEstudiantesPlan(false);
    }
  };

  const cargar = async () => {
    setLoading(true);
    setError(null);
    try {
      setData(await fetchPlanificacion(periodo.id, carrera.id));
    } catch {
      setError("No se pudo cargar la planificación de la carrera.");
    } finally {
      setLoading(false);
    }
    await cargarEstudiantesPlan();
  };

  useEffect(() => {
    void cargar();
  }, [periodo.id, carrera.id]);

  useEffect(() => {
    const cargarCatalogos = async () => {
      try {
        const [turnosData, gruposData, docentesData, bloquesData] = await Promise.all([
          fetchTurnos(),
          fetchGrupos(),
          fetchDocentesLista(),
          fetchPeriodosClase(),
        ]);
        setTurnos(turnosData);
        setGrupos(gruposData);
        setDocentes(docentesData);
        setBloques(bloquesData);
      } catch {
        setError("No se pudieron cargar los catálogos de turnos, grupos o docentes.");
      }
    };
    void cargarCatalogos();
  }, []);

  const handleCargarMalla = async () => {
    setCargandoMalla(true);
    setError(null);
    setMensaje(null);
    try {
      const response = await cargarMallaPlanificacion({
        carrera_id: carrera.id,
        periodo_academico_id: periodo.id,
      });
      setMensaje(response.mensaje);
      await cargar();
    } catch (err: unknown) {
      const detail = (err as { response?: { data?: { detail?: string } } })?.response?.data?.detail;
      setError(detail ?? "No se pudieron cargar las materias de la malla.");
    } finally {
      setCargandoMalla(false);
    }
  };

  const abrirDocenteModal = (materia: PlanificacionMateria) => {
    setDocenteMateria(materia);
    setDocenteId("");
    setDocenteBuscar("");
    setModalError(null);
  };

  const agregarDocentePendiente = () => {
    if (!docenteMateria || docenteId === "") {
      setModalError("Seleccioná un docente.");
      return;
    }
    const docente = docentes.find((item) => item.id === Number(docenteId));
    if (!docente) {
      setModalError("Docente no encontrado.");
      return;
    }
    setPendingTeachers((prev) => ({
      ...prev,
      [docenteMateria.asignatura_id]: [...(prev[docenteMateria.asignatura_id] ?? []), docente],
    }));
    setMensaje(
      `${nombreDocente(docente)} agregado. Ahora usá “Nuevo horario” para definir turno, grupo, día y bloque.`,
    );
    setDocenteMateria(null);
  };

  const quitarDocentePendiente = (materiaId: number, docenteIdToRemove: number) => {
    setPendingTeachers((prev) => ({
      ...prev,
      [materiaId]: (prev[materiaId] ?? []).filter((docente) => docente.id !== docenteIdToRemove),
    }));
  };

  const abrirHorarioExistente = (
    materia: PlanificacionMateria,
    grupo: PlanificacionGrupo,
    docente: PlanificacionDocente,
  ) => {
    setHorarioDetalle({ materia, grupo, docente, pendiente: null });
    setHorarioTurnoId(grupo.turno_id ?? "");
    setHorarioGrupoId(grupo.grupo_id ?? "");
    setHorarioDia(1);
    setHorarioBloqueId("");
    setModalError(null);
  };

  const abrirHorarioPendiente = (materia: PlanificacionMateria, docente: Docente) => {
    setHorarioDetalle({ materia, grupo: null, docente: null, pendiente: docente });
    setHorarioTurnoId(turnos[0]?.id ?? "");
    setHorarioGrupoId(grupos[0]?.id ?? "");
    setHorarioDia(1);
    setHorarioBloqueId("");
    setModalError(null);
  };

  // Horario primero: se define turno/grupo/día/bloque sin docente.
  const abrirHorarioSinDocente = (materia: PlanificacionMateria, grupo?: PlanificacionGrupo) => {
    setHorarioDetalle({
      materia,
      grupo: grupo ?? null,
      docente: null,
      pendiente: null,
      sinDocente: true,
    });
    setHorarioTurnoId(grupo?.turno_id ?? turnos[0]?.id ?? "");
    setHorarioGrupoId(grupo?.grupo_id ?? grupos[0]?.id ?? "");
    setHorarioDia(1);
    setHorarioBloqueId("");
    setModalError(null);
  };

  const abrirAsignarDocente = (
    materia: PlanificacionMateria,
    grupo: PlanificacionGrupo,
    horario: PlanificacionHorarioSlot,
  ) => {
    setAsignarHorario({ materia, grupo, horario });
    setDocenteAsignarId("");
    setDocenteAsignarBuscar("");
    setErrorAsignar(null);
  };

  const guardarHorario = async () => {
    const detalle = horarioDetalle;
    if (!detalle) return;
    if (horarioDia === "" || horarioBloqueId === "") {
      setModalError("Seleccioná el día y el bloque horario.");
      return;
    }
    if (horarioTurnoId === "" || horarioGrupoId === "") {
      setModalError("Seleccioná el turno y el grupo para este horario.");
      return;
    }
    const bloque = bloques.find((item) => item.id === Number(horarioBloqueId));
    if (!bloque) {
      setModalError("El bloque horario seleccionado no existe.");
      return;
    }

    setSaving(true);
    setModalError(null);
    try {
      if (detalle.sinDocente) {
        const oferta = await obtenerOCrearGrupo({
          asignatura_id: detalle.materia.asignatura_id,
          carrera_id: carrera.id,
          modalidad_academica_id: carrera.modalidad_academica_id,
          periodo_academico_id: periodo.id,
          nivel_academico_id: detalle.materia.nivel_id,
          turno_id: Number(horarioTurnoId),
          grupo_id: Number(horarioGrupoId),
        });

        await createHorarioClase({
          oferta_asignatura_id: oferta.id,
          asignacion_docente_id: null,
          sin_docente: true,
          dia_semana: Number(horarioDia),
          hora_inicio: bloque.hora_inicio,
          hora_fin: bloque.hora_fin,
        });
        setMensaje("Horario agregado sin docente. Asignalo cuando el docente esté confirmado.");
        setHorarioDetalle(null);
        await cargar();
        return;
      }

      const docenteId = detalle.pendiente ? detalle.pendiente.id : detalle.docente!.docente_id;
      const mismoGrupo =
        !detalle.pendiente &&
        detalle.grupo &&
        detalle.docente &&
        Number(horarioTurnoId) === detalle.grupo.turno_id &&
        Number(horarioGrupoId) === detalle.grupo.grupo_id;

      if (mismoGrupo) {
        await createHorarioClase({
          oferta_asignatura_id: detalle.grupo!.oferta_id,
          asignacion_docente_id: detalle.docente!.asignacion_id,
          dia_semana: Number(horarioDia),
          hora_inicio: bloque.hora_inicio,
          hora_fin: bloque.hora_fin,
        });
        setMensaje(`Horario agregado para ${docenteHorarioNombre}.`);
      } else {
        // Si el usuario eligió otro turno o grupo (o es pendiente), se crea/obtiene la oferta de ese turno
        const oferta = await obtenerOCrearGrupo({
          asignatura_id: detalle.materia.asignatura_id,
          carrera_id: carrera.id,
          modalidad_academica_id: carrera.modalidad_academica_id,
          periodo_academico_id: periodo.id,
          nivel_academico_id: detalle.materia.nivel_id,
          turno_id: Number(horarioTurnoId),
          grupo_id: Number(horarioGrupoId),
        });

        let asignacionId: number;
        try {
          const asignacion = await createAsignacionDocente({
            docente_id: docenteId,
            oferta_asignatura_id: oferta.id,
          });
          asignacionId = asignacion.id;
        } catch (err: unknown) {
          const status = (err as { response?: { status?: number } })?.response?.status;
          if (status !== 409) throw err;
          const plan = await fetchPlanificacion(periodo.id, carrera.id);
          const grupo = plan
            .find((materia) => materia.asignatura_id === detalle.materia.asignatura_id)
            ?.grupos.find((item) => item.oferta_id === oferta.id);
          const asignado = grupo?.docentes.find((item) => item.docente_id === docenteId);
          if (!asignado) throw err;
          asignacionId = asignado.asignacion_id;
        }

        await createHorarioClase({
          oferta_asignatura_id: oferta.id,
          asignacion_docente_id: asignacionId,
          dia_semana: Number(horarioDia),
          hora_inicio: bloque.hora_inicio,
          hora_fin: bloque.hora_fin,
        });

        if (detalle.pendiente) {
          setPendingTeachers((prev) => ({
            ...prev,
            [detalle.materia.asignatura_id]: (prev[detalle.materia.asignatura_id] ?? []).filter(
              (item) => item.id !== docenteId,
            ),
          }));
        }
        setMensaje(`Horario agregado para ${docenteHorarioNombre}.`);
      }

      setHorarioDetalle(null);
      await cargar();
    } catch (err: unknown) {
      const detail = (err as { response?: { data?: { detail?: string } } })?.response?.data?.detail;
      setModalError(detail ?? "No se pudo agregar el horario.");
    } finally {
      setSaving(false);
    }
  };

  const guardarAsignacionDocente = async () => {
    if (!asignarHorario || docenteAsignarId === "") {
      setErrorAsignar("Seleccioná un docente para este horario.");
      return;
    }
    const docente = docentes.find((item) => item.id === Number(docenteAsignarId));
    if (!docente) {
      setErrorAsignar("Docente no encontrado.");
      return;
    }

    setAsignandoDocente(true);
    setErrorAsignar(null);
    try {
      let asignacionId: number;
      try {
        const asignacion = await createAsignacionDocente({
          docente_id: docente.id,
          oferta_asignatura_id: asignarHorario.grupo.oferta_id,
        });
        asignacionId = asignacion.id;
      } catch (err: unknown) {
        const status = (err as { response?: { status?: number } })?.response?.status;
        if (status !== 409) throw err;
        const plan = await fetchPlanificacion(periodo.id, carrera.id);
        const grupo = plan
          .find((materia) => materia.asignatura_id === asignarHorario.materia.asignatura_id)
          ?.grupos.find((item) => item.oferta_id === asignarHorario.grupo.oferta_id);
        const asignado = grupo?.docentes.find((item) => item.docente_id === docente.id);
        if (!asignado) throw err;
        asignacionId = asignado.asignacion_id;
      }

      await updateHorarioClase(asignarHorario.horario.id, {
        asignacion_docente_id: asignacionId,
      });

      setAsignarHorario(null);
      await cargar();
      setMensaje(`Docente ${nombreDocente(docente)} asignado al horario.`);
    } catch (err: unknown) {
      const detail = (err as { response?: { data?: { detail?: string } } })?.response?.data?.detail;
      setErrorAsignar(detail ?? "No se pudo asignar el docente al horario.");
    } finally {
      setAsignandoDocente(false);
    }
  };

  const quitarDocente = async (asignacionId: number) => {
    if (!window.confirm("¿Quitar este docente del grupo?")) return;
    try {
      await deleteAsignacionDocente(asignacionId);
      await cargar();
      setMensaje("Docente quitado del grupo.");
    } catch {
      setError("No se pudo quitar el docente.");
    }
  };

  const quitarHorario = async (horarioId: number) => {
    if (!window.confirm("¿Quitar este horario?")) return;
    try {
      await deleteHorarioClase(horarioId);
      await cargar();
      setMensaje("Horario quitado.");
    } catch {
      setError("No se pudo quitar el horario.");
    }
  };

  const eliminarGrupo = async (grupo: PlanificacionGrupo) => {
    if (!window.confirm(`¿Eliminar el grupo ${resumenGrupo(grupo)}?`)) return;
    try {
      await deleteOferta(grupo.oferta_id);
      await cargar();
      setMensaje("Grupo eliminado.");
    } catch (err: unknown) {
      const detail = (err as { response?: { data?: { detail?: string } } })?.response?.data?.detail;
      setError(detail ?? "No se pudo eliminar el grupo.");
    }
  };

  const modalidad = modalidadMalla(data);
  const niveles = useMemo(() => agruparPorNivel(data), [data]);

  const estudiantesFiltradosNivel = useMemo(() => {
    if (nivelFiltro === "TODOS") return estudiantesPlan;
    return estudiantesPlan.filter((e) => (e.nivel_nombre ?? "Sin nivel") === nivelFiltro);
  }, [estudiantesPlan, nivelFiltro]);
  const totalEstudiantesNivel = estudiantesFiltradosNivel.length;

  const nivelesEstudiantes = useMemo(() => {
    const names = new Set<string>();
    estudiantesPlan.forEach((e) => names.add(e.nivel_nombre ?? "Sin nivel"));
    return Array.from(names).sort((a, b) => a.localeCompare(b, "es", { numeric: true }));
  }, [estudiantesPlan]);

  const turnosEstudiantes = useMemo(() => {
    const names = new Set<string>();
    estudiantesPlan.forEach((e) => { if (e.turno_nombre) names.add(e.turno_nombre); });
    return Array.from(names).sort((a, b) => a.localeCompare(b, "es"));
  }, [estudiantesPlan]);

  const gruposEstudiantes = useMemo(() => {
    const names = new Set<string>();
    estudiantesPlan.forEach((e) => { if (e.grupo_nombre) names.add(e.grupo_nombre); });
    return Array.from(names).sort((a, b) => a.localeCompare(b, "es", { numeric: true }));
  }, [estudiantesPlan]);

  const estadosEstudiantes = useMemo(() => {
    const map = new Map<string, string>();
    estudiantesPlan.forEach((e) => {
      const codigo = (e.estado_codigo || "").toUpperCase();
      if (codigo && !map.has(codigo)) map.set(codigo, e.estado_nombre || codigo);
    });
    return Array.from(map.entries()).sort((a, b) => a[1].localeCompare(b[1], "es"));
  }, [estudiantesPlan]);

  const estudiantesModal = useMemo(() => {
    const q = matBusqueda.trim().toLowerCase();
    return estudiantesPlan.filter((e) => {
      if (matNivel !== "TODOS" && (e.nivel_nombre ?? "Sin nivel") !== matNivel) return false;
      if (matTurno !== "TODOS" && (e.turno_nombre ?? "Sin asignar") !== matTurno) return false;
      if (matGrupo !== "TODOS" && (e.grupo_nombre ?? "Sin asignar") !== matGrupo) return false;
      if (matEstado !== "TODOS" && (e.estado_codigo || "").toUpperCase() !== matEstado) return false;
      if (q) {
        const coincide =
          (e.nombre_completo ?? "").toLowerCase().includes(q) ||
          (e.cedula_identidad ?? "").toLowerCase().includes(q) ||
          (e.codigo_estudiante ?? "").toLowerCase().includes(q) ||
          (e.numero_matricula ?? "").toLowerCase().includes(q);
        if (!coincide) return false;
      }
      return true;
    });
  }, [estudiantesPlan, matBusqueda, matNivel, matTurno, matGrupo, matEstado]);

  const esElegibleEgreso = (e: EstudiantePlanificacionItem) =>
    (e.estado_codigo || "").toUpperCase() === "INSCRITO";
  const inscritosFiltrados = useMemo(
    () => estudiantesModal.filter(esElegibleEgreso),
    [estudiantesModal],
  );
  const seleccionadosInscritos = useMemo(
    () => estudiantesModal.filter((e) => esElegibleEgreso(e) && matSeleccionados.has(e.estudiante_id)),
    [estudiantesModal, matSeleccionados],
  );

  const abrirModalMatriculados = () => {
    setMatNivel(nivelFiltro === "TODOS" ? "TODOS" : nivelFiltro);
    setMatBusqueda("");
    setMatTurno("TODOS");
    setMatGrupo("TODOS");
    setMatEstado("TODOS");
    setMatSeleccionados(new Set());
    setMatMensaje(null);
    setMatError(null);
    setModalMatriculadosOpen(true);
    void cargarEstudiantesPlan();
  };

  const toggleSeleccionMat = (id: number) => {
    setMatSeleccionados((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleSeleccionarTodosInscritos = () => {
    setMatSeleccionados((prev) => {
      const todosSeleccionados =
        inscritosFiltrados.length > 0 &&
        inscritosFiltrados.every((e) => prev.has(e.estudiante_id));
      const next = new Set(prev);
      if (todosSeleccionados) {
        inscritosFiltrados.forEach((e) => next.delete(e.estudiante_id));
      } else {
        inscritosFiltrados.forEach((e) => next.add(e.estudiante_id));
      }
      return next;
    });
  };

  const handleEgresarSeleccionados = async () => {
    const ids = seleccionadosInscritos.map((e) => e.estudiante_id);
    if (ids.length === 0) return;
    const confirmar = window.confirm(
      `¿Marcar ${ids.length} estudiante(s) en estado Inscrito como Egresado?\n\n` +
      "Solo se cambiarán los estudiantes INSCRITO. Los que estén en Abandono, Congelado u otro estado no se modificarán.",
    );
    if (!confirmar) return;
    setMatCambiando(true);
    setMatError(null);
    setMatMensaje(null);
    try {
      const res = await egresarEstudiantesLote({
        estudiante_ids: ids,
        observacion: "Egreso por finalización de estudios (gestión desde planificación académica)",
      });
      setMatMensaje(res.mensaje);
      setMatSeleccionados(new Set());
      await cargarEstudiantesPlan();
    } catch (err: unknown) {
      const detail = (err as { response?: { data?: { detail?: string } } })?.response?.data?.detail;
      setMatError(detail ?? "No se pudo actualizar el estado de los estudiantes.");
    } finally {
      setMatCambiando(false);
    }
  };

  const totalGrupos = data.reduce((acc, materia) => acc + materia.grupos.length, 0);
  const totalDocentes = data.reduce(
    (acc, materia) => acc + materia.grupos.reduce((sum, grupo) => sum + grupo.docentes.length, 0),
    0,
  );
  const totalHorarios = data.reduce(
    (acc, materia) =>
      acc + materia.grupos.reduce(
        (sum, grupo) =>
          sum +
          (grupo.horarios_sin_docente ?? []).length +
          grupo.docentes.reduce((hsum, docente) => hsum + docente.horarios.length, 0),
        0,
      ),
    0,
  );
  const sinGrupo = data.filter((materia) => materia.grupos.length === 0).length;

  // Estadísticas de completitud
  const materiasPlanificadas = useMemo(() => {
    return data.filter(
      (materia) =>
        materia.grupos.length > 0 &&
        materiaTieneHorario(materia) &&
        materiaTieneDocente(materia),
    ).length;
  }, [data]);

  const porcentajeAvance = data.length > 0 ? Math.round((materiasPlanificadas / data.length) * 100) : 0;

  // Filtrado reactivo de niveles y materias según tabs y búsqueda
  const nivelesFiltrados = useMemo(() => {
    const q = busqueda.trim().toLowerCase();

    return niveles
      .map(([nivel, materias]): [string, PlanificacionMateria[]] => {
        if (nivelFiltro !== "TODOS" && nivel !== nivelFiltro) {
          return [nivel, []];
        }

        const materiasFiltradas = materias.filter((materia) => {
          // Filtro por texto
          if (q) {
            const coincideNombre = materia.asignatura_nombre.toLowerCase().includes(q);
            const coincideCodigo = (materia.codigo ?? "").toLowerCase().includes(q);
            if (!coincideNombre && !coincideCodigo) return false;
          }

          // Filtro por estado
          const tieneGrupo = materia.grupos.length > 0;
          const tienePendiente = (pendingTeachers[materia.asignatura_id] ?? []).length > 0;
          const tieneHorarios = materiaTieneHorario(materia);
          const tieneDocentes = materiaTieneDocente(materia);

          if (filtroEstado === "pendientes") {
            return !tieneGrupo || !tieneHorarios || !tieneDocentes || tienePendiente;
          }
          if (filtroEstado === "planificadas") {
            return tieneGrupo && tieneHorarios && tieneDocentes;
          }
          return true;
        });

        return [nivel, materiasFiltradas];
      })
      .filter(([, materias]) => materias.length > 0);
  }, [niveles, nivelFiltro, busqueda, filtroEstado, pendingTeachers]);

  const docentesDisponibles = docenteMateria
    ? docentes.filter((docente) => {
        const ocupados = new Set([
          ...docenteMateria.grupos.flatMap((grupo) => grupo.docentes.map((asignado) => asignado.docente_id)),
          ...(pendingTeachers[docenteMateria.asignatura_id] ?? []).map((item) => item.id),
        ]);
        return (
          !ocupados.has(docente.id) &&
          (!docenteBuscar ||
            nombreDocente(docente).toLowerCase().includes(docenteBuscar.toLowerCase()) ||
            (docente.codigo_docente ?? "").toLowerCase().includes(docenteBuscar.toLowerCase()))
        );
      })
    : [];

  const docentesAsignarDisponibles = asignarHorario
    ? docentes.filter((docente) => {
        const q = docenteAsignarBuscar.trim().toLowerCase();
        return (
          !q ||
          nombreDocente(docente).toLowerCase().includes(q) ||
          (docente.codigo_docente ?? "").toLowerCase().includes(q)
        );
      })
    : [];

  const turnoParaBloques = horarioTurnoId !== ""
    ? Number(horarioTurnoId)
    : (horarioDetalle?.grupo?.turno_id ?? null);
  const bloquesTurno = turnoParaBloques
    ? bloques.filter((bloque) => bloque.turno_id === turnoParaBloques)
    : bloques;

  const docenteHorarioNombre = horarioDetalle?.sinDocente
    ? "Sin docente (se asigna después)"
    : horarioDetalle?.pendiente
    ? nombreDocente(horarioDetalle.pendiente)
    : horarioDetalle?.docente?.docente_nombre ?? "";

  return (
    <div className="space-y-4 pb-10">
      {/* Encabezado Principal */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-md bg-orange-50 px-2.5 py-0.5 text-[11px] font-semibold text-[#dc661f] border border-orange-200">
                <GraduationCap size={13} />
                Planificación Académica
              </span>
              <span className="inline-flex items-center rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600">
                {modalidad}
              </span>
            </div>
            <h1 className="text-xl font-bold tracking-tight text-slate-900">{carrera.nombre}</h1>
            <p className="text-xs text-slate-500">
              Período: <span className="font-semibold text-slate-700">{periodo.nombre}</span> · Código carrera: <span className="font-semibold text-slate-700">{carrera.codigo}</span>
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 shadow-xs hover:bg-slate-50 transition"
              onClick={onBack}
            >
              Volver a carreras
            </button>
            <button
              type="button"
              className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-orange-200 bg-orange-50/80 px-3.5 py-2 text-xs font-semibold text-[#b8500f] hover:bg-orange-100 transition disabled:opacity-50"
              onClick={() => void handleCargarMalla()}
              disabled={cargandoMalla}
            >
              <Plus size={14} />
              {cargandoMalla ? "Cargando malla..." : "Cargar Malla"}
            </button>
            <button
              type="button"
              className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 shadow-xs hover:bg-slate-50 transition disabled:opacity-50"
              onClick={() => void cargar()}
              disabled={loading}
              title="Recargar datos"
            >
              <RefreshCw size={13} className={loading ? "animate-spin" : ""} />
              Recargar
            </button>
            {onExportExcel && (
              <button
                type="button"
                className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-emerald-300 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-800 shadow-xs hover:bg-emerald-100 transition disabled:opacity-50"
                onClick={onExportExcel}
                disabled={descargandoExcel}
                title="Descargar formato Excel con las materias del pensum y horarios existentes"
              >
                <FileSpreadsheet size={13} className="text-emerald-600" />
                {descargandoExcel ? "Exportando..." : "Exportar Excel"}
              </button>
            )}
            {onImportExcel && (
              <button
                type="button"
                className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-orange-300 bg-orange-50 px-3 py-2 text-xs font-semibold text-[#dc661f] shadow-xs hover:bg-orange-100 transition"
                onClick={onImportExcel}
                title="Subir archivo Excel completado con horarios de semestres/años"
              >
                <Upload size={13} className="text-[#dc661f]" />
                Importar Horarios Excel
              </button>
            )}
            <button
              type="button"
              className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-sky-300 bg-sky-50 px-3 py-2 text-xs font-semibold text-sky-800 shadow-xs hover:bg-sky-100 transition disabled:opacity-50"
              onClick={() => void handleDescargarHorarioPdf()}
              disabled={descargandoPdf}
              title="Descargar Horario de Clases oficial en formato PDF"
            >
              <FileText size={13} className="text-sky-600" />
              {descargandoPdf ? "Descargando..." : "Descargar Horario PDF"}
            </button>
            <button
              type="button"
              className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#dc661f] px-4 py-2 text-xs font-bold text-white shadow-sm hover:bg-[#c2570f] transition"
              onClick={onFinalize}
            >
              <CheckCircle2 size={14} />
              Finalizar planificación
            </button>
          </div>
        </div>

        {/* Barra de progreso de planificación */}
        {data.length > 0 && (
          <div className="mt-5 border-t border-slate-100 pt-4">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-slate-600">
                Progreso de asignación: <strong className="text-slate-900">{materiasPlanificadas}</strong> de {data.length} materias planificadas
              </span>
              <span className="font-bold text-[#dc661f]">{porcentajeAvance}%</span>
            </div>
            <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-100">
              <div
                className="h-full rounded-full bg-[#dc661f] transition-all duration-500 ease-out"
                style={{ width: `${porcentajeAvance}%` }}
              />
            </div>
          </div>
        )}
      </div>

      {/* Tarjetas de Métricas / KPI */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        <div className="rounded-xl border border-slate-200 bg-white p-3.5 shadow-xs">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">Materias Totales</p>
          <div className="mt-1.5 flex items-baseline justify-between">
            <span className="text-2xl font-bold tracking-tight text-slate-900">{data.length}</span>
            <BookOpen size={18} className="text-slate-300" />
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-3.5 shadow-xs">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">Grupos Activos</p>
          <div className="mt-1.5 flex items-baseline justify-between">
            <span className="text-2xl font-bold tracking-tight text-slate-900">{totalGrupos}</span>
            <Users size={18} className="text-slate-300" />
          </div>
        </div>
        <button
          type="button"
          onClick={abrirModalMatriculados}
          className="rounded-xl border border-slate-200 bg-white p-3.5 text-left shadow-xs transition hover:border-teal-300 hover:bg-teal-50/40 hover:shadow-sm"
          title="Ver estudiantes matriculados y cambiar estado a Egresado"
        >
          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">Estudiantes Matriculados</p>
          <div className="mt-1.5 flex items-baseline justify-between">
            <span className="text-2xl font-bold tracking-tight text-teal-700">
              {loadingEstudiantesPlan ? "…" : totalEstudiantesNivel}
            </span>
            <GraduationCap size={18} className="text-teal-500" />
          </div>
          <p className="mt-0.5 truncate text-[10px] text-slate-400">
            {nivelFiltro === "TODOS" ? "Todos los niveles · clic para ver" : `${nivelFiltro} · clic para ver`}
          </p>
        </button>
        <div className="rounded-xl border border-slate-200 bg-white p-3.5 shadow-xs">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">Docentes</p>
          <div className="mt-1.5 flex items-baseline justify-between">
            <span className="text-2xl font-bold tracking-tight text-slate-900">{totalDocentes}</span>
            <User size={18} className="text-slate-300" />
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-3.5 shadow-xs">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">Horarios Clases</p>
          <div className="mt-1.5 flex items-baseline justify-between">
            <span className="text-2xl font-bold tracking-tight text-slate-900">{totalHorarios}</span>
            <Clock size={18} className="text-slate-300" />
          </div>
        </div>
        <div className={`rounded-xl border p-3.5 shadow-xs ${sinGrupo > 0 ? "border-amber-200 bg-amber-50/50" : "border-slate-200 bg-white"}`}>
          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">Sin Asignar</p>
          <div className="mt-1.5 flex items-baseline justify-between">
            <span className={`text-2xl font-bold tracking-tight ${sinGrupo > 0 ? "text-amber-800" : "text-emerald-700"}`}>
              {sinGrupo}
            </span>
            <AlertTriangle size={18} className={sinGrupo > 0 ? "text-amber-500" : "text-emerald-400"} />
          </div>
        </div>
      </div>

      {/* Alertas informativas */}
      {mensaje && (
        <div className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs text-emerald-800">
          <CheckCircle2 size={16} className="text-emerald-600 shrink-0" />
          <span>{mensaje}</span>
        </div>
      )}
      {error && (
        <div className="flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-xs text-red-700">
          <AlertTriangle size={16} className="text-red-600 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Barra de Filtros por Nivel (Semestre/Año/Módulo) y Búsqueda */}
      {data.length > 0 && (
        <div className="rounded-xl border border-slate-200 bg-white p-3.5 shadow-sm space-y-3">
          {/* Fila 1: Botones de selección de nivel/semestre/módulo */}
          <div>
            <div className="mb-2 flex items-center justify-between">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                <Layers size={13} className="text-[#dc661f]" />
                Ver por grupo / nivel ({modalidad}):
              </span>
              <span className="text-[11px] text-slate-400 font-medium">
                {nivelFiltro === "TODOS" ? "Mostrando todos los niveles" : `Filtrado por: ${nivelFiltro}`}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => setNivelFiltro("TODOS")}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                  nivelFiltro === "TODOS"
                    ? "bg-[#dc661f] text-white shadow-sm ring-1 ring-[#dc661f]"
                    : "border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 hover:border-slate-300"
                }`}
              >
                <span>Todas</span>
                <span
                  className={`rounded-full px-1.5 py-0.2 text-[10px] font-bold ${
                    nivelFiltro === "TODOS" ? "bg-white/20 text-white" : "bg-slate-200 text-slate-700"
                  }`}
                >
                  {data.length}
                </span>
              </button>

              {niveles.map(([nivel, materias]) => {
                const completas = materias.filter(
                  (m) => m.grupos.length > 0 && materiaTieneHorario(m) && materiaTieneDocente(m),
                ).length;
                const esActivo = nivelFiltro === nivel;

                return (
                  <button
                    key={nivel}
                    type="button"
                    onClick={() => setNivelFiltro(nivel)}
                    className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                      esActivo
                        ? "bg-[#dc661f] text-white shadow-sm ring-1 ring-[#dc661f]"
                        : "border border-slate-200 bg-white text-slate-700 hover:border-orange-300 hover:bg-orange-50/40"
                    }`}
                  >
                    <span>{nivel}</span>
                    <span
                      className={`rounded-full px-1.5 py-0.2 text-[10px] font-bold ${
                        esActivo
                          ? "bg-white/20 text-white"
                          : completas === materias.length
                          ? "bg-emerald-100 text-emerald-800"
                          : "bg-slate-100 text-slate-600"
                      }`}
                    >
                      {materias.length}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Fila 2: Búsqueda y Filtros de Estado */}
          <div className="flex flex-col gap-2 pt-2 border-t border-slate-100 sm:flex-row sm:items-center sm:justify-between">
            <div className="relative flex-1 max-w-sm">
              <Search size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                className="w-full rounded-lg border border-slate-200 bg-slate-50/60 pl-8 pr-7 py-1.5 text-xs text-slate-800 placeholder-slate-400 focus:bg-white focus:border-[#dc661f] focus:outline-none transition"
                placeholder="Buscar asignatura o código..."
                value={busqueda}
                onChange={(e) => setBusqueda(e.target.value)}
              />
              {busqueda && (
                <button
                  type="button"
                  onClick={() => setBusqueda("")}
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                >
                  <X size={13} />
                </button>
              )}
            </div>

            <div className="flex items-center gap-1.5">
              <span className="text-[11px] text-slate-400 flex items-center gap-1">
                <Filter size={11} /> Estado:
              </span>
              <button
                type="button"
                onClick={() => setFiltroEstado("todos")}
                className={`rounded-md px-2 py-1 text-[11px] font-medium transition ${
                  filtroEstado === "todos"
                    ? "bg-slate-800 text-white font-semibold"
                    : "text-slate-600 hover:bg-slate-100"
                }`}
              >
                Todas
              </button>
              <button
                type="button"
                onClick={() => setFiltroEstado("pendientes")}
                className={`rounded-md px-2 py-1 text-[11px] font-medium transition ${
                  filtroEstado === "pendientes"
                    ? "bg-amber-600 text-white font-semibold"
                    : "text-amber-800 bg-amber-50 hover:bg-amber-100"
                }`}
              >
                Pendientes
              </button>
              <button
                type="button"
                onClick={() => setFiltroEstado("planificadas")}
                className={`rounded-md px-2 py-1 text-[11px] font-medium transition ${
                  filtroEstado === "planificadas"
                    ? "bg-emerald-600 text-white font-semibold"
                    : "text-emerald-800 bg-emerald-50 hover:bg-emerald-100"
                }`}
              >
                Planificadas
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Contenido Principal: Grilla de Materias agrupadas */}
      {loading ? (
        <div className="rounded-xl border border-slate-200 bg-white p-12 text-center">
          <RefreshCw size={24} className="mx-auto animate-spin text-[#dc661f]" />
          <p className="mt-3 text-xs font-medium text-slate-500">Cargando planificación de materias...</p>
        </div>
      ) : data.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white p-12 text-center">
          <BookOpen size={36} className="mx-auto text-slate-300" />
          <h3 className="mt-3 text-sm font-bold text-slate-800">No hay materias cargadas para esta carrera</h3>
          <p className="mt-1 text-xs text-slate-500 max-w-md mx-auto">
            Hacé clic en “Cargar Malla” para importar automáticamente todas las asignaturas desde el pensum académico.
          </p>
          <button
            type="button"
            className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-[#dc661f] px-4 py-2 text-xs font-bold text-white shadow-sm hover:bg-[#c2570f] transition"
            onClick={() => void handleCargarMalla()}
          >
            <Plus size={14} />
            Cargar Materias de la Malla
          </button>
        </div>
      ) : nivelesFiltrados.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white p-10 text-center">
          <Search size={28} className="mx-auto text-slate-300" />
          <p className="mt-2 text-sm font-semibold text-slate-700">No se encontraron materias con los filtros actuales</p>
          <p className="mt-0.5 text-xs text-slate-400">Probá cambiando el término de búsqueda o el filtro de nivel.</p>
          <button
            type="button"
            className="mt-3 inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50"
            onClick={() => {
              setNivelFiltro("TODOS");
              setBusqueda("");
              setFiltroEstado("todos");
            }}
          >
            Restablecer filtros
          </button>
        </div>
      ) : (
        <div className="space-y-6">
          {nivelesFiltrados.map(([nivel, materias]) => {
            const completasNivel = materias.filter(
              (m) => m.grupos.length > 0 && materiaTieneHorario(m) && materiaTieneDocente(m),
            ).length;

            return (
              <div key={nivel} className="space-y-3">
                {/* Cabecera del Nivel / Semestre */}
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200/80 pb-2.5">
                  <div className="flex items-center gap-2.5">
                    <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-orange-100 text-xs font-bold text-[#b8500f]">
                      {nivel.charAt(0)}
                    </span>
                    <div>
                      <h2 className="text-sm font-bold text-slate-900">{nivel}</h2>
                      <p className="text-[11px] text-slate-500">
                        {materias.length} materia{materias.length !== 1 ? "s" : ""} · {completasNivel} de {materias.length} planificadas
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <span
                      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10.5px] font-semibold border ${
                        completasNivel === materias.length
                          ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                          : completasNivel > 0
                          ? "bg-amber-50 text-amber-700 border-amber-200"
                          : "bg-slate-100 text-slate-600 border-slate-200"
                      }`}
                    >
                      {completasNivel === materias.length ? (
                        <>
                          <CheckCircle2 size={11} /> Completo
                        </>
                      ) : (
                        `${completasNivel}/${materias.length} Listas`
                      )}
                    </span>

                    <button
                      type="button"
                      onClick={() => void handleDescargarHorarioPdf(materias[0]?.nivel_id, nivel)}
                      disabled={descargandoPdf}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-sky-200 bg-sky-50 px-2.5 py-1 text-xs font-semibold text-sky-800 hover:bg-sky-100 transition shadow-xs disabled:opacity-50"
                      title={`Descargar Horario Oficial PDF de ${nivel}`}
                    >
                      <FileText size={12} className="text-sky-600" />
                      <span>Horario PDF</span>
                    </button>
                  </div>
                </div>

                {/* Grilla moderna de tarjetas de materias (2 columnas en pantallas amplias) */}
                <div className="grid grid-cols-1 gap-3.5 lg:grid-cols-2">
                  {materias.map((materia) => {
                    const pendientes = pendingTeachers[materia.asignatura_id] ?? [];
                    const tieneGrupos = materia.grupos.length > 0;
                    const tieneHorarios = materiaTieneHorario(materia);
                    const tieneDocentes = materiaTieneDocente(materia);
                    const estaCompleta = tieneGrupos && tieneHorarios && tieneDocentes;
                    const enProgreso = !estaCompleta && (tieneGrupos || pendientes.length > 0);

                    return (
                      <div
                        key={materia.asignatura_id}
                        className={`flex flex-col justify-between rounded-xl border bg-white p-4 shadow-xs transition hover:shadow-sm ${
                          estaCompleta
                            ? "border-emerald-200/80 hover:border-emerald-400"
                            : enProgreso
                            ? "border-amber-200 hover:border-amber-400"
                            : "border-slate-200 hover:border-orange-300"
                        }`}
                      >
                        {/* Cabecera de la Tarjeta */}
                        <div>
                          <div className="flex items-start justify-between gap-2">
                            <div className="space-y-1 min-w-0 flex-1">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10.5px] font-bold text-slate-700 border border-slate-200">
                                  {materia.codigo || "S/C"}
                                </span>
                                {nivelFiltro === "TODOS" && (
                                  <span className="rounded bg-orange-50 px-1.5 py-0.5 text-[10px] font-medium text-orange-700">
                                    {materia.nivel_nombre ?? nivel}
                                  </span>
                                )}
                              </div>
                              <h3 className="text-sm font-bold text-slate-900 leading-snug">
                                {materia.asignatura_nombre}
                              </h3>
                            </div>

                            {/* Badge de estado */}
                            <div className="shrink-0">
                              {estaCompleta ? (
                                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700 border border-emerald-200">
                                  <CheckCircle2 size={10} /> Planificada
                                </span>
                              ) : enProgreso ? (
                                <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-bold text-amber-700 border border-amber-200">
                                  <Clock size={10} /> En proceso
                                </span>
                              ) : (
                                <span className="inline-flex items-center rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-medium text-slate-500 border border-slate-200">
                                  Sin asignar
                                </span>
                              )}
                            </div>
                          </div>

                          {/* Sección de Docentes Pendientes (seleccionados pero falta asignar turno/horario) */}
                          {pendientes.length > 0 && (
                            <div className="mt-3 space-y-2">
                              {pendientes.map((docente) => (
                                <div
                                  key={docente.id}
                                  className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-sky-200 bg-sky-50/80 p-2.5"
                                >
                                  <div className="min-w-0">
                                    <div className="flex items-center gap-1 text-[11.5px] font-bold text-slate-800">
                                      <User size={12} className="text-sky-600" />
                                      <span>{nombreDocente(docente)}</span>
                                    </div>
                                    <p className="text-[10px] text-sky-700">
                                      Pendiente: seleccioná turno, grupo y bloque horario
                                    </p>
                                  </div>
                                  <div className="flex items-center gap-1">
                                    <button
                                      type="button"
                                      className="inline-flex items-center gap-1 rounded-md bg-[#dc661f] px-2.5 py-1 text-[11px] font-bold text-white shadow-xs hover:bg-[#c2570f] transition"
                                      onClick={() => abrirHorarioPendiente(materia, docente)}
                                    >
                                      <CalendarDays size={11} />
                                      Definir horario
                                    </button>
                                    <button
                                      type="button"
                                      className="grid h-6 w-6 place-items-center rounded-md text-slate-400 hover:bg-red-50 hover:text-red-600 transition"
                                      title="Quitar docente"
                                      onClick={() => quitarDocentePendiente(materia.asignatura_id, docente.id)}
                                    >
                                      <X size={12} />
                                    </button>
                                  </div>
                                </div>
                              ))}
                            </div>
                          )}

                          {/* Contenido: Si no tiene grupos ni pendientes */}
                          {!tieneGrupos && pendientes.length === 0 ? (
                            <div className="mt-3 space-y-2">
                              <div className="flex items-center justify-between rounded-lg border border-dashed border-slate-200 bg-slate-50/70 px-3 py-2 text-xs text-slate-500">
                                <span className="text-[11px]">Sin horario definido</span>
                                <span className="text-[10px] text-slate-400">Primero definí el horario; el docente puede asignarse después.</span>
                              </div>
                              <div className="flex flex-wrap gap-2">
                                <button
                                  type="button"
                                  className="inline-flex flex-1 items-center justify-center gap-1 rounded-md bg-[#dc661f] px-2.5 py-1.5 text-[10.5px] font-bold text-white shadow-xs hover:bg-[#c2570f] transition"
                                  onClick={() => abrirHorarioSinDocente(materia)}
                                >
                                  <CalendarDays size={11} />
                                  Definir horario
                                </button>
                                <button
                                  type="button"
                                  className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-[10.5px] font-semibold text-slate-700 shadow-2xs transition hover:border-orange-300 hover:text-[#dc661f]"
                                  onClick={() => abrirDocenteModal(materia)}
                                >
                                  <UserPlus size={11} />
                                  Asignar docente
                                </button>
                              </div>
                            </div>
                          ) : (
                            /* Lista de Grupos Asignados */
                            <div className="mt-3 space-y-2.5">
                              {materia.grupos.map((grupo) => (
                                <div
                                  key={grupo.oferta_id}
                                  className="overflow-hidden rounded-lg border border-slate-200 bg-slate-50/50"
                                >
                                  {/* Encabezado del Grupo */}
                                  <div className="flex items-center justify-between border-b border-slate-200/70 bg-white px-3 py-1.5">
                                    <div className="flex items-center gap-1.5">
                                      <span className="rounded bg-orange-100/70 px-2 py-0.5 text-[10px] font-bold text-[#b8500f]">
                                        {grupo.grupo_nombre ?? "Grupo"}
                                      </span>
                                      <span className="rounded bg-slate-100 px-2 py-0.5 text-[10px] font-medium text-slate-600">
                                        {grupo.turno_nombre ?? "Turno"}
                                      </span>
                                    </div>
                                    <div className="flex items-center gap-1">
                                      <button
                                        type="button"
                                        className="inline-flex items-center gap-0.5 rounded px-1.5 py-0.5 text-[10px] font-semibold text-[#dc661f] hover:bg-orange-50 transition"
                                        title="Agregar otro horario a este grupo"
                                        onClick={() => abrirHorarioSinDocente(materia, grupo)}
                                      >
                                        <Plus size={10} /> Horario
                                      </button>
                                      <button
                                        type="button"
                                        className="grid h-6 w-6 place-items-center rounded text-slate-400 hover:bg-red-50 hover:text-red-600 transition"
                                        title="Eliminar grupo"
                                        onClick={() => void eliminarGrupo(grupo)}
                                      >
                                        <Trash2 size={11} />
                                      </button>
                                    </div>
                                  </div>

                                  {/* Docentes y horarios del grupo */}
                                  <div className="p-2.5 space-y-2">
                                    {grupo.docentes.map((docente) => (
                                        <div
                                          key={docente.asignacion_id}
                                          className="rounded-md border border-slate-200/70 bg-white p-2"
                                        >
                                          <div className="flex items-center justify-between gap-2">
                                            <div className="flex items-center gap-1 text-[11px] font-semibold text-slate-800">
                                              <User size={11} className="text-slate-400" />
                                              <span>{docente.docente_nombre}</span>
                                            </div>
                                            <div className="flex items-center gap-1">
                                              <button
                                                type="button"
                                                className="inline-flex items-center gap-0.5 rounded px-1.5 py-0.5 text-[10px] font-semibold text-[#dc661f] hover:bg-orange-50 transition"
                                                onClick={() => abrirHorarioExistente(materia, grupo, docente)}
                                              >
                                                <Plus size={10} /> Horario
                                              </button>
                                              <button
                                                type="button"
                                                className="grid h-5 w-5 place-items-center rounded text-slate-400 hover:text-red-600"
                                                title="Quitar docente"
                                                onClick={() => void quitarDocente(docente.asignacion_id)}
                                              >
                                                <X size={10} />
                                              </button>
                                            </div>
                                          </div>

                                          {/* Chips de Horarios */}
                                          <div className="mt-1.5 flex flex-wrap gap-1">
                                            {docente.horarios.length === 0 ? (
                                              <span className="text-[9.5px] text-amber-700 bg-amber-50 px-1.5 py-0.5 rounded border border-amber-200">
                                                Sin horario definido
                                              </span>
                                            ) : (
                                              docente.horarios.map((horario) => (
                                                <span
                                                  key={horario.id}
                                                  className="inline-flex items-center gap-1 rounded bg-slate-50 px-1.5 py-0.5 text-[10px] text-slate-700 border border-slate-200"
                                                >
                                                  <Clock size={9} className="text-slate-400" />
                                                  <strong className="font-semibold">
                                                    {DIAS[horario.dia_semana] ?? `Día ${horario.dia_semana}`}
                                                  </strong>{" "}
                                                  {horario.hora_inicio.slice(0, 5)}–{horario.hora_fin.slice(0, 5)}
                                                  <button
                                                    type="button"
                                                    className="ml-0.5 text-slate-400 hover:text-red-600"
                                                    title="Quitar horario"
                                                    onClick={() => void quitarHorario(horario.id)}
                                                  >
                                                    <X size={9} />
                                                  </button>
                                                </span>
                                              ))
                                            )}
                                          </div>
                                        </div>
                                    ))}

                                    {(grupo.horarios_sin_docente ?? []).length > 0 && (
                                      <div className="space-y-1 rounded-md border border-amber-200 bg-amber-50/70 p-2">
                                        <p className="flex items-center gap-1 text-[10px] font-bold text-amber-800">
                                          <AlertTriangle size={10} /> Horarios definidos sin docente
                                        </p>
                                        {(grupo.horarios_sin_docente ?? []).map((horario) => (
                                          <div
                                            key={horario.id}
                                            className="flex flex-wrap items-center justify-between gap-1.5 rounded border border-amber-200 bg-white px-1.5 py-1"
                                          >
                                            <span className="inline-flex items-center gap-1 text-[10px] text-slate-700">
                                              <Clock size={9} className="text-amber-600" />
                                              <strong className="font-semibold">
                                                {DIAS[horario.dia_semana] ?? `Día ${horario.dia_semana}`}
                                              </strong>{" "}
                                              {horario.hora_inicio.slice(0, 5)}–{horario.hora_fin.slice(0, 5)}
                                            </span>
                                            <div className="flex items-center gap-1">
                                              <button
                                                type="button"
                                                className="inline-flex items-center gap-0.5 rounded bg-amber-600 px-1.5 py-0.5 text-[9.5px] font-bold text-white hover:bg-amber-700 transition"
                                                onClick={() => abrirAsignarDocente(materia, grupo, horario)}
                                              >
                                                <UserPlus size={9} /> Asignar docente
                                              </button>
                                              <button
                                                type="button"
                                                className="grid h-5 w-5 place-items-center rounded text-slate-400 hover:text-red-600"
                                                title="Quitar horario"
                                                onClick={() => void quitarHorario(horario.id)}
                                              >
                                                <X size={9} />
                                              </button>
                                            </div>
                                          </div>
                                        ))}
                                      </div>
                                    )}

                                    {grupo.docentes.length === 0 && (grupo.horarios_sin_docente ?? []).length === 0 && (
                                      <p className="text-[10.5px] text-slate-400">Sin docente ni horario asignado.</p>
                                    )}
                                  </div>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>

                        {/* Pie de tarjeta con botón para agregar otro docente / grupo */}
                        {(tieneGrupos || pendientes.length > 0) && (
                          <div className="mt-3 flex flex-wrap justify-end gap-3 border-t border-slate-100 pt-2.5">
                            <button
                              type="button"
                              className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-600 hover:text-[#dc661f] transition"
                              onClick={() => abrirHorarioSinDocente(materia)}
                            >
                              <CalendarDays size={12} />
                              Definir otro horario / grupo
                            </button>
                            <button
                              type="button"
                              className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#dc661f] hover:text-[#b8500f] transition"
                              onClick={() => abrirDocenteModal(materia)}
                            >
                              <UserPlus size={12} />
                              Agregar otro docente / grupo
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Modal: agregar docente (solo docente) */}
      {docenteMateria && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4">
          <div className="flex max-h-[90vh] w-full max-w-lg flex-col overflow-hidden rounded-xl bg-white shadow-2xl">
            <div className="flex items-start justify-between gap-3 border-b border-slate-200 px-5 py-4">
              <div>
                <p className="pg-eyebrow">Agregar docente</p>
                <h2 className="text-[15px] font-semibold text-slate-900">{docenteMateria.asignatura_nombre}</h2>
                <p className="mt-0.5 text-[11px] text-slate-500">
                  {docenteMateria.codigo} · {docenteMateria.nivel_nombre ?? "Sin nivel"}
                </p>
              </div>
              <button type="button" className="app-btn app-btn-ghost h-8 w-8 p-0" onClick={() => setDocenteMateria(null)} aria-label="Cerrar">
                <X size={16} />
              </button>
            </div>

            <div className="space-y-2 overflow-y-auto px-5 py-4">
              <p className="text-[11px] text-slate-500">
                Elegí el docente. El turno, grupo y horario se definen en el siguiente paso.
              </p>
              <input
                className="app-input"
                placeholder="Buscar docente por nombre o código..."
                value={docenteBuscar}
                onChange={(event) => setDocenteBuscar(event.target.value)}
                autoFocus
              />
              <div className="max-h-64 space-y-1 overflow-y-auto rounded-lg border border-slate-200 p-2">
                {docentesDisponibles.map((docente) => (
                  <button
                    type="button"
                    key={docente.id}
                    className={`flex w-full items-center justify-between gap-2 rounded px-2 py-1.5 text-left text-[11.5px] ${
                      docenteId === docente.id ? "bg-[#fdf1e9] text-[#b8500f]" : "hover:bg-slate-50"
                    }`}
                    onClick={() => setDocenteId(docente.id)}
                  >
                    <span className="font-medium">{nombreDocente(docente)}</span>
                    {docente.codigo_docente && <span className="text-[10px] text-slate-400">{docente.codigo_docente}</span>}
                  </button>
                ))}
                {docentesDisponibles.length === 0 && (
                  <p className="py-3 text-center text-[11px] text-slate-400">
                    No hay docentes disponibles o ya están asignados a esta materia.
                  </p>
                )}
              </div>
              {modalError && <p className="text-[12px] font-medium text-red-600">{modalError}</p>}
            </div>

            <div className="flex justify-end gap-2 border-t border-slate-200 px-5 py-3">
              <button type="button" className="app-btn app-btn-secondary" onClick={() => setDocenteMateria(null)}>Cancelar</button>
              <button type="button" className="app-btn app-btn-primary" onClick={agregarDocentePendiente} disabled={docenteId === ""}>
                Agregar docente
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal: nuevo horario (turno, grupo, día y bloque) */}
      {horarioDetalle && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4">
          <div className="w-full max-w-lg rounded-xl bg-white p-5 shadow-2xl">
            <div className="mb-3 flex items-start justify-between gap-3">
              <div>
                <p className="pg-eyebrow">
                  {horarioDetalle.sinDocente ? "Nuevo horario sin docente" : "Nuevo horario"}
                </p>
                <h2 className="text-[15px] font-semibold text-slate-900">
                  {horarioDetalle.sinDocente ? "Definir turno, grupo, día y bloque" : docenteHorarioNombre}
                </h2>
                <p className="mt-0.5 text-[11px] text-slate-500">
                  {horarioDetalle.materia.asignatura_nombre} · {horarioDetalle.materia.codigo}
                </p>
              </div>
              <button type="button" className="app-btn app-btn-ghost h-8 w-8 p-0" onClick={() => setHorarioDetalle(null)} aria-label="Cerrar">
                <X size={16} />
              </button>
            </div>

            <p className={`mb-3 rounded-lg border px-3 py-2 text-[11px] ${
              horarioDetalle.sinDocente
                ? "border-amber-200 bg-amber-50 text-amber-800"
                : "border-sky-200 bg-sky-50 text-sky-800"
            }`}>
              {horarioDetalle.sinDocente
                ? "Primero definí el Turno, Grupo, Día y Bloque horario. El docente quedará pendiente y podrás asignarlo después."
                : "Podés elegir el Turno (mañana, tarde o noche), Grupo, Día y Bloque horario para este horario del docente."}
            </p>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="app-label">Turno</label>
                <select
                  className="app-input"
                  value={horarioTurnoId}
                  onChange={(event) => {
                    setHorarioTurnoId(event.target.value ? Number(event.target.value) : "");
                    setHorarioBloqueId("");
                  }}
                >
                  <option value="">Seleccionar turno</option>
                  {turnos.map((turno) => (
                    <option key={turno.id} value={turno.id}>{turno.nombre}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="app-label">Grupo</label>
                <select
                  className="app-input"
                  value={horarioGrupoId}
                  onChange={(event) => setHorarioGrupoId(event.target.value ? Number(event.target.value) : "")}
                >
                  <option value="">Seleccionar grupo</option>
                  {grupos.map((grupo) => (
                    <option key={grupo.id} value={grupo.id}>{grupo.nombre}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="app-label">Día</label>
                <select
                  className="app-input"
                  value={horarioDia}
                  onChange={(event) => setHorarioDia(event.target.value ? Number(event.target.value) : "")}
                >
                  <option value="">Seleccionar</option>
                  {DIAS.slice(1).map((dia, index) => (
                    <option key={dia} value={index + 1}>{dia}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="app-label">Bloque horario</label>
                <select
                  className="app-input"
                  value={horarioBloqueId}
                  onChange={(event) => setHorarioBloqueId(event.target.value ? Number(event.target.value) : "")}
                >
                  <option value="">Seleccionar</option>
                  {bloquesTurno.map((bloque) => (
                    <option key={bloque.id} value={bloque.id}>
                      {bloque.nombre} · {bloque.hora_inicio.slice(0, 5)}–{bloque.hora_fin.slice(0, 5)}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {bloquesTurno.length === 0 && (
              <div className="mt-2 flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2">
                <AlertTriangle size={14} className="mt-0.5 text-amber-600" />
                <p className="text-[11px] text-amber-800">
                  No hay bloques horarios para este turno. Configuralos en Bloques y Grupos.
                </p>
              </div>
            )}

            {modalError && <p className="mt-2 text-[12px] font-medium text-red-600">{modalError}</p>}

            <div className="mt-4 flex justify-end gap-2">
              <button type="button" className="app-btn app-btn-secondary" onClick={() => setHorarioDetalle(null)}>Cancelar</button>
              <button type="button" className="app-btn app-btn-primary" onClick={() => void guardarHorario()} disabled={saving}>
                {saving ? "Guardando..." : "Agregar horario"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal: asignar docente a un horario ya definido */}
      {asignarHorario && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4">
          <div className="flex max-h-[90vh] w-full max-w-lg flex-col overflow-hidden rounded-xl bg-white shadow-2xl">
            <div className="flex items-start justify-between gap-3 border-b border-slate-200 px-5 py-4">
              <div>
                <p className="pg-eyebrow">Asignar docente al horario</p>
                <h2 className="text-[15px] font-semibold text-slate-900">
                  {asignarHorario.materia.asignatura_nombre}
                </h2>
                <p className="mt-0.5 text-[11px] text-slate-500">
                  {asignarHorario.materia.codigo} ·{" "}
                  {DIAS[asignarHorario.horario.dia_semana] ?? `Día ${asignarHorario.horario.dia_semana}`}{" "}
                  {asignarHorario.horario.hora_inicio.slice(0, 5)}–{asignarHorario.horario.hora_fin.slice(0, 5)}
                </p>
              </div>
              <button
                type="button"
                className="app-btn app-btn-ghost h-8 w-8 p-0"
                onClick={() => setAsignarHorario(null)}
                aria-label="Cerrar"
              >
                <X size={16} />
              </button>
            </div>

            <div className="space-y-2 overflow-y-auto px-5 py-4">
              <p className="text-[11px] text-slate-500">
                El horario ya está definido. Elegí el docente que cubrirá este bloque.
              </p>
              <input
                className="app-input"
                placeholder="Buscar docente por nombre o código..."
                value={docenteAsignarBuscar}
                onChange={(event) => setDocenteAsignarBuscar(event.target.value)}
                autoFocus
              />
              <div className="max-h-64 space-y-1 overflow-y-auto rounded-lg border border-slate-200 p-2">
                {docentesAsignarDisponibles.map((docente) => (
                  <button
                    type="button"
                    key={docente.id}
                    className={`flex w-full items-center justify-between gap-2 rounded px-2 py-1.5 text-left text-[11.5px] ${
                      docenteAsignarId === docente.id ? "bg-[#fdf1e9] text-[#b8500f]" : "hover:bg-slate-50"
                    }`}
                    onClick={() => setDocenteAsignarId(docente.id)}
                  >
                    <span className="font-medium">{nombreDocente(docente)}</span>
                    {docente.codigo_docente && (
                      <span className="text-[10px] text-slate-400">{docente.codigo_docente}</span>
                    )}
                  </button>
                ))}
                {docentesAsignarDisponibles.length === 0 && (
                  <p className="py-3 text-center text-[11px] text-slate-400">
                    No se encontraron docentes.
                  </p>
                )}
              </div>
              {errorAsignar && <p className="text-[12px] font-medium text-red-600">{errorAsignar}</p>}
            </div>

            <div className="flex justify-end gap-2 border-t border-slate-200 px-5 py-3">
              <button type="button" className="app-btn app-btn-secondary" onClick={() => setAsignarHorario(null)}>
                Cancelar
              </button>
              <button
                type="button"
                className="app-btn app-btn-primary"
                onClick={() => void guardarAsignacionDocente()}
                disabled={docenteAsignarId === "" || asignandoDocente}
              >
                {asignandoDocente ? "Asignando..." : "Asignar docente"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal de estudiantes matriculados: filtros y cambio masivo a Egresado */}
      {modalMatriculadosOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-sm"
          onClick={() => setModalMatriculadosOpen(false)}
        >
          <div
            className="flex max-h-[92vh] w-full max-w-6xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3 border-b border-slate-100 px-5 py-4">
              <div>
                <span className="inline-flex items-center gap-1.5 rounded-md border border-teal-200 bg-teal-50 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-teal-700">
                  <GraduationCap size={12} /> Estudiantes matriculados
                </span>
                <h3 className="mt-1 text-base font-black text-slate-900">{carrera.nombre}</h3>
                <p className="text-xs text-slate-500">
                  {periodo.nombre} · {matNivel === "TODOS" ? "Todos los niveles" : matNivel} ·{" "}
                  {estudiantesModal.length} de {estudiantesPlan.length} estudiante(s)
                </p>
              </div>
              <button
                type="button"
                onClick={() => setModalMatriculadosOpen(false)}
                className="rounded-xl p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
              >
                <X size={18} />
              </button>
            </div>

            {/* Filtros del modal */}
            <div className="space-y-3 border-b border-slate-100 bg-slate-50/60 px-5 py-3">
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-6">
                <div className="relative sm:col-span-2">
                  <Search size={13} className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    placeholder="Buscar nombre, CI, código o N° matrícula..."
                    value={matBusqueda}
                    onChange={(e) => setMatBusqueda(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 bg-white py-1.5 pl-8 pr-3 text-xs text-slate-800 outline-none transition focus:border-[#dc661f]"
                  />
                </div>
                <select
                  value={matNivel}
                  onChange={(e) => setMatNivel(e.target.value)}
                  className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-700 outline-none"
                >
                  <option value="TODOS">Todos los niveles</option>
                  {nivelesEstudiantes.map((n) => (
                    <option key={n} value={n}>{n}</option>
                  ))}
                </select>
                <select
                  value={matTurno}
                  onChange={(e) => setMatTurno(e.target.value)}
                  className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-700 outline-none"
                >
                  <option value="TODOS">Todos los turnos</option>
                  {turnosEstudiantes.map((t) => (
                    <option key={t} value={t}>{t}</option>
                  ))}
                </select>
                <select
                  value={matGrupo}
                  onChange={(e) => setMatGrupo(e.target.value)}
                  className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-700 outline-none"
                >
                  <option value="TODOS">Todos los grupos</option>
                  {gruposEstudiantes.map((g) => (
                    <option key={g} value={g}>{g}</option>
                  ))}
                </select>
                <select
                  value={matEstado}
                  onChange={(e) => setMatEstado(e.target.value)}
                  className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-700 outline-none"
                >
                  <option value="TODOS">Todos los estados</option>
                  {estadosEstudiantes.map(([codigo, nombre]) => (
                    <option key={codigo} value={codigo}>{nombre}</option>
                  ))}
                </select>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={toggleSeleccionarTodosInscritos}
                    disabled={inscritosFiltrados.length === 0}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-bold text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <Filter size={11} />
                    {inscritosFiltrados.length > 0 && inscritosFiltrados.every((e) => matSeleccionados.has(e.estudiante_id))
                      ? "Quitar selección"
                      : `Seleccionar todos los Inscritos (${inscritosFiltrados.length})`}
                  </button>
                  <span className="text-[11px] text-slate-500">
                    Solo se pueden egresar estudiantes en estado <strong className="text-emerald-700">Inscrito</strong>.
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => void handleEgresarSeleccionados()}
                  disabled={seleccionadosInscritos.length === 0 || matCambiando}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-teal-600 px-3.5 py-2 text-xs font-bold text-white shadow-sm transition hover:bg-teal-700 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <GraduationCap size={14} />
                  {matCambiando ? "Actualizando..." : `Pasar a Egresado (${seleccionadosInscritos.length})`}
                </button>
              </div>
            </div>

            {matMensaje && (
              <div className="mx-5 mt-3 flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-800">
                <CheckCircle2 size={14} className="shrink-0 text-emerald-600" />
                <span>{matMensaje}</span>
              </div>
            )}
            {matError && (
              <div className="mx-5 mt-3 flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                <AlertTriangle size={14} className="shrink-0 text-red-600" />
                <span>{matError}</span>
              </div>
            )}

            <div className="flex-1 overflow-y-auto px-5 py-3">
              {loadingEstudiantesPlan ? (
                <div className="py-10 text-center text-xs text-slate-500">
                  <RefreshCw size={20} className="mx-auto mb-2 animate-spin text-teal-600" />
                  Cargando estudiantes matriculados...
                </div>
              ) : estudiantesModal.length === 0 ? (
                <div className="py-10 text-center text-xs text-slate-400">
                  No hay estudiantes matriculados para los filtros seleccionados.
                </div>
              ) : (
                <div className="overflow-x-auto rounded-xl border border-slate-200">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 text-[10px] uppercase tracking-wider text-slate-500">
                      <tr>
                        <th className="w-8 px-3 py-2"></th>
                        <th className="px-3 py-2">Estudiante</th>
                        <th className="px-3 py-2">Código / CI</th>
                        <th className="px-3 py-2">Nivel</th>
                        <th className="px-3 py-2">Turno</th>
                        <th className="px-3 py-2">Grupo</th>
                        <th className="px-3 py-2">N° Matrícula</th>
                        <th className="px-3 py-2">Estado actual</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {estudiantesModal.map((e) => {
                        const elegible = esElegibleEgreso(e);
                        const seleccionado = elegible && matSeleccionados.has(e.estudiante_id);
                        const estadoUpper = (e.estado_codigo || "").toUpperCase();
                        const badgeClass =
                          estadoUpper === "INSCRITO"
                            ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                            : estadoUpper === "EGRESADO"
                            ? "border-teal-200 bg-teal-50 text-teal-700"
                            : estadoUpper === "ABANDONO"
                            ? "border-red-200 bg-red-50 text-red-700"
                            : estadoUpper === "CONGELADO"
                            ? "border-sky-200 bg-sky-50 text-sky-700"
                            : estadoUpper === "LICENCIA"
                            ? "border-violet-200 bg-violet-50 text-violet-700"
                            : "border-slate-200 bg-slate-100 text-slate-600";
                        return (
                          <tr key={e.estudiante_id} className={seleccionado ? "bg-teal-50/50" : "hover:bg-slate-50/70"}>
                            <td className="px-3 py-2">
                              <input
                                type="checkbox"
                                checked={seleccionado}
                                disabled={!elegible}
                                onChange={() => toggleSeleccionMat(e.estudiante_id)}
                                title={
                                  elegible
                                    ? "Seleccionar para egresar"
                                    : "Solo se pueden egresar estudiantes en estado Inscrito"
                                }
                                className="h-4 w-4 rounded border-slate-300 accent-teal-600 disabled:cursor-not-allowed disabled:opacity-40"
                              />
                            </td>
                            <td className="px-3 py-2 font-semibold text-slate-800">{e.nombre_completo}</td>
                            <td className="px-3 py-2 text-slate-500">
                              <div className="font-mono text-[11px]">{e.codigo_estudiante || "—"}</div>
                              <div className="font-mono text-[10px]">{e.cedula_identidad || "—"}</div>
                            </td>
                            <td className="px-3 py-2 text-slate-600">{e.nivel_nombre || "Sin nivel"}</td>
                            <td className="px-3 py-2 text-slate-600">{e.turno_nombre || "Sin asignar"}</td>
                            <td className="px-3 py-2 text-slate-600">{e.grupo_nombre || "Sin asignar"}</td>
                            <td className="px-3 py-2 font-mono text-[11px] text-slate-600">{e.numero_matricula || "—"}</td>
                            <td className="px-3 py-2">
                              <span className={`inline-flex rounded-full border px-2 py-0.5 text-[10px] font-bold ${badgeClass}`}>
                                {e.estado_nombre || e.estado_codigo || "Sin estado"}
                              </span>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 px-5 py-3 text-[11px] text-slate-500">
              <span>
                Mostrando {estudiantesModal.length} estudiante(s) · {seleccionadosInscritos.length} seleccionado(s) para egresar
              </span>
              <button
                type="button"
                onClick={() => setModalMatriculadosOpen(false)}
                className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-bold text-slate-700 transition hover:bg-slate-50"
              >
                Cerrar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
