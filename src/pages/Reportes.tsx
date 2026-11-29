import { useEffect, useRef, useState } from "react";
import { Download, Loader2, AlertTriangle, FileText, Users, BookOpen, GraduationCap, LayoutDashboard, Info } from "lucide-react";
import {
  fetchGerencialCarreras,
  fetchGerencialModalidades,
  fetchReporteFacultad,
  downloadReporteAsistenciasPdf,
  downloadReporteMatriculacionesPdf,
  downloadReportePadronPdf,
  downloadReporteMallaPdf,
  fetchCarrerasLista,
  fetchPeriodosLista,
} from "../api/client";
import { PageHeader } from "../components/PageHeader";
import { DashboardAcademico } from "../components/DashboardAcademico";
import type { GerencialCarrera, GerencialModalidad, Carrera, PeriodoAcademico } from "../types/api";

// ── paleta ────────────────────────────────────────────────────────────────────
const PRIMARY = "#dc661f";
const AZUL    = "#1e3a5f";

// ── tipos internos ────────────────────────────────────────────────────────────
interface AlertaInfo {
  nivel: "NORMAL" | "OBSERVACION" | "EMERGENCIA" | "CRITICO";
  color: string;
  etiqueta: string;
}
interface AlumnoRiesgo {
  estudiante_id: number;
  nombre: string;
  cedula: string | null;
  asignatura: string;
  carrera: string;
  periodo: string;
  total_sesiones: number;
  total_faltas: number;
  pct_faltas: number;
  alerta: AlertaInfo;
}
interface MateriaResumen {
  oferta_id: number;
  asignatura: string;
  periodo: string;
  docente: string | null;
  total_inscriptos: number;
  total_sesiones: number;
  pct_faltas_global: number;
  sin_sesiones: boolean;
  alerta: AlertaInfo;
}
interface ReporteFacultadData {
  generado_en: string;
  resumen_global: { total_carreras: number; total_materias: number; total_alumnos_en_riesgo: number };
  carreras: Array<{ carrera_id: number; carrera: string; materias: MateriaResumen[] }>;
  alumnos_en_riesgo: AlumnoRiesgo[];
}

// ── estilos compartidos ───────────────────────────────────────────────────────
const thCls = "px-4 py-3 text-left text-[10px] font-black uppercase tracking-[0.14em] text-slate-500 bg-slate-50";
const tdCls = "px-4 py-3 text-sm text-slate-700 border-t border-slate-100";
const cardStyle: React.CSSProperties = {
  background: "#fff",
  borderRadius: 16,
  padding: "20px 24px",
  border: "1px solid #f1f5f9",
  boxShadow: "0 2px 12px rgba(0,0,0,0.05)",
};
const selectStyle: React.CSSProperties = {
  width: "100%",
  padding: "10px 14px",
  borderRadius: 12,
  fontSize: 13,
  border: "1px solid #e2e8f0",
  background: "#fff",
  color: "#0f172a",
  appearance: "auto",
  cursor: "pointer",
  outline: "none",
};
const labelStyle: React.CSSProperties = {
  display: "block",
  fontSize: 11,
  fontWeight: 800,
  letterSpacing: "0.18em",
  textTransform: "uppercase",
  color: "#64748b",
  marginBottom: 6,
};
const SPIN = "@keyframes spin { from { transform:rotate(0deg) } to { transform:rotate(360deg) } }";

function ReporteInfoBanner({
  badge,
  titulo,
  descripcion,
  icon: Icon = Info,
}: {
  badge: string;
  titulo: string;
  descripcion: string;
  icon?: React.ElementType;
}) {
  return (
    <div
      style={{
        background: "linear-gradient(135deg, #1e3a5f 0%, #2b4c7e 100%)",
        borderRadius: 16,
        padding: "18px 22px",
        color: "#fff",
        display: "flex",
        alignItems: "flex-start",
        gap: 16,
        marginBottom: 20,
        boxShadow: "0 4px 14px rgba(30, 58, 95, 0.12)",
      }}
    >
      <div
        style={{
          background: "rgba(255,255,255,0.12)",
          borderRadius: 12,
          padding: 10,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          marginTop: 2,
        }}
      >
        <Icon size={22} color="#f8fafc" />
      </div>
      <div style={{ flex: 1 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 4 }}>
          <span
            style={{
              fontSize: 10,
              fontWeight: 800,
              letterSpacing: "0.15em",
              textTransform: "uppercase",
              background: PRIMARY,
              color: "#fff",
              padding: "2px 8px",
              borderRadius: 20,
            }}
          >
            {badge}
          </span>
          <h2 style={{ margin: 0, fontSize: 15, fontWeight: 900, color: "#fff" }}>
            {titulo}
          </h2>
        </div>
        <p style={{ margin: 0, fontSize: 13, lineHeight: 1.5, color: "#e2e8f0" }}>
          {descripcion}
        </p>
      </div>
    </div>
  );
}

function Badge({ children, color = "#f1f5f9", text = "#475569" }: { children: React.ReactNode; color?: string; text?: string }) {
  return (
    <span style={{ background: color, color: text, borderRadius: 20, padding: "3px 10px", fontSize: 11, fontWeight: 700, whiteSpace: "nowrap" }}>
      {children}
    </span>
  );
}

