import { useEffect, useState } from "react";
import {
  AlertCircle,
  Award,
  Bell,
  BookOpen,
  Calendar,
  CheckCircle2,
  Clock,
  FileText,
  GraduationCap,
  Loader2,
  Star,
  TrendingUp,
  Trophy,
  Wallet,
} from "lucide-react";

import { fetchEstudianteDashboard, type EstudianteDashboardData } from "../../api/client";
import avatarImg from "../../img/estudiante_avatar.jpg";
import campusImg from "../../img/tecba_campus.jpg";

export function PortalEstudiantePage() {
  const [data, setData] = useState<EstudianteDashboardData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let isMounted = true;
    fetchEstudianteDashboard()
      .then((res) => {
        if (isMounted) setData(res);
      })
      .catch((err) => {
        console.error("Error al cargar dashboard del estudiante:", err);
      })
      .finally(() => {
        if (isMounted) setLoading(false);
      });
    return () => {
      isMounted = false;
    };
  }, []);

  if (loading) {
    return (
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          minHeight: "70vh",
          gap: 12,
          color: "#64748b",
        }}
      >
        <Loader2 className="animate-spin" size={28} />
        <span style={{ fontSize: 15, fontWeight: 600 }}>Cargando información académica desde la base de datos...</span>
      </div>
    );
  }

  if (!data) {
    return (
      <div style={{ padding: "60px 28px", maxWidth: 600, margin: "0 auto", textAlign: "center" }}>
        <div style={{ background: "#ffffff", border: "1px solid #e2e8f0", borderRadius: 18, padding: 36, boxShadow: "0 4px 12px rgba(0,0,0,0.04)" }}>
          <AlertCircle size={44} color="#dc2626" style={{ margin: "0 auto 16px" }} />
          <h3 style={{ fontSize: 18, fontWeight: 800, color: "#0f172a", margin: "0 0 8px" }}>
            No se pudo cargar el panel del estudiante
          </h3>
          <p style={{ fontSize: 13.5, color: "#64748b", margin: "0 0 20px" }}>
            No fue posible recuperar la información académica de la base de datos.
          </p>
          <button
            onClick={() => window.location.reload()}
            style={{
              background: "#ea580c",
              color: "#ffffff",
              border: "none",
              borderRadius: 10,
              padding: "10px 24px",
              fontWeight: 700,
              fontSize: 13.5,
              cursor: "pointer",
            }}
          >
            Reintentar
          </button>
        </div>
      </div>
    );
  }

  const estudiante = data.estudiante;
  const metricas = data.metricas;
  const proximasClases = data.proximas_clases || [];
  const calificaciones = data.ultimas_calificaciones || [];
  const notificaciones = data.notificaciones || [];

  return (
    <div style={{ padding: "20px 28px 40px", maxWidth: 1420, margin: "0 auto" }}>
      {/* 1. Encabezado de Bienvenida */}
      <div
        style={{
          background: "#ffffff",
          borderRadius: 16,
          padding: "18px 24px",
          border: "1px solid #e2e8f0",
          boxShadow: "0 2px 8px -2px rgba(15, 23, 42, 0.04)",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          flexWrap: "wrap",
          gap: 16,
          marginBottom: 20,
        }}
      >
        {/* Izquierda: Avatar y Saludo */}
        <div style={{ display: "flex", alignItems: "center", gap: 18 }}>
          <div
            style={{
              width: 64,
              height: 64,
              borderRadius: "50%",
              overflow: "hidden",
              border: "2px solid #e2e8f0",
              flexShrink: 0,
              background: "#2563eb",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <img
              src={avatarImg}
              alt={estudiante.nombre_completo}
              style={{ width: "100%", height: "100%", objectFit: "cover" }}
              onError={(e) => {
                e.currentTarget.style.display = "none";
              }}
            />
          </div>

          <div
            style={{
              width: 3,
              height: 44,
              background: "#ea580c",
              borderRadius: 2,
            }}
          />

          <div>
            <h1
              style={{
                margin: "0 0 4px 0",
                fontSize: 22,
                fontWeight: 800,
                color: "#0f172a",
                letterSpacing: "-0.02em",
              }}
            >
              ¡Bienvenido, {estudiante.primer_nombre}!
            </h1>
            <p style={{ margin: 0, fontSize: 13, color: "#64748b" }}>
              Resumen de tu información académica
            </p>
          </div>
        </div>

        {/* Derecha: Tarjeta azul suave con datos institucionales */}
        <div
          style={{
            background: "#f1f5f9",
            border: "1px solid #e2e8f0",
            borderRadius: 14,
            padding: "10px 18px",
            display: "flex",
            alignItems: "center",
            gap: 16,
          }}
        >
          <div
            style={{
              width: 42,
              height: 42,
              borderRadius: "50%",
              background: "#1e3a8a",
              color: "#ffffff",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              flexShrink: 0,
            }}
          >
            <GraduationCap size={22} strokeWidth={2.2} />
          </div>

          <div
            style={{
              display: "grid",
              gridTemplateColumns: "auto auto",
              columnGap: 24,
              rowGap: 4,
              fontSize: 12.5,
              color: "#334155",
            }}
          >
            <div>
              <span style={{ color: "#64748b", fontWeight: 500 }}>Código: </span>
              <strong style={{ color: "#0f172a" }}>{estudiante.codigo_estudiante}</strong>
            </div>
            <div>
              <span style={{ color: "#64748b", fontWeight: 500 }}>Gestión: </span>
              <strong style={{ color: "#0f172a" }}>{estudiante.gestion}</strong>
            </div>
            <div>
              <span style={{ color: "#64748b", fontWeight: 500 }}>Carrera: </span>
              <strong style={{ color: "#0f172a" }}>{estudiante.carrera_nombre}</strong>
            </div>
            <div>
              <span style={{ color: "#64748b", fontWeight: 500 }}>Periodo: </span>
              <strong style={{ color: "#0f172a" }}>{estudiante.periodo_nombre}</strong>
            </div>
          </div>
        </div>
      </div>

      {/* 2. Cuatro Tarjetas Métricas */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))",
          gap: 16,
          marginBottom: 20,
        }}
      >
        {/* Tarjeta 1: Materias Inscritas */}
        <div
          style={{
            background: "#ffffff",
            borderRadius: 14,
            padding: "18px 20px",
            border: "1px solid #e2e8f0",
            boxShadow: "0 2px 6px -1px rgba(0,0,0,0.03)",
            display: "flex",
            alignItems: "center",
            gap: 16,
          }}
        >
          <div
            style={{
              width: 48,
              height: 48,
              borderRadius: 12,
              background: "#eff6ff",
              color: "#2563eb",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              flexShrink: 0,
            }}
          >
            <BookOpen size={24} strokeWidth={2.2} />
          </div>
          <div>
            <span style={{ fontSize: 12.5, fontWeight: 600, color: "#64748b" }}>
              Materias Inscritas
            </span>
            <div style={{ display: "flex", alignItems: "baseline", gap: 8, marginTop: 2 }}>
              <span style={{ fontSize: 24, fontWeight: 800, color: "#0f172a" }}>
                {metricas.materias_inscritas}
              </span>
              <span style={{ fontSize: 11.5, fontWeight: 700, color: "#16a34a" }}>
                ↑ {metricas.materias_trend}
              </span>
            </div>
          </div>
        </div>

        {/* Tarjeta 2: Promedio General */}
        <div
          style={{
            background: "#ffffff",
            borderRadius: 14,
            padding: "18px 20px",
            border: "1px solid #e2e8f0",
            boxShadow: "0 2px 6px -1px rgba(0,0,0,0.03)",
            display: "flex",
            alignItems: "center",
            gap: 16,
          }}
        >
          <div
            style={{
              width: 48,
              height: 48,
              borderRadius: 12,
              background: "#fff7ed",
              color: "#ea580c",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              flexShrink: 0,
            }}
          >
            <Star size={24} strokeWidth={2.2} fill="#ea580c" />
          </div>
          <div>
            <span style={{ fontSize: 12.5, fontWeight: 600, color: "#64748b" }}>
              Promedio General
            </span>
            <div style={{ display: "flex", alignItems: "baseline", gap: 8, marginTop: 2 }}>
              <span style={{ fontSize: 24, fontWeight: 800, color: "#0f172a" }}>
                {Number(metricas.promedio_general).toFixed(2)}
              </span>
              <span style={{ fontSize: 11.5, fontWeight: 700, color: "#16a34a" }}>
                ↑ {metricas.promedio_trend}
              </span>
            </div>
          </div>
        </div>

        {/* Tarjeta 3: Asistencia General */}
        <div
          style={{
            background: "#ffffff",
            borderRadius: 14,
            padding: "18px 20px",
            border: "1px solid #e2e8f0",
            boxShadow: "0 2px 6px -1px rgba(0,0,0,0.03)",
            display: "flex",
            alignItems: "center",
            gap: 16,
          }}
        >
          <div
            style={{
              width: 48,
              height: 48,
              borderRadius: 12,
              background: "#f0fdf4",
              color: "#16a34a",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              flexShrink: 0,
            }}
          >
            <CheckCircle2 size={24} strokeWidth={2.2} />
          </div>
          <div>
            <span style={{ fontSize: 12.5, fontWeight: 600, color: "#64748b" }}>
              Asistencia General
            </span>
            <div style={{ display: "flex", alignItems: "baseline", gap: 8, marginTop: 2 }}>
              <span style={{ fontSize: 24, fontWeight: 800, color: "#0f172a" }}>
                {metricas.asistencia_general}%
              </span>
              <span style={{ fontSize: 11.5, fontWeight: 700, color: "#16a34a" }}>
                ↑ {metricas.asistencia_trend}
              </span>
            </div>
          </div>
        </div>

        {/* Tarjeta 4: Saldo Pendiente */}
        <div
          style={{
            background: "#ffffff",
            borderRadius: 14,
            padding: "18px 20px",
            border: "1px solid #e2e8f0",
            boxShadow: "0 2px 6px -1px rgba(0,0,0,0.03)",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
            <div
              style={{
                width: 48,
                height: 48,
                borderRadius: 12,
                background: "#fff7ed",
                color: "#ea580c",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                flexShrink: 0,
              }}
            >
              <Wallet size={24} strokeWidth={2.2} />
            </div>
            <div>
              <span style={{ fontSize: 12.5, fontWeight: 600, color: "#64748b" }}>
                Saldo Pendiente
              </span>
              <div style={{ marginTop: 2 }}>
                <span style={{ fontSize: 24, fontWeight: 800, color: "#0f172a" }}>
                  {metricas.saldo_formateado}
                </span>
              </div>
            </div>
          </div>

          <div
            style={{
              width: 26,
              height: 26,
              borderRadius: "50%",
              background: "#ffedd5",
              color: "#ea580c",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontSize: 13,
              fontWeight: 800,
            }}
          >
            !
          </div>
        </div>
      </div>

      {/* 3. Fila Intermedia: Mi Rendimiento Académico y Próximas Clases */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "1.2fr 1fr",
          gap: 18,
          marginBottom: 20,
        }}
      >
        {/* Mi Rendimiento Académico */}
        <div
          style={{
            background: "#ffffff",
            borderRadius: 16,
            padding: "20px 22px",
            border: "1px solid #e2e8f0",
            boxShadow: "0 2px 8px -2px rgba(15, 23, 42, 0.04)",
          }}
        >
          {/* Header */}
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              marginBottom: 16,
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <div style={{ color: "#ea580c" }}>
                <TrendingUp size={20} strokeWidth={2.5} />
              </div>
              <h2 style={{ margin: 0, fontSize: 15.5, fontWeight: 700, color: "#0f172a" }}>
                Mi Rendimiento Académico
              </h2>
            </div>
            <div
              style={{
                fontSize: 12,
                fontWeight: 600,
                color: "#475569",
                background: "#f8fafc",
                padding: "4px 10px",
                borderRadius: 8,
                border: "1px solid #e2e8f0",
                display: "flex",
                alignItems: "center",
                gap: 4,
                cursor: "pointer",
              }}
            >
              <span>Gestión 2026</span>
              <span style={{ fontSize: 10 }}>▼</span>
            </div>
          </div>

          {/* Body: Gráfica de Líneas + Medidor Gauge */}
          <div style={{ display: "grid", gridTemplateColumns: "1.4fr 1fr", gap: 16, alignItems: "center" }}>
            {/* Gráfica Lineal */}
            <div>
              {/* Legend */}
              <div style={{ display: "flex", alignItems: "center", gap: 16, fontSize: 11, marginBottom: 8 }}>
                <div style={{ display: "flex", alignItems: "center", gap: 5 }}>
                  <span
                    style={{
                      width: 8,
                      height: 8,
                      borderRadius: "50%",
                      background: "#2563eb",
                    }}
                  />
                  <span style={{ color: "#475569", fontWeight: 600 }}>Promedio</span>
                </div>
                <div style={{ display: "flex", alignItems: "center", gap: 5 }}>
                  <span
                    style={{
                      width: 14,
                      height: 0,
                      borderTop: "2px dashed #f97316",
                    }}
                  />
                  <span style={{ color: "#475569", fontWeight: 600 }}>Meta (70)</span>
                </div>
              </div>

              {/* SVG Line Chart */}
              <div style={{ position: "relative", height: 160 }}>
                <svg viewBox="0 0 300 160" width="100%" height="160" style={{ overflow: "visible" }}>
                  {/* Grid Lines */}
                  {[0, 20, 40, 60, 80, 100].map((val) => {
                    const y = 140 - (val / 100) * 120;
                    return (
                      <g key={val}>
                        <line x1="30" y1={y} x2="290" y2={y} stroke="#f1f5f9" strokeWidth="1" />
                        <text x="22" y={y + 3} fontSize="9" fill="#94a3b8" textAnchor="end">
                          {val}
                        </text>
                      </g>
                    );
                  })}

                  {/* Horizontal Meta (70) Dashed Line */}
                  <line
                    x1="30"
                    y1={140 - (70 / 100) * 120}
                    x2="290"
                    y2={140 - (70 / 100) * 120}
                    stroke="#f97316"
                    strokeWidth="1.5"
                    strokeDasharray="4 3"
                  />

                  {/* Line Graph from (75, 72.5) to (245, 85.0) */}
                  {/* y1 = 140 - (72.5 / 100) * 120 = 53 */}
                  {/* y2 = 140 - (85.0 / 100) * 120 = 38 */}
                  <line x1="75" y1="53" x2="245" y2="38" stroke="#2563eb" strokeWidth="2.5" />

                  {/* Data Points */}
                  <circle cx="75" cy="53" r="5" fill="#2563eb" stroke="#ffffff" strokeWidth="2" />
                  <text x="75" y="42" fontSize="10" fontWeight="700" fill="#0f172a" textAnchor="middle">
                    72.5
                  </text>
                  <text x="75" y="154" fontSize="10" fontWeight="600" fill="#64748b" textAnchor="middle">
                    I-2026
                  </text>

                  <circle cx="245" cy="38" r="5" fill="#2563eb" stroke="#ffffff" strokeWidth="2" />
                  <text x="245" y="27" fontSize="10" fontWeight="700" fill="#0f172a" textAnchor="middle">
                    85.0
                  </text>
                  <text x="245" y="154" fontSize="10" fontWeight="600" fill="#64748b" textAnchor="middle">
                    II-2026
                  </text>
                </svg>
              </div>
            </div>

            {/* Medidor Circular Donut */}
            <div
              style={{
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                justifyContent: "center",
                textAlign: "center",
                paddingLeft: 8,
              }}
            >
              <span style={{ fontSize: 12, fontWeight: 700, color: "#334155", marginBottom: 6 }}>
                Promedio Actual
              </span>

              {/* Gauge Donut */}
              <div style={{ position: "relative", width: 110, height: 110 }}>
                <svg viewBox="0 0 100 100" width="110" height="110" style={{ transform: "rotate(-90deg)" }}>
                  {/* Fondo del anillo */}
                  <circle
                    cx="50"
                    cy="50"
                    r="40"
                    fill="transparent"
                    stroke="#f1f5f9"
                    strokeWidth="9"
                  />
                  {/* Progreso del anillo (85%) */}
                  <circle
                    cx="50"
                    cy="50"
                    r="40"
                    fill="transparent"
                    stroke="#ea580c"
                    strokeWidth="9"
                    strokeDasharray={2 * Math.PI * 40}
                    strokeDashoffset={2 * Math.PI * 40 * (1 - 0.85)}
                    strokeLinecap="round"
                  />
                </svg>
                {/* Texto central */}
                <div
                  style={{
                    position: "absolute",
                    inset: 0,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <span style={{ fontSize: 22, fontWeight: 800, color: "#0f172a" }}>85.0</span>
                </div>
              </div>

              {/* Indicador de Desempeño */}
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 5,
                  marginTop: 6,
                  color: "#ea580c",
                }}
              >
                <Trophy size={14} fill="#ea580c" />
                <span style={{ fontSize: 12.5, fontWeight: 700 }}>Excelente</span>
              </div>
            </div>
          </div>
        </div>

        {/* Próximas Clases */}
        <div
          style={{
            background: "#ffffff",
            borderRadius: 16,
            padding: "20px 22px",
            border: "1px solid #e2e8f0",
            boxShadow: "0 2px 8px -2px rgba(15, 23, 42, 0.04)",
            display: "flex",
            flexDirection: "column",
            justifyContent: "space-between",
          }}
        >
          {/* Header */}
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              marginBottom: 14,
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <div style={{ color: "#ea580c" }}>
                <Calendar size={19} strokeWidth={2.4} />
              </div>
              <h2 style={{ margin: 0, fontSize: 15.5, fontWeight: 700, color: "#0f172a" }}>
                Próximas Clases
              </h2>
            </div>
            <a
              href="#horario"
              style={{
                fontSize: 12,
                fontWeight: 700,
                color: "#ea580c",
                textDecoration: "none",
              }}
            >
              Ver todas →
            </a>
          </div>

          {/* Tabla de Clases */}
          <div style={{ width: "100%", overflowX: "auto" }}>
            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 12.5 }}>
              <thead>
                <tr style={{ borderBottom: "1px solid #f1f5f9", textAlign: "left", color: "#64748b" }}>
                  <th style={{ padding: "8px 6px", fontWeight: 600 }}>Hora</th>
                  <th style={{ padding: "8px 6px", fontWeight: 600 }}>Asignatura</th>
                  <th style={{ padding: "8px 6px", fontWeight: 600 }}>Aula</th>
                </tr>
              </thead>
              <tbody>
                {proximasClases.length === 0 ? (
                  <tr>
                    <td colSpan={3} style={{ padding: "20px 8px", textAlign: "center", color: "#64748b" }}>
                      No tienes clases programadas para hoy.
                    </td>
                  </tr>
                ) : (
                  proximasClases.slice(0, 4).map((c, i) => (
                    <tr key={i} style={{ borderBottom: i < proximasClases.length - 1 ? "1px solid #f8fafc" : "none" }}>
                      <td style={{ padding: "12px 6px", color: "#475569", whiteSpace: "nowrap" }}>
                        <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
                          <Clock size={13} color="#94a3b8" />
                          <span>{c.hora}</span>
                        </span>
                      </td>
                      <td style={{ padding: "12px 6px", fontWeight: 600, color: "#0f172a" }}>
                        {c.asignatura}
                      </td>
                      <td style={{ padding: "12px 6px", color: "#64748b", whiteSpace: "nowrap" }}>
                        {c.aula}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* 4. Fila Inferior: Últimas Calificaciones y Notificaciones Recientes / Banner Institucional */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "1.1fr 1.3fr",
          gap: 18,
        }}
      >
        {/* Últimas Calificaciones */}
        <div
          style={{
            background: "#ffffff",
            borderRadius: 16,
            padding: "20px 22px",
            border: "1px solid #e2e8f0",
            boxShadow: "0 2px 8px -2px rgba(15, 23, 42, 0.04)",
          }}
        >
          {/* Header */}
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              marginBottom: 14,
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <div style={{ color: "#ea580c" }}>
                <FileText size={19} strokeWidth={2.4} />
              </div>
              <h2 style={{ margin: 0, fontSize: 15.5, fontWeight: 700, color: "#0f172a" }}>
                Últimas Calificaciones
              </h2>
            </div>
            <a
              href="#calificaciones"
              style={{
                fontSize: 12,
                fontWeight: 700,
                color: "#ea580c",
                textDecoration: "none",
              }}
            >
              Ver todas →
            </a>
          </div>

          {/* Tabla de Calificaciones */}
          <div style={{ width: "100%", overflowX: "auto" }}>
            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 12.5 }}>
              <thead>
                <tr style={{ borderBottom: "1px solid #f1f5f9", textAlign: "left", color: "#64748b" }}>
                  <th style={{ padding: "8px 6px", fontWeight: 600 }}>Materia</th>
                  <th style={{ padding: "8px 6px", fontWeight: 600 }}>Evaluación</th>
                  <th style={{ padding: "8px 6px", fontWeight: 600 }}>Nota</th>
                  <th style={{ padding: "8px 6px", fontWeight: 600 }}>Estado</th>
                </tr>
              </thead>
              <tbody>
                {calificaciones.length === 0 ? (
                  <tr>
                    <td colSpan={4} style={{ padding: "20px 8px", textAlign: "center", color: "#64748b" }}>
                      No se registran calificaciones en este periodo.
                    </td>
                  </tr>
                ) : (
                  calificaciones.slice(0, 4).map((item, idx) => (
                    <tr key={idx} style={{ borderBottom: idx < calificaciones.length - 1 ? "1px solid #f8fafc" : "none" }}>
                      <td style={{ padding: "12px 6px", fontWeight: 600, color: "#0f172a" }}>
                        {item.materia}
                      </td>
                      <td style={{ padding: "12px 6px", color: "#64748b" }}>
                        {item.evaluacion}
                      </td>
                      <td style={{ padding: "12px 6px", fontWeight: 700, color: "#0f172a" }}>
                        {item.nota}
                      </td>
                      <td style={{ padding: "12px 6px" }}>
                        <span
                          style={{
                            background: item.estado === "Aprobado" ? "#dcfce7" : "#fee2e2",
                            color: item.estado === "Aprobado" ? "#15803d" : "#b91c1c",
                            padding: "3px 10px",
                            borderRadius: 12,
                            fontSize: 11.5,
                            fontWeight: 700,
                          }}
                        >
                          {item.estado}
                        </span>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Notificaciones Recientes y Banner Campus */}
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 14 }}>
          {/* Notificaciones Recientes */}
          <div
            style={{
              background: "#ffffff",
              borderRadius: 16,
              padding: "18px 20px",
              border: "1px solid #e2e8f0",
              boxShadow: "0 2px 8px -2px rgba(15, 23, 42, 0.04)",
              display: "flex",
              flexDirection: "column",
              justifyContent: "space-between",
            }}
          >
            <div>
              {/* Header */}
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  marginBottom: 12,
                }}
              >
                <div style={{ display: "flex", alignItems: "center", gap: 7 }}>
                  <div style={{ color: "#ea580c" }}>
                    <Bell size={18} strokeWidth={2.4} />
                  </div>
                  <h3 style={{ margin: 0, fontSize: 14, fontWeight: 700, color: "#0f172a" }}>
                    Notificaciones Recientes
                  </h3>
                </div>
                <a
                  href="#notificaciones"
                  style={{
                    fontSize: 11.5,
                    fontWeight: 700,
                    color: "#ea580c",
                    textDecoration: "none",
                  }}
                >
                  Ver todas →
                </a>
              </div>

              {/* Items */}
              <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                {notificaciones.map((n) => (
                  <div key={n.id} style={{ display: "flex", alignItems: "flex-start", gap: 10 }}>
                    <span
                      style={{
                        width: 8,
                        height: 8,
                        borderRadius: "50%",
                        background: n.color,
                        marginTop: 4,
                        flexShrink: 0,
                      }}
                    />
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <p style={{ margin: 0, fontSize: 12, fontWeight: 700, color: "#0f172a" }}>
                        {n.titulo}
                      </p>
                      <p
                        style={{
                          margin: "2px 0 0",
                          fontSize: 11,
                          color: "#64748b",
                          lineHeight: 1.35,
                        }}
                      >
                        {n.descripcion}
                      </p>
                    </div>
                    <span style={{ fontSize: 10, color: "#94a3b8", whiteSpace: "nowrap" }}>
                      {n.fecha}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Banner Institucional SGETECBA */}
          <div
            style={{
              position: "relative",
              borderRadius: 16,
              overflow: "hidden",
              boxShadow: "0 2px 8px -2px rgba(15, 23, 42, 0.08)",
              minHeight: 180,
              display: "flex",
              flexDirection: "column",
              justifyContent: "flex-end",
            }}
          >
            {/* Foto del Campus */}
            <img
              src={campusImg}
              alt="Campus TECBA"
              style={{
                position: "absolute",
                inset: 0,
                width: "100%",
                height: "100%",
                objectFit: "cover",
              }}
            />

            {/* Overlay sutil para legibilidad */}
            <div
              style={{
                position: "absolute",
                inset: 0,
                background: "linear-gradient(to top, rgba(15,23,42,0.85) 0%, rgba(15,23,42,0.3) 60%, rgba(15,23,42,0.1) 100%)",
              }}
            />

            {/* Onda Naranja Institucional en esquina inferior izquierda */}
            <div
              style={{
                position: "absolute",
                bottom: -20,
                left: -20,
                width: 140,
                height: 70,
                borderRadius: "50%",
                background: "#ea580c",
                zIndex: 2,
              }}
            />

            {/* Textos y Logos institucionales */}
            <div style={{ position: "relative", zIndex: 3, padding: "16px 20px", color: "#ffffff", textAlign: "center" }}>
              <div
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  justifyContent: "center",
                  width: 38,
                  height: 38,
                  borderRadius: "50%",
                  background: "rgba(255, 255, 255, 0.2)",
                  backdropFilter: "blur(4px)",
                  marginBottom: 6,
                }}
              >
                <GraduationCap size={22} color="#ffffff" strokeWidth={2.2} />
              </div>

              <h4
                style={{
                  margin: "0 0 2px 0",
                  fontSize: 18,
                  fontWeight: 900,
                  letterSpacing: "0.08em",
                  color: "#ffffff",
                  textShadow: "0 2px 4px rgba(0,0,0,0.5)",
                }}
              >
                SGETECBA
              </h4>
              <p
                style={{
                  margin: 0,
                  fontSize: 12,
                  fontStyle: "italic",
                  fontWeight: 500,
                  color: "#e2e8f0",
                  textShadow: "0 1px 3px rgba(0,0,0,0.6)",
                }}
              >
                Tu futuro comienza aquí
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
