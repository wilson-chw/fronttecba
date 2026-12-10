import { useEffect, useMemo, useState, type ReactNode } from "react";
import { Award, BookOpen, CircleAlert, GraduationCap, RefreshCw, TrendingUp } from "lucide-react";
import {
  ResponsiveContainer,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  Pie,
  PieChart,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { fetchMiKardex, fetchMisCalificacionesParciales, type EstudianteCalificacionParcial, type EstudianteKardexData } from "../../api/client";
import { PageHeader } from "../../components/PageHeader";

const AZUL = "#1e3a5f";
const NARANJA = "#dc661f";
const ESTADOS = [
  { name: "Aprobadas", color: "#10b981" },
  { name: "Reprobadas", color: "#ef4444" },
  { name: "En curso", color: "#f59e0b" },
];

function numero(value: unknown): number | null {
  if (value === null || value === undefined || value === "") return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

export function MiRendimientoPage() {
  const [data, setData] = useState<EstudianteKardexData | null>(null);
  const [calificaciones, setCalificaciones] = useState<EstudianteCalificacionParcial[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [periodoFiltro, setPeriodoFiltro] = useState("Todos");

  const cargar = async () => {
    setLoading(true);
    setError("");
    try {
      const [kardex, notas] = await Promise.all([
        fetchMiKardex(),
        fetchMisCalificacionesParciales().catch(() => ({ items: [] as EstudianteCalificacionParcial[] })),
      ]);
      setData(kardex);
      setCalificaciones(notas.items || []);
    } catch {
      setError("No se pudo cargar tu rendimiento académico. Intenta actualizar la información.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { void cargar(); }, []);

  const metricas = useMemo(() => {
    const notasPorMateria = new Map<string, number>();
    calificaciones.forEach((item) => {
      const nota = numero(item.nota_final ?? item.nota_final_total);
      if (nota !== null && nota > 0 && !notasPorMateria.has(item.asignatura_nombre)) {
        notasPorMateria.set(item.asignatura_nombre, nota);
      }
    });
    const definitivas = Array.from(notasPorMateria.values())
      .filter((nota): nota is number => nota !== null && nota > 0);
    const resumen = data?.resumen;
    const aprobadas = resumen?.aprobadas_count || 0;
    const reprobadas = resumen?.reprobadas_count || 0;
    const enCurso = resumen?.en_curso_count || 0;
    const totalPlan = resumen?.total_materias || 0;
    return {
      promedio: definitivas.length ? definitivas.reduce((sum, nota) => sum + nota, 0) / definitivas.length : null,
      aprobadas,
      reprobadas,
      enCurso,
      totalPlan,
      avance: totalPlan ? Math.min(100, (aprobadas / totalPlan) * 100) : 0,
    };
  }, [data, calificaciones]);

  const periodosDisponibles = useMemo(() => {
    const map = new Map<string, string>();
    calificaciones.forEach((item) => {
      const etiqueta = [item.periodo_nombre, item.gestion].filter(Boolean).join(" · ");
      if (etiqueta) map.set(etiqueta, etiqueta);
    });
    return Array.from(map.values());
  }, [calificaciones]);

  const calificacionesFiltradas = useMemo(() => calificaciones.filter((item) =>
    periodoFiltro === "Todos" || [item.periodo_nombre, item.gestion].filter(Boolean).join(" · ") === periodoFiltro), [calificaciones, periodoFiltro]);

  const evolucion = useMemo(() => {
    const grupos = new Map<string, { nombre: string; orden: number; notas: number[] }>();
    calificaciones.forEach((item) => {
      const nota = numero(item.nota_final ?? item.nota_final_total);
      if (nota === null || nota <= 0) return;
      const nombrePeriodo = item.periodo_nombre || "Período sin nombre";
      const gestion = String(item.gestion || "");
      const key = [nombrePeriodo, gestion].filter(Boolean).join(" · ");
      const fechaOrden = Number(gestion) * 100 + (nombrePeriodo.toLowerCase().includes("ii") ? 2 : 1);
      if (!grupos.has(key)) grupos.set(key, { nombre: key, orden: fechaOrden || 0, notas: [] });
      grupos.get(key)!.notas.push(nota);
    });
    return Array.from(grupos.values()).sort((a, b) => a.orden - b.orden).map((grupo) => ({
      periodo: grupo.nombre,
      promedio: Math.round((grupo.notas.reduce((sum, nota) => sum + nota, 0) / grupo.notas.length) * 10) / 10,
    }));
  }, [calificaciones]);

  const porMateria = useMemo(() => calificacionesFiltradas
    .filter((item) => numero(item.nota_final ?? item.nota_final_total) !== null && Number(item.nota_final ?? item.nota_final_total) > 0)
    .map((item) => ({
      nombre: item.asignatura_nombre,
      nota: numero(item.nota_final ?? item.nota_final_total) || 0,
    }))
    .sort((a, b) => a.nota - b.nota), [calificacionesFiltradas]);

  const distribucion = [
    { name: "Aprobadas", value: metricas.aprobadas, color: ESTADOS[0].color },
    { name: "Reprobadas", value: metricas.reprobadas, color: ESTADOS[1].color },
    { name: "En curso", value: metricas.enCurso, color: ESTADOS[2].color },
  ].filter((item) => item.value > 0);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Portal del estudiante"
        title="Mi rendimiento académico"
        description="Revisa tus promedios, resultados por materia y avance en tu carrera."
        action={<button type="button" onClick={() => void cargar()} disabled={loading} className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-bold text-slate-700 shadow-sm hover:bg-slate-50 disabled:opacity-60">
          <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} /> Actualizar
        </button>}
      />

      {error && <div className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700"><CircleAlert className="h-4 w-4" />{error}</div>}

      {loading && !data ? <div className="rounded-2xl border border-slate-200 bg-white p-12 text-center text-sm text-slate-400">Cargando rendimiento académico...</div> : data && <>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <Indicador titulo="Promedio general" valor={metricas.promedio === null ? "—" : metricas.promedio.toFixed(1)} detalle="Sobre 100 · materias con nota registrada" icono={<TrendingUp />} tono="orange" />
          <Indicador titulo="Materias aprobadas" valor={metricas.aprobadas} detalle="Resultados aprobados" icono={<Award />} tono="green" />
          <Indicador titulo="Materias reprobadas" valor={metricas.reprobadas} detalle="Resultados no aprobados" icono={<BookOpen />} tono="red" />
          <Indicador titulo="Materias en curso" valor={metricas.enCurso} detalle="Inscripciones actuales" icono={<GraduationCap />} tono="blue" />
        </div>

        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
            <div><h2 className="text-base font-black text-slate-800">Evolución del rendimiento académico</h2><p className="mt-1 text-xs text-slate-500">Promedio de notas finales registradas en cada período.</p></div>
            <span className="rounded-lg bg-blue-50 px-3 py-1.5 text-xs font-bold text-blue-900">{evolucion.length} períodos</span>
          </div>
          <div className="h-72 w-full">
            {evolucion.length ? <ResponsiveContainer width="100%" height="100%"><LineChart data={evolucion} margin={{ top: 12, right: 16, left: 0, bottom: 12 }}>
              <CartesianGrid stroke="#e2e8f0" strokeDasharray="4 4" vertical={false} /><XAxis dataKey="periodo" tick={{ fontSize: 11, fill: "#64748b" }} tickLine={false} axisLine={false} interval={0} angle={-12} height={55} /><YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: "#64748b" }} tickLine={false} axisLine={false} /><Tooltip formatter={(value) => [`${value} / 100`, "Promedio"]} contentStyle={{ borderRadius: 12, border: "1px solid #e2e8f0", fontSize: 12 }} /><Line type="monotone" dataKey="promedio" stroke={AZUL} strokeWidth={3} activeDot={{ r: 6, fill: NARANJA }} dot={{ r: 4, fill: NARANJA, strokeWidth: 2, stroke: "white" }} />
            </LineChart></ResponsiveContainer> : <EstadoVacio texto="Aún no hay notas finales suficientes para mostrar la evolución." />}
          </div>
        </section>

        <div className="grid grid-cols-1 gap-6 xl:grid-cols-[1.6fr_1fr]">
          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3"><div><h2 className="text-base font-black text-slate-800">Calificaciones por materia</h2><p className="mt-1 text-xs text-slate-500">Notas finales registradas, ordenadas de menor a mayor.</p></div>
              <select aria-label="Filtrar por período" value={periodoFiltro} onChange={(event) => setPeriodoFiltro(event.target.value)} className="max-w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 outline-none focus:border-teal-500"><option value="Todos">Todos los períodos</option>{periodosDisponibles.map((periodo) => <option key={periodo} value={periodo}>{periodo}</option>)}</select>
            </div>
            <div className="h-80 w-full">{porMateria.length ? <ResponsiveContainer width="100%" height="100%"><BarChart data={porMateria} layout="vertical" margin={{ top: 4, right: 16, left: 8, bottom: 4 }}>
              <CartesianGrid stroke="#e2e8f0" strokeDasharray="4 4" horizontal={false} /><XAxis type="number" domain={[0, 100]} tick={{ fontSize: 10, fill: "#64748b" }} tickLine={false} axisLine={false} /><YAxis type="category" dataKey="nombre" width={145} tick={{ fontSize: 10, fill: "#475569" }} tickLine={false} axisLine={false} /><Tooltip formatter={(value) => [`${value} / 100`, "Nota final"]} contentStyle={{ borderRadius: 12, border: "1px solid #e2e8f0", fontSize: 12 }} /><Bar dataKey="nota" radius={[0, 7, 7, 0]} barSize={18}>{porMateria.map((item, index) => <Cell key={`${item.nombre}-${index}`} fill={item.nota >= 51 ? "#10b981" : NARANJA} />)}</Bar>
            </BarChart></ResponsiveContainer> : <EstadoVacio texto="No hay notas finales registradas para este filtro." />}</div>
          </section>

          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
            <div className="mb-2"><h2 className="text-base font-black text-slate-800">Distribución de materias</h2><p className="mt-1 text-xs text-slate-500">Situación actual en tu historial académico.</p></div>
            <div className="relative h-64">{distribucion.length ? <ResponsiveContainer width="100%" height="100%"><PieChart><Pie data={distribucion} dataKey="value" nameKey="name" cx="50%" cy="50%" innerRadius={62} outerRadius={92} paddingAngle={3} stroke="white" strokeWidth={3}>{distribucion.map((item) => <Cell key={item.name} fill={item.color} />)}</Pie><Tooltip contentStyle={{ borderRadius: 12, border: "1px solid #e2e8f0", fontSize: 12 }} /></PieChart></ResponsiveContainer> : <EstadoVacio texto="Todavía no hay materias registradas." />}
              {distribucion.length > 0 && <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center"><span className="text-2xl font-black text-slate-800">{metricas.aprobadas + metricas.reprobadas + metricas.enCurso}</span><span className="text-[10px] font-bold uppercase tracking-wide text-slate-400">materias</span></div>}
            </div>
            <div className="space-y-3">{ESTADOS.map((estado, index) => { const valor = [metricas.aprobadas, metricas.reprobadas, metricas.enCurso][index]; return <div key={estado.name} className="flex items-center justify-between text-xs"><span className="flex items-center gap-2 font-semibold text-slate-600"><span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: estado.color }} />{estado.name}</span><span className="font-black text-slate-800">{valor}</span></div>; })}</div>
          </section>
        </div>

        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
          <div className="mb-5 flex items-start justify-between gap-4"><div><h2 className="text-base font-black text-slate-800">Progreso académico de la carrera</h2><p className="mt-1 text-xs text-slate-500">Avance calculado con materias únicas aprobadas respecto al plan curricular.</p></div><span className="rounded-xl bg-orange-50 px-3 py-2 text-lg font-black text-orange-700">{metricas.avance.toFixed(1)}%</span></div>
          <div className="h-3 overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full transition-all" style={{ width: `${metricas.avance}%`, background: `linear-gradient(90deg, ${AZUL}, ${NARANJA})` }} /></div>
          <div className="mt-3 flex flex-wrap justify-between gap-2 text-xs font-semibold text-slate-500"><span>{metricas.aprobadas} aprobadas</span><span>{metricas.totalPlan} materias en el plan</span></div>
        </section>
      </>}
    </div>
  );
}

function Indicador({ titulo, valor, detalle, icono, tono }: { titulo: string; valor: string | number; detalle: string; icono: ReactNode; tono: "orange" | "green" | "red" | "blue" }) {
  const themes = {
    orange: { icon: "bg-orange-50 text-orange-600", accent: "border-t-orange-500" },
    green: { icon: "bg-emerald-50 text-emerald-600", accent: "border-t-emerald-500" },
    red: { icon: "bg-red-50 text-red-600", accent: "border-t-red-500" },
    blue: { icon: "bg-blue-50 text-blue-800", accent: "border-t-blue-900" },
  };
  return <article className={`rounded-2xl border border-slate-200 border-t-[3px] ${themes[tono].accent} bg-white p-5 shadow-sm`}>
    <div className="flex items-start justify-between gap-3"><div><p className="text-xs font-bold text-slate-500">{titulo}</p><p className="mt-2 text-3xl font-black tracking-tight text-slate-900">{valor}</p></div><span className={`rounded-xl p-2.5 ${themes[tono].icon}`}>{icono}</span></div>
    <p className="mt-3 text-[11px] leading-4 text-slate-400">{detalle}</p>
  </article>;
}

function EstadoVacio({ texto }: { texto: string }) {
  return <div className="flex h-full min-h-48 items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50/60 px-6 text-center text-sm text-slate-400">{texto}</div>;
}
