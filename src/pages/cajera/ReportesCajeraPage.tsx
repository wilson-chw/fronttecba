import { useState, useEffect, useMemo } from "react";
import {
  Calendar,
  FileBarChart,
  Lock,
  AlertCircle,
  TrendingUp,
  DollarSign,
  Users,
  AlertTriangle,
  Clock,
  ArrowUpRight,
  ArrowDownRight,
  Search,
  Download,
  RefreshCw,
  Info,
  Check,
} from "lucide-react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Legend,
} from "recharts";
import { PageHeader } from "../../components/PageHeader";
import { ComparativaCajera } from "../../components/ComparativaCajera";
import {
  fetchPeriodosParaCierre,
  fetchReporteCierreGestion,
  ejecutarCierreGestion,
  exportarInformeConsolidadoCierrePdf,
  exportarInformeEjecutivoCierrePdf,
  exportarPadronEstudiantesPdf,
  fetchCarrerasLista,
  fetchNivelesAcademicos,
  fetchEstudiantesCatalogoTurnos,
  fetchGrupos,
  PeriodoCierreInfo,
  ReporteCierreGestionData,
} from "../../api/client";
import type { Carrera, CatalogoItem } from "../../types/api";

const COLORS_PIE = ["#10b981", "#ef4444", "#f59e0b", "#6366f1"];

function normalizarTexto(texto: string): string {
  return texto
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

function consolidarReportesGestion(list: ReporteCierreGestionData[]): ReporteCierreGestionData {
  if (list.length === 1) return list[0];

  let totalIngresos = 0;
  let totalProyectado = 0;
  let totalDeuda = 0;
  let evaluados = 0;
  let concluidos = 0;
  let conDeuda = 0;
  let abandono = 0;
  let congelados = 0;
  let licencias = 0;

  const carrerasMap = new Map<
    number,
    ReporteCierreGestionData["resumen_carreras"][number]
  >();
  const turnosMap = new Map<
    string,
    ReporteCierreGestionData["resumen_turnos"][number]
  >();
  const gruposMap = new Map<
    string,
    ReporteCierreGestionData["resumen_grupos"][number]
  >();
  const deudoresAll: ReporteCierreGestionData["deudores_snapshot"] = [];
  const filtrosCarreras = new Map<number, string>();
  const filtrosNiveles = new Map<number, string>();
  const filtrosTurnos = new Map<number, string>();
  const filtrosGrupos = new Map<number, string>();

  for (const rep of list) {
    const rg = rep.resumen_general;
    totalIngresos += Number(rg.total_ingresos_recaudados || 0);
    totalProyectado += Number(rg.total_proyectado || 0);
    totalDeuda += Number(rg.total_deuda_pendiente || 0);
    evaluados += Number(
      rg.total_estudiantes_evaluados ??
        (Number(rg.total_estudiantes_concluidos || 0) +
          Number(rg.total_estudiantes_con_deuda || 0) +
          Number(rg.total_estudiantes_abandono || 0) +
          Number(rg.total_estudiantes_congelados || 0) +
          Number(rg.total_estudiantes_licencia || 0))
    );
    concluidos += Number(rg.total_estudiantes_concluidos || 0);
    conDeuda += Number(rg.total_estudiantes_con_deuda || 0);
    abandono += Number(rg.total_estudiantes_abandono || 0);
    congelados += Number(rg.total_estudiantes_congelados || 0);
    licencias += Number(rg.total_estudiantes_licencia || 0);

    for (const c of rep.resumen_carreras || []) {
      const prev = carrerasMap.get(c.carrera_id);
      if (!prev) {
        carrerasMap.set(c.carrera_id, { ...c });
      } else {
        prev.total_estudiantes += c.total_estudiantes;
        prev.total_recaudado += c.total_recaudado;
        prev.total_proyectado += c.total_proyectado;
        prev.total_deuda += c.total_deuda;
        prev.al_dia_count += c.al_dia_count;
        prev.deudores_count += c.deudores_count;
        prev.abandono_count = Number(prev.abandono_count || 0) + Number(c.abandono_count || 0);
        prev.congelado_count = Number(prev.congelado_count || 0) + Number(c.congelado_count || 0);
        prev.licencia_count = Number(prev.licencia_count || 0) + Number(c.licencia_count || 0);
      }
    }

    for (const t of rep.resumen_turnos || []) {
      const prev = turnosMap.get(t.turno_nombre);
      if (!prev) {
        turnosMap.set(t.turno_nombre, { ...t });
      } else {
        prev.total_estudiantes += t.total_estudiantes;
        prev.total_recaudado += t.total_recaudado;
        prev.total_proyectado += t.total_proyectado;
        prev.total_deuda += t.total_deuda;
      }
    }

    for (const g of rep.resumen_grupos || []) {
      const prev = gruposMap.get(g.grupo_codigo);
      if (!prev) {
        gruposMap.set(g.grupo_codigo, { ...g });
      } else {
        prev.total_estudiantes += g.total_estudiantes;
        prev.total_recaudado += g.total_recaudado;
        prev.total_deuda += g.total_deuda;
      }
    }

    if (rep.deudores_snapshot) {
      deudoresAll.push(...rep.deudores_snapshot);
    }

    for (const f of rep.filtros_disponibles?.carreras || []) filtrosCarreras.set(f.id, f.nombre);
    for (const f of rep.filtros_disponibles?.niveles || []) filtrosNiveles.set(f.id, f.nombre);
    for (const f of rep.filtros_disponibles?.turnos || []) filtrosTurnos.set(f.id, f.nombre);
    for (const f of rep.filtros_disponibles?.grupos || []) filtrosGrupos.set(f.id, f.nombre);
  }

  const resumenCarreras = Array.from(carrerasMap.values())
    .map((c) => ({
      ...c,
      total_recaudado: Number(c.total_recaudado.toFixed(2)),
      total_proyectado: Number(c.total_proyectado.toFixed(2)),
      total_deuda: Number(c.total_deuda.toFixed(2)),
      porcentaje_cobranza:
        c.total_proyectado > 0
          ? Number(((c.total_recaudado / c.total_proyectado) * 100).toFixed(2))
          : 0,
    }))
    .sort((a, b) => b.total_recaudado - a.total_recaudado);

  const resumenTurnos = Array.from(turnosMap.values())
    .map((t) => ({
      ...t,
      total_recaudado: Number(t.total_recaudado.toFixed(2)),
      total_proyectado: Number(t.total_proyectado.toFixed(2)),
      total_deuda: Number(t.total_deuda.toFixed(2)),
      porcentaje_cobranza:
        t.total_proyectado > 0
          ? Number(((t.total_recaudado / t.total_proyectado) * 100).toFixed(2))
          : 0,
    }))
    .sort((a, b) => b.total_recaudado - a.total_recaudado);

  const resumenGrupos = Array.from(gruposMap.values())
    .map((g) => ({
      ...g,
      total_recaudado: Number(g.total_recaudado.toFixed(2)),
      total_deuda: Number(g.total_deuda.toFixed(2)),
    }))
    .sort((a, b) => b.total_recaudado - a.total_recaudado);

  const pctGlobal =
    totalProyectado > 0
      ? Number(((totalIngresos / totalProyectado) * 100).toFixed(2))
      : 0;

  return {
    periodo: {
      id: 0,
      nombre: `Consolidado (${list.length} períodos): ${list.map((r) => r.periodo.nombre).join(" + ")}`,
      codigo: list.map((r) => r.periodo.codigo).join(", "),
      activo: list.some((r) => r.periodo.activo),
      actual: list.some((r) => r.periodo.actual),
      academico_cerrado: list.every((r) => r.periodo.academico_cerrado),
    },
    es_historico_fijo: list.every((r) => r.es_historico_fijo),
    cierre_info: null,
    resumen_general: {
      total_ingresos_recaudados: Number(totalIngresos.toFixed(2)),
      total_proyectado: Number(totalProyectado.toFixed(2)),
      total_deuda_pendiente: Number(totalDeuda.toFixed(2)),
      porcentaje_cobranza: pctGlobal,
      total_estudiantes_evaluados: evaluados,
      total_estudiantes_concluidos: concluidos,
      total_estudiantes_con_deuda: conDeuda,
      total_estudiantes_abandono: abandono,
      total_estudiantes_congelados: congelados,
      total_estudiantes_licencia: licencias,
      carrera_mayor_ingreso: resumenCarreras[0]?.carrera_nombre || "Ninguna",
      carrera_menor_ingreso: resumenCarreras[resumenCarreras.length - 1]?.carrera_nombre || "Ninguna",
    },
    resumen_carreras: resumenCarreras,
    resumen_turnos: resumenTurnos,
    resumen_grupos: resumenGrupos,
    deudores_snapshot: deudoresAll.sort((a, b) => b.saldo - a.saldo),
    filtros_disponibles: {
      carreras: Array.from(filtrosCarreras.entries()).map(([id, nombre]) => ({ id, nombre })),
      niveles: Array.from(filtrosNiveles.entries()).map(([id, nombre]) => ({ id, nombre })),
      turnos: Array.from(filtrosTurnos.entries()).map(([id, nombre]) => ({ id, nombre })),
      grupos: Array.from(filtrosGrupos.entries()).map(([id, nombre]) => ({ id, nombre })),
    },
  };
}

function nombreArchivoPdf(tipo: string, periodo: PeriodoCierreInfo, index: number): string {
  const identificador = (periodo.codigo || periodo.nombre || String(periodo.periodo_id))
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-zA-Z0-9_-]+/g, "_")
    .replace(/^_+|_+$/g, "");
  return `${String(index + 1).padStart(2, "0")}_${tipo}_${identificador}_${periodo.periodo_id}.pdf`;
}

