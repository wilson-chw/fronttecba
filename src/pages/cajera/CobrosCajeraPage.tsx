import { useEffect, useState } from "react";
import { AlertCircle, CheckCircle2, Lock, Receipt, Search, Trash2, WalletCards, X } from "lucide-react";

import { PageHeader } from "../../components/PageHeader";
import { TurnoCajaBanner } from "../../components/cajera/TurnoCajaBanner";
import { Toast } from "../../components/Toast";
import { useToast } from "../../hooks/useToast";
import { useTurnoCajaCajero } from "../../hooks/useTurnoCajaCajero";
import { useRealtimeRefresh } from "../../realtime/useRealtimeRefresh";
import {
  eliminarPagosAnticiposEstudiante,
  fetchEstudiantesPorCobrar,
  registrarPagoEstudiante,
  type EstudiantePorCobrar,
  type RegistrarPagoResponse,
} from "../../api/client";

const CONCEPTOS = [
  { value: "GARANTIA", label: "Garantía de inscripción" },
  { value: "ADMISION", label: "Admisión (pago parcial)" },
  { value: "MATRICULA", label: "Matrícula (pago parcial)" },
  { value: "OTRO", label: "Otro concepto" },
];

const METODOS = ["EFECTIVO", "QR", "TRANSFERENCIA"];

