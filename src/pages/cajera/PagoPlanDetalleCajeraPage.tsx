import { useEffect, useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import {
  AlertOctagon,
  ArrowLeft,
  CheckCircle2,
  Download,
  FileText,
  Gift,
  GraduationCap,
  History,
  Lock,
  PauseCircle,
  Receipt,
  Trash2,
  UserRound,
  Wallet,
  X,
  ShoppingCart,
  PlusCircle,
  Tag,
  HelpCircle,
} from "lucide-react";

import { TurnoCajaBanner } from "../../components/cajera/TurnoCajaBanner";
import { Toast } from "../../components/Toast";
import { useToast } from "../../hooks/useToast";
import { useTurnoCajaCajero } from "../../hooks/useTurnoCajaCajero";
import { formatFecha } from "../../utils/format";
import {
  agregarCargoAPlan,
  aplicarBecaPlan,
  descargarComprobantePago,
  descargarPlanPagoRegistrado,
  eliminarAnticipoPlan,
  eliminarPlanPago,
  fetchBecaEstudianteCaja,
  fetchConceptosOtrosIngresos,
  fetchPlanPago,
  pagarItemsPlan,
  resolveUploadUrl,
  subirDocumentoDescuentoPlan,
  uploadFotoEstudiante,
  type BecaEstudiante,
  type ConceptoOtroIngreso,
  type PlanPagoGuardado,
} from "../../api/client";

function fmt(value: number) {
  return value.toLocaleString("es-BO", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function badgeEstado(estado: string) {
  if (estado === "PAGADO") return "bg-emerald-50 text-emerald-700 border-emerald-200";
  if (estado === "PARCIAL") return "bg-amber-50 text-amber-700 border-amber-200";
  if (estado === "CUBIERTO_BECA") return "bg-sky-50 text-sky-700 border-sky-200";
  return "bg-slate-100 text-slate-600 border-slate-200";
}

function estadoItem(item: {
  monto: number;
  monto_pagado: number;
  monto_beca: number;
  monto_descuento?: number;
  estado: string;
}) {
  const montoBeca = Number(item.monto_beca || 0);
  const montoDescuento = Number(item.monto_descuento || 0);
  if (item.monto <= 0) return { label: "Anticipo", className: "bg-sky-50 text-sky-700 border-sky-200" };
  if (item.estado === "CUBIERTO_BECA" || montoBeca >= item.monto - 0.005) {
    return { label: "Cubierto beca", className: badgeEstado("CUBIERTO_BECA") };
  }
  if (
    item.estado === "PAGADO" ||
    item.monto_pagado + montoBeca + montoDescuento >= item.monto - 0.005
  ) {
    return { label: "Concluido", className: "bg-emerald-50 text-emerald-700 border-emerald-200" };
  }
  if (item.monto_pagado > 0 || montoBeca > 0 || montoDescuento > 0) {
    return { label: "Parcial", className: "bg-amber-50 text-amber-700 border-amber-200" };
  }
  return { label: "Pendiente", className: "bg-slate-100 text-slate-600 border-slate-200" };
}

type FormState = Record<number, string>;

type Resultado = {
  grupo_comprobante: string;
  pagos: Array<{ descripcion: string; monto: number; descuento_aplicado?: number; numero_recibo: string }>;
  total_pagado: number;
  total_descuento?: number;
  saldo: number;
  estado: string;
  metodo_pago: string;
  fecha_pago: string;
  registrado_por: string;
  observacion?: string | null;
  descuento_pct?: number;
  descuento_monto?: number;
  descuento_motivo?: string | null;
  descuento_documento_url?: string | null;
};

export function PagoPlanDetalleCajeraPage() {
  const { planId } = useParams<{ planId: string }>();
  const navigate = useNavigate();
  const [plan, setPlan] = useState<PlanPagoGuardado | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // Selección de cuotas para el modal de pago
  const [seleccionados, setSeleccionados] = useState<Set<number>>(new Set());
  const [modalCobro, setModalCobro] = useState(false);
  const [montos, setMontos] = useState<FormState>({});
  const [metodo, setMetodo] = useState("EFECTIVO");
  const [observacion, setObservacion] = useState("");
  const [saving, setSaving] = useState(false);
  const [pagoError, setPagoError] = useState("");
  const [descuentoPct, setDescuentoPct] = useState(0);
  const [descuentoArchivo, setDescuentoArchivo] = useState<File | null>(null);
  const [descuentoDocumentoUrl, setDescuentoDocumentoUrl] = useState<string | null>(null);
  const [subiendoDescuento, setSubiendoDescuento] = useState(false);
  const [modalPago, setModalPago] = useState<Resultado | null>(null);
  const [descargandoPdf, setDescargandoPdf] = useState(false);
  const [descargandoComprobante, setDescargandoComprobante] = useState(false);

  // Beca del estudiante
  const [beca, setBeca] = useState<BecaEstudiante | null>(null);
  const [modalBeca, setModalBeca] = useState(false);
  const [becaMontos, setBecaMontos] = useState<Record<number, string>>({});
  const [becaObservacion, setBecaObservacion] = useState("");
  const [becaDocumentoUrl, setBecaDocumentoUrl] = useState<string | null>(null);
  const [becaArchivo, setBecaArchivo] = useState<File | null>(null);
  const [savingBeca, setSavingBeca] = useState(false);
  const [becaError, setBecaError] = useState("");

  // Eliminar anticipo del plan
  const [confirmarEliminarAnticipo, setConfirmarEliminarAnticipo] = useState(false);
  const [eliminandoAnticipo, setEliminandoAnticipo] = useState(false);
  const [mensajeAnticipo, setMensajeAnticipo] = useState("");

  // Eliminar plan completo
  const [confirmarEliminarPlan, setConfirmarEliminarPlan] = useState(false);
  const [eliminandoPlan, setEliminandoPlan] = useState(false);

  // Modal Agregar Otro Cargo / Costo (Otros Ingresos)
  const [modalCargo, setModalCargo] = useState(false);
  const [conceptosCatalogo, setConceptosCatalogo] = useState<ConceptoOtroIngreso[]>([]);
  const [conceptoSeleccionadoId, setConceptoSeleccionadoId] = useState<number | "otro" | "">("");
  const [cargoDescripcion, setCargoDescripcion] = useState("");
  const [cargoMonto, setCargoMonto] = useState("");
  const [cargoObservacion, setCargoObservacion] = useState("");
  const [cargoCobrarInmediato, setCargoCobrarInmediato] = useState(false);
  const [cargoMontoCobrar, setCargoMontoCobrar] = useState("");
  const [cargoMetodoPago, setCargoMetodoPago] = useState("EFECTIVO");
  const [guardandoCargo, setGuardandoCargo] = useState(false);
  const [errorCargo, setErrorCargo] = useState("");

  const { esCajasOperativo, sinJornada, cargarEstadoTurno } = useTurnoCajaCajero();
  const { toast, showToast } = useToast();

  useEffect(() => {
    fetchConceptosOtrosIngresos()
      .then(setConceptosCatalogo)
      .catch(() => {});
  }, []);

  const abrirModalCargo = () => {
    if (sinJornada) {
      showToast("Debes iniciar tu jornada de caja antes de agregar cargos.");
      return;
    }
    setConceptoSeleccionadoId("");
    setCargoDescripcion("");
    setCargoMonto("");
    setCargoObservacion("");
    setCargoCobrarInmediato(false);
    setCargoMontoCobrar("");
    setCargoMetodoPago("EFECTIVO");
    setErrorCargo("");
    setModalCargo(true);
  };

  const handleSeleccionarConcepto = (val: string) => {
    if (val === "otro") {
      setConceptoSeleccionadoId("otro");
      setCargoDescripcion("");
      setCargoMonto("");
      setCargoMontoCobrar("");
      return;
    }
    if (!val) {
      setConceptoSeleccionadoId("");
      setCargoDescripcion("");
      setCargoMonto("");
      setCargoMontoCobrar("");
      return;
    }
    const cid = Number(val);
    setConceptoSeleccionadoId(cid);
    const encontrado = conceptosCatalogo.find((c) => c.id === cid);
    if (encontrado) {
      setCargoDescripcion(encontrado.nombre);
      const montoStr = String(encontrado.monto_default);
      setCargoMonto(montoStr);
      setCargoMontoCobrar(montoStr);
    }
  };

  const handleGuardarCargo = async () => {
    if (!plan) return;
    if (sinJornada) {
      setErrorCargo("Debes iniciar tu jornada de caja antes de agregar cargos o registrar pagos.");
      return;
    }
    const desc = cargoDescripcion.trim();
    const monto = Number(cargoMonto);
    if (!desc) {
      setErrorCargo("Ingrese la descripción o seleccione un concepto.");
      return;
    }
    if (!Number.isFinite(monto) || monto <= 0) {
      setErrorCargo("El monto debe ser un valor positivo mayor a 0.");
      return;
    }

    let montoCobro: number | undefined = undefined;
    if (cargoCobrarInmediato) {
      montoCobro = Number(cargoMontoCobrar);
      if (!Number.isFinite(montoCobro) || montoCobro <= 0) {
        setErrorCargo("El monto a cobrar ahora debe ser mayor a 0.");
        return;
      }
      if (montoCobro > monto) {
        setErrorCargo("El monto a cobrar no puede superar el monto total del cargo.");
        return;
      }
    }

    setGuardandoCargo(true);
    setErrorCargo("");
    try {
      const cid = typeof conceptoSeleccionadoId === "number" ? conceptoSeleccionadoId : undefined;
      const res = await agregarCargoAPlan(plan.id, {
        concepto_id: cid,
        descripcion: desc,
        monto: monto,
        tipo: "OTRO_INGRESO",
        observacion: cargoObservacion.trim() || undefined,
        cobrar_inmediato: cargoCobrarInmediato,
        monto_a_cobrar: montoCobro,
        metodo_pago: cargoMetodoPago,
      });

      showToast(res.mensaje || "Cargo agregado correctamente.");
      setModalCargo(false);

      // Recargar el plan completo para refrescar cuotas y cargos
      await cargar();

      if (res.pago) {
        setModalPago({
          grupo_comprobante: res.pago.grupo_comprobante,
          pagos: [{
            descripcion: desc,
            monto: res.pago.monto_pagado,
            numero_recibo: res.pago.numero_recibo,
          }],
          total_pagado: res.total_pagado,
          saldo: res.saldo,
          estado: res.saldo <= 0.005 ? "PAGADO" : "PARCIAL",
          metodo_pago: cargoMetodoPago,
          fecha_pago: new Date().toISOString().slice(0, 10),
          registrado_por: "Caja",
          observacion: cargoObservacion,
        });
      }
    } catch (err: any) {
      const detail = err?.response?.data?.detail;
      if (typeof detail === "string" && detail.toLowerCase().includes("jornada")) {
        void cargarEstadoTurno();
      }
      setErrorCargo(detail || "No se pudo agregar el cargo.");
    } finally {
      setGuardandoCargo(false);
    }
  };

  const pendienteDe = (item: {
    monto: number;
    monto_pagado: number;
    monto_beca: number;
    monto_descuento?: number;
  }) =>
    Math.max(
      0,
      Number(item.monto) -
        Number(item.monto_beca || 0) -
        Number(item.monto_descuento || 0) -
        Number(item.monto_pagado),
    );

  const cargar = async () => {
    if (!planId) return;
    setLoading(true);
    setError("");
    try {
      const id = Number(planId);
      const detalle = await fetchPlanPago(id);
      setPlan(detalle);
      const iniciales: FormState = {};
      for (const item of detalle.items) {
        iniciales[item.id] = "";
      }
      setMontos(iniciales);
      setSeleccionados(new Set());
      try {
        setBeca(await fetchBecaEstudianteCaja(detalle.estudiante_id));
      } catch {
        setBeca(null);
      }
    } catch {
      setError("No se pudo cargar el plan de pagos.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void cargar();
  }, [planId]);

  const eliminarAnticipoDelPlan = async () => {
    if (!plan) return;
    setEliminandoAnticipo(true);
    setMensajeAnticipo("");
    try {
      const res = await eliminarAnticipoPlan(plan.id);
      setMensajeAnticipo(res.mensaje);
      await cargar();
    } catch {
      setMensajeAnticipo("Error al eliminar el anticipo.");
    } finally {
      setEliminandoAnticipo(false);
      setConfirmarEliminarAnticipo(false);
    }
  };

  const eliminarPlanCompleto = async () => {
    if (!plan) return;
    setEliminandoPlan(true);
    try {
      await eliminarPlanPago(plan.id);
      navigate("/cajera/pagos-plan");
    } catch {
      setPagoError("Error al eliminar el plan de pagos.");
    } finally {
      setEliminandoPlan(false);
      setConfirmarEliminarPlan(false);
    }
  };

  const items = plan?.items ?? [];

  const conceptosPendientes = useMemo(
    () => items.filter((item) => pendienteDe(item) > 0).length,
    [items],
  );

  const totales = useMemo(() => {
    let cancelado = 0;
    let pendiente = 0;
    let becaTotal = 0;
    let descuentoTotal = 0;
    for (const item of items) {
      cancelado += Number(item.monto_pagado);
      becaTotal += Number(item.monto_beca || 0);
      descuentoTotal += Number(item.monto_descuento || 0);
      pendiente += pendienteDe(item);
    }
    return { cancelado, pendiente, beca: becaTotal, descuento: descuentoTotal };
  }, [items]);

  // ── Selección de cards ──
  const toggleSeleccion = (itemId: number) => {
    if (descuentoPct > 0) return;
    setSeleccionados((prev) => {
      const next = new Set(prev);
      if (next.has(itemId)) {
        next.delete(itemId);
      } else {
        next.add(itemId);
      }
      return next;
    });
  };

  const seleccionarTodos = () => {
    if (descuentoPct > 0) return;
    const pendientes = items.filter((i) => pendienteDe(i) > 0).map((i) => i.id);
    setSeleccionados(new Set(pendientes));
  };

  const limpiarSeleccion = () => setSeleccionados(new Set());

  // ── Abrir modal de cobro con seleccionados pre-cargados al monto total ──
  const abrirModalCobro = () => {
    if (sinJornada) {
      showToast("Debes iniciar tu jornada de caja antes de registrar un cobro.");
      return;
    }
    if (seleccionados.size === 0) return;
    const init: FormState = {};
    for (const item of items) {
      if (seleccionados.has(item.id)) {
        const pend = pendienteDe(item);
        init[item.id] = pend > 0 ? pend.toFixed(2) : "";
      }
    }
    setMontos(init);
    setPagoError("");
    setMetodo("EFECTIVO");
    setObservacion("");
    setDescuentoPct(0);
    setDescuentoArchivo(null);
    setDescuentoDocumentoUrl(null);
    setModalCobro(true);
  };

  const montoAplicado = useMemo(() => {
    let sum = 0;
    for (const item of items) {
      if (!seleccionados.has(item.id)) continue;
      const raw = Number(montos[item.id]);
      if (!Number.isFinite(raw) || raw <= 0) continue;
      sum += Math.min(raw, pendienteDe(item));
    }
    return sum;
  }, [items, montos, seleccionados]);

  const setMonto = (itemId: number, value: string) => {
    setMontos((prev) => ({ ...prev, [itemId]: value }));
  };

  const aplicarDescuentoPct = (value: number) => {
    const pct = Math.min(100, Math.max(0, Number(value) || 0));
    setDescuentoPct(pct);
    const seleccionadosPendientes = items
      .filter((item) => seleccionados.has(item.id) && pendienteDe(item) > 0)
      .sort((a, b) => a.id - b.id);

    if (seleccionadosPendientes.length === 0) {
      setMontos({});
      return;
    }

    if (pct <= 0) {
      const init: FormState = {};
      for (const item of seleccionadosPendientes) {
        const pend = pendienteDe(item);
        init[item.id] = pend > 0 ? pend.toFixed(2) : "";
      }
      setMontos(init);
      return;
    }

    const ids = seleccionadosPendientes.map((item) => item.id);
    const subtotal = seleccionadosPendientes.reduce((sum, item) => sum + pendienteDe(item), 0);
    const descuentoTotal = Math.round(subtotal * pct) / 100;
    const shares: Record<number, number> = {};
    let acumulado = 0;
    ids.forEach((id, index) => {
      const item = seleccionadosPendientes.find((i) => i.id === id)!;
      const pend = pendienteDe(item);
      let share = index === ids.length - 1
        ? descuentoTotal - acumulado
        : subtotal > 0
          ? (pend / subtotal) * descuentoTotal
          : 0;
      share = Math.max(0, Math.min(share, pend));
      share = Math.round(share * 100) / 100;
      shares[id] = share;
      acumulado += share;
    });
    let diferencia =
      Math.round((descuentoTotal - Object.values(shares).reduce((a, b) => a + b, 0)) * 100) / 100;
    for (const id of [...ids].reverse()) {
      if (Math.abs(diferencia) < 0.005) break;
      const item = seleccionadosPendientes.find((i) => i.id === id)!;
      const pend = pendienteDe(item);
      if (diferencia > 0) {
        const disponible = Math.max(0, pend - shares[id]);
        const ajuste = Math.min(diferencia, disponible);
        shares[id] = Math.round((shares[id] + ajuste) * 100) / 100;
        diferencia = Math.round((diferencia - ajuste) * 100) / 100;
      } else {
        const ajuste = Math.min(-diferencia, shares[id]);
        shares[id] = Math.round((shares[id] - ajuste) * 100) / 100;
        diferencia = Math.round((diferencia + ajuste) * 100) / 100;
      }
    }
    const init: FormState = {};
    for (const item of seleccionadosPendientes) {
      init[item.id] = Math.max(0, pendienteDe(item) - (shares[item.id] || 0)).toFixed(2);
    }
    setMontos(init);
  };

  const subtotalSeleccionado = useMemo(
    () =>
      items
        .filter((item) => seleccionados.has(item.id))
        .reduce((sum, item) => sum + pendienteDe(item), 0),
    [items, seleccionados],
  );
  const descuentoMonto = useMemo(
    () => Math.round(subtotalSeleccionado * descuentoPct) / 100,
    [subtotalSeleccionado, descuentoPct],
  );
  const totalConDescuento = Math.max(0, subtotalSeleccionado - descuentoMonto);

  const registrarPago = async () => {
    if (!plan) return;
    if (sinJornada) {
      setPagoError("Debes iniciar tu jornada de caja antes de registrar pagos.");
      return;
    }
    if (descuentoPct > 0 && !observacion.trim()) {
      setPagoError("Ingresá el motivo u observación del descuento.");
      return;
    }
    if (descuentoPct > 0) {
      const pendientesSeleccionados = items.filter(
        (item) => seleccionados.has(item.id) && pendienteDe(item) > 0,
      );
      const totalPagar = pendientesSeleccionados.reduce(
        (sum, item) => sum + Number(montos[item.id] || 0),
        0,
      );
      if (Math.abs(totalPagar - totalConDescuento) > 0.05) {
        setPagoError("El total a cobrar no coincide con el descuento aplicado. Volvé a ingresar el porcentaje.");
        return;
      }
    }
    const payload = items
      .filter((item) => seleccionados.has(item.id) && pendienteDe(item) > 0)
      .map((item) => ({ item_id: item.id, monto: Number(montos[item.id]) }))
      .filter((p) => Number.isFinite(p.monto) && (descuentoPct > 0 ? p.monto >= 0 : p.monto > 0));

    if (payload.length === 0) {
      setPagoError("Ingresá el monto a pagar en al menos una cuota.");
      return;
    }

    for (const pago of payload) {
      const item = items.find((i) => i.id === pago.item_id)!;
      if (pago.monto > pendienteDe(item) + 0.005) {
        setPagoError(`El monto de "${item.descripcion}" supera el saldo pendiente (Bs ${fmt(pendienteDe(item))}).`);
        return;
      }
    }

    setSaving(true);
    setPagoError("");
    try {
      let documentoUrl = descuentoDocumentoUrl;
      if (descuentoPct > 0 && descuentoArchivo) {
        setSubiendoDescuento(true);
        const subida = await subirDocumentoDescuentoPlan(plan.id, descuentoArchivo);
        documentoUrl = subida.url;
        setDescuentoDocumentoUrl(documentoUrl);
        setDescuentoArchivo(null);
      }
      const res = await pagarItemsPlan(plan.id, {
        items: payload,
        metodo_pago: metodo,
        observacion: observacion.trim() || null,
        descuento_pct: descuentoPct,
        descuento_documento_url: documentoUrl,
      });
      setModalCobro(false);
      setSeleccionados(new Set());
      setModalPago({
        grupo_comprobante: res.grupo_comprobante,
        pagos: res.pagos,
        total_pagado: res.total_pagado,
        total_descuento: res.total_descuento,
        saldo: res.saldo,
        estado: res.estado,
        metodo_pago: res.metodo_pago,
        fecha_pago: res.fecha_pago,
        registrado_por: res.registrado_por,
        observacion: res.observacion,
        descuento_pct: res.descuento_pct,
        descuento_monto: res.descuento_monto,
        descuento_motivo: res.descuento_motivo,
        descuento_documento_url: res.descuento_documento_url,
      });
      setPlan(res.plan);
      const renovados: FormState = {};
      for (const item of res.plan.items) renovados[item.id] = "";
      setMontos(renovados);
      setDescuentoPct(0);
      setDescuentoArchivo(null);
      setDescuentoDocumentoUrl(null);
      showToast(
        Number(res.descuento_monto || 0) > 0
          ? "Pago con descuento registrado correctamente"
          : "Pago registrado correctamente",
      );
    } catch (err: unknown) {
      const detail = (err as { response?: { data?: { detail?: unknown } } })?.response?.data?.detail;
      if (typeof detail === "string" && detail.toLowerCase().includes("jornada")) {
        void cargarEstadoTurno();
      }
      setPagoError(typeof detail === "string" ? detail : "No se pudo registrar el pago.");
    } finally {
      setSubiendoDescuento(false);
      setSaving(false);
    }
  };

  const descargarComprobante = async (grupo: string) => {
    setDescargandoComprobante(true);
    setPagoError("");
    try {
      const blob = await descargarComprobantePago(grupo);
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = `Comprobante_${grupo}.pdf`;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(url);
    } catch {
      setPagoError("No se pudo descargar el comprobante de pago.");
    } finally {
      setDescargandoComprobante(false);
    }
  };

  const totalOperacion = modalPago
    ? modalPago.pagos.reduce((sum, pago) => sum + Number(pago.monto), 0)
    : 0;

  const descargarPdf = async () => {
    if (!plan) return;
    setDescargandoPdf(true);
    try {
      const blob = await descargarPlanPagoRegistrado(plan.id);
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = `Plan_Pago_${plan.nombre_completo ?? plan.id}.pdf`;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(url);
    } catch {
      setPagoError("No se pudo descargar el PDF oficial.");
    } finally {
      setDescargandoPdf(false);
    }
  };

  // ── Modal beca ──
  const abrirModalBeca = () => {
    if (sinJornada) {
      showToast("Debes iniciar tu jornada de caja antes de aplicar cobertura de beca.");
      return;
    }
    if (!plan || !beca) return;
    const iniciales: Record<number, string> = {};
    for (const item of plan.items) {
      iniciales[item.id] = Number(item.monto_beca || 0).toFixed(2);
    }
    setBecaMontos(iniciales);
    setBecaObservacion(beca.observacion ?? "");
    setBecaDocumentoUrl(beca.documento_url ?? null);
    setBecaArchivo(null);
    setBecaError("");
    setModalBeca(true);
  };

  const setBecaMonto = (itemId: number, value: string) => {
    setBecaMontos((prev) => ({ ...prev, [itemId]: value }));
  };

  const cubrirTodo = () => {
    if (!plan) return;
    const next: Record<number, string> = {};
    for (const item of plan.items) {
      next[item.id] = Number(item.monto_pagado) > 0
        ? Number(item.monto_beca || 0).toFixed(2)
        : Number(item.monto).toFixed(2);
    }
    setBecaMontos(next);
  };

  const cubrirCuotas = () => {
    if (!plan) return;
    const next: Record<number, string> = {};
    for (const item of plan.items) {
      if (Number(item.monto_pagado) > 0) {
        next[item.id] = Number(item.monto_beca || 0).toFixed(2);
      } else {
        next[item.id] = item.tipo === "CUOTA" ? Number(item.monto).toFixed(2) : "0.00";
      }
    }
    setBecaMontos(next);
  };

  const limpiarCobertura = () => {
    if (!plan) return;
    const next: Record<number, string> = {};
    for (const item of plan.items) {
      next[item.id] = Number(item.monto_pagado) > 0
        ? Number(item.monto_beca || 0).toFixed(2)
        : "0.00";
    }
    setBecaMontos(next);
  };

  const aplicarCoberturaBeca = async () => {
    if (!plan || !beca) return;
    setSavingBeca(true);
    setBecaError("");
    try {
      let documentoUrl = becaDocumentoUrl;
      if (becaArchivo) {
        const subida = await uploadFotoEstudiante(plan.estudiante_id, "beca", becaArchivo);
        documentoUrl = subida.url;
        setBecaDocumentoUrl(documentoUrl);
      }

      const coberturas = plan.items.map((item) => ({
        item_id: item.id,
        monto_beca: Math.max(0, Number(becaMontos[item.id] || 0)),
      }));

      for (const cobertura of coberturas) {
        const item = plan.items.find((i) => i.id === cobertura.item_id);
        if (!item) continue;
        if (cobertura.monto_beca > Number(item.monto) + 0.005) {
          setBecaError(`La beca de "${item.descripcion}" no puede superar Bs ${fmt(item.monto)}.`);
          return;
        }
      }

      const actualizado = await aplicarBecaPlan(plan.id, {
        beca_id: beca.id,
        documento_url: documentoUrl,
        observacion: becaObservacion.trim() || null,
        items: coberturas,
      });
      setPlan(actualizado);
      setBeca((prev) => prev ? {
        ...prev,
        documento_url: documentoUrl ?? prev.documento_url,
        documento_pendiente: documentoUrl ? false : prev.documento_pendiente,
        observacion: becaObservacion.trim() || prev.observacion,
      } : prev);
      setModalBeca(false);
      showToast("Cobertura de beca aplicada correctamente");
    } catch (err: unknown) {
      const detail = (err as { response?: { data?: { detail?: unknown } } })?.response?.data?.detail;
      if (typeof detail === "string" && detail.toLowerCase().includes("jornada")) {
        void cargarEstadoTurno();
      }
      setBecaError(typeof detail === "string" ? detail : "No se pudo aplicar la cobertura de beca.");
    } finally {
      setSavingBeca(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center rounded-2xl border border-slate-200 bg-white p-16 text-sm text-slate-400">
        <div className="text-center">
          <div className="mx-auto mb-3 h-8 w-8 animate-spin rounded-full border-2 border-violet-200 border-t-violet-600" />
          Cargando plan de pagos...
        </div>
      </div>
    );
  }

  if (error || !plan) {
    return (
      <section className="space-y-4">
        <button type="button" onClick={() => navigate("/cajera/pagos-plan")} className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-600 hover:text-slate-900">
          <ArrowLeft size={15} /> Volver a planes
        </button>
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700">
          {error || "Plan de pagos no encontrado."}
        </div>
      </section>
    );
  }

  const itemsPendientes = items.filter((i) => pendienteDe(i) > 0);
  const tieneBeca = totales.beca > 0;
  const progreso = plan.total_plan > 0 ? Math.min(100, ((totales.cancelado + totales.beca + totales.descuento) / plan.total_plan) * 100) : 0;

  return (
    <section className="space-y-4 pb-10">

      {/* ══ CABECERA PRINCIPAL ══ */}
      <div className="overflow-hidden rounded-2xl bg-gradient-to-r from-violet-700 via-violet-600 to-indigo-600 shadow-lg">
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => navigate("/cajera/pagos-plan")}
              className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/10 text-white hover:bg-white/20 transition-colors"
            >
              <ArrowLeft size={17} />
            </button>
            <div>
              <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-violet-200">
                Plan de pagos #{plan.id}
              </p>
              <h1 className="text-base font-black text-white">Estado de cuenta del estudiante</h1>
              <p className="text-[11px] text-violet-200">
                {plan.carrera_nombre || "Sin carrera"} · {plan.periodo_nombre || "Sin período"}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={abrirModalCargo}
              disabled={sinJornada}
              className="inline-flex items-center gap-1.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-900 px-3.5 py-2 text-xs font-black shadow-md shadow-amber-950/20 transition-all hover:scale-[1.02] disabled:cursor-not-allowed disabled:opacity-45 disabled:hover:scale-100"
              title={sinJornada ? "Inicia tu jornada de caja para agregar cargos" : "Agregar otro cargo (Kardex, Certificado, 2da/3ra Instancia u otros conceptos)"}
            >
              <PlusCircle size={14} className="text-slate-900" />
              <span>Agregar Otro Costo</span>
            </button>
            <button
              type="button"
              onClick={() => navigate(`/cajera/pagos-plan/${plan.id}/historial`)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-white/10 px-3 py-2 text-xs font-bold text-white hover:bg-white/20 transition-colors"
            >
              <History size={13} /> Historial
            </button>
            <button
              type="button"
              onClick={() => void descargarPdf()}
              disabled={descargandoPdf}
              className="inline-flex items-center gap-1.5 rounded-xl bg-white/10 px-3 py-2 text-xs font-bold text-white hover:bg-white/20 disabled:opacity-50 transition-colors"
            >
              <FileText size={13} />
              {descargandoPdf ? "Generando..." : "PDF Oficial"}
              <Download size={12} />
            </button>
            <button
              type="button"
              onClick={() => {
                if (sinJornada) {
                  showToast("Debes iniciar tu jornada de caja para eliminar el plan.");
                  return;
                }
                setConfirmarEliminarPlan(true);
              }}
              disabled={sinJornada}
              title={sinJornada ? "Inicia tu jornada de caja para eliminar el plan" : "Eliminar plan"}
              className="inline-flex items-center gap-1.5 rounded-xl bg-red-500/80 px-3 py-2 text-xs font-bold text-white hover:bg-red-500 disabled:cursor-not-allowed disabled:opacity-45 transition-colors"
            >
              <Trash2 size={13} /> Eliminar
            </button>
          </div>
        </div>
      </div>

      {/* Banner de Jornada / Turno de Caja (obligatorio para rol CAJAS antes de cobrar o registrar) */}
      {esCajasOperativo && (
        <TurnoCajaBanner onShiftChanged={() => void cargarEstadoTurno()} />
      )}

      {/* Pestañas de planes del estudiante (Gestión anterior vs Gestión actual) */}
      {plan.planes_estudiante && plan.planes_estudiante.length > 1 && (
        <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-slate-200 bg-white p-2.5 shadow-sm">
          <span className="px-2 text-[10px] font-black uppercase tracking-wider text-slate-400">
            Planes del estudiante:
          </span>
          {plan.planes_estudiante.map((p) => {
            const activo = p.id === plan.id;
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => !activo && navigate(`/cajera/pagos-plan/${p.id}`)}
                className={[
                  "inline-flex items-center gap-2 rounded-xl px-3 py-1.5 text-xs font-bold transition-all",
                  activo
                    ? "bg-violet-600 text-white shadow-sm"
                    : "bg-slate-100 text-slate-700 hover:bg-violet-50 hover:text-violet-700",
                ].join(" ")}
              >
                <span>{(p as any).periodo_cerrado ? "Gestión Anterior" : p.carrera_nombre} · {p.periodo_nombre}</span>
                <span
                  className={[
                    "rounded-md px-1.5 py-0.5 text-[10px] font-black",
                    p.saldo > 0.005
                      ? activo
                        ? "bg-amber-400 text-slate-900"
                        : "bg-amber-100 text-amber-800"
                      : activo
                      ? "bg-emerald-400 text-slate-900"
                      : "bg-emerald-100 text-emerald-700",
                  ].join(" ")}
                >
                  {p.saldo > 0.005 ? `Debe Bs ${fmt(p.saldo)}` : "Al día"}
                </span>
              </button>
            );
          })}
        </div>
      )}

      {/* Modal confirmar eliminar plan */}
      {confirmarEliminarPlan && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm">
          <div className="w-full max-w-sm rounded-2xl border border-red-200 bg-white p-6 shadow-2xl">
            <div className="flex items-start gap-3 mb-4">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-red-100">
                <Trash2 className="h-5 w-5 text-red-600" />
              </div>
              <div>
                <h3 className="text-sm font-black text-slate-900">Eliminar plan de pagos</h3>
                <p className="mt-1 text-xs text-slate-600">
                  Se eliminará el <strong>Plan #{plan.id}</strong> de{" "}
                  <strong>{plan.nombre_completo}</strong> junto con todos sus pagos.
                </p>
                <p className="mt-2 rounded-lg bg-amber-50 px-2 py-1 text-[11px] font-medium text-amber-700 border border-amber-200">
                  ⚠ Esta acción no se puede deshacer.
                </p>
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setConfirmarEliminarPlan(false)} disabled={eliminandoPlan} className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-50">Cancelar</button>
              <button type="button" onClick={() => void eliminarPlanCompleto()} disabled={eliminandoPlan} className="rounded-xl bg-red-600 px-4 py-2 text-xs font-bold text-white hover:bg-red-700 disabled:opacity-50">
                {eliminandoPlan ? "Eliminando..." : "Sí, eliminar"}
              </button>
            </div>
          </div>
        </div>
      )}

      <div className="grid gap-4 lg:grid-cols-[300px_minmax(0,1fr)]">

        {/* ══════════════════════════════════
            PANEL IZQUIERDO — Ficha estudiante
        ══════════════════════════════════ */}
        <div className="space-y-3">

          {/* Tarjeta de identidad del estudiante */}
          <div className="overflow-hidden rounded-2xl shadow-md">
            {/* Header degradado */}
            <div className="bg-gradient-to-br from-slate-800 to-slate-700 px-5 pt-5 pb-10 relative">
              <div className="absolute inset-0 opacity-10"
                style={{ backgroundImage: "radial-gradient(circle at 80% 20%, #a78bfa 0%, transparent 60%)" }} />
              <div className="relative flex items-center gap-3">
                {plan.foto_perfil_url ? (
                  <img
                    src={resolveUploadUrl(plan.foto_perfil_url) ?? undefined}
                    alt={plan.nombre_completo ?? "Estudiante"}
                    className="h-14 w-14 rounded-2xl border-2 border-white/20 object-cover shadow-lg"
                    onError={(e) => { e.currentTarget.style.display = "none"; }}
                  />
                ) : (
                  <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-violet-500 to-indigo-600 text-xl font-black text-white shadow-lg">
                    {(plan.nombre_completo ?? "ES").substring(0, 2).toUpperCase()}
                  </div>
                )}
                <div className="min-w-0">
                  <h2 className="truncate text-sm font-black text-white">{plan.nombre_completo}</h2>
                  <p className="mt-0.5 text-[11px] text-slate-300">CI: {plan.cedula_identidad || "S/CI"}</p>
                  <p className="text-[11px] text-slate-400">Cód: {plan.codigo_estudiante || "—"}</p>
                  {plan.estudiante_activo === false || ["ABANDONO", "RETIRADO", "INACTIVO", "SUSPENDIDO"].includes((plan.estado_estudiante_codigo ?? "").toUpperCase()) ? (
                    <span className="mt-1 inline-flex items-center gap-1 rounded-md bg-red-600 px-2 py-0.5 text-[9px] font-black text-white shadow-xs">
                      <AlertOctagon size={10} /> DADO DE BAJA ({plan.estado_estudiante_nombre ?? "Abandono"})
                    </span>
                  ) : (plan.estado_estudiante_codigo ?? "").toUpperCase() === "CONGELADO" ? (
                    <span className="mt-1 inline-flex items-center gap-1 rounded-md bg-amber-500 px-2 py-0.5 text-[9px] font-black text-slate-900 shadow-xs">
                      <PauseCircle size={10} /> MATRÍCULA CONGELADA
                    </span>
                  ) : null}
                </div>
              </div>
            </div>

            {/* Info detalle con solapado */}
            <div className="bg-white -mt-6 mx-3 rounded-xl shadow-sm border border-slate-100 px-4 py-3 space-y-1.5 text-[11px] text-slate-600">
              <p className="flex items-center gap-2">
                <UserRound size={12} className="text-violet-400 shrink-0" />
                {plan.telefono || "Sin teléfono"}
              </p>
              <p className="flex items-center gap-2 truncate">
                <span className="h-3 w-3 shrink-0 rounded-full bg-violet-100 flex items-center justify-center">
                  <span className="block h-1.5 w-1.5 rounded-full bg-violet-500" />
                </span>
                {plan.correo || "Sin correo"}
              </p>
              <p className="flex items-center gap-2">
                <GraduationCap size={12} className="text-violet-400 shrink-0" />
                {plan.carrera_nombre || "Carrera por asignar"}
              </p>
            </div>
            <div className="px-3 pb-3 mt-2 bg-white rounded-b-2xl" />
          </div>

          {/* ── Métricas financieras ── */}
          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
            <div className="border-b border-slate-100 bg-slate-50 px-4 py-2.5">
              <p className="text-[9px] font-black uppercase tracking-widest text-slate-400">Resumen financiero</p>
            </div>
            <div className="grid grid-cols-2 gap-px bg-slate-100">
              {/* Total plan */}
              <div className="bg-white px-4 py-3">
                <p className="text-[8.5px] font-bold uppercase tracking-wider text-slate-400">Total plan</p>
                <p className="mt-1 text-sm font-black text-slate-800">Bs {fmt(plan.total_plan)}</p>
              </div>
              {/* Cancelado */}
              <div className="bg-emerald-50 px-4 py-3">
                <p className="text-[8.5px] font-bold uppercase tracking-wider text-emerald-500">Cancelado</p>
                <p className="mt-1 text-sm font-black text-emerald-700">Bs {fmt(totales.cancelado)}</p>
              </div>
              {/* Beca (solo si aplica) */}
              {tieneBeca ? (
                <div className="bg-sky-50 px-4 py-3">
                  <p className="text-[8.5px] font-bold uppercase tracking-wider text-sky-500">Beca</p>
                  <p className="mt-1 text-sm font-black text-sky-700">Bs {fmt(totales.beca)}</p>
                </div>
              ) : (
                <div className="bg-white px-4 py-3">
                  <p className="text-[8.5px] font-bold uppercase tracking-wider text-slate-400">Conceptos pend.</p>
                  <p className="mt-1 text-sm font-black text-slate-700">{conceptosPendientes}</p>
                </div>
              )}
              {/* Saldo pendiente — ocupa 2 col si no hay beca */}
              <div className={`bg-orange-50 px-4 py-3 ${!tieneBeca ? "" : ""}`}>
                <p className="text-[8.5px] font-bold uppercase tracking-wider text-orange-500">Saldo pendiente</p>
                <p className="mt-1 text-sm font-black text-orange-700">Bs {fmt(totales.pendiente)}</p>
              </div>
            </div>

            {totales.descuento > 0 && (
              <div className="flex items-center justify-between border-t border-violet-100 bg-violet-50 px-4 py-2 text-[10px]">
                <span className="font-black uppercase tracking-wider text-violet-700">Descuento aplicado</span>
                <span className="font-black text-violet-800">− Bs {fmt(totales.descuento)}</span>
              </div>
            )}

            {/* Barra de progreso */}
            <div className="px-4 py-3 border-t border-slate-100">
              <div className="flex items-center justify-between mb-1.5">
                <p className="text-[9px] font-bold uppercase tracking-wider text-slate-400">Progreso de pago</p>
                <p className="text-[10px] font-black text-violet-700">{progreso.toFixed(0)}%</p>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-violet-500 to-emerald-500 transition-all duration-500"
                  style={{ width: `${progreso}%` }}
                />
              </div>
              <div className="mt-1.5 flex justify-between text-[9px] text-slate-400">
                <span>Registrado: {formatFecha(plan.fecha_generacion?.slice(0, 10) ?? null)}</span>
                <span className={`font-bold rounded-full px-2 py-0.5 ${badgeEstado(plan.estado)}`}>
                  {plan.estado === "CUBIERTO_BECA" ? "Cubierto beca" : plan.estado}
                </span>
              </div>
            </div>
          </div>

          {plan.descuentos && plan.descuentos.length > 0 && (
            <div className="rounded-2xl border border-violet-200 bg-violet-50 p-4 shadow-sm">
              <div className="mb-2 flex items-center gap-2">
                <Tag size={14} className="text-violet-700" />
                <h3 className="text-[10px] font-black uppercase tracking-wider text-violet-800">
                  Descuentos aplicados
                </h3>
              </div>
              <div className="space-y-2">
                {plan.descuentos.map((d) => (
                  <div key={d.id} className="rounded-xl border border-violet-100 bg-white px-3 py-2 text-[10px]">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-black text-violet-800">
                        {d.porcentaje}% · Bs {fmt(d.monto_descuento)}
                      </span>
                      <span className="text-slate-400">{formatFecha(d.creado_en?.slice(0, 10) ?? null)}</span>
                    </div>
                    <p className="text-slate-600">{d.motivo || "Sin motivo registrado"}</p>
                    <div className="mt-1 flex flex-wrap items-center gap-2 text-slate-400">
                      <span>Aplicado por: {d.aplicado_por_nombre || "Caja"}</span>
                      {d.documento_url && (
                        <a
                          href={resolveUploadUrl(d.documento_url) || d.documento_url}
                          target="_blank"
                          rel="noreferrer"
                          className="font-bold text-violet-700 underline"
                        >
                          Ver autorización
                        </a>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Anticipo aplicado */}
          {plan.anticipo_aplicado > 0 && (
            <div className="rounded-2xl border border-indigo-200 bg-indigo-50 p-4 shadow-sm">
              <p className="text-[9px] font-black uppercase tracking-wider text-indigo-500 mb-1">Anticipo aplicado</p>
              <p className="text-base font-black text-indigo-700">Bs {fmt(plan.anticipo_aplicado)}</p>
              <p className="mt-1 text-[10px] text-indigo-600">El total del plan ya lo tiene descontado.</p>
              <button
                type="button"
                onClick={() => {
                  if (sinJornada) {
                    showToast("Debes iniciar tu jornada de caja antes de quitar un anticipo.");
                    return;
                  }
                  setConfirmarEliminarAnticipo(true);
                  setMensajeAnticipo("");
                }}
                disabled={sinJornada}
                className="mt-2 inline-flex w-full items-center justify-center gap-1 rounded-xl border border-red-200 bg-white px-3 py-1.5 text-[10px] font-bold text-red-700 hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-45 transition-colors"
              >
                <X size={11} /> Quitar anticipo
              </button>
              {mensajeAnticipo && (
                <p className="mt-2 rounded-lg bg-emerald-50 px-2 py-1 text-[9.5px] font-medium text-emerald-700 border border-emerald-200">✓ {mensajeAnticipo}</p>
              )}
              {confirmarEliminarAnticipo && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm">
                  <div className="w-full max-w-sm rounded-2xl border border-red-200 bg-white p-6 shadow-2xl">
                    <h3 className="text-sm font-black text-slate-900 mb-2">Quitar anticipo del plan</h3>
                    <p className="text-xs text-slate-600 mb-2">Se eliminará el anticipo de <strong>Bs {fmt(plan.anticipo_aplicado)}</strong>. El saldo se recalculará.</p>
                    <p className="mb-4 rounded-lg bg-amber-50 px-2 py-1 text-[11px] font-medium text-amber-700 border border-amber-200">⚠ Esta acción no se puede deshacer.</p>
                    <div className="flex justify-end gap-2">
                      <button type="button" onClick={() => setConfirmarEliminarAnticipo(false)} disabled={eliminandoAnticipo} className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-50">Cancelar</button>
                      <button type="button" onClick={() => void eliminarAnticipoDelPlan()} disabled={eliminandoAnticipo} className="rounded-xl bg-red-600 px-4 py-2 text-xs font-bold text-white hover:bg-red-700 disabled:opacity-50">
                        {eliminandoAnticipo ? "Quitando..." : "Sí, quitar"}
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Beca del estudiante */}
          {beca && (
            <div className="overflow-hidden rounded-2xl border border-sky-200 shadow-sm">
              <div className="bg-gradient-to-r from-sky-600 to-cyan-500 px-4 py-3">
                <div className="flex items-center justify-between">
                  <h3 className="flex items-center gap-2 text-[10px] font-black uppercase tracking-wider text-white">
                    <Gift size={13} /> Beca del estudiante
                  </h3>
                  <span className="rounded-full bg-white/20 px-2 py-0.5 text-[9px] font-bold text-white">
                    {beca.condicion === "BECADO_INSTITUCIONAL" ? "Institucional" : "Social"}
                  </span>
                </div>
              </div>
              <div className="bg-sky-50 px-4 py-3">
                <p className="text-[11px] font-semibold text-slate-700">
                  {beca.condicion === "BECADO_INSTITUCIONAL" ? "Beca por la Institución (TECBA)" : "Beca Social / Gobierno"}
                </p>
                {beca.documento_url ? (
                  <a href={resolveUploadUrl(beca.documento_url) || beca.documento_url} target="_blank" rel="noreferrer" className="mt-1 block text-[10px] font-bold text-sky-700 underline">Ver documento</a>
                ) : (
                  <p className="mt-1 text-[10px] font-semibold text-amber-700">Documento pendiente</p>
                )}
                {beca.observacion && <p className="mt-1 text-[10px] text-slate-500">{beca.observacion}</p>}
                <button type="button" onClick={abrirModalBeca} disabled={sinJornada} className="mt-2.5 inline-flex w-full items-center justify-center gap-2 rounded-xl border border-sky-300 bg-white px-3 py-2 text-[11px] font-bold text-sky-700 hover:bg-sky-100 disabled:cursor-not-allowed disabled:opacity-45 transition-colors">
                  <Gift size={13} /> Aplicar cobertura de beca
                </button>
              </div>
            </div>
          )}

          {/* Observación del plan */}
          {plan.observacion && (
            <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-[11px] leading-relaxed text-amber-800">
              <p className="font-bold">Observación del plan</p>
              <p className="mt-1">{plan.observacion}</p>
            </div>
          )}
        </div>

        {/* ══════════════════════════════════
            PANEL DERECHO — Cuotas & Cobro
        ══════════════════════════════════ */}
        <div className="space-y-3">

          {/* Banner de estudiante dado de baja */}
          {(plan.estudiante_activo === false || ["ABANDONO", "RETIRADO", "INACTIVO", "SUSPENDIDO"].includes((plan.estado_estudiante_codigo ?? "").toUpperCase())) && (
            <div className="rounded-2xl border-2 border-red-400 bg-red-50 p-4 shadow-sm text-red-900 flex items-start gap-3.5">
              <div className="rounded-xl bg-red-600 p-2 text-white shrink-0 shadow-md">
                <AlertOctagon size={22} />
              </div>
              <div className="min-w-0">
                <h3 className="text-sm font-black text-red-950 uppercase tracking-wide">
                  COBRO BLOQUEADO — ESTUDIANTE DADO DE BAJA ({plan.estado_estudiante_nombre ?? "ABANDONO"})
                </h3>
                <p className="mt-1 text-xs text-red-800 leading-relaxed">
                  Este estudiante ha sido retirado o se encuentra en estado de abandono académico. La institución no tiene servicio activo para este alumno.
                  <strong> La recepción de cobros y adición de cargos ha sido inhabilitada</strong> para proteger el registro financiero.
                </p>
              </div>
            </div>
          )}

          {/* Banner de estudiante congelado */}
          {(plan.estado_estudiante_codigo ?? "").toUpperCase() === "CONGELADO" && (
            <div className="rounded-2xl border border-amber-300 bg-amber-50 p-4 shadow-sm text-amber-900 flex items-start gap-3.5">
              <div className="rounded-xl bg-amber-500 p-2 text-slate-900 shrink-0 shadow-md">
                <PauseCircle size={22} />
              </div>
              <div className="min-w-0">
                <h3 className="text-sm font-black text-amber-950 uppercase tracking-wide">
                  MATRÍCULA CONGELADA
                </h3>
                <p className="mt-1 text-xs text-amber-800 leading-relaxed">
                  El estudiante cuenta con matrícula en pausa/congelada. Sus cuotas pendientes no constituyen mora activa exigible mientras dure el período de suspensión autorizada.
                </p>
              </div>
            </div>
          )}

          {/* Header de cuotas */}
          <div className="overflow-hidden rounded-2xl shadow-md">
            {/* Barra superior de acción */}
            <div className="bg-gradient-to-r from-slate-800 to-slate-700 px-5 py-3 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-sm font-black text-white">Cuotas y cargos</h2>
                <p className="text-[10px] text-slate-400 mt-0.5">
                  Seleccioná una o varias cuotas y presioná <span className="text-emerald-400 font-bold">Cobrar</span>.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {seleccionados.size === 0 ? (
                  <button
                    type="button"
                    onClick={seleccionarTodos}
                    disabled={itemsPendientes.length === 0}
                    className="rounded-lg border border-white/20 bg-white/10 px-3 py-1.5 text-[10px] font-bold text-white hover:bg-white/20 disabled:opacity-40 transition-colors"
                  >
                    Seleccionar todas
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={limpiarSeleccion}
                    className="rounded-lg border border-white/20 bg-white/10 px-3 py-1.5 text-[10px] font-bold text-slate-300 hover:bg-white/20 transition-colors"
                  >
                    Quitar selección
                  </button>
                )}
                {/* Acciones principales de cobro */}
                {plan.estudiante_activo === false || ["ABANDONO", "RETIRADO", "INACTIVO", "SUSPENDIDO"].includes((plan.estado_estudiante_codigo ?? "").toUpperCase()) ? (
                  <div className="rounded-lg bg-red-500/20 border border-red-500/40 px-3 py-1.5 text-[10px] font-bold text-red-200 flex items-center gap-1.5">
                    <Lock size={12} className="text-red-300" />
                    <span>Cobros bloqueados por baja</span>
                  </div>
                ) : sinJornada ? (
                  <div className="rounded-lg bg-amber-500/20 border border-amber-400/50 px-3 py-1.5 text-[10px] font-bold text-amber-200 flex items-center gap-1.5">
                    <Lock size={12} className="text-amber-300" />
                    <span>Inicia tu jornada arriba para cobrar</span>
                  </div>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={abrirModalCargo}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-amber-400/40 bg-amber-500/20 px-3 py-1.5 text-[10px] font-black text-amber-300 hover:bg-amber-500/30 transition-colors shadow-xs"
                      title="Agregar Kardex, Certificado, 2da/3ra Instancia u otros conceptos a cobrar"
                    >
                      <PlusCircle size={12} />
                      <span>Agregar Cargo</span>
                    </button>
                    <button
                      type="button"
                      onClick={abrirModalCobro}
                      disabled={seleccionados.size === 0}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500 px-4 py-1.5 text-[10px] font-black text-white hover:bg-emerald-400 disabled:opacity-40 transition-colors shadow-md shadow-emerald-900/30"
                    >
                      <ShoppingCart size={12} />
                      Cobrar ({seleccionados.size})
                    </button>
                  </>
                )}
              </div>
            </div>

            {/* Estadísticas rápidas */}
            <div className="grid grid-cols-3 divide-x divide-slate-100 border-b border-slate-100 bg-white">
              <div className="px-4 py-2.5 text-center">
                <p className="text-[8px] font-bold uppercase tracking-wider text-slate-400">Cuotas totales</p>
                <p className="text-base font-black text-slate-800">{items.length}</p>
              </div>
              <div className="px-4 py-2.5 text-center">
                <p className="text-[8px] font-bold uppercase tracking-wider text-orange-400">Pendientes</p>
                <p className="text-base font-black text-orange-600">{itemsPendientes.length}</p>
              </div>
              <div className="px-4 py-2.5 text-center">
                <p className="text-[8px] font-bold uppercase tracking-wider text-emerald-400">Concluidas</p>
                <p className="text-base font-black text-emerald-600">{items.length - itemsPendientes.length}</p>
              </div>
            </div>

            {/* Grid de cards de cuotas */}
            <div className="grid gap-2 bg-slate-50 p-3 sm:grid-cols-2 xl:grid-cols-3">
              {plan.items.map((item) => {
                const badge = estadoItem(item);
                const pendiente = pendienteDe(item);
                const isPaid = pendiente <= 0;
                const isSelected = seleccionados.has(item.id);
                const hasBeca = Number(item.monto_beca || 0) > 0;
                const hasDescuento = Number(item.monto_descuento || 0) > 0;

                return (
                  <button
                    key={item.id}
                    type="button"
                    disabled={isPaid}
                    onClick={() => !isPaid && toggleSeleccion(item.id)}
                    className={[
                      "relative flex w-full flex-col gap-2 rounded-xl border p-3 text-left transition-all duration-150",
                      isPaid
                        ? "cursor-default border-emerald-100 bg-emerald-50/60"
                        : isSelected
                        ? "border-violet-400 bg-violet-50 shadow-lg ring-2 ring-violet-400/30 cursor-pointer"
                        : "border-white bg-white shadow-sm hover:border-violet-200 hover:shadow-md cursor-pointer",
                    ].join(" ")}
                  >
                    {/* Indicador selección */}
                    {!isPaid && (
                      <div className={[
                        "absolute right-2.5 top-2.5 flex h-4 w-4 items-center justify-center rounded-full border-2 transition-all",
                        isSelected
                          ? "border-violet-500 bg-violet-500 shadow-sm"
                          : "border-slate-300 bg-white",
                      ].join(" ")}>
                        {isSelected && (
                          <svg className="h-2.5 w-2.5 text-white" viewBox="0 0 10 10" fill="none">
                            <path d="M2 5l2.5 2.5L8 3" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
                          </svg>
                        )}
                      </div>
                    )}

                    {/* Ícono concluido */}
                    {isPaid && (
                      <div className="absolute right-2.5 top-2.5 flex h-4 w-4 items-center justify-center rounded-full bg-emerald-100">
                        <svg className="h-2.5 w-2.5 text-emerald-600" viewBox="0 0 10 10" fill="none">
                          <path d="M2 5l2.5 2.5L8 3" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
                        </svg>
                      </div>
                    )}

                    {/* Nombre y tipo */}
                    <div className="pr-6">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <p className={`text-[11px] font-bold leading-tight ${isSelected ? "text-violet-900" : isPaid ? "text-slate-400" : "text-slate-800"}`}>
                          {item.descripcion}
                        </p>
                        {item.tipo === "OTRO_INGRESO" && (
                          <span className="rounded-md bg-amber-100 px-1.5 py-0.2 text-[8px] font-black text-amber-800 border border-amber-200 uppercase">
                            Otros Ingresos
                          </span>
                        )}
                        {item.tipo === "DEUDA_HISTORICA" && (
                          <span className="rounded-md bg-rose-100 px-1.5 py-0.2 text-[8px] font-black text-rose-800 border border-rose-200 uppercase">
                            Deuda Histórica
                          </span>
                        )}
                      </div>
                      <p className="mt-0.5 text-[9px] text-slate-400">
                        {item.tipo === "OTRO_INGRESO"
                          ? "Arancel / Servicio"
                          : item.tipo === "DEUDA_HISTORICA"
                            ? "Recuperación de Deuda"
                            : item.tipo}
                        {item.nro_cuota ? ` · Cuota ${item.nro_cuota}` : ""}
                        {item.observacion ? ` · ${item.observacion}` : ""}
                      </p>
                    </div>

                    {/* Montos */}
                    <div className={[
                      "flex items-center justify-between rounded-lg px-2.5 py-2 text-[10px]",
                      isSelected ? "bg-violet-100/50" : isPaid ? "bg-emerald-100/40" : "bg-slate-50",
                    ].join(" ")}>
                      <div>
                        <p className="text-[7.5px] font-bold uppercase tracking-wider text-slate-400">Monto</p>
                        <p className="font-black text-slate-700">Bs {fmt(item.monto)}</p>
                      </div>
                      {Number(item.monto_pagado || 0) > 0 && !isPaid && (
                        <div className="text-center">
                          <p className="text-[7.5px] font-bold uppercase tracking-wider text-emerald-500">Pagado</p>
                          <p className="font-black text-emerald-700">Bs {fmt(item.monto_pagado)}</p>
                        </div>
                      )}
                      {hasBeca && (
                        <div className="text-center">
                          <p className="text-[7.5px] font-bold uppercase tracking-wider text-sky-400">Beca</p>
                          <p className="font-black text-sky-700">Bs {fmt(item.monto_beca || 0)}</p>
                        </div>
                      )}
                      {hasDescuento && (
                        <div className="text-center">
                          <p className="text-[7.5px] font-bold uppercase tracking-wider text-violet-400">Descuento</p>
                          <p className="font-black text-violet-700">Bs {fmt(item.monto_descuento || 0)}</p>
                        </div>
                      )}
                      <div className="text-right">
                        <p className={`text-[7.5px] font-bold uppercase tracking-wider ${isPaid ? "text-emerald-400" : "text-orange-400"}`}>
                          {isPaid ? "Estado" : "Pendiente"}
                        </p>
                        <p className={`font-black ${isPaid ? "text-emerald-600" : isSelected ? "text-violet-700" : "text-orange-700"}`}>
                          {isPaid ? "✓" : `Bs ${fmt(pendiente)}`}
                        </p>
                      </div>
                    </div>

                    {/* Vencimiento + badge */}
                    <div className="flex items-center justify-between gap-1">
                      <p className="text-[9px] text-slate-400">
                        {item.fecha_vencimiento
                          ? <>Vence: <span className="font-semibold">{formatFecha(item.fecha_vencimiento)}</span></>
                          : "Cargo inicial"}
                      </p>
                      <span className={`shrink-0 rounded-full border px-1.5 py-0.5 text-[8px] font-bold ${badge.className}`}>
                        {badge.label}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Footer barra de totales */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 bg-white px-5 py-3">
              <div className="flex flex-wrap gap-4 text-[10px]">
                <span className="text-slate-500">Total: <span className="font-black text-slate-800">Bs {fmt(plan.total_plan)}</span></span>
                {tieneBeca && <span className="text-slate-500">Beca: <span className="font-black text-sky-700">Bs {fmt(totales.beca)}</span></span>}
                {totales.descuento > 0 && <span className="text-slate-500">Descuento: <span className="font-black text-violet-700">Bs {fmt(totales.descuento)}</span></span>}
                <span className="text-slate-500">Cancelado: <span className="font-black text-emerald-700">Bs {fmt(totales.cancelado)}</span></span>
                <span className="text-slate-500">Pendiente: <span className="font-black text-orange-700">Bs {fmt(totales.pendiente)}</span></span>
              </div>
              {seleccionados.size > 0 && (
                <span className="rounded-full bg-violet-100 px-3 py-1 text-[10px] font-bold text-violet-700">
                  {seleccionados.size} seleccionada(s)
                </span>
              )}
            </div>
          </div>

          {/* Historial */}
          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5">
              <div className="flex items-center gap-3">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-100">
                  <History size={16} className="text-indigo-600" />
                </div>
                <div>
                  <h3 className="text-xs font-black text-slate-800">Historial y reportes de pago</h3>
                  <p className="text-[10px] text-slate-400">Consultá pagos anteriores y descargá comprobantes.</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => navigate(`/cajera/pagos-plan/${plan.id}/historial`)}
                className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-3 py-2 text-xs font-bold text-white hover:bg-indigo-700 transition-colors shadow-sm"
              >
                Ver historial <History size={12} />
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* ══════════════════════════════════════════════════
          MODAL DE COBRO — Definir montos por cuota
      ══════════════════════════════════════════════════ */}
      {modalCobro && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4" role="dialog" aria-modal="true">
          <div className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-2xl bg-white shadow-2xl">
            {/* Header modal */}
            <div className="flex items-start justify-between gap-3 bg-emerald-600 px-5 py-4 text-white">
              <div className="flex items-start gap-3">
                <div className="rounded-full bg-white/15 p-2">
                  <Wallet size={20} />
                </div>
                <div>
                  <h2 className="text-base font-black">Registrar cobro</h2>
                  <p className="mt-0.5 text-[11px] text-emerald-100">{plan.nombre_completo} · Plan #{plan.id}</p>
                </div>
              </div>
              <button type="button" onClick={() => setModalCobro(false)} className="rounded-lg p-1 text-emerald-100 hover:bg-white/15">
                <X size={18} />
              </button>
            </div>

            <div className="space-y-4 p-5">
              {/* Lista de cuotas seleccionadas con input de monto */}
              <div>
                <p className="mb-2 text-[10px] font-black uppercase tracking-wider text-slate-400">
                  Cuotas seleccionadas — {descuentoPct > 0 ? "monto final con descuento" : "indicá el monto a cobrar por cada una"}
                </p>
                <div className="space-y-2">
                  {items
                    .filter((item) => seleccionados.has(item.id) && pendienteDe(item) > 0)
                    .map((item) => {
                      const pendiente = pendienteDe(item);
                      const val = Number(montos[item.id] ?? 0);
                      const esTotal = val >= pendiente - 0.005 && val > 0;
                      const esParcial = val > 0 && val < pendiente - 0.005;

                      return (
                        <div key={item.id} className={[
                          "rounded-xl border p-3 transition-colors",
                          esTotal ? "border-emerald-300 bg-emerald-50" : esParcial ? "border-amber-300 bg-amber-50" : "border-slate-200 bg-slate-50",
                        ].join(" ")}>
                          <div className="flex items-start justify-between gap-2 mb-2">
                            <div>
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <p className="text-xs font-bold text-slate-800">{item.descripcion}</p>
                                {item.tipo === "DEUDA_HISTORICA" && (
                                  <span className="rounded bg-rose-100 px-1.5 py-0.2 text-[8px] font-black text-rose-800 border border-rose-200 uppercase">
                                    Deuda Histórica
                                  </span>
                                )}
                              </div>
                              <p className="text-[9px] text-slate-400">
                                {item.tipo === "DEUDA_HISTORICA" ? "Recuperación de Deuda" : item.tipo}
                                {item.nro_cuota ? ` · Cuota ${item.nro_cuota}` : ""}
                              </p>
                            </div>
                            <div className="text-right shrink-0">
                              <p className="text-[9px] text-slate-400">Pendiente</p>
                              <p className="text-xs font-black text-orange-700">Bs {fmt(pendiente)}</p>
                            </div>
                          </div>
                          <div className="flex items-center gap-2">
                            <div className="relative flex-1">
                              <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[10px] font-bold text-slate-400">Bs</span>
                              <input
                                type="number"
                                min={0}
                                max={pendiente}
                                step="0.01"
                                value={montos[item.id] ?? ""}
                                onChange={(e) => setMonto(item.id, e.target.value)}
                                disabled={descuentoPct > 0}
                                placeholder="0.00"
                                className={[
                                  "w-full rounded-lg border py-2 pl-8 pr-2 text-right text-xs font-bold focus:outline-none disabled:cursor-not-allowed disabled:bg-slate-100",
                                  esTotal
                                    ? "border-emerald-400 bg-white text-emerald-800 focus:ring-2 focus:ring-emerald-300"
                                    : esParcial
                                    ? "border-amber-400 bg-white text-amber-800 focus:ring-2 focus:ring-amber-300"
                                    : "border-slate-200 bg-white text-slate-800 focus:border-emerald-400",
                                ].join(" ")}
                              />
                            </div>
                            <button
                              type="button"
                              onClick={() => setMonto(item.id, pendiente.toFixed(2))}
                              disabled={descuentoPct > 0}
                              className="shrink-0 rounded-lg border border-emerald-200 bg-white px-2.5 py-2 text-[9px] font-bold text-emerald-700 hover:bg-emerald-50 transition-colors disabled:cursor-not-allowed disabled:opacity-40"
                            >
                              Total
                            </button>
                            <button
                              type="button"
                              onClick={() => setMonto(item.id, "")}
                              disabled={descuentoPct > 0}
                              className="shrink-0 rounded-lg border border-slate-200 bg-white p-2 text-slate-400 hover:bg-slate-50 transition-colors disabled:cursor-not-allowed disabled:opacity-40"
                            >
                              <X size={12} />
                            </button>
                          </div>
                          {descuentoPct > 0 && (
                            <p className="mt-1 text-[9px] font-bold text-violet-700">
                              Descuento aplicado: −Bs {fmt(Math.max(0, pendiente - val))}
                            </p>
                          )}
                          {esTotal && <p className="mt-1 text-[9px] font-bold text-emerald-600">✓ Pago completo</p>}
                          {esParcial && <p className="mt-1 text-[9px] font-semibold text-amber-600">Pago parcial · falta Bs {fmt(pendiente - val)}</p>}
                        </div>
                      );
                    })}
                </div>
              </div>

              {/* Descuento sobre las cuotas seleccionadas */}
              <div className="rounded-xl border-2 border-violet-200 bg-violet-50/70 p-3 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Tag size={14} className="text-violet-700" />
                    <p className="text-[10px] font-black uppercase tracking-wider text-violet-800">
                      Descuento sobre cuotas seleccionadas
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <input
                      type="number"
                      min={0}
                      max={100}
                      step="0.01"
                      value={descuentoPct}
                      onChange={(e) => aplicarDescuentoPct(Number(e.target.value))}
                      disabled={saving || subiendoDescuento}
                      className="w-20 rounded-lg border border-violet-300 bg-white px-2 py-1.5 text-right text-xs font-bold text-violet-800 focus:outline-none disabled:opacity-50"
                    />
                    <span className="text-xs font-black text-violet-700">%</span>
                  </div>
                </div>
                <p className="text-[10px] text-slate-600">
                  Se aplica solo a las cuotas seleccionadas (1 o varias).{" "}
                  {descuentoPct > 0
                    ? `Descuento: Bs ${fmt(descuentoMonto)} · Total a pagar: Bs ${fmt(totalConDescuento)}`
                    : "Dejá 0 si no corresponde descuento."}
                </p>
                <div>
                  <label className="mb-1 block text-[9px] font-black uppercase tracking-wider text-violet-700">
                    Carta / autorización (opcional, PDF o imagen)
                  </label>
                  <input
                    type="file"
                    accept="image/*,application/pdf"
                    onChange={(e) => {
                      setDescuentoArchivo(e.target.files?.[0] ?? null);
                      setDescuentoDocumentoUrl(null);
                    }}
                    disabled={saving || subiendoDescuento}
                    className="block w-full text-[10px] text-slate-600 file:mr-2 file:rounded-lg file:border-0 file:bg-violet-100 file:px-2 file:py-1.5 file:text-[10px] file:font-bold file:text-violet-700 disabled:opacity-50"
                  />
                  {descuentoArchivo && (
                    <p className="mt-1 truncate text-[10px] font-semibold text-slate-500">
                      {descuentoArchivo.name}
                    </p>
                  )}
                  {descuentoDocumentoUrl && (
                    <a
                      href={resolveUploadUrl(descuentoDocumentoUrl) || descuentoDocumentoUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="mt-1 inline-flex items-center gap-1 text-[10px] font-bold text-violet-700 underline"
                    >
                      <FileText size={11} /> Ver autorización cargada
                    </a>
                  )}
                </div>
              </div>

              {/* Método y observación */}
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-[10px] font-bold uppercase tracking-wider text-slate-500">Método de pago</label>
                  <select value={metodo} onChange={(e) => setMetodo(e.target.value)} className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm">
                    {["EFECTIVO", "QR", "TRANSFERENCIA"].map((m) => <option key={m} value={m}>{m}</option>)}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-[10px] font-bold uppercase tracking-wider text-slate-500">
                    Observación {descuentoPct > 0 ? "(motivo del descuento, obligatorio)" : ""}
                  </label>
                  <input
                    value={observacion}
                    onChange={(e) => setObservacion(e.target.value)}
                    placeholder={descuentoPct > 0 ? "Ej: pago total anticipado con autorización de Dirección" : "Opcional"}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                  />
                </div>
              </div>

              {pagoError && <p className="rounded-lg bg-red-50 px-3 py-2 text-[11px] font-semibold text-red-700">{pagoError}</p>}
            </div>

            {/* Footer modal cobro */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 bg-slate-50 px-5 py-3">
              <div className="rounded-xl bg-emerald-600 px-3 py-1.5">
                <p className="text-[8px] font-bold uppercase tracking-wider text-emerald-100">Total a cobrar</p>
                <p className="text-sm font-black text-white">
                  Bs {fmt(descuentoPct > 0 ? totalConDescuento : montoAplicado)}
                </p>
                {descuentoPct > 0 && (
                  <p className="mt-0.5 text-[8px] font-semibold text-emerald-100">
                    Subtotal Bs {fmt(subtotalSeleccionado)} · Descuento −Bs {fmt(descuentoMonto)}
                  </p>
                )}
              </div>
              <div className="flex gap-2">
                <button type="button" onClick={() => setModalCobro(false)} className="rounded-xl px-3 py-2 text-xs font-bold text-slate-500 hover:bg-slate-100">Cancelar</button>
                <button
                  type="button"
                  onClick={() => void registrarPago()}
                  disabled={saving || subiendoDescuento || (montoAplicado <= 0 && descuentoMonto <= 0)}
                  className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-700 disabled:opacity-50"
                >
                  <Receipt size={13} />
                  {subiendoDescuento ? "Subiendo carta..." : saving ? "Registrando..." : "Confirmar pago"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ══════════════════════════════════════════════════
          MODAL RESULTADO — Pago registrado
      ══════════════════════════════════════════════════ */}
      {modalPago && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4" role="dialog" aria-modal="true" onClick={() => setModalPago(null)}>
          <div className="max-h-[92vh] w-full max-w-xl overflow-y-auto rounded-2xl bg-white shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-start justify-between gap-3 bg-emerald-600 px-5 py-4 text-white">
              <div className="flex items-start gap-3">
                <div className="rounded-full bg-white/15 p-2"><CheckCircle2 size={24} /></div>
                <div>
                  <h2 className="text-base font-black">
                    {Number(modalPago.descuento_monto || 0) > 0 ? "Pago con descuento registrado" : "Pago registrado"}
                  </h2>
                  <p className="mt-0.5 font-mono text-[11px] text-emerald-100">{modalPago.grupo_comprobante}</p>
                </div>
              </div>
              <button type="button" onClick={() => setModalPago(null)} className="rounded-lg p-1 text-emerald-100 hover:bg-white/15"><X size={18} /></button>
            </div>

            <div className="space-y-4 p-5">
              <div className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3">
                <div className="min-w-0">
                  <p className="text-[9.5px] font-bold uppercase tracking-wider text-slate-400">Estudiante</p>
                  <p className="truncate text-sm font-black text-slate-900">{plan?.nombre_completo}</p>
                  <p className="text-[11px] text-slate-500">CI: {plan?.cedula_identidad || "S/CI"} · Plan #{plan?.id}</p>
                </div>
                <div className="shrink-0 text-right">
                  <p className="text-[9.5px] font-bold uppercase tracking-wider text-emerald-600">Total esta operación</p>
                  <p className="text-xl font-black text-emerald-700">Bs {fmt(totalOperacion)}</p>
                  <p className="text-[10px] text-slate-400">Acumulado: Bs {fmt(modalPago.total_pagado)}</p>
                  {Number(modalPago.descuento_monto || 0) > 0 && (
                    <p className="text-[10px] font-black text-violet-700">
                      Descuento {modalPago.descuento_pct}%: −Bs {fmt(Number(modalPago.descuento_monto || 0))}
                    </p>
                  )}
                </div>
              </div>

              <div className="overflow-hidden rounded-xl border border-slate-200">
                <div className="border-b border-slate-100 bg-slate-50 px-4 py-2 text-[9.5px] font-black uppercase tracking-wider text-slate-500">Conceptos pagados</div>
                <div className="divide-y divide-slate-100">
                  {modalPago.pagos.length === 0 ? (
                    <div className="px-4 py-3 text-[11px] font-semibold text-violet-700">
                      Descuento del {modalPago.descuento_pct}% aplicado. El plan quedó cubierto sin cobro en efectivo.
                    </div>
                  ) : (
                    modalPago.pagos.map((pago) => (
                      <div key={pago.numero_recibo} className="flex items-center justify-between gap-3 px-4 py-2.5">
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-slate-800">{pago.descripcion}</p>
                          <p className="font-mono text-[10px] text-slate-400">{pago.numero_recibo}</p>
                          {Number(pago.descuento_aplicado || 0) > 0 && (
                            <p className="text-[9px] font-bold text-violet-600">
                              Descuento: −Bs {fmt(Number(pago.descuento_aplicado))}
                            </p>
                          )}
                        </div>
                        <p className="shrink-0 text-xs font-black text-slate-800">Bs {fmt(pago.monto)}</p>
                      </div>
                    ))
                  )}
                </div>
              </div>

              {Number(modalPago.descuento_monto || 0) > 0 && (
                <div className="rounded-xl border border-violet-200 bg-violet-50 p-3 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-black text-violet-800">
                      Descuento autorizado ({modalPago.descuento_pct}%)
                    </span>
                    <span className="font-black text-violet-800">− Bs {fmt(Number(modalPago.descuento_monto))}</span>
                  </div>
                  {modalPago.descuento_motivo && (
                    <p className="mt-1 text-[10px] text-slate-600">{modalPago.descuento_motivo}</p>
                  )}
                  {modalPago.descuento_documento_url && (
                    <a
                      href={resolveUploadUrl(modalPago.descuento_documento_url) || modalPago.descuento_documento_url || "#"}
                      target="_blank"
                      rel="noreferrer"
                      className="mt-1 inline-flex items-center gap-1 text-[10px] font-bold text-violet-700 underline"
                    >
                      <FileText size={11} /> Ver carta de autorización
                    </a>
                  )}
                </div>
              )}

              <div className="grid grid-cols-2 gap-2 text-xs">
                <div className="rounded-xl border border-slate-200 p-3">
                  <p className="text-[9.5px] font-bold uppercase tracking-wider text-slate-400">Método</p>
                  <p className="mt-0.5 font-bold text-slate-800">{modalPago.metodo_pago}</p>
                </div>
                <div className="rounded-xl border border-slate-200 p-3">
                  <p className="text-[9.5px] font-bold uppercase tracking-wider text-slate-400">Registrado por</p>
                  <p className="mt-0.5 font-bold text-slate-800">{modalPago.registrado_por}</p>
                </div>
                <div className="rounded-xl border border-slate-200 p-3">
                  <p className="text-[9.5px] font-bold uppercase tracking-wider text-slate-400">Fecha</p>
                  <p className="mt-0.5 font-bold text-slate-800">{formatFecha(modalPago.fecha_pago)}</p>
                </div>
                <div className="rounded-xl border border-orange-200 bg-orange-50 p-3">
                  <p className="text-[9.5px] font-bold uppercase tracking-wider text-orange-500">Saldo pendiente</p>
                  <p className="mt-0.5 font-black text-orange-700">Bs {fmt(modalPago.saldo)}</p>
                </div>
              </div>

              <div className="flex items-center justify-between rounded-xl bg-slate-50 px-4 py-2.5 text-xs">
                <span className="font-semibold text-slate-500">Estado del plan</span>
                <span className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${badgeEstado(modalPago.estado)}`}>{modalPago.estado}</span>
              </div>

              {modalPago.observacion && (
                <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-[11px] leading-relaxed text-amber-800">
                  <p className="font-bold">Observación</p>
                  <p className="mt-0.5">{modalPago.observacion}</p>
                </div>
              )}
              {pagoError && <p className="rounded-lg bg-red-50 px-3 py-2 text-[11px] font-semibold text-red-700">{pagoError}</p>}
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2 border-t border-slate-100 bg-slate-50 px-5 py-3">
              <button type="button" onClick={() => setModalPago(null)} className="rounded-xl px-3 py-2 text-xs font-bold text-slate-500 hover:bg-slate-100">Cerrar</button>
              <button type="button" onClick={() => { setModalPago(null); navigate(`/cajera/pagos-plan/${plan?.id}/historial`); }} className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50">
                <History size={13} /> Ver historial
              </button>
              <button
                type="button"
                onClick={() => void descargarComprobante(modalPago.grupo_comprobante)}
                disabled={descargandoComprobante || modalPago.pagos.length === 0}
                title={modalPago.pagos.length === 0 ? "No hubo cobro en efectivo; el descuento quedó registrado en el plan." : undefined}
                className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-700 disabled:opacity-50"
              >
                <Download size={13} />
                {modalPago.pagos.length === 0
                  ? "Sin cobro en efectivo"
                  : descargandoComprobante
                    ? "Generando PDF..."
                    : "Descargar comprobante"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ══════════════════════════════════════════════════
          MODAL BECA
      ══════════════════════════════════════════════════ */}
      {modalBeca && beca && plan && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4" role="dialog" aria-modal="true">
          <div className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white shadow-2xl">
            <div className="flex items-start justify-between gap-3 bg-sky-700 px-5 py-4 text-white">
              <div className="flex items-start gap-3">
                <div className="rounded-full bg-white/15 p-2"><Gift size={22} /></div>
                <div>
                  <h2 className="text-base font-black">Aplicar cobertura de beca</h2>
                  <p className="mt-0.5 text-[11px] text-sky-100">
                    {beca.condicion === "BECADO_INSTITUCIONAL" ? "Beca por la Institución (TECBA)" : "Beca Social / Gobierno"}
                    {beca.documento_pendiente ? " · Documento pendiente" : ""}
                  </p>
                </div>
              </div>
              <button type="button" onClick={() => setModalBeca(false)} className="rounded-lg p-1 text-sky-100 hover:bg-white/15"><X size={18} /></button>
            </div>

            <div className="space-y-4 p-5">
              <div className="flex flex-wrap gap-2">
                <button type="button" onClick={cubrirTodo} className="rounded-lg border border-sky-200 bg-sky-50 px-2.5 py-1.5 text-[10px] font-bold text-sky-700 hover:bg-sky-100">Cubrir todo el plan</button>
                <button type="button" onClick={cubrirCuotas} className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[10px] font-bold text-slate-600 hover:bg-slate-50">Cubrir solo cuotas</button>
                <button type="button" onClick={limpiarCobertura} className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[10px] font-bold text-slate-500 hover:bg-slate-50">Limpiar cobertura</button>
              </div>

              <div className="overflow-hidden rounded-xl border border-slate-200">
                <div className="grid grid-cols-[1fr_90px_120px] gap-2 border-b border-slate-100 bg-slate-50 px-3 py-2 text-[9px] font-black uppercase tracking-wider text-slate-500">
                  <span>Concepto</span>
                  <span className="text-right">Monto</span>
                  <span className="text-right">Beca (Bs)</span>
                </div>
                <div className="max-h-64 divide-y divide-slate-100 overflow-y-auto">
                  {plan.items.map((item) => {
                    const bloqueado = Number(item.monto_pagado) > 0;
                    return (
                      <div key={item.id} className="grid grid-cols-[1fr_90px_120px] items-center gap-2 px-3 py-2">
                        <div className="min-w-0">
                          <p className="truncate text-[11px] font-bold text-slate-700">{item.descripcion}</p>
                          <p className="text-[9.5px] text-slate-400">{item.tipo}{item.nro_cuota ? ` · Cuota ${item.nro_cuota}` : ""}</p>
                        </div>
                        <p className="text-right text-[11px] font-bold text-slate-700">Bs {fmt(item.monto)}</p>
                        <div className="flex items-center justify-end gap-1">
                          {bloqueado && <Lock size={12} className="text-amber-500" />}
                          <input
                            type="number"
                            min={0}
                            max={item.monto}
                            step="0.01"
                            disabled={bloqueado}
                            value={becaMontos[item.id] ?? ""}
                            onChange={(e) => setBecaMonto(item.id, e.target.value)}
                            className="w-24 rounded-lg border border-slate-200 px-2 py-1.5 text-right text-xs font-bold text-sky-800 focus:border-sky-400 focus:outline-none disabled:bg-slate-100 disabled:text-slate-400"
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              <p className="rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-2 text-[10px] leading-relaxed text-amber-800">
                Las cuotas con pagos ya registrados quedan bloqueadas. Para modificarlas, Contabilidad debe cargar una adenda.
              </p>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-[10px] font-bold uppercase tracking-wider text-slate-500">Documento de beca</label>
                  <input type="file" accept="image/*,application/pdf" onChange={(e) => setBecaArchivo(e.target.files?.[0] ?? null)} className="block w-full text-[10px] text-slate-600 file:mr-2 file:rounded-lg file:border-0 file:bg-sky-50 file:px-2 file:py-1.5 file:text-[10px] file:font-bold file:text-sky-700" />
                  {becaDocumentoUrl && (
                    <a href={resolveUploadUrl(becaDocumentoUrl) ?? "#"} target="_blank" rel="noreferrer" className="mt-1 inline-flex items-center gap-1 text-[10px] font-bold text-sky-700 underline">
                      <FileText size={11} /> Ver documento actual
                    </a>
                  )}
                </div>
                <div>
                  <label className="mb-1 block text-[10px] font-bold uppercase tracking-wider text-slate-500">Observación</label>
                  <input value={becaObservacion} onChange={(e) => setBecaObservacion(e.target.value)} placeholder="Ej: cubre 3 cuotas según carta..." className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs" />
                </div>
              </div>

              {becaError && <p className="rounded-lg bg-red-50 px-3 py-2 text-[11px] font-semibold text-red-700">{becaError}</p>}
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2 border-t border-slate-100 bg-slate-50 px-5 py-3">
              <button type="button" onClick={() => setModalBeca(false)} className="rounded-xl px-3 py-2 text-xs font-bold text-slate-500 hover:bg-slate-100">Cancelar</button>
              <button type="button" onClick={() => void aplicarCoberturaBeca()} disabled={savingBeca} className="inline-flex items-center gap-2 rounded-xl bg-sky-700 px-4 py-2 text-xs font-bold text-white hover:bg-sky-800 disabled:opacity-50">
                <Gift size={13} />
                {savingBeca ? "Aplicando..." : "Guardar cobertura"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ══════════════════════════════════════════════════
          MODAL AGREGAR OTRO CARGO / COSTO (OTROS INGRESOS)
      ══════════════════════════════════════════════════ */}
      {modalCargo && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs" role="dialog" aria-modal="true">
          <div className="max-h-[94vh] w-full max-w-lg overflow-y-auto rounded-3xl bg-white shadow-2xl border border-slate-100 flex flex-col">
            
            {/* Header del modal */}
            <div className="flex items-start justify-between gap-3 bg-gradient-to-r from-amber-500 via-amber-600 to-orange-600 px-6 py-4 text-white rounded-t-3xl shrink-0">
              <div className="flex items-center gap-3">
                <div className="rounded-2xl bg-white/20 p-2.5 backdrop-blur-sm">
                  <Tag size={22} className="text-white" />
                </div>
                <div>
                  <h2 className="text-base font-black">Agregar Otro Cargo / Ingreso</h2>
                  <p className="text-[11px] text-amber-100">
                    Estudiante: {plan?.nombre_completo} · Plan #{plan?.id}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setModalCargo(false)}
                className="rounded-xl p-1.5 text-white/80 hover:bg-white/20 hover:text-white transition"
              >
                <X size={18} />
              </button>
            </div>

            {/* Contenido del modal */}
            <div className="space-y-4 p-6 overflow-y-auto flex-1">
              
              {/* Selector de Catálogo de Otros Ingresos */}
              <div>
                <label className="mb-1.5 block text-xs font-black uppercase tracking-wider text-slate-700">
                  Concepto de Arancel / Ingreso
                </label>
                <select
                  value={conceptoSeleccionadoId}
                  onChange={(e) => handleSeleccionarConcepto(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-xs font-bold text-slate-800 shadow-xs focus:border-amber-500 focus:outline-none focus:ring-2 focus:ring-amber-500/20"
                >
                  <option value="">-- Seleccionar concepto del catálogo --</option>
                  {conceptosCatalogo.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.nombre} — Bs {c.monto_default.toFixed(2)} ({c.carreras_aplicables || "Todas"})
                    </option>
                  ))}
                  <option value="otro">➕ Otro concepto personalizado...</option>
                </select>
              </div>

              {/* Nota informativa del concepto seleccionado si existe */}
              {typeof conceptoSeleccionadoId === "number" && (
                (() => {
                  const selec = conceptosCatalogo.find((c) => c.id === conceptoSeleccionadoId);
                  if (!selec?.descripcion) return null;
                  return (
                    <div className="rounded-xl border border-amber-200 bg-amber-50/80 p-3 text-[11px] text-amber-900 flex items-start gap-2">
                      <HelpCircle size={15} className="text-amber-600 shrink-0 mt-0.5" />
                      <div>
                        <p className="font-bold">{selec.nombre}:</p>
                        <p className="mt-0.5 text-amber-800/90">{selec.descripcion}</p>
                        {selec.carreras_aplicables && (
                          <span className="mt-1.5 inline-block rounded-md bg-amber-200/70 px-2 py-0.5 text-[10px] font-bold text-amber-900">
                            Aplica a: {selec.carreras_aplicables}
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })()
              )}

              {/* Nombre / Descripción */}
              <div>
                <label className="mb-1.5 block text-xs font-bold text-slate-700">
                  Descripción en Estado de Cuenta
                </label>
                <input
                  type="text"
                  value={cargoDescripcion}
                  onChange={(e) => setCargoDescripcion(e.target.value)}
                  placeholder="Ej: KARDEX, CERTIFICADO DE ESTUDIO..."
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-xs font-medium text-slate-800 focus:border-amber-500 focus:outline-none focus:ring-2 focus:ring-amber-500/20"
                />
              </div>

              {/* Monto Total */}
              <div>
                <label className="mb-1.5 block text-xs font-bold text-slate-700">
                  Monto Total del Cargo (Bs)
                </label>
                <div className="relative">
                  <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-400">Bs</span>
                  <input
                    type="number"
                    step="0.50"
                    min="1"
                    value={cargoMonto}
                    onChange={(e) => {
                      setCargoMonto(e.target.value);
                      if (!cargoCobrarInmediato || Number(cargoMontoCobrar) > Number(e.target.value)) {
                        setCargoMontoCobrar(e.target.value);
                      }
                    }}
                    placeholder="50.00"
                    className="w-full rounded-xl border border-slate-300 pl-10 pr-3.5 py-2.5 text-xs font-black text-slate-900 focus:border-amber-500 focus:outline-none focus:ring-2 focus:ring-amber-500/20"
                  />
                </div>
              </div>

              {/* Observación adicional opcional */}
              <div>
                <label className="mb-1.5 block text-xs font-bold text-slate-700">
                  Observación / Nota (opcional)
                </label>
                <input
                  type="text"
                  value={cargoObservacion}
                  onChange={(e) => setCargoObservacion(e.target.value)}
                  placeholder="Ej: Materia Física I / Turno Mañana..."
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-xs text-slate-800 focus:border-amber-500 focus:outline-none"
                />
              </div>

              {/* SECCIÓN DE COBRO INMEDIATO (TOTAL O PARCIAL) */}
              <div className="rounded-2xl border border-slate-200 bg-slate-50/80 p-4 space-y-3">
                <label className="flex items-center gap-2.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={cargoCobrarInmediato}
                    onChange={(e) => {
                      setCargoCobrarInmediato(e.target.checked);
                      if (e.target.checked && !cargoMontoCobrar) {
                        setCargoMontoCobrar(cargoMonto);
                      }
                    }}
                    className="h-4 w-4 rounded border-slate-300 text-amber-600 focus:ring-amber-500"
                  />
                  <div>
                    <span className="text-xs font-black text-slate-800">
                      ¿Registrar cobro de inmediato?
                    </span>
                    <p className="text-[10px] text-slate-500">
                      Habilita esta opción si el estudiante está cancelando en este momento (total o pago a cuenta/parcial).
                    </p>
                  </div>
                </label>

                {cargoCobrarInmediato && (
                  <div className="space-y-3 pt-2 border-t border-slate-200 animate-in fade-in">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="mb-1 block text-[10.5px] font-bold text-slate-700">
                          Monto a cobrar ahora (Bs)
                        </label>
                        <div className="relative">
                          <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-bold text-emerald-600">Bs</span>
                          <input
                            type="number"
                            step="0.50"
                            min="1"
                            max={cargoMonto || undefined}
                            value={cargoMontoCobrar}
                            onChange={(e) => setCargoMontoCobrar(e.target.value)}
                            className="w-full rounded-xl border border-emerald-300 bg-white pl-9 pr-3 py-2 text-xs font-black text-emerald-700 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                          />
                        </div>
                      </div>

                      <div>
                        <label className="mb-1 block text-[10.5px] font-bold text-slate-700">
                          Método de Pago
                        </label>
                        <select
                          value={cargoMetodoPago}
                          onChange={(e) => setCargoMetodoPago(e.target.value)}
                          className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-bold text-slate-800 focus:border-emerald-500 focus:outline-none"
                        >
                          <option value="EFECTIVO">💵 EFECTIVO</option>
                          <option value="QR">📱 QR</option>
                          <option value="TRANSFERENCIA">🏦 TRANSFERENCIA</option>
                        </select>
                      </div>
                    </div>

                    {/* Resumen del saldo si es pago parcial */}
                    {Number(cargoMonto) > 0 && Number(cargoMontoCobrar) > 0 && (
                      <div className="rounded-xl bg-white border border-slate-200 p-2.5 text-[11px] flex items-center justify-between">
                        <span className="text-slate-500">
                          Cobro: <strong className="text-emerald-700">Bs {Number(cargoMontoCobrar).toFixed(2)}</strong>
                        </span>
                        <span className="text-slate-500">
                          Saldo que quedará pendiente:{" "}
                          <strong className={Number(cargoMonto) - Number(cargoMontoCobrar) > 0 ? "text-orange-600" : "text-emerald-600"}>
                            Bs {Math.max(0, Number(cargoMonto) - Number(cargoMontoCobrar)).toFixed(2)}
                          </strong>
                        </span>
                      </div>
                    )}
                  </div>
                )}
              </div>

              {errorCargo && (
                <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs font-semibold text-red-700">
                  {errorCargo}
                </div>
              )}
            </div>

            {/* Footer con botones */}
            <div className="flex flex-wrap items-center justify-end gap-2.5 border-t border-slate-100 bg-slate-50 px-6 py-4 rounded-b-3xl shrink-0">
              <button
                type="button"
                onClick={() => setModalCargo(false)}
                className="rounded-xl px-4 py-2 text-xs font-bold text-slate-600 hover:bg-slate-200 transition"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={() => void handleGuardarCargo()}
                disabled={guardandoCargo}
                className="inline-flex items-center gap-2 rounded-xl bg-amber-500 hover:bg-amber-400 px-5 py-2.5 text-xs font-black text-slate-900 shadow-md shadow-amber-900/20 disabled:opacity-50 transition"
              >
                <CheckCircle2 size={15} />
                {guardandoCargo ? "Guardando..." : cargoCobrarInmediato ? "Guardar y Cobrar Ahora" : "Guardar como Pendiente"}
              </button>
            </div>
          </div>
        </div>
      )}

      <Toast toast={toast} />
    </section>
  );
}
