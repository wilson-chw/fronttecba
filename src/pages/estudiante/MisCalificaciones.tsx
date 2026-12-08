import { useEffect, useMemo, useState } from "react";
import { Award, BookOpen, RefreshCw } from "lucide-react";
import { fetchMiKardex, fetchMisCalificacionesParciales, type EstudianteCalificacionParcial, type EstudianteKardexData } from "../../api/client";
import { PageHeader } from "../../components/PageHeader";

export function MisCalificacionesPage() {
  const [data, setData] = useState<EstudianteKardexData | null>(null);
  const [parciales, setParciales] = useState<EstudianteCalificacionParcial[]>([]);
  const [loading, setLoading] = useState(true);
  const [gestionFiltro, setGestionFiltro] = useState("Todas");

  const cargar = async () => {
    setLoading(true);
    try {
      const [resp, parcResp] = await Promise.all([
        fetchMiKardex(),
        fetchMisCalificacionesParciales().catch(() => ({ items: [] })),
      ]);
      setData(resp);
      setParciales(parcResp.items || []);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void cargar();
  }, []);

  const materias = useMemo(() => {
    const list = data?.materias || [];
    if (gestionFiltro === "Todas") return list;
    return list.filter((m) => String(m.gestion || "") === gestionFiltro);
  }, [data, gestionFiltro]);

  const notasHistoricas = useMemo(
    () => materias.filter((m) => (m as any).es_extra || (m.estado !== "En curso" && (m.nota_final ?? 0) > 0)),
    [materias],
  );

  const materiasActuales = useMemo(
    () => materias.filter((m) => !(m as any).es_extra && m.estado === "En curso"),
    [materias],
  );

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Portal Estudiante"
        title="Mis Calificaciones"
        description="Consulta tus notas finales registradas por gestión y tus materias matriculadas actuales."
        action={
          <div className="flex items-center gap-2">
            <select
              value={gestionFiltro}
              onChange={(e) => setGestionFiltro(e.target.value)}
              className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 outline-none focus:border-teal-500"
            >
              <option value="Todas">Todas las gestiones</option>
              {(data?.gestiones_disponibles || []).map((g) => (
                <option key={g} value={g}>
                  Gestión {g}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => void cargar()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Actualizar
            </button>
          </div>
        }
      />

      {loading ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-400">
          Cargando calificaciones...
        </div>
      ) : (
        <>
          {parciales.length > 0 && (
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-3">
              <div className="flex items-center gap-2">
                <BookOpen className="h-4 w-4 text-orange-600" />
                <h3 className="text-sm font-bold text-slate-800">
                  Desglose de Parciales en Curso ({parciales.length})
                </h3>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-slate-200 bg-slate-50 text-[10px] font-bold uppercase text-slate-500">
                    <tr>
                      <th className="px-3 py-2.5">Asignatura</th>
                      <th className="px-3 py-2.5 text-center">Período</th>
                      <th className="px-3 py-2.5 text-right">P1</th>
                      <th className="px-3 py-2.5 text-right">P2</th>
                      <th className="px-3 py-2.5 text-right">P3</th>
                      <th className="px-3 py-2.5 text-right">E. Final</th>
                      <th className="px-3 py-2.5 text-right">2da Inst.</th>
                      <th className="px-3 py-2.5 text-right">Nota Final</th>
                      <th className="px-3 py-2.5 text-center">Estado</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {parciales.map((p) => (
                      <tr key={p.oferta_asignatura_id} className="hover:bg-slate-50">
                        <td className="px-3 py-2.5 font-semibold text-slate-800">
                          {p.asignatura_nombre}
                          <span className="ml-1.5 text-[10px] font-normal text-slate-400">{p.asignatura_codigo}</span>
                        </td>
                        <td className="px-3 py-2.5 text-center text-slate-600">{p.periodo_nombre}</td>
                        <td className="px-3 py-2.5 text-right font-mono">{p.p1_total ?? "—"}</td>
                        <td className="px-3 py-2.5 text-right font-mono">{p.p2_total ?? "—"}</td>
                        <td className="px-3 py-2.5 text-right font-mono">{p.p3_total ?? "—"}</td>
                        <td className="px-3 py-2.5 text-right font-mono">{p.ef_total ?? "—"}</td>
                        <td className="px-3 py-2.5 text-right font-mono">{p.segunda_instancia ?? "—"}</td>
                        <td className="px-3 py-2.5 text-right font-bold text-slate-900">{p.nota_final ?? p.nota_final_total ?? "—"}</td>
                        <td className="px-3 py-2.5 text-center">
                          <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-700">
                            {p.observacion || "En curso"}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Notas registradas (Histórico / Extra) */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-3">
            <div className="flex items-center gap-2">
              <Award className="h-4 w-4 text-teal-600" />
              <h3 className="text-sm font-bold text-slate-800">
                Notas Finales Registradas ({notasHistoricas.length})
              </h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 bg-slate-50 text-[10px] font-bold uppercase text-slate-500">
                  <tr>
                    <th className="px-3 py-2.5">Asignatura</th>
                    <th className="px-3 py-2.5">Carrera</th>
                    <th className="px-3 py-2.5 text-center">Gestión / Período</th>
                    <th className="px-3 py-2.5 text-right">Nota Final</th>
                    <th className="px-3 py-2.5 text-center">Estado</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {notasHistoricas.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="px-3 py-6 text-center text-slate-400">
                        No hay notas finales registradas para este filtro.
                      </td>
                    </tr>
                  ) : (
                    notasHistoricas.map((m, i) => (
                      <tr key={`${m.asignatura_id}-${m.gestion}-${i}`} className="hover:bg-slate-50/70">
                        <td className="px-3 py-2.5">
                          <p className="font-semibold text-slate-800">{(m as any).nombre || (m as any).asignatura || m.codigo}</p>
                          <p className="text-[10px] text-slate-400">Cód: {m.codigo}</p>
                        </td>
                        <td className="px-3 py-2.5 text-slate-600">
                          {(m as any).carrera_nombre || (data?.estudiante as any)?.carrera || data?.estudiante?.carrera_nombre || "—"}
                        </td>
                        <td className="px-3 py-2.5 text-center text-slate-600">
                          {m.gestion} · {(m as any).periodo_nombre || m.periodo}
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono text-sm font-black text-slate-800">
                          {m.nota_final}
                        </td>
                        <td className="px-3 py-2.5 text-center">
                          <span
                            className={`inline-flex rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                              m.estado === "Aprobado"
                                ? "bg-emerald-50 text-emerald-700"
                                : "bg-red-50 text-red-700"
                            }`}
                          >
                            {m.estado}
                          </span>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Materias matriculadas actuales sin nota cargada */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-3">
            <div className="flex items-center gap-2">
              <BookOpen className="h-4 w-4 text-sky-600" />
              <h3 className="text-sm font-bold text-slate-800">
                Materias Matriculadas Actuales ({materiasActuales.length})
              </h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 bg-slate-50 text-[10px] font-bold uppercase text-slate-500">
                  <tr>
                    <th className="px-3 py-2.5">Asignatura</th>
                    <th className="px-3 py-2.5 text-center">Gestión / Período</th>
                    <th className="px-3 py-2.5 text-right">Nota</th>
                    <th className="px-3 py-2.5 text-center">Estado</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {materiasActuales.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="px-3 py-6 text-center text-slate-400">
                        No tienes materias en curso sin calificar.
                      </td>
                    </tr>
                  ) : (
                    materiasActuales.map((m, i) => (
                      <tr key={`act-${m.asignatura_id}-${i}`} className="hover:bg-slate-50/70">
                        <td className="px-3 py-2.5">
                          <p className="font-semibold text-slate-800">{(m as any).nombre || (m as any).asignatura || m.codigo}</p>
                          <p className="text-[10px] text-slate-400">Cód: {m.codigo}</p>
                        </td>
                        <td className="px-3 py-2.5 text-center text-slate-600">
                          {m.gestion} · {(m as any).periodo_nombre || m.periodo}
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono font-bold text-slate-400">
                          {m.nota_final ?? 0}
                        </td>
                        <td className="px-3 py-2.5 text-center">
                          <span className="inline-flex rounded-full bg-amber-50 px-2.5 py-0.5 text-[10px] font-bold text-amber-700">
                            Todavía no se han cargado notas
                          </span>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