function Stat({ label, value, sub }: { label: string; value: number | string; sub?: string }) {
  return (
    <div style={cardStyle}>
      <p style={{ margin: 0, fontSize: 24, fontWeight: 900, color: "#0f172a" }}>{value}</p>
      <p style={{ margin: "4px 0 0", fontSize: 11, fontWeight: 800, letterSpacing: "0.15em", textTransform: "uppercase", color: "#64748b" }}>{label}</p>
      {sub && <p style={{ margin: "2px 0 0", fontSize: 11, color: "#94a3b8" }}>{sub}</p>}
    </div>
  );
}

function LoadingRow({ cols }: { cols: number }) {
  return <tr><td colSpan={cols} style={{ padding: "40px 16px", textAlign: "center", fontSize: 13, color: "#94a3b8" }}>Cargando...</td></tr>;
}
function EmptyRow({ cols, text }: { cols: number; text: string }) {
  return <tr><td colSpan={cols} style={{ padding: "40px 16px", textAlign: "center", fontSize: 13, color: "#94a3b8" }}>{text}</td></tr>;
}

async function triggerDownload(blob: Blob, filename: string) {
  const href = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = href;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(href);
}

// ── TAB GERENCIAL ─────────────────────────────────────────────────────────────
const MOD_COLORS = ["#dc661f", "#1e3a5f", "#7c3aed", "#059669", "#0284c7", "#b45309"];

function PropBar({ pct, color = PRIMARY }: { pct: number; color?: string }) {
  return (
    <div style={{ background: "#f1f5f9", borderRadius: 4, height: 8, overflow: "hidden", flex: 1 }}>
      <div style={{ width: `${Math.min(pct, 100)}%`, height: "100%", background: color, borderRadius: 4, transition: "width 0.6s cubic-bezier(0.4,0,0.2,1)" }} />
    </div>
  );
}

function MiniStat({ label, value, color = "#0f172a" }: { label: string; value: number | string; color?: string }) {
  return (
    <div>
      <p style={{ margin: 0, fontSize: 20, fontWeight: 900, color }}>{typeof value === "number" ? value.toLocaleString("es-PY") : value}</p>
      <p style={{ margin: "2px 0 0", fontSize: 10, fontWeight: 700, color: "#94a3b8", textTransform: "uppercase", letterSpacing: "0.12em" }}>{label}</p>
    </div>
  );
}

