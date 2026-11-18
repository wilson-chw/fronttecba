import { BookOpen, ChevronDown, Users } from "lucide-react";
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";

import {
  fetchMisAsignaturas,
  fetchMiHorario,
} from "../../api/client";
import { PageHeader } from "../../components/PageHeader";
import type { AsignaturaDocente, HorarioOfertaOut } from "../../types/api";
import { formatFecha } from "../../utils/format";

const DIAS = [
  { value: 1, label: "Lunes" },
  { value: 2, label: "Martes" },
  { value: 3, label: "Miércoles" },
  { value: 4, label: "Jueves" },
  { value: 5, label: "Viernes" },
  { value: 6, label: "Sábado" },
  { value: 7, label: "Domingo" },
];

const DIA_LABEL: Record<number, string> = {
  1: "Lunes", 2: "Martes", 3: "Miércoles",
  4: "Jueves", 5: "Viernes", 6: "Sábado", 7: "Domingo",
};

function fmtHora(t: string) {
  const [h, min] = t.split(":");
  const hh = parseInt(h);
  return `${hh > 12 ? hh - 12 : hh}:${min} ${hh >= 12 ? "PM" : "AM"}`;
}

const PRIMARY = "#dc661f";

export function HorarioDocentePage() {
  const [asignaturas, setAsignaturas] = useState<AsignaturaDocente[]>([]);
  const [horarios, setHorarios]       = useState<HorarioOfertaOut[]>([]);
  const [loading, setLoading]         = useState(true);
  const [error, setError]             = useState("");
  const [expandido, setExpandido]     = useState<number | null>(null);

  const load = async () => {
    setLoading(true);
    setError("");
    try {
      const [a, h] = await Promise.all([fetchMisAsignaturas(), fetchMiHorario()]);
      setAsignaturas(a);
      setHorarios(h);
    } catch {
      setError("No se pudieron cargar los datos.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { void load(); }, []);

  const horarioDeAsignacion = (asig: AsignaturaDocente) =>
    horarios.find(h => h.oferta_asignatura_id === asig.oferta_id);

  const hoy = new Date();
  hoy.setHours(0, 0, 0, 0);

  const proximaSesionId = (sesiones: HorarioOfertaOut["sesiones"]) =>
    sesiones.find(s => {
      const [y, m, d] = s.fecha_clase.split("-");
      return new Date(Number(y), Number(m) - 1, Number(d)) >= hoy;
    })?.id ?? null;

  return (
    <section>
      <PageHeader
        eyebrow="Docente"
        title="Mis materias"
        description="Tus materias asignadas por el Asistente Académico."
      />

      {error && (
        <div className="mb-4 rounded-xl px-4 py-3 text-sm font-medium"
          style={{ background: "#fff5f0", color: "#c0440f", border: "1px solid #fcd5bc" }}>
          ⚠ {error}
        </div>
      )}

      <div className="rounded-2xl bg-white p-6"
        style={{ boxShadow: "0 2px 12px rgba(0,0,0,0.06)", border: "1px solid #f1f5f9" }}>

        {loading && <p className="py-8 text-center text-sm text-slate-400">Cargando...</p>}

        {!loading && asignaturas.length === 0 && (
          <div className="rounded-xl px-4 py-10 text-center"
            style={{ background: "#f8fafc", border: "1px dashed #e2e8f0" }}>
            <BookOpen size={36} className="mx-auto mb-3 text-slate-200" />
            <p className="text-sm font-semibold text-slate-400">Todavía no estás asignado a ninguna materia.</p>
            <p className="mt-1 text-xs text-slate-300">El Asistente Académico realizará la asignación.</p>
          </div>
        )}

        {!loading && asignaturas.length > 0 && (
          <div className="space-y-3">
            {asignaturas.map(asig => {
              const horario      = horarioDeAsignacion(asig);
              const tieneHorario = horario && horario.horarios.length > 0;
              const sesiones     = horario?.sesiones.length ?? 0;
              const estaAbierto  = expandido === asig.asignacion_id;
              const proxId       = horario ? proximaSesionId(horario.sesiones) : null;

              return (
                <div key={asig.asignacion_id} className="rounded-xl overflow-hidden"
                  style={{ border: "1px solid #e2e8f0" }}>

                  <div className="flex flex-col gap-2 px-4 py-4" style={{ background: "#f8fafc" }}>
                    <div className="min-w-0">
                      <p className="truncate font-black text-slate-800">{asig.asignatura_nombre}</p>
                      <p className="text-xs font-semibold text-slate-500">{asig.carrera_nombre}</p>
                      <div className="mt-1.5 flex flex-wrap gap-1.5">
                        <span className="rounded-lg px-2 py-0.5 text-xs font-bold"
                          style={{ background: `rgba(220,102,31,0.08)`, color: PRIMARY }}>
                          {asig.periodo_nombre}
                        </span>
                        {asig.turno_nombre && (
                          <span className="rounded-lg px-2 py-0.5 text-xs font-bold text-slate-500"
                            style={{ background: "#e2e8f0" }}>
                            {asig.turno_nombre}
                          </span>
                        )}
                        {tieneHorario
                          ? <span className="rounded-lg px-2 py-0.5 text-xs font-bold"
                              style={{ background: "#dcfce7", color: "#166534" }}>{sesiones} sesiones</span>
                          : <span className="rounded-lg px-2 py-0.5 text-xs font-bold"
                              style={{ background: "#fef9c3", color: "#854d0e" }}>Sin horario</span>
                        }
                        {proxId && horario && (() => {
                          const proxSesion = horario.sesiones.find(s => s.id === proxId);
                          return proxSesion ? (
                            <span className="rounded-lg px-2 py-0.5 text-xs font-bold"
                              style={{ background: "rgba(220,102,31,0.12)", color: PRIMARY, border: `1px solid rgba(220,102,31,0.25)` }}>
                              Próxima: {formatFecha(proxSesion.fecha_clase)}
                            </span>
                          ) : null;
                        })()}
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-2">
                      <Link
                        to="/docente/materias"
                        className="flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-black uppercase tracking-wider transition-all"
                        style={{ background: "rgba(220,102,31,0.08)", color: PRIMARY, border: `1px solid rgba(220,102,31,0.2)` }}
                      >
                        <Users size={13} />
                        Estudiantes ({asig.total_estudiantes ?? 0})
                      </Link>

                      {tieneHorario && (
                        <button
                          type="button"
                          onClick={() => setExpandido(estaAbierto ? null : asig.asignacion_id)}
                          className="flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-black uppercase tracking-wider transition-all"
                          style={{ background: "#f1f5f9", color: "#475569", border: "1px solid #e2e8f0" }}
                        >
                          <ChevronDown size={13} style={{ transform: estaAbierto ? "rotate(180deg)" : "none", transition: "transform 0.2s" }} />
                          Sesiones
                        </button>
                      )}
                    </div>
                  </div>

                  {tieneHorario && (
                    <div className="flex flex-wrap gap-2 px-4 py-2" style={{ borderTop: "1px solid #f1f5f9" }}>
                      {horario!.horarios.map(hc => (
                        <span key={hc.id} className="rounded-lg px-3 py-1 text-xs font-bold"
                          style={{ background: `rgba(220,102,31,0.08)`, color: PRIMARY, border: `1px solid rgba(220,102,31,0.15)` }}>
                          {DIA_LABEL[hc.dia_semana]} {fmtHora(hc.hora_inicio)} – {fmtHora(hc.hora_fin)}
                        </span>
                      ))}
                    </div>
                  )}

                  {estaAbierto && tieneHorario && (
                    <div className="max-h-72 overflow-y-auto px-4 pb-4" style={{ borderTop: "1px solid #f1f5f9" }}>
                      <table className="w-full text-xs mt-3">
                        <thead>
                          <tr style={{ borderBottom: "2px solid #f1f5f9" }}>
                            <th className="pb-2 text-left font-black uppercase tracking-[0.12em] text-slate-400">#</th>
                            <th className="pb-2 text-left font-black uppercase tracking-[0.12em] text-slate-400">Fecha</th>
                            <th className="pb-2 text-left font-black uppercase tracking-[0.12em] text-slate-400">Día</th>
                            <th className="pb-2 text-left font-black uppercase tracking-[0.12em] text-slate-400">Estado</th>
                          </tr>
                        </thead>
                        <tbody>
                          {horario!.sesiones.map((s, idx) => {
                            const [y, m, d] = s.fecha_clase.split("-");
                            const fecha = new Date(Number(y), Number(m) - 1, Number(d));
                            const diaNombre = DIAS[fecha.getDay() === 0 ? 6 : fecha.getDay() - 1]?.label ?? "";
                            const esPasada = fecha < hoy;
                            const esProxima = s.id === proxId;
                            return (
                              <tr key={s.id} style={{
                                borderBottom: "1px solid #f8fafc",
                                opacity: esPasada ? 0.5 : 1,
                                background: esProxima ? "rgba(220,102,31,0.05)" : "transparent",
                              }}>
                                <td className="py-1.5 font-bold text-slate-300">{idx + 1}</td>
                                <td className="py-1.5 font-semibold" style={{ color: esProxima ? PRIMARY : "#475569" }}>
                                  {formatFecha(s.fecha_clase)}
                                  {esProxima && (
                                    <span className="ml-1.5 rounded px-1.5 py-0.5 text-xs font-black"
                                      style={{ background: PRIMARY, color: "#fff", fontSize: 9, letterSpacing: "0.08em" }}>
                                      PRÓXIMA
                                    </span>
                                  )}
                                </td>
                                <td className="py-1.5 text-slate-500">{diaNombre}</td>
                                <td className="py-1.5">
                                  <span className="rounded px-2 py-0.5 text-xs font-bold capitalize"
                                    style={{
                                      background: s.estado_sesion.toLowerCase() === "programada" ? "#f0fdf4" : `rgba(220,102,31,0.08)`,
                                      color: s.estado_sesion.toLowerCase() === "programada" ? "#16a34a" : PRIMARY,
                                    }}>
                                    {s.estado_sesion}
                                  </span>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
