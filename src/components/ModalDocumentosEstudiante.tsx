import { useEffect, useState, useRef } from "react";
import { X, FileText, Download, ExternalLink, Upload, CheckCircle2, AlertCircle, Eye, User, GraduationCap, Award } from "lucide-react";
import type { Estudiante } from "../types/api";
import { fetchFotosEstudiante, uploadFotoEstudiante, downloadFichaInscripcionPdf, resolveUploadUrl } from "../api/client";

interface Props {
  estudiante: Estudiante | null;
  onClose: () => void;
  onDocumentoActualizado?: () => void;
}

type TabTipo = "ci" | "diploma" | "perfil";

export function ModalDocumentosEstudiante({ estudiante, onClose, onDocumentoActualizado }: Props) {
  const [activeTab, setActiveTab] = useState<TabTipo>("ci");
  const [fotos, setFotos] = useState<{ ci: string | null; diploma: string | null; perfil: string | null }>({
    ci: null,
    diploma: null,
    perfil: null,
  });
  const [loading, setLoading] = useState(true);
  const [subiendo, setSubiendo] = useState(false);
  const [descargandoPdf, setDescargandoPdf] = useState(false);
  const [msg, setMsg] = useState<{ text: string; error?: boolean } | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!estudiante) return;
    setLoading(true);
    setMsg(null);
    // Iniciar con las que vengan de estudiante si ya están resueltas
    setFotos({
      ci: estudiante.foto_ci_url ?? null,
      diploma: estudiante.foto_diploma_url ?? null,
      perfil: estudiante.foto_perfil_url ?? null,
    });

    fetchFotosEstudiante(estudiante.id)
      .then(res => setFotos(res))
      .catch(() => {
        // Fallback no crítico
      })
      .finally(() => setLoading(false));
  }, [estudiante]);

  if (!estudiante) return null;

  const handleSubirArchivo = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setSubiendo(true);
    setMsg(null);
    try {
      const res = await uploadFotoEstudiante(estudiante.id, activeTab, file);
      setFotos(f => ({ ...f, [activeTab]: res.url }));
      setMsg({ text: `Documento guardado correctamente.` });
      if (onDocumentoActualizado) onDocumentoActualizado();
    } catch {
      setMsg({ text: "No se pudo subir el archivo. Intentá con formato JPG o PNG.", error: true });
    } finally {
      setSubiendo(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const handleDescargarPdf = async () => {
    setDescargandoPdf(true);
    try {
      await downloadFichaInscripcionPdf(estudiante.id, estudiante.codigo_estudiante);
    } catch {
      setMsg({ text: "Error al generar la ficha en PDF.", error: true });
    } finally {
      setDescargandoPdf(false);
    }
  };

  const currentUrl = resolveUploadUrl(fotos[activeTab]);

  const tabs: { key: TabTipo; label: string; icon: React.ReactNode; count: boolean }[] = [
    { key: "ci", label: "Cédula de Identidad", icon: <Eye size={14} />, count: Boolean(fotos.ci) },
    { key: "diploma", label: "Título de Bachiller", icon: <Award size={14} />, count: Boolean(fotos.diploma) },
    { key: "perfil", label: "Foto de Perfil", icon: <User size={14} />, count: Boolean(fotos.perfil) },
  ];

  return (
    <div
      role="dialog"
      aria-modal="true"
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 9999,
        backgroundColor: "rgba(15, 23, 42, 0.7)",
        backdropFilter: "blur(4px)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: "16px",
      }}
      onClick={onClose}
    >
      <div
        style={{
          backgroundColor: "#fff",
          borderRadius: 20,
          maxWidth: 720,
          width: "100%",
          maxHeight: "92vh",
          display: "flex",
          flexDirection: "column",
          boxShadow: "0 25px 50px -12px rgba(0, 0, 0, 0.35)",
          border: "1px solid #e2e8f0",
          overflow: "hidden",
        }}
        onClick={e => e.stopPropagation()}
      >
        {/* Header */}
        <div
          style={{
            padding: "20px 24px",
            borderBottom: "1px solid #e2e8f0",
            background: "#f8fafc",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
            {fotos.perfil ? (
              <img
                src={fotos.perfil}
                alt={estudiante.nombre_completo}
                style={{
                  width: 46,
                  height: 46,
                  borderRadius: "50%",
                  objectFit: "cover",
                  border: "2px solid #fed7b0",
                }}
              />
            ) : (
              <div
                style={{
                  width: 46,
                  height: 46,
                  borderRadius: "50%",
                  background: "#fed7b0",
                  color: "#c2410c",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  fontWeight: 800,
                  fontSize: 16,
                }}
              >
                {estudiante.nombres.charAt(0)}
                {estudiante.apellido_paterno ? estudiante.apellido_paterno.charAt(0) : ""}
              </div>
            )}
            <div>
              <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <h3 style={{ margin: 0, fontSize: 16, fontWeight: 800, color: "#0f172a" }}>
                  {estudiante.nombre_completo}
                </h3>
                <span
                  style={{
                    fontSize: 11,
                    fontWeight: 700,
                    fontFamily: "monospace",
                    background: "#ffedd5",
                    color: "#c2410c",
                    padding: "2px 8px",
                    borderRadius: 6,
                  }}
                >
                  {estudiante.codigo_estudiante ?? `EST-${estudiante.id}`}
                </span>
              </div>
              <p style={{ margin: "3px 0 0", fontSize: 12, color: "#64748b" }}>
                CI: <strong style={{ color: "#0369a1" }}>{estudiante.cedula_identidad ?? "—"}</strong>
                {estudiante.carrera_nombre ? ` · Carrera: ${estudiante.carrera_nombre}` : ""}
                {estudiante.registrado_por_nombre ? ` · Registrado por: ${estudiante.registrado_por_nombre}` : ""}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            title="Cerrar"
            style={{
              background: "#e2e8f0",
              border: "none",
              borderRadius: "50%",
              width: 32,
              height: 32,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              cursor: "pointer",
              color: "#475569",
            }}
          >
            <X size={16} />
          </button>
        </div>

        {/* Tabs de Documentos */}
        <div
          style={{
            display: "flex",
            gap: 4,
            padding: "10px 24px 0",
            borderBottom: "1px solid #e2e8f0",
            background: "#fff",
          }}
        >
          {tabs.map(t => {
            const isSelected = activeTab === t.key;
            return (
              <button
                key={t.key}
                type="button"
                onClick={() => {
                  setActiveTab(t.key);
                  setMsg(null);
                }}
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 8,
                  padding: "10px 16px",
                  fontSize: 13,
                  fontWeight: isSelected ? 800 : 600,
                  border: "none",
                  borderBottom: isSelected ? "3px solid #dc661f" : "3px solid transparent",
                  background: "transparent",
                  color: isSelected ? "#dc661f" : "#64748b",
                  cursor: "pointer",
                  transition: "all 0.15s",
                }}
              >
                {t.icon}
                <span>{t.label}</span>
                <span
                  style={{
                    fontSize: 10,
                    fontWeight: 700,
                    padding: "2px 6px",
                    borderRadius: 10,
                    background: t.count ? "#dcfce7" : "#f1f5f9",
                    color: t.count ? "#15803d" : "#94a3b8",
                  }}
                >
                  {t.count ? "✓ Adjuntado" : "Pendiente"}
                </span>
              </button>
            );
          })}
        </div>

        {/* Mensaje de estado */}
        {msg && (
          <div
            style={{
              margin: "12px 24px 0",
              padding: "8px 14px",
              borderRadius: 8,
              fontSize: 12,
              fontWeight: 600,
              background: msg.error ? "#fef2f2" : "#f0fdf4",
              border: `1px solid ${msg.error ? "#fca5a5" : "#86efac"}`,
              color: msg.error ? "#991b1b" : "#166534",
              display: "flex",
              alignItems: "center",
              gap: 8,
            }}
          >
            {msg.error ? <AlertCircle size={14} /> : <CheckCircle2 size={14} />}
            {msg.text}
          </div>
        )}

        {/* Visor del Documento */}
        <div
          style={{
            flex: 1,
            overflowY: "auto",
            padding: "20px 24px",
            background: "#f8fafc",
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            minHeight: 340,
          }}
        >
          {loading ? (
            <div style={{ textAlign: "center", color: "#64748b", fontSize: 13 }}>
              Cargando documento...
            </div>
          ) : currentUrl ? (
            <div style={{ width: "100%", display: "flex", flexDirection: "column", alignItems: "center", gap: 14 }}>
              <div
                style={{
                  position: "relative",
                  maxHeight: "50vh",
                  maxWidth: "100%",
                  background: "#fff",
                  borderRadius: 12,
                  boxShadow: "0 4px 20px rgba(0,0,0,0.08)",
                  border: "1px solid #e2e8f0",
                  padding: 8,
                  overflow: "hidden",
                }}
              >
                <img
                  src={currentUrl}
                  alt={tabs.find(t => t.key === activeTab)?.label}
                  style={{
                    maxHeight: "46vh",
                    maxWidth: "100%",
                    objectFit: "contain",
                    borderRadius: 8,
                    display: "block",
                  }}
                />
              </div>

              {/* Botonera del visor */}
              <div style={{ display: "flex", gap: 10, flexWrap: "wrap", justifyContent: "center" }}>
                <a
                  href={currentUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: 6,
                    padding: "8px 14px",
                    background: "#fff",
                    color: "#0369a1",
                    border: "1.5px solid #bae6fd",
                    borderRadius: 8,
                    fontSize: 12,
                    fontWeight: 700,
                    textDecoration: "none",
                  }}
                >
                  <ExternalLink size={13} /> Ver tamaño completo
                </a>
                <a
                  href={currentUrl}
                  download
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: 6,
                    padding: "8px 14px",
                    background: "#fff",
                    color: "#334155",
                    border: "1.5px solid #cbd5e1",
                    borderRadius: 8,
                    fontSize: 12,
                    fontWeight: 700,
                    textDecoration: "none",
                  }}
                >
                  <Download size={13} /> Descargar archivo
                </a>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={subiendo}
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: 6,
                    padding: "8px 14px",
                    background: "#fff",
                    color: "#c2410c",
                    border: "1.5px solid #fed7b0",
                    borderRadius: 8,
                    fontSize: 12,
                    fontWeight: 700,
                    cursor: subiendo ? "not-allowed" : "pointer",
                  }}
                >
                  <Upload size={13} /> {subiendo ? "Subiendo..." : "Reemplazar documento"}
                </button>
              </div>
            </div>
          ) : (
            <div
              style={{
                textAlign: "center",
                padding: "30px 20px",
                maxWidth: 420,
                background: "#fff",
                borderRadius: 16,
                border: "2px dashed #cbd5e1",
              }}
            >
              <div
                style={{
                  width: 52,
                  height: 52,
                  borderRadius: "50%",
                  background: "#f1f5f9",
                  color: "#94a3b8",
                  display: "inline-flex",
                  alignItems: "center",
                  justifyContent: "center",
                  marginBottom: 12,
                }}
              >
                {activeTab === "ci" ? <Eye size={24} /> : activeTab === "diploma" ? <Award size={24} /> : <User size={24} />}
              </div>
              <h4 style={{ margin: "0 0 6px", fontSize: 15, fontWeight: 800, color: "#1e293b" }}>
                {tabs.find(t => t.key === activeTab)?.label} no adjuntado
              </h4>
              <p style={{ margin: "0 0 16px", fontSize: 12, color: "#64748b", lineHeight: 1.5 }}>
                Este estudiante aún no tiene este documento en su legajo digital. Podés seleccionarlo y cargarlo ahora.
              </p>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={subiendo}
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 8,
                  padding: "9px 18px",
                  background: "#dc661f",
                  color: "#fff",
                  border: "none",
                  borderRadius: 10,
                  fontSize: 13,
                  fontWeight: 700,
                  cursor: subiendo ? "not-allowed" : "pointer",
                  boxShadow: "0 4px 12px rgba(220,102,31,0.25)",
                }}
              >
                <Upload size={14} /> {subiendo ? "Subiendo archivo..." : "Seleccionar y subir archivo"}
              </button>
            </div>
          )}
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*,application/pdf"
            style={{ display: "none" }}
            onChange={handleSubirArchivo}
          />
        </div>

        {/* Footer */}
        <div
          style={{
            padding: "16px 24px",
            borderTop: "1px solid #e2e8f0",
            background: "#fff",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
          }}
        >
          <button
            type="button"
            onClick={handleDescargarPdf}
            disabled={descargandoPdf}
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 7,
              padding: "9px 16px",
              background: "#0f172a",
              color: "#fff",
              border: "none",
              borderRadius: 9,
              fontSize: 12,
              fontWeight: 700,
              cursor: descargandoPdf ? "not-allowed" : "pointer",
            }}
          >
            <FileText size={14} />
            {descargandoPdf ? "Generando Ficha..." : "Descargar Ficha en PDF"}
          </button>
          <button
            type="button"
            onClick={onClose}
            style={{
              padding: "9px 18px",
              background: "#f1f5f9",
              color: "#334155",
              border: "1px solid #cbd5e1",
              borderRadius: 9,
              fontSize: 12,
              fontWeight: 700,
              cursor: "pointer",
            }}
          >
            Cerrar visor
          </button>
        </div>
      </div>
    </div>
  );
}
