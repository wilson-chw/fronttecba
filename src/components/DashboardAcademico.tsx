import { useEffect, useState, useMemo, useRef } from "react";
import {
  Users,
  UserX,
  UserCheck,
  GraduationCap,
  FileSpreadsheet,
  FileText,
  Search,
  Filter,
  RefreshCw,
  Loader2,
  TrendingUp,
  TrendingDown,
  AlertCircle,
  X,
  Snowflake,
  ShieldAlert,
  Clock,
  Calendar,
  Check,
  BarChart2,
  ChevronDown,
} from "lucide-react";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip as RechartsTooltip,
  Cell,
  PieChart,
  Pie,
  Legend,
} from "recharts";
import {
  fetchDashboardAcademicoFiltros,
  fetchDashboardAcademicoResumen,
  fetchDashboardAcademicoEstudiantes,
  fetchDashboardAcademicoComparativaPeriodo,
  downloadDashboardAcademicoPdf,
  downloadDashboardAcademicoExcel,
  type DashboardAcademicoFiltrosData,
  type DashboardAcademicoResumenData,
  type DashboardAcademicoEstudianteItem,
  type DashboardAcademicoComparativaCarrera,
} from "../api/client";

// ── PALETA INSTITUCIONAL TECBA ───────────────────────────────────────────────
const AZUL = "#1e3a5f";
const NARANJA = "#dc661f";
const ROJO_ALERTA = "#ef4444";
const VERDE_ACTIVO = "#10b981";
const BAR_COLORS = [
  "#dc661f",
  "#1e3a5f",
  "#0284c7",
  "#059669",
  "#7c3aed",
  "#d97706",
  "#0d9488",
  "#e11d48",
  "#4f46e5",
  "#ca8a04",
];

const cardStyle: React.CSSProperties = {
  background: "#fff",
  borderRadius: 16,
  padding: "20px 24px",
  border: "1px solid #f1f5f9",
  boxShadow: "0 2px 10px rgba(0,0,0,0.04)",
};

const selectStyle: React.CSSProperties = {
  width: "100%",
  padding: "9px 13px",
  borderRadius: 10,
  fontSize: 13,
  border: "1px solid #e2e8f0",
  background: "#fff",
  color: "#0f172a",
  cursor: "pointer",
  outline: "none",
};

const labelStyle: React.CSSProperties = {
  display: "block",
  fontSize: 11,
  fontWeight: 800,
  letterSpacing: "0.14em",
  textTransform: "uppercase",
  color: "#64748b",
  marginBottom: 6,
};

type TipoEstudiante =
  | "inscritos"
  | "abandonos"
  | "activos"
  | "egresados"
  | "congelados"
  | "retirados"
  | "inactivos"
  | "licencias";