function fmt(value: number) {
  return value.toLocaleString("es-BO", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

export function CobrosCajeraPage() {
  const [search, setSearch] = useState("");
  const [rows, setRows] = useState<EstudiantePorCobrar[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [student, setStudent] = useState<EstudiantePorCobrar | null>(null);
  const [concepto, setConcepto] = useState("GARANTIA");
  const [monto, setMonto] = useState("50");
  const [metodo, setMetodo] = useState("EFECTIVO");
  const [observacion, setObservacion] = useState("");
  const [saving, setSaving] = useState(false);
  const [modalError, setModalError] = useState("");
  const [receipt, setReceipt] = useState<RegistrarPagoResponse | null>(null);

  // Eliminar pagos/anticipos
  const [estudianteAEliminar, setEstudianteAEliminar] = useState<EstudiantePorCobrar | null>(null);
  const [eliminando, setEliminando] = useState(false);
  const [mensajeElim, setMensajeElim] = useState("");

  const { sinJornada, cargarEstadoTurno } = useTurnoCajaCajero();
  const { toast, showToast } = useToast();

  const load = async (term = search) => {
    setLoading(true);
    setError("");
    try {
      setRows(await fetchEstudiantesPorCobrar({ search: term.trim() || undefined }));
    } catch {
      setError("No se pudieron cargar los estudiantes pendientes de cobro.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const timer = setTimeout(() => void load(search), 280);
    return () => clearTimeout(timer);
  }, [search]);

  useRealtimeRefresh({
    modules: ["estudiantes", "cajera", "matriculaciones", "turnos_caja"],
    onRefresh: () => {
      void load();
      void cargarEstadoTurno();
    },
  });

  const abrirCobro = (item: EstudiantePorCobrar) => {
    if (sinJornada) {
      showToast("Debes iniciar tu jornada de caja antes de registrar un cobro.");
      return;
    }
    setStudent(item);
    setConcepto("GARANTIA");
    setMonto("50");
    setMetodo("EFECTIVO");
    setObservacion("");
    setModalError("");
    setReceipt(null);
  };

  const cerrarModal = () => {
    setStudent(null);
    setReceipt(null);
    setModalError("");
  };

  const registrar = async () => {
    if (!student) return;
    if (sinJornada) {
      setModalError("Debes iniciar tu jornada de caja antes de registrar pagos.");
      return;
    }
    const montoNum = Number(monto);
    if (!Number.isFinite(montoNum) || montoNum <= 0) {
      setModalError("Ingresá un monto mayor a cero.");
      return;
    }
    setSaving(true);
    setModalError("");
    try {
      const res = await registrarPagoEstudiante({
        estudiante_id: student.estudiante_id,
        concepto: concepto as "GARANTIA" | "ADMISION" | "MATRICULA" | "OTRO",
        descripcion: CONCEPTOS.find((c) => c.value === concepto)?.label ?? "Cobro",
        monto: montoNum,
        metodo_pago: metodo,
        observacion: observacion.trim() || null,
      });
      setReceipt(res);
      void load();
      showToast("Cobro registrado correctamente");
    } catch (err: unknown) {
      const detail = (err as { response?: { data?: { detail?: unknown } } })?.response?.data?.detail;
      if (typeof detail === "string" && detail.toLowerCase().includes("jornada")) {
        void cargarEstadoTurno();
      }
      setModalError(typeof detail === "string" ? detail : "No se pudo registrar el cobro.");
    } finally {
      setSaving(false);
    }
  };

  const confirmarEliminarPagos = async () => {
    if (!estudianteAEliminar) return;
    if (sinJornada) {
      showToast("Debes iniciar tu jornada de caja antes de realizar operaciones.");
      return;
    }
    setEliminando(true);
    setMensajeElim("");
    try {
      const res = await eliminarPagosAnticiposEstudiante(estudianteAEliminar.estudiante_id);
      setMensajeElim(res.mensaje);
      setEstudianteAEliminar(null);
      await load();
      showToast(res.mensaje);
    } catch (err: unknown) {
      const detail = (err as { response?: { data?: { detail?: unknown } } })?.response?.data?.detail;
      setMensajeElim(typeof detail === "string" ? detail : "Error al eliminar los pagos/anticipos.");
    } finally {
      setEliminando(false);
    }
  };

  return (
    <section className="space-y-4 pb-8">
      <PageHeader
        eyebrow="Caja"
        title="Cobros y anticipos"
        description="Registrá garantías o anticipos de estudiantes preinscritos antes de que el administrador les asigne materias."
      />

      <TurnoCajaBanner
        onShiftChanged={() => {
          void load();
          void cargarEstadoTurno();
        }}
      />

      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="relative">
          <Search className="absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Buscar por CI, nombre o código del estudiante..."
            className="w-full rounded-xl border border-slate-200 bg-slate-50/70 py-3 pl-12 pr-4 text-sm font-medium text-slate-800 placeholder-slate-400 outline-none transition-colors focus:border-emerald-500 focus:bg-white focus:ring-2 focus:ring-emerald-500/20"
          />
        </div>
        <p className="mt-2 text-[11px] text-slate-500">
          Esta bandeja muestra estudiantes en estado <strong>Preinscrito</strong> (y registros anteriores en
          <strong> Interesado</strong>) que todavía no tienen materias. Después de la matrícula, el estudiante pasa
          a <strong>Inscrito</strong> y se trabaja desde <strong>Plan de Pagos</strong>.
        </p>
      </div>

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700">
          {error}
        </div>
      )}

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="hidden grid-cols-12 gap-2 border-b border-slate-200 bg-slate-50 px-5 py-3 text-[11px] font-bold uppercase tracking-wider text-slate-500 md:grid">
          <div className="col-span-4">Estudiante</div>
          <div className="col-span-3">Carrera de interés</div>
          <div className="col-span-2">Estado</div>
          <div className="col-span-2 text-right">Pagado</div>
          <div className="col-span-1 text-center">Acciones</div>
        </div>

        {loading ? (
          <div className="p-10 text-center text-sm text-slate-400">Cargando estudiantes...</div>
        ) : rows.length === 0 ? (
          <div className="flex flex-col items-center justify-center p-10 text-center">
            <WalletCards className="mb-2 h-9 w-9 text-slate-300" />
            <p className="text-sm font-semibold text-slate-600">No hay estudiantes pendientes de anticipo</p>
            <p className="mt-1 text-xs text-slate-400">
              Cuando Marketing registre un estudiante interesado, aparecerá aquí para cobrar la garantía.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {rows.map((item) => (
              <div key={item.estudiante_id} className="grid grid-cols-1 items-center gap-2 px-5 py-3 hover:bg-slate-50/60 md:grid-cols-12">
                <div className="col-span-4 flex items-center gap-3">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-emerald-50 text-xs font-bold text-emerald-700">
                    {item.nombre_completo.substring(0, 2).toUpperCase()}
                  </div>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-bold text-slate-800">{item.nombre_completo}</p>
                    <p className="text-[11px] text-slate-500">
                      CI: {item.cedula_identidad || "S/CI"}
                      {item.codigo_estudiante ? ` · ${item.codigo_estudiante}` : ""}
                    </p>
                    <p className="text-[10px] text-slate-400">
                      Registrado por: {item.registrado_por_nombre || "—"}
                    </p>
                  </div>
                </div>
                <div className="col-span-3 text-xs text-slate-600">
                  {item.carrera_nombre || "Carrera por asignar"}
                </div>
                <div className="col-span-2">
                  <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-bold text-amber-700">
                    {item.estado_estudiante}
                  </span>
                </div>
                <div className="col-span-2 text-right">
                  <p className="text-sm font-black text-slate-800">Bs {fmt(item.total_pagado)}</p>
                  <p className="text-[10px] text-slate-400">{item.cantidad_pagos} pago(s)</p>
                </div>
                <div className="col-span-1 flex items-center justify-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => abrirCobro(item)}
                    disabled={sinJornada}
                    title={sinJornada ? "Inicia tu jornada de caja para cobrar" : "Registrar cobro"}
                    className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1.5 text-[10.5px] font-bold text-white hover:bg-emerald-700 disabled:cursor-not-allowed disabled:bg-slate-300 disabled:text-slate-600 transition-colors"
                  >
                    {sinJornada ? <Lock size={11} /> : <Receipt size={11} />}
                    Cobrar
                  </button>
                  {item.cantidad_pagos > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        if (sinJornada) {
                          showToast("Debes iniciar tu jornada de caja antes de eliminar pagos.");
                          return;
                        }
                        setEstudianteAEliminar(item);
                        setMensajeElim("");
                      }}
                      disabled={sinJornada}
                      title={sinJornada ? "Inicia tu jornada de caja para eliminar pagos" : "Eliminar pagos/anticipos"}
                      className="inline-flex items-center justify-center rounded-lg border border-red-200 bg-red-50 p-1.5 text-red-600 hover:bg-red-100 disabled:cursor-not-allowed disabled:opacity-40 transition-colors"
                    >
                      <Trash2 size={12} />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Modal confirmar eliminar pagos/anticipos */}
      {estudianteAEliminar && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm">
          <div className="w-full max-w-sm rounded-2xl border border-red-200 bg-white p-6 shadow-2xl">
            <div className="flex items-start gap-3 mb-4">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-red-100">
                <AlertCircle className="h-5 w-5 text-red-600" />
              </div>
              <div>
                <h3 className="text-sm font-black text-slate-900">Eliminar pagos / anticipos</h3>
                <p className="mt-1 text-xs text-slate-600">
                  Se eliminarán los <strong>{estudianteAEliminar.cantidad_pagos} pago(s)</strong> registrados para{" "}
                  <strong>{estudianteAEliminar.nombre_completo}</strong>{" "}
                  (total Bs {fmt(estudianteAEliminar.total_pagado)}).
                </p>
                <p className="mt-2 rounded-lg bg-amber-50 px-2 py-1 text-[11px] font-medium text-amber-700 border border-amber-200">
                  ⚠ Esta acción no se puede deshacer. También restablecerá el saldo del plan si existe.
                </p>
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEstudianteAEliminar(null)}
                disabled={eliminando}
                className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={() => void confirmarEliminarPagos()}
                disabled={eliminando}
                className="rounded-xl bg-red-600 px-4 py-2 text-xs font-bold text-white hover:bg-red-700 disabled:opacity-50"
              >
                {eliminando ? "Eliminando..." : "Sí, eliminar"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal registrar cobro */}
      {student && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl">
            {receipt ? (
              <div className="text-center">
                <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-full bg-emerald-100">
                  <CheckCircle2 size={28} className="text-emerald-600" />
                </div>
                <h3 className="text-base font-black text-slate-900">Cobro registrado</h3>
                <p className="mt-1 text-sm text-slate-600">{student.nombre_completo}</p>
                <div className="mt-4 rounded-xl border border-emerald-100 bg-emerald-50 p-4 text-left text-xs">
                  <div className="flex justify-between py-0.5">
                    <span className="text-slate-500">Comprobante</span>
                    <span className="font-mono font-bold text-slate-800">{receipt.pago.numero_recibo}</span>
                  </div>
                  <div className="flex justify-between py-0.5">
                    <span className="text-slate-500">Monto</span>
                    <span className="font-black text-slate-800">Bs {fmt(receipt.pago.monto)}</span>
                  </div>
                  <div className="flex justify-between py-0.5">
                    <span className="text-slate-500">Total pagado</span>
                    <span className="font-bold text-emerald-700">Bs {fmt(receipt.total_pagado)}</span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={cerrarModal}
                  className="mt-5 w-full rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-bold text-white hover:bg-emerald-700"
                >
                  Cerrar
                </button>
              </div>
            ) : (
              <>
                <div className="mb-4 flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700">
                      <Receipt size={20} />
                    </div>
                    <div>
                      <h3 className="text-base font-black text-slate-900">Registrar cobro</h3>
                      <p className="text-[11px] text-slate-500">{student.nombre_completo}</p>
                    </div>
                  </div>
                  <button type="button" onClick={cerrarModal} className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100">
                    <X size={16} />
                  </button>
                </div>

                <div className="space-y-3">
                  <div>
                    <label className="mb-1 block text-[10px] font-bold uppercase tracking-wider text-slate-500">Concepto</label>
                    <select
                      className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
                      value={concepto}
                      onChange={(event) => setConcepto(event.target.value)}
                    >
                      {CONCEPTOS.map((item) => (
                        <option key={item.value} value={item.value}>{item.label}</option>
                      ))}
                    </select>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="mb-1 block text-[10px] font-bold uppercase tracking-wider text-slate-500">Monto (Bs)</label>
                      <input
                        type="number"
                        min="1"
                        step="0.01"
                        value={monto}
                        onChange={(event) => setMonto(event.target.value)}
                        className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm font-bold"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-[10px] font-bold uppercase tracking-wider text-slate-500">Método</label>
                      <select
                        className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
                        value={metodo}
                        onChange={(event) => setMetodo(event.target.value)}
                      >
                        {METODOS.map((item) => <option key={item} value={item}>{item}</option>)}
                      </select>
                    </div>
                  </div>
                  <div>
                    <label className="mb-1 block text-[10px] font-bold uppercase tracking-wider text-slate-500">Observación</label>
                    <input
                      value={observacion}
                      onChange={(event) => setObservacion(event.target.value)}
                      placeholder="Opcional"
                      className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                    />
                  </div>
                  <div className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-[11px] text-amber-800">
                    Este cobro queda registrado antes de la matrícula. Cuando el administrador asigne las materias,
                    el monto se descontará del saldo del plan de pagos.
                  </div>
                  {modalError && <p className="rounded-lg bg-red-50 px-3 py-2 text-[12px] font-semibold text-red-700">{modalError}</p>}
                </div>

                <div className="mt-5 flex gap-2">
                  <button type="button" onClick={cerrarModal} disabled={saving} className="flex-1 rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-600 hover:bg-slate-50 disabled:opacity-50">
                    Cancelar
                  </button>
                  <button type="button" onClick={() => void registrar()} disabled={saving} className="flex-1 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-bold text-white hover:bg-emerald-700 disabled:opacity-50">
                    {saving ? "Registrando..." : "Registrar cobro"}
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      <Toast toast={toast} />
    </section>
  );
}
