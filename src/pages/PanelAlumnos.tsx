import { useEffect, useState } from "react";
import { fetchCarrerasLista, fetchHorarioEstudiante, fetchPanelAlumnos, fetchPeriodosLista } from "../api/client";
import type { HorarioAlumnoItem } from "../api/client";
import type { Carrera, PanelAlumnoItem, PanelAlumnosResponse, PeriodoAcademico } from "../types/api";

const DIAS: Record<number, string> = {
  1: "Lunes", 2: "Martes", 3: "Miércoles", 4: "Jueves", 5: "Viernes", 6: "Sábado", 7: "Domingo",
};

type Tab = "nuevos" | "antiguos" | "sin_materias";

export function PanelAlumnosPage() {
  const [periodos, setPeriodos] = useState<PeriodoAcademico[]>([]);
  const [carreras, setCarreras] = useState<Carrera[]>([]);
  const [periodoId, setPeriodoId] = useState<number | "">("");
  const [carreraId, setCarreraId] = useState<number | "">("");
  const [data, setData] = useState<PanelAlumnosResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [tab, setTab] = useState<Tab>("nuevos");
  const [search, setSearch] = useState("");

  // Modal horario alumno
  const [modalAlumno, setModalAlumno] = useState<PanelAlumnoItem | null>(null);
  const [horarioData, setHorarioData] = useState<HorarioAlumnoItem[]>([]);
  const [horarioLoading, setHorarioLoading] = useState(false);

  useEffect(() => {
    Promise.all([fetchPeriodosLista(), fetchCarrerasLista()]).then(([p, c]) => {
      setPeriodos(p);
      setCarreras(c);
    });
  }, []);

  useEffect(() => {
    if (!periodoId) { setData(null); return; }
    setLoading(true);
    setError(null);
    fetchPanelAlumnos({
      periodo_academico_id: Number(periodoId),
      carrera_id: carreraId ? Number(carreraId) : null,
    })
      .then(setData)
      .catch(() => setError("Error al cargar el panel."))
      .finally(() => setLoading(false));
  }, [periodoId, carreraId]);

  const nuevos = data?.con_materias.filter((a) => a.es_nuevo) ?? [];
  const antiguos = data?.con_materias.filter((a) => !a.es_nuevo) ?? [];
  const sinMaterias = data?.sin_materias ?? [];

  function verHorario(alumno: PanelAlumnoItem) {
    setModalAlumno(alumno);
    setHorarioData([]);
    if (!periodoId) return;
    setHorarioLoading(true);
    fetchHorarioEstudiante(alumno.estudiante_id, Number(periodoId))
      .then(setHorarioData)
      .catch(() => setHorarioData([]))
      .finally(() => setHorarioLoading(false));
  }

  const filterList = (list: PanelAlumnoItem[]) =>
    search
      ? list.filter((a) =>
          a.nombre_completo.toLowerCase().includes(search.toLowerCase()) ||
          (a.cedula_identidad ?? "").includes(search)
        )
      : list;

  const activeList: PanelAlumnoItem[] =
    tab === "nuevos" ? filterList(nuevos) :
    tab === "antiguos" ? filterList(antiguos) :
    filterList(sinMaterias);

  return (
    <div style={{ padding: "28px 32px", maxWidth: 1000, margin: "0 auto" }}>
      <h1 style={{ fontSize: 22, fontWeight: 800, color: "#0f172a", margin: "0 0 6px" }}>
        Panel de Alumnos
      </h1>
      <p style={{ margin: "0 0 24px", color: "#64748b", fontSize: 13 }}>
        Visualizá el estado de matrícula por período: nuevos, antiguos y quienes aún no se matricularon.
      </p>

      {/* Filtros */}
      <div style={{ display: "flex", gap: 12, flexWrap: "wrap", marginBottom: 20 }}>
        <select value={periodoId} onChange={(e) => { setPeriodoId(e.target.value ? Number(e.target.value) : ""); setCarreraId(""); }} style={selectStyle}>
          <option value="">— Período —</option>
          {periodos.map((p) => <option key={p.id} value={p.id}>{p.nombre}</option>)}
        </select>
        <select value={carreraId} onChange={(e) => setCarreraId(e.target.value ? Number(e.target.value) : "")} style={selectStyle} disabled={!periodoId}>
          <option value="">— Carrera (todas) —</option>
          {carreras.map((c) => <option key={c.id} value={c.id}>{c.nombre}</option>)}
        </select>
        {data && (
          <input
            placeholder="Buscar alumno o CI…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            style={{ ...selectStyle, minWidth: 200 }}
          />
        )}
      </div>

      {!periodoId && <EmptyState icon="📅">Elegí un período para ver el panel</EmptyState>}
      {periodoId && loading && <EmptyState icon="⏳">Cargando…</EmptyState>}
      {periodoId && !loading && error && <EmptyState icon="⚠️" danger>{error}</EmptyState>}

      {data && !loading && (
        <>
          {/* Stats */}
          <div style={{ display: "flex", gap: 12, marginBottom: 24, flexWrap: "wrap" }}>
            <StatCard label="Con materias (Nuevos)" value={nuevos.length} color="#16a34a" bg="#f0fdf4" border="#bbf7d0" />
            <StatCard label="Con materias (Antiguos)" value={antiguos.length} color="#2563eb" bg="#eff6ff" border="#bfdbfe" />
            <StatCard label="Sin materias (retorno pendiente)" value={sinMaterias.length} color="#d97706" bg="#fffbeb" border="#fde68a" />
            <StatCard label="Total matriculados" value={data.con_materias.length} color="#475569" bg="#f8fafc" border="#e2e8f0" />
          </div>

          {/* Tabs */}
          <div style={{ display: "flex", gap: 2, marginBottom: 20, borderBottom: "2px solid #f1f5f9" }}>
            <TabBtn active={tab === "nuevos"} count={nuevos.length} color="#16a34a" onClick={() => { setTab("nuevos"); setSearch(""); }}>
              Nuevos
            </TabBtn>
            <TabBtn active={tab === "antiguos"} count={antiguos.length} color="#2563eb" onClick={() => { setTab("antiguos"); setSearch(""); }}>
              Antiguos
            </TabBtn>
            <TabBtn active={tab === "sin_materias"} count={sinMaterias.length} color="#d97706" onClick={() => { setTab("sin_materias"); setSearch(""); }}>
              Sin materias
            </TabBtn>
          </div>

          {/* Descripción de la tab */}
          <p style={{ fontSize: 12.5, color: "#64748b", margin: "0 0 14px" }}>
            {tab === "nuevos" && "Alumnos que se matricularon por primera vez este período (sin historial previo)."}
            {tab === "antiguos" && "Alumnos que ya tenían inscripciones en períodos anteriores y se re-matricularon."}
            {tab === "sin_materias" && "Alumnos con historial en el sistema que aún no tienen materias activas en este período."}
          </p>

          {activeList.length === 0 && (
            <EmptyState icon="📭">
              {search ? "Sin resultados para esa búsqueda." : "No hay alumnos en esta sección."}
            </EmptyState>
          )}

          {activeList.length > 0 && (
            <div style={{ border: "1px solid #e2e8f0", borderRadius: 12, overflow: "hidden" }}>
              <table style={{ width: "100%", borderCollapse: "collapse" }}>
                <thead>
                  <tr style={{ background: "#f8fafc" }}>
                    <th style={thStyle}>#</th>
                    <th style={thStyle}>Alumno</th>
                    <th style={thStyle}>CI</th>
                    <th style={thStyle}>Pensum</th>
                    {tab !== "sin_materias" && <th style={thStyle}>Materias ({activeList.reduce((s, a) => s + a.materias_count, 0)} total)</th>}
                  </tr>
                </thead>
                <tbody>
                  {activeList.map((alumno, idx) => (
                    <tr key={alumno.estudiante_id} style={{ borderTop: idx === 0 ? "none" : "1px solid #f1f5f9" }}>
                      <td style={{ ...tdStyle, color: "#94a3b8", fontSize: 12, width: 40 }}>{idx + 1}</td>
                      <td style={tdStyle}>
                        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                          <div>
                            <div style={{ fontWeight: 700, color: "#0f172a", fontSize: 13 }}>
                              {alumno.nombre_completo}
                            </div>
                            {tab !== "sin_materias" && (
                              <div style={{ fontSize: 11.5, color: "#64748b", marginTop: 2 }}>
                                {alumno.materias_count} materia{alumno.materias_count !== 1 ? "s" : ""}
                              </div>
                            )}
                          </div>
                          <button
                            type="button"
                            onClick={() => verHorario(alumno)}
                            title="Ver horario del alumno"
                            style={{
                              padding: "3px 10px", borderRadius: 6, border: "1px solid #e2e8f0",
                              background: "#f8fafc", color: "#475569", fontSize: 11, fontWeight: 700,
                              cursor: "pointer", whiteSpace: "nowrap",
                            }}
                          >
                            Horario
                          </button>
                        </div>
                      </td>
                      <td style={{ ...tdStyle, color: "#475569", fontSize: 12.5 }}>
                        {alumno.cedula_identidad ?? "—"}
                      </td>
                      <td style={tdStyle}>
                        {alumno.anio_pensum ? (
                          <span style={{
                            display: "inline-block", padding: "2px 8px", borderRadius: 20, fontSize: 11, fontWeight: 700,
                            background: alumno.anio_pensum >= 2025 ? "#eff6ff" : "#f0fdf4",
                            color: alumno.anio_pensum >= 2025 ? "#2563eb" : "#15803d",
                            border: `1px solid ${alumno.anio_pensum >= 2025 ? "#bfdbfe" : "#bbf7d0"}`,
                          }}>
                            {alumno.anio_pensum}
                          </span>
                        ) : <span style={{ color: "#cbd5e1", fontSize: 12 }}>—</span>}
                      </td>
                      {tab !== "sin_materias" && (
                        <td style={tdStyle}>
                          <div style={{ display: "flex", flexWrap: "wrap", gap: 4 }}>
                            {alumno.materias.map((m) => (
                              <span key={m} style={materiaBadgeStyle}>{m}</span>
                            ))}
                          </div>
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {activeList.length > 0 && (
            <div style={{ marginTop: 10, textAlign: "right", fontSize: 12, color: "#94a3b8" }}>
              {activeList.length} alumno{activeList.length !== 1 ? "s" : ""}
              {search && ` (filtrado de ${tab === "nuevos" ? nuevos.length : tab === "antiguos" ? antiguos.length : sinMaterias.length})`}
            </div>
          )}
        </>
      )}
      {/* ─── Modal: horario del alumno ─────────────────────────────────── */}
      {modalAlumno && (
        <div
          style={{
            position: "fixed", inset: 0, background: "rgba(15,23,42,0.5)",
            display: "flex", alignItems: "center", justifyContent: "center", zIndex: 1000,
          }}
          onClick={(e) => e.target === e.currentTarget && setModalAlumno(null)}
        >
          <div style={{
            background: "#fff", borderRadius: 16, padding: "28px 32px",
            width: 480, maxWidth: "92vw", boxShadow: "0 20px 60px rgba(0,0,0,0.2)",
            maxHeight: "80vh", overflowY: "auto",
          }}>
            <p style={{ margin: "0 0 4px", fontSize: 16, fontWeight: 800, color: "#0f172a" }}>
              Horario del alumno
            </p>
            <p style={{ margin: "0 0 20px", fontSize: 12.5, color: "#64748b" }}>
              {modalAlumno.nombre_completo}
            </p>

            {horarioLoading && (
              <p style={{ textAlign: "center", color: "#94a3b8", fontSize: 13 }}>Cargando…</p>
            )}

            {!horarioLoading && horarioData.length === 0 && (
              <p style={{ textAlign: "center", color: "#94a3b8", fontSize: 13, padding: "20px 0" }}>
                Sin horarios asignados en este período.
              </p>
            )}

            {!horarioLoading && horarioData.map((m) => (
              <div key={m.asignatura_nombre} style={{
                marginBottom: 16, padding: "14px 16px", borderRadius: 10,
                border: "1px solid #e2e8f0", background: "#f8fafc",
              }}>
                <div style={{ fontWeight: 800, color: "#0f172a", fontSize: 13, marginBottom: 4 }}>
                  {m.asignatura_nombre}
                </div>
                <div style={{ fontSize: 11.5, color: "#64748b", marginBottom: 8 }}>
                  {[m.turno_nombre, m.grupo_nombre, m.docente_nombre || "Sin docente"].filter(Boolean).join(" · ")}
                </div>
                {m.horarios.length === 0 ? (
                  <span style={{ fontSize: 11.5, color: "#f59e0b" }}>Sin horario asignado</span>
                ) : (
                  <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                    {m.horarios.map((h, i) => (
                      <span key={i} style={{
                        display: "inline-flex", alignItems: "center", gap: 4,
                        padding: "3px 10px", borderRadius: 20,
                        background: "#eff6ff", color: "#1d4ed8",
                        fontSize: 11.5, fontWeight: 700, border: "1px solid #bfdbfe",
                      }}>
                        {DIAS[h.dia_semana]} {h.hora_inicio.slice(0, 5)}–{h.hora_fin.slice(0, 5)}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            ))}

            <div style={{ display: "flex", justifyContent: "flex-end", marginTop: 8 }}>
              <button
                type="button"
                onClick={() => setModalAlumno(null)}
                style={{
                  padding: "9px 20px", borderRadius: 8, border: "1px solid #e2e8f0",
                  background: "#fff", color: "#64748b", fontSize: 13, fontWeight: 700, cursor: "pointer",
                }}
              >
                Cerrar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function StatCard({ label, value, color, bg, border }: { label: string; value: number; color: string; bg: string; border: string }) {
  return (
    <div style={{
      flex: "1 1 180px", minWidth: 160, padding: "14px 18px", borderRadius: 12,
      background: bg, border: `1px solid ${border}`,
    }}>
      <div style={{ fontSize: 28, fontWeight: 900, color, lineHeight: 1 }}>{value}</div>
      <div style={{ fontSize: 11.5, color: "#64748b", marginTop: 4 }}>{label}</div>
    </div>
  );
}

function TabBtn({ active, count, color, onClick, children }: {
  active: boolean; count: number; color: string; onClick: () => void; children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      style={{
        padding: "10px 18px", border: "none", cursor: "pointer", fontSize: 13, fontWeight: 700,
        background: "transparent", color: active ? color : "#94a3b8",
        borderBottom: active ? `2.5px solid ${color}` : "2.5px solid transparent",
        transition: "color 0.15s, border-color 0.15s", display: "flex", alignItems: "center", gap: 6,
      }}
    >
      {children}
      <span style={{
        background: active ? color : "#e2e8f0",
        color: active ? "#fff" : "#64748b",
        borderRadius: 12, padding: "1px 7px", fontSize: 11, fontWeight: 800,
      }}>
        {count}
      </span>
    </button>
  );
}

function EmptyState({ icon, children, danger }: { icon: string; children: React.ReactNode; danger?: boolean }) {
  return (
    <div style={{
      textAlign: "center", padding: "48px 24px", borderRadius: 12, fontSize: 14,
      color: danger ? "#dc2626" : "#94a3b8",
      background: danger ? "#fef2f2" : "#f8fafc",
      border: `1px solid ${danger ? "#fecaca" : "#f1f5f9"}`,
    }}>
      <span style={{ fontSize: 36, display: "block", marginBottom: 8 }}>{icon}</span>
      {children}
    </div>
  );
}

const selectStyle: React.CSSProperties = {
  padding: "8px 12px", border: "1px solid #e2e8f0", borderRadius: 8,
  fontSize: 13, background: "#fff", color: "#0f172a", outline: "none", cursor: "pointer",
};
const thStyle: React.CSSProperties = {
  padding: "10px 14px", textAlign: "left", fontSize: 11, fontWeight: 700,
  color: "#64748b", letterSpacing: "0.05em", textTransform: "uppercase",
  borderBottom: "1px solid #e2e8f0",
};
const tdStyle: React.CSSProperties = { padding: "11px 14px", verticalAlign: "middle" };
const materiaBadgeStyle: React.CSSProperties = {
  display: "inline-block", padding: "2px 8px", borderRadius: 20,
  background: "#f1f5f9", color: "#334155",
  fontSize: 11, fontWeight: 600, border: "1px solid #e2e8f0",
};
