import { useEffect, useRef, useState, type ChangeEvent } from "react";
import { useNavigate } from "react-router-dom";
import {
  AlertTriangle,
  CheckCircle2,
  CheckSquare,
  Eye,
  FileDown,
  FileSpreadsheet,
  FileText,
  GraduationCap,
  Loader2,
  Pencil,
  RefreshCw,
  Square,
  Trash2,
  Upload,
  Users,
  X,
} from "lucide-react";

import { Toast } from "../components/Toast";
import { useToast } from "../hooks/useToast";
import { useAuth } from "../hooks/AuthProvider";
import { ModalDocumentosEstudiante } from "../components/ModalDocumentosEstudiante";
import {
  createEstudiante,
  cambiarEstadoEstudiante,
  cambiarEstadoEstudiantesLote,
  deleteEstudiante,
  deleteBecaActiva,
  descargarFormatoEstudiantes,
  downloadFichaInscripcionPdf,
  exportarEstudiantesExcel,
  importarEstudiantesExcel,
  importarEstudiantesExcelStream,
  limpiarTodosDatosEstudiantes,
  type ImportacionEstudiantesResult,
  fetchBecaActiva,
  fetchCarrerasLista,
  fetchEstadosEstudiante,
  updateEstadoEstudiante,
  fetchEstudiantes,
  fetchGeneros,
  fetchInscripcionesEstudiante,
  fetchPeriodosLista,
  fetchPlanesPago,
  fetchRegistradores,
  fetchTiposBeca,
  fetchTurnos,
  updateEstudiante,
  upsertBecaActiva,
  resolveUploadUrl,
} from "../api/client";
import { api } from "../api/client";
import { getUserRoleCode, ROLE_ADMIN, ROLE_ASISTENTE_ACADEMICO } from "../auth/roles";
import { PageHeader } from "../components/PageHeader";
import { PaginationControls } from "../components/PaginationControls";
import { useRealtimeRefresh } from "../realtime/useRealtimeRefresh";
import type { Carrera, CatalogoItem, Estudiante, Matriculacion, PageMeta, PeriodoAcademico } from "../types/api";

const defaultMeta: PageMeta = { page: 1, page_size: 10, total: 0, total_pages: 0 };

const emptyForm = {
  codigo_estudiante: "",
  cedula_identidad: "",
  emision_ci: "",
  extension_ci: "",
  nombres: "",
  apellido_paterno: "",
  apellido_materno: "",
  genero_id: "" as string | number,
  fecha_nacimiento: "",
  telefono: "",
  correo: "",
  correo_institucional: "",
  direccion: "",
  estado_estudiante_id: "" as string | number,
  registrado_por_id: "" as string | number,
  carrera_id: "" as string | number,
  observacion: "",
  activo: true,
  trabaja: false,
  lugar_trabajo: "",
  horario_trabajo: "",
  plan_pago_id: "" as string | number,
  turno_id: "" as string | number,
  periodo_ingreso_id: "" as string | number,
  tipo_inscripcion: "",
  fecha_inscripcion: "",
  gestion_ingreso: "",
  // bachillerato
  nombre_colegio: "",
  tipo_colegio: "",
  ciudad_colegio: "",
  anio_bachiller: "" as string | number,
  anio_diploma: "" as string | number,
  es_bth: false,
  // apoderado
  apoderado_nombre: "",
  apoderado_relacion: "",
  apoderado_direccion: "",
  apoderado_ci: "",
  apoderado_telefono: "",
  // referencia
  referencia_nombre_completo: "",
  referencia_parentesco: "",
  referencia_telefono: "",
};

const inputCls  = "w-full rounded-xl border border-slate-200 px-4 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-orange-400";
const selectCls = "rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-orange-400";
const labelCls  = "mb-1 block text-xs font-black uppercase tracking-[0.15em] text-slate-500";

function mensajeErrorApi(err: unknown, fallback: string): string {
  const detail = (err as { response?: { data?: { detail?: unknown } } })?.response?.data?.detail;
  if (typeof detail === "string") return detail;
  if (Array.isArray(detail)) {
    const partes = detail
      .map((item) =>
        item && typeof item === "object" && "msg" in item
          ? String((item as { msg: unknown }).msg)
          : String(item)
      )
      .filter(Boolean);
    return partes.length > 0 ? partes.join(" ") : fallback;
  }
  return fallback;
}

