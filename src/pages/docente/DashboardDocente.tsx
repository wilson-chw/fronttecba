import { ArrowRight, BookOpen, CalendarDays, NotebookPen, Users } from "lucide-react";
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";

import { fetchDashboardDocenteResumen } from "../../api/client";
import { PageHeader } from "../../components/PageHeader";
import { StatCard } from "../../components/StatCard";
import { useRealtimeRefresh } from "../../realtime/useRealtimeRefresh";
import type { DashboardDocenteResumen } from "../../types/api";

export function DashboardDocentePage() {
  const [data, setData] = useState<DashboardDocenteResumen | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = async () => {
    setLoading(true);
    setError("");
    try {
      setData(await fetchDashboardDocenteResumen());
    } catch {
      setError("No se pudo cargar el resumen.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  useRealtimeRefresh({
    modules: ["dashboard", "matriculaciones", "asistencias", "sesiones"],
    onRefresh: () => void load(),
  });

  return (
    <section>
      <PageHeader
        eyebrow="Docente"
        title="Vista general académica"
        description="Asignaturas activas, matriculaciones y registros de asistencia del período vigente."
      />

      {error && (
        <div
          className="mb-6 rounded-xl px-4 py-3 text-sm font-medium"
          style={{ background: "#fff5f0", color: "#c0440f", border: "1px solid #fcd5bc" }}
        >
          ⚠ {error}
        </div>
      )}

      {/* Acceso rápido a asignaturas y estudiantes matriculados */}
      <div className="mb-6 flex flex-col sm:flex-row items-center justify-between gap-4 p-5 rounded-2xl bg-gradient-to-r from-slate-900 to-slate-800 text-white shadow-sm">
        <div className="flex items-center gap-3.5">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-[#dc661f]/20 text-[#dc661f] border border-[#dc661f]/30">
            <Users className="h-6 w-6" />
          </div>
          <div>
            <h4 className="font-extrabold text-sm tracking-wide">Mis Carreras, Asignaturas y Estudiantes</h4>
            <p className="text-xs text-slate-400 mt-0.5">
              Consulta tu nómina de estudiantes matriculados navegando por tu carrera y semestre asignado.
            </p>
          </div>
        </div>
        <Link
          to="/docente/materias"
          className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-black uppercase tracking-wider text-white shadow-md hover:brightness-110 transition-all shrink-0"
          style={{ background: "#dc661f" }}
        >
          <span>Ver mis estudiantes</span>
          <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard label="Asignaturas" value={data?.total_asignaturas ?? 0} icon={<BookOpen className="h-5 w-5" />} />
        <StatCard label="Matriculaciones" value={data?.total_matriculaciones ?? 0} icon={<CalendarDays className="h-5 w-5" />} />
        <StatCard label="Asistencias" value={data?.total_asistencias ?? 0} icon={<NotebookPen className="h-5 w-5" />} />
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-2">
        <article
          className="rounded-2xl bg-white p-6"
          style={{ boxShadow: "0 2px 12px rgba(0,0,0,0.06)", border: "1px solid #f1f5f9" }}
        >
          <div className="mb-5 flex items-center justify-between">
            <h3 className="text-sm font-black uppercase tracking-[0.15em] text-slate-700">
              Asignaturas por carrera
            </h3>
            <span
              className="text-xs font-black uppercase tracking-[0.2em]"
              style={{ color: loading ? "#94a3b8" : "#dc661f" }}
            >
              {loading ? "Cargando..." : "Actualizado"}
            </span>
          </div>
          <div className="space-y-4">
            {loading && <p className="text-sm text-slate-400">Cargando...</p>}
            {!loading && !data?.asignaturas_por_carrera.length && (
              <p className="text-sm text-slate-400">Sin datos registrados aún.</p>
            )}
            {!loading && data?.asignaturas_por_carrera.map((item) => {
              const max = Math.max(...data.asignaturas_por_carrera.map((i) => i.total), 1);
              return (
                <div key={item.label}>
                  <div className="mb-1.5 flex items-center justify-between text-sm font-semibold text-slate-700">
                    <span>{item.label}</span>
                    <span>{item.total}</span>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-slate-100">
                    <div
                      className="h-full rounded-full transition-all duration-500"
                      style={{
                        width: `${(item.total / max) * 100}%`,
                        background: "linear-gradient(90deg, #dc661f, #f59e0b)",
                      }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </article>

        <article
          className="rounded-2xl bg-white p-6"
          style={{ boxShadow: "0 2px 12px rgba(0,0,0,0.06)", border: "1px solid #f1f5f9" }}
        >
          <div className="mb-5 flex items-center justify-between">
            <h3 className="text-sm font-black uppercase tracking-[0.15em] text-slate-700">
              Matriculados por carrera
            </h3>
            <span
              className="text-xs font-black uppercase tracking-[0.2em]"
              style={{ color: loading ? "#94a3b8" : "#dc661f" }}
            >
              {loading ? "Cargando..." : "Actualizado"}
            </span>
          </div>
          <div className="space-y-4">
            {loading && <p className="text-sm text-slate-400">Cargando...</p>}
            {!loading && !data?.matriculados_por_carrera.length && (
              <p className="text-sm text-slate-400">Sin matriculaciones registradas aún.</p>
            )}
            {!loading && data?.matriculados_por_carrera.map((item) => {
              const max = Math.max(...data.matriculados_por_carrera.map((i) => i.total), 1);
              return (
                <div key={item.label}>
                  <div className="mb-1.5 flex items-center justify-between text-sm font-semibold text-slate-700">
                    <span>{item.label}</span>
                    <span>{item.total}</span>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-slate-100">
                    <div
                      className="h-full rounded-full transition-all duration-500"
                      style={{
                        width: `${(item.total / max) * 100}%`,
                        background: "linear-gradient(90deg, #0f172a, #334155)",
                      }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </article>

        <article
          className="rounded-2xl bg-white p-6 xl:col-span-2"
          style={{ boxShadow: "0 2px 12px rgba(0,0,0,0.06)", border: "1px solid #f1f5f9" }}
        >
          <div className="mb-5 flex items-center justify-between">
            <h3 className="text-sm font-black uppercase tracking-[0.15em] text-slate-700">
              Registros de asistencia por estado
            </h3>
            <span
              className="text-xs font-black uppercase tracking-[0.2em]"
              style={{ color: loading ? "#94a3b8" : "#dc661f" }}
            >
              {loading ? "Cargando..." : "Actualizado"}
            </span>
          </div>
          <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-7">
            {loading && <p className="text-sm text-slate-400">Cargando...</p>}
            {!loading && !data?.asistencias_por_estado.length && (
              <p className="text-sm text-slate-400">Sin registros aún.</p>
            )}
            {!loading && data?.asistencias_por_estado.map((item) => (
              <div
                key={item.label}
                className="rounded-xl p-4"
                style={{ background: "#f8fafc", border: "1px solid #f1f5f9" }}
              >
                <p className="text-xs font-bold uppercase tracking-wider text-slate-500">{item.label}</p>
                <p
                  className="mt-2 text-3xl font-black"
                  style={{ color: item.total > 0 ? "#dc661f" : "#94a3b8" }}
                >
                  {item.total.toLocaleString()}
                </p>
              </div>
            ))}
          </div>
        </article>
      </div>
    </section>
  );
}
