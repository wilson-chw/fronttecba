import { useEffect, useState } from "react";
import {
  Award,
  BookOpen,
  CalendarCheck,
  CalendarDays,
  CheckCircle2,
  CreditCard,
  FileSpreadsheet,
  GraduationCap,
  Loader2,
  Mail,
  ShieldCheck,
  User,
} from "lucide-react";

import { fetchMiPerfilEstudiante, type PerfilEstudiante } from "../../api/client";
import { useAuth } from "../../hooks/AuthProvider";

export function PortalEstudiantePage() {
  const { user } = useAuth();
  const [perfil, setPerfil] = useState<PerfilEstudiante | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let isMounted = true;
    fetchMiPerfilEstudiante()
      .then((data) => {
        if (isMounted) setPerfil(data);
      })
      .catch((err) => {
        console.error("Error al cargar perfil de estudiante:", err);
      })
      .finally(() => {
        if (isMounted) setLoading(false);
      });
    return () => {
      isMounted = false;
    };
  }, []);

  const nombreMostrar = perfil?.nombre_completo || user?.nombre_completo || "Estudiante";
  const correoMostrar = perfil?.correo_institucional || perfil?.correo || user?.usuario_login || "No registrado";
  const ciMostrar = perfil?.cedula_identidad
    ? `${perfil.cedula_identidad}${perfil.emision_ci ? ` ${perfil.emision_ci}` : ""}`
    : "Sin CI registrado";

  return (
    <div style={{ padding: "28px 32px", maxWidth: 1400, margin: "0 auto" }}>
      {/* Bienvenida y Encabezado */}
      <div
        style={{
          background: "linear-gradient(135deg, #0f172a 0%, #1e293b 100%)",
          borderRadius: 20,
          padding: "32px 36px",
          color: "#ffffff",
          position: "relative",
          overflow: "hidden",
          boxShadow: "0 10px 25px -5px rgba(15, 23, 42, 0.15)",
          marginBottom: 28,
        }}
      >
        <div
          style={{
            position: "absolute",
            top: -40,
            right: -40,
            width: 220,
            height: 220,
            borderRadius: "50%",
            background: "#dc661f",
            opacity: 0.15,
            pointerEvents: "none",
          }}
        />
        <div
          style={{
            position: "absolute",
            bottom: -30,
            left: 100,
            width: 140,
            height: 140,
            borderRadius: "50%",
            background: "#2563eb",
            opacity: 0.1,
            pointerEvents: "none",
          }}
        />

        <div style={{ position: "relative", zIndex: 1 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 12 }}>
            <span
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 6,
                background: "rgba(220, 102, 31, 0.2)",
                color: "#f97316",
                padding: "4px 12px",
                borderRadius: 20,
                fontSize: 12,
                fontWeight: 700,
                letterSpacing: "0.04em",
                border: "1px solid rgba(220, 102, 31, 0.3)",
              }}
            >
              <ShieldCheck size={14} /> Portal Oficial del Alumno
            </span>
            <span
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 6,
                background: "rgba(16, 185, 129, 0.2)",
                color: "#34d399",
                padding: "4px 12px",
                borderRadius: 20,
                fontSize: 12,
                fontWeight: 700,
                border: "1px solid rgba(16, 185, 129, 0.3)",
              }}
            >
              <CheckCircle2 size={14} /> Cuenta Activa
            </span>
          </div>

          <h1
            style={{
              margin: "0 0 8px 0",
              fontSize: 26,
              fontWeight: 800,
              letterSpacing: "-0.02em",
            }}
          >
            Bienvenido(a), <span style={{ color: "#f97316" }}>{nombreMostrar}</span>
          </h1>
          <p
            style={{
              margin: 0,
              fontSize: 14,
              color: "#94a3b8",
              maxWidth: 700,
              lineHeight: 1.5,
            }}
          >
            Plataforma académica integral de TECBA. Desde aquí podrás consultar tu información académica,
            kardex, horarios de clases, calificaciones y estado financiero.
          </p>
        </div>
      </div>

      {loading ? (
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: "60px 0",
            gap: 12,
            color: "#64748b",
          }}
        >
          <Loader2 className="animate-spin" size={24} />
          <span style={{ fontSize: 14, fontWeight: 600 }}>Cargando datos del estudiante...</span>
        </div>
      ) : (
        <>
          {/* Tarjeta de Información del Estudiante */}
          <div
            style={{
              background: "#ffffff",
              borderRadius: 18,
              padding: 26,
              border: "1px solid #e2e8f0",
              boxShadow: "0 4px 6px -1px rgba(0, 0, 0, 0.05)",
              marginBottom: 28,
            }}
          >
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                borderBottom: "1px solid #f1f5f9",
                paddingBottom: 16,
                marginBottom: 20,
              }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                <div
                  style={{
                    width: 44,
                    height: 44,
                    borderRadius: 12,
                    background: "rgba(220, 102, 31, 0.1)",
                    color: "#dc661f",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <GraduationCap size={24} />
                </div>
                <div>
                  <h2 style={{ margin: 0, fontSize: 17, fontWeight: 700, color: "#1e293b" }}>
                    Ficha y Datos Académicos
                  </h2>
                  <p style={{ margin: "2px 0 0", fontSize: 12.5, color: "#64748b" }}>
                    Información institucional registrada en el sistema
                  </p>
                </div>
              </div>
              {perfil?.numero_matricula && (
                <div
                  style={{
                    background: "#f8fafc",
                    border: "1px solid #e2e8f0",
                    padding: "6px 14px",
                    borderRadius: 10,
                    fontSize: 12.5,
                    fontWeight: 700,
                    color: "#334155",
                  }}
                >
                  Matrícula: <span style={{ color: "#dc661f" }}>{perfil.numero_matricula}</span>
                </div>
              )}
            </div>

            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))",
                gap: 16,
              }}
            >
              <div
                style={{
                  background: "#f8fafc",
                  padding: 16,
                  borderRadius: 12,
                  border: "1px solid #edf2f7",
                }}
              >
                <div style={{ display: "flex", alignItems: "center", gap: 8, color: "#64748b", marginBottom: 6 }}>
                  <User size={15} />
                  <span style={{ fontSize: 11.5, fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.05em" }}>
                    Nombre Completo
                  </span>
                </div>
                <div style={{ fontSize: 14.5, fontWeight: 700, color: "#0f172a" }}>
                  {nombreMostrar}
                </div>
              </div>

              <div
                style={{
                  background: "#f8fafc",
                  padding: 16,
                  borderRadius: 12,
                  border: "1px solid #edf2f7",
                }}
              >
                <div style={{ display: "flex", alignItems: "center", gap: 8, color: "#64748b", marginBottom: 6 }}>
                  <CreditCard size={15} />
                  <span style={{ fontSize: 11.5, fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.05em" }}>
                    Cédula de Identidad (CI)
                  </span>
                </div>
                <div style={{ fontSize: 14.5, fontWeight: 700, color: "#0f172a" }}>
                  {ciMostrar}
                </div>
              </div>

              <div
                style={{
                  background: "#f8fafc",
                  padding: 16,
                  borderRadius: 12,
                  border: "1px solid #edf2f7",
                }}
              >
                <div style={{ display: "flex", alignItems: "center", gap: 8, color: "#64748b", marginBottom: 6 }}>
                  <Mail size={15} />
                  <span style={{ fontSize: 11.5, fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.05em" }}>
                    Correo Institucional
                  </span>
                </div>
                <div style={{ fontSize: 14, fontWeight: 600, color: "#0f172a", wordBreak: "break-all" }}>
                  {correoMostrar}
                </div>
              </div>

              <div
                style={{
                  background: "#f8fafc",
                  padding: 16,
                  borderRadius: 12,
                  border: "1px solid #edf2f7",
                }}
              >
                <div style={{ display: "flex", alignItems: "center", gap: 8, color: "#64748b", marginBottom: 6 }}>
                  <GraduationCap size={15} />
                  <span style={{ fontSize: 11.5, fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.05em" }}>
                    Código de Estudiante
                  </span>
                </div>
                <div style={{ fontSize: 14.5, fontWeight: 700, color: "#dc661f" }}>
                  {perfil?.codigo_estudiante || "Pendiente"}
                </div>
              </div>

              <div
                style={{
                  background: "#f8fafc",
                  padding: 16,
                  borderRadius: 12,
                  border: "1px solid #edf2f7",
                }}
              >
                <div style={{ display: "flex", alignItems: "center", gap: 8, color: "#64748b", marginBottom: 6 }}>
                  <BookOpen size={15} />
                  <span style={{ fontSize: 11.5, fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.05em" }}>
                    Carrera
                  </span>
                </div>
                <div style={{ fontSize: 14.5, fontWeight: 700, color: "#0f172a" }}>
                  {perfil?.carrera_nombre || "No asignada"}
                </div>
              </div>

              <div
                style={{
                  background: "#f8fafc",
                  padding: 16,
                  borderRadius: 12,
                  border: "1px solid #edf2f7",
                }}
              >
                <div style={{ display: "flex", alignItems: "center", gap: 8, color: "#64748b", marginBottom: 6 }}>
                  <CalendarDays size={15} />
                  <span style={{ fontSize: 11.5, fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.05em" }}>
                    Período Académico
                  </span>
                </div>
                <div style={{ fontSize: 14.5, fontWeight: 700, color: "#0f172a" }}>
                  {perfil?.periodo_nombre || "Período actual"}
                </div>
              </div>
            </div>
          </div>

          {/* Módulos en Proceso / Navegación Rápida */}
          <div>
            <div style={{ marginBottom: 16 }}>
              <h3 style={{ margin: 0, fontSize: 16, fontWeight: 700, color: "#1e293b" }}>
                Módulos del Portal Académico
              </h3>
              <p style={{ margin: "2px 0 0", fontSize: 13, color: "#64748b" }}>
                Funcionalidades del portal del estudiante
              </p>
            </div>

            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))",
                gap: 16,
              }}
            >
              {[
                {
                  title: "Kardex Académico",
                  desc: "Historial completo de materias cursadas, aprobadas y avance curricular.",
                  icon: FileSpreadsheet,
                  color: "#2563eb",
                  tag: "En desarrollo",
                },
                {
                  title: "Calificaciones",
                  desc: "Consulta de notas parciales y calificaciones finales registradas por docentes.",
                  icon: Award,
                  color: "#10b981",
                  tag: "En desarrollo",
                },
                {
                  title: "Horario Semanal",
                  desc: "Visualización de materias, docentes, aulas y turnos asignados.",
                  icon: CalendarDays,
                  color: "#dc661f",
                  tag: "En desarrollo",
                },
                {
                  title: "Asistencias",
                  desc: "Monitoreo del porcentaje de asistencia y sesiones acumuladas por materia.",
                  icon: CalendarCheck,
                  color: "#8b5cf6",
                  tag: "En desarrollo",
                },
              ].map((mod) => {
                const IconComp = mod.icon;
                return (
                  <div
                    key={mod.title}
                    style={{
                      background: "#ffffff",
                      borderRadius: 14,
                      padding: 20,
                      border: "1px solid #e2e8f0",
                      display: "flex",
                      flexDirection: "column",
                      justifyContent: "space-between",
                    }}
                  >
                    <div>
                      <div
                        style={{
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "space-between",
                          marginBottom: 14,
                        }}
                      >
                        <div
                          style={{
                            width: 38,
                            height: 38,
                            borderRadius: 10,
                            background: `${mod.color}15`,
                            color: mod.color,
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "center",
                          }}
                        >
                          <IconComp size={20} />
                        </div>
                        <span
                          style={{
                            background: "#f1f5f9",
                            color: "#64748b",
                            padding: "3px 8px",
                            borderRadius: 6,
                            fontSize: 11,
                            fontWeight: 700,
                          }}
                        >
                          {mod.tag}
                        </span>
                      </div>
                      <h4 style={{ margin: "0 0 6px 0", fontSize: 15, fontWeight: 700, color: "#1e293b" }}>
                        {mod.title}
                      </h4>
                      <p style={{ margin: 0, fontSize: 12.5, color: "#64748b", lineHeight: 1.45 }}>
                        {mod.desc}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
