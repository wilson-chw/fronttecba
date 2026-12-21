import { useEffect, useMemo, useState } from "react";
import { MultiSelectDropdown } from "./MultiSelectDropdown";
import { AlertTriangle, BarChart3, Calendar, Eye, Phone, RefreshCw, X } from "lucide-react";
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
  periodos: { id: number; nombre: string; modalidad_academica_id?: number | null; modalidad_nombre?: string | null }[];
  carreras: { id: number; nombre: string; modalidad_academica_id?: number | null; modalidad_nombre?: string | null }[];
  periodoInicialId?: number;
}

function toIsoDate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function ReporteRiesgoAsistenciaPanel({ periodos, carreras, periodoInicialId }: Props) {
  const [periodoIds, setPeriodoIds] = useState<number[]>(periodoInicialId ? [periodoInicialId] : []);
  const [selectedCarreras, setSelectedCarreras] = useState<number[]>([]);
  const [fechaInicio, setFechaInicio] = useState<string>("");
  const [fechaFin, setFechaFin] = useState<string>("");
  const [minFaltas, setMinFaltas] = useState<number>(3);
  const [loading, setLoading] = useState(false);
  const [data, setData] = useState<ReporteRiesgoAsistenciaResponse | null>(null);
  const [detalleEstudianteId, setDetalleEstudianteId] = useState<number | null>(null);

  // Gráfica Comparativa 2 (filtros independientes)
  const [comp2PeriodoIds, setComp2PeriodoIds] = useState<number[]>([]);
  const [comp2Carreras, setComp2Carreras] = useState<number[]>([]);
  const [comp2FechaInicio, setComp2FechaInicio] = useState<string>("");
  const [comp2FechaFin, setComp2FechaFin] = useState<string>("");
  const [comp2MinFaltas, setComp2MinFaltas] = useState<number>(3);
  const [comp2Loading, setComp2Loading] = useState(false);
  const [comp2Data, setComp2Data] = useState<ReporteRiesgoAsistenciaResponse | null>(null);

  const etiquetaPeriodo = (periodoSeleccionadoIds: number[]) => {
    if (periodoSeleccionadoIds.length === 0) return "Todos los períodos";
    const nombres = periodos
      .filter((periodo) => periodoSeleccionadoIds.includes(periodo.id))
      .map((periodo) => periodo.nombre);
    return nombres.length > 0 ? nombres.join(", ") : "Período seleccionado";
  };

  const carrerasConAsistenciaIds = useMemo(
    () => new Set((data?.por_carrera || []).map((item) => item.carrera_id).filter((id): id is number => id !== null)),
    [data],
  );
  const carrerasDelPeriodo = useMemo(
    () => carreras.filter((carrera) => carrerasConAsistenciaIds.has(carrera.id)),
    [carreras, carrerasConAsistenciaIds],
  );
  const comp2CarrerasConAsistenciaIds = useMemo(
    () =>
      new Set(
        (comp2Data?.por_carrera || [])
          .map((item) => item.carrera_id)
          .filter((id): id is number => id !== null),
      ),
    [comp2Data],
  );
  const comp2CarrerasDelPeriodo = useMemo(
    () => carreras.filter((carrera) => comp2CarrerasConAsistenciaIds.has(carrera.id)),
    [carreras, comp2CarrerasConAsistenciaIds],
  );
  const porCarreraGrafica1 = useMemo(
    () =>
      (data?.por_carrera || []).filter(
        (item) => selectedCarreras.length === 0 || (item.carrera_id !== null && selectedCarreras.includes(item.carrera_id)),
      ),
    [data, selectedCarreras],
  );
  const porCarreraGrafica2 = useMemo(
    () =>
      (comp2Data?.por_carrera || []).filter(
        (item) => comp2Carreras.length === 0 || (item.carrera_id !== null && comp2Carreras.includes(item.carrera_id)),
      ),
    [comp2Data, comp2Carreras],
  );

  useEffect(() => {
    setSelectedCarreras((current) => {
      const valid = current.filter((id) => carrerasConAsistenciaIds.has(id));
      return valid.length === current.length ? current : valid;
    });
  }, [carrerasConAsistenciaIds]);

  useEffect(() => {
    setComp2Carreras((current) => {
      const valid = current.filter((id) => comp2CarrerasConAsistenciaIds.has(id));
      return valid.length === current.length ? current : valid;
    });
  }, [comp2CarrerasConAsistenciaIds]);

  const estudiantesAgrupados = useMemo(() => {
    const list = data?.estudiantes_riesgo || [];
    const map = new Map<number, {
      estudiante_id: number;
      nombre_completo: string;
      cedula_identidad: string;
      phone: string;
      carrera_nombre: string;
      presentes: number;
      licencias: number;
      faltas: number;
      total_sesiones: number;
      materias: typeof list;
    }>();
    for (const item of list) {
      const cur = map.get(item.estudiante_id);
      if (!cur) {
        map.set(item.estudiante_id, {
          estudiante_id: item.estudiante_id,
          nombre_completo: item.nombre_completo,
          cedula_identidad: item.cedula_identidad,
          phone: item.phone,
          carrera_nombre: item.carrera_nombre,
          presentes: item.presentes,
          licencias: item.licencias,
          faltas: item.faltas,
          total_sesiones: item.total_sesiones,
          materias: [item],
        });
      } else {
        cur.presentes += item.presentes;
        cur.licencias += item.licencias;
        cur.faltas += item.faltas;
        cur.total_sesiones += item.total_sesiones;
        cur.materias.push(item);
      }
    }
    return Array.from(map.values()).sort((a, b) => b.faltas - a.faltas);
  }, [data]);

  const estudianteDetalle = useMemo(
    () => estudiantesAgrupados.find((e) => e.estudiante_id === detalleEstudianteId) || null,
    [estudiantesAgrupados, detalleEstudianteId],
  );

  const cargar = async (
    pIds = periodoIds,
    cIds = selectedCarreras,
    fIni = fechaInicio,
    fFin = fechaFin,
    mFaltas = minFaltas,
  ) => {
    setLoading(true);
    try {
      const resp = await fetchReporteRiesgoAsistencia({
        periodo_ids: pIds.length > 0 ? pIds : undefined,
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
    void cargar(periodoIds, selectedCarreras, fechaInicio, fechaFin, minFaltas);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [periodoIds, selectedCarreras, fechaInicio, fechaFin, minFaltas]);

  const cargarComparativa2 = async () => {
    setComp2Loading(true);
    try {
      const resp = await fetchReporteRiesgoAsistencia({
        periodo_ids: comp2PeriodoIds.length > 0 ? comp2PeriodoIds : undefined,
        carrera_ids: comp2Carreras.length > 0 ? comp2Carreras : undefined,
        fecha_inicio: comp2FechaInicio || undefined,
        fecha_fin: comp2FechaFin || undefined,
        min_faltas: comp2MinFaltas,
      });
      setComp2Data(resp);
    } catch {
      setComp2Data(null);
    } finally {
      setComp2Loading(false);
    }
  };

  useEffect(() => {
    void cargarComparativa2();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [comp2PeriodoIds, comp2Carreras, comp2FechaInicio, comp2FechaFin, comp2MinFaltas]);

  const obtenerRangoPreset = (preset: "hoy" | "semana" | "mes" | "todo") => {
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
    return { fIni, fFin };
  };

  const aplicarPreset = (preset: "hoy" | "semana" | "mes" | "todo") => {
    const { fIni, fFin } = obtenerRangoPreset(preset);
    setFechaInicio(fIni);
    setFechaFin(fFin);
    void cargar(periodoIds, selectedCarreras, fIni, fFin, minFaltas);
  };

  const aplicarComp2Preset = (preset: "hoy" | "semana" | "mes" | "todo") => {
    const { fIni, fFin } = obtenerRangoPreset(preset);
    setComp2FechaInicio(fIni);
    setComp2FechaFin(fFin);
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
      </div>

      {/* 2 Gráficas Comparativas por Carrera */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        {/* Gráfica Comparativa 1 */}
        <div className="space-y-3 rounded-xl border border-slate-100 bg-slate-50/50 p-4">
          <div className="flex items-center justify-between gap-2">
            <h4 className="text-xs font-bold uppercase text-slate-600">
              Gráfica Comparativa 1 · Asistencia (%) y Faltas
            </h4>
            <button
              type="button"
              onClick={() => void cargar()}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-slate-900 px-3 py-2 text-xs font-bold text-white hover:bg-slate-800"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
              Consultar
            </button>
          </div>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-[11px] font-bold uppercase text-slate-500">Período (1 o más)</label>
              <MultiSelectDropdown
                options={periodos.map((p) => ({ id: p.id, label: p.nombre }))}
                selected={periodoIds}
                onChange={(next) => {
                  setPeriodoIds(next.map(Number));
                  setSelectedCarreras([]);
                }}
                placeholder="Todos los períodos"
              />
            </div>
            <label className="block text-[11px] font-bold uppercase text-slate-500">
              Desde
              <input
                type="date"
                value={fechaInicio}
                onChange={(e) => setFechaInicio(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 outline-none focus:border-orange-500"
              />
            </label>
            <label className="block text-[11px] font-bold uppercase text-slate-500">
              Hasta
              <input
                type="date"
                value={fechaFin}
                onChange={(e) => setFechaFin(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 outline-none focus:border-orange-500"
              />
            </label>
            <label className="block text-[11px] font-bold uppercase text-slate-500">
              Mín. faltas
              <input
                type="number"
                min={1}
                max={30}
                value={minFaltas}
                onChange={(e) => setMinFaltas(Math.max(1, Number(e.target.value) || 1))}
                className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 outline-none focus:border-orange-500"
              />
            </label>
          </div>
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
                className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:border-orange-200 hover:bg-orange-50 hover:text-orange-700"
              >
                {label}
              </button>
            ))}
          </div>
          {carrerasDelPeriodo.length > 0 ? (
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
                Todas las carreras ({carrerasDelPeriodo.length})
              </button>
              {carrerasDelPeriodo.map((c) => {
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
          ) : data ? (
            <p className="text-[11px] text-slate-400">
              No hay carreras con registros de asistencia para estos filtros.
            </p>
          ) : null}
          {porCarreraGrafica1.length > 0 ? (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={porCarreraGrafica1} margin={{ top: 10, right: 20, left: 0, bottom: 10 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="carrera_nombre" tick={{ fontSize: 10 }} />
                  <YAxis tick={{ fontSize: 11 }} />
                  <Tooltip
                    labelFormatter={(label) =>
                      `${String(label)} · Período: ${etiquetaPeriodo(periodoIds)}`
                    }
                  />
                  <Legend wrapperStyle={{ fontSize: 12 }} />
                  <Bar dataKey="porcentaje_asistencia" name="% Asistencia" fill="#0d9488" radius={[6, 6, 0, 0]} maxBarSize={44} minPointSize={4} />
                  <Bar dataKey="faltas" name="Faltas" fill="#e11d48" radius={[6, 6, 0, 0]} maxBarSize={44} minPointSize={4} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="flex h-64 items-center justify-center rounded-xl border border-dashed border-slate-200 text-center text-xs text-slate-400">
              No hay registros de asistencia para los filtros seleccionados.
            </div>
          )}
        </div>

        {/* Gráfica Comparativa 2 */}
        <div className="rounded-xl border border-slate-100 bg-slate-50/50 p-4 space-y-3">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <h4 className="text-xs font-bold uppercase text-slate-600">
              Gráfica Comparativa 2 · Asistencia (%) y Faltas
            </h4>
            <button
              type="button"
              onClick={() => void cargarComparativa2()}
              className="inline-flex shrink-0 items-center gap-1.5 self-start rounded-xl bg-slate-900 px-3 py-2 text-xs font-bold text-white hover:bg-slate-800 sm:self-auto"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${comp2Loading ? "animate-spin" : ""}`} />
              Consultar
            </button>
          </div>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-[11px] font-bold uppercase text-slate-500">Período (1 o más)</label>
              <MultiSelectDropdown
                options={periodos.map((p) => ({ id: p.id, label: p.nombre }))}
                selected={comp2PeriodoIds}
                onChange={(next) => {
                  setComp2PeriodoIds(next.map(Number));
                  setComp2Carreras([]);
                }}
                placeholder="Todos los períodos"
              />
            </div>
            <label className="block text-[11px] font-bold uppercase text-slate-500">
              Desde
              <input
                type="date"
                value={comp2FechaInicio}
                onChange={(e) => setComp2FechaInicio(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 outline-none focus:border-orange-500"
              />
            </label>
            <label className="block text-[11px] font-bold uppercase text-slate-500">
              Hasta
              <input
                type="date"
                value={comp2FechaFin}
                onChange={(e) => setComp2FechaFin(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 outline-none focus:border-orange-500"
              />
            </label>
            <label className="block text-[11px] font-bold uppercase text-slate-500">
              Mín. faltas
              <input
                type="number"
                min={1}
                max={30}
                value={comp2MinFaltas}
                onChange={(e) => setComp2MinFaltas(Math.max(1, Number(e.target.value) || 1))}
                className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 outline-none focus:border-orange-500"
              />
            </label>
          </div>
          {comp2CarrerasDelPeriodo.length > 0 ? (
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => setComp2Carreras([])}
                className={`rounded-full px-3 py-1 text-[11px] font-bold transition ${
                  comp2Carreras.length === 0
                    ? "bg-slate-900 text-white"
                    : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                }`}
              >
                Todas las carreras ({comp2CarrerasDelPeriodo.length})
              </button>
              {comp2CarrerasDelPeriodo.map((c) => {
                const active = comp2Carreras.includes(c.id);
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() =>
                      setComp2Carreras((current) =>
                        current.includes(c.id)
                          ? current.filter((id) => id !== c.id)
                          : [...current, c.id]
                      )
                    }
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
          ) : comp2Data ? (
            <p className="text-[11px] text-slate-400">
              No hay carreras con registros de asistencia para estos filtros.
            </p>
          ) : null}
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
                onClick={() => aplicarComp2Preset(key)}
                className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:border-orange-200 hover:bg-orange-50 hover:text-orange-700"
              >
                {label}
              </button>
            ))}
          </div>
          {porCarreraGrafica2.length > 0 ? (
            <div className="h-52 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={porCarreraGrafica2} margin={{ top: 10, right: 20, left: 0, bottom: 10 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="carrera_nombre" tick={{ fontSize: 10 }} />
                  <YAxis tick={{ fontSize: 11 }} />
                  <Tooltip
                    labelFormatter={(label) =>
                      `${String(label)} · Período: ${etiquetaPeriodo(comp2PeriodoIds)}`
                    }
                  />
                  <Legend wrapperStyle={{ fontSize: 12 }} />
                  <Bar dataKey="porcentaje_asistencia" name="% Asistencia" fill="#0284c7" radius={[6, 6, 0, 0]} maxBarSize={44} minPointSize={4} />
                  <Bar dataKey="faltas" name="Faltas" fill="#f59e0b" radius={[6, 6, 0, 0]} maxBarSize={44} minPointSize={4} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="flex h-52 items-center justify-center rounded-xl border border-dashed border-slate-200 text-center text-xs text-slate-400">
              No hay registros de asistencia para los filtros de la Gráfica 2.
            </div>
          )}
        </div>
      </div>

      {/* Tabla de estudiantes con faltas críticas */}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <h4 className="inline-flex items-center gap-1.5 text-xs font-bold uppercase text-rose-700">
            <AlertTriangle className="h-4 w-4" />
            Top Estudiantes con ≥ {data?.umbral_aplicado ?? minFaltas} falta(s) ({estudiantesAgrupados.length})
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
                <th className="px-3 py-2.5 text-center">Asist.</th>
                <th className="px-3 py-2.5 text-center">Permisos</th>
                <th className="px-3 py-2.5 text-center">Faltas</th>
                <th className="px-3 py-2.5 text-right">% Asist.</th>
                <th className="px-3 py-2.5 text-center">Detalle</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {estudiantesAgrupados.length === 0 ? (
                <tr>
                  <td colSpan={9} className="px-3 py-6 text-center text-slate-400">
                    Ningún estudiante supera el umbral de faltas en este rango.
                  </td>
                </tr>
              ) : (
                estudiantesAgrupados.map((est) => {
                  const pct = est.total_sesiones > 0
                    ? Math.round(((est.total_sesiones - est.faltas) * 1000) / est.total_sesiones) / 10
                    : 100;
                  return (
                    <tr key={est.estudiante_id} className="hover:bg-rose-50/30">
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
                      <td className="px-3 py-2 text-center font-semibold text-emerald-700">{est.presentes}</td>
                      <td className="px-3 py-2 text-center font-semibold text-sky-700">{est.licencias}</td>
                      <td className="px-3 py-2 text-center font-extrabold text-rose-700">{est.faltas}</td>
                      <td className="px-3 py-2 text-right font-bold text-slate-800">{pct}%</td>
                      <td className="px-3 py-2 text-center">
                        <button
                          type="button"
                          onClick={() => setDetalleEstudianteId(est.estudiante_id)}
                          title="Ver asistencia por materia"
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-bold text-slate-700 hover:bg-slate-100"
                        >
                          <Eye className="h-3.5 w-3.5 text-teal-600" />
                          Ver
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Modal de detalle por materia del estudiante */}
        {estudianteDetalle && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
            <div className="w-full max-w-2xl rounded-2xl bg-white p-5 shadow-xl">
              <div className="flex items-start justify-between border-b border-slate-100 pb-3">
                <div>
                  <h4 className="text-sm font-bold text-slate-900">{estudianteDetalle.nombre_completo}</h4>
                  <p className="text-xs text-slate-500">
                    CI: {estudianteDetalle.cedula_identidad} • Tel: {estudianteDetalle.phone || "—"} • {estudianteDetalle.carrera_nombre}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setDetalleEstudianteId(null)}
                  className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <div className="mt-4 overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-slate-200 bg-slate-50 text-[10px] font-bold uppercase text-slate-500">
                    <tr>
                      <th className="px-3 py-2">Asignatura</th>
                      <th className="px-3 py-2 text-center">Asist.</th>
                      <th className="px-3 py-2 text-center">Permisos</th>
                      <th className="px-3 py-2 text-center">Faltas</th>
                      <th className="px-3 py-2 text-right">% Asist.</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {estudianteDetalle.materias.map((m, idx) => (
                      <tr key={idx}>
                        <td className="px-3 py-2 font-semibold text-slate-800">{m.asignatura_nombre}</td>
                        <td className="px-3 py-2 text-center font-semibold text-emerald-700">{m.presentes}</td>
                        <td className="px-3 py-2 text-center font-semibold text-sky-700">{m.licencias}</td>
                        <td className="px-3 py-2 text-center font-extrabold text-rose-700">{m.faltas}</td>
                        <td className="px-3 py-2 text-right font-bold text-slate-800">{m.porcentaje_asistencia}%</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
