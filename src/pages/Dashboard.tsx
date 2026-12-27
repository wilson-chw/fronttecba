import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Award,
  Calendar,
  CheckSquare,
  ChevronDown,
  CreditCard,
  GraduationCap,
  Search,
  Snowflake,
  Square,
  Trash2,
  UserCheck,
  UserMinus,
  Users,
  X,
} from "lucide-react";
import { api, fetchReporteRiesgoAsistencia, limpiarTodasMatriculaciones, type RiesgoAsistenciaCarrera } from "../api/client";
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { PageHeader } from "../components/PageHeader";

interface PeriodoOption {
  id: number;
  nombre: string;
  codigo: string;
  activo: boolean;
  actual: boolean;
}

interface EstudianteResumen {
  estudiante_id: number;
  nombre_completo: string;
  cedula_identidad: string;
  codigo_estudiante: string;
  estado_codigo: string;
  estado_nombre: string;
  carrera_nombre: string;
  tiene_plan: boolean;
  es_becado: boolean;
  licencia_id?: number | null;
  licencia_fecha_inicio?: string | null;
  licencia_fecha_fin?: string | null;
  licencia_retorno?: string | null;
  licencia_motivo?: string | null;
  licencia_estado?: string | null;
  es_licencia_vigente?: boolean;
}

interface AcademicoResumenResponse {
  periodos_disponibles: PeriodoOption[];
  periodos_seleccionados: number[];
  total_inscritos: number;
  regulares: number;
  con_plan_pagos: number;
  becados: number;
  abandonos: number;
  congelados: number;
  egresados?: number;
  licencias?: number;
  licencias_vigentes?: number;
  licencias_programadas?: number;
  licencias_sin_fechas?: number;
  carreras_resumen?: { carrera_nombre: string; cantidad: number }[];
  carreras_detalle?: { carrera_nombre: string; grupo_nombre: string; turno_nombre: string; cantidad: number }[];
  estudiantes: EstudianteResumen[];
}

const DONUT_COLORS = ["#0d9488", "#0284c7", "#7c3aed", "#d97706", "#e11d48", "#059669", "#4f46e5"];

function fmtFechaCorta(value?: string | null) {
  if (!value) return "—";
  const [y, m, d] = value.slice(0, 10).split("-");
  return y && m && d ? `${d}/${m}` : value;
}

type CardKey =
  | "total_inscritos"
  | "regulares"
  | "con_plan_pagos"
  | "becados"
  | "abandonos"
  | "congelados"
  | "egresados"
  | "licencias";

