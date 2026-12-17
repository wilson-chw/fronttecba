import { useEffect, useMemo, useState } from "react";
import { PlazosDocenteBanner } from "../../components/PlazosDocenteBanner";
import {
  ArrowLeft,
  BookOpen,
  Building2,
  Calendar,
  ChevronRight,
  Clock,
  Download,
  FileText,
  GraduationCap,
  Layers,
  Mail,
  Phone,
  Printer,
  Search,
  Users,
  ClipboardCheck,
  CheckCircle2,
  Check,
  X,
  FileCheck,
  UserX,
  Lock,
} from "lucide-react";
import {
  fetchMisAsignaturas,
  fetchEstudiantesOfertaDocente,
  downloadPlanillaAsistenciaOfertaPdf,
  fetchSesionHoy,
  fetchSesionesPorOferta,
  fetchAlumnosPorSesion,
  guardarAsistenciaDocente,
} from "../../api/client";
import { PageHeader } from "../../components/PageHeader";
import type {
  AsignaturaDocente,
  DetalleOfertaDocente,
  EstudianteOfertaDocente,
  AlumnoParaSesion,
  SesionResumen,
} from "../../types/api";

const PRIMARY = "#dc661f";

const DIA_LABEL: Record<number, string> = {
  1: "Lunes",
  2: "Martes",
  3: "Miércoles",
  4: "Jueves",
  5: "Viernes",
  6: "Sábado",
  7: "Domingo",
};

