import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  BookOpen,
  Calendar,
  CalendarCheck,
  CalendarDays,
  Clock,
  GraduationCap,
  Layers,
  MapPin,
  Moon,
  Search,
  Sparkles,
  Sun,
  Sunset,
  Users,
} from "lucide-react";

import { fetchMisAsignaturas } from "../../api/client";
import { PageHeader } from "../../components/PageHeader";
import { useAuth } from "../../hooks/AuthProvider";
import { useRealtimeRefresh } from "../../realtime/useRealtimeRefresh";
import type { AsignaturaDocente } from "../../types/api";

const PRIMARY = "#dc661f";

const DIAS_SEMANA = [
  { num: 1, label: "Lunes", corto: "Lun" },
  { num: 2, label: "Martes", corto: "Mar" },
  { num: 3, label: "Miércoles", corto: "Mié" },
  { num: 4, label: "Jueves", corto: "Jue" },
  { num: 5, label: "Viernes", corto: "Vie" },
  { num: 6, label: "Sábado", corto: "Sáb" },
];

function fmtHora(t: string) {
  if (!t) return "";
  const parts = t.split(":");
  const hh = parseInt(parts[0], 10);
  const min = parts[1] || "00";
  const ampm = hh >= 12 ? "PM" : "AM";
  const h12 = hh % 12 === 0 ? 12 : hh % 12;
  return `${h12}:${min} ${ampm}`;
}

interface ClaseItem {
  oferta_id: number;
  asignatura_codigo?: string | null;
  asignatura_nombre: string;
  carrera_nombre: string;
  grupo_nombre?: string | null;
  turno_nombre?: string | null;
  nivel_nombre?: string | null;
  total_estudiantes: number;
  hora_inicio: string;
  hora_fin: string;
  dia_semana: number;
}

