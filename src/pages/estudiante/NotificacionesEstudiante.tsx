import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Bell, BookOpenCheck, CreditCard, RefreshCw } from "lucide-react";
import { fetchEstudianteDashboard, type EstudianteDashboardData } from "../../api/client";
import { PageHeader } from "../../components/PageHeader";

type AvisoEstudiante = EstudianteDashboardData["notificaciones"][number];

export function NotificacionesEstudiantePage() {
  const [avisos, setAvisos] = useState<AvisoEstudiante[]>([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState("");

  const cargarAvisos = useCallback(async (mostrarCarga = true) => {
    if (mostrarCarga) setCargando(true);
    setError("");
    try {
      const dashboard = await fetchEstudianteDashboard();
      setAvisos(dashboard.notificaciones ?? []);
    } catch {
      setError("No se pudieron cargar tus notificaciones. Intenta actualizar la página.");
    } finally {
      setCargando(false);
    }
  }, []);

  useEffect(() => {
    void cargarAvisos();
    const timer = window.setInterval(() => void cargarAvisos(false), 60_000);
    return () => window.clearInterval(timer);
  }, [cargarAvisos]);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Avisos personales"
        title="Notificaciones"
        description="Revisa las calificaciones publicadas y los próximos vencimientos de tus cuotas."
        action={(
          <button
            type="button"
            onClick={() => void cargarAvisos()}
            disabled={cargando}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-600 hover:bg-slate-50 disabled:opacity-50"
          >
            <RefreshCw size={14} className={cargando ? "animate-spin" : ""} />
            Actualizar
          </button>
        )}
      />

      {error ? (
        <div className="rounded-2xl border border-red-200 bg-red-50 p-4 text-sm font-semibold text-red-700">{error}</div>
      ) : cargando ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-400">Cargando notificaciones...</div>
      ) : avisos.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white px-6 py-12 text-center shadow-sm">
          <Bell size={28} className="mx-auto text-slate-300" />
          <h2 className="mt-3 text-sm font-black text-slate-700">No tienes notificaciones pendientes</h2>
          <p className="mt-1 text-xs text-slate-400">Aquí aparecerán las nuevas notas y los avisos de cuotas.</p>
        </div>
      ) : (
        <div className="space-y-3">
          <p className="text-xs font-bold uppercase tracking-wide text-slate-400">{avisos.length} aviso{avisos.length === 1 ? "" : "s"}</p>
          {avisos.map((aviso) => {
            const esCuota = aviso.tipo === "CUOTA";
            const Icono = esCuota ? CreditCard : BookOpenCheck;
            return (
              <article key={aviso.id} className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:flex-row sm:items-center">
                <div
                  className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl"
                  style={{ backgroundColor: `${aviso.color || "#dc661f"}18`, color: aviso.color || "#dc661f" }}
                >
                  <Icono size={20} />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-sm font-black text-slate-800">{aviso.titulo}</h2>
                    <span className={`rounded-full px-2 py-0.5 text-[10px] font-black uppercase ${esCuota ? "bg-amber-50 text-amber-700" : "bg-blue-50 text-blue-700"}`}>
                      {esCuota ? "Cuota" : "Calificación"}
                    </span>
                  </div>
                  <p className="mt-1 text-sm text-slate-600">{aviso.descripcion}</p>
                  <p className="mt-1 text-[11px] font-semibold text-slate-400">{aviso.fecha}</p>
                </div>
                {aviso.destino && (
                  <Link to={aviso.destino} className="shrink-0 rounded-lg px-3 py-2 text-xs font-black text-[#dc661f] hover:bg-orange-50">
                    {esCuota ? "Ver estado de cuenta" : "Ver calificaciones"}
                  </Link>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
