import { useCallback, useEffect, useRef, useState } from "react";
import { CheckCircle2, FileSpreadsheet, Search, AlertTriangle, Trash2, Loader2, Users, X } from "lucide-react";
import { api, API_URL, authStorage } from "../api/client";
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
  abandonos: number;
}

interface ImportAvance {
  processed: number;
  total: number;
  insertados: number;
  ci: string;
  estudiante: string;
  encontrado: boolean;
  asignatura: string;
  asignaturaEncontrada: boolean;
  nota: number;
  gestion: string;
  estado: string;
}

interface EstudiantePreview {
  total_estudiantes: number;
  ya_registrados: number;
  no_registrados: number;
  notas_sin_estudiante: number;
  por_carrera: { carrera: string; cantidad: number }[];
  por_estado: { estado: string; cantidad: number }[];
  muestra: {
    ci: string;
    nombre: string;
    codigo_estudiante: string | null;
    carrera: string;
    estado: string;
  }[];
}

interface EstudianteRegistroResultado {
  ok: boolean;
  total_estudiantes: number;
  ya_registrados: number;
  creados: number;
  codigos_omitidos: number;
  notas_vinculadas: number;
  errores: string[];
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
  const [importStatus, setImportStatus] = useState("");
  const [importAvance, setImportAvance] = useState<ImportAvance | null>(null);
  const abortControllerRef = useRef<AbortController | null>(null);
  const [studentFile, setStudentFile] = useState<File | null>(null);
  const [studentPreview, setStudentPreview] = useState<EstudiantePreview | null>(null);
  const [studentPreviewLoading, setStudentPreviewLoading] = useState(false);
  const [studentModalOpen, setStudentModalOpen] = useState(false);
  const [studentRegistering, setStudentRegistering] = useState(false);
  const [studentResult, setStudentResult] = useState<EstudianteRegistroResultado | null>(null);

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
    const controller = new AbortController();
    abortControllerRef.current = controller;
    setImportando(true);
    setImportFileName(file.name);
    setImportAvance(null);
    setImportStatus("Subiendo archivo al servidor...");
    setFeedback(null);

    let rafId: number | null = null;
    const avanceActual: { valor: ImportAvance | null } = { valor: null };
    const pintarAvance = () => {
      rafId = null;
      if (avanceActual.valor) setImportAvance(avanceActual.valor);
    };
    const programarPintado = () => {
      if (rafId === null) rafId = requestAnimationFrame(pintarAvance);
    };
    const estado = {
      resultado: null as { insertados: number; duplicados: number; total: number } | null,
      errorServidor: null as string | null,
    };
    const procesarLinea = (linea: string) => {
      if (!linea.trim()) return;
      let evt: any;
      try {
        evt = JSON.parse(linea);
      } catch {
        return;
      }
      if (evt.type === "start") {
        setImportStatus(`Cargando ${evt.total} nota(s) del archivo...`);
        avanceActual.valor = {
          processed: 0,
          total: evt.total ?? 0,
          insertados: 0,
          ci: "",
          estudiante: "",
          encontrado: false,
          asignatura: "",
          asignaturaEncontrada: false,
          nota: 0,
          gestion: "",
          estado: "",
        };
        programarPintado();
      } else if (evt.type === "progress") {
        avanceActual.valor = {
          processed: evt.processed ?? 0,
          total: evt.total ?? 0,
          insertados: evt.insertados ?? 0,
          ci: evt.ci ?? "",
          estudiante: evt.estudiante ?? "",
          encontrado: Boolean(evt.encontrado),
          asignatura: evt.asignatura ?? "",
          asignaturaEncontrada: Boolean(evt.asignatura_encontrada),
          nota: evt.nota ?? 0,
          gestion: evt.gestion ?? "",
          estado: evt.estado ?? "",
        };
        programarPintado();
      } else if (evt.type === "done") {
        estado.resultado = {
          insertados: evt.insertados ?? 0,
          duplicados: evt.duplicados ?? 0,
          total: evt.total ?? 0,
        };
      } else if (evt.type === "error") {
        estado.errorServidor = evt.message || "Error desconocido en el servidor.";
      }
    };

