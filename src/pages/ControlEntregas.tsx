import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Calendar,
  Check,
  CheckCircle2,
  ChevronDown,
  Clock,
  Download,
  FileText,
  Plus,
  Search,
  Trash2,
  XCircle,
} from "lucide-react";
import { api } from "../api/client";
import { PageHeader } from "../components/PageHeader";

interface PlazoEntrega {
  id: number;
  tipo: "ASISTENCIA" | "NOTAS";
  periodo_academico_id: number | null;
  periodo_nombre: string;
  titulo: string;
  fecha_inicio: string;
  hora_inicio?: string;
  fecha_fin: string;
  hora_fin?: string;
  descripcion: string | null;
}

interface CumplimientoItem {
  asignacion_id: number;
  docente_id: number;
  docente_nombre: string;
  carrera_nombre: string;
  asignatura_nombre: string;
  periodo_nombre: string;
  fecha_entrega: string | null;
  hora_entrega?: string | null;
  total_registros: number;
  estado_entrega: "A_TIEMPO" | "RETRASADO" | "NO_SUBIO";
  fecha_inicio_plazo: string | null;
  hora_inicio_plazo?: string | null;
  fecha_fin_plazo: string | null;
  hora_fin_plazo?: string | null;
}

export function ControlEntregasPage() {
  const [tab, setTab] = useState<"plazos" | "cumplimiento">("cumplimiento");

  // Catálogos
  const [periodos, setPeriodos] = useState<
    { id: number; nombre: string; modalidad_academica_id?: number | null; modalidad_nombre?: string | null }[]
  >([]);
  const [carreras, setCarreras] = useState<
    { id: number; nombre: string; modalidad_academica_id?: number | null; modalidad_nombre?: string | null }[]
  >([]);

  // Pestaña 1: Plazos
  const [plazos, setPlazos] = useState<PlazoEntrega[]>([]);
  const [tiposPlazo, setTiposPlazo] = useState<("ASISTENCIA" | "NOTAS")[]>(["ASISTENCIA"]);
  const [periodosPlazo, setPeriodosPlazo] = useState<number[]>([]);
  const [periodosPlazoOpen, setPeriodosPlazoOpen] = useState(false);
  const [tituloPlazo, setTituloPlazo] = useState("");
  const [fechaInicio, setFechaInicio] = useState(() => new Date().toISOString().slice(0, 10));
  const [horaInicio, setHoraInicio] = useState("08:00");
  const [fechaFin, setFechaFin] = useState(() => new Date().toISOString().slice(0, 10));
  const [horaFin, setHoraFin] = useState("23:59");
  const [descripcionPlazo, setDescripcionPlazo] = useState("");
  const [guardandoPlazo, setGuardandoPlazo] = useState(false);

  // Pestaña 2: Cumplimiento
  const [filtroTipo, setFiltroTipo] = useState<"ASISTENCIA" | "NOTAS">("ASISTENCIA");
  const [filtroPeriodo, setFiltroPeriodo] = useState<string>("");
  const [filtroCarrera, setFiltroCarrera] = useState<string>("");
  const [filtroEstado, setFiltroEstado] = useState<string>("TODOS");
  const [filtroQ, setFiltroQ] = useState("");
  const [items, setItems] = useState<CumplimientoItem[]>([]);
  const [loadingCumplimiento, setLoadingCumplimiento] = useState(false);
  const [exportandoPdf, setExportandoPdf] = useState(false);

  useEffect(() => {
    api
      .get<{ items?: { id: number; nombre: string }[] } | { id: number; nombre: string }[]>("/periodos-academicos", {
        params: { page: 1, page_size: 100 },
      })
      .then((r) => {
        const list = Array.isArray(r.data) ? r.data : r.data?.items || [];
        setPeriodos(list);
      })
      .catch(() => setPeriodos([]));

    api
      .get<{ items?: { id: number; nombre: string }[] } | { id: number; nombre: string }[]>("/carreras", {
        params: { page: 1, page_size: 100 },
      })
      .then((r) => {
        const list = Array.isArray(r.data) ? r.data : r.data?.items || [];
        setCarreras(list);
      })
      .catch(() => setCarreras([]));
  }, []);

  const cargarPlazos = useCallback(async () => {
    try {
      const { data } = await api.get<PlazoEntrega[]>("/control-entregas/plazos");
      setPlazos(data || []);
    } catch {
      setPlazos([]);
    }
  }, []);

  const cargarCumplimiento = useCallback(async () => {
    setLoadingCumplimiento(true);
    try {
      const params: Record<string, string | number> = { tipo: filtroTipo };
      if (filtroPeriodo) params.periodo_academico_id = Number(filtroPeriodo);
      if (filtroCarrera) params.carrera_id = Number(filtroCarrera);
      if (filtroEstado !== "TODOS") params.estado_entrega = filtroEstado;
      if (filtroQ.trim()) params.q = filtroQ.trim();

      const { data } = await api.get<{ items: CumplimientoItem[] }>("/control-entregas/cumplimiento", {
        params,
      });
      setItems(data?.items || []);
    } catch {
      setItems([]);
    } finally {
      setLoadingCumplimiento(false);
    }
  }, [filtroTipo, filtroPeriodo, filtroCarrera, filtroEstado, filtroQ]);

  useEffect(() => {
    void cargarPlazos();
  }, [cargarPlazos]);

  useEffect(() => {
    if (tab === "cumplimiento") {
      void cargarCumplimiento();
    }
  }, [tab, cargarCumplimiento]);

  const handleCrearPlazo = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!tituloPlazo.trim() || tiposPlazo.length === 0) return;
    setGuardandoPlazo(true);
    try {
      const targetPeriodos = periodosPlazo.length > 0 ? periodosPlazo : [null];
      const requests: Promise<unknown>[] = [];
      for (const t of tiposPlazo) {
        for (const pid of targetPeriodos) {
          requests.push(
            api.post("/control-entregas/plazos", {
              tipo: t,
              periodo_academico_id: pid,
              titulo: tituloPlazo.trim(),
              fecha_inicio: fechaInicio,
              hora_inicio: horaInicio,
              fecha_fin: fechaFin,
              hora_fin: horaFin,
              descripcion: descripcionPlazo.trim() || null,
            })
          );
        }
      }
      await Promise.all(requests);
      setTituloPlazo("");
      setDescripcionPlazo("");
      setPeriodosPlazoOpen(false);
      await cargarPlazos();
    } catch {
      alert("No se pudo guardar el plazo de entrega.");
    } finally {
      setGuardandoPlazo(false);
    }
  };

  const handleEliminarPlazo = async (id: number) => {
    try {
      await api.delete(`/control-entregas/plazos/${id}`);
      await cargarPlazos();
    } catch {
      alert("No se pudo eliminar el plazo.");
    }
  };

  const handleExportarPdf = async () => {
    setExportandoPdf(true);
    try {
      const params: Record<string, string | number> = { tipo: filtroTipo };
      if (filtroPeriodo) params.periodo_academico_id = Number(filtroPeriodo);
      if (filtroCarrera) params.carrera_id = Number(filtroCarrera);
      if (filtroEstado !== "TODOS") params.estado_entrega = filtroEstado;
      if (filtroQ.trim()) params.q = filtroQ.trim();

      const res = await api.get("/control-entregas/cumplimiento/pdf", {
        params,
        responseType: "blob",
      });
      const blob = new Blob([res.data as BlobPart], { type: "application/pdf" });
      const href = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = href;
      a.download = `control_entregas_${filtroTipo.toLowerCase()}.pdf`;
      a.click();
      URL.revokeObjectURL(href);
    } catch {
      alert("No se pudo generar el PDF.");
    } finally {
      setExportandoPdf(false);
    }
  };

  const carrerasFiltradas = useMemo(() => {
    if (!filtroPeriodo) return carreras;
    const pSel = periodos.find((p) => p.id === Number(filtroPeriodo));
    if (!pSel) return carreras;
    const modId = pSel.modalidad_academica_id;
    const modNom = (pSel.modalidad_nombre || "").toLowerCase().trim();
    if (modId == null && !modNom) return carreras;
    return carreras.filter((c) => {
      if (modId != null && c.modalidad_academica_id != null) {
        return Number(c.modalidad_academica_id) === Number(modId);
      }
      if (modNom && c.modalidad_nombre) {
        return c.modalidad_nombre.toLowerCase().trim() === modNom;
      }
      return false;
    });
  }, [carreras, periodos, filtroPeriodo]);

  const countATiempo = items.filter((i) => i.estado_entrega === "A_TIEMPO").length;
  const countRetrasado = items.filter((i) => i.estado_entrega === "RETRASADO").length;
  const countNoSubio = items.filter((i) => i.estado_entrega === "NO_SUBIO").length;

  return (
    <section className="space-y-6">
      <PageHeader
        eyebrow="Control Académico"
        title="Control de Entrega de Asistencia y Notas"
        description="Configura las fechas límite para docentes y supervisa quiénes subieron a tiempo, con retraso o no subieron."
      />

      {/* Pestañas */}
      <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 pb-3">
        <button
          type="button"
          onClick={() => setTab("cumplimiento")}
          className={`rounded-xl px-4 py-2 text-xs font-black uppercase tracking-wider transition-all cursor-pointer ${
            tab === "cumplimiento"
              ? "bg-slate-900 text-white shadow-xs"
              : "bg-white text-slate-600 border border-slate-200 hover:bg-slate-50"
          }`}
        >
          Cumplimiento de Docentes
        </button>
        <button
          type="button"
          onClick={() => setTab("plazos")}
          className={`rounded-xl px-4 py-2 text-xs font-black uppercase tracking-wider transition-all cursor-pointer ${
            tab === "plazos"
              ? "bg-orange-600 text-white shadow-xs"
              : "bg-white text-slate-600 border border-slate-200 hover:bg-slate-50"
          }`}
        >
          Anunciar Fechas Límite
        </button>
      </div>

      {tab === "plazos" && (
        <div className="grid gap-6 xl:grid-cols-12">
          <form
            onSubmit={handleCrearPlazo}
            className="rounded-2xl border border-slate-200 bg-white p-6 shadow-2xs space-y-4 xl:col-span-5"
          >
            <h3 className="text-sm font-black uppercase tracking-wider text-slate-800">
              Nuevo Anuncio / Plazo de Entrega
            </h3>

            <div className="space-y-3">
              <div>
                <label className="block text-[11px] font-bold uppercase text-slate-500 mb-1.5">
                  Tipo de Entrega (1 o más)
                </label>
                <div className="grid grid-cols-2 gap-2">
                  {(
                    [
                      { id: "ASISTENCIA", label: "Asistencia" },
                      { id: "NOTAS", label: "Notas / Calificaciones" },
                    ] as const
                  ).map((t) => {
                    const checked = tiposPlazo.includes(t.id);
                    return (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() =>
                          setTiposPlazo((prev) =>
                            prev.includes(t.id)
                              ? prev.length > 1
                                ? prev.filter((x) => x !== t.id)
                                : prev
                              : [...prev, t.id]
                          )
                        }
                        className={`flex items-center justify-between rounded-xl border px-3 py-2 text-xs font-bold transition-colors cursor-pointer ${
                          checked
                            ? "border-orange-500 bg-orange-50 text-orange-800"
                            : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                        }`}
                      >
                        <span>{t.label}</span>
                        <span
                          className={`flex h-4 w-4 items-center justify-center rounded border ${
                            checked
                              ? "border-orange-600 bg-orange-600 text-white"
                              : "border-slate-300 bg-white"
                          }`}
                        >
                          {checked && <Check className="h-3 w-3" />}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="relative">
                <label className="block text-[11px] font-bold uppercase text-slate-500 mb-1">
                  Período Académico (1 o más)
                </label>
                <button
                  type="button"
                  onClick={() => setPeriodosPlazoOpen((o) => !o)}
                  className="flex w-full items-center justify-between rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  <span className="truncate">
                    {periodosPlazo.length === 0
                      ? "Todos los períodos"
                      : periodosPlazo.length === 1
                        ? periodos.find((p) => p.id === periodosPlazo[0])?.nombre || "1 período"
                        : `${periodosPlazo.length} períodos seleccionados`}
                  </span>
                  <ChevronDown className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                </button>
                {periodosPlazoOpen && (
                  <div className="absolute left-0 z-30 mt-2 w-full rounded-2xl border border-slate-200 bg-white p-3 shadow-xl">
                    <div className="mb-2 flex items-center justify-between border-b border-slate-100 pb-2">
                      <span className="text-[11px] font-black uppercase tracking-wider text-slate-500">
                        Períodos ({periodos.length})
                      </span>
                      <div className="flex items-center gap-2 text-[11px] font-bold">
                        <button
                          type="button"
                          onClick={() => setPeriodosPlazo(periodos.map((p) => p.id))}
                          className="text-orange-600 hover:underline cursor-pointer"
                        >
                          Todos
                        </button>
                        <span className="text-slate-300">|</span>
                        <button
                          type="button"
                          onClick={() => setPeriodosPlazo([])}
                          className="text-slate-500 hover:underline cursor-pointer"
                        >
                          Limpiar
                        </button>
                      </div>
                    </div>
                    <div className="max-h-48 space-y-1 overflow-y-auto">
                      {periodos.map((p) => {
                        const checked = periodosPlazo.includes(p.id);
                        return (
                          <button
                            key={p.id}
                            type="button"
                            onClick={() =>
                              setPeriodosPlazo((prev) =>
                                prev.includes(p.id)
                                  ? prev.filter((x) => x !== p.id)
                                  : [...prev, p.id]
                              )
                            }
                            className={`flex w-full items-center justify-between rounded-xl px-2.5 py-1.5 text-left text-xs font-bold cursor-pointer ${
                              checked
                                ? "bg-orange-50 text-orange-800"
                                : "text-slate-600 hover:bg-slate-50"
                            }`}
                          >
                            <span className="truncate">{p.nombre}</span>
                            <span
                              className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border ${
                                checked
                                  ? "border-orange-600 bg-orange-600 text-white"
                                  : "border-slate-300 bg-white"
                              }`}
                            >
                              {checked && <Check className="h-3 w-3" />}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-bold uppercase text-slate-500 mb-1">
                Título del Anuncio
              </label>
              <input
                type="text"
                required
                value={tituloPlazo}
                onChange={(e) => setTituloPlazo(e.target.value)}
                placeholder="Ej: Entrega de Notas 1er Parcial"
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs font-medium text-slate-700"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-bold uppercase text-slate-500 mb-1">
                  Fecha de Inicio
                </label>
                <input
                  type="date"
                  required
                  value={fechaInicio}
                  onChange={(e) => setFechaInicio(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs font-medium text-slate-700"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold uppercase text-slate-500 mb-1">
                  Hora de Inicio
                </label>
                <input
                  type="time"
                  required
                  value={horaInicio}
                  onChange={(e) => setHoraInicio(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs font-medium text-slate-700"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-bold uppercase text-slate-500 mb-1">
                  Fecha Final (Límite)
                </label>
                <input
                  type="date"
                  required
                  value={fechaFin}
                  min={fechaInicio}
                  onChange={(e) => setFechaFin(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs font-medium text-slate-700"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold uppercase text-slate-500 mb-1">
                  Hora Final (Límite)
                </label>
                <input
                  type="time"
                  required
                  value={horaFin}
                  onChange={(e) => setHoraFin(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs font-medium text-slate-700"
                />
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-bold uppercase text-slate-500 mb-1">
                Descripción / Comunicado (Opcional)
              </label>
              <textarea
                rows={3}
                value={descripcionPlazo}
                onChange={(e) => setDescripcionPlazo(e.target.value)}
                placeholder="Instrucciones para los docentes..."
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs font-medium text-slate-700"
              />
            </div>

            <button
              type="submit"
              disabled={guardandoPlazo}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-orange-600 px-4 py-2.5 text-xs font-black uppercase tracking-wider text-white hover:bg-orange-700 disabled:opacity-60 cursor-pointer"
            >
              <Plus className="h-4 w-4" />
              <span>{guardandoPlazo ? "Guardando..." : "Publicar Plazo"}</span>
            </button>
          </form>

          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-2xs xl:col-span-7">
            <h3 className="mb-4 text-sm font-black uppercase tracking-wider text-slate-800">
              Plazos Anunciados ({plazos.length})
            </h3>
            {plazos.length === 0 ? (
              <p className="py-12 text-center text-xs text-slate-400">
                No hay plazos registrados todavía.
              </p>
            ) : (
              <div className="space-y-3">
                {plazos.map((p) => (
                  <div
                    key={p.id}
                    className="flex items-start justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4"
                  >
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`rounded-md px-2 py-0.5 text-[10px] font-black uppercase ${
                            p.tipo === "ASISTENCIA"
                              ? "bg-emerald-100 text-emerald-700"
                              : "bg-violet-100 text-violet-700"
                          }`}
                        >
                          {p.tipo}
                        </span>
                        <span className="text-xs font-black text-slate-900">{p.titulo}</span>
                        <span className="text-[11px] font-semibold text-slate-500">
                          ({p.periodo_nombre})
                        </span>
                      </div>
                      <p className="flex items-center gap-1.5 text-xs font-bold text-slate-600">
                        <Calendar className="h-3.5 w-3.5 text-orange-600" />
                        Del {p.fecha_inicio} ({p.hora_inicio || "00:00"}) al {p.fecha_fin} ({p.hora_fin || "23:59"})
                      </p>
                      {p.descripcion && <p className="text-xs text-slate-500">{p.descripcion}</p>}
                    </div>
                    <button
                      type="button"
                      onClick={() => void handleEliminarPlazo(p.id)}
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
                      title="Eliminar plazo"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {tab === "cumplimiento" && (
        <div className="space-y-5">
          {/* Resumen KPI */}
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="rounded-2xl border border-emerald-200 bg-emerald-50/50 p-4">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-black uppercase text-emerald-700">A Tiempo</span>
                <CheckCircle2 className="h-4 w-4 text-emerald-600" />
              </div>
              <p className="mt-2 text-2xl font-black text-emerald-700">{countATiempo}</p>
            </div>
            <div className="rounded-2xl border border-amber-200 bg-amber-50/50 p-4">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-black uppercase text-amber-700">Retrasados</span>
                <Clock className="h-4 w-4 text-amber-600" />
              </div>
              <p className="mt-2 text-2xl font-black text-amber-700">{countRetrasado}</p>
            </div>
            <div className="rounded-2xl border border-rose-200 bg-rose-50/50 p-4">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-black uppercase text-rose-700">No Subieron</span>
                <XCircle className="h-4 w-4 text-rose-600" />
              </div>
              <p className="mt-2 text-2xl font-black text-rose-700">{countNoSubio}</p>
            </div>
          </div>

          <article className="rounded-2xl border border-slate-200 bg-white p-6 shadow-2xs space-y-4">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-2">
                <FileText className="h-4 w-4 text-orange-600" />
                <h3 className="text-sm font-black uppercase tracking-wider text-slate-800">
                  Lista de Cumplimiento Docente
                </h3>
              </div>
              <button
                type="button"
                onClick={() => void handleExportarPdf()}
                disabled={exportandoPdf}
                className="inline-flex items-center gap-2 self-start rounded-xl bg-slate-900 px-4 py-2 text-xs font-bold text-white hover:bg-slate-800 disabled:opacity-60 cursor-pointer sm:self-auto"
              >
                <Download className="h-3.5 w-3.5" />
                <span>{exportandoPdf ? "Generando PDF..." : "Exportar PDF"}</span>
              </button>
            </div>

            {/* Filtros */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
              <select
                value={filtroTipo}
                onChange={(e) => setFiltroTipo(e.target.value as "ASISTENCIA" | "NOTAS")}
                className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-700"
              >
                <option value="ASISTENCIA">Tipo: Asistencia</option>
                <option value="NOTAS">Tipo: Notas</option>
              </select>

              <select
                value={filtroPeriodo}
                onChange={(e) => {
                  setFiltroPeriodo(e.target.value);
                  setFiltroCarrera("");
                }}
                className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-700"
              >
                <option value="">Todos los períodos</option>
                {periodos.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.modalidad_nombre ? `[${p.modalidad_nombre}] ` : ""}{p.nombre}
                  </option>
                ))}
              </select>

              <select
                value={filtroCarrera}
                onChange={(e) => setFiltroCarrera(e.target.value)}
                className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-700"
              >
                <option value="">Todas las carreras</option>
                {carrerasFiltradas.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.nombre}
                  </option>
                ))}
              </select>

              <select
                value={filtroEstado}
                onChange={(e) => setFiltroEstado(e.target.value)}
                className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-700"
              >
                <option value="TODOS">Todos los estados</option>
                <option value="A_TIEMPO">A Tiempo</option>
                <option value="RETRASADO">Retrasado</option>
                <option value="NO_SUBIO">No Subió</option>
              </select>

              <div className="relative">
                <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={filtroQ}
                  onChange={(e) => setFiltroQ(e.target.value)}
                  placeholder="Buscar docente o materia..."
                  className="w-full rounded-xl border border-slate-200 py-2 pl-9 pr-3 text-xs font-medium text-slate-700"
                />
              </div>
            </div>

            <div className="overflow-x-auto">
              {loadingCumplimiento ? (
                <p className="py-10 text-center text-xs text-slate-400">Cargando cumplimiento...</p>
              ) : items.length === 0 ? (
                <p className="py-10 text-center text-xs text-slate-400">
                  No se encontraron registros con los filtros seleccionados.
                </p>
              ) : (
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 text-[11px] font-black uppercase tracking-wider text-slate-400">
                      <th className="py-2.5 px-3">#</th>
                      <th className="py-2.5 px-3">Docente</th>
                      <th className="py-2.5 px-3">Carrera</th>
                      <th className="py-2.5 px-3">Asignatura</th>
                      <th className="py-2.5 px-3">Período</th>
                      <th className="py-2.5 px-3">Plazo (Inicio - Fin)</th>
                      <th className="py-2.5 px-3">Última Entrega</th>
                      <th className="py-2.5 px-3">Estado</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {items.map((it, idx) => (
                      <tr key={it.asignacion_id} className="hover:bg-slate-50">
                        <td className="py-2.5 px-3 font-bold text-slate-400">{idx + 1}</td>
                        <td className="py-2.5 px-3 font-bold text-slate-900">{it.docente_nombre}</td>
                        <td className="py-2.5 px-3 text-slate-600">{it.carrera_nombre}</td>
                        <td className="py-2.5 px-3 text-slate-700">{it.asignatura_nombre}</td>
                        <td className="py-2.5 px-3 text-slate-500">{it.periodo_nombre}</td>
                        <td className="py-2.5 px-3 font-mono text-[11px] text-slate-600">
                          {it.fecha_inicio_plazo && it.fecha_fin_plazo
                            ? `${it.fecha_inicio_plazo} (${it.hora_inicio_plazo || "00:00"}) → ${it.fecha_fin_plazo} (${it.hora_fin_plazo || "23:59"})`
                            : "—"}
                        </td>
                        <td className="py-2.5 px-3 font-mono text-slate-600">
                          {it.fecha_entrega
                            ? `${it.fecha_entrega}${it.hora_entrega ? ` (${it.hora_entrega})` : ""}`
                            : "—"}
                        </td>
                        <td className="py-2.5 px-3">
                          {it.estado_entrega === "A_TIEMPO" ? (
                            <span className="inline-flex items-center rounded-md border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[10px] font-black uppercase text-emerald-700">
                              A Tiempo
                            </span>
                          ) : it.estado_entrega === "RETRASADO" ? (
                            <span className="inline-flex items-center rounded-md border border-amber-200 bg-amber-50 px-2 py-0.5 text-[10px] font-black uppercase text-amber-700">
                              Retrasado
                            </span>
                          ) : (
                            <span className="inline-flex items-center rounded-md border border-rose-200 bg-rose-50 px-2 py-0.5 text-[10px] font-black uppercase text-rose-700">
                              No Subió
                            </span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </article>
        </div>
      )}
    </section>
  );
}
