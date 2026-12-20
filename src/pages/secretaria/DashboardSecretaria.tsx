import {
  BookOpen,
  Calendar,
  CalendarDays,
  Check,
  CheckCircle2,
  ChevronDown,
  NotebookPen,
  RefreshCw,
  Search,
  Users,
  X,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import {
  api,
  fetchAsistencias,
  fetchDashboardResumen,
  fetchEstudiantes,
  fetchMatriculaciones,
  fetchReporteRiesgoAsistencia,
  type RiesgoAsistenciaCarrera,
} from "../../api/client";
import { useRealtimeRefresh } from "../../realtime/useRealtimeRefresh";
import type { DashboardResumen } from "../../types/api";

const CHART_COLORS = [
  "#0d9488",
  "#0284c7",
  "#7c3aed",
  "#d97706",
  "#e11d48",
  "#059669",
  "#ea580c",
  "#4f46e5",
];

function getEstadoStyle(label: string) {
  const l = label.toLowerCase();
  if (l.includes("presente")) {
    return {
      badge: "bg-emerald-50 text-emerald-700 border-emerald-200",
      dot: "bg-emerald-500",
      bar: "bg-emerald-500",
      text: "text-emerald-700",
    };
  }
  if (l.includes("ausente") || l.includes("falta")) {
    return {
      badge: "bg-rose-50 text-rose-700 border-rose-200",
      dot: "bg-rose-500",
      bar: "bg-rose-500",
      text: "text-rose-700",
    };
  }
  if (l.includes("tardanza") || l.includes("retraso")) {
    return {
      badge: "bg-amber-50 text-amber-700 border-amber-200",
      dot: "bg-amber-500",
      bar: "bg-amber-500",
      text: "text-amber-700",
    };
  }
  if (l.includes("justificado") || l.includes("licencia")) {
    return {
      badge: "bg-blue-50 text-blue-700 border-blue-200",
      dot: "bg-blue-500",
      bar: "bg-blue-500",
      text: "text-blue-700",
    };
  }
  return {
    badge: "bg-slate-50 text-slate-700 border-slate-200",
    dot: "bg-slate-500",
    bar: "bg-slate-500",
    text: "text-slate-700",
  };
}

export function DashboardSecretariaPage() {
  const [data, setData] = useState<DashboardResumen | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [periodosDisponibles, setPeriodosDisponibles] = useState<{ id: number; nombre: string }[]>([]);
  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const initializedRef = useRef(false);
  const loadRequestRef = useRef(0);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const [asistenciaHoy, setAsistenciaHoy] = useState<RiesgoAsistenciaCarrera[]>([]);
  const [modalCard, setModalCard] = useState<
    "estudiantes" | "matriculaciones" | "asistencias" | "carreras" | null
  >(null);
  const [modalLoading, setModalLoading] = useState(false);
  const [modalSearch, setModalSearch] = useState("");
  const [modalFiltros, setModalFiltros] = useState<string[]>([]);
  const [modalFiltroOpen, setModalFiltroOpen] = useState(false);
  const [modalRows, setModalRows] = useState<Record<string, unknown>[]>([]);

  const abrirModalCard = async (
    tipo: "estudiantes" | "matriculaciones" | "asistencias" | "carreras"
  ) => {
    setModalCard(tipo);
    setModalSearch("");
    setModalFiltros([]);
    setModalFiltroOpen(false);
    setModalRows([]);
    if (tipo === "carreras") {
      setModalRows(
        (data?.estudiantes_por_carrera || []).map((c, idx) => ({
          id: idx + 1,
          carrera: c.label,
          total: c.total,
        }))
      );
      return;
    }
    setModalLoading(true);
    try {
      if (tipo === "estudiantes") {
        const res = await fetchEstudiantes({ page: 1, pageSize: 100 });
        setModalRows((res.items || []) as unknown as Record<string, unknown>[]);
      } else if (tipo === "matriculaciones") {
        const res = await fetchMatriculaciones({ page: 1, pageSize: 100 });
        setModalRows((res.items || []) as unknown as Record<string, unknown>[]);
      } else if (tipo === "asistencias") {
        const res = await fetchAsistencias({ page: 1, pageSize: 100 });
        setModalRows((res.items || []) as unknown as Record<string, unknown>[]);
      }
    } catch {
      setModalRows([]);
    } finally {
      setModalLoading(false);
    }
  };

  const modalFiltrosDisponibles = useMemo(() => {
    const set = new Set<string>();
    modalRows.forEach((r) => {
      if (modalCard === "estudiantes") {
        const c = String(r.carrera_nombre || r.carrera || "").trim();
        if (c) set.add(c);
      } else if (modalCard === "matriculaciones") {
        const c = String(r.carrera_nombre || r.carrera || "").trim();
        if (c) set.add(c);
      } else if (modalCard === "asistencias") {
        const e = String(r.estado_asistencia || r.estado || "").trim();
        if (e) set.add(e);
      }
    });
    return Array.from(set).sort();
  }, [modalRows, modalCard]);

  const modalRowsFiltrados = useMemo(() => {
    const q = modalSearch.trim().toLowerCase();
    const selectedPeriodoNames = periodosDisponibles
      .filter((p) => selectedIds.includes(p.id))
      .map((p) => p.nombre.trim().toUpperCase());

    return modalRows.filter((r) => {
      if (selectedIds.length > 0 && modalCard === "matriculaciones") {
        const pid = r.periodo_academico_id ? Number(r.periodo_academico_id) : null;
        const pNom = String(r.periodo_nombre || r.periodo || "").trim().toUpperCase();
        if (pid !== null) {
          if (!selectedIds.includes(pid)) return false;
        } else if (pNom && !selectedPeriodoNames.includes(pNom)) {
          return false;
        }
      }
      if (modalFiltros.length > 0) {
        if (modalCard === "estudiantes" || modalCard === "matriculaciones") {
          const c = String(r.carrera_nombre || r.carrera || "").trim();
          if (!modalFiltros.includes(c)) return false;
        } else if (modalCard === "asistencias") {
          const e = String(r.estado_asistencia || r.estado || "").trim();
          if (!modalFiltros.includes(e)) return false;
        }
      }
      if (!q) return true;
      return JSON.stringify(r).toLowerCase().includes(q);
    });
  }, [modalRows, modalSearch, modalFiltros, modalCard]);

  const load = useCallback(async (ids?: number[]) => {
    const requestId = ++loadRequestRef.current;
    setLoading(true);
    setError("");
    try {
      const d = new Date();
      const hoy = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

      let periodIds = ids;
      if (!initializedRef.current) {
        const acadRes = await api
          .get<{
            periodos_disponibles?: { id: number; nombre: string }[];
            periodos_seleccionados?: number[];
          }>("/dashboard/academico-resumen")
          .then((r) => r.data)
          .catch(() => null);

        if (acadRes?.periodos_disponibles) {
          setPeriodosDisponibles(acadRes.periodos_disponibles);
          const initIds = acadRes.periodos_seleccionados || [];
          if (!ids || ids.length === 0) {
            periodIds = initIds;
            setSelectedIds(initIds);
          }
        }
        initializedRef.current = true;
      }

      const asistParams =
        periodIds && periodIds.length > 0
          ? { periodo_ids: periodIds }
          : { fecha_inicio: hoy, fecha_fin: hoy };

      const [resumen, asistRes] = await Promise.all([
        fetchDashboardResumen(periodIds),
        fetchReporteRiesgoAsistencia(asistParams).catch(() => null),
      ]);

      if (requestId !== loadRequestRef.current) return;
      setData(resumen);
      setAsistenciaHoy(asistRes?.por_carrera || []);
    } catch {
      if (requestId === loadRequestRef.current) {
        setError("No se pudo cargar el resumen.");
      }
    } finally {
      if (requestId === loadRequestRef.current) {
        setLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setDropdownOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  useRealtimeRefresh({
    modules: ["dashboard", "estudiantes", "matriculaciones", "asistencias"],
    onRefresh: () => {
      void load(selectedIds.length > 0 ? selectedIds : undefined);
    },
  });

  const togglePeriodo = (id: number) => {
    const next = selectedIds.includes(id)
      ? selectedIds.filter((x) => x !== id)
      : [...selectedIds, id];
    setSelectedIds(next);
    if (next.length > 0) {
      void load(next);
    }
  };

  const selectAllPeriodos = () => {
    const allIds = periodosDisponibles.map((p) => p.id);
    setSelectedIds(allIds);
    if (allIds.length > 0) {
      void load(allIds);
    }
  };

  const clearPeriodos = () => {
    setSelectedIds([]);
    setData((prev) =>
      prev
        ? {
            ...prev,
            total_estudiantes: 0,
            total_matriculaciones: 0,
            total_asistencias: 0,
            estudiantes_por_carrera: [],
            asistencias_por_estado: [],
          }
        : null
    );
    setAsistenciaHoy([]);
  };

  const periodosLabel = useMemo(() => {
    const total = periodosDisponibles.length;
    if (selectedIds.length === 0) return "Ningún período seleccionado";
    if (total > 0 && selectedIds.length === total) return `Todos los períodos (${total})`;
    if (selectedIds.length === 1) {
      const found = periodosDisponibles.find((p) => p.id === selectedIds[0]);
      return found ? found.nombre : "1 período";
    }
    return `${selectedIds.length} períodos seleccionados`;
  }, [periodosDisponibles, selectedIds]);

  const totalAlumnosCarreras = useMemo(() => {
    if (!data?.estudiantes_por_carrera?.length) return 0;
    return data.estudiantes_por_carrera.reduce((acc, item) => acc + item.total, 0);
  }, [data]);

  const totalAsistenciasEstados = useMemo(() => {
    if (!data?.asistencias_por_estado?.length) return 0;
    return data.asistencias_por_estado.reduce((acc, item) => acc + item.total, 0);
  }, [data]);

  return (
    <section className="space-y-6">
      {/* Cabecera estilo Panel Académico */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[11px] font-black uppercase tracking-[0.2em] text-orange-600">
            PANEL ASISTENTE ACADÉMICO
          </p>
          <h1 className="mt-1 text-2xl font-black tracking-tight text-slate-900 sm:text-3xl">
            Dashboard Académico
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Resumen general de estudiantes registrados, matriculaciones y asistencias del período vigente.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 self-start sm:self-auto">
          {periodosDisponibles.length > 0 && (
            <div className="relative" ref={dropdownRef}>
              <button
                type="button"
                onClick={() => setDropdownOpen((o) => !o)}
                className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-bold text-slate-700 shadow-2xs transition-colors hover:bg-slate-50 cursor-pointer"
              >
                <Calendar className="h-3.5 w-3.5 text-emerald-600" />
                <span>{periodosLabel}</span>
                <ChevronDown className="h-3.5 w-3.5 text-slate-400" />
              </button>

              {dropdownOpen && (
                <div className="absolute right-0 z-30 mt-2 w-72 rounded-2xl border border-slate-200 bg-white p-3 shadow-xl">
                  <div className="mb-2 flex items-center justify-between border-b border-slate-100 pb-2">
                    <span className="text-[11px] font-black uppercase tracking-wider text-slate-500">
                      Períodos Académicos
                    </span>
                    <div className="flex items-center gap-2 text-[11px] font-bold">
                      <button
                        type="button"
                        onClick={selectAllPeriodos}
                        className="text-emerald-600 hover:underline cursor-pointer"
                      >
                        Todos
                      </button>
                      <span className="text-slate-300">|</span>
                      <button
                        type="button"
                        onClick={clearPeriodos}
                        className="text-slate-500 hover:underline cursor-pointer"
                      >
                        Limpiar
                      </button>
                    </div>
                  </div>

                  <div className="max-h-56 space-y-1 overflow-y-auto">
                    {periodosDisponibles.map((p) => {
                      const checked = selectedIds.includes(p.id);
                      return (
                        <button
                          key={p.id}
                          type="button"
                          onClick={() => togglePeriodo(p.id)}
                          className={`flex w-full items-center justify-between rounded-xl px-2.5 py-2 text-left text-xs font-bold transition-colors cursor-pointer ${
                            checked
                              ? "bg-emerald-50 text-emerald-800"
                              : "text-slate-600 hover:bg-slate-50"
                          }`}
                        >
                          <span className="truncate">{p.nombre}</span>
                          <span
                            className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border ${
                              checked
                                ? "border-emerald-600 bg-emerald-600 text-white"
                                : "border-slate-300 bg-white"
                            }`}
                          >
                            {checked && <Check className="h-3 w-3" />}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}

          <button
            type="button"
            onClick={() => void load(selectedIds.length > 0 ? selectedIds : undefined)}
            disabled={loading}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-bold text-slate-700 shadow-2xs transition-colors hover:bg-slate-50 disabled:opacity-60 cursor-pointer"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin text-orange-600" : "text-slate-500"}`} />
            <span>{loading ? "Actualizando..." : "Actualizar"}</span>
          </button>
        </div>
      </div>

      {error && (
        <div
          className="rounded-xl px-4 py-3 text-sm font-medium"
          style={{ background: "#fff5f0", color: "#c0440f", border: "1px solid #fcd5bc" }}
        >
          ⚠ {error}
        </div>
      )}

      {/* Tarjetas KPI estilo suave con borde y color (clicables) */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <button
          type="button"
          onClick={() => void abrirModalCard("estudiantes")}
          className="rounded-2xl border border-emerald-200/80 bg-emerald-50/40 p-5 text-left shadow-2xs transition-all hover:border-emerald-300 hover:bg-emerald-50/70 cursor-pointer"
        >
          <div className="flex items-start justify-between">
            <div>
              <span className="text-[11px] font-black uppercase tracking-wider text-slate-500">
                Total Estudiantes
              </span>
              <p className="mt-2 text-3xl font-black text-emerald-700">
                {(data?.total_estudiantes ?? 0).toLocaleString()}
              </p>
            </div>
            <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-emerald-200 bg-white text-emerald-600">
              <Users className="h-4.5 w-4.5" />
            </div>
          </div>
          <p className="mt-2 text-xs font-semibold text-emerald-700/80">Clic para ver lista</p>
        </button>

        <button
          type="button"
          onClick={() => void abrirModalCard("matriculaciones")}
          className="rounded-2xl border border-sky-200/80 bg-sky-50/40 p-5 text-left shadow-2xs transition-all hover:border-sky-300 hover:bg-sky-50/70 cursor-pointer"
        >
          <div className="flex items-start justify-between">
            <div>
              <span className="text-[11px] font-black uppercase tracking-wider text-slate-500">
                Matriculaciones
              </span>
              <p className="mt-2 text-3xl font-black text-sky-700">
                {(data?.total_matriculaciones ?? 0).toLocaleString()}
              </p>
            </div>
            <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-sky-200 bg-white text-sky-600">
              <CalendarDays className="h-4.5 w-4.5" />
            </div>
          </div>
          <p className="mt-2 text-xs font-semibold text-sky-700/80">Clic para ver lista</p>
        </button>

        <button
          type="button"
          onClick={() => void abrirModalCard("asistencias")}
          className="rounded-2xl border border-amber-200/80 bg-amber-50/40 p-5 text-left shadow-2xs transition-all hover:border-amber-300 hover:bg-amber-50/70 cursor-pointer"
        >
          <div className="flex items-start justify-between">
            <div>
              <span className="text-[11px] font-black uppercase tracking-wider text-slate-500">
                Asistencias
              </span>
              <p className="mt-2 text-3xl font-black text-amber-700">
                {(data?.total_asistencias ?? 0).toLocaleString()}
              </p>
            </div>
            <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-amber-200 bg-white text-amber-600">
              <NotebookPen className="h-4.5 w-4.5" />
            </div>
          </div>
          <p className="mt-2 text-xs font-semibold text-amber-700/80">Clic para ver lista</p>
        </button>

        <button
          type="button"
          onClick={() => void abrirModalCard("carreras")}
          className="rounded-2xl border border-violet-200/80 bg-violet-50/40 p-5 text-left shadow-2xs transition-all hover:border-violet-300 hover:bg-violet-50/70 cursor-pointer"
        >
          <div className="flex items-start justify-between">
            <div>
              <span className="text-[11px] font-black uppercase tracking-wider text-slate-500">
                Carreras con Alumnos
              </span>
              <p className="mt-2 text-3xl font-black text-violet-700">
                {(data?.estudiantes_por_carrera?.length ?? 0).toLocaleString()}
              </p>
            </div>
            <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-violet-200 bg-white text-violet-600">
              <BookOpen className="h-4.5 w-4.5" />
            </div>
          </div>
          <p className="mt-2 text-xs font-semibold text-violet-700/80">Clic para ver lista</p>
        </button>
      </div>

      {/* Fila central: Donut de Distribución por Carrera + Detalle de Asistencias por Estado */}
      <div className="grid gap-6 xl:grid-cols-12">
        {/* Izquierda: Distribución por Carrera (Donut + Leyenda) */}
        <article className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-2xs xl:col-span-6">
          <div className="mb-4">
            <h3 className="text-sm font-black uppercase tracking-wider text-slate-800">
              DISTRIBUCIÓN POR CARRERA
            </h3>
            <p className="text-xs text-slate-400">
              Carreras con mayor cantidad de estudiantes registrados
            </p>
          </div>

          {loading ? (
            <div className="flex h-60 items-center justify-center text-sm text-slate-400">
              Cargando distribución...
            </div>
          ) : !data?.estudiantes_por_carrera?.length ? (
            <div className="flex h-60 items-center justify-center text-sm text-slate-400">
              Sin datos registrados aún.
            </div>
          ) : (
            <div className="grid items-center gap-4 sm:grid-cols-12">
              <div className="relative h-52 sm:col-span-5">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={data.estudiantes_por_carrera}
                      dataKey="total"
                      nameKey="label"
                      cx="50%"
                      cy="50%"
                      innerRadius={52}
                      outerRadius={78}
                      paddingAngle={2}
                      stroke="none"
                    >
                      {data.estudiantes_por_carrera.map((entry, idx) => (
                        <Cell key={entry.label} fill={CHART_COLORS[idx % CHART_COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip
                      contentStyle={{
                        borderRadius: "10px",
                        border: "1px solid #e2e8f0",
                        fontSize: "12px",
                        fontWeight: 700,
                      }}
                      formatter={(value) => [`${value ?? 0} alumnos`, "Total"]}
                    />
                  </PieChart>
                </ResponsiveContainer>
                <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                  <span className="text-xl font-black text-slate-900">
                    {totalAlumnosCarreras.toLocaleString()}
                  </span>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    ALUMNOS
                  </span>
                </div>
              </div>

              <div className="space-y-2.5 sm:col-span-7">
                {data.estudiantes_por_carrera.map((item, idx) => {
                  const pct =
                    totalAlumnosCarreras > 0
                      ? Math.round((item.total / totalAlumnosCarreras) * 100)
                      : 0;
                  return (
                    <div
                      key={item.label}
                      className="flex items-center justify-between gap-2 text-xs"
                    >
                      <div className="flex min-w-0 items-center gap-2">
                        <span
                          className="h-2.5 w-2.5 shrink-0 rounded-full"
                          style={{ backgroundColor: CHART_COLORS[idx % CHART_COLORS.length] }}
                        />
                        <span className="truncate font-bold uppercase text-slate-700">
                          {item.label}
                        </span>
                      </div>
                      <span className="shrink-0 font-black text-slate-800">
                        {item.total}{" "}
                        <span className="font-semibold text-slate-400">({pct}%)</span>
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </article>

        {/* Derecha: Asistencias por Estado */}
        <article className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-2xs xl:col-span-6">
          <div className="mb-4 flex items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-black uppercase tracking-wider text-slate-800">
                ASISTENCIAS POR ESTADO
              </h3>
              <p className="text-xs text-slate-400">
                Desglose de registros por tipo de marcación
              </p>
            </div>
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-bold text-emerald-700">
              <CheckCircle2 className="h-3.5 w-3.5" />
              {totalAsistenciasEstados.toLocaleString()} registros
            </span>
          </div>

          {loading ? (
            <div className="flex h-60 items-center justify-center text-sm text-slate-400">
              Cargando asistencias...
            </div>
          ) : !data?.asistencias_por_estado?.length ? (
            <div className="flex h-60 items-center justify-center text-sm text-slate-400">
              Sin registros aún.
            </div>
          ) : (
            <div className="space-y-3">
              {data.asistencias_por_estado.map((item) => {
                const st = getEstadoStyle(item.label);
                const pct =
                  totalAsistenciasEstados > 0
                    ? Math.round((item.total / totalAsistenciasEstados) * 100)
                    : 0;
                return (
                  <div
                    key={item.label}
                    className="rounded-xl border border-slate-100 bg-slate-50/70 p-3"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-0.5 text-[11px] font-black uppercase ${st.badge}`}
                      >
                        <span className={`h-1.5 w-1.5 rounded-full ${st.dot}`} />
                        {item.label}
                      </span>
                      <div className="flex items-baseline gap-1.5">
                        <span className={`text-base font-black ${st.text}`}>
                          {item.total.toLocaleString()}
                        </span>
                        <span className="text-xs font-semibold text-slate-400">({pct}%)</span>
                      </div>
                    </div>
                    <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-200/70">
                      <div
                        className={`h-full rounded-full transition-all duration-500 ${st.bar}`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </article>
      </div>

      {/* Gráfica inferior de ancho completo: Estudiantes por Carrera */}
      <article className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-2xs">
        <div className="mb-4">
          <h3 className="text-sm font-black uppercase tracking-wider text-slate-800">
            ESTUDIANTES POR CARRERA
          </h3>
          <p className="text-xs text-slate-400">
            Comparativa general de estudiantes registrados por carrera
          </p>
        </div>

        {loading ? (
          <div className="flex h-64 items-center justify-center text-sm text-slate-400">
            Cargando gráfica...
          </div>
        ) : !data?.estudiantes_por_carrera?.length ? (
          <div className="flex h-64 items-center justify-center text-sm text-slate-400">
            Sin datos registrados aún.
          </div>
        ) : (
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={data.estudiantes_por_carrera}
                margin={{ top: 10, right: 20, left: -10, bottom: 20 }}
              >
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                <XAxis
                  dataKey="label"
                  tick={{ fontSize: 11, fill: "#64748b", fontWeight: 700 }}
                  axisLine={{ stroke: "#e2e8f0" }}
                  tickLine={false}
                />
                <YAxis
                  allowDecimals={false}
                  tick={{ fontSize: 11, fill: "#64748b", fontWeight: 600 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  cursor={{ fill: "#f8fafc" }}
                  contentStyle={{
                    borderRadius: "12px",
                    border: "1px solid #e2e8f0",
                    boxShadow: "0 4px 12px rgba(0,0,0,0.08)",
                    fontSize: "12px",
                    fontWeight: 700,
                  }}
                  formatter={(value) => [`${value ?? 0} estudiantes`, "Total"]}
                />
                <Bar dataKey="total" radius={[8, 8, 0, 0]} maxBarSize={64}>
                  {data.estudiantes_por_carrera.map((entry, idx) => (
                    <Cell key={entry.label} fill={CHART_COLORS[idx % CHART_COLORS.length]} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </article>
      {/* Asistencia por Carrera */}
      <article className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-2xs">
        <div className="mb-4 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h3 className="text-sm font-black uppercase tracking-wider text-slate-800">
              {selectedIds.length > 0 ? "ASISTENCIA POR CARRERA (PERÍODOS SELECCIONADOS)" : "ASISTENCIA DE HOY POR CARRERA"}
            </h3>
            <p className="text-xs text-slate-400">
              {selectedIds.length > 0
                ? "Porcentaje de asistencia, presentes y faltas acumuladas en los períodos seleccionados."
                : "Porcentaje de asistencia, presentes y faltas registradas en la fecha actual."}
            </p>
          </div>
          {selectedIds.length > 0 && (
            <span className="inline-flex items-center self-start rounded-full bg-teal-50 px-3 py-1 text-[11px] font-bold text-teal-700 border border-teal-200 sm:self-auto">
              Período: {periodosLabel}
            </span>
          )}
        </div>

        {loading ? (
          <div className="flex h-64 items-center justify-center text-sm text-slate-400">
            Cargando asistencia de hoy...
          </div>
        ) : asistenciaHoy.length === 0 ? (
          <div className="flex h-48 items-center justify-center text-sm text-slate-400">
            No hay asistencias registradas para la fecha de hoy.
          </div>
        ) : (
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={asistenciaHoy}
                margin={{ top: 10, right: 20, left: -10, bottom: 16 }}
              >
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                <XAxis
                  dataKey="carrera_nombre"
                  tick={{ fontSize: 11, fill: "#64748b", fontWeight: 700 }}
                  axisLine={{ stroke: "#e2e8f0" }}
                  tickLine={false}
                />
                <YAxis
                  allowDecimals={false}
                  tick={{ fontSize: 11, fill: "#64748b", fontWeight: 600 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  cursor={{ fill: "#f8fafc" }}
                  contentStyle={{
                    borderRadius: "12px",
                    border: "1px solid #e2e8f0",
                    boxShadow: "0 4px 12px rgba(0,0,0,0.08)",
                    fontSize: "12px",
                    fontWeight: 700,
                  }}
                  labelFormatter={(label) =>
                    selectedIds.length > 0
                      ? `${String(label)} · ${periodosLabel}`
                      : String(label)
                  }
                />
                <Legend wrapperStyle={{ fontSize: "12px", fontWeight: 700 }} />
                <Bar dataKey="porcentaje_asistencia" name="% Asistencia" fill="#0d9488" radius={[6, 6, 0, 0]} maxBarSize={48} minPointSize={4} />
                <Bar dataKey="presentes" name="Asistieron" fill="#16a34a" radius={[6, 6, 0, 0]} maxBarSize={48} minPointSize={4} />
                <Bar dataKey="faltas" name="Faltaron" fill="#e11d48" radius={[6, 6, 0, 0]} maxBarSize={48} minPointSize={4} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </article>

      {/* Modal de Detalle con Búsqueda y Filtros */}
      {modalCard && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs">
          <div className="flex max-h-[85vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50 px-6 py-4">
              <div>
                <h3 className="text-base font-black text-slate-900">
                  {modalCard === "estudiantes" && "Lista de Estudiantes"}
                  {modalCard === "matriculaciones" && "Lista de Matriculaciones"}
                  {modalCard === "asistencias" && "Registros de Asistencia"}
                  {modalCard === "carreras" && "Carreras con Alumnos"}
                </h3>
                <p className="text-xs text-slate-500">
                  {modalRowsFiltrados.length} registro(s) encontrado(s)
                </p>
              </div>
              <button
                type="button"
                onClick={() => setModalCard(null)}
                className="rounded-xl p-1.5 text-slate-400 hover:bg-slate-200 hover:text-slate-700 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex flex-col gap-3 border-b border-slate-100 px-6 py-3 sm:flex-row sm:items-center">
              <div className="relative flex-1">
                <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={modalSearch}
                  onChange={(e) => setModalSearch(e.target.value)}
                  placeholder="Buscar por nombre, C.I., código, carrera..."
                  className="w-full rounded-xl border border-slate-200 py-2 pl-9 pr-3 text-xs font-medium text-slate-700 focus:border-orange-400 focus:outline-none"
                />
              </div>

              {modalFiltrosDisponibles.length > 0 && (
                <div className="relative">
                  <button
                    type="button"
                    onClick={() => setModalFiltroOpen((o) => !o)}
                    className="inline-flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 cursor-pointer min-w-[190px]"
                  >
                    <span className="truncate">
                      {modalFiltros.length === 0
                        ? "Todos los filtros"
                        : modalFiltros.length === 1
                          ? modalFiltros[0]
                          : `${modalFiltros.length} seleccionados`}
                    </span>
                    <ChevronDown className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                  </button>

                  {modalFiltroOpen && (
                    <div className="absolute right-0 z-30 mt-2 w-64 rounded-2xl border border-slate-200 bg-white p-3 shadow-xl">
                      <div className="mb-2 flex items-center justify-between border-b border-slate-100 pb-2">
                        <span className="text-[11px] font-black uppercase tracking-wider text-slate-500">
                          Filtrar (1 o más)
                        </span>
                        <div className="flex items-center gap-2 text-[11px] font-bold">
                          <button
                            type="button"
                            onClick={() => setModalFiltros(modalFiltrosDisponibles)}
                            className="text-emerald-600 hover:underline cursor-pointer"
                          >
                            Todos
                          </button>
                          <span className="text-slate-300">|</span>
                          <button
                            type="button"
                            onClick={() => setModalFiltros([])}
                            className="text-slate-500 hover:underline cursor-pointer"
                          >
                            Limpiar
                          </button>
                        </div>
                      </div>

                      <div className="max-h-52 space-y-1 overflow-y-auto">
                        {modalFiltrosDisponibles.map((f) => {
                          const checked = modalFiltros.includes(f);
                          return (
                            <button
                              key={f}
                              type="button"
                              onClick={() =>
                                setModalFiltros((prev) =>
                                  prev.includes(f) ? prev.filter((x) => x !== f) : [...prev, f]
                                )
                              }
                              className={`flex w-full items-center justify-between rounded-xl px-2.5 py-2 text-left text-xs font-bold transition-colors cursor-pointer ${
                                checked
                                  ? "bg-orange-50 text-orange-800"
                                  : "text-slate-600 hover:bg-slate-50"
                              }`}
                            >
                              <span className="truncate">{f}</span>
                              <span
                                className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border ${
                                  checked
                                    ? "border-orange-600 bg-orange-600 text-white"
                                    : "border-slate-300 bg-white"
                                }`}
                              >
                                {checked && <Check className="h-3 w-3" />}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>

            <div className="flex-1 overflow-y-auto p-6">
              {modalLoading ? (
                <p className="py-12 text-center text-sm text-slate-400">Cargando datos...</p>
              ) : modalRowsFiltrados.length === 0 ? (
                <p className="py-12 text-center text-sm text-slate-400">
                  No se encontraron registros con los filtros actuales.
                </p>
              ) : (
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 text-[11px] font-black uppercase tracking-wider text-slate-400">
                      <th className="py-2.5 px-3">#</th>
                      {modalCard === "estudiantes" && (
                        <>
                          <th className="py-2.5 px-3">Estudiante</th>
                          <th className="py-2.5 px-3">C.I.</th>
                          <th className="py-2.5 px-3">Código</th>
                          <th className="py-2.5 px-3">Carrera</th>
                        </>
                      )}
                      {modalCard === "matriculaciones" && (
                        <>
                          <th className="py-2.5 px-3">Estudiante</th>
                          <th className="py-2.5 px-3">Carrera</th>
                          <th className="py-2.5 px-3">Período</th>
                          <th className="py-2.5 px-3">N° Matrícula</th>
                        </>
                      )}
                      {modalCard === "asistencias" && (
                        <>
                          <th className="py-2.5 px-3">Estudiante</th>
                          <th className="py-2.5 px-3">Fecha</th>
                          <th className="py-2.5 px-3">Estado</th>
                          <th className="py-2.5 px-3">Observación</th>
                        </>
                      )}
                      {modalCard === "carreras" && (
                        <>
                          <th className="py-2.5 px-3">Carrera</th>
                          <th className="py-2.5 px-3 text-right">Estudiantes</th>
                        </>
                      )}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {modalRowsFiltrados.map((r, idx) => (
                      <tr key={String(r.id ?? idx)} className="hover:bg-slate-50">
                        <td className="py-2.5 px-3 font-bold text-slate-400">{idx + 1}</td>
                        {modalCard === "estudiantes" && (
                          <>
                            <td className="py-2.5 px-3 font-bold text-slate-900">
                              {String(r.nombre_completo || "—")}
                            </td>
                            <td className="py-2.5 px-3 font-mono text-slate-600">
                              {String(r.cedula_identidad || "—")}
                            </td>
                            <td className="py-2.5 px-3 font-mono text-slate-600">
                              {String(r.codigo_estudiante || "—")}
                            </td>
                            <td className="py-2.5 px-3 text-slate-700">
                              {String(r.carrera_nombre || r.carrera || "—")}
                            </td>
                          </>
                        )}
                        {modalCard === "matriculaciones" && (
                          <>
                            <td className="py-2.5 px-3 font-bold text-slate-900">
                              {String(r.estudiante_nombre || r.nombre_completo || "—")}
                            </td>
                            <td className="py-2.5 px-3 text-slate-700">
                              {String(r.carrera_nombre || r.carrera || "—")}
                            </td>
                            <td className="py-2.5 px-3 text-slate-600">
                              {String(r.periodo_nombre || r.periodo || "—")}
                            </td>
                            <td className="py-2.5 px-3 font-mono text-slate-600">
                              {String(r.numero_matricula || r.id || "—")}
                            </td>
                          </>
                        )}
                        {modalCard === "asistencias" && (
                          <>
                            <td className="py-2.5 px-3 font-bold text-slate-900">
                              {String(r.estudiante_nombre || r.nombre_completo || "—")}
                            </td>
                            <td className="py-2.5 px-3 font-mono text-slate-600">
                              {String(r.fecha_clase || r.fecha || "—")}
                            </td>
                            <td className="py-2.5 px-3 font-bold text-slate-700">
                              {String(r.estado_asistencia || r.estado || "—")}
                            </td>
                            <td className="py-2.5 px-3 text-slate-500">
                              {String(r.observacion || "—")}
                            </td>
                          </>
                        )}
                        {modalCard === "carreras" && (
                          <>
                            <td className="py-2.5 px-3 font-bold text-slate-900">
                              {String(r.carrera || "—")}
                            </td>
                            <td className="py-2.5 px-3 text-right font-black text-violet-700">
                              {String(r.total ?? 0)}
                            </td>
                          </>
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
