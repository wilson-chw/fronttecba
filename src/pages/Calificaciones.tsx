import { Award, BookOpen, ChevronDown, Search, CheckCircle2, XCircle, Clock } from "lucide-react";
import { useCallback, useEffect, useState } from "react";

import {
  createCalificacion,
  fetchMisAsignaturas,
  fetchOfertas,
  fetchResumenOferta,
  updateCalificacion,
} from "../api/client";
import { PageHeader } from "../components/PageHeader";
import { useAuth } from "../hooks/AuthProvider";
import type { AsignaturaDocente, OfertaAsignatura, ResumenOfertaItem } from "../types/api";

const PRIMARY = "#dc661f";
const DOCENTE_ROLE = "DOCENTE";

type EditState = Record<number, { valor: string; obs: string; saving: boolean; error: string }>;

function NotaBadge({ aprobado, valor }: { aprobado: boolean | null; valor: number | null }) {
  if (valor === null) return <span style={{ color: "#94a3b8", fontSize: 12, fontWeight: 700 }}>—</span>;
  if (aprobado === true)
    return (
      <span className="flex items-center gap-1" style={{ color: "#16a34a", fontWeight: 700, fontSize: 12 }}>
        <CheckCircle2 size={13} /> APROBADO
      </span>
    );
  if (aprobado === false)
    return (
      <span className="flex items-center gap-1" style={{ color: "#dc2626", fontWeight: 700, fontSize: 12 }}>
        <XCircle size={13} /> REPROBADO
      </span>
    );
  return (
    <span className="flex items-center gap-1" style={{ color: "#b45309", fontWeight: 700, fontSize: 12 }}>
      <Clock size={13} /> PENDIENTE
    </span>
  );
}

