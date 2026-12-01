import { useCallback, useEffect, useState } from "react";
import { CalendarCheck2, Plus, Search, Trash2 } from "lucide-react";
import { api } from "../api/client";
import { PageHeader } from "../components/PageHeader";

interface LicenciaItem {
  id: number;
  estudiante_id: number;
  estudiante_nombre: string;
  codigo_estudiante?: string | null;
  fecha_inicio: string;
  fecha_fin: string;
  motivo: string;
  documento_adjunto?: string | null;
  activo: boolean;
  creado_en: string;
}

interface EstudianteOption {
  id: number;
  nombre_completo: string;
  cedula_identidad?: string | null;
  codigo_estudiante?: string | null;
}

export function LicenciasPage() {
  const [feedback, setFeedback] = useState<{ msg: string; type: "success" | "error" } | null>(null);
  const showToast = useCallback((msg: string, type: "success" | "error") => {
    setFeedback({ msg, type });
    setTimeout(() => setFeedback(null), 4000);
  }, []);
  const [licencias, setLicencias] = useState<LicenciaItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [fechaFiltro, setFechaFiltro] = useState("");

  // Modal / Form state
  const [showForm, setShowForm] = useState(false);
  const [studentQuery, setStudentQuery] = useState("");
  const [studentResults, setStudentResults] = useState<EstudianteOption[]>([]);
  const [selectedStudent, setSelectedStudent] = useState<EstudianteOption | null>(null);
  const [fechaInicio, setFechaInicio] = useState(() => new Date().toISOString().slice(0, 10));
  const [fechaFin, setFechaFin] = useState(() => new Date().toISOString().slice(0, 10));
  const [motivo, setMotivo] = useState("Salud");
  const [documentoAdjunto, setDocumentoAdjunto] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const loadLicencias = useCallback(async () => {
    setLoading(true);
    try {
      const params: Record<string, string> = {};
      if (fechaFiltro) params.fecha = fechaFiltro;
      const res = await api.get<LicenciaItem[]>("/sesiones/licencias", { params });
      setLicencias(res.data || []);
    } catch {
      showToast("Error al cargar las licencias.", "error");
    } finally {
      setLoading(false);
    }
  }, [fechaFiltro, showToast]);

  useEffect(() => {
    void loadLicencias();
  }, [loadLicencias]);

  useEffect(() => {
    const q = studentQuery.trim();
    if (q.length < 2) {
      setStudentResults([]);
      return;
    }
    const timer = setTimeout(async () => {
      try {
        const res = await api.get<{ items: EstudianteOption[] }>("/estudiantes", {
          params: { q, page: 1, page_size: 10 },
        });
        setStudentResults(res.data?.items || []);
      } catch {
        setStudentResults([]);
      }
    }, 250);
    return () => clearTimeout(timer);
  }, [studentQuery]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedStudent) {
      showToast("Selecciona un estudiante.", "error");
      return;
    }
    if (fechaFin < fechaInicio) {
      showToast("La fecha de fin no puede ser menor a la fecha de inicio.", "error");
      return;
    }
    setSubmitting(true);
    try {
      await api.post("/sesiones/licencias", {
        estudiante_id: selectedStudent.id,
        fecha_inicio: fechaInicio,
        fecha_fin: fechaFin,
        motivo: motivo.trim() || "Permiso",
        documento_adjunto: documentoAdjunto.trim() || null,
      });
      showToast("Licencia registrada. Las faltas previas en ese rango fueron justificadas.", "success");
      setShowForm(false);
      setSelectedStudent(null);
      setStudentQuery("");
      setDocumentoAdjunto("");
      await loadLicencias();
    } catch (err: any) {
      showToast(err?.response?.data?.detail || "No se pudo registrar la licencia.", "error");
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (id: number) => {
    try {
      await api.delete(`/sesiones/licencias/${id}`);
      showToast("Licencia anulada.", "success");
      await loadLicencias();
    } catch {
      showToast("Error al anular la licencia.", "error");
    }
  };

  const filtered = licencias.filter((l) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      l.estudiante_nombre.toLowerCase().includes(q) ||
      (l.codigo_estudiante || "").toLowerCase().includes(q) ||
      l.motivo.toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Control Académico"
        title="Licencias y Permisos"
        description="Registra permisos anticipados o justifica faltas por salud, bloqueo u otros motivos."
        action={
          <button
            type="button"
            onClick={() => setShowForm((v) => !v)}
            className="inline-flex items-center gap-2 rounded-xl bg-teal-600 px-4 py-2.5 text-sm font-bold text-white shadow-sm hover:bg-teal-700"
          >
            <Plus className="h-4 w-4" />
            Nueva Licencia
          </button>
        }
      />

      {feedback && (
        <div
          className={`rounded-xl border px-4 py-3 text-sm font-medium ${
            feedback.type === "success"
              ? "border-emerald-200 bg-emerald-50 text-emerald-800"
              : "border-red-200 bg-red-50 text-red-800"
          }`}
        >
          {feedback.msg}
        </div>
      )}

      {showForm && (
        <form
          onSubmit={handleSubmit}
          className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-4"
        >
          <div className="flex items-center gap-2 text-sm font-bold text-slate-800">
            <CalendarCheck2 className="h-4 w-4 text-teal-600" />
            Registrar Licencia / Permiso
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div className="relative">
              <label className="mb-1 block text-xs font-semibold text-slate-600">
                Estudiante (nombre, CI o código)
              </label>
              {selectedStudent ? (
                <div className="flex items-center justify-between rounded-xl border border-teal-200 bg-teal-50 px-3 py-2 text-sm">
                  <span className="font-semibold text-teal-900">
                    {selectedStudent.nombre_completo}{" "}
                    <span className="text-xs text-teal-700">
                      ({selectedStudent.cedula_identidad || selectedStudent.codigo_estudiante || "S/D"})
                    </span>
                  </span>
                  <button
                    type="button"
                    onClick={() => setSelectedStudent(null)}
                    className="text-xs font-bold text-teal-700 hover:underline"
                  >
                    Cambiar
                  </button>
                </div>
              ) : (
                <>
                  <input
                    type="text"
                    value={studentQuery}
                    onChange={(e) => setStudentQuery(e.target.value)}
                    placeholder="Buscar estudiante..."
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-teal-500"
                  />
                  {studentResults.length > 0 && (
                    <div className="absolute z-20 mt-1 max-h-48 w-full overflow-y-auto rounded-xl border border-slate-200 bg-white shadow-lg">
                      {studentResults.map((st) => (
                        <button
                          key={st.id}
                          type="button"
                          onClick={() => {
                            setSelectedStudent(st);
                            setStudentResults([]);
                          }}
                          className="flex w-full items-center justify-between px-3 py-2 text-left text-sm hover:bg-slate-50"
                        >
                          <span className="font-medium text-slate-800">{st.nombre_completo}</span>
                          <span className="text-xs text-slate-400">
                            {st.cedula_identidad || st.codigo_estudiante || ""}
                          </span>
                        </button>
                      ))}
                    </div>
                  )}
                </>
              )}
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">Motivo</label>
              <select
                value={motivo}
                onChange={(e) => setMotivo(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-teal-500"
              >
                <option value="Salud">Salud / Certificado médico</option>
                <option value="Bloqueo">Bloqueo / Transporte</option>
                <option value="Personal">Motivo personal / familiar</option>
                <option value="Institucional">Comisión / Actividad institucional</option>
                <option value="Otro">Otro</option>
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">Fecha inicio</label>
              <input
                type="date"
                value={fechaInicio}
                onChange={(e) => setFechaInicio(e.target.value)}
                required
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-teal-500"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">Fecha fin</label>
              <input
                type="date"
                value={fechaFin}
                onChange={(e) => setFechaFin(e.target.value)}
                required
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-teal-500"
              />
            </div>

            <div className="md:col-span-2">
              <label className="mb-1 block text-xs font-semibold text-slate-600">
                Observación / Respaldo (opcional)
              </label>
              <input
                type="text"
                value={documentoAdjunto}
                onChange={(e) => setDocumentoAdjunto(e.target.value)}
                placeholder="Ej. Certificado médico N° 123 o detalle del permiso"
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-teal-500"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-50"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded-xl bg-teal-600 px-4 py-2 text-sm font-bold text-white hover:bg-teal-700 disabled:opacity-50"
            >
              {submitting ? "Guardando..." : "Guardar Licencia"}
            </button>
          </div>
        </form>
      )}

      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm space-y-4">
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative flex-1 min-w-[220px]">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filtrar por estudiante, código o motivo..."
              className="w-full rounded-xl border border-slate-200 pl-9 pr-3 py-2 text-sm outline-none focus:border-teal-500"
            />
          </div>
          <input
            type="date"
            value={fechaFiltro}
            onChange={(e) => setFechaFiltro(e.target.value)}
            className="rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-teal-500"
          />
          {fechaFiltro && (
            <button
              type="button"
              onClick={() => setFechaFiltro("")}
              className="text-xs font-semibold text-slate-500 hover:text-slate-800"
            >
              Limpiar fecha
            </button>
          )}
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-bold uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-3 py-2.5">Estudiante</th>
                <th className="px-3 py-2.5">Desde</th>
                <th className="px-3 py-2.5">Hasta</th>
                <th className="px-3 py-2.5">Motivo</th>
                <th className="px-3 py-2.5">Respaldo</th>
                <th className="px-3 py-2.5 text-center">Acción</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={6} className="px-3 py-8 text-center text-slate-400">
                    Cargando licencias...
                  </td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-3 py-8 text-center text-slate-400">
                    No hay licencias registradas.
                  </td>
                </tr>
              ) : (
                filtered.map((lic) => (
                  <tr key={lic.id} className="hover:bg-slate-50/70">
                    <td className="px-3 py-2.5">
                      <p className="font-semibold text-slate-800">{lic.estudiante_nombre}</p>
                      <p className="text-xs text-slate-400">{lic.codigo_estudiante || "S/C"}</p>
                    </td>
                    <td className="px-3 py-2.5 font-mono text-xs text-slate-700">{lic.fecha_inicio}</td>
                    <td className="px-3 py-2.5 font-mono text-xs text-slate-700">{lic.fecha_fin}</td>
                    <td className="px-3 py-2.5">
                      <span className="inline-flex rounded-full bg-teal-50 px-2.5 py-0.5 text-xs font-bold text-teal-700">
                        {lic.motivo}
                      </span>
                    </td>
                    <td className="px-3 py-2.5 text-xs text-slate-600">{lic.documento_adjunto || "—"}</td>
                    <td className="px-3 py-2.5 text-center">
                      <button
                        type="button"
                        onClick={() => handleDelete(lic.id)}
                        title="Anular licencia"
                        className="inline-flex rounded-lg p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
