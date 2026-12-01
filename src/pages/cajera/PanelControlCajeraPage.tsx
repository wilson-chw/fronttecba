/**
 * Panel de Control — Cajera / Rol CAJAS
 * Muestra cobros del día (default) con selector de fecha para ver días anteriores.
 */
import React, { useState, useEffect, useCallback } from "react";
import {
  Calendar,
  ChevronLeft,
  ChevronRight,
  TrendingUp,
  Wallet,
  QrCode,
  ArrowLeftRight,
  Receipt,
  Loader2,
  AlertCircle,
  RefreshCw,
} from "lucide-react";
import {
  fetchMiPanelCajera,
  MiPanelCajeraData,
  PagoCobroCajera,
} from "../../api/client";
import { TurnoCajaBanner } from "../../components/cajera/TurnoCajaBanner";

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

function addDays(iso: string, n: number): string {
  const d = new Date(iso + "T12:00:00");
  d.setDate(d.getDate() + n);
  return d.toISOString().slice(0, 10);
}

function todayISO(): string {
  return new Date().toISOString().slice(0, 10);
}

// ── KPI Card ──────────────────────────────────────────────────────────────────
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
export default function PanelControlCajeraPage() {
  const [selectedDate, setSelectedDate] = useState<string>(todayISO());
  const [data, setData] = useState<MiPanelCajeraData | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const hoy = todayISO();

  const cargar = useCallback(async (fecha: string) => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetchMiPanelCajera(fecha);
      setData(res);
    } catch (e: any) {
      setError(e?.response?.data?.detail || "No se pudo cargar el panel de control.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    cargar(selectedDate);
  }, [selectedDate, cargar]);

  const goDay = (n: number) => {
    const nueva = addDays(selectedDate, n);
    if (nueva <= hoy) setSelectedDate(nueva);
  };

  const r = data?.resumen;

  return (
    <div className="min-h-screen bg-slate-50 p-6">
      {/* ── Encabezado ── */}
      <div className="mb-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-[#0b1a30]">Panel de Control</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            {data ? `Cajera: ${data.cajera}` : "Cargando..."}
          </p>
        </div>

        {/* Selector de fecha */}
        <div className="flex items-center gap-2 bg-white border border-slate-200 rounded-xl px-3 py-2 shadow-sm">
          <button
            onClick={() => goDay(-1)}
            className="p-1 rounded-lg hover:bg-slate-100 text-slate-500"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>

          <div className="flex items-center gap-2">
            <Calendar className="w-4 h-4 text-[#dc661f]" />
            <input
              type="date"
              value={selectedDate}
              max={hoy}
              onChange={(e) => setSelectedDate(e.target.value)}
              className="text-sm font-semibold text-slate-700 border-none outline-none bg-transparent cursor-pointer"
            />
          </div>

          <button
            onClick={() => goDay(+1)}
            disabled={selectedDate >= hoy}
            className="p-1 rounded-lg hover:bg-slate-100 text-slate-500 disabled:opacity-30"
          >
            <ChevronRight className="w-4 h-4" />
          </button>

          {selectedDate !== hoy && (
            <button
              onClick={() => setSelectedDate(hoy)}
              className="ml-1 text-xs font-semibold text-[#dc661f] hover:underline"
            >
              Hoy
            </button>
          )}

          <button
            onClick={() => cargar(selectedDate)}
            className="ml-2 p-1 rounded-lg hover:bg-slate-100 text-slate-500"
            title="Recargar"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
          </button>
        </div>
      </div>

      {/* ── Control de Jornada / Turno de Caja ── */}
      <TurnoCajaBanner className="mb-5" onShiftChanged={() => void cargar(selectedDate)} />

      {/* ── Badge de fecha ── */}
      <div className="mb-4">
        {data?.es_hoy ? (
          <span className="inline-flex items-center gap-1.5 bg-green-100 text-green-800 text-xs font-semibold px-3 py-1 rounded-full">
            <span className="w-1.5 h-1.5 bg-green-500 rounded-full animate-pulse" />
            Hoy — {fmtDate(selectedDate)}
          </span>
        ) : (
          <span className="inline-flex items-center gap-1.5 bg-amber-100 text-amber-700 text-xs font-semibold px-3 py-1 rounded-full">
            <Calendar className="w-3 h-3" />
            Historial — {fmtDate(selectedDate)}
          </span>
        )}
      </div>

      {/* ── Error ── */}
      {error && (
        <div className="mb-4 flex items-center gap-2 bg-red-50 border border-red-200 rounded-xl p-4 text-sm text-red-700">
          <AlertCircle className="w-4 h-4 flex-shrink-0" />
          {error}
        </div>
      )}

      {/* ── KPI Cards ── */}
      {loading ? (
        <div className="flex justify-center py-16">
          <Loader2 className="w-8 h-8 animate-spin text-[#dc661f]" />
        </div>
      ) : (
        <>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
            <KpiCard
              label="Total Cobrado"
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

          {/* ── Tabla de pagos ── */}
          <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="px-5 py-3 border-b border-slate-100 flex items-center gap-2">
              <Receipt className="w-4 h-4 text-[#dc661f]" />
              <h2 className="font-semibold text-slate-700 text-sm">
                Recibos emitidos — {fmtDate(selectedDate)}
              </h2>
              <span className="ml-auto text-xs bg-slate-100 text-slate-600 px-2 py-0.5 rounded-full font-medium">
                {data?.pagos.length ?? 0} registros
              </span>
            </div>

            {!data?.pagos.length ? (
              <div className="text-center py-16 text-slate-400">
                <Receipt className="w-10 h-10 mx-auto mb-2 opacity-30" />
                <p className="text-sm">Sin cobros registrados para esta fecha.</p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-[#0b1a30] text-white text-xs">
                    <tr>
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
                        colSpan={5}
                        className="px-4 py-2.5 text-xs font-bold text-slate-600 uppercase"
                      >
                        Total del día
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
    </div>
  );
}
