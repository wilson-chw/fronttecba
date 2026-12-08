import { useEffect, useState } from "react";
import { AlertTriangle, BarChart3, Calendar, Phone, RefreshCw } from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  fetchReporteRiesgoAsistencia,
  type ReporteRiesgoAsistenciaResponse,
} from "../api/client";

interface Props {
  periodos: { id: number; nombre: string }[];
  carreras: { id: number; nombre: string }[];
  periodoInicialId?: number;
}

function toIsoDate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function ReporteRiesgoAsistenciaPanel({ periodos, carreras, periodoInicialId }: Props) {
  const [periodoId, setPeriodoId] = useState<number | "">(periodoInicialId || "");
  const [selectedCarreras, setSelectedCarreras] = useState<number[]>([]);
  const [fechaInicio, setFechaInicio] = useState<string>("");
  const [fechaFin, setFechaFin] = useState<string>("");
  const [minFaltas, setMinFaltas] = useState<number>(3);
  const [loading, setLoading] = useState(false);
  const [data, setData] = useState<ReporteRiesgoAsistenciaResponse | null>(null);

  const cargar = async (
    pId = periodoId,
    cIds = selectedCarreras,
    fIni = fechaInicio,
    fFin = fechaFin,
    mFaltas = minFaltas,
  ) => {
    setLoading(true);
    try {
      const resp = await fetchReporteRiesgoAsistencia({
        periodo_academico_id: pId ? Number(pId) : undefined,
        carrera_ids: cIds.length > 0 ? cIds : undefined,
        fecha_inicio: fIni || undefined,
        fecha_fin: fFin || undefined,
        min_faltas: mFaltas,
      });
      setData(resp);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void cargar();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const aplicarPreset = (preset: "hoy" | "semana" | "mes" | "todo") => {
    const hoy = new Date();
    let fIni = "";
    let fFin = "";
    if (preset === "hoy") {
      fIni = toIsoDate(hoy);
      fFin = fIni;
    } else if (preset === "semana") {
      const hace7 = new Date(hoy);
      hace7.setDate(hoy.getDate() - 6);
      fIni = toIsoDate(hace7);
      fFin = toIsoDate(hoy);
    } else if (preset === "mes") {
      const inicioMes = new Date(hoy.getFullYear(), hoy.getMonth(), 1);
      fIni = toIsoDate(inicioMes);
      fFin = toIsoDate(hoy);
    }
    setFechaInicio(fIni);
    setFechaFin(fFin);
    void cargar(periodoId, selectedCarreras, fIni, fFin, minFaltas);
  };

  const toggleCarrera = (id: number) => {
    const next = selectedCarreras.includes(id)
      ? selectedCarreras.filter((x) => x !== id)
      : [...selectedCarreras, id];
    setSelectedCarreras(next);
  };

  return (
    <div className="space-y-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
        <div className="flex items-center gap-2">
          <BarChart3 className="h-5 w-5 text-orange-600" />
          <div>
            <h3 className="text-sm font-bold text-slate-800">
              Análisis de Asistencia por Carrera y Riesgo de Inasistencias
            </h3>
            <p className="text-xs text-slate-500">
              Filtra por período, carreras y rango de fechas (día, semana o mes) para detectar inasistencias críticas.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => void cargar()}
          className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-bold text-white hover:bg-slate-800"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
          Consultar
        </button>
      </div>

      {/* Filtros */}
      <div className="grid grid-cols-1 gap-3 md:grid-cols-4">
        <div>
          <label className="mb-1 block text-[11px] font-bold uppercase text-slate-500">Período</label>
          <select
            value={periodoId}
            onChange={(e) => setPeriodoId(e.target.value ? Number(e.target.value) : "")}
            className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 outline-none focus:border-orange-500"
          >
            <option value="">Todos los períodos</option>
            {periodos.map((p) => (
              <option key={p.id} value={p.id}>
                {p.nombre}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="mb-1 block text-[11px] font-bold uppercase text-slate-500">Desde</label>
          <input
            type="date"
            value={fechaInicio}
            onChange={(e) => setFechaInicio(e.target.value)}
            className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 outline-none focus:border-orange-500"
          />
        </div>

        <div>
          <label className="mb-1 block text-[11px] font-bold uppercase text-slate-500">Hasta</label>
          <input
            type="date"
            value={fechaFin}
            onChange={(e) => setFechaFin(e.target.value)}
            className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 outline-none focus:border-orange-500"
          />
        </div>

        <div>
          <label className="mb-1 block text-[11px] font-bold uppercase text-slate-500">Mín. faltas</label>
          <input
            type="number"
            min={1}
            max={30}
            value={minFaltas}
            onChange={(e) => setMinFaltas(Math.max(1, Number(e.target.value) || 1))}
            className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 outline-none focus:border-orange-500"
          />
        </div>
      </div>

      {/* Presets rápidos y selector de carreras */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="mr-1 inline-flex items-center gap-1 text-[11px] font-bold text-slate-500">
            <Calendar className="h-3.5 w-3.5" /> Rango rápido:
          </span>
          {(
            [
              ["hoy", "Hoy"],
              ["semana", "Últimos 7 días"],
              ["mes", "Este mes"],
              ["todo", "Todo el período"],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => aplicarPreset(key)}
              className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-orange-50 hover:border-orange-200 hover:text-orange-700"
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {carreras.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setSelectedCarreras([])}
            className={`rounded-full px-3 py-1 text-[11px] font-bold transition ${
              selectedCarreras.length === 0
                ? "bg-slate-900 text-white"
                : "bg-slate-100 text-slate-600 hover:bg-slate-200"
            }`}
          >
            Todas las carreras
          </button>
          {carreras.map((c) => {
            const active = selectedCarreras.includes(c.id);
            return (
              <button
                key={c.id}
                type="button"
                onClick={() => toggleCarrera(c.id)}
                className={`rounded-full px-3 py-1 text-[11px] font-semibold transition ${
                  active
                    ? "bg-orange-600 text-white"
                    : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                }`}
              >
                {c.nombre}
              </button>
            );
          })}
        </div>
      )}

      {/* Gráfica por carrera */}
      {data && data.por_carrera.length > 0 ? (
        <div className="rounded-xl border border-slate-100 bg-slate-50/50 p-4">
          <h4 className="mb-3 text-xs font-bold uppercase text-slate-600">
            Comparativa de Asistencia (%) y Faltas por Carrera
          </h4>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.por_carrera} margin={{ top: 10, right: 20, left: 0, bottom: 10 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="carrera_nombre" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Bar dataKey="porcentaje_asistencia" name="% Asistencia" fill="#0d9488" radius={[6, 6, 0, 0]} />
                <Bar dataKey="faltas" name="Faltas" fill="#e11d48" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      ) : (
        <div className="rounded-xl border border-dashed border-slate-200 p-6 text-center text-xs text-slate-400">
          No hay registros de asistencia para los filtros seleccionados.
        </div>
      )}

      {/* Tabla de estudiantes con faltas críticas */}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <h4 className="inline-flex items-center gap-1.5 text-xs font-bold uppercase text-rose-700">
            <AlertTriangle className="h-4 w-4" />
            Estudiantes con ≥ {data?.umbral_aplicado ?? minFaltas} falta(s) ({data?.estudiantes_riesgo.length ?? 0})
          </h4>
        </div>
        <div className="overflow-x-auto rounded-xl border border-slate-200">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 bg-slate-50 text-[10px] font-bold uppercase text-slate-500">
              <tr>
                <th className="px-3 py-2.5">Estudiante</th>
                <th className="px-3 py-2.5">CI</th>
                <th className="px-3 py-2.5">Teléfono</th>
                <th className="px-3 py-2.5">Carrera</th>
                <th className="px-3 py-2.5">Asignatura</th>
                <th className="px-3 py-2.5 text-center">Asist.</th>
                <th className="px-3 py-2.5 text-center">Permisos</th>
                <th className="px-3 py-2.5 text-center">Faltas</th>
                <th className="px-3 py-2.5 text-right">% Asist.</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {!data || data.estudiantes_riesgo.length === 0 ? (
                <tr>
                  <td colSpan={9} className="px-3 py-6 text-center text-slate-400">
                    Ningún estudiante supera el umbral de faltas en este rango.
                  </td>
                </tr>
              ) : (
                data.estudiantes_riesgo.map((est, i) => (
                  <tr key={`${est.estudiante_id}-${est.asignatura_nombre}-${i}`} className="hover:bg-rose-50/30">
                    <td className="px-3 py-2 font-semibold text-slate-800">{est.nombre_completo}</td>
                    <td className="px-3 py-2 font-mono text-slate-600">{est.cedula_identidad}</td>
                    <td className="px-3 py-2 text-slate-600">
                      {est.phone ? (
                        <span className="inline-flex items-center gap-1">
                          <Phone className="h-3 w-3 text-slate-400" />
                          {est.phone}
                        </span>
                      ) : (
                        "—"
                      )}
                    </td>
                    <td className="px-3 py-2 text-slate-600">{est.carrera_nombre}</td>
                    <td className="px-3 py-2 text-slate-700">{est.asignatura_nombre}</td>
                    <td className="px-3 py-2 text-center font-semibold text-emerald-700">{est.presentes}</td>
                    <td className="px-3 py-2 text-center font-semibold text-sky-700">{est.licencias}</td>
                    <td className="px-3 py-2 text-center font-extrabold text-rose-700">{est.faltas}</td>
                    <td className="px-3 py-2 text-right font-bold text-slate-800">{est.porcentaje_asistencia}%</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
