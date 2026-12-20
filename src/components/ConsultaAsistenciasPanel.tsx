import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Check, ChevronDown, Download, RefreshCw, Search } from "lucide-react";

import { api } from "../api/client";
import { useRealtimeRefresh } from "../realtime/useRealtimeRefresh";
import type { PeriodoAcademico } from "../types/api";

interface ConsultaAsistenciaItem {
  id: number;
  fecha: string | null;
  estudiante_nombre: string;
  asignatura_nombre: string;
  estado_asistencia: string | null;
  estado_estudiante: string | null;
  observacion: string | null;
}

interface ConsultaAsistenciasPanelProps {
  periodos: PeriodoAcademico[];
}

const estadosConsulta = [
  { id: "PRESENTE", label: "Presente" },
  { id: "FALTA", label: "Falta / Ausente" },
  { id: "JUSTIFICADO", label: "Ausente Justificado" },
  { id: "RETRASO", label: "Retraso / Tardanza" },
  { id: "LICENCIA", label: "Licencia / Permiso" },
  { id: "CONGELADO", label: "Congelado" },
  { id: "ABANDONO", label: "Abandono" },
];

export function ConsultaAsistenciasPanel({ periodos }: ConsultaAsistenciasPanelProps) {
  const [texto, setTexto] = useState("");
  const [estadosSeleccionados, setEstadosSeleccionados] = useState<string[]>([]);
  const [periodosSeleccionados, setPeriodosSeleccionados] = useState<number[]>([]);
  const [carrerasSeleccionadas, setCarrerasSeleccionadas] = useState<string[]>([]);
  const [materiasSeleccionadas, setMateriasSeleccionadas] = useState<string[]>([]);
  const [dropdownAbierto, setDropdownAbierto] = useState<string | null>(null);
  const [carreras, setCarreras] = useState<{ id: number; nombre: string }[]>([]);
  const [ofertas, setOfertas] = useState<
    { periodo_academico_id?: number; carrera_nombre?: string; asignatura_nombre?: string }[]
  >([]);
  const [rows, setRows] = useState<ConsultaAsistenciaItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [page, setPage] = useState(1);
  const [meta, setMeta] = useState<{ total: number; total_pages: number } | null>(null);
  const [exportandoPdf, setExportandoPdf] = useState(false);
  const requestIdRef = useRef(0);

  useEffect(() => {
    api
      .get<{ items?: { id: number; nombre: string }[] } | { id: number; nombre: string }[]>(
        "/carreras",
        { params: { page: 1, page_size: 100 } }
      )
      .then(({ data }) => {
        setCarreras(Array.isArray(data) ? data : data.items || []);
      })
      .catch((err) => {
        console.error("Error al cargar carreras para la consulta:", err);
        setCarreras([]);
      });

    api
      .get<{ items?: { periodo_academico_id?: number; carrera_nombre?: string; asignatura_nombre?: string }[] }>(
        "/oferta-asignaturas",
        { params: { page: 1, page_size: 100 } }
      )
      .then(({ data }) => setOfertas(data.items || []))
      .catch((err) => {
        console.error("Error al cargar materias para la consulta:", err);
        setOfertas([]);
      });
  }, []);

  useEffect(() => {
    let cancelled = false;
    if (periodosSeleccionados.length === 0) return;

    Promise.all(
      periodosSeleccionados.map((periodoId) =>
        api
          .get<{ items?: { periodo_academico_id?: number; carrera_nombre?: string; asignatura_nombre?: string }[] }>(
            "/oferta-asignaturas",
            { params: { page: 1, page_size: 100, periodo_academico_id: periodoId } }
          )
          .then(({ data }) => data.items || [])
          .catch((err) => {
            console.error(`Error al cargar ofertas del período ${periodoId}:`, err);
            return [];
          })
      )
    ).then((listas) => {
      if (cancelled) return;
      const ofertasPeriodo = listas.flat();
      setOfertas((previas) => [
        ...previas.filter(
          (oferta) =>
            !oferta.periodo_academico_id ||
            !periodosSeleccionados.includes(oferta.periodo_academico_id)
        ),
        ...ofertasPeriodo,
      ]);
    });

    return () => {
      cancelled = true;
    };
  }, [periodosSeleccionados]);

  const carrerasDisponibles = useMemo(() => {
    if (periodosSeleccionados.length === 0) return carreras;
    const nombres = new Set(
      ofertas
        .filter(
          (oferta) =>
            oferta.periodo_academico_id &&
            periodosSeleccionados.includes(oferta.periodo_academico_id)
        )
        .map((oferta) => String(oferta.carrera_nombre || "").trim())
        .filter(Boolean)
    );
    return carreras.filter((carrera) => nombres.has(carrera.nombre));
  }, [carreras, ofertas, periodosSeleccionados]);

  const materiasDisponibles = useMemo(() => {
    const nombres = new Set<string>();
    ofertas.forEach((oferta) => {
      if (
        periodosSeleccionados.length > 0 &&
        (!oferta.periodo_academico_id ||
          !periodosSeleccionados.includes(oferta.periodo_academico_id))
      ) {
        return;
      }
      if (
        carrerasSeleccionadas.length > 0 &&
        !carrerasSeleccionadas.includes(String(oferta.carrera_nombre || "").trim())
      ) {
        return;
      }
      const nombre = String(oferta.asignatura_nombre || "").trim();
      if (nombre) nombres.add(nombre);
    });
    rows.forEach((row) => {
      const nombre = String(row.asignatura_nombre || "").trim();
      if (nombre) nombres.add(nombre);
    });
    return Array.from(nombres).sort();
  }, [ofertas, periodosSeleccionados, carrerasSeleccionadas, rows]);

  const buildParams = useCallback(
    (pageNumber?: number) => {
      const params: Record<string, unknown> = {};
      if (pageNumber !== undefined) {
        params.page = pageNumber;
        params.page_size = 100;
      }
      if (texto.trim()) params.estudiante_q = texto.trim();
      if (periodosSeleccionados.length > 0) params.periodo_ids = periodosSeleccionados;
      const carreraIds = carreras
        .filter((carrera) => carrerasSeleccionadas.includes(carrera.nombre))
        .map((carrera) => carrera.id);
      if (carreraIds.length > 0) params.carrera_ids = carreraIds;
      if (materiasSeleccionadas.length > 0) {
        params.asignatura_nombres = materiasSeleccionadas;
      }
      if (estadosSeleccionados.length > 0) params.estados = estadosSeleccionados;
      return params;
    },
    [
      texto,
      periodosSeleccionados,
      carreras,
      carrerasSeleccionadas,
      materiasSeleccionadas,
      estadosSeleccionados,
    ]
  );

  const buscar = useCallback(
    async (pageNumber: number) => {
      const requestId = ++requestIdRef.current;
      setLoading(true);
      setError("");
      try {
        const { data } = await api.get<{
          items: ConsultaAsistenciaItem[];
          meta: { total: number; total_pages: number };
        }>("/asistencias", {
          params: buildParams(pageNumber),
          paramsSerializer: { indexes: null },
        });
        if (requestId !== requestIdRef.current) return;
        setRows(data.items || []);
        setMeta(data.meta || null);
      } catch (err) {
        if (requestId !== requestIdRef.current) return;
        console.error("Error al consultar asistencias:", err);
        setError("No se pudieron cargar las asistencias. Intenta actualizar la consulta.");
        setRows([]);
        setMeta(null);
      } finally {
        if (requestId === requestIdRef.current) setLoading(false);
      }
    },
    [buildParams]
  );

  useEffect(() => {
    void buscar(page);
  }, [buscar, page]);

  useRealtimeRefresh({
    modules: ["asistencias"],
    onRefresh: () => void buscar(page),
  });

  const exportarPdf = async () => {
    setExportandoPdf(true);
    try {
      const { data } = await api.get("/asistencias/informe/pdf", {
        params: buildParams(),
        paramsSerializer: { indexes: null },
        responseType: "blob",
      });
      const url = URL.createObjectURL(new Blob([data as BlobPart], { type: "application/pdf" }));
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = `reporte_asistencia_${new Date().toISOString().slice(0, 10)}.pdf`;
      anchor.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      console.error("Error al exportar la consulta de asistencias:", err);
      alert("No se pudo generar el PDF.");
    } finally {
      setExportandoPdf(false);
    }
  };

  const formatFecha = (fecha: string | null) => {
    if (!fecha) return "—";
    const [anio, mes, dia] = fecha.slice(0, 10).split("-");
    const date = new Date(Number(anio), Number(mes) - 1, Number(dia));
    const dias = ["Domingo", "Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado"];
    const nombreDia = Number.isNaN(date.getTime()) ? "" : dias[date.getDay()];
    return `${dia}/${mes}/${anio}${nombreDia ? ` (${nombreDia})` : ""}`;
  };

  const resetPage = () => setPage(1);
  const toggleSelection = (
    current: string[],
    value: string,
    update: (next: string[]) => void
  ) => {
    update(current.includes(value) ? current.filter((item) => item !== value) : [...current, value]);
    resetPage();
  };

  const periodoSeleccionado =
    periodosSeleccionados.length === 1
      ? periodos.find((periodo) => periodo.id === periodosSeleccionados[0])
      : undefined;

  return (
    <article className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-2xs">
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-sm font-black uppercase tracking-wider text-slate-800">
            Consulta de asistencias, faltas, licencias y abandonos
          </h2>
          <p className="text-xs text-slate-400">
            Busca por estudiante (nombre o C.I.), filtra los registros y exporta el detalle en PDF.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => void buscar(page)}
            disabled={loading}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-60"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
            Actualizar
          </button>
          <button
            type="button"
            onClick={() => void exportarPdf()}
            disabled={exportandoPdf}
            className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-4 py-2 text-xs font-bold text-white shadow-2xs transition-colors hover:bg-slate-800 disabled:opacity-60"
          >
            <Download className="h-3.5 w-3.5" />
            {exportandoPdf ? "Generando PDF..." : "Exportar PDF"}
          </button>
        </div>
      </div>

      <div className="mb-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <div className="relative">
          <button
            type="button"
            onClick={() => setDropdownAbierto(dropdownAbierto === "periodos" ? null : "periodos")}
            className="flex w-full items-center justify-between rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50"
          >
            <span className="truncate">
              {periodosSeleccionados.length === 0
                ? "Todos los períodos"
                : periodosSeleccionados.length === 1
                  ? periodoSeleccionado?.nombre || "1 período"
                  : `${periodosSeleccionados.length} períodos`}
            </span>
            <ChevronDown className="h-3.5 w-3.5 shrink-0 text-slate-400" />
          </button>
          {dropdownAbierto === "periodos" && (
            <div className="absolute left-0 z-30 mt-2 w-64 rounded-2xl border border-slate-200 bg-white p-3 shadow-xl">
              <div className="mb-2 flex items-center justify-between border-b border-slate-100 pb-2">
                <span className="text-[11px] font-black uppercase tracking-wider text-slate-500">Períodos</span>
                <button
                  type="button"
                  onClick={() => {
                    setPeriodosSeleccionados([]);
                    resetPage();
                  }}
                  className="text-[11px] font-bold text-slate-500 hover:underline"
                >
                  Limpiar
                </button>
              </div>
              <div className="max-h-48 space-y-1 overflow-y-auto">
                {periodos.map((periodo) => {
                  const checked = periodosSeleccionados.includes(periodo.id);
                  return (
                    <button
                      key={periodo.id}
                      type="button"
                      onClick={() =>
                        toggleSelection(
                          periodosSeleccionados.map(String),
                          String(periodo.id),
                          (next) => setPeriodosSeleccionados(next.map(Number))
                        )
                      }
                      className={`flex w-full items-center justify-between rounded-xl px-2.5 py-1.5 text-left text-xs font-bold ${
                        checked ? "bg-orange-50 text-orange-800" : "text-slate-600 hover:bg-slate-50"
                      }`}
                    >
                      <span className="truncate">{periodo.nombre}</span>
                      <span className={`flex h-4 w-4 items-center justify-center rounded border ${
                        checked ? "border-orange-600 bg-orange-600 text-white" : "border-slate-300 bg-white"
                      }`}>
                        {checked && <Check className="h-3 w-3" />}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        <ConsultaFiltroMultiple
          titulo="carreras"
          etiquetaVacia="Todas las carreras"
          opciones={carrerasDisponibles.map((carrera) => carrera.nombre)}
          seleccionadas={carrerasSeleccionadas}
          abierto={dropdownAbierto === "carreras"}
          onToggle={() => setDropdownAbierto(dropdownAbierto === "carreras" ? null : "carreras")}
          onClear={() => {
            setCarrerasSeleccionadas([]);
            setMateriasSeleccionadas([]);
            resetPage();
          }}
          onSelect={(value) =>
            toggleSelection(carrerasSeleccionadas, value, setCarrerasSeleccionadas)
          }
        />
        <ConsultaFiltroMultiple
          titulo="materias"
          etiquetaVacia="Todas las materias"
          opciones={materiasDisponibles}
          seleccionadas={materiasSeleccionadas}
          abierto={dropdownAbierto === "materias"}
          onToggle={() => setDropdownAbierto(dropdownAbierto === "materias" ? null : "materias")}
          onClear={() => {
            setMateriasSeleccionadas([]);
            resetPage();
          }}
          onSelect={(value) =>
            toggleSelection(materiasSeleccionadas, value, setMateriasSeleccionadas)
          }
        />
        <ConsultaFiltroMultiple
          titulo="estados"
          etiquetaVacia="Todos los estados"
          opciones={estadosConsulta.map((estado) => estado.id)}
          etiquetas={Object.fromEntries(estadosConsulta.map((estado) => [estado.id, estado.label]))}
          seleccionadas={estadosSeleccionados}
          abierto={dropdownAbierto === "estados"}
          onToggle={() => setDropdownAbierto(dropdownAbierto === "estados" ? null : "estados")}
          onClear={() => {
            setEstadosSeleccionados([]);
            resetPage();
          }}
          onSelect={(value) =>
            toggleSelection(estadosSeleccionados, value, setEstadosSeleccionados)
          }
        />
        <div className="relative">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={texto}
            onChange={(event) => {
              setTexto(event.target.value);
              resetPage();
            }}
            placeholder="Buscar estudiante o C.I..."
            className="w-full rounded-xl border border-slate-200 py-2 pl-9 pr-3 text-xs font-medium text-slate-700 focus:border-orange-400 focus:outline-none"
          />
        </div>
      </div>

      <div className="overflow-x-auto">
        {loading ? (
          <p className="py-8 text-center text-xs text-slate-400">Cargando registros...</p>
        ) : error ? (
          <p className="py-8 text-center text-xs text-rose-600">{error}</p>
        ) : rows.length === 0 ? (
          <p className="py-8 text-center text-xs text-slate-400">
            No hay registros que coincidan con los filtros seleccionados.
          </p>
        ) : (
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-[11px] font-black uppercase tracking-wider text-slate-400">
                <th className="px-3 py-2.5">Fecha</th>
                <th className="px-3 py-2.5">Estudiante</th>
                <th className="px-3 py-2.5">Asignatura</th>
                <th className="px-3 py-2.5">Estado</th>
                <th className="px-3 py-2.5">Observación</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rows.map((row) => (
                <tr key={row.id} className="hover:bg-slate-50">
                  <td className="px-3 py-2.5 font-mono text-slate-600">{formatFecha(row.fecha)}</td>
                  <td className="px-3 py-2.5 font-bold text-slate-900">{row.estudiante_nombre || "—"}</td>
                  <td className="px-3 py-2.5 text-slate-700">{row.asignatura_nombre || "—"}</td>
                  <td className="px-3 py-2.5 font-bold text-slate-800">
                    {row.estado_estudiante &&
                    ["CONGELADO", "ABANDONO", "LICENCIA"].some((estado) =>
                      row.estado_estudiante?.toUpperCase().includes(estado)
                    )
                      ? row.estado_estudiante
                      : row.estado_asistencia || "—"}
                  </td>
                  <td className="px-3 py-2.5 text-slate-500">{row.observacion || "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {meta && meta.total_pages > 1 && (
        <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 text-xs text-slate-500">
          <span>{meta.total.toLocaleString()} registros · Página {page} de {meta.total_pages}</span>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setPage((current) => Math.max(1, current - 1))}
              disabled={page <= 1 || loading}
              className="rounded-lg border border-slate-200 px-3 py-1.5 font-bold disabled:opacity-40"
            >
              Anterior
            </button>
            <button
              type="button"
              onClick={() => setPage((current) => Math.min(meta.total_pages, current + 1))}
              disabled={page >= meta.total_pages || loading}
              className="rounded-lg border border-slate-200 px-3 py-1.5 font-bold disabled:opacity-40"
            >
              Siguiente
            </button>
          </div>
        </div>
      )}
    </article>
  );
}

interface ConsultaFiltroMultipleProps {
  titulo: string;
  etiquetaVacia: string;
  opciones: string[];
  etiquetas?: Record<string, string>;
  seleccionadas: string[];
  abierto: boolean;
  onToggle: () => void;
  onClear: () => void;
  onSelect: (value: string) => void;
}

function ConsultaFiltroMultiple({
  titulo,
  etiquetaVacia,
  opciones,
  etiquetas = {},
  seleccionadas,
  abierto,
  onToggle,
  onClear,
  onSelect,
}: ConsultaFiltroMultipleProps) {
  const etiquetaSeleccionada = (value: string) => etiquetas[value] || value;

  return (
    <div className="relative">
      <button
        type="button"
        onClick={onToggle}
        className="flex w-full items-center justify-between rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50"
      >
        <span className="truncate">
          {seleccionadas.length === 0
            ? etiquetaVacia
            : seleccionadas.length === 1
              ? etiquetaSeleccionada(seleccionadas[0])
              : `${seleccionadas.length} ${titulo}`}
        </span>
        <ChevronDown className="h-3.5 w-3.5 shrink-0 text-slate-400" />
      </button>
      {abierto && (
        <div className="absolute left-0 z-30 mt-2 w-64 rounded-2xl border border-slate-200 bg-white p-3 shadow-xl">
          <div className="mb-2 flex items-center justify-between border-b border-slate-100 pb-2">
            <span className="text-[11px] font-black uppercase tracking-wider text-slate-500">
              {titulo} (1 o más)
            </span>
            <button
              type="button"
              onClick={onClear}
              className="text-[11px] font-bold text-slate-500 hover:underline"
            >
              Limpiar
            </button>
          </div>
          <div className="max-h-48 space-y-1 overflow-y-auto">
            {opciones.map((opcion) => {
              const checked = seleccionadas.includes(opcion);
              return (
                <button
                  key={opcion}
                  type="button"
                  onClick={() => onSelect(opcion)}
                  className={`flex w-full items-center justify-between rounded-xl px-2.5 py-1.5 text-left text-xs font-bold ${
                    checked ? "bg-orange-50 text-orange-800" : "text-slate-600 hover:bg-slate-50"
                  }`}
                >
                  <span className="truncate">{etiquetaSeleccionada(opcion)}</span>
                  <span className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border ${
                    checked ? "border-orange-600 bg-orange-600 text-white" : "border-slate-300 bg-white"
                  }`}>
                    {checked && <Check className="h-3 w-3" />}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
