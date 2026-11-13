import { useEffect, useState, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import {
  AlertTriangle,
  Calendar,
  Clock,
  Download,
  Filter,
  GraduationCap,
  RefreshCw,
  Search,
  Users,
  Wallet,
  Phone,
  ArrowRight,
  ExternalLink,
  ChevronRight,
  TrendingDown,
  Layers,
  CheckCircle2,
} from "lucide-react";
import {
  fetchReporteMorosidad,
  fetchCarreras,
  fetchEstudiantesCatalogoTurnos,
  type ReporteMorosidadResponse,
  type EstudianteMoraItem,
} from "../../api/client";
import type { Carrera, CatalogoItem } from "../../types/api";
import { PageHeader } from "../../components/PageHeader";

function fmtMoney(value: number) {
  return value.toLocaleString("es-BO", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

const MESES = [
  { id: 1, nombre: "Enero" },
  { id: 2, nombre: "Febrero" },
  { id: 3, nombre: "Marzo" },
  { id: 4, nombre: "Abril" },
  { id: 5, nombre: "Mayo" },
  { id: 6, nombre: "Junio" },
  { id: 7, nombre: "Julio" },
  { id: 8, nombre: "Agosto" },
  { id: 9, nombre: "Septiembre" },
  { id: 10, nombre: "Octubre" },
  { id: 11, nombre: "Noviembre" },
  { id: 12, nombre: "Diciembre" },
];

export function ReporteMorosidadPage() {
  const navigate = useNavigate();

  // Filtros
  const [carreraId, setCarreraId] = useState<number | "">("");
  const [turnoId, setTurnoId] = useState<number | "">("");
  const [mes, setMes] = useState<number | "">("");
  const [anio, setAnio] = useState<number | "">(() => new Date().getFullYear());
  const [nivelAtraso, setNivelAtraso] = useState<string>("");
  const [searchTerm, setSearchTerm] = useState("");

  // Catálogos
  const [carreras, setCarreras] = useState<Carrera[]>([]);
  const [turnos, setTurnos] = useState<CatalogoItem[]>([]);

  // Datos
  const [data, setData] = useState<ReporteMorosidadResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Cargar catálogos
  useEffect(() => {
    async function loadCatalogos() {
      try {
        const [carrs, turns] = await Promise.all([
          fetchCarreras({ page: 1, pageSize: 100 }),
          fetchEstudiantesCatalogoTurnos(),
        ]);
        setCarreras(carrs.items || []);
        setTurnos(turns || []);
      } catch (err) {
        console.error("Error al cargar filtros:", err);
      }
    }
    loadCatalogos();
  }, []);

  // Cargar reporte
  const loadReporte = async () => {
    setLoading(true);
    setError(null);
    try {
      const resp = await fetchReporteMorosidad({
        carrera_id: carreraId,
        turno_id: turnoId,
        mes: mes,
        anio: anio,
        nivel_atraso: nivelAtraso,
      });
      setData(resp);
    } catch (err: any) {
      console.error("Error cargando reporte de morosidad:", err);
      setError("No se pudo obtener el reporte de morosidad.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadReporte();
  }, [carreraId, turnoId, mes, anio, nivelAtraso]);

  // Filtrado local por buscador
  const estudiantesFiltrados = useMemo(() => {
    if (!data?.estudiantes) return [];
    if (!searchTerm.trim()) return data.estudiantes;
    const term = searchTerm.toLowerCase();
    return data.estudiantes.filter(
      (e) =>
        e.nombre_completo.toLowerCase().includes(term) ||
        e.cedula_identidad.toLowerCase().includes(term) ||
        e.carrera_nombre.toLowerCase().includes(term)
    );
  }, [data?.estudiantes, searchTerm]);

  // Exportar a CSV / Excel sencillo
  const handleExportarCsv = () => {
    if (!estudiantesFiltrados.length) return;
    const headers = [
      "ID",
      "Estudiante",
      "C.I.",
      "Telefono",
      "Carrera",
      "Turno",
      "Nivel Atraso",
      "Cuotas Vencidas",
      "Monto Deuda Mora (Bs)",
      "Saldo Total Plan (Bs)",
    ];
    const rows = estudiantesFiltrados.map((e) => [
      e.estudiante_id,
      `"${e.nombre_completo}"`,
      `"${e.cedula_identidad}"`,
      `"${e.telefono}"`,
      `"${e.carrera_nombre}"`,
      `"${e.turno_nombre}"`,
      `"${e.nivel_atraso_label}"`,
      e.cuotas_vencidas,
      e.monto_mora.toFixed(2),
      e.saldo_plan.toFixed(2),
    ]);

    const csvContent =
      "data:text/csv;charset=utf-8,\uFEFF" +
      [headers.join(";"), ...rows.map((r) => r.join(";"))].join("\n");
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `Reporte_Morosidad_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="space-y-6 pb-12">
      <PageHeader
        eyebrow="Cobranzas & Finanzas"
        title="Reporte de Morosidad"
        description="Identificación y seguimiento de estudiantes con cuotas vencidas y deuda pendiente"
      />

      {/* Barra de Filtros */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex items-center gap-2 mb-3 pb-2 border-b border-slate-100 text-xs font-bold uppercase tracking-wider text-slate-700">
          <Filter className="h-4 w-4 text-emerald-600" />
          Filtros de Análisis
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-5 gap-3 text-xs">
          {/* Carrera */}
          <div>
            <label className="block text-[11px] font-bold text-slate-600 mb-1">Carrera</label>
            <select
              value={carreraId}
              onChange={(e) => setCarreraId(e.target.value ? Number(e.target.value) : "")}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-800 focus:border-emerald-500 focus:bg-white focus:outline-none"
            >
              <option value="">Todas las Carreras</option>
              {carreras.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.nombre}
                </option>
              ))}
            </select>
          </div>

          {/* Turno */}
          <div>
            <label className="block text-[11px] font-bold text-slate-600 mb-1">Turno</label>
            <select
              value={turnoId}
              onChange={(e) => setTurnoId(e.target.value ? Number(e.target.value) : "")}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-800 focus:border-emerald-500 focus:bg-white focus:outline-none"
            >
              <option value="">Todos los Turnos</option>
              {turnos.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.nombre}
                </option>
              ))}
            </select>
          </div>

          {/* Mes */}
          <div>
            <label className="block text-[11px] font-bold text-slate-600 mb-1">Mes de Vencimiento</label>
            <select
              value={mes}
              onChange={(e) => setMes(e.target.value ? Number(e.target.value) : "")}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-800 focus:border-emerald-500 focus:bg-white focus:outline-none"
            >
              <option value="">Cualquier Mes</option>
              {MESES.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.nombre}
                </option>
              ))}
            </select>
          </div>

          {/* Nivel de Atraso */}
          <div>
            <label className="block text-[11px] font-bold text-slate-600 mb-1">Gravedad / Atraso</label>
            <select
              value={nivelAtraso}
              onChange={(e) => setNivelAtraso(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-800 focus:border-emerald-500 focus:bg-white focus:outline-none"
            >
              <option value="">Todos los Niveles</option>
              <option value="LEVE">1 Mes de atraso (Leve)</option>
              <option value="MEDIA">2 Meses de atraso (Media)</option>
              <option value="SEVERA">3+ Meses (Crítica / Severa)</option>
            </select>
          </div>

          {/* Botones de acción */}
          <div className="flex items-end gap-2">
            <button
              type="button"
              onClick={loadReporte}
              className="flex-1 flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl border border-slate-200 bg-white font-bold text-slate-700 hover:bg-slate-50 transition-colors shadow-sm"
              title="Refrescar datos"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
              Actualizar
            </button>
            <button
              type="button"
              onClick={handleExportarCsv}
              disabled={!estudiantesFiltrados.length}
              className="flex-1 flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl bg-emerald-600 text-white font-bold hover:bg-emerald-700 disabled:opacity-50 transition-colors shadow-sm"
              title="Exportar a Excel/CSV"
            >
              <Download className="h-3.5 w-3.5" />
              Excel
            </button>
          </div>
        </div>
      </div>

      {/* Tarjetas KPI de Morosidad */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Total Deuda en Mora */}
        <div className="rounded-2xl border border-rose-200 bg-gradient-to-br from-rose-50/60 to-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-black uppercase tracking-wider text-rose-600">
              Total Dinero en Mora
            </span>
            <div className="rounded-xl bg-rose-100 p-2 text-rose-700">
              <TrendingDown className="h-5 w-5" />
            </div>
          </div>
          <p className="mt-2 text-2xl font-black text-rose-900">
            Bs {fmtMoney(data?.total_monto_mora ?? 0)}
          </p>
          <p className="mt-1 text-xs text-rose-700/80">
            Suma de cuotas vencidas no cobradas
          </p>
        </div>

        {/* Estudiantes Morosos */}
        <div className="rounded-2xl border border-amber-200 bg-gradient-to-br from-amber-50/60 to-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-black uppercase tracking-wider text-amber-600">
              Estudiantes Deudores
            </span>
            <div className="rounded-xl bg-amber-100 p-2 text-amber-700">
              <Users className="h-5 w-5" />
            </div>
          </div>
          <p className="mt-2 text-2xl font-black text-amber-900">
            {data?.total_estudiantes_mora ?? 0}
          </p>
          <p className="mt-1 text-xs text-amber-700/80">
            Alumnos con al menos 1 cuota vencida
          </p>
        </div>

        {/* Mora Leve vs Media */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-black uppercase tracking-wider text-slate-500">
              1 a 2 Meses (Leve - Media)
            </span>
            <div className="rounded-xl bg-sky-100 p-2 text-sky-700">
              <Clock className="h-5 w-5" />
            </div>
          </div>
          <div className="mt-2 flex items-baseline gap-3">
            <p className="text-xl font-bold text-sky-800">
              {data?.distribucion_niveles?.LEVE ?? 0} <span className="text-xs font-normal text-slate-500">leve</span>
            </p>
            <span className="text-slate-300">|</span>
            <p className="text-xl font-bold text-amber-800">
              {data?.distribucion_niveles?.MEDIA ?? 0} <span className="text-xs font-normal text-slate-500">media</span>
            </p>
          </div>
          <p className="mt-1 text-xs text-slate-500">
            Gestionable vía cobranza preventiva
          </p>
        </div>

        {/* Mora Crítica */}
        <div className="rounded-2xl border border-rose-300 bg-rose-50/30 p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-black uppercase tracking-wider text-rose-700">
              Mora Crítica (3+ Meses)
            </span>
            <div className="rounded-xl bg-rose-200 p-2 text-rose-800">
              <AlertTriangle className="h-5 w-5" />
            </div>
          </div>
          <p className="mt-2 text-2xl font-black text-rose-800">
            {data?.distribucion_niveles?.SEVERA ?? 0}
          </p>
          <p className="mt-1 text-xs text-rose-700">
            Riesgo de abandono / Requiere citación
          </p>
        </div>
      </div>

      {/* Tabla Principal de Morosos */}
      <div className="rounded-2xl border border-slate-200 bg-white shadow-sm overflow-hidden">
        {/* Cabecera de la tabla con buscador */}
        <div className="flex flex-col sm:flex-row items-center justify-between gap-3 p-4 border-b border-slate-100 bg-slate-50/50">
          <div className="flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 text-rose-600" />
            <h3 className="text-xs font-black uppercase tracking-wider text-slate-800">
              Listado de Estudiantes en Estado de Morosidad
            </h3>
            <span className="rounded-full bg-slate-200 px-2 py-0.5 text-[10px] font-bold text-slate-700">
              {estudiantesFiltrados.length}
            </span>
          </div>

          <div className="relative w-full sm:w-72">
            <Search className="absolute left-3 top-2.5 h-3.5 w-3.5 text-slate-400" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Buscar por nombre, C.I. o carrera..."
              className="w-full rounded-xl border border-slate-200 bg-white pl-9 pr-3 py-1.5 text-xs text-slate-800 shadow-sm focus:border-emerald-500 focus:outline-none"
            />
          </div>
        </div>

        {/* Tabla */}
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-left text-xs">
            <thead className="bg-slate-50 text-[10px] font-bold uppercase tracking-wider text-slate-600">
              <tr>
                <th className="px-4 py-3">Estudiante</th>
                <th className="px-4 py-3">Carrera y Turno</th>
                <th className="px-4 py-3">Teléfono Contacto</th>
                <th className="px-4 py-3 text-center">Nivel Atraso</th>
                <th className="px-4 py-3">Cuotas Vencidas</th>
                <th className="px-4 py-3 text-right">Monto en Mora</th>
                <th className="px-4 py-3 text-right">Saldo Plan</th>
                <th className="px-4 py-3 text-center">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 bg-white">
              {loading ? (
                <tr>
                  <td colSpan={8} className="py-8 text-center text-slate-400 text-xs">
                    Cargando reporte de morosidad...
                  </td>
                </tr>
              ) : estudiantesFiltrados.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-10 text-center text-xs">
                    <div className="flex flex-col items-center justify-center gap-2">
                      <div className="rounded-full bg-emerald-50 p-3 text-emerald-600">
                        <CheckCircle2 className="h-6 w-6" />
                      </div>
                      <p className="font-bold text-slate-700">Sin morosidad con los filtros aplicados</p>
                      <p className="text-slate-400 text-[11px]">
                        No se encontraron estudiantes con cuotas vencidas pendientes.
                      </p>
                    </div>
                  </td>
                </tr>
              ) : (
                estudiantesFiltrados.map((e) => {
                  const esSevera = e.nivel_atraso === "SEVERA";
                  const esMedia = e.nivel_atraso === "MEDIA";
                  return (
                    <tr key={e.estudiante_id} className="hover:bg-slate-50/80 transition-colors">
                      <td className="px-4 py-3">
                        <span className="font-bold text-slate-900 block">{e.nombre_completo}</span>
                        <span className="text-[11px] text-slate-500 font-mono">CI: {e.cedula_identidad}</span>
                      </td>
                      <td className="px-4 py-3">
                        <span className="font-semibold text-slate-800 block">{e.carrera_nombre}</span>
                        <span className="inline-flex rounded-md bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-600">
                          {e.turno_nombre}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-1.5 text-slate-700">
                          <Phone className="h-3 w-3 text-slate-400" />
                          <span className="font-mono text-xs">{e.telefono}</span>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-center">
                        <span
                          className={`inline-flex rounded-full border px-2.5 py-0.5 text-[10px] font-black uppercase tracking-wider ${
                            esSevera
                              ? "border-rose-200 bg-rose-50 text-rose-700"
                              : esMedia
                              ? "border-amber-200 bg-amber-50 text-amber-700"
                              : "border-sky-200 bg-sky-50 text-sky-700"
                          }`}
                        >
                          {e.nivel_atraso_label}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <div className="space-y-1">
                          <span className="font-bold text-rose-700 block">
                            {e.cuotas_vencidas} cuota(s) vencida(s)
                          </span>
                          <div className="flex flex-wrap gap-1">
                            {e.cuotas_detalle.map((it) => (
                              <span
                                key={it.item_id}
                                className="inline-flex rounded bg-rose-50 border border-rose-100 px-1.5 py-0.5 text-[9px] text-rose-800"
                                title={`Vencimiento: ${it.fecha_vencimiento || "S/F"}`}
                              >
                                {it.descripcion} (Bs {it.saldo_item.toFixed(0)})
                              </span>
                            ))}
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <span className="font-black text-rose-700 font-mono text-sm">
                          Bs {fmtMoney(e.monto_mora)}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <span className="font-bold text-slate-600 font-mono text-xs">
                          Bs {fmtMoney(e.saldo_plan)}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-center">
                        <button
                          type="button"
                          onClick={() => navigate(`/cajera/pagos-plan/${e.plan_id}`)}
                          className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3 py-1.5 text-[11px] font-bold text-white hover:bg-slate-800 transition-colors shadow-sm"
                        >
                          Cobrar
                          <ArrowRight className="h-3 w-3" />
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

