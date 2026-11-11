import { useEffect, useMemo, useState } from "react";
import {
  Users,
  UserCheck,
  UserPlus,
  GraduationCap,
  Gift,
  Search,
  X,
  TrendingUp,
  School,
} from "lucide-react";
import { fetchDashboardMKTResumen } from "../../api/client";
import type { DashboardMKTSeguimientoItem, DashboardMKTResumen } from "../../types/api";
import { PageHeader } from "../../components/PageHeader";

const CAREER_COLORS = ["#dc661f", "#0ea5e9", "#10b981", "#8b5cf6", "#f59e0b", "#ec4899", "#14b8a6", "#64748b"];

function iniciales(nombre: string) {
  return nombre
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((parte) => parte[0]?.toUpperCase() ?? "")
    .join("");
}

function estadoMeta(estudiante: DashboardMKTSeguimientoItem) {
  if (estudiante.estado_codigo === "INSCRITO") {
    return { label: "Inscripto", className: "border-emerald-200 bg-emerald-50 text-emerald-700" };
  }
  if (estudiante.estado_codigo === "PREINSCRITO") {
    return { label: "Preinscripto", className: "border-amber-200 bg-amber-50 text-amber-700" };
  }
  return {
    label: estudiante.estado_nombre ?? "Sin estado",
    className: "border-slate-200 bg-slate-50 text-slate-600",
  };
}

function condicionMeta(condicion: string) {
  if (condicion === "BECADO_INSTITUCIONAL") {
    return { label: "Beca institución", className: "border-emerald-200 bg-emerald-50 text-emerald-700" };
  }
  if (condicion === "BECADO") {
    return { label: "Beca social/gobierno", className: "border-violet-200 bg-violet-50 text-violet-700" };
  }
  return { label: "Regular", className: "border-slate-200 bg-slate-50 text-slate-600" };
}

