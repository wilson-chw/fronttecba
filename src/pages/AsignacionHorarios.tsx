import { useCallback, useEffect, useMemo, useState } from "react";
import {
  CalendarDays,
  Clock,
  GraduationCap,
  Plus,
  Search,
  CheckCircle2,
  ChevronRight,
  ArrowLeft,
  UserCheck,
  UserX,
  Sparkles,
  BookOpen,
  Edit2,
  X,
  AlertCircle,
  Zap,
  Trash2,
  Pencil,
  RefreshCw,
  Printer,
  FileText,
  RotateCcw,
  FileSpreadsheet,
  Download,
  Upload,
  Loader2,
  BarChart3,
} from "lucide-react";
import {
  createAsignacionDocente,
  createHorarioClase,
  createOferta,
  createPeriodo,
  deleteAsignacionDocente,
  deleteHorarioClase,
  deletePeriodo,
  deleteOferta,
  exportarHorariosExcel,
  importarHorariosExcelStream,
  type ImportacionHorariosResult,
  fetchAsignaturasLista,
  fetchCarrerasActivas,
  fetchCarrerasLista,
  fetchDocentesLista,
  fetchGrupos,
  fetchHorariosPorPeriodo,
  fetchModalidades,
  fetchPeriodosClase,
  fetchPeriodosLista,
  fetchTurnos,
  fetchMallas,
  type MallaItem,
  generarOfertasDesdePensum,
  updatePeriodo,
  establecerPeriodoActual,
  limpiarPlanificacionPeriodo,
  limpiarTodosLosPeriodos,
  cerrarPeriodoAcademico,
  fetchResumenCierrePeriodo,
  descargarReporteCierrePeriodoPdf,
  descargarReporteRendimientoPeriodoPdf,
  type ResumenCierrePeriodo,
  downloadHorarioClasesPdf,
  type CarreraActivaItem,
} from "../api/client";
import { colorModalidad } from "../utils/colors";
import { PageHeader } from "../components/PageHeader";
import { PlanificacionMalla } from "../components/PlanificacionMalla";
import type {
  Asignatura,
  Carrera,
  CatalogoItem,
  Docente,
  Modalidad,
  OfertaConHorarios,
  PeriodoAcademico,
  PeriodoClase,
} from "../types/api";

const PRIMARY = "#dc661f";

function modalidadMalla(item: CarreraActivaItem): string {
  if (item.modalidad) {
    const mod = item.modalidad.toLowerCase().trim();
    if (mod.includes("semestr")) return "Semestral";
    if (mod.includes("anual") || mod.includes("año") || mod.includes("ano")) return "Anual";
    if (mod.includes("modul")) return "Modular";
  }
  const niveles = (item.niveles || []).map((nivel) => (nivel.nombre || "").toLowerCase());
  if (niveles.some((nombre) => nombre.includes("semestre"))) return "Semestral";
  if (niveles.some((nombre) => nombre.includes("año") || nombre.includes("ano"))) return "Anual";
  if (niveles.some((nombre) => nombre.includes("módulo") || nombre.includes("modulo"))) return "Modular";
  return item.modalidad ?? "Según malla";
}

const DIAS_FULL: Record<number, string> = {
  1: "Lunes",
  2: "Martes",
  3: "Miércoles",
  4: "Jueves",
  5: "Viernes",
  6: "Sábado",
  7: "Domingo",
};

const DIAS_SHORT: Record<number, string> = {
  1: "Lun",
  2: "Mar",
  3: "Mié",
  4: "Jue",
  5: "Vie",
  6: "Sáb",
  7: "Dom",
};

type ModalHorario = {
  ofertaId: number;
  asignaturaNombre: string;
  diasOcupados: number[];
};

type ModalDocente = {
  ofertaId: number;
  asignaturaNombre: string;
  asignacionId: number | null;
  docenteActualId: number | null;
};