function TabGerencial() {
  const [carreras,    setCarreras]    = useState<GerencialCarrera[]>([]);
  const [modalidades, setModalidades] = useState<GerencialModalidad[]>([]);
  const [loading,     setLoading]     = useState(true);
  const [error,       setError]       = useState("");
  const [view,        setView]        = useState<"modalidades" | "carreras">("modalidades");
  const [filtroMod,   setFiltroMod]   = useState<number | "">("");

  useEffect(() => {
    setLoading(true);
    void Promise.all([fetchGerencialCarreras(), fetchGerencialModalidades()])
      .then(([c, m]) => { setCarreras(c); setModalidades(m); })
      .catch(() => setError("No se pudieron cargar los datos gerenciales."))
      .finally(() => setLoading(false));
  }, []);

  const totalEst     = carreras.reduce((s, c) => s + c.total_estudiantes, 0);
  const totalInsc    = carreras.reduce((s, c) => s + c.total_inscripciones, 0);
  const totalOfertas = carreras.reduce((s, c) => s + c.total_ofertas, 0);
  const totalActivas = carreras.filter(c => c.activo).length;
  const maxEst       = Math.max(...carreras.map(c => c.total_estudiantes), 1);

  const carrerasFiltradas = filtroMod
    ? carreras.filter(c => c.modalidad_academica_id === Number(filtroMod))
    : carreras;

  const viewBtn = (id: "modalidades" | "carreras", label: string) => (
    <button
      type="button"
      onClick={() => setView(id)}
      style={{
        padding: "7px 18px", borderRadius: 9, fontSize: 12, fontWeight: 700,
        border: "none", cursor: "pointer",
        background: view === id ? AZUL : "transparent",
        color: view === id ? "#fff" : "#64748b",
      }}
    >
      {label}
    </button>
  );

  if (loading) return <div style={{ padding: 48, textAlign: "center", color: "#94a3b8", fontSize: 13 }}>Cargando datos gerenciales...</div>;
  if (error)   return <div style={{ padding: 16, color: "#c0440f", fontSize: 13 }}>{error}</div>;

  return (
    <div>
      <ReporteInfoBanner
        badge="Análisis Estratégico"
        titulo="¿Para qué sirve el Reporte Gerencial?"
        descripcion="Permite a la dirección evaluar la participación estudiantil por modalidad académica (Semestral, Anual, Modular) y analizar la oferta de carreras y materias activas a nivel global para la toma de decisiones institucionales."
        icon={GraduationCap}
      />

      {/* KPIs institucionales */}
      <div style={{ display: "grid", gap: 12, gridTemplateColumns: "repeat(auto-fit, minmax(150px,1fr))", marginBottom: 28 }}>
        <Stat label="Estudiantes únicos"  value={totalEst.toLocaleString("es-PY")} />
        <Stat label="Inscripciones total" value={totalInsc.toLocaleString("es-PY")} />
        <Stat label="Ofertas activas"     value={totalOfertas} />
        <Stat label="Carreras activas"    value={totalActivas} />
        <Stat label="Modalidades"         value={modalidades.length} />
      </div>

      {/* Switcher */}
      <div style={{ display: "inline-flex", background: "#f1f5f9", borderRadius: 12, padding: 4, marginBottom: 20, gap: 2 }}>
        {viewBtn("modalidades", "Por Modalidad")}
        {viewBtn("carreras",    "Por Carrera")}
      </div>

      {/* ── Por Modalidad: cards con barras de participación ── */}
      {view === "modalidades" && (
        <div style={{ display: "grid", gap: 16, gridTemplateColumns: "repeat(auto-fit, minmax(280px,1fr))" }}>
          {modalidades.length === 0
            ? <p style={{ color: "#94a3b8", fontSize: 13 }}>Sin datos de modalidades.</p>
            : modalidades.map((m, idx) => {
                const color   = MOD_COLORS[idx % MOD_COLORS.length];
                const pctEst  = totalEst  > 0 ? Math.round((m.total_estudiantes  / totalEst)  * 100) : 0;
                const pctInsc = totalInsc > 0 ? Math.round((m.total_inscripciones / totalInsc) * 100) : 0;
                return (
                  <div key={m.id} style={{ ...cardStyle, borderTop: `4px solid ${color}` }}>
                    <p style={{ margin: "0 0 16px", fontSize: 15, fontWeight: 900, color: "#0f172a" }}>{m.nombre}</p>
                    <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 14, marginBottom: 18 }}>
                      <MiniStat label="Estudiantes"     value={m.total_estudiantes}   color={color} />
                      <MiniStat label="Inscripciones"   value={m.total_inscripciones} />
                      <MiniStat label="Carreras activas" value={m.total_carreras}     color="#475569" />
                      <MiniStat label="Ofertas activas"  value={m.total_ofertas}      color="#475569" />
                    </div>
                    <div style={{ borderTop: "1px solid #f1f5f9", paddingTop: 14 }}>
                      <div style={{ marginBottom: 10 }}>
                        <div style={{ display: "flex", justifyContent: "space-between", fontSize: 11, color: "#64748b", marginBottom: 5 }}>
                          <span style={{ fontWeight: 700 }}>Participación estudiantes</span>
                          <span style={{ fontWeight: 900, color }}>{pctEst}%</span>
                        </div>
                        <PropBar pct={pctEst} color={color} />
                      </div>
                      <div>
                        <div style={{ display: "flex", justifyContent: "space-between", fontSize: 11, color: "#94a3b8", marginBottom: 5 }}>
                          <span>Participación inscripciones</span>
                          <span style={{ fontWeight: 800 }}>{pctInsc}%</span>
                        </div>
                        <PropBar pct={pctInsc} color={`${color}88`} />
                      </div>
                    </div>
                  </div>
                );
              })
          }
        </div>
      )}

      {/* ── Por Carrera: tabla con barras proporcionales ── */}
      {view === "carreras" && (
        <div>
          {modalidades.length > 0 && (
            <div style={{ marginBottom: 16, maxWidth: 320 }}>
              <label style={labelStyle}>Filtrar por modalidad</label>
              <select style={selectStyle} value={filtroMod} onChange={e => setFiltroMod(e.target.value ? Number(e.target.value) : "")}>
                <option value="">Todas las modalidades</option>
                {modalidades.map(m => <option key={m.id} value={m.id}>{m.nombre}</option>)}
              </select>
            </div>
          )}

          <div style={{ ...cardStyle, padding: 0, overflow: "hidden" }}>
            <div style={{ overflowX: "auto" }}>
              <table style={{ width: "100%", borderCollapse: "collapse" }}>
                <thead>
                  <tr>
                    <th className={thCls}>Carrera</th>
                    <th className={thCls}>Modalidad</th>
                    <th className={`${thCls}`} style={{ textAlign: "center" }}>Ofertas</th>
                    <th className={thCls} style={{ minWidth: 220 }}>Estudiantes</th>
                    <th className={`${thCls}`} style={{ textAlign: "center" }}>Inscripciones</th>
                    <th className={`${thCls}`} style={{ textAlign: "center" }}>Estado</th>
                  </tr>
                </thead>
                <tbody>
                  {carrerasFiltradas.length === 0
                    ? <EmptyRow cols={6} text="Sin carreras con los filtros aplicados." />
                    : carrerasFiltradas.map(c => {
                        const barPct = Math.round((c.total_estudiantes / maxEst) * 100);
                        const modIdx = modalidades.findIndex(m => m.id === c.modalidad_academica_id);
                        const color  = modIdx >= 0 ? MOD_COLORS[modIdx % MOD_COLORS.length] : "#94a3b8";
                        return (
                          <tr key={c.id} style={{ borderBottom: "1px solid #f8fafc" }}>
                            <td className={tdCls}>
                              <p style={{ margin: 0, fontSize: 10, fontWeight: 800, letterSpacing: "0.1em", textTransform: "uppercase", color: "#94a3b8" }}>{c.codigo}</p>
                              <p style={{ margin: "2px 0 0", fontWeight: 700, color: "#0f172a", lineHeight: 1.3 }}>{c.nombre}</p>
                              {c.duracion && <p style={{ margin: "2px 0 0", fontSize: 11, color: "#94a3b8" }}>{c.duracion}</p>}
                            </td>
                            <td className={tdCls}>
                              {c.modalidad_nombre
                                ? <Badge color={`${color}18`} text={color}>{c.modalidad_nombre}</Badge>
                                : <span style={{ color: "#cbd5e1" }}>—</span>}
                            </td>
                            <td className={tdCls} style={{ textAlign: "center", fontWeight: 700 }}>{c.total_ofertas}</td>
                            <td className={tdCls}>
                              <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                                <span style={{ minWidth: 36, fontWeight: 900, color, fontSize: 14 }}>
                                  {c.total_estudiantes.toLocaleString("es-PY")}
                                </span>
                                <PropBar pct={barPct} color={color} />
                                <span style={{ fontSize: 10, color: "#94a3b8", minWidth: 30, textAlign: "right" }}>{barPct}%</span>
                              </div>
                            </td>
                            <td className={tdCls} style={{ textAlign: "center", fontWeight: 700, color: "#475569" }}>
                              {c.total_inscripciones.toLocaleString("es-PY")}
                            </td>
                            <td className={tdCls} style={{ textAlign: "center" }}>
                              {c.activo
                                ? <Badge color="#f0fdf4" text="#16a34a">Activa</Badge>
                                : <Badge color="#f1f5f9" text="#94a3b8">Inactiva</Badge>}
                            </td>
                          </tr>
                        );
                      })
                  }
                </tbody>
              </table>
            </div>

            {carrerasFiltradas.length > 0 && (
              <div style={{ padding: "12px 20px", background: "#f8fafc", borderTop: "1px solid #f1f5f9", display: "flex", gap: 24, flexWrap: "wrap" }}>
                <span style={{ fontSize: 12, color: "#64748b" }}>
                  <strong style={{ color: "#0f172a" }}>{carrerasFiltradas.length}</strong> carreras
                </span>
                <span style={{ fontSize: 12, color: "#64748b" }}>
                  <strong style={{ color: PRIMARY }}>{carrerasFiltradas.reduce((s, c) => s + c.total_estudiantes, 0).toLocaleString("es-PY")}</strong> estudiantes
                </span>
                <span style={{ fontSize: 12, color: "#64748b" }}>
                  <strong style={{ color: "#0f172a" }}>{carrerasFiltradas.reduce((s, c) => s + c.total_inscripciones, 0).toLocaleString("es-PY")}</strong> inscripciones
                </span>
                <span style={{ fontSize: 12, color: "#64748b" }}>
                  <strong style={{ color: "#0f172a" }}>{carrerasFiltradas.reduce((s, c) => s + c.total_ofertas, 0)}</strong> ofertas activas
                </span>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

// ── TAB ASISTENCIAS ───────────────────────────────────────────────────────────
function TabAsistencias({ carreras, periodos }: { carreras: Carrera[]; periodos: PeriodoAcademico[] }) {
  const [carreraId,  setCarreraId]  = useState<number | "">("");
  const [periodoId,  setPeriodoId]  = useState<number | "">("");
  const [loading,    setLoading]    = useState(false);
  const [downloadingPdf, setDownloadingPdf] = useState(false);
  const [error,      setError]      = useState("");
  const [reporte,    setReporte]    = useState<ReporteFacultadData | null>(null);

  const generar = async () => {
    setLoading(true); setError(""); setReporte(null);
    try {
      const data = await fetchReporteFacultad({
        carrera_id: carreraId || null,
        periodo_id: periodoId || null,
      }) as ReporteFacultadData;
      setReporte(data);
    } catch {
      setError("No se pudo generar el reporte. Verificá los filtros e intentá de nuevo.");
    } finally {
      setLoading(false);
    }
  };

  const descargarPdf = async () => {
    setDownloadingPdf(true);
    try {
      const blob = await downloadReporteAsistenciasPdf({
        carrera_id: carreraId ? Number(carreraId) : null,
        periodo_id: periodoId ? Number(periodoId) : null,
      });
      await triggerDownload(blob, "reporte_asistencias_institucional.pdf");
    } catch {
      alert("No se pudo generar el PDF del reporte de asistencias.");
    } finally {
      setDownloadingPdf(false);
    }
  };

  const nivelColor = (nivel: string) => {
    if (nivel === "CRITICO")     return { bg: "#fee2e2", text: "#991b1b", border: "#fecaca" };
    if (nivel === "EMERGENCIA")  return { bg: "#ffedd5", text: "#9a3412", border: "#fed7aa" };
    if (nivel === "OBSERVACION") return { bg: "#fef9c3", text: "#854d0e", border: "#fde68a" };
    return { bg: "#dcfce7", text: "#166534", border: "#bbf7d0" };
  };

  return (
    <div>
      <ReporteInfoBanner
        badge="Control de Aula"
        titulo="¿Para qué sirve el Reporte de Asistencias?"
        descripcion="Herramienta de alerta temprana para detectar estudiantes con alto porcentaje de inasistencias en aula (> 30%), supervisar sesiones impartidas por materia y descargar el informe oficial consolidado en PDF."
        icon={AlertTriangle}
      />

      {/* filtros */}
      <div style={{ display: "grid", gap: 16, gridTemplateColumns: "repeat(auto-fit, minmax(200px,1fr))", marginBottom: 20 }}>
        <div style={cardStyle}>
          <label style={labelStyle}>Carrera</label>
          <select style={selectStyle} value={carreraId} onChange={e => setCarreraId(e.target.value ? Number(e.target.value) : "")}>
            <option value="">Todas las carreras</option>
            {carreras.map(c => <option key={c.id} value={c.id}>{c.nombre}</option>)}
          </select>
        </div>
        <div style={cardStyle}>
          <label style={labelStyle}>Período</label>
          <select style={selectStyle} value={periodoId} onChange={e => setPeriodoId(e.target.value ? Number(e.target.value) : "")}>
            <option value="">Todos los períodos</option>
            {periodos.map(p => <option key={p.id} value={p.id}>{p.nombre}{p.actual ? " ✓" : ""}</option>)}
          </select>
        </div>
        <div style={{ ...cardStyle, display: "flex", gap: 10, alignItems: "flex-end" }}>
          <button
            type="button"
            onClick={() => void generar()}
            disabled={loading}
            style={{
              flex: 1, display: "flex", alignItems: "center", justifyContent: "center", gap: 8,
              padding: "12px 16px", borderRadius: 12, fontSize: 13, fontWeight: 800,
              border: "none", cursor: loading ? "not-allowed" : "pointer",
              background: loading ? "#e2e8f0" : PRIMARY,
              color: loading ? "#94a3b8" : "#fff",
            }}
          >
            {loading
              ? <><Loader2 size={15} style={{ animation: "spin 1s linear infinite" }} /> Generando...</>
              : <><AlertTriangle size={15} /> Generar reporte</>
            }
          </button>

          <button
            type="button"
            onClick={() => void descargarPdf()}
            disabled={downloadingPdf}
            title="Descargar reporte institucional consolidado en PDF"
            style={{
              display: "flex", alignItems: "center", justifyContent: "center", gap: 6,
              padding: "12px 18px", borderRadius: 12, fontSize: 13, fontWeight: 800,
              border: "none", cursor: downloadingPdf ? "not-allowed" : "pointer",
              background: downloadingPdf ? "#cbd5e1" : AZUL,
              color: "#fff",
              whiteSpace: "nowrap",
            }}
          >
            {downloadingPdf
              ? <><Loader2 size={15} style={{ animation: "spin 1s linear infinite" }} /> PDF...</>
              : <><Download size={15} /> Descargar PDF</>
            }
          </button>
        </div>
      </div>

      {error && (
        <div style={{ marginBottom: 16, padding: "12px 16px", borderRadius: 10, background: "#fff5f0", color: "#c0440f", border: "1px solid #fcd5bc", fontSize: 13 }}>
          ⚠ {error}
        </div>
      )}

      {reporte && (
        <>
          {/* KPIs */}
          <div style={{ display: "grid", gap: 16, gridTemplateColumns: "repeat(auto-fit, minmax(160px,1fr))", marginBottom: 24 }}>
            <Stat label="Materias" value={reporte.resumen_global.total_materias} />
            <Stat label="Alumnos en riesgo" value={reporte.resumen_global.total_alumnos_en_riesgo} sub="faltas > 30%" />
            <Stat label="Carreras analizadas" value={reporte.resumen_global.total_carreras} />
          </div>

          {/* Alumnos en riesgo */}
          {reporte.alumnos_en_riesgo.length > 0 ? (
            <div>
              <p style={{ fontSize: 11, fontWeight: 800, letterSpacing: "0.18em", textTransform: "uppercase", color: "#64748b", marginBottom: 12 }}>
                Alumnos en riesgo académico
              </p>
              <div style={{ ...cardStyle, padding: 0, overflow: "hidden" }}>
                <div style={{ overflowX: "auto" }}>
                  <table style={{ width: "100%", borderCollapse: "collapse" }}>
                    <thead>
                      <tr>
                        <th className={thCls}>Alumno</th>
                        <th className={thCls}>Carrera</th>
                        <th className={thCls}>Materia</th>
                        <th className={thCls}>Período</th>
                        <th className={`${thCls} text-right`}>Faltas</th>
                        <th className={`${thCls} text-center`}>% Faltas</th>
                        <th className={`${thCls} text-center`}>Nivel</th>
                      </tr>
                    </thead>
                    <tbody>
                      {reporte.alumnos_en_riesgo.map((a, i) => {
                        const c = nivelColor(a.alerta.nivel);
                        return (
                          <tr key={`${a.estudiante_id}-${a.asignatura}-${i}`} style={{ borderBottom: "1px solid #f1f5f9" }}>
                            <td className={tdCls}>
                              <p style={{ margin: 0, fontWeight: 700, color: "#0f172a" }}>{a.nombre}</p>
                              {a.cedula && <p style={{ margin: 0, fontSize: 11, color: "#94a3b8" }}>CI: {a.cedula}</p>}
                            </td>
                            <td className={tdCls} style={{ fontSize: 12, color: "#475569" }}>{a.carrera}</td>
                            <td className={tdCls} style={{ fontWeight: 600 }}>{a.asignatura}</td>
                            <td className={tdCls} style={{ fontSize: 12, color: "#64748b" }}>{a.periodo}</td>
                            <td className={tdCls} style={{ textAlign: "right", fontWeight: 700 }}>
                              {a.total_faltas} / {a.total_sesiones}
                            </td>
                            <td className={tdCls} style={{ textAlign: "center" }}>
                              <span style={{ fontWeight: 900, color: a.alerta.color }}>{a.pct_faltas}%</span>
                            </td>
                            <td className={tdCls} style={{ textAlign: "center" }}>
                              <span style={{ background: c.bg, color: c.text, border: `1px solid ${c.border}`, borderRadius: 20, padding: "3px 10px", fontSize: 11, fontWeight: 700, whiteSpace: "nowrap" }}>
                                {a.alerta.etiqueta}
                              </span>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          ) : (
            <div style={{ ...cardStyle, textAlign: "center", padding: 40 }}>
              <p style={{ fontSize: 32, margin: "0 0 8px" }}>✅</p>
              <p style={{ fontWeight: 700, color: "#16a34a", margin: 0 }}>Sin alumnos en riesgo</p>
              <p style={{ fontSize: 12, color: "#64748b", margin: "4px 0 0" }}>Ningún alumno supera el 30% de faltas con los filtros aplicados.</p>
            </div>
          )}

          {/* Resumen por materia */}
          {reporte.carreras.length > 0 && (
            <div style={{ marginTop: 24 }}>
              <p style={{ fontSize: 11, fontWeight: 800, letterSpacing: "0.18em", textTransform: "uppercase", color: "#64748b", marginBottom: 12 }}>
                Resumen por materia
              </p>
              {reporte.carreras.map(car => (
                <div key={car.carrera_id} style={{ marginBottom: 16 }}>
                  <p style={{ fontSize: 13, fontWeight: 800, color: AZUL, margin: "0 0 8px" }}>{car.carrera}</p>
                  <div style={{ ...cardStyle, padding: 0, overflow: "hidden" }}>
                    <div style={{ overflowX: "auto" }}>
                      <table style={{ width: "100%", borderCollapse: "collapse" }}>
                        <thead>
                          <tr>
                            <th className={thCls}>Materia</th>
                            <th className={thCls}>Docente</th>
                            <th className={`${thCls} text-center`}>Inscriptos</th>
                            <th className={`${thCls} text-center`}>Sesiones</th>
                            <th className={`${thCls} text-center`}>% Faltas</th>
                            <th className={`${thCls} text-center`}>Estado</th>
                          </tr>
                        </thead>
                        <tbody>
                          {car.materias.map(m => {
                            const c = nivelColor(m.alerta.nivel);
                            return (
                              <tr key={m.oferta_id} style={{ borderBottom: "1px solid #f1f5f9" }}>
                                <td className={tdCls} style={{ fontWeight: 600 }}>{m.asignatura}</td>
                                <td className={tdCls} style={{ fontSize: 12, color: "#64748b" }}>{m.docente ?? <span style={{ color: "#cbd5e1" }}>Sin asignar</span>}</td>
                                <td className={tdCls} style={{ textAlign: "center" }}>{m.total_inscriptos}</td>
                                <td className={tdCls} style={{ textAlign: "center" }}>
                                  {m.sin_sesiones ? <span style={{ color: "#94a3b8", fontSize: 11 }}>Sin sesiones</span> : m.total_sesiones}
                                </td>
                                <td className={tdCls} style={{ textAlign: "center", fontWeight: 800, color: m.alerta.color }}>
                                  {m.sin_sesiones ? "—" : `${m.pct_faltas_global}%`}
                                </td>
                                <td className={tdCls} style={{ textAlign: "center" }}>
                                  {m.sin_sesiones
                                    ? <Badge color="#f1f5f9" text="#94a3b8">Sin datos</Badge>
                                    : <span style={{ background: c.bg, color: c.text, border: `1px solid ${c.border}`, borderRadius: 20, padding: "3px 10px", fontSize: 11, fontWeight: 700 }}>
                                        {m.alerta.etiqueta}
                                      </span>
                                  }
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}

// ── TAB MATRICULACIONES ───────────────────────────────────────────────────────
function TabMatriculaciones({ carreras, periodos }: { carreras: Carrera[]; periodos: PeriodoAcademico[] }) {
  const [carreraId,  setCarreraId]  = useState<number | "">("");
  const [periodoId,  setPeriodoId]  = useState<number | "">("");
  const [busqueda,   setBusqueda]   = useState("");
  const [fechaDesde, setFechaDesde] = useState("");
  const [fechaHasta, setFechaHasta] = useState("");
  const [loading,    setLoading]    = useState(false);
  const [error,      setError]      = useState("");

  const descargar = async () => {
    setLoading(true); setError("");
    try {
      const blob = await downloadReporteMatriculacionesPdf({
        search:               busqueda || undefined,
        carrera_id:           carreraId || null,
        periodo_academico_id: periodoId || null,
        fecha_desde:          fechaDesde || undefined,
        fecha_hasta:          fechaHasta || undefined,
      });
      await triggerDownload(blob, "reporte_matriculaciones.pdf");
    } catch {
      setError("No se pudo generar el PDF. Intentá de nuevo.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div>
      <ReporteInfoBanner
        badge="Auditoría Académica"
        titulo="¿Para qué sirve el Reporte de Matriculaciones?"
        descripcion="Registro cronológico y detallado de cada materia inscrita por alumno, facilitando auditorías de inscripción, verificación de códigos institucionales y exportación de nóminas completas en formato PDF."
        icon={BookOpen}
      />
      <div style={{ ...cardStyle, marginBottom: 20 }}>
        <p style={{ margin: "0 0 16px", fontSize: 13, fontWeight: 700, color: "#0f172a" }}>
          Generá un PDF con la lista de inscripciones aplicando los filtros que necesites.
        </p>
        <div style={{ display: "grid", gap: 12, gridTemplateColumns: "repeat(auto-fit, minmax(200px,1fr))" }}>
          <div>
            <label style={labelStyle}>Carrera</label>
            <select style={selectStyle} value={carreraId} onChange={e => setCarreraId(e.target.value ? Number(e.target.value) : "")}>
              <option value="">Todas</option>
              {carreras.map(c => <option key={c.id} value={c.id}>{c.nombre}</option>)}
            </select>
          </div>
          <div>
            <label style={labelStyle}>Período</label>
            <select style={selectStyle} value={periodoId} onChange={e => setPeriodoId(e.target.value ? Number(e.target.value) : "")}>
              <option value="">Todos</option>
              {periodos.map(p => <option key={p.id} value={p.id}>{p.nombre}{p.actual ? " ✓" : ""}</option>)}
            </select>
          </div>
          <div>
            <label style={labelStyle}>Búsqueda</label>
            <input
              type="text"
              value={busqueda}
              onChange={e => setBusqueda(e.target.value)}
              placeholder="Nombre, CI o materia..."
              style={selectStyle}
            />
          </div>
          <div>
            <label style={labelStyle}>Desde</label>
            <input type="date" value={fechaDesde} onChange={e => setFechaDesde(e.target.value)} style={{ ...selectStyle, appearance: "auto" }} />
          </div>
          <div>
            <label style={labelStyle}>Hasta</label>
            <input type="date" value={fechaHasta} onChange={e => setFechaHasta(e.target.value)} style={{ ...selectStyle, appearance: "auto" }} />
          </div>
        </div>
        {error && <p style={{ margin: "12px 0 0", fontSize: 12, color: "#c0440f" }}>⚠ {error}</p>}
        <div style={{ marginTop: 16, display: "flex", justifyContent: "flex-end" }}>
          <button
            type="button"
            onClick={() => void descargar()}
            disabled={loading}
            style={{
              display: "flex", alignItems: "center", gap: 8,
              padding: "11px 24px", borderRadius: 12, fontSize: 13, fontWeight: 800,
              border: "none", cursor: loading ? "not-allowed" : "pointer",
              background: loading ? "#e2e8f0" : AZUL,
              color: loading ? "#94a3b8" : "#fff",
            }}
          >
            {loading
              ? <><Loader2 size={14} style={{ animation: "spin 1s linear infinite" }} /> Generando PDF...</>
              : <><Download size={14} /> Descargar PDF</>
            }
          </button>
        </div>
      </div>
    </div>
  );
}

// ── TAB PADRÓN ────────────────────────────────────────────────────────────────
function TabPadron() {
  const [busqueda, setBusqueda] = useState("");
  const [activo,   setActivo]   = useState<"" | "true" | "false">("");
  const [loading,  setLoading]  = useState(false);
  const [error,    setError]    = useState("");

  const descargar = async () => {
    setLoading(true); setError("");
    try {
      const blob = await downloadReportePadronPdf({
        search: busqueda || undefined,
        activo: activo === "true" ? true : activo === "false" ? false : null,
      });
      await triggerDownload(blob, "padron_estudiantes.pdf");
    } catch {
      setError("No se pudo generar el PDF. Intentá de nuevo.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div>
      <ReporteInfoBanner
        badge="Directorio Estudiantil"
        titulo="¿Para qué sirve el Padrón de Estudiantes?"
        descripcion="Directorio y censo general de todos los estudiantes registrados (activos e inactivos) con cédula de identidad, teléfonos y correos electrónicos para trámites administrativos, secretaría y fiscalización oficial."
        icon={Users}
      />
      <div style={cardStyle}>
        <p style={{ margin: "0 0 16px", fontSize: 13, fontWeight: 700, color: "#0f172a" }}>
          Listado completo de estudiantes en formato PDF para archivo o impresión.
        </p>
        <div style={{ display: "grid", gap: 12, gridTemplateColumns: "repeat(auto-fit, minmax(200px,1fr))" }}>
          <div>
            <label style={labelStyle}>Búsqueda</label>
            <input
              type="text"
              value={busqueda}
              onChange={e => setBusqueda(e.target.value)}
              placeholder="Nombre o CI..."
              style={selectStyle}
            />
          </div>
          <div>
            <label style={labelStyle}>Estado</label>
            <select style={selectStyle} value={activo} onChange={e => setActivo(e.target.value as "" | "true" | "false")}>
              <option value="">Todos (activos e inactivos)</option>
              <option value="true">Solo activos</option>
              <option value="false">Solo inactivos</option>
            </select>
          </div>
        </div>
        {error && <p style={{ margin: "12px 0 0", fontSize: 12, color: "#c0440f" }}>⚠ {error}</p>}
        <div style={{ marginTop: 16, display: "flex", justifyContent: "flex-end" }}>
          <button
            type="button"
            onClick={() => void descargar()}
            disabled={loading}
            style={{
              display: "flex", alignItems: "center", gap: 8,
              padding: "11px 24px", borderRadius: 12, fontSize: 13, fontWeight: 800,
              border: "none", cursor: loading ? "not-allowed" : "pointer",
              background: loading ? "#e2e8f0" : PRIMARY,
              color: loading ? "#94a3b8" : "#fff",
            }}
          >
            {loading
              ? <><Loader2 size={14} style={{ animation: "spin 1s linear infinite" }} /> Generando PDF...</>
              : <><Download size={14} /> Descargar Padrón PDF</>
            }
          </button>
        </div>
      </div>
    </div>
  );
}

// ── TAB MALLA CURRICULAR ──────────────────────────────────────────────────────
function TabMalla({ carreras }: { carreras: Carrera[] }) {
  const [carreraId, setCarreraId] = useState<number | "">("");
  const [loading,   setLoading]   = useState(false);
  const [error,     setError]     = useState("");

  const descargar = async () => {
    if (!carreraId) { setError("Seleccioná una carrera."); return; }
    setLoading(true); setError("");
    try {
      const blob = await downloadReporteMallaPdf(Number(carreraId));
      const carrera = carreras.find(c => c.id === Number(carreraId));
      await triggerDownload(blob, `malla_${carrera?.codigo ?? carreraId}.pdf`);
    } catch {
      setError("No se pudo generar el PDF. Verificá que la carrera tenga materias en el período activo.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div>
      <ReporteInfoBanner
        badge="Pensum Académico"
        titulo="¿Para qué sirve la Malla Curricular?"
        descripcion="Consulta y emisión del pensum oficial de materias de cada carrera técnica, estructurado por semestres o años con carga horaria y requisitos académicos institucionales para su descarga en PDF."
        icon={FileText}
      />
      <div style={cardStyle}>
        <p style={{ margin: "0 0 16px", fontSize: 13, fontWeight: 700, color: "#0f172a" }}>
          Generá la malla curricular de una carrera (materias del período activo) en PDF.
        </p>
        <div style={{ maxWidth: 360 }}>
          <label style={labelStyle}>Carrera</label>
          <select
            style={selectStyle}
            value={carreraId}
            onChange={e => { setCarreraId(e.target.value ? Number(e.target.value) : ""); setError(""); }}
          >
            <option value="">Seleccioná una carrera...</option>
            {carreras.filter(c => c.activo).map(c => (
              <option key={c.id} value={c.id}>{c.nombre}</option>
            ))}
          </select>
        </div>
        {error && <p style={{ margin: "12px 0 0", fontSize: 12, color: "#c0440f" }}>⚠ {error}</p>}
        <div style={{ marginTop: 16, display: "flex", justifyContent: "flex-start" }}>
          <button
            type="button"
            onClick={() => void descargar()}
            disabled={loading || !carreraId}
            style={{
              display: "flex", alignItems: "center", gap: 8,
              padding: "11px 24px", borderRadius: 12, fontSize: 13, fontWeight: 800,
              border: "none", cursor: (loading || !carreraId) ? "not-allowed" : "pointer",
              background: (loading || !carreraId) ? "#e2e8f0" : "#7c3aed",
              color: (loading || !carreraId) ? "#94a3b8" : "#fff",
            }}
          >
            {loading
              ? <><Loader2 size={14} style={{ animation: "spin 1s linear infinite" }} /> Generando...</>
              : <><Download size={14} /> Descargar Malla PDF</>
            }
          </button>
        </div>
      </div>
    </div>
  );
}

// ── COMPONENTE PRINCIPAL ──────────────────────────────────────────────────────
type Tab = "dashboard" | "gerencial" | "asistencias" | "matriculaciones" | "padron" | "malla";

const TABS: { key: Tab; label: string; icon: React.ElementType }[] = [
  { key: "dashboard",      label: "Dashboard académico", icon: LayoutDashboard },
  { key: "gerencial",      label: "Gerencial",           icon: GraduationCap   },
  { key: "asistencias",    label: "Asistencias",         icon: AlertTriangle    },
  { key: "matriculaciones",label: "Matriculaciones",     icon: BookOpen         },
  { key: "padron",         label: "Padrón",              icon: Users            },
  { key: "malla",          label: "Malla curricular",    icon: FileText         },
];

export function ReportesPage() {
  const [tab,      setTab]      = useState<Tab>("dashboard");
  const [carreras, setCarreras] = useState<Carrera[]>([]);
  const [periodos, setPeriodos] = useState<PeriodoAcademico[]>([]);
  const loadedRef = useRef(false);

  useEffect(() => {
    if (loadedRef.current) return;
    loadedRef.current = true;
    void fetchCarrerasLista().then(setCarreras).catch(() => {});
    void fetchPeriodosLista().then(setPeriodos).catch(() => {});
  }, []);

  return (
    <section>
      <style>{SPIN}</style>
      <PageHeader
        eyebrow="Dirección"
        title="Reportes institucionales"
        description="Dashboard académico, asistencias, matrículas, padrón y malla curricular."
      />

      {/* Tabs */}
      <div style={{ display: "flex", gap: 6, marginBottom: 24, flexWrap: "wrap" }}>
        {TABS.map(({ key, label, icon: Icon }) => {
          const active = tab === key;
          return (
            <button
              key={key}
              type="button"
              onClick={() => setTab(key)}
              style={{
                display: "flex", alignItems: "center", gap: 7,
                padding: "9px 18px", borderRadius: 12, fontSize: 13,
                fontWeight: 700, border: "none", cursor: "pointer",
                background: active ? PRIMARY : "#f1f5f9",
                color: active ? "#fff" : "#475569",
                transition: "all 0.15s",
              }}
            >
              <Icon size={14} />
              {label}
            </button>
          );
        })}
      </div>

      {tab === "dashboard"       && <DashboardAcademico />}
      {tab === "gerencial"       && <TabGerencial />}
      {tab === "asistencias"     && <TabAsistencias carreras={carreras} periodos={periodos} />}
      {tab === "matriculaciones" && <TabMatriculaciones carreras={carreras} periodos={periodos} />}
      {tab === "padron"          && <TabPadron />}
      {tab === "malla"           && <TabMalla carreras={carreras} />}
    </section>
  );
}