export function DashboardAcademico({ modo = "dashboard" }: { modo?: "dashboard" | "comparativa" }) {
  // ── ESTADOS DE FILTROS ─────────────────────────────────────────────────────
  const [filtrosCatalog, setFiltrosCatalog] = useState<DashboardAcademicoFiltrosData>({
    modalidades: [],
    periodos: [],
    carreras: [],
  });
  const [periodosSeleccionados, setPeriodosSeleccionados] = useState<number[]>([]);
  const [periodosDropdownAbierto, setPeriodosDropdownAbierto] = useState(false);
  const periodosDropdownRef = useRef<HTMLDivElement>(null);
  const resumenRequestId = useRef(0);
  const [carrerasSeleccionadas, setCarrerasSeleccionadas] = useState<number[]>([]);
  const [carrerasDropdownAbierto, setCarrerasDropdownAbierto] = useState(false);
  const carrerasDropdownRef = useRef<HTMLDivElement>(null);
  const [carrerasFiltroPeriodo, setCarrerasFiltroPeriodo] = useState<
    Array<{ id: number; nombre: string; total?: number }>
  >([]);
  const [loadingCarrerasFiltro, setLoadingCarrerasFiltro] = useState(false);

  // ── ESTADOS DE MODAL POR CARRERA ──────────────────────────────────────────
  const [carreraModal, setCarreraModal] = useState<{ id: number; nombre: string } | null>(null);
  const [modalPeriodoId, setModalPeriodoId] = useState<number | 0>(0); // Selector de período dentro del modal
  const [modalTab, setModalTab] = useState<TipoEstudiante>("inscritos");
  const [modalEstudiantes, setModalEstudiantes] = useState<DashboardAcademicoEstudianteItem[]>([]);
  const [loadingModal, setLoadingModal] = useState(false);
  const [modalSearch, setModalSearch] = useState("");
  const [modalPage, setModalPage] = useState(1);
  const modalPageSize = 10;
  const [modalExportingPdf, setModalExportingPdf] = useState(false);
  const [modalExportingExcel, setModalExportingExcel] = useState(false);

  // ── ESTADOS DE DATOS ───────────────────────────────────────────────────────
  const [resumen, setResumen] = useState<DashboardAcademicoResumenData | null>(null);
  const [loadingResumen, setLoadingResumen] = useState(true);
  const [errorResumen, setErrorResumen] = useState("");

  // ── ESTADOS DE COMPARATIVA ACADÉMICA (GRÁFICAS EN BARRAS) ─────────────────
  const [comp1PeriodoIds, setComp1PeriodoIds] = useState<number[]>([]);
  const [comp1Carreras, setComp1Carreras] = useState<DashboardAcademicoComparativaCarrera[]>([]);
  const [comp1CheckedIds, setComp1CheckedIds] = useState<number[]>([]);
  const [loadingComp1, setLoadingComp1] = useState(false);
  const [comp1PeriodosDropdownAbierto, setComp1PeriodosDropdownAbierto] = useState(false);
  const [comp1CarrerasDropdownAbierto, setComp1CarrerasDropdownAbierto] = useState(false);
  const comp1PeriodosDropdownRef = useRef<HTMLDivElement>(null);
  const comp1CarrerasDropdownRef = useRef<HTMLDivElement>(null);

  const [comp2PeriodoIds, setComp2PeriodoIds] = useState<number[]>([]);
  const [comp2Carreras, setComp2Carreras] = useState<DashboardAcademicoComparativaCarrera[]>([]);
  const [comp2CheckedIds, setComp2CheckedIds] = useState<number[]>([]);
  const [loadingComp2, setLoadingComp2] = useState(false);
  const [comp2PeriodosDropdownAbierto, setComp2PeriodosDropdownAbierto] = useState(false);
  const [comp2CarrerasDropdownAbierto, setComp2CarrerasDropdownAbierto] = useState(false);
  const comp2PeriodosDropdownRef = useRef<HTMLDivElement>(null);
  const comp2CarrerasDropdownRef = useRef<HTMLDivElement>(null);

  // Inicializar períodos de comparativa cuando se carguen los catálogos
  useEffect(() => {
    if (filtrosCatalog.periodos.length > 0) {
      const act = filtrosCatalog.periodos.find((p) => p.actual)?.id || filtrosCatalog.periodos[0].id;
      const prev = filtrosCatalog.periodos.find((p) => p.id !== act)?.id || act;
      setComp1PeriodoIds([act]);
      setComp2PeriodoIds([prev]);
    }
  }, [filtrosCatalog.periodos]);

  const mergeComparativaCarreras = (
    itemsConPeriodo: Array<{ periodoNombre: string; carreras: DashboardAcademicoComparativaCarrera[] }>
  ): Array<DashboardAcademicoComparativaCarrera & { periodos_nombres: string[] }> => {
    const map = new Map<number, DashboardAcademicoComparativaCarrera & { periodos_nombres: string[] }>();
    for (const { periodoNombre, carreras } of itemsConPeriodo) {
      for (const c of carreras) {
        const prev = map.get(c.carrera_id);
        if (!prev) {
          map.set(c.carrera_id, {
            carrera_id: c.carrera_id,
            carrera_nombre: c.carrera_nombre,
            total_estudiantes: Number(c.total_estudiantes || 0),
            regulares: Number(c.regulares ?? 0),
            becados: Number(c.becados ?? 0),
            congelados: Number(c.congelados ?? 0),
            egresados: Number(c.egresados ?? 0),
            activos: Number(c.activos || 0),
            abandonos: Number(c.abandonos || 0),
            periodos_nombres: periodoNombre ? [periodoNombre] : [],
          });
        } else {
          prev.total_estudiantes += Number(c.total_estudiantes || 0);
          prev.regulares = (prev.regulares ?? 0) + Number(c.regulares ?? 0);
          prev.becados = (prev.becados ?? 0) + Number(c.becados ?? 0);
          prev.congelados = (prev.congelados ?? 0) + Number(c.congelados ?? 0);
          prev.egresados = (prev.egresados ?? 0) + Number(c.egresados ?? 0);
          prev.activos += Number(c.activos || 0);
          prev.abandonos += Number(c.abandonos || 0);
          if (periodoNombre && !prev.periodos_nombres.includes(periodoNombre)) {
            prev.periodos_nombres.push(periodoNombre);
          }
        }
      }
    }
    return Array.from(map.values()).sort(
      (a, b) => b.total_estudiantes - a.total_estudiantes || a.carrera_nombre.localeCompare(b.carrera_nombre)
    );
  };

  // Cargar carreras y datos para Gráfica Comparativa 1
  useEffect(() => {
    if (comp1PeriodoIds.length > 0) {
      setLoadingComp1(true);
      Promise.all(
        comp1PeriodoIds.map((pid) =>
          fetchDashboardAcademicoComparativaPeriodo(pid).then((r) => ({
            periodoNombre: filtrosCatalog.periodos.find((p) => p.id === pid)?.nombre || `Período ${pid}`,
            carreras: r.carreras,
          }))
        )
      )
        .then((responses) => {
          const merged = mergeComparativaCarreras(responses);
          setComp1Carreras(merged);
          setComp1CheckedIds(merged.map((c) => c.carrera_id));
        })
        .catch((err) => {
          console.error("Error al cargar comparativa 1", err);
          setComp1Carreras([]);
          setComp1CheckedIds([]);
        })
        .finally(() => setLoadingComp1(false));
    } else {
      setComp1Carreras([]);
      setComp1CheckedIds([]);
    }
  }, [comp1PeriodoIds, filtrosCatalog.periodos]);

  // Cargar carreras y datos para Gráfica Comparativa 2
  useEffect(() => {
    if (comp2PeriodoIds.length > 0) {
      setLoadingComp2(true);
      Promise.all(
        comp2PeriodoIds.map((pid) =>
          fetchDashboardAcademicoComparativaPeriodo(pid).then((r) => ({
            periodoNombre: filtrosCatalog.periodos.find((p) => p.id === pid)?.nombre || `Período ${pid}`,
            carreras: r.carreras,
          }))
        )
      )
        .then((responses) => {
          const merged = mergeComparativaCarreras(responses);
          setComp2Carreras(merged);
          setComp2CheckedIds(merged.map((c) => c.carrera_id));
        })
        .catch((err) => {
          console.error("Error al cargar comparativa 2", err);
          setComp2Carreras([]);
          setComp2CheckedIds([]);
        })
        .finally(() => setLoadingComp2(false));
    } else {
      setComp2Carreras([]);
      setComp2CheckedIds([]);
    }
  }, [comp2PeriodoIds]);

  const comp1DataFiltrada = useMemo(() => {
    return comp1Carreras.filter((c) => comp1CheckedIds.includes(c.carrera_id));
  }, [comp1Carreras, comp1CheckedIds]);

  const comp2DataFiltrada = useMemo(() => {
    return comp2Carreras.filter((c) => comp2CheckedIds.includes(c.carrera_id));
  }, [comp2Carreras, comp2CheckedIds]);

  // ── 1. CARGA INICIAL DE CATÁLOGOS ──────────────────────────────────────────
  useEffect(() => {
    void fetchDashboardAcademicoFiltros()
      .then((data) => {
        setFiltrosCatalog(data);
        setPeriodosSeleccionados(data.periodos.map((periodo) => periodo.id));
      })
      .catch(() => {
        setErrorResumen("Error al conectar con los catálogos del servidor.");
      });
  }, []);

  const periodosDisponibles = filtrosCatalog.periodos;

  useEffect(() => {
    const cerrarAlHacerClicFuera = (event: MouseEvent) => {
      if (
        !periodosDropdownRef.current?.contains(event.target as Node) &&
        !carrerasDropdownRef.current?.contains(event.target as Node) &&
        !comp1PeriodosDropdownRef.current?.contains(event.target as Node) &&
        !comp1CarrerasDropdownRef.current?.contains(event.target as Node) &&
        !comp2PeriodosDropdownRef.current?.contains(event.target as Node) &&
        !comp2CarrerasDropdownRef.current?.contains(event.target as Node)
      ) {
        setPeriodosDropdownAbierto(false);
        setCarrerasDropdownAbierto(false);
        setComp1PeriodosDropdownAbierto(false);
        setComp1CarrerasDropdownAbierto(false);
        setComp2PeriodosDropdownAbierto(false);
        setComp2CarrerasDropdownAbierto(false);
      }
    };
    document.addEventListener("mousedown", cerrarAlHacerClicFuera);
    return () => document.removeEventListener("mousedown", cerrarAlHacerClicFuera);
  }, []);

  const alternarPeriodo = (periodoId: number) => {
    setPeriodosSeleccionados((actuales) =>
      actuales.includes(periodoId)
        ? actuales.filter((id) => id !== periodoId)
        : [...actuales, periodoId]
    );
  };

  const alternarCarrera = (carreraId: number) => {
    setCarrerasSeleccionadas((actuales) =>
      actuales.includes(carreraId)
        ? actuales.filter((id) => id !== carreraId)
        : [...actuales, carreraId]
    );
  };

  // Cargar carreras disponibles exclusivamente para los períodos académicos seleccionados
  useEffect(() => {
    let cancelled = false;
    if (periodosSeleccionados.length === 0) {
      setCarrerasFiltroPeriodo([]);
      setCarrerasSeleccionadas([]);
      setLoadingCarrerasFiltro(false);
    } else {
      setLoadingCarrerasFiltro(true);
      fetchDashboardAcademicoComparativaPeriodo(undefined, periodosSeleccionados)
        .then((res) => {
          if (cancelled) return;
          const list = res.carreras.map((c) => ({
            id: c.carrera_id,
            nombre: c.carrera_nombre,
            total: c.total_estudiantes,
          }));
          setCarrerasFiltroPeriodo(list);
          setCarrerasSeleccionadas((actuales) =>
            actuales.filter((id) => list.some((c) => c.id === id))
          );
        })
        .catch((err) => {
          if (cancelled) return;
          console.error("Error al cargar carreras de los períodos para el filtro:", err);
          setCarrerasFiltroPeriodo([]);
        })
        .finally(() => {
          if (!cancelled) setLoadingCarrerasFiltro(false);
        });
    }
    return () => {
      cancelled = true;
    };
  }, [periodosSeleccionados]);

  // ── 2. CARGA DE RESUMEN (KPIS + GRÁFICOS) ──────────────────────────────────
  const cargarResumen = () => {
    const requestId = ++resumenRequestId.current;
    if (periodosSeleccionados.length === 0) {
      setResumen(null);
      setLoadingResumen(false);
      setErrorResumen("");
      return;
    }
    setLoadingResumen(true);
    setErrorResumen("");
    fetchDashboardAcademicoResumen({
      periodo_ids: periodosSeleccionados,
      carrera_ids: carrerasSeleccionadas,
    })
      .then((data) => {
      if (requestId === resumenRequestId.current) setResumen(data);
      })
      .catch((err) => {
      if (requestId !== resumenRequestId.current) return;
        console.error(err);
        setErrorResumen("No se pudo cargar la información del Dashboard Académico.");
      })
      .finally(() => {
      if (requestId === resumenRequestId.current) setLoadingResumen(false);
      });
  };

  useEffect(() => {
    cargarResumen();
  }, [periodosSeleccionados, carrerasSeleccionadas]);

  // ── CARGA DE ESTUDIANTES EN LA VENTANA MODAL (AL HACER CLIC EN BARRA) ────────
  useEffect(() => {
    if (!carreraModal) return;
    setLoadingModal(true);
    fetchDashboardAcademicoEstudiantes({
      tipo: modalTab,
      periodo_id: modalPeriodoId > 0 ? modalPeriodoId : undefined,
      periodo_ids: modalPeriodoId > 0 ? undefined : periodosSeleccionados,
      carrera_id: carreraModal.id,
      page: 1,
      page_size: 500,
    })
      .then((res) => {
        setModalEstudiantes(res.items);
        setModalPage(1);
      })
      .catch((err) => {
        console.error("Error al cargar estudiantes en modal:", err);
        setModalEstudiantes([]);
      })
      .finally(() => {
        setLoadingModal(false);
      });
  }, [carreraModal, modalTab, modalPeriodoId, periodosSeleccionados]);

  // Filtrado de búsqueda dentro de la ventana modal
  const estudiantesModalFiltrados = useMemo(() => {
    if (!modalSearch.trim()) return modalEstudiantes;
    const term = modalSearch.toLowerCase();
    return modalEstudiantes.filter(
      (e) =>
        e.nombre_completo.toLowerCase().includes(term) ||
        (e.codigo_estudiante && e.codigo_estudiante.toLowerCase().includes(term)) ||
        (e.cedula_identidad && e.cedula_identidad.toLowerCase().includes(term))
    );
  }, [modalEstudiantes, modalSearch]);

  const totalModalPages = Math.max(1, Math.ceil(estudiantesModalFiltrados.length / modalPageSize));
  const estudiantesModalPaginados = useMemo(() => {
    const start = (modalPage - 1) * modalPageSize;
    return estudiantesModalFiltrados.slice(start, start + modalPageSize);
  }, [estudiantesModalFiltrados, modalPage, modalPageSize]);

  // Exportaciones específicas desde el Modal
  const handleModalExportPdf = async () => {
    if (!carreraModal) return;
    setModalExportingPdf(true);
    try {
      const blob = await downloadDashboardAcademicoPdf({
        tipo: modalTab,
        periodo_id: modalPeriodoId > 0 ? modalPeriodoId : undefined,
        periodo_ids: modalPeriodoId > 0 ? undefined : periodosSeleccionados,
        carrera_id: carreraModal.id,
        search: modalSearch.trim() || undefined,
      });
      triggerDownload(blob, `Dashboard_${carreraModal.nombre.replace(/\s+/g, "_")}_${modalTab}.pdf`);
    } catch {
      alert("No se pudo generar el archivo PDF.");
    } finally {
      setModalExportingPdf(false);
    }
  };

  const handleModalExportExcel = async () => {
    if (!carreraModal) return;
    setModalExportingExcel(true);
    try {
      const blob = await downloadDashboardAcademicoExcel({
        tipo: modalTab,
        periodo_id: modalPeriodoId > 0 ? modalPeriodoId : undefined,
        periodo_ids: modalPeriodoId > 0 ? undefined : periodosSeleccionados,
        carrera_id: carreraModal.id,
        search: modalSearch.trim() || undefined,
      });
      triggerDownload(blob, `Dashboard_${carreraModal.nombre.replace(/\s+/g, "_")}_${modalTab}.xlsx`);
    } catch {
      alert("No se pudo generar el archivo Excel.");
    } finally {
      setModalExportingExcel(false);
    }
  };

  // ── 4. EXPORTACIONES ───────────────────────────────────────────────────────
  const triggerDownload = (blob: Blob, filename: string) => {
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.URL.revokeObjectURL(url);
  };

  const kpis = resumen?.kpis;

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 24 }}>
      {modo === "dashboard" && (
      <>
      {/* ── BANNER INSTITUCIONAL EXPLICATIVO ─────────────────────────────────── */}
      {false && (
      <div
        style={{
          background: "linear-gradient(135deg, #1e3a5f 0%, #2b4c7e 100%)",
          borderRadius: 16,
          padding: "20px 24px",
          color: "#fff",
          display: "flex",
          alignItems: "flex-start",
          gap: 16,
          boxShadow: "0 4px 14px rgba(30, 58, 95, 0.15)",
        }}
      >
        <div
          style={{
            background: "rgba(255,255,255,0.12)",
            borderRadius: 12,
            padding: 10,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            marginTop: 2,
          }}
        >
          <GraduationCap size={24} color="#f8fafc" />
        </div>
        <div style={{ flex: 1 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 4 }}>
            <span
              style={{
                fontSize: 10,
                fontWeight: 800,
                letterSpacing: "0.15em",
                textTransform: "uppercase",
                background: NARANJA,
                color: "#fff",
                padding: "2px 8px",
                borderRadius: 20,
              }}
            >
              Módulo Principal
            </span>
            <h2 style={{ margin: 0, fontSize: 16, fontWeight: 900, color: "#fff" }}>
              ¿Para qué sirve el Dashboard Académico?
            </h2>
          </div>
          <p style={{ margin: 0, fontSize: 13, lineHeight: 1.5, color: "#e2e8f0" }}>
            Panel central de análisis institucional. Permite consultar la matrícula efectiva, tasas de retención y deserción en tiempo real, comparar la distribución por carreras y períodos académicos, y auditar las nóminas oficiales de estudiantes con turno asignado y exportación a PDF y Excel.
          </p>
        </div>
      </div>
      )}

      {/* ── BARRA DE FILTROS SUPERIOR ────────────────────────────────────────── */}
      <div style={{ ...cardStyle, padding: "18px 22px" }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 10, marginBottom: 14 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <Filter size={16} color={NARANJA} />
            <h2 style={{ margin: 0, fontSize: 14, fontWeight: 900, color: AZUL, textTransform: "uppercase", letterSpacing: "0.1em" }}>
              Filtros del Dashboard Académico
            </h2>
          </div>
          {carrerasSeleccionadas.length > 0 && (
            <div style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 11.5, color: AZUL, background: "#f0f9ff", padding: "4px 10px", borderRadius: 8, border: "1px solid #bae6fd" }}>
              <span>Filtro activo:</span>
              <strong>
                {carrerasSeleccionadas.length === 1
                  ? carrerasFiltroPeriodo.find((c) => c.id === carrerasSeleccionadas[0])?.nombre ||
                    filtrosCatalog.carreras.find((c) => c.id === carrerasSeleccionadas[0])?.nombre ||
                    `ID ${carrerasSeleccionadas[0]}`
                  : `${carrerasSeleccionadas.length} carreras seleccionadas`}
              </strong>
              <button
                type="button"
                onClick={() => setCarrerasSeleccionadas([])}
                style={{ border: "none", background: "none", color: "#dc2626", cursor: "pointer", fontSize: 11, fontWeight: 700, marginLeft: 4 }}
              >
                (Limpiar)
              </button>
            </div>
          )}
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          {/* 1. Selector de períodos académicos */}
          <div ref={periodosDropdownRef} style={{ maxWidth: 420, position: "relative" }}>
            <label style={labelStyle}>1. Períodos académicos</label>
            <button
              type="button"
              onClick={() => setPeriodosDropdownAbierto((abierto) => !abierto)}
              aria-expanded={periodosDropdownAbierto}
              aria-haspopup="true"
              style={{
                ...selectStyle,
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                gap: 10,
                minHeight: 44,
                fontSize: 14,
                fontWeight: 700,
                color: AZUL,
              }}
            >
              <span style={{ display: "flex", alignItems: "center", gap: 9 }}>
                <Calendar size={17} color="#0d9488" />
                {periodosSeleccionados.length === 0
                  ? "Selecciona períodos"
                  : periodosSeleccionados.length === periodosDisponibles.length
                    ? `Todos los períodos (${periodosDisponibles.length})`
                    : `${periodosSeleccionados.length} período${periodosSeleccionados.length === 1 ? "" : "s"} seleccionado${periodosSeleccionados.length === 1 ? "" : "s"}`}
              </span>
              <ChevronDown size={16} color="#64748b" />
            </button>
            {periodosDropdownAbierto && (
              <div
                role="group"
                aria-label="Períodos académicos"
                style={{
                  position: "absolute",
                  zIndex: 30,
                  top: "calc(100% + 8px)",
                  left: 0,
                  right: 0,
                  maxHeight: 360,
                  overflowY: "auto",
                  padding: "8px 14px 12px",
                  border: "1px solid #e2e8f0",
                  borderRadius: 16,
                  background: "#fff",
                  boxShadow: "0 16px 32px rgba(15, 23, 42, 0.16)",
                }}
              >
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "4px 0 10px", borderBottom: "1px solid #f1f5f9" }}>
                  <button
                    type="button"
                    onClick={() => setPeriodosSeleccionados(periodosDisponibles.map((periodo) => periodo.id))}
                    style={{ border: "none", background: "none", color: "#0d9488", fontSize: 12, fontWeight: 800, cursor: "pointer", padding: 2 }}
                  >
                    Seleccionar todos
                  </button>
                  <button
                    type="button"
                    onClick={() => setPeriodosSeleccionados([])}
                    style={{ border: "none", background: "none", color: "#64748b", fontSize: 12, fontWeight: 600, cursor: "pointer", padding: 2 }}
                  >
                    Limpiar
                  </button>
                </div>
                {periodosDisponibles.map((periodo) => (
                  <label
                    key={periodo.id}
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: 12,
                      padding: "11px 2px",
                      cursor: "pointer",
                      borderBottom: "1px solid #f8fafc",
                    }}
                  >
                    <input
                      type="checkbox"
                      checked={periodosSeleccionados.includes(periodo.id)}
                      onChange={() => alternarPeriodo(periodo.id)}
                      style={{ width: 17, height: 17, accentColor: "#0d9488", flexShrink: 0, cursor: "pointer" }}
                    />
                    <span style={{ display: "flex", flexDirection: "column", gap: 2, minWidth: 0 }}>
                      <span style={{ fontSize: 13, fontWeight: 700, color: "#0f172a" }}>{periodo.nombre}</span>
                      <span style={{ fontSize: 11, color: "#94a3b8" }}>{periodo.codigo}</span>
                    </span>
                  </label>
                ))}
                {periodosDisponibles.length === 0 && (
                  <p style={{ margin: 0, padding: "14px 2px", color: "#94a3b8", fontSize: 12 }}>
                    No hay períodos académicos disponibles.
                  </p>
                )}
              </div>
            )}
            <p style={{ margin: "5px 0 0", color: "#64748b", fontSize: 11 }}>
              Selecciona uno o varios períodos académicos
            </p>
          </div>

          {/* 2. Selector de carreras */}
          <div ref={carrerasDropdownRef} style={{ maxWidth: 520, position: "relative" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 6, flexWrap: "wrap", gap: 6 }}>
              <label style={labelStyle}>
                2. Filtrar por carrera:
              </label>
              <span style={{ fontSize: 10.5, color: "#64748b", fontWeight: 700 }}>
                {periodosSeleccionados.length === 0
                  ? "Selecciona al menos un período"
                  : "Carreras con registros en los períodos seleccionados"}
              </span>
            </div>

            {loadingCarrerasFiltro ? (
              <div style={{ fontSize: 11, color: "#94a3b8", padding: "8px 0" }}>
                <Loader2 size={12} style={{ animation: "spin 1s linear infinite", display: "inline-block", marginRight: 6 }} />
                Cargando carreras correspondientes a los períodos seleccionados...
              </div>
            ) : carrerasFiltroPeriodo.length === 0 ? (
              <div style={{ fontSize: 11, color: "#94a3b8", padding: "8px 12px", background: "#f8fafc", borderRadius: 8, border: "1px dashed #cbd5e1" }}>
                No se encontraron carreras con matrículas activas en los períodos seleccionados.
              </div>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => setCarrerasDropdownAbierto((abierto) => !abierto)}
                  aria-expanded={carrerasDropdownAbierto}
                  aria-haspopup="true"
                  style={{
                    ...selectStyle,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    gap: 10,
                    minHeight: 44,
                    fontSize: 14,
                    fontWeight: 700,
                    color: AZUL,
                  }}
                >
                  <span style={{ display: "flex", alignItems: "center", gap: 9 }}>
                    <GraduationCap size={17} color="#0d9488" />
                    {carrerasSeleccionadas.length === 0
                      ? "Todas las carreras"
                      : carrerasSeleccionadas.length === carrerasFiltroPeriodo.length
                        ? `Todas las carreras (${carrerasFiltroPeriodo.length})`
                        : `${carrerasSeleccionadas.length} carrera${carrerasSeleccionadas.length === 1 ? "" : "s"} seleccionada${carrerasSeleccionadas.length === 1 ? "" : "s"}`}
                  </span>
                  <ChevronDown size={16} color="#64748b" />
                </button>
                {carrerasDropdownAbierto && (
                  <div
                    role="group"
                    aria-label="Carreras"
                    style={{
                      position: "absolute",
                      zIndex: 30,
                      top: "calc(100% + 8px)",
                      left: 0,
                      right: 0,
                      maxHeight: 360,
                      overflowY: "auto",
                      padding: "8px 14px 12px",
                      border: "1px solid #e2e8f0",
                      borderRadius: 16,
                      background: "#fff",
                      boxShadow: "0 16px 32px rgba(15, 23, 42, 0.16)",
                    }}
                  >
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "4px 0 10px", borderBottom: "1px solid #f1f5f9" }}>
                      <button
                        type="button"
                        onClick={() => setCarrerasSeleccionadas(carrerasFiltroPeriodo.map((carrera) => carrera.id))}
                        style={{ border: "none", background: "none", color: "#0d9488", fontSize: 12, fontWeight: 800, cursor: "pointer", padding: 2 }}
                      >
                        Seleccionar todas
                      </button>
                      <button
                        type="button"
                        onClick={() => setCarrerasSeleccionadas([])}
                        style={{ border: "none", background: "none", color: "#64748b", fontSize: 12, fontWeight: 600, cursor: "pointer", padding: 2 }}
                      >
                        Limpiar
                      </button>
                    </div>
                    {carrerasFiltroPeriodo.map((carrera) => (
                      <label
                        key={`filtro-carrera-${carrera.id}`}
                        style={{
                          display: "flex",
                          alignItems: "center",
                          gap: 12,
                          padding: "11px 2px",
                          cursor: "pointer",
                          borderBottom: "1px solid #f8fafc",
                        }}
                      >
                        <input
                          type="checkbox"
                          checked={carrerasSeleccionadas.includes(carrera.id)}
                          onChange={() => alternarCarrera(carrera.id)}
                          style={{ width: 17, height: 17, accentColor: "#0d9488", flexShrink: 0, cursor: "pointer" }}
                        />
                        <span style={{ display: "flex", flexDirection: "column", gap: 2, minWidth: 0, flex: 1 }}>
                          <span style={{ fontSize: 13, fontWeight: 700, color: "#0f172a" }}>{carrera.nombre}</span>
                        </span>
                        {carrera.total !== undefined && (
                          <span style={{ color: "#64748b", fontSize: 11, fontWeight: 700 }}>
                            {carrera.total}
                          </span>
                        )}
                      </label>
                    ))}
                  </div>
                )}
              </>
            )}
            {carrerasFiltroPeriodo.length > 0 && (
              <p style={{ margin: "5px 0 0", color: "#64748b", fontSize: 11 }}>
                Selecciona una o varias carreras; si no marcas ninguna, se muestran todas
              </p>
            )}
          </div>
        </div>
      </div>

      {/* ── MENSAJE DE ERROR GLOBAL ─────────────────────────────────────────── */}
      {errorResumen && (
        <div style={{ ...cardStyle, background: "#fef2f2", borderColor: "#fecaca", color: "#991b1b", display: "flex", alignItems: "center", gap: 12 }}>
          <AlertCircle size={20} />
          <span style={{ fontSize: 13, fontWeight: 600 }}>{errorResumen}</span>
          <button
            type="button"
            onClick={cargarResumen}
            style={{ marginLeft: "auto", display: "flex", alignItems: "center", gap: 6, padding: "6px 12px", borderRadius: 8, background: "#fee2e2", border: "none", color: "#991b1b", cursor: "pointer", fontSize: 12, fontWeight: 700 }}
          >
            <RefreshCw size={12} /> Reintentar
          </button>
        </div>
      )}

      {/* ── 4 TARJETAS KPI ──────────────────────────────────────────────────── */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: 16 }}>
        {/* KPI 1: Total Inscritos */}
        <div style={{ ...cardStyle, borderLeft: `5px solid ${AZUL}` }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
            <div>
              <span style={labelStyle}>Total Inscritos</span>
              <p style={{ margin: "4px 0", fontSize: 28, fontWeight: 900, color: AZUL }}>
                {loadingResumen ? "..." : (kpis?.total_inscritos ?? 0).toLocaleString("es-BO")}
              </p>
            </div>
            <div style={{ background: "#e0f2fe", padding: 10, borderRadius: 12, color: AZUL }}>
              <Users size={22} />
            </div>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 6, marginTop: 8, fontSize: 12 }}>
            {kpis?.variacion_inscritos_pct !== null && kpis?.variacion_inscritos_pct !== undefined ? (
              <span
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 3,
                  fontWeight: 800,
                  color: kpis.variacion_inscritos_pct >= 0 ? VERDE_ACTIVO : ROJO_ALERTA,
                }}
              >
                {kpis.variacion_inscritos_pct >= 0 ? <TrendingUp size={14} /> : <TrendingDown size={14} />}
                {kpis.variacion_inscritos_pct >= 0 ? `+${kpis.variacion_inscritos_pct}%` : `${kpis.variacion_inscritos_pct}%`}
              </span>
            ) : null}
            <span style={{ color: "#64748b", fontSize: 11 }}>
              {kpis?.descripcion_variacion || "Estudiantes matriculados"}
            </span>
          </div>
        </div>

        {/* KPI 2: Total Abandonos */}
        <div style={{ ...cardStyle, borderLeft: `5px solid ${ROJO_ALERTA}` }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
            <div>
              <span style={labelStyle}>Total Abandonos</span>
              <p style={{ margin: "4px 0", fontSize: 28, fontWeight: 900, color: ROJO_ALERTA }}>
                {loadingResumen ? "..." : (kpis?.total_abandonos ?? 0).toLocaleString("es-BO")}
              </p>
            </div>
            <div style={{ background: "#fee2e2", padding: 10, borderRadius: 12, color: ROJO_ALERTA }}>
              <UserX size={22} />
            </div>
          </div>
          <p style={{ margin: "8px 0 0", fontSize: 11, color: "#64748b" }}>
            Abandonos institucionales registrados (excluye abandonos solo de materia)
          </p>
        </div>

        {/* KPI 2b: Egresados */}
        <div style={{ ...cardStyle, borderLeft: "5px solid #0d9488" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
            <div>
              <span style={labelStyle}>Egresados</span>
              <p style={{ margin: "4px 0", fontSize: 28, fontWeight: 900, color: "#0d9488" }}>
                {loadingResumen ? "..." : (kpis?.total_egresados ?? 0).toLocaleString("es-BO")}
              </p>
            </div>
            <div style={{ background: "#ccfbf1", padding: 10, borderRadius: 12, color: "#0d9488" }}>
              <GraduationCap size={22} />
            </div>
          </div>
          <p style={{ margin: "8px 0 0", fontSize: 11, color: "#64748b" }}>
            Estudiantes en estado Egresado que finalizaron sus estudios
          </p>
        </div>

        {/* KPI 3: Activos al Cierre */}
        <div style={{ ...cardStyle, borderLeft: `5px solid ${VERDE_ACTIVO}` }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
            <div>
              <span style={labelStyle}>Activos al Cierre</span>
              <p style={{ margin: "4px 0", fontSize: 28, fontWeight: 900, color: VERDE_ACTIVO }}>
                {loadingResumen ? "..." : (kpis?.activos_al_cierre ?? 0).toLocaleString("es-BO")}
              </p>
            </div>
            <div style={{ background: "#d1fae5", padding: 10, borderRadius: 12, color: VERDE_ACTIVO }}>
              <UserCheck size={22} />
            </div>
          </div>
          <p style={{ margin: "8px 0 0", fontSize: 11, color: "#64748b" }}>
            Estudiantes que conservaron su matrícula activa sin retiro definitivo
          </p>
        </div>

        {/* KPI 4: Carreras con Estudiantes */}
        <div style={{ ...cardStyle, borderLeft: `5px solid ${NARANJA}` }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
            <div>
              <span style={labelStyle}>Carreras con Alumnos</span>
              <p style={{ margin: "4px 0", fontSize: 28, fontWeight: 900, color: NARANJA }}>
                {loadingResumen ? "..." : (kpis?.carreras_con_estudiantes ?? 0)}
              </p>
            </div>
            <div style={{ background: "#ffedd5", padding: 10, borderRadius: 12, color: NARANJA }}>
              <GraduationCap size={22} />
            </div>
          </div>
          <p style={{ margin: "8px 0 0", fontSize: 11, color: "#64748b" }}>
            Programas académicos con matrícula efectiva en el período
          </p>
        </div>
      </div>

      {/* ── SECCIÓN DE GRÁFICOS ─────────────────────────────────────────────── */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(360px, 1fr))", gap: 20 }}>
        {/* GRÁFICO 1: Estudiantes por Carrera */}
        <div style={cardStyle}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
            <div>
              <h3 style={{ margin: 0, fontSize: 14, fontWeight: 900, color: AZUL, textTransform: "uppercase", letterSpacing: "0.08em" }}>
                Estudiantes por Carrera
              </h3>
              <p style={{ margin: "2px 0 0", fontSize: 11, color: "#64748b" }}>
                Haz clic en una barra para ver la nómina detallada en una ventana emergente
              </p>
            </div>
            {carrerasSeleccionadas.length > 0 && (
              <button
                type="button"
                onClick={() => setCarrerasSeleccionadas([])}
                style={{ fontSize: 11, fontWeight: 700, color: NARANJA, background: "none", border: "none", cursor: "pointer" }}
              >
                Limpiar filtro
              </button>
            )}
          </div>

          <div style={{ width: "100%", height: 260 }}>
            {loadingResumen ? (
              <div style={{ height: "100%", display: "flex", alignItems: "center", justifyContent: "center", color: "#94a3b8", fontSize: 13 }}>
                <Loader2 size={20} style={{ animation: "spin 1s linear infinite", marginRight: 8 }} /> Cargando gráfico...
              </div>
            ) : !resumen?.estudiantes_por_carrera.length ? (
              <div style={{ height: "100%", display: "flex", alignItems: "center", justifyContent: "center", color: "#94a3b8", fontSize: 13 }}>
                No hay carreras con estudiantes registrados para los filtros seleccionados.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={resumen.estudiantes_por_carrera}
                  margin={{ top: 10, right: 10, left: -20, bottom: 40 }}
                >
                  <XAxis
                    dataKey="carrera_nombre"
                    interval={0}
                    angle={-25}
                    textAnchor="end"
                    tick={{ fontSize: 10, fill: "#475569" }}
                    height={50}
                  />
                  <YAxis tick={{ fontSize: 11, fill: "#64748b" }} allowDecimals={false} />
                  <RechartsTooltip
                    formatter={(value: any) => [`${value} estudiante(s)`, "Matriculados"]}
                    labelFormatter={(label: any) => `Carrera: ${label}`}
                    contentStyle={{ borderRadius: 10, fontSize: 12, border: "1px solid #e2e8f0" }}
                  />
                  <Bar
                    dataKey="total_estudiantes"
                    radius={[6, 6, 0, 0]}
                    cursor="pointer"
                    onClick={(entry: any) => {
                      const item = entry?.payload ?? entry;
                      const cid = item?.carrera_id;
                      const cnom = item?.carrera_nombre;
                      if (cid) {
                        setCarreraModal({ id: cid, nombre: cnom || `Carrera ${cid}` });
                        setModalPeriodoId(0);
                        setModalTab("inscritos");
                        setModalSearch("");
                        setModalPage(1);
                        setCarrerasSeleccionadas([cid]);
                      }
                    }}
                  >
                    {resumen.estudiantes_por_carrera.map((entry, index) => (
                      <Cell
                        key={`cell-${entry.carrera_id}`}
                        cursor="pointer"
                        onClick={() => {
                          setCarreraModal({ id: entry.carrera_id, nombre: entry.carrera_nombre });
                          setModalPeriodoId(0);
                          setModalTab("inscritos");
                          setModalSearch("");
                          setModalPage(1);
                          setCarrerasSeleccionadas([entry.carrera_id]);
                        }}
                        fill={
                          carrerasSeleccionadas.includes(entry.carrera_id)
                            ? NARANJA
                            : BAR_COLORS[index % BAR_COLORS.length]
                        }
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        {/* GRÁFICO 2: Distribución del Estado Académico */}
        <div style={cardStyle}>
          <div style={{ marginBottom: 12 }}>
            <h3 style={{ margin: 0, fontSize: 14, fontWeight: 900, color: AZUL, textTransform: "uppercase", letterSpacing: "0.08em" }}>
              Distribución del Estado Académico
            </h3>
            <p style={{ margin: "2px 0 0", fontSize: 11, color: "#64748b" }}>
              Proporción de estudiantes activos al cierre, abandonos y egresados
            </p>
          </div>

          <div style={{ width: "100%", height: 260 }}>
            {loadingResumen ? (
              <div style={{ height: "100%", display: "flex", alignItems: "center", justifyContent: "center", color: "#94a3b8", fontSize: 13 }}>
                <Loader2 size={20} style={{ animation: "spin 1s linear infinite", marginRight: 8 }} /> Cargando gráfico...
              </div>
            ) : !resumen?.distribucion_estado.some((d) => d.cantidad > 0) ? (
              <div style={{ height: "100%", display: "flex", alignItems: "center", justifyContent: "center", color: "#94a3b8", fontSize: 13 }}>
                No hay datos de distribución disponibles.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={resumen.distribucion_estado}
                    dataKey="cantidad"
                    nameKey="estado"
                    cx="50%"
                    cy="45%"
                    innerRadius={55}
                    outerRadius={85}
                    paddingAngle={3}
                  >
                    {resumen.distribucion_estado.map((entry, idx) => (
                      <Cell key={`donut-${idx}`} fill={entry.color} />
                    ))}
                  </Pie>
                  <RechartsTooltip
                    formatter={(val: any, name: any, item: any) => [
                      `${val} estudiantes (${item.payload.porcentaje}%)`,
                      name,
                    ]}
                    contentStyle={{ borderRadius: 10, fontSize: 12, border: "1px solid #e2e8f0" }}
                  />
                  <Legend
                    verticalAlign="bottom"
                    iconType="circle"
                    wrapperStyle={{ fontSize: 11, paddingTop: 6 }}
                  />
                </PieChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>
      </div>

      </>
      )}

      {/* COMPARATIVA ACADÉMICA ENTRE PERÍODOS EN BARRAS */}
      {modo === "comparativa" && (
      <div style={{ ...cardStyle, background: "#fff" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 10, marginBottom: 16 }}>
          <div>
            <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 4 }}>
              <span
                style={{
                  background: NARANJA,
                  color: "#fff",
                  fontSize: 10,
                  fontWeight: 800,
                  padding: "2px 8px",
                  borderRadius: 6,
                  textTransform: "uppercase",
                  letterSpacing: "0.06em",
                }}
              >
                Comparativa en Barras
              </span>
              <span style={{ fontSize: 12, color: "#64748b", fontWeight: 700 }}>
                Evolución Académica entre Períodos
              </span>
            </div>
            <h3 style={{ margin: 0, fontSize: 16, fontWeight: 900, color: AZUL, textTransform: "uppercase", letterSpacing: "0.08em" }}>
              Comparativa de Estudiantes por Carrera y Período
            </h3>
            <p style={{ margin: "3px 0 0", fontSize: 12, color: "#64748b" }}>
              Compara dos períodos simultáneamente con filtros tipo check. Haz clic en cualquier barra para ver la nómina detallada en una ventana emergente.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              const win = window.open("", "_blank", "width=1200,height=800");
              if (!win) return;
              const comp1PeriodosPdf = filtrosCatalog.periodos
                .filter((p) => comp1PeriodoIds.includes(p.id))
                .map((p) => `${p.nombre}${p.modalidad_nombre ? ` — ${p.modalidad_nombre}` : ""}`);
              const comp2PeriodosPdf = filtrosCatalog.periodos
                .filter((p) => comp2PeriodoIds.includes(p.id))
                .map((p) => `${p.nombre}${p.modalidad_nombre ? ` — ${p.modalidad_nombre}` : ""}`);
              const escapeHtml = (value: string) =>
                value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
              const wrapSvgLabel = (label: string, maxLength: number) => {
                const lines: string[] = [];
                let line = "";
                for (const word of label.trim().split(/\s+/).filter(Boolean)) {
                  const parts = word.match(new RegExp(`.{1,${maxLength}}`, "g")) || [word];
                  for (const part of parts) {
                    if (line && `${line} ${part}`.length > maxLength) {
                      lines.push(line);
                      line = part;
                    } else {
                      line = line ? `${line} ${part}` : part;
                    }
                  }
                }
                if (line) lines.push(line);
                return lines.length > 0 ? lines : [""];
              };
              const renderTabla = (titulo: string, rows: typeof comp1DataFiltrada, colorBar: string, periodos: string[]) => {
                const tot = rows.reduce((s, x) => s + Number(x.total_estudiantes || 0), 0);
                const reg = rows.reduce((s, x) => s + Number(x.regulares ?? 0), 0);
                const bec = rows.reduce((s, x) => s + Number(x.becados ?? 0), 0);
                const aban = rows.reduce((s, x) => s + Number(x.abandonos ?? 0), 0);
                const cong = rows.reduce((s, x) => s + Number(x.congelados ?? 0), 0);
                const egr = rows.reduce((s, x) => s + Number(x.egresados ?? 0), 0);
                const periodosHtml = periodos.length
                  ? periodos.map((periodo) => `<li>${escapeHtml(periodo)}</li>`).join("")
                  : "<li>Sin período seleccionado</li>";
                const maxVal = Math.max(1, ...rows.map((r) => Number(r.total_estudiantes || 0)));
                const barW = rows.length > 0 ? Math.min(48, Math.floor(420 / rows.length) - 10) : 36;
                const svgW = Math.max(440, rows.length * (barW + 18) + 40);
                const labelsPorCarrera = rows.map((r) => wrapSvgLabel(r.carrera_nombre || "", 10));
                const svgH = Math.max(175, 143 + Math.max(1, ...labelsPorCarrera.map((lines) => lines.length)) * 10 + 5);
                const barsSvg = rows
                  .map((r, i) => {
                    const v = Number(r.total_estudiantes || 0);
                    const h = Math.round((v / maxVal) * 110);
                    const x = 28 + i * (barW + 18);
                    const y = 128 - h;
                    const labelLines = labelsPorCarrera[i]
                      .map((line, lineIndex) => `<tspan x="${x + barW / 2}" dy="${lineIndex === 0 ? 0 : 10}">${escapeHtml(line)}</tspan>`)
                      .join("");
                    return `
                      <rect x="${x}" y="${y}" width="${barW}" height="${h}" rx="4" fill="${i % 2 === 0 ? colorBar : "#1e3a5f"}" />
                      <text x="${x + barW / 2}" y="${y - 4}" text-anchor="middle" font-size="10" font-weight="700" fill="#0f172a">${v}</text>
                      <text x="${x + barW / 2}" y="144" text-anchor="middle" font-size="8" font-weight="600" fill="#475569">${labelLines}</text>
                    `;
                  })
                  .join("");
                const trs = rows
                  .map((r) => {
                    const v = Number(r.total_estudiantes || 0);
                    return `<tr><td style="font-weight:600">${r.carrera_nombre}</td><td style="text-align:center;font-weight:800;color:${colorBar}">${v}</td><td style="text-align:center">${Number(r.regulares ?? 0)}</td><td style="text-align:center">${Number(r.becados ?? 0)}</td><td style="text-align:center;color:#dc2626">${Number(r.abandonos ?? 0)}</td><td style="text-align:center;color:#0284c7">${Number(r.congelados ?? 0)}</td><td style="text-align:center;color:#0d9488;font-weight:700">${Number(r.egresados ?? 0)}</td></tr>`;
                  })
                  .join("");
                return `
                  <div style="flex:1;border:1px solid #cbd5e1;border-radius:12px;padding:12px;background:#fff">
                    <div style="display:flex;justify-content:space-between;align-items:center;border-bottom:2px solid ${colorBar};padding-bottom:6px;margin-bottom:10px">
                      <h2 style="font-size:13px;margin:0;color:#1e3a5f">${titulo}: Período Académico</h2>
                      <span style="font-size:10px;font-weight:700;color:${colorBar}">${rows.length} carrera(s)</span>
                    </div>
                    <div style="display:flex;gap:8px;align-items:flex-start;margin-bottom:10px;padding:7px 9px;border-left:4px solid ${colorBar};background:#f8fafc;border-radius:6px">
                      <strong style="flex-shrink:0;font-size:9px;color:#64748b">Períodos:</strong>
                      <ul style="display:flex;flex-direction:column;gap:3px;margin:0;padding-left:14px;font-size:10px;font-weight:700;color:#1e3a5f">
                        ${periodosHtml}
                      </ul>
                    </div>
                    <div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:8px;padding:8px;margin-bottom:10px;text-align:center">
                      <svg width="100%" height="${svgH}" viewBox="0 0 ${svgW} ${svgH}" preserveAspectRatio="xMidYMid meet">
                        <line x1="20" y1="128" x2="${svgW - 10}" y2="128" stroke="#cbd5e1" stroke-width="1" />
                        ${barsSvg || `<text x="${svgW / 2}" y="80" text-anchor="middle" font-size="11" fill="#94a3b8">Sin datos</text>`}
                      </svg>
                    </div>
                    <div style="display:grid;grid-template-columns:repeat(4,1fr);gap:6px;margin-bottom:10px;font-size:10px">
                      <div style="background:#f1f5f9;padding:6px 8px;border-radius:6px"><div style="color:#64748b;font-weight:700;font-size:8px">TOTAL INSCRIPTOS</div><div style="font-size:14px;font-weight:900">${tot}</div></div>
                      <div style="background:#e0f2fe;padding:6px 8px;border-radius:6px"><div style="color:#0284c7;font-weight:700;font-size:8px">REGULARES</div><div style="font-size:14px;font-weight:900;color:#0369a1">${reg}</div></div>
                      <div style="background:#ede9fe;padding:6px 8px;border-radius:6px"><div style="color:#7c3aed;font-weight:700;font-size:8px">BECADOS</div><div style="font-size:14px;font-weight:900;color:#6d28d9">${bec}</div></div>
                      <div style="background:#fee2e2;padding:6px 8px;border-radius:6px"><div style="color:#dc2626;font-weight:700;font-size:8px">ABANDONOS</div><div style="font-size:14px;font-weight:900;color:#b91c1c">${aban}</div></div>
                      <div style="background:#e0f2fe;padding:6px 8px;border-radius:6px"><div style="color:#0284c7;font-weight:700;font-size:8px">CONGELA (CONGELADO)</div><div style="font-size:14px;font-weight:900;color:#0369a1">${cong}</div></div>
                      <div style="background:#ccfbf1;padding:6px 8px;border-radius:6px"><div style="color:#0d9488;font-weight:700;font-size:8px">EGRESADOS</div><div style="font-size:14px;font-weight:900;color:#0f766e">${egr}</div></div>
                      <div style="background:#ccfbf1;padding:6px 8px;border-radius:6px"><div style="color:#0d9488;font-weight:700;font-size:8px">CARRERAS</div><div style="font-size:14px;font-weight:900;color:#0f766e">${rows.length}</div></div>
                    </div>
                    <table style="width:100%;border-collapse:collapse;font-size:10px">
                      <thead><tr style="background:#f8fafc"><th style="text-align:left;border-bottom:1px solid #cbd5e1;padding:5px">Carrera</th><th style="text-align:center;border-bottom:1px solid #cbd5e1;padding:5px">Total</th><th style="text-align:center;border-bottom:1px solid #cbd5e1;padding:5px">Reg.</th><th style="text-align:center;border-bottom:1px solid #cbd5e1;padding:5px">Bec.</th><th style="text-align:center;border-bottom:1px solid #cbd5e1;padding:5px">Aband.</th><th style="text-align:center;border-bottom:1px solid #cbd5e1;padding:5px">Cong.</th><th style="text-align:center;border-bottom:1px solid #cbd5e1;padding:5px">Egr.</th></tr></thead>
                      <tbody>${trs || "<tr><td colspan='7' style='text-align:center;padding:8px'>Sin datos</td></tr>"}</tbody>
                    </table>
                  </div>`;
              };
              win.document.write(`<!doctype html><html><head><title>Comparativa de Estudiantes</title>
                <style>@page{size:landscape;margin:10mm}*{box-sizing:border-box;-webkit-print-color-adjust:exact;print-color-adjust:exact}body{font-family:Arial,sans-serif;color:#0f172a;margin:0;background:#f8fafc}td{padding:4px 5px;border-bottom:1px solid #f1f5f9}</style>
              </head><body>
                <div style="background:#1e3a5f;color:#fff;padding:12px 16px;border-radius:10px;margin-bottom:12px;display:flex;justify-content:space-between;align-items:center;border-bottom:3px solid #ea580c">
                  <div>
                    <h1 style="font-size:15px;margin:0;letter-spacing:0.04em">TECBA — COMPARATIVA DE ESTUDIANTES POR CARRERA Y PERÍODO</h1>
                    <p style="font-size:10px;color:#cbd5e1;margin:2px 0 0">Reporte Comparativo Institucional</p>
                  </div>
                  <div style="font-size:10px;color:#e2e8f0">Emisión: ${new Date().toLocaleString("es-BO")}</div>
                </div>
                <div style="display:flex;gap:14px">${renderTabla("Gráfica Comparativa 1", comp1DataFiltrada, "#ea580c", comp1PeriodosPdf)}${renderTabla("Gráfica Comparativa 2", comp2DataFiltrada, "#0d9488", comp2PeriodosPdf)}</div>
                <script>window.onload=()=>{window.print();}</script>
              </body></html>`);
              win.document.close();
            }}
            style={{
              background: "#0d9488",
              color: "#fff",
              border: "none",
              borderRadius: 10,
              padding: "8px 14px",
              fontSize: 12,
              fontWeight: 800,
              cursor: "pointer",
              display: "inline-flex",
              alignItems: "center",
              gap: 6,
            }}
          >
            Exportar PDF (Horizontal)
          </button>
        </div>

        {/* Contenedor de Dos Gráficas de Barras */}
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(440px, 1fr))", gap: 20 }}>
          {/* ── PANEL COMPARATIVO 1 ── */}
          <div
            style={{
              border: "1px solid #e2e8f0",
              borderRadius: 16,
              padding: 16,
              background: "#fafbfc",
              display: "flex",
              flexDirection: "column",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 12, paddingBottom: 8, borderBottom: "1px solid #e2e8f0" }}>
              <span style={{ fontSize: 13, fontWeight: 900, color: AZUL, display: "flex", alignItems: "center", gap: 6 }}>
                <BarChart2 size={16} color={AZUL} /> Gráfica Comparativa 1
              </span>
              <span style={{ fontSize: 11, fontWeight: 800, color: NARANJA, background: "#fff7ed", padding: "2px 8px", borderRadius: 8, border: "1px solid #fed7aa" }}>
                {comp1PeriodoIds.length === 0
                  ? "Seleccionar Período"
                  : comp1PeriodoIds.length === 1
                    ? filtrosCatalog.periodos.find((p) => p.id === comp1PeriodoIds[0])?.nombre || "1 período"
                    : `${comp1PeriodoIds.length} períodos seleccionados`}
              </span>
            </div>

            {/* Selector de períodos para la Gráfica Comparativa 1 */}
            <div ref={comp1PeriodosDropdownRef} style={{ marginBottom: 12, position: "relative" }}>
              <label style={{ ...labelStyle, fontSize: 10.5, letterSpacing: "0.05em" }}>
                1. Período Académico ({comp1PeriodoIds.length} seleccionados):
              </label>
              <button
                type="button"
                onClick={() => setComp1PeriodosDropdownAbierto((abierto) => !abierto)}
                aria-expanded={comp1PeriodosDropdownAbierto}
                aria-haspopup="true"
                style={{ ...selectStyle, display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, padding: "8px 11px", fontSize: 12, fontWeight: 700, color: AZUL }}
              >
                <span style={{ display: "flex", alignItems: "center", gap: 8 }}>
                  <Calendar size={15} color="#0d9488" />
                  {comp1PeriodoIds.length === 0
                    ? "Seleccionar períodos"
                    : comp1PeriodoIds.length === filtrosCatalog.periodos.length
                      ? `Todos los períodos (${filtrosCatalog.periodos.length})`
                      : `${comp1PeriodoIds.length} período${comp1PeriodoIds.length === 1 ? "" : "s"} seleccionado${comp1PeriodoIds.length === 1 ? "" : "s"}`}
                </span>
                <ChevronDown size={15} color="#64748b" />
              </button>
              {comp1PeriodosDropdownAbierto && (
                <div style={{ position: "absolute", zIndex: 30, top: "calc(100% + 6px)", left: 0, right: 0, maxHeight: 300, overflowY: "auto", padding: "8px 12px 10px", border: "1px solid #e2e8f0", borderRadius: 14, background: "#fff", boxShadow: "0 16px 32px rgba(15, 23, 42, 0.16)" }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "3px 0 8px", borderBottom: "1px solid #f1f5f9" }}>
                    <button type="button" onClick={() => setComp1PeriodoIds(filtrosCatalog.periodos.map((p) => p.id))} style={{ border: "none", background: "none", color: "#0d9488", fontSize: 11, fontWeight: 800, cursor: "pointer", padding: 2 }}>Seleccionar todos</button>
                    <button type="button" onClick={() => setComp1PeriodoIds([])} style={{ border: "none", background: "none", color: "#64748b", fontSize: 11, fontWeight: 600, cursor: "pointer", padding: 2 }}>Limpiar</button>
                  </div>
                  {filtrosCatalog.periodos.map((periodo) => (
                    <label key={`comp1-p-${periodo.id}`} style={{ display: "flex", alignItems: "center", gap: 10, padding: "9px 2px", cursor: "pointer", borderBottom: "1px solid #f8fafc" }}>
                      <input type="checkbox" checked={comp1PeriodoIds.includes(periodo.id)} onChange={() => setComp1PeriodoIds((actuales) => actuales.includes(periodo.id) ? actuales.filter((id) => id !== periodo.id) : [...actuales, periodo.id])} style={{ width: 16, height: 16, accentColor: "#0d9488", flexShrink: 0, cursor: "pointer" }} />
                      <span style={{ display: "flex", flexDirection: "column", gap: 2, minWidth: 0, flex: 1 }}>
                        <span style={{ fontSize: 12, fontWeight: 700, color: "#0f172a" }}>{periodo.nombre}{periodo.actual ? " ★" : ""}</span>
                        <span style={{ fontSize: 10, color: "#94a3b8" }}>{periodo.codigo}</span>
                      </span>
                      {periodo.activo === false && <span style={{ fontSize: 9, color: "#64748b", fontWeight: 700 }}>Cerrado</span>}
                    </label>
                  ))}
                </div>
              )}
            </div>

            {/* Selector de carreras para la Gráfica Comparativa 1 */}
            <div ref={comp1CarrerasDropdownRef} style={{ marginBottom: 14, position: "relative" }}>
              <label style={{ ...labelStyle, fontSize: 10.5, letterSpacing: "0.05em" }}>
                2. Carreras del Período ({comp1CheckedIds.length} seleccionadas):
              </label>
              {loadingComp1 ? (
                <div style={{ fontSize: 11, color: "#94a3b8", padding: "6px 0" }}>
                  <Loader2 size={12} style={{ animation: "spin 1s linear infinite", display: "inline-block", marginRight: 6 }} />
                  Cargando carreras de este período...
                </div>
              ) : comp1Carreras.length === 0 ? (
                <div style={{ fontSize: 11, color: "#94a3b8", padding: "8px 12px", background: "#fff", borderRadius: 8, border: "1px dashed #cbd5e1" }}>
                  No se encontraron carreras con matrículas en este período.
                </div>
              ) : (
                <>
                  <button type="button" onClick={() => setComp1CarrerasDropdownAbierto((abierto) => !abierto)} aria-expanded={comp1CarrerasDropdownAbierto} aria-haspopup="true" style={{ ...selectStyle, display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, padding: "8px 11px", fontSize: 12, fontWeight: 700, color: AZUL }}>
                    <span style={{ display: "flex", alignItems: "center", gap: 8 }}>
                      <GraduationCap size={15} color="#0d9488" />
                      {comp1CheckedIds.length === 0 ? "Seleccionar carreras" : comp1CheckedIds.length === comp1Carreras.length ? `Todas las carreras (${comp1Carreras.length})` : `${comp1CheckedIds.length} carrera${comp1CheckedIds.length === 1 ? "" : "s"} seleccionada${comp1CheckedIds.length === 1 ? "" : "s"}`}
                    </span>
                    <ChevronDown size={15} color="#64748b" />
                  </button>
                  {comp1CarrerasDropdownAbierto && (
                    <div style={{ position: "absolute", zIndex: 30, top: "calc(100% + 6px)", left: 0, right: 0, maxHeight: 300, overflowY: "auto", padding: "8px 12px 10px", border: "1px solid #e2e8f0", borderRadius: 14, background: "#fff", boxShadow: "0 16px 32px rgba(15, 23, 42, 0.16)" }}>
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "3px 0 8px", borderBottom: "1px solid #f1f5f9" }}>
                        <button type="button" onClick={() => setComp1CheckedIds(comp1Carreras.map((c) => c.carrera_id))} style={{ border: "none", background: "none", color: "#0d9488", fontSize: 11, fontWeight: 800, cursor: "pointer", padding: 2 }}>Seleccionar todas</button>
                        <button type="button" onClick={() => setComp1CheckedIds([])} style={{ border: "none", background: "none", color: "#64748b", fontSize: 11, fontWeight: 600, cursor: "pointer", padding: 2 }}>Limpiar</button>
                      </div>
                      {comp1Carreras.map((carrera) => (
                        <label key={`comp1-c-${carrera.carrera_id}`} style={{ display: "flex", alignItems: "center", gap: 10, padding: "9px 2px", cursor: "pointer", borderBottom: "1px solid #f8fafc" }}>
                          <input type="checkbox" checked={comp1CheckedIds.includes(carrera.carrera_id)} onChange={() => setComp1CheckedIds((actuales) => actuales.includes(carrera.carrera_id) ? actuales.filter((id) => id !== carrera.carrera_id) : [...actuales, carrera.carrera_id])} style={{ width: 16, height: 16, accentColor: "#0d9488", flexShrink: 0, cursor: "pointer" }} />
                          <span style={{ flex: 1, fontSize: 12, fontWeight: 700, color: "#0f172a" }}>{carrera.carrera_nombre}</span>
                          <span style={{ color: "#64748b", fontSize: 10, fontWeight: 700 }}>{carrera.total_estudiantes}</span>
                        </label>
                      ))}
                    </div>
                  )}
                </>
              )}
            </div>

            {/* Gráfica de Barras 1 */}
            <div style={{ flex: 1, minHeight: 250, width: "100%", background: "#fff", borderRadius: 12, padding: 8, border: "1px solid #f1f5f9" }}>
              <p style={{ margin: "0 0 6px", fontSize: 10.5, color: "#94a3b8", textAlign: "center" }}>
                Haz clic en una barra para ver la nómina detallada en una ventana emergente
              </p>
              {loadingComp1 ? (
                <div style={{ height: 210, display: "flex", alignItems: "center", justifyContent: "center", color: "#94a3b8", fontSize: 11 }}>
                  <Loader2 size={16} style={{ animation: "spin 1s linear infinite", marginRight: 6 }} /> Cargando datos...
                </div>
              ) : comp1DataFiltrada.length === 0 ? (
                <div style={{ height: 210, display: "flex", alignItems: "center", justifyContent: "center", color: "#94a3b8", fontSize: 11, textAlign: "center", padding: 12 }}>
                  Marca al menos una carrera con el check para visualizar sus barras.
                </div>
              ) : (
                <ResponsiveContainer width="100%" height={220}>
                  <BarChart
                    data={comp1DataFiltrada}
                    margin={{ top: 10, right: 10, left: -20, bottom: 40 }}
                  >
                    <XAxis
                      dataKey="carrera_nombre"
                      interval={0}
                      angle={-25}
                      textAnchor="end"
                      tick={{ fontSize: 9, fill: "#475569" }}
                      height={50}
                    />
                    <YAxis tick={{ fontSize: 10, fill: "#64748b" }} allowDecimals={false} />
                    <RechartsTooltip
                      formatter={(val: any, _name: any, item: any) => [
                        `${val} estudiantes (Regulares: ${item.payload.regulares ?? 0}, Becados: ${item.payload.becados ?? 0}, Abandonos: ${item.payload.abandonos ?? 0}, Congelados: ${item.payload.congelados ?? 0}, Egresados: ${item.payload.egresados ?? 0})`,
                        "Total Matriculados",
                      ]}
                      labelFormatter={(l: any, payload: any) => {
                        const pList = payload?.[0]?.payload?.periodos_nombres as string[] | undefined;
                        return (
                          <div>
                            <div style={{ fontWeight: 800 }}>Carrera: {l}</div>
                            {pList && pList.length > 0 && (
                              <div style={{ fontSize: 11, color: "#0284c7", fontWeight: 700, marginTop: 2 }}>
                                Período Académico: {pList.join(", ")}
                              </div>
                            )}
                          </div>
                        );
                      }}
                      contentStyle={{ borderRadius: 10, fontSize: 11, border: "1px solid #e2e8f0" }}
                    />
                    <Bar
                      dataKey="total_estudiantes"
                      radius={[6, 6, 0, 0]}
                      cursor="pointer"
                      onClick={(entry: any) => {
                        const item = entry?.payload ?? entry;
                        if (item?.carrera_id) {
                          setCarreraModal({ id: item.carrera_id, nombre: item.carrera_nombre });
                          setModalPeriodoId(comp1PeriodoIds.length === 1 ? comp1PeriodoIds[0] : 0);
                          setModalTab("inscritos");
                          setModalSearch("");
                          setModalPage(1);
                        }
                      }}
                    >
                      {comp1DataFiltrada.map((entry, index) => (
                        <Cell
                          key={`cell-comp1-${entry.carrera_id}`}
                          cursor="pointer"
                          fill={BAR_COLORS[index % BAR_COLORS.length]}
                          onClick={() => {
                            setCarreraModal({ id: entry.carrera_id, nombre: entry.carrera_nombre });
                            setModalPeriodoId(comp1PeriodoIds.length === 1 ? comp1PeriodoIds[0] : 0);
                            setModalTab("inscritos");
                            setModalSearch("");
                            setModalPage(1);
                          }}
                        />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              )}
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(115px, 1fr))", gap: 8, marginTop: 12, paddingTop: 10, borderTop: "1px solid #e2e8f0" }}>
              <div style={{ background: "#fff", borderRadius: 10, padding: "8px 10px", border: "1px solid #e2e8f0" }}>
                <div style={{ fontSize: 10, fontWeight: 700, color: "#64748b", textTransform: "uppercase" }}>Total Inscriptos</div>
                <div style={{ fontSize: 16, fontWeight: 900, color: "#0f172a" }}>{comp1DataFiltrada.reduce((s, x) => s + Number(x.total_estudiantes || 0), 0)}</div>
              </div>
              <div style={{ background: "#fff", borderRadius: 10, padding: "8px 10px", border: "1px solid #e2e8f0" }}>
                <div style={{ fontSize: 10, fontWeight: 700, color: "#0284c7", textTransform: "uppercase" }}>Regulares</div>
                <div style={{ fontSize: 16, fontWeight: 900, color: "#0369a1" }}>{comp1DataFiltrada.reduce((s, x) => s + Number(x.regulares ?? 0), 0)}</div>
              </div>
              <div style={{ background: "#fff", borderRadius: 10, padding: "8px 10px", border: "1px solid #e2e8f0" }}>
                <div style={{ fontSize: 10, fontWeight: 700, color: "#7c3aed", textTransform: "uppercase" }}>Becados</div>
                <div style={{ fontSize: 16, fontWeight: 900, color: "#6d28d9" }}>{comp1DataFiltrada.reduce((s, x) => s + Number(x.becados ?? 0), 0)}</div>
              </div>
              <div style={{ background: "#fff", borderRadius: 10, padding: "8px 10px", border: "1px solid #fecaca" }}>
                <div style={{ fontSize: 10, fontWeight: 700, color: ROJO_ALERTA, textTransform: "uppercase" }}>Abandonos</div>
                <div style={{ fontSize: 16, fontWeight: 900, color: "#b91c1c" }}>{comp1DataFiltrada.reduce((s, x) => s + Number(x.abandonos ?? 0), 0)}</div>
              </div>
              <div style={{ background: "#fff", borderRadius: 10, padding: "8px 10px", border: "1px solid #bae6fd" }}>
                <div style={{ fontSize: 10, fontWeight: 700, color: "#0284c7", textTransform: "uppercase" }}>Congela (Congelado)</div>
                <div style={{ fontSize: 16, fontWeight: 900, color: "#0369a1" }}>{comp1DataFiltrada.reduce((s, x) => s + Number(x.congelados ?? 0), 0)}</div>
              </div>
              <div style={{ background: "#fff", borderRadius: 10, padding: "8px 10px", border: "1px solid #99f6e4" }}>
                <div style={{ fontSize: 10, fontWeight: 700, color: "#0d9488", textTransform: "uppercase" }}>Egresados</div>
                <div style={{ fontSize: 16, fontWeight: 900, color: "#0f766e" }}>{comp1DataFiltrada.reduce((s, x) => s + Number(x.egresados ?? 0), 0)}</div>
              </div>
              <div style={{ background: "#fff", borderRadius: 10, padding: "8px 10px", border: "1px solid #e2e8f0" }}>
                <div style={{ fontSize: 10, fontWeight: 700, color: "#0d9488", textTransform: "uppercase" }}>Carreras</div>
                <div style={{ fontSize: 16, fontWeight: 900, color: "#0f766e" }}>{comp1DataFiltrada.length}</div>
              </div>
            </div>
            {comp1DataFiltrada.length > 0 && (
              <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginTop: 8 }}>
                {comp1DataFiltrada.map((c) => (
                  <span key={c.carrera_nombre} style={{ fontSize: 11, fontWeight: 700, background: "#fff", border: "1px solid #e2e8f0", borderRadius: 8, padding: "4px 8px", color: "#334155" }}>
                    {c.carrera_nombre}: <strong style={{ color: NARANJA }}>{c.total_estudiantes}</strong>
                  </span>
                ))}
              </div>
            )}
          </div>

          {/* ── PANEL COMPARATIVO 2 ── */}
          <div
            style={{
              border: "1px solid #e2e8f0",
              borderRadius: 16,
              padding: 16,
              background: "#fafbfc",
              display: "flex",
              flexDirection: "column",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 12, paddingBottom: 8, borderBottom: "1px solid #e2e8f0" }}>
              <span style={{ fontSize: 13, fontWeight: 900, color: AZUL, display: "flex", alignItems: "center", gap: 6 }}>
                <BarChart2 size={16} color={NARANJA} /> Gráfica Comparativa 2
              </span>
              <span style={{ fontSize: 11, fontWeight: 800, color: AZUL, background: "#eff6ff", padding: "2px 8px", borderRadius: 8, border: "1px solid #bfdbfe" }}>
                {comp2PeriodoIds.length === 0
                  ? "Seleccionar Período"
                  : comp2PeriodoIds.length === 1
                    ? filtrosCatalog.periodos.find((p) => p.id === comp2PeriodoIds[0])?.nombre || "1 período"
                    : `${comp2PeriodoIds.length} períodos seleccionados`}
              </span>
            </div>

            {/* Selector de períodos para la Gráfica Comparativa 2 */}
            <div ref={comp2PeriodosDropdownRef} style={{ marginBottom: 12, position: "relative" }}>
              <label style={{ ...labelStyle, fontSize: 10.5, letterSpacing: "0.05em" }}>
                1. Período Académico ({comp2PeriodoIds.length} seleccionados):
              </label>
              <button
                type="button"
                onClick={() => setComp2PeriodosDropdownAbierto((abierto) => !abierto)}
                aria-expanded={comp2PeriodosDropdownAbierto}
                aria-haspopup="true"
                style={{ ...selectStyle, display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, padding: "8px 11px", fontSize: 12, fontWeight: 700, color: AZUL }}
              >
                <span style={{ display: "flex", alignItems: "center", gap: 8 }}>
                  <Calendar size={15} color="#0d9488" />
                  {comp2PeriodoIds.length === 0
                    ? "Seleccionar períodos"
                    : comp2PeriodoIds.length === filtrosCatalog.periodos.length
                      ? `Todos los períodos (${filtrosCatalog.periodos.length})`
                      : `${comp2PeriodoIds.length} período${comp2PeriodoIds.length === 1 ? "" : "s"} seleccionado${comp2PeriodoIds.length === 1 ? "" : "s"}`}
                </span>
                <ChevronDown size={15} color="#64748b" />
              </button>
              {comp2PeriodosDropdownAbierto && (
                <div style={{ position: "absolute", zIndex: 30, top: "calc(100% + 6px)", left: 0, right: 0, maxHeight: 300, overflowY: "auto", padding: "8px 12px 10px", border: "1px solid #e2e8f0", borderRadius: 14, background: "#fff", boxShadow: "0 16px 32px rgba(15, 23, 42, 0.16)" }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "3px 0 8px", borderBottom: "1px solid #f1f5f9" }}>
                    <button type="button" onClick={() => setComp2PeriodoIds(filtrosCatalog.periodos.map((p) => p.id))} style={{ border: "none", background: "none", color: "#0d9488", fontSize: 11, fontWeight: 800, cursor: "pointer", padding: 2 }}>Seleccionar todos</button>
                    <button type="button" onClick={() => setComp2PeriodoIds([])} style={{ border: "none", background: "none", color: "#64748b", fontSize: 11, fontWeight: 600, cursor: "pointer", padding: 2 }}>Limpiar</button>
                  </div>
                  {filtrosCatalog.periodos.map((periodo) => (
                    <label key={`comp2-p-${periodo.id}`} style={{ display: "flex", alignItems: "center", gap: 10, padding: "9px 2px", cursor: "pointer", borderBottom: "1px solid #f8fafc" }}>
                      <input type="checkbox" checked={comp2PeriodoIds.includes(periodo.id)} onChange={() => setComp2PeriodoIds((actuales) => actuales.includes(periodo.id) ? actuales.filter((id) => id !== periodo.id) : [...actuales, periodo.id])} style={{ width: 16, height: 16, accentColor: "#0d9488", flexShrink: 0, cursor: "pointer" }} />
                      <span style={{ display: "flex", flexDirection: "column", gap: 2, minWidth: 0, flex: 1 }}>
                        <span style={{ fontSize: 12, fontWeight: 700, color: "#0f172a" }}>{periodo.nombre}{periodo.actual ? " ★" : ""}</span>
                        <span style={{ fontSize: 10, color: "#94a3b8" }}>{periodo.codigo}</span>
                      </span>
                      {periodo.activo === false && <span style={{ fontSize: 9, color: "#64748b", fontWeight: 700 }}>Cerrado</span>}
                    </label>
                  ))}
                </div>
              )}
            </div>

            {/* Selector de carreras para la Gráfica Comparativa 2 */}
            <div ref={comp2CarrerasDropdownRef} style={{ marginBottom: 14, position: "relative" }}>
              <label style={{ ...labelStyle, fontSize: 10.5, letterSpacing: "0.05em" }}>
                2. Carreras del Período ({comp2CheckedIds.length} seleccionadas):
              </label>
              {loadingComp2 ? (
                <div style={{ fontSize: 11, color: "#94a3b8", padding: "6px 0" }}>
                  <Loader2 size={12} style={{ animation: "spin 1s linear infinite", display: "inline-block", marginRight: 6 }} />
                  Cargando carreras de este período...
                </div>
              ) : comp2Carreras.length === 0 ? (
                <div style={{ fontSize: 11, color: "#94a3b8", padding: "8px 12px", background: "#fff", borderRadius: 8, border: "1px dashed #cbd5e1" }}>
                  No se encontraron carreras con matrículas en este período.
                </div>
              ) : (
                <>
                  <button type="button" onClick={() => setComp2CarrerasDropdownAbierto((abierto) => !abierto)} aria-expanded={comp2CarrerasDropdownAbierto} aria-haspopup="true" style={{ ...selectStyle, display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, padding: "8px 11px", fontSize: 12, fontWeight: 700, color: AZUL }}>
                    <span style={{ display: "flex", alignItems: "center", gap: 8 }}>
                      <GraduationCap size={15} color="#0d9488" />
                      {comp2CheckedIds.length === 0 ? "Seleccionar carreras" : comp2CheckedIds.length === comp2Carreras.length ? `Todas las carreras (${comp2Carreras.length})` : `${comp2CheckedIds.length} carrera${comp2CheckedIds.length === 1 ? "" : "s"} seleccionada${comp2CheckedIds.length === 1 ? "" : "s"}`}
                    </span>
                    <ChevronDown size={15} color="#64748b" />
                  </button>
                  {comp2CarrerasDropdownAbierto && (
                    <div style={{ position: "absolute", zIndex: 30, top: "calc(100% + 6px)", left: 0, right: 0, maxHeight: 300, overflowY: "auto", padding: "8px 12px 10px", border: "1px solid #e2e8f0", borderRadius: 14, background: "#fff", boxShadow: "0 16px 32px rgba(15, 23, 42, 0.16)" }}>
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "3px 0 8px", borderBottom: "1px solid #f1f5f9" }}>
                        <button type="button" onClick={() => setComp2CheckedIds(comp2Carreras.map((c) => c.carrera_id))} style={{ border: "none", background: "none", color: "#0d9488", fontSize: 11, fontWeight: 800, cursor: "pointer", padding: 2 }}>Seleccionar todas</button>
                        <button type="button" onClick={() => setComp2CheckedIds([])} style={{ border: "none", background: "none", color: "#64748b", fontSize: 11, fontWeight: 600, cursor: "pointer", padding: 2 }}>Limpiar</button>
                      </div>
                      {comp2Carreras.map((carrera) => (
                        <label key={`comp2-c-${carrera.carrera_id}`} style={{ display: "flex", alignItems: "center", gap: 10, padding: "9px 2px", cursor: "pointer", borderBottom: "1px solid #f8fafc" }}>
                          <input type="checkbox" checked={comp2CheckedIds.includes(carrera.carrera_id)} onChange={() => setComp2CheckedIds((actuales) => actuales.includes(carrera.carrera_id) ? actuales.filter((id) => id !== carrera.carrera_id) : [...actuales, carrera.carrera_id])} style={{ width: 16, height: 16, accentColor: "#0d9488", flexShrink: 0, cursor: "pointer" }} />
                          <span style={{ flex: 1, fontSize: 12, fontWeight: 700, color: "#0f172a" }}>{carrera.carrera_nombre}</span>
                          <span style={{ color: "#64748b", fontSize: 10, fontWeight: 700 }}>{carrera.total_estudiantes}</span>
                        </label>
                      ))}
                    </div>
                  )}
                </>
              )}
            </div>

            {/* Gráfica de Barras 2 */}
            <div style={{ flex: 1, minHeight: 250, width: "100%", background: "#fff", borderRadius: 12, padding: 8, border: "1px solid #f1f5f9" }}>
              <p style={{ margin: "0 0 6px", fontSize: 10.5, color: "#94a3b8", textAlign: "center" }}>
                Haz clic en una barra para ver la nómina detallada en una ventana emergente
              </p>
              {loadingComp2 ? (
                <div style={{ height: 210, display: "flex", alignItems: "center", justifyContent: "center", color: "#94a3b8", fontSize: 11 }}>
                  <Loader2 size={16} style={{ animation: "spin 1s linear infinite", marginRight: 6 }} /> Cargando datos...
                </div>
              ) : comp2DataFiltrada.length === 0 ? (
                <div style={{ height: 210, display: "flex", alignItems: "center", justifyContent: "center", color: "#94a3b8", fontSize: 11, textAlign: "center", padding: 12 }}>
                  Marca al menos una carrera con el check para visualizar sus barras.
                </div>
              ) : (
                <ResponsiveContainer width="100%" height={220}>
                  <BarChart
                    data={comp2DataFiltrada}
                    margin={{ top: 10, right: 10, left: -20, bottom: 40 }}
                  >
                    <XAxis
                      dataKey="carrera_nombre"
                      interval={0}
                      angle={-25}
                      textAnchor="end"
                      tick={{ fontSize: 9, fill: "#475569" }}
                      height={50}
                    />
                    <YAxis tick={{ fontSize: 10, fill: "#64748b" }} allowDecimals={false} />
                    <RechartsTooltip
                      formatter={(val: any, _name: any, item: any) => [
                        `${val} estudiantes (Regulares: ${item.payload.regulares ?? 0}, Becados: ${item.payload.becados ?? 0}, Abandonos: ${item.payload.abandonos ?? 0}, Congelados: ${item.payload.congelados ?? 0}, Egresados: ${item.payload.egresados ?? 0})`,
                        "Total Matriculados",
                      ]}
                      labelFormatter={(l: any, payload: any) => {
                        const pList = payload?.[0]?.payload?.periodos_nombres as string[] | undefined;
                        return (
                          <div>
                            <div style={{ fontWeight: 800 }}>Carrera: {l}</div>
                            {pList && pList.length > 0 && (
                              <div style={{ fontSize: 11, color: "#0284c7", fontWeight: 700, marginTop: 2 }}>
                                Período Académico: {pList.join(", ")}
                              </div>
                            )}
                          </div>
                        );
                      }}
                      contentStyle={{ borderRadius: 10, fontSize: 11, border: "1px solid #e2e8f0" }}
                    />
                    <Bar
                      dataKey="total_estudiantes"
                      radius={[6, 6, 0, 0]}
                      cursor="pointer"
                      onClick={(entry: any) => {
                        const item = entry?.payload ?? entry;
                        if (item?.carrera_id) {
                          setCarreraModal({ id: item.carrera_id, nombre: item.carrera_nombre });
                          setModalPeriodoId(comp2PeriodoIds.length === 1 ? comp2PeriodoIds[0] : 0);
                          setModalTab("inscritos");
                          setModalSearch("");
                          setModalPage(1);
                        }
                      }}
                    >
                      {comp2DataFiltrada.map((entry, index) => (
                        <Cell
                          key={`cell-comp2-${entry.carrera_id}`}
                          cursor="pointer"
                          fill={BAR_COLORS[(index + 3) % BAR_COLORS.length]}
                          onClick={() => {
                            setCarreraModal({ id: entry.carrera_id, nombre: entry.carrera_nombre });
                            setModalPeriodoId(comp2PeriodoIds.length === 1 ? comp2PeriodoIds[0] : 0);
                            setModalTab("inscritos");
                            setModalSearch("");
                            setModalPage(1);
                          }}
                        />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              )}
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(115px, 1fr))", gap: 8, marginTop: 12, paddingTop: 10, borderTop: "1px solid #e2e8f0" }}>
              <div style={{ background: "#fff", borderRadius: 10, padding: "8px 10px", border: "1px solid #e2e8f0" }}>
                <div style={{ fontSize: 10, fontWeight: 700, color: "#64748b", textTransform: "uppercase" }}>Total Inscriptos</div>
                <div style={{ fontSize: 16, fontWeight: 900, color: "#0f172a" }}>{comp2DataFiltrada.reduce((s, x) => s + Number(x.total_estudiantes || 0), 0)}</div>
              </div>
              <div style={{ background: "#fff", borderRadius: 10, padding: "8px 10px", border: "1px solid #e2e8f0" }}>
                <div style={{ fontSize: 10, fontWeight: 700, color: "#0284c7", textTransform: "uppercase" }}>Regulares</div>
                <div style={{ fontSize: 16, fontWeight: 900, color: "#0369a1" }}>{comp2DataFiltrada.reduce((s, x) => s + Number(x.regulares ?? 0), 0)}</div>
              </div>
              <div style={{ background: "#fff", borderRadius: 10, padding: "8px 10px", border: "1px solid #e2e8f0" }}>
                <div style={{ fontSize: 10, fontWeight: 700, color: "#7c3aed", textTransform: "uppercase" }}>Becados</div>
                <div style={{ fontSize: 16, fontWeight: 900, color: "#6d28d9" }}>{comp2DataFiltrada.reduce((s, x) => s + Number(x.becados ?? 0), 0)}</div>
              </div>
              <div style={{ background: "#fff", borderRadius: 10, padding: "8px 10px", border: "1px solid #fecaca" }}>
                <div style={{ fontSize: 10, fontWeight: 700, color: ROJO_ALERTA, textTransform: "uppercase" }}>Abandonos</div>
                <div style={{ fontSize: 16, fontWeight: 900, color: "#b91c1c" }}>{comp2DataFiltrada.reduce((s, x) => s + Number(x.abandonos ?? 0), 0)}</div>
              </div>
              <div style={{ background: "#fff", borderRadius: 10, padding: "8px 10px", border: "1px solid #bae6fd" }}>
                <div style={{ fontSize: 10, fontWeight: 700, color: "#0284c7", textTransform: "uppercase" }}>Congela (Congelado)</div>
                <div style={{ fontSize: 16, fontWeight: 900, color: "#0369a1" }}>{comp2DataFiltrada.reduce((s, x) => s + Number(x.congelados ?? 0), 0)}</div>
              </div>
              <div style={{ background: "#fff", borderRadius: 10, padding: "8px 10px", border: "1px solid #99f6e4" }}>
                <div style={{ fontSize: 10, fontWeight: 700, color: "#0d9488", textTransform: "uppercase" }}>Egresados</div>
                <div style={{ fontSize: 16, fontWeight: 900, color: "#0f766e" }}>{comp2DataFiltrada.reduce((s, x) => s + Number(x.egresados ?? 0), 0)}</div>
              </div>
              <div style={{ background: "#fff", borderRadius: 10, padding: "8px 10px", border: "1px solid #e2e8f0" }}>
                <div style={{ fontSize: 10, fontWeight: 700, color: "#0d9488", textTransform: "uppercase" }}>Carreras</div>
                <div style={{ fontSize: 16, fontWeight: 900, color: "#0f766e" }}>{comp2DataFiltrada.length}</div>
              </div>
            </div>
            {comp2DataFiltrada.length > 0 && (
              <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginTop: 8 }}>
                {comp2DataFiltrada.map((c) => (
                  <span key={c.carrera_nombre} style={{ fontSize: 11, fontWeight: 700, background: "#fff", border: "1px solid #e2e8f0", borderRadius: 8, padding: "4px 8px", color: "#334155" }}>
                    {c.carrera_nombre}: <strong style={{ color: AZUL }}>{c.total_estudiantes}</strong>
                  </span>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
      )}

      {/* ── VENTANA MODAL: DETALLE DE ESTUDIANTES POR CARRERA ───────────────── */}
      {carreraModal && (
        <div
          style={{
            position: "fixed",
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            backgroundColor: "rgba(15, 23, 42, 0.65)",
            backdropFilter: "blur(4px)",
            zIndex: 9999,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: 16,
          }}
          onClick={(e) => {
            if (e.target === e.currentTarget) setCarreraModal(null);
          }}
        >
          <div
            style={{
              backgroundColor: "#fff",
              borderRadius: 20,
              width: "100%",
              maxWidth: 1050,
              maxHeight: "92vh",
              display: "flex",
              flexDirection: "column",
              boxShadow: "0 25px 50px -12px rgba(0, 0, 0, 0.25)",
              overflow: "hidden",
              border: "1px solid #e2e8f0",
            }}
          >
            {/* Cabecera del Modal con estilo institucional */}
            <div
              style={{
                padding: "20px 24px",
                background: "linear-gradient(135deg, #1e3a5f 0%, #2b4c7e 100%)",
                color: "#fff",
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
              }}
            >
              <div>
                <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 4 }}>
                  <span
                    style={{
                      fontSize: 10,
                      fontWeight: 800,
                      letterSpacing: "0.14em",
                      textTransform: "uppercase",
                      background: NARANJA,
                      color: "#fff",
                      padding: "3px 10px",
                      borderRadius: 20,
                    }}
                  >
                    Detalle de Estudiantes
                  </span>
                  <span style={{ fontSize: 12, color: "#cbd5e1" }}>
                    {modalPeriodoId > 0
                      ? filtrosCatalog.periodos.find((p) => p.id === modalPeriodoId)?.nombre
                      : `${periodosSeleccionados.length} período${periodosSeleccionados.length === 1 ? "" : "s"} seleccionado${periodosSeleccionados.length === 1 ? "" : "s"}`}
                  </span>
                </div>
                <h3 style={{ margin: 0, fontSize: 18, fontWeight: 900, color: "#fff" }}>
                  {carreraModal.nombre}
                </h3>
              </div>

              <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                {/* Botón Exportar PDF */}
                <button
                  type="button"
                  onClick={handleModalExportPdf}
                  disabled={modalExportingPdf || loadingModal}
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: 6,
                    padding: "7px 14px",
                    borderRadius: 10,
                    fontSize: 12,
                    fontWeight: 800,
                    border: "none",
                    cursor: modalExportingPdf ? "not-allowed" : "pointer",
                    background: modalExportingPdf ? "#cbd5e1" : NARANJA,
                    color: "#fff",
                    boxShadow: "0 2px 6px rgba(0,0,0,0.15)",
                  }}
                >
                  {modalExportingPdf ? (
                    <Loader2 size={13} style={{ animation: "spin 1s linear infinite" }} />
                  ) : (
                    <FileText size={13} />
                  )}
                  Exportar PDF
                </button>

                {/* Botón Exportar Excel */}
                <button
                  type="button"
                  onClick={handleModalExportExcel}
                  disabled={modalExportingExcel || loadingModal}
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: 6,
                    padding: "7px 14px",
                    borderRadius: 10,
                    fontSize: 12,
                    fontWeight: 800,
                    border: "none",
                    cursor: modalExportingExcel ? "not-allowed" : "pointer",
                    background: modalExportingExcel ? "#cbd5e1" : "#059669",
                    color: "#fff",
                    boxShadow: "0 2px 6px rgba(0,0,0,0.15)",
                  }}
                >
                  {modalExportingExcel ? (
                    <Loader2 size={13} style={{ animation: "spin 1s linear infinite" }} />
                  ) : (
                    <FileSpreadsheet size={13} />
                  )}
                  Exportar Excel
                </button>

                {/* Botón Cerrar */}
                <button
                  type="button"
                  onClick={() => setCarreraModal(null)}
                  style={{
                    background: "rgba(255, 255, 255, 0.15)",
                    border: "none",
                    borderRadius: 10,
                    width: 34,
                    height: 34,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    color: "#fff",
                    cursor: "pointer",
                    marginLeft: 6,
                  }}
                >
                  <X size={18} />
                </button>
              </div>
            </div>

            {/* Pestañas y Filtros dentro del Modal */}
            <div style={{ padding: "16px 24px 12px 24px", borderBottom: "1px solid #e2e8f0", background: "#fff" }}>
              {/* Pestañas de Estados */}
              <div style={{ display: "flex", gap: 6, marginBottom: 14, flexWrap: "wrap" }}>
                {[
                  { key: "inscritos", label: "Inscritos", icon: Users, color: AZUL },
                  { key: "abandonos", label: "Abandonos", icon: UserX, color: ROJO_ALERTA },
                  { key: "activos", label: "Activos al Cierre", icon: UserCheck, color: VERDE_ACTIVO },
                  { key: "egresados", label: "Egresados", icon: GraduationCap, color: "#0d9488" },
                  { key: "congelados", label: "Congela (Congelado)", icon: Snowflake, color: "#0284c7" },
                  { key: "retirados", label: "Retirado", icon: UserX, color: "#d97706" },
                  { key: "inactivos", label: "Inactivo (Faltas)", icon: ShieldAlert, color: "#64748b" },
                  { key: "licencias", label: "Licencia Temporal", icon: Clock, color: "#8b5cf6" },
                ].map(({ key, label, icon: Icon, color }) => {
                  const active = modalTab === key;
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => {
                        setModalTab(key as TipoEstudiante);
                        setModalPage(1);
                      }}
                      style={{
                        display: "inline-flex",
                        alignItems: "center",
                        gap: 6,
                        padding: "7px 14px",
                        borderRadius: 10,
                        fontSize: 11.5,
                        fontWeight: 800,
                        border: "none",
                        cursor: "pointer",
                        background: active ? color : "#f1f5f9",
                        color: active ? "#fff" : "#475569",
                        transition: "all 0.15s ease",
                      }}
                    >
                      <Icon size={13} />
                      {label}
                    </button>
                  );
                })}
              </div>

              {/* Fila de Controles: Selector de Período Académico + Buscador */}
              <div style={{ display: "flex", alignItems: "center", gap: 14, flexWrap: "wrap" }}>
                {/* Selector de Período Académico dentro del modal */}
                <div style={{ display: "flex", alignItems: "center", gap: 8, minWidth: 260 }}>
                  <Calendar size={15} color={NARANJA} />
                  <label style={{ fontSize: 11, fontWeight: 800, textTransform: "uppercase", color: "#64748b", letterSpacing: "0.06em", whiteSpace: "nowrap" }}>
                    Período:
                  </label>
                  <select
                    value={modalPeriodoId}
                    onChange={(e) => {
                      setModalPeriodoId(Number(e.target.value));
                      setModalPage(1);
                    }}
                    style={{
                      padding: "7px 10px",
                      borderRadius: 10,
                      fontSize: 12,
                      border: "1px solid #cbd5e1",
                      background: "#fff",
                      color: "#0f172a",
                      cursor: "pointer",
                      outline: "none",
                      flex: 1,
                    }}
                  >
                    <option value={0}>Períodos seleccionados en el reporte</option>
                    {filtrosCatalog.periodos.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.nombre} {p.actual ? "★ (Actual)" : p.activo === false ? "(Cerrado)" : ""}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Barra de Búsqueda */}
                <div style={{ position: "relative", flex: 1, minWidth: 240, maxWidth: 360 }}>
                  <Search
                    size={14}
                    style={{ position: "absolute", left: 12, top: "50%", transform: "translateY(-50%)", color: "#94a3b8" }}
                  />
                  <input
                    type="text"
                    value={modalSearch}
                    onChange={(e) => {
                      setModalSearch(e.target.value);
                      setModalPage(1);
                    }}
                    placeholder="Buscar por estudiante, código o C.I..."
                    style={{
                      width: "100%",
                      padding: "7px 12px 7px 34px",
                      borderRadius: 10,
                      fontSize: 12,
                      border: "1px solid #cbd5e1",
                      outline: "none",
                    }}
                  />
                  {modalSearch && (
                    <button
                      type="button"
                      onClick={() => {
                        setModalSearch("");
                        setModalPage(1);
                      }}
                      style={{
                        position: "absolute",
                        right: 10,
                        top: "50%",
                        transform: "translateY(-50%)",
                        border: "none",
                        background: "none",
                        color: "#94a3b8",
                        cursor: "pointer",
                      }}
                    >
                      <X size={13} />
                    </button>
                  )}
                </div>

                <div style={{ fontSize: 12, color: "#64748b", marginLeft: "auto", whiteSpace: "nowrap" }}>
                  Total: <strong>{estudiantesModalFiltrados.length.toLocaleString("es-BO")}</strong> registros
                </div>
              </div>
            </div>

            {/* Contenido de la Tabla Modal (con columnas completas: Turno, N° Matrícula, Fecha, etc.) */}
            <div style={{ flex: 1, overflowY: "auto", padding: "16px 24px" }}>
              {loadingModal ? (
                <div style={{ padding: "48px 16px", textAlign: "center", color: "#64748b" }}>
                  <Loader2 size={24} style={{ animation: "spin 1s linear infinite", display: "inline-block", marginRight: 8 }} />
                  Cargando nómina de estudiantes...
                </div>
              ) : estudiantesModalFiltrados.length === 0 ? (
                <div style={{ padding: "48px 16px", textAlign: "center", color: "#94a3b8", fontSize: 13 }}>
                  No se encontraron estudiantes para los filtros seleccionados en esta carrera.
                </div>
              ) : (
                <div style={{ overflowX: "auto", border: "1px solid #f1f5f9", borderRadius: 12 }}>
                  <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 12 }}>
                    <thead>
                      <tr style={{ background: "#f8fafc", textAlign: "left", color: "#64748b", textTransform: "uppercase", fontSize: 10, letterSpacing: "0.1em" }}>
                        <th style={{ padding: "10px 14px", borderBottom: "1px solid #e2e8f0" }}>Estudiante</th>
                        <th style={{ padding: "10px 14px", borderBottom: "1px solid #e2e8f0" }}>Código</th>
                        {modalTab !== "abandonos" && (
                          <th style={{ padding: "10px 14px", borderBottom: "1px solid #e2e8f0" }}>C.I.</th>
                        )}
                        <th style={{ padding: "10px 14px", borderBottom: "1px solid #e2e8f0" }}>Carrera</th>
                        <th style={{ padding: "10px 14px", borderBottom: "1px solid #e2e8f0" }}>Período</th>
                        <th style={{ padding: "10px 14px", borderBottom: "1px solid #e2e8f0" }}>Turno</th>
                        {modalTab === "inscritos" && (
                          <>
                            <th style={{ padding: "10px 14px", borderBottom: "1px solid #e2e8f0" }}>N° Matrícula</th>
                            <th style={{ padding: "10px 14px", borderBottom: "1px solid #e2e8f0" }}>Fecha Matrícula</th>
                          </>
                        )}
                        {modalTab === "abandonos" && (
                          <>
                            <th style={{ padding: "10px 14px", borderBottom: "1px solid #e2e8f0" }}>Motivo</th>
                            <th style={{ padding: "10px 14px", borderBottom: "1px solid #e2e8f0" }}>Fecha Abandono</th>
                            <th style={{ padding: "10px 14px", borderBottom: "1px solid #e2e8f0" }}>Tipo</th>
                          </>
                        )}
                        {["activos", "egresados", "congelados", "retirados", "inactivos", "licencias"].includes(modalTab) && (
                          <th style={{ padding: "10px 14px", borderBottom: "1px solid #e2e8f0" }}>
                            {modalTab === "activos" ? "Estado al Cierre" : "Estado"}
                          </th>
                        )}
                      </tr>
                    </thead>
                    <tbody>
                      {estudiantesModalPaginados.map((est, idx) => {
                        const isEven = idx % 2 === 0;
                        return (
                          <tr key={`modal-${est.estudiante_id}-${idx}`} style={{ background: isEven ? "#fff" : "#fafafa", borderBottom: "1px solid #f1f5f9" }}>
                            <td style={{ padding: "10px 14px", fontWeight: 700, color: "#0f172a" }}>
                              {est.nombre_completo}
                            </td>
                            <td style={{ padding: "10px 14px", color: "#475569" }}>
                              {est.codigo_estudiante || "—"}
                            </td>
                            {modalTab !== "abandonos" && (
                              <td style={{ padding: "10px 14px", color: "#475569" }}>
                                {est.cedula_identidad || "—"}
                              </td>
                            )}
                            <td style={{ padding: "10px 14px", color: AZUL, fontWeight: 600 }}>
                              {est.carrera_nombre}
                            </td>
                            <td style={{ padding: "10px 14px", color: "#64748b" }}>
                              {est.periodo_nombre}
                            </td>
                            <td style={{ padding: "10px 14px" }}>
                              <span style={{ background: "#f1f5f9", color: "#334155", borderRadius: 6, padding: "2px 8px", fontSize: 11, fontWeight: 700 }}>
                                {est.turno_nombre || "—"}
                              </span>
                            </td>
                            {modalTab === "inscritos" && (
                              <>
                                <td style={{ padding: "10px 14px", color: "#0f172a", fontFamily: "monospace" }}>
                                  {est.numero_matricula || "—"}
                                </td>
                                <td style={{ padding: "10px 14px", color: "#64748b" }}>
                                  {est.fecha_matricula || "—"}
                                </td>
                              </>
                            )}
                            {modalTab === "abandonos" && (
                              <>
                                <td style={{ padding: "10px 14px", color: ROJO_ALERTA, fontWeight: 600 }}>
                                  {est.motivo_abandono || "Sin especificar"}
                                </td>
                                <td style={{ padding: "10px 14px", color: "#64748b" }}>
                                  {est.fecha_abandono || "—"}
                                </td>
                                <td style={{ padding: "10px 14px" }}>
                                  <span style={{ background: "#fee2e2", color: ROJO_ALERTA, borderRadius: 20, padding: "2px 8px", fontSize: 10, fontWeight: 800 }}>
                                    {est.tipo_abandono || "INSTITUCIONAL"}
                                  </span>
                                </td>
                              </>
                            )}
                            {modalTab === "activos" && (
                              <td style={{ padding: "10px 14px" }}>
                                <span style={{ background: "#d1fae5", color: "#065f46", borderRadius: 20, padding: "2px 10px", fontSize: 10, fontWeight: 800 }}>
                                  {est.estado_cierre || "Activo"}
                                </span>
                              </td>
                            )}
                            {modalTab === "egresados" && (
                              <td style={{ padding: "10px 14px" }}>
                                <span style={{ background: "#ccfbf1", color: "#0f766e", borderRadius: 20, padding: "2px 10px", fontSize: 10, fontWeight: 800 }}>
                                  {est.estado_cierre || "Egresado"}
                                </span>
                              </td>
                            )}
                            {modalTab === "congelados" && (
                              <td style={{ padding: "10px 14px" }}>
                                <span style={{ background: "#e0f2fe", color: "#0369a1", borderRadius: 20, padding: "2px 10px", fontSize: 10, fontWeight: 800 }}>
                                  {est.estado_cierre || "Congelado"}
                                </span>
                              </td>
                            )}
                            {modalTab === "retirados" && (
                              <td style={{ padding: "10px 14px" }}>
                                <span style={{ background: "#fef3c7", color: "#b45309", borderRadius: 20, padding: "2px 10px", fontSize: 10, fontWeight: 800 }}>
                                  {est.estado_cierre || "Retirado"}
                                </span>
                              </td>
                            )}
                            {modalTab === "inactivos" && (
                              <td style={{ padding: "10px 14px" }}>
                                <span style={{ background: "#f1f5f9", color: "#475569", borderRadius: 20, padding: "2px 10px", fontSize: 10, fontWeight: 800 }}>
                                  {est.estado_cierre || "Inactivo (Faltas)"}
                                </span>
                              </td>
                            )}
                            {modalTab === "licencias" && (
                              <td style={{ padding: "10px 14px" }}>
                                <span style={{ background: "#f3e8ff", color: "#7e22ce", borderRadius: 20, padding: "2px 10px", fontSize: 10, fontWeight: 800 }}>
                                  {est.estado_cierre || "Licencia Temporal"}
                                </span>
                              </td>
                            )}
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            {/* Pie del Modal con Paginación idéntica a Detalle de Estudiantes */}
            <div
              style={{
                padding: "12px 24px",
                borderTop: "1px solid #e2e8f0",
                background: "#f8fafc",
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                flexWrap: "wrap",
                gap: 12,
              }}
            >
              <div style={{ fontSize: 12, color: "#64748b" }}>
                Página <strong>{modalPage}</strong> de <strong>{totalModalPages}</strong> · Total: <strong>{estudiantesModalFiltrados.length}</strong> registros
              </div>

              {totalModalPages > 1 && (
                <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
                  <button
                    type="button"
                    disabled={modalPage <= 1}
                    onClick={() => setModalPage((p) => Math.max(p - 1, 1))}
                    style={{
                      padding: "6px 14px",
                      borderRadius: 8,
                      border: "1px solid #cbd5e1",
                      background: modalPage <= 1 ? "#f1f5f9" : "#fff",
                      color: modalPage <= 1 ? "#94a3b8" : "#334155",
                      cursor: modalPage <= 1 ? "not-allowed" : "pointer",
                      fontSize: 12,
                      fontWeight: 700,
                    }}
                  >
                    ‹ Anterior
                  </button>
                  <button
                    type="button"
                    disabled={modalPage >= totalModalPages}
                    onClick={() => setModalPage((p) => Math.min(p + 1, totalModalPages))}
                    style={{
                      padding: "6px 14px",
                      borderRadius: 8,
                      border: "none",
                      background: modalPage >= totalModalPages ? "#fed7aa" : NARANJA,
                      color: "#fff",
                      cursor: modalPage >= totalModalPages ? "not-allowed" : "pointer",
                      fontSize: 12,
                      fontWeight: 700,
                    }}
                  >
                    Siguiente ›
                  </button>
                </div>
              )}

              <button
                type="button"
                onClick={() => setCarreraModal(null)}
                style={{
                  padding: "8px 18px",
                  borderRadius: 10,
                  fontSize: 12,
                  fontWeight: 800,
                  border: "1px solid #cbd5e1",
                  background: "#fff",
                  color: "#334155",
                  cursor: "pointer",
                  marginLeft: "auto",
                }}
              >
                Cerrar Ventana
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
