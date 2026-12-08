import { useEffect, useState } from "react";
import { AlertTriangle, CalendarCheck2, CheckCircle2, ChevronDown, ChevronUp, Clock, FileCheck2, RefreshCw, XCircle } from "lucide-react";
import { fetchMisAsistencias, type EstudianteAsistenciasResponse } from "../../api/client";
import { PageHeader } from "../../components/PageHeader";

export function MisAsistenciasPage() {
  const [data, setData] = useState<EstudianteAsistenciasResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [expandedId, setExpandedId] = useState<number | null>(null);

  const cargar = async () => {
    setLoading(true);
    try {
      const resp = await fetchMisAsistencias();
      setData(resp);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void cargar();
  }, []);

  const resumen = data?.resumen;
  const materias = data?.materias || [];

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Portal Estudiante"
        title="Mis Asistencias"
        description="Consulta tu porcentaje de asistencia, faltas, retrasos y licencias por asignatura."
        action={
          <button
            type="button"
            onClick={() => void cargar()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Actualizar
          </button>
        }
      />

      {loading ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-400">
          Cargando asistencias...
        </div>
      ) : (
        <>
          {/* KPIs */}
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-5">
            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
              <p className="text-[11px] font-bold uppercase text-slate-400">Asistencia General</p>
              <p className="mt-1 text-2xl font-extrabold text-teal-600">{resumen?.porcentaje_general ?? 100}%</p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
              <p className="text-[11px] font-bold uppercase text-slate-400">Presentes</p>
              <p className="mt-1 text-2xl font-extrabold text-emerald-600">{resumen?.presentes ?? 0}</p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
              <p className="text-[11px] font-bold uppercase text-slate-400">Retrasos</p>
              <p className="mt-1 text-2xl font-extrabold text-amber-600">{resumen?.retrasos ?? 0}</p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
              <p className="text-[11px] font-bold uppercase text-slate-400">Licencias</p>
              <p className="mt-1 text-2xl font-extrabold text-sky-600">{resumen?.licencias ?? 0}</p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
              <p className="text-[11px] font-bold uppercase text-slate-400">Faltas</p>
              <p className="mt-1 text-2xl font-extrabold text-rose-600">{resumen?.faltas ?? 0}</p>
            </div>
          </div>

          {/* Lista por materia */}
          <div className="space-y-3">
            {materias.length === 0 ? (
              <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-400">
                No tienes materias inscritas con registros de asistencia.
              </div>
            ) : (
              materias.map((m) => {
                const isOpen = expandedId === m.oferta_asignatura_id;
                return (
                  <div
                    key={m.oferta_asignatura_id}
                    className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm"
                  >
                    <button
                      type="button"
                      onClick={() => setExpandedId(isOpen ? null : m.oferta_asignatura_id)}
                      className="flex w-full flex-wrap items-center justify-between gap-4 px-5 py-4 text-left hover:bg-slate-50/70"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-bold text-slate-600">
                            {m.asignatura_codigo}
                          </span>
                          <h3 className="text-sm font-bold text-slate-800">{m.asignatura_nombre}</h3>
                          {m.en_riesgo && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-rose-50 px-2.5 py-0.5 text-[11px] font-bold text-rose-700">
                              <AlertTriangle className="h-3 w-3" />
                              Riesgo (&lt;75%)
                            </span>
                          )}
                        </div>
                        <p className="mt-1 text-xs text-slate-500">
                          {m.carrera_nombre} • {m.periodo_nombre}
                          {m.turno_nombre ? ` • ${m.turno_nombre}` : ""}
                          {m.grupo_nombre ? ` • ${m.grupo_nombre}` : ""}
                        </p>
                      </div>

                      <div className="flex items-center gap-4 text-xs">
                        <div className="hidden sm:flex items-center gap-3 text-slate-600">
                          <span className="inline-flex items-center gap-1 text-emerald-700 font-semibold">
                            <CheckCircle2 className="h-3.5 w-3.5" /> {m.presentes}
                          </span>
                          <span className="inline-flex items-center gap-1 text-amber-600 font-semibold">
                            <Clock className="h-3.5 w-3.5" /> {m.retrasos}
                          </span>
                          <span className="inline-flex items-center gap-1 text-sky-600 font-semibold">
                            <FileCheck2 className="h-3.5 w-3.5" /> {m.licencias}
                          </span>
                          <span className="inline-flex items-center gap-1 text-rose-600 font-semibold">
                            <XCircle className="h-3.5 w-3.5" /> {m.faltas}
                          </span>
                        </div>
                        <span
                          className={`rounded-xl px-3 py-1 text-xs font-extrabold ${
                            m.en_riesgo
                              ? "bg-rose-100 text-rose-700"
                              : "bg-teal-50 text-teal-700"
                          }`}
                        >
                          {m.porcentaje_asistencia}%
                        </span>
                        {isOpen ? (
                          <ChevronUp className="h-4 w-4 text-slate-400" />
                        ) : (
                          <ChevronDown className="h-4 w-4 text-slate-400" />
                        )}
                      </div>
                    </button>

                    {isOpen && (
                      <div className="border-t border-slate-100 bg-slate-50/50 px-5 py-4">
                        {m.sesiones.length === 0 ? (
                          <p className="text-xs text-slate-400">
                            Aún no hay sesiones de clase registradas para esta asignatura.
                          </p>
                        ) : (
                          <div className="overflow-x-auto">
                            <table className="w-full text-left text-xs">
                              <thead className="border-b border-slate-200 text-[10px] font-bold uppercase text-slate-500">
                                <tr>
                                  <th className="py-2 pr-3">Fecha</th>
                                  <th className="py-2 px-3">Estado</th>
                                  <th className="py-2 pl-3">Observación</th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-slate-100">
                                {m.sesiones.map((s, idx) => (
                                  <tr key={`${m.oferta_asignatura_id}-${idx}`}>
                                    <td className="py-2 pr-3 font-medium text-slate-700">
                                      <span className="inline-flex items-center gap-1.5">
                                        <CalendarCheck2 className="h-3.5 w-3.5 text-slate-400" />
                                        {s.fecha || "—"}
                                      </span>
                                    </td>
                                    <td className="py-2 px-3">
                                      <span
                                        className={`inline-flex rounded-full px-2 py-0.5 text-[11px] font-bold ${
                                          s.cuenta_como_falta
                                            ? "bg-rose-100 text-rose-700"
                                            : strUpper(s.estado_codigo) === "LICENCIA"
                                            ? "bg-sky-100 text-sky-700"
                                            : strUpper(s.estado_codigo) === "RETRASO"
                                            ? "bg-amber-100 text-amber-700"
                                            : "bg-emerald-100 text-emerald-700"
                                        }`}
                                      >
                                        {s.estado_nombre}
                                      </span>
                                    </td>
                                    <td className="py-2 pl-3 text-slate-500">
                                      {s.observacion || "—"}
                                    </td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </>
      )}
    </div>
  );
}

function strUpper(val: string | undefined | null): string {
  return String(val || "").toUpperCase();
}
