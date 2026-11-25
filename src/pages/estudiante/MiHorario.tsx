import React, { useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  BookOpen,
  Calendar,
  CalendarDays,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Eye,
  Filter,
  GraduationCap,
  Info,
  Landmark,
  Layers,
  RotateCw,
  Search,
  User,
  Users,
  X,
} from "lucide-react";
import {
  fetchMiHorarioEstudiante,
  type EstudianteHorarioBloque,
  type EstudianteHorarioData,
  type EstudianteHorarioMateria,
} from "../../api/client";
import avatarImg from "../../img/estudiante_avatar.jpg";
import campusImg from "../../img/tecba_campus.jpg";

// Paleta institucional suave de colores para bloques de materias en el calendario
const PALETA_MATERIAS = [
  {
    bg: "#eff6ff",
    border: "#93c5fd",
    borderLeft: "#2563eb",
    text: "#1e3a8a",
    badgeBg: "#dbeafe",
    badgeText: "#1d4ed8",
    docenteColor: "#3b82f6",
  },
  {
    bg: "#f0fdf4",
    border: "#86efac",
    borderLeft: "#16a34a",
    text: "#14532d",
    badgeBg: "#dcfce7",
    badgeText: "#15803d",
    docenteColor: "#22c55e",
  },
  {
    bg: "#faf5ff",
    border: "#d8b4fe",
    borderLeft: "#9333ea",
    text: "#581c87",
    badgeBg: "#f3e8ff",
    badgeText: "#7e22ce",
    docenteColor: "#a855f7",
  },
  {
    bg: "#fff7ed",
    border: "#fdba74",
    borderLeft: "#ea580c",
    text: "#7c2d12",
    badgeBg: "#ffedd5",
    badgeText: "#c2410c",
    docenteColor: "#ea580c",
  },
  {
    bg: "#f0fdfa",
    border: "#5eead4",
    borderLeft: "#0d9488",
    text: "#134e4a",
    badgeBg: "#ccfbf1",
    badgeText: "#0f766e",
    docenteColor: "#14b8a6",
  },
  {
    bg: "#fff1f2",
    border: "#fda4af",
    borderLeft: "#e11d48",
    text: "#881337",
    badgeBg: "#ffe4e6",
    badgeText: "#be123c",
    docenteColor: "#f43f5e",
  },
  {
    bg: "#f8fafc",
    border: "#cbd5e1",
    borderLeft: "#475569",
    text: "#0f172a",
    badgeBg: "#e2e8f0",
    badgeText: "#334155",
    docenteColor: "#64748b",
  },
];

const DIAS_SEMANA = [
  { dia: 1, nombre: "Lunes", corto: "Lun" },
  { dia: 2, nombre: "Martes", corto: "Mar" },
  { dia: 3, nombre: "Miércoles", corto: "Mié" },
  { dia: 4, nombre: "Jueves", corto: "Jue" },
  { dia: 5, nombre: "Viernes", corto: "Vie" },
  { dia: 6, nombre: "Sábado", corto: "Sáb" },
];