export function DashboardPage() {
  const [data, setData] = useState<AcademicoResumenResponse | null>(null);
  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const [initialized, setInitialized] = useState(false);
  const [loading, setLoading] = useState(true);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  const [modalCard, setModalCard] = useState<{ key: CardKey; title: string } | null>(null);
  const [modalSearch, setModalSearch] = useState("");
  const [modalLimpiar, setModalLimpiar] = useState(false);
  const [asistenciaHoy, setAsistenciaHoy] = useState<RiesgoAsistenciaCarrera[]>([]);

  useEffect(() => {
    const d = new Date();
    const hoy = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    fetchReporteRiesgoAsistencia({ fecha_inicio: hoy, fecha_fin: hoy })
      .then((res) => setAsistenciaHoy(res.por_carrera || []))
      .catch(() => setAsistenciaHoy([]));
  }, []);
  const [limpiando, setLimpiando] = useState(false);
  const [limpiezaMsg, setLimpiezaMsg] = useState<string | null>(null);

  const loadResumen = useCallback(async (ids?: number[]) => {
    setLoading(true);
    try {
      const params: Record<string, string> = {};
      if (ids && ids.length > 0) {
        params.periodos = ids.join(",");
      }
      const res = await api.get<AcademicoResumenResponse>("/dashboard/academico-resumen", { params });
      setData(res.data);
      if (!initialized) {
        setSelectedIds(res.data.periodos_seleccionados || []);
        setInitialized(true);
      }
    } finally {
      setLoading(false);
    }
  }, [initialized]);

  useEffect(() => {
    void loadResumen();
  }, [loadResumen]);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setDropdownOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const togglePeriodo = (id: number) => {
    const next = selectedIds.includes(id)
      ? selectedIds.filter((x) => x !== id)
      : [...selectedIds, id];
    setSelectedIds(next);
    if (next.length > 0) {
      void loadResumen(next);
    }
  };

  const selectAllPeriodos = () => {
    const allIds = (data?.periodos_disponibles || []).map((p) => p.id);
    setSelectedIds(allIds);
    if (allIds.length > 0) {
      void loadResumen(allIds);
    }
  };

  const clearPeriodos = () => {
    setSelectedIds([]);
  };

  const periodosLabel = useMemo(() => {
    const total = data?.periodos_disponibles.length ?? 0;
    if (selectedIds.length === 0) return "Ningún período seleccionado";
    if (total > 0 && selectedIds.length === total) return `Todos los períodos (${total})`;
    if (selectedIds.length === 1) {
      const found = data?.periodos_disponibles.find((p) => p.id === selectedIds[0]);
      return found ? found.nombre : "1 período";
    }
    return `${selectedIds.length} períodos seleccionados`;
  }, [data, selectedIds]);

  const cards: {
    key: CardKey;
    title: string;
    value: number;
    subtitle: string;
    icon: typeof Users;
    accent: string;
    bg: string;
  }[] = [
      {
        key: "total_inscritos",
        title: "Total Inscriptos",
        value: selectedIds.length === 0 ? 0 : (data?.total_inscritos ?? 0),
        subtitle: "Estudiantes activos en los períodos",
        icon: Users,
        accent: "text-emerald-700",
        bg: "border-emerald-200 bg-emerald-50/60",
      },
      {
        key: "regulares",
        title: "Estudiantes Regulares",
        value: selectedIds.length === 0 ? 0 : (data?.regulares ?? 0),
        subtitle: "Inscriptos sin beca activa",
        icon: UserCheck,
        accent: "text-sky-700",
        bg: "border-sky-200 bg-sky-50/60",
      },
      {
        key: "con_plan_pagos",
        title: "Con Plan de Pagos",
        value: selectedIds.length === 0 ? 0 : (data?.con_plan_pagos ?? 0),
        subtitle: "Tienen plan generado en caja",
        icon: CreditCard,
        accent: "text-teal-700",
        bg: "border-teal-200 bg-teal-50/60",
      },
      {
        key: "becados",
        title: "Becados",
        value: selectedIds.length === 0 ? 0 : (data?.becados ?? 0),
        subtitle: "Cuentan con beca activa",
        icon: Award,
        accent: "text-violet-700",
        bg: "border-violet-200 bg-violet-50/60",
      },
      {
        key: "abandonos",
        title: "Abandonos",
        value: selectedIds.length === 0 ? 0 : (data?.abandonos ?? 0),
        subtitle: "Estudiantes en estado abandono",
        icon: UserMinus,
        accent: "text-red-700",
        bg: "border-red-200 bg-red-50/60",
      },
      {
        key: "congelados",
        title: "Congelados",
        value: selectedIds.length === 0 ? 0 : (data?.congelados ?? 0),
        subtitle: "Matrícula congelada",
        icon: Snowflake,
        accent: "text-amber-700",
        bg: "border-amber-200 bg-amber-50/60",
      },
      {
        key: "egresados",
        title: "Egresados",
        value: selectedIds.length === 0 ? 0 : (data?.egresados ?? 0),
        subtitle: "Finalizaron sus estudios",
        icon: GraduationCap,
        accent: "text-teal-700",
        bg: "border-teal-200 bg-teal-50/60",
      },
      {
        key: "licencias",
        title: "Licencias Temporales",
        value: selectedIds.length === 0 ? 0 : (data?.licencias ?? 0),
        subtitle: "Permisos temporales con retorno",
        icon: Calendar,
        accent: "text-violet-700",
        bg: "border-violet-200 bg-violet-50/60",
      },
    ];

  const modalStudents = useMemo(() => {
    if (!modalCard || !data || selectedIds.length === 0) return [];
    const base = data.estudiantes.filter((e) => {
      switch (modalCard.key) {
        case "total_inscritos":
          return e.estado_codigo === "INSCRITO";
        case "regulares":
          return e.estado_codigo === "INSCRITO" && !e.es_becado;
        case "con_plan_pagos":
          return e.tiene_plan;
        case "becados":
          return e.es_becado;
        case "abandonos":
          return e.estado_codigo === "ABANDONO";
        case "congelados":
          return e.estado_codigo === "CONGELADO";
        case "egresados":
          return e.estado_codigo === "EGRESADO";
        case "licencias":
          return e.estado_codigo === "LICENCIA";
      }
    });
    const q = modalSearch.trim().toLowerCase();
    if (!q) return base;
    return base.filter(
      (e) =>
        e.nombre_completo.toLowerCase().includes(q) ||
        e.cedula_identidad.toLowerCase().includes(q) ||
        e.codigo_estudiante.toLowerCase().includes(q) ||
        e.carrera_nombre.toLowerCase().includes(q),
    );
  }, [modalCard, data, selectedIds, modalSearch]);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Panel Académico"
        title="Dashboard Académico"
        description="Selecciona uno o varios períodos académicos para ver el reporte de población estudiantil."
        action={
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setLimpiezaMsg(null);
                setModalLimpiar(true);
              }}
              className="inline-flex items-center gap-1.5 rounded-xl border border-red-200 bg-white px-3.5 py-2.5 text-xs font-bold text-red-700 shadow-sm hover:bg-red-50"
            >
              <Trash2 className="h-4 w-4" />
              Limpiar matrículas
            </button>
            <div className="relative" ref={dropdownRef}>
              <button
                type="button"
                onClick={() => setDropdownOpen((v) => !v)}
                className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-bold text-slate-700 shadow-sm hover:border-teal-400"
              >
                <Calendar className="h-4 w-4 text-teal-600" />
                <span>{periodosLabel}</span>
                <ChevronDown className="h-4 w-4 text-slate-400" />
              </button>

              {dropdownOpen && (
                <div className="absolute right-0 z-30 mt-2 w-80 rounded-2xl border border-slate-200 bg-white p-3 shadow-xl">
                  <div className="mb-2 flex items-center justify-between border-b border-slate-100 pb-2 text-xs">
                    <button
                      type="button"
                      onClick={selectAllPeriodos}
                      className="font-bold text-teal-700 hover:underline"
                    >
                      Seleccionar todos
                    </button>
                    <button
                      type="button"
                      onClick={clearPeriodos}
                      className="font-semibold text-slate-500 hover:text-slate-800"
                    >
                      Limpiar
                    </button>
                  </div>

                  <div className="max-h-64 space-y-1 overflow-y-auto">
                    {(data?.periodos_disponibles || []).map((p) => {
                      const checked = selectedIds.includes(p.id);
                      return (
                        <button
                          key={p.id}
                          type="button"
                          onClick={() => togglePeriodo(p.id)}
                          className="flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left text-xs hover:bg-slate-50"
                        >
                          {checked ? (
                            <CheckSquare className="h-4 w-4 shrink-0 text-teal-600" />
                          ) : (
                            <Square className="h-4 w-4 shrink-0 text-slate-300" />
                          )}
                          <div className="min-w-0 flex-1">
                            <p className="truncate font-semibold text-slate-800">{p.nombre}</p>
                            <p className="text-[10px] text-slate-400">{p.codigo}</p>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          </div>
        }
      />

      {loading && !data ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-400">
          Cargando reporte académico...
        </div>
      ) : (
        <>
          <div className="grid gap-3 grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 2xl:grid-cols-8">
            {cards.map((card) => {
              const Icon = card.icon;
              return (
                <button
                  key={card.key}
                  type="button"
                  onClick={() => {
                    setModalSearch("");
                    setModalCard({ key: card.key, title: card.title });
                  }}
                  className={`group flex flex-col justify-between rounded-2xl border p-3.5 text-left shadow-sm transition hover:shadow-md ${card.bg}`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate text-[10px] font-bold uppercase tracking-wider text-slate-500">
                        {card.title}
                      </p>
                      <p className={`mt-1 text-2xl font-black ${card.accent}`}>{card.value}</p>
                    </div>
                    <span className={`rounded-lg bg-white p-2 shadow-sm ${card.accent}`}>
                      <Icon className="h-4 w-4" />
                    </span>
                  </div>
                  <p className="mt-2 truncate text-[10px] font-medium text-slate-500 group-hover:text-slate-700">
                    Clic para ver lista
                  </p>
                </button>
              );
            })}
          </div>

          <div className="grid gap-5 lg:grid-cols-12">
            {/* Dona de Carreras */}
            <div className="lg:col-span-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <h3 className="text-xs font-black uppercase tracking-wider text-slate-700">
                Distribución por Carrera
              </h3>
              <p className="text-[11px] text-slate-400 mb-4">
                Carreras con mayor cantidad de estudiantes en los períodos seleccionados
              </p>
              {(() => {
                const list = selectedIds.length === 0 ? [] : (data?.carreras_resumen || []);
                const total = list.reduce((s, c) => s + c.cantidad, 0);
                if (total === 0) {
                  return <p className="py-10 text-center text-xs text-slate-400">Sin datos para mostrar.</p>;
                }
                const r = 56;
                const circ = 2 * Math.PI * r;
                let offset = 0;
                return (
                  <div className="flex flex-col sm:flex-row items-center gap-5">
                    <svg width="144" height="144" viewBox="0 0 144 144" className="shrink-0">
                      {list.map((c, idx) => {
                        const pct = c.cantidad / total;
                        const dash = pct * circ;
                        const seg = (
                          <circle
                            key={c.carrera_nombre}
                            cx="72"
                            cy="72"
                            r={r}
                            fill="transparent"
                            stroke={DONUT_COLORS[idx % DONUT_COLORS.length]}
                            strokeWidth="22"
                            strokeDasharray={`${dash} ${circ - dash}`}
                            strokeDashoffset={-offset}
                            transform="rotate(-90 72 72)"
                          />
                        );
                        offset += dash;
                        return seg;
                      })}
                      <text x="72" y="69" textAnchor="middle" className="fill-slate-800 text-lg font-black">
                        {total}
                      </text>
                      <text x="72" y="84" textAnchor="middle" className="fill-slate-400 text-[9px] font-bold uppercase">
                        Alumnos
                      </text>
                    </svg>
                    <div className="w-full space-y-2">
                      {list.map((c, idx) => (
                        <div key={c.carrera_nombre} className="flex items-center justify-between text-xs">
                          <div className="flex items-center gap-2 min-w-0">
                            <span
                              className="h-2.5 w-2.5 shrink-0 rounded-full"
                              style={{ backgroundColor: DONUT_COLORS[idx % DONUT_COLORS.length] }}
                            />
                            <span className="truncate font-semibold text-slate-700">{c.carrera_nombre}</span>
                          </div>
                          <span className="ml-2 shrink-0 font-mono font-bold text-slate-800">
                            {c.cantidad} ({Math.round((c.cantidad / total) * 100)}%)
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })()}
            </div>

            {/* Tabla Carrera / Cantidad / Grupo / Turno */}
            <div className="lg:col-span-7 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <h3 className="text-xs font-black uppercase tracking-wider text-slate-700">
                Detalle por Carrera, Grupo y Turno
              </h3>
              <p className="text-[11px] text-slate-400 mb-3">
                Cantidad de estudiantes distribuidos por paralelo y turno
              </p>
              <div className="max-h-72 overflow-y-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-slate-200 bg-slate-50 text-[10px] font-bold uppercase text-slate-500">
                    <tr>
                      <th className="px-3 py-2">Carrera</th>
                      <th className="px-3 py-2 text-center">Cantidad</th>
                      <th className="px-3 py-2 text-center">Grupo</th>
                      <th className="px-3 py-2 text-center">Turno</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {selectedIds.length === 0 || !(data?.carreras_detalle || []).length ? (
                      <tr>
                        <td colSpan={4} className="px-3 py-8 text-center text-slate-400">
                          Sin registros para los períodos seleccionados.
                        </td>
                      </tr>
                    ) : (
                      (data?.carreras_detalle || []).map((row, idx) => (
                        <tr key={`${row.carrera_nombre}-${row.grupo_nombre}-${row.turno_nombre}-${idx}`} className="hover:bg-slate-50/70">
                          <td className="px-3 py-2 font-semibold text-slate-800">{row.carrera_nombre}</td>
                          <td className="px-3 py-2 text-center font-mono font-bold text-teal-700">{row.cantidad}</td>
                          <td className="px-3 py-2 text-center">
                            <span className="inline-flex rounded-full bg-slate-100 px-2 py-0.5 font-bold text-slate-700">
                              {row.grupo_nombre}
                            </span>
                          </td>
                          <td className="px-3 py-2 text-center text-slate-600">{row.turno_nombre}</td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </>
      )}

      {/* Asistencia de Hoy por Carrera */}
      <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="mb-3 flex items-center justify-between">
          <div>
            <h3 className="text-sm font-black uppercase tracking-wider text-slate-800">
              Asistencia de Hoy por Carrera
            </h3>
            <p className="text-xs text-slate-500">
              Porcentaje de asistencia, presentes y faltas registradas en la fecha actual.
            </p>
          </div>
        </div>
        {asistenciaHoy.length === 0 ? (
          <p className="py-6 text-center text-xs text-slate-400">
            Aún no hay asistencias registradas el día de hoy.
          </p>
        ) : (
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={asistenciaHoy} margin={{ top: 10, right: 20, left: 0, bottom: 10 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="carrera_nombre" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Bar dataKey="porcentaje_asistencia" name="% Asistencia" fill="#0d9488" radius={[6, 6, 0, 0]} />
                <Bar dataKey="presentes" name="Asistieron" fill="#16a34a" radius={[6, 6, 0, 0]} />
                <Bar dataKey="faltas" name="Faltaron" fill="#e11d48" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>

      {modalCard && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">
          <div className="flex max-h-[85vh] w-full max-w-4xl flex-col rounded-3xl bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
              <div>
                <h3 className="text-lg font-black text-slate-800">{modalCard.title}</h3>
                <p className="text-xs text-slate-500">
                  {modalStudents.length} estudiante(s) encontrado(s)
                </p>
              </div>
              <button
                type="button"
                onClick={() => setModalCard(null)}
                className="rounded-xl p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="border-b border-slate-100 px-6 py-3">
              <div className="relative">
                <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                <input
                  type="text"
                  value={modalSearch}
                  onChange={(e) => setModalSearch(e.target.value)}
                  placeholder="Buscar por nombre, CI, código o carrera..."
                  className="w-full rounded-xl border border-slate-200 pl-9 pr-3 py-2 text-sm outline-none focus:border-teal-500"
                />
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-6">
              {modalStudents.length === 0 ? (
                <p className="py-8 text-center text-sm text-slate-400">
                  No hay estudiantes en esta categoría para los períodos seleccionados.
                </p>
              ) : (
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-bold uppercase text-slate-500">
                    <tr>
                      <th className="px-3 py-2.5">Estudiante</th>
                      <th className="px-3 py-2.5">CI</th>
                      <th className="px-3 py-2.5">Código</th>
                      <th className="px-3 py-2.5">Carrera</th>
                      <th className="px-3 py-2.5 text-center">Estado</th>
                      <th className="px-3 py-2.5 text-center">Licencia / Retorno</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {modalStudents.map((e) => (
                      <tr key={e.estudiante_id} className="hover:bg-slate-50/70">
                        <td className="px-3 py-2.5 font-semibold text-slate-800">
                          {e.nombre_completo}
                        </td>
                        <td className="px-3 py-2.5 font-mono text-xs text-slate-600">
                          {e.cedula_identidad || "—"}
                        </td>
                        <td className="px-3 py-2.5 font-mono text-xs text-slate-600">
                          {e.codigo_estudiante || "—"}
                        </td>
                        <td className="px-3 py-2.5 text-xs text-slate-600">{e.carrera_nombre}</td>
                        <td className="px-3 py-2.5 text-center">
                          <span className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-bold ${
                            e.estado_codigo === "LICENCIA"
                              ? "bg-violet-50 text-violet-700 border border-violet-200"
                              : "bg-slate-100 text-slate-700"
                          }`}>
                            {e.estado_codigo === "LICENCIA" ? "Licencia temporal" : e.estado_nombre}
                          </span>
                        </td>
                        <td className="px-3 py-2.5 text-center text-[10px] leading-tight text-violet-700 font-semibold">
                          {e.estado_codigo === "LICENCIA" ? (
                            e.licencia_estado === "SIN_FECHAS" || !e.licencia_fecha_inicio ? (
                              <span className="text-slate-400">Sin fechas registradas</span>
                            ) : (
                              <>
                                {e.licencia_estado === "PROGRAMADA" && (
                                  <div className="text-[8px] font-black uppercase text-violet-500">Programada</div>
                                )}
                                <div>{fmtFechaCorta(e.licencia_fecha_inicio)} al {fmtFechaCorta(e.licencia_fecha_fin)}</div>
                                <div className="font-black">Retorna {fmtFechaCorta(e.licencia_retorno)}</div>
                              </>
                            )
                          ) : (
                            <span className="text-slate-300">—</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        </div>
      )}
      {modalLimpiar && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-3xl bg-white p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-black text-slate-800">Limpiar base operativa</h3>
              <button
                type="button"
                onClick={() => setModalLimpiar(false)}
                className="rounded-xl p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <p className="text-xs text-slate-600 leading-relaxed">
              Se eliminarán matrículas, inscripciones, asistencias y sesiones, calificaciones y desglose de notas,
              notas finales importadas, planes de pago, pagos, turnos y cierres de caja, deudas históricas, becas,
              licencias, abandonos, plazos docentes y auditoría.{" "}
              <strong>Se conservarán</strong> fichas de estudiantes, horarios y ofertas, períodos, malla curricular,
              usuarios, roles, docentes, catálogos y tarifarios.
            </p>
            {limpiezaMsg && (
              <div className="rounded-xl border border-teal-200 bg-teal-50 px-3 py-2 text-xs font-semibold text-teal-800">
                {limpiezaMsg}
              </div>
            )}
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setModalLimpiar(false)}
                className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-bold text-slate-600 hover:bg-slate-50"
              >
                Cerrar
              </button>
              <button
                type="button"
                disabled={limpiando}
                onClick={async () => {
                  setLimpiando(true);
                  setLimpiezaMsg(null);
                  try {
                    const res = await limpiarTodasMatriculaciones();
                    setLimpiezaMsg(res?.mensaje || "Limpieza completada correctamente.");
                    await loadResumen(selectedIds);
                  } catch {
                    setLimpiezaMsg("No se pudo completar la limpieza.");
                  } finally {
                    setLimpiando(false);
                  }
                }}
                className="rounded-xl bg-red-600 px-4 py-2 text-xs font-bold text-white hover:bg-red-700 disabled:opacity-50"
              >
                {limpiando ? "Limpiando..." : "Confirmar limpieza"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
