import { useEffect, useMemo, useState } from "react";
import type { MouseEvent as ReactMouseEvent } from "react";
import { useNavigate } from "react-router-dom";
import {
  UserCheck,
  Wallet,
  BarChart3,
  Search,
  CircleDollarSign,
  Gift,
  X,
  Users,
  ChevronRight,
  AlertCircle,
  CheckCircle2,
  Calendar,
  UserX,
  Snowflake,
  Award,
  Percent,
  CheckSquare,
  Square,
  RefreshCw,
  Layers,
  FileDown,
  FileText,
} from "lucide-react";

function openPrintPdf(title: string, subtitle: string, headers: string[], rows: (string | number)[][]) {
  const win = window.open("", "_blank", "width=1024,height=768");
  if (!win) return;
  const ths = headers.map((h) => `<th>${h}</th>`).join("");
  const trs = rows
    .map((r) => `<tr>${r.map((c) => `<td>${String(c)}</td>`).join("")}</tr>`)
    .join("");
  win.document.write(`<!doctype html><html><head><title>${title}</title>
    <style>
      body{font-family:Arial,sans-serif;padding:24px;color:#0f172a}
      h1{font-size:16px;margin:0 0 4px} p{font-size:11px;color:#64748b;margin:0 0 14px}
      table{width:100%;border-collapse:collapse;font-size:10px}
      th,td{border:1px solid #cbd5e1;padding:5px 7px;text-align:left}
      th{background:#f1f5f9;font-weight:700}
      @media print{body{padding:0}}
    </style></head><body>
    <h1>${title}</h1><p>${subtitle}</p>
    <table><thead><tr>${ths}</tr></thead><tbody>${trs}</tbody></table>
    <script>window.onload=()=>{window.print();}</script>
  </body></html>`);
  win.document.close();
}
import {
  fetchAuditoriaCobros,
  fetchDashboardCajera,
  fetchEstadoControlCajas,
  resolveUploadUrl,
  type AuditoriaCobrosParams,
  type DashboardCajeraEstudiante,
  type DashboardCajeraResumen,
  type DashboardPeriodoDisponible,
  type PagoAuditoriaItem,
} from "../../api/client";
import { PageHeader } from "../../components/PageHeader";
import { TurnoCajaBanner } from "../../components/cajera/TurnoCajaBanner";
import { StatCard } from "../../components/StatCard";
import { useRealtimeRefresh } from "../../realtime/useRealtimeRefresh";
import { exportarRegistrosCajaPdf } from "../../utils/exportarRegistrosCajaPdf";

