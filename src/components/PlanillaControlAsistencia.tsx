import { useEffect, useMemo, useState } from "react";
import { X } from "lucide-react";

import {
  fetchAlumnosPorSesion,
  fetchAsistenciasOfertaEstudiante,
  fetchSesionesPorOferta,
} from "../api/client";
import type { AlumnoParaSesion, SesionResumen } from "../types/api";

interface Props {
  ofertaId: number;
  asignaturaNombre: string;
  estudianteId?: number;
  estudianteNombre?: string;
  onClose: () => void;
}

interface PlanillaAlumno {
  estudianteId: number;
  nombre: string;
  cedula: string | null;
  asistencias: Record<number, MarcaAsistencia>;
}

interface MarcaAsistencia {
  estado: string | null;
  tieneLicencia: boolean;
}

interface GrupoMes {
  key: string;
  label: string;
  sesiones: SesionResumen[];
}

type CodigoAsistencia = "P" | "A" | "T" | "J";
const CODIGOS_ASISTENCIA: CodigoAsistencia[] = ["P", "A", "T", "J"];

function codigoAsistencia(asistencia: MarcaAsistencia | undefined): CodigoAsistencia | null {
  if (!asistencia) return null;
  if (asistencia.tieneLicencia) return "J";

  const estado = (asistencia.estado || "").toUpperCase();
  if (estado.includes("PRESENT")) return "P";
  if (estado.includes("TARD") || estado.includes("RETRAS")) return "T";
  if (estado.includes("JUSTIFIC") || estado.includes("LICENCIA")) return "J";
  if (estado.includes("AUSENT") || estado.includes("FALTA")) return "A";
  return null;
}

const codigoEstado: Record<CodigoAsistencia, { label: string; className: string }> = {
  P: { label: "Presente", className: "bg-emerald-600 text-white" },
  A: { label: "Ausente / Falta", className: "bg-rose-600 text-white" },
  T: { label: "Retraso / Tardanza", className: "bg-amber-400 text-white" },
  J: { label: "Justificado / Licencia", className: "bg-blue-600 text-white" },
};

function fechaCorta(fecha: string): string {
  const partes = fecha.slice(0, 10).split("-");
  return partes.length === 3 ? `${partes[2]}/${partes[1]}` : fecha;
}