export function MiHorario() {
  const [data, setData] = useState<EstudianteHorarioData | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [successMsg, setSuccessMsg] = useState("");

  // Periodo seleccionado
  const [periodoSeleccionado, setPeriodoSeleccionado] = useState<number | undefined>(undefined);

  // Modos de visualización
  const [vistaModo, setVistaModo] = useState<"calendario" | "lista">("calendario");
  const [soloDiasConClases, setSoloDiasConClases] = useState<boolean>(true);

  // Navegación de semana
  const [semanaOffset, setSemanaOffset] = useState<number>(0);

  // Modal de Detalle de Materia
  const [materiaModal, setMateriaModal] = useState<EstudianteHorarioMateria | null>(null);

  const cargarHorario = async (periodoId?: number, isManual = false) => {
    try {
      if (isManual) setRefreshing(true);
      else setLoading(true);
      setErrorMsg("");

      const resp = await fetchMiHorarioEstudiante(periodoId);
      setData(resp);
      if (resp.periodo_activo_id) {
        setPeriodoSeleccionado(resp.periodo_activo_id);
      }
      if (isManual) {
        setSuccessMsg("Horario académico actualizado con éxito.");
        setTimeout(() => setSuccessMsg(""), 3500);
      }
    } catch (err: any) {
      console.error("Error al cargar horario del estudiante:", err);
      setErrorMsg("No se pudo cargar el horario académico. Por favor, reintenta.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    cargarHorario();
  }, []);

  const handleCambiarPeriodo = (nuevoPeriodoId: number) => {
    setPeriodoSeleccionado(nuevoPeriodoId);
    cargarHorario(nuevoPeriodoId);
  };

  // Asignar colores consistentes por materia
  const colorMap = useMemo(() => {
    const map = new Map<number, (typeof PALETA_MATERIAS)[0]>();
    if (!data?.materias) return map;
    data.materias.forEach((m, idx) => {
      map.set(m.asignatura_id, PALETA_MATERIAS[idx % PALETA_MATERIAS.length]);
    });
    return map;
  }, [data?.materias]);

  // Días que tienen clases
  const diasConClases = useMemo(() => {
    if (!data?.horario_semanal) return new Set<number>();
    return new Set(data.horario_semanal.map((h) => h.dia_semana));
  }, [data?.horario_semanal]);

  // Lista de días a renderizar en el calendario
  const diasVisibles = useMemo(() => {
    if (!soloDiasConClases) return DIAS_SEMANA;
    const filtrados = DIAS_SEMANA.filter((d) => diasConClases.has(d.dia));
    return filtrados.length > 0 ? filtrados : DIAS_SEMANA;
  }, [soloDiasConClases, diasConClases]);

  // Agrupar bloques por día
  const horarioPorDia = useMemo(() => {
    const map: Record<number, EstudianteHorarioBloque[]> = { 1: [], 2: [], 3: [], 4: [], 5: [], 6: [] };
    if (!data?.horario_semanal) return map;
    data.horario_semanal.forEach((b) => {
      if (map[b.dia_semana]) {
        map[b.dia_semana].push(b);
      }
    });
    // Ordenar cada día por hora_inicio
    Object.keys(map).forEach((d) => {
      map[Number(d)].sort((a, b) => a.hora_inicio.localeCompare(b.hora_inicio));
    });
    return map;
  }, [data?.horario_semanal]);

  // Rango de fechas de la semana actual según el offset
  const textoSemana = useMemo(() => {
    const base = new Date();
    base.setDate(base.getDate() + semanaOffset * 7);
    const day = base.getDay();
    const diffToMonday = base.getDate() - day + (day === 0 ? -6 : 1);
    const lunes = new Date(base.setDate(diffToMonday));
    const sabado = new Date(lunes);
    sabado.setDate(lunes.getDate() + 5);

    const format = (d: Date) =>
      d.toLocaleDateString("es-ES", { day: "2-digit", month: "short" });
    return `Semana del ${format(lunes)} al ${format(sabado)}`;
  }, [semanaOffset]);

  const abrirModalMateria = (asignaturaId: number) => {
    const encontrada = data?.materias.find((m) => m.asignatura_id === asignaturaId);
    if (encontrada) {
      setMateriaModal(encontrada);
    }
  };

  if (loading && !data) {
    return (
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          minHeight: 480,
          gap: 16,
        }}
      >
        <RotateCw className="animate-spin" size={38} color="#ea580c" />
        <p style={{ margin: 0, fontSize: 15, fontWeight: 600, color: "#64748b" }}>
          Cargando tu horario académico...
        </p>
      </div>
    );
  }

  if (errorMsg && !data) {
    return (
      <div
        style={{
          background: "#ffffff",
          borderRadius: 16,
          padding: 32,
          textAlign: "center",
          maxWidth: 480,
          margin: "40px auto",
          border: "1px solid #fee2e2",
        }}
      >
        <AlertCircle size={44} color="#ef4444" style={{ margin: "0 auto 12px" }} />
        <h3 style={{ fontSize: 18, fontWeight: 700, color: "#0f172a", margin: "0 0 8px" }}>
          No pudimos cargar tu horario
        </h3>
        <p style={{ fontSize: 13.5, color: "#64748b", margin: "0 0 20px" }}>{errorMsg}</p>
        <button
          onClick={() => cargarHorario(periodoSeleccionado)}
          style={{
            background: "#ea580c",
            color: "#ffffff",
            border: "none",
            borderRadius: 10,
            padding: "9px 20px",
            fontSize: 13,
            fontWeight: 700,
            cursor: "pointer",
            display: "inline-flex",
            alignItems: "center",
            gap: 8,
          }}
        >
          <RotateCw size={15} />
          Reintentar
        </button>
      </div>
    );
  }

  if (!data) return null;

  const { estudiante, resumen, periodos_disponibles: periodosDisponibles } = data;

  return (
    <div style={{ maxWidth: 1360, margin: "0 auto", paddingBottom: 40 }}>
      {/* Mensajes de Alerta */}
      {errorMsg && (
        <div
          style={{
            background: "#fef2f2",
            border: "1px solid #fecaca",
            color: "#b91c1c",
            borderRadius: 12,
            padding: "12px 18px",
            marginBottom: 16,
            fontSize: 13,
            fontWeight: 600,
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <AlertCircle size={18} />
            <span>{errorMsg}</span>
          </div>
          <button
            onClick={() => setErrorMsg("")}
            style={{ background: "none", border: "none", cursor: "pointer", color: "#b91c1c" }}
          >
            <X size={16} />
          </button>
        </div>
      )}

      {successMsg && (
        <div
          style={{
            background: "#f0fdf4",
            border: "1px solid #bbf7d0",
            color: "#15803d",
            borderRadius: 12,
            padding: "12px 18px",
            marginBottom: 16,
            fontSize: 13,
            fontWeight: 600,
            display: "flex",
            alignItems: "center",
            gap: 8,
          }}
        >
          <CheckCircle2 size={18} />
          <span>{successMsg}</span>
        </div>
      )}

      {/* Header Superior: Título y Controles */}
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          flexWrap: "wrap",
          gap: 16,
          marginBottom: 20,
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
          <div
            style={{
              width: 48,
              height: 48,
              borderRadius: 14,
              background: "#fff7ed",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              color: "#ea580c",
              border: "1px solid #ffedd5",
            }}
          >
            <CalendarDays size={26} strokeWidth={2.2} />
          </div>
          <div>
            <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
              <h1 style={{ fontSize: 24, fontWeight: 800, color: "#0f172a", margin: 0 }}>
                Mi Horario
              </h1>
              <span
                style={{
                  background: "#f0fdf4",
                  border: "1px solid #bbf7d0",
                  color: "#15803d",
                  fontSize: 11.5,
                  fontWeight: 700,
                  padding: "3px 10px",
                  borderRadius: 20,
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 5,
                }}
              >
                <CheckCircle2 size={12} strokeWidth={2.5} />
                Estudiante Activo
              </span>
            </div>
            <p style={{ margin: 0, fontSize: 13, color: "#64748b" }}>
              Consulta tu horario académico semanal organizado por días y materias
            </p>
          </div>
        </div>

        {/* Acciones del encabezado */}
        <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
          {/* Selector de Periodo */}
          {periodosDisponibles.length > 1 && (
            <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
              <label style={{ fontSize: 12.5, fontWeight: 700, color: "#475569" }}>
                Periodo:
              </label>
              <select
                value={periodoSeleccionado || ""}
                onChange={(e) => handleCambiarPeriodo(Number(e.target.value))}
                style={{
                  padding: "7px 12px",
                  borderRadius: 10,
                  border: "1px solid #cbd5e1",
                  background: "#ffffff",
                  fontSize: 12.5,
                  fontWeight: 600,
                  color: "#0f172a",
                  cursor: "pointer",
                }}
              >
                {periodosDisponibles.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.nombre} ({p.gestion})
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* Botón Actualizar */}
          <button
            onClick={() => cargarHorario(periodoSeleccionado, true)}
            disabled={refreshing}
            style={{
              display: "flex",
              alignItems: "center",
              gap: 7,
              background: "#ffffff",
              border: "1px solid #cbd5e1",
              borderRadius: 10,
              padding: "7px 14px",
              fontSize: 12.5,
              fontWeight: 700,
              color: "#334155",
              cursor: refreshing ? "not-allowed" : "pointer",
              transition: "all 0.15s ease",
            }}
          >
            <RotateCw size={14} className={refreshing ? "animate-spin" : ""} />
            Actualizar
          </button>
        </div>
      </div>

      {/* Tarjeta General del Estudiante (Información de la BD) */}
      <div
        style={{
          background: "#ffffff",
          borderRadius: 18,
          border: "1px solid #e2e8f0",
          boxShadow: "0 2px 10px rgba(0,0,0,0.03)",
          overflow: "hidden",
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          marginBottom: 20,
          position: "relative",
          flexWrap: "wrap",
        }}
      >
        <div
          style={{
            padding: "20px 24px",
            display: "flex",
            alignItems: "center",
            gap: 20,
            flex: 1,
            minWidth: 320,
            zIndex: 1,
          }}
        >
          {/* Avatar con aro naranja */}
          <div
            style={{
              width: 80,
              height: 80,
              borderRadius: "50%",
              padding: 3,
              background: "#ea580c",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              flexShrink: 0,
            }}
          >
            <img
              src={estudiante.foto_url || avatarImg}
              alt={estudiante.nombre_completo || "Estudiante"}
              style={{
                width: "100%",
                height: "100%",
                borderRadius: "50%",
                objectFit: "cover",
                background: "#f1f5f9",
              }}
              onError={(e) => {
                e.currentTarget.src = avatarImg;
              }}
            />
          </div>

          {/* Nombre, Código y Carrera */}
          <div>
            <h2 style={{ fontSize: 19, fontWeight: 800, color: "#0f172a", margin: 0 }}>
              {estudiante.nombre_completo || "Estudiante TECBA"}
            </h2>
            <p style={{ margin: "2px 0 5px", fontSize: 13.5, fontWeight: 700, color: "#ea580c" }}>
              {estudiante.codigo_estudiante || "Código no asignado"}
            </p>
            <div
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 6,
                fontSize: 13,
                fontWeight: 600,
                color: "#475569",
              }}
            >
              <GraduationCap size={15} color="#ea580c" />
              <span>{estudiante.carrera_nombre || "Carrera sin registrar"}</span>
            </div>
          </div>
        </div>

        {/* Metadatos Académicos de la BD */}
        <div
          style={{
            padding: "16px 24px",
            display: "flex",
            alignItems: "center",
            gap: 28,
            flexWrap: "wrap",
            zIndex: 1,
            borderLeft: "1px solid #f1f5f9",
          }}
        >
          {/* Facultad */}
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <div
              style={{
                width: 36,
                height: 36,
                borderRadius: 9,
                background: "#eff6ff",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                color: "#1e3a8a",
              }}
            >
              <Landmark size={18} />
            </div>
            <div>
              <p style={{ margin: 0, fontSize: 11, fontWeight: 600, color: "#64748b" }}>Facultad</p>
              <p style={{ margin: 0, fontSize: 12.5, fontWeight: 700, color: "#0f172a" }}>
                {estudiante.facultad_nombre || "TECBA"}
              </p>
            </div>
          </div>

          {/* Gestión */}
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <div
              style={{
                width: 36,
                height: 36,
                borderRadius: 9,
                background: "#fff7ed",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                color: "#ea580c",
              }}
            >
              <Calendar size={18} />
            </div>
            <div>
              <p style={{ margin: 0, fontSize: 11, fontWeight: 600, color: "#64748b" }}>Gestión</p>
              <p style={{ margin: 0, fontSize: 12.5, fontWeight: 700, color: "#0f172a" }}>
                {estudiante.gestion || "2026"}
              </p>
            </div>
          </div>

          {/* Periodo */}
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <div
              style={{
                width: 36,
                height: 36,
                borderRadius: 9,
                background: "#eff6ff",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                color: "#2563eb",
              }}
            >
              <BookOpen size={18} />
            </div>
            <div>
              <p style={{ margin: 0, fontSize: 11, fontWeight: 600, color: "#64748b" }}>Periodo</p>
              <p style={{ margin: 0, fontSize: 12.5, fontWeight: 700, color: "#0f172a" }}>
                {estudiante.periodo_nombre || "Periodo Regular"}
              </p>
            </div>
          </div>

          {/* Turno y Grupo */}
          {(estudiante.turno_nombre || estudiante.grupo_nombre) && (
            <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
              <div
                style={{
                  width: 36,
                  height: 36,
                  borderRadius: 9,
                  background: "#f0fdf4",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  color: "#16a34a",
                }}
              >
                <Users size={18} />
              </div>
              <div>
                <p style={{ margin: 0, fontSize: 11, fontWeight: 600, color: "#64748b" }}>
                  Turno / Grupo
                </p>
                <p style={{ margin: 0, fontSize: 12.5, fontWeight: 700, color: "#0f172a" }}>
                  {estudiante.turno_nombre || "Regular"}{" "}
                  {estudiante.grupo_nombre ? `• ${estudiante.grupo_nombre}` : ""}
                </p>
              </div>
            </div>
          )}
        </div>

        {/* Imagen del campus institucional de fondo suave */}
        <div
          style={{
            position: "absolute",
            right: 0,
            top: 0,
            bottom: 0,
            width: 220,
            opacity: 0.12,
            backgroundImage: `url(${campusImg})`,
            backgroundSize: "cover",
            backgroundPosition: "center",
            pointerEvents: "none",
          }}
        />
      </div>

      {/* 3 Tarjetas Informativas Principales */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))",
          gap: 16,
          marginBottom: 24,
        }}
      >
        {/* Tarjeta 1: Materias Inscritas */}
        <div
          style={{
            background: "#ffffff",
            borderRadius: 16,
            border: "1px solid #e2e8f0",
            padding: "20px 22px",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            boxShadow: "0 2px 8px rgba(0,0,0,0.02)",
          }}
        >
          <div>
            <p style={{ margin: 0, fontSize: 12.5, fontWeight: 700, color: "#64748b" }}>
              Materias Inscritas
            </p>
            <h3 style={{ margin: "4px 0 2px", fontSize: 28, fontWeight: 800, color: "#0f172a" }}>
              {resumen.materias_inscritas}
            </h3>
            <p style={{ margin: 0, fontSize: 11.5, fontWeight: 600, color: "#2563eb" }}>
              En el periodo académico actual
            </p>
          </div>
          <div
            style={{
              width: 50,
              height: 50,
              borderRadius: 14,
              background: "#eff6ff",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              color: "#2563eb",
            }}
          >
            <BookOpen size={26} strokeWidth={2.2} />
          </div>
        </div>

        {/* Tarjeta 2: Horas Semanales */}
        <div
          style={{
            background: "#ffffff",
            borderRadius: 16,
            border: "1px solid #e2e8f0",
            padding: "20px 22px",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            boxShadow: "0 2px 8px rgba(0,0,0,0.02)",
          }}
        >
          <div>
            <p style={{ margin: 0, fontSize: 12.5, fontWeight: 700, color: "#64748b" }}>
              Horas Semanales
            </p>
            <h3 style={{ margin: "4px 0 2px", fontSize: 28, fontWeight: 800, color: "#0f172a" }}>
              {resumen.horas_semanales}{" "}
              <span style={{ fontSize: 16, fontWeight: 700, color: "#64748b" }}>hrs</span>
            </h3>
            <p style={{ margin: 0, fontSize: 11.5, fontWeight: 600, color: "#ea580c" }}>
              Tiempo total de clases por semana
            </p>
          </div>
          <div
            style={{
              width: 50,
              height: 50,
              borderRadius: 14,
              background: "#fff7ed",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              color: "#ea580c",
            }}
          >
            <Clock size={26} strokeWidth={2.2} />
          </div>
        </div>

        {/* Tarjeta 3: Días de Clases */}
        <div
          style={{
            background: "#ffffff",
            borderRadius: 16,
            border: "1px solid #e2e8f0",
            padding: "20px 22px",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            boxShadow: "0 2px 8px rgba(0,0,0,0.02)",
          }}
        >
          <div>
            <p style={{ margin: 0, fontSize: 12.5, fontWeight: 700, color: "#64748b" }}>
              Días de Clases
            </p>
            <h3 style={{ margin: "4px 0 2px", fontSize: 28, fontWeight: 800, color: "#0f172a" }}>
              {resumen.dias_clases}{" "}
              <span style={{ fontSize: 16, fontWeight: 700, color: "#64748b" }}>días</span>
            </h3>
            <p style={{ margin: 0, fontSize: 11.5, fontWeight: 600, color: "#16a34a" }}>
              Con programación académica activa
            </p>
          </div>
          <div
            style={{
              width: 50,
              height: 50,
              borderRadius: 14,
              background: "#f0fdf4",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              color: "#16a34a",
            }}
          >
            <CalendarDays size={26} strokeWidth={2.2} />
          </div>
        </div>
      </div>

      {/* Barra de Controles: Alternador de vista, Navegación de semana y Filtro de días */}
      <div
        style={{
          background: "#ffffff",
          borderRadius: 14,
          border: "1px solid #e2e8f0",
          padding: "12px 18px",
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          flexWrap: "wrap",
          gap: 12,
          marginBottom: 16,
        }}
      >
        {/* Navegador de semana */}
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <button
            onClick={() => setSemanaOffset((prev) => prev - 1)}
            title="Semana anterior"
            style={{
              width: 32,
              height: 32,
              borderRadius: 8,
              border: "1px solid #cbd5e1",
              background: "#ffffff",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              cursor: "pointer",
              color: "#475569",
            }}
          >
            <ChevronLeft size={16} />
          </button>
          <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
            <Calendar size={15} color="#ea580c" />
            <span style={{ fontSize: 13, fontWeight: 700, color: "#0f172a" }}>
              {textoSemana}
            </span>
            {semanaOffset !== 0 && (
              <button
                onClick={() => setSemanaOffset(0)}
                style={{
                  background: "#f1f5f9",
                  border: "none",
                  borderRadius: 6,
                  padding: "2px 8px",
                  fontSize: 11,
                  fontWeight: 700,
                  color: "#475569",
                  cursor: "pointer",
                  marginLeft: 4,
                }}
              >
                Semana actual
              </button>
            )}
          </div>
          <button
            onClick={() => setSemanaOffset((prev) => prev + 1)}
            title="Semana siguiente"
            style={{
              width: 32,
              height: 32,
              borderRadius: 8,
              border: "1px solid #cbd5e1",
              background: "#ffffff",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              cursor: "pointer",
              color: "#475569",
            }}
          >
            <ChevronRight size={16} />
          </button>
        </div>

        {/* Opciones de Vista y Filtro */}
        <div style={{ display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
          {/* Toggle Solo días con clases */}
          <button
            onClick={() => setSoloDiasConClases((prev) => !prev)}
            style={{
              display: "flex",
              alignItems: "center",
              gap: 6,
              background: soloDiasConClases ? "#fff7ed" : "#f8fafc",
              border: `1px solid ${soloDiasConClases ? "#fdba74" : "#e2e8f0"}`,
              color: soloDiasConClases ? "#c2410c" : "#64748b",
              borderRadius: 8,
              padding: "6px 12px",
              fontSize: 12,
              fontWeight: 700,
              cursor: "pointer",
              transition: "all 0.15s ease",
            }}
          >
            <Filter size={13} />
            {soloDiasConClases ? "Mostrando días con clases" : "Mostrando toda la semana"}
          </button>

          {/* Toggle Modo Cuadrícula / Lista */}
          <div
            style={{
              display: "inline-flex",
              background: "#f1f5f9",
              borderRadius: 8,
              padding: 2,
            }}
          >
            <button
              onClick={() => setVistaModo("calendario")}
              style={{
                border: "none",
                background: vistaModo === "calendario" ? "#ffffff" : "transparent",
                color: vistaModo === "calendario" ? "#0f172a" : "#64748b",
                fontWeight: vistaModo === "calendario" ? 700 : 500,
                fontSize: 12,
                borderRadius: 6,
                padding: "6px 12px",
                cursor: "pointer",
                boxShadow: vistaModo === "calendario" ? "0 1px 3px rgba(0,0,0,0.06)" : "none",
              }}
            >
              Calendario
            </button>
            <button
              onClick={() => setVistaModo("lista")}
              style={{
                border: "none",
                background: vistaModo === "lista" ? "#ffffff" : "transparent",
                color: vistaModo === "lista" ? "#0f172a" : "#64748b",
                fontWeight: vistaModo === "lista" ? 700 : 500,
                fontSize: 12,
                borderRadius: 6,
                padding: "6px 12px",
                cursor: "pointer",
                boxShadow: vistaModo === "lista" ? "0 1px 3px rgba(0,0,0,0.06)" : "none",
              }}
            >
              Lista de Materias ({resumen.materias_inscritas})
            </button>
          </div>
        </div>
      </div>

      {/* CASO VACÍO: Estudiante sin materias inscritas */}
      {resumen.materias_inscritas === 0 && (
        <div
          style={{
            background: "#ffffff",
            borderRadius: 16,
            border: "1px solid #e2e8f0",
            padding: "48px 24px",
            textAlign: "center",
            boxShadow: "0 2px 10px rgba(0,0,0,0.02)",
          }}
        >
          <BookOpen size={48} color="#94a3b8" style={{ margin: "0 auto 14px" }} />
          <h3 style={{ fontSize: 18, fontWeight: 800, color: "#0f172a", margin: "0 0 6px" }}>
            No tienes materias inscritas en este período
          </h3>
          <p style={{ fontSize: 13.5, color: "#64748b", margin: "0 auto", maxWidth: 420 }}>
            No se encontraron asignaturas inscritas para tu cuenta en el período académico
            seleccionado. Si consideras que es un error, por favor contacta con Secretaría Académica.
          </p>
        </div>
      )}

      {/* CASO VACÍO: Tiene materias inscritas pero aún no hay horarios en la BD */}
      {resumen.materias_inscritas > 0 && data?.horario_semanal.length === 0 && (
        <div
          style={{
            background: "#ffffff",
            borderRadius: 16,
            border: "1px solid #e2e8f0",
            padding: "36px 24px",
            textAlign: "center",
            boxShadow: "0 2px 10px rgba(0,0,0,0.02)",
            marginBottom: 24,
          }}
        >
          <div
            style={{
              width: 56,
              height: 56,
              borderRadius: "50%",
              background: "#fff7ed",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              color: "#ea580c",
              margin: "0 auto 14px",
            }}
          >
            <Clock size={28} />
          </div>
          <h3 style={{ fontSize: 17, fontWeight: 800, color: "#0f172a", margin: "0 0 6px" }}>
            Horarios en proceso de programación
          </h3>
          <p style={{ fontSize: 13.5, color: "#64748b", margin: "0 auto 20px", maxWidth: 460 }}>
            Estás inscrito en <strong>{resumen.materias_inscritas} materias</strong>, pero
            Secretaría Académica aún no ha publicado los bloques horarios para estas ofertas.
          </p>
          {/* Listado de las materias inscritas en espera de horario */}
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))",
              gap: 12,
              maxWidth: 900,
              margin: "0 auto",
              textAlign: "left",
            }}
          >
            {data?.materias.map((m) => (
              <div
                key={m.oferta_id}
                style={{
                  background: "#f8fafc",
                  borderRadius: 12,
                  border: "1px solid #e2e8f0",
                  padding: "14px 16px",
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                }}
              >
                <div>
                  <span
                    style={{
                      fontSize: 11,
                      fontWeight: 800,
                      color: "#ea580c",
                      textTransform: "uppercase",
                    }}
                  >
                    {m.codigo}
                  </span>
                  <h4 style={{ margin: "2px 0 4px", fontSize: 13.5, fontWeight: 700, color: "#0f172a" }}>
                    {m.nombre}
                  </h4>
                  <p style={{ margin: 0, fontSize: 12, color: "#64748b" }}>
                    Docente: <strong>{m.docente_nombre}</strong>
                  </p>
                </div>
                <span
                  style={{
                    background: "#fef3c7",
                    color: "#92400e",
                    fontSize: 11,
                    fontWeight: 700,
                    padding: "3px 8px",
                    borderRadius: 6,
                  }}
                >
                  Por programar
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* VISTA 1: CALENDARIO SEMANAL */}
      {vistaModo === "calendario" && data?.horario_semanal && data.horario_semanal.length > 0 && (
        <div
          style={{
            background: "#ffffff",
            borderRadius: 18,
            border: "1px solid #e2e8f0",
            boxShadow: "0 2px 10px rgba(0,0,0,0.02)",
            overflow: "hidden",
          }}
        >
          {/* Encabezado del calendario con los días de la semana */}
          <div
            style={{
              display: "grid",
              gridTemplateColumns: `repeat(${diasVisibles.length}, minmax(0, 1fr))`,
              background: "#0b1528",
              borderBottom: "2px solid #ea580c",
            }}
          >
            {diasVisibles.map((diaObj) => {
              const cantClases = horarioPorDia[diaObj.dia]?.length || 0;
              return (
                <div
                  key={diaObj.dia}
                  style={{
                    padding: "14px 10px",
                    textAlign: "center",
                    borderRight: "1px solid rgba(255,255,255,0.08)",
                  }}
                >
                  <p
                    style={{
                      margin: 0,
                      fontSize: 13.5,
                      fontWeight: 800,
                      color: "#ffffff",
                      letterSpacing: "0.02em",
                    }}
                  >
                    {diaObj.nombre}
                  </p>
                  <span
                    style={{
                      fontSize: 11,
                      fontWeight: 600,
                      color: cantClases > 0 ? "#fdba74" : "rgba(255,255,255,0.4)",
                    }}
                  >
                    {cantClases === 1 ? "1 clase" : `${cantClases} clases`}
                  </span>
                </div>
              );
            })}
          </div>

          {/* Cuadrícula de clases por día */}
          <div
            style={{
              display: "grid",
              gridTemplateColumns: `repeat(${diasVisibles.length}, minmax(0, 1fr))`,
              background: "#f8fafc",
              minHeight: 460,
            }}
          >
            {diasVisibles.map((diaObj) => {
              const bloques = horarioPorDia[diaObj.dia] || [];
              return (
                <div
                  key={diaObj.dia}
                  style={{
                    padding: "12px 8px",
                    borderRight: "1px solid #e2e8f0",
                    display: "flex",
                    flexDirection: "column",
                    gap: 10,
                    background: bloques.length > 0 ? "#ffffff" : "#f8fafc",
                  }}
                >
                  {bloques.length === 0 ? (
                    <div
                      style={{
                        padding: "36px 8px",
                        textAlign: "center",
                        color: "#94a3b8",
                        fontSize: 12,
                        fontStyle: "italic",
                      }}
                    >
                      Sin clases programadas
                    </div>
                  ) : (
                    bloques.map((bloque) => {
                      const colors =
                        colorMap.get(bloque.asignatura_id) || PALETA_MATERIAS[0];
                      return (
                        <div
                          key={bloque.id}
                          onClick={() => abrirModalMateria(bloque.asignatura_id)}
                          style={{
                            background: colors.bg,
                            border: `1px solid ${colors.border}`,
                            borderLeft: `4px solid ${colors.borderLeft}`,
                            borderRadius: 10,
                            padding: "10px 12px",
                            boxShadow: "0 2px 6px rgba(0,0,0,0.03)",
                            cursor: "pointer",
                            transition: "all 0.15s ease",
                          }}
                          onMouseEnter={(e) => {
                            e.currentTarget.style.transform = "translateY(-2px)";
                            e.currentTarget.style.boxShadow =
                              "0 4px 12px rgba(0,0,0,0.08)";
                          }}
                          onMouseLeave={(e) => {
                            e.currentTarget.style.transform = "translateY(0)";
                            e.currentTarget.style.boxShadow =
                              "0 2px 6px rgba(0,0,0,0.03)";
                          }}
                        >
                          {/* Horario con icono de reloj */}
                          <div
                            style={{
                              display: "flex",
                              alignItems: "center",
                              justifyContent: "space-between",
                              marginBottom: 6,
                            }}
                          >
                            <span
                              style={{
                                display: "inline-flex",
                                alignItems: "center",
                                gap: 4,
                                fontSize: 11.5,
                                fontWeight: 800,
                                color: colors.borderLeft,
                              }}
                            >
                              <Clock size={12} strokeWidth={2.5} />
                              {bloque.hora_inicio} – {bloque.hora_fin}
                            </span>
                            <span
                              style={{
                                fontSize: 10,
                                fontWeight: 700,
                                background: colors.badgeBg,
                                color: colors.badgeText,
                                padding: "1px 6px",
                                borderRadius: 4,
                              }}
                            >
                              {bloque.asignatura_codigo}
                            </span>
                          </div>

                          {/* Nombre de la Asignatura */}
                          <h4
                            style={{
                              margin: "0 0 8px 0",
                              fontSize: 13,
                              fontWeight: 800,
                              color: colors.text,
                              lineHeight: 1.3,
                            }}
                          >
                            {bloque.asignatura_nombre}
                          </h4>

                          {/* CONDICIÓN 1: Nombre del docente debajo de la materia (NO el aula) */}
                          <div
                            style={{
                              display: "flex",
                              alignItems: "center",
                              gap: 6,
                              fontSize: 11.5,
                              fontWeight: 600,
                              color:
                                bloque.docente_nombre === "Docente por asignar"
                                  ? "#64748b"
                                  : "#1e293b",
                              fontStyle:
                                bloque.docente_nombre === "Docente por asignar"
                                  ? "italic"
                                  : "normal",
                              borderTop: `1px solid ${colors.border}`,
                              paddingTop: 6,
                            }}
                          >
                            <User size={12} color={colors.borderLeft} strokeWidth={2} />
                            <span
                              style={{
                                overflow: "hidden",
                                textOverflow: "ellipsis",
                                whiteSpace: "nowrap",
                              }}
                              title={bloque.docente_nombre}
                            >
                              {bloque.docente_nombre}
                            </span>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* VISTA 2: LISTA DE MATERIAS INSCRITAS */}
      {vistaModo === "lista" && data?.materias && data.materias.length > 0 && (
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(360px, 1fr))",
            gap: 16,
          }}
        >
          {data.materias.map((materia) => {
            const colors =
              colorMap.get(materia.asignatura_id) || PALETA_MATERIAS[0];
            return (
              <div
                key={materia.oferta_id}
                style={{
                  background: "#ffffff",
                  borderRadius: 16,
                  border: "1px solid #e2e8f0",
                  padding: "20px 22px",
                  boxShadow: "0 2px 8px rgba(0,0,0,0.02)",
                  display: "flex",
                  flexDirection: "column",
                  justifyContent: "space-between",
                }}
              >
                <div>
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      marginBottom: 8,
                    }}
                  >
                    <span
                      style={{
                        fontSize: 11,
                        fontWeight: 800,
                        background: colors.badgeBg,
                        color: colors.badgeText,
                        padding: "2px 8px",
                        borderRadius: 6,
                        textTransform: "uppercase",
                      }}
                    >
                      {materia.codigo}
                    </span>
                    <span
                      style={{
                        fontSize: 11,
                        fontWeight: 700,
                        background: "#f0fdf4",
                        color: "#16a34a",
                        padding: "2px 8px",
                        borderRadius: 6,
                      }}
                    >
                      {materia.estado_inscripcion || "Inscrito"}
                    </span>
                  </div>

                  <h3
                    style={{
                      margin: "0 0 10px 0",
                      fontSize: 16,
                      fontWeight: 800,
                      color: "#0f172a",
                    }}
                  >
                    {materia.nombre}
                  </h3>

                  {/* Nombre del docente */}
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: 8,
                      marginBottom: 12,
                      fontSize: 12.5,
                      fontWeight: 600,
                      color:
                        materia.docente_nombre === "Docente por asignar"
                          ? "#64748b"
                          : "#1e293b",
                      fontStyle:
                        materia.docente_nombre === "Docente por asignar"
                          ? "italic"
                          : "normal",
                    }}
                  >
                    <User size={15} color="#ea580c" />
                    <span>Docente: {materia.docente_nombre}</span>
                  </div>

                  {/* Horarios asignados */}
                  <div style={{ marginBottom: 14 }}>
                    <p
                      style={{
                        margin: "0 0 6px 0",
                        fontSize: 11.5,
                        fontWeight: 700,
                        color: "#64748b",
                        textTransform: "uppercase",
                      }}
                    >
                      Horario programado:
                    </p>
                    {materia.horarios.length === 0 ? (
                      <span
                        style={{
                          fontSize: 12,
                          color: "#94a3b8",
                          fontStyle: "italic",
                        }}
                      >
                        Sin horario asignado aún
                      </span>
                    ) : (
                      <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                        {materia.horarios.map((h, i) => (
                          <div
                            key={i}
                            style={{
                              display: "inline-flex",
                              alignItems: "center",
                              gap: 6,
                              fontSize: 12,
                              fontWeight: 700,
                              color: colors.borderLeft,
                              background: colors.bg,
                              padding: "4px 8px",
                              borderRadius: 6,
                              border: `1px solid ${colors.border}`,
                            }}
                          >
                            <Clock size={12} />
                            {h}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>

                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    borderTop: "1px solid #f1f5f9",
                    paddingTop: 12,
                    marginTop: 8,
                  }}
                >
                  <span style={{ fontSize: 11.5, color: "#64748b", fontWeight: 600 }}>
                    {materia.horas_semanales} hrs/semana • Grupo {materia.grupo}
                  </span>
                  <button
                    onClick={() => setMateriaModal(materia)}
                    style={{
                      background: "none",
                      border: "none",
                      color: "#2563eb",
                      fontSize: 12,
                      fontWeight: 700,
                      cursor: "pointer",
                      display: "flex",
                      alignItems: "center",
                      gap: 4,
                    }}
                  >
                    <Eye size={13} />
                    Ver detalles
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* MODAL DE DETALLE DE LA MATERIA */}
      {materiaModal && (
        <div
          style={{
            position: "fixed",
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            background: "rgba(11, 21, 40, 0.6)",
            backdropFilter: "blur(4px)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: 16,
            zIndex: 1000,
          }}
          onClick={() => setMateriaModal(null)}
        >
          <div
            style={{
              background: "#ffffff",
              borderRadius: 20,
              maxWidth: 540,
              width: "100%",
              overflow: "hidden",
              boxShadow: "0 20px 40px rgba(0,0,0,0.2)",
              border: "1px solid #e2e8f0",
            }}
            onClick={(e) => e.stopPropagation()}
          >
            {/* Cabecera del Modal */}
            <div
              style={{
                background: "#0b1528",
                padding: "20px 24px",
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                borderBottom: "3px solid #ea580c",
              }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                <div
                  style={{
                    width: 36,
                    height: 36,
                    borderRadius: 10,
                    background: "rgba(234, 88, 12, 0.15)",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    color: "#ea580c",
                  }}
                >
                  <BookOpen size={20} />
                </div>
                <div>
                  <span
                    style={{
                      fontSize: 11,
                      fontWeight: 800,
                      color: "#fdba74",
                      letterSpacing: "0.08em",
                    }}
                  >
                    {materiaModal.codigo}
                  </span>
                  <h3 style={{ margin: 0, fontSize: 16, fontWeight: 800, color: "#ffffff" }}>
                    Detalle de la Asignatura
                  </h3>
                </div>
              </div>
              <button
                onClick={() => setMateriaModal(null)}
                style={{
                  background: "rgba(255,255,255,0.1)",
                  border: "none",
                  borderRadius: 8,
                  width: 32,
                  height: 32,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  color: "#ffffff",
                  cursor: "pointer",
                }}
              >
                <X size={16} />
              </button>
            </div>

            {/* Contenido del Modal */}
            <div style={{ padding: "24px 26px" }}>
              <h2
                style={{
                  margin: "0 0 16px 0",
                  fontSize: 18,
                  fontWeight: 800,
                  color: "#0f172a",
                }}
              >
                {materiaModal.nombre}
              </h2>

              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "1fr 1fr",
                  gap: 16,
                  marginBottom: 20,
                  background: "#f8fafc",
                  padding: 16,
                  borderRadius: 12,
                  border: "1px solid #e2e8f0",
                }}
              >
                <div>
                  <p style={{ margin: 0, fontSize: 11, fontWeight: 700, color: "#64748b" }}>
                    DOCENTE ASIGNADO
                  </p>
                  <p style={{ margin: "2px 0 0 0", fontSize: 13, fontWeight: 700, color: "#0f172a" }}>
                    {materiaModal.docente_nombre}
                  </p>
                </div>

                <div>
                  <p style={{ margin: 0, fontSize: 11, fontWeight: 700, color: "#64748b" }}>
                    ESTADO
                  </p>
                  <p style={{ margin: "2px 0 0 0", fontSize: 13, fontWeight: 700, color: "#16a34a" }}>
                    {materiaModal.estado_inscripcion || "Inscrito"}
                  </p>
                </div>

                <div>
                  <p style={{ margin: 0, fontSize: 11, fontWeight: 700, color: "#64748b" }}>
                    TURNO
                  </p>
                  <p style={{ margin: "2px 0 0 0", fontSize: 13, fontWeight: 700, color: "#0f172a" }}>
                    {materiaModal.turno || "Regular"}
                  </p>
                </div>

                <div>
                  <p style={{ margin: 0, fontSize: 11, fontWeight: 700, color: "#64748b" }}>
                    PARALELO / GRUPO
                  </p>
                  <p style={{ margin: "2px 0 0 0", fontSize: 13, fontWeight: 700, color: "#0f172a" }}>
                    {materiaModal.grupo || "A"}
                  </p>
                </div>
              </div>

              {/* Horarios de Cursada */}
              <div style={{ marginBottom: 20 }}>
                <p
                  style={{
                    margin: "0 0 8px 0",
                    fontSize: 12,
                    fontWeight: 800,
                    color: "#334155",
                    textTransform: "uppercase",
                  }}
                >
                  Horarios Semanales de Cursada
                </p>
                {materiaModal.horarios.length === 0 ? (
                  <p style={{ margin: 0, fontSize: 13, color: "#94a3b8", fontStyle: "italic" }}>
                    Horarios pendientes de programación por Secretaría Académica.
                  </p>
                ) : (
                  <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                    {materiaModal.horarios.map((h, i) => (
                      <div
                        key={i}
                        style={{
                          background: "#fff7ed",
                          border: "1px solid #fed7aa",
                          borderRadius: 8,
                          padding: "8px 12px",
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "space-between",
                          color: "#c2410c",
                          fontSize: 13,
                          fontWeight: 700,
                        }}
                      >
                        <span style={{ display: "flex", alignItems: "center", gap: 6 }}>
                          <Clock size={14} />
                          {h}
                        </span>
                        <span style={{ fontSize: 11, color: "#ea580c" }}>Clase regular</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Botón Cerrar */}
              <div style={{ display: "flex", justifyContent: "flex-end" }}>
                <button
                  onClick={() => setMateriaModal(null)}
                  style={{
                    background: "#0b1528",
                    color: "#ffffff",
                    border: "none",
                    borderRadius: 10,
                    padding: "9px 20px",
                    fontSize: 13,
                    fontWeight: 700,
                    cursor: "pointer",
                  }}
                >
                  Cerrar
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default MiHorario;