function fmtMoney(value: number) {
  return value.toLocaleString("es-BO", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function fmtFechaCorta(value?: string | null) {
  if (!value) return "—";
  const [y, m, d] = value.slice(0, 10).split("-");
  return y && m && d ? `${d}/${m}` : value;
}

type RangoRegistros = "hoy" | "ayer" | "personalizado";

function fechaIsoLocal(fecha: Date): string {
  const y = fecha.getFullYear();
  const m = String(fecha.getMonth() + 1).padStart(2, "0");
  const d = String(fecha.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

interface FiltrosRegistrosCaja {
  rango: RangoRegistros;
  desde: string;
  hasta: string;
  metodo: string;
  concepto: string;
  cajeroId: number | "";
  search: string;
}

function construirParamsRegistros(filtros: FiltrosRegistrosCaja): AuditoriaCobrosParams | null {
  let base: AuditoriaCobrosParams | null;
  if (filtros.rango === "hoy") {
    base = { filtro_temporal: "hoy" };
  } else if (filtros.rango === "ayer") {
    const ayer = new Date();
    ayer.setDate(ayer.getDate() - 1);
    const iso = fechaIsoLocal(ayer);
    base = { filtro_temporal: "personalizado", fecha_inicio: iso, fecha_fin: iso };
  } else {
    if (!filtros.desde && !filtros.hasta) return null;
    base = {
      filtro_temporal: "personalizado",
      fecha_inicio: filtros.desde || undefined,
      fecha_fin: filtros.hasta || undefined,
    };
  }
  if (filtros.metodo && filtros.metodo !== "TODOS") base.metodo_pago = filtros.metodo;
  if (filtros.concepto && filtros.concepto !== "TODOS") base.concepto = filtros.concepto;
  if (filtros.cajeroId !== "") base.cajero_id = Number(filtros.cajeroId);
  if (filtros.search.trim()) base.search = filtros.search.trim();
  return base;
}

const ETIQUETA_METODO_REGISTRO: Record<string, string> = {
  EFECTIVO: "Efectivo",
  QR: "QR",
  TRANSFERENCIA: "Transferencia",
  DESCUENTO: "Descuento",
};

const ETIQUETA_CONCEPTO_REGISTRO: Record<string, string> = {
  CUOTA: "Cuota de plan",
  MATRICULA: "Matrícula",
  ADMISION: "Admisión",
  GARANTIA: "Garantía",
  OTRO: "Otros ingresos",
  DEUDA_HISTORICA: "Deuda histórica",
  DESCUENTO: "Descuento",
};

function etiquetaRangoRegistros(rango: RangoRegistros, desde: string, hasta: string): string {
  if (rango === "hoy") return `Hoy (${new Date().toLocaleDateString("es-BO")})`;
  if (rango === "ayer") {
    const ayer = new Date();
    ayer.setDate(ayer.getDate() - 1);
    return `Ayer (${ayer.toLocaleDateString("es-BO")})`;
  }
  if (desde && hasta) return `Del ${desde} al ${hasta}`;
  if (desde) return `Desde ${desde}`;
  if (hasta) return `Hasta ${hasta}`;
  return "Rango personalizado";
}

type CondicionKey = "REGULAR" | "BECADO" | "BECADO_INSTITUCIONAL";
type DetalleEstadoFiltro = "todos" | "inscritos" | "becados" | "abandonos" | "congelados" | "licencias" | "deuda" | "sin_deuda";

type DetalleFiltro =
  | { tipo: "estado"; valor: "INSCRITO" | "ABANDONO" | "CONGELADO" | "LICENCIA" | "PREINSCRITO"; titulo: string; subtitulo: string }
  | { tipo: "condicion"; valor: CondicionKey; titulo: string; subtitulo: string }
  | { tipo: "carrera"; valor: number; titulo: string; subtitulo: string }
  | { tipo: "global"; valor: null; titulo: string; subtitulo: string };

const CONDICION_META: Record<CondicionKey, { label: string; short: string; color: string; badge: string }> = {
  REGULAR: {
    label: "Regulares",
    short: "Regular",
    color: "#0ea5e9",
    badge: "border-sky-200 bg-sky-50 text-sky-700",
  },
  BECADO: {
    label: "Beca Social / Gobierno",
    short: "Social / Gobierno",
    color: "#8b5cf6",
    badge: "border-violet-200 bg-violet-50 text-violet-700",
  },
  BECADO_INSTITUCIONAL: {
    label: "Beca Institución TECBA",
    short: "Institución TECBA",
    color: "#059669",
    badge: "border-emerald-200 bg-emerald-50 text-emerald-700",
  },
};

const ESTADO_META: Record<string, { label: string; short: string; badge: string; color: string }> = {
  INSCRITO: {
    label: "Inscripto Activo",
    short: "Inscripto",
    badge: "border-emerald-200 bg-emerald-50 text-emerald-700",
    color: "#059669",
  },
  ABANDONO: {
    label: "Deserción / Abandono",
    short: "Abandono",
    badge: "border-red-200 bg-red-50 text-red-700",
    color: "#dc2626",
  },
  CONGELADO: {
    label: "Congelado",
    short: "Congelado",
    badge: "border-amber-200 bg-amber-50 text-amber-700",
    color: "#d97706",
  },
  LICENCIA: {
    label: "Licencia Temporal",
    short: "Licencia",
    badge: "border-violet-200 bg-violet-50 text-violet-700",
    color: "#7c3aed",
  },
  PREINSCRITO: {
    label: "Preinscripto",
    short: "Preinscripto",
    badge: "border-sky-200 bg-sky-50 text-sky-700",
    color: "#0284c7",
  },
};

function condicionDe(estudiante: DashboardCajeraEstudiante): CondicionKey {
  if (estudiante.condicion === "BECADO_INSTITUCIONAL") return "BECADO_INSTITUCIONAL";
  if (estudiante.condicion === "BECADO") return "BECADO";
  return "REGULAR";
}

function estadoEstudiante(estudiante: DashboardCajeraEstudiante) {
  const estadoCode = (estudiante.estado_estudiante || "INSCRITO").toUpperCase();

  if (estadoCode === "ABANDONO") {
    return { label: "Abandono", className: "border-red-200 bg-red-50 text-red-700" };
  }
  if (estadoCode === "CONGELADO") {
    return { label: "Congelado", className: "border-amber-200 bg-amber-50 text-amber-700" };
  }
  if (estadoCode === "LICENCIA") {
    return { label: "Licencia temporal", className: "border-violet-200 bg-violet-50 text-violet-700" };
  }

  if (!estudiante.plan_id) {
    return { label: "Sin plan", className: "border-slate-200 bg-slate-50 text-slate-600" };
  }
  if (estudiante.saldo <= 0.005) {
    if (estudiante.total_beca >= estudiante.total_plan - 0.005 && estudiante.total_beca > 0) {
      return { label: "Cubierto por beca", className: "border-violet-200 bg-violet-50 text-violet-700" };
    }
    return { label: "Al día", className: "border-emerald-200 bg-emerald-50 text-emerald-700" };
  }
  if (estudiante.total_pagado > 0) {
    return { label: "Pago parcial", className: "border-amber-200 bg-amber-50 text-amber-700" };
  }
  return { label: "Con deuda", className: "border-red-200 bg-red-50 text-red-700" };
}

export function DashboardCajeraPage() {
  const navigate = useNavigate();
  const [data, setData] = useState<DashboardCajeraResumen | null>(null);
  const [selectedPeriodos, setSelectedPeriodos] = useState<number[]>([]);
  const [openPeriodosDropdown, setOpenPeriodosDropdown] = useState(false);
  const [initialLoaded, setInitialLoaded] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [detalleFiltro, setDetalleFiltro] = useState<DetalleFiltro | null>(null);
  const [detalleEstado, setDetalleEstado] = useState<DetalleEstadoFiltro>("todos");

  // Tabla de registros de cobro del día / rango personalizado
  const [rangoRegistros, setRangoRegistros] = useState<RangoRegistros>("hoy");
  const [fechaDesdeRegistros, setFechaDesdeRegistros] = useState("");
  const [fechaHastaRegistros, setFechaHastaRegistros] = useState("");
  const [registros, setRegistros] = useState<PagoAuditoriaItem[]>([]);
  const [totalRegistrosTabla, setTotalRegistrosTabla] = useState(0);
  const [totalesRegistros, setTotalesRegistros] = useState({
    suma_recaudado: 0,
    suma_descuento: 0,
    cantidad_operaciones: 0,
  });
  const [loadingRegistros, setLoadingRegistros] = useState(true);
  const [exportandoRegistros, setExportandoRegistros] = useState(false);
  const [errorRegistros, setErrorRegistros] = useState("");
  const [metodoRegistros, setMetodoRegistros] = useState("TODOS");
  const [conceptoRegistros, setConceptoRegistros] = useState("TODOS");
  const [cajeroRegistros, setCajeroRegistros] = useState<number | "">("");
  const [busquedaRegistros, setBusquedaRegistros] = useState("");
  const [busquedaRegistrosDebounced, setBusquedaRegistrosDebounced] = useState("");
  const [cajasFiltro, setCajasFiltro] = useState<
    Array<{ usuario_id: number; nombre_completo: string; nombre_usuario: string }>
  >([]);

  const load = async (pids?: number[]) => {
    setLoading(true);
    setError("");
    try {
      const activePids = pids !== undefined ? pids : (selectedPeriodos.length > 0 ? selectedPeriodos : undefined);
      const res = await fetchDashboardCajera(activePids);
      setData(res);
      if (!initialLoaded && res.periodos_seleccionados) {
        setSelectedPeriodos(res.periodos_seleccionados);
        setInitialLoaded(true);
      }
    } catch {
      setError("No se pudo cargar el resumen de Caja.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  useEffect(() => {
    fetchEstadoControlCajas()
      .then((res) =>
        setCajasFiltro(
          (res.cajas || []).map((c) => ({
            usuario_id: c.usuario_id,
            nombre_completo: c.nombre_completo,
            nombre_usuario: c.nombre_usuario,
          })),
        ),
      )
      .catch(() => {});
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => setBusquedaRegistrosDebounced(busquedaRegistros.trim()), 350);
    return () => clearTimeout(timer);
  }, [busquedaRegistros]);

  const filtrosRegistrosActuales: FiltrosRegistrosCaja = {
    rango: rangoRegistros,
    desde: fechaDesdeRegistros,
    hasta: fechaHastaRegistros,
    metodo: metodoRegistros,
    concepto: conceptoRegistros,
    cajeroId: cajeroRegistros,
    search: busquedaRegistrosDebounced,
  };

  const cargarRegistros = async (paramsArg?: AuditoriaCobrosParams | null) => {
    const params =
      paramsArg === undefined
        ? construirParamsRegistros(filtrosRegistrosActuales)
        : paramsArg;
    if (!params) {
      setRegistros([]);
      setTotalRegistrosTabla(0);
      setTotalesRegistros({ suma_recaudado: 0, suma_descuento: 0, cantidad_operaciones: 0 });
      setErrorRegistros("");
      setLoadingRegistros(false);
      return;
    }
    setLoadingRegistros(true);
    setErrorRegistros("");
    try {
      const res = await fetchAuditoriaCobros({ ...params, page: 1, page_size: 200 });
      setRegistros(res.items || []);
      setTotalRegistrosTabla(res.total || 0);
      setTotalesRegistros({
        suma_recaudado: Number(res.totales?.suma_recaudado || 0),
        suma_descuento: Number(res.totales?.suma_descuento || 0),
        cantidad_operaciones: Number(res.totales?.cantidad_operaciones ?? res.total ?? 0),
      });
    } catch {
      setErrorRegistros("No se pudieron cargar los registros de caja.");
    } finally {
      setLoadingRegistros(false);
    }
  };

  useEffect(() => {
    void cargarRegistros();
  }, [
    rangoRegistros,
    fechaDesdeRegistros,
    fechaHastaRegistros,
    metodoRegistros,
    conceptoRegistros,
    cajeroRegistros,
    busquedaRegistrosDebounced,
  ]);

  const exportarRegistrosPdf = async () => {
    const params = construirParamsRegistros(filtrosRegistrosActuales);
    if (!params) return;
    setExportandoRegistros(true);
    setErrorRegistros("");
    try {
      const todos: PagoAuditoriaItem[] = [];
      let page = 1;
      let total = 0;
      do {
        const res = await fetchAuditoriaCobros({ ...params, page, page_size: 200 });
        total = res.total || 0;
        todos.push(...(res.items || []));
        page += 1;
      } while (todos.length < total && page <= 50);

      const filtrosTexto: string[] = [];
      if (metodoRegistros !== "TODOS") {
        filtrosTexto.push(`Método: ${ETIQUETA_METODO_REGISTRO[metodoRegistros] || metodoRegistros}`);
      }
      if (conceptoRegistros !== "TODOS") {
        filtrosTexto.push(`Concepto: ${ETIQUETA_CONCEPTO_REGISTRO[conceptoRegistros] || conceptoRegistros}`);
      }
      if (cajeroRegistros !== "") {
        const cajero = cajasFiltro.find((c) => c.usuario_id === Number(cajeroRegistros));
        filtrosTexto.push(`Cajero: ${cajero?.nombre_completo || `#${cajeroRegistros}`}`);
      }
      if (busquedaRegistrosDebounced) {
        filtrosTexto.push(`Búsqueda: "${busquedaRegistrosDebounced}"`);
      }
      await exportarRegistrosCajaPdf({
        rangoLabel: etiquetaRangoRegistros(rangoRegistros, fechaDesdeRegistros, fechaHastaRegistros),
        filtros: filtrosTexto,
        items: todos,
      });
    } catch {
      setErrorRegistros("No se pudieron cargar los registros para exportar.");
    } finally {
      setExportandoRegistros(false);
    }
  };

  useRealtimeRefresh({
    modules: ["dashboard", "estudiantes", "matriculaciones", "cajera"],
    onRefresh: () => {
      void load();
      void cargarRegistros();
    },
  });

  const periodosDisponibles: DashboardPeriodoDisponible[] = data?.periodos_disponibles ?? [];

  const togglePeriodo = (pid: number) => {
    let next: number[];
    if (selectedPeriodos.includes(pid)) {
      next = selectedPeriodos.filter((id) => id !== pid);
    } else {
      next = [...selectedPeriodos, pid];
    }
    setSelectedPeriodos(next);
    void load(next);
  };

  const selectSoloVigentes = () => {
    const vigentes = periodosDisponibles.filter((p) => p.actual || p.activo).map((p) => p.id);
    const next = vigentes.length > 0 ? vigentes : (periodosDisponibles[0] ? [periodosDisponibles[0].id] : []);
    setSelectedPeriodos(next);
    void load(next);
  };

  const selectTodosPeriodos = () => {
    const todos = periodosDisponibles.map((p) => p.id);
    setSelectedPeriodos(todos);
    void load(todos);
  };

  const carreras = data?.carreras ?? [];
  const estudiantesDetalle = data?.estudiantes_detalle ?? [];
  const opcionesCajeros =
    cajasFiltro.length > 0
      ? cajasFiltro
      : (data?.cajeros_resumen ?? []).map((c) => ({
          usuario_id: c.usuario_id,
          nombre_completo: c.nombre_cajero,
          nombre_usuario: c.usuario_login,
        }));
  const composicion = data?.composicion ?? {
    regulares: 0,
    becados_social: 0,
    becados_institucional: 0,
    abandonos: 0,
    congelados: 0,
    licencias: 0,
    total: 0,
  };

  const totalEstudiantes = data?.total_estudiantes ?? composicion.total;
  const totalInscritos = data?.inscritos ?? composicion.regulares + composicion.becados_social + composicion.becados_institucional;
  const totalAbandonos = data?.abandonos ?? composicion.abandonos ?? 0;
  const totalCongelados = data?.congelados ?? composicion.congelados ?? 0;
  const totalLicencias = data?.licencias ?? composicion.licencias ?? 0;
  const totalBecados = data?.becados ?? (composicion.becados_social + composicion.becados_institucional);

  // Tasas
  const tasaRetencion = totalEstudiantes > 0 ? (totalInscritos / totalEstudiantes) * 100 : 100;
  const tasaRecaudacion = data && data.total_plan > 0 ? Math.min(100, (data.total_pagado / data.total_plan) * 100) : 0;

  // Segmentación Poblacional para Donut
  const poblacionItems = useMemo(() => {
    return [
      {
        key: "INSCRITO_REGULAR",
        label: "Inscriptos Regulares",
        value: composicion.regulares,
        color: "#059669",
        estado: "INSCRITO" as const,
        condicion: "REGULAR" as const,
      },
      {
        key: "INSCRITO_BECA_TECBA",
        label: "Beca Institución TECBA",
        value: composicion.becados_institucional,
        color: "#10b981",
        estado: "INSCRITO" as const,
        condicion: "BECADO_INSTITUCIONAL" as const,
      },
      {
        key: "INSCRITO_BECA_SOCIAL",
        label: "Beca Social / Gobierno",
        value: composicion.becados_social,
        color: "#8b5cf6",
        estado: "INSCRITO" as const,
        condicion: "BECADO" as const,
      },
      {
        key: "ABANDONO",
        label: "Deserción / Abandono",
        value: totalAbandonos,
        color: "#dc2626",
        estado: "ABANDONO" as const,
        condicion: null,
      },
      {
        key: "CONGELADO",
        label: "Congelado",
        value: totalCongelados,
        color: "#f59e0b",
        estado: "CONGELADO" as const,
        condicion: null,
      },
      {
        key: "LICENCIA",
        label: "Licencia Temporal",
        value: totalLicencias,
        color: "#7c3aed",
        estado: "LICENCIA" as const,
        condicion: null,
      },
    ].filter((item) => item.value > 0);
  }, [composicion, totalAbandonos, totalCongelados, totalLicencias]);

  const poblacionSegments = useMemo(() => {
    const total = totalEstudiantes || 1;
    let acumulado = 0;
    return poblacionItems.flatMap((item) => {
      const porcentaje = (item.value / total) * 100;
      if (porcentaje <= 0) return [];
      const segmento = { ...item, inicio: acumulado, fin: acumulado + porcentaje };
      acumulado += porcentaje;
      return [segmento];
    });
  }, [poblacionItems, totalEstudiantes]);

  const poblacionDonut = poblacionSegments.length > 0
    ? `conic-gradient(${poblacionSegments
        .map((segmento) => `${segmento.color} ${segmento.inicio}% ${segmento.fin}%`)
        .join(", ")})`
    : "conic-gradient(#e2e8f0 0% 100%)";

  const segmentoDesdeClick = (
    event: ReactMouseEvent<HTMLDivElement>,
    segmentos: Array<{ inicio: number; fin: number }>,
  ): number | null => {
    const rect = event.currentTarget.getBoundingClientRect();
    const x = event.clientX - (rect.left + rect.width / 2);
    const y = event.clientY - (rect.top + rect.height / 2);
    if (Math.hypot(x, y) < rect.width * 0.16) return null;

    let angulo = (Math.atan2(y, x) * 180) / Math.PI + 90;
    if (angulo < 0) angulo += 360;

    const indice = segmentos.findIndex((segmento) => angulo >= segmento.inicio && angulo < segmento.fin);
    return indice >= 0 ? indice : null;
  };

  const abrirDetalle = (filtro: DetalleFiltro, estadoInicial: DetalleEstadoFiltro = "todos") => {
    setDetalleFiltro(filtro);
    setDetalleEstado(estadoInicial);
  };

  const detalleBase = useMemo(() => {
    if (!detalleFiltro) return [];
    if (detalleFiltro.tipo === "estado") {
      return estudiantesDetalle.filter(
        (e) => (e.estado_estudiante || "INSCRITO").toUpperCase() === detalleFiltro.valor
      );
    }
    if (detalleFiltro.tipo === "condicion") {
      return estudiantesDetalle.filter((e) => condicionDe(e) === detalleFiltro.valor);
    }
    if (detalleFiltro.tipo === "carrera") {
      return estudiantesDetalle.filter((e) => e.carrera_id === detalleFiltro.valor);
    }
    return estudiantesDetalle;
  }, [detalleFiltro, estudiantesDetalle]);

  const detalleRows = useMemo(() => {
    if (detalleEstado === "inscritos") {
      return detalleBase.filter((e) => (e.estado_estudiante || "INSCRITO").toUpperCase() === "INSCRITO");
    }
    if (detalleEstado === "becados") {
      return detalleBase.filter((e) => e.condicion && e.condicion !== "REGULAR");
    }
    if (detalleEstado === "abandonos") {
      return detalleBase.filter((e) => (e.estado_estudiante || "").toUpperCase() === "ABANDONO");
    }
    if (detalleEstado === "congelados") {
      return detalleBase.filter((e) => (e.estado_estudiante || "").toUpperCase() === "CONGELADO");
    }
    if (detalleEstado === "licencias") {
      return detalleBase.filter((e) => (e.estado_estudiante || "").toUpperCase() === "LICENCIA");
    }
    if (detalleEstado === "deuda") {
      return detalleBase.filter(
        (e) => (e.estado_estudiante || "INSCRITO").toUpperCase() === "INSCRITO" && e.plan_id && e.saldo > 0.005
      );
    }
    if (detalleEstado === "sin_deuda") {
      return detalleBase.filter(
        (e) => !e.plan_id || e.saldo <= 0.005
      );
    }
    return detalleBase;
  }, [detalleBase, detalleEstado]);

  const detalleResumen = useMemo(() => {
    const estudiantesUnicos = new Set(detalleRows.map((e) => e.estudiante_id));
    const inscritosUnicos = new Set(
      detalleRows.filter((e) => (e.estado_estudiante || "INSCRITO").toUpperCase() === "INSCRITO").map((e) => e.estudiante_id)
    );
    const conDeuda = new Set(
      detalleRows
        .filter((e) => (e.estado_estudiante || "INSCRITO").toUpperCase() === "INSCRITO" && e.plan_id && e.saldo > 0.005)
        .map((e) => e.estudiante_id),
    );
    const verDeudaLicencia =
      detalleFiltro?.tipo === "estado" && detalleFiltro.valor === "LICENCIA";
    return {
      estudiantes: estudiantesUnicos.size,
      inscritos: inscritosUnicos.size,
      conDeuda: conDeuda.size,
      totalPlan: detalleRows.reduce((sum, e) => sum + Number(e.total_plan || 0), 0),
      totalBeca: detalleRows.reduce((sum, e) => sum + Number(e.total_beca || 0), 0),
      totalPagado: detalleRows.reduce((sum, e) => sum + Number(e.total_pagado || 0), 0),
      saldoReal: detalleRows
        .filter((e) => {
          const est = (e.estado_estudiante || "INSCRITO").toUpperCase();
          return est === "INSCRITO" || (verDeudaLicencia && est === "LICENCIA");
        })
        .reduce((sum, e) => sum + Number(e.saldo || 0), 0),
    };
  }, [detalleRows, detalleFiltro]);

  return (
    <section>
      <PageHeader
        eyebrow="Módulo de Caja"
        title="Panel de control de Caja"
        description="Filtro de períodos académicos, segmentación de estudiantes, balance financiero y recaudación por carrera."
        action={
          <button
            type="button"
            disabled={!data}
            onClick={() => {
              if (!data) return;
              openPrintPdf(
                "TECBA — Panel de Control de Caja",
                `Generado: ${new Date().toLocaleString("es-BO")}`,
                ["Carrera", "Total", "Inscriptos", "Becados", "Abandonos", "Congelados", "Ingreso Actual (Bs)", "Ingreso Extra (Bs)", "Recaudado Total (Bs)", "Becas (Bs)", "Deuda Real (Bs)"],
                carreras.map((c) => [
                  c.carrera_nombre,
                  c.total_estudiantes ?? c.estudiantes_con_plan ?? 0,
                  c.inscritos ?? c.estudiantes_con_plan ?? 0,
                  c.becados ?? 0,
                  c.abandonos ?? 0,
                  c.congelados ?? 0,
                  fmtMoney(c.total_pagado),
                  fmtMoney(Number((c as any).ingreso_extra || 0)),
                  fmtMoney((c.total_pagado || 0) + Number((c as any).ingreso_extra || 0)),
                  fmtMoney(c.total_beca ?? 0),
                  fmtMoney(c.saldo),
                ]),
              );
            }}
            className="inline-flex items-center gap-1.5 rounded-xl bg-teal-600 px-3.5 py-2 text-xs font-bold text-white shadow-sm hover:bg-teal-700 disabled:opacity-40"
          >
            <FileDown size={14} />
            Exportar PDF
          </button>
        }
      />

      <TurnoCajaBanner className="mb-6" />

      {/* Barra de Filtro de Períodos Académicos */}
      <article
        className="mb-6 rounded-2xl bg-white p-5 shadow-sm"
        style={{ border: "1px solid #e2e8f0" }}
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#0b1a30] text-white">
              <Calendar className="h-4 w-4 text-[#dc661f]" />
            </div>
            <div>
              <h3 className="text-xs font-black uppercase tracking-[0.14em] text-slate-800">
                Filtro por Período Académico
              </h3>
              <p className="text-[11px] text-slate-400">
                {selectedPeriodos.length === 0
                  ? "Ningún período marcado (mostrando consolidado general)."
                  : `${selectedPeriodos.length} período(s) seleccionado(s).`}
              </p>
            </div>
          </div>

          <div className="relative">
            <button
              type="button"
              onClick={() => setOpenPeriodosDropdown((v) => !v)}
              className="inline-flex items-center gap-2 rounded-xl border border-teal-500/40 bg-white px-4 py-2 text-xs font-bold text-slate-800 shadow-sm hover:bg-slate-50"
            >
              <Calendar className="h-4 w-4 text-teal-600" />
              {selectedPeriodos.length === 0
                ? `Todos los períodos (${periodosDisponibles.length})`
                : `${selectedPeriodos.length} período(s) seleccionado(s)`}
            </button>
            {openPeriodosDropdown && (
              <div className="absolute right-0 z-30 mt-2 w-72 rounded-2xl border border-slate-200 bg-white p-3 shadow-xl">
                <div className="mb-2 flex items-center justify-between border-b border-slate-100 pb-2 text-xs">
                  <button
                    type="button"
                    onClick={selectTodosPeriodos}
                    className="font-bold text-teal-700 hover:underline"
                  >
                    Seleccionar todos
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedPeriodos([]);
                      void load([]);
                    }}
                    className="font-semibold text-slate-500 hover:text-slate-800"
                  >
                    Limpiar
                  </button>
                </div>
                <div className="max-h-64 space-y-1.5 overflow-y-auto">
                  {periodosDisponibles.map((p) => {
                    const isSelected = selectedPeriodos.includes(p.id);
                    return (
                      <label
                        key={p.id}
                        className="flex cursor-pointer items-start gap-2.5 rounded-xl px-2 py-1.5 hover:bg-slate-50"
                      >
                        <input
                          type="checkbox"
                          checked={isSelected}
                          onChange={() => togglePeriodo(p.id)}
                          className="mt-0.5 h-4 w-4 rounded border-slate-300 text-teal-600 focus:ring-teal-500"
                        />
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-slate-800">{p.nombre}</p>
                          <p className="text-[10px] text-slate-400">
                            {p.actual ? "ACTUAL" : p.activo ? "ACTIVO" : "CERRADO"}
                          </p>
                        </div>
                      </label>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </div>
      </article>

      {error && (
        <div
          className="mb-5 rounded-xl px-4 py-3 text-sm font-medium"
          style={{ background: "#fff5f0", color: "#c0440f", border: "1px solid #fcd5bc" }}
        >
          ⚠ {error}
        </div>
      )}

      {/* 1. Indicadores de Población Estudiantil */}
      <div className="mb-3 flex items-center gap-2">
        <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-[#0b1a30]/10 text-[#0b1a30]">
          <Users className="h-3.5 w-3.5" />
        </span>
        <h3 className="text-xs font-black uppercase tracking-[0.14em] text-slate-700">
          Segmentación de Población Estudiantil
        </h3>
      </div>
      <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
        {/* Total Estudiantes */}
        <button
          type="button"
          onClick={() =>
            abrirDetalle({
              tipo: "global",
              valor: null,
              titulo: "Población Estudiantil Total",
              subtitulo: "Todos los estudiantes vinculados al período.",
            })
          }
          className="group relative overflow-hidden rounded-2xl border border-slate-200/90 bg-white p-4 text-left shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:border-slate-300 hover:shadow-md"
        >
          <div className="flex items-start justify-between gap-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
              Total Estudiantes
            </span>
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-700 transition-transform duration-200 group-hover:scale-105">
              <Users className="h-5 w-5" />
            </span>
          </div>
          <p className="mt-2.5 text-2xl font-black tracking-tight text-slate-900">
            {loading ? "..." : totalEstudiantes}
          </p>
          <div className="mt-2 flex items-center gap-1.5 text-[11px] font-medium text-slate-400">
            <span className="h-1.5 w-1.5 rounded-full bg-slate-400" />
            <span>100% del período</span>
          </div>
          <span className="absolute inset-x-0 bottom-0 h-1 bg-slate-300/80 transition-colors group-hover:bg-slate-500" />
        </button>

        {/* Inscriptos Activos */}
        <button
          type="button"
          onClick={() =>
            abrirDetalle({
              tipo: "estado",
              valor: "INSCRITO",
              titulo: "Inscriptos Activos",
              subtitulo: "Estudiantes activos cursando regularmente o con beca.",
            })
          }
          className="group relative overflow-hidden rounded-2xl border border-emerald-200/80 bg-white p-4 text-left shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:border-emerald-300 hover:shadow-md"
        >
          <div className="flex items-start justify-between gap-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-700">
              Inscriptos Activos
            </span>
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 transition-transform duration-200 group-hover:scale-105">
              <UserCheck className="h-5 w-5" />
            </span>
          </div>
          <p className="mt-2.5 text-2xl font-black tracking-tight text-slate-900">
            {loading ? "..." : totalInscritos}
          </p>
          <div className="mt-2 flex items-center gap-1.5 text-[11px] font-medium text-emerald-600">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
            <span>
              {totalEstudiantes > 0 ? `${Math.round((totalInscritos / totalEstudiantes) * 100)}%` : "0%"} cursando
            </span>
          </div>
          <span className="absolute inset-x-0 bottom-0 h-1 bg-emerald-400/80 transition-colors group-hover:bg-emerald-600" />
        </button>

        {/* Becados */}
        <button
          type="button"
          onClick={() =>
            abrirDetalle({
              tipo: "condicion",
              valor: "BECADO",
              titulo: "Estudiantes Becados",
              subtitulo: "Beneficiarios de Beca Institucional TECBA o Beca Social Gobierno.",
            })
          }
          className="group relative overflow-hidden rounded-2xl border border-violet-200/80 bg-white p-4 text-left shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:border-violet-300 hover:shadow-md"
        >
          <div className="flex items-start justify-between gap-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-violet-700">
              Becados Activos
            </span>
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-violet-50 text-violet-600 transition-transform duration-200 group-hover:scale-105">
              <Gift className="h-5 w-5" />
            </span>
          </div>
          <p className="mt-2.5 text-2xl font-black tracking-tight text-slate-900">
            {loading ? "..." : totalBecados}
          </p>
          <div className="mt-2 flex items-center gap-1.5 text-[11px] font-medium text-violet-600">
            <span className="h-1.5 w-1.5 rounded-full bg-violet-500" />
            <span>
              {totalEstudiantes > 0 ? `${Math.round((totalBecados / totalEstudiantes) * 100)}%` : "0%"} con beca
            </span>
          </div>
          <span className="absolute inset-x-0 bottom-0 h-1 bg-violet-400/80 transition-colors group-hover:bg-violet-600" />
        </button>

        {/* Deserción / Abandonos */}
        <button
          type="button"
          onClick={() =>
            abrirDetalle({
              tipo: "estado",
              valor: "ABANDONO",
              titulo: "Estudiantes en Abandono / Deserción",
              subtitulo: "Planes cerrados por retiro o abandono económico. Pagos pasados resguardados.",
            })
          }
          className="group relative overflow-hidden rounded-2xl border border-rose-200/80 bg-white p-4 text-left shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:border-rose-300 hover:shadow-md"
        >
          <div className="flex items-start justify-between gap-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-rose-700">
              Abandonos
            </span>
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-rose-50 text-rose-600 transition-transform duration-200 group-hover:scale-105">
              <UserX className="h-5 w-5" />
            </span>
          </div>
          <p className="mt-2.5 text-2xl font-black tracking-tight text-slate-900">
            {loading ? "..." : totalAbandonos}
          </p>
          <div className="mt-2 flex items-center gap-1.5 text-[11px] font-medium text-rose-600">
            <span className="h-1.5 w-1.5 rounded-full bg-rose-500" />
            <span>Deserción / retiro</span>
          </div>
          <span className="absolute inset-x-0 bottom-0 h-1 bg-rose-400/80 transition-colors group-hover:bg-rose-600" />
        </button>

        {/* Congelados */}
        <button
          type="button"
          onClick={() =>
            abrirDetalle({
              tipo: "estado",
              valor: "CONGELADO",
              titulo: "Estudiantes con Matrícula Congelada",
              subtitulo: "Licencias temporales y reservas académicas. Planes en pausa.",
            })
          }
          className="group relative overflow-hidden rounded-2xl border border-amber-200/80 bg-white p-4 text-left shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:border-amber-300 hover:shadow-md"
        >
          <div className="flex items-start justify-between gap-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-amber-700">
              Congelamientos
            </span>
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-600 transition-transform duration-200 group-hover:scale-105">
              <Snowflake className="h-5 w-5" />
            </span>
          </div>
          <p className="mt-2.5 text-2xl font-black tracking-tight text-slate-900">
            {loading ? "..." : totalCongelados}
          </p>
          <div className="mt-2 flex items-center gap-1.5 text-[11px] font-medium text-amber-600">
            <span className="h-1.5 w-1.5 rounded-full bg-amber-500" />
            <span>Planes en pausa</span>
          </div>
          <span className="absolute inset-x-0 bottom-0 h-1 bg-amber-400/80 transition-colors group-hover:bg-amber-600" />
        </button>

        {/* Licencias temporales */}
        <button
          type="button"
          onClick={() =>
            abrirDetalle({
              tipo: "estado",
              valor: "LICENCIA",
              titulo: "Estudiantes con Licencia Temporal",
              subtitulo: "Permisos temporales con fecha de inicio, fin y retorno.",
            })
          }
          className="group relative overflow-hidden rounded-2xl border border-indigo-200/80 bg-white p-4 text-left shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:border-indigo-300 hover:shadow-md"
        >
          <div className="flex items-start justify-between gap-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-indigo-700">
              Licencias
            </span>
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 transition-transform duration-200 group-hover:scale-105">
              <Calendar className="h-5 w-5" />
            </span>
          </div>
          <p className="mt-2.5 text-2xl font-black tracking-tight text-slate-900">
            {loading ? "..." : totalLicencias}
          </p>
          <div className="mt-2 flex items-center gap-1.5 text-[11px] font-medium text-indigo-600">
            <span className="h-1.5 w-1.5 rounded-full bg-indigo-500" />
            <span>Permisos temporales</span>
          </div>
          <span className="absolute inset-x-0 bottom-0 h-1 bg-indigo-400/80 transition-colors group-hover:bg-indigo-600" />
        </button>
      </div>

      {/* 2. Indicadores Financieros & Recaudación */}
      <div className="mb-2 mt-6 flex items-center gap-2">
        <CircleDollarSign className="h-4 w-4 text-[#0b1a30]" />
        <h3 className="text-xs font-black uppercase tracking-[0.14em] text-slate-600">
          Balance y Recaudación de Caja
        </h3>
      </div>
      <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
        {/* Total Recaudado Real */}
        <article className="rounded-2xl border border-emerald-100 bg-emerald-50/40 p-4 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-800">
              Total Recaudado Real
            </span>
            <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-emerald-100 text-emerald-700">
              <Wallet className="h-4 w-4" />
            </div>
          </div>
          <p className="mt-2 text-xl font-black text-emerald-700">
            Bs {loading ? "..." : fmtMoney(data?.total_pagado ?? 0)}
          </p>
          <p className="mt-1 text-[10px] font-medium text-emerald-600/90">
            Ingresos reales ingresados en caja (incluye egresados/retirados).
          </p>
        </article>

        {/* Deuda Real Activa (Solo Inscritos) */}
        <article className="rounded-2xl border border-orange-100 bg-orange-50/40 p-4 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-bold uppercase tracking-wider text-orange-800">
              Deuda Real Activa
            </span>
            <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-orange-100 text-orange-700">
              <CircleDollarSign className="h-4 w-4" />
            </div>
          </div>
          <p className="mt-2 text-xl font-black text-orange-700">
            Bs {loading ? "..." : fmtMoney(data?.saldo ?? 0)}
          </p>
          <p className="mt-1 text-[10px] font-medium text-orange-600/90">
            Saldo pendiente <b>exclusivamente</b> de alumnos inscriptos activos.
          </p>
        </article>

        {/* Becas Otorgadas */}
        <article className="rounded-2xl border border-violet-100 bg-violet-50/40 p-4 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-bold uppercase tracking-wider text-violet-800">
              Becas Otorgadas
            </span>
            <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-violet-100 text-violet-700">
              <Award className="h-4 w-4" />
            </div>
          </div>
          <p className="mt-2 text-xl font-black text-violet-700">
            Bs {loading ? "..." : fmtMoney(data?.total_beca ?? 0)}
          </p>
          <p className="mt-1 text-[10px] font-medium text-violet-600/90">
            Subsidio académico cubierto por convenios o beca institucional.
          </p>
        </article>

        {/* Tasa de Retención & Recaudación */}
        <article className="rounded-2xl border border-sky-100 bg-sky-50/40 p-4 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-bold uppercase tracking-wider text-sky-800">
              Eficacia y Retención
            </span>
            <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-sky-100 text-sky-700">
              <Percent className="h-4 w-4" />
            </div>
          </div>
          <div className="mt-2 flex items-baseline justify-between">
            <span className="text-xl font-black text-sky-800">{tasaRetencion.toFixed(1)}%</span>
            <span className="text-xs font-bold text-slate-500">
              Cobranza: {tasaRecaudacion.toFixed(0)}%
            </span>
          </div>
          <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-sky-100">
            <div
              className="h-full rounded-full bg-sky-600"
              style={{ width: `${Math.min(100, Math.max(0, tasaRetencion))}%` }}
            />
          </div>
        </article>
      </div>

      {/* Gráfico Donut de Población y Resumen de Estado */}
      <article
        className="mt-6 rounded-2xl bg-white p-6 shadow-sm"
        style={{ border: "1px solid #f1f5f9" }}
      >
        <div className="mb-5 flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2">
            <Users className="h-4 w-4 text-[#0b1a30]" />
            <div>
              <h3 className="text-sm font-black uppercase tracking-[0.12em] text-slate-800">
                Distribución Institucional de Alumnos
              </h3>
              <p className="text-[10px] text-slate-400">
                Relación de inscriptos regulares, becados, deserciones, congelamientos y licencias temporales.
              </p>
            </div>
          </div>
          <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-bold text-slate-700">
            {totalEstudiantes} Alumno(s) en total
          </span>
        </div>

        {loading ? (
          <p className="py-8 text-center text-sm text-slate-400">Cargando distribución...</p>
        ) : totalEstudiantes === 0 ? (
          <div className="flex flex-col items-center justify-center py-8 text-center">
            <Users className="h-8 w-8 text-slate-300" />
            <p className="mt-2 text-sm font-semibold text-slate-500">
              No hay estudiantes vinculados a los períodos seleccionados.
            </p>
          </div>
        ) : (
          <div className="grid gap-6 lg:grid-cols-[200px_1fr] lg:items-center">
            <div className="flex flex-col items-center">
              <div
                className="relative h-44 w-44 cursor-pointer rounded-full transition-transform hover:scale-[1.02]"
                style={{ background: poblacionDonut }}
                role="button"
                tabIndex={0}
                title="Clic en un sector para ver los estudiantes"
                onClick={(event) => {
                  const indice = segmentoDesdeClick(event, poblacionSegments);
                  if (indice !== null) {
                    const item = poblacionSegments[indice];
                    if (item.estado) {
                      abrirDetalle({
                        tipo: "estado",
                        valor: item.estado,
                        titulo: item.label,
                        subtitulo: `Estudiantes en estado ${item.label}.`,
                      });
                    }
                  }
                }}
              >
                <div className="absolute inset-[20px] flex flex-col items-center justify-center rounded-full bg-white shadow-inner">
                  <span className="text-2xl font-black text-slate-800">{totalInscritos}</span>
                  <span className="text-[9px] font-bold uppercase tracking-wider text-emerald-600">
                    Inscritos Activos
                  </span>
                  <span className="text-[8px] text-slate-400">de {totalEstudiantes}</span>
                </div>
              </div>
              <p className="mt-2 text-center text-[10px] text-slate-400">
                Clic en la dona o en una tarjeta para ver alumnos
              </p>
            </div>

            <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-5">
              {/* Regulares */}
              <button
                type="button"
                onClick={() =>
                  abrirDetalle({
                    tipo: "condicion",
                    valor: "REGULAR",
                    titulo: "Inscriptos Regulares",
                    subtitulo: "Estudiantes con matrícula regular activa.",
                  })
                }
                className="group rounded-xl border border-emerald-100 bg-emerald-50/30 p-3.5 text-left transition hover:border-emerald-300 hover:bg-emerald-50/60"
              >
                <div className="flex items-center gap-2">
                  <span className="h-2.5 w-2.5 rounded-full bg-[#059669]" />
                  <span className="text-[10px] font-black uppercase tracking-wide text-slate-700">
                    Inscriptos Regulares
                  </span>
                </div>
                <p className="mt-2 text-2xl font-black text-emerald-700">{composicion.regulares}</p>
                <p className="text-[10px] text-slate-500">
                  {totalEstudiantes > 0 ? ((composicion.regulares / totalEstudiantes) * 100).toFixed(1) : 0}% del total
                </p>
                <div className="mt-2 flex items-center justify-between border-t border-emerald-100 pt-2 text-[10px] font-bold text-emerald-700">
                  <span>Ver listado</span>
                  <ChevronRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                </div>
              </button>

              {/* Becados */}
              <button
                type="button"
                onClick={() =>
                  abrirDetalle({
                    tipo: "condicion",
                    valor: "BECADO",
                    titulo: "Estudiantes Becados (TECBA + Social)",
                    subtitulo: "Desglose de becas otorgadas.",
                  })
                }
                className="group rounded-xl border border-violet-100 bg-violet-50/30 p-3.5 text-left transition hover:border-violet-300 hover:bg-violet-50/60"
              >
                <div className="flex items-center gap-2">
                  <span className="h-2.5 w-2.5 rounded-full bg-[#8b5cf6]" />
                  <span className="text-[10px] font-black uppercase tracking-wide text-slate-700">
                    Estudiantes Becados
                  </span>
                </div>
                <p className="mt-2 text-2xl font-black text-violet-700">{totalBecados}</p>
                <p className="text-[10px] text-slate-500">
                  {composicion.becados_institucional} TECBA · {composicion.becados_social} Social
                </p>
                <div className="mt-2 flex items-center justify-between border-t border-violet-100 pt-2 text-[10px] font-bold text-violet-700">
                  <span>Ver becados</span>
                  <ChevronRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                </div>
              </button>

              {/* Abandonos */}
              <button
                type="button"
                onClick={() =>
                  abrirDetalle({
                    tipo: "estado",
                    valor: "ABANDONO",
                    titulo: "Deserción / Abandonos",
                    subtitulo: "Estudiantes que abandonaron durante la gestión.",
                  })
                }
                className="group rounded-xl border border-red-100 bg-red-50/30 p-3.5 text-left transition hover:border-red-300 hover:bg-red-50/60"
              >
                <div className="flex items-center gap-2">
                  <span className="h-2.5 w-2.5 rounded-full bg-[#dc2626]" />
                  <span className="text-[10px] font-black uppercase tracking-wide text-slate-700">
                    Deserción / Abandono
                  </span>
                </div>
                <p className="mt-2 text-2xl font-black text-red-600">{totalAbandonos}</p>
                <p className="text-[10px] text-slate-500">
                  {totalEstudiantes > 0 ? ((totalAbandonos / totalEstudiantes) * 100).toFixed(1) : 0}% tasa deserción
                </p>
                <div className="mt-2 flex items-center justify-between border-t border-red-100 pt-2 text-[10px] font-bold text-red-600">
                  <span>Sin saldo futuro</span>
                  <ChevronRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                </div>
              </button>

              {/* Congelados */}
              <button
                type="button"
                onClick={() =>
                  abrirDetalle({
                    tipo: "estado",
                    valor: "CONGELADO",
                    titulo: "Congelamientos",
                    subtitulo: "Matrículas en pausa que no generan mora activa.",
                  })
                }
                className="group rounded-xl border border-amber-100 bg-amber-50/30 p-3.5 text-left transition hover:border-amber-300 hover:bg-amber-50/60"
              >
                <div className="flex items-center gap-2">
                  <span className="h-2.5 w-2.5 rounded-full bg-[#f59e0b]" />
                  <span className="text-[10px] font-black uppercase tracking-wide text-slate-700">
                    Congelados
                  </span>
                </div>
                <p className="mt-2 text-2xl font-black text-amber-600">{totalCongelados}</p>
                <p className="text-[10px] text-slate-500">
                  {totalEstudiantes > 0 ? ((totalCongelados / totalEstudiantes) * 100).toFixed(1) : 0}% congelados
                </p>
                <div className="mt-2 flex items-center justify-between border-t border-amber-100 pt-2 text-[10px] font-bold text-amber-600">
                  <span>Planes en pausa</span>
                  <ChevronRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                </div>
              </button>

              {/* Licencias temporales */}
              <button
                type="button"
                onClick={() =>
                  abrirDetalle({
                    tipo: "estado",
                    valor: "LICENCIA",
                    titulo: "Licencias Temporales",
                    subtitulo: "Permisos temporales con fecha de retorno al estado regular.",
                  })
                }
                className="group rounded-xl border border-violet-100 bg-violet-50/30 p-3.5 text-left transition hover:border-violet-300 hover:bg-violet-50/60"
              >
                <div className="flex items-center gap-2">
                  <span className="h-2.5 w-2.5 rounded-full bg-[#7c3aed]" />
                  <span className="text-[10px] font-black uppercase tracking-wide text-slate-700">
                    Licencia Temporal
                  </span>
                </div>
                <p className="mt-2 text-2xl font-black text-violet-700">{totalLicencias}</p>
                <p className="text-[10px] text-slate-500">
                  {data?.licencias_vigentes ?? 0} vigentes · {data?.licencias_programadas ?? 0} programada(s)
                  {(data?.licencias_sin_fechas ?? 0) > 0 ? ` · ${data?.licencias_sin_fechas} sin fechas` : ""}
                </p>
                <div className="mt-2 flex items-center justify-between border-t border-violet-100 pt-2 text-[10px] font-bold text-violet-600">
                  <span>Ver licencias</span>
                  <ChevronRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                </div>
              </button>
            </div>
          </div>
        )}
      </article>

      {/* 3. Desglose y Balance por Carrera Académica */}
      <article
        className="mt-6 rounded-2xl bg-white p-6 shadow-sm"
        style={{ border: "1px solid #f1f5f9" }}
      >
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2">
            <BarChart3 className="h-4 w-4 text-[#dc661f]" />
            <div>
              <h3 className="text-sm font-black uppercase tracking-[0.12em] text-slate-800">
                Desglose y Balance por Carrera Profesional
              </h3>
              <p className="text-[10px] text-slate-400">
                Población vinculada, recaudación real y deuda real activa filtrada por los períodos seleccionados.
              </p>
            </div>
          </div>
          <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-bold text-slate-700">
            {carreras.length} Carrera(s) en este período
          </span>
        </div>

        {loading ? (
          <p className="py-8 text-center text-sm text-slate-400">Cargando carreras...</p>
        ) : carreras.length === 0 ? (
          <div className="py-8 text-center text-sm text-slate-500">
            No se encontraron carreras vinculadas a los períodos seleccionados.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[840px] text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 text-[10px] font-black uppercase tracking-wider text-slate-600">
                <tr>
                  <th className="px-3 py-3">Carrera Profesional</th>
                  <th className="px-3 py-3 text-center">Total Alumnos</th>
                  <th className="px-3 py-3 text-center text-emerald-700">Inscriptos</th>
                  <th className="px-3 py-3 text-center text-violet-700">Becados</th>
                  <th className="px-3 py-3 text-center text-red-600">Abandonos</th>
                  <th className="px-3 py-3 text-center text-amber-600">Congelados</th>
                  <th className="px-3 py-3 text-center text-violet-700">Licencias</th>
                  <th className="px-3 py-3 text-right text-emerald-700">Ingreso Actual (Bs)</th>
                  <th className="px-3 py-3 text-right text-teal-700">Ingreso Extra (Bs)</th>
                  <th className="px-3 py-3 text-right text-emerald-800">Recaudado Total (Bs)</th>
                  <th className="px-3 py-3 text-right text-violet-700">Becas (Bs)</th>
                  <th className="px-3 py-3 text-right text-orange-700">Deuda Real (Bs)</th>
                  <th className="px-3 py-3 text-center">Acción</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {carreras.map((c) => {
                  const cTotal = c.total_estudiantes ?? c.estudiantes_con_plan ?? 0;
                  const cInscritos = c.inscritos ?? c.estudiantes_con_plan ?? 0;
                  const cBecados = c.becados ?? 0;
                  const cAbandonos = c.abandonos ?? 0;
                  const cCongelados = c.congelados ?? 0;
                  const cLicencias = c.licencias ?? 0;

                  return (
                    <tr key={c.carrera_id} className="hover:bg-slate-50/80 transition-colors">
                      <td className="px-3 py-3">
                        <p className="font-bold text-slate-800">{c.carrera_nombre}</p>
                        <p className="text-[10px] text-slate-400">{c.planes} plan(es) registrado(s)</p>
                      </td>
                      <td className="px-3 py-3 text-center font-bold text-slate-700">{cTotal}</td>
                      <td className="px-3 py-3 text-center">
                        <span className="inline-flex rounded-full bg-emerald-50 px-2 py-0.5 font-black text-emerald-700">
                          {cInscritos}
                        </span>
                      </td>
                      <td className="px-3 py-3 text-center">
                        <span className="inline-flex rounded-full bg-violet-50 px-2 py-0.5 font-bold text-violet-700">
                          {cBecados}
                        </span>
                      </td>
                      <td className="px-3 py-3 text-center">
                        {cAbandonos > 0 ? (
                          <span className="inline-flex rounded-full bg-red-50 px-2 py-0.5 font-bold text-red-600">
                            {cAbandonos}
                          </span>
                        ) : (
                          <span className="text-slate-300">0</span>
                        )}
                      </td>
                      <td className="px-3 py-3 text-center">
                        {cCongelados > 0 ? (
                          <span className="inline-flex rounded-full bg-amber-50 px-2 py-0.5 font-bold text-amber-600">
                            {cCongelados}
                          </span>
                        ) : (
                          <span className="text-slate-300">0</span>
                        )}
                      </td>
                      <td className="px-3 py-3 text-center">
                        {cLicencias > 0 ? (
                          <span className="inline-flex rounded-full bg-violet-50 px-2 py-0.5 font-bold text-violet-700">
                            {cLicencias}
                          </span>
                        ) : (
                          <span className="text-slate-300">0</span>
                        )}
                      </td>
                      <td className="px-3 py-3 text-right font-mono font-bold text-emerald-700">
                        Bs {fmtMoney(c.total_pagado)}
                      </td>
                      <td className="px-3 py-3 text-right font-mono font-bold text-teal-700">
                        {(c as any).ingreso_extra > 0 ? `Bs ${fmtMoney((c as any).ingreso_extra)}` : "—"}
                      </td>
                      <td className="px-3 py-3 text-right font-mono font-black text-emerald-800">
                        Bs {fmtMoney((c.total_pagado || 0) + Number((c as any).ingreso_extra || 0))}
                      </td>
                      <td className="px-3 py-3 text-right font-mono font-bold text-violet-700">
                        {c.total_beca && c.total_beca > 0 ? `Bs ${fmtMoney(c.total_beca)}` : "—"}
                      </td>
                      <td className="px-3 py-3 text-right font-mono font-black text-orange-700">
                        Bs {fmtMoney(c.saldo)}
                      </td>
                      <td className="px-3 py-3 text-center">
                        <button
                          type="button"
                          onClick={() =>
                            abrirDetalle({
                              tipo: "carrera",
                              valor: c.carrera_id,
                              titulo: c.carrera_nombre,
                              subtitulo: "Estudiantes matriculados en esta carrera.",
                            })
                          }
                          className="rounded-lg bg-slate-100 px-2.5 py-1 text-[10px] font-bold text-slate-700 hover:bg-slate-200"
                        >
                          Ver alumnos
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
              <tfoot className="border-t-2 border-slate-300 bg-slate-50 font-bold">
                <tr>
                  <td className="px-3 py-3 text-slate-800 uppercase tracking-wider text-[10px]">
                    Total Institucional
                  </td>
                  <td className="px-3 py-3 text-center text-slate-800">{totalEstudiantes}</td>
                  <td className="px-3 py-3 text-center text-emerald-700 font-black">{totalInscritos}</td>
                  <td className="px-3 py-3 text-center text-violet-700 font-black">{totalBecados}</td>
                  <td className="px-3 py-3 text-center text-red-600 font-black">{totalAbandonos}</td>
                  <td className="px-3 py-3 text-center text-amber-600 font-black">{totalCongelados}</td>
                  <td className="px-3 py-3 text-center text-violet-700 font-black">{totalLicencias}</td>
                  <td className="px-3 py-3 text-right font-mono font-black text-emerald-700">
                    Bs {fmtMoney((data?.total_pagado ?? 0) - Number((data as any)?.recaudado_gestiones_anteriores ?? 0))}
                  </td>
                  <td className="px-3 py-3 text-right font-mono font-black text-teal-700">
                    Bs {fmtMoney(Number((data as any)?.recaudado_gestiones_anteriores ?? 0))}
                  </td>
                  <td className="px-3 py-3 text-right font-mono font-black text-emerald-800">
                    Bs {fmtMoney(data?.total_pagado ?? 0)}
                  </td>
                  <td className="px-3 py-3 text-right font-mono font-black text-violet-700">
                    Bs {fmtMoney(data?.total_beca ?? 0)}
                  </td>
                  <td className="px-3 py-3 text-right font-mono font-black text-orange-700">
                    Bs {fmtMoney(data?.saldo ?? 0)}
                  </td>
                  <td className="px-3 py-3 text-center text-slate-400">—</td>
                </tr>
              </tfoot>
            </table>
          </div>
        )}
      </article>

      {/* 4. Registros de Caja por día / rango personalizado */}
      <article
        className="mt-6 rounded-2xl bg-white p-6 shadow-sm"
        style={{ border: "1px solid #f1f5f9" }}
      >
        <div className="mb-4 flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2">
            <FileText className="h-4 w-4 text-[#dc661f]" />
            <div>
              <h3 className="text-sm font-black uppercase tracking-[0.12em] text-slate-800">
                Registros de Caja
              </h3>
              <p className="text-[10px] text-slate-400">
                Cobros y descuentos registrados. Filtra por hoy, ayer o un rango personalizado.
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {(
              [
                { id: "hoy" as const, label: "Hoy" },
                { id: "ayer" as const, label: "Ayer" },
                { id: "personalizado" as const, label: "Personalizado" },
              ]
            ).map((opcion) => (
              <button
                key={opcion.id}
                type="button"
                onClick={() => setRangoRegistros(opcion.id)}
                className={`rounded-xl px-3 py-1.5 text-xs font-bold transition ${
                  rangoRegistros === opcion.id
                    ? "bg-[#dc661f] text-white shadow-sm"
                    : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                }`}
              >
                {opcion.label}
              </button>
            ))}
            <button
              type="button"
              onClick={() => void cargarRegistros()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-600 hover:bg-slate-50"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loadingRegistros ? "animate-spin" : ""}`} />
              Actualizar
            </button>
            <button
              type="button"
              onClick={() => void exportarRegistrosPdf()}
              disabled={exportandoRegistros || registros.length === 0}
              className="inline-flex items-center gap-1.5 rounded-xl bg-slate-800 px-3 py-1.5 text-xs font-bold text-white hover:bg-slate-900 disabled:opacity-50"
            >
              <FileDown className="h-3.5 w-3.5" />
              {exportandoRegistros ? "Generando..." : "Exportar PDF"}
            </button>
          </div>
        </div>

        {rangoRegistros === "personalizado" && (
          <div className="mb-4 flex flex-wrap items-center gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3">
            <div className="flex items-center gap-2 text-xs">
              <span className="font-bold text-slate-600">Desde:</span>
              <input
                type="date"
                value={fechaDesdeRegistros}
                onChange={(e) => setFechaDesdeRegistros(e.target.value)}
                className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-800 focus:border-[#dc661f] focus:outline-none"
              />
            </div>
            <div className="flex items-center gap-2 text-xs">
              <span className="font-bold text-slate-600">Hasta:</span>
              <input
                type="date"
                value={fechaHastaRegistros}
                onChange={(e) => setFechaHastaRegistros(e.target.value)}
                className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-800 focus:border-[#dc661f] focus:outline-none"
              />
            </div>
            {!fechaDesdeRegistros && !fechaHastaRegistros && (
              <span className="text-[11px] text-amber-700">Selecciona una fecha desde o hasta para consultar.</span>
            )}
          </div>
        )}

        {/* Filtros adicionales de registros */}
        <div className="mb-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2 xl:grid-cols-4">
          <div>
            <label className="mb-1 block text-[10px] font-black uppercase tracking-wider text-slate-500">
              Método de pago
            </label>
            <select
              value={metodoRegistros}
              onChange={(e) => setMetodoRegistros(e.target.value)}
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 focus:border-[#dc661f] focus:outline-none"
            >
              <option value="TODOS">Todos los métodos</option>
              <option value="EFECTIVO">Efectivo</option>
              <option value="QR">QR</option>
              <option value="TRANSFERENCIA">Transferencia</option>
              <option value="DESCUENTO">Descuento</option>
            </select>
          </div>
          <div>
            <label className="mb-1 block text-[10px] font-black uppercase tracking-wider text-slate-500">
              Concepto
            </label>
            <select
              value={conceptoRegistros}
              onChange={(e) => setConceptoRegistros(e.target.value)}
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 focus:border-[#dc661f] focus:outline-none"
            >
              <option value="TODOS">Todos los conceptos</option>
              <option value="CUOTA">Cuota de plan</option>
              <option value="MATRICULA">Matrícula</option>
              <option value="ADMISION">Admisión</option>
              <option value="GARANTIA">Garantía</option>
              <option value="OTRO">Otros ingresos</option>
              <option value="DEUDA_HISTORICA">Deuda histórica</option>
              <option value="DESCUENTO">Descuento / Condonación</option>
            </select>
          </div>
          <div>
            <label className="mb-1 block text-[10px] font-black uppercase tracking-wider text-slate-500">
              Cajero / Caja
            </label>
            <select
              value={cajeroRegistros}
              onChange={(e) => setCajeroRegistros(e.target.value ? Number(e.target.value) : "")}
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 focus:border-[#dc661f] focus:outline-none"
            >
              <option value="">Todos los cajeros</option>
              {opcionesCajeros.map((cajero) => (
                <option key={cajero.usuario_id} value={cajero.usuario_id}>
                  {cajero.nombre_completo} (@{cajero.nombre_usuario})
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1 block text-[10px] font-black uppercase tracking-wider text-slate-500">
              Buscar
            </label>
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={busquedaRegistros}
                onChange={(e) => setBusquedaRegistros(e.target.value)}
                placeholder="Estudiante, CI, recibo, motivo..."
                className="w-full rounded-xl border border-slate-300 bg-white py-2 pl-8 pr-3 text-xs text-slate-700 focus:border-[#dc661f] focus:outline-none"
              />
            </div>
          </div>
        </div>

        <div className="mb-3 flex flex-wrap items-center gap-2 text-[11px]">
          <span className="rounded-full bg-slate-100 px-3 py-1 font-bold text-slate-600">
            {etiquetaRangoRegistros(rangoRegistros, fechaDesdeRegistros, fechaHastaRegistros)}
          </span>
          <span className="rounded-full bg-emerald-50 px-3 py-1 font-bold text-emerald-700">
            {totalRegistrosTabla} registro(s)
          </span>
          <span className="rounded-full bg-emerald-50 px-3 py-1 font-bold text-emerald-700">
            Recaudado: Bs {fmtMoney(totalesRegistros.suma_recaudado)}
          </span>
          <span className="rounded-full bg-violet-50 px-3 py-1 font-bold text-violet-700">
            Descuentos: Bs {fmtMoney(totalesRegistros.suma_descuento)}
          </span>
          {totalRegistrosTabla > registros.length && registros.length > 0 && (
            <span className="text-[10px] text-slate-400">
              Mostrando los últimos {registros.length}; el PDF incluye todos.
            </span>
          )}
        </div>

        {errorRegistros && (
          <div className="mb-3 flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-semibold text-red-700">
            <AlertCircle size={14} /> {errorRegistros}
          </div>
        )}

        {loadingRegistros ? (
          <p className="py-8 text-center text-sm text-slate-400">Cargando registros de caja...</p>
        ) : registros.length === 0 ? (
          <div className="py-10 text-center text-sm text-slate-500">
            No se encontraron registros para el rango seleccionado.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[1050px] text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 text-[10px] font-black uppercase tracking-wider text-slate-600">
                <tr>
                  <th className="px-3 py-3">Fecha</th>
                  <th className="px-3 py-3">Estudiante</th>
                  <th className="px-3 py-3">Carrera</th>
                  <th className="px-3 py-3">Concepto / Detalle</th>
                  <th className="px-3 py-3 text-center">Método</th>
                  <th className="px-3 py-3 text-right">Monto (Bs)</th>
                  <th className="px-3 py-3 text-right">Descuento (Bs)</th>
                  <th className="px-3 py-3 text-center">Autorización</th>
                  <th className="px-3 py-3">Registró</th>
                  <th className="px-3 py-3 text-center">Turno</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {registros.map((r) => {
                  const metodo = (r.metodo_pago || "").toUpperCase();
                  const esDescuento = metodo === "DESCUENTO";
                  const docUrl = resolveUploadUrl(r.descuento_documento_url);
                  const descuento = Number(r.descuento_monto || r.descuento_aplicado || 0);
                  return (
                    <tr key={`${r.grupo_comprobante || r.id}-${r.id}`} className="align-top hover:bg-slate-50/70">
                      <td className="whitespace-nowrap px-3 py-2.5 text-slate-600">
                        <p className="font-bold text-slate-700">
                          {r.fecha_pago ? new Date(r.fecha_pago).toLocaleDateString("es-BO") : "—"}
                        </p>
                        <p className="text-[10px] text-slate-400">{r.hora || "—"}</p>
                        <p className="max-w-[110px] truncate font-mono text-[9px] text-slate-400" title={r.grupo_comprobante || r.numero_recibo || ""}>
                          {r.grupo_comprobante || r.numero_recibo || "—"}
                        </p>
                      </td>
                      <td className="px-3 py-2.5 max-w-[180px]">
                        <p className="font-bold text-slate-800 line-clamp-2">{r.estudiante_nombre}</p>
                        <p className="text-[10px] text-slate-400">CI: {r.estudiante_ci || "—"}</p>
                      </td>
                      <td className="px-3 py-2.5 text-slate-600">{r.carrera_nombre || "—"}</td>
                      <td className="px-3 py-2.5 max-w-[240px]">
                        <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-700">
                          {r.concepto}
                        </span>
                        {r.descripcion && (
                          <p className="mt-1 text-[10px] text-slate-500 line-clamp-2" title={r.descripcion}>
                            {r.descripcion}
                          </p>
                        )}
                        {(r.descuento_motivo || r.observacion) && (
                          <p className="mt-0.5 text-[10px] text-slate-400 line-clamp-1">
                            {r.descuento_motivo || r.observacion}
                          </p>
                        )}
                      </td>
                      <td className="px-3 py-2.5 text-center">
                        <span
                          className={`inline-flex rounded-full border px-2 py-0.5 text-[10px] font-bold ${
                            esDescuento
                              ? "border-violet-200 bg-violet-50 text-violet-700"
                              : metodo === "EFECTIVO" || metodo === "EFECTIVO_BS"
                                ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                                : metodo === "QR"
                                  ? "border-sky-200 bg-sky-50 text-sky-700"
                                  : "border-slate-200 bg-slate-50 text-slate-600"
                          }`}
                        >
                          {esDescuento ? "Descuento" : r.metodo_pago || "—"}
                        </span>
                      </td>
                      <td className="whitespace-nowrap px-3 py-2.5 text-right font-mono font-bold text-slate-800">
                        {esDescuento ? "Sin cobro" : `Bs ${fmtMoney(Number(r.monto || 0))}`}
                      </td>
                      <td className="whitespace-nowrap px-3 py-2.5 text-right font-mono font-bold text-violet-700">
                        {descuento > 0.005 ? `− Bs ${fmtMoney(descuento)}` : "—"}
                      </td>
                      <td className="whitespace-nowrap px-3 py-2.5 text-center">
                        {docUrl ? (
                          <a
                            href={docUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 text-[10px] font-bold text-violet-700 underline hover:text-violet-900"
                          >
                            <FileText className="h-3 w-3" /> Ver
                          </a>
                        ) : (
                          <span className="text-slate-300">—</span>
                        )}
                      </td>
                      <td className="px-3 py-2.5 text-slate-600">
                        <p className="font-semibold">{r.cajero_nombre || "—"}</p>
                        <p className="text-[10px] text-slate-400">@{r.cajero_usuario || "—"}</p>
                      </td>
                      <td className="px-3 py-2.5 text-center">
                        {r.turno_caja_id ? (
                          <span className="rounded-md bg-slate-100 px-1.5 py-0.5 text-[10px] font-bold text-slate-600">
                            #{r.turno_caja_id}
                          </span>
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
      </article>

      {/* Modal Drilldown de Estudiantes */}
      {detalleFiltro && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          onClick={() => setDetalleFiltro(null)}
        >
          <div
            className="max-h-[92vh] w-full max-w-6xl overflow-y-auto rounded-2xl bg-white shadow-2xl"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3 border-b border-slate-100 px-5 py-4">
              <div className="flex items-start gap-3">
                <div className="rounded-full bg-slate-100 p-2">
                  <Users size={20} className="text-slate-700" />
                </div>
                <div>
                  <h2 className="text-base font-black text-slate-900">{detalleFiltro.titulo}</h2>
                  <p className="mt-0.5 text-[11px] text-slate-500">{detalleFiltro.subtitulo}</p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={detalleRows.length === 0}
                  onClick={() => {
                    openPrintPdf(
                      `TECBA — ${detalleFiltro.titulo}`,
                      `Estudiantes listados: ${detalleRows.length} · ${new Date().toLocaleString("es-BO")}`,
                      ["Estudiante", "CI", "Código", "Carrera", "Estado", "Licencia / Retorno", "Total Plan", "Beca", "Extra", "Pagado", "Deuda Real"],
                      detalleRows.map((e) => [
                        e.nombre_completo,
                        e.cedula_identidad || "S/CI",
                        e.codigo_estudiante || "S/C",
                        e.carrera_nombre,
                        e.estado_estudiante || "INSCRITO",
                        (e.estado_estudiante || "").toUpperCase() === "LICENCIA"
                          ? e.licencia_estado === "SIN_FECHAS" || !e.licencia_fecha_inicio
                            ? "Sin fechas registradas"
                            : `${fmtFechaCorta(e.licencia_fecha_inicio)} al ${fmtFechaCorta(e.licencia_fecha_fin)} · Retorna ${fmtFechaCorta(e.licencia_retorno)}`
                          : "—",
                        e.plan_id ? `Bs ${fmtMoney(e.total_plan)}` : "Sin plan",
                        e.total_beca > 0 ? `Bs ${fmtMoney(e.total_beca)}` : "—",
                        Number((e as any).ingreso_extra || 0) > 0 ? `Bs ${fmtMoney(Number((e as any).ingreso_extra || 0))}` : "—",
                        e.plan_id ? `Bs ${fmtMoney(e.total_pagado)}` : "—",
                        (e.estado_estudiante || "INSCRITO").toUpperCase() === "INSCRITO" && e.plan_id ? `Bs ${fmtMoney(e.saldo)}` : "—",
                      ]),
                    );
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-teal-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-teal-700 disabled:opacity-40"
                >
                  <FileDown size={14} />
                  Exportar PDF
                </button>
                <button
                  type="button"
                  onClick={() => setDetalleFiltro(null)}
                  className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                  aria-label="Cerrar detalle"
                >
                <X size={18} />
              </button>
              </div>
            </div>

            <div className="space-y-4 p-5">
              {/* Tarjetas resumen del modal */}
              <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                  <p className="text-[9px] font-bold uppercase tracking-wider text-slate-400">Total Alumnos</p>
                  <p className="mt-1 text-lg font-black text-slate-800">{detalleResumen.estudiantes}</p>
                </div>
                <div className="rounded-xl border border-emerald-100 bg-emerald-50 p-3">
                  <p className="text-[9px] font-bold uppercase tracking-wider text-emerald-600">Recaudado</p>
                  <p className="mt-1 text-sm font-black text-emerald-700">Bs {fmtMoney(detalleResumen.totalPagado)}</p>
                </div>
                <div className="rounded-xl border border-orange-100 bg-orange-50 p-3">
                  <p className="text-[9px] font-bold uppercase tracking-wider text-orange-500">
                    {detalleFiltro?.tipo === "estado" && detalleFiltro.valor === "LICENCIA" ? "Deuda en Licencia" : "Deuda Real Activa"}
                  </p>
                  <p className="mt-1 text-sm font-black text-orange-700">Bs {fmtMoney(detalleResumen.saldoReal)}</p>
                </div>
                <div className="rounded-xl border border-violet-100 bg-violet-50 p-3">
                  <p className="text-[9px] font-bold uppercase tracking-wider text-violet-500">Becas Otorgadas</p>
                  <p className="mt-1 text-sm font-black text-violet-700">Bs {fmtMoney(detalleResumen.totalBeca)}</p>
                </div>
              </div>

              {/* Botones de filtro rápido dentro del modal */}
              <div className="flex flex-wrap items-center gap-2">
                {[
                  { key: "todos", label: "Todos", count: detalleBase.length },
                  {
                    key: "inscritos",
                    label: "Inscriptos Activos",
                    count: detalleBase.filter((e) => (e.estado_estudiante || "INSCRITO").toUpperCase() === "INSCRITO").length,
                  },
                  {
                    key: "becados",
                    label: "Becados",
                    count: detalleBase.filter((e) => e.condicion && e.condicion !== "REGULAR").length,
                  },
                  {
                    key: "abandonos",
                    label: "Abandonos",
                    count: detalleBase.filter((e) => (e.estado_estudiante || "").toUpperCase() === "ABANDONO").length,
                  },
                  {
                    key: "congelados",
                    label: "Congelados",
                    count: detalleBase.filter((e) => (e.estado_estudiante || "").toUpperCase() === "CONGELADO").length,
                  },
                  {
                    key: "licencias",
                    label: "Licencias",
                    count: detalleBase.filter((e) => (e.estado_estudiante || "").toUpperCase() === "LICENCIA").length,
                  },
                  {
                    key: "deuda",
                    label: "Con Deuda Activa",
                    count: detalleBase.filter(
                      (e) => (e.estado_estudiante || "INSCRITO").toUpperCase() === "INSCRITO" && e.plan_id && e.saldo > 0.005
                    ).length,
                  },
                ].map(({ key, label, count }) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setDetalleEstado(key as DetalleEstadoFiltro)}
                    className={`rounded-full border px-3 py-1.5 text-[10px] font-bold transition-colors ${
                      detalleEstado === key
                        ? "border-slate-800 bg-slate-800 text-white"
                        : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                    }`}
                  >
                    {label} ({count})
                  </button>
                ))}
                <span className="ml-auto text-[10px] font-semibold text-slate-400">
                  {detalleRows.length} registro(s)
                </span>
              </div>

              {/* Tabla de Estudiantes */}
              {detalleRows.length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50 px-4 py-10 text-center">
                  <CheckCircle2 className="mx-auto h-7 w-7 text-emerald-500" />
                  <p className="mt-2 text-sm font-semibold text-slate-600">No hay estudiantes con este filtro.</p>
                </div>
              ) : (
                <div className="overflow-x-auto rounded-xl border border-slate-200">
                  <table className="w-full min-w-[920px] text-left text-xs">
                    <thead className="border-b border-slate-200 bg-slate-50 text-[9px] font-black uppercase tracking-wider text-slate-500">
                      <tr>
                        <th className="px-3 py-2.5">Estudiante</th>
                        <th className="px-3 py-2.5">Carrera</th>
                        <th className="px-3 py-2.5 text-center">Estado Académico</th>
                        <th className="px-3 py-2.5 text-center">Licencia / Retorno</th>
                        <th className="px-3 py-2.5">Condición</th>
                        <th className="px-3 py-2.5 text-right">Total Plan</th>
                        <th className="px-3 py-2.5 text-right">Beca</th>
                        <th className="px-3 py-2.5 text-right text-teal-700">Extra</th>
                        <th className="px-3 py-2.5 text-right">Pagado</th>
                        <th className="px-3 py-2.5 text-right">Deuda Real</th>
                        <th className="px-3 py-2.5 text-center">Estado Pago</th>
                        <th className="px-3 py-2.5 text-center">Acción</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {detalleRows.map((estudiante) => {
                        const condicion = CONDICION_META[condicionDe(estudiante)];
                        const estado = estadoEstudiante(estudiante);
                        const estadoAcad = ESTADO_META[(estudiante.estado_estudiante || "INSCRITO").toUpperCase()] || {
                          label: estudiante.estado_nombre || "Inscripto",
                          short: estudiante.estado_nombre || "Inscripto",
                          badge: "border-slate-200 bg-slate-50 text-slate-700",
                          color: "#64748b",
                        };

                        return (
                          <tr
                            key={`${estudiante.estudiante_id}-${estudiante.plan_id ?? "sin-plan"}`}
                            className="hover:bg-slate-50/70"
                          >
                            <td className="px-3 py-2.5">
                              <p className="font-bold text-slate-800">{estudiante.nombre_completo}</p>
                              <p className="text-[10px] text-slate-400">
                                CI: {estudiante.cedula_identidad || "S/CI"} · Cód: {estudiante.codigo_estudiante || "S/C"}
                              </p>
                            </td>
                            <td className="px-3 py-2.5 text-slate-600">{estudiante.carrera_nombre}</td>
                            <td className="px-3 py-2.5 text-center">
                              <span
                                className={`inline-flex rounded-full border px-2 py-0.5 text-[9px] font-bold ${estadoAcad.badge}`}
                              >
                                {estadoAcad.short}
                              </span>
                            </td>
                            <td className="px-3 py-2.5 text-center">
                              {(estudiante.estado_estudiante || "").toUpperCase() === "LICENCIA" ? (
                                <div className="text-[9px] leading-tight font-semibold text-violet-700">
                                  {estudiante.licencia_estado === "SIN_FECHAS" || !estudiante.licencia_fecha_inicio ? (
                                    <span>Sin fechas registradas</span>
                                  ) : (
                                    <>
                                      {estudiante.licencia_estado === "PROGRAMADA" && (
                                        <div className="text-[8px] font-black uppercase text-violet-500">Programada</div>
                                      )}
                                      <div>{fmtFechaCorta(estudiante.licencia_fecha_inicio)} al {fmtFechaCorta(estudiante.licencia_fecha_fin)}</div>
                                      <div className="font-black">Retorna {fmtFechaCorta(estudiante.licencia_retorno)}</div>
                                    </>
                                  )}
                                </div>
                              ) : (
                                <span className="text-slate-300">—</span>
                              )}
                            </td>
                            <td className="px-3 py-2.5">
                              <span
                                className={`inline-flex rounded-full border px-2 py-0.5 text-[9px] font-bold ${condicion.badge}`}
                              >
                                {condicion.short}
                              </span>
                            </td>
                            <td className="px-3 py-2.5 text-right font-mono font-bold text-slate-700">
                              {estudiante.plan_id ? `Bs ${fmtMoney(estudiante.total_plan)}` : "Sin plan"}
                            </td>
                            <td className="px-3 py-2.5 text-right font-mono font-bold text-violet-700">
                              {estudiante.total_beca > 0 ? `Bs ${fmtMoney(estudiante.total_beca)}` : "—"}
                            </td>
                            <td className="px-3 py-2.5 text-right font-mono font-bold text-teal-700">
                              {Number((estudiante as any).ingreso_extra || 0) > 0
                                ? `Bs ${fmtMoney(Number((estudiante as any).ingreso_extra || 0))}`
                                : "—"}
                            </td>
                            <td className="px-3 py-2.5 text-right font-mono font-bold text-emerald-700">
                              {estudiante.plan_id ? `Bs ${fmtMoney(estudiante.total_pagado)}` : "—"}
                            </td>
                            <td className="px-3 py-2.5 text-right font-mono font-black text-orange-700">
                              {["INSCRITO", "LICENCIA"].includes((estudiante.estado_estudiante || "INSCRITO").toUpperCase()) && estudiante.plan_id
                                ? `Bs ${fmtMoney(estudiante.saldo)}`
                                : "—"}
                            </td>
                            <td className="px-3 py-2.5 text-center">
                              <span
                                className={`inline-flex rounded-full border px-2 py-0.5 text-[9px] font-bold ${estado.className}`}
                              >
                                {estado.label}
                              </span>
                            </td>
                            <td className="px-3 py-2.5 text-center">
                              {estudiante.plan_id ? (
                                <button
                                  type="button"
                                  onClick={() => {
                                    const planId = estudiante.plan_id;
                                    setDetalleFiltro(null);
                                    if (planId) navigate(`/cajera/pagos-plan/${planId}`);
                                  }}
                                  className="rounded-lg bg-slate-800 px-2.5 py-1.5 text-[10px] font-bold text-white hover:bg-slate-700"
                                >
                                  Abrir plan
                                </button>
                              ) : (
                                <span className="text-[10px] text-slate-400">—</span>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}

              <div className="flex items-start gap-2 rounded-xl border border-slate-100 bg-slate-50 px-3 py-2.5 text-[10px] leading-relaxed text-slate-500">
                <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400" />
                <p>
                  <b>Nota de Arqueo y Finanzas:</b> Los estudiantes en estado <b>Abandono</b>, <b>Congelado</b> o <b>Licencia Temporal</b> mantienen sus cobros históricos registrados en la recaudación real. La licencia temporal muestra su saldo pero no se contabiliza como mora activa mientras esté vigente; al vencer, el estudiante retorna automáticamente a su estado regular.
                </p>
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