    try {
      const formData = new FormData();
      formData.append("file", file);
      const token = authStorage.getToken();
      const res = await fetch(`${API_URL}/notas-finales/importar`, {
        method: "POST",
        headers: token ? { Authorization: `Bearer ${token}` } : undefined,
        body: formData,
        signal: controller.signal,
      });

      if (!res.ok) {
        let detail = `Error ${res.status}`;
        try {
          const data = await res.json();
          if (typeof data?.detail === "string") detail = data.detail;
        } catch {
          /* ignorar cuerpo no JSON */
        }
        if (res.status === 401) {
          authStorage.clear();
          window.location.href = "/login";
        }
        throw new Error(detail);
      }
      if (!res.body) {
        throw new Error("El servidor no devolvió un flujo de progreso.");
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        let idx: number;
        while ((idx = buffer.indexOf("\n")) >= 0) {
          const linea = buffer.slice(0, idx);
          buffer = buffer.slice(idx + 1);
          procesarLinea(linea);
        }
      }
      buffer += decoder.decode();
      if (buffer.trim()) procesarLinea(buffer);

      if (estado.errorServidor) {
        throw new Error(estado.errorServidor);
      }
      const resultado = estado.resultado;
      if (!resultado) {
        throw new Error("La importación no devolvió un resultado final.");
      }
      if (rafId !== null) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
      if (avanceActual.valor && avanceActual.valor.total > 0) {
        setImportAvance({ ...avanceActual.valor, processed: avanceActual.valor.total });
      }
      const detalleDuplicados =
        resultado.duplicados > 0 ? ` (${resultado.duplicados} duplicada(s) omitida(s))` : "";
      setFeedback(
        `Importación completada: ${resultado.insertados} nota(s) nueva(s) registrada(s)${detalleDuplicados}.`
      );
      setPage(1);
      await loadData();
    } catch (err: any) {
      if (err?.name === "AbortError" || controller.signal.aborted) {
        setFeedback("Subida cancelada por el usuario.");
      } else {
        const detalle = err instanceof Error && err.message ? ` ${err.message}` : "";
        setFeedback(`Error al importar el archivo.${detalle}`);
      }
    } finally {
      if (rafId !== null) cancelAnimationFrame(rafId);
      abortControllerRef.current = null;
      setImportando(false);
      setImportAvance(null);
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

  const handleSelectStudentExcel = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setStudentFile(file);
    setStudentPreview(null);
    setStudentResult(null);
    setStudentPreviewLoading(true);
    setStudentModalOpen(true);
    setFeedback(null);
    try {
      const formData = new FormData();
      formData.append("file", file);
      const token = authStorage.getToken();
      const res = await fetch(`${API_URL}/notas-finales/estudiantes/preview`, {
        method: "POST",
        headers: token ? { Authorization: `Bearer ${token}` } : undefined,
        body: formData,
      });
      if (!res.ok) {
        let detail = `Error ${res.status}`;
        try {
          const data = await res.json();
          if (typeof data?.detail === "string") detail = data.detail;
        } catch {
          /* ignorar cuerpo no JSON */
        }
        if (res.status === 401) {
          authStorage.clear();
          window.location.href = "/login";
        }
        throw new Error(detail);
      }
      const data = (await res.json()) as EstudiantePreview;
      setStudentPreview(data);
    } catch (err) {
      const detalle = err instanceof Error && err.message ? ` ${err.message}` : "";
      setFeedback(`Error al analizar el archivo de estudiantes.${detalle}`);
      setStudentModalOpen(false);
    } finally {
      setStudentPreviewLoading(false);
      e.target.value = "";
    }
  };

  const handleRegistrarEstudiantes = async () => {
    if (!studentFile) return;
    setStudentRegistering(true);
    try {
      const formData = new FormData();
      formData.append("file", studentFile);
      const token = authStorage.getToken();
      const res = await fetch(`${API_URL}/notas-finales/estudiantes/registrar`, {
        method: "POST",
        headers: token ? { Authorization: `Bearer ${token}` } : undefined,
        body: formData,
      });
      if (!res.ok) {
        let detail = `Error ${res.status}`;
        try {
          const data = await res.json();
          if (typeof data?.detail === "string") detail = data.detail;
        } catch {
          /* ignorar cuerpo no JSON */
        }
        if (res.status === 401) {
          authStorage.clear();
          window.location.href = "/login";
        }
        throw new Error(detail);
      }
      const data = (await res.json()) as EstudianteRegistroResultado;
      setStudentResult(data);
      setStudentPreview(null);
      setPage(1);
      await loadData();
    } catch (err) {
      const detalle = err instanceof Error && err.message ? ` ${err.message}` : "";
      setFeedback(`Error al registrar estudiantes.${detalle}`);
    } finally {
      setStudentRegistering(false);
    }
  };

  const cerrarStudentModal = () => {
    if (studentRegistering) return;
    setStudentModalOpen(false);
    setStudentPreview(null);
    setStudentResult(null);
    setStudentFile(null);
  };

