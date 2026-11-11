import { useRef, useState } from "react";
import { isAxiosError } from "axios";
import { CheckCircle, FileSpreadsheet, Loader2, TriangleAlert, Upload, XCircle } from "lucide-react";

import { uploadImportFile } from "../api/client";
import type { ImportacionResultado } from "../types/api";

export function ImportarDatos() {
  const inputRef = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<ImportacionResultado | null>(null);
  const [error, setError] = useState("");

  const handleFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFile = e.target.files?.[0] ?? null;
    setFile(selectedFile);
    setResult(null);
    setError("");
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    const droppedFile = e.dataTransfer.files?.[0] ?? null;
    if (droppedFile && (droppedFile.name.endsWith(".xlsx") || droppedFile.name.endsWith(".xls"))) {
      setFile(droppedFile);
      setResult(null);
      setError("");
    }
  };

  const handleImportar = async () => {
    if (!file) return;
    setLoading(true);
    setError("");
    setResult(null);

    try {
      const data = await uploadImportFile(file);
      setResult(data);
    } catch (e: unknown) {
      if (isAxiosError(e)) {
        const status = e.response?.status;
        const detail = e.response?.data?.detail;

        if (status === 401) setError("Tu sesión expiró. Inicia sesión nuevamente.");
        else if (status === 403) setError("Tu rol no tiene permisos para importar archivos.");
        else if (status === 413) setError("El archivo supera el límite permitido de 20 MB.");
        else if (status === 422) setError("El archivo no cumple el formato esperado para la importación.");
        else if (status === 500) setError("La importación falló en el servidor. Revisa el archivo e intenta de nuevo.");
        else setError(detail ?? e.message ?? "Error desconocido");
      } else {
        setError(e instanceof Error ? e.message : "Error desconocido");
      }
    } finally {
      setLoading(false);
    }
  };

  const tipoColor: Record<string, string> = {
    MODULAR: "#0ea5e9",
    SEMESTRAL: "#8b5cf6",
    ANUAL: "#10b981",
    DESCONOCIDO: "#94a3b8",
  };

  return (
    <section className="mt-8">
      <div className="mb-4">
        <h2 className="text-sm font-black uppercase tracking-[0.15em]" style={{ color: "#0f172a" }}>
          Importar datos desde Excel
        </h2>
        <p className="mt-1 text-xs text-slate-500">
          Subí los archivos MODULAR, SEMESTRAL o ANUAL para cargar estudiantes, carreras, asignaturas y asistencias.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <div
          onDrop={handleDrop}
          onDragOver={(e) => e.preventDefault()}
          className="rounded-2xl bg-white p-6"
          style={{ boxShadow: "0 2px 12px rgba(0,0,0,0.06)", border: "1px solid #f1f5f9" }}
        >
          <div
            onClick={() => inputRef.current?.click()}
            className="flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed py-10 transition-colors"
            style={{
              borderColor: file ? "#dc661f" : "#e2e8f0",
              background: file ? "rgba(220,102,31,0.03)" : "#f8fafc",
            }}
          >
            <FileSpreadsheet className="mb-3 h-10 w-10" style={{ color: file ? "#dc661f" : "#94a3b8" }} />
            {file ? (
              <>
                <p className="text-sm font-bold text-slate-700">{file.name}</p>
                <p className="mt-1 text-xs text-slate-400">
                  {(file.size / 1024 / 1024).toFixed(2)} MB - click para cambiar
                </p>
              </>
            ) : (
              <>
                <p className="text-sm font-semibold text-slate-600">Arrastrá el Excel aquí</p>
                <p className="mt-1 text-xs text-slate-400">o click para seleccionar (.xlsx)</p>
              </>
            )}
          </div>

          <input
            ref={inputRef}
            type="file"
            accept=".xlsx,.xls"
            className="hidden"
            onChange={handleFile}
          />

          <button
            type="button"
            onClick={() => void handleImportar()}
            disabled={!file || loading}
            className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl py-2.5 text-sm font-black uppercase tracking-widest text-white transition-all disabled:cursor-not-allowed disabled:opacity-40"
            style={{ background: loading ? "#94a3b8" : "#dc661f" }}
          >
            {loading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Importando...
              </>
            ) : (
              <>
                <Upload className="h-4 w-4" />
                Importar
              </>
            )}
          </button>

          {error && (
            <div
              className="mt-3 rounded-xl px-4 py-3 text-sm font-medium"
              style={{ background: "#fff5f0", color: "#c0440f", border: "1px solid #fcd5bc" }}
            >
              Advertencia: {error}
            </div>
          )}

          <div className="mt-5 space-y-2">
            <p className="text-xs font-bold uppercase tracking-wider text-slate-400">Archivos esperados</p>
            {[
              { tipo: "MODULAR", desc: "RAX, ENF - Rayos X, Enfermería" },
              { tipo: "SEMESTRAL", desc: "FIS, AUT, CCI, ELE, ING" },
              { tipo: "ANUAL", desc: "COM, CON, MCA, ADM, DIS, SIS" },
            ].map(({ tipo, desc }) => (
              <div key={tipo} className="flex items-center gap-2">
                <span
                  className="rounded-full px-2 py-0.5 text-xs font-black text-white"
                  style={{ background: tipoColor[tipo] }}
                >
                  {tipo}
                </span>
                <span className="text-xs text-slate-500">{desc}</span>
              </div>
            ))}
          </div>
        </div>

        <div
          className="rounded-2xl bg-white p-6"
          style={{ boxShadow: "0 2px 12px rgba(0,0,0,0.06)", border: "1px solid #f1f5f9" }}
        >
          <h3 className="mb-4 text-sm font-black uppercase tracking-[0.15em] text-slate-700">Resultado</h3>

          {!result && !loading && (
            <div className="flex h-48 items-center justify-center">
              <p className="text-sm text-slate-400">Seleccioná un archivo y presioná Importar.</p>
            </div>
          )}

          {loading && (
            <div className="flex h-48 flex-col items-center justify-center gap-3">
              <Loader2 className="h-8 w-8 animate-spin text-orange-500" />
              <p className="text-sm font-medium text-slate-500">Procesando datos...</p>
              <p className="text-xs text-slate-400">Esto puede tardar unos segundos.</p>
            </div>
          )}

          {result && (
            <div className="space-y-4">
              <div className="flex items-center gap-3">
                <span
                  className="rounded-full px-3 py-1 text-xs font-black text-white"
                  style={{ background: tipoColor[result.tipo] ?? "#94a3b8" }}
                >
                  {result.tipo}
                </span>
                {result.ok ? (
                  <span className="flex items-center gap-1 text-sm font-bold text-emerald-600">
                    <CheckCircle className="h-4 w-4" /> Importado correctamente
                  </span>
                ) : (
                  <span className="flex items-center gap-1 text-sm font-bold text-red-500">
                    <XCircle className="h-4 w-4" /> Importación con errores
                  </span>
                )}
              </div>

              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                {[
                  { label: "Carreras", value: result.carreras },
                  { label: "Asignaturas", value: result.asignaturas },
                  { label: "Estudiantes", value: result.estudiantes },
                  { label: "Inscripciones", value: result.inscripciones },
                  { label: "Asistencias", value: result.asistencias },
                ].map(({ label, value }) => (
                  <div
                    key={label}
                    className="rounded-xl p-3 text-center"
                    style={{ background: "#f8fafc", border: "1px solid #f1f5f9" }}
                  >
                    <p
                      className="text-2xl font-black"
                      style={{ color: value > 0 ? "#dc661f" : "#94a3b8" }}
                    >
                      {value.toLocaleString()}
                    </p>
                    <p className="mt-0.5 text-xs font-semibold text-slate-500">{label}</p>
                  </div>
                ))}
              </div>

              {result.advertencias.length > 0 && (
                <div className="rounded-xl p-3" style={{ background: "#fffbeb", border: "1px solid #fde68a" }}>
                  <p className="mb-1 flex items-center gap-1 text-xs font-bold text-amber-700">
                    <TriangleAlert className="h-3.5 w-3.5" />
                    {result.advertencias.length} advertencia(s)
                  </p>
                  <ul className="max-h-24 overflow-y-auto space-y-0.5">
                    {result.advertencias.slice(0, 10).map((warning, index) => (
                      <li key={index} className="text-xs text-amber-700">{warning}</li>
                    ))}
                    {result.advertencias.length > 10 && (
                      <li className="text-xs text-amber-500">...y {result.advertencias.length - 10} más</li>
                    )}
                  </ul>
                </div>
              )}

              {result.errores.length > 0 && (
                <div className="rounded-xl p-3" style={{ background: "#fff5f0", border: "1px solid #fcd5bc" }}>
                  <p className="mb-1 flex items-center gap-1 text-xs font-bold text-red-600">
                    <XCircle className="h-3.5 w-3.5" />
                    {result.errores.length} error(es)
                  </p>
                  <ul className="max-h-24 overflow-y-auto space-y-0.5">
                    {result.errores.map((issue, index) => (
                      <li key={index} className="text-xs text-red-600">{issue}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