function TablaNotas({
  ofertaId,
  canEdit,
}: {
  ofertaId: number;
  canEdit: boolean;
}) {
  const [items, setItems] = useState<ResumenOfertaItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [edit, setEdit] = useState<EditState>({});
  const [search, setSearch] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const data = await fetchResumenOferta(ofertaId);
      setItems(data);
      const initial: EditState = {};
      data.forEach((item) => {
        initial[item.inscripcion_id] = {
          valor: item.valor !== null ? String(item.valor) : "",
          obs: item.observacion ?? "",
          saving: false,
          error: "",
        };
      });
      setEdit(initial);
    } catch {
      setError("No se pudo cargar la lista de estudiantes.");
    } finally {
      setLoading(false);
    }
  }, [ofertaId]);

  useEffect(() => { void load(); }, [load]);

  const handleGuardar = async (item: ResumenOfertaItem) => {
    const state = edit[item.inscripcion_id];
    const val = parseFloat(state.valor);
    if (isNaN(val) || val < 0 || val > 100) {
      setEdit((prev) => ({
        ...prev,
        [item.inscripcion_id]: { ...prev[item.inscripcion_id], error: "Ingresá un valor entre 0 y 100." },
      }));
      return;
    }
    // Al modificar una nota ya existente, el motivo es obligatorio
    if (item.calificacion_id && !state.obs.trim()) {
      setEdit((prev) => ({
        ...prev,
        [item.inscripcion_id]: { ...prev[item.inscripcion_id], error: "El motivo de modificación es obligatorio." },
      }));
      return;
    }
    setEdit((prev) => ({ ...prev, [item.inscripcion_id]: { ...prev[item.inscripcion_id], saving: true, error: "" } }));
    try {
      if (item.calificacion_id) {
        await updateCalificacion(item.calificacion_id, { valor: val, observacion: state.obs });
      } else {
        await createCalificacion({
          inscripcion_id: item.inscripcion_id,
          tipo_nota: "FINAL",
          valor: val,
          observacion: state.obs || null,
        });
      }
      await load();
    } catch {
      setEdit((prev) => ({
        ...prev,
        [item.inscripcion_id]: { ...prev[item.inscripcion_id], saving: false, error: "Error al guardar." },
      }));
    }
  };

  const filtered = items.filter(
    (i) =>
      !search ||
      i.nombre_completo.toLowerCase().includes(search.toLowerCase()) ||
      (i.codigo_estudiante ?? "").toLowerCase().includes(search.toLowerCase()),
  );

  const aprobados = items.filter((i) => i.aprobado === true).length;
  const reprobados = items.filter((i) => i.aprobado === false).length;
  const sinNota = items.filter((i) => i.valor === null).length;

  if (loading) return <p className="py-8 text-center text-sm" style={{ color: "#94a3b8" }}>Cargando...</p>;
  if (error) return <p className="py-4 text-center text-sm font-semibold" style={{ color: "#c0440f" }}>{error}</p>;
  if (items.length === 0)
    return <p className="py-8 text-center text-sm" style={{ color: "#94a3b8" }}>Sin estudiantes matriculados en esta materia.</p>;

  return (
    <div>
      {/* Resumen stats */}
      <div className="mb-4 flex flex-wrap gap-3">
        <span className="rounded-xl px-3 py-1.5 text-xs font-black" style={{ background: "#dcfce7", color: "#166534" }}>
          ✓ {aprobados} aprobados
        </span>
        <span className="rounded-xl px-3 py-1.5 text-xs font-black" style={{ background: "#fee2e2", color: "#991b1b" }}>
          ✗ {reprobados} reprobados
        </span>
        <span className="rounded-xl px-3 py-1.5 text-xs font-black" style={{ background: "#fef9c3", color: "#854d0e" }}>
          ◌ {sinNota} sin nota
        </span>
        <span className="rounded-xl px-3 py-1.5 text-xs font-black" style={{ background: "#f1f5f9", color: "#475569" }}>
          Total: {items.length}
        </span>
      </div>

      {/* Buscador */}
      <div className="relative mb-4">
        <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2" style={{ color: "#94a3b8" }} />
        <input
          type="text"
          placeholder="Buscar estudiante..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="w-full rounded-xl py-2 pl-9 pr-3 text-sm outline-none"
          style={{ background: "#f8fafc", border: "1px solid #e2e8f0", color: "#1e293b" }}
        />
      </div>

      {/* Tabla */}
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr style={{ borderBottom: "2px solid #f1f5f9" }}>
              <th className="pb-2 pr-3 text-left text-xs font-black uppercase tracking-wider" style={{ color: "#94a3b8" }}>#</th>
              <th className="pb-2 pr-3 text-left text-xs font-black uppercase tracking-wider" style={{ color: "#94a3b8" }}>Estudiante</th>
              <th className="pb-2 pr-3 text-left text-xs font-black uppercase tracking-wider" style={{ color: "#94a3b8" }}>Código</th>
              <th className="pb-2 pr-3 text-left text-xs font-black uppercase tracking-wider" style={{ color: "#94a3b8" }}>Nota Final</th>
              <th className="pb-2 pr-3 text-left text-xs font-black uppercase tracking-wider" style={{ color: "#94a3b8" }}>Estado</th>
              {canEdit && <th className="pb-2 pr-3 text-left text-xs font-black uppercase tracking-wider" style={{ color: "#94a3b8" }}>Observación</th>}
              {canEdit && <th className="pb-2 text-left text-xs font-black uppercase tracking-wider" style={{ color: "#94a3b8" }}></th>}
            </tr>
          </thead>
          <tbody>
            {filtered.map((item, idx) => {
              const st = edit[item.inscripcion_id];
              if (!st) return null;
              return (
                <tr key={item.inscripcion_id} style={{ borderBottom: "1px solid #f8fafc" }}>
                  <td className="py-2 pr-3 text-xs font-bold" style={{ color: "#cbd5e1" }}>{idx + 1}</td>
                  <td className="py-2 pr-3 font-semibold" style={{ color: "#1e293b" }}>{item.nombre_completo}</td>
                  <td className="py-2 pr-3 font-mono text-xs" style={{ color: "#64748b" }}>{item.codigo_estudiante ?? "—"}</td>
                  <td className="py-2 pr-3">
                    {canEdit ? (
                      <input
                        type="number"
                        min={0}
                        max={100}
                        step={0.1}
                        value={st.valor}
                        onChange={(e) =>
                          setEdit((prev) => ({
                            ...prev,
                            [item.inscripcion_id]: { ...prev[item.inscripcion_id], valor: e.target.value, error: "" },
                          }))
                        }
                        className="w-20 rounded-lg px-2 py-1 text-sm font-bold outline-none"
                        style={{ border: `1.5px solid ${st.error ? "#ef4444" : "#e2e8f0"}`, color: "#1e293b", background: "#fff" }}
                        placeholder="0–100"
                      />
                    ) : (
                      <span className="font-bold" style={{ color: item.valor !== null ? PRIMARY : "#94a3b8" }}>
                        {item.valor !== null ? item.valor : "—"}
                      </span>
                    )}
                    {st.error && <p className="mt-0.5 text-xs" style={{ color: "#ef4444" }}>{st.error}</p>}
                  </td>
                  <td className="py-2 pr-3">
                    <NotaBadge aprobado={item.aprobado} valor={item.valor} />
                  </td>
                  {canEdit && (
                    <td className="py-2 pr-3">
                      <input
                        type="text"
                        value={st.obs}
                        onChange={(e) =>
                          setEdit((prev) => ({
                            ...prev,
                            [item.inscripcion_id]: { ...prev[item.inscripcion_id], obs: e.target.value },
                          }))
                        }
                        className="w-44 rounded-lg px-2 py-1 text-xs outline-none"
                        style={{
                          border: `1.5px solid ${item.calificacion_id && !st.obs.trim() ? "#fca5a5" : "#e2e8f0"}`,
                          color: "#475569",
                          background: item.calificacion_id ? "#fffbeb" : "#fff",
                        }}
                        placeholder={item.calificacion_id ? "Motivo (obligatorio)..." : "Observación..."}
                      />
                    </td>
                  )}
                  {canEdit && (
                    <td className="py-2">
                      <button
                        type="button"
                        disabled={st.saving || !st.valor}
                        onClick={() => void handleGuardar(item)}
                        className="rounded-xl px-3 py-1 text-xs font-black uppercase tracking-wide transition-opacity disabled:opacity-40"
                        style={{ background: PRIMARY, color: "#fff" }}
                      >
                        {st.saving ? "..." : item.calificacion_id ? "Actualizar" : "Guardar"}
                      </button>
                    </td>
                  )}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function CalificacionesPage() {
  const { user } = useAuth();
  const roleCode = user?.rol_codigo ?? "";
  const isDocente = roleCode === DOCENTE_ROLE;
  const canEdit = isDocente;

  // DOCENTE: lista de sus materias
  const [asignaturas, setAsignaturas] = useState<AsignaturaDocente[]>([]);
  const [expandido, setExpandido] = useState<number | null>(null);

  // ADMIN/ASISTENTE/DIRECCION: selector de oferta
  const [ofertas, setOfertas] = useState<OfertaAsignatura[]>([]);
  const [selectedOferta, setSelectedOferta] = useState<number | null>(null);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    void (async () => {
      setLoading(true);
      setError("");
      try {
        if (isDocente) {
          const a = await fetchMisAsignaturas();
          setAsignaturas(a);
        } else {
          const res = await fetchOfertas({ page: 1, pageSize: 200 });
          setOfertas(res.items);
        }
      } catch {
        setError("No se pudieron cargar los datos.");
      } finally {
        setLoading(false);
      }
    })();
  }, [isDocente]);

  return (
    <section>
      <PageHeader
        eyebrow="Académico"
        title="Notas Finales"
        description={
          isDocente
            ? "Solo vos podés ingresar y modificar notas de tus materias. Al modificar una nota ya registrada, el motivo de cambio es obligatorio."
            : "Consulta de calificaciones finales por materia. La edición es exclusiva del docente asignado a cada materia."
        }
      />

      {error && (
        <div className="mb-4 rounded-xl px-4 py-3 text-sm font-semibold"
          style={{ background: "#fff5f0", color: "#c0440f", border: "1px solid #fcd5bc" }}>
          ⚠ {error}
        </div>
      )}

      {/* ── DOCENTE: lista de materias acordeón ── */}
      {isDocente && (
        <div className="space-y-3">
          {loading && <p className="py-8 text-center text-sm" style={{ color: "#94a3b8" }}>Cargando materias...</p>}
          {!loading && asignaturas.length === 0 && (
            <div className="rounded-2xl px-6 py-12 text-center"
              style={{ background: "#f8fafc", border: "1px dashed #e2e8f0" }}>
              <BookOpen size={36} className="mx-auto mb-3" style={{ color: "#cbd5e1" }} />
              <p className="text-sm font-semibold" style={{ color: "#94a3b8" }}>
                No tenés materias asignadas aún.
              </p>
            </div>
          )}
          {!loading && asignaturas.map((asig) => {
            const isOpen = expandido === asig.asignacion_id;
            return (
              <div key={asig.asignacion_id} className="overflow-hidden rounded-2xl"
                style={{ border: "1px solid #e2e8f0", background: "#fff", boxShadow: "0 2px 8px rgba(0,0,0,0.04)" }}>
                <button
                  type="button"
                  onClick={() => setExpandido(isOpen ? null : asig.asignacion_id)}
                  className="flex w-full items-center justify-between px-5 py-4 text-left"
                  style={{ background: isOpen ? "rgba(220,102,31,0.04)" : "#fff" }}
                >
                  <div>
                    <p className="font-black" style={{ color: "#1e293b" }}>{asig.asignatura_nombre}</p>
                    <p className="text-xs font-semibold" style={{ color: "#64748b" }}>
                      {asig.carrera_nombre} · {asig.periodo_nombre}
                    </p>
                  </div>
                  <ChevronDown
                    size={18}
                    style={{ color: PRIMARY, transform: isOpen ? "rotate(180deg)" : "none", transition: "transform 0.2s" }}
                  />
                </button>
                {isOpen && (
                  <div className="border-t px-5 pb-5 pt-4" style={{ borderColor: "#f1f5f9" }}>
                    <TablaNotas ofertaId={asig.oferta_id} canEdit={canEdit} />
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* ── ADMIN/ASISTENTE/DIRECCION: selector de oferta ── */}
      {!isDocente && (
        <div className="rounded-2xl bg-white p-6" style={{ boxShadow: "0 2px 12px rgba(0,0,0,0.06)", border: "1px solid #f1f5f9" }}>
          <div className="mb-6">
            <label className="mb-1.5 block text-xs font-black uppercase tracking-wider" style={{ color: "#94a3b8" }}>
              Seleccionar oferta / materia
            </label>
            <select
              value={selectedOferta ?? ""}
              onChange={(e) => setSelectedOferta(e.target.value ? Number(e.target.value) : null)}
              className="w-full max-w-md rounded-xl px-3 py-2 text-sm outline-none"
              style={{ border: "1.5px solid #e2e8f0", color: "#1e293b", background: "#f8fafc" }}
            >
              <option value="">— Elegir materia —</option>
              {ofertas.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.asignatura_nombre} · {o.carrera_nombre ?? "Sin carrera"} · {o.periodo_nombre ?? "Sin período"}
                </option>
              ))}
            </select>
          </div>

          {loading && <p className="text-sm" style={{ color: "#94a3b8" }}>Cargando ofertas...</p>}

          {selectedOferta && (
            <div>
              <div className="mb-4 flex items-center gap-2">
                <Award size={16} style={{ color: PRIMARY }} />
                <span className="text-sm font-black uppercase tracking-wider" style={{ color: "#475569" }}>
                  Notas de la materia
                </span>
              </div>
              <TablaNotas ofertaId={selectedOferta} canEdit={canEdit} />
            </div>
          )}

          {!selectedOferta && !loading && (
            <div className="rounded-xl py-10 text-center" style={{ background: "#f8fafc", border: "1px dashed #e2e8f0" }}>
              <Award size={36} className="mx-auto mb-3" style={{ color: "#cbd5e1" }} />
              <p className="text-sm font-semibold" style={{ color: "#94a3b8" }}>
                Seleccioná una materia para ver sus notas.
              </p>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