export function PlanillaControlAsistencia({
  ofertaId,
  asignaturaNombre,
  estudianteId,
  estudianteNombre,
  onClose,
}: Props) {
  const [sesiones, setSesiones] = useState<SesionResumen[]>([]);
  const [alumnos, setAlumnos] = useState<PlanillaAlumno[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;

    const cargar = async () => {
      setLoading(true);
      setError("");
      try {
        const sesionesOferta = (await fetchSesionesPorOferta(ofertaId))
          .filter((sesion) => sesion.estado_sesion !== "CANCELADA")
          .sort((a, b) => a.fecha_clase.localeCompare(b.fecha_clase) || a.id - b.id);
        if (estudianteId !== undefined) {
          const registros = await fetchAsistenciasOfertaEstudiante(ofertaId, estudianteId);
          const asistencias: Record<number, MarcaAsistencia> = {};
          for (const registro of registros) {
            if (registro.sesion_asistencia_id == null) continue;
            asistencias[registro.sesion_asistencia_id] = {
              estado: registro.estado_asistencia,
              tieneLicencia: false,
            };
          }
          if (cancelled) return;
          setSesiones(sesionesOferta);
          setAlumnos([{
            estudianteId,
            nombre: estudianteNombre || registros[0]?.estudiante_nombre || "Estudiante",
            cedula: registros[0]?.cedula_identidad || null,
            asistencias,
          }]);
          return;
        }

        const listasPorSesion = await Promise.all(
          sesionesOferta.map(async (sesion) => ({
            sesion,
            alumnos: await fetchAlumnosPorSesion(sesion.id),
          }))
        );

        const filasPorEstudiante = new Map<number, PlanillaAlumno>();
        for (const { sesion, alumnos: lista } of listasPorSesion) {
          for (const alumno of lista) {
            let fila = filasPorEstudiante.get(alumno.estudiante_id);
            if (!fila) {
              fila = {
                estudianteId: alumno.estudiante_id,
                nombre: alumno.nombre_completo,
                cedula: alumno.cedula_identidad,
                asistencias: {},
              };
              filasPorEstudiante.set(alumno.estudiante_id, fila);
            }
            fila.asistencias[sesion.id] = {
              estado: alumno.estado_asistencia,
              tieneLicencia: Boolean(alumno.tiene_licencia),
            };
          }
        }

        if (cancelled) return;
        setSesiones(sesionesOferta);
        setAlumnos(
          Array.from(filasPorEstudiante.values()).sort((a, b) =>
            a.nombre.localeCompare(b.nombre, "es")
          )
        );
      } catch (err) {
        if (cancelled) return;
        console.error("Error al cargar la planilla de asistencia:", err);
        setError("No se pudo cargar la planilla de asistencia. Intenta nuevamente.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    void cargar();
    return () => {
      cancelled = true;
    };
  }, [estudianteId, estudianteNombre, ofertaId]);

  const gruposMes = useMemo(() => {
    const grupos = new Map<string, GrupoMes>();
    for (const sesion of sesiones) {
      const key = sesion.fecha_clase.slice(0, 7);
      let grupo = grupos.get(key);
      if (!grupo) {
        const [anio, mes] = key.split("-").map(Number);
        const label = Number.isFinite(anio) && Number.isFinite(mes)
          ? new Intl.DateTimeFormat("es", { month: "long", year: "numeric" })
            .format(new Date(anio, mes - 1, 1))
            .toUpperCase()
          : key;
        grupo = { key, label, sesiones: [] };
        grupos.set(key, grupo);
      }
      grupo.sesiones.push(sesion);
    }
    return Array.from(grupos.values());
  }, [sesiones]);

  const resumenAlumno = (alumno: PlanillaAlumno) => {
    const resumen: Record<CodigoAsistencia, number> = { P: 0, A: 0, T: 0, J: 0 };
    for (const sesion of sesiones) {
      const codigo = codigoAsistencia(alumno.asistencias[sesion.id]);
      if (codigo) resumen[codigo] += 1;
    }
    const porcentaje = sesiones.length
      ? Math.round(((resumen.P + resumen.T + resumen.J) * 1000) / sesiones.length) / 10
      : 0;
    return { ...resumen, porcentaje };
  };

  const resumenTotal = useMemo(() => {
    const resumen: Record<CodigoAsistencia, number> = { P: 0, A: 0, T: 0, J: 0 };
    for (const alumno of alumnos) {
      for (const sesion of sesiones) {
        const codigo = codigoAsistencia(alumno.asistencias[sesion.id]);
        if (codigo) resumen[codigo] += 1;
      }
    }
    const totalClases = alumnos.length * sesiones.length;
    const porcentaje = totalClases
      ? Math.round(((resumen.P + resumen.T + resumen.J) * 1000) / totalClases) / 10
      : 0;
    return { ...resumen, totalClases, porcentaje };
  }, [alumnos, sesiones]);

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-950/60 p-3 backdrop-blur-sm sm:p-5">
      <section className="flex max-h-[92vh] w-full max-w-[1500px] flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
        <header className="flex items-start justify-between gap-4 border-b border-slate-200 bg-slate-50 px-5 py-4">
          <div>
            <p className="text-[10px] font-black uppercase tracking-[0.18em] text-orange-600">
              Planilla de control de asistencia
            </p>
            <h2 className="mt-1 text-lg font-black text-slate-900">{asignaturaNombre}</h2>
            <p className="text-xs text-slate-500">
              {estudianteId === undefined
                ? "Registro por clase de los estudiantes inscritos en esta materia."
                : `Registro por clase de ${estudianteNombre || "este estudiante"}.`}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-2 text-slate-500 transition-colors hover:bg-slate-200 hover:text-slate-800"
            aria-label="Cerrar planilla"
          >
            <X className="h-5 w-5" />
          </button>
        </header>

        {loading ? (
          <div className="p-12 text-center text-sm font-semibold text-slate-500">
            Cargando planilla y registros de asistencia...
          </div>
        ) : error ? (
          <div className="m-5 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm font-semibold text-rose-700">
            {error}
          </div>
        ) : sesiones.length === 0 ? (
          <div className="p-12 text-center text-sm text-slate-500">
            Esta materia todavía no tiene clases registradas.
          </div>
        ) : alumnos.length === 0 ? (
          <div className="p-12 text-center text-sm text-slate-500">
            No hay estudiantes inscritos para mostrar.
          </div>
        ) : (
          <div className="overflow-auto">
            <table className="min-w-max border-collapse text-center text-[11px]">
              <thead className="sticky top-0 z-20 bg-slate-100 text-slate-700">
                <tr>
                  <th
                    rowSpan={2}
                    className="sticky left-0 z-30 min-w-64 border border-slate-200 bg-slate-100 px-3 py-2 text-left font-black uppercase"
                  >
                    Estudiante
                  </th>
                  {gruposMes.map((grupo) => (
                    <th
                      key={grupo.key}
                      colSpan={grupo.sesiones.length}
                      className="border border-slate-200 px-2 py-2 font-black uppercase"
                    >
                      {grupo.label}
                    </th>
                  ))}
                  <th rowSpan={2} className="border border-slate-200 px-2 py-2 font-black">P<br />(Pres.)</th>
                  <th rowSpan={2} className="border border-slate-200 px-2 py-2 font-black">A<br />(Aus.)</th>
                  <th rowSpan={2} className="border border-slate-200 px-2 py-2 font-black">T<br />(Tard.)</th>
                  <th rowSpan={2} className="border border-slate-200 px-2 py-2 font-black">J<br />(Just.)</th>
                  <th rowSpan={2} className="border border-slate-200 px-2 py-2 font-black">Total<br />Clases</th>
                  <th rowSpan={2} className="border border-slate-200 px-2 py-2 font-black">%<br />Asistencia</th>
                </tr>
                <tr>
                  {sesiones.map((sesion) => (
                    <th key={sesion.id} className="min-w-10 border border-slate-200 px-1.5 py-2 font-bold">
                      {fechaCorta(sesion.fecha_clase)}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {alumnos.map((alumno) => {
                  const resumen = resumenAlumno(alumno);
                  const colorPorcentaje =
                    resumen.porcentaje >= 85
                      ? "bg-emerald-100 text-emerald-800"
                      : resumen.porcentaje >= 70
                        ? "bg-amber-100 text-amber-800"
                        : "bg-rose-100 text-rose-800";
                  return (
                    <tr key={alumno.estudianteId} className="hover:bg-slate-50">
                      <td className="sticky left-0 z-10 border-r border-slate-200 bg-white px-3 py-2 text-left">
                        <div className="font-bold text-slate-900">{alumno.nombre}</div>
                        {alumno.cedula && <div className="font-mono text-[10px] text-slate-500">{alumno.cedula}</div>}
                      </td>
                      {sesiones.map((sesion) => {
                        const asistencia = alumno.asistencias[sesion.id];
                        const codigo = codigoAsistencia(asistencia);
                        return (
                          <td key={sesion.id} className="border border-slate-100 px-1 py-1.5">
                            {codigo ? (
                              <span
                                title={codigoEstado[codigo].label}
                                aria-label={`${codigoEstado[codigo].label} - ${sesion.fecha_clase}`}
                                className={`inline-flex h-6 w-6 items-center justify-center rounded-md text-[10px] font-black ${codigoEstado[codigo].className}`}
                              >
                                {codigo}
                              </span>
                            ) : (
                              <span className="text-slate-300" title="Sin registro">—</span>
                            )}
                          </td>
                        );
                      })}
                      <td className="border border-slate-100 px-2 font-bold text-emerald-700">{resumen.P}</td>
                      <td className="border border-slate-100 px-2 font-bold text-rose-700">{resumen.A}</td>
                      <td className="border border-slate-100 px-2 font-bold text-amber-700">{resumen.T}</td>
                      <td className="border border-slate-100 px-2 font-bold text-blue-700">{resumen.J}</td>
                      <td className="border border-slate-100 px-2 font-bold text-slate-700">{sesiones.length}</td>
                      <td className="border border-slate-100 px-2">
                        <span className={`inline-flex min-w-12 justify-center rounded-full px-2 py-1 font-black ${colorPorcentaje}`}>
                          {resumen.porcentaje}%
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
              <tfoot className="sticky bottom-0 bg-slate-100 font-black text-slate-800">
                <tr>
                  <td
                    colSpan={sesiones.length + 1}
                    className="sticky left-0 z-10 border border-slate-200 bg-slate-100 px-3 py-2 text-left uppercase"
                  >
                    Total general
                  </td>
                  <td className="border border-slate-200 px-2 text-emerald-700">{resumenTotal.P}</td>
                  <td className="border border-slate-200 px-2 text-rose-700">{resumenTotal.A}</td>
                  <td className="border border-slate-200 px-2 text-amber-700">{resumenTotal.T}</td>
                  <td className="border border-slate-200 px-2 text-blue-700">{resumenTotal.J}</td>
                  <td className="border border-slate-200 px-2">{resumenTotal.totalClases}</td>
                  <td className="border border-slate-200 px-2">{resumenTotal.porcentaje}%</td>
                </tr>
              </tfoot>
            </table>
          </div>
        )}

        <footer className="flex flex-wrap gap-3 border-t border-slate-200 bg-white px-5 py-3 text-[11px] font-bold text-slate-600">
          {CODIGOS_ASISTENCIA.map((codigo) => {
            const estado = codigoEstado[codigo];
            return (
              <span key={codigo} className="inline-flex items-center gap-1.5">
                <span className={`inline-flex h-5 w-5 items-center justify-center rounded text-[10px] font-black ${estado.className}`}>
                  {codigo}
                </span>
                {estado.label}
              </span>
            );
          })}
        </footer>
      </section>
    </div>
  );
}
