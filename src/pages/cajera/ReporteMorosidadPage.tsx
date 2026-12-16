import { useEffect, useState, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import {
  AlertTriangle,
  Calendar,
  CheckCircle2,
  Download,
  FileText,
  Filter,
  GraduationCap,
  Phone,
  RefreshCw,
  Search,
  TrendingDown,
  Users,
  ArrowRight,
  ChevronDown,
  ChevronUp,
  X,
  BarChart3,
  Percent,
  Lock,
} from "lucide-react";
import {
  fetchReporteMorosidad,
  fetchCarrerasLista,
  fetchEstudiantesCatalogoTurnos,
  fetchGrupos,
  fetchNivelesAcademicos,
  fetchPeriodosLista,
  type EstudianteMoraItem,
  type ReporteMorosidadResponse,
} from "../../api/client";
import type { Carrera, CatalogoItem, PeriodoAcademico } from "../../types/api";
import { PageHeader } from "../../components/PageHeader";

/* ── Helpers ────────────────────────────────────────────────────────────── */

function fmtMoney(value: number) {
  return value.toLocaleString("es-BO", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function fmtFechaCorta(value?: string | null) {
  if (!value) return "—";
  const [y, m, d] = value.slice(0, 10).split("-");
  return y && m && d ? `${d}/${m}` : value;
}

function licenciaTexto(e: EstudianteMoraItem) {
  if (!e.es_licencia && !(e.estado_pago === "LICENCIA")) return "";
  if (e.licencia_estado === "SIN_FECHAS" || !e.licencia_fecha_inicio) return "Sin fechas registradas";
  return `${fmtFechaCorta(e.licencia_fecha_inicio)} al ${fmtFechaCorta(e.licencia_fecha_fin)} · Retorna ${fmtFechaCorta(e.licencia_retorno)}`;
}

const MESES = [
  { id: 1, nombre: "Enero" },
  { id: 2, nombre: "Febrero" },
  { id: 3, nombre: "Marzo" },
  { id: 4, nombre: "Abril" },
  { id: 5, nombre: "Mayo" },
  { id: 6, nombre: "Junio" },
  { id: 7, nombre: "Julio" },
  { id: 8, nombre: "Agosto" },
  { id: 9, nombre: "Septiembre" },
  { id: 10, nombre: "Octubre" },
  { id: 11, nombre: "Noviembre" },
  { id: 12, nombre: "Diciembre" },
];

const MODALIDADES = [
  { value: "", label: "Todas las Modalidades" },
  { value: "SEMESTRAL", label: "Semestral" },
  { value: "ANUAL", label: "Anual" },
  { value: "MODULAR", label: "Modular" },
];

// Meses que adeuda el estudiante con su monto pendiente según cuotas vencidas (tabla, PDF y CSV).
function mesesAdeudados(estudiante: EstudianteMoraItem): string {
  const porMes = new Map<string, number>();
  for (const it of estudiante.cuotas_detalle || []) {
    let mesNombre: string | null = null;
    if (it?.fecha_vencimiento) {
      const fecha = new Date(String(it.fecha_vencimiento).slice(0, 10) + "T12:00:00");
      if (!Number.isNaN(fecha.getTime())) {
        mesNombre = MESES[fecha.getMonth()]?.nombre ?? null;
      }
    }
    if (!mesNombre) {
      const desc = String(it?.descripcion || "").toLowerCase();
      mesNombre = MESES.find((m) => desc.includes(m.nombre.toLowerCase()))?.nombre ?? null;
    }
    if (!mesNombre) continue;
    const montoItem = Number(it?.saldo_item ?? it?.monto ?? 0);
    porMes.set(mesNombre, (porMes.get(mesNombre) || 0) + (Number.isFinite(montoItem) ? montoItem : 0));
  }
  return Array.from(porMes.entries())
    .map(([mes, total]) => {
      const montoStr = Math.abs(total - Math.round(total)) < 0.005 ? String(Math.round(total)) : total.toFixed(2);
      return `${mes} (${montoStr})`;
    })
    .join(", ");
}

/* ── Componente principal ───────────────────────────────────────────────── */

export function ReporteMorosidadPage() {
  const navigate = useNavigate();

  // ── Filtros ──
  const [periodoId, setPeriodoId] = useState<number | "">("");
  const [carreraId, setCarreraId] = useState<number | "">("");
  const [nivelId, setNivelId] = useState<number | "">("");
  const [turnoId, setTurnoId] = useState<number | "">("");
  const [grupoId, setGrupoId] = useState<number | "">("");
  const [modalidad, setModalidad] = useState("");
  const [periodoIds, setPeriodoIds] = useState<number[]>([]);
  const [openPeriodosDropdown, setOpenPeriodosDropdown] = useState(false);
  const [mes, setMes] = useState<number | "">("");
  const [mesDesde, setMesDesde] = useState<number | "">("");
  const [mesHasta, setMesHasta] = useState<number | "">("");
  const [anio, setAnio] = useState<number | "">("");
  const [nivelAtraso, setNivelAtraso] = useState("");
  const [estadoPago, setEstadoPago] = useState<string>("TODOS");
  const [searchTerm, setSearchTerm] = useState("");
  const [showFilters, setShowFilters] = useState(true);

  // ── Catálogos ──
  const [carreras, setCarreras] = useState<Carrera[]>([]);
  const [turnos, setTurnos] = useState<CatalogoItem[]>([]);
  const [grupos, setGrupos] = useState<CatalogoItem[]>([]);
  const [niveles, setNiveles] = useState<{ id: number; nombre: string; modalidad_academica_id?: number | null }[]>([]);
  const [periodos, setPeriodos] = useState<PeriodoAcademico[]>([]);

  // ── Datos ──
  const [data, setData] = useState<ReporteMorosidadResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Cargar catálogos de forma independiente y segura
  useEffect(() => {
    async function loadCatalogos() {
      try {
        const carrs = await fetchCarrerasLista();
        if (Array.isArray(carrs)) setCarreras(carrs);
      } catch (err) {
        console.error("Error al cargar carreras:", err);
      }

      try {
        const turns = await fetchEstudiantesCatalogoTurnos();
        if (Array.isArray(turns)) setTurnos(turns);
      } catch (err) {
        console.error("Error al cargar turnos:", err);
      }

      try {
        const grps = await fetchGrupos();
        if (Array.isArray(grps)) setGrupos(grps);
      } catch (err) {
        console.error("Error al cargar grupos:", err);
      }

      try {
        const nivs = await fetchNivelesAcademicos();
        if (Array.isArray(nivs)) setNiveles(nivs as any);
      } catch (err) {
        console.error("Error al cargar niveles:", err);
      }

      try {
        const pers = await fetchPeriodosLista();
        if (Array.isArray(pers)) setPeriodos(pers);
      } catch (err) {
        console.error("Error al cargar períodos:", err);
      }
    }
    loadCatalogos();
  }, []);

  // Cargar reporte según filtros
  const loadReporte = async () => {
    setLoading(true);
    setError(null);
    try {
      const resp = await fetchReporteMorosidad({
        periodo_id: periodoId,
        periodo_ids: periodoIds,
        carrera_id: carreraId,
        nivel_id: nivelId,
        turno_id: turnoId,
        grupo_id: grupoId,
        modalidad: modalidad,
        mes: mes,
        mes_desde: mesDesde,
        mes_hasta: mesHasta,
        anio: anio,
        nivel_atraso: nivelAtraso,
        estado_pago: estadoPago,
      });
      setData(resp);
    } catch (err: any) {
      console.error("Error cargando reporte de morosidad:", err);
      setError("No se pudo obtener el reporte de morosidad.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadReporte();
  }, [periodoId, periodoIds, carreraId, nivelId, turnoId, grupoId, modalidad, mes, mesDesde, mesHasta, anio, nivelAtraso, estadoPago]);

  // Período actualmente seleccionado (si aplica)
  const periodoSeleccionado = useMemo(() => {
    if (!periodoId) return null;
    return periodos.find((p) => p.id === periodoId) || null;
  }, [periodoId, periodos]);

  // Carreras disponibles filtradas según el período o régimen seleccionado
  const carrerasDisponibles = useMemo(() => {
    if (periodoIds.length > 0) {
      const selectedPeriodos = periodos.filter((p) => periodoIds.includes(p.id));
      const modIds = new Set(selectedPeriodos.map((p) => p.modalidad_academica_id).filter(Boolean));
      const modNombres = selectedPeriodos.map((p) => (p.modalidad_nombre || "").toLowerCase().trim()).filter(Boolean);
      const idsEnReporte = new Set(data?.por_carrera?.map((c) => c.carrera_id) || []);

      const filtradas = carreras.filter((c) => {
        if (idsEnReporte.has(c.id)) return true;
        if (c.modalidad_academica_id && modIds.has(c.modalidad_academica_id)) return true;
        const cMod = (c.modalidad_nombre || "").toLowerCase().trim();
        if (cMod && modNombres.some((mn) => cMod.includes(mn) || mn.includes(cMod))) return true;
        return false;
      });
      return filtradas.length > 0 ? filtradas : carreras;
    }

    // Si hay un período seleccionado (ej: Anual, Semestral)
    if (periodoSeleccionado) {
      const modId = periodoSeleccionado.modalidad_academica_id;
      const modNombre = (periodoSeleccionado.modalidad_nombre || "").toLowerCase().trim();
      const idsEnReporte = new Set(data?.por_carrera?.map((c) => c.carrera_id) || []);

      const filtradas = carreras.filter((c) => {
        // 1. Si la carrera ya tiene estudiantes registrados en el reporte de este período
        if (idsEnReporte.has(c.id)) return true;
        // 2. Si coincide el id de modalidad académica (1: Semestral, 3: Anual, etc.)
        if (modId && c.modalidad_academica_id === modId) return true;
        // 3. Si coincide por texto de modalidad
        if (modNombre && c.modalidad_nombre && c.modalidad_nombre.toLowerCase().trim() === modNombre) return true;
        return false;
      });

      return filtradas.length > 0 ? filtradas : carreras;
    }

    // Si no se eligió período pero sí se filtró por modalidad de régimen (ANUAL, SEMESTRAL, MODULAR)
    if (modalidad) {
      const modBuscada = modalidad.toLowerCase().trim();
      const filtradas = carreras.filter((c) => {
        if (!c.modalidad_nombre) return false;
        return (
          c.modalidad_nombre.toLowerCase().includes(modBuscada) ||
          modBuscada.includes(c.modalidad_nombre.toLowerCase())
        );
      });
      return filtradas.length > 0 ? filtradas : carreras;
    }

    return carreras;
  }, [periodoSeleccionado, modalidad, carreras, data?.por_carrera]);

  // Si cambia el período y la carrera previamente seleccionada ya no pertenece a dicho período, reiniciar carreraId
  useEffect(() => {
    if (carreraId && carrerasDisponibles.length > 0) {
      const pertenece = carrerasDisponibles.some((c) => c.id === carreraId);
      if (!pertenece) {
        setCarreraId("");
      }
    }
  }, [carrerasDisponibles, carreraId]);

  // Filtrado local por buscador
  const estudiantesFiltrados = useMemo(() => {
    if (!data?.estudiantes) return [];
    if (!searchTerm.trim()) return data.estudiantes;
    const term = searchTerm.toLowerCase();
    return data.estudiantes.filter(
      (e) =>
        e.nombre_completo.toLowerCase().includes(term) ||
        e.cedula_identidad.toLowerCase().includes(term) ||
        e.carrera_nombre.toLowerCase().includes(term) ||
        e.grupo_nombre.toLowerCase().includes(term) ||
        (e.codigo_estudiante && e.codigo_estudiante.toLowerCase().includes(term))
    );
  }, [data?.estudiantes, searchTerm]);

  // Texto de filtros activos para el encabezado y PDF
  const filtrosActivosTexto = useMemo(() => {
    const parts: string[] = [];
    if (periodoId) {
      const p = periodos.find((x) => x.id === periodoId);
      parts.push(`Período: ${p?.nombre || periodoId}`);
    }
    if (carreraId) {
      const c = carreras.find((x) => x.id === carreraId);
      parts.push(`Carrera: ${c?.nombre || carreraId}`);
    }
    if (turnoId) {
      const t = turnos.find((x) => x.id === turnoId);
      parts.push(`Turno: ${t?.nombre || turnoId}`);
    }
    if (grupoId) {
      const g = grupos.find((x) => x.id === grupoId);
      parts.push(`Grupo: ${g?.nombre || grupoId}`);
    }
    if (modalidad) parts.push(`Modalidad: ${modalidad}`);
    if (mes) {
      const m = MESES.find((x) => x.id === mes);
      parts.push(`Mes: ${m?.nombre || mes}`);
    }
    if (anio) parts.push(`Año: ${anio}`);
    if (nivelAtraso) parts.push(`Atraso: ${nivelAtraso}`);
    if (estadoPago && estadoPago !== "TODOS") parts.push(`Estado: ${estadoPago}`);
    if (searchTerm.trim()) parts.push(`Búsqueda: "${searchTerm}"`);
    return parts.length > 0 ? parts.join(" · ") : "Todos los registros de todos los períodos";
  }, [periodoId, carreraId, turnoId, grupoId, modalidad, mes, anio, nivelAtraso, estadoPago, searchTerm, carreras, turnos, grupos, periodos]);

  // ── Exportar CSV / Excel ──
  const handleExportarCsv = () => {
    if (!estudiantesFiltrados.length) return;
    const headers = [
      "Estudiante", "C.I.", "Código", "Carrera", "Turno", "Grupo",
      "Período", "Modalidad", "Estado Pago", "Licencia / Retorno", "Meses Adeudados (Bs)",
      "Cuotas Vencidas", "Total Plan (Bs)", "Total Pagado (Bs)",
      "Monto en Mora (Bs)", "Saldo Plan (Bs)", "Teléfono",
    ];
    const rows = estudiantesFiltrados.map((e) => [
      `"${e.nombre_completo}"`,
      `"${e.cedula_identidad}"`,
      `"${e.codigo_estudiante}"`,
      `"${e.carrera_nombre}"`,
      `"${e.turno_nombre}"`,
      `"${e.grupo_nombre}"`,
      `"${e.periodo_nombre}"`,
      `"${e.modalidad_nombre}"`,
      `"${e.estado_pago}"`,
      `"${licenciaTexto(e)}"`,
      `"${e.estado_pago === "MOROSO" ? (mesesAdeudados(e) || e.nivel_atraso_label) : e.nivel_atraso_label}"`,
      e.cuotas_vencidas,
      e.total_plan.toFixed(2),
      e.total_pagado.toFixed(2),
      e.monto_mora.toFixed(2),
      e.saldo_plan.toFixed(2),
      `"${e.telefono}"`,
    ]);

    const csvContent =
      "data:text/csv;charset=utf-8,\uFEFF" +
      [headers.join(";"), ...rows.map((r) => r.join(";"))].join("\n");
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `Reporte_Estado_Pagos_${periodoSeleccionado?.codigo || "General"}_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // ── Exportar PDF ──
  const handleExportarPdf = () => {
    if (!estudiantesFiltrados.length) return;

    const fecha = new Date();
    const fechaStr = `${fecha.getDate().toString().padStart(2, "0")}/${(fecha.getMonth() + 1).toString().padStart(2, "0")}/${fecha.getFullYear()}`;
    const horaStr = `${fecha.getHours().toString().padStart(2, "0")}:${fecha.getMinutes().toString().padStart(2, "0")}`;

    const morosos = estudiantesFiltrados.filter((e) => e.estado_pago === "MOROSO");

    const totalMora = morosos.reduce((s, e) => s + e.monto_mora, 0);
    const totalPlan = estudiantesFiltrados.reduce((s, e) => s + e.total_plan, 0);
    const totalPagado = estudiantesFiltrados.reduce((s, e) => s + e.total_pagado, 0);
    const totalSaldo = estudiantesFiltrados.reduce((s, e) => s + e.saldo_plan, 0);
    const pctCobranza = totalPlan > 0 ? ((totalPagado / totalPlan) * 100).toFixed(1) : "0.0";

    const tableRows = estudiantesFiltrados.map((e, idx) => {
      const estadoLabel =
        e.estado_pago === "ABANDONO" || e.es_baja
          ? "ABANDONO / RETIRADO"
          : e.estado_pago === "CONGELADO" || e.es_congelado
          ? "CONGELADO"
          : e.estado_pago === "LICENCIA" || e.es_licencia
          ? "LICENCIA TEMPORAL"
          : e.estado_pago === "MOROSO"
          ? "MOROSO"
          : e.estado_pago === "AL_DIA"
          ? "AL DÍA"
          : "PENDIENTE";
      const esLicencia = e.estado_pago === "LICENCIA" || e.es_licencia;
      const detalleLicencia = esLicencia ? licenciaTexto(e) : "";
      const mesesDeuda = e.estado_pago === "MOROSO" ? mesesAdeudados(e) : "";

      return `
      <tr style="${idx % 2 === 0 ? "background:#fafafa;" : ""}">
        <td style="padding:5px 8px;border-bottom:1px solid #e2e8f0;font-size:10px;">${idx + 1}</td>
        <td style="padding:5px 8px;border-bottom:1px solid #e2e8f0;font-size:10px;font-weight:600;">${e.nombre_completo}</td>
        <td style="padding:5px 8px;border-bottom:1px solid #e2e8f0;font-size:10px;font-family:monospace;">${e.cedula_identidad}</td>
        <td style="padding:5px 8px;border-bottom:1px solid #e2e8f0;font-size:10px;">${e.carrera_nombre}</td>
        <td style="padding:5px 8px;border-bottom:1px solid #e2e8f0;font-size:10px;">${e.turno_nombre}</td>
        <td style="padding:5px 8px;border-bottom:1px solid #e2e8f0;font-size:10px;">${e.grupo_nombre}</td>
        <td style="padding:5px 8px;border-bottom:1px solid #e2e8f0;font-size:10px;">${e.periodo_nombre}</td>
        <td style="padding:5px 8px;border-bottom:1px solid #e2e8f0;font-size:10px;text-align:center;">
          <span style="display:inline-block;padding:2px 8px;border-radius:9999px;font-size:9px;font-weight:700;
            ${esLicencia
              ? "background:#f5f3ff;color:#6d28d9;border:1px solid #ddd6fe;"
              : e.estado_pago === "MOROSO" || e.es_baja
              ? "background:#fef2f2;color:#b91c1c;border:1px solid #fecaca;"
              : e.estado_pago === "AL_DIA"
              ? "background:#f0fdf4;color:#15803d;border:1px solid #bbf7d0;"
              : "background:#fffbeb;color:#b45309;border:1px solid #fde68a;"}">
            ${estadoLabel}
          </span>
          ${detalleLicencia ? `<div style="margin-top:3px;font-size:8px;font-weight:700;color:#6d28d9;">${detalleLicencia}</div>` : ""}
          ${mesesDeuda ? `<div style="margin-top:3px;font-size:8px;font-weight:700;color:#b91c1c;text-transform:uppercase;">${mesesDeuda}</div>` : ""}
        </td>
        <td style="padding:5px 8px;border-bottom:1px solid #e2e8f0;font-size:10px;text-align:center;">${e.cuotas_vencidas > 0 ? e.cuotas_vencidas : "—"}</td>
        <td style="padding:5px 8px;border-bottom:1px solid #e2e8f0;font-size:10px;text-align:right;font-family:monospace;">${fmtMoney(e.total_plan)}</td>
        <td style="padding:5px 8px;border-bottom:1px solid #e2e8f0;font-size:10px;text-align:right;font-family:monospace;color:#15803d;">${fmtMoney(e.total_pagado)}</td>
        <td style="padding:5px 8px;border-bottom:1px solid #e2e8f0;font-size:10px;text-align:right;font-family:monospace;color:#b91c1c;font-weight:700;">${esLicencia ? "En licencia" : e.monto_mora > 0 ? fmtMoney(e.monto_mora) : "—"}</td>
        <td style="padding:5px 8px;border-bottom:1px solid #e2e8f0;font-size:10px;text-align:right;font-family:monospace;">${fmtMoney(e.saldo_plan)}</td>
        <td style="padding:5px 8px;border-bottom:1px solid #e2e8f0;font-size:10px;">${e.telefono}</td>
      </tr>
    `;
    }).join("");

    const html = `
      <!DOCTYPE html>
      <html lang="es">
      <head>
        <meta charset="utf-8" />
        <title>Reporte de Pagos por Período — TECBA</title>
        <style>
          @page { size: landscape; margin: 12mm 10mm; }
          * { margin: 0; padding: 0; box-sizing: border-box; }
          body { font-family: 'Segoe UI', Arial, sans-serif; color: #1e293b; }
          .header { display: flex; justify-content: space-between; align-items: center; padding: 10px 0; border-bottom: 3px solid #dc661f; margin-bottom: 12px; }
          .header-left h1 { font-size: 18px; color: #0f172a; }
          .header-left p { font-size: 11px; color: #64748b; margin-top: 2px; }
          .header-right { text-align: right; font-size: 10px; color: #64748b; }
          .periodo-banner { background: #fff7ed; border: 1px solid #fed7aa; border-radius: 8px; padding: 10px 14px; margin-bottom: 12px; display: flex; justify-content: space-between; align-items: center; }
          .periodo-banner h2 { font-size: 14px; color: #9a3412; font-weight: 800; }
          .kpis { display: flex; gap: 10px; margin-bottom: 14px; }
          .kpi { flex: 1; padding: 10px 14px; border-radius: 10px; border: 1px solid #e2e8f0; }
          .kpi-label { font-size: 9px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.5px; color: #64748b; }
          .kpi-value { font-size: 18px; font-weight: 900; margin-top: 4px; }
          .filters-bar { background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 8px 14px; margin-bottom: 14px; font-size: 10px; color: #475569; }
          table { width: 100%; border-collapse: collapse; }
          thead th { background: #0f172a; color: white; padding: 7px 8px; font-size: 9px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.5px; text-align: left; }
          thead th:nth-child(n+9) { text-align: right; }
          thead th:nth-child(8), thead th:nth-child(9) { text-align: center; }
          .footer { margin-top: 14px; padding-top: 8px; border-top: 2px solid #dc661f; display: flex; justify-content: space-between; font-size: 9px; color: #94a3b8; }
          .totals-row td { padding: 8px; font-weight: 900; font-size: 11px; border-top: 2px solid #0f172a; }
        </style>
      </head>
      <body>
        <div class="header">
          <div class="header-left">
            <h1>📊 Reporte Oficial de Estado de Pagos y Morosidad</h1>
            <p>Instituto Tecnológico TECBA — Sistema de Gestión Estudiantil (SGE)</p>
          </div>
          <div class="header-right">
            <div>Emisión: <strong>${fechaStr}</strong> a las <strong>${horaStr}</strong></div>
            <div style="margin-top:2px;">Registros: <strong>${estudiantesFiltrados.length}</strong> estudiante(s)</div>
          </div>
        </div>

        ${periodoSeleccionado ? `
          <div class="periodo-banner">
            <div>
              <h2>Período Académico: ${periodoSeleccionado.nombre} (${periodoSeleccionado.codigo})</h2>
              <p style="font-size:10px;color:#c2410c;margin-top:2px;">
                Modalidad: <strong>${periodoSeleccionado.modalidad_nombre || "Académica"}</strong> · 
                Estado: <strong>${periodoSeleccionado.activo ? "VIGENTE / ACTIVO" : "CONCLUIDO / CERRADO"}</strong>
              </p>
            </div>
            <div style="text-align:right;font-size:11px;color:#9a3412;">
              Cobranza alcanzada: <strong>${pctCobranza}%</strong>
            </div>
          </div>
        ` : ""}

        <div class="filters-bar">
          <strong>Filtros aplicados:</strong> ${filtrosActivosTexto}
        </div>

        <div class="kpis">
          <div class="kpi" style="border-color:#e2e8f0;">
            <div class="kpi-label">Total a Cobrar (Planes)</div>
            <div class="kpi-value" style="color:#0f172a;">Bs ${fmtMoney(totalPlan)}</div>
          </div>
          <div class="kpi" style="border-color:#bbf7d0;">
            <div class="kpi-label" style="color:#15803d;">Total Recaudado</div>
            <div class="kpi-value" style="color:#15803d;">Bs ${fmtMoney(totalPagado)}</div>
          </div>
          <div class="kpi" style="border-color:#fecaca;">
            <div class="kpi-label" style="color:#b91c1c;">Total en Mora</div>
            <div class="kpi-value" style="color:#b91c1c;">Bs ${fmtMoney(totalMora)}</div>
          </div>
          <div class="kpi" style="border-color:#fed7aa;">
            <div class="kpi-label" style="color:#c2410c;">Saldo Pendiente Total</div>
            <div class="kpi-value" style="color:#c2410c;">Bs ${fmtMoney(totalSaldo)}</div>
          </div>
          <div class="kpi">
            <div class="kpi-label">Cumplimiento (% Cobro)</div>
            <div class="kpi-value">${pctCobranza}%</div>
          </div>
        </div>

        <table>
          <thead>
            <tr>
              <th>#</th>
              <th>Estudiante</th>
              <th>C.I.</th>
              <th>Carrera</th>
              <th>Turno</th>
              <th>Grupo</th>
              <th>Período</th>
              <th style="text-align:center;">Estado de Pago</th>
              <th style="text-align:center;">Venc.</th>
              <th style="text-align:right;">Plan (Bs)</th>
              <th style="text-align:right;">Pagado (Bs)</th>
              <th style="text-align:right;">Mora (Bs)</th>
              <th style="text-align:right;">Saldo (Bs)</th>
              <th>Contacto</th>
            </tr>
          </thead>
          <tbody>
            ${tableRows}
            <tr class="totals-row">
              <td colspan="9" style="text-align:right;">TOTALES GENERALES →</td>
              <td style="text-align:right;font-family:monospace;">Bs ${fmtMoney(totalPlan)}</td>
              <td style="text-align:right;font-family:monospace;color:#15803d;">Bs ${fmtMoney(totalPagado)}</td>
              <td style="text-align:right;font-family:monospace;color:#b91c1c;">Bs ${fmtMoney(totalMora)}</td>
              <td style="text-align:right;font-family:monospace;">Bs ${fmtMoney(totalSaldo)}</td>
              <td></td>
            </tr>
          </tbody>
        </table>

        <div class="footer">
          <div>SGE TECBA — Sistema de Gestión Estudiantil · Cajas & Contabilidad</div>
          <div>Reporte institucional para seguimiento de cierres de ciclo y auditoría contable</div>
        </div>
      </body>
      </html>
    `;

    const printWindow = window.open("", "_blank");
    if (printWindow) {
      printWindow.document.write(html);
      printWindow.document.close();
      setTimeout(() => printWindow.print(), 400);
    }
  };

  // ── Limpiar filtros ──
  const limpiarFiltros = () => {
    setPeriodoId("");
    setCarreraId("");
    setTurnoId("");
    setGrupoId("");
    setModalidad("");
    setMes("");
    setAnio("");
    setNivelAtraso("");
    setEstadoPago("TODOS");
    setSearchTerm("");
  };

  const filtrosActivos = [periodoId, carreraId, turnoId, grupoId, modalidad, nivelAtraso, (estadoPago !== "TODOS" ? estadoPago : "")].filter(Boolean).length;

  return (
    <div className="space-y-5 pb-12">
      <PageHeader
        eyebrow="Cobranzas & Contabilidad"
        title="Reporte de Estado de Pagos y Morosidad"
        description="Seguimiento de cuotas vencidas, estudiantes al día, saldos pendientes y estado de cobranza institucional."
      />

      {/* ═══ TARJETA DEL PERÍODO ACADÉMICO SELECCIONADO ═══ */}
      <div className="rounded-2xl border-2 border-[#dc661f]/20 bg-gradient-to-r from-orange-50/70 via-white to-slate-50 p-5 shadow-sm">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="rounded-xl bg-[#dc661f] p-3 text-white shadow-md shadow-orange-500/20">
              <Calendar className="h-6 w-6" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-black uppercase tracking-wider text-[#dc661f]">
                  Período Académico Institucional
                </span>
                {periodoSeleccionado?.activo ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.5 text-[9px] font-bold text-emerald-800">
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
                    Vigente
                  </span>
                ) : periodoSeleccionado ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-slate-200 px-2 py-0.5 text-[9px] font-bold text-slate-700">
                    <Lock className="h-2.5 w-2.5" />
                    Cerrado / Concluido
                  </span>
                ) : null}
              </div>
              <h2 className="text-lg font-black text-slate-900 mt-0.5">
                {periodoIds.length === 0
                  ? `Todos los períodos (${periodos.length})`
                  : periodoIds.length === 1
                  ? periodos.find((p) => p.id === periodoIds[0])?.nombre || "1 período"
                  : `${periodoIds.length} períodos seleccionados`}
              </h2>
              <p className="text-xs text-slate-500">
                Selecciona uno o varios períodos en el desplegable y luego aplica los filtros de carrera, turno, grupo o rango de meses.
              </p>
            </div>
          </div>

          {/* Selector múltiple de Períodos con Checkboxes */}
          <div className="relative self-start lg:self-center">
            <button
              type="button"
              onClick={() => setOpenPeriodosDropdown((v) => !v)}
              className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-bold text-slate-800 shadow-sm hover:bg-slate-50"
            >
              <Calendar className="h-4 w-4 text-teal-600" />
              {periodoIds.length === 0
                ? `Todos los períodos (${periodos.length})`
                : `${periodoIds.length} período(s) seleccionado(s)`}
            </button>
            {openPeriodosDropdown && (
              <div className="absolute right-0 z-30 mt-2 w-72 rounded-2xl border border-slate-200 bg-white p-3 shadow-xl">
                <div className="mb-2 flex items-center justify-between border-b border-slate-100 pb-2 text-xs">
                  <button
                    type="button"
                    onClick={() => setPeriodoIds([])}
                    className="font-bold text-teal-700 hover:underline"
                  >
                    Seleccionar todos
                  </button>
                  <button
                    type="button"
                    onClick={() => setPeriodoIds(periodos[0] ? [periodos[0].id] : [])}
                    className="font-semibold text-slate-500 hover:text-slate-800"
                  >
                    Limpiar
                  </button>
                </div>
                <div className="max-h-60 space-y-1.5 overflow-y-auto">
                  {periodos.map((p) => {
                    const checked = periodoIds.length === 0 || periodoIds.includes(p.id);
                    return (
                      <label
                        key={p.id}
                        className="flex cursor-pointer items-start gap-2.5 rounded-xl px-2 py-1.5 hover:bg-slate-50"
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => {
                            setPeriodoId("");
                            if (periodoIds.length === 0) {
                              setPeriodoIds(periodos.filter((x) => x.id !== p.id).map((x) => x.id));
                            } else if (periodoIds.includes(p.id)) {
                              const next = periodoIds.filter((id) => id !== p.id);
                              setPeriodoIds(next);
                            } else {
                              const next = [...periodoIds, p.id];
                              setPeriodoIds(next.length === periodos.length ? [] : next);
                            }
                          }}
                          className="mt-0.5 h-4 w-4 rounded border-slate-300 text-teal-600 focus:ring-teal-500"
                        />
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-slate-800">{p.nombre}</p>
                          <p className="text-[10px] text-slate-400">{p.codigo}</p>
                        </div>
                      </label>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          <div className="hidden">
            {/* Filtro Rápido de Régimen (Todos, Anuales, Semestrales) */}
            <div className="flex items-center gap-1 bg-slate-100/90 p-1 rounded-xl text-[11px] font-bold border border-slate-200">
              <button
                type="button"
                onClick={() => {
                  setPeriodoId("");
                  setModalidad("");
                }}
                className={`px-2.5 py-1 rounded-lg transition-all ${
                  !periodoId && !modalidad
                    ? "bg-[#0f172a] text-white shadow-xs"
                    : "text-slate-600 hover:text-slate-900 hover:bg-white/60"
                }`}
                title="Mostrar consolidado institucional de todos los períodos"
              >
                Todos
              </button>
              <button
                type="button"
                onClick={() => {
                  const pAnual =
                    periodos.find((p) => (p.modalidad_nombre || "").toLowerCase().includes("anual") && p.activo) ||
                    periodos.find((p) => (p.modalidad_nombre || "").toLowerCase().includes("anual"));
                  if (pAnual) {
                    setPeriodoId(pAnual.id);
                  } else {
                    setModalidad("ANUAL");
                  }
                }}
                className={`px-2.5 py-1 rounded-lg transition-all ${
                  (periodoSeleccionado?.modalidad_nombre || "").toLowerCase().includes("anual") || modalidad === "ANUAL"
                    ? "bg-[#dc661f] text-white shadow-xs"
                    : "text-slate-600 hover:text-[#dc661f] hover:bg-orange-50"
                }`}
                title="Filtrar por Régimen Anual y sus carreras"
              >
                Anuales
              </button>
              <button
                type="button"
                onClick={() => {
                  const pSem =
                    periodos.find((p) => (p.modalidad_nombre || "").toLowerCase().includes("semestral") && p.activo) ||
                    periodos.find((p) => (p.modalidad_nombre || "").toLowerCase().includes("semestral"));
                  if (pSem) {
                    setPeriodoId(pSem.id);
                  } else {
                    setModalidad("SEMESTRAL");
                  }
                }}
                className={`px-2.5 py-1 rounded-lg transition-all ${
                  (periodoSeleccionado?.modalidad_nombre || "").toLowerCase().includes("semestral") || modalidad === "SEMESTRAL"
                    ? "bg-blue-600 text-white shadow-xs"
                    : "text-slate-600 hover:text-blue-600 hover:bg-blue-50"
                }`}
                title="Filtrar por Régimen Semestral y sus carreras"
              >
                Semestrales
              </button>
            </div>

            {/* Selector de Período */}
            <div className="flex items-center gap-1.5">
              <label className="text-xs font-bold text-slate-600 shrink-0">Período:</label>
              <select
                value={periodoId}
                onChange={(e) => setPeriodoId(e.target.value ? Number(e.target.value) : "")}
                className="rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-bold text-slate-800 shadow-sm focus:border-[#dc661f] focus:outline-none"
              >
                <option value="">Todos los Períodos (Consolidado)</option>
                {periodos.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.nombre} ({p.codigo}) {p.modalidad_nombre ? `[${p.modalidad_nombre}]` : ""} {p.activo ? "• Vigente" : "• Cerrado"}
                  </option>
                ))}
              </select>
            </div>

            {/* Selector Rápido de Carrera del Período */}
            <div className="flex items-center gap-1.5">
              <label className="text-xs font-bold text-slate-600 shrink-0">Carrera:</label>
              <select
                value={carreraId}
                onChange={(e) => setCarreraId(e.target.value ? Number(e.target.value) : "")}
                className={`rounded-xl border px-3 py-1.5 text-xs font-bold shadow-sm focus:border-[#dc661f] focus:outline-none ${
                  carreraId ? "border-[#dc661f] bg-orange-50 text-[#dc661f]" : "border-slate-300 bg-white text-slate-800"
                }`}
              >
                <option value="">
                  {periodoSeleccionado
                    ? `Todas (${carrerasDisponibles.length} de ${periodoSeleccionado.modalidad_nombre || "este período"})`
                    : `Todas las Carreras (${carrerasDisponibles.length})`}
                </option>
                {carrerasDisponibles.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.codigo} — {c.nombre} {c.modalidad_nombre ? `[${c.modalidad_nombre}]` : ""}
                  </option>
                ))}
              </select>
              {carreraId && (
                <button
                  type="button"
                  onClick={() => setCarreraId("")}
                  className="rounded-lg p-1 text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors"
                  title="Ver todas las carreras de este período"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Desglose de Carreras en este Período */}
        {data?.por_carrera && data.por_carrera.length > 0 && (
          <div className="mt-4 pt-4 border-t border-orange-200/60">
            <div className="flex items-center justify-between mb-2">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-600 flex items-center gap-1.5">
                <GraduationCap className="h-3.5 w-3.5 text-[#dc661f]" />
                Estudiantes por Carrera en {periodoSeleccionado?.nombre || "el sistema"}:
              </span>
              <div className="flex items-center gap-2">
                {carreraId && (
                  <button
                    type="button"
                    onClick={() => setCarreraId("")}
                    className="text-[10px] font-bold text-rose-600 hover:text-rose-700 bg-rose-50 px-2 py-0.5 rounded-md transition-colors"
                  >
                    Ver todas las carreras
                  </button>
                )}
                <span className="text-[10px] text-slate-500">
                  {data.por_carrera.length} carrera(s) registradas
                </span>
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-2">
              {data.por_carrera.map((c) => (
                <div
                  key={c.carrera_id}
                  onClick={() => setCarreraId(carreraId === c.carrera_id ? "" : c.carrera_id)}
                  className={`cursor-pointer rounded-xl border p-2.5 transition-all ${
                    carreraId === c.carrera_id
                      ? "border-[#dc661f] bg-orange-50 shadow-sm"
                      : "border-slate-200/80 bg-white hover:border-orange-300 hover:bg-orange-50/30"
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-slate-800 truncate" title={c.carrera}>
                      {c.carrera}
                    </span>
                    <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-black text-slate-700">
                      {c.total_estudiantes} alumno{c.total_estudiantes > 1 ? "s" : ""}
                    </span>
                  </div>
                  <div className="mt-1 flex items-center justify-between text-[10px]">
                    <span className="text-emerald-700 font-medium">Cobrado: Bs {fmtMoney(c.total_pagado)}</span>
                    {c.monto_mora > 0 ? (
                      <span className="font-bold text-rose-600">Mora: Bs {fmtMoney(c.monto_mora)}</span>
                    ) : (
                      <span className="font-bold text-emerald-600">Al día</span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* ═══ TARJETAS KPI DE RECAUDACIÓN Y MOROSIDAD ═══ */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
        {/* Total a Cobrar (Planes) */}
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-black uppercase tracking-wider text-slate-500">
              Total a Cobrar
            </span>
            <div className="rounded-xl bg-slate-100 p-2 text-slate-600">
              <BarChart3 className="h-4 w-4" />
            </div>
          </div>
          <p className="mt-2 text-xl font-black text-slate-900">
            Bs {fmtMoney(data?.total_plan_global ?? 0)}
          </p>
          <p className="mt-0.5 text-[10px] text-slate-500">{data?.total_estudiantes ?? 0} planes registrados</p>
        </div>

        {/* Total Cobrado */}
        <div className="rounded-2xl border border-emerald-200 bg-gradient-to-br from-emerald-50/60 to-white p-4 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-black uppercase tracking-wider text-emerald-700">
              Total Cobrado
            </span>
            <div className="rounded-xl bg-emerald-100 p-2 text-emerald-700">
              <CheckCircle2 className="h-4 w-4" />
            </div>
          </div>
          <p className="mt-2 text-xl font-black text-emerald-900">
            Bs {fmtMoney(data?.total_pagado_global ?? 0)}
          </p>
          <p className="mt-0.5 text-[10px] text-emerald-700/80">Recaudación efectiva</p>
        </div>

        {/* Total Dinero en Mora */}
        <div className="rounded-2xl border border-rose-200 bg-gradient-to-br from-rose-50/60 to-white p-4 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-black uppercase tracking-wider text-rose-600">
              Total en Mora
            </span>
            <div className="rounded-xl bg-rose-100 p-2 text-rose-700">
              <TrendingDown className="h-4 w-4" />
            </div>
          </div>
          <p className="mt-2 text-xl font-black text-rose-900">
            Bs {fmtMoney(data?.total_monto_mora ?? 0)}
          </p>
          <p className="mt-0.5 text-[10px] text-rose-700/80">Cuotas vencidas no cobradas</p>
        </div>

        {/* Morosos vs Al Día */}
        <div className="rounded-2xl border border-amber-200 bg-gradient-to-br from-amber-50/60 to-white p-4 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-black uppercase tracking-wider text-amber-700">
              Deudores vs Al Día
            </span>
            <div className="rounded-xl bg-amber-100 p-2 text-amber-700">
              <Users className="h-4 w-4" />
            </div>
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-xl font-black text-rose-700">{data?.total_estudiantes_mora ?? 0}</span>
            <span className="text-xs text-slate-400 font-bold">deben</span>
            <span className="text-slate-300">|</span>
            <span className="text-xl font-black text-emerald-700">{data?.total_estudiantes_al_dia ?? 0}</span>
            <span className="text-xs text-slate-400 font-bold">al día</span>
          </div>
          <p className="mt-0.5 text-[10px] text-slate-500">
            {data?.total_estudiantes_pendientes ?? 0} en curso sin vencimiento
          </p>
        </div>

        {/* % Cobranza */}
        <div className="rounded-2xl border border-blue-200 bg-gradient-to-br from-blue-50/60 to-white p-4 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-black uppercase tracking-wider text-blue-700">
              % Cobranza
            </span>
            <div className="rounded-xl bg-blue-100 p-2 text-blue-700">
              <Percent className="h-4 w-4" />
            </div>
          </div>
          <p className="mt-2 text-xl font-black text-blue-900">
            {data?.porcentaje_cobranza ?? 0}%
          </p>
          <p className="mt-0.5 text-[10px] text-blue-700/80">
            Saldo: Bs {fmtMoney(data?.total_saldo_global ?? 0)}
          </p>
        </div>
      </div>

      {/* ═══ FILTROS AVANZADOS MULTIDIMENSIONALES ═══ */}
      <div className="rounded-2xl border border-slate-200 bg-white shadow-sm overflow-hidden">
        <button
          type="button"
          onClick={() => setShowFilters(!showFilters)}
          className="w-full flex items-center justify-between gap-2 px-5 py-3 bg-slate-50/80 border-b border-slate-100 hover:bg-slate-100/60 transition-colors"
        >
          <div className="flex items-center gap-2 text-xs font-black uppercase tracking-wider text-slate-700">
            <Filter className="h-4 w-4 text-[#dc661f]" />
            Filtros Cruzados (Turnos, Grupos, Carreras y Estados)
            {filtrosActivos > 0 && (
              <span className="rounded-full bg-[#dc661f] text-white px-2 py-0.5 text-[10px] font-bold ml-1">
                {filtrosActivos} activo{filtrosActivos > 1 ? "s" : ""}
              </span>
            )}
          </div>
          {showFilters ? <ChevronUp className="h-4 w-4 text-slate-400" /> : <ChevronDown className="h-4 w-4 text-slate-400" />}
        </button>

        {showFilters && (
          <div className="p-5 space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
              {/* Carrera */}
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-[11px] font-bold text-slate-600">Carrera</label>
                  {periodoSeleccionado && (
                    <span className="text-[10px] font-bold text-[#dc661f]">
                      {carrerasDisponibles.length} de {periodoSeleccionado.modalidad_nombre || "período"}
                    </span>
                  )}
                </div>
                <select
                  value={carreraId}
                  onChange={(e) => {
                    setCarreraId(e.target.value ? Number(e.target.value) : "");
                    setNivelId("");
                    setTurnoId("");
                    setGrupoId("");
                  }}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-800 focus:border-[#dc661f] focus:bg-white focus:outline-none"
                >
                  <option value="">
                    {periodoSeleccionado
                      ? `Todas las Carreras del Régimen (${carrerasDisponibles.length})`
                      : `Todas las Carreras (${carrerasDisponibles.length})`}
                  </option>
                  {carrerasDisponibles.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.codigo} — {c.nombre} {c.modalidad_nombre ? `(${c.modalidad_nombre})` : ""}
                    </option>
                  ))}
                </select>
              </div>

              {/* Año / Semestre */}
              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">Año / Semestre</label>
                <select
                  value={nivelId}
                  onChange={(e) => {
                    setNivelId(e.target.value ? Number(e.target.value) : "");
                    setTurnoId("");
                    setGrupoId("");
                  }}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-800 focus:border-[#dc661f] focus:bg-white focus:outline-none"
                >
                  <option value="">Todos los Años / Semestres</option>
                  {(() => {
                    const cSel = carreraId ? carreras.find((c) => c.id === carreraId) : null;
                    const modNombre = (cSel?.modalidad_nombre || "").toLowerCase();
                    const filtrados = modNombre.includes("anual")
                      ? niveles.filter((n) => n.nombre.toLowerCase().includes("año"))
                      : modNombre.includes("semestral")
                      ? niveles.filter((n) => n.nombre.toLowerCase().includes("semestre"))
                      : modNombre.includes("modular")
                      ? niveles.filter((n) => n.nombre.toLowerCase().includes("modulo") || n.nombre.toLowerCase().includes("módulo"))
                      : niveles;
                    return filtrados.map((n) => (
                      <option key={n.id} value={n.id}>{n.nombre}</option>
                    ));
                  })()}
                </select>
              </div>

              {/* Turno */}
              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">Turno</label>
                <select
                  value={turnoId}
                  onChange={(e) => setTurnoId(e.target.value ? Number(e.target.value) : "")}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-800 focus:border-[#dc661f] focus:bg-white focus:outline-none"
                >
                  <option value="">Todos los Turnos</option>
                  {turnos.map((t) => (
                    <option key={t.id} value={t.id}>{t.nombre}</option>
                  ))}
                </select>
              </div>

              {/* Grupo */}
              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">Grupo</label>
                <select
                  value={grupoId}
                  onChange={(e) => setGrupoId(e.target.value ? Number(e.target.value) : "")}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-800 focus:border-[#dc661f] focus:bg-white focus:outline-none"
                >
                  <option value="">Todos los Grupos</option>
                  {grupos.map((g) => (
                    <option key={g.id} value={g.id}>{g.nombre}</option>
                  ))}
                </select>
              </div>

            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
              {/* Mes */}
              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">Mes Vencimiento</label>
                <select
                  value={mes}
                  onChange={(e) => setMes(e.target.value ? Number(e.target.value) : "")}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-800 focus:border-[#dc661f] focus:bg-white focus:outline-none"
                >
                  <option value="">Cualquier Mes</option>
                  {MESES.map((m) => (
                    <option key={m.id} value={m.id}>{m.nombre}</option>
                  ))}
                </select>
              </div>

              {/* Año */}
              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">Año</label>
                <select
                  value={anio}
                  onChange={(e) => setAnio(e.target.value ? Number(e.target.value) : "")}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-800 focus:border-[#dc661f] focus:bg-white focus:outline-none"
                >
                  <option value="">Cualquier Año</option>
                  {[2024, 2025, 2026, 2027].map((y) => (
                    <option key={y} value={y}>{y}</option>
                  ))}
                </select>
              </div>

              {/* Rango de Meses (Desde - Hasta) */}
              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">Mes Desde</label>
                <select
                  value={mesDesde}
                  onChange={(e) => setMesDesde(e.target.value ? Number(e.target.value) : "")}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-800 focus:border-[#dc661f] focus:bg-white focus:outline-none"
                >
                  <option value="">Desde cualquier mes</option>
                  {["Enero","Febrero","Marzo","Abril","Mayo","Junio","Julio","Agosto","Septiembre","Octubre","Noviembre","Diciembre"].map((m, idx) => (
                    <option key={m} value={idx + 1}>{m}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">Mes Hasta</label>
                <select
                  value={mesHasta}
                  onChange={(e) => setMesHasta(e.target.value ? Number(e.target.value) : "")}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-800 focus:border-[#dc661f] focus:bg-white focus:outline-none"
                >
                  <option value="">Hasta cualquier mes</option>
                  {["Enero","Febrero","Marzo","Abril","Mayo","Junio","Julio","Agosto","Septiembre","Octubre","Noviembre","Diciembre"].map((m, idx) => (
                    <option key={m} value={idx + 1}>{m}</option>
                  ))}
                </select>
              </div>

              {/* Acciones */}
              <div className="flex items-end gap-2">
                <button
                  type="button"
                  onClick={loadReporte}
                  className="flex-1 flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl border border-slate-200 bg-white font-bold text-xs text-slate-700 hover:bg-slate-50 transition-colors shadow-sm"
                  title="Refrescar datos"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
                  Actualizar
                </button>
                {filtrosActivos > 0 && (
                  <button
                    type="button"
                    onClick={limpiarFiltros}
                    className="flex items-center justify-center gap-1 py-2 px-3 rounded-xl border border-red-200 bg-red-50 text-red-700 font-bold text-xs hover:bg-red-100 transition-colors"
                  >
                    <X className="h-3.5 w-3.5" />
                    Limpiar
                  </button>
                )}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* ═══ BARRA DE PESTAÑAS DE ESTADO + ACCIONES DE DESCARGA ═══ */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        {/* Pills de Estado de Pago */}
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setEstadoPago("TODOS")}
            className={`rounded-xl px-3.5 py-2 text-xs font-black transition-all ${
              estadoPago === "TODOS"
                ? "bg-slate-900 text-white shadow-sm"
                : "bg-white border border-slate-200 text-slate-600 hover:bg-slate-50"
            }`}
          >
            📋 Todos ({data?.total_estudiantes ?? 0})
          </button>
          <button
            type="button"
            onClick={() => setEstadoPago("MOROSO")}
            className={`rounded-xl px-3.5 py-2 text-xs font-black transition-all ${
              estadoPago === "MOROSO"
                ? "bg-rose-600 text-white shadow-sm"
                : "bg-white border border-rose-200 text-rose-700 hover:bg-rose-50"
            }`}
          >
            🔴 Con Deuda / Morosos ({data?.total_estudiantes_mora ?? 0})
          </button>
          <button
            type="button"
            onClick={() => setEstadoPago("AL_DIA")}
            className={`rounded-xl px-3.5 py-2 text-xs font-black transition-all ${
              estadoPago === "AL_DIA"
                ? "bg-emerald-600 text-white shadow-sm"
                : "bg-white border border-emerald-200 text-emerald-700 hover:bg-emerald-50"
            }`}
          >
            🟢 Al Día / Concluido ({data?.total_estudiantes_al_dia ?? 0})
          </button>
          <button
            type="button"
            onClick={() => setEstadoPago("PENDIENTE")}
            className={`rounded-xl px-3.5 py-2 text-xs font-black transition-all ${
              estadoPago === "PENDIENTE"
                ? "bg-amber-600 text-white shadow-sm"
                : "bg-white border border-amber-200 text-amber-700 hover:bg-amber-50"
            }`}
          >
            🟡 Pendientes sin vencimiento ({data?.total_estudiantes_pendientes ?? 0})
          </button>
          <button
            type="button"
            onClick={() => setEstadoPago("ABANDONO")}
            className={`rounded-xl px-3.5 py-2 text-xs font-black transition-all ${
              estadoPago === "ABANDONO"
                ? "bg-red-700 text-white shadow-sm"
                : "bg-white border border-red-200 text-red-700 hover:bg-red-50"
            }`}
          >
            🚫 Bajas / Abandonos ({data?.total_estudiantes_abandonos ?? data?.distribucion_niveles?.ABANDONO ?? 0})
          </button>
          <button
            type="button"
            onClick={() => setEstadoPago("CONGELADO")}
            className={`rounded-xl px-3.5 py-2 text-xs font-black transition-all ${
              estadoPago === "CONGELADO"
                ? "bg-amber-600 text-white shadow-sm"
                : "bg-white border border-amber-200 text-amber-800 hover:bg-amber-50"
            }`}
          >
            ❄️ Congelados ({data?.total_estudiantes_congelados ?? data?.distribucion_niveles?.CONGELADO ?? 0})
          </button>
          <button
            type="button"
            onClick={() => setEstadoPago("LICENCIA")}
            className={`rounded-xl px-3.5 py-2 text-xs font-black transition-all ${
              estadoPago === "LICENCIA"
                ? "bg-violet-600 text-white shadow-sm"
                : "bg-white border border-violet-200 text-violet-700 hover:bg-violet-50"
            }`}
          >
            🗓️ Licencias temporales ({data?.total_estudiantes_licencias ?? data?.distribucion_niveles?.LICENCIA ?? 0})
          </button>
        </div>

        {/* Botones de Descarga */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleExportarCsv}
            disabled={!estudiantesFiltrados.length}
            className="flex items-center gap-1.5 py-2 px-3.5 rounded-xl bg-emerald-600 text-white font-bold text-xs hover:bg-emerald-700 disabled:opacity-50 transition-colors shadow-sm"
            title="Exportar a Excel"
          >
            <Download className="h-3.5 w-3.5" />
            Excel
          </button>
          <button
            type="button"
            onClick={handleExportarPdf}
            disabled={!estudiantesFiltrados.length}
            className="flex items-center gap-1.5 py-2 px-3.5 rounded-xl bg-[#dc661f] text-white font-bold text-xs hover:bg-[#c55a1a] disabled:opacity-50 transition-colors shadow-sm"
            title="Exportar a PDF Membretado"
          >
            <FileText className="h-3.5 w-3.5" />
            PDF Membretado
          </button>
        </div>
      </div>

      {/* ═══ TABLA PRINCIPAL DE ESTUDIANTES ═══ */}
      <div className="rounded-2xl border border-slate-200 bg-white shadow-sm overflow-hidden">
        {/* Cabecera con buscador */}
        <div className="flex flex-col sm:flex-row items-center justify-between gap-3 p-4 border-b border-slate-100 bg-slate-50/50">
          <div className="flex items-center gap-2">
            <h3 className="text-xs font-black uppercase tracking-wider text-slate-800">
              Nómina de Estudiantes
            </h3>
            <span className="rounded-full bg-slate-200 px-2 py-0.5 text-[10px] font-bold text-slate-700">
              {estudiantesFiltrados.length}
            </span>
          </div>

          <div className="relative w-full sm:w-80">
            <Search className="absolute left-3 top-2.5 h-3.5 w-3.5 text-slate-400" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Buscar por estudiante, C.I., carrera o grupo..."
              className="w-full rounded-xl border border-slate-200 bg-white pl-9 pr-3 py-1.5 text-xs text-slate-800 shadow-sm focus:border-[#dc661f] focus:outline-none"
            />
          </div>
        </div>

        {/* Tabla */}
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-left text-xs">
            <thead className="bg-slate-50 text-[10px] font-bold uppercase tracking-wider text-slate-600">
              <tr>
                <th className="px-3 py-3">Estudiante</th>
                <th className="px-3 py-3">Carrera</th>
                <th className="px-3 py-3">Turno / Grupo</th>
                <th className="px-3 py-3 text-center">Estado de Pago</th>
                <th className="px-3 py-3 text-right">Total Plan</th>
                <th className="px-3 py-3 text-right">Pagado</th>
                <th className="px-3 py-3 text-right">Monto Mora</th>
                <th className="px-3 py-3 text-right">Saldo</th>
                <th className="px-3 py-3 text-center">Acción</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 bg-white">
              {loading ? (
                <tr>
                  <td colSpan={12} className="py-12 text-center text-slate-400 text-xs">
                    <RefreshCw className="h-5 w-5 animate-spin mx-auto mb-2 text-slate-300" />
                    Cargando datos del período...
                  </td>
                </tr>
              ) : error ? (
                <tr>
                  <td colSpan={12} className="py-10 text-center text-xs">
                    <div className="flex flex-col items-center gap-2">
                      <AlertTriangle className="h-6 w-6 text-red-400" />
                      <p className="font-bold text-red-700">{error}</p>
                    </div>
                  </td>
                </tr>
              ) : estudiantesFiltrados.length === 0 ? (
                <tr>
                  <td colSpan={12} className="py-12 text-center text-xs">
                    <div className="flex flex-col items-center justify-center gap-2">
                      <div className="rounded-full bg-emerald-50 p-3 text-emerald-600">
                        <CheckCircle2 className="h-6 w-6" />
                      </div>
                      <p className="font-bold text-slate-700">Sin registros con los filtros seleccionados</p>
                      <p className="text-slate-400 text-[11px]">
                        Ajustá el período o el filtro de estado para visualizar a los estudiantes.
                      </p>
                    </div>
                  </td>
                </tr>
              ) : (
                estudiantesFiltrados.map((e) => {
                  const esMoroso = e.estado_pago === "MOROSO";
                  const esAlDia = e.estado_pago === "AL_DIA";
                  return (
                    <tr key={`${e.estudiante_id}-${e.plan_id}`} className="hover:bg-slate-50/80 transition-colors">
                      <td className="px-3 py-2.5">
                        <div className="flex items-center gap-1.5">
                          <span className="font-bold text-slate-900 block text-xs">{e.nombre_completo}</span>
                          {(e.estado_pago === "ABANDONO" || e.es_baja) && (
                            <span className="rounded bg-red-600 px-1.5 py-0.2 text-[8px] font-black text-white uppercase">
                              Baja
                            </span>
                          )}
                          {(e.estado_pago === "CONGELADO" || e.es_congelado) && (
                            <span className="rounded bg-amber-500 px-1.5 py-0.2 text-[8px] font-black text-slate-900 uppercase">
                              Congelado
                            </span>
                          )}
                          {(e.estado_pago === "LICENCIA" || e.es_licencia) && (
                            <span className="rounded bg-violet-600 px-1.5 py-0.2 text-[8px] font-black text-white uppercase">
                              Licencia temporal
                            </span>
                          )}
                        </div>
                        <span className="text-[10px] text-slate-500 font-mono">
                          CI: {e.cedula_identidad}
                          {e.codigo_estudiante && ` · ${e.codigo_estudiante}`}
                        </span>
                        {(e.estado_pago === "LICENCIA" || e.es_licencia) && (
                          <div className="mt-1 text-[10px] font-semibold text-violet-700">
                            {e.licencia_estado === "PROGRAMADA" ? "Programada: " : "Licencia: "}
                            {licenciaTexto(e)}
                          </div>
                        )}
                      </td>
                      <td className="px-3 py-2.5">
                        <span className="text-xs font-semibold text-slate-800">{e.carrera_nombre}</span>
                      </td>
                      <td className="px-3 py-2.5">
                        <div className="flex items-center gap-1.5">
                          <span className="inline-flex rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-600">
                            {e.turno_nombre}
                          </span>
                          <span className="inline-flex rounded bg-purple-50 border border-purple-100 px-1.5 py-0.5 text-[10px] font-bold text-purple-700">
                            {e.grupo_nombre}
                          </span>
                        </div>
                      </td>
                      <td className="px-3 py-2.5 text-center">
                        <span
                          className={`inline-flex rounded-full border px-2.5 py-0.5 text-[9px] font-black uppercase tracking-wider ${
                            e.estado_pago === "ABANDONO" || e.es_baja
                              ? "border-red-300 bg-red-100 text-red-800"
                              : e.estado_pago === "CONGELADO" || e.es_congelado
                              ? "border-amber-300 bg-amber-100 text-amber-800"
                              : e.estado_pago === "LICENCIA" || e.es_licencia
                              ? "border-violet-300 bg-violet-100 text-violet-800"
                              : esMoroso
                              ? e.nivel_atraso === "SEVERA"
                                ? "border-rose-200 bg-rose-50 text-rose-700"
                                : e.nivel_atraso === "MEDIA"
                                ? "border-amber-200 bg-amber-50 text-amber-700"
                                : "border-sky-200 bg-sky-50 text-sky-700"
                              : esAlDia
                              ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                              : "border-yellow-200 bg-yellow-50 text-yellow-700"
                          }`}
                        >
                          {e.estado_pago === "ABANDONO" || e.es_baja
                            ? "Abandono / Retirado"
                            : e.estado_pago === "CONGELADO" || e.es_congelado
                            ? "Congelado"
                            : e.estado_pago === "LICENCIA" || e.es_licencia
                            ? e.licencia_estado === "PROGRAMADA"
                              ? "Licencia programada"
                              : e.licencia_estado === "SIN_FECHAS"
                              ? "Licencia s/fecha"
                              : "Licencia temporal"
                            : esMoroso
                            ? mesesAdeudados(e) || `${e.cuotas_vencidas} cuota(s)`
                            : esAlDia
                            ? "Al día"
                            : "Pendiente"}
                        </span>
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono text-xs text-slate-700">
                        Bs {fmtMoney(e.total_plan)}
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono text-xs font-semibold text-emerald-700">
                        Bs {fmtMoney(e.total_pagado)}
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono text-xs">
                        {e.estado_pago === "LICENCIA" || e.es_licencia ? (
                          <span className="text-[10px] font-bold text-violet-600">En licencia</span>
                        ) : e.monto_mora > 0 ? (
                          <span className="font-black text-rose-700">Bs {fmtMoney(e.monto_mora)}</span>
                        ) : (
                          <span className="text-slate-300">—</span>
                        )}
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono text-xs font-bold text-slate-600">
                        Bs {fmtMoney(e.saldo_plan)}
                      </td>
                      <td className="px-3 py-2.5 text-center">
                        {e.plan_id && (
                          <button
                            type="button"
                            onClick={() => navigate(`/cajera/pagos-plan/${e.plan_id}`)}
                            className="inline-flex items-center gap-1 rounded-xl bg-slate-900 px-2.5 py-1 text-[10px] font-bold text-white hover:bg-slate-800 transition-colors shadow-sm"
                          >
                            Cobrar
                            <ArrowRight className="h-3 w-3" />
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Footer con Totales Consolidados */}
        {!loading && estudiantesFiltrados.length > 0 && (
          <div className="border-t border-slate-200 bg-slate-50/90 px-4 py-3">
            <div className="flex flex-wrap items-center justify-between gap-4 text-xs font-semibold text-slate-600">
              <div>
                Total: <strong className="text-slate-900">{estudiantesFiltrados.length}</strong> estudiante(s)
              </div>
              <div className="flex items-center gap-4 font-mono">
                <span>Plan: <strong className="text-slate-900">Bs {fmtMoney(estudiantesFiltrados.reduce((s, e) => s + e.total_plan, 0))}</strong></span>
                <span className="text-slate-300">|</span>
                <span>Cobrado: <strong className="text-emerald-700">Bs {fmtMoney(estudiantesFiltrados.reduce((s, e) => s + e.total_pagado, 0))}</strong></span>
                <span className="text-slate-300">|</span>
                <span>En Mora: <strong className="text-rose-700">Bs {fmtMoney(estudiantesFiltrados.filter((e) => e.estado_pago === "MOROSO").reduce((s, e) => s + e.monto_mora, 0))}</strong></span>
                <span className="text-slate-300">|</span>
                <span>Saldo: <strong className="text-slate-800">Bs {fmtMoney(estudiantesFiltrados.reduce((s, e) => s + e.saldo_plan, 0))}</strong></span>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