export function AsignacionHorariosPage() {
  // Vista principal: "inicio" (lista de períodos registrados) | "planificacion" (asistente de pasos)
  const [vista, setVista] = useState<"inicio" | "planificacion">("inicio");
  const [busquedaPeriodo, setBusquedaPeriodo] = useState("");

  // Pasos del asistente: 1 = Periodo, 2 = Carrera & Turno, 3 = Materias, Docente y Horarios
  const [paso, setPaso] = useState<1 | 2 | 3>(1);

  // Catálogos
  const [periodos, setPeriodos] = useState<PeriodoAcademico[]>([]);
  const [modalidades, setModalidades] = useState<Modalidad[]>([]);
  const [carreras, setCarreras] = useState<Carrera[]>([]);
  const [carrerasMalla, setCarrerasMalla] = useState<CarreraActivaItem[]>([]);
  const [turnos, setTurnos] = useState<{ id: number; nombre: string }[]>([]);
  const [grupos, setGrupos] = useState<CatalogoItem[]>([]);
  const [periodosClase, setPeriodosClase] = useState<PeriodoClase[]>([]);
  const [docentes, setDocentes] = useState<Docente[]>([]);

  // Selecciones del asistente
  const [periodoSeleccionado, setPeriodoSeleccionado] = useState<PeriodoAcademico | null>(null);
  const [carreraSeleccionada, setCarreraSeleccionada] = useState<Carrera | null>(null);
  const [turnoId, setTurnoId] = useState<number | "">("");
  const [search, setSearch] = useState("");

  // Ofertas cargadas en Paso 3
  const [ofertas, setOfertas] = useState<OfertaConHorarios[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Estados para Cargar Pensum automático
  const [cargandoPensum, setCargandoPensum] = useState(false);
  const [mensajePensum, setMensajePensum] = useState("");
  const [modalCargarMalla, setModalCargarMalla] = useState(false);
  const [cargaMallaTurnoId, setCargaMallaTurnoId] = useState<number>(1);
  const [cargaMallaGrupoId, setCargaMallaGrupoId] = useState<number>(1);

  // Modal para agregar materia individual
  const [modalNuevaMateria, setModalNuevaMateria] = useState(false);
  const [asignaturasCarrera, setAsignaturasCarrera] = useState<Asignatura[]>([]);
  const [cargandoAsigs, setCargandoAsigs] = useState(false);
  const [formMateria, setFormMateria] = useState({
    carrera_id: "" as number | "",
    asignatura_id: "" as number | "",
    turno_id: 1 as number,
    grupo_id: 1 as number,
    docente_id: "" as number | "",
  });
  const [guardandoMateria, setGuardandoMateria] = useState(false);
  const [errorMateria, setErrorMateria] = useState("");

  // Modal para crear / editar período
  const [modalNuevoPeriodo, setModalNuevoPeriodo] = useState(false);
  const [editingPeriodo, setEditingPeriodo] = useState<PeriodoAcademico | null>(null);
  const [mallas, setMallas] = useState<MallaItem[]>([]);
  const [formPeriodo, setFormPeriodo] = useState({
    codigo: "",
    nombre: "",
    modalidad_academica_id: "" as number | "",
    malla_id: "" as number | "",
    anio_pensum: "" as number | "",
    fecha_inicio: "",
    fecha_fin: "",
    actual: false,
  });
  const [guardandoPeriodo, setGuardandoPeriodo] = useState(false);
  const [errorPeriodo, setErrorPeriodo] = useState("");

  // Modal horario
  const [modalHorario, setModalHorario] = useState<ModalHorario | null>(null);
  const [diaSeleccionado, setDiaSeleccionado] = useState<number | "">("");
  const [periodoClaseId, setPeriodoClaseId] = useState<number | "">("");
  const [guardandoHorario, setGuardandoHorario] = useState(false);
  const [errModalHorario, setErrModalHorario] = useState<string | null>(null);

  // Filtro por semestre en Paso 3
  const [semestreSeleccionado, setSemestreSeleccionado] = useState<string>("TODOS");

  // Estado de guardado final y reporte del período
  const [guardandoFinalizar, setGuardandoFinalizar] = useState(false);
  const [periodoGuardado, setPeriodoGuardado] = useState(false);
  const [modalReporteFinal, setModalReporteFinal] = useState(false);
  const [descargandoPdfFinal, setDescargandoPdfFinal] = useState(false);
  const [mensajePaso1, setMensajePaso1] = useState("");
  const [limpiandoPlanificacion, setLimpiandoPlanificacion] = useState(false);
  const [limpiandoTodos, setLimpiandoTodos] = useState(false);

  // Modal docente con buscador
  const [modalDocente, setModalDocente] = useState<ModalDocente | null>(null);
  const [docenteId, setDocenteId] = useState<number | "">("");
  const [busquedaDocenteModal, setBusquedaDocenteModal] = useState("");
  const [guardandoDocente, setGuardandoDocente] = useState(false);
  const [errModalDocente, setErrModalDocente] = useState<string | null>(null);

  // ── Importar / Exportar Horarios Excel ──────────────────────────────
  const [modalImportarExcel, setModalImportarExcel] = useState(false);
  const [archivoExcel, setArchivoExcel] = useState<File | null>(null);
  const [importandoExcel, setImportandoExcel] = useState(false);
  const [progresoExcelActual, setProgresoExcelActual] = useState(0);
  const [progresoExcelTotal, setProgresoExcelTotal] = useState(0);
  const [progresoExcelMateria, setProgresoExcelMateria] = useState("");
  const [progresoExcelHorario, setProgresoExcelHorario] = useState("");
  const [progresoExcelCreados, setProgresoExcelCreados] = useState(0);
  const [progresoExcelOmitidos, setProgresoExcelOmitidos] = useState(0);
  const [resultadoImportacionExcel, setResultadoImportacionExcel] = useState<ImportacionHorariosResult | null>(null);
  const [errorImportacionExcel, setErrorImportacionExcel] = useState("");
  const [descargandoExcelPlantilla, setDescargandoExcelPlantilla] = useState(false);
  const [mostrarTodasCarreras, setMostrarTodasCarreras] = useState(false);
  const [versionPlanificacion, setVersionPlanificacion] = useState(0);

  // ── Modal de Finalización / Cierre de Ciclo ──────────────────────────────
  const [modalCerrarPeriodo, setModalCerrarPeriodo] = useState<PeriodoAcademico | null>(null);
  const [cargandoResumenCierre, setCargandoResumenCierre] = useState(false);
  const [resumenCierre, setResumenCierre] = useState<ResumenCierrePeriodo | null>(null);
  const [ejecutandoCierre, setEjecutandoCierre] = useState(false);
  const [cerrarDesactivar, setCerrarDesactivar] = useState(true);
  const [cerrarReiniciarEstados, setCerrarReiniciarEstados] = useState(true);
  const [mensajeExitoCierre, setMensajeExitoCierre] = useState("");
  const [errorCierre, setErrorCierre] = useState("");
  const [descargandoPdfCierre, setDescargandoPdfCierre] = useState(false);
  const [descargandoPdfRendimiento, setDescargandoPdfRendimiento] = useState(false);
  const [descargandoPdfCierrePeriodoId, setDescargandoPdfCierrePeriodoId] = useState<number | null>(null);
  const [descargandoPdfRendimientoPeriodoId, setDescargandoPdfRendimientoPeriodoId] = useState<number | null>(null);

  const handleDescargarPdfCierre = async () => {
    if (!modalCerrarPeriodo) return;
    setDescargandoPdfCierre(true);
    setErrorCierre("");
    try {
      const blob = await descargarReporteCierrePeriodoPdf(modalCerrarPeriodo.id);
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      const codigoLimpio = (modalCerrarPeriodo.codigo || "Periodo").replace(/\s+/g, "_");
      a.download = `Informe_Cierre_Gestion_${codigoLimpio}.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
    } catch (err) {
      console.error("Error al descargar PDF de cierre:", err);
      setErrorCierre("No se pudo generar o descargar el informe en PDF.");
    } finally {
      setDescargandoPdfCierre(false);
    }
  };

  const handleDescargarPdfRendimiento = async () => {
    if (!modalCerrarPeriodo) return;
    setDescargandoPdfRendimiento(true);
    setErrorCierre("");
    try {
      const blob = await descargarReporteRendimientoPeriodoPdf(modalCerrarPeriodo.id);
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      const codigoLimpio = (modalCerrarPeriodo.codigo || "Periodo").replace(/\s+/g, "_");
      a.download = `Reporte_Rendimiento_Academico_${codigoLimpio}.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
    } catch (err) {
      console.error("Error al descargar reporte de rendimiento:", err);
      setErrorCierre("No se pudo generar o descargar el reporte de rendimiento en PDF.");
    } finally {
      setDescargandoPdfRendimiento(false);
    }
  };

  const handleDescargarPdfCierrePeriodo = async (p: PeriodoAcademico) => {
    setDescargandoPdfCierrePeriodoId(p.id);
    try {
      const blob = await descargarReporteCierrePeriodoPdf(p.id);
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      const codigoLimpio = (p.codigo || "Periodo").replace(/\s+/g, "_");
      a.download = `Informe_Cierre_Gestion_${codigoLimpio}.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
    } catch (err) {
      console.error("Error al descargar PDF de cierre:", err);
      alert("No se pudo generar o descargar el informe de cierre en PDF.");
    } finally {
      setDescargandoPdfCierrePeriodoId(null);
    }
  };

  const handleDescargarPdfRendimientoPeriodo = async (p: PeriodoAcademico) => {
    setDescargandoPdfRendimientoPeriodoId(p.id);
    try {
      const blob = await descargarReporteRendimientoPeriodoPdf(p.id);
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      const codigoLimpio = (p.codigo || "Periodo").replace(/\s+/g, "_");
      a.download = `Reporte_Rendimiento_Academico_${codigoLimpio}.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
    } catch (err) {
      console.error("Error al descargar reporte de rendimiento:", err);
      alert("No se pudo generar o descargar el reporte de rendimiento en PDF.");
    } finally {
      setDescargandoPdfRendimientoPeriodoId(null);
    }
  };

  const handleAbrirCerrarPeriodo = async (p: PeriodoAcademico) => {
    setModalCerrarPeriodo(p);
    setResumenCierre(null);
    setErrorCierre("");
    setMensajeExitoCierre("");
    setCerrarDesactivar(true);
    setCerrarReiniciarEstados(true);
    setCargandoResumenCierre(true);
    try {
      const res = await fetchResumenCierrePeriodo(p.id);
      setResumenCierre(res);
    } catch {
      setErrorCierre("No se pudo cargar el resumen del período.");
    } finally {
      setCargandoResumenCierre(false);
    }
  };

  const handleConfirmarCierrePeriodo = async () => {
    if (!modalCerrarPeriodo) return;
    setEjecutandoCierre(true);
    setErrorCierre("");
    try {
      const res = await cerrarPeriodoAcademico(modalCerrarPeriodo.id, {
        desactivar_periodo: cerrarDesactivar,
        reiniciar_estados: cerrarReiniciarEstados,
      });
      setMensajeExitoCierre(res.mensaje);
      await cargarCatalogos();
      setTimeout(() => {
        setModalCerrarPeriodo(null);
        setMensajeExitoCierre("");
      }, 2000);
    } catch {
      setErrorCierre("Error al intentar finalizar el período.");
    } finally {
      setEjecutandoCierre(false);
    }
  };

  const modalidadPeriodoActual = useMemo(() => {
    let mod = periodoSeleccionado?.modalidad_nombre;
    if (!mod && periodoSeleccionado?.modalidad_academica_id) {
      const encontrada = modalidades.find((m) => m.id === periodoSeleccionado.modalidad_academica_id);
      if (encontrada) mod = encontrada.nombre;
    }
    if (!mod) return "";
    const m = mod.toLowerCase().trim();
    if (m.includes("semestr")) return "Semestral";
    if (m.includes("anual") || m.includes("año") || m.includes("ano")) return "Anual";
    if (m.includes("modul")) return "Modular";
    return "";
  }, [periodoSeleccionado, modalidades]);

  const carrerasMallaFiltradas = useMemo(() => {
    if (mostrarTodasCarreras || !modalidadPeriodoActual) {
      return carrerasMalla;
    }
    return carrerasMalla.filter((c) => {
      const modCarrera = modalidadMalla(c);
      const m = modCarrera.toLowerCase().trim();
      if (modalidadPeriodoActual === "Semestral") return m.includes("semestr");
      if (modalidadPeriodoActual === "Anual") return m.includes("anual") || m.includes("año") || m.includes("ano");
      if (modalidadPeriodoActual === "Modular") return m.includes("modul");
      return true;
    });
  }, [carrerasMalla, modalidadPeriodoActual, mostrarTodasCarreras]);

  useEffect(() => {
    setMostrarTodasCarreras(false);
  }, [periodoSeleccionado?.id]);

  // Carga inicial de catálogos
  useEffect(() => {
    cargarCatalogos();
  }, []);

  const cargarCatalogos = async () => {
    try {
      const [p, m, c, cm, t, g, pc, d, mal] = await Promise.all([
        fetchPeriodosLista().catch(() => []),
        fetchModalidades().catch(() => []),
        fetchCarrerasLista().catch(() => []),
        fetchCarrerasActivas().catch(() => []),
        fetchTurnos().catch(() => []),
        fetchGrupos().catch(() => []),
        fetchPeriodosClase().catch(() => []),
        fetchDocentesLista().catch(() => []),
        fetchMallas().catch(() => []),
      ]);
      setPeriodos(p);
      setModalidades(m);
      setCarreras(c);
      setCarrerasMalla(cm);
      setTurnos(t);
      setGrupos(g);
      setPeriodosClase(pc);
      setDocentes(d);
      setMallas(mal);
    } catch {
      setError("Error al cargar la información académica.");
    }
  };

  // Cargar ofertas cuando se entra al Paso 3
  const cargarOfertas = useCallback(() => {
    if (!periodoSeleccionado) return;
    setLoading(true);
    setError(null);
    fetchHorariosPorPeriodo({
      periodo_academico_id: periodoSeleccionado.id,
      carrera_id: carreraSeleccionada ? carreraSeleccionada.id : null,
      turno_id: turnoId ? Number(turnoId) : null,
    })
      .then(setOfertas)
      .catch(() => setError("Error al cargar las materias del período. Intenta de nuevo."))
      .finally(() => setLoading(false));
  }, [periodoSeleccionado, carreraSeleccionada, turnoId]);

  // Abrir diálogo de selección de Turno y Grupo para cargar las materias de la carrera
  const abrirModalCargarPensum = () => {
    if (cargandoPensum) return;
    if (!periodoSeleccionado || !carreraSeleccionada) return;
    setCargaMallaTurnoId(turnoId ? Number(turnoId) : 1);
    setCargaMallaGrupoId(1);
    setModalCargarMalla(true);
  };

  // Cargar Pensum automático de la carrera para el Turno y Grupo elegidos
  const handleEjecutarCargaPensum = async () => {
    if (cargandoPensum) return;
    if (!periodoSeleccionado || !carreraSeleccionada) return;
    setCargandoPensum(true);
    setMensajePensum("");
    try {
      const res = await generarOfertasDesdePensum({
        carrera_id: carreraSeleccionada.id,
        periodo_academico_id: periodoSeleccionado.id,
        turno_id: cargaMallaTurnoId,
        grupo_id: cargaMallaGrupoId,
      });
      setMensajePensum(res.mensaje);
      setModalCargarMalla(false);
      cargarOfertas();
    } catch (err: any) {
      setMensajePensum(err?.response?.data?.detail || "No se pudieron cargar las materias del pensum.");
    } finally {
      setCargandoPensum(false);
    }
  };

  // Eliminar oferta de materia individual del período
  const handleEliminarOferta = async (ofertaId: number, nombreMateria: string) => {
    if (!confirm(`¿Eliminar la materia ofertada "${nombreMateria}" de este período?`)) return;
    try {
      await deleteOferta(ofertaId);
      cargarOfertas();
    } catch (err: any) {
      alert(err?.response?.data?.detail || "No se pudo eliminar la oferta de materia.");
    }
  };

  // Abrir modal para agregar materia individual
  const abrirModalNuevaMateria = async () => {
    const targetCarreraId = carreraSeleccionada?.id || (carreras.length > 0 ? carreras[0].id : "");
    setFormMateria({
      carrera_id: targetCarreraId,
      asignatura_id: "",
      turno_id: turnoId ? Number(turnoId) : 1,
      grupo_id: 1,
      docente_id: "",
    });
    setErrorMateria("");
    setModalNuevaMateria(true);

    if (targetCarreraId) {
      setCargandoAsigs(true);
      try {
        const asigs = await fetchAsignaturasLista(Number(targetCarreraId));
        setAsignaturasCarrera(asigs);
      } catch {
        setAsignaturasCarrera([]);
      } finally {
        setCargandoAsigs(false);
      }
    }
  };

  // Cuando cambia la carrera dentro del modal de nueva materia
  const handleCambioCarreraModal = async (cid: number) => {
    setFormMateria((prev) => ({ ...prev, carrera_id: cid, asignatura_id: "" }));
    setCargandoAsigs(true);
    try {
      const asigs = await fetchAsignaturasLista(cid);
      setAsignaturasCarrera(asigs);
    } catch {
      setAsignaturasCarrera([]);
    } finally {
      setCargandoAsigs(false);
    }
  };

  // Guardar materia individual
  const handleGuardarNuevaMateria = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!periodoSeleccionado) return;
    if (!formMateria.carrera_id || !formMateria.asignatura_id) {
      setErrorMateria("Por favor selecciona una carrera y una materia.");
      return;
    }
    setGuardandoMateria(true);
    setErrorMateria("");
    try {
      const carObj = carreras.find((c) => c.id === Number(formMateria.carrera_id));
      const nuevaOferta = await createOferta({
        asignatura_id: Number(formMateria.asignatura_id),
        carrera_id: Number(formMateria.carrera_id),
        modalidad_academica_id: carObj?.modalidad_academica_id ?? 1,
        periodo_academico_id: periodoSeleccionado.id,
        turno_id: Number(formMateria.turno_id) || 1,
        grupo_id: Number(formMateria.grupo_id) || 1,
      });

      // Si seleccionó docente, asignarlo de una vez
      if (formMateria.docente_id) {
        await createAsignacionDocente({
          docente_id: Number(formMateria.docente_id),
          oferta_asignatura_id: nuevaOferta.id,
        });
      }

      setModalNuevaMateria(false);
      cargarOfertas();
    } catch (err: any) {
      setErrorMateria(err?.response?.data?.detail || "Error al crear la oferta de materia.");
    } finally {
      setGuardandoMateria(false);
    }
  };

  // Abrir modal de creación de período
  const openCrearPeriodo = () => {
    setEditingPeriodo(null);
    const activa = mallas.find((m) => m.activo);
    setFormPeriodo({
      codigo: "",
      nombre: "",
      modalidad_academica_id: modalidades.length > 0 ? modalidades[0].id : "",
      malla_id: activa ? activa.id : (mallas[0]?.id ?? ""),
      anio_pensum: "",
      fecha_inicio: "",
      fecha_fin: "",
      actual: true, // Marcado como actual por defecto para que no se olvide
    });
    setErrorPeriodo("");
    setModalNuevoPeriodo(true);
  };

  // Abrir modal de edición de período
  const openEditarPeriodo = (p: PeriodoAcademico, e: React.MouseEvent) => {
    e.stopPropagation();
    setEditingPeriodo(p);
    const activa = mallas.find((m) => m.activo);
    setFormPeriodo({
      codigo: p.codigo,
      nombre: p.nombre,
      modalidad_academica_id: p.modalidad_academica_id ?? (modalidades.length > 0 ? modalidades[0].id : ""),
      malla_id: p.malla_id ?? (activa ? activa.id : (mallas[0]?.id ?? "")),
      anio_pensum: p.anio_pensum ?? "",
      fecha_inicio: p.fecha_inicio ?? "",
      fecha_fin: p.fecha_fin ?? "",
      actual: p.actual ?? false,
    });
    setErrorPeriodo("");
    setModalNuevoPeriodo(true);
  };

  // Eliminar período
  const handleEliminarPeriodo = async (p: PeriodoAcademico, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!confirm(`¿Estás seguro de eliminar el período "${p.nombre}" (${p.codigo})?`)) return;
    try {
      await deletePeriodo(p.id);
      const actualizados = await fetchPeriodosLista();
      setPeriodos(actualizados);
      if (periodoSeleccionado?.id === p.id) {
        setPeriodoSeleccionado(null);
        setPaso(1);
      }
    } catch (err: any) {
      alert(err?.response?.data?.detail || "No se pudo eliminar el período.");
    }
  };

  // Limpiar toda la planificación de un período (materias, docentes, horarios)
  const handleLimpiarPlanificacion = async (p: PeriodoAcademico, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!confirm(`¿Vaciar todas las materias ofertadas, docentes y horarios del período "${p.nombre}"?\n\nEl período se mantendrá registrado, pero quedará limpio sin asignaciones.`)) return;
    setLimpiandoPlanificacion(true);
    try {
      const res = await limpiarPlanificacionPeriodo(p.id);
      setMensajePaso1(res.mensaje || "Planificación vaciada con éxito.");
      setTimeout(() => setMensajePaso1(""), 6000);
      if (periodoSeleccionado?.id === p.id) {
        setOfertas([]);
      }
    } catch (err: any) {
      alert(err?.response?.data?.detail || "No se pudo limpiar la planificación.");
    } finally {
      setLimpiandoPlanificacion(false);
    }
  };

  // Eliminar todos los períodos de la tabla (que no tengan alumnos inscritos)
  const handleLimpiarTodosLosPeriodos = async () => {
    if (!confirm("⚠️ ¿Estás seguro de eliminar todos los períodos de la tabla que no tengan estudiantes matriculados?\n\nEsta acción eliminará los períodos y sus materias/horarios de planificación.")) return;
    setLimpiandoTodos(true);
    try {
      const res = await limpiarTodosLosPeriodos();
      const actualizados = await fetchPeriodosLista();
      setPeriodos(actualizados);
      setPeriodoSeleccionado(null);
      setOfertas([]);
      setMensajePaso1(res.mensaje || "Períodos eliminados correctamente.");
      setTimeout(() => setMensajePaso1(""), 6000);
    } catch (err: any) {
      alert(err?.response?.data?.detail || "No se pudieron eliminar los períodos.");
    } finally {
      setLimpiandoTodos(false);
    }
  };

  // Abrir modal de reporte final al pulsar "Finalizar Asignaciones"
  const handleAbrirFinalizar = async () => {
    if (!periodoSeleccionado) return;
    setGuardandoFinalizar(true);
    try {
      setPeriodoGuardado(true);
      // Abrir reporte de asignaciones
      setModalReporteFinal(true);
    } catch {
      alert("No se pudo guardar la finalización. Intenta de nuevo.");
    } finally {
      setGuardandoFinalizar(false);
    }
  };

  // Finalizar la planificación jerárquica y volver a la lista de períodos
  const finalizarPlanificacionMalla = async () => {
    if (!periodoSeleccionado) return;
    setGuardandoFinalizar(true);
    try {
      setVista("inicio");
      setPaso(1);
      setCarreraSeleccionada(null);
      setMensajePaso1(`¡Planificación del período "${periodoSeleccionado.nombre}" guardada!`);
      setTimeout(() => setMensajePaso1(""), 7000);
    } catch {
      alert("No se pudo finalizar la planificación. Intenta de nuevo.");
    } finally {
      setGuardandoFinalizar(false);
    }
  };

  // Confirmar reporte final y regresar a la Vista Principal de Períodos Registrados
  const handleConfirmarYVolverAlInicio = () => {
    setModalReporteFinal(false);
    setVista("inicio");
    setPaso(1);
    setCarreraSeleccionada(null);
    setMensajePaso1(`¡Planificación del período "${periodoSeleccionado?.nombre}" guardada y finalizada con éxito!`);
    setTimeout(() => setMensajePaso1(""), 7000);
  };

  const handleDescargarHorarioPdfFinal = async () => {
    if (!periodoSeleccionado) return;
    const targetCarrera = carreraSeleccionada || (carreras.length > 0 ? carreras[0] : null);
    if (!targetCarrera) {
      alert("Por favor seleccione una carrera para descargar el horario.");
      return;
    }
    try {
      setDescargandoPdfFinal(true);
      await downloadHorarioClasesPdf({
        periodo_id: periodoSeleccionado.id,
        carrera_id: targetCarrera.id,
        nombre_archivo: `Horario_${targetCarrera.codigo}_${periodoSeleccionado.codigo}.pdf`,
      });
    } catch (err: any) {
      const errorMsg = err?.response?.data?.detail || "No se pudo generar el horario en PDF. Verifique que existan materias con horarios asignados.";
      alert(errorMsg);
    } finally {
      setDescargandoPdfFinal(false);
    }
  };

  const handleDescargarPlantillaExcel = async (p?: PeriodoAcademico) => {
    const targetPeriodo = p || periodoSeleccionado;
    if (!targetPeriodo) {
      alert("Por favor selecciona un período académico primero.");
      return;
    }
    setDescargandoExcelPlantilla(true);
    try {
      const blob = await exportarHorariosExcel(
        targetPeriodo.id,
        carreraSeleccionada ? carreraSeleccionada.id : null,
        turnoId !== "" ? Number(turnoId) : null,
      );
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      const nomCarrera = carreraSeleccionada ? carreraSeleccionada.codigo || carreraSeleccionada.nombre.replace(/\s+/g, "_") : "General";
      a.download = `Horarios_${nomCarrera}_${targetPeriodo.codigo}.xlsx`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.URL.revokeObjectURL(url);
    } catch (err: any) {
      alert(err?.response?.data?.detail || "No se pudo generar la plantilla Excel de horarios.");
    } finally {
      setDescargandoExcelPlantilla(false);
    }
  };

  const handleAbrirImportarExcel = (p?: PeriodoAcademico) => {
    if (p) {
      setPeriodoSeleccionado(p);
    } else if (!periodoSeleccionado && periodos.length > 0) {
      const actual = periodos.find((per) => per.actual) || periodos[0];
      setPeriodoSeleccionado(actual);
    }
    setArchivoExcel(null);
    setResultadoImportacionExcel(null);
    setErrorImportacionExcel("");
    setModalImportarExcel(true);
  };

  const handleEjecutarImportacionExcel = async () => {
    if (!archivoExcel || !periodoSeleccionado) return;
    setImportandoExcel(true);
    setErrorImportacionExcel("");
    setResultadoImportacionExcel(null);
    setProgresoExcelActual(0);
    setProgresoExcelTotal(0);
    setProgresoExcelMateria("");
    setProgresoExcelHorario("");
    setProgresoExcelCreados(0);
    setProgresoExcelOmitidos(0);

    try {
      const res = await importarHorariosExcelStream(
        periodoSeleccionado.id,
        archivoExcel,
        carreraSeleccionada ? carreraSeleccionada.id : null,
        (p) => {
          if (p.tipo === "inicio" && p.total !== undefined) {
            setProgresoExcelTotal(p.total);
          } else if (p.tipo === "progreso") {
            if (p.actual !== undefined) setProgresoExcelActual(p.actual);
            if (p.total !== undefined) setProgresoExcelTotal(p.total);
            if (p.materia) setProgresoExcelMateria(p.materia);
            if (p.horario) setProgresoExcelHorario(p.horario);
            if (p.creados !== undefined) setProgresoExcelCreados(p.creados);
            if (p.omitidos !== undefined) setProgresoExcelOmitidos(p.omitidos);
          }
        }
      );
      setResultadoImportacionExcel(res);
      cargarOfertas();
    } catch (err: any) {
      setErrorImportacionExcel(err.message || "Error al importar el archivo.");
    } finally {
      setImportandoExcel(false);
    }
  };

  // Guardar (crear o actualizar) período
  const handleGuardarPeriodo = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formPeriodo.nombre.trim() || !formPeriodo.codigo.trim()) {
      setErrorPeriodo("El nombre y código son obligatorios.");
      return;
    }
    setGuardandoPeriodo(true);
    setErrorPeriodo("");
    try {
      const payload = {
        codigo: formPeriodo.codigo.trim().toUpperCase(),
        nombre: formPeriodo.nombre.trim(),
        modalidad_academica_id: formPeriodo.modalidad_academica_id !== "" ? Number(formPeriodo.modalidad_academica_id) : null,
        malla_id: formPeriodo.malla_id !== "" ? Number(formPeriodo.malla_id) : null,
        anio_pensum: formPeriodo.anio_pensum !== "" ? Number(formPeriodo.anio_pensum) : null,
        fecha_inicio: formPeriodo.fecha_inicio || null,
        fecha_fin: formPeriodo.fecha_fin || null,
        actual: formPeriodo.actual,
      };

      if (editingPeriodo) {
        await updatePeriodo(editingPeriodo.id, payload);
        const actualizados = await fetchPeriodosLista();
        setPeriodos(actualizados);
        if (periodoSeleccionado?.id === editingPeriodo.id) {
          const updated = actualizados.find((p) => p.id === editingPeriodo.id) || null;
          setPeriodoSeleccionado(updated);
        }
      } else {
        const nuevo = await createPeriodo(payload);
        const actualizados = await fetchPeriodosLista();
        setPeriodos(actualizados);
        const nuevoCompleto = actualizados.find((p) => p.id === nuevo.id) || nuevo;
        setPeriodoSeleccionado(nuevoCompleto);
        setVista("planificacion");
        setPaso(2);
      }
      setModalNuevoPeriodo(false);
    } catch (err: any) {
      setErrorPeriodo(err?.response?.data?.detail || "Error al guardar el período.");
    } finally {
      setGuardandoPeriodo(false);
    }
  };

  // Horario modal
  const abrirModalHorario = (oferta: OfertaConHorarios) => {
    setDiaSeleccionado("");
    setPeriodoClaseId("");
    setErrModalHorario(null);
    setModalHorario({
      ofertaId: oferta.oferta_id,
      asignaturaNombre: oferta.asignatura_nombre,
      diasOcupados: oferta.horarios.map((h) => h.dia_semana),
    });
  };

  const guardarHorario = async () => {
    if (!diaSeleccionado || !periodoClaseId) {
      setErrModalHorario("Elige un día y un período.");
      return;
    }
    const pc = periodosClase.find((p) => p.id === Number(periodoClaseId));
    if (!pc || !modalHorario) return;
    setGuardandoHorario(true);
    setErrModalHorario(null);
    try {
      await createHorarioClase({
        oferta_asignatura_id: modalHorario.ofertaId,
        dia_semana: Number(diaSeleccionado),
        hora_inicio: pc.hora_inicio,
        hora_fin: pc.hora_fin,
      });
      setModalHorario(null);
      cargarOfertas();
    } catch (e: any) {
      setErrModalHorario(e?.response?.data?.detail || "No se pudo guardar el horario.");
    } finally {
      setGuardandoHorario(false);
    }
  };

  const quitarHorario = async (horarioId: number) => {
    try {
      await deleteHorarioClase(horarioId);
      cargarOfertas();
    } catch {
      setError("No se pudo eliminar el horario.");
    }
  };

  // Docente modal
  const abrirModalDocente = (oferta: OfertaConHorarios) => {
    setDocenteId(oferta.docente_id ?? "");
    setBusquedaDocenteModal("");
    setErrModalDocente(null);
    setModalDocente({
      ofertaId: oferta.oferta_id,
      asignaturaNombre: oferta.asignatura_nombre,
      asignacionId: oferta.asignacion_docente_id,
      docenteActualId: oferta.docente_id,
    });
  };

  const guardarDocente = async () => {
    if (!docenteId || !modalDocente) {
      setErrModalDocente("Selecciona un docente de la lista.");
      return;
    }
    setGuardandoDocente(true);
    setErrModalDocente(null);
    try {
      await createAsignacionDocente({
        docente_id: Number(docenteId),
        oferta_asignatura_id: modalDocente.ofertaId,
      });
      setModalDocente(null);
      cargarOfertas();
    } catch (e: any) {
      setErrModalDocente(e?.response?.data?.detail || "No se pudo asignar el docente.");
    } finally {
      setGuardandoDocente(false);
    }
  };

  const quitarDocente = async (oferta: OfertaConHorarios) => {
    if (!oferta.asignacion_docente_id) return;
    if (!confirm(`¿Desvincular a ${oferta.docente_nombre} de ${oferta.asignatura_nombre}?`)) return;
    try {
      await deleteAsignacionDocente(oferta.asignacion_docente_id);
      cargarOfertas();
    } catch {
      setError("No se pudo quitar el docente.");
    }
  };

  // Obtener semestres/niveles únicos presentes en las ofertas
  const semestresDisponibles = Array.from(
    new Set(
      ofertas
        .map((o) => o.nivel_nombre?.trim())
        .filter((n): n is string => Boolean(n))
    )
  ).sort();

  // Filtrado en Paso 3 (búsqueda + pestaña de semestre)
  const ofertasFiltradas = ofertas.filter((o) => {
    const matchBusqueda =
      !search.trim() ||
      o.asignatura_nombre.toLowerCase().includes(search.toLowerCase()) ||
      (o.carrera_nombre ?? "").toLowerCase().includes(search.toLowerCase()) ||
      (o.docente_nombre ?? "").toLowerCase().includes(search.toLowerCase()) ||
      (o.nivel_nombre ?? "").toLowerCase().includes(search.toLowerCase());

    const matchSemestre =
      semestreSeleccionado === "TODOS" ||
      (o.nivel_nombre?.trim() || "Sin Semestre") === semestreSeleccionado;

    return matchBusqueda && matchSemestre;
  });

  const sinHorario = ofertasFiltradas.filter((o) => o.horarios.length === 0).length;
  const sinDocente = ofertasFiltradas.filter((o) => !o.docente_nombre).length;
  const asignadasCompletas = ofertasFiltradas.filter((o) => o.docente_nombre && o.horarios.length > 0).length;

  const periodosFiltrados = periodos.filter((p) => {
    if (!busquedaPeriodo.trim()) return true;
    const term = busquedaPeriodo.toLowerCase();
    return (
      p.nombre.toLowerCase().includes(term) ||
      p.codigo.toLowerCase().includes(term) ||
      (p.modalidad_nombre && p.modalidad_nombre.toLowerCase().includes(term))
    );
  });

  // Determina el estado de un período en base a sus fechas y activación
  const obtenerEstadoPeriodo = (p: PeriodoAcademico) => {
    if (p.activo === false) {
      return {
        tipo: "inactivo",
        label: "Inactivo",
        badgeClass: "bg-slate-100 text-slate-500 border-slate-200",
        dotClass: "bg-slate-400",
        desc: "Período inactivo / fuera de servicio",
      };
    }

    const hoy = new Date().toISOString().split("T")[0];

    // Si tiene fecha fin y ya pasó
    if (p.fecha_fin && hoy > p.fecha_fin) {
      return {
        tipo: "finalizado",
        label: "Finalizado",
        badgeClass: "bg-slate-100 text-slate-700 border-slate-300",
        dotClass: "bg-slate-400",
        desc: `Período concluido el ${p.fecha_fin}`,
      };
    }

    // Si tiene fecha inicio y aún no llega
    if (p.fecha_inicio && hoy < p.fecha_inicio) {
      return {
        tipo: "proximo",
        label: "Próximo",
        badgeClass: "bg-blue-50 text-blue-700 border-blue-200",
        dotClass: "bg-blue-500",
        desc: `Período por iniciar el ${p.fecha_inicio}`,
      };
    }

    // Si está dentro de fechas, o activo
    return {
      tipo: "vigente",
      label: "Vigente",
      badgeClass: "bg-emerald-100 text-emerald-800 border-emerald-300 font-bold",
      dotClass: "bg-emerald-500 animate-pulse",
      desc: p.fecha_fin ? `Período vigente hasta el ${p.fecha_fin}` : "Período vigente y activo",
    };
  };

  // La vista plana anterior se conserva como referencia, pero no se renderiza.
  const mostrarVistaAnterior: boolean = false;
  const periodosVigentes = periodos.filter((p) => obtenerEstadoPeriodo(p).tipo === "vigente");
  const totalSemestrales = periodos.filter((p) => p.modalidad_nombre?.toLowerCase().includes("semestral")).length;
  const totalAnualesModulares = periodos.filter((p) => !p.modalidad_nombre?.toLowerCase().includes("semestral")).length;

  return (
    <div className="space-y-6 pb-8">
      {/* ════════════════════════════════════════════════════════════════════════ */}
      {/* VISTA 1: LISTADO GENERAL DE PERÍODOS REGISTRADOS (INICIO)               */}
      {/* ════════════════════════════════════════════════════════════════════════ */}
      {vista === "inicio" && (
        <div className="space-y-6">
          <PageHeader
            eyebrow="Académico"
            title="Períodos y horarios"
            description="Panel general de períodos académicos. Seleccioná un período para gestionar sus asignaturas, docentes y horarios, o creá uno nuevo."
            action={
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={cargarCatalogos}
                  className="app-btn app-btn-secondary"
                  title="Recargar períodos"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  Actualizar
                </button>

                <button
                  type="button"
                  onClick={() => handleAbrirImportarExcel()}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-orange-300 bg-orange-50 px-3 py-1.5 text-xs font-bold text-[#dc661f] hover:bg-orange-100 transition shadow-xs"
                  title="Importar horarios desde archivo Excel para cualquier período"
                >
                  <Upload className="h-3.5 w-3.5 text-[#dc661f]" />
                  Importar Horarios Excel
                </button>

                {periodos.length > 0 && (
                  <button
                    type="button"
                    onClick={handleLimpiarTodosLosPeriodos}
                    disabled={limpiandoTodos}
                    className="app-btn app-btn-secondary text-red-600"
                    title="Eliminar todos los períodos de la tabla que no tengan estudiantes matriculados"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    {limpiandoTodos ? "Eliminando..." : "Eliminar períodos"}
                  </button>
                )}

                <button
                  type="button"
                  onClick={openCrearPeriodo}
                  className="app-btn app-btn-primary"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Nuevo período
                </button>
              </div>
            }
          />

          {/* Banner de notificación al finalizar o limpiar */}
          {mensajePaso1 && (
            <div className="rounded-2xl border border-emerald-200 bg-emerald-50 px-5 py-3.5 text-xs font-bold text-emerald-800 flex items-center justify-between shadow-xs animate-in fade-in">
              <div className="flex items-center gap-2.5">
                <CheckCircle2 className="h-5 w-5 text-emerald-600 shrink-0" />
                <span className="text-sm">{mensajePaso1}</span>
              </div>
              <button
                type="button"
                onClick={() => setMensajePaso1("")}
                className="text-emerald-600 hover:text-emerald-900 font-black text-sm px-2 py-0.5"
              >
                ✕
              </button>
            </div>
          )}

          {/* Métricas / Tarjetas Resumen */}
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            <div className="app-card p-4">
              <p className="adm-meta-label">Total períodos</p>
              <p className="mt-1 text-[22px] font-semibold text-slate-900">{periodos.length}</p>
            </div>
            <div className="app-card p-4">
              <p className="adm-meta-label">Períodos vigentes</p>
              <div className="mt-1 flex items-baseline gap-2">
                <span className="text-[22px] font-semibold text-emerald-600">{periodosVigentes.length}</span>
                <span className="text-xs text-slate-500 font-medium">en curso</span>
              </div>
              <p className="text-[11px] text-slate-500 truncate" title={periodosVigentes.map((p) => p.nombre).join(", ")}>
                {periodosVigentes.length > 0
                  ? periodosVigentes.map((p) => p.nombre).join(", ")
                  : "Sin períodos vigentes hoy"}
              </p>
            </div>
            <div className="app-card p-4">
              <p className="adm-meta-label">Semestrales</p>
              <p className="mt-1 text-[22px] font-semibold text-slate-900">{totalSemestrales}</p>
            </div>
            <div className="app-card p-4">
              <p className="adm-meta-label">Anuales / modulares</p>
              <p className="mt-1 text-[22px] font-semibold text-slate-900">{totalAnualesModulares}</p>
            </div>
          </div>

          {/* Panel con la Tabla Principal de Períodos Registrados */}
          <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-xs">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
              <div>
                <h2 className="text-base font-black text-slate-900">
                  Períodos Académicos Registrados ({periodosFiltrados.length})
                </h2>
                <p className="text-xs text-slate-500">
                  Haz clic en <strong>Planificar Horarios</strong> para ingresar a los pasos y configurar las materias del período.
                </p>
              </div>

              {/* Buscador */}
              <div className="relative min-w-[220px]">
                <Search className="absolute left-3 top-2.5 h-3.5 w-3.5 text-slate-400" />
                <input
                  type="text"
                  placeholder="Buscar por nombre o código..."
                  value={busquedaPeriodo}
                  onChange={(e) => setBusquedaPeriodo(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 pl-8 pr-3 py-1.5 text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-orange-200"
                />
              </div>
            </div>

            {periodosFiltrados.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-200 p-10 text-center">
                <CalendarDays className="mx-auto h-12 w-12 text-slate-300 mb-2" />
                <h4 className="text-sm font-bold text-slate-700">No hay períodos para mostrar</h4>
                <p className="text-xs text-slate-400 mt-0.5 mb-4">
                  {busquedaPeriodo ? "No se encontraron períodos con esa búsqueda." : "Crea tu primer período para comenzar a planificar."}
                </p>
                <button
                  type="button"
                  onClick={openCrearPeriodo}
                  className="rounded-xl px-4 py-2 text-xs font-bold text-white shadow"
                  style={{ background: PRIMARY }}
                >
                  + Crear Nuevo Período
                </button>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="border-b border-slate-100 text-slate-400 uppercase text-[10px] font-black tracking-wider">
                      <th className="py-3 px-3">Código</th>
                      <th className="py-3 px-3">Período Académico</th>
                      <th className="py-3 px-3">Modalidad</th>
                      <th className="py-3 px-3">Vigencia (Fechas)</th>
                      <th className="py-3 px-3">Estado</th>
                      <th className="py-3 px-3">Tiempo</th>
                      <th className="py-3 px-3 text-right">Acciones</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {periodosFiltrados.map((p) => {
                      const colMod = colorModalidad(p.modalidad_nombre);

                      return (
                        <tr key={p.id} className="hover:bg-slate-50/70 transition">
                          <td className="py-3 px-3">
                            <span className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-mono font-bold text-slate-700">
                              {p.codigo}
                            </span>
                          </td>
                          <td className="py-3 px-3">
                            <span className="font-bold text-slate-900 text-sm block">{p.nombre}</span>
                            <div className="flex flex-wrap items-center gap-1.5 mt-0.5">
                              {p.anio_pensum && (
                                <span className="text-[11px] text-slate-400">
                                  Pensum: {p.anio_pensum}
                                </span>
                              )}
                              {p.malla_nombre && (
                                <span
                                  className="inline-flex items-center gap-1 rounded bg-emerald-50 px-1.5 py-0.5 text-[10.5px] font-bold text-emerald-800 border border-emerald-200"
                                  title={`Malla Curricular: ${p.malla_nombre}`}
                                >
                                  📚 {p.malla_codigo || p.malla_nombre}
                                </span>
                              )}
                            </div>
                          </td>
                          <td className="py-3 px-3">
                            {p.modalidad_nombre ? (
                              <span
                                className="rounded-md px-2.5 py-0.5 text-[11px] font-bold"
                                style={{ background: colMod.bg, color: colMod.text, border: `1px solid ${colMod.border}` }}
                              >
                                {p.modalidad_nombre}
                              </span>
                            ) : (
                              <span className="text-slate-400">—</span>
                            )}
                          </td>
                          <td className="py-3 px-3 text-slate-600">
                            {p.fecha_inicio || p.fecha_fin ? (
                              <span className="flex items-center gap-1.5 font-medium">
                                <Clock className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                                {p.fecha_inicio ?? "—"} al {p.fecha_fin ?? "—"}
                              </span>
                            ) : (
                              <span className="text-slate-400">—</span>
                            )}
                          </td>
                          <td className="py-3 px-3">
                            {(() => {
                              const est = obtenerEstadoPeriodo(p);
                              return (
                                <span
                                  className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] border shadow-2xs ${est.badgeClass}`}
                                  title={est.desc}
                                >
                                  <span className={`h-1.5 w-1.5 rounded-full ${est.dotClass}`} />
                                  {est.label}
                                </span>
                              );
                            })()}
                          </td>
                          <td className="py-3 px-3">
                            {(() => {
                              if (!p.fecha_fin) return <span className="text-slate-400 text-[11px]">—</span>;
                              const hoy = new Date().toISOString().split("T")[0];
                              const finMs = new Date(p.fecha_fin).getTime();
                              const hoyMs = new Date(hoy).getTime();
                              const diffDias = Math.round((finMs - hoyMs) / (1000 * 60 * 60 * 24));
                              const est = obtenerEstadoPeriodo(p);

                              if (est.tipo === "finalizado") {
                                return (
                                  <span className="inline-flex flex-col">
                                    <span className="text-[11px] font-bold text-slate-500">Finalizó hace</span>
                                    <span className="text-[13px] font-black text-slate-600">{Math.abs(diffDias)} días</span>
                                  </span>
                                );
                              }

                              if (est.tipo === "proximo") {
                                return (
                                  <span className="inline-flex flex-col">
                                    <span className="text-[11px] font-bold text-blue-500">Inicia en</span>
                                    <span className="text-[13px] font-black text-blue-700">
                                      {Math.round((new Date(p.fecha_inicio!).getTime() - hoyMs) / (1000 * 60 * 60 * 24))} días
                                    </span>
                                  </span>
                                );
                              }

                              if (est.tipo === "vigente") {
                                const urgencyClass = diffDias <= 7
                                  ? "text-red-700"
                                  : diffDias <= 30
                                  ? "text-amber-700"
                                  : "text-emerald-700";
                                const urgencyLabel = diffDias <= 7
                                  ? "⚠ Vence en"
                                  : diffDias <= 30
                                  ? "Vence en"
                                  : "Vence en";
                                return (
                                  <span className="inline-flex flex-col">
                                    <span className={`text-[11px] font-bold ${urgencyClass} opacity-70`}>{urgencyLabel}</span>
                                    <span className={`text-[13px] font-black ${urgencyClass}`}>{diffDias} días</span>
                                  </span>
                                );
                              }

                              return <span className="text-slate-400 text-[11px]">—</span>;
                            })()}
                          </td>
                          <td className="py-3 px-3 text-right">
                            {p.activo === false ? (
                              <div className="flex flex-wrap items-center justify-end gap-1.5">
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    void handleDescargarPdfRendimientoPeriodo(p);
                                  }}
                                  disabled={descargandoPdfRendimientoPeriodoId === p.id}
                                  className="inline-flex items-center gap-1.5 rounded-xl border border-orange-300 bg-orange-50 px-2.5 py-1.5 text-[11px] font-bold text-[#b84f15] hover:bg-orange-100 transition shadow-2xs disabled:opacity-50 cursor-pointer"
                                  title="Descargar reporte de rendimiento académico (PDF)"
                                >
                                  {descargandoPdfRendimientoPeriodoId === p.id ? (
                                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                  ) : (
                                    <BarChart3 className="h-3.5 w-3.5" />
                                  )}
                                  PDF Rendimiento
                                </button>
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    void handleDescargarPdfCierrePeriodo(p);
                                  }}
                                  disabled={descargandoPdfCierrePeriodoId === p.id}
                                  className="inline-flex items-center gap-1.5 rounded-xl border border-blue-300 bg-blue-50 px-2.5 py-1.5 text-[11px] font-bold text-blue-700 hover:bg-blue-100 transition shadow-2xs disabled:opacity-50 cursor-pointer"
                                  title="Descargar informe oficial de cierre de gestión (PDF)"
                                >
                                  {descargandoPdfCierrePeriodoId === p.id ? (
                                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                  ) : (
                                    <FileText className="h-3.5 w-3.5" />
                                  )}
                                  PDF Cierre
                                </button>
                                <button
                                  type="button"
                                  onClick={(e) => void handleEliminarPeriodo(p, e)}
                                  className="rounded-lg p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 transition-colors"
                                  title="Eliminar este período"
                                >
                                  <Trash2 className="h-4 w-4" />
                                </button>
                              </div>
                            ) : (
                              <div className="flex items-center justify-end gap-1.5">
                                {/* Botón rápido exportar Excel */}
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    void handleDescargarPlantillaExcel(p);
                                  }}
                                  disabled={descargandoExcelPlantilla}
                                  className="inline-flex items-center gap-1 rounded-lg border border-emerald-300 bg-emerald-50 px-2 py-1 text-[11px] font-bold text-emerald-700 hover:bg-emerald-100 transition shadow-2xs"
                                  title="Descargar plantilla Excel para este período"
                                >
                                  <FileSpreadsheet className="h-3 w-3 text-emerald-600" />
                                  Excel
                                </button>

                                {/* Botón rápido importar Excel */}
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleAbrirImportarExcel(p);
                                  }}
                                  className="inline-flex items-center gap-1 rounded-lg border border-orange-300 bg-orange-50 px-2 py-1 text-[11px] font-bold text-[#dc661f] hover:bg-orange-100 transition shadow-2xs"
                                  title="Subir horarios en Excel para este período"
                                >
                                  <Upload className="h-3 w-3 text-[#dc661f]" />
                                  Importar
                                </button>

                                {/* Botón principal para ingresar a planificar horarios */}
                                <button
                                  type="button"
                                  onClick={() => {
                                    setPeriodoSeleccionado(p);
                                    setVista("planificacion");
                                    setPaso(2);
                                  }}
                                  className="inline-flex items-center gap-1 rounded-xl px-3 py-1.5 text-xs font-bold text-white shadow-xs transition hover:scale-105 active:scale-95 cursor-pointer"
                                  style={{ background: PRIMARY }}
                                  title="Entrar a planificar materias, docentes y horarios de este período"
                                >
                                  Planificar Horarios ➔
                                </button>

                                {/* Botón Finalizar Ciclo / Cerrar Período */}
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    void handleAbrirCerrarPeriodo(p);
                                  }}
                                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-bold text-slate-700 hover:bg-emerald-50 hover:border-emerald-300 hover:text-emerald-800 transition shadow-2xs cursor-pointer"
                                  title="Finalizar este ciclo académico y preparar estudiantes inscritos para el nuevo período"
                                >
                                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                                  Finalizar Ciclo
                                </button>

                                {/* Botón vaciar planificación */}
                                <button
                                  type="button"
                                  onClick={(e) => void handleLimpiarPlanificacion(p, e)}
                                  disabled={limpiandoPlanificacion}
                                  className="rounded-lg p-1.5 text-slate-400 hover:text-amber-600 hover:bg-amber-50 transition-colors"
                                  title="Vaciar materias y asignaciones de este período (sin eliminar el período)"
                                >
                                  <RotateCcw className="h-3.5 w-3.5" />
                                </button>

                                {/* Botón editar */}
                                <button
                                  type="button"
                                  onClick={(e) => openEditarPeriodo(p, e)}
                                  className="rounded-lg p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors"
                                  title="Editar este período"
                                >
                                  <Pencil className="h-3.5 w-3.5" />
                                </button>

                                {/* Botón eliminar */}
                                <button
                                  type="button"
                                  onClick={(e) => void handleEliminarPeriodo(p, e)}
                                  className="rounded-lg p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 transition-colors"
                                  title="Eliminar este período"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              </div>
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
        </div>
      )}

      {/* ════════════════════════════════════════════════════════════════════════ */}
      {/* VISTA 2: ASISTENTE DE PLANIFICACIÓN (PASOS 1, 2 Y 3)                     */}
      {/* ════════════════════════════════════════════════════════════════════════ */}
      {vista === "planificacion" && (
        <div className="space-y-6">
          {/* Barra superior de navegación del asistente */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-3xl border border-slate-200 bg-white p-4 shadow-xs">
            <button
              type="button"
              onClick={() => {
                setVista("inicio");
                setPaso(1);
                setCarreraSeleccionada(null);
              }}
              className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 px-4 py-2 text-xs font-bold text-slate-700 transition w-fit shadow-2xs"
            >
              <ArrowLeft className="h-4 w-4" />
              ← Volver a Lista de Períodos
            </button>

            {periodoSeleccionado && (
              <div className="flex items-center gap-2">
                <span className="text-xs text-slate-400 font-semibold">Configurando:</span>
                <span className="rounded-xl bg-orange-100 px-3 py-1 text-xs font-bold text-orange-900 border border-orange-200">
                  📅 {periodoSeleccionado.nombre} ({periodoSeleccionado.codigo})
                </span>
              </div>
            )}
          </div>

          {/* Stepper Visual de Pasos */}
          <div className="rounded-3xl border border-slate-200 bg-white p-3 shadow-xs">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
              {/* Paso 1 */}
              <button
                type="button"
                onClick={() => setPaso(1)}
                className={`flex items-center gap-3 rounded-2xl p-3 text-left transition-all ${
                  paso === 1
                    ? "bg-orange-500 text-white shadow-md font-bold"
                    : periodoSeleccionado
                    ? "bg-slate-50 hover:bg-slate-100 text-slate-700 font-semibold"
                    : "text-slate-400 font-medium opacity-60"
                }`}
              >
                <div
                  className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl text-xs font-black ${
                    paso === 1
                      ? "bg-white text-orange-600"
                      : periodoSeleccionado
                      ? "bg-emerald-100 text-emerald-700"
                      : "bg-slate-200 text-slate-600"
                  }`}
                >
                  {periodoSeleccionado && paso !== 1 ? "✓" : "1"}
                </div>
                <div className="min-w-0">
                  <p className="text-xs uppercase tracking-wider opacity-80">Paso 1</p>
                  <p className="text-sm truncate">
                    {periodoSeleccionado ? periodoSeleccionado.nombre : "Elegir Período"}
                  </p>
                </div>
              </button>

              {/* Paso 2 */}
              <button
                type="button"
                onClick={() => periodoSeleccionado && setPaso(2)}
                disabled={!periodoSeleccionado}
                className={`flex items-center gap-3 rounded-2xl p-3 text-left transition-all ${
                  paso === 2
                    ? "bg-orange-500 text-white shadow-md font-bold"
                    : carreraSeleccionada
                    ? "bg-slate-50 hover:bg-slate-100 text-slate-700 font-semibold"
                    : "text-slate-400 font-medium opacity-60 cursor-not-allowed"
                }`}
              >
                <div
                  className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl text-xs font-black ${
                    paso === 2
                      ? "bg-white text-orange-600"
                      : carreraSeleccionada
                      ? "bg-emerald-100 text-emerald-700"
                      : "bg-slate-200 text-slate-600"
                  }`}
                >
                  {carreraSeleccionada && paso > 2 ? "✓" : "2"}
                </div>
                <div className="min-w-0">
                  <p className="text-xs uppercase tracking-wider opacity-80">Paso 2</p>
                  <p className="text-sm truncate">
                    {carreraSeleccionada ? carreraSeleccionada.nombre : "Carrera y modalidad"}
                  </p>
                </div>
              </button>

              {/* Paso 3 */}
              <button
                type="button"
                onClick={() => periodoSeleccionado && carreraSeleccionada && setPaso(3)}
                disabled={!periodoSeleccionado || !carreraSeleccionada}
                className={`flex items-center gap-3 rounded-2xl p-3 text-left transition-all ${
                  paso === 3
                    ? "bg-orange-500 text-white shadow-md font-bold"
                    : "text-slate-400 font-medium opacity-60 cursor-not-allowed"
                }`}
              >
                <div
                  className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl text-xs font-black ${
                    paso === 3 ? "bg-white text-orange-600" : "bg-slate-200 text-slate-600"
                  }`}
                >
                  3
                </div>
                <div className="min-w-0">
                  <p className="text-xs uppercase tracking-wider opacity-80">Paso 3</p>
                  <p className="text-sm truncate">Grupos, docentes y horarios</p>
                </div>
              </button>
            </div>
          </div>

          {/* PASO 1 DENTRO DEL ASISTENTE: CAMBIAR O ELEGIR OTRO PERÍODO */}
          {paso === 1 && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-base font-bold text-slate-800">
                    Selecciona el Período Académico a Planificar
                  </h3>
                  <p className="text-xs text-slate-500">
                    Elige el período que deseas programar o crea uno nuevo.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={openCrearPeriodo}
                  className="rounded-xl px-4 py-2 text-xs font-bold text-white shadow"
                  style={{ background: PRIMARY }}
                >
                  + Nuevo Período
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                {periodos.map((p) => {
                  const esSeleccionado = periodoSeleccionado?.id === p.id;
                  const colMod = colorModalidad(p.modalidad_nombre);

                  return (
                    <div
                      key={p.id}
                      onClick={() => {
                        setPeriodoSeleccionado(p);
                        setPaso(2);
                      }}
                      className={`group cursor-pointer rounded-2xl border-2 p-4 transition-all hover:shadow-md ${
                        esSeleccionado
                          ? "border-orange-500 bg-orange-50/50 shadow-sm"
                          : "border-slate-200 bg-white hover:border-orange-300"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1.5 mb-2">
                        <span className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-mono font-bold text-slate-700">
                          {p.codigo}
                        </span>
                        {p.modalidad_nombre && (
                          <span
                            className="rounded-md px-2 py-0.5 text-[10px] font-bold"
                            style={{ background: colMod.bg, color: colMod.text, border: `1px solid ${colMod.border}` }}
                          >
                            {p.modalidad_nombre}
                          </span>
                        )}
                      </div>
                      <h4 className="text-sm font-bold text-slate-900 group-hover:text-orange-600 line-clamp-1">
                        {p.nombre}
                      </h4>
                      <div className="mt-3 pt-2 border-t border-slate-100 flex items-center justify-between text-xs font-bold text-orange-600">
                        <span>Continuar</span>
                        <span className="group-hover:translate-x-1 transition-transform">➔</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

      {/* ──────────────────────────────────────────────────────────────────────── */}
      {/* PASO 2: SELECCIONAR CARRERA Y TURNO                                      */}
      {/* ──────────────────────────────────────────────────────────────────────── */}
      {paso === 2 && periodoSeleccionado && (
        <div className="space-y-6">
          {/* Banner de Período seleccionado con acciones rápidas */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-2xl border border-orange-200 bg-orange-50 px-5 py-3.5">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-orange-500 text-white font-bold text-lg">
                📅
              </div>
              <div>
                <p className="text-[11px] uppercase font-black tracking-wider text-orange-800">Período Seleccionado</p>
                <h3 className="text-base font-black text-slate-900 flex flex-wrap items-center gap-2">
                  {periodoSeleccionado.nombre}
                  {periodoSeleccionado.modalidad_nombre ? (
                    <span className="rounded-md bg-orange-200/80 px-2.5 py-0.5 text-xs font-bold text-orange-900 border border-orange-300">
                      {periodoSeleccionado.modalidad_nombre}
                    </span>
                  ) : null}
                  {periodoSeleccionado.malla_nombre ? (
                    <span
                      className="rounded-md bg-emerald-100 px-2.5 py-0.5 text-xs font-bold text-emerald-800 border border-emerald-300"
                      title={`Malla Curricular: ${periodoSeleccionado.malla_nombre}`}
                    >
                      📚 {periodoSeleccionado.malla_codigo || periodoSeleccionado.malla_nombre}
                    </span>
                  ) : null}
                </h3>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => void handleDescargarPlantillaExcel()}
                disabled={descargandoExcelPlantilla}
                className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-300 bg-white px-3 py-1.5 text-xs font-bold text-emerald-700 hover:bg-emerald-50 transition shadow-xs disabled:opacity-50"
                title="Descargar formato Excel con las materias del pensum"
              >
                <FileSpreadsheet className="h-3.5 w-3.5 text-emerald-600" />
                {descargandoExcelPlantilla ? "Exportando..." : "Exportar Excel"}
              </button>
              <button
                type="button"
                onClick={() => handleAbrirImportarExcel()}
                className="inline-flex items-center gap-1.5 rounded-xl border border-orange-300 bg-white px-3 py-1.5 text-xs font-bold text-[#dc661f] hover:bg-orange-50 transition shadow-xs"
                title="Subir archivo Excel completado con horarios de semestres/años"
              >
                <Upload className="h-3.5 w-3.5 text-[#dc661f]" />
                Importar Horarios Excel
              </button>
              <button
                type="button"
                onClick={() => setPaso(1)}
                className="text-xs font-bold text-orange-600 hover:text-orange-800 underline ml-2"
              >
                Cambiar período
              </button>
            </div>
          </div>

          {/* Selección de Carrera con filtro inteligente por modalidad del período */}
          <div>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-3">
              <div>
                <h3 className="text-xs font-black uppercase tracking-wider text-slate-700 flex items-center gap-2">
                  Selecciona la Carrera a Planificar
                  {modalidadPeriodoActual && !mostrarTodasCarreras && (
                    <span className="rounded-full bg-orange-100 text-orange-800 px-2.5 py-0.5 text-[10px] font-bold border border-orange-200">
                      Modalidad {modalidadPeriodoActual} ({carrerasMallaFiltradas.length})
                    </span>
                  )}
                </h3>
                <span className="text-[11px] text-slate-400 font-medium">
                  {modalidadPeriodoActual && !mostrarTodasCarreras
                    ? `Mostrando únicamente carreras con régimen ${modalidadPeriodoActual.toLowerCase()} para este período.`
                    : `Mostrando todas las carreras registradas (${carrerasMalla.length}).`}
                </span>
              </div>

              {modalidadPeriodoActual && (
                <div className="inline-flex items-center rounded-xl border border-slate-200 bg-slate-100 p-1 self-start sm:self-auto">
                  <button
                    type="button"
                    onClick={() => setMostrarTodasCarreras(false)}
                    className={`rounded-lg px-2.5 py-1 text-xs font-bold transition-all ${
                      !mostrarTodasCarreras
                        ? "bg-white text-orange-600 shadow-xs"
                        : "text-slate-500 hover:text-slate-800"
                    }`}
                  >
                    Solo {modalidadPeriodoActual} ({carrerasMallaFiltradas.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setMostrarTodasCarreras(true)}
                    className={`rounded-lg px-2.5 py-1 text-xs font-bold transition-all ${
                      mostrarTodasCarreras
                        ? "bg-white text-orange-600 shadow-xs"
                        : "text-slate-500 hover:text-slate-800"
                    }`}
                  >
                    Ver todas ({carrerasMalla.length})
                  </button>
                </div>
              )}
            </div>

            {carrerasMallaFiltradas.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50 p-8 text-center">
                <p className="text-sm font-bold text-slate-700">
                  No se encontraron carreras con régimen "{modalidadPeriodoActual}"
                </p>
                <p className="text-xs text-slate-400 mt-1 mb-4">
                  Puedes pulsar abajo para ver todas las carreras disponibles.
                </p>
                <button
                  type="button"
                  onClick={() => setMostrarTodasCarreras(true)}
                  className="rounded-xl px-4 py-2 text-xs font-bold text-white shadow"
                  style={{ background: PRIMARY }}
                >
                  Ver todas las carreras ({carrerasMalla.length})
                </button>
              </div>
            ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3">
              {carrerasMallaFiltradas.map((c: CarreraActivaItem) => {
                const seleccionada = carreraSeleccionada?.id === c.id;
                const modalidad = modalidadMalla(c);

                // Colores por tipo de modalidad según la malla
                const modBadgeStyle = modalidad.toLowerCase().includes("semestral")
                  ? { bg: "#eff6ff", text: "#1d4ed8", border: "#bfdbfe" }
                  : modalidad.toLowerCase().includes("anual")
                  ? { bg: "#f0fdf4", text: "#15803d", border: "#bbf7d0" }
                  : modalidad.toLowerCase().includes("modular")
                  ? { bg: "#faf5ff", text: "#7e22ce", border: "#e9d5ff" }
                  : { bg: "#f8fafc", text: "#475569", border: "#e2e8f0" };

                return (
                  <div
                    key={c.id}
                    onClick={() => {
                      // Para las ofertas usamos la modalidad real de la carrera;
                      // el badge muestra la modalidad derivada de la malla.
                      const modalidadDb =
                        modalidades.find((m) => m.nombre.toLowerCase() === (c.modalidad ?? "").toLowerCase()) ??
                        modalidades.find((m) => m.nombre.toLowerCase().includes((c.modalidad ?? "").toLowerCase()));
                      setCarreraSeleccionada({
                        id: c.id,
                        codigo: c.codigo,
                        nombre: c.nombre,
                        nombre_oficial: null,
                        duracion: null,
                        activo: true,
                        modalidad_academica_id: modalidadDb?.id ?? null,
                        facultad_id: null,
                        facultad_nombre: c.facultad,
                      });
                      setPaso(3);
                    }}
                    className={`group cursor-pointer rounded-2xl border p-3.5 transition-all flex flex-col justify-between hover:shadow-md ${
                      seleccionada
                        ? "border-orange-500 bg-orange-50/50 shadow-sm ring-2 ring-orange-400/20"
                        : "border-slate-200 bg-white hover:border-orange-300 hover:bg-orange-50/10"
                    }`}
                  >
                    <div>
                      {/* Cabecera de la card: Icono + Badges */}
                      <div className="flex items-start justify-between gap-2 mb-2">
                        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-orange-100 text-orange-700 shadow-xs">
                          <GraduationCap className="h-4 w-4" />
                        </div>
                        <div className="flex flex-wrap items-center gap-1 justify-end">
                          {c.codigo && (
                            <span className="rounded-md bg-slate-100 px-1.5 py-0.5 text-[10px] font-mono font-bold text-slate-600">
                              {c.codigo}
                            </span>
                          )}
                          {modBadgeStyle && (
                            <span
                              className="rounded-md px-2 py-0.5 text-[10px] font-bold"
                              style={{ background: modBadgeStyle.bg, color: modBadgeStyle.text, border: `1px solid ${modBadgeStyle.border}` }}
                            >
                              {modalidad}
                            </span>
                          )}
                        </div>
                      </div>

                      {/* Nombre y Facultad */}
                      <h4 className="text-xs font-bold text-slate-900 group-hover:text-orange-600 transition-colors line-clamp-2 leading-snug">
                        {c.nombre}
                      </h4>
                      <p className="mt-1 text-[11px] text-slate-400 truncate">
                        {c.facultad ?? "Facultad"} · {c.total_materias} materias
                      </p>
                    </div>

                    {/* Footer sutil */}
                    <div className="mt-3 pt-2 border-t border-slate-100 flex items-center justify-between text-[11px] font-bold text-orange-600">
                      <span className="text-slate-400 group-hover:text-slate-600 font-medium">Asignar materias</span>
                      <span className="group-hover:translate-x-1 transition-transform">➔</span>
                    </div>
                  </div>
                );
              })}
            </div>
            )}
          </div>
        </div>
      )}

      {/* PASO 3: PLANIFICACIÓN JERÁRQUICA (MATERIA → GRUPOS → DOCENTES → HORARIOS) */}
      {paso === 3 && periodoSeleccionado && carreraSeleccionada && (
        <PlanificacionMalla
          key={`${periodoSeleccionado.id}-${carreraSeleccionada.id}-${versionPlanificacion}`}
          periodo={periodoSeleccionado}
          carrera={carreraSeleccionada}
          onBack={() => setPaso(2)}
          onFinalize={() => void finalizarPlanificacionMalla()}
          onExportExcel={() => void handleDescargarPlantillaExcel()}
          onImportExcel={() => handleAbrirImportarExcel()}
          descargandoExcel={descargandoExcelPlantilla}
        />
      )}

      {/* Vista anterior de materias (se conserva deshabilitada para referencia) */}
      {mostrarVistaAnterior && paso === 3 && periodoSeleccionado && carreraSeleccionada && (
        <div className="space-y-6">
          {/* Barra de navegación de vuelta y acciones */}
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 rounded-3xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => setPaso(2)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-100 transition-colors"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Volver a Carreras
              </button>

              <button
                type="button"
                onClick={cargarOfertas}
                disabled={loading}
                className="inline-flex items-center gap-1.5 rounded-xl border border-sky-200 bg-sky-50 px-3.5 py-1.5 text-xs font-bold text-sky-700 hover:bg-sky-100 transition-colors disabled:opacity-50"
                title="Recargar lista de materias y asignaciones"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
                Recargar
              </button>

              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-xl bg-orange-100 px-3 py-1 text-xs font-bold text-orange-800">
                  📅 {periodoSeleccionado.nombre}
                </span>
                <span className="rounded-xl bg-sky-100 px-3 py-1 text-xs font-bold text-sky-800">
                  🎓 {carreraSeleccionada ? carreraSeleccionada.nombre : "Todas las carreras"}
                </span>
                {turnoId && (
                  <span className="rounded-xl bg-purple-100 px-3 py-1 text-xs font-bold text-purple-800">
                    Turno: {turnos.find((t) => t.id === Number(turnoId))?.nombre}
                  </span>
                )}
              </div>
            </div>

            {/* Acciones principales del Paso 3 */}
            <div className="flex flex-wrap items-center gap-2">
              {carreraSeleccionada && (
                <button
                  type="button"
                  onClick={abrirModalCargarPensum}
                  disabled={cargandoPensum}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-300 bg-emerald-50 px-3.5 py-2 text-xs font-bold text-emerald-800 hover:bg-emerald-100 transition-colors disabled:opacity-50"
                  title="Cargar materias del pensum para este período"
                >
                  <Zap className="h-4 w-4 text-emerald-600" />
                  {cargandoPensum ? "Cargando materias..." : "Cargar Materias de la Malla"}
                </button>
              )}

              {/* Botones de Excel */}
              <button
                type="button"
                onClick={() => void handleDescargarPlantillaExcel()}
                disabled={descargandoExcelPlantilla}
                className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-300 bg-white px-3.5 py-2 text-xs font-bold text-emerald-700 hover:bg-emerald-50 transition-colors shadow-xs disabled:opacity-50"
                title="Descargar formato Excel con las materias del pensum y horarios existentes"
              >
                <FileSpreadsheet className="h-4 w-4 text-emerald-600" />
                {descargandoExcelPlantilla ? "Exportando..." : "Exportar Excel"}
              </button>

              <button
                type="button"
                onClick={() => handleAbrirImportarExcel()}
                className="inline-flex items-center gap-1.5 rounded-xl border border-orange-300 bg-orange-50 px-3.5 py-2 text-xs font-bold text-[#dc661f] hover:bg-orange-100 transition-colors shadow-xs"
                title="Subir archivo Excel completado con horarios de semestres"
              >
                <Upload className="h-4 w-4 text-[#dc661f]" />
                Importar Horarios Excel
              </button>

              <button
                type="button"
                onClick={abrirModalNuevaMateria}
                className="inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold text-white shadow transition-transform hover:scale-105 active:scale-95"
                style={{ background: PRIMARY }}
              >
                <Plus className="h-4 w-4" />
                + Ofertar Materia
              </button>

              {/* Buscador de asignaturas */}
              <div className="relative min-w-[180px]">
                <Search className="absolute left-3 top-2.5 h-3.5 w-3.5 text-slate-400" />
                <input
                  type="text"
                  placeholder="Buscar materia o docente..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 pl-8 pr-3 py-1.5 text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-orange-200"
                />
              </div>

              {/* Botón rápido Finalizar Asignaciones */}
              {ofertas.length > 0 && (
                <button
                  type="button"
                  disabled={guardandoFinalizar}
                  onClick={() => void handleAbrirFinalizar()}
                  className="inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold text-white shadow transition-transform hover:scale-105 active:scale-95 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50"
                  title="Finalizar la asignación y ver el reporte"
                >
                  <CheckCircle2 className="h-4 w-4" />
                  Finalizar Asignaciones
                </button>
              )}
            </div>
          </div>

          {/* Mensaje de respuesta de carga de pensum */}
          {mensajePensum && (
            <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-xs font-bold text-emerald-900 flex items-center justify-between">
              <span>{mensajePensum}</span>
              <button
                type="button"
                onClick={() => setMensajePensum("")}
                className="text-xs text-emerald-600 hover:text-emerald-800 font-black"
              >
                ✕
              </button>
            </div>
          )}

          {/* Tarjetas de estado / contadores */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <div className="rounded-2xl border border-slate-200 bg-white p-4">
              <p className="text-xs font-bold uppercase tracking-wider text-slate-400">Total Materias</p>
              <p className="text-2xl font-black text-slate-800">{ofertasFiltradas.length}</p>
            </div>
            <div className="rounded-2xl border border-emerald-200 bg-emerald-50/60 p-4">
              <p className="text-xs font-bold uppercase tracking-wider text-emerald-700">Completas</p>
              <p className="text-2xl font-black text-emerald-800">{asignadasCompletas}</p>
            </div>
            <div className="rounded-2xl border border-amber-200 bg-amber-50/60 p-4">
              <p className="text-xs font-bold uppercase tracking-wider text-amber-700">Sin Docente</p>
              <p className="text-2xl font-black text-amber-800">{sinDocente}</p>
            </div>
            <div className="rounded-2xl border border-purple-200 bg-purple-50/60 p-4">
              <p className="text-xs font-bold uppercase tracking-wider text-purple-700">Sin Horario</p>
              <p className="text-2xl font-black text-purple-800">{sinHorario}</p>
            </div>
          </div>

          {/* ── Selector de Semestre / Nivel (Pestañas como en Académico) ── */}
          {semestresDisponibles.length > 0 && (
            <div className="flex items-center gap-2 overflow-x-auto pb-1 border-b border-slate-200">
              <button
                type="button"
                onClick={() => setSemestreSeleccionado("TODOS")}
                className={`flex items-center gap-1.5 px-4 py-2 rounded-2xl text-xs font-bold transition-all shrink-0 ${
                  semestreSeleccionado === "TODOS"
                    ? "bg-slate-900 text-white shadow-sm"
                    : "bg-white text-slate-600 hover:bg-slate-100 border border-slate-200"
                }`}
              >
                <span>🌟 Todas las Materias</span>
                <span className={`rounded-full px-2 py-0.5 text-[10px] font-black ${
                  semestreSeleccionado === "TODOS" ? "bg-white/20 text-white" : "bg-slate-100 text-slate-600"
                }`}>
                  {ofertas.length}
                </span>
              </button>

              {semestresDisponibles.map((niv) => {
                const totalNiv = ofertas.filter((o) => o.nivel_nombre?.trim() === niv).length;
                const compNiv = ofertas.filter((o) => o.nivel_nombre?.trim() === niv && o.docente_nombre && o.horarios.length > 0).length;
                const activo = semestreSeleccionado === niv;

                return (
                  <button
                    key={niv}
                    type="button"
                    onClick={() => setSemestreSeleccionado(niv)}
                    className={`flex items-center gap-2 px-4 py-2 rounded-2xl text-xs font-bold transition-all shrink-0 ${
                      activo
                        ? "bg-orange-500 text-white shadow-md shadow-orange-500/20"
                        : "bg-white text-slate-700 hover:bg-slate-50 border border-slate-200"
                    }`}
                  >
                    <span>{niv}</span>
                    <span className={`rounded-full px-2 py-0.5 text-[10px] font-black ${
                      activo ? "bg-white/20 text-white" : "bg-slate-100 text-slate-600"
                    }`}>
                      {compNiv}/{totalNiv}
                    </span>
                  </button>
                );
              })}
            </div>
          )}

          {/* Lista de Materias o Cuadro de ayuda cuando está vacío */}
          {loading ? (
            <div className="rounded-3xl border border-slate-200 bg-white p-12 text-center text-sm text-slate-500">
              Cargando materias del período...
            </div>
          ) : error ? (
            <div className="rounded-3xl border border-red-200 bg-red-50 p-6 text-center text-sm text-red-700">
              {error}
            </div>
          ) : ofertasFiltradas.length === 0 ? (
            <div className="rounded-3xl border-2 border-dashed border-orange-200 bg-orange-50/30 p-10 text-center">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-orange-100 text-orange-600 mb-4">
                <BookOpen className="h-7 w-7" />
              </div>
              <h3 className="text-base font-bold text-slate-800 mb-1">
                {periodoSeleccionado.nombre} aún no tiene materias ofertadas
              </h3>
              <p className="text-xs text-slate-500 max-w-md mx-auto mb-6">
                Para asignar docentes y horarios en este período, primero debes cargar las materias de la carrera o agregar una materia específica.
              </p>

              <div className="flex flex-wrap items-center justify-center gap-3">
                {carreraSeleccionada ? (
                  <button
                    type="button"
                    onClick={abrirModalCargarPensum}
                    disabled={cargandoPensum}
                    className="inline-flex items-center gap-2 rounded-2xl bg-emerald-600 px-6 py-3 text-xs font-bold text-white shadow-md hover:bg-emerald-700 transition-all disabled:opacity-50"
                  >
                    <Zap className="h-4 w-4" />
                    {cargandoPensum
                      ? "Cargando materias..."
                      : `Cargar todas las materias de ${carreraSeleccionada.nombre}`}
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => setPaso(2)}
                    className="inline-flex items-center gap-2 rounded-2xl bg-slate-800 px-5 py-3 text-xs font-bold text-white shadow-md hover:bg-slate-900 transition-all"
                  >
                    <ArrowLeft className="h-4 w-4" />
                    Elegir una Carrera en el Paso 2
                  </button>
                )}

                <button
                  type="button"
                  onClick={abrirModalNuevaMateria}
                  className="inline-flex items-center gap-2 rounded-2xl px-5 py-3 text-xs font-bold text-white shadow-md transition-all"
                  style={{ background: PRIMARY }}
                >
                  <Plus className="h-4 w-4" />
                  + Ofertar Materia Individual
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-2">
              {ofertasFiltradas.map((oferta) => (
                <div
                  key={oferta.oferta_id}
                  className="rounded-2xl border border-slate-200 bg-white p-3 px-4 shadow-2xs hover:border-orange-300 hover:shadow-xs transition-all"
                >
                  <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                    {/* Información de la materia */}
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5 mb-0.5">
                        <h4 className="text-xs font-black text-slate-900 leading-snug">{oferta.asignatura_nombre}</h4>
                        {oferta.grupo_nombre && (
                          <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-700">
                            {oferta.grupo_nombre.toLowerCase().startsWith("grupo") ? oferta.grupo_nombre : `Grupo ${oferta.grupo_nombre}`}
                          </span>
                        )}
                        {oferta.turno_nombre && (
                          <span className="rounded-md bg-orange-50 border border-orange-200 px-2 py-0.5 text-[10px] font-bold text-orange-800">
                            {oferta.turno_nombre}
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] font-medium text-slate-400">
                        {[oferta.carrera_nombre, oferta.nivel_nombre].filter(Boolean).join(" · ")}
                      </p>
                    </div>

                    {/* Docente Asignado */}
                    <div className="flex items-center gap-2 lg:border-l lg:border-slate-100 lg:pl-4 min-w-[210px]">
                      {oferta.docente_nombre ? (
                        <div className="flex items-center justify-between w-full gap-2">
                          <div className="min-w-0">
                            <p className="text-[10px] font-black uppercase tracking-wider text-slate-400">Docente</p>
                            <p className="text-xs font-bold text-slate-800 truncate max-w-[160px]" title={oferta.docente_nombre}>
                              {oferta.docente_nombre}
                            </p>
                          </div>
                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={() => abrirModalDocente(oferta)}
                              className="rounded-md p-1 text-slate-400 hover:text-slate-700 hover:bg-slate-100"
                              title="Cambiar docente"
                            >
                              <Edit2 className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => void quitarDocente(oferta)}
                              className="rounded-md p-1 text-slate-400 hover:text-red-500 hover:bg-red-50"
                              title="Quitar docente"
                            >
                              <X className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => abrirModalDocente(oferta)}
                          className="flex items-center gap-1.5 rounded-xl border border-dashed border-orange-300 bg-orange-50/70 px-3 py-1.5 text-xs font-bold text-orange-700 hover:bg-orange-100 transition-colors w-full justify-center"
                        >
                          <Plus className="h-3.5 w-3.5" />
                          Asignar Docente
                        </button>
                      )}
                    </div>

                    {/* Días y Horarios */}
                    <div className="lg:border-l lg:border-slate-100 lg:pl-4 min-w-[260px]">
                      <div className="flex items-center justify-between mb-1">
                        <p className="text-[10px] font-black uppercase tracking-wider text-slate-400">Horario Semanal</p>
                        <button
                          type="button"
                          onClick={() => abrirModalHorario(oferta)}
                          className="text-[11px] font-bold text-orange-600 hover:text-orange-800 flex items-center gap-1"
                        >
                          <Plus className="h-3 w-3" />
                          Agregar
                        </button>
                      </div>

                      {oferta.horarios.length === 0 ? (
                        <p className="text-[11px] text-amber-600 font-medium">Sin horario programado</p>
                      ) : (
                        <div className="flex flex-wrap gap-1">
                          {oferta.horarios.map((h) => (
                            <span
                              key={h.id}
                              className="inline-flex items-center gap-1 rounded-md border border-sky-200 bg-sky-50 px-2 py-0.5 text-[11px] font-bold text-sky-800"
                            >
                              {DIAS_SHORT[h.dia_semana]} {h.hora_inicio.slice(0, 5)}–{h.hora_fin.slice(0, 5)}
                              <button
                                type="button"
                                onClick={() => void quitarHorario(h.id)}
                                className="text-sky-400 hover:text-red-500 ml-0.5 font-bold"
                                title="Eliminar este horario"
                              >
                                ×
                              </button>
                            </span>
                          ))}
                        </div>
                      )}
                    </div>

                    {/* Botón para quitar oferta de materia del período */}
                    <div className="flex lg:flex-col items-center justify-end border-t lg:border-t-0 lg:border-l border-slate-100 pt-2 lg:pt-0 lg:pl-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => void handleEliminarOferta(oferta.oferta_id, oferta.asignatura_nombre)}
                        className="rounded-lg p-1.5 text-slate-300 hover:text-red-600 hover:bg-red-50 transition-colors"
                        title="Quitar esta materia del período"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* ── Panel de Finalizar Asignaciones con Reporte ── */}
          {ofertas.length > 0 && (
            <div className="mt-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div>
                <p className="text-xs font-black text-slate-800">¿Terminaste de asignar docentes y horarios?</p>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  Revisa el reporte de asignaciones del período <strong>{periodoSeleccionado.nombre}</strong>.
                  {" "}{asignadasCompletas}/{ofertas.length} materias completas con docente y horario.
                </p>
              </div>
              <button
                type="button"
                disabled={guardandoFinalizar}
                onClick={() => void handleAbrirFinalizar()}
                className="inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-xs font-bold text-white shadow-md transition-transform hover:scale-105 active:scale-95 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 shrink-0"
              >
                <CheckCircle2 className="h-4 w-4" />
                {guardandoFinalizar ? "Generando Reporte..." : "Finalizar Asignaciones y Ver Reporte"}
              </button>
            </div>
          )}
        </div>
      )}
        </div>
      )}

      {/* ── Modal: Ofertar Nueva Materia Individual ────────────────────────── */}
      {modalNuevaMateria && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-lg rounded-3xl bg-white p-6 shadow-2xl">
            <h3 className="text-lg font-black text-slate-900 mb-1">Ofertar Materia</h3>
            <p className="text-xs text-slate-500 mb-4">
              Agrega una materia para el período <strong>{periodoSeleccionado?.nombre}</strong> y asígnale su docente.
            </p>

            <form onSubmit={handleGuardarNuevaMateria} className="space-y-3.5">
              {/* Carrera */}
              <div>
                <label className="block text-xs font-black uppercase text-slate-500 mb-1">
                  Carrera
                </label>
                <select
                  required
                  value={formMateria.carrera_id}
                  onChange={(e) => handleCambioCarreraModal(Number(e.target.value))}
                  className="w-full rounded-xl border border-slate-200 px-4 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-orange-200"
                >
                  <option value="">— Selecciona una carrera —</option>
                  {carreras.map((c) => (
                    <option key={c.id} value={c.id}>{c.nombre}</option>
                  ))}
                </select>
              </div>

              {/* Materia */}
              <div>
                <label className="block text-xs font-black uppercase text-slate-500 mb-1">
                  Materia / Asignatura
                </label>
                {cargandoAsigs ? (
                  <p className="py-2 text-xs text-slate-400">Cargando materias de la carrera...</p>
                ) : (
                  <select
                    required
                    value={formMateria.asignatura_id}
                    onChange={(e) => setFormMateria({ ...formMateria, asignatura_id: Number(e.target.value) })}
                    className="w-full rounded-xl border border-slate-200 px-4 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-orange-200"
                  >
                    <option value="">— Selecciona la materia —</option>
                    {asignaturasCarrera.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.codigo ? `[${a.codigo}] ` : ""}{a.nombre}
                      </option>
                    ))}
                  </select>
                )}
              </div>

              {/* Turno y Grupo */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-black uppercase text-slate-500 mb-1">
                    Turno
                  </label>
                  <select
                    value={formMateria.turno_id}
                    onChange={(e) => setFormMateria({ ...formMateria, turno_id: Number(e.target.value) })}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs text-slate-900 focus:outline-none"
                  >
                    {turnos.map((t) => (
                      <option key={t.id} value={t.id}>{t.nombre}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-black uppercase text-slate-500 mb-1">
                    Grupo / Paralelo
                  </label>
                  <select
                    value={formMateria.grupo_id}
                    onChange={(e) => setFormMateria({ ...formMateria, grupo_id: Number(e.target.value) })}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs text-slate-900 focus:outline-none"
                  >
                    {grupos.map((g) => (
                      <option key={g.id} value={g.id}>{g.nombre}</option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Docente Opcional */}
              <div>
                <label className="block text-xs font-black uppercase text-slate-500 mb-1">
                  Docente asignado (Opcional)
                </label>
                <select
                  value={formMateria.docente_id}
                  onChange={(e) => setFormMateria({ ...formMateria, docente_id: e.target.value ? Number(e.target.value) : "" })}
                  className="w-full rounded-xl border border-slate-200 px-4 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-orange-200"
                >
                  <option value="">— Sin docente asignado por ahora —</option>
                  {docentes.filter((d) => d.activo).map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.apellidos} {d.nombres}
                    </option>
                  ))}
                </select>
              </div>

              {errorMateria && (
                <p className="text-xs font-semibold text-red-600">{errorMateria}</p>
              )}

              <div className="mt-5 flex justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setModalNuevaMateria(false)}
                  className="rounded-xl px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={guardandoMateria}
                  className="rounded-xl px-5 py-2 text-xs font-bold text-white shadow disabled:opacity-50"
                  style={{ background: PRIMARY }}
                >
                  {guardandoMateria ? "Guardando..." : "Ofertar Materia"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ── Modal: Crear / Editar Período Académico ─────────────────────────── */}
      {modalNuevoPeriodo && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-md rounded-3xl bg-white p-6 shadow-2xl">
            <h3 className="text-lg font-black text-slate-900 mb-1">
              {editingPeriodo ? "Editar Período Académico" : "Nuevo Período Académico"}
            </h3>
            <p className="text-xs text-slate-500 mb-4">
              {editingPeriodo
                ? "Modifica los datos del período seleccionado."
                : "Crea un nuevo período indicando si es semestral, anual o modular."}
            </p>

            <form onSubmit={handleGuardarPeriodo} className="space-y-3.5">
              {/* Modalidad Académica: Semestral / Anual / Modular */}
              <div>
                <label className="block text-xs font-black uppercase text-slate-500 mb-1">
                  Modalidad Académica
                </label>
                <select
                  required
                  value={formPeriodo.modalidad_academica_id}
                  onChange={(e) => setFormPeriodo({ ...formPeriodo, modalidad_academica_id: e.target.value ? Number(e.target.value) : "" })}
                  className="w-full rounded-xl border border-slate-200 px-4 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-orange-200"
                >
                  <option value="">— Selecciona la modalidad —</option>
                  {modalidades.map((m) => (
                    <option key={m.id} value={m.id}>{m.nombre}</option>
                  ))}
                </select>
              </div>

              {/* Código */}
              <div>
                <label className="block text-xs font-black uppercase text-slate-500 mb-1">
                  Código (ej: 2026-I, 2026-II, 2026-ANUAL)
                </label>
                <input
                  type="text"
                  required
                  placeholder="2026-I"
                  value={formPeriodo.codigo}
                  onChange={(e) => setFormPeriodo({ ...formPeriodo, codigo: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 px-4 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-orange-200 font-mono"
                />
              </div>

              {/* Nombre descriptivo */}
              <div>
                <label className="block text-xs font-black uppercase text-slate-500 mb-1">
                  Nombre descriptivo
                </label>
                <input
                  type="text"
                  required
                  placeholder="Semestre I - 2026"
                  value={formPeriodo.nombre}
                  onChange={(e) => setFormPeriodo({ ...formPeriodo, nombre: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 px-4 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-orange-200"
                />
              </div>

              {/* Malla Curricular Oficial */}
              <div>
                <label className="block text-xs font-black uppercase text-slate-500 mb-1 flex items-center justify-between">
                  <span>Malla Curricular</span>
                  <span className="text-[10px] font-normal text-slate-400">Materias y pensums</span>
                </label>
                <select
                  value={formPeriodo.malla_id}
                  onChange={(e) => setFormPeriodo({ ...formPeriodo, malla_id: e.target.value ? Number(e.target.value) : "" })}
                  className="w-full rounded-xl border border-slate-200 px-4 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-orange-200"
                >
                  <option value="">— Selecciona la Malla Curricular —</option>
                  {mallas.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.nombre} ({m.resolucion || m.codigo}){m.activo ? " ⭐ [ACTIVA / VIGENTE]" : ""}
                    </option>
                  ))}
                </select>
                <p className="mt-1 text-[10.5px] text-slate-400 leading-tight">
                  Malla académica oficial que regirá las asignaturas y pensums que se planificarán para este período.
                </p>
              </div>

              {/* Año Pensum */}
              <div>
                <label className="block text-xs font-black uppercase text-slate-500 mb-1">
                  Año de Pensum (Opcional)
                </label>
                <input
                  type="number"
                  placeholder="ej: 2024"
                  value={formPeriodo.anio_pensum}
                  onChange={(e) => setFormPeriodo({ ...formPeriodo, anio_pensum: e.target.value ? Number(e.target.value) : "" })}
                  className="w-full rounded-xl border border-slate-200 px-4 py-2 text-sm text-slate-900 focus:outline-none"
                />
              </div>

              {/* Fechas de inicio y fin */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-black uppercase text-slate-500 mb-1">
                    Fecha inicio
                  </label>
                  <input
                    type="date"
                    value={formPeriodo.fecha_inicio}
                    onChange={(e) => setFormPeriodo({ ...formPeriodo, fecha_inicio: e.target.value })}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs text-slate-900 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-black uppercase text-slate-500 mb-1">
                    Fecha fin
                  </label>
                  <input
                    type="date"
                    value={formPeriodo.fecha_fin}
                    onChange={(e) => setFormPeriodo({ ...formPeriodo, fecha_fin: e.target.value })}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs text-slate-900 focus:outline-none"
                  />
                </div>
              </div>

              {/* Checkbox Período Actual */}
              <div className="pt-1">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={formPeriodo.actual}
                    onChange={(e) => setFormPeriodo({ ...formPeriodo, actual: e.target.checked })}
                    className="h-4 w-4 rounded border-slate-300 text-orange-600 focus:ring-orange-400"
                  />
                  <span className="text-xs font-bold text-slate-700">
                    Marcar como período vigente (pueden coexistir varios)
                  </span>
                </label>
                <p className="mt-1 pl-6 text-[10.5px] leading-relaxed text-slate-400">
                  El estado “En curso” se calcula con la fecha de inicio y fin. Podés tener, por ejemplo,
                  un período anual y uno semestral vigentes al mismo tiempo.
                </p>
              </div>

              {errorPeriodo && (
                <p className="text-xs font-semibold text-red-600">{errorPeriodo}</p>
              )}

              <div className="mt-5 flex justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setModalNuevoPeriodo(false)}
                  className="rounded-xl px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={guardandoPeriodo}
                  className="rounded-xl px-5 py-2 text-xs font-bold text-white shadow disabled:opacity-50"
                  style={{ background: PRIMARY }}
                >
                  {guardandoPeriodo ? "Guardando..." : editingPeriodo ? "Guardar Cambios" : "Crear y Continuar"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ── Modal: Asignar Horario ─────────────────────────────────────────── */}
      {modalHorario && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-md rounded-3xl bg-white p-6 shadow-2xl">
            <h3 className="text-lg font-black text-slate-900 mb-1">Agregar Horario de Clase</h3>
            <p className="text-xs text-slate-500 mb-4">{modalHorario.asignaturaNombre}</p>

            <div className="space-y-4">
              <div>
                <label className="block text-xs font-black uppercase text-slate-500 mb-1">
                  Día de la semana
                </label>
                <select
                  value={diaSeleccionado}
                  onChange={(e) => setDiaSeleccionado(e.target.value ? Number(e.target.value) : "")}
                  className="w-full rounded-xl border border-slate-200 px-4 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-orange-200"
                >
                  <option value="">— Selecciona un día —</option>
                  {[1, 2, 3, 4, 5, 6].map((d) => (
                    <option key={d} value={d} disabled={modalHorario.diasOcupados.includes(d)}>
                      {DIAS_FULL[d]} {modalHorario.diasOcupados.includes(d) ? "(Ya asignado)" : ""}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-black uppercase text-slate-500 mb-1">
                  Bloque horario
                </label>
                <select
                  value={periodoClaseId}
                  onChange={(e) => setPeriodoClaseId(e.target.value ? Number(e.target.value) : "")}
                  className="w-full rounded-xl border border-slate-200 px-4 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-orange-200"
                >
                  <option value="">— Selecciona un período horario —</option>
                  {periodosClase.map((pc) => (
                    <option key={pc.id} value={pc.id}>
                      {pc.nombre} · {pc.hora_inicio.slice(0, 5)} a {pc.hora_fin.slice(0, 5)}
                    </option>
                  ))}
                </select>
              </div>

              {errModalHorario && (
                <p className="text-xs font-semibold text-red-600">{errModalHorario}</p>
              )}

              <div className="mt-5 flex justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setModalHorario(null)}
                  className="rounded-xl px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  onClick={guardarHorario}
                  disabled={guardandoHorario}
                  className="rounded-xl px-5 py-2 text-xs font-bold text-white shadow disabled:opacity-50"
                  style={{ background: PRIMARY }}
                >
                  {guardandoHorario ? "Guardando..." : "Guardar Horario"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ── Modal: Asignar Docente con Buscador ──────────────────────────── */}
      {modalDocente && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-md rounded-3xl bg-white p-6 shadow-2xl">
            <div className="flex items-start justify-between gap-3 mb-2">
              <div>
                <h3 className="text-lg font-black text-slate-900">
                  {modalDocente.docenteActualId ? "Cambiar Docente" : "Asignar Docente"}
                </h3>
                <p className="text-xs font-bold text-orange-600 mt-0.5">{modalDocente.asignaturaNombre}</p>
              </div>
              <button
                type="button"
                onClick={() => setModalDocente(null)}
                className="rounded-xl p-1.5 text-slate-400 hover:text-slate-600 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-3 mt-4">
              {/* Buscador de Docente */}
              <div className="relative">
                <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                <input
                  type="text"
                  placeholder="Buscar docente por nombre, apellido o código..."
                  value={busquedaDocenteModal}
                  onChange={(e) => setBusquedaDocenteModal(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 pl-9 pr-3 py-2 text-xs text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-orange-200"
                  autoFocus
                />
              </div>

              {/* Lista filtrada de docentes con selección interactiva */}
              <div className="max-h-60 overflow-y-auto space-y-1 rounded-2xl border border-slate-100 p-1.5 bg-slate-50/50">
                {docentes
                  .filter((d) => d.activo)
                  .filter((d) => {
                    if (!busquedaDocenteModal.trim()) return true;
                    const q = busquedaDocenteModal.toLowerCase();
                    const nombreCompleto = `${d.nombres || ""} ${d.apellidos || ""}`.toLowerCase();
                    const codigo = (d.codigo_docente || "").toLowerCase();
                    return nombreCompleto.includes(q) || codigo.includes(q);
                  })
                  .map((d) => {
                    const seleccionado = Number(docenteId) === d.id;
                    const inicialNombre = d.nombres ? d.nombres.charAt(0) : "D";
                    const inicialApellido = d.apellidos ? d.apellidos.charAt(0) : "";
                    return (
                      <div
                        key={d.id}
                        onClick={() => setDocenteId(d.id)}
                        className={`flex items-center justify-between p-2.5 rounded-xl cursor-pointer transition-all ${
                          seleccionado
                            ? "bg-orange-500 text-white shadow-sm font-bold"
                            : "bg-white hover:bg-slate-100 text-slate-800 border border-slate-100"
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div
                            className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl text-xs font-black ${
                              seleccionado ? "bg-white/20 text-white" : "bg-orange-50 text-orange-600"
                            }`}
                          >
                            {inicialNombre}{inicialApellido}
                          </div>
                          <div className="min-w-0">
                            <p className="text-xs truncate">{d.apellidos} {d.nombres}</p>
                            {d.codigo_docente && (
                              <p className={`text-[10px] font-mono ${seleccionado ? "text-orange-100" : "text-slate-400"}`}>
                                Código: {d.codigo_docente}
                              </p>
                            )}
                          </div>
                        </div>

                        {seleccionado && <CheckCircle2 className="h-4 w-4 shrink-0 text-white" />}
                      </div>
                    );
                  })}
              </div>

              {errModalDocente && (
                <p className="text-xs font-semibold text-red-600">{errModalDocente}</p>
              )}

              <div className="mt-5 flex justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setModalDocente(null)}
                  className="rounded-xl px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  onClick={guardarDocente}
                  disabled={guardandoDocente || !docenteId}
                  className="rounded-xl px-5 py-2 text-xs font-bold text-white shadow disabled:opacity-50"
                  style={{ background: PRIMARY }}
                >
                  {guardandoDocente ? "Guardando..." : "Confirmar Docente"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ── Modal: Cargar Materias Masivas de la Malla Oficial ─────────────── */}
      {modalCargarMalla && periodoSeleccionado && carreraSeleccionada && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm animate-in fade-in">
          <div className="w-full max-w-lg rounded-3xl bg-white p-7 shadow-2xl border border-slate-100">
            <div className="flex items-center gap-3 mb-4">
              <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-700 font-bold">
                <Zap className="h-6 w-6" />
              </span>
              <div>
                <h3 className="text-base font-black text-slate-900">
                  Cargar Materias de la Malla Oficial
                </h3>
                <p className="text-xs text-slate-500">
                  {carreraSeleccionada.nombre} · {periodoSeleccionado.nombre}
                </p>
              </div>
            </div>

            <div className="rounded-2xl border border-emerald-100 bg-emerald-50/60 p-4 mb-5 text-xs text-emerald-950 leading-relaxed">
              <p className="font-bold mb-1 text-emerald-800">¿Cómo se organizan estas materias?</p>
              En TECBA, cada materia ofertada requiere tener un <strong>Turno</strong> (horario) y un <strong>Grupo</strong> (paralelo). Elige aquí en qué turno y paralelo deseas habilitarlas:
            </div>

            <div className="space-y-4">
              <div>
                <label className="block text-xs font-black uppercase text-slate-500 mb-2">
                  1. Selecciona el Turno *
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {turnos.map((t) => {
                    const active = cargaMallaTurnoId === t.id;
                    return (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => setCargaMallaTurnoId(t.id)}
                        className={`flex items-center justify-center py-2.5 px-3 rounded-2xl border text-xs font-bold transition-all ${
                          active
                            ? "border-emerald-500 bg-emerald-50 text-emerald-800 shadow-xs ring-1 ring-emerald-400"
                            : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                        }`}
                      >
                        {t.nombre}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label className="block text-xs font-black uppercase text-slate-500 mb-2">
                  2. Selecciona el Grupo / Paralelo *
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {grupos.map((g) => {
                    const active = cargaMallaGrupoId === g.id;
                    return (
                      <button
                        key={g.id}
                        type="button"
                        onClick={() => setCargaMallaGrupoId(g.id)}
                        className={`flex items-center justify-center py-2.5 px-3 rounded-2xl border text-xs font-bold transition-all ${
                          active
                            ? "border-emerald-500 bg-emerald-50 text-emerald-800 shadow-xs ring-1 ring-emerald-400"
                            : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                        }`}
                      >
                        {g.nombre}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="mt-6 flex justify-end gap-3 pt-4 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setModalCargarMalla(false)}
                disabled={cargandoPensum}
                className="rounded-xl px-4 py-2 text-xs font-bold text-slate-600 hover:bg-slate-100 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={() => void handleEjecutarCargaPensum()}
                disabled={cargandoPensum}
                className="inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-xs font-bold text-white shadow-md bg-emerald-600 hover:bg-emerald-700 transition disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {cargandoPensum && <Loader2 className="h-4 w-4 animate-spin" />}
                {cargandoPensum ? "Cargando materias..." : "⚡ Confirmar y Cargar Materias"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── Modal bloqueante: Cargando materias de la malla ─────────────── */}
      {cargandoPensum && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-sm">
          <div className="w-full max-w-sm rounded-3xl bg-white p-7 text-center shadow-2xl border border-slate-100">
            <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-700">
              <Loader2 className="h-7 w-7 animate-spin" />
            </div>
            <h3 className="text-base font-black text-slate-900">Cargando materias...</h3>
            <p className="mt-1 text-xs text-slate-500 leading-relaxed">
              Generando las materias de la malla para{" "}
              <strong className="text-slate-700">{carreraSeleccionada?.nombre || "la carrera seleccionada"}</strong>
              {periodoSeleccionado ? (
                <> en <strong className="text-slate-700">{periodoSeleccionado.nombre}</strong></>
              ) : null}.
            </p>
            <p className="mt-4 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-[11px] font-semibold text-amber-800 leading-relaxed">
              Este proceso puede tardar unos segundos. No cierres esta ventana ni repitas la acción.
            </p>
          </div>
        </div>
      )}

      {/* ── Modal: Reporte Final de Asignaciones ────────────────────────── */}
      {modalReporteFinal && periodoSeleccionado && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm animate-in fade-in">
          <div className="w-full max-w-4xl rounded-3xl bg-white shadow-2xl border border-slate-100 max-h-[90vh] flex flex-col">
            {/* Cabecera del modal */}
            <div className="p-6 border-b border-slate-100 flex items-center justify-between shrink-0">
              <div className="flex items-center gap-3">
                <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-700 font-bold">
                  <FileText className="h-6 w-6" />
                </span>
                <div>
                  <h3 className="text-base font-black text-slate-900">
                    Reporte de Asignaciones — {periodoSeleccionado.nombre}
                  </h3>
                  <p className="text-xs text-slate-500">
                    {carreraSeleccionada ? carreraSeleccionada.nombre : "Todas las Carreras"} · Código: {periodoSeleccionado.codigo}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setModalReporteFinal(false)}
                className="rounded-xl p-2 text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Métricas del Reporte */}
            <div className="p-6 pb-2 grid grid-cols-2 sm:grid-cols-4 gap-3 shrink-0">
              <div className="rounded-2xl border border-slate-200 bg-slate-50/50 p-3">
                <p className="text-[10px] font-black uppercase text-slate-400">Total Materias</p>
                <p className="text-xl font-black text-slate-800">{ofertas.length}</p>
              </div>
              <div className="rounded-2xl border border-emerald-200 bg-emerald-50/60 p-3">
                <p className="text-[10px] font-black uppercase text-emerald-700">Completas</p>
                <p className="text-xl font-black text-emerald-800">{asignadasCompletas}</p>
              </div>
              <div className="rounded-2xl border border-amber-200 bg-amber-50/60 p-3">
                <p className="text-[10px] font-black uppercase text-amber-700">Sin Docente</p>
                <p className="text-xl font-black text-amber-800">{sinDocente}</p>
              </div>
              <div className="rounded-2xl border border-purple-200 bg-purple-50/60 p-3">
                <p className="text-[10px] font-black uppercase text-purple-700">Sin Horario</p>
                <p className="text-xl font-black text-purple-800">{sinHorario}</p>
              </div>
            </div>

            {/* Tabla con scroll de materias asignadas */}
            <div className="flex-1 overflow-y-auto px-6 py-2">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-400 uppercase text-[10px] font-black tracking-wider">
                    <th className="py-2.5 px-2">#</th>
                    <th className="py-2.5 px-2">Asignatura</th>
                    <th className="py-2.5 px-2">Nivel / Paralelo</th>
                    <th className="py-2.5 px-2">Docente Asignado</th>
                    <th className="py-2.5 px-2">Horario Semanal</th>
                    <th className="py-2.5 px-2 text-right">Estado</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {ofertas.map((o, idx) => {
                    const completa = !!o.docente_nombre && o.horarios.length > 0;
                    return (
                      <tr key={o.oferta_id} className="hover:bg-slate-50/60 transition">
                        <td className="py-2.5 px-2 text-slate-400 font-mono">{idx + 1}</td>
                        <td className="py-2.5 px-2 font-bold text-slate-900">
                          {o.asignatura_nombre}
                          <span className="block text-[10px] font-normal text-slate-400">
                            {o.carrera_nombre}
                          </span>
                        </td>
                        <td className="py-2.5 px-2 text-slate-600">
                          <span className="font-semibold">{o.nivel_nombre ?? "—"}</span>
                          <span className="block text-[10px] text-slate-400">
                            {o.grupo_nombre ? `Grupo ${o.grupo_nombre}` : ""} {o.turno_nombre ? `· ${o.turno_nombre}` : ""}
                          </span>
                        </td>
                        <td className="py-2.5 px-2">
                          {o.docente_nombre ? (
                            <span className="font-bold text-slate-800">{o.docente_nombre}</span>
                          ) : (
                            <span className="rounded-md bg-amber-50 border border-amber-200 px-2 py-0.5 text-[10px] font-bold text-amber-700">
                              ⚠️ Sin Docente
                            </span>
                          )}
                        </td>
                        <td className="py-2.5 px-2">
                          {o.horarios.length === 0 ? (
                            <span className="rounded-md bg-purple-50 border border-purple-200 px-2 py-0.5 text-[10px] font-bold text-purple-700">
                              ⚠️ Sin Horario
                            </span>
                          ) : (
                            <div className="flex flex-wrap gap-1">
                              {o.horarios.map((h) => (
                                <span
                                  key={h.id}
                                  className="inline-flex items-center rounded bg-sky-50 border border-sky-200 px-1.5 py-0.5 text-[10px] font-semibold text-sky-800"
                                >
                                  {DIAS_SHORT[h.dia_semana]} {h.hora_inicio.slice(0, 5)}–{h.hora_fin.slice(0, 5)}
                                </span>
                              ))}
                            </div>
                          )}
                        </td>
                        <td className="py-2.5 px-2 text-right">
                          {completa ? (
                            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200 px-2 py-0.5 text-[10px] font-bold text-emerald-800">
                              ✓ Completa
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 border border-amber-200 px-2 py-0.5 text-[10px] font-bold text-amber-800">
                              Pendiente
                            </span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Footer con botones de acción */}
            <div className="p-5 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3 shrink-0 bg-slate-50/50 rounded-b-3xl">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-100 shadow-xs transition"
                >
                  <Printer className="h-4 w-4 text-slate-500" />
                  Imprimir Resumen
                </button>
                <button
                  type="button"
                  onClick={handleDescargarHorarioPdfFinal}
                  disabled={descargandoPdfFinal}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-sky-300 bg-sky-50 px-4 py-2 text-xs font-bold text-sky-800 hover:bg-sky-100 shadow-xs transition disabled:opacity-50"
                  title="Descargar Horario de Clases Oficial en formato PDF apaisado"
                >
                  <FileText className="h-4 w-4 text-sky-600" />
                  {descargandoPdfFinal ? "Generando PDF..." : "Descargar Horario Oficial PDF"}
                </button>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setModalReporteFinal(false)}
                  className="rounded-xl px-4 py-2 text-xs font-bold text-slate-600 hover:bg-slate-200 transition"
                >
                  Seguir Asignando
                </button>
                <button
                  type="button"
                  onClick={handleConfirmarYVolverAlInicio}
                  className="inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-xs font-bold text-white shadow-md bg-emerald-600 hover:bg-emerald-700 transition"
                >
                  <CheckCircle2 className="h-4 w-4" />
                  Confirmar y Finalizar Asignaciones ➔
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
      {/* ── Modal: Importar Horarios desde Excel ────────────────────────────── */}
      {modalImportarExcel && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm animate-in fade-in">
          <div className="w-full max-w-lg rounded-3xl bg-white p-7 shadow-2xl border border-slate-100">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-3">
                <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-orange-100 text-[#dc661f] font-bold">
                  <FileSpreadsheet className="h-6 w-6" />
                </span>
                <div>
                  <h3 className="text-base font-black text-slate-900">
                    Importar Horarios desde Excel
                  </h3>
                  <p className="text-xs text-slate-500">
                    Período: <strong>{periodoSeleccionado?.nombre}</strong>
                    {carreraSeleccionada ? ` • Carrera: ${carreraSeleccionada.nombre}` : ""}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setModalImportarExcel(false)}
                className="rounded-xl p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {resultadoImportacionExcel ? (
              <div className="space-y-4">
                <div className={`flex items-start gap-2.5 rounded-2xl border p-4 ${
                  resultadoImportacionExcel.errores.length === 0
                    ? "border-emerald-200 bg-emerald-50 text-emerald-900"
                    : "border-amber-200 bg-amber-50 text-amber-900"
                }`}>
                  <CheckCircle2 className="h-5 w-5 text-emerald-600 shrink-0 mt-0.5" />
                  <div>
                    <p className="text-xs font-bold">
                      ¡Importación finalizada con éxito!
                    </p>
                    <p className="text-[11px] mt-0.5 opacity-90">
                      Se procesaron {resultadoImportacionExcel.total} filas del archivo.
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-2 text-center">
                  <div className="rounded-xl border border-slate-100 bg-slate-50 p-3">
                    <p className="text-lg font-black text-slate-800">{resultadoImportacionExcel.total}</p>
                    <p className="text-[10px] font-bold uppercase text-slate-400">Total Filas</p>
                  </div>
                  <div className="rounded-xl border border-emerald-100 bg-emerald-50 p-3">
                    <p className="text-lg font-black text-emerald-700">{resultadoImportacionExcel.creados + resultadoImportacionExcel.actualizados}</p>
                    <p className="text-[10px] font-bold uppercase text-emerald-600">Registrados</p>
                  </div>
                  <div className="rounded-xl border border-amber-100 bg-amber-50 p-3">
                    <p className="text-lg font-black text-amber-700">{resultadoImportacionExcel.omitidos}</p>
                    <p className="text-[10px] font-bold uppercase text-amber-600">Sin Horario</p>
                  </div>
                </div>

                {resultadoImportacionExcel.errores.length > 0 && (
                  <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 max-h-36 overflow-y-auto text-xs text-amber-800">
                    <p className="font-bold mb-1">Observaciones ({resultadoImportacionExcel.errores.length}):</p>
                    {resultadoImportacionExcel.errores.map((err, idx) => (
                      <p key={idx} className="text-[11px] leading-relaxed">{err}</p>
                    ))}
                  </div>
                )}

                <button
                  type="button"
                  onClick={() => {
                    setModalImportarExcel(false);
                    cargarOfertas();
                  }}
                  className="w-full rounded-xl bg-[#dc661f] py-2.5 text-xs font-bold text-white hover:bg-[#c2570f] transition shadow-md"
                >
                  Cerrar y Ver Horarios en Pantalla
                </button>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-6 text-center hover:border-orange-300 transition-colors">
                  <input
                    type="file"
                    accept=".xlsx, .xlsm"
                    id="input-file-horarios-excel"
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) setArchivoExcel(file);
                    }}
                  />
                  <label htmlFor="input-file-horarios-excel" className="cursor-pointer block">
                    <Upload className="mx-auto h-8 w-8 text-slate-400 mb-2" />
                    <p className="text-xs font-bold text-slate-700">
                      {archivoExcel ? archivoExcel.name : "Haz clic para seleccionar el archivo Excel (.xlsx)"}
                    </p>
                    <p className="text-[11px] text-slate-400 mt-1">
                      {archivoExcel ? `${(archivoExcel.size / 1024).toFixed(1)} KB` : "Usa el formato generado desde 'Exportar Excel'"}
                    </p>
                  </label>
                </div>

                {importandoExcel && (
                  <div className="space-y-3 rounded-2xl border border-orange-200 bg-orange-50/70 p-4">
                    <div className="flex items-center justify-between text-xs">
                      <span className="flex items-center gap-1.5 font-bold text-orange-950">
                        <Loader2 className="h-4 w-4 animate-spin text-[#dc661f]" />
                        Procesando horarios y materias...
                      </span>
                      <span className="text-sm font-black text-[#dc661f]">
                        {progresoExcelTotal > 0
                          ? `${Math.round((progresoExcelActual / progresoExcelTotal) * 100)}%`
                          : "Iniciando..."}
                      </span>
                    </div>

                    <div className="h-2.5 w-full overflow-hidden rounded-full bg-orange-200/70">
                      <div
                        className="h-full rounded-full bg-[#dc661f] transition-all duration-150"
                        style={{
                          width:
                            progresoExcelTotal > 0
                              ? `${Math.min(100, Math.round((progresoExcelActual / progresoExcelTotal) * 100))}%`
                              : "5%",
                        }}
                      />
                    </div>

                    {progresoExcelMateria && (
                      <div className="rounded-xl border border-orange-100 bg-white p-2.5 text-xs shadow-sm">
                        <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                          Procesando {progresoExcelActual} de {progresoExcelTotal}:
                        </p>
                        <p className="mt-0.5 truncate font-bold text-slate-800">
                          📖 {progresoExcelMateria}
                        </p>
                        {progresoExcelHorario && (
                          <p className="text-[11px] text-slate-500 font-medium">
                            🕒 {progresoExcelHorario}
                          </p>
                        )}
                      </div>
                    )}

                    <div className="flex items-center justify-between pt-0.5 text-[11px] font-semibold">
                      <span className="text-emerald-700">✓ {progresoExcelCreados} registrados</span>
                      {progresoExcelOmitidos > 0 && (
                        <span className="text-amber-700">⚠ {progresoExcelOmitidos} omitidos</span>
                      )}
                    </div>
                  </div>
                )}

                {errorImportacionExcel && (
                  <p className="rounded-xl bg-red-50 p-3 text-xs font-semibold text-red-700 border border-red-200">
                    {errorImportacionExcel}
                  </p>
                )}

                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setModalImportarExcel(false)}
                    disabled={importandoExcel}
                    className="rounded-xl px-4 py-2 text-xs font-bold text-slate-600 hover:bg-slate-100 disabled:opacity-50"
                  >
                    Cancelar
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleEjecutarImportacionExcel()}
                    disabled={importandoExcel || !archivoExcel}
                    className="inline-flex items-center gap-1.5 rounded-xl px-5 py-2.5 text-xs font-bold text-white shadow-md bg-[#dc661f] hover:bg-[#c2570f] transition disabled:opacity-50"
                  >
                    {importandoExcel ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        Cargando horarios...
                      </>
                    ) : (
                      <>
                        <Upload className="h-4 w-4" />
                        Subir e Importar Horarios
                      </>
                    )}
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Modal de Finalización / Cierre de Ciclo Académico */}
      {modalCerrarPeriodo && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm animate-in fade-in">
          <div className="w-full max-w-2xl max-h-[90vh] flex flex-col rounded-3xl bg-white p-6 shadow-2xl border border-slate-100 overflow-hidden">
            <div className="flex items-start justify-between border-b border-slate-100 pb-4">
              <div className="flex items-center gap-3">
                <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-700">
                  <CheckCircle2 className="h-6 w-6" />
                </div>
                <div>
                  <h3 className="text-base font-black text-slate-900">
                    Finalizar Ciclo Académico
                  </h3>
                  <p className="text-xs text-slate-500">
                    {modalCerrarPeriodo.nombre} ({modalCerrarPeriodo.codigo})
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setModalCerrarPeriodo(null)}
                disabled={ejecutandoCierre}
                className="rounded-xl p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600 transition"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {cargandoResumenCierre ? (
              <div className="py-12 text-center text-sm text-slate-500">
                <Loader2 className="h-7 w-7 animate-spin mx-auto text-[#dc661f] mb-2" />
                Consultando estudiantes, carreras y estado del período...
              </div>
            ) : (
              <div className="mt-4 space-y-4 overflow-y-auto pr-1 flex-1">
                {/* Banner de descarga de PDF previo al cierre */}
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 rounded-2xl border border-blue-200 bg-gradient-to-r from-blue-50 to-indigo-50/60 p-4 shadow-2xs">
                  <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-600 text-white shadow-sm shadow-blue-500/20">
                      <FileText className="h-5 w-5" />
                    </div>
                    <div>
                      <h4 className="text-xs font-bold text-slate-900">Informes Académicos en PDF</h4>
                      <p className="text-[11px] text-slate-600 leading-snug">
                        Descargue el informe oficial de cierre y el reporte de rendimiento académico (aprobados, reprobados y promedio por carrera, turno y grupo).
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => void handleDescargarPdfCierre()}
                      disabled={descargandoPdfCierre}
                      className="inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 px-3.5 py-2 text-xs font-bold text-white shadow-sm shadow-blue-500/20 hover:bg-blue-700 transition active:scale-95 disabled:opacity-50 shrink-0 cursor-pointer"
                    >
                      {descargandoPdfCierre ? (
                        <>
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          Generando...
                        </>
                      ) : (
                        <>
                          <Download className="h-3.5 w-3.5" />
                          Cierre PDF
                        </>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleDescargarPdfRendimiento()}
                      disabled={descargandoPdfRendimiento}
                      className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#dc661f] px-3.5 py-2 text-xs font-bold text-white shadow-sm shadow-orange-500/20 hover:bg-[#c25416] transition active:scale-95 disabled:opacity-50 shrink-0 cursor-pointer"
                    >
                      {descargandoPdfRendimiento ? (
                        <>
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          Generando...
                        </>
                      ) : (
                        <>
                          <BarChart3 className="h-3.5 w-3.5" />
                          Rendimiento PDF
                        </>
                      )}
                    </button>
                  </div>
                </div>

                {/* Métricas del período en 5 tarjetas */}
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
                  <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-3 text-center">
                    <span className="text-[10px] font-bold text-emerald-800 uppercase tracking-wider block">
                      Inscritos
                    </span>
                    <span className="text-xl font-black text-emerald-900">
                      {resumenCierre?.total_inscriptos ?? 0}
                    </span>
                    <p className="text-[10px] text-emerald-700 mt-0.5">
                      Pasan a Pend. Matrícula
                    </p>
                  </div>

                  <div className="rounded-2xl border border-red-200 bg-red-50/70 p-3 text-center">
                    <span className="text-[10px] font-bold text-red-800 uppercase tracking-wider block">
                      Abandonos
                    </span>
                    <span className="text-xl font-black text-red-900">
                      {resumenCierre?.total_abandonos ?? 0}
                    </span>
                    <p className="text-[10px] text-red-700 mt-0.5">
                      Deserción resguardada
                    </p>
                  </div>

                  <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-3 text-center">
                    <span className="text-[10px] font-bold text-amber-800 uppercase tracking-wider block">
                      Congelados
                    </span>
                    <span className="text-xl font-black text-amber-900">
                      {resumenCierre?.total_congelados ?? 0}
                    </span>
                    <p className="text-[10px] text-amber-700 mt-0.5">
                      Licencias y reservas
                    </p>
                  </div>

                  <div className="rounded-2xl border border-teal-200 bg-teal-50/70 p-3 text-center">
                    <span className="text-[10px] font-bold text-teal-800 uppercase tracking-wider block">
                      Egresados
                    </span>
                    <span className="text-xl font-black text-teal-900">
                      {resumenCierre?.total_egresados ?? 0}
                    </span>
                    <p className="text-[10px] text-teal-700 mt-0.5">
                      Finalizaron estudios
                    </p>
                  </div>

                  <div className="rounded-2xl border border-slate-200 bg-slate-50 p-3 text-center">
                    <span className="text-[10px] font-bold text-slate-600 uppercase tracking-wider block">
                      Total Alumnos
                    </span>
                    <span className="text-xl font-black text-slate-800">
                      {resumenCierre?.total_estudiantes ?? 0}
                    </span>
                    <p className="text-[10px] text-slate-500 mt-0.5">
                      Vinculados al período
                    </p>
                  </div>
                </div>

                {/* Balance Preliminar por Carreras */}
                {resumenCierre?.carreras && resumenCierre.carreras.length > 0 && (
                  <div className="rounded-xl border border-slate-200 overflow-hidden">
                    <div className="bg-slate-50 px-3.5 py-2 border-b border-slate-200 text-[11px] font-bold uppercase tracking-wider text-slate-600 flex justify-between items-center">
                      <span>Distribución por Carreras ({resumenCierre.carreras.length})</span>
                      <span className="text-[10px] text-slate-400 font-normal">Inscritos / Abandonos / Congelados / Egresados</span>
                    </div>
                    <div className="max-h-36 overflow-y-auto divide-y divide-slate-100 text-xs">
                      {resumenCierre.carreras.map((c) => (
                        <div key={c.carrera_nombre} className="px-3.5 py-2 flex items-center justify-between hover:bg-slate-50/60 transition">
                          <span className="font-semibold text-slate-800 truncate max-w-[220px]" title={c.carrera_nombre}>
                            {c.carrera_nombre}
                          </span>
                          <div className="flex items-center gap-3 text-[11px]">
                            <span className="rounded-md bg-emerald-50 px-1.5 py-0.5 text-emerald-700 font-bold border border-emerald-200" title="Inscritos">
                              {c.inscritos} ins.
                            </span>
                            {c.abandonos > 0 ? (
                              <span className="rounded-md bg-red-50 px-1.5 py-0.5 text-red-700 font-bold border border-red-200" title="Abandonos">
                                {c.abandonos} aba.
                              </span>
                            ) : null}
                            {c.congelados > 0 ? (
                              <span className="rounded-md bg-amber-50 px-1.5 py-0.5 text-amber-700 font-bold border border-amber-200" title="Congelados">
                                {c.congelados} cong.
                              </span>
                            ) : null}
                            {(c.egresados ?? 0) > 0 ? (
                              <span className="rounded-md bg-teal-50 px-1.5 py-0.5 text-teal-700 font-bold border border-teal-200" title="Egresados">
                                {c.egresados} egr.
                              </span>
                            ) : null}
                            <span className="text-slate-600 font-bold">
                              Total: {c.total}
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Caja explicativa de reglas de negocio */}
                <div className="rounded-2xl border border-amber-200 bg-amber-50/80 p-3.5 text-xs text-amber-900 leading-relaxed">
                  <p className="font-bold mb-1 flex items-center gap-1.5 text-amber-950">
                    <AlertCircle className="h-4 w-4 text-amber-600 shrink-0" />
                    Reglas del Cierre de Ciclo:
                  </p>
                  <ul className="list-disc list-inside space-y-1 text-[11px] text-amber-800 pl-1">
                    <li>
                      <strong>Estudiantes Inscriptos ({resumenCierre?.total_inscriptos ?? 0}):</strong> Pasarán al estado <em>"Pendiente de Matrícula"</em> para renovar sus materias en el siguiente ciclo.
                    </li>
                    <li>
                      <strong>Estudiantes en Abandono ({resumenCierre?.total_abandonos ?? 0}):</strong> Se mantendrán intactos en <em>"Abandono"</em> para resguardar el historial de deserción.
                    </li>
                    <li>
                      <strong>Estudiantes Egresados ({resumenCierre?.total_egresados ?? 0}):</strong> Conservarán el estado <em>"Egresado"</em> porque finalizaron sus estudios; no pasan a Pendiente de Matrícula.
                    </li>
                    <li>
                      <strong>Historial Académico:</strong> Las calificaciones, asistencias y materias de este ciclo quedan selladas y consolidadas de forma permanente.
                    </li>
                  </ul>
                </div>

                {/* Opciones de cierre */}
                <div className="space-y-2 pt-2 border-t border-slate-100">
                  <label className="flex items-center gap-2.5 text-xs font-semibold text-slate-800 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={cerrarReiniciarEstados}
                      onChange={(e) => setCerrarReiniciarEstados(e.target.checked)}
                      className="rounded border-slate-300 text-[#dc661f] focus:ring-[#dc661f]"
                    />
                    <span>Reiniciar estudiantes activos a <strong>Pendiente de Matrícula</strong></span>
                  </label>
                  <label className="flex items-center gap-2.5 text-xs font-semibold text-slate-800 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={cerrarDesactivar}
                      onChange={(e) => setCerrarDesactivar(e.target.checked)}
                      className="rounded border-slate-300 text-[#dc661f] focus:ring-[#dc661f]"
                    />
                    <span>Marcar este período como <strong>Concluido / Inactivo</strong></span>
                  </label>
                </div>

                {errorCierre && (
                  <p className="rounded-xl bg-red-50 p-3 text-xs font-semibold text-red-700 border border-red-200">
                    {errorCierre}
                  </p>
                )}

                {mensajeExitoCierre && (
                  <p className="rounded-xl bg-emerald-50 p-3 text-xs font-semibold text-emerald-800 border border-emerald-200 flex items-center gap-2">
                    <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
                    {mensajeExitoCierre}
                  </p>
                )}

                <div className="flex flex-wrap items-center justify-between gap-2.5 pt-3 border-t border-slate-100">
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => void handleDescargarPdfCierre()}
                      disabled={descargandoPdfCierre}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-blue-200 bg-blue-50 px-3.5 py-2 text-xs font-bold text-blue-700 hover:bg-blue-100 transition disabled:opacity-50 cursor-pointer"
                    >
                      {descargandoPdfCierre ? (
                        <>
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          Generando PDF...
                        </>
                      ) : (
                        <>
                          <Download className="h-3.5 w-3.5" />
                          PDF Cierre
                        </>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleDescargarPdfRendimiento()}
                      disabled={descargandoPdfRendimiento}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-orange-200 bg-orange-50 px-3.5 py-2 text-xs font-bold text-[#b84f15] hover:bg-orange-100 transition disabled:opacity-50 cursor-pointer"
                    >
                      {descargandoPdfRendimiento ? (
                        <>
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          Generando PDF...
                        </>
                      ) : (
                        <>
                          <BarChart3 className="h-3.5 w-3.5" />
                          PDF Rendimiento
                        </>
                      )}
                    </button>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setModalCerrarPeriodo(null)}
                      disabled={ejecutandoCierre}
                      className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-bold text-slate-600 hover:bg-slate-50 disabled:opacity-50 transition cursor-pointer"
                    >
                      Cancelar
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleConfirmarCierrePeriodo()}
                      disabled={ejecutandoCierre || Boolean(mensajeExitoCierre)}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-5 py-2 text-xs font-bold text-white shadow-sm hover:bg-emerald-700 disabled:opacity-50 transition cursor-pointer"
                    >
                      {ejecutandoCierre ? (
                        <>
                          <Loader2 className="h-4 w-4 animate-spin" />
                          Finalizando ciclo...
                        </>
                      ) : (
                        <>
                          <CheckCircle2 className="h-4 w-4" />
                          Confirmar Cierre de Ciclo
                        </>
                      )}
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
