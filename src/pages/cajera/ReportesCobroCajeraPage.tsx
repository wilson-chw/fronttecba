/**
 * Reportes de Cobro — Cajera / Rol CAJAS
 * Filtros: Diario | Semanal | Personalizado  →  Exportar PDF
 */
import React, { useState, useCallback } from "react";
import {
  FileBarChart,
  TrendingUp,
  Wallet,
  QrCode,
  ArrowLeftRight,
  Receipt,
  Loader2,
  AlertCircle,
  FileDown,
  Calendar,
  Clock,
  Sliders,
  Search,
} from "lucide-react";
import {
  fetchMisReportesCajera,
  exportarReporteCobrosCajeraPdf,
  MisReportesCajeraData,
  PagoCobroCajera,
} from "../../api/client";

// ── utilidades ────────────────────────────────────────────────────────────────
function fmtBs(v: number): string {
  return (
    "Bs " +
    v
      .toFixed(2)
      .replace(/\B(?=(\d{3})+(?!\d))/g, ".")
      .replace(/\.(\d{2})$/, ",$1")
  );
}

function fmtDate(iso: string): string {
  const [y, m, d] = iso.split("-");
  return `${d}/${m}/${y}`;
}

function metodoColor(metodo: string): string {
  const m = metodo.toUpperCase();
  if (m === "EFECTIVO") return "bg-green-100 text-green-800";
  if (m === "QR" || m === "QR CODE") return "bg-blue-100 text-blue-800";
  if (m === "TRANSFERENCIA") return "bg-purple-100 text-purple-800";
  return "bg-gray-100 text-gray-700";
}

function todayISO(): string {
  return new Date().toISOString().slice(0, 10);
}

function mondayISO(): string {
  const d = new Date();
  const diff = d.getDay() === 0 ? 6 : d.getDay() - 1;
  d.setDate(d.getDate() - diff);
  return d.toISOString().slice(0, 10);
}

type Filtro = "diario" | "semanal" | "personalizado";
type MetodoPago = "" | "EFECTIVO" | "QR" | "TRANSFERENCIA";

// ── KPI Card ─────────────────────────────────────────────────────────────────
interface KpiCardProps {
  label: string;
  value: string;
  sub?: string;
  icon: React.ReactNode;
  accent?: string;
}
function KpiCard({ label, value, sub, icon, accent = "bg-[#0b1a30]" }: KpiCardProps) {
  return (
    <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-4 flex gap-3 items-start">
      <div className={`${accent} text-white p-2.5 rounded-lg flex-shrink-0`}>{icon}</div>
      <div className="min-w-0">
        <p className="text-xs text-slate-500 font-medium uppercase tracking-wide">{label}</p>
        <p className="text-xl font-bold text-slate-800 mt-0.5">{value}</p>
        {sub && <p className="text-xs text-slate-400 mt-0.5">{sub}</p>}
      </div>
    </div>
  );
}