  const importPct =
    importAvance && importAvance.total > 0
      ? Math.round((importAvance.processed * 100) / importAvance.total)
      : 0;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Control Académico"
        title="Revisión de Notas"
        description="Verifica las notas finales importadas, su emparejamiento con estudiantes y asignaturas. Puedes importar notas desde CSV/Excel (.xlsx) o cargar el Excel kinterno para registrar a los estudiantes faltantes y vincular sus notas."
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
            <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-bold text-white shadow-sm hover:bg-indigo-700">
              <Users className="h-4 w-4" />
              Cargar estudiantes
              <input
                type="file"
                accept=".xlsx,.xlsm"
                onChange={(e) => void handleSelectStudentExcel(e)}
                className="hidden"
              />
            </label>
            <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-teal-600 px-4 py-2.5 text-sm font-bold text-white shadow-sm hover:bg-teal-700">
              <FileSpreadsheet className="h-4 w-4" />
              Importar CSV / Excel
              <input type="file" accept=".csv,.xlsx,.xlsm" onChange={handleImportCsv} className="hidden" />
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
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4 xl:grid-cols-7">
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
          <div className="rounded-2xl border border-amber-200 bg-amber-50 p-3.5">
            <p className="text-[11px] font-bold uppercase text-amber-600">Abandonos</p>
            <p className="mt-1 text-xl font-black text-amber-800">{resumen.abandonos ?? 0}</p>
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
            <option value="ABANDONO">Abandono</option>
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
                              : n.estado === "ABANDONO"
                                ? "bg-amber-50 text-amber-700"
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

