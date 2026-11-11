import { useEffect, useRef, useState } from "react";
import {
  buscarEstudiantesAdmin,
  fetchAdminPorOferta,
  fetchAsignaturasLista,
  fetchCarrerasLista,
  fetchFacultadesLista,
  fetchHistorialEstudiante,
  fetchOfertasParaCalificaciones,
  fetchPeriodosLista,
} from "../api/client";
import type {
  AdminPorOfertaResponse,
  Asignatura,
  BuscarEstudianteItem,
  Carrera,
  EstudianteConCalificaciones,
  Facultad,
  HistorialCalificacion,
  HistorialEstudianteResponse,
  HistorialInscripcion,
  OfertaAsignatura,
  PeriodoAcademico,
} from "../types/api";

type ModoVista = "oferta" | "estudiante";

// ─── Combobox ────────────────────────────────────────────────────────────────
interface ComboboxProps<T> {
  items: T[];
  value: number | "";
  onChange: (id: number | "") => void;
  getLabel: (item: T) => string;
  getId: (item: T) => number;
  placeholder: string;
  disabled?: boolean;
}
function Combobox<T>({ items, value, onChange, getLabel, getId, placeholder, disabled }: ComboboxProps<T>) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const ref = useRef<HTMLDivElement>(null);

  const selected = value !== "" ? items.find((i) => getId(i) === value) : null;
  const filtered = q
    ? items.filter((i) => getLabel(i).toLowerCase().includes(q.toLowerCase()))
    : items;

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  const handleInput = (v: string) => {
    setQ(v);
    setOpen(true);
    if (v === "") onChange("");
  };

  const choose = (item: T) => {
    onChange(getId(item));
    setQ("");
    setOpen(false);
  };

  return (
    <div ref={ref} style={{ position: "relative", flex: "1 1 180px", minWidth: 160 }}>
      <input
        type="text"
        disabled={disabled}
        placeholder={selected ? getLabel(selected) : placeholder}
        value={q}
        onChange={(e) => handleInput(e.target.value)}
        onFocus={() => !disabled && setOpen(true)}
        style={{
          width: "100%", boxSizing: "border-box", padding: "8px 12px",
          border: `1.5px solid ${open ? "#6366f1" : "#e2e8f0"}`,
          borderRadius: 8, fontSize: 13, outline: "none", background: disabled ? "#f8fafc" : "#fff",
          color: selected && !q ? "#0f172a" : "#64748b",
        }}
      />
      {selected && !q && (
        <span style={{ position: "absolute", left: 12, top: "50%", transform: "translateY(-50%)", fontSize: 13, color: "#0f172a", pointerEvents: "none" }}>
          {getLabel(selected)}
        </span>
      )}
      {selected && (
        <button
          type="button"
          onClick={() => { onChange(""); setQ(""); }}
          style={{ position: "absolute", right: 8, top: "50%", transform: "translateY(-50%)", background: "none", border: "none", cursor: "pointer", color: "#94a3b8", fontSize: 16, lineHeight: 1 }}
        >×</button>
      )}
      {open && !disabled && filtered.length > 0 && (
        <div style={{
          position: "absolute", top: "100%", left: 0, right: 0, zIndex: 100,
          background: "#fff", border: "1.5px solid #e2e8f0", borderRadius: 8,
          boxShadow: "0 8px 24px rgba(0,0,0,.1)", maxHeight: 220, overflowY: "auto", marginTop: 2,
        }}>
          {filtered.map((item) => (
            <div
              key={getId(item)}
              onMouseDown={() => choose(item)}
              style={{
                padding: "9px 12px", cursor: "pointer", fontSize: 13,
                background: getId(item) === value ? "#f0f9ff" : "transparent",
                color: getId(item) === value ? "#0369a1" : "#0f172a",
              }}
              onMouseEnter={(e) => (e.currentTarget.style.background = "#f8fafc")}
              onMouseLeave={(e) => (e.currentTarget.style.background = getId(item) === value ? "#f0f9ff" : "transparent")}
            >
              {getLabel(item)}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// ─── helpers ──────────────────────────────────────────────────────────────────
const TIPO_ORDER = ["PARCIAL", "FINAL", "RECUPERATORIO", "HABILITACION"];
const TIPO_COLOR: Record<string, { bg: string; color: string; border: string }> = {
  PARCIAL:       { bg: "#eff6ff", color: "#1d4ed8", border: "#bfdbfe" },
  FINAL:         { bg: "#f0fdf4", color: "#15803d", border: "#bbf7d0" },
  RECUPERATORIO: { bg: "#fffbeb", color: "#b45309", border: "#fde68a" },
  HABILITACION:  { bg: "#fdf4ff", color: "#7e22ce", border: "#e9d5ff" },
};
function tipoBadge(tipo: string) {
  const s = TIPO_COLOR[tipo] ?? { bg: "#f1f5f9", color: "#475569", border: "#e2e8f0" };
  return (
    <span style={{ display: "inline-block", padding: "1px 7px", borderRadius: 12, fontSize: 10.5, fontWeight: 700, background: s.bg, color: s.color, border: `1px solid ${s.border}` }}>
      {tipo}
    </span>
  );
}
function aprobadoBadge(ap: boolean | null) {
  if (ap === null) return <span style={{ color: "#94a3b8", fontSize: 12 }}>—</span>;
  return (
    <span style={{ display: "inline-block", padding: "1px 7px", borderRadius: 12, fontSize: 10.5, fontWeight: 700, background: ap ? "#f0fdf4" : "#fef2f2", color: ap ? "#15803d" : "#dc2626", border: `1px solid ${ap ? "#bbf7d0" : "#fecaca"}` }}>
      {ap ? "APROBADO" : "REPROBADO"}
    </span>
  );
}
function fmtFecha(f: string | null) {
  if (!f) return "—";
  const d = new Date(f);
  return isNaN(d.getTime()) ? f : d.toLocaleDateString("es-BO", { day: "2-digit", month: "2-digit", year: "numeric" });
}

// ─── Vista por Oferta ─────────────────────────────────────────────────────────
function VistaOferta() {
  const [facultades, setFacultades] = useState<Facultad[]>([]);
  const [carreras, setCarreras] = useState<Carrera[]>([]);
  const [asignaturas, setAsignaturas] = useState<Asignatura[]>([]);
  const [periodos, setPeriodos] = useState<PeriodoAcademico[]>([]);
  const [ofertas, setOfertas] = useState<OfertaAsignatura[]>([]);

  const [facId, setFacId] = useState<number | "">("");
  const [carId, setCarId] = useState<number | "">("");
  const [asigId, setAsigId] = useState<number | "">("");
  const [perId, setPerI] = useState<number | "">("");
  const [ofertaId, setOfertaId] = useState<number | "">("");

  const [data, setData] = useState<AdminPorOfertaResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState("");

  useEffect(() => {
    fetchFacultadesLista().then(setFacultades);
    fetchPeriodosLista().then(setPeriodos);
  }, []);

  useEffect(() => {
    setCarId(""); setAsigId(""); setPerI(""); setOfertaId(""); setData(null); setCarreras([]);
    if (!facId) return;
    fetchCarrerasLista(Number(facId)).then(setCarreras);
  }, [facId]);

  useEffect(() => {
    setAsigId(""); setPerI(""); setOfertaId(""); setData(null); setAsignaturas([]);
    if (!carId) return;
    fetchAsignaturasLista(Number(carId)).then(setAsignaturas);
  }, [carId]);

  useEffect(() => {
    setOfertaId(""); setData(null); setOfertas([]);
    if (!carId) return;
    fetchOfertasParaCalificaciones({
      carrera_id: Number(carId),
      asignatura_id: asigId ? Number(asigId) : null,
      periodo_academico_id: perId ? Number(perId) : null,
    }).then(setOfertas);
  }, [carId, asigId, perId]);

  useEffect(() => {
    setData(null);
    if (!ofertaId) return;
    setLoading(true);
    fetchAdminPorOferta(Number(ofertaId))
      .then(setData)
      .finally(() => setLoading(false));
  }, [ofertaId]);

  const periodosFiltrados = perId ? periodos : periodos;

  const estudiantes = data?.estudiantes ?? [];
  const filtered = search
    ? estudiantes.filter((e) =>
        e.nombre_completo.toLowerCase().includes(search.toLowerCase()) ||
        (e.cedula_identidad ?? "").includes(search) ||
        (e.codigo_estudiante ?? "").includes(search)
      )
    : estudiantes;

  const tiposPresentes = Array.from(
    new Set(estudiantes.flatMap((e) => e.calificaciones.map((c) => c.tipo_nota)))
  ).sort((a, b) => TIPO_ORDER.indexOf(a) - TIPO_ORDER.indexOf(b));

  const getCalif = (e: EstudianteConCalificaciones, tipo: string): HistorialCalificacion | undefined =>
    e.calificaciones.find((c) => c.tipo_nota === tipo);

  return (
    <div>
      {/* Filtros en cascada */}
      <div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginBottom: 16 }}>
        <Combobox items={facultades} value={facId} onChange={setFacId} getLabel={(f) => f.nombre} getId={(f) => f.id} placeholder="Facultad…" />
        <Combobox items={carreras} value={carId} onChange={(v) => { setCarId(v); }} getLabel={(c) => c.nombre} getId={(c) => c.id} placeholder="Carrera…" disabled={!facId} />
        <Combobox items={asignaturas} value={asigId} onChange={setAsigId} getLabel={(a) => a.nombre} getId={(a) => a.id} placeholder="Materia…" disabled={!carId} />
        <Combobox items={periodosFiltrados} value={perId} onChange={setPerI} getLabel={(p) => p.nombre} getId={(p) => p.id} placeholder="Período…" disabled={!carId} />
      </div>

      {/* Selector de grupo/oferta */}
      {ofertas.length > 0 && (
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 20 }}>
          {ofertas.map((o) => {
            const label = [o.turno_nombre, o.grupo_nombre, o.nivel_nombre].filter(Boolean).join(" · ") || "Sin grupo";
            return (
              <button
                key={o.id}
                type="button"
                onClick={() => setOfertaId(o.id)}
                style={{
                  padding: "7px 14px", borderRadius: 8, border: "1.5px solid",
                  borderColor: ofertaId === o.id ? "#6366f1" : "#e2e8f0",
                  background: ofertaId === o.id ? "#eef2ff" : "#fff",
                  color: ofertaId === o.id ? "#4338ca" : "#475569",
                  fontSize: 12.5, fontWeight: 600, cursor: "pointer",
                }}
              >
                {o.asignatura_nombre} — {label}
              </button>
            );
          })}
        </div>
      )}

      {!carId && <EmptyMsg>Seleccioná Facultad y Carrera para comenzar.</EmptyMsg>}
      {carId && ofertas.length === 0 && <EmptyMsg>No hay ofertas para los filtros seleccionados.</EmptyMsg>}
      {ofertaId && loading && <EmptyMsg>Cargando…</EmptyMsg>}

      {data && !loading && (
        <>
          {/* Header de oferta */}
          <div style={{ background: "#f8fafc", border: "1px solid #e2e8f0", borderRadius: 10, padding: "12px 18px", marginBottom: 16, display: "flex", alignItems: "center", gap: 16, flexWrap: "wrap" }}>
            <div>
              <div style={{ fontWeight: 800, fontSize: 15, color: "#0f172a" }}>{data.asignatura_nombre}</div>
              <div style={{ fontSize: 12, color: "#64748b", marginTop: 2 }}>
                {[data.carrera_nombre, data.periodo_nombre, data.turno_nombre, data.grupo_nombre].filter(Boolean).join(" · ")}
              </div>
            </div>
            {data.docente_nombre && (
              <div style={{ marginLeft: "auto", fontSize: 12, color: "#475569" }}>
                Docente: <strong>{data.docente_nombre}</strong>
              </div>
            )}
            <button type="button" onClick={() => window.print()} style={printBtnStyle}>Imprimir</button>
          </div>

          {/* Búsqueda */}
          <input
            placeholder="Buscar alumno…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            style={{ ...inpStyle, marginBottom: 12, maxWidth: 280 }}
          />

          {filtered.length === 0 ? (
            <EmptyMsg>Sin alumnos para mostrar.</EmptyMsg>
          ) : (
            <div className="print-table" style={{ border: "1px solid #e2e8f0", borderRadius: 12, overflow: "hidden" }}>
              <table style={{ width: "100%", borderCollapse: "collapse" }}>
                <thead>
                  <tr style={{ background: "#f8fafc" }}>
                    <th style={thS}>#</th>
                    <th style={thS}>Alumno</th>
                    <th style={thS}>CI</th>
                    {tiposPresentes.map((t) => <th key={t} style={thS}>{t}</th>)}
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((est, idx) => (
                    <tr key={est.estudiante_id} style={{ borderTop: "1px solid #f1f5f9" }}>
                      <td style={{ ...tdS, color: "#94a3b8", fontSize: 11, width: 36 }}>{idx + 1}</td>
                      <td style={tdS}>
                        <div style={{ fontWeight: 700, fontSize: 13, color: "#0f172a" }}>{est.nombre_completo}</div>
                        {est.codigo_estudiante && <div style={{ fontSize: 11, color: "#94a3b8" }}>{est.codigo_estudiante}</div>}
                      </td>
                      <td style={{ ...tdS, fontSize: 12, color: "#475569" }}>{est.cedula_identidad ?? "—"}</td>
                      {tiposPresentes.map((tipo) => {
                        const c = getCalif(est, tipo);
                        return (
                          <td key={tipo} style={tdS}>
                            {c ? (
                              <div>
                                <div style={{ fontWeight: 800, fontSize: 15, color: c.aprobado ? "#15803d" : "#dc2626" }}>{c.valor}</div>
                                <div style={{ fontSize: 10.5, color: "#94a3b8", marginTop: 1 }}>{fmtFecha(c.fecha_registro)}</div>
                                {c.registrado_por_nombre && <div style={{ fontSize: 10, color: "#cbd5e1", marginTop: 1 }}>{c.registrado_por_nombre}</div>}
                                {c.observacion && <div style={{ fontSize: 10.5, color: "#475569", marginTop: 2, fontStyle: "italic" }}>{c.observacion}</div>}
                              </div>
                            ) : (
                              <span style={{ color: "#cbd5e1", fontSize: 12 }}>—</span>
                            )}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          <div style={{ marginTop: 8, textAlign: "right", fontSize: 11.5, color: "#94a3b8" }}>
            {filtered.length} alumno{filtered.length !== 1 ? "s" : ""}
            {search && ` (filtrado de ${estudiantes.length})`}
          </div>
        </>
      )}
    </div>
  );
}

// ─── Vista por Estudiante ─────────────────────────────────────────────────────
function VistaEstudiante() {
  const [q, setQ] = useState("");
  const [sugerencias, setSugerencias] = useState<BuscarEstudianteItem[]>([]);
  const [showDrop, setShowDrop] = useState(false);
  const [selEst, setSelEst] = useState<BuscarEstudianteItem | null>(null);
  const [data, setData] = useState<HistorialEstudianteResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [filtro, setFiltro] = useState("");
  const dropRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (dropRef.current && !dropRef.current.contains(e.target as Node)) setShowDrop(false);
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  const handleInput = (v: string) => {
    setQ(v);
    setSelEst(null);
    setData(null);
    if (v.length >= 2) {
      buscarEstudiantesAdmin(v).then((r) => { setSugerencias(r); setShowDrop(true); });
    } else {
      setSugerencias([]);
      setShowDrop(false);
    }
  };

  const elegir = (est: BuscarEstudianteItem) => {
    setSelEst(est);
    setQ(est.nombre_completo);
    setShowDrop(false);
    setLoading(true);
    fetchHistorialEstudiante(est.id)
      .then(setData)
      .finally(() => setLoading(false));
  };

  const historial: HistorialInscripcion[] = data?.historial ?? [];
  const filtrado = filtro
    ? historial.filter((h) =>
        h.asignatura_nombre.toLowerCase().includes(filtro.toLowerCase()) ||
        (h.periodo_nombre ?? "").toLowerCase().includes(filtro.toLowerCase()) ||
        (h.carrera_nombre ?? "").toLowerCase().includes(filtro.toLowerCase())
      )
    : historial;

  const totalAprobadas = historial.filter((h) => {
    const dec = h.calificaciones.find((c) => ["FINAL", "RECUPERATORIO", "HABILITACION"].includes(c.tipo_nota));
    return dec?.aprobado === true;
  }).length;
  const totalReprobadas = historial.filter((h) => {
    const dec = h.calificaciones.find((c) => ["FINAL", "RECUPERATORIO", "HABILITACION"].includes(c.tipo_nota));
    return dec?.aprobado === false;
  }).length;

  return (
    <div>
      {/* Búsqueda de estudiante */}
      <div ref={dropRef} style={{ position: "relative", maxWidth: 440, marginBottom: 20 }}>
        <input
          type="text"
          placeholder="Buscar estudiante por nombre o CI…"
          value={q}
          onChange={(e) => handleInput(e.target.value)}
          onFocus={() => sugerencias.length > 0 && setShowDrop(true)}
          style={{ ...inpStyle, width: "100%", boxSizing: "border-box" }}
        />
        {showDrop && sugerencias.length > 0 && (
          <div style={{
            position: "absolute", top: "100%", left: 0, right: 0, zIndex: 100,
            background: "#fff", border: "1.5px solid #e2e8f0", borderRadius: 8,
            boxShadow: "0 8px 24px rgba(0,0,0,.1)", maxHeight: 260, overflowY: "auto", marginTop: 2,
          }}>
            {sugerencias.map((s) => (
              <div
                key={s.id}
                onMouseDown={() => elegir(s)}
                style={{ padding: "10px 14px", cursor: "pointer", borderBottom: "1px solid #f1f5f9" }}
                onMouseEnter={(e) => (e.currentTarget.style.background = "#f8fafc")}
                onMouseLeave={(e) => (e.currentTarget.style.background = "#fff")}
              >
                <div style={{ fontWeight: 700, fontSize: 13, color: "#0f172a" }}>{s.nombre_completo}</div>
                <div style={{ fontSize: 11.5, color: "#64748b" }}>
                  {[s.cedula_identidad, s.codigo_estudiante].filter(Boolean).join(" · ")}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {!selEst && <EmptyMsg>Ingresá al menos 2 caracteres del nombre del estudiante.</EmptyMsg>}
      {selEst && loading && <EmptyMsg>Cargando historial…</EmptyMsg>}

      {data && !loading && (
        <>
          {/* Header estudiante */}
          <div style={{ background: "#f8fafc", border: "1px solid #e2e8f0", borderRadius: 10, padding: "14px 20px", marginBottom: 18, display: "flex", alignItems: "center", gap: 16, flexWrap: "wrap" }}>
            <div>
              <div style={{ fontWeight: 800, fontSize: 16, color: "#0f172a" }}>{data.nombre_completo}</div>
              <div style={{ fontSize: 12, color: "#64748b", marginTop: 2 }}>
                {[data.cedula_identidad, data.codigo_estudiante].filter(Boolean).join(" · ")}
              </div>
            </div>
            <div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginLeft: "auto", alignItems: "center" }}>
              <Stat label="Total materias" value={historial.length} color="#475569" />
              <Stat label="Aprobadas" value={totalAprobadas} color="#15803d" />
              <Stat label="Reprobadas" value={totalReprobadas} color="#dc2626" />
              <button type="button" onClick={() => window.print()} style={printBtnStyle}>Imprimir</button>
            </div>
          </div>

          {/* Filtro */}
          <input
            placeholder="Filtrar por materia, período o carrera…"
            value={filtro}
            onChange={(e) => setFiltro(e.target.value)}
            style={{ ...inpStyle, maxWidth: 340, marginBottom: 14 }}
          />

          {filtrado.length === 0 ? (
            <EmptyMsg>Sin resultados.</EmptyMsg>
          ) : (
            <div className="print-table" style={{ border: "1px solid #e2e8f0", borderRadius: 12, overflow: "hidden" }}>
              <table style={{ width: "100%", borderCollapse: "collapse" }}>
                <thead>
                  <tr style={{ background: "#f8fafc" }}>
                    <th style={thS}>Período</th>
                    <th style={thS}>Materia</th>
                    <th style={thS}>Carrera</th>
                    <th style={thS}>Grupo</th>
                    <th style={thS}>Tipo</th>
                    <th style={thS}>Nota</th>
                    <th style={thS}>Resultado</th>
                    <th style={thS}>Fecha</th>
                    <th style={thS}>Registrado por</th>
                    <th style={thS}>Observación</th>
                  </tr>
                </thead>
                <tbody>
                  {filtrado.flatMap((h) => {
                    if (h.calificaciones.length === 0) {
                      return [(
                        <tr key={`${h.inscripcion_id}-empty`} style={{ borderTop: "1px solid #f1f5f9" }}>
                          <td style={{ ...tdS, fontSize: 12, color: "#64748b" }}>{h.periodo_nombre}</td>
                          <td style={{ ...tdS, fontWeight: 700, fontSize: 13 }}>{h.asignatura_nombre}</td>
                          <td style={{ ...tdS, fontSize: 12, color: "#64748b" }}>{h.carrera_nombre ?? "—"}</td>
                          <td style={{ ...tdS, fontSize: 12, color: "#94a3b8" }}>
                            {[h.turno_nombre, h.grupo_nombre].filter(Boolean).join(" / ") || "—"}
                          </td>
                          <td colSpan={6} style={{ ...tdS, color: "#94a3b8", fontSize: 12, fontStyle: "italic" }}>Sin calificaciones</td>
                        </tr>
                      )];
                    }
                    return h.calificaciones.map((c, ci) => (
                      <tr key={c.id} style={{ borderTop: "1px solid #f1f5f9", background: ci % 2 === 1 ? "#fafafa" : undefined }}>
                        {ci === 0 && (
                          <>
                            <td rowSpan={h.calificaciones.length} style={{ ...tdS, fontSize: 12, color: "#64748b", verticalAlign: "top", borderRight: "1px solid #f1f5f9" }}>{h.periodo_nombre}</td>
                            <td rowSpan={h.calificaciones.length} style={{ ...tdS, fontWeight: 700, fontSize: 13, verticalAlign: "top", borderRight: "1px solid #f1f5f9" }}>{h.asignatura_nombre}</td>
                            <td rowSpan={h.calificaciones.length} style={{ ...tdS, fontSize: 12, color: "#64748b", verticalAlign: "top", borderRight: "1px solid #f1f5f9" }}>{h.carrera_nombre ?? "—"}</td>
                            <td rowSpan={h.calificaciones.length} style={{ ...tdS, fontSize: 12, color: "#94a3b8", verticalAlign: "top", borderRight: "1px solid #f1f5f9" }}>
                              {[h.turno_nombre, h.grupo_nombre].filter(Boolean).join(" / ") || "—"}
                            </td>
                          </>
                        )}
                        <td style={tdS}>{tipoBadge(c.tipo_nota)}</td>
                        <td style={{ ...tdS, fontWeight: 800, fontSize: 15, color: c.aprobado ? "#15803d" : "#dc2626" }}>{c.valor}</td>
                        <td style={tdS}>{aprobadoBadge(c.aprobado)}</td>
                        <td style={{ ...tdS, fontSize: 12, color: "#475569", whiteSpace: "nowrap" }}>{fmtFecha(c.fecha_registro)}</td>
                        <td style={{ ...tdS, fontSize: 12, color: "#64748b" }}>{c.registrado_por_nombre ?? "—"}</td>
                        <td style={{ ...tdS, fontSize: 12, color: "#64748b", fontStyle: c.observacion ? "italic" : undefined }}>{c.observacion ?? "—"}</td>
                      </tr>
                    ));
                  })}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
    </div>
  );
}

// ─── Página principal ─────────────────────────────────────────────────────────
export function CalificacionesAdminPage() {
  const [modo, setModo] = useState<ModoVista>("oferta");

  return (
    <>
      <style>{`
        @media print {
          body * { visibility: hidden !important; }
          .print-area, .print-area * { visibility: visible !important; }
          .print-area { position: absolute; left: 0; top: 0; width: 100%; }
          .no-print { display: none !important; }
          .print-table table { font-size: 10px; }
        }
      `}</style>
      <div className="print-area" style={{ padding: "28px 32px", maxWidth: 1200, margin: "0 auto" }}>
        <h1 style={{ fontSize: 22, fontWeight: 800, color: "#0f172a", margin: "0 0 4px" }}>
          Calificaciones
        </h1>
        <p style={{ margin: "0 0 20px", color: "#64748b", fontSize: 13 }}>
          Historial completo de notas por oferta o por estudiante.
        </p>

        {/* Tabs de modo */}
        <div className="no-print" style={{ display: "flex", gap: 2, borderBottom: "2px solid #f1f5f9", marginBottom: 24 }}>
          <TabBtn active={modo === "oferta"} onClick={() => setModo("oferta")}>Por oferta / grupo</TabBtn>
          <TabBtn active={modo === "estudiante"} onClick={() => setModo("estudiante")}>Por estudiante</TabBtn>
        </div>

        {modo === "oferta" ? <VistaOferta /> : <VistaEstudiante />}
      </div>
    </>
  );
}

// ─── Micro-componentes ────────────────────────────────────────────────────────
function TabBtn({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      style={{
        padding: "10px 20px", border: "none", cursor: "pointer", fontSize: 13, fontWeight: 700,
        background: "transparent", color: active ? "#4338ca" : "#94a3b8",
        borderBottom: active ? "2.5px solid #4338ca" : "2.5px solid transparent",
      }}
    >
      {children}
    </button>
  );
}
function EmptyMsg({ children }: { children: React.ReactNode }) {
  return (
    <div style={{ padding: "32px", textAlign: "center", color: "#94a3b8", background: "#f8fafc", borderRadius: 10, border: "1px solid #f1f5f9", fontSize: 13 }}>
      {children}
    </div>
  );
}
function Stat({ label, value, color }: { label: string; value: number; color: string }) {
  return (
    <div style={{ textAlign: "center" }}>
      <div style={{ fontWeight: 900, fontSize: 20, color }}>{value}</div>
      <div style={{ fontSize: 10.5, color: "#94a3b8" }}>{label}</div>
    </div>
  );
}

const thS: React.CSSProperties = {
  padding: "9px 12px", textAlign: "left", fontSize: 10.5, fontWeight: 700,
  color: "#64748b", letterSpacing: "0.05em", textTransform: "uppercase",
  borderBottom: "1px solid #e2e8f0", whiteSpace: "nowrap",
};
const tdS: React.CSSProperties = { padding: "10px 12px", verticalAlign: "middle" };
const inpStyle: React.CSSProperties = {
  padding: "8px 12px", border: "1.5px solid #e2e8f0", borderRadius: 8,
  fontSize: 13, background: "#fff", color: "#0f172a", outline: "none",
};
const printBtnStyle: React.CSSProperties = {
  padding: "6px 14px", borderRadius: 8, border: "1px solid #e2e8f0",
  background: "#f8fafc", color: "#475569", fontSize: 12, fontWeight: 600,
  cursor: "pointer",
};
