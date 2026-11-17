import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  Calendar,
  CalendarRange,
  CheckCircle2,
  GraduationCap,
  Layers,
  Trash2,
  UserPlus,
  UsersRound,
  WalletCards,
  X,
} from "lucide-react";
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";

import "../assets/css/statcard.css";
import { fetchDashboardResumen, limpiarTodasMatriculaciones } from "../api/client";
import { PageHeader } from "../components/PageHeader";
import { StatCard } from "../components/StatCard";
import {
  EstudiantesCarreraChart,
  EvolucionMatriculasChart,
  ModalidadDonutChart,
  TopMateriasChart,
} from "../components/charts/DashboardCharts";
import { useRealtimeRefresh } from "../realtime/useRealtimeRefresh";
import type { DashboardResumen } from "../types/api";
import { formatFecha } from "../utils/format";

function fmt(value: number) {
  return value.toLocaleString("es-BO");
}

function iniciales(nombre: string) {
  return nombre
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => word[0])
    .join("")
    .toUpperCase();
}

/** Extrae un texto seguro de un error de axios; `detail` puede ser string, lista u objeto. */
function mensajeError(err: unknown, fallback: string): string {
  const detail = (err as { response?: { data?: { detail?: unknown } } })?.response?.data?.detail;
  if (typeof detail === "string") return detail;
  if (Array.isArray(detail)) {
    const partes = detail
      .map((item) =>
        item && typeof item === "object" && "msg" in item
          ? String((item as { msg: unknown }).msg)
          : String(item)
      )
      .filter(Boolean);
    return partes.length > 0 ? partes.join(" ") : fallback;
  }
  if (detail && typeof detail === "object" && "msg" in detail) {
    return String((detail as { msg: unknown }).msg);
  }
  return fallback;
}

