import { useEffect, useMemo, useState } from "react";
import type { MouseEvent as ReactMouseEvent } from "react";
import { useNavigate } from "react-router-dom";
import {
  UserPlus,
  UserCheck,
  Wallet,
  FileText,
  BarChart3,
  TrendingUp,
  CircleDollarSign,
  Gift,
  X,
  Users,
  ChevronRight,
  AlertCircle,
  CheckCircle2,
  Receipt,
  ShieldCheck,
  Clock,
  ArrowUpRight,
} from "lucide-react";
import {
  fetchDashboardCajera,
  type DashboardCajeraEstudiante,
  type DashboardCajeraResumen,
} from "../../api/client";
import { PageHeader } from "../../components/PageHeader";
import { TurnoCajaBanner } from "../../components/cajera/TurnoCajaBanner";
import { StatCard } from "../../components/StatCard";
import { useRealtimeRefresh } from "../../realtime/useRealtimeRefresh";

function fmtMoney(value: number) {
  return value.toLocaleString("es-BO", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

const DONUT_COLORS = ["#059669", "#0ea5e9", "#f59e0b", "#8b5cf6", "#ef4444", "#14b8a6"];

type CondicionKey = "REGULAR" | "BECADO" | "BECADO_INSTITUCIONAL";
type DetalleEstado = "todos" | "deuda" | "sin_deuda";

type DetalleFiltro =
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

function condicionDe(estudiante: DashboardCajeraEstudiante): CondicionKey {
  if (estudiante.condicion === "BECADO_INSTITUCIONAL") return "BECADO_INSTITUCIONAL";
  if (estudiante.condicion === "BECADO") return "BECADO";
  return "REGULAR";
}

function estadoEstudiante(estudiante: DashboardCajeraEstudiante) {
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
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [detalleFiltro, setDetalleFiltro] = useState<DetalleFiltro | null>(null);
  const [detalleEstado, setDetalleEstado] = useState<DetalleEstado>("todos");

  const load = async () => {
    setLoading(true);
    setError("");
    try {
      setData(await fetchDashboardCajera());
    } catch {
      setError("No se pudo cargar el resumen de Caja.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  useRealtimeRefresh({
    modules: ["dashboard", "estudiantes", "matriculaciones"],
    onRefresh: () => void load(),
  });

  const carreras = data?.carreras ?? [];
  const estudiantesDetalle = data?.estudiantes_detalle ?? [];
  const composicion = data?.composicion ?? {
    regulares: 0,
    becados_social: 0,
    becados_institucional: 0,
    total: 0,
  };
  const maxEstudiantes = Math.max(...carreras.map((c) => c.estudiantes_con_plan), 1);
  const totalPagadoPct = data && data.total_plan > 0
    ? Math.min(100, (data.total_pagado / data.total_plan) * 100)
    : 0;

  const totalConPlan = data?.inscritos_con_plan ?? 0;
  const totalBecados = composicion.becados_social + composicion.becados_institucional;

  const composicionItems: Array<{ key: CondicionKey; label: string; value: number; color: string }> = [
    { key: "REGULAR", label: CONDICION_META.REGULAR.label, value: composicion.regulares, color: CONDICION_META.REGULAR.color },
    { key: "BECADO", label: CONDICION_META.BECADO.label, value: composicion.becados_social, color: CONDICION_META.BECADO.color },
    {
      key: "BECADO_INSTITUCIONAL",
      label: CONDICION_META.BECADO_INSTITUCIONAL.label,
      value: composicion.becados_institucional,
      color: CONDICION_META.BECADO_INSTITUCIONAL.color,
    },
  ];

  const totalesPorCondicion = useMemo(() => {
    const resultado: Record<CondicionKey, {
      estudiantes: Set<number>;
      conDeuda: Set<number>;
      totalPlan: number;
      totalBeca: number;
      saldo: number;
    }> = {
      REGULAR: { estudiantes: new Set(), conDeuda: new Set(), totalPlan: 0, totalBeca: 0, saldo: 0 },
      BECADO: { estudiantes: new Set(), conDeuda: new Set(), totalPlan: 0, totalBeca: 0, saldo: 0 },
      BECADO_INSTITUCIONAL: { estudiantes: new Set(), conDeuda: new Set(), totalPlan: 0, totalBeca: 0, saldo: 0 },
    };
    for (const estudiante of estudiantesDetalle) {
      const key = condicionDe(estudiante);
      const item = resultado[key];
      item.estudiantes.add(estudiante.estudiante_id);
      if (estudiante.plan_id && estudiante.saldo > 0.005) {
        item.conDeuda.add(estudiante.estudiante_id);
      }
      item.totalPlan += Number(estudiante.total_plan || 0);
      item.totalBeca += Number(estudiante.total_beca || 0);
      item.saldo += Number(estudiante.saldo || 0);
    }
    return resultado;
  }, [estudiantesDetalle]);

  const composicionSegments = useMemo(() => {
    const total = composicion.total || 0;
    let acumulado = 0;
    return composicionItems.flatMap((item) => {
      const porcentaje = total > 0 ? (item.value / total) * 100 : 0;
      if (porcentaje <= 0) return [];
      const segmento = { ...item, inicio: acumulado, fin: acumulado + porcentaje };
      acumulado += porcentaje;
      return [segmento];
    });
  }, [composicionItems, composicion.total]);

  const composicionDonut = composicionSegments.length > 0
    ? `conic-gradient(${composicionSegments
        .map((segmento) => `${segmento.color} ${segmento.inicio}% ${segmento.fin}%`)
        .join(", ")})`
    : "conic-gradient(#e2e8f0 0% 100%)";

  const carreraSegments = useMemo(() => {
    let acumulado = 0;
    return carreras.flatMap((carrera, index) => {
      const porcentaje = totalConPlan > 0 ? (carrera.estudiantes_con_plan / totalConPlan) * 100 : 0;
      if (porcentaje <= 0) return [];
      const segmento = {
        ...carrera,
        color: DONUT_COLORS[index % DONUT_COLORS.length],
        inicio: acumulado,
        fin: acumulado + porcentaje,
      };
      acumulado += porcentaje;
      return [segmento];
    });
  }, [carreras, totalConPlan]);

  const carrerasDonut = carreraSegments.length > 0
    ? `conic-gradient(${carreraSegments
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

  const abrirDetalle = (filtro: DetalleFiltro, estadoInicial: DetalleEstado = "todos") => {
    setDetalleFiltro(filtro);
    setDetalleEstado(estadoInicial);
  };

  const abrirDetalleCondicion = (item: { key: CondicionKey; label: string }) => {
    abrirDetalle({
      tipo: "condicion",
      valor: item.key,
      titulo: item.label,
      subtitulo: "Inscriptos con esta condición académica.",
    });
  };

  const detalleBase = useMemo(() => {
    if (!detalleFiltro) return [];
    if (detalleFiltro.tipo === "condicion") {
      return estudiantesDetalle.filter((estudiante) => condicionDe(estudiante) === detalleFiltro.valor);
    }
    if (detalleFiltro.tipo === "carrera") {
      return estudiantesDetalle.filter((estudiante) => estudiante.carrera_id === detalleFiltro.valor);
    }
    return estudiantesDetalle;
  }, [detalleFiltro, estudiantesDetalle]);

  const detalleRows = useMemo(() => {
    if (detalleEstado === "deuda") {
      return detalleBase.filter((estudiante) => estudiante.plan_id && estudiante.saldo > 0.005);
    }
    if (detalleEstado === "sin_deuda") {
      return detalleBase.filter(
        (estudiante) => !estudiante.plan_id || estudiante.saldo <= 0.005,
      );
    }
    return detalleBase;
  }, [detalleBase, detalleEstado]);

  const detalleResumen = useMemo(() => {
    const estudiantesUnicos = new Set(detalleRows.map((estudiante) => estudiante.estudiante_id));
    const conDeuda = new Set(
      detalleRows
        .filter((estudiante) => estudiante.plan_id && estudiante.saldo > 0.005)
        .map((estudiante) => estudiante.estudiante_id),
    );
    return {
      estudiantes: estudiantesUnicos.size,
      conDeuda: conDeuda.size,
      totalPlan: detalleRows.reduce((sum, estudiante) => sum + Number(estudiante.total_plan || 0), 0),
      totalBeca: detalleRows.reduce((sum, estudiante) => sum + Number(estudiante.total_beca || 0), 0),
      saldo: detalleRows.reduce((sum, estudiante) => sum + Number(estudiante.saldo || 0), 0),
    };
  }, [detalleRows]);

  const detalleBaseUnicos = new Set(detalleBase.map((estudiante) => estudiante.estudiante_id));
  const detalleBaseConDeuda = new Set(
    detalleBase
      .filter((estudiante) => estudiante.plan_id && estudiante.saldo > 0.005)
      .map((estudiante) => estudiante.estudiante_id),
  );

  return (
    <section>
      <PageHeader
        eyebrow="Módulo de Caja"
        title="Panel de control de Caja"
        description="Estudiantes preinscriptos, inscriptos, becados, planes y saldos por carrera."
      />

      <TurnoCajaBanner className="mb-6" />

      {error && (
        <div
          className="mb-5 rounded-xl px-4 py-3 text-sm font-medium"
          style={{ background: "#fff5f0", color: "#c0440f", border: "1px solid #fcd5bc" }}
        >
          ⚠ {error}
        </div>
      )}

      {/* Indicadores principales */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Preinscriptos"
          value={loading ? "..." : data?.preinscritos ?? 0}
          icon={<UserPlus className="h-5 w-5 text-amber-600" />}
        />
        <StatCard
          label="Inscriptos"
          value={loading ? "..." : data?.inscritos ?? 0}
          icon={<UserCheck className="h-5 w-5 text-emerald-600" />}
        />
        <StatCard
          label="Inscriptos con plan de pago"
          value={loading ? "..." : data?.inscritos_con_plan ?? 0}
          icon={<Wallet className="h-5 w-5 text-sky-600" />}
        />
        <StatCard
          label="Becados activos"
          value={loading ? "..." : data?.becados ?? 0}
          icon={<Gift className="h-5 w-5 text-violet-600" />}
        />
      </div>

      {/* Composición de inscriptos */}
      <article
        className="mt-5 rounded-2xl bg-white p-6"
        style={{ boxShadow: "0 2px 12px rgba(0,0,0,0.06)", border: "1px solid #f1f5f9" }}
      >
        <div className="mb-5 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Users className="h-4 w-4 text-violet-600" />
            <div>
              <h3 className="text-sm font-black uppercase tracking-[0.12em] text-slate-700">
                Composición de inscriptos
              </h3>
              <p className="mt-0.5 text-[10px] text-slate-400">
                Regulares, beca social/gobierno y beca institución TECBA
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <span className="rounded-full bg-violet-50 px-2.5 py-1 text-[10px] font-bold text-violet-700">
              {loading ? "Cargando..." : `${composicion.total} inscripto(s)`}
            </span>
            <span className="rounded-full bg-slate-100 px-2.5 py-1 text-[10px] font-bold text-slate-600">
              {totalBecados} becado(s)
            </span>
          </div>
        </div>

        {loading ? (
          <p className="py-8 text-center text-sm text-slate-400">Cargando composición...</p>
        ) : composicion.total === 0 ? (
          <div className="flex flex-col items-center justify-center py-8 text-center">
            <Users className="h-8 w-8 text-slate-300" />
            <p className="mt-2 text-sm font-semibold text-slate-500">Todavía no hay estudiantes inscriptos.</p>
          </div>
        ) : (
          <div className="grid gap-6 lg:grid-cols-[190px_1fr] lg:items-center">
            <div className="flex flex-col items-center">
              <div
                className="relative h-44 w-44 cursor-pointer rounded-full transition-transform hover:scale-[1.02]"
                style={{ background: composicionDonut }}
                role="button"
                tabIndex={0}
                title="Clic en un sector para ver los estudiantes"
                onClick={(event) => {
                  const indice = segmentoDesdeClick(event, composicionSegments);
                  if (indice !== null) abrirDetalleCondicion(composicionSegments[indice]);
                }}
                onKeyDown={(event) => {
                  if (event.key === "Enter" || event.key === " ") {
                    event.preventDefault();
                    if (composicionSegments[0]) abrirDetalleCondicion(composicionSegments[0]);
                  }
                }}
              >
                <div className="absolute inset-[18px] flex flex-col items-center justify-center rounded-full bg-white">
                  <span className="text-2xl font-black text-slate-800">{composicion.total}</span>
                  <span className="text-[9px] font-bold uppercase tracking-wider text-slate-400">inscriptos</span>
                </div>
              </div>
              <p className="mt-2 text-center text-[10px] text-slate-400">
                Clic en la dona o en una tarjeta para ver el detalle
              </p>
            </div>

            <div className="grid gap-2.5 sm:grid-cols-3">
              {composicionItems.map((item) => {
                const meta = CONDICION_META[item.key];
                const resumen = totalesPorCondicion[item.key];
                return (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => abrirDetalleCondicion(item)}
                    className="group rounded-xl border border-slate-200 bg-slate-50/60 p-3 text-left transition-colors hover:border-violet-200 hover:bg-violet-50/40"
                  >
                    <div className="flex items-center gap-2">
                      <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: meta.color }} />
                      <span className="text-[10px] font-black uppercase tracking-wide text-slate-600">
                        {item.label}
                      </span>
                    </div>
                    <p className="mt-2 text-2xl font-black text-slate-800">{item.value}</p>
                    <p className="text-[10px] font-semibold text-slate-500">estudiante(s)</p>
                    <div className="mt-2 space-y-0.5 text-[10px] text-slate-500">
                      <p>Total plan: <b className="text-slate-700">Bs {fmtMoney(resumen.totalPlan)}</b></p>
                      <p>Saldo: <b className="text-orange-600">Bs {fmtMoney(resumen.saldo)}</b></p>
                    </div>
                    <div className="mt-2 flex items-center justify-between border-t border-slate-200/70 pt-2">
                      <span className={`font-bold ${resumen.conDeuda.size > 0 ? "text-red-600" : "text-emerald-600"}`}>
                        {resumen.conDeuda.size} con deuda
                      </span>
                      <ChevronRight className="h-3.5 w-3.5 text-slate-400 transition-transform group-hover:translate-x-0.5" />
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </article>

      <div className="mt-5 grid gap-5 xl:grid-cols-[minmax(0,1.7fr)_minmax(300px,1fr)]">
        {/* Gráfico por carrera */}
        <article
          className="rounded-2xl bg-white p-6"
          style={{ boxShadow: "0 2px 12px rgba(0,0,0,0.06)", border: "1px solid #f1f5f9" }}
        >
          <div className="mb-5 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <BarChart3 className="h-4 w-4 text-emerald-600" />
              <h3 className="text-sm font-black uppercase tracking-[0.12em] text-slate-700">
                Inscriptos con plan de pago por carrera
              </h3>
            </div>
            <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-[10px] font-bold text-emerald-700">
              {loading ? "Cargando..." : `${totalConPlan} estudiante(s)`}
            </span>
          </div>

          {loading ? (
            <p className="py-8 text-center text-sm text-slate-400">Cargando indicadores...</p>
          ) : carreras.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-10 text-center">
              <BarChart3 className="h-8 w-8 text-slate-300" />
              <p className="mt-2 text-sm font-semibold text-slate-500">
                Todavía no hay estudiantes inscriptos con plan de pago.
              </p>
              <p className="mt-1 text-xs text-slate-400">
                Los planes registrados en Caja aparecerán aquí agrupados por carrera.
              </p>
            </div>
          ) : (
            <div className="flex flex-col items-center gap-6 md:flex-row md:items-center">
              <div
                className="relative h-40 w-40 shrink-0 cursor-pointer rounded-full transition-transform hover:scale-[1.02]"
                style={{ background: carrerasDonut }}
                role="button"
                tabIndex={0}
                title="Clic en un sector para ver los estudiantes de esa carrera"
                onClick={(event) => {
                  const indice = segmentoDesdeClick(event, carreraSegments);
                  if (indice === null) return;
                  const carrera = carreraSegments[indice];
                  abrirDetalle({
                    tipo: "carrera",
                    valor: carrera.carrera_id,
                    titulo: carrera.carrera_nombre,
                    subtitulo: "Inscriptos con plan en esta carrera.",
                  });
                }}
                onKeyDown={(event) => {
                  if ((event.key === "Enter" || event.key === " ") && carreraSegments[0]) {
                    event.preventDefault();
                    const carrera = carreraSegments[0];
                    abrirDetalle({
                      tipo: "carrera",
                      valor: carrera.carrera_id,
                      titulo: carrera.carrera_nombre,
                      subtitulo: "Inscriptos con plan en esta carrera.",
                    });
                  }
                }}
              >
                <div className="absolute inset-[18px] flex flex-col items-center justify-center rounded-full bg-white">
                  <span className="text-2xl font-black text-slate-800">{totalConPlan}</span>
                  <span className="text-[9px] font-bold uppercase tracking-wider text-slate-400">con plan</span>
                </div>
              </div>

              <div className="w-full min-w-0 flex-1 space-y-4">
                {carreras.map((carrera, index) => {
                  const color = DONUT_COLORS[index % DONUT_COLORS.length];
                  const pct = Math.max(6, (carrera.estudiantes_con_plan / maxEstudiantes) * 100);
                  return (
                    <button
                      key={`${carrera.carrera_id}-${carrera.carrera_nombre}`}
                      type="button"
                      onClick={() =>
                        abrirDetalle({
                          tipo: "carrera",
                          valor: carrera.carrera_id,
                          titulo: carrera.carrera_nombre,
                          subtitulo: "Inscriptos con plan en esta carrera.",
                        })
                      }
                      className="group w-full text-left"
                    >
                      <div className="mb-1.5 flex flex-wrap items-baseline justify-between gap-2">
                        <span className="text-sm font-bold text-slate-700 group-hover:text-emerald-700">
                          {carrera.carrera_nombre}
                        </span>
                        <span className="flex items-center gap-1 text-xs font-black" style={{ color }}>
                          {carrera.estudiantes_con_plan} estudiante(s)
                          <ChevronRight className="h-3 w-3 opacity-0 transition-opacity group-hover:opacity-100" />
                        </span>
                      </div>
                      <div className="h-2.5 overflow-hidden rounded-full bg-slate-100">
                        <div
                          className="h-full rounded-full transition-all duration-500"
                          style={{ width: `${pct}%`, backgroundColor: color }}
                        />
                      </div>
                      <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[10px] text-slate-500">
                        <span>{carrera.planes} plan(es) registrado(s)</span>
                        <span>Total plan: Bs {fmtMoney(carrera.total_plan)}</span>
                        <span className="font-semibold text-orange-600">Saldo: Bs {fmtMoney(carrera.saldo)}</span>
                      </div>
                    </button>
                  );
                })}
                <p className="pt-1 text-[10px] text-slate-400">
                  Clic en la dona o en una carrera para ver los estudiantes.
                </p>
              </div>
            </div>
          )}
        </article>

        {/* Resumen de planes */}
        <article
          className="rounded-2xl bg-white p-6"
          style={{ boxShadow: "0 2px 12px rgba(0,0,0,0.06)", border: "1px solid #f1f5f9" }}
        >
          <div className="mb-4 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <FileText className="h-4 w-4 text-sky-600" />
              <h3 className="text-sm font-black uppercase tracking-[0.12em] text-slate-700">
                Resumen de planes
              </h3>
            </div>
            <span className="rounded-full bg-sky-50 px-2.5 py-0.5 text-[10px] font-bold text-sky-700">
              Caja activa
            </span>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div className="rounded-xl border border-slate-100 bg-slate-50 p-3">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Planes</span>
              <p className="mt-1 text-xl font-black text-slate-800">{loading ? "..." : data?.planes ?? 0}</p>
            </div>
            <div className="rounded-xl border border-slate-100 bg-slate-50 p-3">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Carreras con plan</span>
              <p className="mt-1 text-xl font-black text-slate-800">{loading ? "..." : carreras.length}</p>
            </div>
            <div className="rounded-xl border border-sky-100 bg-sky-50/60 p-3">
              <span className="text-[10px] font-bold uppercase tracking-wider text-sky-600">Monto de planes</span>
              <p className="mt-1 text-sm font-black text-sky-800">Bs {fmtMoney(data?.total_plan ?? 0)}</p>
            </div>
            <div className="rounded-xl border border-emerald-100 bg-emerald-50/60 p-3">
              <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-600">Pagado</span>
              <p className="mt-1 text-sm font-black text-emerald-800">Bs {fmtMoney(data?.total_pagado ?? 0)}</p>
            </div>
          </div>

          <div className="mt-4 rounded-xl border border-orange-100 bg-orange-50/70 p-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <CircleDollarSign className="h-4 w-4 text-orange-600" />
                <span className="text-[10px] font-bold uppercase tracking-wider text-orange-600">Saldo por cobrar</span>
              </div>
              <span className="text-base font-black text-orange-700">Bs {fmtMoney(data?.saldo ?? 0)}</span>
            </div>
            <div className="mt-2 h-2 overflow-hidden rounded-full bg-orange-100">
              <div
                className="h-full rounded-full bg-emerald-500 transition-all duration-500"
                style={{ width: `${totalPagadoPct}%` }}
              />
            </div>
            <p className="mt-1 text-[10px] text-orange-700/80">
              {totalPagadoPct.toFixed(0)}% del total de planes ya está pagado.
            </p>
            <button
              type="button"
              onClick={() =>
                abrirDetalle(
                  {
                    tipo: "global",
                    valor: null,
                    titulo: "Todos los inscriptos",
                    subtitulo: "Estudiantes con y sin deuda registrada.",
                  },
                  "deuda",
                )
              }
              className="mt-2 inline-flex items-center gap-1 text-[10px] font-bold text-orange-700 underline decoration-orange-300 underline-offset-2 hover:text-orange-800"
            >
              Ver estudiantes con deuda <ChevronRight className="h-3 w-3" />
            </button>
          </div>

          <div className="mt-4 flex items-start gap-2 rounded-xl border border-slate-100 bg-slate-50 px-3 py-2.5 text-[10px] leading-relaxed text-slate-500">
            <TrendingUp className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />
            <p>
              El gráfico de carreras considera estudiantes con estado <b>INSCRITO</b> que tienen un plan de pago registrado.
              La composición superior incluye todos los inscriptos.
            </p>
          </div>
        </article>
      </div>

      {/* Sección: Auditoría de Cobros por Cajero / Usuario */}
      <article
        className="mt-5 rounded-2xl bg-white p-6"
        style={{ boxShadow: "0 2px 12px rgba(0,0,0,0.06)", border: "1px solid #f1f5f9" }}
      >
        <div className="mb-4 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="flex items-center gap-2">
              <Receipt className="h-5 w-5 text-emerald-600" />
              <h3 className="text-sm font-black uppercase tracking-[0.12em] text-slate-800">
                Auditoría y Registro de Cobros por Usuario
              </h3>
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              Control de recaudación: visualiza los pagos registrados por <b>Admin Cajera</b> y por el <b>Operador de Cajas</b>.
            </p>
          </div>
          <span className="inline-flex items-center gap-1.5 self-start sm:self-auto rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-700">
            <ShieldCheck className="h-4 w-4 text-emerald-600" />
            Control de Auditoría Activo
          </span>
        </div>

        {/* Tarjetas comparativas por Cajero */}
        <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
          {(data?.cajeros_resumen || []).map((cajero) => {
            const esCajasOperativo = cajero.rol_codigo === "CAJAS";
            const esAdminCaja = cajero.rol_codigo === "ADMIN_CAJERA";
            return (
              <div
                key={cajero.usuario_id}
                className={`rounded-2xl border p-4 transition-all ${
                  esCajasOperativo
                    ? "border-sky-200 bg-gradient-to-br from-sky-50/70 to-white"
                    : esAdminCaja
                    ? "border-emerald-200 bg-gradient-to-br from-emerald-50/70 to-white"
                    : "border-slate-200 bg-white"
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span
                      className={`inline-flex rounded-md px-2 py-0.5 text-[10px] font-black uppercase tracking-wider ${
                        esCajasOperativo
                          ? "bg-sky-100 text-sky-800 border border-sky-200"
                          : esAdminCaja
                          ? "bg-emerald-100 text-emerald-800 border border-emerald-200"
                          : "bg-slate-100 text-slate-700"
                      }`}
                    >
                      {cajero.rol_nombre || "Cajero"}
                    </span>
                    <h4 className="mt-1.5 text-sm font-bold text-slate-900">{cajero.nombre_cajero}</h4>
                    <p className="text-[11px] text-slate-500 font-mono">@{cajero.usuario_login}</p>
                  </div>
                  <div
                    className={`rounded-xl p-2 ${
                      esCajasOperativo ? "bg-sky-100 text-sky-700" : "bg-emerald-100 text-emerald-700"
                    }`}
                  >
                    <Wallet className="h-5 w-5" />
                  </div>
                </div>

                <div className="mt-4 grid grid-cols-2 gap-2 border-t border-slate-100 pt-3">
                  <div>
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Total Cobros</span>
                    <p className="text-lg font-black text-slate-800">{cajero.total_cobros} op.</p>
                  </div>
                  <div>
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Recaudado</span>
                    <p className="text-lg font-black text-emerald-700">Bs {fmtMoney(cajero.total_recaudado)}</p>
                  </div>
                </div>

                {cajero.ultimo_cobro && (
                  <p className="mt-2.5 flex items-center gap-1 text-[10px] text-slate-500">
                    <Clock className="h-3 w-3 text-slate-400" />
                    Último cobro: <span className="font-semibold text-slate-700">{cajero.ultimo_cobro}</span>
                  </p>
                )}
              </div>
            );
          })}
        </div>

        {/* Tabla de los últimos cobros con detalle del responsable */}
        <div className="mt-5">
          <div className="mb-2.5 flex items-center justify-between">
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-700">
              Últimos Cobros Registrados en el Sistema
            </h4>
            <span className="text-[11px] text-slate-400">Mostrando las operaciones más recientes</span>
          </div>

          <div className="overflow-x-auto rounded-xl border border-slate-200/90 shadow-sm">
            <table className="min-w-full divide-y divide-slate-200 text-left text-xs">
              <thead className="bg-slate-50 text-[10px] font-bold uppercase tracking-wider text-slate-600">
                <tr>
                  <th className="px-3 py-2.5">Fecha y Hora</th>
                  <th className="px-3 py-2.5">Nº Comprobante / Recibo</th>
                  <th className="px-3 py-2.5">Estudiante</th>
                  <th className="px-3 py-2.5">Concepto</th>
                  <th className="px-3 py-2.5 text-right">Monto</th>
                  <th className="px-3 py-2.5">Método</th>
                  <th className="px-3 py-2.5">Registrado Por</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white">
                {(data?.ultimos_cobros || []).length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-3 py-6 text-center text-xs text-slate-400">
                      No se han registrado cobros todavía.
                    </td>
                  </tr>
                ) : (
                  (data?.ultimos_cobros || []).map((cobro) => {
                    const esCajas = cobro.rol_codigo === "CAJAS";
                    const esAdmin = cobro.rol_codigo === "ADMIN_CAJERA";
                    return (
                      <tr key={cobro.id} className="hover:bg-slate-50/80 transition-colors">
                        <td className="whitespace-nowrap px-3 py-2.5 text-slate-600">
                          <span className="font-semibold text-slate-800">{cobro.fecha}</span>
                          <span className="block text-[10px] text-slate-400">{cobro.hora}</span>
                        </td>
                        <td className="whitespace-nowrap px-3 py-2.5 font-mono text-[11px] text-slate-700">
                          {cobro.numero_recibo}
                        </td>
                        <td className="px-3 py-2.5">
                          <span className="font-bold text-slate-900">{cobro.estudiante_nombre}</span>
                          <span className="block text-[10px] text-slate-400">CI: {cobro.estudiante_ci}</span>
                        </td>
                        <td className="px-3 py-2.5 text-slate-700">
                          <span className="font-medium">{cobro.descripcion}</span>
                          <span className="block text-[10px] font-bold text-slate-400 uppercase">
                            {cobro.concepto}
                          </span>
                        </td>
                        <td className="whitespace-nowrap px-3 py-2.5 text-right font-mono font-bold text-emerald-700">
                          Bs {fmtMoney(cobro.monto)}
                        </td>
                        <td className="whitespace-nowrap px-3 py-2.5 text-slate-600">
                          <span className="inline-flex rounded-md bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-700">
                            {cobro.metodo_pago}
                          </span>
                        </td>
                        <td className="whitespace-nowrap px-3 py-2.5">
                          <div className="flex items-center gap-1.5">
                            <span
                              className={`h-2 w-2 rounded-full ${
                                esCajas ? "bg-sky-500" : esAdmin ? "bg-emerald-500" : "bg-slate-400"
                              }`}
                            />
                            <span className="font-bold text-slate-800">{cobro.registrado_por}</span>
                          </div>
                          <span
                            className={`inline-block mt-0.5 text-[9px] font-semibold uppercase tracking-wider ${
                              esCajas
                                ? "text-sky-700"
                                : esAdmin
                                ? "text-emerald-700"
                                : "text-slate-500"
                            }`}
                          >
                            {cobro.rol_nombre}
                          </span>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      </article>

      {/* Detalle clickeable de estudiantes */}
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
              <button
                type="button"
                onClick={() => setDetalleFiltro(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                aria-label="Cerrar detalle"
              >
                <X size={18} />
              </button>
            </div>

            <div className="space-y-4 p-5">
              <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                  <p className="text-[9px] font-bold uppercase tracking-wider text-slate-400">Estudiantes</p>
                  <p className="mt-1 text-lg font-black text-slate-800">{detalleResumen.estudiantes}</p>
                </div>
                <div className="rounded-xl border border-red-100 bg-red-50 p-3">
                  <p className="text-[9px] font-bold uppercase tracking-wider text-red-500">Con deuda</p>
                  <p className="mt-1 text-lg font-black text-red-700">{detalleResumen.conDeuda}</p>
                </div>
                <div className="rounded-xl border border-violet-100 bg-violet-50 p-3">
                  <p className="text-[9px] font-bold uppercase tracking-wider text-violet-500">Total plan</p>
                  <p className="mt-1 text-sm font-black text-violet-800">Bs {fmtMoney(detalleResumen.totalPlan)}</p>
                </div>
                <div className="rounded-xl border border-orange-100 bg-orange-50 p-3">
                  <p className="text-[9px] font-bold uppercase tracking-wider text-orange-500">Saldo pendiente</p>
                  <p className="mt-1 text-sm font-black text-orange-700">Bs {fmtMoney(detalleResumen.saldo)}</p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {([
                  ["todos", "Todos", detalleBaseUnicos.size],
                  ["deuda", "Con deuda", detalleBaseConDeuda.size],
                  ["sin_deuda", "Sin deuda", Math.max(0, detalleBaseUnicos.size - detalleBaseConDeuda.size)],
                ] as Array<[DetalleEstado, string, number]>).map(([key, label, count]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setDetalleEstado(key)}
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
                  {detalleRows.length} registro(s) · {detalleResumen.estudiantes} estudiante(s)
                </span>
              </div>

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
                        <th className="px-3 py-2.5">Condición</th>
                        <th className="px-3 py-2.5 text-right">Total plan</th>
                        <th className="px-3 py-2.5 text-right">Beca</th>
                        <th className="px-3 py-2.5 text-right">Pagado</th>
                        <th className="px-3 py-2.5 text-right">Saldo</th>
                        <th className="px-3 py-2.5 text-center">Estado</th>
                        <th className="px-3 py-2.5 text-center">Acción</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {detalleRows.map((estudiante) => {
                        const condicion = CONDICION_META[condicionDe(estudiante)];
                        const estado = estadoEstudiante(estudiante);
                        return (
                          <tr key={`${estudiante.estudiante_id}-${estudiante.plan_id ?? "sin-plan"}`} className="hover:bg-slate-50/70">
                            <td className="px-3 py-2.5">
                              <p className="font-bold text-slate-800">{estudiante.nombre_completo}</p>
                              <p className="text-[10px] text-slate-400">
                                CI: {estudiante.cedula_identidad || "S/CI"} · Cód: {estudiante.codigo_estudiante || "S/C"}
                              </p>
                            </td>
                            <td className="px-3 py-2.5 text-slate-600">{estudiante.carrera_nombre}</td>
                            <td className="px-3 py-2.5">
                              <span className={`inline-flex rounded-full border px-2 py-0.5 text-[9px] font-bold ${condicion.badge}`}>
                                {condicion.short}
                              </span>
                            </td>
                            <td className="px-3 py-2.5 text-right font-mono font-bold text-slate-700">
                              {estudiante.plan_id ? `Bs ${fmtMoney(estudiante.total_plan)}` : "Sin plan"}
                            </td>
                            <td className="px-3 py-2.5 text-right font-mono font-bold text-violet-700">
                              {estudiante.total_beca > 0 ? `Bs ${fmtMoney(estudiante.total_beca)}` : "—"}
                            </td>
                            <td className="px-3 py-2.5 text-right font-mono font-bold text-emerald-700">
                              {estudiante.plan_id ? `Bs ${fmtMoney(estudiante.total_pagado)}` : "—"}
                            </td>
                            <td className="px-3 py-2.5 text-right font-mono font-black text-orange-700">
                              {estudiante.plan_id ? `Bs ${fmtMoney(estudiante.saldo)}` : "—"}
                            </td>
                            <td className="px-3 py-2.5 text-center">
                              <span className={`inline-flex rounded-full border px-2 py-0.5 text-[9px] font-bold ${estado.className}`}>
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
                  Un estudiante se considera <b>con deuda</b> cuando tiene un plan registrado y su saldo pendiente es mayor a cero.
                  Los estudiantes sin plan aparecen como <b>Sin plan</b>.
                </p>
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
