import { useEffect, useState } from "react";
import {
  Activity,
  AlertTriangle,
  Clock,
  Download,
  Eye,
  FileText,
  Filter,
  Lock,
  Receipt,
  RefreshCw,
  Search,
  Users,
  Wallet,
  X,
} from "lucide-react";
import { PageHeader } from "../../components/PageHeader";
import { TurnoCajaBanner } from "../../components/cajera/TurnoCajaBanner";
import {
  cerrarTurnoCaja,
  descargarActaArqueoPdf,
  descargarComprobantePago,
  fetchAuditoriaCobros,
  fetchDetalleTurnoCaja,
  fetchEstadoControlCajas,
  fetchTurnosCaja,
  resolveUploadUrl,
  type AuditoriaCobrosParams,
  type CajaEstadoItem,
  type PagoAuditoriaItem,
  type ReciboTurnoItem,
  type ResumenControlCajas,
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

  // Pestaña activa: "control" (Monitor y Turnos) vs "auditoria" (Auditoría de Cobros)
  const [activeTab, setActiveTab] = useState<"control" | "auditoria">("control");

  // ---------------------------------------------------------------------------
  // ESTADO PESTAÑA 1: MONITOR DE CAJAS & TURNOS
  // ---------------------------------------------------------------------------
  const [loadingCajas, setLoadingCajas] = useState(true);
  const [cajas, setCajas] = useState<CajaEstadoItem[]>([]);
  const [resumenCajas, setResumenCajas] = useState<ResumenControlCajas | null>(null);

  const [loadingTurnos, setLoadingTurnos] = useState(true);
  const [itemsTurnos, setItemsTurnos] = useState<TurnoCajaListItem[]>([]);
  const [totalTurnos, setTotalTurnos] = useState(0);
  const [, setTotalesTurnos] = useState({
    suma_recaudado: 0,
    suma_efectivo: 0,
    suma_qr: 0,
    suma_transferencia: 0,
    suma_diferencias: 0,
    abiertos_count: 0,
    cerrados_count: 0,
  });

  // Filtros de Turnos
  const [filtroCajeroTurno, setFiltroCajeroTurno] = useState<number | null>(null);
  const [fechaInicioTurno, setFechaInicioTurno] = useState("");
  const [fechaFinTurno, setFechaFinTurno] = useState("");
  const [filtroEstadoTurno, setFiltroEstadoTurno] = useState("");
  const [pageTurnos] = useState(1);
  const pageSizeTurnos = 25;

  // ---------------------------------------------------------------------------
  // ESTADO PESTAÑA 2: AUDITORÍA DE COBROS POR CAJA / USUARIO
  // ---------------------------------------------------------------------------
  const [loadingAuditoria, setLoadingAuditoria] = useState(false);
  const [pagosAuditoria, setPagosAuditoria] = useState<PagoAuditoriaItem[]>([]);
  const [totalPagosAuditoria, setTotalPagosAuditoria] = useState(0);
  const [totalRegistrosAuditoria, setTotalRegistrosAuditoria] = useState(0);
  const [totalesAuditoria, setTotalesAuditoria] = useState({
    suma_recaudado: 0,
    suma_efectivo: 0,
    suma_qr: 0,
    suma_transferencia: 0,
    cantidad_operaciones: 0,
  });

  // Filtros de Auditoría
  const [filtroCajeroId, setFiltroCajeroId] = useState<number | null>(null);
  const [filtroTemporal, setFiltroTemporal] = useState<"hoy" | "semana" | "mes" | "personalizado" | "todos">("hoy");
  const [fechaInicioAuditoria, setFechaInicioAuditoria] = useState("");
  const [fechaFinAuditoria, setFechaFinAuditoria] = useState("");
  const [filtroConcepto, setFiltroConcepto] = useState("TODOS");
  const [filtroMetodoPago, setFiltroMetodoPago] = useState("TODOS");
  const [searchAuditoria, setSearchAuditoria] = useState("");
  const [pageAuditoria, setPageAuditoria] = useState(1);
  const pageSizeAuditoria = 30;

  // ---------------------------------------------------------------------------
  // MODALES
  // ---------------------------------------------------------------------------
  // Modal Detalle Turno
  const [turnoDetalle, setTurnoDetalle] = useState<(TurnoCajaListItem & { recibos: ReciboTurnoItem[] }) | null>(null);
  const [, setLoadingDetalle] = useState(false);

  // Modal Cierre Forzoso por Admin
  const [turnoACerrar, setTurnoACerrar] = useState<TurnoCajaListItem | null>(null);
  const [montoContadoAdmin, setMontoContadoAdmin] = useState("");
  const [obsCierreAdmin, setObsCierreAdmin] = useState("");
  const [cerrandoAdmin, setCerrandoAdmin] = useState(false);
  const [errorCierreAdmin, setErrorCierreAdmin] = useState("");

  // ---------------------------------------------------------------------------
  // CARGA DE DATOS
  // ---------------------------------------------------------------------------
  const loadCajasEstado = async () => {
    setLoadingCajas(true);
    try {
      const data = await fetchEstadoControlCajas();
      setCajas(data.cajas);
      setResumenCajas(data.resumen_global);
    } catch (err) {
      console.error("Error al cargar estado de control de cajas:", err);
    } finally {
      setLoadingCajas(false);
    }
  };

  const loadTurnosData = async () => {
    setLoadingTurnos(true);
    try {
      const res = await fetchTurnosCaja({
        usuario_id: filtroCajeroTurno || undefined,
        fecha_inicio: fechaInicioTurno || undefined,
        fecha_fin: fechaFinTurno || undefined,
        estado: filtroEstadoTurno || undefined,
        page: pageTurnos,
        page_size: pageSizeTurnos,
      });
      setItemsTurnos(res.items);
      setTotalTurnos(res.total);
      setTotalesTurnos(res.totales);
    } catch (err) {
      console.error("Error al cargar turnos de caja:", err);
    } finally {
      setLoadingTurnos(false);
    }
  };

  const loadAuditoriaData = async () => {
    setLoadingAuditoria(true);
    try {
      const params: AuditoriaCobrosParams = {
        cajero_id: filtroCajeroId || undefined,
        filtro_temporal: filtroTemporal,
        fecha_inicio: filtroTemporal === "personalizado" ? fechaInicioAuditoria || undefined : undefined,
        fecha_fin: filtroTemporal === "personalizado" ? fechaFinAuditoria || undefined : undefined,
        concepto: filtroConcepto !== "TODOS" ? filtroConcepto : undefined,
        metodo_pago: filtroMetodoPago !== "TODOS" ? filtroMetodoPago : undefined,
        search: searchAuditoria.trim() || undefined,
        page: pageAuditoria,
        page_size: pageSizeAuditoria,
      };
      const res = await fetchAuditoriaCobros(params);
      setPagosAuditoria(res.items);
      setTotalPagosAuditoria(res.total);
      setTotalRegistrosAuditoria(res.total_registros ?? res.total);
      setTotalesAuditoria(res.totales);
    } catch (err) {
      console.error("Error al cargar auditoría de cobros:", err);
    } finally {
      setLoadingAuditoria(false);
    }
  };

  // Efectos de carga inicial y actualización
  useEffect(() => {
    void loadCajasEstado();
    void loadTurnosData();
  }, [pageTurnos, filtroEstadoTurno, filtroCajeroTurno]);

  useEffect(() => {
    if (activeTab === "auditoria") {
      void loadAuditoriaData();
    }
  }, [activeTab, filtroCajeroId, filtroTemporal, filtroConcepto, filtroMetodoPago, pageAuditoria]);

  // Actualización en tiempo real vía SSE
  useRealtimeRefresh({
    modules: ["cajera", "turnos_caja", "pagos"],
    onRefresh: () => {
      void loadCajasEstado();
      void loadTurnosData();
      if (activeTab === "auditoria") {
        void loadAuditoriaData();
      }
    },
  });

  // ---------------------------------------------------------------------------
  // HANDLERS DE DESCARGA & ACCIONES
  // ---------------------------------------------------------------------------
  const handleDescargarActaPdf = async (turnoId: number) => {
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

  const handleDescargarComprobantePdf = async (grupoOrecibo: string, incluirDescuento = false) => {
    try {
      const blob = await descargarComprobantePago(grupoOrecibo, incluirDescuento);
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `Comprobante_${grupoOrecibo}${incluirDescuento ? "_con_descuento" : ""}.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
    } catch (err) {
      console.error("Error al descargar comprobante PDF:", err);
      alert("No se pudo descargar el comprobante en PDF.");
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
      await loadCajasEstado();
      await loadTurnosData();
    } catch (err: any) {
      setErrorCierreAdmin(err?.response?.data?.detail || "No se pudo cerrar el turno.");
    } finally {
      setCerrandoAdmin(false);
    }
  };

  const irAuditoriaDeCaja = (cajeroId: number) => {
    setFiltroCajeroId(cajeroId);
    setFiltroTemporal("todos");
    setActiveTab("auditoria");
  };

  const recargarTodo = () => {
    void loadCajasEstado();
    void loadTurnosData();
    if (activeTab === "auditoria") {
      void loadAuditoriaData();
    }
  };

  return (
    <div className="space-y-6 pb-12">
      <PageHeader
        eyebrow="Cobranzas & Contabilidad"
        title="Control de Turnos, Cajas y Arqueo"
        description="Monitoreo en vivo del funcionamiento de cajas, gestión integral de jornadas, conciliación de efectivo y auditoría de cobros con emisión de comprobantes oficiales."
      />

      {/* Banner de Turno Activo del Usuario Actual */}
      <TurnoCajaBanner onShiftChanged={recargarTodo} />

      {/* ===================================================================== */}
      {/* NAVEGACIÓN POR PESTAÑAS (TABS)                                        */}
      {/* ===================================================================== */}
      <div className="flex border-b border-slate-200 bg-white px-2 pt-2 rounded-t-2xl shadow-sm">
        <button
          onClick={() => setActiveTab("control")}
          className={`flex items-center gap-2.5 px-6 py-3.5 text-xs font-bold border-b-2 transition ${
            activeTab === "control"
              ? "border-emerald-600 text-emerald-700 bg-emerald-50/50 rounded-t-xl"
              : "border-transparent text-slate-500 hover:text-slate-800 hover:bg-slate-50"
          }`}
        >
          <Activity className="h-4 w-4" />
          <span>Monitor y Control de Cajas</span>
          {resumenCajas && (
            <span
              className={`ml-1.5 px-2 py-0.5 rounded-full text-[10px] font-extrabold ${
                resumenCajas.cajas_activas > 0
                  ? "bg-emerald-100 text-emerald-800 border border-emerald-300 animate-pulse"
                  : "bg-slate-100 text-slate-600"
              }`}
            >
              {resumenCajas.cajas_activas} en función
            </span>
          )}
        </button>

        <button
          onClick={() => setActiveTab("auditoria")}
          className={`flex items-center gap-2.5 px-6 py-3.5 text-xs font-bold border-b-2 transition ${
            activeTab === "auditoria"
              ? "border-emerald-600 text-emerald-700 bg-emerald-50/50 rounded-t-xl"
              : "border-transparent text-slate-500 hover:text-slate-800 hover:bg-slate-50"
          }`}
        >
          <Receipt className="h-4 w-4" />
          <span>Auditoría y Registro de Cobros</span>
          <span className="ml-1.5 px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-slate-100 text-slate-600">
            Detalle por Caja
          </span>
        </button>
      </div>

      {/* ===================================================================== */}
      {/* CONTENIDO PESTAÑA 1: MONITOR Y CONTROL DE CAJAS (EN VIVO)             */}
      {/* ===================================================================== */}
      {activeTab === "control" && (
        <div className="space-y-6">
          {/* SECCIÓN 1: MONITOR DE TERMINALES / CAJAS EN VIVO */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-black uppercase tracking-wider text-slate-800 flex items-center gap-2">
                  <Activity className="h-4 w-4 text-emerald-600" />
                  Terminales de Cobro Institucionales
                </h3>
                <p className="text-xs text-slate-500">
                  Estado en tiempo real de cada caja: verifica si el cajero ya inició su jornada o si se encuentra sin iniciar.
                </p>
              </div>
              <button
                onClick={recargarTodo}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-600 hover:bg-slate-50 shadow-sm transition"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                <span>Actualizar Estado</span>
              </button>
            </div>

            {loadingCajas ? (
              <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-slate-400">
                <RefreshCw className="h-6 w-6 animate-spin mx-auto text-emerald-600 mb-2" />
                <span>Verificando estado de cajas en vivo...</span>
              </div>
            ) : cajas.length === 0 ? (
              <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-slate-500">
                No se encontraron cajas registradas en el sistema.
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {cajas.map((c) => {
                  const enFuncion = c.en_funcion;
                  const esMiCaja = user?.id === c.usuario_id;

                  return (
                    <div
                      key={c.usuario_id}
                      className={`relative rounded-2xl border p-5 transition shadow-sm ${
                        enFuncion
                          ? "border-emerald-300 bg-gradient-to-b from-emerald-50/40 to-white ring-1 ring-emerald-400/30"
                          : "border-slate-200 bg-white hover:border-slate-300"
                      }`}
                    >
                      {/* Cabecera de la tarjeta */}
                      <div className="flex items-start justify-between gap-2 mb-3">
                        <div className="flex items-center gap-3">
                          <div
                            className={`flex h-11 w-11 items-center justify-center rounded-xl font-black ${
                              enFuncion
                                ? "bg-emerald-600 text-white shadow-md shadow-emerald-500/20"
                                : "bg-slate-100 text-slate-500"
                            }`}
                          >
                            <Wallet className="h-5 w-5" />
                          </div>
                          <div>
                            <div className="flex items-center gap-2">
                              <span className="font-mono text-sm font-black text-slate-900">
                                {c.caja_codigo}
                              </span>
                              {esMiCaja && (
                                <span className="rounded-md bg-blue-100 px-1.5 py-0.5 text-[9px] font-black text-blue-700">
                                  TU USUARIO
                                </span>
                              )}
                            </div>
                            <p className="text-xs font-bold text-slate-800 line-clamp-1">
                              {c.nombre_completo}
                            </p>
                            <p className="text-[10px] text-slate-400">@{c.nombre_usuario} · {c.rol}</p>
                          </div>
                        </div>

                        {/* Badge de estado en función vs sin iniciar */}
                        {enFuncion ? (
                          <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-100 px-2.5 py-1 text-[10px] font-black tracking-wide text-emerald-800 border border-emerald-300 shadow-sm animate-pulse">
                            <span className="h-2 w-2 rounded-full bg-emerald-600" />
                            EN FUNCIÓN
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-2.5 py-1 text-[10px] font-bold text-slate-600 border border-slate-200">
                            <span className="h-2 w-2 rounded-full bg-slate-400" />
                            SIN INICIAR
                          </span>
                        )}
                      </div>

                      {/* Cuerpo de la tarjeta según estado */}
                      {enFuncion ? (
                        <div className="space-y-3 border-t border-emerald-100 pt-3">
                          <div className="flex items-center justify-between text-xs">
                            <span className="text-slate-500 flex items-center gap-1 font-medium">
                              <Clock className="h-3.5 w-3.5 text-emerald-600" />
                              Hora de Inicio:
                            </span>
                            <span className="font-bold text-slate-800">
                              {c.hora_apertura || "Hoy"}
                            </span>
                          </div>

                          <div className="grid grid-cols-2 gap-2 rounded-xl bg-emerald-50/70 p-2.5 text-xs border border-emerald-100">
                            <div>
                              <span className="text-[10px] font-bold uppercase text-slate-400">Fondo Inicial</span>
                              <p className="font-bold text-slate-800">Bs {fmtMoney(c.monto_inicial)}</p>
                            </div>
                            <div>
                              <span className="text-[10px] font-bold uppercase text-slate-400">Total Recaudado</span>
                              <p className="font-black text-emerald-700 text-sm">Bs {fmtMoney(c.total_recaudado)}</p>
                            </div>
                            <div className="pt-1 border-t border-emerald-200/50">
                              <span className="text-[10px] text-slate-400">Efectivo Gaveta:</span>
                              <p className="font-bold text-slate-700">Bs {fmtMoney(c.total_efectivo)}</p>
                            </div>
                            <div className="pt-1 border-t border-emerald-200/50">
                              <span className="text-[10px] text-slate-400">QR / Transferencias:</span>
                              <p className="font-bold text-sky-700">Bs {fmtMoney(c.total_qr + c.total_transferencia)}</p>
                            </div>
                          </div>

                          <div className="flex items-center justify-between text-[11px] text-slate-500">
                            <span>Comprobantes emitidos: <b>{c.cantidad_transacciones}</b></span>
                            <span className="text-[10px] font-semibold text-emerald-800">Turno #{c.turno_id}</span>
                          </div>

                          {/* Acciones de la caja abierta */}
                          <div className="flex items-center gap-2 pt-1">
                            {c.turno_id && (
                              <button
                                onClick={() => void verDetalle(c.turno_id!)}
                                className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 px-3 py-1.5 text-xs font-bold text-slate-700 transition"
                              >
                                <Eye className="h-3.5 w-3.5 text-slate-500" />
                                <span>Comprobantes</span>
                              </button>
                            )}
                            <button
                              onClick={() => irAuditoriaDeCaja(c.usuario_id)}
                              className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-slate-800 hover:bg-slate-900 px-3 py-1.5 text-xs font-bold text-white transition"
                              title="Auditar cobros de esta caja"
                            >
                              <Receipt className="h-3.5 w-3.5" />
                              <span>Auditar</span>
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div className="space-y-3 border-t border-slate-100 pt-3 text-xs">
                          <div className="rounded-xl bg-slate-50 p-3 text-center text-slate-500 space-y-1">
                            <p className="font-medium text-slate-700">Caja no ha iniciado jornada hoy</p>
                            {c.ultimo_cierre ? (
                              <p className="text-[10px] text-slate-400">
                                Último cierre: {new Date(c.ultimo_cierre).toLocaleDateString("es-BO")}{" "}
                                {new Date(c.ultimo_cierre).toLocaleTimeString("es-BO", { hour: "2-digit", minute: "2-digit" })}
                              </p>
                            ) : (
                              <p className="text-[10px] text-slate-400">Sin jornadas previas registradas</p>
                            )}
                          </div>

                          <div className="flex items-center justify-between pt-1">
                            <button
                              onClick={() => irAuditoriaDeCaja(c.usuario_id)}
                              className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 px-3 py-2 text-xs font-bold text-slate-700 transition"
                            >
                              <Receipt className="h-3.5 w-3.5 text-slate-500" />
                              <span>Ver Historial de Cobros</span>
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* SECCIÓN 2: TABLA DE HISTORIAL DE JORNADAS Y CIERRES DE CAJA (ARQUEOS) */}
          <div className="space-y-3">
            <div>
              <h3 className="text-sm font-black uppercase tracking-wider text-slate-800 flex items-center gap-2">
                <Clock className="h-4 w-4 text-emerald-600" />
                Historial de Jornadas y Cierres de Caja
              </h3>
              <p className="text-xs text-slate-500">
                Auditoría oficial de aperturas y arqueos de caja registrados por cada cajero. Puedes revisar actas y descargar el PDF oficial.
              </p>
            </div>

            {/* Barra de Filtros de Turnos */}
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
              <div className="flex flex-wrap items-center gap-3">
                <div className="flex items-center gap-2 text-xs">
                  <span className="font-bold text-slate-600">Cajero:</span>
                  <select
                    value={filtroCajeroTurno ?? ""}
                    onChange={(e) => setFiltroCajeroTurno(e.target.value ? Number(e.target.value) : null)}
                    className="rounded-xl border border-slate-300 px-3 py-1.5 text-xs text-slate-800 focus:border-emerald-500 focus:outline-none"
                  >
                    <option value="">Todos los Cajeros</option>
                    {cajas.map((c) => (
                      <option key={c.usuario_id} value={c.usuario_id}>
                        {c.caja_codigo} - {c.nombre_completo}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="flex items-center gap-2 text-xs">
                  <span className="font-bold text-slate-600">Desde:</span>
                  <input
                    type="date"
                    value={fechaInicioTurno}
                    onChange={(e) => setFechaInicioTurno(e.target.value)}
                    className="rounded-xl border border-slate-300 px-3 py-1.5 text-xs text-slate-800 focus:border-emerald-500 focus:outline-none"
                  />
                </div>
                <div className="flex items-center gap-2 text-xs">
                  <span className="font-bold text-slate-600">Hasta:</span>
                  <input
                    type="date"
                    value={fechaFinTurno}
                    onChange={(e) => setFechaFinTurno(e.target.value)}
                    className="rounded-xl border border-slate-300 px-3 py-1.5 text-xs text-slate-800 focus:border-emerald-500 focus:outline-none"
                  />
                </div>
                <div className="flex items-center gap-2 text-xs">
                  <span className="font-bold text-slate-600">Estado:</span>
                  <select
                    value={filtroEstadoTurno}
                    onChange={(e) => setFiltroEstadoTurno(e.target.value)}
                    className="rounded-xl border border-slate-300 px-3 py-1.5 text-xs text-slate-800 focus:border-emerald-500 focus:outline-none"
                  >
                    <option value="">Todos los Estados</option>
                    <option value="ABIERTO">Solo Abiertos</option>
                    <option value="CERRADO">Solo Cerrados</option>
                  </select>
                </div>
                <button
                  onClick={() => void loadTurnosData()}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-slate-800 hover:bg-slate-900 px-3.5 py-1.5 text-xs font-bold text-white transition active:scale-95"
                >
                  <Search className="h-3.5 w-3.5" />
                  <span>Filtrar</span>
                </button>
              </div>

              <span className="text-xs text-slate-500">
                Mostrando <b>{itemsTurnos.length}</b> de <b>{totalTurnos}</b> turnos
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
                    {loadingTurnos ? (
                      <tr>
                        <td colSpan={13} className="py-12 text-center text-slate-400">
                          <RefreshCw className="h-6 w-6 animate-spin mx-auto text-emerald-600 mb-2" />
                          <span>Cargando historial de turnos...</span>
                        </td>
                      </tr>
                    ) : itemsTurnos.length === 0 ? (
                      <tr>
                        <td colSpan={13} className="py-12 text-center text-slate-400">
                          No se encontraron turnos de caja registrados con los filtros aplicados.
                        </td>
                      </tr>
                    ) : (
                      itemsTurnos.map((t) => {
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
                                  onClick={() => void handleDescargarActaPdf(t.id)}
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
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* CONTENIDO PESTAÑA 2: AUDITORÍA Y REGISTRO DE COBROS POR CAJA          */}
      {/* ===================================================================== */}
      {activeTab === "auditoria" && (
        <div className="space-y-6">
          {/* PANEL DE FILTROS AVANZADOS DE AUDITORÍA */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-sm font-black uppercase tracking-wider text-slate-900 flex items-center gap-2">
                  <Filter className="h-4 w-4 text-emerald-600" />
                  Filtros de Auditoría de Cobros
                </h3>
                <p className="text-xs text-slate-500">
                  Selecciona una caja en específico o un operador para ver todos sus comprobantes y filtra por fechas o tipo de pago.
                </p>
              </div>

              <button
                onClick={() => void loadAuditoriaData()}
                className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 px-4 py-2 text-xs font-bold text-white shadow-sm transition active:scale-95"
              >
                <Search className="h-3.5 w-3.5" />
                <span>Aplicar Filtros</span>
              </button>
            </div>

            {/* Selector de Cajas / Cajeros */}
            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-2">
                1. Seleccionar Caja / Operador:
              </label>
              <div className="flex flex-wrap gap-2">
                <button
                  onClick={() => setFiltroCajeroId(null)}
                  className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-1.5 text-xs font-bold transition ${
                    filtroCajeroId === null
                      ? "bg-slate-900 text-white shadow-sm"
                      : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                  }`}
                >
                  <Users className="h-3.5 w-3.5" />
                  <span>Todas las Cajas</span>
                </button>

                {cajas.map((c) => (
                  <button
                    key={c.usuario_id}
                    onClick={() => setFiltroCajeroId(c.usuario_id)}
                    className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-1.5 text-xs font-bold transition border ${
                      filtroCajeroId === c.usuario_id
                        ? "bg-emerald-600 text-white border-emerald-600 shadow-sm"
                        : "bg-white text-slate-700 border-slate-200 hover:border-emerald-400 hover:bg-emerald-50/30"
                    }`}
                  >
                    <Wallet className="h-3.5 w-3.5" />
                    <span>
                      {c.caja_codigo} · {c.nombre_completo.split(" ")[0]}
                    </span>
                    {c.en_funcion && (
                      <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
                    )}
                  </button>
                ))}
              </div>
            </div>

            {/* Filtros de Fecha Rápidos y Personalizados */}
            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-2">
                2. Período de Tiempo:
              </label>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  onClick={() => setFiltroTemporal("hoy")}
                  className={`rounded-xl px-3 py-1.5 text-xs font-bold transition ${
                    filtroTemporal === "hoy"
                      ? "bg-emerald-100 text-emerald-800 border border-emerald-300"
                      : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                  }`}
                >
                  Hoy (Diario)
                </button>
                <button
                  onClick={() => setFiltroTemporal("semana")}
                  className={`rounded-xl px-3 py-1.5 text-xs font-bold transition ${
                    filtroTemporal === "semana"
                      ? "bg-emerald-100 text-emerald-800 border border-emerald-300"
                      : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                  }`}
                >
                  Esta Semana
                </button>
                <button
                  onClick={() => setFiltroTemporal("mes")}
                  className={`rounded-xl px-3 py-1.5 text-xs font-bold transition ${
                    filtroTemporal === "mes"
                      ? "bg-emerald-100 text-emerald-800 border border-emerald-300"
                      : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                  }`}
                >
                  Este Mes
                </button>
                <button
                  onClick={() => setFiltroTemporal("personalizado")}
                  className={`rounded-xl px-3 py-1.5 text-xs font-bold transition ${
                    filtroTemporal === "personalizado"
                      ? "bg-emerald-100 text-emerald-800 border border-emerald-300"
                      : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                  }`}
                >
                  Rango Personalizado
                </button>
                <button
                  onClick={() => setFiltroTemporal("todos")}
                  className={`rounded-xl px-3 py-1.5 text-xs font-bold transition ${
                    filtroTemporal === "todos"
                      ? "bg-emerald-100 text-emerald-800 border border-emerald-300"
                      : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                  }`}
                >
                  Histórico Completo
                </button>
              </div>

              {filtroTemporal === "personalizado" && (
                <div className="flex flex-wrap items-center gap-3 mt-3 pt-3 border-t border-slate-100">
                  <div className="flex items-center gap-2 text-xs">
                    <span className="font-bold text-slate-600">Fecha Inicio:</span>
                    <input
                      type="date"
                      value={fechaInicioAuditoria}
                      onChange={(e) => setFechaInicioAuditoria(e.target.value)}
                      className="rounded-xl border border-slate-300 px-3 py-1.5 text-xs text-slate-800 focus:border-emerald-500 focus:outline-none"
                    />
                  </div>
                  <div className="flex items-center gap-2 text-xs">
                    <span className="font-bold text-slate-600">Fecha Fin:</span>
                    <input
                      type="date"
                      value={fechaFinAuditoria}
                      onChange={(e) => setFechaFinAuditoria(e.target.value)}
                      className="rounded-xl border border-slate-300 px-3 py-1.5 text-xs text-slate-800 focus:border-emerald-500 focus:outline-none"
                    />
                  </div>
                </div>
              )}
            </div>

            {/* Filtros Adicionales: Tipo Operación, Método y Buscador */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2">
              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                  Tipo de Operación:
                </label>
                <select
                  value={filtroConcepto}
                  onChange={(e) => setFiltroConcepto(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 p-2 text-xs text-slate-800 focus:border-emerald-500 focus:outline-none"
                >
                  <option value="TODOS">Todos los Conceptos</option>
                  <option value="CUOTA">Cuota de Plan de Pago</option>
                  <option value="GARANTIA">Garantía de Inscripción</option>
                  <option value="ADMISION">Admisión / Reserva</option>
                  <option value="MATRICULA">Matrícula</option>
                  <option value="OTRO">Otros Ingresos / Trámites</option>
                  <option value="DEUDA_HISTORICA">Deuda Histórica</option>
                  <option value="DESCUENTO">Descuentos / Condonaciones</option>
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                  Método de Pago:
                </label>
                <select
                  value={filtroMetodoPago}
                  onChange={(e) => setFiltroMetodoPago(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 p-2 text-xs text-slate-800 focus:border-emerald-500 focus:outline-none"
                >
                  <option value="TODOS">Todos los Métodos</option>
                  <option value="EFECTIVO">Solo Efectivo Físico</option>
                  <option value="QR">Solo Pago QR</option>
                  <option value="TRANSFERENCIA">Solo Transferencia Bancaria</option>
                  <option value="DESCUENTO">Solo Descuentos / Condonaciones</option>
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                  Buscar Estudiante o Recibo:
                </label>
                <div className="relative">
                  <Search className="absolute left-3 top-2.5 h-3.5 w-3.5 text-slate-400" />
                  <input
                    type="text"
                    value={searchAuditoria}
                    onChange={(e) => setSearchAuditoria(e.target.value)}
                    placeholder="Nombre, C.I. o N° Recibo..."
                    className="w-full rounded-xl border border-slate-300 pl-8 pr-3 py-2 text-xs text-slate-800 focus:border-emerald-500 focus:outline-none"
                    onKeyDown={(e) => {
                      if (e.key === "Enter") void loadAuditoriaData();
                    }}
                  />
                </div>
              </div>
            </div>
          </div>

          {/* TARJETAS RESUMEN DE LA AUDITORÍA APLICADA */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Total Recaudado</span>
              <p className="text-xl font-black text-emerald-700 mt-1">
                Bs {fmtMoney(totalesAuditoria.suma_recaudado)}
              </p>
              <p className="text-[11px] text-slate-500 mt-0.5">Monto total filtrado</p>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Total Efectivo</span>
              <p className="text-xl font-black text-slate-900 mt-1">
                Bs {fmtMoney(totalesAuditoria.suma_efectivo)}
              </p>
              <p className="text-[11px] text-slate-500 mt-0.5">Ingresado en gavetas</p>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Total Bancarizado</span>
              <p className="text-xl font-black text-sky-700 mt-1">
                Bs {fmtMoney(totalesAuditoria.suma_qr + totalesAuditoria.suma_transferencia)}
              </p>
              <p className="text-[11px] text-slate-500 mt-0.5">QR + Transferencias</p>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Total Transacciones</span>
              <p className="text-xl font-black text-indigo-700 mt-1">
                {totalesAuditoria.cantidad_operaciones} operaciones
              </p>
              <p className="text-[11px] text-slate-500 mt-0.5">{totalRegistrosAuditoria} pagos detallados</p>
            </div>
          </div>

          {/* TABLA DE DETALLE DE AUDITORÍA */}
          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm space-y-3 p-4">
            <div className="flex items-center justify-between pb-2 border-b border-slate-100">
              <span className="text-xs font-bold text-slate-700">
                Operaciones de Cobro ({totalPagosAuditoria} encontradas)
              </span>
              <span className="text-xs text-slate-500">
                Página <b>{pageAuditoria}</b> de {Math.max(1, Math.ceil(totalPagosAuditoria / pageSizeAuditoria))}
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-[11px] font-bold uppercase tracking-wider text-slate-500 border-b border-slate-200">
                  <tr>
                    <th className="py-3 px-3">Comprobante / Recibos</th>
                    <th className="py-3 px-3">Fecha & Hora</th>
                    <th className="py-3 px-3">Estudiante</th>
                    <th className="py-3 px-3">Carrera</th>
                    <th className="py-3 px-3">Concepto / Detalle</th>
                    <th className="py-3 px-3">Descuento / Autorización</th>
                    <th className="py-3 px-3 text-center">Método</th>
                    <th className="py-3 px-3 text-right">Monto (Bs)</th>
                    <th className="py-3 px-3 text-center">Turno</th>
                    <th className="py-3 px-3 text-center">Acciones</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {loadingAuditoria ? (
                    <tr>
                      <td colSpan={10} className="py-12 text-center text-slate-400">
                        <RefreshCw className="h-6 w-6 animate-spin mx-auto text-emerald-600 mb-2" />
                        <span>Consultando auditoría de cobros...</span>
                      </td>
                    </tr>
                  ) : pagosAuditoria.length === 0 ? (
                    <tr>
                      <td colSpan={10} className="py-12 text-center text-slate-400">
                        No se encontraron registros de cobro con los filtros seleccionados.
                      </td>
                    </tr>
                  ) : (
                    pagosAuditoria.map((p) => {
                      const metodo = (p.metodo_pago || "").toUpperCase();
                      const esEfectivo = metodo === "EFECTIVO" || metodo === "EFECTIVO_BS";
                      const esQr = metodo === "QR";
                      const esDescuento = metodo === "DESCUENTO";
                      const descuentoMonto = Number(p.descuento_monto || p.descuento_aplicado || 0);
                      const tieneDescuento = descuentoMonto > 0.005;
                      const descuentoPct = Number(p.descuento_pct || 0);
                      const motivoDescuento = p.descuento_motivo || p.observacion;
                      const mostrarObsEnConcepto =
                        Boolean(p.observacion) && (!tieneDescuento || p.observacion !== p.descuento_motivo);
                      const comprobante = p.grupo_comprobante || p.numero_recibo;
                      const documentoDescuento = resolveUploadUrl(p.descuento_documento_url);

                      return (
                        <tr key={comprobante} className="hover:bg-slate-50/80 transition align-top">
                          <td className="py-3 px-3 font-mono font-bold text-slate-900 whitespace-nowrap">
                            <div>{p.grupo_comprobante || p.numero_recibo}</div>
                            {Number(p.cantidad_cuotas || 1) > 1 ? (
                              <div
                                className="text-[10px] font-sans font-semibold text-violet-600"
                                title={(p.cuotas_detalle || [])
                                  .map((c) => `${c.numero_recibo} · Bs ${fmtMoney(c.monto)}`)
                                  .join("\n")}
                              >
                                {p.cantidad_cuotas} recibos agrupados
                              </div>
                            ) : (
                              p.grupo_comprobante && (
                                <div className="text-[10px] font-sans font-medium text-slate-400">{p.numero_recibo}</div>
                              )
                            )}
                          </td>
                          <td className="py-3 px-3 whitespace-nowrap">
                            <div className="font-medium text-slate-800">
                              {new Date(p.fecha_pago).toLocaleDateString("es-BO")}
                            </div>
                            <div className="text-[10px] text-slate-400">{p.hora || "—"}</div>
                          </td>
                          <td className="py-3 px-3 max-w-[190px]">
                            <div className="font-bold text-slate-900 line-clamp-2" title={p.estudiante_nombre}>
                              {p.estudiante_nombre}
                            </div>
                            <div className="text-[10px] text-slate-400">CI: {p.estudiante_ci || "—"}</div>
                          </td>
                          <td className="py-3 px-3 whitespace-nowrap text-slate-600 font-medium">
                            {p.carrera_nombre || "—"}
                          </td>
                          <td className="py-3 px-3 max-w-[260px]">
                            <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-700">
                              {p.concepto}
                            </span>
                            {p.descripcion && (
                              <p className="text-[10px] text-slate-500 line-clamp-2 mt-1" title={p.descripcion}>
                                {p.descripcion}
                              </p>
                            )}
                            {mostrarObsEnConcepto && (
                              <p className="text-[10px] text-slate-400 line-clamp-2 mt-0.5" title={p.observacion || undefined}>
                                Obs: {p.observacion}
                              </p>
                            )}
                          </td>
                          <td className="py-3 px-3 max-w-[230px]">
                            {tieneDescuento ? (
                              <div className="space-y-0.5">
                                <p className="font-black text-violet-700">
                                  − Bs {fmtMoney(descuentoMonto)}
                                  {descuentoPct > 0 && (
                                    <span className="ml-1 text-[10px] font-bold text-violet-500">({descuentoPct}%)</span>
                                  )}
                                </p>
                                {motivoDescuento && (
                                  <p className="text-[10px] text-slate-500 line-clamp-2" title={motivoDescuento}>
                                    {motivoDescuento}
                                  </p>
                                )}
                                {documentoDescuento ? (
                                  <a
                                    href={documentoDescuento}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="inline-flex items-center gap-1 text-[10px] font-bold text-violet-700 underline hover:text-violet-900"
                                    title="Abrir carta de autorización cargada"
                                  >
                                    <FileText className="h-3 w-3" />
                                    Ver autorización
                                  </a>
                                ) : (
                                  <p className="text-[10px] text-slate-400">Sin documento adjunto</p>
                                )}
                              </div>
                            ) : (
                              <span className="text-slate-300">—</span>
                            )}
                          </td>
                          <td className="py-3 px-3 text-center whitespace-nowrap">
                            <span
                              className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                                esDescuento
                                  ? "bg-violet-50 text-violet-800 border border-violet-200"
                                  : esEfectivo
                                  ? "bg-emerald-50 text-emerald-800 border border-emerald-200"
                                  : esQr
                                  ? "bg-sky-50 text-sky-800 border border-sky-200"
                                  : "bg-slate-50 text-slate-800 border border-slate-200"
                              }`}
                            >
                              {esDescuento ? "🎁 Descuento" : esEfectivo ? "💵 Efectivo" : esQr ? "📱 QR" : "🏦 Transferencia"}
                            </span>
                          </td>
                          <td className="py-3 px-3 text-right whitespace-nowrap">
                            <p className={`font-black text-sm ${esDescuento ? "text-violet-700" : "text-emerald-700"}`}>
                              {esDescuento ? "Sin cobro" : `Bs ${fmtMoney(p.monto)}`}
                            </p>
                            {tieneDescuento && (
                              <p className="text-[10px] text-slate-400">
                                {esDescuento
                                  ? `Descuento Bs ${fmtMoney(descuentoMonto)}`
                                  : `Subtotal Bs ${fmtMoney(p.monto + descuentoMonto)}`}
                              </p>
                            )}
                          </td>
                          <td className="py-3 px-3 text-center whitespace-nowrap">
                            {p.turno_caja_id ? (
                              <span className="rounded-md bg-slate-100 px-1.5 py-0.5 text-[10px] font-bold text-slate-600">
                                #{p.turno_caja_id}
                              </span>
                            ) : (
                              <span className="text-slate-300">—</span>
                            )}
                          </td>
                          <td className="py-3 px-3 text-center whitespace-nowrap">
                            <div className="flex flex-col items-center gap-1">
                              <button
                                onClick={() => void handleDescargarComprobantePdf(comprobante)}
                                title="Reimprimir Comprobante Oficial PDF"
                                className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-bold text-orange-600 hover:bg-orange-50 hover:text-orange-700 transition"
                              >
                                <Download className="h-3.5 w-3.5" />
                                <span>PDF</span>
                              </button>
                              {tieneDescuento && (
                                <button
                                  onClick={() => void handleDescargarComprobantePdf(comprobante, true)}
                                  title="Comprobante + información de aplicación del descuento"
                                  className="inline-flex items-center gap-1 rounded-lg border border-violet-200 bg-violet-50 px-2 py-1 text-[10px] font-bold text-violet-700 hover:bg-violet-100 transition"
                                >
                                  <FileText className="h-3 w-3" />
                                  <span>PDF + descuento</span>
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

            {/* Paginación de Auditoría */}
            {totalPagosAuditoria > pageSizeAuditoria && (
              <div className="flex items-center justify-between border-t border-slate-100 pt-3">
                <button
                  disabled={pageAuditoria <= 1}
                  onClick={() => setPageAuditoria((p) => Math.max(1, p - 1))}
                  className="rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-bold text-slate-600 hover:bg-slate-50 disabled:opacity-40"
                >
                  Anterior
                </button>
                <span className="text-xs text-slate-500 font-medium">
                  Página {pageAuditoria} de {Math.ceil(totalPagosAuditoria / pageSizeAuditoria)}
                </span>
                <button
                  disabled={pageAuditoria >= Math.ceil(totalPagosAuditoria / pageSizeAuditoria)}
                  onClick={() => setPageAuditoria((p) => p + 1)}
                  className="rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-bold text-slate-600 hover:bg-slate-50 disabled:opacity-40"
                >
                  Siguiente
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* MODAL: DETALLE Y RECIBOS DEL TURNO                                    */}
      {/* ===================================================================== */}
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
                    onClick={() => void handleDescargarActaPdf(turnoDetalle.id)}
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
                    <p>
                      <b>Obs. Apertura:</b> {turnoDetalle.observacion_apertura}
                    </p>
                  )}
                  {turnoDetalle.observacion_cierre && (
                    <p>
                      <b>Obs. Cierre:</b> {turnoDetalle.observacion_cierre}
                    </p>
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

      {/* ===================================================================== */}
      {/* MODAL: CIERRE FORZOSO DE TURNO (ADMIN)                                */}
      {/* ===================================================================== */}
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