export function DashboardMKTPage() {
  const [data, setData] = useState<DashboardMKTResumen | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [filtroEstado, setFiltroEstado] = useState<"todos" | "INSCRITO" | "PREINSCRITO">("todos");
  const [filtroCarrera, setFiltroCarrera] = useState<number | null>(null);
  const [busqueda, setBusqueda] = useState("");

  useEffect(() => {
    setLoading(true);
    fetchDashboardMKTResumen()
      .then((resumen) => {
        setData(resumen);
        setError("");
      })
      .catch(() => setError("No se pudo cargar el panel de Marketing."))
      .finally(() => setLoading(false));
  }, []);

  const estudiantes = data?.estudiantes ?? [];
  const carreras = data?.preinscritos_por_carrera ?? [];
  const maxCarrera = Math.max(...carreras.map((carrera) => carrera.total), 1);
  const totalRegistrados = data?.total_preinscritos ?? 0;
  const conversion = totalRegistrados > 0 ? ((data?.total_inscritos ?? 0) / totalRegistrados) * 100 : 0;

  const carreraSeleccionada = carreras.find(
    (carrera) => (carrera.carrera_id ?? -1) === filtroCarrera,
  )?.label ?? null;

  const filtrados = useMemo(() => {
    const term = busqueda.trim().toLowerCase();
    return estudiantes.filter((estudiante) => {
      if (filtroEstado !== "todos" && estudiante.estado_codigo !== filtroEstado) return false;
      if (filtroCarrera !== null) {
        if (filtroCarrera === -1) {
          if (estudiante.carrera_preinscripcion_id !== null) return false;
        } else if (estudiante.carrera_preinscripcion_id !== filtroCarrera) {
          return false;
        }
      }
      if (term) {
        const texto = `${estudiante.nombre_completo} ${estudiante.cedula_identidad ?? ""} ${estudiante.codigo_estudiante ?? ""}`.toLowerCase();
        if (!texto.includes(term)) return false;
      }
      return true;
    });
  }, [estudiantes, filtroEstado, filtroCarrera, busqueda]);

  const stats = [
    {
      label: "Preinscritos registrados",
      value: data?.total_preinscritos ?? 0,
      detail: "Estudiantes captados por Marketing",
      icon: UserPlus,
      color: "#dc661f",
      bg: "#fff7ed",
      border: "#fed7aa",
    },
    {
      label: "Ya inscriptos",
      value: data?.total_inscritos ?? 0,
      detail: `${conversion.toFixed(0)}% de conversión`,
      icon: UserCheck,
      color: "#059669",
      bg: "#ecfdf5",
      border: "#a7f3d0",
    },
    {
      label: "Siguen preinscritos",
      value: data?.total_pendientes ?? 0,
      detail: "Pendientes de matrícula",
      icon: Users,
      color: "#d97706",
      bg: "#fffbeb",
      border: "#fde68a",
    },
    {
      label: "Estudiantes regulares",
      value: data?.total_regulares ?? 0,
      detail: `${data?.total_becados ?? 0} becado(s)`,
      icon: Gift,
      color: "#7c3aed",
      bg: "#f5f3ff",
      border: "#ddd6fe",
    },
  ];

  return (
    <div className="space-y-5 pb-10">
      <PageHeader
        eyebrow="Módulo de Marketing"
        title="Panel de control de Marketing"
        description="Seguimiento de estudiantes preinscriptos, conversión a inscriptos y carrera de interés."
      />

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700">
          {error}
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {stats.map(({ label, value, detail, icon: Icon, color, bg, border }) => (
          <div key={label} className="rounded-2xl bg-white p-5 shadow-sm" style={{ border: `1px solid ${border}` }}>
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-[10px] font-black uppercase tracking-[0.12em] text-slate-400">{label}</p>
                <p className="mt-1 text-3xl font-black leading-none text-slate-900">
                  {loading ? "..." : value.toLocaleString("es-BO")}
                </p>
                <p className="mt-1 text-[10px] font-semibold text-slate-500">{loading ? "Cargando..." : detail}</p>
              </div>
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl" style={{ background: bg }}>
                <Icon size={20} color={color} />
              </div>
            </div>
          </div>
        ))}
      </div>

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
        <article className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="mb-4 flex flex-wrap items-start justify-between gap-2">
            <div>
              <h2 className="flex items-center gap-2 text-sm font-black text-slate-800">
                <School size={16} className="text-[#dc661f]" />
                Preinscritos por carrera
              </h2>
              <p className="mt-0.5 text-[10px] text-slate-400">
                Carrera de interés registrada por Marketing. Hacé clic para filtrar el detalle.
              </p>
            </div>
            <span className="rounded-full bg-orange-50 px-2.5 py-1 text-[10px] font-bold text-[#c2410c]">
              {totalRegistrados} registro(s)
            </span>
          </div>

          {loading ? (
            <p className="py-10 text-center text-sm text-slate-400">Cargando carreras...</p>
          ) : carreras.length === 0 ? (
            <div className="py-10 text-center">
              <GraduationCap className="mx-auto h-8 w-8 text-slate-300" />
              <p className="mt-2 text-sm font-semibold text-slate-500">Todavía no hay preinscritos registrados.</p>
            </div>
          ) : (
            <div className="space-y-3">
              {carreras.map((carrera, index) => {
                const color = CAREER_COLORS[index % CAREER_COLORS.length];
                const porcentaje = totalRegistrados > 0 ? (carrera.total / totalRegistrados) * 100 : 0;
                const claveCarrera = carrera.carrera_id ?? -1;
                const activa = filtroCarrera === claveCarrera;
                return (
                  <button
                    key={`${carrera.carrera_id ?? "sin"}-${index}`}
                    type="button"
                    onClick={() => setFiltroCarrera((actual) => (actual === claveCarrera ? null : claveCarrera))}
                    className={`w-full rounded-xl px-2 py-1.5 text-left transition-colors ${
                      activa ? "bg-orange-50 ring-1 ring-orange-200" : "hover:bg-slate-50"
                    }`}
                  >
                    <div className="mb-1 flex items-center justify-between gap-2">
                      <span className="truncate text-xs font-bold text-slate-700">{carrera.label}</span>
                      <span className="shrink-0 text-xs font-black" style={{ color }}>
                        {carrera.total} · {porcentaje.toFixed(0)}%
                      </span>
                    </div>
                    <div className="h-2.5 overflow-hidden rounded-full bg-slate-100">
                      <div
                        className="h-full rounded-full transition-all duration-500"
                        style={{
                          width: `${Math.max(4, (carrera.total / maxCarrera) * 100)}%`,
                          backgroundColor: color,
                        }}
                      />
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </article>

        <article className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="flex items-center gap-2 text-sm font-black text-slate-800">
            <TrendingUp size={16} className="text-emerald-600" />
            Conversión de preinscritos
          </h2>
          <p className="mt-0.5 text-[10px] text-slate-400">
            Cuántos estudiantes llegaron a matricularse y cuántos siguen pendientes.
          </p>

          <div className="mt-5 flex items-center justify-center">
            <div
              className="relative h-40 w-40 rounded-full"
              style={{
                background: `conic-gradient(#059669 0% ${conversion}%, #f59e0b ${conversion}% 100%)`,
              }}
            >
              <div className="absolute inset-[17px] flex flex-col items-center justify-center rounded-full bg-white">
                <span className="text-2xl font-black text-slate-800">{conversion.toFixed(0)}%</span>
                <span className="text-[9px] font-bold uppercase tracking-wider text-slate-400">inscriptos</span>
              </div>
            </div>
          </div>

          <div className="mt-4 grid grid-cols-2 gap-2.5">
            <div className="rounded-xl border border-emerald-100 bg-emerald-50 p-3">
              <p className="text-[9px] font-bold uppercase tracking-wider text-emerald-600">Inscriptos</p>
              <p className="mt-1 text-xl font-black text-emerald-800">{data?.total_inscritos ?? 0}</p>
            </div>
            <div className="rounded-xl border border-amber-100 bg-amber-50 p-3">
              <p className="text-[9px] font-bold uppercase tracking-wider text-amber-600">Pendientes</p>
              <p className="mt-1 text-xl font-black text-amber-800">{data?.total_pendientes ?? 0}</p>
            </div>
          </div>
          <p className="mt-3 rounded-lg border border-slate-100 bg-slate-50 px-3 py-2 text-[10px] leading-relaxed text-slate-500">
            Se considera preinscrito a todo estudiante registrado por Marketing. La conversión se calcula con los que
            actualmente tienen estado <b>INSCRITO</b>.
          </p>
        </article>
      </div>

      <article className="rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="border-b border-slate-100 px-5 py-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="flex items-center gap-2 text-sm font-black text-slate-800">
                <Users size={16} className="text-sky-600" />
                Seguimiento de estudiantes
              </h2>
              <p className="mt-0.5 text-[10px] text-slate-400">
                Carrera de interés, estado actual y carrera en la que se inscribió cada estudiante.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {(["todos", "INSCRITO", "PREINSCRITO"] as const).map((estado) => {
                const label = estado === "todos" ? "Todos" : estado === "INSCRITO" ? "Inscriptos" : "Preinscritos";
                const count = estado === "todos"
                  ? estudiantes.length
                  : estudiantes.filter((estudiante) => estudiante.estado_codigo === estado).length;
                return (
                  <button
                    key={estado}
                    type="button"
                    onClick={() => setFiltroEstado(estado)}
                    className={`rounded-full border px-2.5 py-1 text-[10px] font-bold transition-colors ${
                      filtroEstado === estado
                        ? "border-slate-800 bg-slate-800 text-white"
                        : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                    }`}
                  >
                    {label} ({count})
                  </button>
                );
              })}
            </div>
          </div>

          <div className="mt-3 flex flex-wrap items-center gap-2">
            <div className="relative min-w-[220px] flex-1 sm:max-w-xs">
              <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                value={busqueda}
                onChange={(event) => setBusqueda(event.target.value)}
                placeholder="Buscar por nombre, CI o código..."
                className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-xs font-medium text-slate-700 placeholder-slate-400 focus:border-emerald-400 focus:bg-white focus:outline-none"
              />
            </div>
            {filtroCarrera !== null && carreraSeleccionada && (
              <button
                type="button"
                onClick={() => setFiltroCarrera(null)}
                className="inline-flex items-center gap-1 rounded-full border border-orange-200 bg-orange-50 px-2.5 py-1 text-[10px] font-bold text-orange-700"
              >
                Carrera: {carreraSeleccionada}
                <X size={11} />
              </button>
            )}
            {(filtroCarrera !== null || filtroEstado !== "todos" || busqueda) && (
              <button
                type="button"
                onClick={() => {
                  setFiltroCarrera(null);
                  setFiltroEstado("todos");
                  setBusqueda("");
                }}
                className="text-[10px] font-bold text-slate-400 underline hover:text-slate-600"
              >
                Limpiar filtros
              </button>
            )}
            <span className="ml-auto text-[10px] font-semibold text-slate-400">
              {filtrados.length} estudiante(s)
            </span>
          </div>
        </div>

        {loading ? (
          <p className="px-5 py-12 text-center text-sm text-slate-400">Cargando seguimiento...</p>
        ) : filtrados.length === 0 ? (
          <div className="px-5 py-12 text-center">
            <Users className="mx-auto h-8 w-8 text-slate-300" />
            <p className="mt-2 text-sm font-semibold text-slate-500">No hay estudiantes con esos filtros.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[900px] text-left text-xs">
              <thead className="border-b border-slate-100 bg-slate-50/80 text-[9px] font-black uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-5 py-3">Estudiante</th>
                  <th className="px-3 py-3">Carrera de interés</th>
                  <th className="px-3 py-3">Estado</th>
                  <th className="px-3 py-3">Carrera en que se inscribió</th>
                  <th className="px-3 py-3">Condición</th>
                  <th className="px-5 py-3 text-right">Fecha de registro</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-slate-700">
                {filtrados.map((estudiante) => {
                  const estado = estadoMeta(estudiante);
                  const condicion = condicionMeta(estudiante.condicion_beca);
                  return (
                    <tr key={estudiante.estudiante_id} className="hover:bg-slate-50/60">
                      <td className="px-5 py-3">
                        <div className="flex items-center gap-3">
                          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-slate-100 text-[10px] font-black text-slate-600">
                            {iniciales(estudiante.nombre_completo)}
                          </div>
                          <div className="min-w-0">
                            <p className="truncate font-bold text-slate-800">{estudiante.nombre_completo}</p>
                            <p className="text-[10px] text-slate-400">
                              CI: {estudiante.cedula_identidad || "S/CI"}
                              {estudiante.codigo_estudiante ? ` · Cód: ${estudiante.codigo_estudiante}` : ""}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="px-3 py-3">
                        <span className="inline-flex rounded-lg border border-sky-100 bg-sky-50 px-2 py-1 text-[10px] font-bold text-sky-700">
                          {estudiante.carrera_preinscripcion || "Sin carrera"}
                        </span>
                      </td>
                      <td className="px-3 py-3">
                        <span className={`inline-flex rounded-full border px-2 py-0.5 text-[9px] font-bold ${estado.className}`}>
                          {estado.label}
                        </span>
                      </td>
                      <td className="px-3 py-3">
                        {estudiante.estado_codigo === "INSCRITO" ? (
                          <span className="font-semibold text-emerald-700">
                            {estudiante.carrera_inscripcion || "Sin carrera registrada"}
                          </span>
                        ) : (
                          <span className="text-[10px] text-slate-400">Aún no matriculado</span>
                        )}
                      </td>
                      <td className="px-3 py-3">
                        <span className={`inline-flex rounded-full border px-2 py-0.5 text-[9px] font-bold ${condicion.className}`}>
                          {condicion.label}
                        </span>
                      </td>
                      <td className="px-5 py-3 text-right font-mono text-[10px] text-slate-500">
                        {estudiante.fecha_inscripcion ?? "—"}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </article>
    </div>
  );
}