      {studentModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-sm">
          <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
                  {studentPreviewLoading || studentRegistering ? (
                    <Loader2 className="h-5 w-5 animate-spin" />
                  ) : (
                    <Users className="h-5 w-5" />
                  )}
                </div>
                <div>
                  <h3 className="text-base font-black text-slate-900">Cargar estudiantes del Excel</h3>
                  <p className="text-xs text-slate-500 truncate max-w-[280px]">{studentFile?.name}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={cerrarStudentModal}
                disabled={studentRegistering}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600 disabled:opacity-40"
                title="Cerrar"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {studentPreviewLoading ? (
              <p className="text-sm text-slate-600">Analizando estudiantes del archivo...</p>
            ) : studentResult ? (
              <div className="space-y-3">
                <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800 space-y-1">
                  <p className="font-bold">Proceso completado</p>
                  <p>
                    Se registraron <b>{studentResult.creados}</b> estudiante(s) nuevo(s).
                  </p>
                  <p>
                    Se vincularon <b>{studentResult.notas_vinculadas}</b> nota(s) con su estudiante.
                  </p>
                  {studentResult.codigos_omitidos > 0 && (
                    <p className="text-amber-700">
                      {studentResult.codigos_omitidos} estudiante(s) quedaron sin código porque el código
                      original ya estaba en uso.
                    </p>
                  )}
                </div>
                {studentResult.errores.length > 0 && (
                  <div className="max-h-28 overflow-y-auto rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800">
                    {studentResult.errores.map((msg, i) => (
                      <p key={i}>{msg}</p>
                    ))}
                  </div>
                )}
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={cerrarStudentModal}
                    className="rounded-xl bg-indigo-600 px-4 py-2 text-xs font-bold text-white hover:bg-indigo-700"
                  >
                    Cerrar
                  </button>
                </div>
              </div>
            ) : studentPreview ? (
              <div className="space-y-4">
                <div className="space-y-1 rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm text-slate-700">
                  <p>
                    En este Excel hay <b>{studentPreview.total_estudiantes}</b> estudiante(s) único(s):{" "}
                    <b>{studentPreview.ya_registrados}</b> ya están registrado(s) y{" "}
                    <b className={studentPreview.no_registrados > 0 ? "text-amber-700" : "text-emerald-700"}>
                      {studentPreview.no_registrados}
                    </b>{" "}
                    no están registrado(s).
                  </p>
                  {studentPreview.no_registrados > 0 && studentPreview.notas_sin_estudiante > 0 && (
                    <p>
                      Esos estudiantes tienen <b>{studentPreview.notas_sin_estudiante}</b> nota(s) cargada(s) sin
                      emparejar. ¿Registramos a los {studentPreview.no_registrados} estudiantes nuevos y vinculamos sus
                      notas?
                    </p>
                  )}
                  {studentPreview.no_registrados > 0 && studentPreview.notas_sin_estudiante === 0 && (
                    <p>¿Registramos a los {studentPreview.no_registrados} estudiantes nuevos del archivo?</p>
                  )}
                </div>

                {studentPreview.no_registrados > 0 && (
                  <>
                    <div className="flex flex-wrap gap-1.5">
                      {studentPreview.por_estado.map((x) => (
                        <span
                          key={x.estado}
                          className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-[11px] font-bold text-indigo-700"
                        >
                          {x.estado}: {x.cantidad}
                        </span>
                      ))}
                    </div>
                    <div className="max-h-44 overflow-y-auto rounded-xl border border-slate-200">
                      <table className="w-full text-left text-[11px]">
                        <thead className="bg-slate-50 text-[10px] uppercase text-slate-500">
                          <tr>
                            <th className="px-3 py-2">CI</th>
                            <th className="px-3 py-2">Estudiante</th>
                            <th className="px-3 py-2">Carrera</th>
                            <th className="px-3 py-2">Estado</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {studentPreview.muestra.map((s) => (
                            <tr key={s.ci}>
                              <td className="px-3 py-1.5 font-mono text-slate-600">{s.ci}</td>
                              <td className="px-3 py-1.5 font-semibold text-slate-800">{s.nombre || "—"}</td>
                              <td className="px-3 py-1.5 text-slate-500">{s.carrera}</td>
                              <td className="px-3 py-1.5 text-slate-500">{s.estado}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                    {studentPreview.no_registrados > studentPreview.muestra.length && (
                      <p className="text-[11px] text-slate-400">
                        Mostrando {studentPreview.muestra.length} de {studentPreview.no_registrados} estudiantes no
                        registrados.
                      </p>
                    )}
                  </>
                )}

                <div className="flex justify-end gap-2 pt-1">
                  <button
                    type="button"
                    onClick={cerrarStudentModal}
                    disabled={studentRegistering}
                    className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-bold text-slate-600 hover:bg-slate-50 disabled:opacity-50"
                  >
                    Cancelar
                  </button>
                  {studentPreview.no_registrados > 0 ? (
                    <button
                      type="button"
                      onClick={() => void handleRegistrarEstudiantes()}
                      disabled={studentRegistering}
                      className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-bold text-white hover:bg-indigo-700 disabled:opacity-50"
                    >
                      {studentRegistering && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                      {studentRegistering
                        ? "Registrando..."
                        : `Sí, registrar ${studentPreview.no_registrados} estudiante(s)`}
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={cerrarStudentModal}
                      className="rounded-xl bg-indigo-600 px-4 py-2 text-xs font-bold text-white hover:bg-indigo-700"
                    >
                      Cerrar
                    </button>
                  )}
                </div>
              </div>
            ) : null}
          </div>
        </div>
      )}

      {importando && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-teal-50 text-teal-600">
                  <Loader2 className="h-5 w-5 animate-spin" />
                </div>
                <div>
                  <h3 className="text-base font-black text-slate-900">Importando notas</h3>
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
                <span>{importPct}%</span>
              </div>
              <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                <div
                  className={`h-full rounded-full bg-teal-600 ${
                    importAvance && importAvance.total > 0 ? "transition-all duration-200" : "animate-pulse"
                  }`}
                  style={{ width: `${importAvance && importAvance.total > 0 ? Math.max(importPct, 3) : 15}%` }}
                />
              </div>
              {importAvance && importAvance.total > 0 && (
                <div className="flex items-center justify-between text-[11px] text-slate-500">
                  <span>
                    {importAvance.processed} de {importAvance.total} fila(s)
                  </span>
                  <span>{importAvance.insertados} nota(s) registrada(s)</span>
                </div>
              )}
            </div>

            {importAvance && importAvance.total > 0 && importAvance.processed > 0 && (
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                      Cargando nota de
                    </p>
                    <p className="truncate text-sm font-bold text-slate-800">
                      {importAvance.encontrado
                        ? importAvance.estudiante
                        : importAvance.estudiante
                          ? `${importAvance.estudiante} (no registrado)`
                          : `Estudiante no encontrado (CI ${importAvance.ci})`}
                    </p>
                    <p className="text-xs text-slate-500">CI: {importAvance.ci}</p>
                  </div>
                  <span
                    className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                      importAvance.encontrado
                        ? "bg-emerald-100 text-emerald-700"
                        : "bg-amber-100 text-amber-700"
                    }`}
                  >
                    {importAvance.encontrado ? "Encontrado" : "No encontrado"}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-3 border-t border-slate-200 pt-3 text-xs">
                  <div>
                    <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Asignatura</p>
                    <p className="font-semibold text-slate-800">{importAvance.asignatura}</p>
                    <span
                      className={`mt-1 inline-flex rounded-full px-2 py-0.5 text-[10px] font-bold ${
                        importAvance.asignaturaEncontrada
                          ? "bg-emerald-100 text-emerald-700"
                          : "bg-amber-100 text-amber-700"
                      }`}
                    >
                      {importAvance.asignaturaEncontrada ? "Encontrada" : "No encontrada"}
                    </span>
                  </div>
                  <div>
                    <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Nota</p>
                    <p className="font-mono text-sm font-bold text-slate-800">{importAvance.nota}</p>
                    {importAvance.gestion && (
                      <p className="text-[11px] text-slate-500">Gestión: {importAvance.gestion}</p>
                    )}
                    {importAvance.estado && (
                      <p className="text-[11px] text-slate-500">Estado: {importAvance.estado}</p>
                    )}
                  </div>
                </div>
              </div>
            )}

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
