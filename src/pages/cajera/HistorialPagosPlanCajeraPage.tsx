import { useEffect, useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import {
  ArrowLeft,
  CheckCircle2,
  Clock,
  Download,
  FileBarChart,
  History,
  Receipt,
  Search,
  Wallet,
} from "lucide-react";

import { Toast } from "../../components/Toast";
import { useToast } from "../../hooks/useToast";
import { formatFecha } from "../../utils/format";
import {
  descargarComprobantePago,
  descargarHistorialPagosPlan,
  fetchPagosPlan,
  fetchPlanPago,
  resolveUploadUrl,
  type PagoPlanHistorial,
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

type GrupoPago = {
  grupo: string;
  fecha: string;
  hora: string;
  metodo: string;
  registrado_por: string;
  pagos: PagoPlanHistorial[];
  total: number;
  descuentoTotal: number;
};

function agruparPagos(pagos: PagoPlanHistorial[]): GrupoPago[] {
  const mapa = new Map<string, GrupoPago>();
  for (const pago of pagos) {
    const clave = pago.grupo_comprobante || pago.numero_recibo;
    const existente = mapa.get(clave);
    if (existente) {
      existente.pagos.push(pago);
      existente.total += Number(pago.monto);
      existente.descuentoTotal += Number(pago.descuento_aplicado || 0);
      continue;
    }
    mapa.set(clave, {
      grupo: clave,
      fecha: pago.fecha_pago,
      hora: pago.creado_en
        ? new Date(pago.creado_en).toLocaleTimeString("es-BO", { hour: "2-digit", minute: "2-digit" })
        : "",
      metodo: pago.metodo_pago,
      registrado_por: pago.registrado_por_nombre || "—",
      pagos: [pago],
      total: Number(pago.monto),
      descuentoTotal: Number(pago.descuento_aplicado || 0),
    });
  }
  for (const grupo of mapa.values()) {
    grupo.pagos.sort((a, b) => a.numero_recibo.localeCompare(b.numero_recibo));
  }
  return Array.from(mapa.values());
}

export function HistorialPagosPlanCajeraPage() {
  const { planId } = useParams<{ planId: string }>();
  const navigate = useNavigate();
  const [plan, setPlan] = useState<PlanPagoGuardado | null>(null);
  const [pagos, setPagos] = useState<PagoPlanHistorial[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [busqueda, setBusqueda] = useState("");
  const [metodoFiltro, setMetodoFiltro] = useState("TODOS");
  const [descargandoGrupo, setDescargandoGrupo] = useState<string | null>(null);
  const [exportando, setExportando] = useState(false);
  const { toast, showToast } = useToast();

  const cargar = async () => {
    if (!planId) return;
    setLoading(true);
    setError("");
    try {
      const id = Number(planId);
      const [detalle, historial] = await Promise.all([fetchPlanPago(id), fetchPagosPlan(id)]);
      setPlan(detalle);
      setPagos(historial);
    } catch {
      setError("No se pudo cargar el historial de pagos.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void cargar();
  }, [planId]);

  const grupos = useMemo(() => agruparPagos(pagos), [pagos]);

  const metodos = useMemo(
    () => Array.from(new Set(pagos.map((p) => p.metodo_pago).filter(Boolean))).sort(),
    [pagos],
  );

  const gruposFiltrados = useMemo(() => {
    const termino = busqueda.trim().toLowerCase();
    return grupos.filter((grupo) => {
      if (metodoFiltro !== "TODOS" && grupo.metodo !== metodoFiltro) return false;
      if (!termino) return true;
      return (
        grupo.grupo.toLowerCase().includes(termino)
        || grupo.registrado_por.toLowerCase().includes(termino)
        || grupo.pagos.some(
          (p) =>
            p.descripcion.toLowerCase().includes(termino)
            || p.concepto.toLowerCase().includes(termino)
            || p.numero_recibo.toLowerCase().includes(termino),
        )
      );
    });
  }, [grupos, busqueda, metodoFiltro]);

  const totalFiltrado = useMemo(
    () => gruposFiltrados.reduce((sum, grupo) => sum + grupo.total, 0),
    [gruposFiltrados],
  );

  const totalPagado = useMemo(
    () => pagos.reduce((sum, pago) => sum + Number(pago.monto), 0),
    [pagos],
  );

  const descargarGrupo = async (grupo: GrupoPago) => {
    setDescargandoGrupo(grupo.grupo);
    try {
      const blob = await descargarComprobantePago(grupo.grupo, grupo.descuentoTotal > 0);
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = `Comprobante_${grupo.grupo}.pdf`;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(url);
    } catch {
      showToast("No se pudo descargar el comprobante.");
    } finally {
      setDescargandoGrupo(null);
    }
  };

  const exportarHistorial = async () => {
    if (!plan) return;
    setExportando(true);
    try {
      const blob = await descargarHistorialPagosPlan(plan.id);
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = `Historial_Pagos_${plan.nombre_completo ?? plan.id}.pdf`;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(url);
      showToast("Historial exportado correctamente");
    } catch {
      showToast("No se pudo exportar el historial.");
    } finally {
      setExportando(false);
    }
  };

  if (loading) {
    return <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-400">Cargando historial de pagos...</div>;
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

  return (
    <section className="space-y-4 pb-10">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => navigate(`/cajera/pagos-plan/${plan.id}`)}
            className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-500 shadow-sm hover:bg-slate-50"
          >
            <ArrowLeft size={18} />
          </button>
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.15em] text-emerald-600">Plan de pagos #{plan.id}</p>
            <h1 className="text-lg font-black text-slate-900">Historial y reportes de pago</h1>
            <p className="text-[11px] text-slate-500">
              {plan.nombre_completo} · CI {plan.cedula_identidad || "S/CI"} · {plan.carrera_nombre || "Sin carrera"}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => navigate(`/cajera/pagos-plan/${plan.id}`)}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-bold text-slate-700 shadow-sm hover:bg-slate-50"
          >
            <Wallet size={14} />
            Volver al plan
          </button>
          <button
            type="button"
            onClick={() => void exportarHistorial()}
            disabled={exportando || pagos.length === 0}
            className="inline-flex items-center gap-2 rounded-xl bg-red-600 px-4 py-2.5 text-xs font-bold text-white hover:bg-red-700 disabled:opacity-50"
          >
            <FileBarChart size={14} />
            {exportando ? "Generando PDF..." : "Exportar historial PDF"}
          </button>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <p className="text-[9.5px] font-bold uppercase tracking-wider text-slate-400">Total del plan</p>
          <p className="mt-1 text-lg font-black text-slate-800">Bs {fmt(plan.total_plan)}</p>
        </div>
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4 shadow-sm">
          <p className="text-[9.5px] font-bold uppercase tracking-wider text-emerald-600">Total pagado</p>
          <p className="mt-1 text-lg font-black text-emerald-700">Bs {fmt(totalPagado)}</p>
        </div>
        <div className="rounded-2xl border border-orange-200 bg-orange-50 p-4 shadow-sm">
          <p className="text-[9.5px] font-bold uppercase tracking-wider text-orange-600">Saldo pendiente</p>
          <p className="mt-1 text-lg font-black text-orange-700">Bs {fmt(plan.saldo)}</p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <p className="text-[9.5px] font-bold uppercase tracking-wider text-slate-400">Transacciones</p>
          <div className="mt-1 flex items-center justify-between gap-2">
            <p className="text-lg font-black text-slate-800">{grupos.length}</p>
            <span className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${badgeEstado(plan.estado)}`}>
              {plan.estado === "CUBIERTO_BECA" ? "Cubierto por beca" : plan.estado}
            </span>
          </div>
        </div>
      </div>

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-3">
          <div>
            <h2 className="flex items-center gap-2 text-sm font-black text-slate-900">
              <History size={15} /> Pagos realizados
            </h2>
            <p className="text-[11px] text-slate-500">Cada fila representa un comprobante con uno o varios conceptos pagados.</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search size={13} className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                value={busqueda}
                onChange={(event) => setBusqueda(event.target.value)}
                placeholder="Buscar concepto o comprobante..."
                className="w-56 rounded-xl border border-slate-200 py-2 pl-8 pr-3 text-xs text-slate-700 focus:border-emerald-400 focus:outline-none"
              />
            </div>
            <select
              value={metodoFiltro}
              onChange={(event) => setMetodoFiltro(event.target.value)}
              className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700"
            >
              <option value="TODOS">Todos los métodos</option>
              {metodos.map((metodo) => <option key={metodo} value={metodo}>{metodo}</option>)}
            </select>
          </div>
        </div>

        {gruposFiltrados.length === 0 ? (
          <div className="px-5 py-12 text-center">
            <Clock size={24} className="mx-auto text-slate-300" />
            <p className="mt-2 text-sm font-semibold text-slate-500">
              {pagos.length === 0
                ? "Todavía no hay pagos registrados para este plan."
                : "No hay pagos que coincidan con los filtros."}
            </p>
            {pagos.length === 0 && (
              <button
                type="button"
                onClick={() => navigate(`/cajera/pagos-plan/${plan.id}`)}
                className="mt-3 inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-700"
              >
                <Receipt size={13} />
                Registrar el primer pago
              </button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[860px] text-left">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50/70 text-[9.5px] font-black uppercase tracking-wider text-slate-500">
                  <th className="px-4 py-2.5">Fecha</th>
                  <th className="px-2 py-2.5">Conceptos pagados</th>
                  <th className="px-2 py-2.5">Método</th>
                  <th className="px-2 py-2.5">Comprobante</th>
                  <th className="px-2 py-2.5">Registró</th>
                  <th className="px-2 py-2.5 text-right">Total</th>
                  <th className="px-4 py-2.5 text-right">PDF</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {gruposFiltrados.map((grupo) => (
                  <tr key={grupo.grupo} className="align-top hover:bg-slate-50/60">
                    <td className="whitespace-nowrap px-4 py-3 text-[11px] text-slate-600">
                      <p className="font-bold text-slate-700">{formatFecha(grupo.fecha)}</p>
                      {grupo.hora && <p className="text-[10px] text-slate-400">{grupo.hora}</p>}
                    </td>
                    <td className="px-2 py-3">
                      <div className="space-y-1">
                        {grupo.pagos.map((pago) => {
                          const autorizacionUrl = resolveUploadUrl(pago.descuento_documento_url);
                          return (
                            <div key={pago.numero_recibo} className="flex items-baseline justify-between gap-4">
                              <div className="min-w-0">
                                <span className="text-[11px] font-semibold text-slate-700">
                                  {pago.descripcion}
                                  {pago.es_descuento && (
                                    <span className="ml-1.5 rounded-full border border-violet-200 bg-violet-50 px-1.5 py-0.5 text-[9px] font-black uppercase text-violet-700">
                                      Descuento
                                    </span>
                                  )}
                                </span>
                                {autorizacionUrl && (
                                  <a
                                    href={autorizacionUrl}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="mt-0.5 block text-[9.5px] font-bold text-violet-700 underline hover:text-violet-900"
                                  >
                                    Ver PDF de autorización
                                  </a>
                                )}
                              </div>
                              <span className="shrink-0 text-[10px] font-bold text-slate-500">
                                {pago.monto > 0 && `Bs ${fmt(pago.monto)}`}
                                {Number(pago.descuento_aplicado || 0) > 0 && (
                                  <span className="ml-2 text-violet-700">
                                    {pago.es_descuento ? "− Bs " : "Desc. − Bs "}
                                    {fmt(Number(pago.descuento_aplicado))}
                                  </span>
                                )}
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    </td>
                    <td className="px-2 py-3">
                      <span className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${
                        grupo.metodo === "DESCUENTO"
                          ? "border-violet-200 bg-violet-50 text-violet-700"
                          : "border-slate-200 bg-slate-50 text-slate-600"
                      }`}>
                        {grupo.metodo}
                      </span>
                    </td>
                    <td className="whitespace-nowrap px-2 py-3 font-mono text-[10px] text-slate-500">{grupo.grupo}</td>
                    <td className="whitespace-nowrap px-2 py-3 text-[11px] text-slate-600">{grupo.registrado_por}</td>
                    <td className="px-2 py-3 text-right text-xs font-black text-emerald-700">
                      {grupo.total > 0 && <span className="block">Bs {fmt(grupo.total)}</span>}
                      {grupo.descuentoTotal > 0 && (
                        <span className="block text-[10px] font-bold text-violet-700">
                          Descuento − Bs {fmt(grupo.descuentoTotal)}
                        </span>
                      )}
                      {grupo.total <= 0 && grupo.descuentoTotal <= 0 && <span className="block">Bs 0.00</span>}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => void descargarGrupo(grupo)}
                        disabled={descargandoGrupo === grupo.grupo}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[10px] font-bold text-slate-600 hover:bg-slate-50 disabled:opacity-50"
                      >
                        <Download size={11} />
                        {descargandoGrupo === grupo.grupo ? "..." : grupo.metodo === "DESCUENTO" ? "Constancia" : "Comprobante"}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="border-t-2 border-slate-200 bg-slate-50 text-xs font-black">
                  <td className="px-4 py-2.5" colSpan={5}>
                    {gruposFiltrados.length} comprobante(s) mostrado(s)
                  </td>
                  <td className="px-2 py-2.5 text-right text-emerald-700">Bs {fmt(totalFiltrado)}</td>
                  <td />
                </tr>
              </tfoot>
            </table>
          </div>
        )}
      </div>

      {pagos.length > 0 && (
        <div className="flex items-start gap-2 rounded-2xl border border-sky-200 bg-sky-50 px-4 py-3 text-[11px] leading-relaxed text-sky-800">
          <CheckCircle2 size={14} className="mt-0.5 shrink-0" />
          <p>
            El botón <b>Exportar historial PDF</b> genera un reporte consolidado con todos los pagos del estudiante.
            Cada fila permite descargar el comprobante oficial de esa transacción.
          </p>
        </div>
      )}

      <Toast toast={toast} />
    </section>
  );
}
