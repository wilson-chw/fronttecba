import { useEffect, useState } from "react";
import {
  AlertTriangle,
  Building2,
  Calendar,
  CheckCircle2,
  Clock,
  Download,
  Eye,
  FileSpreadsheet,
  Lock,
  PlusCircle,
  QrCode,
  RefreshCw,
  Search,
  Wallet,
  X,
} from "lucide-react";
import { PageHeader } from "../../components/PageHeader";
import { TurnoCajaBanner } from "../../components/cajera/TurnoCajaBanner";
import {
  cerrarTurnoCaja,
  descargarActaArqueoPdf,
  fetchDetalleTurnoCaja,
  fetchTurnosCaja,
  type ReciboTurnoItem,
  type TurnoCajaListItem,
} from "../../api/client";
import { useAuth } from "../../hooks/AuthProvider";
import { getUserRoleCode, ROLE_ADMIN, ROLE_ADMIN_CAJERA } from "../../auth/roles";
import { useRealtimeRefresh } from "../../realtime/useRealtimeRefresh";

function fmtMoney(amount: number | null | undefined): string {
  const val = Number(amount || 0);
  return val.toLocaleString("es-BO", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

export function TurnosCajaPage() {
  const { user } = useAuth();
  const roleCode = getUserRoleCode(user);
  const esAdmin = roleCode === ROLE_ADMIN || roleCode === ROLE_ADMIN_CAJERA;

  const [loading, setLoading] = useState(true);
  const [items, setItems] = useState<TurnoCajaListItem[]>([]);
  const [total, setTotal] = useState(0);
  const [totales, setTotales] = useState({
    suma_recaudado: 0,
    suma_efectivo: 0,
    suma_qr: 0,
    suma_transferencia: 0,
    suma_diferencias: 0,
    abiertos_count: 0,
    cerrados_count: 0,
  });

  // Filtros
  const [fechaInicio, setFechaInicio] = useState("");
  const [fechaFin, setFechaFin] = useState("");
  const [filtroEstado, setFiltroEstado] = useState("");
  const [page, setPage] = useState(1);
  const pageSize = 30;

  // Modal Detalle
  const [turnoDetalle, setTurnoDetalle] = useState<(TurnoCajaListItem & { recibos: ReciboTurnoItem[] }) | null>(null);
  const [loadingDetalle, setLoadingDetalle] = useState(false);

  // Modal Cierre Forzoso por Admin
  const [turnoACerrar, setTurnoACerrar] = useState<TurnoCajaListItem | null>(null);
  const [montoContadoAdmin, setMontoContadoAdmin] = useState("");
  const [obsCierreAdmin, setObsCierreAdmin] = useState("");
  const [cerrandoAdmin, setCerrandoAdmin] = useState(false);
  const [errorCierreAdmin, setErrorCierreAdmin] = useState("");

  const loadData = async () => {
    setLoading(true);
    try {
      const res = await fetchTurnosCaja({
        fecha_inicio: fechaInicio || undefined,
        fecha_fin: fechaFin || undefined,
        estado: filtroEstado || undefined,
        page,
        page_size: pageSize,
      });
      setItems(res.items);
      setTotal(res.total);
      setTotales(res.totales);
    } catch (err) {
      console.error("Error al cargar turnos de caja:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadData();
  }, [page, filtroEstado]);

  useRealtimeRefresh({
    modules: ["cajera", "turnos_caja"],
    onRefresh: () => void loadData(),
  });

  const handleDescargarPdf = async (turnoId: number) => {
    try {
      const blob = await descargarActaArqueoPdf(turnoId);
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `Acta_Arqueo_Turno_${turnoId}.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
    } catch (err) {
      console.error("Error descargando acta PDF:", err);
      alert("No se pudo generar el acta en PDF.");
    }
  };

  const verDetalle = async (turnoId: number) => {
    setLoadingDetalle(true);
    try {
      const detalle = await fetchDetalleTurnoCaja(turnoId);
      setTurnoDetalle(detalle);
    } catch (err) {
      console.error("Error cargando detalle:", err);
      alert("No se pudo cargar el detalle del turno.");
    } finally {
      setLoadingDetalle(false);
    }
  };

  const abrirCierreForzoso = (t: TurnoCajaListItem) => {
    setTurnoACerrar(t);
    setMontoContadoAdmin(t.saldo_esperado_efectivo.toString());
    setObsCierreAdmin(`Cierre auditado por ${user?.nombre_completo || "Administración"}`);
    setErrorCierreAdmin("");
  };

  const ejecutarCierreAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!turnoACerrar) return;
    const val = Number(montoContadoAdmin);
    if (isNaN(val) || val < 0) {
      setErrorCierreAdmin("Ingresa un monto válido para el arqueo.");
      return;
    }
    setCerrandoAdmin(true);
    setErrorCierreAdmin("");
    try {
      await cerrarTurnoCaja({
        turno_id: turnoACerrar.id,
        total_efectivo_real: val,
        observacion_cierre: obsCierreAdmin.trim() || undefined,
      });
      setTurnoACerrar(null);
      await loadData();
    } catch (err: any) {
      setErrorCierreAdmin(err?.response?.data?.detail || "No se pudo cerrar el turno.");
    } finally {
      setCerrandoAdmin(false);
    }
  };

  return (
    <div className="space-y-6 pb-12">
      <PageHeader
        eyebrow="Cobranzas & Contabilidad"
        title="Control de Turnos y Arqueo de Caja"
        description="Gestión integral de jornadas de caja, fondo de cambio, conciliación de efectivo, cobros QR y emisión de actas oficiales."
      />

      {/* Banner de Turno Activo */}
      <TurnoCajaBanner onShiftChanged={() => void loadData()} />

      {/* KPI Cards Globales */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between text-slate-500 mb-2">
            <span className="text-[11px] font-bold uppercase tracking-wider">Total Recaudado</span>
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-100 text-emerald-700">
              <Wallet className="h-4 w-4" />
            </div>
          </div>
          <p className="text-xl font-black text-slate-900">Bs {fmtMoney(totales.suma_recaudado)}</p>
          <p className="text-[11px] text-slate-500 mt-1">Efectivo + QR + Bancos</p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between text-slate-500 mb-2">
            <span className="text-[11px] font-bold uppercase tracking-wider">Efectivo Físico</span>
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-100 text-amber-700">
              <Building2 className="h-4 w-4" />
            </div>
          </div>
          <p className="text-xl font-black text-slate-900">Bs {fmtMoney(totales.suma_efectivo)}</p>
          <p className="text-[11px] text-slate-500 mt-1">Ingresos en cajón de caja</p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between text-slate-500 mb-2">
            <span className="text-[11px] font-bold uppercase tracking-wider">Bancarizado (QR / Transf)</span>
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-sky-100 text-sky-700">
              <QrCode className="h-4 w-4" />
            </div>
          </div>
          <p className="text-xl font-black text-slate-900">
            Bs {fmtMoney(totales.suma_qr + totales.suma_transferencia)}
          </p>
          <p className="text-[11px] text-slate-500 mt-1">Directo a cuenta institucional</p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between text-slate-500 mb-2">
            <span className="text-[11px] font-bold uppercase tracking-wider">Estado de Jornadas</span>
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-100 text-indigo-700">
              <Clock className="h-4 w-4" />
            </div>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-xl font-black text-emerald-600">{totales.abiertos_count}</span>
            <span className="text-xs text-slate-400 font-bold">abiertos /</span>
            <span className="text-xl font-black text-slate-700">{totales.cerrados_count}</span>
            <span className="text-xs text-slate-400 font-bold">cerrados</span>
          </div>
          <p className="text-[11px] text-slate-500 mt-1">
            Diferencia neta:{" "}
            <b className={totales.suma_diferencias === 0 ? "text-emerald-600" : totales.suma_diferencias < 0 ? "text-rose-600" : "text-amber-600"}>
              {totales.suma_diferencias > 0 ? "+" : ""}{fmtMoney(totales.suma_diferencias)} Bs
            </b>
          </p>
        </div>
      </div>

      {/* Barra de Filtros */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2 text-xs">
            <span className="font-bold text-slate-600">Desde:</span>
            <input
              type="date"
              value={fechaInicio}
              onChange={(e) => setFechaInicio(e.target.value)}
              className="rounded-xl border border-slate-300 px-3 py-1.5 text-xs text-slate-800 focus:border-emerald-500 focus:outline-none"
            />
          </div>
          <div className="flex items-center gap-2 text-xs">
            <span className="font-bold text-slate-600">Hasta:</span>
            <input
              type="date"
              value={fechaFin}
              onChange={(e) => setFechaFin(e.target.value)}
              className="rounded-xl border border-slate-300 px-3 py-1.5 text-xs text-slate-800 focus:border-emerald-500 focus:outline-none"
            />
          </div>
          <div className="flex items-center gap-2 text-xs">
            <span className="font-bold text-slate-600">Estado:</span>
            <select
              value={filtroEstado}
              onChange={(e) => setFiltroEstado(e.target.value)}
              className="rounded-xl border border-slate-300 px-3 py-1.5 text-xs text-slate-800 focus:border-emerald-500 focus:outline-none"
            >
              <option value="">Todos los Estados</option>
              <option value="ABIERTO">Solo Abiertos</option>
              <option value="CERRADO">Solo Cerrados</option>
            </select>
          </div>
          <button
            onClick={() => void loadData()}
            className="inline-flex items-center gap-1.5 rounded-xl bg-slate-800 hover:bg-slate-900 px-3.5 py-1.5 text-xs font-bold text-white transition active:scale-95"
          >
            <Search className="h-3.5 w-3.5" />
            <span>Filtrar</span>
          </button>
        </div>

        <span className="text-xs text-slate-500">
          Mostrando <b>{items.length}</b> de <b>{total}</b> turnos
        </span>
      </div>

      {/* Tabla de Turnos */}
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-[11px] font-bold uppercase tracking-wider text-slate-500 border-b border-slate-200">
              <tr>
                <th className="py-3 px-4">N° Turno</th>
                <th className="py-3 px-4">Cajero</th>
                <th className="py-3 px-4">Apertura</th>
                <th className="py-3 px-4">Cierre</th>
                <th className="py-3 px-4 text-right">Fondo Ini.</th>
                <th className="py-3 px-4 text-right">Efvo. Cobrado</th>
                <th className="py-3 px-4 text-right">QR / Bancos</th>
                <th className="py-3 px-4 text-right">Recaudado</th>
                <th className="py-3 px-4 text-right">Saldo Esp.</th>
                <th className="py-3 px-4 text-right">Físico Contado</th>
                <th className="py-3 px-4 text-center">Cuadre</th>
                <th className="py-3 px-4 text-center">Estado</th>
                <th className="py-3 px-4 text-center">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={13} className="py-12 text-center text-slate-400">
                    <RefreshCw className="h-6 w-6 animate-spin mx-auto text-emerald-600 mb-2" />
                    <span>Cargando historial de turnos...</span>
                  </td>
                </tr>
              ) : items.length === 0 ? (
                <tr>
                  <td colSpan={13} className="py-12 text-center text-slate-400">
                    No se encontraron turnos de caja registrados con los filtros aplicados.
                  </td>
                </tr>
              ) : (
                items.map((t) => {
                  const dif = t.diferencia_efectivo;
                  const esAbierto = t.estado === "ABIERTO";

                  return (
                    <tr key={t.id} className="hover:bg-slate-50/80 transition">
                      <td className="py-3 px-4 font-mono font-bold text-slate-900">
                        #{t.id}
                      </td>
                      <td className="py-3 px-4">
                        <div className="font-bold text-slate-900">{t.cajero_nombre}</div>
                        <div className="text-[10px] text-slate-400">@{t.cajero_usuario}</div>
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <div className="font-medium text-slate-800">
                          {new Date(t.fecha_apertura).toLocaleDateString("es-BO")}
                        </div>
                        <div className="text-[10px] text-slate-400">
                          {new Date(t.fecha_apertura).toLocaleTimeString("es-BO", { hour: "2-digit", minute: "2-digit" })}
                        </div>
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        {t.fecha_cierre ? (
                          <>
                            <div className="font-medium text-slate-800">
                              {new Date(t.fecha_cierre).toLocaleDateString("es-BO")}
                            </div>
                            <div className="text-[10px] text-slate-400">
                              {new Date(t.fecha_cierre).toLocaleTimeString("es-BO", { hour: "2-digit", minute: "2-digit" })}
                            </div>
                          </>
                        ) : (
                          <span className="text-[11px] font-bold text-emerald-600 animate-pulse">En curso</span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-right font-medium text-slate-700">
                        Bs {fmtMoney(t.monto_inicial)}
                      </td>
                      <td className="py-3 px-4 text-right font-bold text-emerald-700">
                        Bs {fmtMoney(t.total_efectivo_cobrado)}
                      </td>
                      <td className="py-3 px-4 text-right font-medium text-sky-700">
                        Bs {fmtMoney(t.total_qr_cobrado + t.total_transferencia_cobrado)}
                      </td>
                      <td className="py-3 px-4 text-right font-black text-slate-900">
                        Bs {fmtMoney(t.total_recaudado)}
                      </td>
                      <td className="py-3 px-4 text-right font-bold text-slate-700">
                        Bs {fmtMoney(t.saldo_esperado_efectivo)}
                      </td>
                      <td className="py-3 px-4 text-right font-bold text-slate-900">
                        {t.total_efectivo_real != null ? `Bs ${fmtMoney(t.total_efectivo_real)}` : "—"}
                      </td>
                      <td className="py-3 px-4 text-center whitespace-nowrap">
                        {dif != null ? (
                          <span
                            className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold ${
                              dif === 0
                                ? "bg-emerald-100 text-emerald-800"
                                : dif < 0
                                ? "bg-rose-100 text-rose-800"
                                : "bg-amber-100 text-amber-800"
                            }`}
                          >
                            {dif === 0 ? "CUADRADO" : dif < 0 ? `FALTA (${fmtMoney(dif)})` : `SOBRA (+${fmtMoney(dif)})`}
                          </span>
                        ) : (
                          <span className="text-slate-300">—</span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-center whitespace-nowrap">
                        <span
                          className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-black tracking-wider uppercase ${
                            esAbierto
                              ? "bg-emerald-100 text-emerald-800 border border-emerald-300"
                              : "bg-slate-100 text-slate-600"
                          }`}
                        >
                          {t.estado}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-center whitespace-nowrap">
                        <div className="flex items-center justify-center gap-1.5">
                          <button
                            onClick={() => void verDetalle(t.id)}
                            title="Ver Comprobantes del Turno"
                            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-200 hover:text-slate-900 transition"
                          >
                            <Eye className="h-4 w-4" />
                          </button>
                          <button
                            onClick={() => void handleDescargarPdf(t.id)}
                            title="Descargar Acta de Arqueo en PDF"
                            className="rounded-lg p-1.5 text-orange-600 hover:bg-orange-100 hover:text-orange-800 transition"
                          >
                            <Download className="h-4 w-4" />
                          </button>
                          {esAdmin && esAbierto && (
                            <button
                              onClick={() => abrirCierreForzoso(t)}
                              title="Cierre Forzoso por Administración"
                              className="rounded-lg p-1.5 text-rose-600 hover:bg-rose-100 hover:text-rose-800 transition"
                            >
                              <Lock className="h-4 w-4" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* ================================================================= */}
      {/* MODAL: DETALLE Y RECIBOS DEL TURNO                                */}
      {/* ================================================================= */}
      {turnoDetalle && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4 overflow-y-auto animate-in fade-in duration-200">
          <div className="w-full max-w-3xl rounded-2xl bg-white shadow-2xl border border-slate-200 overflow-hidden my-6 max-h-[90vh] flex flex-col">
            <div className="flex items-center justify-between border-b border-slate-100 bg-slate-50 px-6 py-4">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700">
                  <Wallet className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900">
                    Detalle del Turno #{turnoDetalle.id} · {turnoDetalle.cajero_nombre}
                  </h3>
                  <p className="text-xs text-slate-500">
                    Apertura: {new Date(turnoDetalle.fecha_apertura).toLocaleString("es-BO")}
                    {turnoDetalle.fecha_cierre && ` · Cierre: ${new Date(turnoDetalle.fecha_cierre).toLocaleString("es-BO")}`}
                  </p>
                </div>
              </div>
              <button
                onClick={() => setTurnoDetalle(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-200 hover:text-slate-700"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="p-6 overflow-y-auto flex-1 space-y-5">
              {/* Tarjetas de Desglose Financiero */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 bg-slate-50 p-4 rounded-xl border border-slate-200 text-xs">
                <div>
                  <span className="text-[10px] uppercase font-bold text-slate-400">Fondo Inicial</span>
                  <p className="font-bold text-slate-800 text-sm">Bs {fmtMoney(turnoDetalle.monto_inicial)}</p>
                </div>
                <div>
                  <span className="text-[10px] uppercase font-bold text-slate-400">Efectivo Cobrado</span>
                  <p className="font-bold text-emerald-700 text-sm">Bs {fmtMoney(turnoDetalle.total_efectivo_cobrado)}</p>
                </div>
                <div>
                  <span className="text-[10px] uppercase font-bold text-slate-400">QR / Bancos</span>
                  <p className="font-bold text-sky-700 text-sm">
                    Bs {fmtMoney(turnoDetalle.total_qr_cobrado + turnoDetalle.total_transferencia_cobrado)}
                  </p>
                </div>
                <div>
                  <span className="text-[10px] uppercase font-bold text-slate-400">Total Recaudado</span>
                  <p className="font-black text-slate-900 text-sm">Bs {fmtMoney(turnoDetalle.total_recaudado)}</p>
                </div>
              </div>

              {/* Lista de Recibos */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-700">
                    Comprobantes Emitidos ({turnoDetalle.recibos?.length || 0})
                  </h4>
                  <button
                    onClick={() => void handleDescargarPdf(turnoDetalle.id)}
                    className="inline-flex items-center gap-1.5 text-xs font-bold text-orange-600 hover:text-orange-700"
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span>Descargar Acta PDF</span>
                  </button>
                </div>

                <div className="max-h-72 overflow-y-auto rounded-xl border border-slate-200 divide-y divide-slate-100 text-xs">
                  {turnoDetalle.recibos && turnoDetalle.recibos.length > 0 ? (
                    turnoDetalle.recibos.map((r) => (
                      <div key={r.id ?? r.numero_recibo} className="flex items-center justify-between p-3 hover:bg-slate-50">
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-mono font-bold text-slate-900">{r.numero_recibo}</span>
                            <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-600">
                              {r.concepto}
                            </span>
                            <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
                              {r.metodo_pago}
                            </span>
                          </div>
                          <p className="mt-0.5 text-xs font-medium text-slate-700">
                            {r.estudiante_nombre} {r.estudiante_ci && `(CI: ${r.estudiante_ci})`}
                          </p>
                        </div>
                        <div className="text-right">
                          <span className="text-sm font-black text-emerald-700">Bs {fmtMoney(r.monto)}</span>
                          {r.hora && <p className="text-[10px] text-slate-400">{r.hora}</p>}
                        </div>
                      </div>
                    ))
                  ) : (
                    <div className="p-6 text-center text-slate-400">
                      No se registraron comprobantes en este turno.
                    </div>
                  )}
                </div>
              </div>

              {/* Observaciones si las hay */}
              {(turnoDetalle.observacion_apertura || turnoDetalle.observacion_cierre) && (
                <div className="rounded-xl bg-amber-50/70 border border-amber-200 p-3 text-xs text-amber-900 space-y-1">
                  {turnoDetalle.observacion_apertura && (
                    <p><b>Obs. Apertura:</b> {turnoDetalle.observacion_apertura}</p>
                  )}
                  {turnoDetalle.observacion_cierre && (
                    <p><b>Obs. Cierre:</b> {turnoDetalle.observacion_cierre}</p>
                  )}
                </div>
              )}
            </div>

            <div className="border-t border-slate-100 px-6 py-3 bg-slate-50 flex justify-end">
              <button
                onClick={() => setTurnoDetalle(null)}
                className="rounded-xl px-4 py-2 text-xs font-bold text-slate-600 hover:bg-slate-200 transition"
              >
                Cerrar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* MODAL: CIERRE FORZOSO DE TURNO (ADMIN)                            */}
      {/* ================================================================= */}
      {turnoACerrar && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4 animate-in fade-in duration-200">
          <div className="w-full max-w-md rounded-2xl bg-white shadow-2xl border border-slate-200 overflow-hidden">
            <div className="flex items-center justify-between border-b border-slate-100 bg-rose-50 px-6 py-4">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-rose-200 text-rose-800">
                  <Lock className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900">Cierre Forzoso de Turno</h3>
                  <p className="text-xs text-rose-700">Supervisión administrativa de caja</p>
                </div>
              </div>
              <button
                onClick={() => setTurnoACerrar(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-200 hover:text-slate-700"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={ejecutarCierreAdmin} className="p-6 space-y-4">
              <p className="text-xs text-slate-600">
                Estás cerrando el turno <b>#{turnoACerrar.id}</b> del cajero <b>{turnoACerrar.cajero_nombre}</b>.
              </p>

              {errorCierreAdmin && (
                <div className="flex items-center gap-2 rounded-xl bg-rose-50 border border-rose-200 p-3 text-xs text-rose-700">
                  <AlertTriangle className="h-4 w-4 shrink-0 text-rose-600" />
                  <span>{errorCierreAdmin}</span>
                </div>
              )}

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1">
                  Efectivo Físico Arqueado (Bs) *
                </label>
                <input
                  type="number"
                  step="0.10"
                  min="0"
                  value={montoContadoAdmin}
                  onChange={(e) => setMontoContadoAdmin(e.target.value)}
                  required
                  className="w-full rounded-xl border border-slate-300 p-2.5 text-sm font-bold text-slate-900 focus:border-rose-500 focus:outline-none"
                />
                <span className="text-[11px] text-slate-400">
                  Esperado en caja: Bs {fmtMoney(turnoACerrar.saldo_esperado_efectivo)}
                </span>
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1">
                  Motivo / Observación de Cierre Forzoso
                </label>
                <textarea
                  rows={2}
                  value={obsCierreAdmin}
                  onChange={(e) => setObsCierreAdmin(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 p-2.5 text-xs text-slate-800 focus:border-rose-500 focus:outline-none"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setTurnoACerrar(null)}
                  className="rounded-xl px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={cerrandoAdmin}
                  className="inline-flex items-center gap-2 rounded-xl bg-rose-600 hover:bg-rose-700 px-4 py-2 text-xs font-bold text-white transition disabled:opacity-50"
                >
                  {cerrandoAdmin ? "Cerrando..." : "Confirmar Cierre Forzoso"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
