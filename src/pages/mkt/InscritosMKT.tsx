import { useEffect, useState } from "react";
import { Search, UserPlus, Download, Printer, FileText, User, Eye } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { fetchEstudiantes, downloadFichaInscripcionPdf } from "../../api/client";
import { useAuth } from "../../hooks/AuthProvider";
import type { Estudiante } from "../../types/api";
import { ModalDocumentosEstudiante } from "../../components/ModalDocumentosEstudiante";

function exportCSV(rows: Estudiante[], filename: string) {
  const headers = ["Código", "Nombres", "Apellido Paterno", "Apellido Materno", "CI", "Carrera de interés", "Teléfono", "Correo", "Registrado Por"];
  const lines = [
    headers.join(";"),
    ...rows.map(e => [
      e.codigo_estudiante ?? `EST-${e.id}`,
      e.nombres,
      e.apellido_paterno ?? "",
      e.apellido_materno ?? "",
      e.cedula_identidad ?? "",
      e.carrera_nombre ?? "Sin especificar",
      e.telefono ?? "",
      e.correo ?? "",
      e.registrado_por_nombre ?? "",
    ].map(v => `"${String(v).replace(/"/g, '""')}"`).join(";")),
  ];
  const blob = new Blob(["\ufeff" + lines.join("\r\n")], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url; a.download = filename; a.click();
  URL.revokeObjectURL(url);
}

function printTable(rows: Estudiante[], total: number, query: string, usuarioNombre: string) {
  const fecha = new Date().toLocaleDateString("es-BO", { day: "2-digit", month: "long", year: "numeric" });
  const rows_html = rows.map((e, i) => `
    <tr style="background:${i % 2 === 0 ? "#fff" : "#f9fafb"}">
      <td>${e.codigo_estudiante ?? `EST-${e.id}`}</td>
      <td>${[e.nombres, e.apellido_paterno, e.apellido_materno].filter(Boolean).join(" ")}</td>
      <td>${e.cedula_identidad ?? "—"}</td>
      <td>${e.carrera_nombre ?? "—"}</td>
      <td>${e.telefono ?? "—"}</td>
      <td>${e.correo ?? "—"}</td>
      <td>${e.registrado_por_nombre || usuarioNombre}</td>
    </tr>`).join("");
  const win = window.open("", "_blank");
  if (!win) return;
  win.document.write(`<!DOCTYPE html><html><head><title>Mis Estudiantes Registrados — TECBA</title>
    <style>body{font-family:Arial,sans-serif;font-size:11px;margin:24px}h2{font-size:15px;margin-bottom:4px}p.sub{color:#64748b;margin:0 0 16px;font-size:11px}table{width:100%;border-collapse:collapse}th{background:#f1f5f9;text-align:left;padding:7px 10px;font-size:10px;text-transform:uppercase;letter-spacing:.05em;border-bottom:2px solid #e2e8f0}td{padding:6px 10px;border-bottom:1px solid #f1f5f9}@media print{button{display:none}}</style>
    </head><body>
    <h2>Mis Estudiantes Registrados — TECBA (Marketing)</h2>
    <p class="sub">Registrador: ${usuarioNombre} | Generado: ${fecha}${query ? ` | Búsqueda: "${query}"` : ""} | Total: ${total} registro${total !== 1 ? "s" : ""}</p>
    <table><thead><tr><th>Código</th><th>Nombre completo</th><th>CI</th><th>Carrera de interés</th><th>Teléfono</th><th>Correo</th><th>Registrado Por</th></tr></thead>
    <tbody>${rows_html}</tbody></table>
    <script>window.print();</script></body></html>`);
  win.document.close();
}

export function InscritosMKTPage() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [estudiantes, setEstudiantes] = useState<Estudiante[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(false);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [estudianteDoc, setEstudianteDoc] = useState<Estudiante | null>(null);
  const PAGE_SIZE = 20;

  const nombreUsuario = user?.nombre_completo || user?.usuario_login || "Marketing";

  useEffect(() => {
    setLoading(true);
    setFetchError(null);
    fetchEstudiantes({ page, pageSize: PAGE_SIZE, search: query })
      .then(res => {
        setEstudiantes(res.items);
        setTotal(res.meta.total);
      })
      .catch(() => setFetchError("No se pudieron cargar los estudiantes registrados."))
      .finally(() => setLoading(false));
  }, [page, query]);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    setPage(1);
    setQuery(search);
  };

  const totalPages = Math.ceil(total / PAGE_SIZE);

  return (
    <div style={{ padding: "32px 40px", maxWidth: 1100 }}>
      {/* Header */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 28 }}>
        <div>
          <h1 style={{ margin: 0, fontSize: 24, fontWeight: 800, color: "#0f172a", letterSpacing: "-0.02em" }}>
            Mis Estudiantes Registrados
          </h1>
          <p style={{ margin: "4px 0 0", fontSize: 14, color: "#64748b" }}>
            Mostrando únicamente los estudiantes registrados por ti ({nombreUsuario}).
          </p>
        </div>
        <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
          <div style={{
            display: "flex", alignItems: "center", gap: 6,
            background: "#fff", border: "1px solid #e2e8f0",
            borderRadius: 10, padding: "7px 12px", marginRight: 6,
          }}>
            <User size={14} color="#dc661f" />
            <span style={{ fontSize: 12, fontWeight: 700, color: "#334155" }}>
              {nombreUsuario}
            </span>
          </div>

          <button
            onClick={() => exportCSV(estudiantes, `mis_registrados_${new Date().toISOString().slice(0,10)}.csv`)}
            disabled={estudiantes.length === 0}
            title="Exportar página actual a CSV"
            style={{
              display: "flex", alignItems: "center", gap: 6,
              padding: "9px 16px", background: "#fff", color: "#475569",
              border: "1px solid #e2e8f0", borderRadius: 10, fontSize: 13, fontWeight: 600,
              cursor: estudiantes.length === 0 ? "not-allowed" : "pointer",
              opacity: estudiantes.length === 0 ? 0.5 : 1,
            }}
          >
            <Download size={14} strokeWidth={2} />
            CSV
          </button>
          <button
            onClick={() => printTable(estudiantes, total, query, nombreUsuario)}
            disabled={estudiantes.length === 0}
            title="Imprimir lista actual"
            style={{
              display: "flex", alignItems: "center", gap: 6,
              padding: "9px 16px", background: "#fff", color: "#475569",
              border: "1px solid #e2e8f0", borderRadius: 10, fontSize: 13, fontWeight: 600,
              cursor: estudiantes.length === 0 ? "not-allowed" : "pointer",
              opacity: estudiantes.length === 0 ? 0.5 : 1,
            }}
          >
            <Printer size={14} strokeWidth={2} />
            Imprimir
          </button>
          <button
            onClick={() => navigate("/mkt/inscripcion")}
            style={{
              display: "flex", alignItems: "center", gap: 8,
              padding: "10px 20px", background: "#dc661f", color: "#fff",
              border: "none", borderRadius: 10, fontSize: 13, fontWeight: 700,
              cursor: "pointer", boxShadow: "0 4px 12px rgba(220,102,31,0.25)",
            }}
          >
            <UserPlus size={15} strokeWidth={2.5} />
            Nuevo registro
          </button>
        </div>
      </div>

      {/* Search */}
      <form onSubmit={handleSearch} style={{ marginBottom: 20, display: "flex", gap: 10 }}>
        <div style={{ position: "relative", flex: 1, maxWidth: 420 }}>
          <Search size={15} style={{ position: "absolute", left: 12, top: "50%", transform: "translateY(-50%)", color: "#94a3b8" }} strokeWidth={2} />
          <input
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Buscar en mis registros por nombre, CI o código..."
            style={{
              width: "100%", padding: "9px 12px 9px 36px",
              border: "1px solid #cbd5e1", borderRadius: 8, fontSize: 13,
              background: "#f8fafc", color: "#0f172a", outline: "none",
              boxSizing: "border-box",
            }}
          />
        </div>
        <button
          type="submit"
          style={{
            padding: "9px 20px", background: "#0f172a", color: "#fff",
            border: "none", borderRadius: 8, fontSize: 13, fontWeight: 600, cursor: "pointer",
          }}
        >
          Buscar
        </button>
        {query && (
          <button
            type="button"
            onClick={() => { setSearch(""); setQuery(""); }}
            style={{
              padding: "9px 14px", background: "#f1f5f9", color: "#475569",
              border: "1px solid #cbd5e1", borderRadius: 8, fontSize: 12, fontWeight: 600, cursor: "pointer",
            }}
          >
            Limpiar filtro
          </button>
        )}
      </form>

      {/* Table */}
      <div style={{ background: "#fff", borderRadius: 14, border: "1px solid #e2e8f0", overflow: "hidden" }}>
        <table style={{ width: "100%", borderCollapse: "collapse" }}>
          <thead>
            <tr style={{ background: "#f8fafc", borderBottom: "2px solid #e2e8f0" }}>
              {["Código", "Estudiante", "CI", "Carrera de interés", "Teléfono", "Correo", "Acciones"].map(h => (
                <th key={h} style={{ padding: "12px 16px", textAlign: "left", fontSize: 11, fontWeight: 800, letterSpacing: "0.08em", textTransform: "uppercase", color: "#64748b" }}>
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {fetchError ? (
              <tr>
                <td colSpan={7} style={{ padding: "40px 16px", textAlign: "center", color: "#991b1b", fontSize: 13, fontWeight: 600 }}>
                  {fetchError}
                </td>
              </tr>
            ) : loading ? (
              <tr>
                <td colSpan={7} style={{ padding: "40px 16px", textAlign: "center", color: "#94a3b8", fontSize: 13 }}>
                  Cargando tus estudiantes registrados...
                </td>
              </tr>
            ) : estudiantes.length === 0 ? (
              <tr>
                <td colSpan={7} style={{ padding: "40px 16px", textAlign: "center", color: "#64748b", fontSize: 13 }}>
                  {query
                    ? "No se encontraron estudiantes registrados por ti con esa búsqueda."
                    : "Aún no has registrado ningún estudiante. Haz clic en 'Nuevo registro' para comenzar."}
                </td>
              </tr>
            ) : estudiantes.map((est, idx) => (
              <tr key={est.id} style={{ borderBottom: "1px solid #f1f5f9", background: idx % 2 === 0 ? "#fff" : "#fafafa" }}>
                <td style={{ padding: "11px 16px", fontSize: 12, fontWeight: 700, color: "#dc661f", fontFamily: "monospace" }}>
                  {est.codigo_estudiante ?? `EST-${est.id}`}
                </td>
                <td style={{ padding: "10px 16px" }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                    {est.foto_perfil_url ? (
                      <img
                        src={est.foto_perfil_url}
                        alt={est.nombres}
                        style={{
                          width: 36,
                          height: 36,
                          borderRadius: "50%",
                          objectFit: "cover",
                          border: "2px solid #fed7b0",
                          flexShrink: 0,
                        }}
                        onError={e => {
                          e.currentTarget.style.display = "none";
                        }}
                      />
                    ) : (
                      <div
                        style={{
                          width: 36,
                          height: 36,
                          borderRadius: "50%",
                          background: "#ffedd5",
                          color: "#c2410c",
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                          fontSize: 12,
                          fontWeight: 800,
                          flexShrink: 0,
                          border: "1px solid #fed7b0",
                        }}
                      >
                        {est.nombres.charAt(0)}
                        {est.apellido_paterno ? est.apellido_paterno.charAt(0) : ""}
                      </div>
                    )}
                    <div>
                      <div style={{ fontSize: 13, fontWeight: 700, color: "#0f172a" }}>
                        {[est.nombres, est.apellido_paterno, est.apellido_materno].filter(Boolean).join(" ") || "—"}
                      </div>
                    </div>
                  </div>
                </td>
                <td style={{ padding: "11px 16px", fontSize: 13, color: "#0369a1", fontWeight: 600 }}>
                  {est.cedula_identidad ?? "—"}
                </td>
                <td style={{ padding: "11px 16px", fontSize: 12, color: "#334155", fontWeight: 500 }}>
                  {est.carrera_nombre ? (
                    <span style={{ background: "#fef3c7", color: "#92400e", padding: "2px 8px", borderRadius: 6, fontWeight: 600 }}>
                      {est.carrera_nombre}
                    </span>
                  ) : (
                    <span style={{ color: "#94a3b8", fontStyle: "italic" }}>Sin especificar</span>
                  )}
                </td>
                <td style={{ padding: "11px 16px", fontSize: 13, color: "#475569" }}>
                  {est.telefono ?? "—"}
                </td>
                <td style={{ padding: "11px 16px", fontSize: 13, color: "#475569" }}>
                  {est.correo ?? "—"}
                </td>
                <td style={{ padding: "11px 16px" }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                    <button
                      onClick={() => downloadFichaInscripcionPdf(est.id, est.cedula_identidad)}
                      title="Descargar Ficha de Registro Oficial (PDF)"
                      style={{
                        display: "inline-flex",
                        alignItems: "center",
                        gap: 5,
                        padding: "6px 11px",
                        background: "#0f172a",
                        color: "#fff",
                        border: "none",
                        borderRadius: 7,
                        fontSize: 11,
                        fontWeight: 700,
                        cursor: "pointer",
                        transition: "all 0.15s",
                      }}
                      onMouseEnter={e => (e.currentTarget.style.background = "#334155")}
                      onMouseLeave={e => (e.currentTarget.style.background = "#0f172a")}
                    >
                      <FileText size={13} strokeWidth={2} />
                      Ficha PDF
                    </button>
                    <button
                      type="button"
                      onClick={() => setEstudianteDoc(est)}
                      title="Ver Cédula de Identidad y Título de Bachiller"
                      style={{
                        display: "inline-flex",
                        alignItems: "center",
                        gap: 5,
                        padding: "6px 11px",
                        background: "#f0f9ff",
                        color: "#0284c7",
                        border: "1.5px solid #bae6fd",
                        borderRadius: 7,
                        fontSize: 11,
                        fontWeight: 700,
                        cursor: "pointer",
                        transition: "all 0.15s",
                      }}
                      onMouseEnter={e => {
                        e.currentTarget.style.background = "#e0f2fe";
                        e.currentTarget.style.borderColor = "#7dd3fc";
                      }}
                      onMouseLeave={e => {
                        e.currentTarget.style.background = "#f0f9ff";
                        e.currentTarget.style.borderColor = "#bae6fd";
                      }}
                    >
                      <Eye size={13} strokeWidth={2.2} />
                      Ver docs
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Pagination */}
      {totalPages > 1 && (
        <div style={{ marginTop: 16, display: "flex", justifyContent: "center", gap: 6 }}>
          <button
            disabled={page === 1}
            onClick={() => setPage(p => p - 1)}
            style={{ padding: "7px 14px", borderRadius: 8, border: "1px solid #e2e8f0", background: "#fff", fontSize: 13, cursor: page === 1 ? "not-allowed" : "pointer", color: page === 1 ? "#cbd5e1" : "#0f172a", fontWeight: 600 }}
          >
            ← Anterior
          </button>
          <span style={{ padding: "7px 16px", fontSize: 13, color: "#64748b", fontWeight: 600 }}>
            {page} / {totalPages}
          </span>
          <button
            disabled={page === totalPages}
            onClick={() => setPage(p => p + 1)}
            style={{ padding: "7px 14px", borderRadius: 8, border: "1px solid #e2e8f0", background: "#fff", fontSize: 13, cursor: page === totalPages ? "not-allowed" : "pointer", color: page === totalPages ? "#cbd5e1" : "#0f172a", fontWeight: 600 }}
          >
            Siguiente →
          </button>
        </div>
      )}

      {/* Modal Visor de Documentos (Cédula de Identidad, Título de Bachiller, Perfil) */}
      <ModalDocumentosEstudiante
        estudiante={estudianteDoc}
        onClose={() => setEstudianteDoc(null)}
        onDocumentoActualizado={() => {
          fetchEstudiantes({ page, pageSize: PAGE_SIZE, search: query }).then(res => {
            setEstudiantes(res.items);
            setTotal(res.meta.total);
          });
        }}
      />
    </div>
  );
}