export function DashboardDocentePage() {
  const { user } = useAuth();
  const [asignaturas, setAsignaturas] = useState<AsignaturaDocente[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [busqueda, setBusqueda] = useState("");

  // Calcular el día actual (1=Lunes ... 7=Domingo)
  const diaHoyNum = useMemo(() => {
    const jsDay = new Date().getDay();
    return jsDay === 0 ? 7 : jsDay;
  }, []);

  const [diaSeleccionado, setDiaSeleccionado] = useState<number>(diaHoyNum);

  const nombreDiaHoy = useMemo(() => {
    const encontrado = DIAS_SEMANA.find((d) => d.num === diaHoyNum);
    return encontrado ? encontrado.label : "Hoy";
  }, [diaHoyNum]);

  const fechaHoyFormateada = useMemo(() => {
    return new Date().toLocaleDateString("es-BO", {
      weekday: "long",
      day: "numeric",
      month: "long",
      year: "numeric",
    });
  }, []);

  const load = async () => {
    setLoading(true);
    setError("");
    try {
      const data = await fetchMisAsignaturas();
      setAsignaturas(data);
    } catch {
      setError("No se pudieron cargar tus materias asignadas.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  useRealtimeRefresh({
    modules: ["matriculaciones", "estudiantes", "oferta_asignaturas"],
    onRefresh: () => void load(),
  });

  // Todas las clases desglosadas por horario
  const todasLasClases = useMemo<ClaseItem[]>(() => {
    const lista: ClaseItem[] = [];
    for (const asig of asignaturas) {
      for (const h of asig.horarios || []) {
        lista.push({
          oferta_id: asig.oferta_id,
          asignatura_codigo: asig.asignatura_codigo,
          asignatura_nombre: asig.asignatura_nombre,
          carrera_nombre: asig.carrera_nombre,
          grupo_nombre: asig.grupo_nombre,
          turno_nombre: asig.turno_nombre,
          nivel_nombre: asig.nivel_nombre,
          total_estudiantes: asig.total_estudiantes ?? 0,
          hora_inicio: h.hora_inicio,
          hora_fin: h.hora_fin,
          dia_semana: h.dia_semana,
        });
      }
    }
    return lista.sort((a, b) => {
      if (a.dia_semana !== b.dia_semana) return a.dia_semana - b.dia_semana;
      return a.hora_inicio.localeCompare(b.hora_inicio);
    });
  }, [asignaturas]);

  // Clases específicas de hoy
  const clasesHoy = useMemo(() => {
    return todasLasClases.filter((c) => c.dia_semana === diaHoyNum);
  }, [todasLasClases, diaHoyNum]);

  // Clases para el día seleccionado en el selector
  const clasesDelDia = useMemo(() => {
    return todasLasClases.filter((c) => c.dia_semana === diaSeleccionado);
  }, [todasLasClases, diaSeleccionado]);

  // Próxima clase si hoy no tiene
  const proximaClase = useMemo(() => {
    if (clasesHoy.length > 0) return null;
    const despues = todasLasClases.filter((c) => c.dia_semana > diaHoyNum);
    if (despues.length > 0) return despues[0];
    if (todasLasClases.length > 0) return todasLasClases[0];
    return null;
  }, [todasLasClases, clasesHoy, diaHoyNum]);

  // Totales
  const totalEstudiantes = useMemo(() => {
    return asignaturas.reduce((acc, curr) => acc + (curr.total_estudiantes ?? 0), 0);
  }, [asignaturas]);

  const carrerasUnicas = useMemo(() => {
    return Array.from(new Set(asignaturas.map((a) => a.carrera_nombre).filter(Boolean)));
  }, [asignaturas]);

  const asignaturasFiltradas = useMemo(() => {
    if (!busqueda.trim()) return asignaturas;
    const q = busqueda.toLowerCase().trim();
    return asignaturas.filter(
      (a) =>
        a.asignatura_nombre.toLowerCase().includes(q) ||
        (a.asignatura_codigo && a.asignatura_codigo.toLowerCase().includes(q)) ||
        a.carrera_nombre.toLowerCase().includes(q)
    );
  }, [asignaturas, busqueda]);

  const getTurnoIcon = (turno?: string | null) => {
    const t = (turno || "").toLowerCase();
    if (t.includes("mañ") || t.includes("man")) return <Sun className="h-3.5 w-3.5 text-amber-500" />;
    if (t.includes("tard")) return <Sunset className="h-3.5 w-3.5 text-orange-500" />;
    return <Moon className="h-3.5 w-3.5 text-indigo-500" />;
  };

  return (
    <section className="space-y-6">
      <PageHeader
        eyebrow="Portal del Docente"
        title="Vista general académica"
        description="Consulta tus materias asignadas, estudiantes matriculados y el cronograma de clases de hoy."
      />

      {error && (
        <div className="rounded-2xl border border-red-200 bg-red-50 p-4 text-sm font-semibold text-red-700">
          ⚠ {error}
        </div>
      )}

      {/* ── 1. Hero Card: Bienvenida y Día de Hoy ────────────────────── */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900 p-6 text-white shadow-xl">
        <div className="absolute right-0 top-0 -mt-10 -mr-10 h-64 w-64 rounded-full bg-[#dc661f]/10 blur-3xl" />
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-xs font-semibold backdrop-blur-sm">
              <Sparkles className="h-3.5 w-3.5 text-amber-400" />
              <span>Gestión Académica • TECBA</span>
            </div>
            <h2 className="text-2xl font-black tracking-tight text-white sm:text-3xl">
              ¡Bienvenido(a), {user?.nombre_completo || "Docente"}!
            </h2>
            <p className="text-xs text-slate-300 max-w-xl leading-relaxed">
              {carrerasUnicas.length > 0 ? (
                <>
                  Docente asignado a{" "}
                  <span className="font-bold text-orange-300">
                    {carrerasUnicas.join(", ")}
                  </span>
                  . Tienes materias activas y nóminas de alumnos actualizadas.
                </>
              ) : (
                "Aquí podrás revisar todas tus materias asignadas y los estudiantes matriculados."
              )}
            </p>
          </div>

          {/* Tarjeta del día */}
          <div className="flex shrink-0 items-center gap-4 rounded-2xl bg-white/10 p-4 backdrop-blur-md border border-white/10">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#dc661f] text-white shadow-md">
              <Calendar className="h-6 w-6" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-xs font-black uppercase tracking-widest text-orange-300">
                  {nombreDiaHoy}
                </span>
                {clasesHoy.length > 0 ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/20 px-2 py-0.5 text-[10px] font-bold text-emerald-300 border border-emerald-500/30">
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />
                    {clasesHoy.length} clase{clasesHoy.length !== 1 ? "s" : ""} hoy
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 rounded-full bg-slate-500/20 px-2 py-0.5 text-[10px] font-medium text-slate-300 border border-slate-500/30">
                    Sin clases hoy
                  </span>
                )}
              </div>
              <p className="text-xs capitalize text-slate-200 mt-0.5">
                {fechaHoyFormateada}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* ── 2. Estadísticas Clave del Docente ─────────────────────── */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {/* Materias */}
        <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-xs transition hover:shadow-md">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">
              Mis Asignaturas
            </span>
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-orange-100 text-[#dc661f]">
              <BookOpen className="h-5 w-5" />
            </div>
          </div>
          <div className="mt-3">
            <span className="text-3xl font-black text-slate-900">{asignaturas.length}</span>
            <span className="text-xs font-semibold text-slate-400 ml-1.5">materias</span>
          </div>
          <p className="text-[11px] text-slate-500 mt-1">Paralelos a tu cargo</p>
        </div>

        {/* Estudiantes */}
        <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-xs transition hover:shadow-md">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">
              Estudiantes Matriculados
            </span>
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-700">
              <Users className="h-5 w-5" />
            </div>
          </div>
          <div className="mt-3">
            <span className="text-3xl font-black text-slate-900">{totalEstudiantes}</span>
            <span className="text-xs font-semibold text-slate-400 ml-1.5">alumnos</span>
          </div>
          <p className="text-[11px] text-slate-500 mt-1">Inscritos en tus listas</p>
        </div>

        {/* Clases Hoy */}
        <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-xs transition hover:shadow-md">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">
              Clases Hoy ({nombreDiaHoy})
            </span>
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-blue-100 text-blue-700">
              <Clock className="h-5 w-5" />
            </div>
          </div>
          <div className="mt-3">
            <span className="text-3xl font-black text-slate-900">{clasesHoy.length}</span>
            <span className="text-xs font-semibold text-slate-400 ml-1.5">sesiones</span>
          </div>
          <p className="text-[11px] text-slate-500 mt-1">
            {clasesHoy.length > 0 ? "Programadas para el día de hoy" : "Sin clases programadas hoy"}
          </p>
        </div>

        {/* Carreras */}
        <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-xs transition hover:shadow-md">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">
              Carreras Asignadas
            </span>
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-purple-100 text-purple-700">
              <GraduationCap className="h-5 w-5" />
            </div>
          </div>
          <div className="mt-3">
            <span className="text-3xl font-black text-slate-900">{carrerasUnicas.length}</span>
            <span className="text-xs font-semibold text-slate-400 ml-1.5">carrera{carrerasUnicas.length !== 1 ? "s" : ""}</span>
          </div>
          <p className="text-[11px] text-slate-500 mt-1 truncate" title={carrerasUnicas.join(", ")}>
            {carrerasUnicas.join(", ") || "Sin carrera asignada"}
          </p>
        </div>
      </div>

      {/* ── 3. Sección: Cronograma y Clases de Hoy ─────────────────── */}
      <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 pb-4">
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-base font-black text-slate-900">
                Cronograma de Clases Semanales
              </h3>
              <span className="rounded-full bg-orange-100 px-2.5 py-0.5 text-xs font-bold text-[#dc661f]">
                {todasLasClases.length} clase{todasLasClases.length !== 1 ? "s" : ""} en total
              </span>
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              Revisa tus horarios asignados día por día.
            </p>
          </div>

          <Link
            to="/docente/horario"
            className="inline-flex items-center gap-1.5 text-xs font-bold text-[#dc661f] hover:underline"
          >
            <span>Ver horario semanal completo</span>
            <ArrowRight className="h-3 w-3" />
          </Link>
        </div>

        {/* Selector de días */}
        <div className="mt-4 flex flex-wrap items-center gap-2">
          {DIAS_SEMANA.map((dia) => {
            const esHoy = dia.num === diaHoyNum;
            const esSeleccionado = dia.num === diaSeleccionado;
            const cantidad = todasLasClases.filter((c) => c.dia_semana === dia.num).length;
            return (
              <button
                key={dia.num}
                type="button"
                onClick={() => setDiaSeleccionado(dia.num)}
                className={`inline-flex items-center gap-2 rounded-2xl px-4 py-2 text-xs font-bold transition cursor-pointer ${
                  esSeleccionado
                    ? "bg-[#dc661f] text-white shadow-md scale-102"
                    : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                }`}
              >
                <span>{dia.label}</span>
                {esHoy && (
                  <span
                    className={`rounded-full px-1.5 py-0.2 text-[9px] font-black uppercase ${
                      esSeleccionado ? "bg-white text-[#dc661f]" : "bg-orange-500 text-white"
                    }`}
                  >
                    Hoy
                  </span>
                )}
                <span
                  className={`rounded-full px-1.5 py-0.2 text-[10px] ${
                    esSeleccionado ? "bg-white/20 text-white" : "bg-slate-200 text-slate-700"
                  }`}
                >
                  {cantidad}
                </span>
              </button>
            );
          })}
        </div>

        {/* Lista de clases del día seleccionado */}
        <div className="mt-5">
          {loading ? (
            <div className="py-8 text-center text-xs text-slate-400">Cargando horario...</div>
          ) : clasesDelDia.length > 0 ? (
            <div className="grid gap-3.5 md:grid-cols-2">
              {clasesDelDia.map((item, idx) => (
                <div
                  key={`${item.oferta_id}-${idx}`}
                  className="group relative overflow-hidden rounded-2xl border border-orange-200/80 bg-gradient-to-br from-orange-50/40 via-white to-white p-4.5 shadow-2xs transition hover:border-[#dc661f] hover:shadow-md"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-2">
                      <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-orange-500 text-white shadow-2xs font-bold">
                        <Clock className="h-4 w-4" />
                      </div>
                      <div>
                        <span className="font-mono text-sm font-black text-slate-900 block">
                          {fmtHora(item.hora_inicio)} - {fmtHora(item.hora_fin)}
                        </span>
                        <span className="text-[11px] font-semibold text-slate-500 flex items-center gap-1">
                          {getTurnoIcon(item.turno_nombre)}
                          <span>Turno {item.turno_nombre || "Regular"}</span>
                          <span>•</span>
                          <span>{item.grupo_nombre || "Grupo A"}</span>
                        </span>
                      </div>
                    </div>

                    <span className="rounded-full bg-emerald-100 text-emerald-800 px-2.5 py-0.5 text-xs font-bold inline-flex items-center gap-1">
                      <Users className="h-3 w-3" />
                      {item.total_estudiantes} inscritos
                    </span>
                  </div>

                  <div className="mt-3.5 border-t border-slate-100 pt-3">
                    <p className="text-xs font-black uppercase tracking-wider text-[#dc661f]">
                      {item.asignatura_codigo ? `${item.asignatura_codigo} — ` : ""}
                      {item.asignatura_nombre}
                    </p>
                    <p className="text-xs font-medium text-slate-600 mt-0.5">
                      {item.carrera_nombre} • {item.nivel_nombre || "Semestre"}
                    </p>
                  </div>

                  <div className="mt-3 flex justify-end">
                    <Link
                      to="/docente/materias"
                      className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3.5 py-1.5 text-xs font-bold text-white transition hover:bg-[#dc661f] shadow-2xs"
                    >
                      <span>Ver estudiantes</span>
                      <ArrowRight className="h-3 w-3" />
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50/70 p-6 text-center">
              <CalendarCheck className="h-9 w-9 mx-auto text-slate-400 mb-2" />
              <h4 className="text-sm font-bold text-slate-700">
                No tienes clases programadas para el día{" "}
                {DIAS_SEMANA.find((d) => d.num === diaSeleccionado)?.label || "seleccionado"}.
              </h4>
              {diaSeleccionado === diaHoyNum && proximaClase ? (
                <div className="mt-3 inline-flex items-center gap-2 rounded-xl bg-white border border-slate-200 px-4 py-2 text-xs text-slate-700 shadow-2xs">
                  <span className="font-bold text-[#dc661f]">Tu próxima clase:</span>
                  <span>
                    {DIAS_SEMANA.find((d) => d.num === proximaClase.dia_semana)?.label} de{" "}
                    <strong>{fmtHora(proximaClase.hora_inicio)} a {fmtHora(proximaClase.hora_fin)}</strong>
                  </span>
                  <span>•</span>
                  <span className="font-semibold">{proximaClase.asignatura_nombre}</span>
                </div>
              ) : (
                <p className="text-xs text-slate-400 mt-1">
                  Selecciona otro día en la barra superior o revisa tus asignaturas abajo.
                </p>
              )}
            </div>
          )}
        </div>
      </div>

      {/* ── 4. Sección: Mis Asignaturas y Estudiantes ───────────────── */}
      <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 pb-4">
          <div>
            <h3 className="text-base font-black text-slate-900">
              Mis Asignaturas Asignadas y Estudiantes ({asignaturas.length})
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Consulta cuántos estudiantes tienes inscritos por materia y entra directamente a su lista.
            </p>
          </div>

          <div className="relative min-w-[220px]">
            <Search className="absolute left-3 top-2.5 h-3.5 w-3.5 text-slate-400" />
            <input
              type="text"
              placeholder="Buscar materia o código..."
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
              className="w-full rounded-xl border border-slate-200 pl-8 pr-3 py-1.5 text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-orange-200"
            />
          </div>
        </div>

        {loading ? (
          <div className="py-12 text-center text-xs text-slate-400">Cargando asignaturas...</div>
        ) : asignaturasFiltradas.length === 0 ? (
          <div className="py-10 text-center text-xs text-slate-400">
            {busqueda ? "No se encontraron materias con esa búsqueda." : "No tienes asignaturas asignadas aún."}
          </div>
        ) : (
          <div className="mt-5 grid gap-4 md:grid-cols-2">
            {asignaturasFiltradas.map((asig) => (
              <div
                key={asig.oferta_id}
                className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-xs transition hover:border-[#dc661f] hover:shadow-md"
              >
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
                    <span className="rounded-md bg-orange-50 text-[#dc661f] border border-orange-200 font-mono text-xs font-black px-2 py-0.5">
                      {asig.asignatura_codigo || "ASIG"}
                    </span>
                    <span className="rounded-md bg-slate-100 text-slate-700 text-[11px] font-bold px-2 py-0.5">
                      {asig.periodo_nombre}
                    </span>
                  </div>

                  <h4 className="text-sm font-black text-slate-900 leading-snug">
                    {asig.asignatura_nombre}
                  </h4>
                  <p className="text-xs font-semibold text-slate-600 mt-0.5">
                    {asig.carrera_nombre}
                  </p>

                  <div className="mt-3 flex flex-wrap items-center gap-2 text-[11px]">
                    <span className="inline-flex items-center gap-1 rounded-md bg-slate-50 border border-slate-200 px-2 py-0.5 font-medium text-slate-700">
                      <Layers className="h-3 w-3 text-slate-400" />
                      {asig.nivel_nombre || "Semestre"}
                    </span>
                    <span className="inline-flex items-center gap-1 rounded-md bg-slate-50 border border-slate-200 px-2 py-0.5 font-medium text-slate-700">
                      {getTurnoIcon(asig.turno_nombre)}
                      {asig.turno_nombre || "Turno"}
                    </span>
                    <span className="inline-flex items-center gap-1 rounded-md bg-slate-50 border border-slate-200 px-2 py-0.5 font-medium text-slate-700">
                      {asig.grupo_nombre || "Grupo A"}
                    </span>
                  </div>

                  {/* Horario asignado */}
                  {asig.horarios && asig.horarios.length > 0 && (
                    <div className="mt-3 rounded-xl bg-orange-50/50 border border-orange-100 p-2.5 text-xs">
                      <span className="font-bold text-orange-900 block text-[11px] mb-1">
                        Horario de clase:
                      </span>
                      <div className="space-y-0.5">
                        {asig.horarios.map((h, i) => (
                          <div key={i} className="flex items-center gap-2 text-slate-700 font-medium">
                            <span className="font-bold text-slate-900">
                              {DIAS_SEMANA.find((d) => d.num === h.dia_semana)?.label || "Día"}:
                            </span>
                            <span>{fmtHora(h.hora_inicio)} a {fmtHora(h.hora_fin)}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                {/* Footer de la tarjeta con Estudiantes y Botón */}
                <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <span
                      className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold ${
                        (asig.total_estudiantes ?? 0) > 0
                          ? "bg-emerald-100 text-emerald-800 border border-emerald-200"
                          : "bg-slate-100 text-slate-500 border border-slate-200"
                      }`}
                    >
                      <Users className="h-3.5 w-3.5" />
                      <span>{asig.total_estudiantes ?? 0} estudiantes</span>
                    </span>
                  </div>

                  <Link
                    to="/docente/materias"
                    className="inline-flex items-center gap-1.5 rounded-xl px-3.5 py-1.5 text-xs font-bold text-white shadow-2xs hover:brightness-110 transition"
                    style={{ background: PRIMARY }}
                  >
                    <span>Ver nómina</span>
                    <ArrowRight className="h-3 w-3" />
                  </Link>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