// ── Componente principal ───────────────────────────────────────────────────────
export default function ReportesCobroCajeraPage() {
  const hoy = todayISO();

  const [filtro, setFiltro] = useState<Filtro>("diario");
  const [fechaDiario, setFechaDiario] = useState<string>(hoy);
  const [fechaInicio, setFechaInicio] = useState<string>(mondayISO());
  const [fechaFin, setFechaFin] = useState<string>(hoy);
  const [metodoPago, setMetodoPago] = useState<MetodoPago>("");

  const [data, setData] = useState<MisReportesCajeraData | null>(null);
  const [loading, setLoading] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const buildParams = useCallback(() => {
    const params: Record<string, string> = { tipo_filtro: filtro };
    if (filtro === "diario") {
      params.fecha_inicio = fechaDiario;
    } else if (filtro === "personalizado") {
      params.fecha_inicio = fechaInicio;
      params.fecha_fin = fechaFin;
    }
    if (metodoPago) params.metodo_pago = metodoPago;
    return params;
  }, [filtro, fechaDiario, fechaInicio, fechaFin, metodoPago]);

  const buscar = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = buildParams();
      const res = await fetchMisReportesCajera(params as any);
      setData(res);
    } catch (e: any) {
      setError(e?.response?.data?.detail || "No se pudo cargar el reporte.");
    } finally {
      setLoading(false);
    }
  }, [buildParams]);

  const exportarPDF = async () => {
    if (!data) return;
    setExporting(true);
    setError(null);
    try {
      const params = buildParams();
      const blob = await exportarReporteCobrosCajeraPdf(params as any);
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      const fi = data.fecha_inicio.replace(/-/g, "");
      const ff = data.fecha_fin.replace(/-/g, "");
      a.download = `reporte_cobros_${fi}_${ff}.pdf`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch (e: any) {
      console.error("Error al exportar reporte PDF:", e);
      setError(e?.response?.data?.detail || "No se pudo generar el PDF del reporte.");
    } finally {
      setExporting(false);
    }
  };

  const r = data?.resumen;

  return (
    <div className="min-h-screen bg-slate-50 p-6">
      {/* ── Encabezado ── */}
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-[#0b1a30] flex items-center gap-2">
          <FileBarChart className="w-6 h-6 text-[#dc661f]" />
          Reportes de Cobro
        </h1>
        <p className="text-sm text-slate-500 mt-0.5">
          Genera y exporta tus reportes de recaudación por período.
        </p>
      </div>

      {/* ── Panel de filtros ── */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-5 mb-6">
        {/* Tabs de período */}
        <div className="flex gap-1 mb-5 bg-slate-100 rounded-lg p-1 w-fit">
          {(
            [
              { id: "diario", label: "Diario", icon: <Clock className="w-3.5 h-3.5" /> },
              { id: "semanal", label: "Semanal", icon: <Calendar className="w-3.5 h-3.5" /> },
              { id: "personalizado", label: "Personalizado", icon: <Sliders className="w-3.5 h-3.5" /> },
            ] as { id: Filtro; label: string; icon: React.ReactNode }[]
          ).map((tab) => (
            <button
              key={tab.id}
              onClick={() => setFiltro(tab.id)}
              className={`flex items-center gap-1.5 px-4 py-1.5 rounded-md text-sm font-semibold transition-all ${
                filtro === tab.id
                  ? "bg-[#0b1a30] text-white shadow"
                  : "text-slate-600 hover:bg-slate-200"
              }`}
            >
              {tab.icon}
              {tab.label}
            </button>
          ))}
        </div>

        {/* Controles según filtro */}
        <div className="flex flex-wrap gap-4 items-end">
          {filtro === "diario" && (
            <div>
              <label className="text-xs font-semibold text-slate-500 uppercase mb-1 block">
                Fecha
              </label>
              <input
                type="date"
                value={fechaDiario}
                max={hoy}
                onChange={(e) => setFechaDiario(e.target.value)}
                className="border border-slate-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#dc661f]/30"
              />
            </div>
          )}

          {filtro === "personalizado" && (
            <>
              <div>
                <label className="text-xs font-semibold text-slate-500 uppercase mb-1 block">
                  Desde
                </label>
                <input
                  type="date"
                  value={fechaInicio}
                  max={hoy}
                  onChange={(e) => setFechaInicio(e.target.value)}
                  className="border border-slate-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#dc661f]/30"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-500 uppercase mb-1 block">
                  Hasta
                </label>
                <input
                  type="date"
                  value={fechaFin}
                  min={fechaInicio}
                  max={hoy}
                  onChange={(e) => setFechaFin(e.target.value)}
                  className="border border-slate-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#dc661f]/30"
                />
              </div>
            </>
          )}

          {filtro === "semanal" && (
            <div className="text-sm text-slate-500 italic self-center">
              Lunes al {fmtDate(hoy)} (semana actual)
            </div>
          )}

          {/* Método de pago */}
          <div>
            <label className="text-xs font-semibold text-slate-500 uppercase mb-1 block">
              Método de pago
            </label>
            <select
              value={metodoPago}
              onChange={(e) => setMetodoPago(e.target.value as MetodoPago)}
              className="border border-slate-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#dc661f]/30 bg-white"
            >
              <option value="">Todos los métodos</option>
              <option value="EFECTIVO">Efectivo</option>
              <option value="QR">QR</option>
              <option value="TRANSFERENCIA">Transferencia</option>
            </select>
          </div>

          {/* Botón buscar */}
          <button
            onClick={buscar}
            disabled={loading}
            className="flex items-center gap-2 px-5 py-2 bg-[#dc661f] text-white font-semibold rounded-lg hover:bg-orange-700 transition disabled:opacity-60"
          >
            {loading ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Search className="w-4 h-4" />
            )}
            Consultar
          </button>
        </div>
      </div>

      {/* ── Error ── */}
      {error && (
        <div className="mb-4 flex items-center gap-2 bg-red-50 border border-red-200 rounded-xl p-4 text-sm text-red-700">
          <AlertCircle className="w-4 h-4 flex-shrink-0" />
          {error}
        </div>
      )}

      {/* ── Resultados ── */}
      {data && !loading && (
        <>
          {/* Período consultado */}
          <div className="mb-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div className="flex items-center gap-2">
              <span className="text-xs bg-[#0b1a30] text-white px-3 py-1 rounded-full font-semibold uppercase tracking-wide">
                {data.tipo_filtro}
              </span>
              <span className="text-sm text-slate-600">
                {data.fecha_inicio === data.fecha_fin
                  ? fmtDate(data.fecha_inicio)
                  : `${fmtDate(data.fecha_inicio)} al ${fmtDate(data.fecha_fin)}`}
              </span>
              <span className="text-xs text-slate-400">· {data.cajera}</span>
            </div>

            {/* Exportar PDF */}
            <button
              onClick={exportarPDF}
              disabled={exporting || !data.pagos.length}
              className="flex items-center gap-2 px-5 py-2 bg-[#0b1a30] text-white font-semibold rounded-xl hover:bg-slate-800 transition disabled:opacity-50 shadow"
            >
              {exporting ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <FileDown className="w-4 h-4" />
              )}
              {exporting ? "Generando PDF…" : "Exportar Reporte (PDF)"}
            </button>
          </div>

          {/* KPI Cards */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
            <KpiCard
              label="Total Recaudado"
              value={fmtBs(r?.total_cobrado ?? 0)}
              sub={`${r?.cantidad_recibos ?? 0} recibo(s)`}
              icon={<TrendingUp className="w-5 h-5" />}
              accent="bg-[#0b1a30]"
            />
            <KpiCard
              label="Efectivo"
              value={fmtBs(r?.efectivo ?? 0)}
              icon={<Wallet className="w-5 h-5" />}
              accent="bg-green-700"
            />
            <KpiCard
              label="QR / Código QR"
              value={fmtBs(r?.qr ?? 0)}
              icon={<QrCode className="w-5 h-5" />}
              accent="bg-blue-700"
            />
            <KpiCard
              label="Transferencia"
              value={fmtBs(r?.transferencia ?? 0)}
              icon={<ArrowLeftRight className="w-5 h-5" />}
              accent="bg-purple-700"
            />
          </div>

          {/* Tabla de cobros */}
          <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="px-5 py-3 border-b border-slate-100 flex items-center gap-2">
              <Receipt className="w-4 h-4 text-[#dc661f]" />
              <h2 className="font-semibold text-slate-700 text-sm">Detalle de cobros</h2>
              <span className="ml-auto text-xs bg-slate-100 text-slate-600 px-2 py-0.5 rounded-full font-medium">
                {data.pagos.length} registros
              </span>
            </div>

            {!data.pagos.length ? (
              <div className="text-center py-16 text-slate-400">
                <Receipt className="w-10 h-10 mx-auto mb-2 opacity-30" />
                <p className="text-sm">Sin cobros para el período seleccionado.</p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-[#0b1a30] text-white text-xs">
                    <tr>
                      <th className="px-4 py-2.5 text-left">Fecha</th>
                      <th className="px-4 py-2.5 text-left">N° Recibo</th>
                      <th className="px-4 py-2.5 text-left">Estudiante</th>
                      <th className="px-4 py-2.5 text-left">Carrera</th>
                      <th className="px-4 py-2.5 text-left">Concepto</th>
                      <th className="px-4 py-2.5 text-left">Método</th>
                      <th className="px-4 py-2.5 text-right">Monto</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.pagos.map((p: PagoCobroCajera, idx: number) => (
                      <tr
                        key={p.id}
                        className={idx % 2 === 0 ? "bg-white" : "bg-slate-50"}
                      >
                        <td className="px-4 py-2.5 text-xs text-slate-500 whitespace-nowrap">
                          {p.fecha_pago ? fmtDate(p.fecha_pago) : "—"}
                        </td>
                        <td className="px-4 py-2.5 font-mono text-xs text-slate-600">
                          {p.numero_recibo || `#${p.id}`}
                        </td>
                        <td className="px-4 py-2.5">
                          <p className="font-semibold text-slate-800">{p.nombre_completo}</p>
                          <p className="text-xs text-slate-400">CI: {p.cedula_identidad}</p>
                        </td>
                        <td className="px-4 py-2.5 text-xs text-slate-600">{p.carrera_nombre}</td>
                        <td className="px-4 py-2.5 text-xs text-slate-600 max-w-[160px] truncate">
                          {p.concepto}
                        </td>
                        <td className="px-4 py-2.5">
                          <span
                            className={`text-xs font-semibold px-2 py-0.5 rounded-full ${metodoColor(
                              p.metodo_pago
                            )}`}
                          >
                            {p.metodo_pago}
                          </span>
                        </td>
                        <td className="px-4 py-2.5 text-right font-bold text-green-700">
                          {fmtBs(p.monto)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot className="bg-slate-100 border-t border-slate-200">
                    <tr>
                      <td
                        colSpan={6}
                        className="px-4 py-2.5 text-xs font-bold text-slate-600 uppercase"
                      >
                        Total del período
                      </td>
                      <td className="px-4 py-2.5 text-right font-extrabold text-[#0b1a30] text-sm">
                        {fmtBs(r?.total_cobrado ?? 0)}
                      </td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            )}
          </div>
        </>
      )}

      {/* Estado vacío inicial */}
      {!data && !loading && !error && (
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm text-center py-20 text-slate-400">
          <FileBarChart className="w-12 h-12 mx-auto mb-3 opacity-30" />
          <p className="text-sm font-medium">Selecciona un período y pulsa <strong>Consultar</strong></p>
          <p className="text-xs mt-1">para ver el resumen de tus cobros.</p>
        </div>
      )}
    </div>
  );
}