function descargarPdf(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

export function ReportesCajeraPage() {
  const [vistaPrincipal, setVistaPrincipal] = useState<"gestion" | "comparativa">("gestion");
  const [periodos, setPeriodos] = useState<PeriodoCierreInfo[]>([]);
  const [periodosSeleccionados, setPeriodosSeleccionados] = useState<number[]>([]);
  const [reporte, setReporte] = useState<ReporteCierreGestionData | null>(null);
  const [reportesIndividuales, setReportesIndividuales] = useState<Record<number, ReporteCierreGestionData>>({});
  const [cargandoPeriodos, setCargandoPeriodos] = useState(true);
  const [cargandoReporte, setCargandoReporte] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Modal de cierre
  const [modalCierreAbierto, setModalCierreAbierto] = useState(false);
  const [observacionCierre, setObservacionCierre] = useState("");
  const [ejecutandoCierre, setEjecutandoCierre] = useState(false);

  // PDF exports
  const [exportandoInforme, setExportandoInforme] = useState(false);
  const [openPeriodosDropdown, setOpenPeriodosDropdown] = useState(false);
  const [exportandoPadron, setExportandoPadron] = useState(false);
  // Filtros de tabla deudores
  const [tabActiva, setTabActiva] = useState<"deudores" | "carreras" | "turnos">("deudores");
  const [busquedaDeudor, setBusquedaDeudor] = useState("");
  const [filtroCarreraId, setFiltroCarreraId] = useState<number | "">("");
  const [filtroNivelId, setFiltroNivelId] = useState<number | "">("");
  const [filtroTurnoId, setFiltroTurnoId] = useState<number | "">("");
  const [filtroGrupoId, setFiltroGrupoId] = useState<number | "">("");

  // Catálogos para los filtros (fallback cuando el reporte guardado no trae opciones).
  const [catalogoCarreras, setCatalogoCarreras] = useState<Carrera[]>([]);
  const [catalogoNiveles, setCatalogoNiveles] = useState<Array<{ id: number; nombre: string }>>([]);
  const [catalogoTurnos, setCatalogoTurnos] = useState<CatalogoItem[]>([]);
  const [catalogoGrupos, setCatalogoGrupos] = useState<CatalogoItem[]>([]);

  // Cargar lista de períodos
  const cargarPeriodos = async () => {
    try {
      setCargandoPeriodos(true);
      setError(null);
      const data = await fetchPeriodosParaCierre();
      setPeriodos(data);
      if (data.length > 0) {
        // Seleccionar por defecto el que requiera cierre o el primero
        const requiere = data.find((p) => p.requiere_cierre_caja);
        const inicial = requiere ? requiere.periodo_id : data[0].periodo_id;
        setPeriodosSeleccionados((prev) => (prev.length > 0 ? prev : [inicial]));
      }
    } catch (err: any) {
      console.error("Error al cargar períodos para cierre:", err);
      setError("No se pudo cargar la lista de períodos académicos.");
    } finally {
      setCargandoPeriodos(false);
    }
  };

  useEffect(() => {
    cargarPeriodos();
  }, []);

  // Catálogos para los filtros de la nómina (carrera, año/semestre, turno y grupo).
  useEffect(() => {
    void (async () => {
      try {
        const [carrerasData, nivelesData, turnosData, gruposData] = await Promise.all([
          fetchCarrerasLista(),
          fetchNivelesAcademicos(),
          fetchEstudiantesCatalogoTurnos(),
          fetchGrupos(),
        ]);
        setCatalogoCarreras(carrerasData);
        setCatalogoNiveles(
          (nivelesData as Array<{ id: number; nombre: string }>).map((n) => ({ id: n.id, nombre: n.nombre })),
        );
        setCatalogoTurnos(turnosData);
        setCatalogoGrupos(gruposData);
      } catch (err) {
        console.error("Error al cargar catálogos de filtros:", err);
      }
    })();
  }, []);

  // Cargar reporte consolidado para los períodos seleccionados
  const cargarReporte = async (ids: number[]) => {
    if (ids.length === 0) {
      setReporte(null);
      setReportesIndividuales({});
      return;
    }
    try {
      setCargandoReporte(true);
      setError(null);
      const resultados = await Promise.all(ids.map((id) => fetchReporteCierreGestion(id)));
      setReportesIndividuales(
        Object.fromEntries(ids.map((id, index) => [id, resultados[index]]))
      );
      setReporte(consolidarReportesGestion(resultados));
    } catch (err: any) {
      console.error("Error al cargar reporte de cierre:", err);
      setReportesIndividuales({});
      setError("No se pudo cargar el reporte de los períodos seleccionados.");
    } finally {
      setCargandoReporte(false);
    }
  };

  useEffect(() => {
    cargarReporte(periodosSeleccionados);
  }, [periodosSeleccionados]);

  const togglePeriodoCheck = (id: number) => {
    setPeriodosSeleccionados((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const periodosSeleccionadosOrdenados = useMemo(
    () => periodos.filter((periodo) => periodosSeleccionados.includes(periodo.periodo_id)),
    [periodos, periodosSeleccionados]
  );
  const periodosSeleccionadosParaCierre = useMemo(
    () => periodosSeleccionadosOrdenados.filter((periodo) => !periodo.cierre_financiero),
    [periodosSeleccionadosOrdenados]
  );
  const resumenPeriodosParaCierre = useMemo(
    () =>
      periodosSeleccionadosParaCierre.reduce(
        (totales, periodo) => {
          const resumenPeriodo = reportesIndividuales[periodo.periodo_id]?.resumen_general;
          totales.ingresos += Number(resumenPeriodo?.total_ingresos_recaudados || 0);
          totales.deuda += Number(resumenPeriodo?.total_deuda_pendiente || 0);
          totales.deudores += Number(resumenPeriodo?.total_estudiantes_con_deuda || 0);
          return totales;
        },
        { ingresos: 0, deuda: 0, deudores: 0 }
      ),
    [periodosSeleccionadosParaCierre, reportesIndividuales]
  );
  const reportesParaCierreListos =
    !cargandoReporte &&
    periodosSeleccionadosParaCierre.every((periodo) => Boolean(reportesIndividuales[periodo.periodo_id]));

  // Períodos que requieren cierre de caja
  const periodosPendientesCierre = useMemo(() => {
    return periodos.filter((p) => p.requiere_cierre_caja);
  }, [periodos]);

  // Manejar ejecución del cierre irreversible
  const handleConfirmarCierre = async () => {
    if (periodosSeleccionadosParaCierre.length === 0) return;
    try {
      setEjecutandoCierre(true);
      setError(null);
      let cierresCompletados = 0;
      const fallos: string[] = [];

      for (const periodo of periodosSeleccionadosParaCierre) {
        try {
          await ejecutarCierreGestion(periodo.periodo_id, observacionCierre.trim() || undefined);
          cierresCompletados += 1;
        } catch (err: any) {
          const detalle = err?.response?.data?.detail || "Error al cerrar la gestión.";
          fallos.push(`${periodo.nombre}: ${detalle}`);
        }
      }

      setModalCierreAbierto(false);
      setObservacionCierre("");
      await cargarPeriodos();
      await cargarReporte(periodosSeleccionados);

      if (fallos.length > 0) {
        setError(
          `${cierresCompletados} de ${periodosSeleccionadosParaCierre.length} períodos cerrados. ${fallos.join(" ")}`
        );
      } else {
        setError(null);
      }
    } catch (err: any) {
      console.error("Error al ejecutar cierre:", err);
      setError(err?.response?.data?.detail || "Ocurrió un error al ejecutar el cierre de gestión.");
    } finally {
      setEjecutandoCierre(false);
    }
  };

  // Opciones de filtros: las del reporte (acotadas al período) o los catálogos generales.
  const filtrosDisponibles = useMemo(() => {
    const rep = reporte?.filtros_disponibles;
    return {
      carreras: rep?.carreras?.length
        ? rep.carreras
        : catalogoCarreras.map((c) => ({ id: c.id, nombre: c.nombre })),
      niveles: rep?.niveles?.length ? rep.niveles : catalogoNiveles,
      turnos: rep?.turnos?.length
        ? rep.turnos
        : catalogoTurnos.map((t) => ({ id: t.id, nombre: t.nombre })),
      grupos: rep?.grupos?.length
        ? rep.grupos
        : catalogoGrupos.map((g) => ({ id: g.id, nombre: g.nombre })),
    };
  }, [reporte, catalogoCarreras, catalogoNiveles, catalogoTurnos, catalogoGrupos]);

  // Años o semestres según la modalidad de la carrera seleccionada.
  const nivelesFiltrados = useMemo(() => {
    const base = filtrosDisponibles.niveles;
    if (filtroCarreraId === "") return base;

    const carrera = catalogoCarreras.find((c) => c.id === filtroCarreraId);
    const modalidad = normalizarTexto(carrera?.modalidad_nombre || "");
    if (!modalidad) return base;

    const coincide = (nombre: string) => {
      const n = normalizarTexto(nombre);
      if (modalidad.includes("anual")) return n.includes("ano");
      if (modalidad.includes("semestral")) return n.includes("semestre");
      if (modalidad.includes("modular")) return n.includes("modulo");
      return true;
    };

    const delPeriodo = base.filter((n) => coincide(n.nombre));
    if (delPeriodo.length > 0) return delPeriodo;

    const delCatalogo = catalogoNiveles.filter((n) => coincide(n.nombre));
    return delCatalogo.length > 0 ? delCatalogo : base;
  }, [filtrosDisponibles.niveles, filtroCarreraId, catalogoCarreras, catalogoNiveles]);

  const etiquetaNivelTodos = useMemo(() => {
    const carrera = filtroCarreraId !== ""
      ? catalogoCarreras.find((c) => c.id === filtroCarreraId)
      : null;
    const modalidad = normalizarTexto(carrera?.modalidad_nombre || "");
    if (modalidad.includes("anual")) return "Todos los años";
    if (modalidad.includes("semestral")) return "Todos los semestres";
    if (modalidad.includes("modular")) return "Todos los módulos";
    return "Todos los años / semestres";
  }, [filtroCarreraId, catalogoCarreras]);

  // Filtrado de lista de deudores
  const deudoresFiltrados = useMemo(() => {
    if (!reporte) return [];
    return reporte.deudores_snapshot.filter((d) => {
      const matchBusqueda =
        !busquedaDeudor.trim() ||
        d.nombre_completo.toLowerCase().includes(busquedaDeudor.toLowerCase()) ||
        d.cedula_identidad.toLowerCase().includes(busquedaDeudor.toLowerCase()) ||
        d.codigo_estudiante.toLowerCase().includes(busquedaDeudor.toLowerCase());

      const matchCarrera = filtroCarreraId === "" || d.carrera_id === filtroCarreraId;
      const matchNivel = filtroNivelId === "" || (d.nivel_id ?? 0) === filtroNivelId;
      const matchTurno = filtroTurnoId === "" || (d.turno_id ?? 0) === filtroTurnoId;
      const matchGrupo = filtroGrupoId === "" || (d.grupo_id ?? 0) === filtroGrupoId;

      return matchBusqueda && matchCarrera && matchNivel && matchTurno && matchGrupo;
    });
  }, [reporte, busquedaDeudor, filtroCarreraId, filtroNivelId, filtroTurnoId, filtroGrupoId]);

  // Datos para gráficos
  const chartCarreras = useMemo(() => {
    if (!reporte) return [];
    return reporte.resumen_carreras.slice(0, 8).map((c) => ({
      name: c.carrera_nombre.length > 18 ? c.carrera_nombre.slice(0, 18) + "…" : c.carrera_nombre,
      Recaudado: c.total_recaudado,
      Deuda: c.total_deuda,
    }));
  }, [reporte]);

  const chartEstadoEstudiantes = useMemo(() => {
    if (!reporte) return [];
    const rg = reporte.resumen_general;
    return [
      { name: "Al Día / Concluidos", value: rg.total_estudiantes_concluidos },
      { name: "Con Deuda", value: rg.total_estudiantes_con_deuda },
      { name: "Abandono", value: rg.total_estudiantes_abandono },
      { name: "Congelados", value: rg.total_estudiantes_congelados },
      { name: "Licencia Temporal", value: rg.total_estudiantes_licencia || 0 },
    ].filter((item) => item.value > 0);
  }, [reporte]);

  const handleExportarInforme = async () => {
    if (periodosSeleccionadosOrdenados.length === 0) return;
    let periodoEnProceso = periodosSeleccionadosOrdenados[0];
    try {
      setExportandoInforme(true);
      if (periodosSeleccionadosOrdenados.length > 1) {
        const blob = await exportarInformeConsolidadoCierrePdf(
          periodosSeleccionadosOrdenados.map((p) => p.periodo_id)
        );
        descargarPdf(blob, "informe_consolidado_gestiones.pdf");
      } else {
        const periodo = periodosSeleccionadosOrdenados[0];
        periodoEnProceso = periodo;
        const blob = await exportarInformeEjecutivoCierrePdf(periodo.periodo_id);
        descargarPdf(blob, nombreArchivoPdf("informe_ejecutivo", periodo, 0));
      }
    } catch (err: any) {
      console.error("Error al exportar informe ejecutivo:", err);
      setError(
        `No se pudo generar el Informe Ejecutivo PDF de ${periodoEnProceso.nombre}. Los archivos anteriores de la lista sí pudieron descargarse.`
      );
    } finally {
      setExportandoInforme(false);
    }
  };

  const handleExportarPadron = async () => {
    if (periodosSeleccionadosOrdenados.length === 0) return;
    try {
      setExportandoPadron(true);
      const blob = await exportarPadronEstudiantesPdf({
        periodoIds: periodosSeleccionadosOrdenados.map((p) => p.periodo_id),
        carreraId: filtroCarreraId,
        nivelId: filtroNivelId,
        turnoId: filtroTurnoId,
        grupoId: filtroGrupoId,
      });
      const fecha = new Date().toISOString().slice(0, 10);
      descargarPdf(blob, `padron_estudiantes_${fecha}.pdf`);
    } catch (err: any) {
      console.error("Error al exportar padrón de estudiantes:", err);
      setError("No se pudo generar el Padrón de Estudiantes PDF con los filtros seleccionados.");
    } finally {
      setExportandoPadron(false);
    }
  };

  return (
    <section className="space-y-6 pb-12">
      <PageHeader
        eyebrow="Contabilidad & Auditoría de Cajas"
        title="Finalización de Gestión"
        description="Consolidación integral de ingresos, control de morosidad institucional y cierre financiero definitivo de períodos académicos."
      />

      {/* PESTAÑAS PRINCIPALES: Finalización de Gestión | Comparativa */}
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setVistaPrincipal("gestion")}
          className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold transition ${
            vistaPrincipal === "gestion"
              ? "bg-[#dc661f] text-white shadow-sm"
              : "bg-slate-100 text-slate-600 hover:bg-slate-200"
          }`}
        >
          <FileBarChart className="h-4 w-4" />
          Finalización de Gestión
        </button>
        <button
          type="button"
          onClick={() => setVistaPrincipal("comparativa")}
          className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold transition ${
            vistaPrincipal === "comparativa"
              ? "bg-[#dc661f] text-white shadow-sm"
              : "bg-slate-100 text-slate-600 hover:bg-slate-200"
          }`}
        >
          <TrendingUp className="h-4 w-4" />
          Comparativa
        </button>
      </div>

      {vistaPrincipal === "comparativa" ? (
        <ComparativaCajera periodos={periodos} />
      ) : (
        <>

      {error && (
        <div className="flex items-center gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          <AlertCircle className="h-5 w-5 shrink-0 text-red-500" />
          <span>{error}</span>
        </div>
      )}

      {/* BANNER INSTITUCIONAL DE NOTIFICACIÓN DE CIERRE ACADÉMICO */}
      {periodosPendientesCierre.length > 0 && (
        <div className="relative overflow-hidden rounded-2xl border border-amber-300 bg-gradient-to-r from-amber-50 via-orange-50 to-amber-100 p-5 shadow-sm">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-4">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-amber-500 text-white shadow-md shadow-amber-500/30">
                <AlertTriangle className="h-6 w-6 animate-pulse" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <span className="rounded-md bg-amber-200 px-2 py-0.5 text-xs font-bold uppercase tracking-wider text-amber-900">
                    Notificación de Cierre
                  </span>
                  <span className="text-xs font-medium text-amber-700">
                    {periodosPendientesCierre.length} {periodosPendientesCierre.length === 1 ? "período requiere" : "períodos requieren"} acción
                  </span>
                </div>
                <h3 className="mt-1 text-base font-bold text-slate-900">
                  Gestión Académica Concluida — Pendiente Cierre Financiero de Cajas
                </h3>
                <p className="mt-1 text-xs text-slate-700 sm:text-sm">
                  La Dirección Académica ha finalizado formalmente el período{" "}
                  <strong>{periodosPendientesCierre[0].nombre}</strong>. Como Administración de Cajas, debe revisar los
                  balances contables y ejecutar el Cierre Definitivo de Gestión de Pagos para consolidar e inmovilizar las cifras.
                </p>
              </div>
            </div>
            <button
              onClick={() => {
                setPeriodosSeleccionados([periodosPendientesCierre[0].periodo_id]);
              }}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-orange-600 to-amber-600 px-4 py-2.5 text-xs font-bold text-white shadow-md shadow-orange-500/25 transition hover:brightness-110 active:scale-95"
            >
              <Clock className="h-4 w-4" />
              Revisar Período {periodosPendientesCierre[0].codigo}
            </button>
          </div>
        </div>
      )}

      {/* SELECTOR DE PERÍODOS CON CHECK */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h4 className="text-sm font-bold uppercase tracking-wider text-slate-700">
              Períodos Académicos ({periodosSeleccionados.length} de {periodos.length} seleccionados)
            </h4>
            <p className="text-xs text-slate-500">
              Selecciona uno o más períodos en el desplegable para consolidar la recaudación, saldos y reportes.
            </p>
          </div>
          <div className="flex items-center gap-2 self-start">
            <div className="relative">
              <button
                type="button"
                onClick={() => setOpenPeriodosDropdown((v) => !v)}
                className="inline-flex items-center gap-2 rounded-xl border border-teal-500/40 bg-white px-4 py-2 text-xs font-bold text-slate-800 shadow-sm hover:bg-slate-50"
              >
                <Calendar className="h-4 w-4 text-teal-600" />
                {periodosSeleccionados.length === 0
                  ? `Seleccionar períodos (${periodos.length})`
                  : `${periodosSeleccionados.length} período(s) seleccionado(s)`}
              </button>
              {openPeriodosDropdown && (
                <div className="absolute right-0 z-30 mt-2 w-72 rounded-2xl border border-slate-200 bg-white p-3 shadow-xl">
                  <div className="mb-2 flex items-center justify-between border-b border-slate-100 pb-2 text-xs">
                    <button
                      type="button"
                      onClick={() => setPeriodosSeleccionados(periodos.map((p) => p.periodo_id))}
                      className="font-bold text-teal-700 hover:underline"
                    >
                      Seleccionar todos
                    </button>
                    <button
                      type="button"
                      onClick={() => setPeriodosSeleccionados([])}
                      className="font-semibold text-slate-500 hover:text-slate-800"
                    >
                      Limpiar
                    </button>
                  </div>
                  <div className="max-h-64 space-y-1.5 overflow-y-auto">
                    {cargandoPeriodos ? (
                      <div className="py-2 text-xs text-slate-400">Cargando períodos...</div>
                    ) : (
                      periodos.map((p) => {
                        const esSeleccionado = periodosSeleccionados.includes(p.periodo_id);
                        return (
                          <label
                            key={p.periodo_id}
                            className="flex cursor-pointer items-start gap-2.5 rounded-xl px-2 py-1.5 hover:bg-slate-50"
                          >
                            <input
                              type="checkbox"
                              checked={esSeleccionado}
                              onChange={() => togglePeriodoCheck(p.periodo_id)}
                              className="mt-0.5 h-4 w-4 rounded border-slate-300 text-teal-600 focus:ring-teal-500"
                            />
                            <div className="min-w-0">
                              <p className="text-xs font-bold text-slate-800">{p.nombre}</p>
                              <p className="text-[10px] text-slate-400">{p.codigo}</p>
                            </div>
                          </label>
                        );
                      })
                    )}
                  </div>
                </div>
              )}
            </div>
            <button
              onClick={() => {
                cargarPeriodos();
                if (periodosSeleccionados.length > 0) cargarReporte(periodosSeleccionados);
              }}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-600 transition hover:bg-slate-50"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${cargandoPeriodos || cargandoReporte ? "animate-spin" : ""}`} />
              Actualizar
            </button>
          </div>
        </div>
      </div>

      {/* CONTENIDO DEL REPORTE DEL PERÍODO */}
      {cargandoReporte ? (
        <div className="flex h-64 items-center justify-center rounded-2xl border border-slate-200 bg-white">
          <div className="flex flex-col items-center gap-2 text-slate-400">
            <RefreshCw className="h-6 w-6 animate-spin text-orange-500" />
            <span className="text-xs">Consolidando métricas de gestión...</span>
          </div>
        </div>
      ) : !reporte ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-12 text-center text-slate-400">
          Seleccione un período académico para ver su consolidación de pagos.
        </div>
      ) : (
        <>
          {/* HEADER DE ESTADO DE CIERRE */}
          <div className="flex flex-col gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:flex-row sm:items-center sm:justify-between">
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="text-lg font-bold text-slate-900">{reporte.periodo.nombre}</h3>
                {periodosSeleccionados.length > 1 ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-blue-100 px-2.5 py-0.5 text-xs font-bold text-blue-800">
                    <Check className="h-3.5 w-3.5" /> Suma Consolidada ({periodosSeleccionados.length} períodos)
                  </span>
                ) : reporte.es_historico_fijo ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-purple-100 px-2.5 py-0.5 text-xs font-bold text-purple-800">
                    <Lock className="h-3.5 w-3.5" /> Cierre Financiero Consolidado
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-bold text-emerald-800">
                    <TrendingUp className="h-3.5 w-3.5" /> Monitoreo en Vivo
                  </span>
                )}
              </div>
              <p className="mt-1 text-xs text-slate-500">
                {periodosSeleccionados.length > 1 ? (
                  "Mostrando la suma consolidada de los períodos marcados. El Informe Ejecutivo y el Padrón de Estudiantes se exportan en un solo PDF consolidado y el cierre procesa cada período abierto."
                ) : reporte.es_historico_fijo ? (
                  <>
                    Cerrado por <strong>{reporte.cierre_info?.cerrado_por_nombre}</strong> el{" "}
                    {reporte.cierre_info?.fecha_cierre
                      ? new Date(reporte.cierre_info.fecha_cierre).toLocaleString()
                      : "Fecha registrada"}
                    {reporte.cierre_info?.observacion && ` — "${reporte.cierre_info.observacion}"`}
                  </>
                ) : (
                  "Las cifras mostradas se calculan en vivo a partir de los pagos y cuotas registradas a la fecha."
                )}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {/* PDF Nº 1 — Informe Ejecutivo */}
              <button
                onClick={handleExportarInforme}
                disabled={exportandoInforme || periodosSeleccionados.length === 0}
                title={periodosSeleccionados.length === 0 ? "Seleccione uno o más períodos para exportar" : undefined}
                className="inline-flex items-center gap-2 rounded-xl border border-blue-200 bg-blue-50 px-3.5 py-2 text-xs font-bold text-blue-700 shadow-sm transition hover:bg-blue-100 active:scale-95 disabled:opacity-50"
              >
                <FileBarChart className="h-4 w-4" />
                {exportandoInforme ? "Generando…" : "Informe Ejecutivo (PDF)"}
              </button>

              {/* PDF Nº 2 — Padrón de Estudiantes (todos los estados de cuenta) */}
              <button
                onClick={handleExportarPadron}
                disabled={exportandoPadron || periodosSeleccionados.length === 0}
                title={periodosSeleccionados.length === 0 ? "Seleccione uno o más períodos para exportar" : "Incluye los filtros de carrera, año/semestre, turno y grupo aplicados en la nómina"}
                className="inline-flex items-center gap-2 rounded-xl border border-orange-200 bg-orange-50 px-3.5 py-2 text-xs font-bold text-orange-700 shadow-sm transition hover:bg-orange-100 active:scale-95 disabled:opacity-50"
              >
                <Download className="h-4 w-4" />
                {exportandoPadron ? "Generando…" : "Padrón Estudiantes (PDF)"}
              </button>

              {periodosSeleccionadosParaCierre.length > 0 && (
                <button
                  onClick={() => setModalCierreAbierto(true)}
                  disabled={!reportesParaCierreListos}
                  title={!reportesParaCierreListos ? "Espere a que carguen los totales de cada período" : undefined}
                  className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-red-600 via-orange-600 to-orange-700 px-4 py-2 text-xs font-bold text-white shadow-md shadow-orange-500/25 transition hover:brightness-110 active:scale-95 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <Lock className="h-4 w-4" />
                  Finalizar y Cerrar Gestión
                </button>
              )}
            </div>
          </div>

          {periodosSeleccionadosOrdenados.length > 1 && (
            <div className="rounded-xl border border-blue-100 bg-blue-50/60 px-4 py-3">
              <p className="text-xs font-semibold text-blue-900">
                El Informe Ejecutivo y el Padrón de Estudiantes se generan en un solo PDF consolidado con los períodos marcados. El cierre se ejecuta por separado en cada período abierto.
              </p>
              <ol className="mt-2 grid gap-1.5 sm:grid-cols-2">
                {periodosSeleccionadosOrdenados.map((periodo, index) => {
                  const resumenPeriodo = reportesIndividuales[periodo.periodo_id]?.resumen_general;
                  return (
                    <li key={periodo.periodo_id} className="flex items-center justify-between gap-3 rounded-lg bg-white/80 px-3 py-2 text-xs">
                      <span className="font-semibold text-slate-700">
                        {String(index + 1).padStart(2, "0")}. {periodo.nombre} ({periodo.codigo})
                      </span>
                      <span className="shrink-0 text-right text-slate-600">
                        {resumenPeriodo ? (
                          <>
                            Recaudado: Bs. {Number(resumenPeriodo.total_ingresos_recaudados || 0).toLocaleString("es-BO", { minimumFractionDigits: 2 })}
                            {" · "}Deuda: Bs. {Number(resumenPeriodo.total_deuda_pendiente || 0).toLocaleString("es-BO", { minimumFractionDigits: 2 })}
                          </>
                        ) : "Cargando totales…"}
                      </span>
                    </li>
                  );
                })}
              </ol>
            </div>
          )}

          {/* TARJETAS DE INDICADORES CLAVE (KPIs) */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {/* Total Recaudado */}
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-500">Total Recaudado</span>
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
                  <DollarSign className="h-5 w-5" />
                </div>
              </div>
              <div className="mt-3">
                <span className="text-2xl font-extrabold text-slate-900">
                  Bs. {reporte.resumen_general.total_ingresos_recaudados.toLocaleString("es-BO", { minimumFractionDigits: 2 })}
                </span>
              </div>
              <div className="mt-3 flex items-center justify-between text-xs">
                <span className="text-slate-500">Eficacia cobranza:</span>
                <span className="font-bold text-emerald-600">{reporte.resumen_general.porcentaje_cobranza}%</span>
              </div>
              <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                <div
                  className="h-full rounded-full bg-emerald-500 transition-all duration-500"
                  style={{ width: `${Math.min(reporte.resumen_general.porcentaje_cobranza, 100)}%` }}
                />
              </div>
            </div>

            {/* Total Deuda Pendiente */}
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-500">Saldo por Cobrar</span>
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-red-50 text-red-600">
                  <AlertCircle className="h-5 w-5" />
                </div>
              </div>
              <div className="mt-3">
                <span className="text-2xl font-extrabold text-red-600">
                  Bs. {reporte.resumen_general.total_deuda_pendiente.toLocaleString("es-BO", { minimumFractionDigits: 2 })}
                </span>
              </div>
              <div className="mt-3 flex items-center justify-between text-xs text-slate-500">
                <span>Proyectado total:</span>
                <span className="font-semibold text-slate-700">
                  Bs. {reporte.resumen_general.total_proyectado.toLocaleString("es-BO", { minimumFractionDigits: 2 })}
                </span>
              </div>
            </div>

            {/* Estudiantes Concluidos vs Morosos */}
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-500">Estado Estudiantes</span>
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
                  <Users className="h-5 w-5" />
                </div>
              </div>
              <div className="mt-3 flex items-baseline gap-2">
                <span className="text-2xl font-extrabold text-slate-900">
                  {reporte.resumen_general.total_estudiantes_concluidos}
                </span>
                <span className="text-xs font-medium text-emerald-600">al día (100% pago)</span>
              </div>
              <div className="mt-3 grid grid-cols-2 gap-2 border-t border-slate-100 pt-2 text-center text-xs sm:grid-cols-4">
                <div>
                  <div className="font-bold text-red-600">{reporte.resumen_general.total_estudiantes_con_deuda}</div>
                  <div className="text-[10px] text-slate-400">Con Deuda</div>
                </div>
                <div>
                  <div className="font-bold text-amber-600">{reporte.resumen_general.total_estudiantes_abandono}</div>
                  <div className="text-[10px] text-slate-400">Abandono</div>
                </div>
                <div>
                  <div className="font-bold text-indigo-600">{reporte.resumen_general.total_estudiantes_congelados}</div>
                  <div className="text-[10px] text-slate-400">Congelados</div>
                </div>
                <div>
                  <div className="font-bold text-violet-700">{reporte.resumen_general.total_estudiantes_licencia ?? 0}</div>
                  <div className="text-[10px] text-slate-400">Licencia</div>
                </div>
              </div>
            </div>

            {/* Carrera Mayor y Menor Ingreso */}
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-500">Balance Carreras</span>
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-purple-50 text-purple-600">
                  <FileBarChart className="h-5 w-5" />
                </div>
              </div>
              <div className="mt-3 space-y-2 text-xs">
                <div>
                  <div className="flex items-center gap-1 font-bold text-emerald-700">
                    <ArrowUpRight className="h-3.5 w-3.5" />
                    Mayor Ingreso:
                  </div>
                  <div className="truncate font-semibold text-slate-800" title={reporte.resumen_general.carrera_mayor_ingreso}>
                    {reporte.resumen_general.carrera_mayor_ingreso}
                  </div>
                </div>
                <div className="border-t border-slate-100 pt-1.5">
                  <div className="flex items-center gap-1 font-bold text-amber-700">
                    <ArrowDownRight className="h-3.5 w-3.5" />
                    Menor Ingreso:
                  </div>
                  <div className="truncate font-semibold text-slate-800" title={reporte.resumen_general.carrera_menor_ingreso}>
                    {reporte.resumen_general.carrera_menor_ingreso}
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* GRÁFICAS DE VISUALIZACIÓN */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
            {/* Gráfico 1: Recaudado vs Deuda por Carrera */}
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm lg:col-span-2">
              <h4 className="text-sm font-bold text-slate-800">Recaudación y Deuda por Carrera (Top 8)</h4>
              <p className="text-xs text-slate-500">Comparativa en Bolivianos (Bs.) entre montos cobrados y saldo pendiente.</p>
              <div className="mt-4 h-72 w-full">
                {chartCarreras.length > 0 ? (
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={chartCarreras} margin={{ top: 10, right: 10, left: 10, bottom: 25 }}>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                      <XAxis dataKey="name" angle={-15} textAnchor="end" tick={{ fontSize: 11, fill: "#64748b" }} />
                      <YAxis tick={{ fontSize: 11, fill: "#64748b" }} />
                      <Tooltip
                        formatter={(val: any) => [`Bs. ${Number(val).toLocaleString("es-BO")}`, undefined]}
                        contentStyle={{ borderRadius: "8px", border: "1px solid #e2e8f0" }}
                      />
                      <Legend verticalAlign="top" wrapperStyle={{ paddingBottom: 10 }} />
                      <Bar dataKey="Recaudado" fill="#059669" radius={[4, 4, 0, 0]} />
                      <Bar dataKey="Deuda" fill="#ef4444" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                ) : (
                  <div className="flex h-full items-center justify-center text-xs text-slate-400">
                    No se registran planes de pago para graficar carreras.
                  </div>
                )}
              </div>
            </div>

            {/* Gráfico 2: Distribución de Estudiantes */}
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <h4 className="text-sm font-bold text-slate-800">Distribución de Estudiantes</h4>
              <p className="text-xs text-slate-500">Total evaluados en esta gestión.</p>
              <div className="mt-4 h-72 w-full">
                {chartEstadoEstudiantes.length > 0 ? (
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={chartEstadoEstudiantes}
                        cx="50%"
                        cy="45%"
                        innerRadius={55}
                        outerRadius={80}
                        paddingAngle={3}
                        dataKey="value"
                      >
                        {chartEstadoEstudiantes.map((_, index) => (
                          <Cell key={`cell-${index}`} fill={COLORS_PIE[index % COLORS_PIE.length]} />
                        ))}
                      </Pie>
                      <Tooltip
                        formatter={(val: any) => [`${val} estudiantes`, undefined]}
                        contentStyle={{ borderRadius: "8px", border: "1px solid #e2e8f0" }}
                      />
                      <Legend verticalAlign="bottom" wrapperStyle={{ fontSize: 11 }} />
                    </PieChart>
                  </ResponsiveContainer>
                ) : (
                  <div className="flex h-full items-center justify-center text-xs text-slate-400">
                    Sin estudiantes registrados en este período.
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* PESTAÑAS DE DETALLE (DEUDORES, CARRERAS, TURNOS/GRUPOS) */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex border-b border-slate-200">
              <button
                onClick={() => setTabActiva("deudores")}
                className={`flex items-center gap-2 border-b-2 px-4 py-3 text-xs font-bold transition ${
                  tabActiva === "deudores"
                    ? "border-orange-500 text-orange-600"
                    : "border-transparent text-slate-500 hover:text-slate-700"
                }`}
              >
                <Users className="h-4 w-4" />
                Nómina de Deudores ({reporte.deudores_snapshot.length})
              </button>

              <button
                onClick={() => setTabActiva("carreras")}
                className={`flex items-center gap-2 border-b-2 px-4 py-3 text-xs font-bold transition ${
                  tabActiva === "carreras"
                    ? "border-orange-500 text-orange-600"
                    : "border-transparent text-slate-500 hover:text-slate-700"
                }`}
              >
                <FileBarChart className="h-4 w-4" />
                Rendimiento por Carreras ({reporte.resumen_carreras.length})
              </button>

              <button
                onClick={() => setTabActiva("turnos")}
                className={`flex items-center gap-2 border-b-2 px-4 py-3 text-xs font-bold transition ${
                  tabActiva === "turnos"
                    ? "border-orange-500 text-orange-600"
                    : "border-transparent text-slate-500 hover:text-slate-700"
                }`}
              >
                <Clock className="h-4 w-4" />
                Turnos y Grupos ({reporte.resumen_turnos.length} Turnos / {reporte.resumen_grupos.length} Grupos)
              </button>
            </div>

            {/* TAB: NÓMINA DE DEUDORES */}
            {tabActiva === "deudores" && (
              <div className="mt-4 space-y-4">
                <div className="space-y-3">
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div className="relative w-full max-w-sm">
                      <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                      <input
                        type="text"
                        placeholder="Buscar por nombre, CI o código..."
                        value={busquedaDeudor}
                        onChange={(e) => setBusquedaDeudor(e.target.value)}
                        className="w-full rounded-xl border border-slate-200 py-2 pl-9 pr-3 text-xs placeholder:text-slate-400 focus:border-blue-500 focus:outline-none"
                      />
                    </div>

                    <div className="flex items-center gap-3 text-xs text-slate-500">
                      <span>
                        Mostrando <strong>{deudoresFiltrados.length}</strong> de{" "}
                        <strong>{reporte.deudores_snapshot.length}</strong> deudores
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setBusquedaDeudor("");
                          setFiltroCarreraId("");
                          setFiltroNivelId("");
                          setFiltroTurnoId("");
                          setFiltroGrupoId("");
                        }}
                        className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-bold text-slate-600 hover:bg-slate-50"
                      >
                        Limpiar filtros
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleExportarPadron()}
                        disabled={exportandoPadron || periodosSeleccionados.length === 0}
                        title="Exporta en un solo PDF los estudiantes que cumplen los filtros seleccionados"
                        className="inline-flex items-center gap-1.5 rounded-lg bg-orange-600 px-3 py-1.5 text-[11px] font-bold text-white shadow-sm transition hover:bg-orange-700 disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        <Download className="h-3.5 w-3.5" />
                        {exportandoPadron ? "Generando…" : "Exportar PDF"}
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
                    <select
                      value={filtroCarreraId}
                      onChange={(e) => {
                        setFiltroCarreraId(e.target.value ? Number(e.target.value) : "");
                        setFiltroNivelId("");
                        setFiltroGrupoId("");
                      }}
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-800 focus:border-[#dc661f] focus:bg-white focus:outline-none"
                    >
                      <option value="">Todas las carreras</option>
                      {filtrosDisponibles.carreras.map((c) => (
                        <option key={c.id} value={c.id}>{c.nombre}</option>
                      ))}
                    </select>

                    <select
                      value={filtroNivelId}
                      onChange={(e) => setFiltroNivelId(e.target.value ? Number(e.target.value) : "")}
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-800 focus:border-[#dc661f] focus:bg-white focus:outline-none"
                    >
                      <option value="">{etiquetaNivelTodos}</option>
                      {nivelesFiltrados.map((n) => (
                        <option key={n.id} value={n.id}>{n.nombre}</option>
                      ))}
                    </select>

                    <select
                      value={filtroTurnoId}
                      onChange={(e) => setFiltroTurnoId(e.target.value ? Number(e.target.value) : "")}
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-800 focus:border-[#dc661f] focus:bg-white focus:outline-none"
                    >
                      <option value="">Todos los turnos</option>
                      {filtrosDisponibles.turnos.map((t) => (
                        <option key={t.id} value={t.id}>{t.nombre}</option>
                      ))}
                    </select>

                    <select
                      value={filtroGrupoId}
                      onChange={(e) => setFiltroGrupoId(e.target.value ? Number(e.target.value) : "")}
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-800 focus:border-[#dc661f] focus:bg-white focus:outline-none"
                    >
                      <option value="">Todos los grupos</option>
                      {filtrosDisponibles.grupos.map((g) => (
                        <option key={g.id} value={g.id}>{g.nombre}</option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="rounded-xl border border-blue-100 bg-blue-50/50 p-3 text-xs text-blue-800 flex items-start gap-2">
                  <Info className="h-4 w-4 shrink-0 text-blue-600 mt-0.5" />
                  <span>
                    <strong>Control de Matrícula Posterior:</strong> Los estudiantes que figuren en esta nómina
                    tendrán bloqueada su matrícula en la siguiente gestión académica hasta que acudan a Caja a cancelar
                    sus cuotas pendientes. Al pagarlas, el ingreso se registrará en la caja activa del año en curso y su
                    historial de esta gestión se marcará como completado.
                  </span>
                </div>

                <div className="overflow-x-auto rounded-xl border border-slate-200">
                  <table className="w-full text-left text-xs text-slate-600">
                    <thead className="bg-slate-50 text-[11px] font-bold uppercase tracking-wider text-slate-500 border-b border-slate-200">
                      <tr>
                        <th className="px-4 py-3">Estudiante</th>
                        <th className="px-3 py-3">CI / Código</th>
                        <th className="px-3 py-3">Carrera</th>
                        <th className="px-3 py-3">Año / Sem.</th>
                        <th className="px-3 py-3">Turno / Grupo</th>
                        <th className="px-3 py-3 text-right">Total Plan</th>
                        <th className="px-3 py-3 text-right">Pagado</th>
                        <th className="px-3 py-3 text-right">Saldo Deuda</th>
                        <th className="px-3 py-3 text-center">Cuotas Pend.</th>
                        <th className="px-4 py-3">Condición</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {deudoresFiltrados.length === 0 ? (
                        <tr>
                          <td colSpan={10} className="px-4 py-8 text-center text-slate-400">
                            {busquedaDeudor ||
                            filtroCarreraId !== "" ||
                            filtroNivelId !== "" ||
                            filtroTurnoId !== "" ||
                            filtroGrupoId !== ""
                              ? "No se encontraron estudiantes con los filtros aplicados."
                              : "¡Excelente! No hay estudiantes con deuda pendiente en este período."}
                          </td>
                        </tr>
                      ) : (
                        deudoresFiltrados.map((d, idx) => (
                          <tr key={`${d.plan_id}-${idx}`} className="hover:bg-slate-50/80 transition">
                            <td className="px-4 py-3 font-semibold text-slate-900">{d.nombre_completo}</td>
                            <td className="px-3 py-3 font-mono text-[11px] text-slate-600">
                              <div>{d.cedula_identidad}</div>
                              <div className="text-slate-400">{d.codigo_estudiante}</div>
                            </td>
                            <td className="px-3 py-3 text-slate-700">{d.carrera_nombre}</td>
                            <td className="px-3 py-3 text-slate-600">{d.nivel_nombre || "—"}</td>
                            <td className="px-3 py-3 text-slate-600">
                              {d.turno_nombre} — {d.grupo_codigo}
                            </td>
                            <td className="px-3 py-3 text-right text-slate-700">Bs. {d.total_plan.toFixed(2)}</td>
                            <td className="px-3 py-3 text-right font-medium text-emerald-600">Bs. {d.total_pagado.toFixed(2)}</td>
                            <td className="px-3 py-3 text-right font-bold text-red-600">Bs. {d.saldo.toFixed(2)}</td>
                            <td className="px-3 py-3 text-center">
                              <span className="rounded-full bg-red-100 px-2 py-0.5 text-[10px] font-bold text-red-700">
                                {d.cuotas_adeudadas} cuota(s)
                              </span>
                            </td>
                            <td className="px-4 py-3">
                              {d.es_licencia || d.estado === "LICENCIA" ? (
                                <div className="space-y-0.5">
                                  <span className="inline-flex rounded-md bg-violet-50 px-2 py-0.5 text-[10px] font-bold text-violet-700 border border-violet-200">
                                    Licencia temporal
                                  </span>
                                  <div className="text-[9px] leading-tight text-violet-700 font-semibold">
                                    {d.licencia_estado === "SIN_FECHAS" || !d.licencia_fecha_inicio ? (
                                      "Sin fechas registradas"
                                    ) : (
                                      <>
                                        <div>{d.licencia_fecha_inicio?.slice(8, 10)}/{d.licencia_fecha_inicio?.slice(5, 7)} al {d.licencia_fecha_fin?.slice(8, 10)}/{d.licencia_fecha_fin?.slice(5, 7)}</div>
                                        <div className="font-black">Retorna {d.licencia_retorno?.slice(8, 10)}/{d.licencia_retorno?.slice(5, 7)}</div>
                                      </>
                                    )}
                                  </div>
                                </div>
                              ) : (
                                <span className="rounded-md bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-700 border border-amber-200">
                                  {d.estado_academico}
                                </span>
                              )}
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* TAB: RENDIMIENTO POR CARRERAS */}
            {tabActiva === "carreras" && (
              <div className="mt-4 overflow-x-auto rounded-xl border border-slate-200">
                <table className="w-full text-left text-xs text-slate-600">
                  <thead className="bg-slate-50 text-[11px] font-bold uppercase tracking-wider text-slate-500 border-b border-slate-200">
                    <tr>
                      <th className="px-4 py-3">Carrera</th>
                      <th className="px-3 py-3 text-center">Alumnos</th>
                      <th className="px-3 py-3 text-right">Recaudado (Bs)</th>
                      <th className="px-3 py-3 text-right">Proyectado (Bs)</th>
                      <th className="px-3 py-3 text-right">Saldo Deuda (Bs)</th>
                      <th className="px-4 py-3 text-center">Eficacia Cobro</th>
                      <th className="px-4 py-3 text-center">Al Día / Deudores</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {reporte.resumen_carreras.map((c, idx) => (
                      <tr key={c.carrera_id} className="hover:bg-slate-50/80 transition">
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-2">
                            <span className="flex h-5 w-5 items-center justify-center rounded-full bg-slate-100 text-[10px] font-bold text-slate-600">
                              {idx + 1}
                            </span>
                            <span className="font-bold text-slate-800">{c.carrera_nombre}</span>
                          </div>
                        </td>
                        <td className="px-3 py-3 text-center font-medium">{c.total_estudiantes}</td>
                        <td className="px-3 py-3 text-right font-bold text-emerald-600">
                          Bs. {c.total_recaudado.toLocaleString("es-BO", { minimumFractionDigits: 2 })}
                        </td>
                        <td className="px-3 py-3 text-right text-slate-700">
                          Bs. {c.total_proyectado.toLocaleString("es-BO", { minimumFractionDigits: 2 })}
                        </td>
                        <td className="px-3 py-3 text-right font-bold text-red-600">
                          Bs. {c.total_deuda.toLocaleString("es-BO", { minimumFractionDigits: 2 })}
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex items-center justify-center gap-2">
                            <span className="font-semibold text-slate-700">{c.porcentaje_cobranza}%</span>
                            <div className="h-1.5 w-16 overflow-hidden rounded-full bg-slate-200">
                              <div
                                className="h-full rounded-full bg-emerald-500"
                                style={{ width: `${Math.min(c.porcentaje_cobranza, 100)}%` }}
                              />
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-3 text-center">
                          <span className="text-emerald-700 font-bold">{c.al_dia_count}</span>
                          <span className="text-slate-400"> / </span>
                          <span className="text-red-700 font-bold">{c.deudores_count}</span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {/* TAB: RESUMEN POR TURNOS Y GRUPOS */}
            {tabActiva === "turnos" && (
              <div className="mt-4 grid grid-cols-1 gap-6 lg:grid-cols-2">
                {/* Desglose por Turno */}
                <div className="rounded-xl border border-slate-200 p-4">
                  <h5 className="font-bold text-slate-800 text-xs uppercase tracking-wider mb-3">Recaudación por Turno</h5>
                  <div className="divide-y divide-slate-100">
                    {reporte.resumen_turnos.map((t) => (
                      <div key={t.turno_nombre} className="py-2.5 flex items-center justify-between text-xs">
                        <div>
                          <div className="font-bold text-slate-800">{t.turno_nombre}</div>
                          <div className="text-[11px] text-slate-500">{t.total_estudiantes} estudiantes</div>
                        </div>
                        <div className="text-right">
                          <div className="font-bold text-emerald-600">
                            Bs. {t.total_recaudado.toLocaleString("es-BO", { minimumFractionDigits: 2 })}
                          </div>
                          <div className="text-[11px] text-red-600">
                            Deuda: Bs. {t.total_deuda.toLocaleString("es-BO", { minimumFractionDigits: 2 })} ({t.porcentaje_cobranza}%)
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Desglose por Grupo */}
                <div className="rounded-xl border border-slate-200 p-4">
                  <h5 className="font-bold text-slate-800 text-xs uppercase tracking-wider mb-3">Recaudación por Grupo</h5>
                  <div className="divide-y divide-slate-100 max-h-80 overflow-y-auto pr-1">
                    {reporte.resumen_grupos.map((g) => (
                      <div key={g.grupo_codigo} className="py-2.5 flex items-center justify-between text-xs">
                        <div>
                          <div className="font-bold text-slate-800">Grupo {g.grupo_codigo}</div>
                          <div className="text-[11px] text-slate-500">{g.total_estudiantes} estudiantes</div>
                        </div>
                        <div className="text-right">
                          <div className="font-bold text-emerald-600">
                            Bs. {g.total_recaudado.toLocaleString("es-BO", { minimumFractionDigits: 2 })}
                          </div>
                          <div className="text-[11px] text-red-600">
                            Deuda: Bs. {g.total_deuda.toLocaleString("es-BO", { minimumFractionDigits: 2 })}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>
        </>
      )}

      {/* MODAL DE CONFIRMACIÓN DE CIERRE IRREVERSIBLE */}
      {modalCierreAbierto && reporte && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-sm">
          <div className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-2xl animate-in fade-in zoom-in-95">
            <div className="flex items-center gap-3 text-red-600">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-red-100">
                <Lock className="h-6 w-6" />
              </div>
              <div>
                <h4 className="text-lg font-bold text-slate-900">
                  Cierre Definitivo de {periodosSeleccionadosParaCierre.length} Gestión(es) de Pago
                </h4>
                <p className="text-xs text-slate-500">
                  {periodosSeleccionadosParaCierre.map((periodo) => `${periodo.nombre} (${periodo.codigo})`).join(" · ")}
                </p>
              </div>
            </div>

            <div className="mt-4 rounded-xl border border-red-200 bg-red-50 p-4 text-xs text-red-800 space-y-2">
              <p className="font-bold">⚠️ ADVERTENCIA: Esta acción es permanente y no tiene marcha atrás.</p>
              <p>
                Se cerrará cada período listado abajo por separado. Los períodos que ya tienen cierre financiero serán omitidos:
              </p>
              <ol className="list-decimal space-y-1 pl-5 text-slate-700">
                {periodosSeleccionadosParaCierre.map((periodo, index) => {
                  const resumenPeriodo = reportesIndividuales[periodo.periodo_id]?.resumen_general;
                  return (
                    <li key={periodo.periodo_id}>
                      <strong>{String(index + 1).padStart(2, "0")}. {periodo.nombre} ({periodo.codigo})</strong>
                      {" — Recaudado: Bs. "}
                      {Number(resumenPeriodo?.total_ingresos_recaudados || 0).toLocaleString("es-BO", { minimumFractionDigits: 2 })}
                      {" — Deuda: Bs. "}
                      {Number(resumenPeriodo?.total_deuda_pendiente || 0).toLocaleString("es-BO", { minimumFractionDigits: 2 })}
                    </li>
                  );
                })}
              </ol>
              {periodosSeleccionadosOrdenados.length > periodosSeleccionadosParaCierre.length && (
                <p className="text-slate-600">
                  {periodosSeleccionadosOrdenados.length - periodosSeleccionadosParaCierre.length} período(s) ya cerrado(s) no se volverán a procesar.
                </p>
              )}
              <p>Totales de los períodos que se cerrarán:</p>
              <ul className="list-disc pl-5 space-y-1 text-slate-700">
                <li>Ingresos recaudados: <strong>Bs. {resumenPeriodosParaCierre.ingresos.toLocaleString("es-BO", { minimumFractionDigits: 2 })}</strong></li>
                <li>Deuda pendiente: <strong>Bs. {resumenPeriodosParaCierre.deuda.toLocaleString("es-BO", { minimumFractionDigits: 2 })}</strong></li>
                <li>Suma de las nóminas por período: <strong>{resumenPeriodosParaCierre.deudores} registros de deudores</strong> para bloqueo de matrícula posterior.</li>
                <li>Ranking final de recaudación por carrera, turnos y grupos.</li>
              </ul>
            </div>

            <div className="mt-4">
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Observación o nota contable de cierre (opcional):
              </label>
              <textarea
                rows={2}
                value={observacionCierre}
                onChange={(e) => setObservacionCierre(e.target.value)}
                placeholder="Ejemplo: Cierre ordinario de gestión concluido según auditoría de cajas."
                className="w-full rounded-xl border border-slate-200 p-2.5 text-xs placeholder:text-slate-400 focus:border-red-500 focus:outline-none"
              />
            </div>

            <div className="mt-6 flex items-center justify-end gap-3 border-t border-slate-100 pt-4">
              <button
                type="button"
                onClick={() => setModalCierreAbierto(false)}
                disabled={ejecutandoCierre}
                className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600 transition hover:bg-slate-50"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleConfirmarCierre}
                disabled={ejecutandoCierre}
                className="inline-flex items-center gap-2 rounded-xl bg-red-600 px-4 py-2 text-xs font-bold text-white shadow-md shadow-red-500/25 transition hover:bg-red-700 active:scale-95 disabled:opacity-50"
              >
                {ejecutandoCierre ? (
                  <>
                    <RefreshCw className="h-4 w-4 animate-spin" />
                    Cerrando períodos seleccionados...
                  </>
                ) : (
                  <>
                    <Lock className="h-4 w-4" />
                    Confirmar y Cerrar {periodosSeleccionadosParaCierre.length} Período(s)
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
        </>
      )}
    </section>
  );
}
