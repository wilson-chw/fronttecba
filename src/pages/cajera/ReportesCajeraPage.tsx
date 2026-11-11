import { FileBarChart, Download, Calendar, Receipt } from "lucide-react";
import { PageHeader } from "../../components/PageHeader";

export function ReportesCajeraPage() {
  return (
    <section>
      <PageHeader
        eyebrow="Cobranzas y Auditoría"
        title="Reportes de Cobranza y Caja"
        description="Generación de arqueos diarios, balance de ingresos por carrera y lista de morosos."
      />

      <div
        className="mt-6 flex flex-col items-center justify-center rounded-2xl bg-white p-12 text-center"
        style={{ boxShadow: "0 2px 12px rgba(0,0,0,0.06)", border: "1px solid #f1f5f9", minHeight: 380 }}
      >
        <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-blue-50 text-blue-600">
          <FileBarChart className="h-8 w-8" />
        </div>
        <h3 className="mt-5 text-lg font-bold text-slate-800">Centro de Reportes Financieros</h3>
        <p className="mt-2 max-w-md text-sm text-slate-500">
          Esta vista consolidará los informes de cierre de caja por turno, exportación de comprobantes a PDF/Excel y reportes de saldos pendientes por periodo.
        </p>

        <div className="mt-6 grid max-w-lg grid-cols-2 gap-3 text-left">
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5">
            <div className="flex items-center gap-2 text-slate-700">
              <Receipt className="h-4 w-4 text-blue-600" />
              <span className="text-xs font-bold uppercase tracking-wider">Arqueo Diario</span>
            </div>
            <p className="mt-1 text-xs text-slate-500">Total recaudado en el día por efectivo y pagos QR/transferencia.</p>
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5">
            <div className="flex items-center gap-2 text-slate-700">
              <Calendar className="h-4 w-4 text-blue-600" />
              <span className="text-xs font-bold uppercase tracking-wider">Cuentas por Cobrar</span>
            </div>
            <p className="mt-1 text-xs text-slate-500">Seguimiento de cuotas vencidas y porcentaje de morosidad por carrera.</p>
          </div>
        </div>
      </div>
    </section>
  );
}
