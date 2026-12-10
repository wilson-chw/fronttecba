import { useEffect, useMemo, useState } from "react";
import { Award, BookOpen, RefreshCw } from "lucide-react";
import {
  fetchMiKardex,
  fetchMisCalificacionesParciales,
  type EstudianteCalificacionParcial,
  type EstudianteKardexData,
} from "../../api/client";
import { PageHeader } from "../../components/PageHeader";

export function MisCalificacionesPage() {
  const [data, setData] = useState<EstudianteKardexData | null>(null);
  const [parciales, setParciales] = useState<EstudianteCalificacionParcial[]>([]);
  const [loading, setLoading] = useState(true);
  const [gestionFiltro, setGestionFiltro] = useState("Todas");

  const cargar = async () => {
    setLoading(true);
    try {
      const [kardex, calificaciones] = await Promise.all([
        fetchMiKardex(),
        fetchMisCalificacionesParciales().catch(() => ({ items: [] })),
      ]);
      setData(kardex);
      setParciales(calificaciones.items || []);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { void cargar(); }, []);

  const periodos = useMemo(() => {
    const grouped = new Map<string, { nombre: string; gestion: string; items: EstudianteCalificacionParcial[] }>();
    parciales.forEach((item) => {
      const gestion = String(item.gestion || "");
      if (gestionFiltro !== "Todas" && gestion !== gestionFiltro) return;
      const key = `${gestion}|${item.periodo_nombre}`;
      if (!grouped.has(key)) grouped.set(key, { nombre: item.periodo_nombre, gestion, items: [] });
      grouped.get(key)!.items.push(item);
    });
    return Array.from(grouped.values());
  }, [parciales, gestionFiltro]);

  const historicas = useMemo(() => (data?.materias || []).filter((m) =>
    (m as any).es_extra && (gestionFiltro === "Todas" || String(m.gestion) === gestionFiltro)), [data, gestionFiltro]);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Portal Estudiante"
        title="Mis Calificaciones"
        description="Consulta las materias que cursas y el historial de notas de cada período académico."
        action={<div className="flex items-center gap-2">
          <select value={gestionFiltro} onChange={(e) => setGestionFiltro(e.target.value)} className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 outline-none focus:border-teal-500">
            <option value="Todas">Todas las gestiones</option>
            {(data?.gestiones_disponibles || []).map((g) => <option key={g} value={g}>Gestión {g}</option>)}
          </select>
          <button type="button" onClick={() => void cargar()} className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50">
            <RefreshCw className="h-3.5 w-3.5" /> Actualizar
          </button>
        </div>}
      />

      {loading ? <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-400">Cargando calificaciones...</div> : (
        <>
          {periodos.length === 0 && historicas.length === 0 ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">No hay materias ni calificaciones registradas para esta gestión.</div>
          ) : <>
            {periodos.map((periodo) => (
              <section key={`${periodo.gestion}-${periodo.nombre}`} className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
                <div className="flex items-center justify-between border-b border-slate-100 bg-slate-50 px-5 py-4">
                  <div className="flex items-center gap-2"><BookOpen className="h-4 w-4 text-teal-600" />
                    <h2 className="text-sm font-bold text-slate-800">{periodo.nombre}{periodo.gestion ? ` · ${periodo.gestion}` : ""}</h2>
                  </div>
                  <span className="text-xs font-semibold text-slate-500">{periodo.items.length} materias</span>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[760px] text-left text-xs">
                    <thead className="border-b border-slate-200 text-[10px] font-bold uppercase text-slate-500"><tr>
                      <th className="px-4 py-3">Materia</th><th className="px-3 py-3 text-right">1.er parcial</th><th className="px-3 py-3 text-right">2.º parcial</th><th className="px-3 py-3 text-right">3.er parcial</th><th className="px-3 py-3 text-right">Examen final</th><th className="px-3 py-3 text-right">Instancia</th><th className="px-4 py-3 text-right">Nota final</th>
                    </tr></thead>
                    <tbody className="divide-y divide-slate-100">{periodo.items.map((p, index) => (
                      <tr
                        key={p.inscripcion_id ?? p.oferta_asignatura_id ?? `${periodo.gestion}-${periodo.nombre}-${p.asignatura_codigo}-${index}`}
                        className="hover:bg-slate-50/70"
                      >
                        <td className="px-4 py-3"><p className="font-semibold text-slate-800">{p.asignatura_nombre}</p><p className="text-[10px] text-slate-400">{p.asignatura_codigo} · {p.carrera_nombre}</p></td>
                        {[p.p1_total, p.p2_total, p.p3_total, p.ef_total, p.segunda_instancia].map((nota, i) => <td key={i} className="px-3 py-3 text-right font-mono text-slate-700">{nota ?? "—"}</td>)}
                        <td className="px-4 py-3 text-right font-mono font-bold text-slate-900">{p.nota_final ?? p.nota_final_total ?? "—"}</td>
                      </tr>
                    ))}</tbody>
                  </table>
                </div>
              </section>
            ))}

            {historicas.length > 0 && <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
              <div className="flex items-center gap-2 border-b border-slate-100 bg-slate-50 px-5 py-4"><Award className="h-4 w-4 text-teal-600" /><h2 className="text-sm font-bold text-slate-800">Notas históricas</h2></div>
              <div className="overflow-x-auto"><table className="w-full text-left text-xs"><thead className="border-b border-slate-200 text-[10px] font-bold uppercase text-slate-500"><tr><th className="px-4 py-3">Materia</th><th className="px-3 py-3">Período</th><th className="px-4 py-3 text-right">Nota final</th><th className="px-4 py-3 text-center">Estado</th></tr></thead>
                <tbody className="divide-y divide-slate-100">{historicas.map((m, i) => <tr key={`${m.asignatura_id}-${m.gestion}-${i}`}><td className="px-4 py-3 font-semibold text-slate-800">{(m as any).nombre || m.codigo}</td><td className="px-3 py-3 text-slate-600">{m.periodo} · {m.gestion}</td><td className="px-4 py-3 text-right font-mono font-bold">{m.nota_final ?? "—"}</td><td className="px-4 py-3 text-center">{m.estado}</td></tr>)}</tbody>
              </table></div>
            </section>}
          </>}
        </>
      )}
    </div>
  );
}