function descargarBlob(blob: Blob, nombre: string) {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = nombre;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

function getEstadoBadgeStyle(nombre?: string | null) {
  if (!nombre) return { background: "#f1f5f9", color: "#475569", border: "1px solid #e2e8f0" };
  const n = nombre.toUpperCase();
  // Inscripto / Inscrito -> Verde esmeralda vivo
  if (n.includes("INSCRIT") && !n.includes("PRE")) return { background: "#ecfdf5", color: "#047857", border: "1px solid #a7f3d0" };
  // Preinscripto / Preinscrito -> Púrpura / Índigo moderno
  if (n.includes("PREINSCRIT")) return { background: "#f5f3ff", color: "#6d28d9", border: "1px solid #ddd6fe" };
  // Pendiente de Matrícula -> Ámbar / Naranja vivo
  if (n.includes("PENDIENTE")) return { background: "#fff7ed", color: "#c2410c", border: "1px solid #fed7aa" };
  // Inactivo -> Gris
  if (n.includes("INACTIV")) return { background: "#f1f5f9", color: "#475569", border: "1px solid #cbd5e1" };
  // Activo -> Teal / Turquesa refinado
  if (n.includes("ACTIV")) return { background: "#f0fdfa", color: "#0f766e", border: "1px solid #99f6e4" };
  if (n.includes("INTERESAD")) return { background: "#fef3c7", color: "#b45309", border: "1px solid #fde68a" };
  if (n.includes("ABANDON") || n.includes("SUSPEND")) return { background: "#fee2e2", color: "#b91c1c", border: "1px solid #fecaca" };
  if (n.includes("GRADUAD") || n.includes("TITULAD") || n.includes("EGRESAD")) return { background: "#e0f2fe", color: "#0369a1", border: "1px solid #bae6fd" };
  if (n.includes("LICENC")) return { background: "#f3e8ff", color: "#7e22ce", border: "1px solid #e9d5ff" };
  return { background: "#f1f5f9", color: "#475569", border: "1px solid #e2e8f0" };
}

export function EstudiantesPage() {
  const [rows, setRows]       = useState<Estudiante[]>([]);
  const [meta, setMeta]       = useState<PageMeta>(defaultMeta);
  const [page, setPage]       = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError]     = useState("");

  // filtros
  const [search, setSearch]                     = useState("");
  const [searchDebounced, setSearchDebounced]   = useState("");
  const [estadoFiltro, setEstadoFiltro]         = useState<number | "">("");
  const [generoFiltro, setGeneroFiltro]         = useState<number | "">("");
  const [activoFiltro, setActivoFiltro]         = useState<"" | "true" | "false">("");

  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [estados, setEstados] = useState<{ id: number; nombre: string }[]>([]);
  const [registradores, setRegistradores] = useState<{ id: number; nombre_completo: string; rol_nombre?: string }[]>([]);
  const [generos, setGeneros] = useState<{ id: number; codigo: string; nombre: string }[]>([]);
  const [carreras, setCarreras] = useState<Carrera[]>([]);
  const [planesPago, setPlanesPago] = useState<{ id: number; codigo: string; nombre: string }[]>([]);
  const [turnos, setTurnos] = useState<CatalogoItem[]>([]);
  const [periodos, setPeriodos] = useState<PeriodoAcademico[]>([]);
  const [tiposBeca, setTiposBeca] = useState<{ id: number; codigo: string; nombre: string; porcentaje_descuento: number }[]>([]);
  const [becaActiva, setBecaActiva] = useState<{
    id: number;
    tipo_beca_id: number;
    tipo_beca_nombre: string;
    porcentaje_real: number;
    condicion?: string | null;
    documento_url?: string | null;
    documento_pendiente?: boolean;
    carrera_nombre?: string | null;
  } | null>(null);
  const [becaSeleccionada, setBecaSeleccionada] = useState<string | number>("");

  const navigate = useNavigate();
  const { user } = useAuth();

  const [modalOpen, setModalOpen]         = useState(false);
  const [editing, setEditing]             = useState<Estudiante | null>(null);
  const [form, setForm]                   = useState(emptyForm);
  const [saving, setSaving]               = useState(false);
  const [formError, setFormError]         = useState("");
  const [registroExitoso, setRegistroExitoso] = useState<Estudiante | null>(null);

  const [confirmDelete, setConfirmDelete] = useState<Estudiante | null>(null);
  const [deleting, setDeleting]           = useState(false);
  const [exportando, setExportando]       = useState(false);

  // Limpieza total de datos de estudiantes
  const [limpiarModalOpen, setLimpiarModalOpen] = useState(false);
  const [limpiarConfirmacion, setLimpiarConfirmacion] = useState("");
  const [limpiandoDatos, setLimpiandoDatos] = useState(false);
  const [limpiarError, setLimpiarError] = useState("");

  // Importación / exportación Excel
  const importInputRef = useRef<HTMLInputElement>(null);
  const [exportandoFormato, setExportandoFormato] = useState(false);
  const [exportandoExcel, setExportandoExcel] = useState(false);
  const [importModalOpen, setImportModalOpen] = useState(false);
  const [importFile, setImportFile] = useState<File | null>(null);
  const [importando, setImportando] = useState(false);
  const [importResult, setImportResult] = useState<ImportacionEstudiantesResult | null>(null);
  const [importError, setImportError] = useState("");
  const [progresoActual, setProgresoActual] = useState(0);
  const [progresoTotal, setProgresoTotal] = useState(0);
  const [progresoEstudiante, setProgresoEstudiante] = useState("");
  const [progresoCi, setProgresoCi] = useState("");
  const [progresoCreados, setProgresoCreados] = useState(0);
  const [progresoOmitidos, setProgresoOmitidos] = useState(0);

  // Drawer matrículas
  const [matriculasEst,     setMatriculasEst]     = useState<Estudiante | null>(null);
  const [matriculasData,    setMatriculasData]    = useState<Matriculacion[]>([]);
  const [matriculasLoading, setMatriculasLoading] = useState(false);

  // Modal Documentos (Cédula, Título de Bachiller, Foto de perfil)
  const [estudianteDoc, setEstudianteDoc] = useState<Estudiante | null>(null);

  // Filtro de carnets duplicados
  const [filtroDuplicados, setFiltroDuplicados] = useState(false);

  // Selección múltiple para cambio de estado en lote
  const [selectedIds, setSelectedIds] = useState<Set<number>>(new Set());
  const [estadoLoteId, setEstadoLoteId] = useState<number | "">("");
  const [aplicandoLote, setAplicandoLote] = useState(false);

  // Modal de actualización global de estados
  const [modalGlobalOpen, setModalGlobalOpen] = useState(false);
  const [globalOrigenId, setGlobalOrigenId] = useState<number | "">("");
  const [globalDestinoId, setGlobalDestinoId] = useState<number | "">("");
  const [aplicandoGlobal, setAplicandoGlobal] = useState(false);
  const [globalMensaje, setGlobalMensaje] = useState("");

  // Modal de edición de nombres de estados de estudiante
  const [modalEstadosOpen, setModalEstadosOpen] = useState(false);
  const [editandoEstadoId, setEditandoEstadoId] = useState<number | null>(null);
  const [editandoEstadoNombre, setEditandoEstadoNombre] = useState("");
  const [guardandoEstado, setGuardandoEstado] = useState(false);
  const [estadoModalError, setEstadoModalError] = useState("");

  const handleGuardarNombreEstado = async (id: number) => {
    const limpio = editandoEstadoNombre.trim();
    if (!limpio) {
      setEstadoModalError("El nombre del estado no puede estar vacío.");
      return;
    }
    setGuardandoEstado(true);
    setEstadoModalError("");
    try {
      const actualizado = await updateEstadoEstudiante(id, limpio);
      setEstados((prev) => prev.map((e) => (e.id === actualizado.id ? actualizado : e)));
      setEditandoEstadoId(null);
      setEditandoEstadoNombre("");
      showToast("Estado actualizado correctamente.", "ok");
      void load(page);
    } catch (err) {
      setEstadoModalError(mensajeErrorApi(err, "No se pudo actualizar el estado."));
    } finally {
      setGuardandoEstado(false);
    }
  };

  const { toast, showToast } = useToast();

  const toggleSelectAll = () => {
    if (selectedIds.size === rows.length) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(rows.map((r) => r.id)));
    }
  };

  const toggleSelectOne = (id: number) => {
    const next = new Set(selectedIds);
    if (next.has(id)) {
      next.delete(id);
    } else {
      next.add(id);
    }
    setSelectedIds(next);
  };

  const handleAplicarEstadoLote = async () => {
    if (!estadoLoteId || selectedIds.size === 0) return;
    setAplicandoLote(true);
    try {
      const res = await cambiarEstadoEstudiantesLote({
        estudiante_ids: Array.from(selectedIds),
        estado_estudiante_id: Number(estadoLoteId),
      });
      showToast(res.mensaje || "Estados actualizados correctamente.", "ok");
      setSelectedIds(new Set());
      setEstadoLoteId("");
      void load(page);
    } catch {
      showToast("Error al actualizar estados en lote.", "error");
    } finally {
      setAplicandoLote(false);
    }
  };

  const handleAplicarGlobal = async () => {
    if (!globalDestinoId || !globalOrigenId) return;
    setAplicandoGlobal(true);
    setGlobalMensaje("");
    try {
      const res = await cambiarEstadoEstudiantesLote({
        estado_origen_id: Number(globalOrigenId),
        estado_estudiante_id: Number(globalDestinoId),
      });
      showToast(res.mensaje || "Actualización masiva completada.", "ok");
      setModalGlobalOpen(false);
      setGlobalOrigenId("");
      setGlobalDestinoId("");
      void load(page);
    } catch {
      setGlobalMensaje("Error al ejecutar la actualización masiva.");
    } finally {
      setAplicandoGlobal(false);
    }
  };

  const handleCambiarEstadoRapido = async (estudianteId: number, nuevoEstadoId: number) => {
    try {
      await cambiarEstadoEstudiante(estudianteId, nuevoEstadoId);
      showToast("Estado actualizado correctamente.", "ok");
      void load(page);
    } catch {
      showToast("No se pudo actualizar el estado del estudiante.", "error");
    }
  };

  useEffect(() => {
    void fetchEstadosEstudiante().then(setEstados).catch(() => setEstados([]));
    void fetchRegistradores().then(setRegistradores).catch(() => setRegistradores([]));
    void fetchGeneros().then(setGeneros).catch(() => setGeneros([]));
    void fetchCarrerasLista().then(setCarreras).catch(() => setCarreras([]));
    void fetchPlanesPago().then(setPlanesPago).catch(() => setPlanesPago([]));
    void fetchTurnos().then(setTurnos).catch(() => setTurnos([]));
    void fetchPeriodosLista().then(setPeriodos).catch(() => setPeriodos([]));
    void fetchTiposBeca().then(setTiposBeca).catch(() => setTiposBeca([]));
  }, []);

  const load = async (p: number) => {
    setLoading(true);
    setError("");
    try {
      const res = await fetchEstudiantes({
        page: p,
        pageSize: 10,
        search: searchDebounced || undefined,
        estado_estudiante_id: estadoFiltro !== "" ? estadoFiltro : null,
        genero_id: generoFiltro !== "" ? generoFiltro : null,
        activo: activoFiltro !== "" ? activoFiltro === "true" : null,
        ci_duplicado: filtroDuplicados ? true : null,
      });
      setRows(res.items);
      setMeta(res.meta);
    } catch {
      setError("No se pudieron cargar los estudiantes.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { void load(1); setPage(1); }, [searchDebounced, estadoFiltro, generoFiltro, activoFiltro, filtroDuplicados]);
  useEffect(() => { if (page !== 1) void load(page); }, [page]);
  useRealtimeRefresh({ modules: ["estudiantes"], onRefresh: () => void load(page) });

  const handleSearch = (val: string) => {
    setSearch(val);
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => setSearchDebounced(val), 350);
  };

  const limpiarFiltros = () => {
    setSearch(""); setSearchDebounced("");
    setEstadoFiltro(""); setGeneroFiltro(""); setActivoFiltro("");
    setFiltroDuplicados(false);
  };

  // Estados priorizando Inscripto, Preinscripto y Activo
  const estadosOrdenados = [...estados].sort((a, b) => {
    const score = (nom: string) => {
      const n = nom.toUpperCase();
      if (n.includes("INSCRIT") && !n.includes("PRE")) return 1;
      if (n.includes("PREINSCRIT")) return 2;
      if (n.includes("ACTIV") && !n.includes("INACTIV")) return 3;
      return 4;
    };
    return score(a.nombre) - score(b.nombre);
  });

  const hayFiltros = search || estadoFiltro !== "" || generoFiltro !== "" || activoFiltro !== "" || filtroDuplicados;

  const exportarPDF = async () => {
    setExportando(true);
    try {
      const params = new URLSearchParams();
      if (searchDebounced)      params.set("search", searchDebounced);
      if (estadoFiltro !== "")  params.set("estado_estudiante_id", String(estadoFiltro));
      if (generoFiltro !== "")  params.set("genero_id", String(generoFiltro));
      if (activoFiltro !== "")  params.set("activo", activoFiltro);
      if (filtroDuplicados)     params.set("ci_duplicado", "true");
      const res = await api.get(`/reportes/estudiantes/padron?${params.toString()}`, { responseType: "blob" });
      const href = URL.createObjectURL(new Blob([res.data as BlobPart], { type: "application/pdf" }));
      const a = document.createElement("a");
      a.href = href; a.download = "padron_estudiantes.pdf"; a.click();
      URL.revokeObjectURL(href);
    } catch {
      setError("No se pudo generar el PDF.");
    } finally {
      setExportando(false);
    }
  };

  const exportarFormatoExcel = async () => {
    setExportandoFormato(true);
    try {
      const blob = await descargarFormatoEstudiantes();
      descargarBlob(blob, "Formato_Estudiantes_TECBA.xlsx");
      showToast("Formato de estudiantes descargado");
    } catch (err: unknown) {
      showToast(mensajeErrorApi(err, "No se pudo descargar el formato."), "error");
    } finally {
      setExportandoFormato(false);
    }
  };

  const exportarListaExcel = async () => {
    setExportandoExcel(true);
    try {
      const blob = await exportarEstudiantesExcel({
        search: searchDebounced || undefined,
        estado_estudiante_id: estadoFiltro !== "" ? estadoFiltro : null,
        genero_id: generoFiltro !== "" ? generoFiltro : null,
        activo: activoFiltro !== "" ? activoFiltro === "true" : null,
        ci_duplicado: filtroDuplicados ? true : null,
      });
      const fecha = new Date().toISOString().slice(0, 10);
      descargarBlob(blob, `Estudiantes_TECBA_${fecha}.xlsx`);
      showToast("Listado de estudiantes exportado");
    } catch (err: unknown) {
      showToast(mensajeErrorApi(err, "No se pudo exportar el listado."), "error");
    } finally {
      setExportandoExcel(false);
    }
  };

  const abrirImportacionExcel = () => {
    if (!importInputRef.current) return;
    importInputRef.current.value = "";
    importInputRef.current.click();
  };

  const limpiarTodosLosDatos = async () => {
    if (limpiarConfirmacion.trim().toUpperCase() !== "ELIMINAR") {
      setLimpiarError("Escribí ELIMINAR para confirmar.");
      return;
    }
    setLimpiandoDatos(true);
    setLimpiarError("");
    try {
      const resultado = await limpiarTodosDatosEstudiantes();
      setLimpiarModalOpen(false);
      setLimpiarConfirmacion("");
      setPage(1);
      await load(1);
      showToast(resultado.mensaje || "Datos de estudiantes eliminados");
    } catch (err: unknown) {
      setLimpiarError(mensajeErrorApi(err, "No se pudieron eliminar los datos."));
    } finally {
      setLimpiandoDatos(false);
    }
  };

  const handleImportFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0] ?? null;
    event.target.value = "";
    if (!file) return;
    setImportFile(file);
    setImportResult(null);
    setImportError("");
    setImportModalOpen(true);
  };

  const importarExcel = async () => {
    if (!importFile) return;
    setImportando(true);
    setImportError("");
    setImportResult(null);
    setProgresoActual(0);
    setProgresoTotal(0);
    setProgresoEstudiante("");
    setProgresoCi("");
    setProgresoCreados(0);
    setProgresoOmitidos(0);

    try {
      const result = await importarEstudiantesExcelStream(importFile, (prog) => {
        if (prog.tipo === "inicio" && prog.total !== undefined) {
          setProgresoTotal(prog.total);
        } else if (prog.tipo === "progreso") {
          if (prog.actual !== undefined) setProgresoActual(prog.actual);
          if (prog.total !== undefined) setProgresoTotal(prog.total);
          if (prog.estudiante) setProgresoEstudiante(prog.estudiante);
          if (prog.ci) setProgresoCi(prog.ci);
          if (prog.creados !== undefined) setProgresoCreados(prog.creados);
          if (prog.omitidos !== undefined) setProgresoOmitidos(prog.omitidos);
        }
      });
      setImportResult(result);
      void load(1);
      setPage(1);
      if (result.creados > 0) {
        showToast(`${result.creados} estudiante${result.creados !== 1 ? "s" : ""} importado${result.creados !== 1 ? "s" : ""}`);
      } else {
        showToast("No se importó ningún estudiante. Revisá los errores.", "error");
      }
    } catch (err: unknown) {
      setImportError(mensajeErrorApi(err, "No se pudo importar el archivo."));
    } finally {
      setImportando(false);
    }
  };

  const cerrarImportacionExcel = () => {
    setImportModalOpen(false);
    setImportFile(null);
    setImportResult(null);
    setImportError("");
    setProgresoActual(0);
    setProgresoTotal(0);
    setProgresoEstudiante("");
    setProgresoCi("");
    setProgresoCreados(0);
    setProgresoOmitidos(0);
  };

  const abrirMatriculas = async (est: Estudiante) => {
    setMatriculasEst(est);
    setMatriculasLoading(true);
    setMatriculasData([]);
    try {
      const items = await fetchInscripcionesEstudiante(est.id);
      setMatriculasData(items);
    } finally { setMatriculasLoading(false); }
  };

  const openCreate = () => {
    setEditing(null);
    const inscriptoId = estados.find((e) => e.nombre.toUpperCase().includes("INSCRIT") && !e.nombre.toUpperCase().includes("PRE"))?.id
      ?? estados[0]?.id
      ?? "";
    setForm({
      ...emptyForm,
      estado_estudiante_id: inscriptoId,
      registrado_por_id: user?.id || "",
    });
    setFormError("");
    setModalOpen(true);
  };

  const openEdit = (item: Estudiante) => {
    setEditing(item);
    setForm({
      ...emptyForm,
      codigo_estudiante:   item.codigo_estudiante ?? "",
      cedula_identidad:    item.cedula_identidad ?? "",
      emision_ci:          item.emision_ci ?? "",
      extension_ci:        item.extension_ci ?? "",
      nombres:             item.nombres,
      apellido_paterno:    item.apellido_paterno ?? "",
      apellido_materno:    item.apellido_materno ?? "",
      genero_id:           item.genero_id ?? "",
      fecha_nacimiento:    item.fecha_nacimiento ?? "",
      telefono:            item.telefono ?? "",
      correo:              item.correo ?? "",
      correo_institucional: item.correo_institucional ?? "",
      direccion:           item.direccion ?? "",
      estado_estudiante_id: item.estado_estudiante_id,
      registrado_por_id:   item.registrado_por_id ?? "",
      observacion:         item.observacion ?? "",
      activo:              item.activo,
      trabaja:             item.trabaja ?? false,
      lugar_trabajo:       item.lugar_trabajo ?? "",
      horario_trabajo:     item.horario_trabajo ?? "",
      carrera_id:          item.carrera_id != null ? String(item.carrera_id) : "",
      plan_pago_id:        item.plan_pago_id ?? "",
      turno_id:            item.turno_id ?? "",
      periodo_ingreso_id:  item.periodo_ingreso_id ?? "",
      tipo_inscripcion:    item.tipo_inscripcion ?? "",
      fecha_inscripcion:   item.fecha_inscripcion ?? "",
      gestion_ingreso:     item.gestion_ingreso ?? "",
      nombre_colegio:      item.nombre_colegio ?? "",
      tipo_colegio:        item.tipo_colegio ?? "",
      ciudad_colegio:      item.ciudad_colegio ?? "",
      anio_bachiller:      item.anio_bachiller ?? "",
      anio_diploma:        item.anio_diploma ?? "",
      es_bth:              item.es_bth ?? false,
      apoderado_nombre:    item.apoderado_nombre ?? "",
      apoderado_relacion:  item.apoderado_relacion ?? "",
      apoderado_direccion: item.apoderado_direccion ?? "",
      apoderado_ci:        item.apoderado_ci ?? "",
      apoderado_telefono:  item.apoderado_telefono ?? "",
      referencia_nombre_completo: item.referencia_nombre_completo ?? "",
      referencia_parentesco:      item.referencia_parentesco ?? "",
      referencia_telefono:        item.referencia_telefono ?? "",
    });
    setBecaActiva(null);
    setBecaSeleccionada("");
    void fetchBecaActiva(item.id).then(b => {
      setBecaActiva(b);
      setBecaSeleccionada(b ? b.tipo_beca_id : "");
    });
    setFormError("");
    setModalOpen(true);
  };

  const closeModal = () => { setModalOpen(false); setEditing(null); setForm(emptyForm); setFormError(""); setRegistroExitoso(null); setBecaActiva(null); setBecaSeleccionada(""); };

  const handleSave = async () => {
    if (!form.nombres.trim())          { setFormError("El nombre es obligatorio."); return; }
    if (!form.estado_estudiante_id)    { setFormError("El estado es obligatorio."); return; }
    if (!form.carrera_id)              { setFormError("La carrera es obligatoria."); return; }
    setSaving(true); setFormError("");
    try {
      const base = {
        codigo_estudiante:    form.codigo_estudiante.trim().toUpperCase() || null,
        cedula_identidad:     form.cedula_identidad.trim() || null,
        emision_ci:           form.emision_ci.trim() || null,
        extension_ci:         form.extension_ci.trim() || null,
        nombres:              form.nombres.trim(),
        apellido_paterno:     form.apellido_paterno.trim() || null,
        apellido_materno:     form.apellido_materno.trim() || null,
        genero_id:            form.genero_id !== "" ? Number(form.genero_id) : null,
        fecha_nacimiento:     form.fecha_nacimiento || null,
        telefono:             form.telefono.trim() || null,
        correo:               form.correo.trim() || null,
        correo_institucional: form.correo_institucional.trim() || null,
        direccion:            form.direccion.trim() || null,
        estado_estudiante_id: Number(form.estado_estudiante_id),
        registrado_por_id:    form.registrado_por_id !== "" ? Number(form.registrado_por_id) : null,
        carrera_id:           Number(form.carrera_id),
        observacion:          form.observacion.trim() || null,
        activo:               form.activo,
        trabaja:              form.trabaja,
        lugar_trabajo:        form.trabaja ? (form.lugar_trabajo.trim() || null) : null,
        horario_trabajo:      form.trabaja ? (form.horario_trabajo.trim() || null) : null,
        plan_pago_id:         form.plan_pago_id !== "" ? Number(form.plan_pago_id) : null,
        turno_id:             form.turno_id !== "" ? Number(form.turno_id) : null,
        periodo_ingreso_id:   form.periodo_ingreso_id !== "" ? Number(form.periodo_ingreso_id) : null,
        tipo_inscripcion:     form.tipo_inscripcion || null,
        fecha_inscripcion:    form.fecha_inscripcion || null,
        gestion_ingreso:      form.gestion_ingreso || null,
        nombre_colegio:       form.nombre_colegio.trim() || null,
        tipo_colegio:         form.tipo_colegio || null,
        ciudad_colegio:       form.ciudad_colegio.trim() || null,
        anio_bachiller:       form.anio_bachiller !== "" ? Number(form.anio_bachiller) : null,
        anio_diploma:         form.anio_diploma !== "" ? Number(form.anio_diploma) : null,
        es_bth:               form.es_bth,
        apoderado_nombre:     form.apoderado_nombre.trim() || null,
        apoderado_relacion:   form.apoderado_relacion.trim() || null,
        apoderado_direccion:  form.apoderado_direccion.trim() || null,
        apoderado_ci:         form.apoderado_ci.trim() || null,
        apoderado_telefono:   form.apoderado_telefono.trim() || null,
        referencia_nombre_completo: form.referencia_nombre_completo.trim() || null,
        referencia_parentesco:      form.referencia_parentesco.trim() || null,
        referencia_telefono:        form.referencia_telefono.trim() || null,
      };
      if (editing) {
        await updateEstudiante(editing.id, base);
        // guardar beca en el mismo paso
        const becaOriginalId = becaActiva?.tipo_beca_id ?? null;
        const becaNuevaId    = becaSeleccionada !== "" ? Number(becaSeleccionada) : null;
        if (becaNuevaId !== becaOriginalId) {
          if (becaNuevaId) await upsertBecaActiva(editing.id, becaNuevaId);
          else             await deleteBecaActiva(editing.id);
        }
        void load(page); closeModal(); showToast("Estudiante actualizado");
      } else {
        const creado = await createEstudiante(base);
        setPage(1); void load(1);
        setRegistroExitoso(creado);
      }
    } catch (err: unknown) {
      setFormError(mensajeErrorApi(err, "Error al guardar. Intentá de nuevo."));
    } finally { setSaving(false); }
  };

  const handleDelete = async () => {
    if (!confirmDelete) return;
    setDeleting(true);
    try {
      await deleteEstudiante(confirmDelete.id);
      setConfirmDelete(null); void load(page); showToast("Estudiante eliminado");
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { detail?: string } } })?.response?.data?.detail;
      setError(msg ?? "No se pudo eliminar el estudiante.");
      setConfirmDelete(null);
    } finally { setDeleting(false); }
  };

  return (
    <section>
      <PageHeader
        eyebrow="Estudiantes"
        title="Padrón académico"
        description="Administrá los estudiantes registrados. Filtrá por nombre, CI, estado o género."
        action={
          <div className="flex flex-wrap items-center gap-2">
            {getUserRoleCode(user) === ROLE_ADMIN && (
              <button
                type="button"
                className="inline-flex items-center gap-1.5 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-bold text-red-700 hover:bg-red-100"
                onClick={() => {
                  setLimpiarConfirmacion("");
                  setLimpiarError("");
                  setLimpiarModalOpen(true);
                }}
              >
                <Trash2 size={14} />
                Limpiar datos
              </button>
            )}
            <button
              type="button"
              id="btn-gestionar-estados-estudiantes"
              className="app-btn app-btn-secondary"
              onClick={() => {
                setEditandoEstadoId(null);
                setEditandoEstadoNombre("");
                setEstadoModalError("");
                setModalEstadosOpen(true);
              }}
            >
              <Pencil size={14} />
              Estados
            </button>
            <button
              type="button"
              id="btn-exportar-formato-estudiantes"
              className="app-btn app-btn-secondary"
              onClick={() => void exportarFormatoExcel()}
              disabled={exportandoFormato}
            >
              <FileDown size={14} />
              {exportandoFormato ? "Generando..." : "Exportar formato"}
            </button>
            <button
              type="button"
              id="btn-importar-formato-estudiantes"
              className="app-btn app-btn-secondary"
              onClick={abrirImportacionExcel}
            >
              <Upload size={14} />
              Importar formato
            </button>
            <button
              type="button"
              id="btn-exportar-estudiantes-excel"
              className="app-btn app-btn-primary"
              onClick={() => void exportarListaExcel()}
              disabled={exportandoExcel}
            >
              <FileSpreadsheet size={14} />
              {exportandoExcel ? "Exportando..." : "Exportar estudiantes"}
            </button>
            <input
              ref={importInputRef}
              type="file"
              accept=".xlsx,.xlsm"
              className="hidden"
              onChange={handleImportFileChange}
            />
          </div>
        }
      />

      <div className="panel p-6">

        {/* ── Barra de filtros ── */}
        <div className="mb-5 flex flex-wrap items-center gap-2">
          <input
            type="text"
            className={`${selectCls} w-64`}
            placeholder="Buscar por nombre o CI..."
            value={search}
            onChange={(e) => handleSearch(e.target.value)}
          />

          <select
            className={selectCls}
            value={estadoFiltro}
            onChange={(e) => setEstadoFiltro(e.target.value !== "" ? Number(e.target.value) : "")}
          >
            <option value="">Todos los estados</option>
            {estadosOrdenados.map((e) => <option key={e.id} value={e.id}>{e.nombre}</option>)}
          </select>

          <select
            className={selectCls}
            value={generoFiltro}
            onChange={(e) => setGeneroFiltro(e.target.value !== "" ? Number(e.target.value) : "")}
          >
            <option value="">Todos los géneros</option>
            {generos.map((g) => <option key={g.id} value={g.id}>{g.nombre}</option>)}
          </select>

          <select
            className={selectCls}
            value={activoFiltro}
            onChange={(e) => setActivoFiltro(e.target.value as "" | "true" | "false")}
          >
            <option value="">Activos e inactivos</option>
            <option value="true">Solo activos</option>
            <option value="false">Solo inactivos</option>
          </select>

          <button
            type="button"
            onClick={() => setFiltroDuplicados(!filtroDuplicados)}
            className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold transition-all shadow-sm ${
              filtroDuplicados
                ? "bg-red-600 text-white ring-2 ring-red-400"
                : "bg-red-50 text-red-700 border border-red-200 hover:bg-red-100/80"
            }`}
            title="Ver solo estudiantes que tienen número de carnet repetido con otro registro"
          >
            <AlertTriangle size={13} className={filtroDuplicados ? "text-white" : "text-red-600"} />
            Carnets repetidos
          </button>

          {hayFiltros && (
            <button onClick={limpiarFiltros}
              className="text-xs font-semibold text-slate-400 hover:text-slate-600">
              Limpiar filtros
            </button>
          )}

          <div className="ml-auto flex items-center gap-2">
            <button
              onClick={() => {
                setModalGlobalOpen(true);
                setGlobalMensaje("");
              }}
              className="flex items-center gap-2 rounded-xl border border-orange-200 bg-orange-50/70 px-3 py-2 text-sm font-semibold text-orange-700 hover:bg-orange-100 transition shadow-sm"
              title="Actualización masiva de estados para toda la base de datos"
            >
              <RefreshCw size={14} className="text-orange-600" />
              Cambio Masivo de Estados
            </button>
            <button
              onClick={() => void exportarPDF()}
              disabled={exportando}
              className="flex items-center gap-2 rounded-xl border border-slate-200 px-3 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-50 disabled:opacity-50"
            >
              <FileText size={14} />
              {exportando ? "Generando..." : "Exportar PDF"}
            </button>
            <button
              onClick={openCreate}
              className="rounded-xl px-4 py-2 text-sm font-semibold text-white"
              style={{ background: "#dc661f" }}
            >
              + Nuevo estudiante
            </button>
          </div>
        </div>

        {selectedIds.size > 0 && (
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-orange-200 bg-orange-50/90 p-3.5 shadow-sm animate-in fade-in slide-in-from-top-1">
            <div className="flex items-center gap-2.5">
              <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#dc661f] text-xs font-black text-white shadow-sm">
                {selectedIds.size}
              </span>
              <span className="text-sm font-bold text-slate-800">
                {selectedIds.size} estudiante{selectedIds.size !== 1 ? "s" : ""} seleccionado{selectedIds.size !== 1 ? "s" : ""}
              </span>
              <button
                type="button"
                onClick={() => setSelectedIds(new Set())}
                className="text-xs font-semibold text-slate-500 hover:text-slate-800 underline ml-2 cursor-pointer"
              >
                Deseleccionar todos
              </button>
            </div>
            <div className="flex items-center gap-2.5">
              <span className="text-xs font-bold text-slate-700">Cambiar estado a:</span>
              <select
                value={estadoLoteId}
                onChange={(e) => setEstadoLoteId(Number(e.target.value))}
                className="rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 shadow-sm focus:border-[#dc661f] focus:outline-none"
              >
                <option value="">Selecciona un estado...</option>
                {estadosOrdenados.map((est) => (
                  <option key={est.id} value={est.id}>
                    {est.nombre}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => void handleAplicarEstadoLote()}
                disabled={!estadoLoteId || aplicandoLote}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#dc661f] px-4 py-1.5 text-xs font-bold text-white hover:bg-[#c2570f] disabled:opacity-50 transition shadow-sm cursor-pointer"
              >
                {aplicandoLote ? (
                  <>
                    <Loader2 size={13} className="animate-spin" />
                    Aplicando...
                  </>
                ) : (
                  <>
                    <CheckSquare size={13} />
                    Aplicar a seleccionados
                  </>
                )}
              </button>
            </div>
          </div>
        )}

        {!loading && (
          <p className="mb-3 text-xs text-slate-400">
            {meta.total === 0 ? "Sin resultados" : `${meta.total} estudiante${meta.total !== 1 ? "s" : ""}`}
          </p>
        )}

        {error ? (
          <div className="mb-4 rounded-2xl bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>
        ) : null}

        {loading ? (
          <div className="py-12 text-center text-sm text-slate-400">Cargando...</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full text-left text-sm">
              <thead className="text-xs uppercase tracking-[0.18em] text-slate-500">
                <tr>
                  <th className="pb-3 w-10">
                    <input
                      type="checkbox"
                      checked={rows.length > 0 && selectedIds.size === rows.length}
                      onChange={toggleSelectAll}
                      className="h-4 w-4 rounded border-slate-300 text-[#dc661f] focus:ring-[#dc661f] cursor-pointer"
                      title="Seleccionar todos en esta página"
                    />
                  </th>
                  <th className="pb-3">Código</th>
                  <th className="pb-3">CI</th>
                  <th className="pb-3">Nombre completo</th>
                  <th className="pb-3">Estado</th>
                  <th className="pb-3">Correo Institucional</th>
                  <th className="pb-3">Registrado por</th>
                  <th className="pb-3">Teléfono</th>
                  <th className="pb-3">Activo</th>
                  <th className="pb-3 text-right">Acciones</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((item) => (
                  <tr
                    key={item.id}
                    className={`border-t transition-colors ${
                      selectedIds.has(item.id)
                        ? "bg-orange-50/40 border-slate-200"
                        : item.ci_duplicado
                        ? "bg-red-50/70 hover:bg-red-100/50 border-l-4 border-l-red-500 border-t-red-100"
                        : "border-slate-100 hover:bg-slate-50/50"
                    }`}
                  >
                    <td className="py-3 w-10">
                      <input
                        type="checkbox"
                        checked={selectedIds.has(item.id)}
                        onChange={() => toggleSelectOne(item.id)}
                        className="h-4 w-4 rounded border-slate-300 text-[#dc661f] focus:ring-[#dc661f] cursor-pointer"
                      />
                    </td>
                    <td className="py-3 whitespace-nowrap font-mono text-xs font-bold" style={{ color: "#dc661f" }}>
                      {item.codigo_estudiante ?? "—"}
                    </td>
                    <td className="py-3 whitespace-nowrap text-sm font-semibold">
                      {item.ci_duplicado ? (
                        <span
                          className="inline-flex items-center gap-1.5 rounded-lg bg-red-100 text-red-800 px-2 py-0.5 text-xs font-bold border border-red-300 shadow-sm"
                          title="¡Número de carnet duplicado! Hacé clic en editar para colocar su carnet real"
                        >
                          <AlertTriangle size={12} className="text-red-600 shrink-0" />
                          {item.cedula_identidad ?? "—"}
                          <span className="text-[9px] uppercase tracking-wide bg-red-600 text-white px-1.5 py-0.5 rounded font-black">
                            Repetido
                          </span>
                        </span>
                      ) : (
                        <span style={{ color: "#0369a1" }}>{item.cedula_identidad ?? "—"}</span>
                      )}
                    </td>
                    <td className="py-3 min-w-[220px]">
                      <div className="flex items-center gap-2.5">
                        {item.foto_perfil_url ? (
                          <img
                            src={resolveUploadUrl(item.foto_perfil_url) ?? undefined}
                            alt={item.nombres}
                            className="h-8 w-8 rounded-full object-cover border border-orange-200 shrink-0"
                            onError={(e) => { e.currentTarget.style.display = "none"; }}
                          />
                        ) : (
                          <div className="h-8 w-8 rounded-full bg-orange-100 text-orange-700 flex items-center justify-center text-xs font-bold shrink-0 border border-orange-200">
                            {item.nombres.charAt(0)}{item.apellido_paterno ? item.apellido_paterno.charAt(0) : ""}
                          </div>
                        )}
                        <span className="font-semibold text-slate-900">{item.nombre_completo}</span>
                      </div>
                    </td>
                    <td className="py-3">
                      <div className="relative inline-block">
                        <select
                          value={item.estado_estudiante_id || ""}
                          onChange={(e) => void handleCambiarEstadoRapido(item.id, Number(e.target.value))}
                          className="cursor-pointer rounded-full px-2.5 py-1 text-xs font-bold border-0 shadow-sm focus:outline-none focus:ring-2 focus:ring-[#dc661f] transition appearance-none pr-6"
                          style={getEstadoBadgeStyle(item.estado_estudiante_nombre)}
                          title="Haz clic para cambiar el estado de este estudiante rápidamente"
                        >
                          {!item.estado_estudiante_id && (
                            <option value="" disabled className="bg-white text-slate-800">
                              Sin estado
                            </option>
                          )}
                          {estadosOrdenados.map((est) => (
                            <option key={est.id} value={est.id} className="bg-white text-slate-800 font-medium">
                              {est.nombre}
                            </option>
                          ))}
                        </select>
                        <span className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 text-[10px] opacity-70">
                          ▼
                        </span>
                      </div>
                    </td>
                    <td className="py-3 text-xs text-slate-700">
                      {item.correo_institucional ? (
                        <span className="inline-flex items-center gap-1 font-mono text-slate-800 bg-slate-100 px-2 py-0.5 rounded border border-slate-200">
                          {item.correo_institucional}
                        </span>
                      ) : (
                        <span className="text-slate-400 italic">Sin correo inst.</span>
                      )}
                    </td>
                    <td className="py-3 text-xs font-medium text-slate-700">
                      <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-orange-50 text-orange-800 border border-orange-200 font-semibold">
                        {item.registrado_por_nombre || "Marketing"}
                      </span>
                    </td>
                    <td className="py-3 text-slate-600">{item.telefono ?? "—"}</td>
                    <td className="py-3">
                      <span className="text-xs font-semibold"
                        style={{ color: item.activo ? "#15803d" : "#94a3b8" }}>
                        {item.activo ? "Sí" : "No"}
                      </span>
                    </td>
                    <td className="py-3">
                      <div className="flex justify-end gap-1">
                        <button
                          onClick={() => void downloadFichaInscripcionPdf(item.id, item.codigo_estudiante)}
                          title="Ficha de registro PDF"
                          aria-label="Ficha de registro PDF"
                          className="grid h-7 w-7 place-items-center rounded-md border border-amber-200 bg-amber-50 text-amber-700 hover:bg-amber-100">
                          <FileText size={13} />
                        </button>
                        <button
                          onClick={() => setEstudianteDoc(item)}
                          title="Ver documentos"
                          aria-label="Ver documentos"
                          className="grid h-7 w-7 place-items-center rounded-md border border-sky-200 bg-sky-50 text-sky-700 hover:bg-sky-100">
                          <Eye size={13} />
                        </button>
                        <button
                          onClick={() => void abrirMatriculas(item)}
                          title="Ver matrículas"
                          aria-label="Ver matrículas"
                          className="grid h-7 w-7 place-items-center rounded-md border border-slate-200 bg-white text-slate-600 hover:bg-slate-100">
                          <GraduationCap size={13} />
                        </button>
                        <button
                          onClick={() => openEdit(item)}
                          title="Editar estudiante"
                          aria-label="Editar estudiante"
                          className="grid h-7 w-7 place-items-center rounded-md border border-slate-200 bg-white text-slate-600 hover:bg-slate-100">
                          <Pencil size={13} />
                        </button>
                        <button
                          onClick={() => setConfirmDelete(item)}
                          title="Eliminar estudiante"
                          aria-label="Eliminar estudiante"
                          className="grid h-7 w-7 place-items-center rounded-md border border-red-200 bg-white text-red-600 hover:bg-red-50">
                          <Trash2 size={13} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {!loading && rows.length === 0 && !error ? (
          <div className="rounded-2xl bg-slate-50 px-4 py-8 text-center text-sm text-slate-500">
            No se encontraron estudiantes para los filtros activos.
          </div>
        ) : null}

        <PaginationControls
          page={page}
          totalPages={meta.total_pages}
          total={meta.total}
          onPrev={() => setPage((c) => Math.max(c - 1, 1))}
          onNext={() => setPage((c) => (c < meta.total_pages ? c + 1 : c))}
        />
      </div>

      {/* Modal crear/editar */}
      {modalOpen ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">
          <div className="flex w-full max-w-5xl flex-col rounded-3xl bg-white shadow-2xl"
               style={{ maxHeight: "92dvh" }}>

            {/* Encabezado fijo */}
            <div className="shrink-0 flex items-center justify-between border-b border-slate-100 px-7 py-5">
              <div>
                <h2 className="text-lg font-bold text-slate-900">
                  {registroExitoso ? "Estudiante registrado" : editing ? "Editar estudiante" : "Nuevo estudiante"}
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  {editing ? "Actualiza los datos personales, académicos y de bachillerato" : "Completa la ficha de datos generales del estudiante"}
                </p>
              </div>
              <button
                onClick={closeModal}
                className="rounded-xl p-2 text-slate-400 hover:bg-slate-100 transition-colors"
              >
                ✕
              </button>
            </div>

            {/* Pantalla de éxito tras crear */}
            {registroExitoso ? (
              <div className="grow flex flex-col items-center justify-center px-6 py-8 text-center">
                <div className="mb-3 flex h-14 w-14 items-center justify-center rounded-full bg-green-100 text-3xl text-green-600 shadow-sm">
                  ✓
                </div>
                <h3 className="text-xl font-black text-slate-900 mb-1">
                  Estudiante registrado correctamente
                </h3>
                <p className="text-xs text-slate-500 mb-4 max-w-sm">
                  Los datos del estudiante fueron guardados exitosamente en el sistema institucional.
                </p>

                <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-slate-50/80 p-4 mb-6 text-left space-y-2 text-xs">
                  <div className="flex justify-between items-baseline">
                    <span className="font-bold uppercase tracking-wider text-slate-500">Estudiante:</span>
                    <span className="font-bold text-slate-900 text-sm">{registroExitoso.nombre_completo}</span>
                  </div>
                  {registroExitoso.codigo_estudiante && (
                    <div className="flex justify-between items-baseline">
                      <span className="font-bold uppercase tracking-wider text-slate-500">Código:</span>
                      <span className="font-mono font-bold text-orange-600">{registroExitoso.codigo_estudiante}</span>
                    </div>
                  )}
                  {registroExitoso.cedula_identidad && (
                    <div className="flex justify-between items-baseline">
                      <span className="font-bold uppercase tracking-wider text-slate-500">C.I.:</span>
                      <span className="font-bold text-slate-800">{registroExitoso.cedula_identidad}</span>
                    </div>
                  )}
                  <div className="flex justify-between items-baseline">
                    <span className="font-bold uppercase tracking-wider text-slate-500">Carrera:</span>
                    <span className="font-bold text-slate-800">{registroExitoso.carrera_nombre ?? "—"}</span>
                  </div>
                  <div className="flex justify-between items-baseline border-t border-slate-200 pt-2">
                    <span className="font-bold uppercase tracking-wider text-slate-500">Registrado por:</span>
                    <span className="font-bold text-green-700">
                      {registroExitoso.registrado_por_nombre || user?.nombre_completo || "Administrador"}
                    </span>
                  </div>
                </div>

                <div className="flex flex-col gap-2.5 w-full max-w-xs">
                  <button
                    onClick={() => void downloadFichaInscripcionPdf(registroExitoso.id, registroExitoso.codigo_estudiante)}
                    className="flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-bold text-white bg-slate-900 hover:bg-slate-800 shadow-md transition-colors"
                  >
                    <FileText size={15} /> Descargar Ficha en PDF
                  </button>
                  <button
                    onClick={() => {
                      closeModal();
                      const role = getUserRoleCode(user);
                      navigate(role === ROLE_ASISTENTE_ACADEMICO ? "/secretaria/matriculaciones" : "/admin/matriculaciones");
                    }}
                    className="rounded-xl px-4 py-2.5 text-sm font-semibold text-white transition-opacity hover:opacity-90"
                    style={{ background: "#dc661f" }}>
                    Ir a Matriculaciones →
                  </button>
                  <button
                    onClick={() => { setRegistroExitoso(null); setForm(emptyForm); setFormError(""); }}
                    className="rounded-xl px-4 py-2.5 text-sm font-semibold text-slate-600 hover:bg-slate-100">
                    Registrar otro estudiante
                  </button>
                  <button onClick={closeModal}
                    className="rounded-xl px-4 py-2 text-sm font-semibold text-slate-400 hover:bg-slate-50">
                    Cerrar
                  </button>
                </div>
              </div>
            ) : (
              <>
                {/* Cuerpo scrolleable horizontal/2 columnas */}
                <div className="grow overflow-y-auto px-7 py-5">
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">

                    {/* COLUMNA IZQUIERDA: Datos Personales & Carrera */}
                    <div className="space-y-4">
                      <div className="border-b border-slate-100 pb-2">
                        <span className="text-xs font-black uppercase tracking-wider text-orange-600">
                          1. Datos Personales & Carrera
                        </span>
                      </div>

                      <div className="rounded-xl border border-orange-200 bg-orange-50/60 p-3">
                        <label className={labelCls}>Código de estudiante</label>
                        <input
                          className={`${inputCls} font-mono font-bold tracking-wide`}
                          value={form.codigo_estudiante}
                          placeholder="Ej: DGR-26002"
                          onChange={(e) => setForm((f) => ({ ...f, codigo_estudiante: e.target.value.toUpperCase() }))}
                        />
                        <p className="mt-1 text-[10px] leading-relaxed text-slate-500">
                          El administrador puede asignar o corregir este código. Si queda vacío, se generará al registrar la matrícula.
                        </p>
                      </div>

                      <div>
                        <label className={labelCls}>Nombres <span className="text-red-500">*</span></label>
                        <input className={inputCls} value={form.nombres}
                          placeholder="Ej: Juan Carlos"
                          onChange={(e) => setForm((f) => ({ ...f, nombres: e.target.value }))} />
                      </div>

                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <label className={labelCls}>Apellido paterno</label>
                          <input className={inputCls} value={form.apellido_paterno}
                            placeholder="Ej: Perez"
                            onChange={(e) => setForm((f) => ({ ...f, apellido_paterno: e.target.value }))} />
                        </div>
                        <div>
                          <label className={labelCls}>Apellido materno</label>
                          <input className={inputCls} value={form.apellido_materno}
                            placeholder="Ej: Lopez"
                            onChange={(e) => setForm((f) => ({ ...f, apellido_materno: e.target.value }))} />
                        </div>
                      </div>

                      <div className="grid grid-cols-3 gap-2">
                        <div>
                          <label className={labelCls}>Cédula</label>
                          <input className={inputCls} value={form.cedula_identidad}
                            placeholder="Ej: 8392019"
                            onChange={(e) => setForm((f) => ({ ...f, cedula_identidad: e.target.value }))} />
                        </div>
                        <div>
                          <label className={labelCls}>Emisión</label>
                          <input className={inputCls} value={form.emision_ci}
                            placeholder="Ej: LP"
                            onChange={(e) => setForm((f) => ({ ...f, emision_ci: e.target.value }))} />
                        </div>
                        <div>
                          <label className={labelCls}>Extensión</label>
                          <input className={inputCls} value={form.extension_ci}
                            placeholder="Ej: 1A"
                            onChange={(e) => setForm((f) => ({ ...f, extension_ci: e.target.value }))} />
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <label className={labelCls}>Género</label>
                          <select className={inputCls} value={form.genero_id}
                            onChange={(e) => setForm((f) => ({ ...f, genero_id: e.target.value }))}>
                            <option value="">Sin especificar</option>
                            {generos.map((g) => <option key={g.id} value={g.id}>{g.nombre}</option>)}
                          </select>
                        </div>
                        <div>
                          <label className={labelCls}>Fecha de nacimiento</label>
                          <input type="date" className={inputCls} value={form.fecha_nacimiento}
                            onChange={(e) => setForm((f) => ({ ...f, fecha_nacimiento: e.target.value }))} />
                        </div>
                      </div>

                      <div>
                        <label className={labelCls}>Carrera <span className="text-red-500">*</span></label>
                        <select className={inputCls} value={form.carrera_id}
                          onChange={(e) => setForm((f) => ({ ...f, carrera_id: e.target.value }))}>
                          <option value="">Seleccionar carrera</option>
                          {carreras.map((c) => <option key={c.id} value={c.id}>{c.nombre}</option>)}
                        </select>
                      </div>

                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <label className={labelCls}>Estado del Estudiante <span className="text-red-500">*</span></label>
                          <select className={inputCls} value={form.estado_estudiante_id}
                            onChange={(e) => setForm((f) => ({ ...f, estado_estudiante_id: e.target.value }))}>
                            <option value="">Seleccionar estado</option>
                            {estadosOrdenados.map((e) => <option key={e.id} value={e.id}>{e.nombre}</option>)}
                          </select>
                        </div>
                        <div>
                          <label className={labelCls}>Condición</label>
                          <div className="flex items-center gap-2 pt-2.5">
                            <input
                              id="activo-check"
                              type="checkbox"
                              checked={form.activo}
                              onChange={(e) => setForm((f) => ({ ...f, activo: e.target.checked }))}
                              className="h-4 w-4 cursor-pointer rounded accent-orange-500"
                            />
                            <label htmlFor="activo-check" className="cursor-pointer text-xs font-bold text-slate-700">
                              Estudiante Activo
                            </label>
                          </div>
                        </div>
                      </div>

                      <div>
                        <label className={labelCls}>Registrado por (Marketing / Asesor)</label>
                        <select className={inputCls} value={form.registrado_por_id}
                          onChange={(e) => setForm((f) => ({ ...f, registrado_por_id: e.target.value }))}>
                          <option value="">Seleccionar asesor / usuario registrador</option>
                          {registradores.map((r) => (
                            <option key={r.id} value={r.id}>
                              {r.nombre_completo} {r.rol_nombre ? `(${r.rol_nombre})` : ""}
                            </option>
                          ))}
                        </select>
                        <p className="mt-1 text-[10px] text-slate-500">
                          Personal de marketing o secretaría que captó y registró a este estudiante.
                        </p>
                      </div>

                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <label className={labelCls}>Turno</label>
                          <select className={inputCls} value={form.turno_id}
                            onChange={(e) => setForm((f) => ({ ...f, turno_id: e.target.value }))}>
                            <option value="">Sin turno</option>
                            {turnos.map((t) => <option key={t.id} value={t.id}>{t.nombre}</option>)}
                          </select>
                        </div>
                        <div>
                          <label className={labelCls}>Período de ingreso</label>
                          <select className={inputCls} value={form.periodo_ingreso_id}
                            onChange={(e) => setForm((f) => ({ ...f, periodo_ingreso_id: e.target.value }))}>
                            <option value="">Sin período</option>
                            {periodos.map((p) => <option key={p.id} value={p.id}>{p.nombre}</option>)}
                          </select>
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <label className={labelCls}>Plan de pago</label>
                          <select className={inputCls} value={form.plan_pago_id}
                            onChange={(e) => setForm((f) => ({ ...f, plan_pago_id: e.target.value }))}>
                            <option value="">Sin plan</option>
                            {planesPago.map((p) => <option key={p.id} value={p.id}>{p.nombre}</option>)}
                          </select>
                        </div>
                        <div>
                          <label className={labelCls}>Tipo de inscripción</label>
                          <select className={inputCls} value={form.tipo_inscripcion}
                            onChange={(e) => setForm((f) => ({ ...f, tipo_inscripcion: e.target.value }))}>
                            <option value="">Sin especificar</option>
                            <option value="NUEVO">Nuevo</option>
                            <option value="REGULAR">Regular</option>
                            <option value="REINGRESO">Reingreso</option>
                          </select>
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <label className={labelCls}>Fecha de inscripción</label>
                          <input type="date" className={inputCls} value={form.fecha_inscripcion}
                            onChange={(e) => setForm((f) => ({ ...f, fecha_inscripcion: e.target.value }))} />
                        </div>
                        <div>
                          <label className={labelCls}>Gestión de ingreso</label>
                          <input type="date" className={inputCls} value={form.gestion_ingreso}
                            onChange={(e) => setForm((f) => ({ ...f, gestion_ingreso: e.target.value }))} />
                        </div>
                      </div>

                      <div>
                        <label className={labelCls}>Dirección</label>
                        <input className={inputCls} value={form.direccion}
                          placeholder="Zona, calle y número"
                          onChange={(e) => setForm((f) => ({ ...f, direccion: e.target.value }))} />
                      </div>

                      <div>
                        <label className={labelCls}>Observación / Notas</label>
                        <textarea rows={2} className={inputCls} value={form.observacion}
                          placeholder="Anotaciones administrativas, motivo de consulta, etc."
                          onChange={(e) => setForm((f) => ({ ...f, observacion: e.target.value }))} />
                      </div>
                    </div>

                    {/* COLUMNA DERECHA: Contacto, Situación Laboral & Bachillerato */}
                    <div className="space-y-4">
                      <div className="border-b border-slate-100 pb-2">
                        <span className="text-xs font-black uppercase tracking-wider text-orange-600">
                          2. Contacto & Bachillerato
                        </span>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                        <div>
                          <label className={labelCls}>Teléfono / Celular</label>
                          <input className={inputCls} value={form.telefono}
                            placeholder="Ej: 77889900"
                            onChange={(e) => setForm((f) => ({ ...f, telefono: e.target.value }))} />
                        </div>
                        <div>
                          <label className={labelCls}>Correo personal</label>
                          <input type="email" className={inputCls} value={form.correo}
                            placeholder="correo@ejemplo.com"
                            onChange={(e) => setForm((f) => ({ ...f, correo: e.target.value }))} />
                        </div>
                        <div>
                          <label className={labelCls}>Correo institucional</label>
                          <input type="email" className={inputCls} value={form.correo_institucional}
                            placeholder="estudiante@tecba.edu.bo"
                            onChange={(e) => setForm((f) => ({ ...f, correo_institucional: e.target.value }))} />
                        </div>
                      </div>

                      {/* Situación laboral */}
                      <div className="rounded-xl border border-slate-200 bg-slate-50/50 p-3 space-y-3">
                        <div className="flex items-center gap-3">
                          <input
                            id="trabaja-check"
                            type="checkbox"
                            checked={form.trabaja}
                            onChange={(e) => setForm((f) => ({ ...f, trabaja: e.target.checked }))}
                            className="h-4 w-4 cursor-pointer rounded accent-orange-500"
                          />
                          <label htmlFor="trabaja-check" className="cursor-pointer text-xs font-bold text-slate-700">
                            El estudiante trabaja actualmente
                          </label>
                        </div>

                        {form.trabaja && (
                          <div className="grid grid-cols-2 gap-3 pt-1">
                            <div>
                              <label className={labelCls}>Lugar de trabajo</label>
                              <input className={inputCls} value={form.lugar_trabajo}
                                placeholder="Empresa o negocio"
                                onChange={(e) => setForm((f) => ({ ...f, lugar_trabajo: e.target.value }))} />
                            </div>
                            <div>
                              <label className={labelCls}>Horario laboral</label>
                              <input className={inputCls} value={form.horario_trabajo}
                                placeholder="Ej: 08:00 - 16:00"
                                onChange={(e) => setForm((f) => ({ ...f, horario_trabajo: e.target.value }))} />
                            </div>
                          </div>
                        )}
                      </div>

                      {/* Datos de bachillerato */}
                      <div className="rounded-xl border border-slate-200 bg-slate-50/50 p-3 space-y-3">
                        <p className="text-[11px] font-black uppercase tracking-wider text-slate-500">
                          🎓 Antecedentes de Bachillerato
                        </p>

                        <div>
                          <label className={labelCls}>Colegio / Unidad Educativa</label>
                          <input className={inputCls} value={form.nombre_colegio}
                            placeholder="Nombre del colegio de egreso"
                            onChange={(e) => setForm((f) => ({ ...f, nombre_colegio: e.target.value }))} />
                        </div>

                        <div className="grid grid-cols-2 gap-3">
                          <div>
                            <label className={labelCls}>Tipo de colegio</label>
                            <select className={inputCls} value={form.tipo_colegio}
                              onChange={(e) => setForm((f) => ({ ...f, tipo_colegio: e.target.value }))}>
                              <option value="">Sin especificar</option>
                              <option value="Fiscal">Fiscal</option>
                              <option value="Privado">Privado</option>
                              <option value="Convenio">Convenio</option>
                              <option value="Técnico">Técnico</option>
                            </select>
                          </div>
                          <div>
                            <label className={labelCls}>Ciudad del colegio</label>
                            <input className={inputCls} value={form.ciudad_colegio}
                              placeholder="Ej: Cochabamba, La Paz"
                              onChange={(e) => setForm((f) => ({ ...f, ciudad_colegio: e.target.value }))} />
                          </div>
                        </div>

                        <div className="grid grid-cols-2 gap-3">
                          <div>
                            <label className={labelCls}>Año bachiller</label>
                            <input type="number" min={1980} max={2035} className={inputCls} value={form.anio_bachiller}
                              placeholder="Ej: 2023"
                              onChange={(e) => setForm((f) => ({ ...f, anio_bachiller: e.target.value }))} />
                          </div>
                          <div>
                            <label className={labelCls}>Año de diploma</label>
                            <input type="number" min={1980} max={2035} className={inputCls} value={form.anio_diploma}
                              placeholder="Ej: 2024"
                              onChange={(e) => setForm((f) => ({ ...f, anio_diploma: e.target.value }))} />
                          </div>
                        </div>

                        <div className="flex items-center gap-2 pt-1">
                          <input
                            id="es-bth-check"
                            type="checkbox"
                            checked={form.es_bth}
                            onChange={(e) => setForm((f) => ({ ...f, es_bth: e.target.checked }))}
                            className="h-4 w-4 cursor-pointer rounded accent-orange-500"
                          />
                          <label htmlFor="es-bth-check" className="cursor-pointer text-xs font-bold text-slate-700">
                            Es BTH (Bachillerato Técnico Humanístico)
                          </label>
                        </div>
                      </div>

                      {/* Apoderado */}
                      <div className="rounded-xl border border-slate-200 bg-slate-50/50 p-3 space-y-3">
                        <p className="text-[11px] font-black uppercase tracking-wider text-slate-500">
                          👨‍👩‍👧 Datos del Apoderado
                        </p>
                        <div>
                          <label className={labelCls}>Nombre completo</label>
                          <input className={inputCls} value={form.apoderado_nombre}
                            placeholder="Nombre del padre, madre o tutor"
                            onChange={(e) => setForm((f) => ({ ...f, apoderado_nombre: e.target.value }))} />
                        </div>
                        <div className="grid grid-cols-2 gap-3">
                          <div>
                            <label className={labelCls}>Relación</label>
                            <input className={inputCls} value={form.apoderado_relacion}
                              placeholder="Ej: Madre, Padre, Tutor"
                              onChange={(e) => setForm((f) => ({ ...f, apoderado_relacion: e.target.value }))} />
                          </div>
                          <div>
                            <label className={labelCls}>C.I. del apoderado</label>
                            <input className={inputCls} value={form.apoderado_ci}
                              placeholder="Ej: 8392019"
                              onChange={(e) => setForm((f) => ({ ...f, apoderado_ci: e.target.value }))} />
                          </div>
                        </div>
                        <div className="grid grid-cols-2 gap-3">
                          <div>
                            <label className={labelCls}>Teléfono</label>
                            <input className={inputCls} value={form.apoderado_telefono}
                              placeholder="Ej: 77889900"
                              onChange={(e) => setForm((f) => ({ ...f, apoderado_telefono: e.target.value }))} />
                          </div>
                          <div>
                            <label className={labelCls}>Dirección</label>
                            <input className={inputCls} value={form.apoderado_direccion}
                              placeholder="Zona, calle y número"
                              onChange={(e) => setForm((f) => ({ ...f, apoderado_direccion: e.target.value }))} />
                          </div>
                        </div>
                      </div>

                      {/* Referencia personal */}
                      <div className="rounded-xl border border-slate-200 bg-slate-50/50 p-3 space-y-3">
                        <p className="text-[11px] font-black uppercase tracking-wider text-slate-500">
                          📞 Referencia Personal
                        </p>
                        <div>
                          <label className={labelCls}>Nombre completo</label>
                          <input className={inputCls} value={form.referencia_nombre_completo}
                            placeholder="Persona de contacto alternativa"
                            onChange={(e) => setForm((f) => ({ ...f, referencia_nombre_completo: e.target.value }))} />
                        </div>
                        <div className="grid grid-cols-2 gap-3">
                          <div>
                            <label className={labelCls}>Parentesco</label>
                            <input className={inputCls} value={form.referencia_parentesco}
                              placeholder="Ej: Hermano, Amigo"
                              onChange={(e) => setForm((f) => ({ ...f, referencia_parentesco: e.target.value }))} />
                          </div>
                          <div>
                            <label className={labelCls}>Teléfono</label>
                            <input className={inputCls} value={form.referencia_telefono}
                              placeholder="Ej: 77889900"
                              onChange={(e) => setForm((f) => ({ ...f, referencia_telefono: e.target.value }))} />
                          </div>
                        </div>
                      </div>

                      {/* Beca (solo al editar) */}
                      {editing && (
                        <div className="rounded-xl border border-slate-200 bg-slate-50/50 p-3 space-y-2">
                          <p className="text-[11px] font-black uppercase tracking-wider text-slate-500">
                            🎁 Beca Asignada
                          </p>
                          <select className={inputCls} value={becaSeleccionada}
                            onChange={(e) => setBecaSeleccionada(e.target.value)}>
                            <option value="">Sin beca asignada</option>
                            {tiposBeca.map((tb) => (
                              <option key={tb.id} value={tb.id}>{tb.nombre} ({tb.porcentaje_descuento}%)</option>
                            ))}
                          </select>
                          {becaActiva && (
                            <div className="rounded-lg border border-green-200 bg-green-50 px-2.5 py-2 text-[11px] text-green-800">
                              <p className="font-bold">
                                ✓ {becaActiva.condicion === "BECADO_INSTITUCIONAL"
                                  ? "Beca por la Institución (TECBA)"
                                  : becaActiva.condicion === "BECADO"
                                    ? "Beca Social / Gobierno"
                                    : `${becaActiva.tipo_beca_nombre} — ${becaActiva.porcentaje_real}%`}
                              </p>
                              <p className="mt-0.5">
                                {becaActiva.documento_url ? (
                                  <a href={resolveUploadUrl(becaActiva.documento_url) ?? "#"} target="_blank" rel="noreferrer" className="font-semibold underline">
                                    Ver documento de beca
                                  </a>
                                ) : (
                                  "Documento pendiente de carga"
                                )}
                              </p>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  </div>

                  {formError ? <p className="mt-4 text-sm font-semibold text-red-600 bg-red-50 p-3 rounded-xl border border-red-200">{formError}</p> : null}
                </div>

                {/* Botones fijos al pie */}
                <div className="shrink-0 border-t border-slate-100 px-6 py-4 flex justify-end gap-3">
                  <button onClick={closeModal}
                    className="rounded-xl px-4 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-100">
                    Cancelar
                  </button>
                  <button onClick={() => void handleSave()} disabled={saving}
                    className="rounded-xl px-5 py-2 text-sm font-semibold text-white disabled:opacity-60"
                    style={{ background: "#dc661f" }}>
                    {saving ? "Guardando..." : editing ? "Guardar cambios" : "Registrar estudiante"}
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      ) : null}

      {/* Confirm eliminar */}
      {confirmDelete ? (
        <div className="fixed inset-0 z-50 flex items-start sm:items-center justify-center overflow-y-auto bg-black/40 px-4 py-6">
          <div className="w-full max-w-sm rounded-3xl bg-white p-5 shadow-2xl sm:p-8">
            <h2 className="mb-2 text-lg font-bold text-slate-900">Eliminar estudiante</h2>
            <p className="mb-6 text-sm text-slate-600">
              ¿Confirmás eliminar a <strong>{confirmDelete.nombre_completo}</strong>? Esta acción no se puede deshacer.
            </p>
            <div className="flex justify-end gap-3">
              <button onClick={() => setConfirmDelete(null)}
                className="rounded-xl px-4 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-100">
                Cancelar
              </button>
              <button onClick={() => void handleDelete()} disabled={deleting}
                className="rounded-xl px-5 py-2 text-sm font-semibold text-white disabled:opacity-60"
                style={{ background: "#dc661f" }}>
                {deleting ? "Eliminando..." : "Eliminar"}
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {/* ── DRAWER MATRÍCULAS ─────────────────────────────────────────────────── */}
      {matriculasEst && (
        <div className="fixed inset-0 z-50 flex justify-end">
          <div className="absolute inset-0 bg-black/30" onClick={() => setMatriculasEst(null)} />
          <div className="relative flex h-full w-full flex-col bg-white shadow-2xl sm:max-w-md" style={{ overflowY: "auto" }}>

            {/* Header */}
            <div className="sticky top-0 z-10 border-b border-slate-100 bg-white px-6 py-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-xs font-bold uppercase tracking-widest text-slate-400">Historial académico</p>
                  <h2 className="text-base font-black text-slate-900">{matriculasEst.nombre_completo}</h2>
                  <div className="mt-0.5 flex items-center gap-2">
                    {matriculasEst.codigo_estudiante && (
                      <span className="font-mono text-xs font-semibold" style={{ color: "#dc661f" }}>
                        {matriculasEst.codigo_estudiante}
                      </span>
                    )}
                    {matriculasEst.cedula_identidad && (
                      <span className="text-xs text-slate-400">CI {matriculasEst.cedula_identidad}</span>
                    )}
                  </div>
                </div>
                <button onClick={() => setMatriculasEst(null)}
                  className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 transition-colors">
                  <X size={18} />
                </button>
              </div>
            </div>

            {/* Cuerpo */}
            <div className="flex-1 px-6 py-4">
              {matriculasLoading ? (
                <div className="py-12 text-center text-sm text-slate-400">Cargando...</div>
              ) : matriculasData.length === 0 ? (
                <div className="py-12 text-center">
                  <GraduationCap size={32} className="mx-auto mb-3 text-slate-200" />
                  <p className="text-sm text-slate-400">Sin matrículas registradas.</p>
                </div>
              ) : (() => {
                // Agrupa por carrera + período
                const grupos = new Map<string, { carrera: string; periodo: string; items: Matriculacion[] }>();
                for (const m of matriculasData) {
                  const key = `${m.carrera_nombre ?? "Curso libre"} — ${m.periodo}`;
                  if (!grupos.has(key)) grupos.set(key, { carrera: m.carrera_nombre ?? "Curso libre", periodo: m.periodo, items: [] });
                  grupos.get(key)!.items.push(m);
                }
                return (
                  <div className="flex flex-col gap-4">
                    {[...grupos.values()].map((g) => (
                      <div key={`${g.carrera}-${g.periodo}`} className="overflow-hidden rounded-xl border border-slate-100">
                        <div className="border-b border-slate-100 bg-slate-50 px-4 py-2.5">
                          <p className="text-xs font-black uppercase tracking-widest text-slate-600">{g.carrera}</p>
                          <p className="text-xs text-slate-400">{g.periodo}</p>
                        </div>
                        {g.items.map((m) => (
                          <div key={m.id} className="flex items-center justify-between border-b border-slate-50 px-4 py-2.5 last:border-0">
                            <div className="min-w-0">
                              <p className="truncate text-sm font-medium text-slate-800">{m.asignatura_nombre}</p>
                              {m.nivel_texto && (
                                <p className="text-xs text-slate-400">{m.nivel_texto}</p>
                              )}
                            </div>
                            {m.estado_inscripcion_nombre && (
                              <span className="ml-2 shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold"
                                style={{ background: "#f1f5f9", color: "#475569" }}>
                                {m.estado_inscripcion_nombre}
                              </span>
                            )}
                          </div>
                        ))}
                      </div>
                    ))}
                    <p className="text-center text-xs text-slate-400">
                      {matriculasData.length} inscripcion{matriculasData.length !== 1 ? "es" : ""} en total
                    </p>
                  </div>
                );
              })()}
            </div>
          </div>
        </div>
      )}

      {/* Modal de limpieza total */}
      {limpiarModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">
          <div className="w-full max-w-lg rounded-2xl border border-red-200 bg-white p-6 shadow-2xl">
            <div className="flex items-start gap-3">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-red-100">
                <AlertTriangle className="h-6 w-6 text-red-600" />
              </div>
              <div>
                <h3 className="text-base font-black text-slate-900">Limpiar todos los datos de estudiantes</h3>
                <p className="mt-1 text-xs leading-relaxed text-slate-600">
                  Se eliminarán permanentemente los estudiantes, sus inscripciones, matrículas,
                  planes de pago, pagos, becas, asistencias, faltas y calificaciones.
                </p>
              </div>
            </div>

            <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2.5 text-[11px] leading-relaxed text-amber-800">
              <b>Se conservan:</b> períodos académicos, mallas, carreras, materias, docentes,
              usuarios, modalidades y catálogos del sistema.
            </div>

            <div className="mt-4">
              <label className="mb-1 block text-[10px] font-black uppercase tracking-wider text-slate-500">
                Escribí <span className="text-red-600">ELIMINAR</span> para confirmar
              </label>
              <input
                value={limpiarConfirmacion}
                onChange={(event) => setLimpiarConfirmacion(event.target.value)}
                placeholder="ELIMINAR"
                className="w-full rounded-xl border border-red-200 px-3 py-2 text-sm font-bold uppercase text-red-700 focus:outline-none focus:ring-2 focus:ring-red-300"
              />
            </div>

            {limpiarError && <p className="mt-2 rounded-lg bg-red-50 px-3 py-2 text-[11px] font-semibold text-red-700">{limpiarError}</p>}

            <div className="mt-5 flex justify-end gap-2 border-t border-slate-100 pt-4">
              <button
                type="button"
                onClick={() => setLimpiarModalOpen(false)}
                disabled={limpiandoDatos}
                className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-bold text-slate-600 hover:bg-slate-50 disabled:opacity-50"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={() => void limpiarTodosLosDatos()}
                disabled={limpiandoDatos || limpiarConfirmacion.trim().toUpperCase() !== "ELIMINAR"}
                className="rounded-xl bg-red-600 px-4 py-2 text-xs font-bold text-white hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {limpiandoDatos ? "Eliminando..." : "Sí, eliminar todo"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal de importación de estudiantes desde Excel */}
      {importModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">
          <div className="w-full max-w-lg rounded-3xl bg-white p-6 shadow-2xl">
            <div className="mb-4 flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-orange-100 text-[#dc661f]">
                  <FileSpreadsheet size={20} />
                </div>
                <div>
                  <h3 className="text-base font-black text-slate-900">Importar estudiantes desde Excel</h3>
                  <p className="text-[11px] text-slate-500">Usá el archivo .xlsx generado con “Exportar formato”.</p>
                </div>
              </div>
              <button
                type="button"
                onClick={cerrarImportacionExcel}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X size={16} />
              </button>
            </div>

            {importResult ? (
              <div className="space-y-4">
                <div className={`flex items-start gap-2 rounded-xl border px-3 py-2.5 ${
                  importResult.errores.length === 0
                    ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                    : "border-amber-200 bg-amber-50 text-amber-800"
                }`}>
                  {importResult.errores.length === 0 ? (
                    <CheckCircle2 size={18} className="mt-0.5 shrink-0 text-emerald-600" />
                  ) : (
                    <AlertTriangle size={18} className="mt-0.5 shrink-0 text-amber-600" />
                  )}
                  <p className="text-[12px] font-semibold">
                    {importResult.creados} de {importResult.total} estudiantes importados correctamente.
                  </p>
                </div>

                <div className="grid grid-cols-3 gap-2">
                  <div className="rounded-xl border border-slate-100 bg-slate-50 p-3 text-center">
                    <p className="text-lg font-black text-slate-800">{importResult.total}</p>
                    <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Filas</p>
                  </div>
                  <div className="rounded-xl border border-emerald-100 bg-emerald-50 p-3 text-center">
                    <p className="text-lg font-black text-emerald-700">{importResult.creados}</p>
                    <p className="text-[10px] font-bold uppercase tracking-wider text-emerald-600">Creados</p>
                  </div>
                  <div className="rounded-xl border border-amber-100 bg-amber-50 p-3 text-center">
                    <p className="text-lg font-black text-amber-700">{importResult.omitidos}</p>
                    <p className="text-[10px] font-bold uppercase tracking-wider text-amber-600">Omitidos</p>
                  </div>
                </div>

                {importResult.errores.length > 0 && (
                  <div className="rounded-xl border border-amber-200 bg-amber-50 p-3">
                    <p className="mb-1 text-[11px] font-bold text-amber-800">
                      Filas con problemas ({importResult.errores.length})
                    </p>
                    <div className="max-h-40 space-y-1 overflow-y-auto">
                      {importResult.errores.map((error, index) => (
                        <p key={index} className="text-[11px] leading-relaxed text-amber-800">
                          {error}
                        </p>
                      ))}
                    </div>
                  </div>
                )}

                <button
                  type="button"
                  onClick={cerrarImportacionExcel}
                  className="w-full rounded-xl bg-[#dc661f] px-4 py-2.5 text-sm font-bold text-white hover:bg-[#c2570f] transition"
                >
                  Cerrar
                </button>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                  <p className="truncate text-xs font-semibold text-slate-700">{importFile?.name}</p>
                  <p className="mt-0.5 text-[11px] text-slate-500">
                    {importFile ? `${(importFile.size / 1024).toFixed(1)} KB` : ""}
                  </p>
                </div>

                <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-[11px] leading-relaxed text-amber-800">
                  Se cargarán los estudiantes del archivo. Las cédulas o códigos duplicados se omitirán y se
                  informarán al final. Los valores de género, estado, carrera, turno, período y plan deben
                  coincidir con los catálogos del formato.
                </div>

                {importando && (
                  <div className="space-y-3 rounded-2xl border border-orange-200 bg-orange-50/70 p-4">
                    <div className="flex items-center justify-between text-xs">
                      <span className="flex items-center gap-1.5 font-bold text-orange-950">
                        <Loader2 size={14} className="animate-spin text-[#dc661f]" />
                        Registrando estudiantes en el sistema...
                      </span>
                      <span className="text-sm font-black text-[#dc661f]">
                        {progresoTotal > 0
                          ? `${Math.round((progresoActual / progresoTotal) * 100)}%`
                          : "Iniciando..."}
                      </span>
                    </div>

                    <div className="h-2.5 w-full overflow-hidden rounded-full bg-orange-200/70">
                      <div
                        className="h-full rounded-full bg-[#dc661f] transition-all duration-150"
                        style={{
                          width:
                            progresoTotal > 0
                              ? `${Math.min(100, Math.round((progresoActual / progresoTotal) * 100))}%`
                              : "5%",
                        }}
                      />
                    </div>

                    {progresoEstudiante && (
                      <div className="rounded-xl border border-orange-100 bg-white p-2.5 text-xs shadow-sm">
                        <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                          Procesando {progresoActual} de {progresoTotal}:
                        </p>
                        <p className="mt-0.5 truncate font-bold text-slate-800">
                          👤 {progresoEstudiante}
                        </p>
                        {progresoCi && (
                          <p className="font-mono text-[11px] text-slate-500">
                            C.I. {progresoCi}
                          </p>
                        )}
                      </div>
                    )}

                    <div className="flex items-center justify-between pt-0.5 text-[11px] font-semibold">
                      <span className="text-emerald-700">✓ {progresoCreados} registrados</span>
                      {progresoOmitidos > 0 && (
                        <span className="text-amber-700">⚠ {progresoOmitidos} con observación</span>
                      )}
                    </div>
                  </div>
                )}

                {importError && (
                  <p className="rounded-lg bg-red-50 px-3 py-2 text-[12px] font-semibold text-red-700">
                    {importError}
                  </p>
                )}

                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={cerrarImportacionExcel}
                    disabled={importando}
                    className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-600 hover:bg-slate-50 disabled:opacity-50"
                  >
                    Cancelar
                  </button>
                  <button
                    type="button"
                    onClick={() => void importarExcel()}
                    disabled={importando || !importFile}
                    className="inline-flex items-center gap-2 rounded-xl bg-[#dc661f] px-4 py-2.5 text-sm font-bold text-white hover:bg-[#c2570f] transition disabled:opacity-50"
                  >
                    {importando ? (
                      <>
                        <Loader2 size={14} className="animate-spin" />
                        Importando...
                      </>
                    ) : (
                      <>
                        <Upload size={14} />
                        Importar estudiantes
                      </>
                    )}
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Modal Cambio Masivo Global de Estados */}
      {modalGlobalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4">
          <div className="relative w-full max-w-lg rounded-3xl bg-white p-6 shadow-2xl border border-slate-100">
            <div className="flex items-start justify-between border-b border-slate-100 pb-4">
              <div className="flex items-center gap-3">
                <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-orange-100 text-[#dc661f]">
                  <RefreshCw size={22} />
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900">
                    Cambio Masivo de Estados
                  </h3>
                  <p className="text-xs text-slate-500">
                    Convierte a todos los estudiantes de un estado a otro en toda la institución
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setModalGlobalOpen(false)}
                className="rounded-xl p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600 transition"
              >
                <X size={18} />
              </button>
            </div>

            <div className="mt-5 space-y-4">
              <div className="rounded-2xl bg-amber-50 border border-amber-200 p-3.5 text-xs text-amber-800 leading-relaxed">
                <p className="font-bold flex items-center gap-1.5 mb-1 text-amber-900">
                  <AlertTriangle size={14} className="text-amber-600 shrink-0" />
                  Operación global sobre la base de datos
                </p>
                Esta acción buscará <strong>todos</strong> los estudiantes que tengan el <em>Estado Origen</em> seleccionado y los actualizará automáticamente al <em>Estado Destino</em>.
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1.5">
                  1. Estado Origen (¿Cuáles deseas cambiar?)
                </label>
                <select
                  value={globalOrigenId}
                  onChange={(e) => setGlobalOrigenId(Number(e.target.value))}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm font-semibold text-slate-800 shadow-sm focus:border-[#dc661f] focus:outline-none"
                >
                  <option value="">Selecciona el estado actual...</option>
                  {estadosOrdenados.map((est) => (
                    <option key={est.id} value={est.id}>
                      {est.nombre}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1.5">
                  2. Estado Destino (¿A qué nuevo estado pasarán?)
                </label>
                <select
                  value={globalDestinoId}
                  onChange={(e) => setGlobalDestinoId(Number(e.target.value))}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm font-semibold text-slate-800 shadow-sm focus:border-[#dc661f] focus:outline-none"
                >
                  <option value="">Selecciona el nuevo estado...</option>
                  {estadosOrdenados.map((est) => (
                    <option key={est.id} value={est.id}>
                      {est.nombre}
                    </option>
                  ))}
                </select>
              </div>

              {globalOrigenId && globalDestinoId && globalOrigenId === globalDestinoId && (
                <p className="text-xs font-bold text-red-600">
                  El estado origen y el estado destino deben ser diferentes.
                </p>
              )}

              {globalMensaje && (
                <p className="rounded-xl bg-red-50 p-3 text-xs font-semibold text-red-700 border border-red-200">
                  {globalMensaje}
                </p>
              )}
            </div>

            <div className="mt-6 flex justify-end gap-2.5 border-t border-slate-100 pt-4">
              <button
                type="button"
                onClick={() => setModalGlobalOpen(false)}
                disabled={aplicandoGlobal}
                className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-600 hover:bg-slate-50 disabled:opacity-50 transition"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={() => void handleAplicarGlobal()}
                disabled={
                  !globalOrigenId ||
                  !globalDestinoId ||
                  globalOrigenId === globalDestinoId ||
                  aplicandoGlobal
                }
                className="inline-flex items-center gap-2 rounded-xl bg-[#dc661f] px-5 py-2.5 text-sm font-bold text-white hover:bg-[#c2570f] disabled:opacity-50 transition shadow-sm cursor-pointer"
              >
                {aplicandoGlobal ? (
                  <>
                    <Loader2 size={16} className="animate-spin" />
                    Actualizando estudiantes...
                  </>
                ) : (
                  <>
                    <RefreshCw size={16} />
                    Confirmar Cambio Masivo
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal Estados de Estudiante (editar nombres) */}
      {modalEstadosOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">
          <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
              <div>
                <h3 className="text-base font-black text-slate-900">Estados de Estudiante</h3>
                <p className="text-xs text-slate-500">
                  Editá y guardá el nombre de cada estado.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setModalEstadosOpen(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
              >
                <X size={18} />
              </button>
            </div>

            <div className="max-h-[60vh] overflow-y-auto px-6 py-4 space-y-2">
              {estadoModalError && (
                <p className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-semibold text-red-700">
                  {estadoModalError}
                </p>
              )}

              {estadosOrdenados.length === 0 ? (
                <p className="py-6 text-center text-sm text-slate-400">
                  No hay estados registrados.
                </p>
              ) : (
                estadosOrdenados.map((est) => {
                  const enEdicion = editandoEstadoId === est.id;
                  return (
                    <div
                      key={est.id}
                      className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50/60 px-3.5 py-2.5"
                    >
                      {enEdicion ? (
                        <input
                          type="text"
                          value={editandoEstadoNombre}
                          onChange={(e) => setEditandoEstadoNombre(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === "Enter") void handleGuardarNombreEstado(est.id);
                            if (e.key === "Escape") {
                              setEditandoEstadoId(null);
                              setEstadoModalError("");
                            }
                          }}
                          autoFocus
                          className="flex-1 rounded-lg border border-[#dc661f] bg-white px-3 py-1.5 text-sm font-semibold text-slate-800 outline-none focus:ring-2 focus:ring-[#dc661f]/20"
                        />
                      ) : (
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span
                            className="inline-flex rounded-full px-2.5 py-0.5 text-xs font-bold"
                            style={getEstadoBadgeStyle(est.nombre)}
                          >
                            {est.nombre}
                          </span>
                        </div>
                      )}

                      <div className="flex shrink-0 items-center gap-1.5">
                        {enEdicion ? (
                          <>
                            <button
                              type="button"
                              disabled={guardandoEstado}
                              onClick={() => void handleGuardarNombreEstado(est.id)}
                              className="inline-flex items-center gap-1 rounded-lg bg-[#dc661f] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#c2570f] disabled:opacity-50"
                            >
                              {guardandoEstado ? (
                                <Loader2 size={13} className="animate-spin" />
                              ) : (
                                <CheckCircle2 size={13} />
                              )}
                              Guardar
                            </button>
                            <button
                              type="button"
                              disabled={guardandoEstado}
                              onClick={() => {
                                setEditandoEstadoId(null);
                                setEstadoModalError("");
                              }}
                              className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-100"
                            >
                              Cancelar
                            </button>
                          </>
                        ) : (
                          <button
                            type="button"
                            onClick={() => {
                              setEditandoEstadoId(est.id);
                              setEditandoEstadoNombre(est.nombre);
                              setEstadoModalError("");
                            }}
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-bold text-slate-700 hover:border-slate-300 hover:bg-slate-100"
                          >
                            <Pencil size={12} />
                            Editar
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            <div className="flex justify-end border-t border-slate-100 bg-slate-50 px-6 py-3">
              <button
                type="button"
                onClick={() => setModalEstadosOpen(false)}
                className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-100"
              >
                Cerrar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal Visor de Documentos (Cédula de Identidad, Título de Bachiller, Perfil) */}
      <ModalDocumentosEstudiante
        estudiante={estudianteDoc}
        onClose={() => setEstudianteDoc(null)}
        onDocumentoActualizado={() => void load(page)}
      />

      <Toast toast={toast} />
    </section>
  );
}
