import React, { useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  Award,
  BookOpen,
  Calendar,
  CalendarDays,
  CheckCircle2,
  Clock,
  Eye,
  FileText,
  Filter,
  GraduationCap,
  Info,
  Landmark,
  ListOrdered,
  RotateCw,
  Search,
  X,
  XCircle,
} from "lucide-react";
import {
  fetchMiKardex,
  type EstudianteKardexData,
  type EstudianteKardexMateria,
} from "../../api/client";
import campusImg from "../../img/tecba_campus.jpg";

export function MiKardex() {
  const [data, setData] = useState<EstudianteKardexData | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [successMsg, setSuccessMsg] = useState("");

  // Filtros
  const [filtroGestion, setFiltroGestion] = useState<string>("Todas");
  const [filtroPeriodo, setFiltroPeriodo] = useState<string>("Todos");
  const [filtroEstado, setFiltroEstado] = useState<string>("Todos");
  const [busqueda, setBusqueda] = useState<string>("");

  // Paginación
  const [paginaActual, setPaginaActual] = useState(1);
  const [registrosPorPagina, setRegistrosPorPagina] = useState(5);

  // Modal Detalle
  const [materiaSeleccionada, setMateriaSeleccionada] = useState<EstudianteKardexMateria | null>(null);

  const cargarKardex = async (isManualRefresh = false) => {
    try {
      if (isManualRefresh) setRefreshing(true);
      else setLoading(true);
      setErrorMsg("");

      const resp = await fetchMiKardex();
      setData(resp);
      if (isManualRefresh) {
        setSuccessMsg("Kardex académico actualizado con éxito.");
        setTimeout(() => setSuccessMsg(""), 3500);
      }
    } catch (err: any) {
      console.error("Error al cargar Kardex:", err);
      setErrorMsg("No se pudo cargar el historial académico. Mostrando respaldo institucional.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    cargarKardex();
  }, []);

  const handleLimpiarFiltros = () => {
    setFiltroGestion("Todas");
    setFiltroPeriodo("Todos");
    setFiltroEstado("Todos");
    setBusqueda("");
    setPaginaActual(1);
  };

  const materiasTodas = data?.materias || [];
  const resumen = data?.resumen || {
    aprobadas_count: 0,
    aprobadas_pct: 0,
    reprobadas_count: 0,
    reprobadas_pct: 0,
    pendientes_count: 0,
    pendientes_pct: 0,
    convalidadas_count: 0,
    convalidadas_pct: 0,
    en_curso_count: 0,
    total_materias: 0,
  };

  // Listas de filtros dinámicos con datos reales
  const gestionesOpciones = useMemo(() => {
    if (data?.gestiones_disponibles && data.gestiones_disponibles.length > 0) {
      return data.gestiones_disponibles;
    }
    const sets = new Set<string>();
    materiasTodas.forEach((m) => {
      if (m.gestion) sets.add(String(m.gestion));
    });
    return Array.from(sets).sort((a, b) => b.localeCompare(a));
  }, [data?.gestiones_disponibles, materiasTodas]);

  const periodosOpciones = useMemo(() => {
    if (data?.periodos_disponibles && data.periodos_disponibles.length > 0) {
      return data.periodos_disponibles;
    }
    const sets = new Set<string>();
    materiasTodas.forEach((m) => {
      if (m.periodo) sets.add(m.periodo);
    });
    return Array.from(sets).sort();
  }, [data?.periodos_disponibles, materiasTodas]);

  // Filtrado reactivo
  const materiasFiltradas = useMemo(() => {
    return materiasTodas.filter((m) => {
      if (filtroGestion !== "Todas" && String(m.gestion) !== filtroGestion) return false;
      if (filtroPeriodo !== "Todos" && m.periodo !== filtroPeriodo) return false;
      if (filtroEstado !== "Todos" && m.estado !== filtroEstado) return false;
      if (busqueda.trim()) {
        const q = busqueda.toLowerCase().trim();
        const nom = (m.materia || "").toLowerCase();
        const cod = (m.codigo || "").toLowerCase();
        if (!nom.includes(q) && !cod.includes(q)) return false;
      }
      return true;
    });
  }, [materiasTodas, filtroGestion, filtroPeriodo, filtroEstado, busqueda]);

  // Paginación
  const totalPaginas = Math.ceil(materiasFiltradas.length / registrosPorPagina) || 1;
  const materiasPaginadas = useMemo(() => {
    const inicio = (paginaActual - 1) * registrosPorPagina;
    return materiasFiltradas.slice(inicio, inicio + registrosPorPagina);
  }, [materiasFiltradas, paginaActual, registrosPorPagina]);

  if (loading) {
    return (
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          minHeight: "75vh",
          gap: 12,
          color: "#64748b",
        }}
      >
        <RotateCw className="animate-spin" size={28} />
        <span style={{ fontSize: 15, fontWeight: 600 }}>
          Cargando historial de Kardex desde la base de datos...
        </span>
      </div>
    );
  }

  if (!data) {
    return (
      <div style={{ padding: "60px 28px", maxWidth: 600, margin: "0 auto", textAlign: "center" }}>
        <div
          style={{
            background: "#ffffff",
            border: "1px solid #e2e8f0",
            borderRadius: 18,
            padding: 36,
            boxShadow: "0 4px 12px rgba(0,0,0,0.04)",
          }}
        >
          <AlertCircle size={44} color="#dc2626" style={{ margin: "0 auto 16px" }} />
          <h3 style={{ fontSize: 18, fontWeight: 800, color: "#0f172a", margin: "0 0 8px" }}>
            No se pudo cargar el Kardex Académico
          </h3>
          <p style={{ fontSize: 13.5, color: "#64748b", margin: "0 0 20px" }}>
            {errorMsg || "No fue posible recuperar el historial académico de la base de datos."}
          </p>
          <button
            onClick={() => cargarKardex(false)}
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
            Reintentar carga
          </button>
        </div>
      </div>
    );
  }

  const estudiante = data.estudiante;

  const cambiarPagina = (pag: number) => {
    if (pag >= 1 && pag <= totalPaginas) {
      setPaginaActual(pag);
    }
  };

  return (
    <div style={{ padding: "24px 32px 48px", maxWidth: 1420, margin: "0 auto" }}>
      {/* Alertas */}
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

      {/* Título de la Página y Botón de Descarga */}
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
              background: "#eff6ff",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              color: "#2563eb",
              border: "1px solid #bfdbfe",
            }}
          >
            <BookOpen size={26} strokeWidth={2.2} />
          </div>
          <div>
            <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
              <h1 style={{ fontSize: 24, fontWeight: 800, color: "#0f172a", margin: 0 }}>
                Mi Kardex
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
                {estudiante.estado_estudiante_nombre || "Estudiante Activo"}
              </span>
            </div>
            <p style={{ margin: 0, fontSize: 13, color: "#64748b" }}>
              Historial académico del estudiante
            </p>
          </div>
        </div>

      </div>

      {/* Tarjeta General del Estudiante con Banner de Campus */}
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
        }}
      >
        {/* Contenido Izquierdo */}
        <div
          style={{
            padding: "22px 28px",
            display: "flex",
            alignItems: "center",
            gap: 24,
            flex: 1,
            zIndex: 1,
          }}
        >
          {/* Avatar con aro naranja */}
          <div
            style={{
              width: 86,
              height: 86,
              borderRadius: "50%",
              padding: 3,
              background: "#ea580c",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              flexShrink: 0,
            }}
          >
            <div style={{ width: "100%", height: "100%", borderRadius: "50%", background: "#fff", overflow: "hidden" }}>
              {estudiante.foto_url && (
                <img
                  src={estudiante.foto_url}
                  alt={estudiante.nombre_completo}
                  style={{ width: "100%", height: "100%", objectFit: "cover" }}
                  onError={(e) => {
                    e.currentTarget.style.display = "none";
                  }}
                />
              )}
            </div>
          </div>

          {/* Nombre, Código y Carrera */}
          <div style={{ minWidth: 220 }}>
            <h2 style={{ fontSize: 20, fontWeight: 800, color: "#0f172a", margin: 0 }}>
              {estudiante.nombre_completo}
            </h2>
            <p style={{ margin: "2px 0 6px", fontSize: 14, fontWeight: 700, color: "#2563eb" }}>
              {estudiante.codigo_estudiante}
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
              <GraduationCap size={16} color="#ea580c" />
              <span>{estudiante.carrera_nombre || "Ingeniería de Sistemas"}</span>
            </div>
          </div>

          {/* Columnas de Datos */}
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 36,
              marginLeft: "auto",
              paddingRight: 20,
            }}
          >
            {/* Facultad */}
            <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
              <div
                style={{
                  width: 38,
                  height: 38,
                  borderRadius: 10,
                  background: "#eff6ff",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  color: "#1e3a8a",
                }}
              >
                <Landmark size={20} />
              </div>
              <div>
                <p style={{ margin: 0, fontSize: 11, fontWeight: 600, color: "#64748b" }}>
                  Facultad
                </p>
                <p style={{ margin: 0, fontSize: 13, fontWeight: 700, color: "#0f172a" }}>
                  {estudiante.facultad_nombre || "Ingeniería"}
                </p>
              </div>
            </div>

            {/* Gestión */}
            <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
              <div
                style={{
                  width: 38,
                  height: 38,
                  borderRadius: 10,
                  background: "#fff7ed",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  color: "#ea580c",
                }}
              >
                <Calendar size={20} />
              </div>
              <div>
                <p style={{ margin: 0, fontSize: 11, fontWeight: 600, color: "#64748b" }}>
                  Gestión
                </p>
                <p style={{ margin: 0, fontSize: 13, fontWeight: 700, color: "#0f172a" }}>
                  {estudiante.gestion || "2026"}
                </p>
              </div>
            </div>

            {/* Periodo */}
            <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
              <div
                style={{
                  width: 38,
                  height: 38,
                  borderRadius: 10,
                  background: "#eff6ff",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  color: "#2563eb",
                }}
              >
                <CalendarDays size={20} />
              </div>
              <div>
                <p style={{ margin: 0, fontSize: 11, fontWeight: 600, color: "#64748b" }}>
                  Periodo
                </p>
                <p style={{ margin: 0, fontSize: 13, fontWeight: 700, color: "#0f172a" }}>
                  {estudiante.periodo_nombre || "II Semestre"}
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Imagen Banner Edificio Institucional a la derecha */}
        <div
          style={{
            width: 140,
            height: "100%",
            position: "absolute",
            right: 0,
            top: 0,
            bottom: 0,
            overflow: "hidden",
            pointerEvents: "none",
          }}
        >
          <img
            src={campusImg}
            alt="Campus TECBA"
            style={{
              width: "100%",
              height: "100%",
              objectFit: "cover",
              opacity: 0.85,
              maskImage: "linear-gradient(to right, transparent, black 40%)",
              WebkitMaskImage: "linear-gradient(to right, transparent, black 40%)",
            }}
          />
        </div>
      </div>

      {/* 4 Tarjetas de Resumen Académico */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))",
          gap: 16,
          marginBottom: 20,
        }}
      >
        {/* Tarjeta 1: Aprobadas */}
        <div
          style={{
            background: "#ffffff",
            borderRadius: 16,
            border: "1px solid #e2e8f0",
            padding: "18px 22px",
            boxShadow: "0 2px 8px rgba(0,0,0,0.02)",
            display: "flex",
            alignItems: "center",
            gap: 16,
          }}
        >
          <div
            style={{
              width: 46,
              height: 46,
              borderRadius: "50%",
              background: "#f0fdf4",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              color: "#16a34a",
              border: "1px solid #bbf7d0",
              flexShrink: 0,
            }}
          >
            <CheckCircle2 size={24} strokeWidth={2.4} />
          </div>
          <div style={{ flex: 1 }}>
            <p style={{ margin: 0, fontSize: 12.5, fontWeight: 600, color: "#475569" }}>
              Materias Aprobadas
            </p>
            <div style={{ display: "flex", alignItems: "baseline", gap: 10, marginTop: 2 }}>
              <span style={{ fontSize: 26, fontWeight: 800, color: "#0f172a" }}>
                {resumen.aprobadas_count}
              </span>
              <span
                style={{
                  background: "#f0fdf4",
                  color: "#16a34a",
                  fontSize: 11,
                  fontWeight: 700,
                  padding: "2px 7px",
                  borderRadius: 12,
                }}
              >
                ✓ {resumen.aprobadas_pct}%
              </span>
            </div>
            <p style={{ margin: "2px 0 0", fontSize: 11.5, color: "#64748b" }}>Completadas</p>
          </div>
        </div>

        {/* Tarjeta 2: Reprobadas */}
        <div
          style={{
            background: "#ffffff",
            borderRadius: 16,
            border: "1px solid #e2e8f0",
            padding: "18px 22px",
            boxShadow: "0 2px 8px rgba(0,0,0,0.02)",
            display: "flex",
            alignItems: "center",
            gap: 16,
          }}
        >
          <div
            style={{
              width: 46,
              height: 46,
              borderRadius: "50%",
              background: "#fef2f2",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              color: "#dc2626",
              border: "1px solid #fecaca",
              flexShrink: 0,
            }}
          >
            <XCircle size={24} strokeWidth={2.4} />
          </div>
          <div style={{ flex: 1 }}>
            <p style={{ margin: 0, fontSize: 12.5, fontWeight: 600, color: "#475569" }}>
              Materias Reprobadas
            </p>
            <div style={{ display: "flex", alignItems: "baseline", gap: 10, marginTop: 2 }}>
              <span style={{ fontSize: 26, fontWeight: 800, color: "#0f172a" }}>
                {resumen.reprobadas_count}
              </span>
              <span
                style={{
                  background: "#fef2f2",
                  color: "#dc2626",
                  fontSize: 11,
                  fontWeight: 700,
                  padding: "2px 7px",
                  borderRadius: 12,
                }}
              >
                ✓ {resumen.reprobadas_pct}%
              </span>
            </div>
            <p style={{ margin: "2px 0 0", fontSize: 11.5, color: "#64748b" }}>No aprobadas</p>
          </div>
        </div>

        {/* Tarjeta 3: Pendientes */}
        <div
          style={{
            background: "#ffffff",
            borderRadius: 16,
            border: "1px solid #e2e8f0",
            padding: "18px 22px",
            boxShadow: "0 2px 8px rgba(0,0,0,0.02)",
            display: "flex",
            alignItems: "center",
            gap: 16,
          }}
        >
          <div
            style={{
              width: 46,
              height: 46,
              borderRadius: "50%",
              background: "#fff7ed",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              color: "#ea580c",
              border: "1px solid #fed7aa",
              flexShrink: 0,
            }}
          >
            <Clock size={24} strokeWidth={2.4} />
          </div>
          <div style={{ flex: 1 }}>
            <p style={{ margin: 0, fontSize: 12.5, fontWeight: 600, color: "#475569" }}>
              Materias Pendientes
            </p>
            <div style={{ display: "flex", alignItems: "baseline", gap: 10, marginTop: 2 }}>
              <span style={{ fontSize: 26, fontWeight: 800, color: "#0f172a" }}>
                {resumen.pendientes_count}
              </span>
              <span
                style={{
                  background: "#fff7ed",
                  color: "#ea580c",
                  fontSize: 11,
                  fontWeight: 700,
                  padding: "2px 7px",
                  borderRadius: 12,
                }}
              >
                ✓ {resumen.pendientes_pct}%
              </span>
            </div>
            <p style={{ margin: "2px 0 0", fontSize: 11.5, color: "#64748b" }}>Por cursar</p>
          </div>
        </div>

        {/* Tarjeta 4: Convalidadas */}
        <div
          style={{
            background: "#ffffff",
            borderRadius: 16,
            border: "1px solid #e2e8f0",
            padding: "18px 22px",
            boxShadow: "0 2px 8px rgba(0,0,0,0.02)",
            display: "flex",
            alignItems: "center",
            gap: 16,
          }}
        >
          <div
            style={{
              width: 46,
              height: 46,
              borderRadius: "50%",
              background: "#eff6ff",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              color: "#2563eb",
              border: "1px solid #bfdbfe",
              flexShrink: 0,
            }}
          >
            <Award size={24} strokeWidth={2.4} />
          </div>
          <div style={{ flex: 1 }}>
            <p style={{ margin: 0, fontSize: 12.5, fontWeight: 600, color: "#475569" }}>
              Materias Convalidadas
            </p>
            <div style={{ display: "flex", alignItems: "baseline", gap: 10, marginTop: 2 }}>
              <span style={{ fontSize: 26, fontWeight: 800, color: "#0f172a" }}>
                {resumen.convalidadas_count}
              </span>
              <span
                style={{
                  background: "#eff6ff",
                  color: "#2563eb",
                  fontSize: 11,
                  fontWeight: 700,
                  padding: "2px 7px",
                  borderRadius: 12,
                }}
              >
                ✓ {resumen.convalidadas_pct}%
              </span>
            </div>
            <p style={{ margin: "2px 0 0", fontSize: 11.5, color: "#64748b" }}>Reconocidas</p>
          </div>
        </div>
      </div>

      {/* Barra de Filtros y Búsqueda */}
      <div
        style={{
          background: "#ffffff",
          borderRadius: 14,
          border: "1px solid #e2e8f0",
          padding: "14px 20px",
          display: "flex",
          alignItems: "center",
          flexWrap: "wrap",
          gap: 12,
          marginBottom: 20,
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 8, color: "#1e3a8a", fontWeight: 700, fontSize: 13 }}>
          <Filter size={16} />
          <span>Filtros de búsqueda:</span>
        </div>

        {/* Filtro Gestión */}
        <select
          value={filtroGestion}
          onChange={(e) => {
            setFiltroGestion(e.target.value);
            setPaginaActual(1);
          }}
          style={{
            padding: "8px 12px",
            borderRadius: 8,
            border: "1px solid #cbd5e1",
            background: "#ffffff",
            fontSize: 13,
            color: "#0f172a",
            fontWeight: 500,
            cursor: "pointer",
          }}
        >
          <option value="Todas">Gestión: Todas</option>
          {gestionesOpciones.map((g) => (
            <option key={g} value={g}>
              Gestión: {g}
            </option>
          ))}
        </select>

        {/* Filtro Periodo */}
        <select
          value={filtroPeriodo}
          onChange={(e) => {
            setFiltroPeriodo(e.target.value);
            setPaginaActual(1);
          }}
          style={{
            padding: "8px 12px",
            borderRadius: 8,
            border: "1px solid #cbd5e1",
            background: "#ffffff",
            fontSize: 13,
            color: "#0f172a",
            fontWeight: 500,
            cursor: "pointer",
          }}
        >
          <option value="Todos">Periodo: Todos</option>
          {periodosOpciones.map((p) => (
            <option key={p} value={p}>
              Periodo: {p}
            </option>
          ))}
        </select>

        {/* Filtro Estado */}
        <select
          value={filtroEstado}
          onChange={(e) => {
            setFiltroEstado(e.target.value);
            setPaginaActual(1);
          }}
          style={{
            padding: "8px 12px",
            borderRadius: 8,
            border: "1px solid #cbd5e1",
            background: "#ffffff",
            fontSize: 13,
            color: "#0f172a",
            fontWeight: 500,
            cursor: "pointer",
          }}
        >
          <option value="Todos">Estado: Todos</option>
          <option value="Aprobado">Aprobado</option>
          <option value="Reprobado">Reprobado</option>
          <option value="En curso">En curso</option>
          <option value="Convalidado">Convalidado</option>
          <option value="Baja">Baja</option>
        </select>

        {/* Campo Buscar Asignatura */}
        <div style={{ position: "relative", flex: "1 1 200px" }}>
          <Search
            size={16}
            style={{
              position: "absolute",
              left: 12,
              top: "50%",
              transform: "translateY(-50%)",
              color: "#94a3b8",
            }}
          />
          <input
            type="text"
            placeholder="Buscar materia..."
            value={busqueda}
            onChange={(e) => {
              setBusqueda(e.target.value);
              setPaginaActual(1);
            }}
            style={{
              width: "100%",
              padding: "8px 12px 8px 36px",
              borderRadius: 8,
              border: "1px solid #cbd5e1",
              fontSize: 13,
              color: "#0f172a",
              boxSizing: "border-box",
            }}
          />
        </div>

        {/* Botón Actualizar */}
        <button
          onClick={() => cargarKardex(true)}
          disabled={refreshing}
          style={{
            display: "flex",
            alignItems: "center",
            gap: 7,
            background: "#0b1528",
            color: "#ffffff",
            border: "none",
            borderRadius: 8,
            padding: "8px 14px",
            fontSize: 13,
            fontWeight: 600,
            cursor: refreshing ? "not-allowed" : "pointer",
          }}
        >
          <RotateCw size={15} className={refreshing ? "animate-spin" : ""} />
          <span>Actualizar</span>
        </button>

        {/* Botón limpiar filtros si alguno está activo */}
        {(filtroGestion !== "Todas" ||
          filtroPeriodo !== "Todos" ||
          filtroEstado !== "Todos" ||
          busqueda.trim() !== "") && (
          <button
            onClick={handleLimpiarFiltros}
            style={{
              background: "#f1f5f9",
              border: "1px solid #cbd5e1",
              color: "#475569",
              borderRadius: 8,
              padding: "8px 12px",
              fontSize: 12.5,
              fontWeight: 600,
              cursor: "pointer",
            }}
          >
            Limpiar filtros
          </button>
        )}
      </div>

      {/* Tabla de Materias Registradas */}
      <div
        style={{
          background: "#ffffff",
          borderRadius: 16,
          border: "1px solid #e2e8f0",
          boxShadow: "0 2px 10px rgba(0,0,0,0.03)",
          overflow: "hidden",
        }}
      >
        {/* Encabezado Azul Marino de la Tabla */}
        <div
          style={{
            background: "#0b1528",
            padding: "16px 24px",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 10, color: "#ffffff" }}>
            <ListOrdered size={20} color="#ea580c" />
            <span style={{ fontSize: 16, fontWeight: 700, letterSpacing: "0.2px" }}>
              Materias Registradas
            </span>
          </div>
          <span style={{ fontSize: 12, color: "#94a3b8", fontWeight: 500 }}>
            {materiasFiltradas.length} asignatura{materiasFiltradas.length === 1 ? "" : "s"} encontrada
            {materiasFiltradas.length === 1 ? "" : "s"}
          </span>
        </div>

        {/* Tabla Responsive */}
        <div style={{ overflowX: "auto" }}>
          <table style={{ width: "100%", borderCollapse: "collapse", textAlign: "left" }}>
            <thead>
              <tr style={{ background: "#f8fafc", borderBottom: "1px solid #e2e8f0" }}>
                <th style={{ padding: "12px 20px", fontSize: 12, fontWeight: 700, color: "#475569" }}>
                  Gestión
                </th>
                <th style={{ padding: "12px 16px", fontSize: 12, fontWeight: 700, color: "#475569" }}>
                  Periodo
                </th>
                <th style={{ padding: "12px 16px", fontSize: 12, fontWeight: 700, color: "#475569" }}>
                  Materia
                </th>
                <th style={{ padding: "12px 16px", fontSize: 12, fontWeight: 700, color: "#475569" }}>
                  Nivel
                </th>
                <th style={{ padding: "12px 16px", fontSize: 12, fontWeight: 700, color: "#475569", textAlign: "center" }}>
                  Nota Final
                </th>
                <th style={{ padding: "12px 16px", fontSize: 12, fontWeight: 700, color: "#475569", textAlign: "center" }}>
                  Estado
                </th>
                <th style={{ padding: "12px 20px", fontSize: 12, fontWeight: 700, color: "#475569", textAlign: "center" }}>
                  Acciones
                </th>
              </tr>
            </thead>
            <tbody>
              {materiasPaginadas.length === 0 ? (
                <tr>
                  <td colSpan={7} style={{ padding: 40, textAlign: "center", color: "#64748b", fontSize: 14 }}>
                    No se encontraron asignaturas con los criterios de búsqueda seleccionados.
                  </td>
                </tr>
              ) : (
                materiasPaginadas.map((m, idx) => {
                  return (
                    <tr
                      key={m.id || idx}
                      style={{
                        borderBottom: "1px solid #f1f5f9",
                        transition: "background 0.15s",
                      }}
                      onMouseEnter={(e) => (e.currentTarget.style.background = "#f8fafc")}
                      onMouseLeave={(e) => (e.currentTarget.style.background = "#ffffff")}
                    >
                      {/* Gestión */}
                      <td style={{ padding: "14px 20px", fontSize: 13, fontWeight: 600, color: "#0f172a" }}>
                        {m.gestion}
                      </td>

                      {/* Periodo */}
                      <td style={{ padding: "14px 16px", fontSize: 13, color: "#475569" }}>
                        {m.periodo}
                      </td>

                      {/* Materia y Código */}
                      <td style={{ padding: "14px 16px" }}>
                        <div style={{ fontSize: 13.5, fontWeight: 700, color: "#0f172a" }}>
                          {m.materia}
                        </div>
                        <span style={{ fontSize: 11.5, color: "#2563eb", fontWeight: 600 }}>
                          {m.codigo}
                        </span>
                      </td>

                      {/* Nivel */}
                      <td style={{ padding: "14px 16px", fontSize: 13, color: "#475569" }}>
                        {m.nivel}
                      </td>

                      {/* Nota Final */}
                      <td style={{ padding: "14px 16px", textAlign: "center" }}>
                        <span
                          style={{
                            fontSize: 14,
                            fontWeight: 700,
                            color:
                              m.nota_final === null || m.nota_final === undefined
                                ? "#94a3b8"
                                : Number(m.nota_final) >= 51
                                ? "#0f172a"
                                : "#dc2626",
                          }}
                        >
                          {m.nota_final !== null && m.nota_final !== undefined
                            ? m.nota_final
                            : "—"}
                        </span>
                      </td>

                      {/* Estado con Badge */}
                      <td style={{ padding: "14px 16px", textAlign: "center" }}>
                        {m.estado === "Aprobado" && (
                          <span
                            style={{
                              display: "inline-flex",
                              alignItems: "center",
                              gap: 5,
                              background: "#f0fdf4",
                              border: "1px solid #bbf7d0",
                              color: "#16a34a",
                              padding: "4px 12px",
                              borderRadius: 20,
                              fontSize: 12,
                              fontWeight: 700,
                            }}
                          >
                            <CheckCircle2 size={13} strokeWidth={2.5} />
                            Aprobado
                          </span>
                        )}
                        {m.estado === "Reprobado" && (
                          <span
                            style={{
                              display: "inline-flex",
                              alignItems: "center",
                              gap: 5,
                              background: "#fef2f2",
                              border: "1px solid #fecaca",
                              color: "#dc2626",
                              padding: "4px 12px",
                              borderRadius: 20,
                              fontSize: 12,
                              fontWeight: 700,
                            }}
                          >
                            <XCircle size={13} strokeWidth={2.5} />
                            Reprobado
                          </span>
                        )}
                        {m.estado === "En curso" && (
                          <span
                            style={{
                              display: "inline-flex",
                              alignItems: "center",
                              gap: 5,
                              background: "#eff6ff",
                              border: "1px solid #bfdbfe",
                              color: "#2563eb",
                              padding: "4px 12px",
                              borderRadius: 20,
                              fontSize: 12,
                              fontWeight: 700,
                            }}
                          >
                            <span
                              style={{
                                width: 7,
                                height: 7,
                                borderRadius: "50%",
                                background: "#2563eb",
                              }}
                            />
                            En curso
                          </span>
                        )}
                        {m.estado === "Convalidado" && (
                          <span
                            style={{
                              display: "inline-flex",
                              alignItems: "center",
                              gap: 5,
                              background: "#f5f3ff",
                              border: "1px solid #ddd6fe",
                              color: "#7c3aed",
                              padding: "4px 12px",
                              borderRadius: 20,
                              fontSize: 12,
                              fontWeight: 700,
                            }}
                          >
                            <Award size={13} strokeWidth={2.5} />
                            Convalidado
                          </span>
                        )}
                        {m.estado === "Baja" && (
                          <span
                            style={{
                              display: "inline-flex",
                              alignItems: "center",
                              gap: 5,
                              background: "#f1f5f9",
                              border: "1px solid #cbd5e1",
                              color: "#475569",
                              padding: "4px 12px",
                              borderRadius: 20,
                              fontSize: 12,
                              fontWeight: 700,
                            }}
                          >
                            <AlertCircle size={13} strokeWidth={2.5} />
                            Baja
                          </span>
                        )}
                      </td>

                      {/* Botón Ver Detalle */}
                      <td style={{ padding: "14px 20px", textAlign: "center" }}>
                        <button
                          onClick={() => setMateriaSeleccionada(m)}
                          style={{
                            display: "inline-flex",
                            alignItems: "center",
                            gap: 6,
                            background: "#0b1528",
                            color: "#ffffff",
                            border: "none",
                            borderRadius: 8,
                            padding: "6px 14px",
                            fontSize: 12,
                            fontWeight: 600,
                            cursor: "pointer",
                            transition: "background 0.2s",
                          }}
                          onMouseEnter={(e) => (e.currentTarget.style.background = "#1e293b")}
                          onMouseLeave={(e) => (e.currentTarget.style.background = "#0b1528")}
                        >
                          <Eye size={14} />
                          <span>Ver detalle</span>
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Footer y Paginación */}
        <div
          style={{
            padding: "14px 24px",
            borderTop: "1px solid #e2e8f0",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            flexWrap: "wrap",
            gap: 16,
            background: "#ffffff",
          }}
        >
          {/* Contador a la izquierda */}
          <div style={{ display: "flex", alignItems: "center", gap: 6, color: "#64748b", fontSize: 13 }}>
            <Info size={16} color="#2563eb" />
            <span>
              Mostrando {materiasPaginadas.length} de {materiasFiltradas.length} materias registradas
            </span>
          </div>

          {/* Selector de registros y botones de paginación */}
          <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 12.5, color: "#64748b" }}>
              <span>Filas:</span>
              <select
                value={registrosPorPagina}
                onChange={(e) => {
                  setRegistrosPorPagina(Number(e.target.value));
                  setPaginaActual(1);
                }}
                style={{
                  padding: "4px 8px",
                  borderRadius: 6,
                  border: "1px solid #cbd5e1",
                  fontSize: 12.5,
                  color: "#0f172a",
                }}
              >
                <option value={5}>5</option>
                <option value={10}>10</option>
                <option value={15}>15</option>
                <option value={20}>20</option>
              </select>
            </div>

            {/* Controles de página */}
            <div style={{ display: "flex", alignItems: "center", gap: 4 }}>
              <button
                onClick={() => cambiarPagina(paginaActual - 1)}
                disabled={paginaActual === 1}
                style={{
                  padding: "6px 10px",
                  borderRadius: 6,
                  border: "1px solid #cbd5e1",
                  background: paginaActual === 1 ? "#f8fafc" : "#ffffff",
                  color: paginaActual === 1 ? "#94a3b8" : "#0f172a",
                  cursor: paginaActual === 1 ? "not-allowed" : "pointer",
                  fontSize: 12.5,
                  fontWeight: 600,
                }}
              >
                ←
              </button>

              {Array.from({ length: totalPaginas }, (_, i) => i + 1).map((num) => (
                <button
                  key={num}
                  onClick={() => cambiarPagina(num)}
                  style={{
                    padding: "6px 12px",
                    borderRadius: 6,
                    border: num === paginaActual ? "1px solid #0b1528" : "1px solid #cbd5e1",
                    background: num === paginaActual ? "#0b1528" : "#ffffff",
                    color: num === paginaActual ? "#ffffff" : "#0f172a",
                    fontWeight: 700,
                    fontSize: 12.5,
                    cursor: "pointer",
                  }}
                >
                  {num}
                </button>
              ))}

              <button
                onClick={() => cambiarPagina(paginaActual + 1)}
                disabled={paginaActual === totalPaginas}
                style={{
                  padding: "6px 10px",
                  borderRadius: 6,
                  border: "1px solid #cbd5e1",
                  background: paginaActual === totalPaginas ? "#f8fafc" : "#ffffff",
                  color: paginaActual === totalPaginas ? "#94a3b8" : "#0f172a",
                  cursor: paginaActual === totalPaginas ? "not-allowed" : "pointer",
                  fontSize: 12.5,
                  fontWeight: 600,
                }}
              >
                →
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Modal Ver Detalle de la Asignatura */}
      {materiaSeleccionada && (
        <div
          style={{
            position: "fixed",
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            background: "rgba(11, 21, 40, 0.65)",
            backdropFilter: "blur(4px)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            zIndex: 1000,
            padding: 20,
          }}
        >
          <div
            style={{
              background: "#ffffff",
              borderRadius: 20,
              maxWidth: 620,
              width: "100%",
              overflow: "hidden",
              boxShadow: "0 20px 40px rgba(0,0,0,0.2)",
              animation: "fadeIn 0.2s ease-out",
            }}
          >
            {/* Header del Modal */}
            <div
              style={{
                background: "#0b1528",
                padding: "20px 24px",
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                color: "#ffffff",
              }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                <div
                  style={{
                    width: 36,
                    height: 36,
                    borderRadius: 10,
                    background: "rgba(234, 88, 12, 0.2)",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    color: "#ea580c",
                  }}
                >
                  <FileText size={20} />
                </div>
                <div>
                  <h3 style={{ margin: 0, fontSize: 16, fontWeight: 800 }}>
                    Detalle de Asignatura
                  </h3>
                  <p style={{ margin: 0, fontSize: 12, color: "#94a3b8" }}>
                    Información académica y registro de calificaciones
                  </p>
                </div>
              </div>
              <button
                onClick={() => setMateriaSeleccionada(null)}
                style={{
                  background: "rgba(255,255,255,0.1)",
                  border: "none",
                  borderRadius: "50%",
                  width: 32,
                  height: 32,
                  color: "#ffffff",
                  cursor: "pointer",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <X size={18} />
              </button>
            </div>

            {/* Contenido del Modal */}
            <div style={{ padding: "24px", maxHeight: "75vh", overflowY: "auto" }}>
              {/* Asignatura y Código */}
              <div
                style={{
                  background: "#f8fafc",
                  borderRadius: 12,
                  border: "1px solid #e2e8f0",
                  padding: "16px 20px",
                  marginBottom: 18,
                }}
              >
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
                  <div>
                    <span
                      style={{
                        background: "#eff6ff",
                        color: "#2563eb",
                        fontSize: 12,
                        fontWeight: 700,
                        padding: "3px 8px",
                        borderRadius: 6,
                      }}
                    >
                      {materiaSeleccionada.codigo}
                    </span>
                    <h4 style={{ margin: "6px 0 0", fontSize: 17, fontWeight: 800, color: "#0f172a" }}>
                      {materiaSeleccionada.materia}
                    </h4>
                  </div>
                  {/* Badge de estado en el modal */}
                  <span
                    style={{
                      background:
                        materiaSeleccionada.estado === "Aprobado"
                          ? "#f0fdf4"
                          : materiaSeleccionada.estado === "Reprobado"
                          ? "#fef2f2"
                          : materiaSeleccionada.estado === "En curso"
                          ? "#eff6ff"
                          : "#fff7ed",
                      color:
                        materiaSeleccionada.estado === "Aprobado"
                          ? "#16a34a"
                          : materiaSeleccionada.estado === "Reprobado"
                          ? "#dc2626"
                          : materiaSeleccionada.estado === "En curso"
                          ? "#2563eb"
                          : "#ea580c",
                      fontSize: 12,
                      fontWeight: 700,
                      padding: "4px 10px",
                      borderRadius: 12,
                    }}
                  >
                    {materiaSeleccionada.estado}
                  </span>
                </div>
              </div>

              {/* Grid de Atributos */}
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "1fr 1fr",
                  gap: "14px 20px",
                  fontSize: 13,
                  marginBottom: 18,
                }}
              >
                <div>
                  <span style={{ color: "#64748b", fontSize: 11.5, fontWeight: 600 }}>Carrera:</span>
                  <p style={{ margin: "2px 0 0", fontWeight: 700, color: "#0f172a" }}>
                    {estudiante.carrera_nombre || "Ingeniería de Sistemas"}
                  </p>
                </div>
                <div>
                  <span style={{ color: "#64748b", fontSize: 11.5, fontWeight: 600 }}>Nivel Académico:</span>
                  <p style={{ margin: "2px 0 0", fontWeight: 700, color: "#0f172a" }}>
                    {materiaSeleccionada.nivel}
                  </p>
                </div>
                <div>
                  <span style={{ color: "#64748b", fontSize: 11.5, fontWeight: 600 }}>Gestión / Periodo:</span>
                  <p style={{ margin: "2px 0 0", fontWeight: 700, color: "#0f172a" }}>
                    {materiaSeleccionada.gestion} - {materiaSeleccionada.periodo}
                  </p>
                </div>
                <div>
                  <span style={{ color: "#64748b", fontSize: 11.5, fontWeight: 600 }}>Docente Asignado:</span>
                  <p style={{ margin: "2px 0 0", fontWeight: 700, color: "#0f172a" }}>
                    {materiaSeleccionada.docente || "Docente no asignado"}
                  </p>
                </div>
                <div>
                  <span style={{ color: "#64748b", fontSize: 11.5, fontWeight: 600 }}>Estado Inscripción:</span>
                  <p style={{ margin: "2px 0 0", fontWeight: 700, color: "#0f172a" }}>
                    {materiaSeleccionada.estado_inscripcion || "Activa"}
                  </p>
                </div>
                <div>
                  <span style={{ color: "#64748b", fontSize: 11.5, fontWeight: 600 }}>Nota Final:</span>
                  <p
                    style={{
                      margin: "2px 0 0",
                      fontWeight: 800,
                      fontSize: 15,
                      color:
                        materiaSeleccionada.nota_final === null
                          ? "#64748b"
                          : Number(materiaSeleccionada.nota_final) >= 51
                          ? "#16a34a"
                          : "#dc2626",
                    }}
                  >
                    {materiaSeleccionada.nota_final !== null && materiaSeleccionada.nota_final !== undefined
                      ? `${materiaSeleccionada.nota_final} pts.`
                      : "Sin calificar (—)"}
                  </p>
                </div>
              </div>

              {/* Convalidación si aplica */}
              {materiaSeleccionada.convalidacion && (
                <div
                  style={{
                    background: "#f5f3ff",
                    border: "1px solid #ddd6fe",
                    borderRadius: 12,
                    padding: "14px 18px",
                    marginBottom: 16,
                  }}
                >
                  <div style={{ display: "flex", alignItems: "center", gap: 7, color: "#7c3aed", fontWeight: 700, fontSize: 12.5, marginBottom: 8 }}>
                    <Award size={16} />
                    <span>Información de Convalidación Institucional</span>
                  </div>
                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "8px 14px", fontSize: 12 }}>
                    <div>
                      <span style={{ color: "#6b7280" }}>Institución de Origen:</span>
                      <p style={{ margin: "2px 0 0", fontWeight: 600, color: "#1f2937" }}>
                        {materiaSeleccionada.convalidacion.institucion_origen}
                      </p>
                    </div>
                    <div>
                      <span style={{ color: "#6b7280" }}>Resolución:</span>
                      <p style={{ margin: "2px 0 0", fontWeight: 600, color: "#1f2937" }}>
                        {materiaSeleccionada.convalidacion.resolucion}
                      </p>
                    </div>
                    <div>
                      <span style={{ color: "#6b7280" }}>Fecha Reconocimiento:</span>
                      <p style={{ margin: "2px 0 0", fontWeight: 600, color: "#1f2937" }}>
                        {materiaSeleccionada.convalidacion.fecha}
                      </p>
                    </div>
                    <div>
                      <span style={{ color: "#6b7280" }}>Materia Reconocida:</span>
                      <p style={{ margin: "2px 0 0", fontWeight: 600, color: "#1f2937" }}>
                        {materiaSeleccionada.convalidacion.materia_reconocida}
                      </p>
                    </div>
                  </div>
                </div>
              )}

              {/* Historial de Calificaciones */}
              <div>
                <span style={{ color: "#0f172a", fontSize: 13, fontWeight: 700, display: "block", marginBottom: 8 }}>
                  Historial de Calificaciones
                </span>
                {materiaSeleccionada.historial_calificaciones &&
                materiaSeleccionada.historial_calificaciones.length > 0 ? (
                  <div style={{ border: "1px solid #e2e8f0", borderRadius: 10, overflow: "hidden" }}>
                    <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 12.5 }}>
                      <thead style={{ background: "#f8fafc", color: "#64748b" }}>
                        <tr>
                          <th style={{ padding: "8px 14px", textAlign: "left" }}>Evaluación</th>
                          <th style={{ padding: "8px 14px", textAlign: "center" }}>Nota</th>
                          <th style={{ padding: "8px 14px", textAlign: "center" }}>Resultado</th>
                        </tr>
                      </thead>
                      <tbody>
                        {materiaSeleccionada.historial_calificaciones.map((c, i) => (
                          <tr key={i} style={{ borderTop: "1px solid #f1f5f9" }}>
                            <td style={{ padding: "8px 14px", fontWeight: 600, color: "#0f172a" }}>
                              {c.tipo}
                            </td>
                            <td style={{ padding: "8px 14px", textAlign: "center", fontWeight: 700 }}>
                              {c.valor}
                            </td>
                            <td style={{ padding: "8px 14px", textAlign: "center" }}>
                              <span
                                style={{
                                  color: c.aprobado ? "#16a34a" : "#dc2626",
                                  fontWeight: 700,
                                }}
                              >
                                {c.aprobado ? "Aprobado" : "Reprobado"}
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <p
                    style={{
                      margin: 0,
                      padding: 12,
                      background: "#f8fafc",
                      borderRadius: 8,
                      border: "1px dashed #cbd5e1",
                      fontSize: 12.5,
                      color: "#64748b",
                      textAlign: "center",
                    }}
                  >
                    No se registran calificaciones parciales ni finales para esta asignatura.
                  </p>
                )}
              </div>
            </div>

            {/* Footer del Modal */}
            <div
              style={{
                padding: "16px 24px",
                borderTop: "1px solid #e2e8f0",
                background: "#f8fafc",
                display: "flex",
                justifyContent: "flex-end",
              }}
            >
              <button
                onClick={() => setMateriaSeleccionada(null)}
                style={{
                  background: "#0b1528",
                  color: "#ffffff",
                  border: "none",
                  borderRadius: 8,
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
      )}
    </div>
  );
}

export default MiKardex;
