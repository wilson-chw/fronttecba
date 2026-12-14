import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { AlertCircle, Receipt, Search, Trash2, WalletCards } from "lucide-react";

import { PageHeader } from "../../components/PageHeader";
import { TurnoCajaBanner } from "../../components/cajera/TurnoCajaBanner";
import { PaginationControls } from "../../components/PaginationControls";
import { useTurnoCajaCajero } from "../../hooks/useTurnoCajaCajero";
import { useRealtimeRefresh } from "../../realtime/useRealtimeRefresh";
import {
  eliminarPlanPago,
  fetchPlanesPagoRegistrados,
  type PlanPagoResumen,
} from "../../api/client";

function fmt(value: number) {
  return value.toLocaleString("es-BO", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function estadoColor(estado: string) {
  if (estado === "PAGADO") return "bg-emerald-50 text-emerald-700 border-emerald-200";
  if (estado === "PARCIAL") return "bg-amber-50 text-amber-700 border-amber-200";
  if (estado === "CUBIERTO_BECA") return "bg-sky-50 text-sky-700 border-sky-200";
  return "bg-slate-100 text-slate-600 border-slate-200";
}

export function PagosPlanCajeraPage() {
  const navigate = useNavigate();
  const [search, setSearch] = useState("");
  const [planes, setPlanes] = useState<PlanPagoResumen[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // Paginación
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(15);

  // Eliminar plan
  const [planAEliminar, setPlanAEliminar] = useState<PlanPagoResumen | null>(null);
  const [eliminando, setEliminando] = useState(false);
  const [mensajeElim, setMensajeElim] = useState("");

  const { esCajasOperativo, sinJornada, cargarEstadoTurno } = useTurnoCajaCajero();

  const cargar = async (term = search) => {
    setLoading(true);
    setError("");
    try {
      setPlanes(await fetchPlanesPagoRegistrados(term.trim() || undefined));
    } catch {
      setError("No se pudieron cargar los planes de pago.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    setPage(1);
    const timer = setTimeout(() => void cargar(search), 280);
    return () => clearTimeout(timer);
  }, [search]);

  useRealtimeRefresh({
    modules: ["cajera", "estudiantes", "matriculaciones", "turnos_caja"],
    onRefresh: () => {
      void cargar();
      void cargarEstadoTurno();
    },
  });

  const planesAgrupados = useMemo(() => {
    const mapa = new Map<
      number,
      PlanPagoResumen & { detalles: Array<{ id: number; carrera: string; periodo: string }> }
    >();
    for (const p of planes) {
      const existing = mapa.get(p.estudiante_id);
      const det = {
        id: p.id,
        carrera: p.carrera_nombre || "Sin carrera",
        periodo: p.periodo_nombre || "Sin período",
      };
      if (!existing) {
        mapa.set(p.estudiante_id, {
          ...p,
          detalles: [det],
        });
      } else {
        existing.detalles.push(det);
        existing.total_plan = Number(existing.total_plan || 0) + Number(p.total_plan || 0);
        existing.total_pagado = Number(existing.total_pagado || 0) + Number(p.total_pagado || 0);
        existing.total_beca = Number(existing.total_beca || 0) + Number(p.total_beca || 0);
        existing.total_descuento = Number(existing.total_descuento || 0) + Number(p.total_descuento || 0);
        existing.saldo = Number(existing.saldo || 0) + Number(p.saldo || 0);
        existing.items_pendientes = Number(existing.items_pendientes || 0) + Number(p.items_pendientes || 0);
        if (existing.estado === "PAGADO" && p.estado !== "PAGADO") {
          existing.estado = p.estado;
        }
      }
    }
    return Array.from(mapa.values());
  }, [planes]);

  const totalPages = Math.max(1, Math.ceil(planesAgrupados.length / pageSize));
  const paginatedPlanes = useMemo(() => {
    const start = (page - 1) * pageSize;
    return planesAgrupados.slice(start, start + pageSize);
  }, [planesAgrupados, page, pageSize]);

  const confirmarEliminar = async () => {
    if (!planAEliminar) return;
    setEliminando(true);
    setMensajeElim("");
    try {
      const res = await eliminarPlanPago(planAEliminar.id);
      setMensajeElim(res.mensaje);
      setPlanAEliminar(null);
      await cargar();
    } catch {
      setMensajeElim("Error al eliminar el plan de pagos.");
    } finally {
      setEliminando(false);
    }
  };

  return (
    <section className="space-y-4 pb-8">
      <PageHeader
        eyebrow="Caja"
        title="Búsqueda de plan"
        description="Buscá estudiantes con plan registrado y abrí el detalle para cobrar cuotas, conceptos o ver su historial."
      />

      {esCajasOperativo && (
        <TurnoCajaBanner onShiftChanged={() => void cargarEstadoTurno()} />
      )}

      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="relative">
          <Search className="absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-400" />
          <input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Buscar por nombre, CI o código..."
            className="w-full rounded-xl border border-slate-200 bg-slate-50/70 py-3 pl-12 pr-4 text-sm font-medium text-slate-800 placeholder-slate-400 outline-none focus:border-emerald-500 focus:bg-white focus:ring-2 focus:ring-emerald-500/20"
          />
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700">
          {error}
        </div>
      )}

      {mensajeElim && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-700">
          ✓ {mensajeElim}
        </div>
      )}

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="hidden grid-cols-12 gap-2 border-b border-slate-200 bg-slate-50 px-5 py-3 text-[11px] font-bold uppercase tracking-wider text-slate-500 md:grid">
          <div className="col-span-4">Estudiante ({planesAgrupados.length} registrados)</div>
          <div className="col-span-3">Carrera / Período</div>
          <div className="col-span-2 text-right">Total / Saldo</div>
          <div className="col-span-2 text-center">Estado</div>
          <div className="col-span-1 text-center">Acciones</div>
        </div>

        {loading ? (
          <div className="p-10 text-center text-sm text-slate-400">Cargando planes...</div>
        ) : planes.length === 0 ? (
          <div className="flex flex-col items-center justify-center p-10 text-center">
            <WalletCards className="mb-2 h-9 w-9 text-slate-300" />
            <p className="text-sm font-semibold text-slate-600">No hay planes de pago registrados</p>
            <p className="mt-1 text-xs text-slate-400">
              Generá el plan desde Caja → Plan de Pagos para que aparezca aquí.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {paginatedPlanes.map((item) => (
              <div
                key={item.id}
                className="grid w-full grid-cols-1 items-center gap-2 px-5 py-3 md:grid-cols-12 hover:bg-slate-50/70 transition-colors"
              >
                {/* Estudiante - clickeable */}
                <button
                  type="button"
                  onClick={() => navigate(`/cajera/pagos-plan/${item.id}`)}
                  className="col-span-4 text-left hover:opacity-80 transition-opacity"
                >
                  <div className="flex items-center gap-2">
                    <p className="text-sm font-bold text-slate-800">{item.nombre_completo}</p>
                    {item.estudiante_activo === false || ["ABANDONO", "RETIRADO", "INACTIVO", "SUSPENDIDO"].includes((item.estado_estudiante_codigo ?? "").toUpperCase()) ? (
                      <span className="rounded-md bg-red-100 text-red-700 border border-red-200 px-1.5 py-0.2 text-[9px] font-bold">
                        Baja ({item.estado_estudiante_nombre ?? "Abandono"})
                      </span>
                    ) : (item.estado_estudiante_codigo ?? "").toUpperCase() === "CONGELADO" ? (
                      <span className="rounded-md bg-amber-100 text-amber-700 border border-amber-200 px-1.5 py-0.2 text-[9px] font-bold">
                        Congelado
                      </span>
                    ) : null}
                  </div>
                  <p className="text-[11px] text-slate-500">
                    CI: {item.cedula_identidad || "S/CI"} ·{" "}
                    {item.detalles.length > 1
                      ? `${item.detalles.length} planes (${item.detalles.map((d) => `#${d.id}`).join(", ")})`
                      : `Plan #${item.id}`}
                  </p>
                  <p className="text-[10px] text-slate-400">{item.items_pendientes} concepto(s) pendiente(s)</p>
                </button>

                <button
                  type="button"
                  onClick={() => navigate(`/cajera/pagos-plan/${item.id}`)}
                  className="col-span-3 text-left text-xs text-slate-600 hover:opacity-80 transition-opacity space-y-1"
                >
                  {item.detalles.map((d) => (
                    <div key={d.id}>
                      <p className="font-semibold text-slate-700">{d.carrera}</p>
                      <p className="text-[10px] text-slate-400">{d.periodo}</p>
                    </div>
                  ))}
                </button>

                <button
                  type="button"
                  onClick={() => navigate(`/cajera/pagos-plan/${item.id}`)}
                  className="col-span-2 text-right hover:opacity-80 transition-opacity"
                >
                  <p className="text-[9px] font-bold uppercase tracking-wide text-slate-400">Total original</p>
                  <p className="text-sm font-black text-slate-800">Bs {fmt(item.total_plan)}</p>
                  {(item.total_beca ?? 0) > 0 && (
                    <p className="text-[10px] font-semibold text-violet-700">Beca − Bs {fmt(item.total_beca ?? 0)}</p>
                  )}
                  {(item.total_descuento ?? 0) > 0 && (
                    <p className="text-[10px] font-semibold text-fuchsia-700">Descuento − Bs {fmt(item.total_descuento ?? 0)}</p>
                  )}
                  <p className="text-[10px] font-semibold text-orange-700">Saldo Bs {fmt(item.saldo)}</p>
                </button>

                <div className="col-span-2 text-center">
                  <span className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${estadoColor(item.estado)}`}>
                    {item.estado === "CUBIERTO_BECA" ? "Cubierto por beca" : item.estado}
                  </span>
                </div>

                {/* Acciones */}
                <div className="col-span-1 flex items-center justify-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => navigate(`/cajera/pagos-plan/${item.id}`)}
                    title="Abrir plan"
                    className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1.5 text-[10.5px] font-bold text-white hover:bg-emerald-700 transition-colors"
                  >
                    <Receipt size={11} />
                    Abrir
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (sinJornada) return;
                      setPlanAEliminar(item);
                      setMensajeElim("");
                    }}
                    disabled={sinJornada}
                    title={sinJornada ? "Inicia tu jornada de caja para eliminar planes" : "Eliminar plan"}
                    className="inline-flex items-center justify-center rounded-lg border border-red-200 bg-red-50 p-1.5 text-red-600 hover:bg-red-100 disabled:cursor-not-allowed disabled:opacity-40 transition-colors"
                  >
                    <Trash2 size={12} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Paginación y Selector de Límite */}
      {!loading && planes.length > 0 && (
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 px-1 pt-1">
          <div className="flex items-center gap-2 text-xs text-slate-500">
            <span>Mostrar</span>
            <select
              value={pageSize}
              onChange={(e) => {
                setPageSize(Number(e.target.value));
                setPage(1);
              }}
              className="rounded-xl border border-slate-300 bg-white px-2.5 py-1 text-xs font-bold text-slate-700 outline-none focus:border-emerald-500 shadow-sm"
            >
              <option value={10}>10</option>
              <option value={15}>15</option>
              <option value={25}>25</option>
              <option value={50}>50</option>
            </select>
            <span>planes por página</span>
          </div>

          <PaginationControls
            page={page}
            totalPages={totalPages}
            total={planes.length}
            onPrev={() => setPage((p) => Math.max(1, p - 1))}
            onNext={() => setPage((p) => Math.min(totalPages, p + 1))}
          />
        </div>
      )}

      {/* Modal confirmación eliminar plan */}
      {planAEliminar && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm">
          <div className="w-full max-w-sm rounded-2xl border border-red-200 bg-white p-6 shadow-2xl">
            <div className="flex items-start gap-3 mb-4">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-red-100">
                <AlertCircle className="h-5 w-5 text-red-600" />
              </div>
              <div>
                <h3 className="text-sm font-black text-slate-900">Eliminar plan de pagos</h3>
                <p className="mt-1 text-xs text-slate-600">
                  Se eliminará el <strong>Plan #{planAEliminar.id}</strong> de{" "}
                  <strong>{planAEliminar.nombre_completo}</strong> junto con todos sus pagos registrados.
                </p>
                <p className="mt-2 rounded-lg bg-amber-50 px-2 py-1 text-[11px] font-medium text-amber-700 border border-amber-200">
                  ⚠ Esta acción no se puede deshacer.
                </p>
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setPlanAEliminar(null)}
                disabled={eliminando}
                className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={() => void confirmarEliminar()}
                disabled={eliminando}
                className="rounded-xl bg-red-600 px-4 py-2 text-xs font-bold text-white hover:bg-red-700 disabled:opacity-50"
              >
                {eliminando ? "Eliminando..." : "Sí, eliminar"}
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