function fmtHora(t: string) {
  if (!t) return "";
  const parts = t.split(":");
  const h = parseInt(parts[0], 10);
  const min = parts[1] || "00";
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${min} ${h >= 12 ? "PM" : "AM"}`;
}

export function MisMateriasDocentePage() {
  const [asignaturas, setAsignaturas] = useState<AsignaturaDocente[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // Navegación por pasos (1: Carreras, 2: Asignaturas, 3: Detalle y Estudiantes)
  const [carreraSeleccionadaId, setCarreraSeleccionadaId] = useState<number | string | null>(null);
  const [semestreFiltro, setSemestreFiltro] = useState<string>("TODOS");
  const [ofertaSeleccionadaId, setOfertaSeleccionadaId] = useState<number | null>(null);

  // Detalle de estudiantes
  const [detalleOferta, setDetalleOferta] = useState<DetalleOfertaDocente | null>(null);
  const [loadingEstudiantes, setLoadingEstudiantes] = useState(false);
  const [errorEstudiantes, setErrorEstudiantes] = useState("");
  const [busquedaEstudiante, setBusquedaEstudiante] = useState("");
  const [descargandoPdf, setDescargandoPdf] = useState(false);

  // ── Toma de Asistencia Rápida Docente ──
  const [modalAsistenciaAbierto, setModalAsistenciaAbierto] = useState(false);
  const [sesionHoy, setSesionHoy] = useState<SesionResumen | null>(null);
  const [sesionInfoHoy, setSesionInfoHoy] = useState<SesionResumen | null>(null);
  const [alumnosAsistencia, setAlumnosAsistencia] = useState<AlumnoParaSesion[]>([]);
  const [cargandoSesion, setCargandoSesion] = useState(false);
  const [guardandoAsistencia, setGuardandoAsistencia] = useState(false);
  const [mensajeExitoAsistencia, setMensajeExitoAsistencia] = useState("");
  const [marcasAsistencia, setMarcasAsistencia] = useState<Record<number, number>>({});
  const [observacionesAsistencia, setObservacionesAsistencia] = useState<Record<number, string>>({});

  // ── Historial de Clases Pasadas Docente ──
  const [modalHistorialAbierto, setModalHistorialAbierto] = useState(false);
  const [sesionesHistorial, setSesionesHistorial] = useState<SesionResumen[]>([]);
  const [cargandoHistorial, setCargandoHistorial] = useState(false);
  const [sesionDetalleSeleccionada, setSesionDetalleSeleccionada] = useState<SesionResumen | null>(null);
  const [alumnosSesionDetalle, setAlumnosSesionDetalle] = useState<AlumnoParaSesion[]>([]);
  const [cargandoAlumnosDetalle, setCargandoAlumnosDetalle] = useState(false);

  const cargarAsignaturas = async () => {
    setLoading(true);
    setError("");
    try {
      const data = await fetchMisAsignaturas();
      setAsignaturas(data);
    } catch {
      setError("No se pudieron cargar las asignaturas asignadas.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void cargarAsignaturas();
  }, []);

  // Agrupación de carreras únicas del docente
  const carreras = useMemo(() => {
    const map = new Map<
      number | string,
      { id: number | string; nombre: string; facultad?: string; totalMaterias: number; totalEstudiantes: number }
    >();
    asignaturas.forEach((a) => {
      const key = a.carrera_id ?? a.carrera_nombre;
      if (!map.has(key)) {
        map.set(key, {
          id: key,
          nombre: a.carrera_nombre || "Carrera sin nombre",
          facultad: a.facultad_nombre || undefined,
          totalMaterias: 0,
          totalEstudiantes: 0,
        });
      }
      const entry = map.get(key)!;
      entry.totalMaterias += 1;
      entry.totalEstudiantes += a.total_estudiantes || 0;
    });
    return Array.from(map.values());
  }, [asignaturas]);

  const hoyDia = useMemo(() => {
    const day = new Date().getDay();
    return day === 0 ? 7 : day;
  }, []);

  const fechaHoyTexto = useMemo(
    () => new Date().toLocaleDateString("es-BO", { weekday: "long", day: "2-digit", month: "long" }),
    [],
  );

  const clasesHoy = useMemo(
    () =>
      asignaturas
        .flatMap((asignatura) =>
          (asignatura.horarios || [])
            .filter((horario) => Number(horario.dia_semana) === hoyDia)
            .map((horario) => ({ asignatura, horario })),
        )
        .sort((a, b) => a.horario.hora_inicio.localeCompare(b.horario.hora_inicio)),
    [asignaturas, hoyDia],
  );

  // Carrera activa
  const carreraActiva = useMemo(() => {
    if (!carreraSeleccionadaId) return null;
    return carreras.find((c) => c.id === carreraSeleccionadaId) || null;
  }, [carreras, carreraSeleccionadaId]);

  // Asignaturas de la carrera seleccionada
  const asignaturasDeCarrera = useMemo(() => {
    if (!carreraSeleccionadaId) return [];
    return asignaturas.filter((a) => (a.carrera_id ?? a.carrera_nombre) === carreraSeleccionadaId);
  }, [asignaturas, carreraSeleccionadaId]);

  // Semestres únicos dentro de la carrera
  const semestresDisponibles = useMemo(() => {
    const set = new Set<string>();
    asignaturasDeCarrera.forEach((a) => {
      if (a.nivel_nombre) set.add(a.nivel_nombre);
    });
    return Array.from(set);
  }, [asignaturasDeCarrera]);

  // Asignaturas filtradas por semestre en vista 2
  const asignaturasFiltradas = useMemo(() => {
    if (semestreFiltro === "TODOS") return asignaturasDeCarrera;
    return asignaturasDeCarrera.filter((a) => (a.nivel_nombre || "General") === semestreFiltro);
  }, [asignaturasDeCarrera, semestreFiltro]);

  // Asignatura activa seleccionada
  const asignaturaActiva = useMemo(() => {
    if (!ofertaSeleccionadaId) return null;
    return asignaturas.find((a) => a.oferta_id === ofertaSeleccionadaId) || null;
  }, [asignaturas, ofertaSeleccionadaId]);

  // Cargar estudiantes y estado de sesión de hoy al seleccionar una oferta
  useEffect(() => {
    if (!ofertaSeleccionadaId) {
      setDetalleOferta(null);
      setSesionInfoHoy(null);
      return;
    }
    let isMounted = true;
    const cargarEstudiantes = async () => {
      setLoadingEstudiantes(true);
      setErrorEstudiantes("");
      try {
        const [det, ses] = await Promise.all([
          fetchEstudiantesOfertaDocente(ofertaSeleccionadaId),
          fetchSesionHoy(ofertaSeleccionadaId).catch(() => null),
        ]);
        if (isMounted) {
          setDetalleOferta(det);
          setSesionInfoHoy(ses);
        }
      } catch {
        if (isMounted) {
          setErrorEstudiantes("No se pudo cargar la lista de estudiantes matriculados.");
        }
      } finally {
        if (isMounted) {
          setLoadingEstudiantes(false);
        }
      }
    };
    void cargarEstudiantes();
    return () => {
      isMounted = false;
    };
  }, [ofertaSeleccionadaId]);

  // Estudiantes filtrados por búsqueda
  const estudiantesFiltrados = useMemo(() => {
    if (!detalleOferta) return [];
    const query = busquedaEstudiante.trim().toLowerCase();
    if (!query) return detalleOferta.estudiantes;

    return detalleOferta.estudiantes.filter((est: EstudianteOfertaDocente) => {
      const matchNombre = est.nombre_completo.toLowerCase().includes(query);
      const matchCi = est.cedula_identidad?.toLowerCase().includes(query);
      const matchCod = est.codigo_estudiante?.toLowerCase().includes(query);
      const matchCorreo = est.correo?.toLowerCase().includes(query);
      return matchNombre || matchCi || matchCod || matchCorreo;
    });
  }, [detalleOferta, busquedaEstudiante]);

  // Manejadores de navegación
  const handleSeleccionarCarrera = (carreraId: number | string) => {
    setCarreraSeleccionadaId(carreraId);
    setSemestreFiltro("TODOS");
    setOfertaSeleccionadaId(null);
  };

  const handleVolverACarreras = () => {
    setCarreraSeleccionadaId(null);
    setOfertaSeleccionadaId(null);
    setDetalleOferta(null);
    setBusquedaEstudiante("");
  };

  const handleSeleccionarAsignatura = (ofertaId: number) => {
    setOfertaSeleccionadaId(ofertaId);
    setBusquedaEstudiante("");
  };

  const handleVolverAAsignaturas = () => {
    setOfertaSeleccionadaId(null);
    setDetalleOferta(null);
    setBusquedaEstudiante("");
  };

  const handleDescargarPlanillaPdf = async () => {
    if (!ofertaSeleccionadaId) return;
    setDescargandoPdf(true);
    try {
      await downloadPlanillaAsistenciaOfertaPdf(
        ofertaSeleccionadaId,
        asignaturaActiva?.asignatura_codigo || "ASIG"
      );
    } catch {
      alert("Hubo un problema al generar la planilla en PDF. Intenta nuevamente.");
    } finally {
      setDescargandoPdf(false);
    }
  };

  const handlePrint = () => {
    window.print();
  };

  const handleExportCSV = () => {
    if (!detalleOferta || !detalleOferta.estudiantes.length) return;
    const headers = ["Nro", "Cédula", "Código", "Nombres", "Apellidos", "Correo", "Teléfono", "Estado"];
    const rows = detalleOferta.estudiantes.map((e, idx) => [
      idx + 1,
      `"${e.cedula_identidad || ""}"`,
      `"${e.codigo_estudiante || ""}"`,
      `"${e.nombres || ""}"`,
      `"${[e.apellido_paterno, e.apellido_materno].filter(Boolean).join(" ")}"`,
      `"${e.correo || ""}"`,
      `"${e.telefono || ""}"`,
      `"${e.estado_estudiante || e.estado_inscripcion || "Matriculado"}"`,
    ]);
    const csvContent = "data:text/csv;charset=utf-8," + [headers.join(","), ...rows.map((r) => r.join(","))].join("\n");
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute(
      "download",
      `estudiantes_${detalleOferta.asignatura_codigo || "asig"}_${detalleOferta.grupo_nombre || "grupo"}.csv`
    );
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleAbrirAsistenciaHoy = async (ofertaIdParam?: number) => {
    const ofertaId = ofertaIdParam ?? ofertaSeleccionadaId;
    if (!ofertaId) return;
    setCargandoSesion(true);
    setMensajeExitoAsistencia("");
    try {
      const ses = await fetchSesionHoy(ofertaId);
      setSesionHoy(ses);
      setSesionInfoHoy(ses);
      const alumnos = await fetchAlumnosPorSesion(ses.id);
      setAlumnosAsistencia(alumnos);

      const inicial: Record<number, number> = {};
      const obsInicial: Record<number, string> = {};
      alumnos.forEach((a) => {
        const estCod = a.estado_estudiante_codigo?.toUpperCase();
        if (a.tiene_licencia || estCod === "LICENCIA") {
          inicial[a.inscripcion_id] = 4; // Licencia oficial protegida
        } else if (estCod === "ABANDONO") {
          inicial[a.inscripcion_id] = 5; // Abandono
        } else if (a.estado_asistencia_id) {
          inicial[a.inscripcion_id] = a.estado_asistencia_id;
        } else {
          inicial[a.inscripcion_id] = 1; // Presente por defecto
        }
        if (a.observacion) {
          obsInicial[a.inscripcion_id] = a.observacion;
        }
      });
      setMarcasAsistencia(inicial);
      setObservacionesAsistencia(obsInicial);
      setModalAsistenciaAbierto(true);
    } catch (err) {
      console.error("Error abriendo sesión de hoy:", err);
      alert("No se pudo iniciar la toma de asistencia para hoy. Verifica que el servidor esté activo.");
    } finally {
      setCargandoSesion(false);
    }
  };

  const entrarAClase = (asignatura: AsignaturaDocente) => {
    setCarreraSeleccionadaId(asignatura.carrera_id ?? asignatura.carrera_nombre);
    setSemestreFiltro("TODOS");
    setOfertaSeleccionadaId(asignatura.oferta_id);
    setBusquedaEstudiante("");
    void handleAbrirAsistenciaHoy(asignatura.oferta_id);
  };

  const handleMarcarTodos = (estadoId: 1 | 2) => {
    setMarcasAsistencia((prev) => {
      const actual = { ...prev };
      alumnosAsistencia.forEach((a) => {
        if (!a.tiene_licencia) {
          actual[a.inscripcion_id] = estadoId;
        }
      });
      return actual;
    });
  };

  const handleGuardarAsistenciaDocente = async () => {
    if (!sesionHoy) return;
    setGuardandoAsistencia(true);
    try {
      const items = alumnosAsistencia.map((a) => {
        const estCod = a.estado_estudiante_codigo?.toUpperCase();
        const estadoId =
          a.tiene_licencia || estCod === "LICENCIA"
            ? 4
            : estCod === "ABANDONO"
              ? 5
              : marcasAsistencia[a.inscripcion_id] || 1;
        return {
          inscripcion_id: a.inscripcion_id,
          estudiante_id: a.estudiante_id,
          estado_asistencia_id: estadoId,
          observacion:
            estadoId === 3 || estadoId === 4
              ? observacionesAsistencia[a.inscripcion_id]?.trim() || null
              : null,
        };
      });
      const sesActualizada = await guardarAsistenciaDocente(sesionHoy.id, items);
      setSesionHoy(sesActualizada);
      setSesionInfoHoy(sesActualizada);
      setMensajeExitoAsistencia("¡Asistencia registrada con éxito! Quedó en estado Pendiente de Confirmación para la Asistente Académica.");
      setTimeout(() => {
        setModalAsistenciaAbierto(false);
        setMensajeExitoAsistencia("");
      }, 1500);
    } catch (err) {
      console.error("Error al guardar asistencia:", err);
      alert("Hubo un error al guardar la asistencia.");
    } finally {
      setGuardandoAsistencia(false);
    }
  };

  const handleAbrirHistorial = async () => {
    if (!ofertaSeleccionadaId) return;
    setModalHistorialAbierto(true);
    setCargandoHistorial(true);
    setSesionDetalleSeleccionada(null);
    setAlumnosSesionDetalle([]);
    try {
      const data = await fetchSesionesPorOferta(ofertaSeleccionadaId);
      const ordenadas = [...data].sort((a, b) => (b.fecha_clase || "").localeCompare(a.fecha_clase || ""));
      setSesionesHistorial(ordenadas);
      if (ordenadas.length > 0) {
        void handleSeleccionarSesionDetalle(ordenadas[0]);
      }
    } catch (err) {
      console.error("Error al cargar historial de sesiones:", err);
      alert("No se pudo cargar el historial de clases de la materia.");
    } finally {
      setCargandoHistorial(false);
    }
  };

  const handleSeleccionarSesionDetalle = async (ses: SesionResumen) => {
    setSesionDetalleSeleccionada(ses);
    setCargandoAlumnosDetalle(true);
    try {
      const alumnos = await fetchAlumnosPorSesion(ses.id);
      setAlumnosSesionDetalle(alumnos);
    } catch (err) {
      console.error("Error al cargar nómina de sesión:", err);
    } finally {
      setCargandoAlumnosDetalle(false);
    }
  };

  return (
    <section className="space-y-6">
      {/* Encabezado Principal */}
      <PageHeader
        eyebrow="Portal del Docente"
        title="Mis Materias y Estudiantes"
        description="Explora tus asignaciones por carrera y consulta la nómina de estudiantes matriculados junto con su horario oficial."
      />
      <PlazosDocenteBanner tipo="ASISTENCIA" />

      {error && (
        <div
          className="rounded-xl px-4 py-3 text-sm font-semibold text-rose-800 bg-rose-50 border border-rose-200"
          role="alert"
        >
          {error}
        </div>
      )}

      {loading && (
        <div className="rounded-2xl bg-white p-12 text-center text-slate-400 border border-slate-200 shadow-sm">
          <div className="inline-block h-8 w-8 animate-spin rounded-full border-4 border-solid border-current border-r-transparent text-[#dc661f]" />
          <p className="mt-4 text-sm font-semibold">Cargando tus carreras y asignaturas...</p>
        </div>
      )}

      {!loading && asignaturas.length === 0 && (
        <div className="rounded-2xl bg-white p-12 text-center border border-dashed border-slate-300 shadow-sm">
          <BookOpen size={48} className="mx-auto mb-3 text-slate-300" />
          <h3 className="text-base font-bold text-slate-700">No tienes asignaturas asignadas en el período vigente</h3>
          <p className="mt-1 text-sm text-slate-400 max-w-md mx-auto">
            El Asistente Académico o Dirección aún no te ha asignado materias. Cuando te asignen una materia, aparecerá aquí automáticamente.
          </p>
        </div>
      )}

      {!loading && asignaturas.length > 0 && (
        <div
          className={`rounded-2xl border p-4 shadow-sm ${
            clasesHoy.length > 0
              ? "border-emerald-300 bg-emerald-50"
              : "border-slate-200 bg-white"
          }`}
        >
          <div className="flex items-start gap-3">
            <div
              className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                clasesHoy.length > 0
                  ? "bg-emerald-600 text-white"
                  : "bg-slate-100 text-slate-500"
              }`}
            >
              <Calendar size={20} />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <h3
                  className={`text-sm font-black ${
                    clasesHoy.length > 0 ? "text-emerald-900" : "text-slate-700"
                  }`}
                >
                  {clasesHoy.length > 0 ? "Hoy tenés clase" : "Hoy no tenés clases programadas"}
                </h3>
                <span
                  className={`rounded-full px-2 py-0.5 text-[10px] font-black uppercase tracking-wide ${
                    clasesHoy.length > 0
                      ? "bg-emerald-100 text-emerald-800"
                      : "bg-slate-100 text-slate-500"
                  }`}
                >
                  {fechaHoyTexto}
                </span>
                {clasesHoy.length > 0 && (
                  <span className="rounded-full bg-emerald-600 px-2 py-0.5 text-[10px] font-black text-white">
                    {clasesHoy.length} {clasesHoy.length === 1 ? "clase" : "clases"}
                  </span>
                )}
              </div>

              {clasesHoy.length > 0 ? (
                <div className="mt-2 space-y-2">
                  {clasesHoy.map(({ asignatura, horario }) => (
                    <div
                      key={`${asignatura.oferta_id}-${horario.id}`}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-200 bg-white/90 px-3 py-2"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm font-extrabold text-slate-800">
                          {asignatura.asignatura_nombre}
                        </p>
                        <p className="text-[11px] font-semibold text-slate-500">
                          {asignatura.carrera_nombre}
                          {asignatura.nivel_nombre ? ` · ${asignatura.nivel_nombre}` : ""}
                          {asignatura.turno_nombre ? ` · ${asignatura.turno_nombre}` : ""}
                          {asignatura.grupo_nombre ? ` · ${asignatura.grupo_nombre}` : ""}
                          {horario.aula ? ` · Aula ${horario.aula}` : ""}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="rounded-lg bg-emerald-100 px-2.5 py-1 text-xs font-black text-emerald-800">
                          {fmtHora(horario.hora_inicio)} - {fmtHora(horario.hora_fin)}
                        </span>
                        <button
                          type="button"
                          onClick={() => entrarAClase(asignatura)}
                          className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-black text-white shadow-sm transition hover:bg-emerald-700"
                        >
                          <ClipboardCheck size={14} />
                          Entrar
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="mt-1 text-xs font-semibold text-slate-500">
                  Tu próxima clase aparecerá aquí el día que corresponda.
                </p>
              )}
            </div>
          </div>
        </div>
      )}

      {!loading && asignaturas.length > 0 && (
        <>
          {/* ========================================================================= */}
          {/* NIVEL 1: VISTA DE CARRERAS (SELECCIONAR CARRERA)                         */}
          {/* ========================================================================= */}
          {!carreraSeleccionadaId && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-base font-extrabold text-slate-800 flex items-center gap-2">
                    <GraduationCap className="text-[#dc661f]" size={20} />
                    <span>Selecciona una Carrera</span>
                  </h3>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Tienes asignaciones activas en las siguientes carreras. Haz clic para ver sus materias.
                  </p>
                </div>
                <span className="rounded-full bg-slate-100 text-slate-600 px-3 py-1 text-xs font-black">
                  {carreras.length} {carreras.length === 1 ? "carrera" : "carreras"}
                </span>
              </div>

              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {carreras.map((c) => {
                  const clasesCarreraHoy = clasesHoy.filter(
                    ({ asignatura }) =>
                      (asignatura.carrera_id ?? asignatura.carrera_nombre) === c.id,
                  );
                  return (
                  <button
                    key={String(c.id)}
                    type="button"
                    onClick={() => handleSeleccionarCarrera(c.id)}
                    className={`group relative flex flex-col justify-between p-6 rounded-2xl border hover:shadow-lg transition-all duration-200 text-left overflow-hidden cursor-pointer ${
                      clasesCarreraHoy.length > 0
                        ? "border-emerald-300 ring-1 ring-emerald-200 bg-white"
                        : "border-slate-200 bg-white hover:border-[#dc661f]"
                    }`}
                  >
                    <div
                      className={`absolute top-0 left-0 right-0 h-1.5 opacity-80 group-hover:opacity-100 transition-opacity ${
                        clasesCarreraHoy.length > 0
                          ? "bg-gradient-to-r from-emerald-500 to-emerald-400"
                          : "bg-gradient-to-r from-[#dc661f] to-amber-500"
                      }`}
                    />

                    <div>
                      <div className="flex items-center justify-between gap-2 mb-3">
                        <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-orange-50 text-[#dc661f] border border-orange-100 group-hover:scale-105 transition-transform">
                          <GraduationCap size={22} />
                        </div>
                        <span className="rounded-full px-2.5 py-1 text-xs font-black bg-orange-100/70 text-[#dc661f]">
                          {c.totalMaterias} {c.totalMaterias === 1 ? "materia" : "materias"}
                        </span>
                      </div>

                      <h4 className="font-black text-slate-800 text-base group-hover:text-[#dc661f] transition-colors leading-tight">
                        {c.nombre}
                      </h4>

                      {c.facultad && (
                        <p className="text-xs font-semibold text-slate-400 mt-2 flex items-center gap-1.5">
                          <Building2 size={13} className="text-slate-400 shrink-0" />
                          <span className="truncate">{c.facultad}</span>
                        </p>
                      )}

                      {clasesCarreraHoy.length > 0 && (
                        <div className="mt-3 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2">
                          <p className="flex items-center gap-1 text-[10px] font-black uppercase tracking-wider text-emerald-700">
                            <Calendar size={12} /> Hoy
                          </p>
                          {clasesCarreraHoy.map(({ asignatura, horario }) => (
                            <p
                              key={`${asignatura.oferta_id}-${horario.id}`}
                              className="mt-1 truncate text-[11px] font-bold text-emerald-900"
                            >
                              {asignatura.asignatura_nombre} · {fmtHora(horario.hora_inicio)} -{" "}
                              {fmtHora(horario.hora_fin)}
                            </p>
                          ))}
                        </div>
                      )}
                    </div>

                    <div className="mt-5 pt-4 border-t border-slate-100 flex items-center justify-between text-xs font-black text-slate-500 group-hover:text-[#dc661f]">
                      <span className="flex items-center gap-1">
                        <Users size={13} className="text-slate-400 group-hover:text-[#dc661f]" />
                        <span>{c.totalEstudiantes} estudiantes</span>
                      </span>
                      <span className="flex items-center gap-1">
                        <span>Ver materias</span>
                        <ChevronRight size={15} className="group-hover:translate-x-1 transition-transform" />
                      </span>
                    </div>
                  </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* ========================================================================= */}
          {/* NIVEL 2: VISTA DE ASIGNATURAS DE LA CARRERA SELECCIONADA                  */}
          {/* ========================================================================= */}
          {carreraSeleccionadaId && !ofertaSeleccionadaId && carreraActiva && (
            <div className="space-y-4">
              {/* Barra de regreso y migas de pan */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-2xl bg-white border border-slate-200 shadow-xs">
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={handleVolverACarreras}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-black uppercase tracking-wider text-slate-700 bg-slate-100 hover:bg-slate-200 transition-colors border border-slate-200 cursor-pointer"
                  >
                    <ArrowLeft size={14} />
                    <span>Volver a Carreras</span>
                  </button>

                  <div className="h-5 w-px bg-slate-200" />

                  <div className="text-xs font-bold text-slate-500 flex items-center gap-1.5 truncate">
                    <span
                      onClick={handleVolverACarreras}
                      className="cursor-pointer hover:text-[#dc661f] transition-colors"
                    >
                      Carreras
                    </span>
                    <ChevronRight size={12} className="text-slate-400" />
                    <span className="font-extrabold text-slate-800 truncate">{carreraActiva.nombre}</span>
                  </div>
                </div>

                <div className="flex items-center gap-2 text-xs font-bold text-slate-500">
                  {carreraActiva.facultad && (
                    <span className="flex items-center gap-1 text-slate-500 bg-slate-50 px-2.5 py-1 rounded-lg border border-slate-200">
                      <Building2 size={13} className="text-[#dc661f]" />
                      <span>{carreraActiva.facultad}</span>
                    </span>
                  )}
                </div>
              </div>

              {/* Filtro por semestre si la carrera tiene múltiples */}
              {semestresDisponibles.length > 1 && (
                <div className="flex items-center gap-2 overflow-x-auto pb-1">
                  <span className="text-xs font-extrabold uppercase tracking-wider text-slate-400 mr-1 flex items-center gap-1">
                    <Layers size={13} />
                    <span>Semestre:</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => setSemestreFiltro("TODOS")}
                    className={`px-3 py-1.5 rounded-xl text-xs font-black transition-all cursor-pointer ${
                      semestreFiltro === "TODOS"
                        ? "bg-[#dc661f] text-white shadow-xs"
                        : "bg-white text-slate-600 border border-slate-200 hover:border-slate-300"
                    }`}
                  >
                    Todos ({asignaturasDeCarrera.length})
                  </button>
                  {semestresDisponibles.map((sem) => {
                    const cant = asignaturasDeCarrera.filter((a) => (a.nivel_nombre || "General") === sem).length;
                    return (
                      <button
                        key={sem}
                        type="button"
                        onClick={() => setSemestreFiltro(sem)}
                        className={`px-3 py-1.5 rounded-xl text-xs font-black transition-all cursor-pointer ${
                          semestreFiltro === sem
                            ? "bg-[#dc661f] text-white shadow-xs"
                            : "bg-white text-slate-600 border border-slate-200 hover:border-slate-300"
                        }`}
                      >
                        {sem} ({cant})
                      </button>
                    );
                  })}
                </div>
              )}

              {/* Grid de Asignaturas */}
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {asignaturasFiltradas.map((asig) => {
                  const clasesAsignaturaHoy = clasesHoy.filter(
                    ({ asignatura }) => asignatura.oferta_id === asig.oferta_id,
                  );
                  return (
                  <button
                    key={asig.oferta_id}
                    type="button"
                    onClick={() => handleSeleccionarAsignatura(asig.oferta_id)}
                    className={`group relative flex flex-col justify-between p-5 rounded-2xl border hover:shadow-lg transition-all duration-200 text-left cursor-pointer overflow-hidden ${
                      clasesAsignaturaHoy.length > 0
                        ? "border-emerald-300 ring-1 ring-emerald-200 bg-emerald-50/30"
                        : "border-slate-200 bg-white hover:border-[#dc661f]"
                    }`}
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2 mb-2">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="rounded-lg px-2.5 py-1 text-xs font-black uppercase tracking-wider bg-orange-100/70 text-[#dc661f]">
                            {asig.asignatura_codigo || "ASIG"}
                          </span>
                          {clasesAsignaturaHoy.length > 0 && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-600 px-2 py-0.5 text-[10px] font-black text-white">
                              <Calendar size={11} /> HOY
                            </span>
                          )}
                        </div>
                        <span className="flex items-center gap-1 text-xs font-black text-slate-600 bg-slate-100 px-2 py-0.5 rounded-full">
                          <Users size={12} className="text-[#dc661f]" />
                          {asig.total_estudiantes} inscriptos
                        </span>
                      </div>

                      <h4 className="font-extrabold text-slate-900 text-base group-hover:text-[#dc661f] transition-colors line-clamp-2 mt-1">
                        {asig.asignatura_nombre}
                      </h4>

                      <div className="mt-3 flex flex-wrap gap-1.5 text-xs font-bold">
                        {asig.nivel_nombre && (
                          <span className="rounded-md px-2 py-0.5 bg-slate-100 text-slate-700">
                            {asig.nivel_nombre}
                          </span>
                        )}
                        {asig.grupo_nombre && (
                          <span className="rounded-md px-2 py-0.5 bg-slate-100 text-slate-700">
                            {asig.grupo_nombre}
                          </span>
                        )}
                        {asig.turno_nombre && (
                          <span className="rounded-md px-2 py-0.5 bg-slate-100 text-slate-700">
                            Turno {asig.turno_nombre}
                          </span>
                        )}
                      </div>

                      {/* Horario Resumido */}
                      {asig.horarios && asig.horarios.length > 0 && (
                        <div className="mt-3 space-y-1 text-xs text-slate-500 font-semibold">
                          {asig.horarios.map((h) => {
                            const esHoy = Number(h.dia_semana) === hoyDia;
                            return (
                              <div
                                key={h.id}
                                className={`flex items-center gap-1.5 ${
                                  esHoy
                                    ? "rounded-md bg-emerald-50 px-1.5 py-0.5 text-emerald-800"
                                    : ""
                                }`}
                              >
                                <Clock
                                  size={11}
                                  className={esHoy ? "shrink-0 text-emerald-600" : "shrink-0 text-[#dc661f]"}
                                />
                                <span>{DIA_LABEL[h.dia_semana]}:</span>
                                <span className={`font-bold ${esHoy ? "text-emerald-900" : "text-slate-700"}`}>
                                  {fmtHora(h.hora_inicio)} - {fmtHora(h.hora_fin)}
                                </span>
                              </div>
                            );
                          })}
                        </div>
                      )}

                      {clasesAsignaturaHoy.length > 0 && (
                        <p className="mt-2 flex items-center gap-1 text-[11px] font-black text-emerald-700">
                          <Clock size={12} /> Hoy:{" "}
                          {clasesAsignaturaHoy
                            .map(
                              ({ horario }) =>
                                `${fmtHora(horario.hora_inicio)} - ${fmtHora(horario.hora_fin)}`,
                            )
                            .join(" · ")}
                        </p>
                      )}
                    </div>

                    <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs font-black text-[#dc661f]">
                      <span>Ver estudiantes y asistencia</span>
                      <ChevronRight size={15} className="group-hover:translate-x-1 transition-transform" />
                    </div>
                  </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* ========================================================================= */}
          {/* NIVEL 3: DETALLE DE ASIGNATURA Y NÓMINA DE ESTUDIANTES                    */}
          {/* ========================================================================= */}
          {carreraSeleccionadaId && ofertaSeleccionadaId && asignaturaActiva && (
            <div className="space-y-4">
              {/* Barra de regreso y migas de pan */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-2xl bg-white border border-slate-200 shadow-xs">
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={handleVolverAAsignaturas}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-black uppercase tracking-wider text-slate-700 bg-slate-100 hover:bg-slate-200 transition-colors border border-slate-200 cursor-pointer"
                  >
                    <ArrowLeft size={14} />
                    <span>Volver a Materias</span>
                  </button>

                  <div className="h-5 w-px bg-slate-200" />

                  <div className="text-xs font-bold text-slate-500 flex items-center gap-1.5 truncate">
                    <span
                      onClick={handleVolverACarreras}
                      className="cursor-pointer hover:text-[#dc661f] transition-colors"
                    >
                      Carreras
                    </span>
                    <ChevronRight size={12} className="text-slate-400" />
                    <span
                      onClick={handleVolverAAsignaturas}
                      className="cursor-pointer hover:text-[#dc661f] transition-colors truncate"
                    >
                      {asignaturaActiva.carrera_nombre}
                    </span>
                    <ChevronRight size={12} className="text-slate-400" />
                    <span className="font-extrabold text-slate-800 truncate">
                      {asignaturaActiva.asignatura_codigo || "ASIG"}
                    </span>
                  </div>
                </div>
              </div>

              {/* Tarjeta de Información Detallada con Botones de Exportación */}
              <div
                className="rounded-2xl bg-white p-6 border shadow-sm"
                style={{ borderColor: "rgba(220,102,31,0.3)" }}
              >
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-5 border-b border-slate-100">
                  <div>
                    <div className="flex items-center gap-2 mb-1.5">
                      <span
                        className="rounded-lg px-2.5 py-1 text-xs font-black tracking-wider uppercase text-white shadow-xs"
                        style={{ background: PRIMARY }}
                      >
                        {asignaturaActiva.asignatura_codigo || "ASIG"}
                      </span>
                      <span className="text-xs font-extrabold text-slate-400 uppercase tracking-widest">
                        Información de la Asignatura
                      </span>
                    </div>
                    <h2 className="text-2xl font-black text-slate-900 tracking-tight">
                      {asignaturaActiva.asignatura_nombre}
                    </h2>
                  </div>

                  {/* Botones de acción principales */}
                  <div className="flex flex-wrap items-center gap-2">
                    {/* Badge de estado previo de la sesión de hoy */}
                    {sesionInfoHoy && sesionInfoHoy.estado_sesion === "CONFIRMADA" ? (
                      <div className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-emerald-50 border border-emerald-300 text-emerald-800 text-xs font-black shadow-2xs">
                        <CheckCircle2 size={15} className="text-emerald-600 shrink-0" />
                        <span>Asistencia Confirmada por Supervisión</span>
                      </div>
                    ) : sesionInfoHoy && sesionInfoHoy.estado_sesion === "PENDIENTE_CONFIRMACION" ? (
                      <div className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-amber-50 border border-amber-300 text-amber-800 text-xs font-black shadow-2xs">
                        <Clock size={15} className="text-amber-600 shrink-0" />
                        <span>Lista Guardada · Pendiente de Supervisión</span>
                      </div>
                    ) : null}

                    {/* Botón Principal: Llamar Asistencia de Hoy */}
                    <button
                      type="button"
                      onClick={() => void handleAbrirAsistenciaHoy()}
                      disabled={cargandoSesion}
                      className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-black uppercase tracking-wider text-white shadow-md hover:brightness-110 active:scale-95 transition-all cursor-pointer disabled:opacity-50"
                      style={{
                        background:
                          sesionInfoHoy?.estado_sesion === "CONFIRMADA"
                            ? "#047857"
                            : sesionInfoHoy?.estado_sesion === "PENDIENTE_CONFIRMACION"
                            ? "#d97706"
                            : "#059669",
                      }}
                    >
                      {cargandoSesion ? (
                        <>
                          <div className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-white border-t-transparent" />
                          <span>Cargando Sesión...</span>
                        </>
                      ) : (
                        <>
                          <ClipboardCheck size={16} />
                          <span>
                            {sesionInfoHoy?.estado_sesion === "CONFIRMADA"
                              ? "Ver Asistencia Confirmada"
                              : sesionInfoHoy?.estado_sesion === "PENDIENTE_CONFIRMACION"
                              ? "Revisar Lista Guardada"
                              : "Llamar Asistencia de Hoy"}
                          </span>
                        </>
                      )}
                    </button>

                    {/* Botón Descargar Planilla de Asistencia PDF */}
                    <button
                      type="button"
                      onClick={handleDescargarPlanillaPdf}
                      disabled={descargandoPdf}
                      className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-black uppercase tracking-wider text-white shadow-md hover:brightness-110 active:scale-95 transition-all cursor-pointer disabled:opacity-50"
                      style={{ background: PRIMARY }}
                    >
                      {descargandoPdf ? (
                        <>
                          <div className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-white border-t-transparent" />
                          <span>Generando PDF...</span>
                        </>
                      ) : (
                        <>
                          <FileText size={15} />
                          <span>Planilla de Asistencia (PDF)</span>
                        </>
                      )}
                    </button>

                    {/* Botón Historial de Clases Pasadas */}
                    <button
                      type="button"
                      onClick={handleAbrirHistorial}
                      className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-black uppercase tracking-wider text-slate-700 bg-white hover:bg-slate-50 transition-all border border-slate-200 cursor-pointer shadow-2xs hover:border-[#dc661f]"
                      title="Consultar registro de clases y asistencias anteriores"
                    >
                      <Calendar size={15} className="text-[#dc661f]" />
                      <span>Historial de Clases</span>
                    </button>

                    <button
                      type="button"
                      onClick={handleExportCSV}
                      disabled={!detalleOferta?.estudiantes.length}
                      className="flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl text-xs font-bold bg-slate-100 text-slate-700 hover:bg-slate-200 transition-colors border border-slate-200 cursor-pointer disabled:opacity-50"
                    >
                      <Download size={14} />
                      <span>Descargar CSV</span>
                    </button>

                    <button
                      type="button"
                      onClick={handlePrint}
                      className="flex items-center gap-1.5 px-3 py-2.5 rounded-xl text-xs font-bold bg-slate-100 text-slate-700 hover:bg-slate-200 transition-colors border border-slate-200 cursor-pointer"
                    >
                      <Printer size={14} />
                      <span>Imprimir</span>
                    </button>
                  </div>
                </div>

                {/* Grid con metadata institucional */}
                <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4 pt-5 text-xs">
                  <div className="space-y-1">
                    <span className="font-bold text-slate-400 uppercase tracking-wider block">Facultad</span>
                    <p className="font-extrabold text-slate-800 text-sm flex items-center gap-1">
                      <Building2 size={14} className="text-[#dc661f] shrink-0" />
                      <span className="truncate">{asignaturaActiva.facultad_nombre || "TECBA"}</span>
                    </p>
                  </div>

                  <div className="space-y-1">
                    <span className="font-bold text-slate-400 uppercase tracking-wider block">Carrera</span>
                    <p className="font-extrabold text-slate-800 text-sm flex items-center gap-1">
                      <GraduationCap size={14} className="text-[#dc661f] shrink-0" />
                      <span className="truncate">{asignaturaActiva.carrera_nombre}</span>
                    </p>
                  </div>

                  <div className="space-y-1">
                    <span className="font-bold text-slate-400 uppercase tracking-wider block">Semestre / Nivel</span>
                    <p className="font-extrabold text-slate-800 text-sm flex items-center gap-1">
                      <Layers size={14} className="text-[#dc661f] shrink-0" />
                      <span>{asignaturaActiva.nivel_nombre || "General"}</span>
                    </p>
                  </div>

                  <div className="space-y-1">
                    <span className="font-bold text-slate-400 uppercase tracking-wider block">Grupo / Paralelo</span>
                    <p className="font-extrabold text-slate-800 text-sm">
                      {asignaturaActiva.grupo_nombre || "Sin grupo"}
                    </p>
                  </div>

                  <div className="space-y-1">
                    <span className="font-bold text-slate-400 uppercase tracking-wider block">Turno</span>
                    <p className="font-extrabold text-slate-800 text-sm">
                      {asignaturaActiva.turno_nombre || "No especificado"}
                    </p>
                  </div>

                  <div className="space-y-1">
                    <span className="font-bold text-slate-400 uppercase tracking-wider block">Total Matriculados</span>
                    <p className="font-extrabold text-[#dc661f] text-sm flex items-center gap-1">
                      <Users size={14} />
                      <span>{detalleOferta?.total_estudiantes ?? asignaturaActiva.total_estudiantes} alumnos</span>
                    </p>
                  </div>
                </div>

                {/* Horario asignado */}
                <div className="mt-5 pt-4 border-t border-slate-100">
                  <div className="flex items-center gap-2 mb-2 text-xs font-black uppercase tracking-wider text-slate-500">
                    <Clock size={13} className="text-[#dc661f]" />
                    <span>Horario de Clases Semanal</span>
                  </div>
                  {asignaturaActiva.horarios && asignaturaActiva.horarios.length > 0 ? (
                    <div className="flex flex-wrap gap-2">
                      {asignaturaActiva.horarios.map((h) => (
                        <div
                          key={h.id}
                          className="flex items-center gap-2 px-3 py-1.5 rounded-xl text-xs font-bold border"
                          style={{
                            background: "rgba(220,102,31,0.06)",
                            color: "#853609",
                            borderColor: "rgba(220,102,31,0.2)",
                          }}
                        >
                          <Calendar size={12} className="text-[#dc661f]" />
                          <span>{DIA_LABEL[h.dia_semana] || `Día ${h.dia_semana}`}</span>
                          <span className="font-black text-[#dc661f]">
                            {fmtHora(h.hora_inicio)} - {fmtHora(h.hora_fin)}
                          </span>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-xs text-slate-400 italic">
                      No se han configurado bloques de horarios para esta materia aún.
                    </p>
                  )}
                </div>
              </div>

              {/* Lista de Estudiantes Matriculados */}
              <div className="rounded-2xl bg-white p-6 border border-slate-200 shadow-sm space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <h3 className="text-base font-extrabold text-slate-800 flex items-center gap-2">
                      <span>Nómina de Estudiantes</span>
                      <span className="rounded-full bg-slate-100 text-slate-700 px-2.5 py-0.5 text-xs font-bold">
                        {estudiantesFiltrados.length} de {detalleOferta?.total_estudiantes ?? 0}
                      </span>
                    </h3>
                    <p className="text-xs text-slate-400 mt-0.5">
                      Estudiantes registrados en este grupo para el período vigente.
                    </p>
                  </div>

                  {/* Buscador en vivo */}
                  <div className="relative w-full sm:w-72">
                    <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                    <input
                      type="text"
                      value={busquedaEstudiante}
                      onChange={(e) => setBusquedaEstudiante(e.target.value)}
                      placeholder="Buscar por nombre, CI, código..."
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 pl-9 pr-3 py-2 text-xs font-semibold text-slate-700 placeholder-slate-400 outline-none focus:border-[#dc661f] focus:bg-white transition-all"
                    />
                  </div>
                </div>

                {errorEstudiantes && (
                  <div className="rounded-xl px-4 py-3 text-xs font-semibold text-rose-800 bg-rose-50 border border-rose-200">
                    {errorEstudiantes}
                  </div>
                )}

                {loadingEstudiantes && (
                  <div className="py-12 text-center text-slate-400">
                    <div className="inline-block h-6 w-6 animate-spin rounded-full border-2 border-solid border-current border-r-transparent text-[#dc661f]" />
                    <p className="mt-2 text-xs font-semibold">Cargando nómina de estudiantes...</p>
                  </div>
                )}

                {!loadingEstudiantes && detalleOferta && detalleOferta.estudiantes.length === 0 && (
                  <div className="rounded-xl bg-slate-50 p-8 text-center border border-dashed border-slate-200">
                    <Users size={32} className="mx-auto mb-2 text-slate-300" />
                    <p className="text-sm font-bold text-slate-600">
                      No hay estudiantes matriculados en esta materia y grupo todavía.
                    </p>
                    <p className="text-xs text-slate-400 mt-1">
                      A medida que los estudiantes se matriculen en Secretaría o Asistente Académico, aparecerán aquí automáticamente.
                    </p>
                  </div>
                )}

                {!loadingEstudiantes && detalleOferta && detalleOferta.estudiantes.length > 0 && estudiantesFiltrados.length === 0 && (
                  <div className="rounded-xl bg-slate-50 p-6 text-center border border-slate-200">
                    <p className="text-xs font-semibold text-slate-500">
                      No se encontraron estudiantes que coincidan con &ldquo;{busquedaEstudiante}&rdquo;.
                    </p>
                  </div>
                )}

                {!loadingEstudiantes && estudiantesFiltrados.length > 0 && (
                  <div className="overflow-x-auto rounded-xl border border-slate-100">
                    <table className="w-full text-left text-xs">
                      <thead>
                        <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase tracking-wider font-extrabold text-[11px]">
                          <th className="py-3 px-3 text-center w-12">#</th>
                          <th className="py-3 px-3">Cédula Identidad</th>
                          <th className="py-3 px-3">Código Est.</th>
                          <th className="py-3 px-4">Estudiante (Nombre Completo)</th>
                          <th className="py-3 px-3">Correo Institucional / Personal</th>
                          <th className="py-3 px-3">Contacto</th>
                          <th className="py-3 px-3 text-center">Estado</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 font-medium text-slate-700">
                        {estudiantesFiltrados.map((est, idx) => {
                          const telLimpio = est.telefono ? est.telefono.replace(/[^0-9]/g, "") : null;
                          return (
                            <tr key={est.estudiante_id} className="hover:bg-slate-50/80 transition-colors">
                              <td className="py-3 px-3 text-center font-bold text-slate-400">{idx + 1}</td>
                              <td className="py-3 px-3 font-mono font-bold text-slate-800">
                                {est.cedula_identidad || "—"}
                              </td>
                              <td className="py-3 px-3 font-mono text-slate-600">
                                {est.codigo_estudiante || "—"}
                              </td>
                              <td className="py-3 px-4 font-bold text-slate-900">
                                {est.nombre_completo}
                              </td>
                              <td className="py-3 px-3 text-slate-600">
                                {est.correo ? (
                                  <a
                                    href={`mailto:${est.correo}`}
                                    className="flex items-center gap-1 hover:text-[#dc661f] transition-colors"
                                  >
                                    <Mail size={12} className="text-slate-400" />
                                    <span>{est.correo}</span>
                                  </a>
                                ) : (
                                  <span className="text-slate-300">—</span>
                                )}
                              </td>
                              <td className="py-3 px-3">
                                {telLimpio ? (
                                  <a
                                    href={`https://wa.me/591${telLimpio}`}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="inline-flex items-center gap-1 text-emerald-700 bg-emerald-50 hover:bg-emerald-100 px-2 py-0.5 rounded-md font-bold transition-colors"
                                  >
                                    <Phone size={11} />
                                    <span>{est.telefono}</span>
                                  </a>
                                ) : (
                                  <span className="text-slate-300">—</span>
                                )}
                              </td>
                              <td className="py-3 px-3 text-center">
                                <span className="inline-block rounded-full px-2.5 py-0.5 text-[11px] font-black bg-emerald-100 text-emerald-800">
                                  {est.estado_estudiante || est.estado_inscripcion || "Regular"}
                                </span>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          )}
        </>
      )}

      {/* ========================================================================= */}
      {/* MODAL: TOMA RÁPIDA DE ASISTENCIA DEL DOCENTE                              */}
      {/* ========================================================================= */}
      {modalAsistenciaAbierto && sesionHoy && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-black/60 backdrop-blur-xs overflow-y-auto"
          onClick={(e) => {
            if (e.target === e.currentTarget && !guardandoAsistencia) setModalAsistenciaAbierto(false);
          }}
        >
          <div className="w-full max-w-4xl rounded-3xl bg-white shadow-2xl border border-slate-200 overflow-hidden flex flex-col max-h-[92vh] animate-in fade-in zoom-in-95 duration-150">
            {/* Cabecera del Modal */}
            <div className="p-5 sm:p-6 bg-slate-900 text-white flex items-start justify-between gap-4">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-md bg-emerald-500/20 border border-emerald-500/40 text-emerald-400 px-2 py-0.5 text-[10px] font-black uppercase tracking-wider">
                    {asignaturaActiva?.asignatura_codigo || "MATERIA"}
                  </span>
                  <span className="text-slate-400 text-xs">·</span>
                  <span className="text-xs text-slate-300 font-bold">
                    Fecha: {sesionHoy.fecha_clase}
                  </span>
                  {sesionHoy.estado_sesion === "CONFIRMADA" ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/30 text-emerald-300 px-2.5 py-0.5 text-[10px] font-bold">
                      <CheckCircle2 size={12} /> Confirmada por Asistente Académica
                    </span>
                  ) : sesionHoy.estado_sesion === "CONFIRMADA_SIN_DOCENTE" ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-rose-500/30 text-rose-300 px-2.5 py-0.5 text-[10px] font-bold">
                      <UserX size={12} /> Tomada por Asistente (Docente Ausente)
                    </span>
                  ) : sesionHoy.estado_sesion === "PENDIENTE_CONFIRMACION" ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/30 text-amber-300 px-2.5 py-0.5 text-[10px] font-bold">
                      <Clock size={12} /> Lista Guardada (Pendiente Confirmación Asistente)
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 rounded-full bg-blue-500/30 text-blue-300 px-2.5 py-0.5 text-[10px] font-bold">
                      <ClipboardCheck size={12} /> Nueva Sesión
                    </span>
                  )}
                </div>
                <h3 className="text-xl sm:text-2xl font-black tracking-tight text-white">
                  Llamar Lista: {asignaturaActiva?.asignatura_nombre}
                </h3>
                <p className="text-xs text-slate-400">
                  Paralelo: <strong>{asignaturaActiva?.grupo_nombre || "Único"}</strong> · Turno: <strong>{asignaturaActiva?.turno_nombre || "Regular"}</strong>
                </p>
              </div>

              <button
                type="button"
                onClick={() => !guardandoAsistencia && setModalAsistenciaAbierto(false)}
                className="rounded-full p-2 text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            {/* Barra de Acciones Rápidas y Contadores */}
            {(() => {
              const sesionBloqueada = Boolean(
                sesionHoy?.estado_sesion && sesionHoy.estado_sesion !== "ABIERTA"
              );
              return (
                <>
                  <div className="p-4 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3 text-xs">
                    {/* Contadores en vivo */}
                    <div className="flex items-center gap-3 font-bold">
                      <span className="text-slate-500">
                        Total: <strong className="text-slate-800">{alumnosAsistencia.length}</strong>
                      </span>
                      <span className="text-emerald-700 bg-emerald-100/80 px-2 py-0.5 rounded-md">
                        Presentes: <strong>{Object.values(marcasAsistencia).filter((v) => v === 1).length}</strong>
                      </span>
                      <span className="text-rose-700 bg-rose-100/80 px-2 py-0.5 rounded-md">
                        Faltas: <strong>{Object.values(marcasAsistencia).filter((v) => v === 2).length}</strong>
                      </span>
                      <span className="text-amber-700 bg-amber-100/80 px-2 py-0.5 rounded-md">
                        Retrasos: <strong>{Object.values(marcasAsistencia).filter((v) => v === 3).length}</strong>
                      </span>
                      <span className="text-blue-700 bg-blue-100/80 px-2 py-0.5 rounded-md">
                        Licencias: <strong>{Object.values(marcasAsistencia).filter((v) => v === 4).length}</strong>
                      </span>
                    </div>

                    {/* Botones de acción masiva */}
                    {!sesionBloqueada && (
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => handleMarcarTodos(1)}
                          className="flex items-center gap-1 px-3 py-1.5 rounded-xl text-[11px] font-bold text-emerald-700 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 transition-colors cursor-pointer"
                        >
                          <Check size={13} />
                          <span>Todos Presentes</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleMarcarTodos(2)}
                          className="flex items-center gap-1 px-3 py-1.5 rounded-xl text-[11px] font-bold text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200 transition-colors cursor-pointer"
                        >
                          <X size={13} />
                          <span>Todos Falta</span>
                        </button>
                      </div>
                    )}
                  </div>

                  {sesionBloqueada && (
                    <div className="p-3 bg-amber-50 border-b border-amber-200 text-amber-900 text-xs font-bold flex items-center gap-2">
                      <Lock size={16} className="text-amber-600 shrink-0" />
                      <span>
                        Esta lista ya fue registrada (Estado: {sesionHoy?.estado_sesion === "PENDIENTE_CONFIRMACION" ? "Pendiente de Confirmación por Asistencia" : "Confirmada"}). No se pueden modificar las marcas porque ya fue enviada.
                      </span>
                    </div>
                  )}

                  {/* Mensaje de éxito si aplica */}
                  {mensajeExitoAsistencia && (
                    <div className="p-3 bg-emerald-50 border-b border-emerald-200 text-emerald-800 text-xs font-bold flex items-center gap-2 animate-in fade-in">
                      <CheckCircle2 size={16} className="text-emerald-600 shrink-0" />
                      <span>{mensajeExitoAsistencia}</span>
                    </div>
                  )}

                  {/* Nómina de Estudiantes para Pasar Lista */}
                  <div className="flex-1 overflow-y-auto p-4 sm:p-6 divide-y divide-slate-100">
                    {alumnosAsistencia.length === 0 ? (
                      <div className="py-12 text-center text-slate-400 text-sm">
                        No hay estudiantes inscritos en esta materia.
                      </div>
                    ) : (
                      <table className="w-full text-left text-xs">
                        <thead>
                          <tr className="border-b border-slate-200 text-[11px] font-black uppercase tracking-wider text-slate-400">
                            <th className="py-2.5 px-3 w-10 text-center">#</th>
                            <th className="py-2.5 px-3">Estudiante</th>
                            <th className="py-2.5 px-3 w-32">C.I.</th>
                            <th className="py-2.5 px-3 text-right">Marcación</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {alumnosAsistencia.map((a, idx) => {
                            const marca = marcasAsistencia[a.inscripcion_id] || 1;
                            return (
                              <tr key={a.inscripcion_id} className="hover:bg-slate-50/80 transition-colors">
                                <td className="py-3 px-3 text-center text-slate-400 font-bold">{idx + 1}</td>
                                <td className="py-3 px-3">
                                  <div className="flex flex-wrap items-center gap-2">
                                    <span className="font-extrabold text-slate-900 text-sm">
                                      {a.nombre_completo}
                                    </span>
                                    {a.estado_estudiante_codigo &&
                                      ["CONGELADO", "ABANDONO", "LICENCIA", "RETIRADO", "INACTIVO"].includes(
                                        a.estado_estudiante_codigo.toUpperCase()
                                      ) && (
                                        <span
                                          className={`inline-flex items-center rounded-md px-2 py-0.5 text-[10px] font-black uppercase tracking-wider border ${
                                            a.estado_estudiante_codigo.toUpperCase() === "CONGELADO"
                                              ? "bg-sky-50 text-sky-700 border-sky-200"
                                              : a.estado_estudiante_codigo.toUpperCase() === "ABANDONO"
                                                ? "bg-rose-50 text-rose-700 border-rose-200"
                                                : a.estado_estudiante_codigo.toUpperCase() === "LICENCIA"
                                                  ? "bg-violet-50 text-violet-700 border-violet-200"
                                                  : "bg-slate-100 text-slate-700 border-slate-200"
                                          }`}
                                        >
                                          {a.estado_estudiante_nombre || a.estado_estudiante_codigo}
                                        </span>
                                      )}
                                  </div>
                                  {a.codigo_estudiante && (
                                    <span className="text-[10px] text-slate-400 font-mono">
                                      Código: {a.codigo_estudiante}
                                    </span>
                                  )}
                                </td>
                                <td className="py-3 px-3 font-mono font-bold text-slate-700">
                                  {a.cedula_identidad || "—"}
                                </td>
                                <td className="py-3 px-3 text-right">
                                  {a.tiene_licencia ||
                                  a.estado_estudiante_codigo?.toUpperCase() === "LICENCIA" ? (
                                    <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-blue-50 border border-blue-200 text-blue-700 text-xs font-black shadow-2xs">
                                      <FileCheck size={14} />
                                      <span>LICENCIA OFICIAL</span>
                                      {a.licencia_motivo && (
                                        <span className="font-normal text-blue-600 hidden sm:inline">
                                          ({a.licencia_motivo})
                                        </span>
                                      )}
                                    </div>
                                  ) : a.estado_estudiante_codigo?.toUpperCase() === "CONGELADO" ? (
                                    <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-sky-50 border border-sky-200 text-sky-700 text-xs font-black shadow-2xs">
                                      <Lock size={14} />
                                      <span>CONGELADO</span>
                                    </div>
                                  ) : a.estado_estudiante_codigo?.toUpperCase() === "ABANDONO" ? (
                                    <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-black shadow-2xs">
                                      <UserX size={14} />
                                      <span>ABANDONO INSTITUCIONAL</span>
                                    </div>
                                  ) : (
                                    <div className="flex flex-col items-end gap-2">
                                      <div className="inline-flex flex-wrap items-center justify-end gap-1.5 bg-slate-100 p-1 rounded-xl border border-slate-200">
                                        <button
                                          type="button"
                                          disabled={sesionBloqueada}
                                          onClick={() =>
                                            setMarcasAsistencia((p) => ({ ...p, [a.inscripcion_id]: 1 }))
                                          }
                                          className={`flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-black transition-all ${
                                            sesionBloqueada ? "cursor-not-allowed opacity-80" : "cursor-pointer"
                                          } ${
                                            marca === 1
                                              ? "bg-emerald-600 text-white shadow-xs"
                                              : "text-slate-600 hover:text-emerald-700 hover:bg-emerald-50"
                                          }`}
                                        >
                                          <Check size={13} />
                                          <span>Presente</span>
                                        </button>

                                        <button
                                          type="button"
                                          disabled={sesionBloqueada}
                                          onClick={() =>
                                            setMarcasAsistencia((p) => ({ ...p, [a.inscripcion_id]: 2 }))
                                          }
                                          className={`flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-black transition-all ${
                                            sesionBloqueada ? "cursor-not-allowed opacity-80" : "cursor-pointer"
                                          } ${
                                            marca === 2
                                              ? "bg-rose-600 text-white shadow-xs"
                                              : "text-slate-600 hover:text-rose-700 hover:bg-rose-50"
                                          }`}
                                        >
                                          <X size={13} />
                                          <span>Falta</span>
                                        </button>

                                        <button
                                          type="button"
                                          disabled={sesionBloqueada}
                                          onClick={() =>
                                            setMarcasAsistencia((p) => ({ ...p, [a.inscripcion_id]: 3 }))
                                          }
                                          className={`flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-black transition-all ${
                                            sesionBloqueada ? "cursor-not-allowed opacity-80" : "cursor-pointer"
                                          } ${
                                            marca === 3
                                              ? "bg-amber-500 text-white shadow-xs"
                                              : "text-slate-600 hover:text-amber-700 hover:bg-amber-50"
                                          }`}
                                        >
                                          <Clock size={13} />
                                          <span>Retraso</span>
                                        </button>

                                        <button
                                          type="button"
                                          disabled={sesionBloqueada}
                                          onClick={() =>
                                            setMarcasAsistencia((p) => ({ ...p, [a.inscripcion_id]: 4 }))
                                          }
                                          className={`flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-black transition-all ${
                                            sesionBloqueada ? "cursor-not-allowed opacity-80" : "cursor-pointer"
                                          } ${
                                            marca === 4
                                              ? "bg-blue-600 text-white shadow-xs"
                                              : "text-slate-600 hover:text-blue-700 hover:bg-blue-50"
                                          }`}
                                        >
                                          <FileText size={13} />
                                          <span>Licencia</span>
                                        </button>
                                      </div>

                                      {(marca === 3 || marca === 4) && (
                                        <div className="w-full max-w-xs">
                                          <input
                                            type="text"
                                            disabled={sesionBloqueada}
                                            value={observacionesAsistencia[a.inscripcion_id] || ""}
                                            onChange={(e) =>
                                              setObservacionesAsistencia((p) => ({
                                                ...p,
                                                [a.inscripcion_id]: e.target.value,
                                              }))
                                            }
                                            placeholder={
                                              marca === 3
                                                ? "Observaciones (motivo del retraso)..."
                                                : "Observaciones (motivo de la licencia)..."
                                            }
                                            className={`w-full px-3 py-1.5 rounded-lg border text-xs font-medium text-slate-700 placeholder:text-slate-400 focus:outline-none focus:ring-2 ${
                                              marca === 3
                                                ? "border-amber-300 bg-amber-50/40 focus:ring-amber-400/40"
                                                : "border-blue-300 bg-blue-50/40 focus:ring-blue-400/40"
                                            } ${sesionBloqueada ? "opacity-75 cursor-not-allowed" : ""}`}
                                          />
                                        </div>
                                      )}
                                    </div>
                                  )}
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    )}
                  </div>

                  {/* Pie del Modal con Guardado */}
                  <div className="p-4 sm:p-5 bg-slate-50 border-t border-slate-200 flex items-center justify-between gap-3">
                    <button
                      type="button"
                      onClick={() => setModalAsistenciaAbierto(false)}
                      disabled={guardandoAsistencia}
                      className="px-4 py-2 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-200 transition-colors cursor-pointer"
                    >
                      Cerrar
                    </button>

                    {sesionBloqueada ? (
                      <div className="flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-black uppercase tracking-wider text-slate-500 bg-slate-200 border border-slate-300">
                        <Lock size={15} />
                        <span>Lista Ya Registrada</span>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={handleGuardarAsistenciaDocente}
                        disabled={guardandoAsistencia || alumnosAsistencia.length === 0}
                        className="flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-black uppercase tracking-wider text-white shadow-md hover:brightness-110 active:scale-95 transition-all cursor-pointer disabled:opacity-50"
                        style={{ background: PRIMARY }}
                      >
                        {guardandoAsistencia ? (
                          <>
                            <div className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-white border-t-transparent" />
                            <span>Guardando Asistencia...</span>
                          </>
                        ) : (
                          <>
                            <CheckCircle2 size={16} />
                            <span>Guardar Asistencia de Hoy</span>
                          </>
                        )}
                      </button>
                    )}
                  </div>
                </>
              );
            })()}
          </div>
        </div>
      )}

      {/* ── Modal Historial de Clases Pasadas ── */}
      {modalHistorialAbierto && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-black/60 backdrop-blur-xs">
          <div className="relative w-full max-w-4xl max-h-[92vh] flex flex-col rounded-3xl bg-white shadow-2xl border border-slate-200 overflow-hidden">
            {/* Header del Modal */}
            <div className="p-4 sm:p-5 border-b border-slate-100 flex items-center justify-between bg-slate-50">
              <div className="flex items-center gap-3">
                <div className="p-2.5 rounded-2xl bg-orange-100/80 text-[#dc661f]">
                  <Calendar size={20} />
                </div>
                <div>
                  <h3 className="text-base sm:text-lg font-black text-slate-900 tracking-tight">
                    Historial de Clases y Asistencias
                  </h3>
                  <p className="text-xs text-slate-500 font-medium">
                    {asignaturaActiva?.asignatura_nombre} · {asignaturaActiva?.carrera_nombre} · Grupo {asignaturaActiva?.grupo_nombre || "A"}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setModalHistorialAbierto(false)}
                className="p-2 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-200/60 transition-colors cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            {/* Contenido dividido: Lista de Sesiones a la izquierda + Detalle a la derecha */}
            <div className="flex-1 overflow-hidden grid grid-cols-1 md:grid-cols-12 min-h-0">
              {/* Columna Izquierda: Lista de Sesiones */}
              <div className="md:col-span-5 border-r border-slate-200 overflow-y-auto p-4 space-y-2 bg-slate-50/50">
                <span className="text-[11px] font-black uppercase tracking-wider text-slate-400 block px-1">
                  Sesiones Registradas ({sesionesHistorial.length})
                </span>
                {cargandoHistorial ? (
                  <div className="py-12 text-center text-xs text-slate-400 flex flex-col items-center gap-2">
                    <div className="h-4 w-4 animate-spin rounded-full border-2 border-orange-500 border-t-transparent" />
                    <span>Cargando sesiones...</span>
                  </div>
                ) : sesionesHistorial.length === 0 ? (
                  <div className="py-12 text-center text-xs text-slate-400">
                    No hay clases registradas aún para esta materia.
                  </div>
                ) : (
                  sesionesHistorial.map((ses) => {
                    const isSelected = sesionDetalleSeleccionada?.id === ses.id;
                    const isConf = ses.estado_sesion === "CONFIRMADA";
                    const isPend = ses.estado_sesion === "PENDIENTE_CONFIRMACION";
                    return (
                      <button
                        key={ses.id}
                        type="button"
                        onClick={() => void handleSeleccionarSesionDetalle(ses)}
                        className={`w-full text-left p-3 rounded-2xl border transition-all cursor-pointer ${
                          isSelected
                            ? "bg-white border-[#dc661f] shadow-sm ring-2 ring-orange-200/50"
                            : "bg-white border-slate-200 hover:border-slate-300 hover:bg-slate-50"
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 mb-1">
                          <span className="font-extrabold text-xs text-slate-900">
                            {ses.fecha_clase}
                          </span>
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-black ${
                              isConf
                                ? "bg-emerald-100 text-emerald-800"
                                : isPend
                                ? "bg-amber-100 text-amber-800"
                                : "bg-slate-100 text-slate-700"
                            }`}
                          >
                            {isConf ? "CONFIRMADA" : isPend ? "PENDIENTE" : ses.estado_sesion || "ABIERTA"}
                          </span>
                        </div>
                        <div className="flex items-center justify-between text-[11px] text-slate-500 font-semibold">
                          <span>
                            Docente: {ses.docente_asistio === false ? "❌ Ausente" : "✓ Presente"}
                          </span>
                          <span className="text-[#dc661f] font-bold">Ver nómina →</span>
                        </div>
                        {ses.observacion_general && (
                          <p className="mt-1 text-[11px] text-slate-400 italic truncate">
                            "{ses.observacion_general}"
                          </p>
                        )}
                      </button>
                    );
                  })
                )}
              </div>

              {/* Columna Derecha: Nómina de Estudiantes de la Sesión */}
              <div className="md:col-span-7 flex flex-col overflow-hidden bg-white">
                {sesionDetalleSeleccionada ? (
                  <>
                    <div className="p-3.5 bg-slate-100/70 border-b border-slate-200 flex items-center justify-between">
                      <div>
                        <span className="text-xs font-black text-slate-800">
                          Nómina de Clase: {sesionDetalleSeleccionada.fecha_clase}
                        </span>
                        <span className="text-[11px] text-slate-500 block">
                          Total alumnos en sesión: {alumnosSesionDetalle.length}
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <span
                          className={`px-2.5 py-1 rounded-xl text-xs font-black inline-flex items-center gap-1 ${
                            sesionDetalleSeleccionada.estado_sesion === "CONFIRMADA"
                              ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                              : "bg-amber-50 text-amber-700 border border-amber-200"
                          }`}
                        >
                          <Lock size={12} />
                          <span>
                            {sesionDetalleSeleccionada.estado_sesion === "CONFIRMADA"
                              ? "Supervisada"
                              : "Pendiente"}
                          </span>
                        </span>
                      </div>
                    </div>

                    <div className="flex-1 overflow-y-auto p-4 divide-y divide-slate-100">
                      {cargandoAlumnosDetalle ? (
                        <div className="py-12 text-center text-xs text-slate-400 flex flex-col items-center gap-2">
                          <div className="h-4 w-4 animate-spin rounded-full border-2 border-orange-500 border-t-transparent" />
                          <span>Cargando estudiantes...</span>
                        </div>
                      ) : alumnosSesionDetalle.length === 0 ? (
                        <div className="py-12 text-center text-xs text-slate-400">
                          No se encontraron registros de estudiantes para esta sesión.
                        </div>
                      ) : (
                        <table className="w-full text-left text-xs">
                          <thead>
                            <tr className="border-b border-slate-200 text-[10px] font-black uppercase tracking-wider text-slate-400">
                              <th className="py-2 px-2">#</th>
                              <th className="py-2 px-2">Estudiante</th>
                              <th className="py-2 px-2">C.I.</th>
                              <th className="py-2 px-2 text-right">Asistencia</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100">
                            {alumnosSesionDetalle.map((a, idx) => {
                              const estId = a.estado_asistencia_id;
                              return (
                                <tr key={a.inscripcion_id} className="hover:bg-slate-50 transition-colors">
                                  <td className="py-2.5 px-2 text-slate-400 font-bold">{idx + 1}</td>
                                  <td className="py-2.5 px-2 font-bold text-slate-800">
                                    {a.nombre_completo}
                                    {a.modificado_por_asistente && (
                                      <span className="block text-[9px] text-amber-600 font-extrabold">
                                        Rectificado por supervisión
                                      </span>
                                    )}
                                    {a.observacion && (
                                      <span className="block text-[10px] font-normal text-slate-500">
                                        Obs: {a.observacion}
                                      </span>
                                    )}
                                  </td>
                                  <td className="py-2.5 px-2 font-mono text-slate-500">{a.cedula_identidad || "—"}</td>
                                  <td className="py-2.5 px-2 text-right">
                                    {a.tiene_licencia || estId === 4 || a.estado_estudiante_codigo?.toUpperCase() === "LICENCIA" ? (
                                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-blue-50 text-blue-700 text-[11px] font-black border border-blue-200">
                                        <FileCheck size={11} /> Licencia
                                      </span>
                                    ) : a.estado_estudiante_codigo?.toUpperCase() === "CONGELADO" ? (
                                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-sky-50 text-sky-700 text-[11px] font-black border border-sky-200">
                                        <Lock size={11} /> Congelado
                                      </span>
                                    ) : estId === 5 || a.estado_estudiante_codigo?.toUpperCase() === "ABANDONO" ? (
                                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-rose-50 text-rose-700 text-[11px] font-black border border-rose-200">
                                        <UserX size={11} /> Abandono
                                      </span>
                                    ) : estId === 1 ? (
                                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-emerald-50 text-emerald-700 text-[11px] font-black border border-emerald-200">
                                        <Check size={11} /> Presente
                                      </span>
                                    ) : estId === 3 ? (
                                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-amber-50 text-amber-700 text-[11px] font-black border border-amber-200">
                                        <Clock size={11} /> Retraso
                                      </span>
                                    ) : (
                                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-rose-50 text-rose-700 text-[11px] font-black border border-rose-200">
                                        <X size={11} /> Falta
                                      </span>
                                    )}
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      )}
                    </div>
                  </>
                ) : (
                  <div className="flex-1 flex flex-col items-center justify-center p-8 text-slate-400 text-xs">
                    <Calendar size={32} className="text-slate-300 mb-2" />
                    <span>Selecciona una fecha de la izquierda para ver el registro.</span>
                  </div>
                )}
              </div>
            </div>

            {/* Footer del Modal */}
            <div className="p-3.5 bg-slate-50 border-t border-slate-200 flex justify-end">
              <button
                type="button"
                onClick={() => setModalHistorialAbierto(false)}
                className="px-4 py-2 rounded-xl text-xs font-bold text-slate-700 hover:bg-slate-200 transition-colors cursor-pointer"
              >
                Cerrar
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
