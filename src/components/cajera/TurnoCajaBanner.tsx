import React, { useEffect, useState } from "react";
import {
  AlertTriangle,
  Calculator,
  CheckCircle2,
  Clock,
  DollarSign,
  Download,
  Lock,
  PlusCircle,
  QrCode,
  Receipt,
  RefreshCw,
  Wallet,
  X,
} from "lucide-react";
import {
  abrirTurnoCaja,
  cerrarTurnoCaja,
  descargarActaArqueoPdf,
  fetchEstadoActualTurnoCaja,
  fetchResumenActualTurnoCaja,
  type CerrarTurnoCajaResponse,
  type ResumenActualTurnoResponse,
  type TurnoCajaActual,
} from "../../api/client";
import { useRealtimeRefresh } from "../../realtime/useRealtimeRefresh";
import { useAuth } from "../../hooks/AuthProvider";
import { getUserRoleCode, ROLE_ADMIN, ROLE_ADMIN_CAJERA, ROLE_CAJAS } from "../../auth/roles";

interface Props {
  onShiftChanged?: () => void;
  className?: string;
}

function fmtMoney(amount: number | null | undefined): string {
  const val = Number(amount || 0);
  return val.toLocaleString("es-BO", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

export function TurnoCajaBanner({ onShiftChanged, className = "" }: Props) {
  const { user } = useAuth();
  const roleCode = getUserRoleCode(user);
  const esCajasOperativo = roleCode === ROLE_CAJAS;
  const esAdmin = roleCode === ROLE_ADMIN || roleCode === ROLE_ADMIN_CAJERA;

  const [loading, setLoading] = useState(true);
  const [turno, setTurno] = useState<TurnoCajaActual | null>(null);

  // Modales
  const [showAbrirModal, setShowAbrirModal] = useState(false);
  const [montoInicial, setMontoInicial] = useState("0");
  const [obsApertura, setObsApertura] = useState("");
  const [savingAbrir, setSavingAbrir] = useState(false);
  const [errorAbrir, setErrorAbrir] = useState("");

  const [showCerrarModal, setShowCerrarModal] = useState(false);
  const [loadingResumen, setLoadingResumen] = useState(false);
  const [resumen, setResumen] = useState<ResumenActualTurnoResponse | null>(null);
  const [efectivoReal, setEfectivoReal] = useState("");
  const [obsCierre, setObsCierre] = useState("");
  const [savingCerrar, setSavingCerrar] = useState(false);
  const [errorCerrar, setErrorCerrar] = useState("");
  const [resultadoCierre, setResultadoCierre] = useState<CerrarTurnoCajaResponse | null>(null);

  const cargarEstado = async () => {
    try {
      const res = await fetchEstadoActualTurnoCaja();
      setTurno(res.tiene_turno_abierto ? res.turno : null);
    } catch (err) {
      console.error("Error al consultar estado del turno de caja:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void cargarEstado();
  }, []);

  useRealtimeRefresh({
    modules: ["cajera", "turnos_caja"],
    onRefresh: () => void cargarEstado(),
  });

  const handleAbrir = async (e: React.FormEvent) => {
    e.preventDefault();
    const val = montoInicial.trim() === "" ? 0 : Number(montoInicial);
    if (isNaN(val) || val < 0) {
      setErrorAbrir("El monto inicial debe ser un número mayor o igual a 0.");
      return;
    }
    setSavingAbrir(true);
    setErrorAbrir("");
    try {
      await abrirTurnoCaja({
        monto_inicial: val,
        observacion: obsApertura.trim() || undefined,
      });
      setShowAbrirModal(false);
      setMontoInicial("0");
      setObsApertura("");
      await cargarEstado();
      onShiftChanged?.();
    } catch (err: any) {
      setErrorAbrir(err?.response?.data?.detail || "No se pudo abrir el turno de caja.");
    } finally {
      setSavingAbrir(false);
    }
  };

  const abrirModalCierre = async () => {
    setShowCerrarModal(true);
    setLoadingResumen(true);
    setErrorCerrar("");
    setResultadoCierre(null);
    try {
      const res = await fetchResumenActualTurnoCaja();
      setResumen(res);
      // Pre-cargar efectivo real con el saldo esperado para comodidad
      setEfectivoReal(res.saldo_esperado_efectivo.toString());
    } catch (err: any) {
      setErrorCerrar(err?.response?.data?.detail || "Error al cargar desglose de caja.");
    } finally {
      setLoadingResumen(false);
    }
  };

  const handleCerrar = async (e: React.FormEvent) => {
    e.preventDefault();
    const val = Number(efectivoReal);
    if (isNaN(val) || val < 0) {
      setErrorCerrar("Ingresa un monto de efectivo contado válido.");
      return;
    }
    setSavingCerrar(true);
    setErrorCerrar("");
    try {
      const res = await cerrarTurnoCaja({
        total_efectivo_real: val,
        observacion_cierre: obsCierre.trim() || undefined,
      });
      setResultadoCierre(res);
      await cargarEstado();
      onShiftChanged?.();
    } catch (err: any) {
      setErrorCerrar(err?.response?.data?.detail || "No se pudo cerrar el turno de caja.");
    } finally {
      setSavingCerrar(false);
    }
  };

  const descargarPdf = async (turnoId: number) => {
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
      console.error("Error al descargar Acta PDF:", err);
      alert("No se pudo descargar el acta oficial en PDF.");
    }
  };

  if (loading) {
    return (
      <div className={`flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-500 ${className}`}>
        <RefreshCw className="h-4 w-4 animate-spin text-slate-400" />
        <span>Verificando estado de jornada de caja...</span>
      </div>
    );
  }

  // Diferencia calculada en el modal de cierre
  const realNum = Number(efectivoReal || 0);
  const esperadoNum = resumen?.saldo_esperado_efectivo || 0;
  const difModal = Math.round((realNum - esperadoNum) * 100) / 100;

  // Si el usuario es administrador de caja y no tiene turno activo, no mostramos banner de caja cerrada
  if (esAdmin && !turno) {
    return null;
  }

  return (
    <div className={className}>
      {!turno ? (
        // BANNER CAJA CERRADA
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-xl border border-amber-300 bg-gradient-to-r from-amber-50 via-amber-50/70 to-orange-50 p-4 shadow-sm">
          <div className="flex items-start sm:items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-500/20 text-amber-700">
              <Lock className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="inline-flex items-center rounded-full bg-amber-200/80 px-2.5 py-0.5 text-xs font-bold uppercase tracking-wider text-amber-900">
                  Caja Sin Turno Abierto
                </span>
                <span className="text-xs text-amber-700/80">Jornada no iniciada</span>
              </div>
              <p className="mt-0.5 text-xs sm:text-sm text-slate-700">
                Inicia tu turno de caja para registrar cobranzas, asignando tu fondo inicial para cambio y control de arqueo.
              </p>
            </div>
          </div>
          <button
            onClick={() => {
              setMontoInicial("0");
              setObsApertura("");
              setErrorAbrir("");
              setShowAbrirModal(true);
            }}
            className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-bold text-white shadow-md shadow-emerald-600/20 transition hover:bg-emerald-700 active:scale-95"
          >
            <PlusCircle className="h-4 w-4" />
            <span>Iniciar Jornada / Abrir Caja</span>
          </button>
        </div>
      ) : (
        // BANNER CAJA ABIERTA
        <div className="rounded-xl border border-emerald-300 bg-gradient-to-r from-emerald-50 via-emerald-50/50 to-teal-50 p-4 shadow-sm">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            {/* Información del Turno */}
            <div className="flex items-center gap-3">
              <div className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-600 text-white shadow-md shadow-emerald-600/30">
                <Wallet className="h-5 w-5" />
                <span className="absolute -top-1 -right-1 flex h-3 w-3">
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
                  <span className="relative inline-flex h-3 w-3 rounded-full bg-emerald-500" />
                </span>
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-black tracking-wider text-emerald-800 border border-emerald-300">
                    TURNO #{turno.id} EN CURSO
                  </span>
                  <span className="text-xs font-medium text-slate-600 flex items-center gap-1">
                    <Clock className="h-3.5 w-3.5 text-emerald-600" />
                    Apertura: {new Date(turno.fecha_apertura).toLocaleTimeString("es-BO", { hour: "2-digit", minute: "2-digit" })}
                  </span>
                  <span className="text-xs text-slate-500">· Cajero: <b>{turno.cajero_nombre}</b></span>
                </div>
                <p className="mt-0.5 text-xs text-slate-600">
                  Operaciones activas. Todos los cobros se asocian de forma automática a este turno.
                </p>
              </div>
            </div>

            {/* Métricas rápidas y Botón de Cierre */}
            <div className="flex flex-wrap items-center gap-2 sm:gap-4">
              <div className="flex items-center gap-3 bg-white/80 rounded-xl px-3 py-2 border border-emerald-200 text-xs">
                <div>
                  <span className="block text-[10px] uppercase font-bold text-slate-400">Fondo Inicial</span>
                  <span className="font-bold text-slate-700">Bs {fmtMoney(turno.monto_inicial)}</span>
                </div>
                <div className="h-6 w-px bg-slate-200" />
                <div>
                  <span className="block text-[10px] uppercase font-bold text-slate-400">Cobrado Efvo.</span>
                  <span className="font-bold text-emerald-700">+Bs {fmtMoney(turno.total_efectivo)}</span>
                </div>
                <div className="h-6 w-px bg-slate-200" />
                <div>
                  <span className="block text-[10px] uppercase font-bold text-slate-400">Esperado en Caja</span>
                  <span className="font-extrabold text-slate-900 text-sm">Bs {fmtMoney(turno.saldo_esperado_efectivo)}</span>
                </div>
                <div className="h-6 w-px bg-slate-200" />
                <div>
                  <span className="block text-[10px] uppercase font-bold text-slate-400">QR/Bancos</span>
                  <span className="font-bold text-sky-700">Bs {fmtMoney(turno.total_qr + turno.total_transferencia)}</span>
                </div>
                <div className="h-6 w-px bg-slate-200" />
                <div title="Total de recibos emitidos en este turno">
                  <span className="block text-[10px] uppercase font-bold text-slate-400">Recibos</span>
                  <span className="font-bold text-slate-700">{turno.cantidad_transacciones}</span>
                </div>
              </div>

              <button
                onClick={abrirModalCierre}
                className="inline-flex items-center gap-1.5 rounded-xl bg-orange-600 hover:bg-orange-700 px-3.5 py-2 text-xs font-bold text-white shadow-md shadow-orange-600/20 transition active:scale-95 shrink-0"
              >
                <Calculator className="h-4 w-4" />
                <span>Cerrar Turno & Arqueo</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* MODAL 1: ABRIR TURNO DE CAJA                                      */}
      {/* ================================================================= */}
      {showAbrirModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4 animate-in fade-in duration-200">
          <div className="w-full max-w-md rounded-2xl bg-white shadow-2xl border border-slate-200 overflow-hidden">
            <div className="flex items-center justify-between border-b border-slate-100 bg-slate-50 px-6 py-4">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700">
                  <Wallet className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900">Apertura de Turno de Caja</h3>
                  <p className="text-xs text-slate-500">Inicia tu jornada de cobranzas</p>
                </div>
              </div>
              <button
                onClick={() => setShowAbrirModal(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-200 hover:text-slate-700"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleAbrir} className="p-6 space-y-4">
              {errorAbrir && (
                <div className="flex items-center gap-2 rounded-xl bg-rose-50 border border-rose-200 p-3 text-xs text-rose-700">
                  <AlertTriangle className="h-4 w-4 shrink-0 text-rose-600" />
                  <span>{errorAbrir}</span>
                </div>
              )}

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1">
                  Fondo Inicial para Cambio (Efectivo Bs)
                </label>
                <div className="relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm font-bold text-slate-400">Bs</span>
                  <input
                    type="number"
                    step="0.50"
                    min="0"
                    value={montoInicial}
                    onChange={(e) => setMontoInicial(e.target.value)}
                    required
                    placeholder="0.00"
                    className="w-full rounded-xl border border-slate-300 py-2.5 pl-10 pr-4 text-base font-bold text-slate-900 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                  />
                </div>
                <p className="mt-1 text-[11px] text-slate-500">
                  Ingresa el monto físico de dinero entregado en caja para dar cambio (ej. 0 o 100 Bs).
                </p>
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1">
                  Observaciones de Apertura (Opcional)
                </label>
                <textarea
                  rows={2}
                  value={obsApertura}
                  onChange={(e) => setObsApertura(e.target.value)}
                  placeholder="Ej: Inicio de jornada regular turno mañana, billetes de corte menor..."
                  className="w-full rounded-xl border border-slate-300 p-3 text-xs text-slate-800 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                />
              </div>

              <div className="rounded-xl bg-emerald-50/70 border border-emerald-200 p-3 text-xs text-emerald-800 space-y-1">
                <p className="font-bold flex items-center gap-1.5">
                  <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                  Registro con hora exacta
                </p>
                <p className="text-[11px] text-emerald-700">
                  Al iniciar, el sistema capturará la hora y fecha actual de tu jornada laboral.
                </p>
              </div>

              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAbrirModal(false)}
                  className="rounded-xl px-4 py-2.5 text-xs font-semibold text-slate-600 hover:bg-slate-100 transition"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={savingAbrir}
                  className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 px-5 py-2.5 text-xs font-bold text-white shadow-lg shadow-emerald-600/30 transition disabled:opacity-50"
                >
                  {savingAbrir ? (
                    <>
                      <RefreshCw className="h-4 w-4 animate-spin" />
                      <span>Abriendo caja...</span>
                    </>
                  ) : (
                    <>
                      <PlusCircle className="h-4 w-4" />
                      <span>Confirmar Apertura</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* MODAL 2: CIERRE DE TURNO Y ARQUEO CONCILIADO                      */}
      {/* ================================================================= */}
      {showCerrarModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4 overflow-y-auto animate-in fade-in duration-200">
          <div className="w-full max-w-2xl rounded-2xl bg-white shadow-2xl border border-slate-200 overflow-hidden my-6 max-h-[90vh] flex flex-col">
            {/* Header */}
            <div className="flex items-center justify-between border-b border-slate-100 bg-slate-50 px-6 py-4">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-orange-100 text-orange-700">
                  <Calculator className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900">
                    {resultadoCierre ? "Arqueo y Cierre Finalizado" : "Arqueo y Cierre de Turno de Caja"}
                  </h3>
                  <p className="text-xs text-slate-500">Conciliación de dinero físico vs. cobros registrados</p>
                </div>
              </div>
              <button
                onClick={() => setShowCerrarModal(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-200 hover:text-slate-700"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Contenido */}
            <div className="p-6 overflow-y-auto flex-1 space-y-5">
              {resultadoCierre ? (
                // Pantalla de éxito tras cierre
                <div className="text-center py-6 space-y-4">
                  <div className="inline-flex h-16 w-16 items-center justify-center rounded-full bg-emerald-100 text-emerald-600 mb-2">
                    <CheckCircle2 className="h-8 w-8" />
                  </div>
                  <h4 className="text-lg font-black text-slate-900">
                    ¡Turno N° #{resultadoCierre.turno_id} cerrado exitosamente!
                  </h4>
                  <p className="text-sm text-slate-600 max-w-md mx-auto">
                    El balance final ha sido guardado. Resultado del cuadre:{" "}
                    <b
                      className={
                        resultadoCierre.cuadre === "CUADRADO"
                          ? "text-emerald-600"
                          : resultadoCierre.cuadre === "FALTANTE"
                          ? "text-rose-600"
                          : "text-amber-600"
                      }
                    >
                      {resultadoCierre.cuadre} (Bs {fmtMoney(resultadoCierre.diferencia_efectivo)})
                    </b>
                  </p>

                  {/* Resumen final */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 max-w-lg mx-auto bg-slate-50 p-4 rounded-xl border border-slate-200 text-xs">
                    <div>
                      <span className="text-slate-400 text-[10px] uppercase font-bold">Fondo Inicial</span>
                      <p className="font-bold text-slate-700">Bs {fmtMoney(resultadoCierre.monto_inicial)}</p>
                    </div>
                    <div>
                      <span className="text-slate-400 text-[10px] uppercase font-bold">Efectivo Cobrado</span>
                      <p className="font-bold text-emerald-700">Bs {fmtMoney(resultadoCierre.total_efectivo_cobrado)}</p>
                    </div>
                    <div>
                      <span className="text-slate-400 text-[10px] uppercase font-bold">Físico Contado</span>
                      <p className="font-bold text-slate-900">Bs {fmtMoney(resultadoCierre.total_efectivo_real)}</p>
                    </div>
                    <div>
                      <span className="text-slate-400 text-[10px] uppercase font-bold">Total Recaudado</span>
                      <p className="font-bold text-indigo-700">Bs {fmtMoney(resultadoCierre.total_recaudado)}</p>
                    </div>
                  </div>

                  <div className="pt-4 flex flex-wrap items-center justify-center gap-3">
                    <button
                      onClick={() => descargarPdf(resultadoCierre.turno_id)}
                      className="inline-flex items-center gap-2 rounded-xl bg-orange-600 hover:bg-orange-700 px-5 py-2.5 text-xs font-bold text-white shadow-lg shadow-orange-600/30 transition"
                    >
                      <Download className="h-4 w-4" />
                      <span>Descargar Acta Oficial PDF</span>
                    </button>
                    <button
                      onClick={() => setShowCerrarModal(false)}
                      className="rounded-xl border border-slate-300 px-4 py-2.5 text-xs font-bold text-slate-700 hover:bg-slate-100 transition"
                    >
                      Finalizar y Salir
                    </button>
                  </div>
                </div>
              ) : loadingResumen ? (
                <div className="text-center py-12 text-slate-500 space-y-2">
                  <RefreshCw className="h-6 w-6 animate-spin mx-auto text-emerald-600" />
                  <p className="text-sm">Calculando conciliación de pagos del turno...</p>
                </div>
              ) : errorCerrar && !resumen ? (
                <div className="flex items-center gap-2 rounded-xl bg-rose-50 border border-rose-200 p-4 text-xs text-rose-700">
                  <AlertTriangle className="h-5 w-5 shrink-0 text-rose-600" />
                  <span>{errorCerrar}</span>
                </div>
              ) : resumen ? (
                <form onSubmit={handleCerrar} className="space-y-5">
                  {errorCerrar && (
                    <div className="flex items-center gap-2 rounded-xl bg-rose-50 border border-rose-200 p-3 text-xs text-rose-700">
                      <AlertTriangle className="h-4 w-4 shrink-0 text-rose-600" />
                      <span>{errorCerrar}</span>
                    </div>
                  )}

                  {/* 1. Cuadro de balance contable */}
                  <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-3">
                    <h4 className="text-xs font-black uppercase tracking-wider text-slate-500">
                      Balance Teórico del Turno #{resumen.turno_id}
                    </h4>

                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                      <div className="bg-white p-3 rounded-lg border border-slate-200">
                        <span className="text-[10px] uppercase font-bold text-slate-400">Fondo Inicial</span>
                        <p className="font-bold text-slate-800 text-sm">Bs {fmtMoney(resumen.monto_inicial)}</p>
                      </div>
                      <div className="bg-white p-3 rounded-lg border border-slate-200">
                        <span className="text-[10px] uppercase font-bold text-slate-400">+ Efectivo Cobros</span>
                        <p className="font-bold text-emerald-700 text-sm">Bs {fmtMoney(resumen.total_efectivo)}</p>
                      </div>
                      <div className="bg-emerald-50 p-3 rounded-lg border border-emerald-200 col-span-2">
                        <span className="text-[10px] uppercase font-bold text-emerald-700">= Saldo Físico Esperado</span>
                        <p className="font-black text-emerald-900 text-base">Bs {fmtMoney(resumen.saldo_esperado_efectivo)}</p>
                        <span className="text-[10px] text-emerald-600">Dinero que debe existir en el cajón de caja</span>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-4 text-xs text-slate-600 pt-1">
                      <span className="flex items-center gap-1 font-medium">
                        <QrCode className="h-3.5 w-3.5 text-sky-600" />
                        Cobros QR: <b>Bs {fmtMoney(resumen.total_qr)}</b>
                      </span>
                      <span className="flex items-center gap-1 font-medium">
                        <DollarSign className="h-3.5 w-3.5 text-indigo-600" />
                        Transferencias: <b>Bs {fmtMoney(resumen.total_transferencia)}</b>
                      </span>
                      <span className="font-bold text-slate-800">
                        Total Recaudado: <b>Bs {fmtMoney(resumen.total_recaudado)}</b> ({resumen.cantidad_transacciones} recibos)
                      </span>
                    </div>
                  </div>

                  {/* 2. Entrada de dinero contado (Arqueo) */}
                  <div className="rounded-xl border-2 border-orange-200 bg-orange-50/40 p-4 space-y-3">
                    <label className="block text-xs font-black uppercase tracking-wider text-slate-800">
                      Total Efectivo Físico Contado en Caja (Bs) *
                    </label>
                    <div className="relative">
                      <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-lg font-black text-slate-400">Bs</span>
                      <input
                        type="number"
                        step="0.10"
                        min="0"
                        value={efectivoReal}
                        onChange={(e) => setEfectivoReal(e.target.value)}
                        required
                        placeholder="0.00"
                        className="w-full rounded-xl border-2 border-orange-300 py-3 pl-12 pr-4 text-xl font-black text-slate-900 focus:border-orange-500 focus:outline-none focus:ring-2 focus:ring-orange-500/20 bg-white"
                      />
                    </div>

                    {/* Feedback en vivo de la diferencia */}
                    <div
                      className={`flex items-center justify-between p-3 rounded-xl border text-xs font-bold ${
                        difModal === 0
                          ? "bg-emerald-50 border-emerald-300 text-emerald-800"
                          : difModal < 0
                          ? "bg-rose-50 border-rose-300 text-rose-800"
                          : "bg-amber-50 border-amber-300 text-amber-800"
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        {difModal === 0 ? (
                          <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                        ) : (
                          <AlertTriangle className="h-4 w-4" />
                        )}
                        <span>
                          {difModal === 0
                            ? "CAJA CUADRADA EXACTA"
                            : difModal < 0
                            ? "FALTANTE EN CAJA"
                            : "SOBRANTE EN CAJA"}
                        </span>
                      </div>
                      <span className="text-sm font-black">
                        {difModal === 0
                          ? "0,00 Bs"
                          : `${difModal > 0 ? "+" : ""}${fmtMoney(difModal)} Bs`}
                      </span>
                    </div>
                  </div>

                  {/* 3. Observaciones de cierre */}
                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1">
                      Observaciones de Cierre / Arqueo (Opcional)
                    </label>
                    <textarea
                      rows={2}
                      value={obsCierre}
                      onChange={(e) => setObsCierre(e.target.value)}
                      placeholder="Indica cualquier novedad, justificación de diferencia, entrega de dinero a administración..."
                      className="w-full rounded-xl border border-slate-300 p-3 text-xs text-slate-800 focus:border-orange-500 focus:outline-none focus:ring-2 focus:ring-orange-500/20"
                    />
                  </div>

                  {/* 4. Lista previa de comprobantes emitidos */}
                  {resumen.recibos && resumen.recibos.length > 0 && (
                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-slate-600 uppercase tracking-wider">
                          Comprobantes Emitidos ({resumen.recibos.length})
                        </span>
                        <span className="text-[11px] text-slate-400">Se incluirán en el Acta PDF</span>
                      </div>
                      <div className="max-h-36 overflow-y-auto rounded-xl border border-slate-200 divide-y divide-slate-100 text-xs">
                        {resumen.recibos.map((rec) => (
                          <div key={rec.id ?? rec.numero_recibo} className="flex items-center justify-between p-2.5 hover:bg-slate-50">
                            <div>
                              <span className="font-bold text-slate-800">{rec.numero_recibo}</span>
                              <span className="text-slate-400 text-[11px] ml-2">· {rec.estudiante_nombre}</span>
                              <p className="text-[10px] text-slate-500">{rec.concepto} · {rec.metodo_pago}</p>
                            </div>
                            <span className="font-bold text-emerald-700">Bs {fmtMoney(rec.monto)}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Botones de acción */}
                  <div className="flex items-center justify-end gap-3 pt-2 border-t border-slate-100">
                    <button
                      type="button"
                      onClick={() => setShowCerrarModal(false)}
                      className="rounded-xl px-4 py-2.5 text-xs font-semibold text-slate-600 hover:bg-slate-100 transition"
                    >
                      Cancelar
                    </button>
                    <button
                      type="submit"
                      disabled={savingCerrar}
                      className="inline-flex items-center gap-2 rounded-xl bg-orange-600 hover:bg-orange-700 px-5 py-2.5 text-xs font-bold text-white shadow-lg shadow-orange-600/30 transition disabled:opacity-50"
                    >
                      {savingCerrar ? (
                        <>
                          <RefreshCw className="h-4 w-4 animate-spin" />
                          <span>Guardando arqueo y cerrando...</span>
                        </>
                      ) : (
                        <>
                          <Lock className="h-4 w-4" />
                          <span>Confirmar Cierre y Arqueo</span>
                        </>
                      )}
                    </button>
                  </div>
                </form>
              ) : null}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
