import { useEffect, useMemo, useState } from "react";
import { BookOpen, RefreshCw } from "lucide-react";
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
  const [periodoFiltro, setPeriodoFiltro] = useState("Todos");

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

  const calificaciones = useMemo(() => {
    const kardexMaterias = data?.materias || [];
    const getIdentity = (nombre: string, periodo: string, gestion: string) =>
      [nombre, periodo, gestion].map((value) => value.trim().toLowerCase()).join("|");
    const items = parciales.map((item) => {
      const materiaKardex = kardexMaterias.find((materia) =>
        item.inscripcion_id != null && materia.inscripcion_id === item.inscripcion_id);
      return {
        ...item,
        nota_final: item.nota_final ?? item.nota_final_total ?? materiaKardex?.nota_final ?? null,
        nota_final_total: item.nota_final_total ?? materiaKardex?.nota_final ?? null,
        segunda_instancia: item.segunda_instancia ?? materiaKardex?.instancia ?? null,
        observacion: item.observacion ?? materiaKardex?.estado ?? null,
      };
    });
    const identities = new Set(items.map((item) =>
      getIdentity(item.asignatura_nombre, item.periodo_nombre, String(item.gestion || ""))));
    const inscripcionIds = new Set(items.map((item) => item.inscripcion_id).filter((id): id is number => id != null));

    kardexMaterias.forEach((materia) => {
      if (materia.estado === "En curso") return;
      if (materia.inscripcion_id != null && inscripcionIds.has(materia.inscripcion_id)) return;
      const nombre = materia.nombre ?? materia.materia ?? materia.codigo;
      const periodo = materia.periodo_nombre ?? materia.periodo ?? "Período sin nombre";
      const gestion = String(materia.gestion || "");
      const identity = getIdentity(nombre, periodo, gestion);
      if (identities.has(identity)) return;
      identities.add(identity);
      if (materia.inscripcion_id != null) inscripcionIds.add(materia.inscripcion_id);
      items.push({
        inscripcion_id: materia.inscripcion_id ?? undefined,
        oferta_asignatura_id: null,
        asignatura_nombre: nombre,
        asignatura_codigo: materia.codigo,
        carrera_nombre: materia.carrera_nombre ?? data?.estudiante.carrera_nombre ?? "—",
        periodo_nombre: periodo,
        gestion,
        p1_total: null,
        p2_total: null,
        p3_total: null,
        ef_total: null,
        nota_final_total: materia.nota_final ?? null,
        segunda_instancia: materia.instancia ?? null,
        nota_final: materia.nota_final ?? null,
        observacion: materia.estado,
      });
    });

    return items;
  }, [data, parciales]);

  const periodosDisponibles = useMemo(() => {
    const disponibles = new Map<string, { key: string; gestion: string; nombre: string; etiqueta: string }>();
    calificaciones.forEach((item) => {
      const gestion = String(item.gestion || "");
      const nombre = item.periodo_nombre || "Período sin nombre";
      const key = `${gestion}|${nombre}`;
      if (!disponibles.has(key)) {
        disponibles.set(key, {
          key,
          gestion,
          nombre,
          etiqueta: [nombre, gestion].filter(Boolean).join(" · "),
        });
      }
    });
    return Array.from(disponibles.values()).sort((a, b) =>
      b.gestion.localeCompare(a.gestion) || a.nombre.localeCompare(b.nombre));
  }, [calificaciones]);

  const periodos = useMemo(() => {
    const grouped = new Map<string, { nombre: string; gestion: string; items: EstudianteCalificacionParcial[] }>();
    calificaciones.forEach((item) => {
      const gestion = String(item.gestion || "");
      const key = `${gestion}|${item.periodo_nombre}`;
      if (periodoFiltro !== "Todos" && key !== periodoFiltro) return;
      if (!grouped.has(key)) grouped.set(key, { nombre: item.periodo_nombre, gestion, items: [] });
      grouped.get(key)!.items.push(item);
    });
    return Array.from(grouped.values()).map((periodo) => {
      const notasFinales = periodo.items
        .map((item) => item.nota_final ?? item.nota_final_total)
        .filter((nota): nota is number => nota !== null && nota !== undefined && Number.isFinite(nota));
      return {
        ...periodo,
        promedio: notasFinales.length
          ? notasFinales.reduce((total, nota) => total + nota, 0) / notasFinales.length
          : null,
      };
    });
  }, [calificaciones, periodoFiltro]);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Portal Estudiante"
        title="Mis Calificaciones"
        description="Consulta las materias actuales y cursadas anteriormente, con sus notas por período académico."
        action={<div className="flex items-center gap-2">
          <select aria-label="Filtrar por gestión y período" value={periodoFiltro} onChange={(e) => setPeriodoFiltro(e.target.value)} className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 outline-none focus:border-teal-500">
            <option value="Todos">Todo el historial</option>
            {periodosDisponibles.map((periodo) => <option key={periodo.key} value={periodo.key}>{periodo.etiqueta}</option>)}
          </select>
          <button type="button" onClick={() => void cargar()} className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50">
            <RefreshCw className="h-3.5 w-3.5" /> Actualizar
          </button>
        </div>}
      />

      {loading ? <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-400">Cargando calificaciones...</div> : (
        <>
          {periodos.length === 0 ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">No hay materias ni calificaciones registradas para este período.</div>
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
                        <td className="px-4 py-3"><p className="font-semibold text-slate-800">{p.asignatura_nombre}</p><p className="text-[10px] text-slate-400">{p.asignatura_codigo} · {p.carrera_nombre}{p.observacion ? ` · ${p.observacion}` : ""}</p></td>
                        {[p.p1_total, p.p2_total, p.p3_total, p.ef_total, p.segunda_instancia].map((nota, i) => <td key={i} className="px-3 py-3 text-right font-mono text-slate-700">{nota ?? "—"}</td>)}
                        <td className="px-4 py-3 text-right font-mono font-bold text-slate-900">{p.nota_final ?? p.nota_final_total ?? "—"}</td>
                      </tr>
                    ))}</tbody>
                    <tfoot className="border-t border-slate-200 bg-slate-50">
                      <tr>
                        <td colSpan={6} className="px-4 py-3 text-right font-bold text-slate-600">Promedio del período</td>
                        <td className="px-4 py-3 text-right font-mono font-bold text-slate-900">{periodo.promedio === null ? "—" : periodo.promedio.toFixed(2)}</td>
                      </tr>
                    </tfoot>
                  </table>
                </div>
              </section>
            ))}

          </>}
        </>
      )}
    </div>
  );
}
