import { useCallback, useEffect, useRef, useState } from "react";
import { CheckCircle2, FileSpreadsheet, Search, AlertTriangle, Trash2, Loader2, X } from "lucide-react";
import { api } from "../api/client";
import { PageHeader } from "../components/PageHeader";

interface NotaFinalItem {
  id: number;
  estudiante_id: number | null;
  estudiante_nombre: string;
  ci_student: string;
  asignatura_id: number | null;
  asignatura_nombre: string;
  cod_subject: string;
  carrera_nombre: string;
  gestion: string | null;
  periodo: string | null;
  nota_final: number;
  instancia: number | null;
  estado: string;
  origen: string;
}

interface ResumenNotas {
  total: number;
  emparejadas: number;
  sin_estudiante: number;
  sin_asignatura: number;
  aprobados: number;
  reprobados: number;
}

export function RevisionNotasPage() {
  const [items, setItems] = useState<NotaFinalItem[]>([]);
  const [resumen, setResumen] = useState<ResumenNotas | null>(null);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState("");
  const [estado, setEstado] = useState("");
  const [emparejamiento, setEmparejamiento] = useState<"" | "EMPAREJADOS" | "SIN_EMPAREJAR" | "SIN_ESTUDIANTE" | "SIN_ASIGNATURA">("");
  const [feedback, setFeedback] = useState<string | null>(null);
  const [limpiando, setLimpiando] = useState(false);
  const [importando, setImportando] = useState(false);
  const [importFileName, setImportFileName] = useState("");
  const [importProgress, setImportProgress] = useState(0);
  const [importStatus, setImportStatus] = useState("");
  const abortControllerRef = useRef<AbortController | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get<{
        resumen: ResumenNotas;
        items: NotaFinalItem[];
        total: number;
      }>("/notas-finales", {
        params: {
          q: q.trim() || undefined,
          estado: estado || undefined,
          emparejamiento: emparejamiento || undefined,
          page,
          page_size: 50,
        },
      });
      setResumen(res.data.resumen);
      setItems(res.data.items || []);
      setTotal(res.data.total || 0);
    } catch {
      setFeedback("Error al cargar la revisión de notas.");
    } finally {
      setLoading(false);
    }
  }, [q, estado, emparejamiento, page]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleImportCsv = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const formData = new FormData();
    formData.append("file", file);
    const controller = new AbortController();
    abortControllerRef.current = controller;
    setImportando(true);
    setImportFileName(file.name);
    setImportProgress(0);
    setImportStatus("Subiendo archivo CSV al servidor...");
    setFeedback(null);
    try {
      const res = await api.post<{ insertados: number }>("/notas-finales/importar", formData, {
        headers: { "Content-Type": "multipart/form-data" },
        signal: controller.signal,
        onUploadProgress: (evt) => {
          if (evt.total) {
            const pct = Math.min(100, Math.round((evt.loaded * 100) / evt.total));
            setImportProgress(pct);
            if (pct >= 100) {
              setImportStatus("Procesando y registrando notas en la base de datos...");
            }
          }
        },
      });
      setFeedback(`Importación completada: ${res.data.insertados} nota(s) nueva(s) registrada(s).`);
      setPage(1);
      await loadData();
    } catch (err: any) {
      if (err?.code === "ERR_CANCELED" || err?.name === "CanceledError" || controller.signal.aborted) {
        setFeedback("Subida cancelada por el usuario.");
      } else {
        setFeedback("Error al importar el archivo CSV.");
      }
    } finally {
      abortControllerRef.current = null;
      setImportando(false);
      setImportProgress(0);
      setImportStatus("");
      e.target.value = "";
    }
  };

  const handleCancelarImport = () => {
    abortControllerRef.current?.abort();
  };

  const handleLimpiarNotas = async () => {
    if (!window.confirm("¿Estás seguro de eliminar TODAS las notas finales registradas? Esta acción no se puede deshacer.")) {
      return;
    }
    setLimpiando(true);
    setFeedback(null);
    try {
      const res = await api.delete<{ ok: boolean; eliminados: number }>("/notas-finales");
      setFeedback(`Se eliminaron ${res.data.eliminados} nota(s) finales.`);
      setPage(1);
      await loadData();
    } catch {
      setFeedback("Error al eliminar las notas finales.");
    } finally {
      setLimpiando(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Control Académico"
        title="Revisión de Notas"
        description="Verifica las notas finales importadas, su emparejamiento con estudiantes y asignaturas, o carga nuevos lotes CSV."
        action={
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void handleLimpiarNotas()}
              disabled={limpiando}
              className="inline-flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-sm font-bold text-red-700 hover:bg-red-100 disabled:opacity-50"
            >
              <Trash2 className="h-4 w-4" />
              {limpiando ? "Eliminando..." : "Limpiar notas"}
            </button>
            <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-teal-600 px-4 py-2.5 text-sm font-bold text-white shadow-sm hover:bg-teal-700">
              <FileSpreadsheet className="h-4 w-4" />
              Importar CSV
              <input type="file" accept=".csv" onChange={handleImportCsv} className="hidden" />
            </label>
          </div>
        }
      />

      {feedback && (
        <div className="rounded-xl border border-teal-200 bg-teal-50 px-4 py-3 text-sm font-medium text-teal-800">
          {feedback}
        </div>
      )}

      {resumen && (
        <div className="grid grid-cols-2 gap-3 md:grid-cols-6">
          <div className="rounded-2xl border border-slate-200 bg-white p-3.5">
            <p className="text-[11px] font-bold uppercase text-slate-400">Total Cargadas</p>
            <p className="mt-1 text-xl font-black text-slate-800">{resumen.total}</p>
          </div>
          <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-3.5">
            <p className="text-[11px] font-bold uppercase text-emerald-600">Emparejadas</p>
            <p className="mt-1 text-xl font-black text-emerald-800">{resumen.emparejadas}</p>
          </div>
          <div className="rounded-2xl border border-amber-200 bg-amber-50 p-3.5">
            <p className="text-[11px] font-bold uppercase text-amber-600">Sin Estudiante</p>
            <p className="mt-1 text-xl font-black text-amber-800">{resumen.sin_estudiante}</p>
          </div>
          <div className="rounded-2xl border border-orange-200 bg-orange-50 p-3.5">
            <p className="text-[11px] font-bold uppercase text-orange-600">Sin Asignatura</p>
            <p className="mt-1 text-xl font-black text-orange-800">{resumen.sin_asignatura}</p>
          </div>
          <div className="rounded-2xl border border-teal-200 bg-teal-50 p-3.5">
            <p className="text-[11px] font-bold uppercase text-teal-600">Aprobados</p>
            <p className="mt-1 text-xl font-black text-teal-800">{resumen.aprobados}</p>
          </div>
          <div className="rounded-2xl border border-red-200 bg-red-50 p-3.5">
            <p className="text-[11px] font-bold uppercase text-red-600">Reprobados</p>
            <p className="mt-1 text-xl font-black text-red-800">{resumen.reprobados}</p>
          </div>
        </div>
      )}

      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm space-y-4">
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative flex-1 min-w-[240px]">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={q}
              onChange={(e) => {
                setQ(e.target.value);
                setPage(1);
              }}
              placeholder="Buscar por CI, estudiante, código o materia..."
              className="w-full rounded-xl border border-slate-200 pl-9 pr-3 py-2 text-sm outline-none focus:border-teal-500"
            />
          </div>
          <select
            value={estado}
            onChange={(e) => {
              setEstado(e.target.value);
              setPage(1);
            }}
            className="rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-teal-500"
          >
            <option value="">Todos los estados</option>
            <option value="APROBADO">Aprobado</option>
            <option value="REPROBADO">Reprobado</option>
          </select>
          <select
            value={emparejamiento}
            onChange={(e) => {
              setEmparejamiento(e.target.value as "" | "EMPAREJADOS" | "SIN_EMPAREJAR" | "SIN_ESTUDIANTE" | "SIN_ASIGNATURA");
              setPage(1);
            }}
            className="rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-teal-500"
          >
            <option value="">Todos (Emparejamiento)</option>
            <option value="EMPAREJADOS">Emparejados</option>
            <option value="SIN_EMPAREJAR">Sin emparejar</option>
            <option value="SIN_ESTUDIANTE">Sin estudiante</option>
            <option value="SIN_ASIGNATURA">Sin asignatura</option>
          </select>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-bold uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-3 py-2.5">Estudiante</th>
                <th className="px-3 py-2.5">Asignatura</th>
                <th className="px-3 py-2.5">Carrera</th>
                <th className="px-3 py-2.5">Gestión</th>
                <th className="px-3 py-2.5 text-right">Nota Final</th>
                <th className="px-3 py-2.5 text-center">Estado</th>
                <th className="px-3 py-2.5 text-center">Emparejamiento</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={7} className="px-3 py-8 text-center text-slate-400">
                    Cargando notas...
                  </td>
                </tr>
              ) : items.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-3 py-8 text-center text-slate-400">
                    No se encontraron registros.
                  </td>
                </tr>
              ) : (
                items.map((n) => {
                  const ok = n.estudiante_id !== null && n.asignatura_id !== null;
                  return (
                    <tr key={n.id} className="hover:bg-slate-50/70">
                      <td className="px-3 py-2.5">
                        <p className="font-semibold text-slate-800">{n.estudiante_nombre}</p>
                        <p className="text-xs text-slate-400">CI: {n.ci_student}</p>
                      </td>
                      <td className="px-3 py-2.5">
                        <p className="font-medium text-slate-800">{n.asignatura_nombre}</p>
                        <p className="text-xs text-slate-400">Cód: {n.cod_subject}</p>
                      </td>
                      <td className="px-3 py-2.5 text-xs text-slate-600">{n.carrera_nombre}</td>
                      <td className="px-3 py-2.5 text-xs text-slate-700">
                        {n.gestion || "—"} {n.periodo ? `(${n.periodo})` : ""}
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono font-bold text-slate-800">
                        {n.nota_final}
                      </td>
                      <td className="px-3 py-2.5 text-center">
                        <span
                          className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-bold ${
                            n.estado === "APROBADO"
                              ? "bg-emerald-50 text-emerald-700"
                              : "bg-red-50 text-red-700"
                          }`}
                        >
                          {n.estado}
                        </span>
                      </td>
                      <td className="px-3 py-2.5 text-center">
                        {ok ? (
                          <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700">
                            <CheckCircle2 className="h-3.5 w-3.5" /> OK
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-xs font-semibold text-amber-700">
                            <AlertTriangle className="h-3.5 w-3.5" /> Revisar
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        <div className="flex items-center justify-between text-xs text-slate-500">
          <span>Total filtrado: {total}</span>
          <div className="flex gap-2">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="rounded-lg border border-slate-200 px-3 py-1.5 font-semibold disabled:opacity-40"
            >
              Anterior
            </button>
            <button
              type="button"
              disabled={page * 50 >= total}
              onClick={() => setPage((p) => p + 1)}
              className="rounded-lg border border-slate-200 px-3 py-1.5 font-semibold disabled:opacity-40"
            >
              Siguiente
            </button>
          </div>
        </div>
      </div>

      {importando && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-teal-50 text-teal-600">
                  <Loader2 className="h-5 w-5 animate-spin" />
                </div>
                <div>
                  <h3 className="text-base font-black text-slate-900">Importando notas CSV</h3>
                  <p className="text-xs text-slate-500 truncate max-w-[240px]">{importFileName}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={handleCancelarImport}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
                title="Cancelar subida"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs font-semibold text-slate-600">
                <span>{importStatus || "Procesando..."}</span>
                <span>{importProgress}%</span>
              </div>
              <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                <div
                  className="h-full rounded-full bg-teal-600 transition-all duration-200"
                  style={{ width: `${Math.max(importProgress, 5)}%` }}
                />
              </div>
              {importProgress >= 100 && (
                <p className="text-[11px] text-amber-700">
                  Archivo recibido. Esperando respuesta del servidor mientras guarda las filas...
                </p>
              )}
            </div>

            <div className="flex justify-end pt-1">
              <button
                type="button"
                onClick={handleCancelarImport}
                className="inline-flex items-center gap-1.5 rounded-xl border border-red-200 bg-red-50 px-4 py-2 text-xs font-bold text-red-700 hover:bg-red-100"
              >
                <X className="h-3.5 w-3.5" />
                Cancelar subida
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
