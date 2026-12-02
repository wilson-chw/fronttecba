import { useEffect, useState, useMemo } from "react";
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
import { PaginationControls } from "./PaginationControls";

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
  const [periodoId, setPeriodoId] = useState<number | 0>(0); // 0 = Todos los periodos
  const [carreraFiltroId, setCarreraFiltroId] = useState<number | 0>(0);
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

  // ── ESTADOS DE LA TABLA DE ESTUDIANTES ──────────────────────────────────────
  const [tabEstudiantes, setTabEstudiantes] = useState<TipoEstudiante>("inscritos");
  const [estudiantes, setEstudiantes] = useState<DashboardAcademicoEstudianteItem[]>([]);
  const [totalEstudiantes, setTotalEstudiantes] = useState(0);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [pageSize] = useState(10);
  const [searchTerm, setSearchTerm] = useState("");
  const [loadingEstudiantes, setLoadingEstudiantes] = useState(false);
  const [errorEstudiantes, setErrorEstudiantes] = useState("");

  // ── EXPORTACIÓN ────────────────────────────────────────────────────────────
  const [exportingPdf, setExportingPdf] = useState(false);
  const [exportingExcel, setExportingExcel] = useState(false);

  // ── ESTADOS DE COMPARATIVA ACADÉMICA (GRÁFICAS EN BARRAS) ─────────────────
  const [comp1PeriodoId, setComp1PeriodoId] = useState<number>(0);
  const [comp1Carreras, setComp1Carreras] = useState<DashboardAcademicoComparativaCarrera[]>([]);
  const [comp1CheckedIds, setComp1CheckedIds] = useState<number[]>([]);
  const [loadingComp1, setLoadingComp1] = useState(false);

  const [comp2PeriodoId, setComp2PeriodoId] = useState<number>(0);
  const [comp2Carreras, setComp2Carreras] = useState<DashboardAcademicoComparativaCarrera[]>([]);
  const [comp2CheckedIds, setComp2CheckedIds] = useState<number[]>([]);
  const [loadingComp2, setLoadingComp2] = useState(false);

  // Inicializar períodos de comparativa cuando se carguen los catálogos
  useEffect(() => {
    if (filtrosCatalog.periodos.length > 0) {
      const act = filtrosCatalog.periodos.find((p) => p.actual)?.id || filtrosCatalog.periodos[0].id;
      const prev = filtrosCatalog.periodos.find((p) => p.id !== act)?.id || act;
      setComp1PeriodoId(act);
      setComp2PeriodoId(prev);
    }
  }, [filtrosCatalog.periodos]);

  // Cargar carreras y datos para Gráfica Comparativa 1
  useEffect(() => {
    if (comp1PeriodoId > 0) {
      setLoadingComp1(true);
      fetchDashboardAcademicoComparativaPeriodo(comp1PeriodoId)
        .then((res) => {
          setComp1Carreras(res.carreras);
          setComp1CheckedIds(res.carreras.map((c) => c.carrera_id));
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
  }, [comp1PeriodoId]);

  // Cargar carreras y datos para Gráfica Comparativa 2
  useEffect(() => {
    if (comp2PeriodoId > 0) {
      setLoadingComp2(true);
      fetchDashboardAcademicoComparativaPeriodo(comp2PeriodoId)
        .then((res) => {
          setComp2Carreras(res.carreras);
          setComp2CheckedIds(res.carreras.map((c) => c.carrera_id));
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
  }, [comp2PeriodoId]);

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
      })
      .catch(() => {
        setErrorResumen("Error al conectar con los catálogos del servidor.");
      });
  }, []);

  const periodosDisponibles = filtrosCatalog.periodos;

  // Cargar carreras disponibles exclusivamente para el período académico seleccionado
  useEffect(() => {
    setLoadingCarrerasFiltro(true);
    fetchDashboardAcademicoComparativaPeriodo(periodoId > 0 ? periodoId : undefined)
      .then((res) => {
        const list = res.carreras.map((c) => ({
          id: c.carrera_id,
          nombre: c.carrera_nombre,
          total: c.total_estudiantes,
        }));
        setCarrerasFiltroPeriodo(list);
        // Si la carrera seleccionada no existe dentro del nuevo período, resetearla a 0 (Todas)
        if (carreraFiltroId > 0 && !list.some((c) => c.id === carreraFiltroId)) {
          setCarreraFiltroId(0);
        }
      })
      .catch((err) => {
        console.error("Error al cargar carreras del período para el filtro:", err);
        setCarrerasFiltroPeriodo([]);
      })
      .finally(() => {
        setLoadingCarrerasFiltro(false);
      });
  }, [periodoId]);

  // ── 2. CARGA DE RESUMEN (KPIS + GRÁFICOS) ──────────────────────────────────
  const cargarResumen = () => {
    setLoadingResumen(true);
    setErrorResumen("");
    fetchDashboardAcademicoResumen({
      periodo_id: periodoId > 0 ? periodoId : undefined,
      carrera_id: carreraFiltroId > 0 ? carreraFiltroId : undefined,
    })
      .then((data) => {
        setResumen(data);
      })
      .catch((err) => {
        console.error(err);
        setErrorResumen("No se pudo cargar la información del Dashboard Académico.");
      })
      .finally(() => {
        setLoadingResumen(false);
      });
  };

  useEffect(() => {
    cargarResumen();
  }, [periodoId, carreraFiltroId]);

  // ── 3. CARGA DE LISTADO DE ESTUDIANTES ──────────────────────────────────────
  const cargarEstudiantes = () => {
    setLoadingEstudiantes(true);
    setErrorEstudiantes("");
    fetchDashboardAcademicoEstudiantes({
      tipo: tabEstudiantes,
      periodo_id: periodoId > 0 ? periodoId : undefined,
      carrera_id: carreraFiltroId > 0 ? carreraFiltroId : undefined,
      search: searchTerm.trim() || undefined,
      page,
      page_size: pageSize,
    })
      .then((res) => {
        setEstudiantes(res.items);
        setTotalEstudiantes(res.total);
        setTotalPages(res.total_pages);
      })
      .catch((err) => {
        console.error(err);
        setErrorEstudiantes("Error al obtener el listado de estudiantes.");
      })
      .finally(() => {
        setLoadingEstudiantes(false);
      });
  };

  useEffect(() => {
    cargarEstudiantes();
  }, [periodoId, carreraFiltroId, tabEstudiantes, page]);

  // Buscador con debounce simple
  useEffect(() => {
    const timer = setTimeout(() => {
      setPage(1);
      cargarEstudiantes();
    }, 350);
    return () => clearTimeout(timer);
  }, [searchTerm]);

  // ── CARGA DE ESTUDIANTES EN LA VENTANA MODAL (AL HACER CLIC EN BARRA) ────────
  useEffect(() => {
    if (!carreraModal) return;
    setLoadingModal(true);
    fetchDashboardAcademicoEstudiantes({
      tipo: modalTab,
      periodo_id: modalPeriodoId > 0 ? modalPeriodoId : undefined,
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
  }, [carreraModal, modalTab, modalPeriodoId]);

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

  const handleExportPdf = async () => {
    setExportingPdf(true);
    try {
      const blob = await downloadDashboardAcademicoPdf({
        tipo: tabEstudiantes,
        periodo_id: periodoId > 0 ? periodoId : undefined,
        carrera_id: carreraFiltroId > 0 ? carreraFiltroId : undefined,
        search: searchTerm.trim() || undefined,
      });
      triggerDownload(blob, `Dashboard_Academico_${tabEstudiantes}.pdf`);
    } catch (err) {
      alert("No se pudo generar el archivo PDF.");
    } finally {
      setExportingPdf(false);
    }
  };

  const handleExportExcel = async () => {
    setExportingExcel(true);
    try {
      const blob = await downloadDashboardAcademicoExcel({
        tipo: tabEstudiantes,
        periodo_id: periodoId > 0 ? periodoId : undefined,
        carrera_id: carreraFiltroId > 0 ? carreraFiltroId : undefined,
        search: searchTerm.trim() || undefined,
      });
      triggerDownload(blob, `Dashboard_Academico_${tabEstudiantes}.xlsx`);
    } catch (err) {
      alert("No se pudo generar el archivo Excel.");
    } finally {
      setExportingExcel(false);
    }
  };

  const kpis = resumen?.kpis;

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 24 }}>
      {modo === "dashboard" && (
      <>
      {/* ── BANNER INSTITUCIONAL EXPLICATIVO ─────────────────────────────────── */}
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

      {/* ── BARRA DE FILTROS SUPERIOR ────────────────────────────────────────── */}
      <div style={{ ...cardStyle, padding: "18px 22px" }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 10, marginBottom: 14 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <Filter size={16} color={NARANJA} />
            <h2 style={{ margin: 0, fontSize: 14, fontWeight: 900, color: AZUL, textTransform: "uppercase", letterSpacing: "0.1em" }}>
              Filtros del Dashboard Académico
            </h2>
          </div>
          {carreraFiltroId > 0 && (
            <div style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 11.5, color: AZUL, background: "#f0f9ff", padding: "4px 10px", borderRadius: 8, border: "1px solid #bae6fd" }}>
              <span>Filtro activo por carrera:</span>
              <strong>
                {carrerasFiltroPeriodo.find((c) => c.id === carreraFiltroId)?.nombre ||
                  filtrosCatalog.carreras.find((c) => c.id === carreraFiltroId)?.nombre ||
                  `ID ${carreraFiltroId}`}
              </strong>
              <button
                type="button"
                onClick={() => {
                  setCarreraFiltroId(0);
                  setPage(1);
                }}
                style={{ border: "none", background: "none", color: "#dc2626", cursor: "pointer", fontSize: 11, fontWeight: 700, marginLeft: 4 }}
              >
                (Limpiar)
              </button>
            </div>
          )}
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          {/* 1. Selector de Período Académico */}
          <div style={{ maxWidth: 380 }}>
            <label style={labelStyle}>1. Período académico</label>
            <select
              style={selectStyle}
              value={periodoId}
              onChange={(e) => {
                setPeriodoId(Number(e.target.value));
                setPage(1);
              }}
            >
              <option value={0}>Todos los períodos disponibles</option>
              {periodosDisponibles.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.nombre} {p.actual ? "★ (Actual)" : ""}
                </option>
              ))}
            </select>
          </div>

          {/* 2. Filtrar por Carrera con Checks (Dependiente del Período Académico Seleccionado) */}
          <div>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 6, flexWrap: "wrap", gap: 6 }}>
              <label style={labelStyle}>
                2. Filtrar por carrera (Selecciona con un check dentro de este período):
              </label>
              <span style={{ fontSize: 10.5, color: "#64748b", fontWeight: 700 }}>
                {periodoId > 0
                  ? `Carreras del período ${periodosDisponibles.find((p) => p.id === periodoId)?.nombre || ""}`
                  : "Todas las carreras con registros"}
              </span>
            </div>

            {loadingCarrerasFiltro ? (
              <div style={{ fontSize: 11, color: "#94a3b8", padding: "8px 0" }}>
                <Loader2 size={12} style={{ animation: "spin 1s linear infinite", display: "inline-block", marginRight: 6 }} />
                Cargando carreras correspondientes a este período...
              </div>
            ) : carrerasFiltroPeriodo.length === 0 ? (
              <div style={{ fontSize: 11, color: "#94a3b8", padding: "8px 12px", background: "#f8fafc", borderRadius: 8, border: "1px dashed #cbd5e1" }}>
                No se encontraron carreras con matrículas activas en el período seleccionado.
              </div>
            ) : (
              <div style={{ display: "flex", flexWrap: "wrap", gap: 8, padding: "8px 10px", background: "#f8fafc", borderRadius: 10, border: "1px solid #e2e8f0" }}>
                {/* Opción con Check: Todas las Carreras */}
                <button
                  type="button"
                  onClick={() => {
                    setCarreraFiltroId(0);
                    setPage(1);
                  }}
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: 6,
                    padding: "5px 10px",
                    borderRadius: 8,
                    fontSize: 11,
                    fontWeight: carreraFiltroId === 0 ? 800 : 600,
                    border: carreraFiltroId === 0 ? `2px solid ${AZUL}` : "1px solid #cbd5e1",
                    background: carreraFiltroId === 0 ? "#eff6ff" : "#fff",
                    color: carreraFiltroId === 0 ? AZUL : "#475569",
                    cursor: "pointer",
                    boxShadow: carreraFiltroId === 0 ? "0 1px 3px rgba(0,0,0,0.06)" : "none",
                    transition: "all 0.15s ease",
                  }}
                >
                  <span
                    style={{
                      width: 14,
                      height: 14,
                      borderRadius: 3,
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      background: carreraFiltroId === 0 ? AZUL : "#f1f5f9",
                      color: carreraFiltroId === 0 ? "#fff" : "transparent",
                      border: carreraFiltroId === 0 ? "none" : "1px solid #94a3b8",
                    }}
                  >
                    <Check size={10} strokeWidth={3} />
                  </span>
                  <span>Todas las carreras</span>
                </button>

                {/* Opciones con Check: Cada carrera dentro del período seleccionado */}
                {carrerasFiltroPeriodo.map((c) => {
                  const isChecked = carreraFiltroId === c.id;
                  return (
                    <button
                      key={`filtro-carrera-${c.id}`}
                      type="button"
                      onClick={() => {
                        setCarreraFiltroId((prev) => (prev === c.id ? 0 : c.id));
                        setPage(1);
                      }}
                      style={{
                        display: "inline-flex",
                        alignItems: "center",
                        gap: 6,
                        padding: "5px 10px",
                        borderRadius: 8,
                        fontSize: 11,
                        fontWeight: isChecked ? 800 : 600,
                        border: isChecked ? `2px solid ${NARANJA}` : "1px solid #cbd5e1",
                        background: isChecked ? "#fff7ed" : "#fff",
                        color: isChecked ? NARANJA : "#475569",
                        cursor: "pointer",
                        boxShadow: isChecked ? "0 1px 3px rgba(0,0,0,0.06)" : "none",
                        transition: "all 0.15s ease",
                      }}
                    >
                      <span
                        style={{
                          width: 14,
                          height: 14,
                          borderRadius: 3,
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                          background: isChecked ? NARANJA : "#f1f5f9",
                          color: isChecked ? "#fff" : "transparent",
                          border: isChecked ? "none" : "1px solid #94a3b8",
                        }}
                      >
                        <Check size={10} strokeWidth={3} />
                      </span>
                      <span>{c.nombre}</span>
                      {c.total !== undefined && (
                        <span
                          style={{
                            background: isChecked ? "#fee2e2" : "#e2e8f0",
                            color: isChecked ? NARANJA : "#64748b",
                            padding: "1px 5px",
                            borderRadius: 10,
                            fontSize: 9.5,
                            fontWeight: 800,
                          }}
                        >
                          {c.total}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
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
            {carreraFiltroId > 0 && (
              <button
                type="button"
                onClick={() => setCarreraFiltroId(0)}
                style={{ fontSize: 11, fontWeight: 700, color: NARANJA, background: "none", border: "none", cursor: "pointer" }}
              >
                Ver todas en tabla inferior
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
                        setModalPeriodoId(periodoId);
                        setModalTab("inscritos");
                        setModalSearch("");
                        setModalPage(1);
                        setCarreraFiltroId(cid);
                        setPage(1);
                      }
                    }}
                  >
                    {resumen.estudiantes_por_carrera.map((entry, index) => (
                      <Cell
                        key={`cell-${entry.carrera_id}`}
                        cursor="pointer"
                        onClick={() => {
                          setCarreraModal({ id: entry.carrera_id, nombre: entry.carrera_nombre });
                          setModalPeriodoId(periodoId);
                          setModalTab("inscritos");
                          setModalSearch("");
                          setModalPage(1);
                          setCarreraFiltroId(entry.carrera_id);
                          setPage(1);
                        }}
                        fill={
                          carreraFiltroId === entry.carrera_id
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
              Proporción de estudiantes activos al cierre vs abandonos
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
              const renderTabla = (titulo: string, rows: typeof comp1DataFiltrada, colorBar: string) => {
                const tot = rows.reduce((s, x) => s + Number(x.total_estudiantes || 0), 0);
                const reg = rows.reduce((s, x) => s + Number((x as any).regulares ?? x.total_estudiantes ?? 0), 0);
                const bec = rows.reduce((s, x) => s + Number((x as any).becados || 0), 0);
                const maxVal = Math.max(1, ...rows.map((r) => Number(r.total_estudiantes || 0)));
                const barW = rows.length > 0 ? Math.min(48, Math.floor(420 / rows.length) - 10) : 36;
                const svgW = Math.max(440, rows.length * (barW + 18) + 40);
                const barsSvg = rows
                  .map((r, i) => {
                    const v = Number(r.total_estudiantes || 0);
                    const h = Math.round((v / maxVal) * 110);
                    const x = 28 + i * (barW + 18);
                    const y = 128 - h;
                    const label = (r.carrera_nombre || "").slice(0, 14);
                    return `
                      <rect x="${x}" y="${y}" width="${barW}" height="${h}" rx="4" fill="${i % 2 === 0 ? colorBar : "#1e3a5f"}" />
                      <text x="${x + barW / 2}" y="${y - 4}" text-anchor="middle" font-size="10" font-weight="700" fill="#0f172a">${v}</text>
                      <text x="${x + barW / 2}" y="144" text-anchor="middle" font-size="8" font-weight="600" fill="#475569">${label}</text>
                    `;
                  })
                  .join("");
                const trs = rows
                  .map((r) => {
                    const v = Number(r.total_estudiantes || 0);
                    return `<tr><td style="font-weight:600">${r.carrera_nombre}</td><td style="text-align:center;font-weight:800;color:${colorBar}">${v}</td></tr>`;
                  })
                  .join("");
                return `
                  <div style="flex:1;border:1px solid #cbd5e1;border-radius:12px;padding:12px;background:#fff">
                    <div style="display:flex;justify-content:space-between;align-items:center;border-bottom:2px solid ${colorBar};padding-bottom:6px;margin-bottom:10px">
                      <h2 style="font-size:13px;margin:0;color:#1e3a5f">${titulo}</h2>
                      <span style="font-size:10px;font-weight:700;color:${colorBar}">${rows.length} carrera(s)</span>
                    </div>
                    <div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:8px;padding:8px;margin-bottom:10px;text-align:center">
                      <svg width="100%" height="155" viewBox="0 0 ${svgW} 155" preserveAspectRatio="xMidYMid meet">
                        <line x1="20" y1="128" x2="${svgW - 10}" y2="128" stroke="#cbd5e1" stroke-width="1" />
                        ${barsSvg || `<text x="${svgW / 2}" y="80" text-anchor="middle" font-size="11" fill="#94a3b8">Sin datos</text>`}
                      </svg>
                    </div>
                    <div style="display:grid;grid-template-columns:repeat(4,1fr);gap:6px;margin-bottom:10px;font-size:10px">
                      <div style="background:#f1f5f9;padding:6px 8px;border-radius:6px"><div style="color:#64748b;font-weight:700;font-size:8px">TOTAL</div><div style="font-size:14px;font-weight:900">${tot}</div></div>
                      <div style="background:#e0f2fe;padding:6px 8px;border-radius:6px"><div style="color:#0284c7;font-weight:700;font-size:8px">REGULARES</div><div style="font-size:14px;font-weight:900;color:#0369a1">${reg}</div></div>
                      <div style="background:#ede9fe;padding:6px 8px;border-radius:6px"><div style="color:#7c3aed;font-weight:700;font-size:8px">BECADOS</div><div style="font-size:14px;font-weight:900;color:#6d28d9">${bec}</div></div>
                      <div style="background:#ccfbf1;padding:6px 8px;border-radius:6px"><div style="color:#0d9488;font-weight:700;font-size:8px">CARRERAS</div><div style="font-size:14px;font-weight:900;color:#0f766e">${rows.length}</div></div>
                    </div>
                    <table style="width:100%;border-collapse:collapse;font-size:10px">
                      <thead><tr style="background:#f8fafc"><th style="text-align:left;border-bottom:1px solid #cbd5e1;padding:5px">Carrera</th><th style="text-align:center;border-bottom:1px solid #cbd5e1;padding:5px">Cantidad</th></tr></thead>
                      <tbody>${trs || "<tr><td colspan='2' style='text-align:center;padding:8px'>Sin datos</td></tr>"}</tbody>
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
                <div style="display:flex;gap:14px">${renderTabla("Gráfica Comparativa 1", comp1DataFiltrada, "#ea580c")}${renderTabla("Gráfica Comparativa 2", comp2DataFiltrada, "#0d9488")}</div>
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
                {filtrosCatalog.periodos.find((p) => p.id === comp1PeriodoId)?.nombre || "Seleccionar Período"}
              </span>
            </div>

            {/* Filtro 1: Período Académico con Checks */}
            <div style={{ marginBottom: 12 }}>
              <label style={{ fontSize: 10.5, fontWeight: 800, textTransform: "uppercase", color: "#64748b", letterSpacing: "0.05em", display: "block", marginBottom: 6 }}>
                1. Período Académico (Selecciona con un check):
              </label>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                {filtrosCatalog.periodos.map((p) => {
                  const isSelected = comp1PeriodoId === p.id;
                  return (
                    <button
                      key={`comp1-p-${p.id}`}
                      type="button"
                      onClick={() => setComp1PeriodoId(p.id)}
                      style={{
                        display: "inline-flex",
                        alignItems: "center",
                        gap: 6,
                        padding: "5px 10px",
                        borderRadius: 20,
                        fontSize: 11,
                        fontWeight: isSelected ? 800 : 600,
                        border: isSelected ? `2px solid ${AZUL}` : "1px solid #cbd5e1",
                        background: isSelected ? "#eff6ff" : "#fff",
                        color: isSelected ? AZUL : "#475569",
                        cursor: "pointer",
                        transition: "all 0.15s ease",
                      }}
                    >
                      <span
                        style={{
                          width: 14,
                          height: 14,
                          borderRadius: 4,
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                          background: isSelected ? AZUL : "#f1f5f9",
                          color: isSelected ? "#fff" : "transparent",
                          border: isSelected ? "none" : "1px solid #94a3b8",
                        }}
                      >
                        <Check size={10} strokeWidth={3} />
                      </span>
                      {p.nombre} {p.actual ? "★" : ""}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Filtro 2: Carreras de este período con Checkboxes */}
            <div style={{ marginBottom: 14 }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 6 }}>
                <label style={{ fontSize: 10.5, fontWeight: 800, textTransform: "uppercase", color: "#64748b", letterSpacing: "0.05em" }}>
                  2. Carreras del Período ({comp1CheckedIds.length} seleccionadas):
                </label>
                {comp1Carreras.length > 0 && (
                  <div style={{ display: "flex", gap: 8 }}>
                    <button
                      type="button"
                      onClick={() => setComp1CheckedIds(comp1Carreras.map((c) => c.carrera_id))}
                      style={{ border: "none", background: "none", color: AZUL, fontSize: 10, fontWeight: 700, cursor: "pointer", textDecoration: "underline" }}
                    >
                      Marcar todas
                    </button>
                    <span style={{ color: "#cbd5e1", fontSize: 10 }}>·</span>
                    <button
                      type="button"
                      onClick={() => setComp1CheckedIds([])}
                      style={{ border: "none", background: "none", color: "#64748b", fontSize: 10, fontWeight: 700, cursor: "pointer", textDecoration: "underline" }}
                    >
                      Desmarcar
                    </button>
                  </div>
                )}
              </div>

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
                <div style={{ display: "flex", flexWrap: "wrap", gap: 6, maxHeight: 110, overflowY: "auto", padding: "4px" }}>
                  {comp1Carreras.map((c) => {
                    const isChecked = comp1CheckedIds.includes(c.carrera_id);
                    return (
                      <label
                        key={`comp1-c-${c.carrera_id}`}
                        style={{
                          display: "inline-flex",
                          alignItems: "center",
                          gap: 6,
                          padding: "4px 8px",
                          borderRadius: 8,
                          background: isChecked ? "#fff" : "#f1f5f9",
                          border: isChecked ? `1px solid ${NARANJA}` : "1px solid #e2e8f0",
                          fontSize: 10.5,
                          fontWeight: isChecked ? 700 : 500,
                          color: isChecked ? "#0f172a" : "#64748b",
                          cursor: "pointer",
                          boxShadow: isChecked ? "0 1px 3px rgba(0,0,0,0.05)" : "none",
                          userSelect: "none",
                        }}
                      >
                        <input
                          type="checkbox"
                          checked={isChecked}
                          onChange={(e) => {
                            if (e.target.checked) {
                              setComp1CheckedIds((prev) => [...prev, c.carrera_id]);
                            } else {
                              setComp1CheckedIds((prev) => prev.filter((id) => id !== c.carrera_id));
                            }
                          }}
                          style={{ accentColor: NARANJA, cursor: "pointer" }}
                        />
                        <span>{c.carrera_nombre}</span>
                        <span
                          style={{
                            background: isChecked ? "#fee2e2" : "#e2e8f0",
                            color: isChecked ? NARANJA : "#64748b",
                            padding: "1px 5px",
                            borderRadius: 10,
                            fontSize: 9.5,
                            fontWeight: 800,
                          }}
                        >
                          {c.total_estudiantes}
                        </span>
                      </label>
                    );
                  })}
                </div>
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
                        `${val} estudiantes (Activos: ${item.payload.activos}, Abandonos: ${item.payload.abandonos})`,
                        "Total Matriculados",
                      ]}
                      labelFormatter={(l: any) => `Carrera: ${l}`}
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
                          setModalPeriodoId(comp1PeriodoId);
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
                            setModalPeriodoId(comp1PeriodoId);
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
            <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 8, marginTop: 12, paddingTop: 10, borderTop: "1px solid #e2e8f0" }}>
              <div style={{ background: "#fff", borderRadius: 10, padding: "8px 10px", border: "1px solid #e2e8f0" }}>
                <div style={{ fontSize: 10, fontWeight: 700, color: "#64748b", textTransform: "uppercase" }}>Total Inscriptos</div>
                <div style={{ fontSize: 16, fontWeight: 900, color: "#0f172a" }}>{comp1DataFiltrada.reduce((s, x) => s + Number(x.total_estudiantes || 0), 0)}</div>
              </div>
              <div style={{ background: "#fff", borderRadius: 10, padding: "8px 10px", border: "1px solid #e2e8f0" }}>
                <div style={{ fontSize: 10, fontWeight: 700, color: "#0284c7", textTransform: "uppercase" }}>Regulares</div>
                <div style={{ fontSize: 16, fontWeight: 900, color: "#0369a1" }}>{comp1DataFiltrada.reduce((s, x) => s + Number((x as any).regulares ?? x.total_estudiantes ?? 0), 0)}</div>
              </div>
              <div style={{ background: "#fff", borderRadius: 10, padding: "8px 10px", border: "1px solid #e2e8f0" }}>
                <div style={{ fontSize: 10, fontWeight: 700, color: "#7c3aed", textTransform: "uppercase" }}>Becados</div>
                <div style={{ fontSize: 16, fontWeight: 900, color: "#6d28d9" }}>{comp1DataFiltrada.reduce((s, x) => s + Number((x as any).becados || 0), 0)}</div>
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
                {filtrosCatalog.periodos.find((p) => p.id === comp2PeriodoId)?.nombre || "Seleccionar Período"}
              </span>
            </div>

            {/* Filtro 1: Período Académico con Checks */}
            <div style={{ marginBottom: 12 }}>
              <label style={{ fontSize: 10.5, fontWeight: 800, textTransform: "uppercase", color: "#64748b", letterSpacing: "0.05em", display: "block", marginBottom: 6 }}>
                1. Período Académico (Selecciona con un check):
              </label>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                {filtrosCatalog.periodos.map((p) => {
                  const isSelected = comp2PeriodoId === p.id;
                  return (
                    <button
                      key={`comp2-p-${p.id}`}
                      type="button"
                      onClick={() => setComp2PeriodoId(p.id)}
                      style={{
                        display: "inline-flex",
                        alignItems: "center",
                        gap: 6,
                        padding: "5px 10px",
                        borderRadius: 20,
                        fontSize: 11,
                        fontWeight: isSelected ? 800 : 600,
                        border: isSelected ? `2px solid ${NARANJA}` : "1px solid #cbd5e1",
                        background: isSelected ? "#fff7ed" : "#fff",
                        color: isSelected ? NARANJA : "#475569",
                        cursor: "pointer",
                        transition: "all 0.15s ease",
                      }}
                    >
                      <span
                        style={{
                          width: 14,
                          height: 14,
                          borderRadius: 4,
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                          background: isSelected ? NARANJA : "#f1f5f9",
                          color: isSelected ? "#fff" : "transparent",
                          border: isSelected ? "none" : "1px solid #94a3b8",
                        }}
                      >
                        <Check size={10} strokeWidth={3} />
                      </span>
                      {p.nombre} {p.actual ? "★" : ""}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Filtro 2: Carreras de este período con Checkboxes */}
            <div style={{ marginBottom: 14 }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 6 }}>
                <label style={{ fontSize: 10.5, fontWeight: 800, textTransform: "uppercase", color: "#64748b", letterSpacing: "0.05em" }}>
                  2. Carreras del Período ({comp2CheckedIds.length} seleccionadas):
                </label>
                {comp2Carreras.length > 0 && (
                  <div style={{ display: "flex", gap: 8 }}>
                    <button
                      type="button"
                      onClick={() => setComp2CheckedIds(comp2Carreras.map((c) => c.carrera_id))}
                      style={{ border: "none", background: "none", color: AZUL, fontSize: 10, fontWeight: 700, cursor: "pointer", textDecoration: "underline" }}
                    >
                      Marcar todas
                    </button>
                    <span style={{ color: "#cbd5e1", fontSize: 10 }}>·</span>
                    <button
                      type="button"
                      onClick={() => setComp2CheckedIds([])}
                      style={{ border: "none", background: "none", color: "#64748b", fontSize: 10, fontWeight: 700, cursor: "pointer", textDecoration: "underline" }}
                    >
                      Desmarcar
                    </button>
                  </div>
                )}
              </div>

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
                <div style={{ display: "flex", flexWrap: "wrap", gap: 6, maxHeight: 110, overflowY: "auto", padding: "4px" }}>
                  {comp2Carreras.map((c) => {
                    const isChecked = comp2CheckedIds.includes(c.carrera_id);
                    return (
                      <label
                        key={`comp2-c-${c.carrera_id}`}
                        style={{
                          display: "inline-flex",
                          alignItems: "center",
                          gap: 6,
                          padding: "4px 8px",
                          borderRadius: 8,
                          background: isChecked ? "#fff" : "#f1f5f9",
                          border: isChecked ? `1px solid ${AZUL}` : "1px solid #e2e8f0",
                          fontSize: 10.5,
                          fontWeight: isChecked ? 700 : 500,
                          color: isChecked ? "#0f172a" : "#64748b",
                          cursor: "pointer",
                          boxShadow: isChecked ? "0 1px 3px rgba(0,0,0,0.05)" : "none",
                          userSelect: "none",
                        }}
                      >
                        <input
                          type="checkbox"
                          checked={isChecked}
                          onChange={(e) => {
                            if (e.target.checked) {
                              setComp2CheckedIds((prev) => [...prev, c.carrera_id]);
                            } else {
                              setComp2CheckedIds((prev) => prev.filter((id) => id !== c.carrera_id));
                            }
                          }}
                          style={{ accentColor: AZUL, cursor: "pointer" }}
                        />
                        <span>{c.carrera_nombre}</span>
                        <span
                          style={{
                            background: isChecked ? "#dbeafe" : "#e2e8f0",
                            color: isChecked ? AZUL : "#64748b",
                            padding: "1px 5px",
                            borderRadius: 10,
                            fontSize: 9.5,
                            fontWeight: 800,
                          }}
                        >
                          {c.total_estudiantes}
                        </span>
                      </label>
                    );
                  })}
                </div>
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
                        `${val} estudiantes (Activos: ${item.payload.activos}, Abandonos: ${item.payload.abandonos})`,
                        "Total Matriculados",
                      ]}
                      labelFormatter={(l: any) => `Carrera: ${l}`}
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
                          setModalPeriodoId(comp2PeriodoId);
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
                            setModalPeriodoId(comp2PeriodoId);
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
            <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 8, marginTop: 12, paddingTop: 10, borderTop: "1px solid #e2e8f0" }}>
              <div style={{ background: "#fff", borderRadius: 10, padding: "8px 10px", border: "1px solid #e2e8f0" }}>
                <div style={{ fontSize: 10, fontWeight: 700, color: "#64748b", textTransform: "uppercase" }}>Total Inscriptos</div>
                <div style={{ fontSize: 16, fontWeight: 900, color: "#0f172a" }}>{comp2DataFiltrada.reduce((s, x) => s + Number(x.total_estudiantes || 0), 0)}</div>
              </div>
              <div style={{ background: "#fff", borderRadius: 10, padding: "8px 10px", border: "1px solid #e2e8f0" }}>
                <div style={{ fontSize: 10, fontWeight: 700, color: "#0284c7", textTransform: "uppercase" }}>Regulares</div>
                <div style={{ fontSize: 16, fontWeight: 900, color: "#0369a1" }}>{comp2DataFiltrada.reduce((s, x) => s + Number((x as any).regulares ?? x.total_estudiantes ?? 0), 0)}</div>
              </div>
              <div style={{ background: "#fff", borderRadius: 10, padding: "8px 10px", border: "1px solid #e2e8f0" }}>
                <div style={{ fontSize: 10, fontWeight: 700, color: "#7c3aed", textTransform: "uppercase" }}>Becados</div>
                <div style={{ fontSize: 16, fontWeight: 900, color: "#6d28d9" }}>{comp2DataFiltrada.reduce((s, x) => s + Number((x as any).becados || 0), 0)}</div>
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

      {/* ── DETALLE DE ESTUDIANTES ─────────────────────────────────────────── */}
      {false && (
      <div style={cardStyle}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 14, marginBottom: 18 }}>
          <div>
            <h3 style={{ margin: 0, fontSize: 16, fontWeight: 900, color: AZUL, textTransform: "uppercase", letterSpacing: "0.08em" }}>
              Detalle de Estudiantes
            </h3>
            <p style={{ margin: "2px 0 0", fontSize: 12, color: "#64748b" }}>
              Consulta individual y exportación oficial de nóminas
            </p>
          </div>

          {/* Botones de Exportación */}
          <div style={{ display: "flex", gap: 8 }}>
            <button
              type="button"
              onClick={handleExportPdf}
              disabled={exportingPdf || loadingEstudiantes}
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 6,
                padding: "8px 14px",
                borderRadius: 10,
                fontSize: 12,
                fontWeight: 800,
                border: "none",
                cursor: exportingPdf ? "not-allowed" : "pointer",
                background: exportingPdf ? "#cbd5e1" : NARANJA,
                color: "#fff",
              }}
            >
              {exportingPdf ? (
                <Loader2 size={14} style={{ animation: "spin 1s linear infinite" }} />
              ) : (
                <FileText size={14} />
              )}
              Exportar PDF
            </button>

            <button
              type="button"
              onClick={handleExportExcel}
              disabled={exportingExcel || loadingEstudiantes}
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 6,
                padding: "8px 14px",
                borderRadius: 10,
                fontSize: 12,
                fontWeight: 800,
                border: "none",
                cursor: exportingExcel ? "not-allowed" : "pointer",
                background: exportingExcel ? "#cbd5e1" : "#059669",
                color: "#fff",
              }}
            >
              {exportingExcel ? (
                <Loader2 size={14} style={{ animation: "spin 1s linear infinite" }} />
              ) : (
                <FileSpreadsheet size={14} />
              )}
              Exportar Excel
            </button>
          </div>
        </div>

        {/* Pestañas de Estudiantes (Inscritos / Abandonos / Activos) */}
        <div style={{ display: "flex", gap: 6, borderBottom: "1px solid #e2e8f0", paddingBottom: 10, marginBottom: 16 }}>
          {[
            { key: "inscritos", label: "Inscritos", icon: Users, color: AZUL },
            { key: "abandonos", label: "Abandonos Institucionales", icon: UserX, color: ROJO_ALERTA },
            { key: "activos", label: "Activos al Cierre", icon: UserCheck, color: VERDE_ACTIVO },
          ].map(({ key, label, icon: Icon, color }) => {
            const active = tabEstudiantes === key;
            return (
              <button
                key={key}
                type="button"
                onClick={() => {
                  setTabEstudiantes(key as TipoEstudiante);
                  setPage(1);
                }}
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 7,
                  padding: "8px 16px",
                  borderRadius: 10,
                  fontSize: 12,
                  fontWeight: 800,
                  border: "none",
                  cursor: "pointer",
                  background: active ? color : "#f1f5f9",
                  color: active ? "#fff" : "#475569",
                  transition: "all 0.15s ease",
                }}
              >
                <Icon size={14} />
                {label}
              </button>
            );
          })}
        </div>

        {/* Barra de Búsqueda y Filtros de la Tabla */}
        <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 14 }}>
          <div style={{ position: "relative", flex: 1, maxWidth: 380 }}>
            <Search
              size={15}
              style={{ position: "absolute", left: 12, top: "50%", transform: "translateY(-50%)", color: "#94a3b8" }}
            />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Buscar por estudiante, código o C.I..."
              style={{
                width: "100%",
                padding: "8px 12px 8px 36px",
                borderRadius: 10,
                fontSize: 12,
                border: "1px solid #e2e8f0",
                outline: "none",
              }}
            />
            {searchTerm && (
              <button
                type="button"
                onClick={() => setSearchTerm("")}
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
                <X size={14} />
              </button>
            )}
          </div>

          <div style={{ fontSize: 12, color: "#64748b", marginLeft: "auto" }}>
            Total: <strong>{totalEstudiantes.toLocaleString("es-BO")}</strong> registros
          </div>
        </div>

        {/* Tabla de Resultados */}
        <div style={{ overflowX: "auto", border: "1px solid #f1f5f9", borderRadius: 12 }}>
          <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 12 }}>
            <thead>
              <tr style={{ background: "#f8fafc", textAlign: "left", color: "#64748b", textTransform: "uppercase", fontSize: 10, letterSpacing: "0.1em" }}>
                <th style={{ padding: "10px 14px", borderBottom: "1px solid #e2e8f0" }}>Estudiante</th>
                <th style={{ padding: "10px 14px", borderBottom: "1px solid #e2e8f0" }}>Código</th>
                {tabEstudiantes !== "abandonos" && (
                  <th style={{ padding: "10px 14px", borderBottom: "1px solid #e2e8f0" }}>C.I.</th>
                )}
                <th style={{ padding: "10px 14px", borderBottom: "1px solid #e2e8f0" }}>Carrera</th>
                <th style={{ padding: "10px 14px", borderBottom: "1px solid #e2e8f0" }}>Período</th>
                <th style={{ padding: "10px 14px", borderBottom: "1px solid #e2e8f0" }}>Turno</th>
                {tabEstudiantes === "inscritos" && (
                  <>
                    <th style={{ padding: "10px 14px", borderBottom: "1px solid #e2e8f0" }}>N° Matrícula</th>
                    <th style={{ padding: "10px 14px", borderBottom: "1px solid #e2e8f0" }}>Fecha Matrícula</th>
                  </>
                )}
                {tabEstudiantes === "abandonos" && (
                  <>
                    <th style={{ padding: "10px 14px", borderBottom: "1px solid #e2e8f0" }}>Motivo</th>
                    <th style={{ padding: "10px 14px", borderBottom: "1px solid #e2e8f0" }}>Fecha Abandono</th>
                    <th style={{ padding: "10px 14px", borderBottom: "1px solid #e2e8f0" }}>Tipo</th>
                  </>
                )}
                {tabEstudiantes === "activos" && (
                  <th style={{ padding: "10px 14px", borderBottom: "1px solid #e2e8f0" }}>Estado al Cierre</th>
                )}
              </tr>
            </thead>
            <tbody>
              {loadingEstudiantes ? (
                <tr>
                  <td colSpan={7} style={{ padding: "36px 16px", textAlign: "center", color: "#94a3b8" }}>
                    <Loader2 size={18} style={{ animation: "spin 1s linear infinite", display: "inline-block", marginRight: 8 }} />
                    Cargando listado de estudiantes...
                  </td>
                </tr>
              ) : errorEstudiantes ? (
                <tr>
                  <td colSpan={7} style={{ padding: "36px 16px", textAlign: "center", color: ROJO_ALERTA }}>
                    {errorEstudiantes}
                  </td>
                </tr>
              ) : estudiantes.length === 0 ? (
                <tr>
                  <td colSpan={7} style={{ padding: "40px 16px", textAlign: "center", color: "#94a3b8" }}>
                    No se encontraron estudiantes para los filtros seleccionados.
                  </td>
                </tr>
              ) : (
                estudiantes.map((est, index) => {
                  const isEven = index % 2 === 0;
                  return (
                    <tr
                      key={`${est.estudiante_id}-${index}`}
                      style={{
                        background: isEven ? "#fff" : "#fafafa",
                        borderBottom: "1px solid #f1f5f9",
                      }}
                    >
                      <td style={{ padding: "10px 14px", fontWeight: 700, color: "#0f172a" }}>
                        {est.nombre_completo}
                      </td>
                      <td style={{ padding: "10px 14px", color: "#475569" }}>
                        {est.codigo_estudiante || "—"}
                      </td>
                      {tabEstudiantes !== "abandonos" && (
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
                      <td style={{ padding: "10px 14px", color: "#334155" }}>
                        <span style={{ background: "#f1f5f9", color: "#334155", borderRadius: 6, padding: "2px 8px", fontSize: 11, fontWeight: 700 }}>
                          {est.turno_nombre || "—"}
                        </span>
                      </td>

                      {/* Columnas específicas: Inscritos */}
                      {tabEstudiantes === "inscritos" && (
                        <>
                          <td style={{ padding: "10px 14px", color: "#0f172a", fontFamily: "monospace" }}>
                            {est.numero_matricula || "—"}
                          </td>
                          <td style={{ padding: "10px 14px", color: "#64748b" }}>
                            {est.fecha_matricula || "—"}
                          </td>
                        </>
                      )}

                      {/* Columnas específicas: Abandonos */}
                      {tabEstudiantes === "abandonos" && (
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

                      {/* Columnas específicas: Activos al cierre */}
                      {tabEstudiantes === "activos" && (
                        <td style={{ padding: "10px 14px" }}>
                          <span style={{ background: "#d1fae5", color: "#065f46", borderRadius: 20, padding: "2px 10px", fontSize: 10, fontWeight: 800 }}>
                            {est.estado_cierre || "Activo"}
                          </span>
                        </td>
                      )}
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Paginación */}
        {totalEstudiantes > pageSize && (
          <PaginationControls
            page={page}
            totalPages={totalPages}
            total={totalEstudiantes}
            onPrev={() => setPage((p) => Math.max(p - 1, 1))}
            onNext={() => setPage((p) => Math.min(p + 1, totalPages))}
          />
        )}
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
                      : "Todos los períodos"}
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
                    <option value={0}>Todos los períodos (Histórico y Nuevos)</option>
                    {filtrosCatalog.periodos.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.nombre} {p.actual ? "★ (Actual)" : ""}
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
                        {["activos", "congelados", "retirados", "inactivos", "licencias"].includes(modalTab) && (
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
