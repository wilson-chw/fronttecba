import { useEffect, useState } from "react";
import { CreditCard, FileText, History, RefreshCw } from "lucide-react";
import { api } from "../../api/client";
import { PageHeader } from "../../components/PageHeader";

export function MiEstadoCuenta() {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  const cargar = async () => {
    setLoading(true);
    try {
      const res = await api.get("/estudiantes/estado-cuenta");
      setData(res.data);
    } catch {
      setData(null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void cargar();
  }, []);

  const fmt = (n: any) =>
    Number(n || 0).toLocaleString("es-BO", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

  const cuotas: any[] = data?.cronograma_cuotas || [];
  const historial: any[] = data?.historial_pagos || [];

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Portal Estudiante"
        title="Estado de Cuenta"
        description="Consulta tu plan de pagos vigente, tus comprobantes e historial de gestiones anteriores."
        action={
          <button
            type="button"
            onClick={() => void cargar()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Actualizar
          </button>
        }
      />

      {loading ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-400">
          Cargando estado de cuenta...
        </div>
      ) : !data?.tiene_plan ? (
        <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-8 text-center">
          <CreditCard className="mx-auto h-10 w-10 text-amber-600" />
          <h3 className="mt-3 text-base font-bold text-slate-800">
            Sin plan de pagos generado
          </h3>
          <p className="mt-1 text-xs text-slate-600">
            Aún no tienes un plan de pagos activo para la gestión actual. Acércate a Caja para generarlo.
          </p>
        </div>
      ) : (
        <div className="space-y-5">
          {/* Resumen compacto */}
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
              <p className="text-[11px] font-bold uppercase text-slate-400">Debe Pagar (Total Plan)</p>
              <p className="mt-1 text-2xl font-black text-slate-800">
                Bs {fmt(data?.resumen_plan?.total_plan)}
              </p>
            </div>
            <div className="rounded-2xl border border-emerald-200 bg-emerald-50/60 p-4 shadow-sm">
              <p className="text-[11px] font-bold uppercase text-emerald-700">Pagado</p>
              <p className="mt-1 text-2xl font-black text-emerald-700">
                Bs {fmt(data?.resumen_plan?.total_pagado)}
              </p>
            </div>
            <div className="rounded-2xl border border-orange-200 bg-orange-50/60 p-4 shadow-sm">
              <p className="text-[11px] font-bold uppercase text-orange-700">Pendiente</p>
              <p className="mt-1 text-2xl font-black text-orange-700">
                Bs {fmt(data?.resumen_plan?.saldo_pendiente ?? data?.resumen_plan?.saldo)}
              </p>
            </div>
          </div>

          {/* Tabla de cuotas del plan */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-3">
            <div className="flex items-center gap-2">
              <FileText className="h-4 w-4 text-teal-600" />
              <h3 className="text-sm font-bold text-slate-800">Detalle de Cuotas y Pagos</h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 bg-slate-50 text-[10px] font-bold uppercase text-slate-500">
                  <tr>
                    <th className="px-3 py-2.5">Concepto / Cuota</th>
                    <th className="px-3 py-2.5 text-right">Debe Pagar</th>
                    <th className="px-3 py-2.5 text-right">Pagado</th>
                    <th className="px-3 py-2.5 text-right">Pendiente</th>
                    <th className="px-3 py-2.5 text-center">Fecha Pago / Venc.</th>
                    <th className="px-3 py-2.5 text-center">Comprobante</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {cuotas.map((c, idx) => {
                    const monto = Number(c.monto_programado ?? c.monto ?? c.monto_cuota ?? 0);
                    const pagado = Number(c.monto_pagado ?? 0);
                    const pendiente = Number(c.saldo_pendiente ?? c.saldo ?? Math.max(0, monto - pagado));
                    return (
                      <tr key={c.id || idx} className="hover:bg-slate-50/70">
                        <td className="px-3 py-2.5 font-semibold text-slate-800">
                          {c.concepto || c.nombre || `Cuota ${idx + 1}`}
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono font-bold text-slate-700">
                          Bs {fmt(monto)}
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono font-bold text-emerald-700">
                          Bs {fmt(pagado)}
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono font-bold text-orange-700">
                          Bs {fmt(pendiente)}
                        </td>
                        <td className="px-3 py-2.5 text-center text-slate-600">
                          {c.fecha_pago || c.fecha_vencimiento || "—"}
                        </td>
                        <td className="px-3 py-2.5 text-center font-mono text-[11px] text-teal-700">
                          {c.numero_recibo || "—"}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Historial de pagos (incluye gestiones anteriores) */}
      {historial.length > 0 && (
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-3">
          <div className="flex items-center gap-2">
            <History className="h-4 w-4 text-slate-600" />
            <h3 className="text-sm font-bold text-slate-800">
              Historial de Pagos y Gestiones Anteriores
            </h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 text-[10px] font-bold uppercase text-slate-500">
                <tr>
                  <th className="px-3 py-2.5">Gestión / Semestre</th>
                  <th className="px-3 py-2.5">Carrera</th>
                  <th className="px-3 py-2.5 text-center">Turno</th>
                  <th className="px-3 py-2.5 text-right">Monto</th>
                  <th className="px-3 py-2.5 text-center">Fecha</th>
                  <th className="px-3 py-2.5 text-center">Comprobante</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {historial.map((h, idx) => (
                  <tr key={h.id || idx} className="hover:bg-slate-50/70">
                    <td className="px-3 py-2.5 font-semibold text-slate-800">
                      {h.periodo_nombre || h.gestion || data?.resumen_plan?.periodo_nombre || data?.estudiante?.periodo_nombre || data?.gestion_activa?.periodo_nombre || data?.gestion_activa?.nombre || "—"}
                    </td>
                    <td className="px-3 py-2.5 text-slate-600">
                      {h.carrera_nombre || data?.estudiante?.carrera_nombre || data?.estudiante?.carrera || "—"}
                    </td>
                    <td className="px-3 py-2.5 text-center text-slate-600">
                      {h.turno_nombre || data?.resumen_plan?.turno_nombre || data?.estudiante?.turno_nombre || data?.estudiante?.turno || "—"}
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono font-bold text-emerald-700">
                      Bs {fmt(h.monto)}
                    </td>
                    <td className="px-3 py-2.5 text-center text-slate-600">{h.fecha_pago || "—"}</td>
                    <td className="px-3 py-2.5 text-center font-mono text-[11px] text-teal-700">
                      {h.numero_recibo || "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