export function DashboardPage() {
  const navigate = useNavigate();

  const [data, setData] = useState<DashboardResumen | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // Estado del modal de limpieza
  const [modalLimpiar, setModalLimpiar] = useState(false);
  const [limpiando, setLimpiando] = useState(false);
  const [resultadoLimpieza, setResultadoLimpieza] = useState<{
    mensaje: string;
    eliminados: {
      inscripciones: number;
      matriculaciones: number;
      detalle_asistencia: number;
      estudiante_carreras: number;
    };
    estudiantes_actualizados: number;
  } | null>(null);
  const [errorLimpieza, setErrorLimpieza] = useState("");

  const load = async () => {
    try {
      setError("");
      const res = await fetchDashboardResumen();
      setData(res);
    } catch {
      setError("No se pudo cargar el resumen. Verificá la conexión con el servidor.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  useRealtimeRefresh({
    modules: ["dashboard", "carreras", "asignaturas", "estudiantes", "matriculaciones", "asistencias", "mallas"],
    onRefresh: () => void load(),
  });

  const handleLimpiarMatriculaciones = async () => {
    setLimpiando(true);
    setErrorLimpieza("");
    try {
      const res = await limpiarTodasMatriculaciones();
      setResultadoLimpieza({
        mensaje: res?.mensaje ?? "Se eliminaron los registros de matrículas e inscripciones.",
        eliminados: {
          inscripciones: res?.eliminados?.inscripciones ?? 0,
          matriculaciones: res?.eliminados?.matriculaciones ?? 0,
          detalle_asistencia: res?.eliminados?.detalle_asistencia ?? 0,
          estudiante_carreras: res?.eliminados?.estudiante_carreras ?? 0,
        },
        estudiantes_actualizados: res?.estudiantes_actualizados ?? 0,
      });
      void load(); // Recargar métricas del dashboard
    } catch (err) {
      setErrorLimpieza(
        mensajeError(err, "No se pudo ejecutar la limpieza. Intenta de nuevo.")
      );
    } finally {
      setLimpiando(false);
    }
  };

  const cerrarModal = () => {
    setModalLimpiar(false);
    setResultadoLimpieza(null);
    setErrorLimpieza("");
  };

  const totalCarreras = data?.total_carreras ?? 0;
  const carrerasActivas = data?.total_carreras_activas ?? 0;
  const totalEstudiantes = data?.total_estudiantes ?? 0;
  const estudiantesActivos = data?.total_estudiantes_activos ?? totalEstudiantes;
  const totalMatriculas = data?.total_matriculas ?? 0;
  const totalInscripciones = data?.total_inscripciones ?? data?.total_matriculaciones ?? 0;
  const totalEstudiantesInscriptos = data?.total_estudiantes_inscriptos ?? 0;
  const materiasMalla = data?.total_asignaturas_malla ?? data?.malla_vigente?.total_asignaturas ?? 0;

  const carreras = data?.matriculaciones_por_carrera ?? [];
  const maxEstudiantesCarrera = Math.max(...carreras.map((c) => c.total_estudiantes), 1);
  const periodo = data?.periodo_actual;
  const malla = data?.malla_vigente;

  const rangoPeriodo = periodo?.fecha_inicio
    ? `${formatFecha(periodo.fecha_inicio)} — ${
        periodo.fecha_fin ? formatFecha(periodo.fecha_fin) : "presente"
      }`
    : "Fechas no definidas";

  return (
    <section className="space-y-3 pb-6">
      <PageHeader
        eyebrow="Principal / Dashboard"
        title="Dashboard académico"
        description="Resumen general de la gestión académica de la institución"
        action={
          <div className="flex flex-wrap items-center justify-end gap-2">
            {periodo && (
              <span className="app-badge app-badge-success">
                <Calendar size={12} />
                {periodo.nombre}
              </span>
            )}
            <button
              type="button"
              className="app-btn app-btn-primary"
              onClick={() => navigate("/admin/matriculaciones")}
            >
              <UserPlus size={14} />
              Nueva matrícula
            </button>
            <button
              type="button"
              className="app-btn app-btn-secondary"
              onClick={() => navigate("/admin/academico")}
            >
              <Layers size={14} />
              Malla curricular
            </button>
            <button
              id="btn-limpiar-matriculaciones"
              type="button"
              onClick={() => setModalLimpiar(true)}
              className="inline-flex h-[34px] items-center gap-1.5 rounded-[7px] border border-red-200 bg-white px-3 text-[12.5px] font-semibold text-red-700 transition-colors hover:border-red-300 hover:bg-red-50"
            >
              <Trash2 size={13} />
              Limpiar matrículas
            </button>
          </div>
        }
      />

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-[12px] text-red-700">
          {error}
        </div>
      )}

      {/* ── 1. Cuatro tarjetas de indicadores ── */}
      <div className="adm-kpi-grid adm-kpi-grid--compact">
        <StatCard
          label="Estudiantes activos"
          value={estudiantesActivos}
          trend={{ value: data?.tendencias?.estudiantes ?? 5.2 }}
          sublabel="Estudiantes registrados"
          icon={<UsersRound />}
          className="stat-estudiantes"
        />
        <StatCard
          label="Matrículas vigentes"
          value={totalMatriculas}
          trend={{ value: data?.tendencias?.matriculas ?? 0.0 }}
          sublabel="Matrículas registradas"
          icon={<Calendar />}
          className="stat-matriculaciones"
        />
        <StatCard
          label="Inscripciones a materias"
          value={totalInscripciones}
          trend={{ value: data?.tendencias?.inscripciones ?? 15.0 }}
          sublabel="Inscripciones activas"
          icon={<BookOpen />}
          className="stat-asignaturas"
        />
        <StatCard
          label="Carreras activas"
          value={carrerasActivas}
          trend={{ value: data?.tendencias?.carreras ?? 0.0 }}
          sublabel="Carreras habilitadas"
          icon={<GraduationCap />}
          className="stat-carreras"
        />
      </div>

      <div className="adm-main-grid">
        <section className="app-card overflow-hidden">
          <div className="app-card-head">
            <div>
              <h2 className="app-card-title">Matrículas por carrera</h2>
              <p className="app-card-sub">Estudiantes y materias registradas en el período actual</p>
            </div>
            <span className="app-badge app-badge-brand">{fmt(totalMatriculas)} matrículas</span>
          </div>

          {loading ? (
            <div className="px-4 py-10 text-center text-[12px] text-slate-400">
              Cargando matrículas...
            </div>
          ) : carreras.length === 0 ? (
            <div className="app-empty py-8">
              <WalletCards size={20} />
              <p className="app-empty-title">Aún no hay matrículas registradas</p>
              <p className="app-empty-text">
                Cuando inscribas estudiantes, la distribución por carrera aparecerá acá.
              </p>
              <button
                type="button"
                className="app-btn app-btn-primary mt-2"
                onClick={() => navigate("/admin/matriculaciones")}
              >
                Ir a Matriculaciones
                <ArrowRight size={13} />
              </button>
            </div>
          ) : (
            <div className="max-h-[320px] overflow-auto">
              <table className="w-full min-w-[520px] table-fixed text-left text-[11.5px]">
                <colgroup>
                  <col className="w-[38%]" />
                  <col className="w-[15%]" />
                  <col className="w-[14%]" />
                  <col className="w-[14%]" />
                  <col className="w-[19%]" />
                </colgroup>
                <thead>
                  <tr className="border-y border-slate-100 bg-slate-50/70 text-[9px] uppercase tracking-normal text-slate-500">
                    <th className="px-3 py-2.5 font-bold">Carrera</th>
                    <th className="px-2 py-2.5 font-bold">Modalidad</th>
                    <th className="px-2 py-2.5 text-center font-bold">Estudiantes</th>
                    <th className="px-2 py-2.5 text-center font-bold">Materias</th>
                    <th className="px-3 py-2.5 font-bold">Participación</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {carreras.map((c) => {
                    const pct = Math.round((c.total_estudiantes / maxEstudiantesCarrera) * 100);
                    return (
                      <tr key={c.carrera_id} className="transition-colors hover:bg-slate-50/70">
                        <td className="px-3 py-3">
                          <div className="flex items-center gap-2.5">
                            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#fdf1e9] text-[10px] font-black text-[#dc661f]">
                              {iniciales(c.carrera_nombre)}
                            </div>
                            <div className="min-w-0">
                              <p className="truncate font-bold text-slate-800">{c.carrera_nombre}</p>
                              <p className="font-mono text-[10px] font-semibold uppercase tracking-wide text-slate-400">
                                {c.carrera_codigo}
                              </p>
                            </div>
                          </div>
                        </td>
                        <td className="px-2 py-3">
                          <span className="app-badge app-badge-neutral">{c.modalidad ?? "—"}</span>
                        </td>
                        <td className="px-2 py-3 text-center text-[13px] font-black text-slate-900">
                          {fmt(c.total_estudiantes)}
                        </td>
                        <td className="px-2 py-3 text-center text-[13px] font-black text-slate-900">
                          {fmt(c.total_materias)}
                        </td>
                        <td className="px-3 py-3">
                          <div className="flex items-center gap-2">
                            <div className="h-1.5 min-w-[60px] flex-1 overflow-hidden rounded-full bg-slate-100">
                              <div
                                className="h-full rounded-full bg-[#dc661f]"
                                style={{ width: `${pct}%` }}
                              />
                            </div>
                            <span className="w-8 text-right text-[10px] font-bold text-slate-400">
                              {pct}%
                            </span>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          {carreras.length > 0 && (
            <div className="flex items-center justify-between border-t border-slate-100 px-4 py-2.5">
              <span className="text-[10px] font-medium text-slate-400">
                {fmt(carreras.length)} carreras con matrícula · {fmt(totalEstudiantesInscriptos)} estudiantes ·{" "}
                {fmt(totalInscripciones)} materias
              </span>
              <button
                type="button"
                onClick={() => navigate("/admin/matriculaciones")}
                className="inline-flex items-center gap-1 text-[11px] font-bold text-[#dc661f] hover:underline"
              >
                Ver matrículas
                <ArrowRight size={12} />
              </button>
            </div>
          )}
        </section>

        <aside className="space-y-3">
          <section className="app-card">
            <div className="app-card-head">
              <div>
                <h2 className="app-card-title">Período actual</h2>
                <p className="app-card-sub">Contexto de la operación</p>
              </div>
              <span className={periodo ? "app-badge app-badge-success" : "app-badge app-badge-neutral"}>
                {periodo ? "Activo" : "Sin período"}
              </span>
            </div>

            <div className="space-y-2.5 p-3">
              <div className="flex items-start gap-2.5">
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#ecfdf3] text-[#027a48]">
                  <CalendarRange size={15} />
                </div>
                <div className="min-w-0">
                  <p className="truncate text-[13px] font-bold text-slate-800">
                    {periodo?.nombre ?? "Sin período activo"}
                  </p>
                  <p className="mt-0.5 text-[10.5px] text-slate-500">{rangoPeriodo}</p>
                </div>
              </div>

              <div className="h-px bg-slate-100" />

              <div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="app-badge app-badge-brand">{malla?.codigo ?? "SIN MALLA"}</span>
                  <span className="text-[11px] font-semibold text-slate-600">
                    {malla?.nombre ?? "Sin malla activa"}
                  </span>
                </div>
                <div className="mt-2 grid grid-cols-2 gap-2">
                  <div className="adm-meta">
                    <p className="adm-meta-label">Materias en malla</p>
                    <p className="adm-meta-value">{fmt(materiasMalla)}</p>
                  </div>
                  <div className="adm-meta">
                    <p className="adm-meta-label">Carreras</p>
                    <p className="adm-meta-value">{fmt(malla?.total_carreras ?? totalCarreras)}</p>
                  </div>
                </div>
              </div>

              <div className="rounded-lg border border-slate-100 bg-slate-50/70 p-2.5">
                <div className="flex items-center justify-between text-[9.5px] font-bold uppercase tracking-wider text-slate-500">
                  <span>Carreras con matrícula</span>
                  <span className="text-slate-700">
                    {carreras.length} / {carrerasActivas}
                  </span>
                </div>
                <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-slate-200">
                  <div
                    className="h-full rounded-full bg-[#dc661f]"
                    style={{
                      width: `${Math.min(
                        100,
                        Math.round((carreras.length / Math.max(carrerasActivas, 1)) * 100)
                      )}%`,
                    }}
                  />
                </div>
              </div>
            </div>
          </section>
        </aside>
      </div>

      {/* ── 3. Tercera sección: Primera fila de gráficas ── */}
      <div className="adm-split-grid">
        <EvolucionMatriculasChart items={data?.evolucion_matriculas ?? []} />
        <EstudiantesCarreraChart items={data?.estudiantes_por_carrera_grafica ?? []} />
      </div>

      {/* ── 4. Cuarta sección: Segunda fila de gráficas ── */}
      <div className="adm-split-grid">
        <ModalidadDonutChart items={data?.matriculas_por_modalidad ?? []} />
        <TopMateriasChart items={data?.top_materias_inscripciones ?? []} />
      </div>

      {/* ── Modal de confirmación de limpieza ─────────────────────────────── */}
      {modalLimpiar && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-3xl bg-white p-6 shadow-2xl">

            {resultadoLimpieza ? (
              /* Resultado exitoso */
              <div className="text-center">
                <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-full bg-emerald-100">
                  <CheckCircle2 size={28} className="text-emerald-600" />
                </div>
                <h3 className="text-base font-black text-slate-900">¡Limpieza completada!</h3>
                <p className="mt-1 text-sm text-slate-600">{resultadoLimpieza.mensaje}</p>

                <div className="mt-4 rounded-2xl border border-slate-100 bg-slate-50 p-4 text-left space-y-2">
                  <div className="flex justify-between text-[12px]">
                    <span className="text-slate-500">Matrículas eliminadas</span>
                    <span className="font-black text-slate-900">
                      {fmt(resultadoLimpieza.eliminados.matriculaciones)}
                    </span>
                  </div>
                  <div className="flex justify-between text-[12px]">
                    <span className="text-slate-500">Inscripciones a materias eliminadas</span>
                    <span className="font-black text-slate-900">
                      {fmt(resultadoLimpieza.eliminados.inscripciones)}
                    </span>
                  </div>
                  {resultadoLimpieza.eliminados.detalle_asistencia > 0 && (
                    <div className="flex justify-between text-[12px]">
                      <span className="text-slate-500">Detalles de asistencia eliminados</span>
                      <span className="font-black text-slate-900">
                        {fmt(resultadoLimpieza.eliminados.detalle_asistencia)}
                      </span>
                    </div>
                  )}
                  {resultadoLimpieza.eliminados.estudiante_carreras > 0 && (
                    <div className="flex justify-between text-[12px]">
                      <span className="text-slate-500">Carreras asignadas eliminadas</span>
                      <span className="font-black text-slate-900">
                        {fmt(resultadoLimpieza.eliminados.estudiante_carreras)}
                      </span>
                    </div>
                  )}
                  {resultadoLimpieza.estudiantes_actualizados > 0 && (
                    <div className="flex justify-between text-[12px]">
                      <span className="text-slate-500">Fichas de estudiantes actualizadas</span>
                      <span className="font-black text-slate-900">
                        {fmt(resultadoLimpieza.estudiantes_actualizados)}
                      </span>
                    </div>
                  )}
                </div>

                <button
                  type="button"
                  onClick={cerrarModal}
                  className="mt-5 w-full rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-bold text-white hover:bg-emerald-700 transition"
                >
                  Entendido
                </button>
              </div>
            ) : (
              /* Confirmación */
              <>
                <div className="flex items-start justify-between gap-2 mb-4">
                  <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-red-100 shrink-0">
                      <AlertTriangle size={20} className="text-red-600" />
                    </div>
                    <div>
                      <h3 className="text-base font-black text-slate-900">¿Eliminar todo?</h3>
                      <p className="text-[11px] text-slate-500">Esta acción es irreversible</p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={cerrarModal}
                    className="text-slate-400 hover:text-slate-700 p-1"
                  >
                    <X size={16} />
                  </button>
                </div>

                <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-[12px] text-red-800 leading-relaxed mb-4">
                  <p className="font-bold mb-1">⚠ Estás a punto de eliminar permanentemente:</p>
                  <ul className="list-disc list-inside space-y-0.5 text-red-700">
                    <li>Todas las <strong>matrículas</strong> registradas en el sistema</li>
                    <li>Todas las <strong>inscripciones a materias</strong> (incluyendo Fisioterapia, Rayos X, etc.)</li>
                    <li>Todos los <strong>detalles de asistencia</strong> ligados a esas inscripciones</li>
                    <li>La <strong>carrera, período, turno y plan de pago</strong> asignados en la ficha de cada estudiante</li>
                  </ul>
                  <p className="mt-2 font-black text-red-900">
                    Las fichas personales de los estudiantes y el catálogo de carreras NO serán eliminados.
                  </p>
                </div>

                {errorLimpieza && (
                  <p className="mb-3 rounded-lg bg-red-100 px-3 py-2 text-[12px] font-semibold text-red-700">
                    {errorLimpieza}
                  </p>
                )}

                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={cerrarModal}
                    disabled={limpiando}
                    className="flex-1 rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-600 hover:bg-slate-50 transition disabled:opacity-50"
                  >
                    Cancelar
                  </button>
                  <button
                    id="btn-confirmar-limpiar"
                    type="button"
                    onClick={() => void handleLimpiarMatriculaciones()}
                    disabled={limpiando}
                    className="flex-1 rounded-xl bg-red-600 px-4 py-2.5 text-sm font-bold text-white hover:bg-red-700 transition disabled:opacity-50 flex items-center justify-center gap-2"
                  >
                    {limpiando ? (
                      <>
                        <span className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
                        Eliminando...
                      </>
                    ) : (
                      <>
                        <Trash2 size={14} />
                        Sí, eliminar todo
                      </>
                    )}
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
