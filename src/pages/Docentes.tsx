import { useEffect, useRef, useState, type ChangeEvent } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Eye,
  EyeOff,
  FileDown,
  FileSpreadsheet,
  KeyRound,
  Loader2,
  Trash2,
  Upload,
} from "lucide-react";
import {
  cambiarPasswordDocente,
  cambiarPasswordUsuario,
  cambiarUsuarioDocente,
  createAsignacionDocente,
  createDocente,
  createUsuario,
  deleteAsignacionDocente,
  deleteDocente,
  deleteUsuario,
  descargarFormatoDocentes,
  eliminarTodosLosDocentes,
  exportarDocentesExcel,
  fetchAsignacionesDocente,
  fetchCarrerasLista,
  fetchCredencialesDocente,
  fetchDocentes,
  fetchHorariosPorPeriodo,
  fetchPeriodosLista,
  fetchRoles,
  fetchUsuarios,
  importarDocentesExcel,
  toggleUsuarioActivo,
  updateDocente,
  updateUsuario,
  type AsignacionRead,
  type CredencialesDocente,
  type ImportacionDocentesResult,
} from "../api/client";
import { PageHeader } from "../components/PageHeader";
import { PaginationControls } from "../components/PaginationControls";
import { Toast } from "../components/Toast";
import { useToast } from "../hooks/useToast";
import { colorActivo } from "../utils/colors";
import type { Carrera, Docente, OfertaConHorarios, PageMeta, PeriodoAcademico, Rol, Usuario } from "../types/api";

const defaultMeta: PageMeta = { page: 1, page_size: 20, total: 0, total_pages: 0 };
const PRIMARY = "#dc661f";

const ROL_DESC: Record<string, { label: string; color: string; bg: string }> = {
  ADMIN:               { label: "Administrador",     color: "#b91c1c", bg: "#fef2f2" },
  ASISTENTE_ACADEMICO: { label: "Asist. Académico",  color: "#0369a1", bg: "#eff6ff" },
  DOCENTE:             { label: "Docente",            color: "#15803d", bg: "#f0fdf4" },
  DIRECCION:           { label: "Dirección",          color: "#6d28d9", bg: "#f5f3ff" },
  ADMIN_CAJERA:        { label: "Cajera",             color: "#b45309", bg: "#fffbeb" },
};

const inputCls =
  "w-full rounded-xl border border-slate-200 px-4 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-orange-200";
const labelCls =
  "mb-1 block text-xs font-black uppercase tracking-[0.15em] text-slate-500";

// =============================================================================
// TAB 1 – PLANTA DOCENTE
// =============================================================================
const emptyDocenteForm = {
  codigo_docente: "",
  nombres: "",
  apellidos: "",
  cedula_identidad: "",
  emision_ci: "",
  phone: "",
  correo: "",
  profesion: "",
  nombre_usuario: "",
  activo: true,
};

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

function TabDocentes() {
  const [rows, setRows]         = useState<Docente[]>([]);
  const [meta, setMeta]         = useState<PageMeta>(defaultMeta);
  const [page, setPage]         = useState(1);
  const [search, setSearch]     = useState("");
  const [loading, setLoading]   = useState(true);
  const [error, setError]       = useState("");

  const [modalOpen, setModalOpen]   = useState(false);
  const [editing, setEditing]       = useState<Docente | null>(null);
  const [form, setForm]             = useState(emptyDocenteForm);
  const [saving, setSaving]         = useState(false);
  const [formError, setFormError]   = useState("");

  const [confirmDelete, setConfirmDelete] = useState<Docente | null>(null);
  const [deleting, setDeleting]           = useState(false);
  const [deleteError, setDeleteError]     = useState("");

  // Modal de credenciales del docente
  const [credDocente, setCredDocente] = useState<Docente | null>(null);
  const [credenciales, setCredenciales] = useState<CredencialesDocente | null>(null);
  const [credLoading, setCredLoading] = useState(false);
  const [credError, setCredError] = useState("");
  const [credOk, setCredOk] = useState("");
  const [nuevaPassword, setNuevaPassword] = useState("");
  const [confirmarPassword, setConfirmarPassword] = useState("");
  const [verPasswordModal, setVerPasswordModal] = useState(false);
  const [guardandoPasswordModal, setGuardandoPasswordModal] = useState(false);

  const abrirCredenciales = async (docente: Docente) => {
    setCredDocente(docente);
    setCredenciales(null);
    setCredError("");
    setCredOk("");
    setNuevaPassword("");
    setConfirmarPassword("");
    setVerPasswordModal(false);
    setCredLoading(true);
    try {
      setCredenciales(await fetchCredencialesDocente(docente.id));
    } catch (err: unknown) {
      setCredError(mensajeErrorApi(err, "No se pudieron cargar las credenciales del docente."));
    } finally {
      setCredLoading(false);
    }
  };

  const cerrarCredenciales = () => {
    if (guardandoPasswordModal) return;
    setCredDocente(null);
    setCredenciales(null);
    setCredError("");
    setCredOk("");
    setNuevaPassword("");
    setConfirmarPassword("");
  };

  const guardarPasswordDocente = async (password: string) => {
    if (!credDocente) return;
    setCredError("");
    setCredOk("");
    if (password.length < 4) {
      setCredError("La contraseña debe tener al menos 4 caracteres.");
      return;
    }
    setGuardandoPasswordModal(true);
    try {
      await cambiarPasswordDocente(credDocente.id, password);
      const data = await fetchCredencialesDocente(credDocente.id);
      setCredenciales(data);
      setNuevaPassword("");
      setConfirmarPassword("");
      setCredOk("Contraseña actualizada correctamente.");
      showToast("Contraseña del docente actualizada");
    } catch (err: unknown) {
      setCredError(mensajeErrorApi(err, "No se pudo cambiar la contraseña del docente."));
    } finally {
      setGuardandoPasswordModal(false);
    }
  };

  const cambiarPasswordManual = async () => {
    if (nuevaPassword.length < 4) {
      setCredError("La nueva contraseña debe tener al menos 4 caracteres.");
      return;
    }
    if (nuevaPassword !== confirmarPassword) {
      setCredError("Las contraseñas no coinciden.");
      return;
    }
    await guardarPasswordDocente(nuevaPassword);
  };

  const restablecerPasswordCorreo = async () => {
    const correo = credenciales?.correo || credDocente?.correo || "";
    if (!correo) {
      setCredError("El docente no tiene correo institucional registrado.");
      return;
    }
    await guardarPasswordDocente(correo);
  };

  const [confirmDeleteAll, setConfirmDeleteAll] = useState(false);
  const [deletingAll, setDeletingAll]           = useState(false);

  const [materiasModal, setMateriasModal]       = useState<Docente | null>(null);
  const [materiasData, setMateriasData]         = useState<AsignacionRead[]>([]);
  const [materiasLoading, setMateriasLoading]   = useState(false);

  // Estados para asignación directa de materias y períodos
  const [catalogoPeriodos, setCatalogoPeriodos]     = useState<PeriodoAcademico[]>([]);
  const [catalogoCarreras, setCatalogoCarreras]     = useState<Carrera[]>([]);
  const [ofertasDisponibles, setOfertasDisponibles] = useState<OfertaConHorarios[]>([]);
  const [showAssignForm, setShowAssignForm]         = useState(false);
  const [asigPeriodoId, setAsigPeriodoId]           = useState<number | "">("");
  const [asigCarreraId, setAsigCarreraId]           = useState<number | "">("");
  const [asigOfertaId, setAsigOfertaId]             = useState<number | "">("");
  const [loadingOfertas, setLoadingOfertas]         = useState(false);
  const [savingAsignacion, setSavingAsignacion]     = useState(false);
  const [asignacionMsg, setAsignacionMsg]           = useState("");

  // Importación / exportación Excel de docentes
  const importInputRef = useRef<HTMLInputElement>(null);
  const [exportandoFormato, setExportandoFormato] = useState(false);
  const [exportandoExcel, setExportandoExcel] = useState(false);
  const [importModalOpen, setImportModalOpen] = useState(false);
  const [importFile, setImportFile] = useState<File | null>(null);
  const [importando, setImportando] = useState(false);
  const [importProgress, setImportProgress] = useState(0);
  const [importPhase, setImportPhase] = useState("");
  const [importSeconds, setImportSeconds] = useState(0);
  const [importResult, setImportResult] = useState<ImportacionDocentesResult | null>(null);
  const [importError, setImportError] = useState("");
  const progressTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const secondsTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const { toast, showToast } = useToast();

  const load = async (p: number, q?: string) => {
    setLoading(true);
    setError("");
    try {
      const res = await fetchDocentes({ page: p, pageSize: 20, search: q });
      setRows(res.items);
      setMeta(res.meta);
    } catch {
      setError("No se pudieron cargar los docentes.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { void load(page, search); }, [page]);

  // Carga ofertas cuando cambia el período o carrera seleccionada en el formulario de asignación
  useEffect(() => {
    if (!asigPeriodoId) {
      setOfertasDisponibles([]);
      return;
    }
    setLoadingOfertas(true);
    void fetchHorariosPorPeriodo({
      periodo_academico_id: Number(asigPeriodoId),
      carrera_id: asigCarreraId ? Number(asigCarreraId) : undefined,
    })
      .then((res) => {
        setOfertasDisponibles(res);
      })
      .catch(() => setOfertasDisponibles([]))
      .finally(() => setLoadingOfertas(false));
  }, [asigPeriodoId, asigCarreraId]);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    setPage(1);
    void load(1, search);
  };

  const openCreate = () => { setEditing(null); setForm(emptyDocenteForm); setFormError(""); setModalOpen(true); };
  const openEdit   = (item: Docente) => {
    setEditing(item);
    setForm({
      codigo_docente:    item.codigo_docente    ?? "",
      nombres:           item.nombres           ?? "",
      apellidos:         item.apellidos         ?? "",
      cedula_identidad:  item.cedula_identidad  ?? "",
      emision_ci:        item.emision_ci        ?? "",
      phone:             item.phone             ?? "",
      correo:            item.correo            ?? "",
      profesion:         item.profesion         ?? "",
      nombre_usuario:    item.nombre_usuario    ?? "",
      activo:            item.activo,
    });
    setFormError("");
    setModalOpen(true);
  };
  const closeModal = () => { setModalOpen(false); setEditing(null); setForm(emptyDocenteForm); setFormError(""); };

  const handleSave = async () => {
    if (!form.nombres.trim() || !form.apellidos.trim()) { setFormError("Nombres y apellidos son obligatorios."); return; }
    if (!form.cedula_identidad.trim()) { setFormError("La C.I. del docente es obligatoria."); return; }
    const correo = form.correo.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(correo)) { setFormError("Ingresa un correo válido para el acceso docente."); return; }
    setSaving(true); setFormError("");
    try {
      if (editing) {
        await updateDocente(editing.id, {
          codigo_docente:   form.codigo_docente.trim()   || null,
          nombres:          form.nombres.trim(),
          apellidos:        form.apellidos.trim(),
          cedula_identidad: form.cedula_identidad.trim() || null,
          emision_ci:       form.emision_ci.trim()       || null,
          phone:            form.phone.trim()            || null,
          correo,
          profesion:        form.profesion.trim()        || null,
          activo:           form.activo,
        });
        if ((editing.nombre_usuario ?? "").trim().toLowerCase() !== correo) {
          await cambiarUsuarioDocente(editing.id, correo);
        }
      } else {
        await createDocente({
          codigo_docente:   form.codigo_docente.trim()   || null,
          nombres:          form.nombres.trim(),
          apellidos:        form.apellidos.trim(),
          cedula_identidad: form.cedula_identidad.trim() || null,
          emision_ci:       form.emision_ci.trim()       || null,
          phone:            form.phone.trim()            || null,
          correo,
          profesion:        form.profesion.trim()        || null,
          nombre_usuario:   correo,
          password:         correo,
        });
      }
      closeModal();
      void load(editing ? page : 1, search);
      if (!editing) setPage(1);
      showToast(editing ? "Docente actualizado" : "Docente creado");
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { detail?: string } } })?.response?.data?.detail;
      setFormError(msg ?? "Error al guardar. Intenta de nuevo.");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!confirmDelete) return;
    setDeleting(true); setDeleteError("");
    try {
      await deleteDocente(confirmDelete.id);
      setConfirmDelete(null);
      void load(page, search);
      showToast("Docente eliminado");
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { detail?: string } } })?.response?.data?.detail;
      setDeleteError(msg ?? "No se pudo eliminar el docente.");
    } finally {
      setDeleting(false);
    }
  };

  const openMaterias = async (docente: Docente) => {
    setMateriasModal(docente);
    setMateriasLoading(true);
    setMateriasData([]);
    setShowAssignForm(false);
    setAsigOfertaId("");
    setAsignacionMsg("");
    try {
      const [asigs, per, car] = await Promise.all([
        fetchAsignacionesDocente(docente.id),
        fetchPeriodosLista().catch(() => []),
        fetchCarrerasLista().catch(() => []),
      ]);
      setMateriasData(asigs);
      setCatalogoPeriodos(per);
      setCatalogoCarreras(car);
      if (per.length > 0 && asigPeriodoId === "") {
        setAsigPeriodoId(per[0].id);
      }
    } catch {
      setMateriasData([]);
    } finally {
      setMateriasLoading(false);
    }
  };

  const handleAsignarMateria = async () => {
    if (!materiasModal || !asigOfertaId) return;
    setSavingAsignacion(true);
    setAsignacionMsg("");
    try {
      await createAsignacionDocente({
        docente_id: materiasModal.id,
        oferta_asignatura_id: Number(asigOfertaId),
      });
      showToast("Materia asignada al docente exitosamente");
      const updated = await fetchAsignacionesDocente(materiasModal.id);
      setMateriasData(updated);
      setAsigOfertaId("");
      setShowAssignForm(false);
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { detail?: string } } })?.response?.data?.detail;
      setAsignacionMsg(msg ?? "No se pudo asignar la materia.");
    } finally {
      setSavingAsignacion(false);
    }
  };

  const handleDesasignarMateria = async (asigId: number) => {
    if (!confirm("¿Deseas desvincular esta materia de este docente?")) return;
    try {
      await deleteAsignacionDocente(asigId);
      showToast("Materia desvinculada del docente");
      if (materiasModal) {
        setMateriasData(await fetchAsignacionesDocente(materiasModal.id));
      }
    } catch {
      showToast("Error al desvincular la materia", "error");
    }
  };

  const exportarFormatoDocentes = async () => {
    setExportandoFormato(true);
    try {
      const blob = await descargarFormatoDocentes();
      descargarBlob(blob, "Formato_Docentes_TECBA.xlsx");
      showToast("Formato de docentes descargado");
    } catch (err: unknown) {
      showToast(mensajeErrorApi(err, "No se pudo descargar el formato."), "error");
    } finally {
      setExportandoFormato(false);
    }
  };

  const exportarListaDocentes = async () => {
    setExportandoExcel(true);
    try {
      const blob = await exportarDocentesExcel();
      const fecha = new Date().toISOString().slice(0, 10);
      descargarBlob(blob, `Docentes_TECBA_${fecha}.xlsx`);
      showToast("Listado de docentes exportado");
    } catch (err: unknown) {
      showToast(mensajeErrorApi(err, "No se pudo exportar el listado."), "error");
    } finally {
      setExportandoExcel(false);
    }
  };

  const abrirImportacionDocentes = () => {
    if (!importInputRef.current) return;
    importInputRef.current.value = "";
    importInputRef.current.click();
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

  const importarDocentes = async () => {
    if (!importFile) return;
    setImportando(true);
    setImportError("");
    setImportResult(null);
    setImportProgress(10);
    setImportSeconds(0);
    setImportPhase("Analizando archivo Excel y validando registros...");

    if (progressTimerRef.current) clearInterval(progressTimerRef.current);
    if (secondsTimerRef.current) clearInterval(secondsTimerRef.current);

    secondsTimerRef.current = setInterval(() => {
      setImportSeconds((s) => s + 1);
    }, 1000);

    progressTimerRef.current = setInterval(() => {
      setImportProgress((p) => {
        if (p < 35) {
          setImportPhase("Leyendo docentes y normalizando datos...");
          return p + 6;
        }
        if (p < 70) {
          setImportPhase("Registrando fichas académicas y vinculando...");
          return p + 4;
        }
        if (p < 92) {
          setImportPhase("Generando cuentas de usuario (correo institucional) y claves...");
          return p + 2;
        }
        if (p < 98) {
          setImportPhase("Guardando cambios en la base de datos...");
          return p + 1;
        }
        return p;
      });
    }, 450);

    try {
      const result = await importarDocentesExcel(importFile);
      setImportProgress(100);
      setImportPhase("¡Importación completada con éxito!");
      setImportResult(result);
      void load(1, search);
      setPage(1);
      if (result.creados > 0) {
        showToast(`${result.creados} docente${result.creados !== 1 ? "s" : ""} registrado${result.creados !== 1 ? "s" : ""} exitosamente`);
      } else {
        showToast("No se importó ningún docente. Revisa los detalles.", "error");
      }
    } catch (err: unknown) {
      setImportError(mensajeErrorApi(err, "No se pudo importar el archivo."));
    } finally {
      if (progressTimerRef.current) clearInterval(progressTimerRef.current);
      if (secondsTimerRef.current) clearInterval(secondsTimerRef.current);
      setImportando(false);
    }
  };

  const cerrarImportacionDocentes = () => {
    if (importando) return;
    if (progressTimerRef.current) clearInterval(progressTimerRef.current);
    if (secondsTimerRef.current) clearInterval(secondsTimerRef.current);
    setImportModalOpen(false);
    setImportFile(null);
    setImportResult(null);
    setImportError("");
    setImportProgress(0);
    setImportSeconds(0);
  };

  const handleDeleteAll = async () => {
    setDeletingAll(true);
    try {
      const res = await eliminarTodosLosDocentes();
      setConfirmDeleteAll(false);
      void load(1, "");
      setPage(1);
      setSearch("");
      showToast(res.mensaje || "Docentes eliminados correctamente.");
    } catch (err: unknown) {
      showToast(mensajeErrorApi(err, "No se pudieron eliminar los docentes."), "error");
    } finally {
      setDeletingAll(false);
    }
  };

  return (
    <>
      <div className="panel p-6">
        <div className="mb-5 flex flex-wrap items-center gap-3">
          <form onSubmit={handleSearch} className="flex flex-1 gap-2 min-w-0">
            <input
              className="flex-1 max-w-xs rounded-xl border border-slate-200 px-4 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-orange-200"
              placeholder="Buscar por nombre, CI, codigo o usuario..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            <button type="submit" className="rounded-xl px-4 py-2 text-sm font-semibold text-white" style={{ background: PRIMARY }}>
              Buscar
            </button>
          </form>
          <button
            type="button"
            onClick={() => void exportarFormatoDocentes()}
            disabled={exportandoFormato}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50 disabled:opacity-50"
          >
            <FileDown size={13} />
            {exportandoFormato ? "Generando..." : "Exportar formato"}
          </button>
          <button
            type="button"
            onClick={abrirImportacionDocentes}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50"
          >
            <Upload size={13} />
            Importar formato
          </button>
          <button
            type="button"
            onClick={() => void exportarListaDocentes()}
            disabled={exportandoExcel}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50 disabled:opacity-50"
          >
            <FileSpreadsheet size={13} />
            {exportandoExcel ? "Exportando..." : "Exportar docentes"}
          </button>
          <button
            type="button"
            onClick={() => setConfirmDeleteAll(true)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-semibold text-red-700 hover:bg-red-100 transition-colors"
            title="Eliminar todos los docentes para importar nuevamente sin duplicados"
          >
            <Trash2 size={13} />
            Eliminar todos los docentes
          </button>
          <input
            ref={importInputRef}
            type="file"
            accept=".xlsx,.xlsm"
            className="hidden"
            onChange={handleImportFileChange}
          />
          <button onClick={openCreate} className="rounded-xl px-4 py-2 text-sm font-semibold text-white" style={{ background: PRIMARY }}>
            + Nuevo docente
          </button>
        </div>

        <div className="mb-2 text-sm text-slate-500">
          {meta.total} docente{meta.total !== 1 ? "s" : ""} registrado{meta.total !== 1 ? "s" : ""}
        </div>
        {error ? <div className="mb-4 rounded-2xl bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div> : null}

        {loading ? (
          <div className="py-12 text-center text-sm text-slate-400">Cargando...</div>
        ) : rows.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50/70 px-4 py-12 text-center">
            <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-orange-100 text-[#dc661f]">
              <Upload size={22} />
            </div>
            <p className="text-sm font-bold text-slate-700 mb-1">No hay docentes registrados en la planta académica.</p>
            <p className="text-xs text-slate-400 mb-5 max-w-md mx-auto leading-relaxed">
              Podés importar la lista completa desde un archivo Excel (se crearán automáticamente sus accesos con su C.I. y código) o agregar docentes manualmente.
            </p>
            <div className="flex justify-center gap-3">
              <button
                onClick={abrirImportacionDocentes}
                className="inline-flex items-center gap-2 rounded-xl bg-[#dc661f] px-4 py-2.5 text-xs font-bold text-white hover:bg-[#c2570f] transition shadow-sm"
              >
                <Upload size={14} />
                Importar formato Excel
              </button>
              <button
                onClick={openCreate}
                className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-bold text-slate-700 hover:bg-slate-100 transition shadow-sm"
              >
                + Nuevo docente
              </button>
            </div>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-100">
                  <th className="py-3 pr-4 text-left text-xs font-black uppercase tracking-[0.12em] text-slate-400">Codigo</th>
                  <th className="py-3 pr-4 text-left text-xs font-black uppercase tracking-[0.12em] text-slate-400">Apellidos y Nombres</th>
                  <th className="py-3 pr-4 text-left text-xs font-black uppercase tracking-[0.12em] text-slate-400">C.I.</th>
                  <th className="py-3 pr-4 text-left text-xs font-black uppercase tracking-[0.12em] text-slate-400">Telefono</th>
                  <th className="py-3 pr-4 text-left text-xs font-black uppercase tracking-[0.12em] text-slate-400">Correo</th>
                  <th className="py-3 pr-4 text-left text-xs font-black uppercase tracking-[0.12em] text-slate-400">Usuario</th>
                  <th className="py-3 pr-4 text-left text-xs font-black uppercase tracking-[0.12em] text-slate-400">Estado</th>
                  <th className="py-3 text-right text-xs font-black uppercase tracking-[0.12em] text-slate-400">Acciones</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((item) => (
                  <tr key={item.id} className="border-b border-slate-50 hover:bg-slate-50">
                    <td className="py-3 pr-4 font-mono text-xs text-slate-500">{item.codigo_docente ?? "?"}</td>
                    <td className="py-3 pr-4 font-semibold text-slate-800">{item.apellidos} {item.nombres}</td>
                    <td className="py-3 pr-4 text-slate-600">
                      {item.cedula_identidad ?? "?"}
                      {item.emision_ci ? ` ${item.emision_ci}` : ""}
                    </td>
                    <td className="py-3 pr-4 text-slate-600">{item.phone ?? "?"}</td>
                    <td className="py-3 pr-4 text-xs text-slate-600">
                      {item.correo ? (
                        <span className="text-slate-700 font-medium">{item.correo}</span>
                      ) : (
                        <span className="text-slate-400 italic">Sin correo</span>
                      )}
                    </td>
                    <td className="py-3 pr-4">
                      {item.nombre_usuario
                        ? <span className="font-mono text-xs text-slate-700">{item.nombre_usuario}</span>
                        : <span className="text-xs text-red-400">Sin usuario</span>}
                    </td>
                    <td className="py-3 pr-4">
                      <span className="rounded-full px-2 py-0.5 text-xs font-semibold"
                        style={{ background: colorActivo(item.activo).bg, color: colorActivo(item.activo).text }}>
                        {item.activo ? "Activo" : "Inactivo"}
                      </span>
                    </td>
                    <td className="py-3 text-right flex justify-end gap-1 flex-wrap">
                      <button onClick={() => void abrirCredenciales(item)} className="inline-flex items-center gap-1 rounded-lg px-3 py-1 text-xs font-semibold text-violet-700 hover:bg-violet-50" title="Ver usuario y contraseña / cambiar contraseña">
                        <KeyRound size={12} /> Credenciales
                      </button>
                      <button onClick={() => openEdit(item)} className="rounded-lg px-3 py-1 text-xs font-semibold text-slate-600 hover:bg-slate-200">Editar</button>
                      <button onClick={() => void openMaterias(item)} className="rounded-lg px-3 py-1 text-xs font-semibold hover:bg-orange-50" style={{ color: PRIMARY }}>Ver materias</button>
                      <button onClick={() => { setDeleteError(""); setConfirmDelete(item); }} className="rounded-lg px-3 py-1 text-xs font-semibold text-red-500 hover:bg-red-50">Eliminar</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <PaginationControls
          page={page}
          totalPages={meta.total_pages}
          total={meta.total}
          onPrev={() => setPage((c) => Math.max(c - 1, 1))}
          onNext={() => setPage((c) => (c < meta.total_pages ? c + 1 : c))}
        />
      </div>

      {modalOpen ? (
        <div className="fixed inset-0 z-50 flex items-start sm:items-center justify-center overflow-y-auto bg-black/40 px-4 py-6">
          <div className="w-full max-w-lg rounded-3xl bg-white p-6 shadow-2xl sm:p-8">
            <h2 className="mb-6 text-lg font-bold text-slate-900">{editing ? "Editar docente" : "Nuevo docente"}</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div><label className={labelCls}>Nombres *</label><input className={inputCls} value={form.nombres} onChange={(e) => setForm((f) => ({ ...f, nombres: e.target.value }))} /></div>
              <div><label className={labelCls}>Apellidos *</label><input className={inputCls} value={form.apellidos} onChange={(e) => setForm((f) => ({ ...f, apellidos: e.target.value }))} /></div>
              <div>
                <label className={labelCls}>Código docente</label>
                <input
                  className={inputCls}
                  placeholder="DOC-001"
                  value={form.codigo_docente}
                  onChange={(e) => {
                    const cod = e.target.value.toUpperCase();
                    setForm((f) => ({ ...f, codigo_docente: cod }));
                  }}
                />
              </div>
              <div>
                <label className={labelCls}>Cédula de identidad *</label>
                <input
                  className={inputCls}
                  placeholder="Ej: 8392019"
                  value={form.cedula_identidad}
                  onChange={(e) => {
                    const ci = e.target.value.trim();
                    setForm((f) => ({ ...f, cedula_identidad: ci }));
                  }}
                />
              </div>
              <div><label className={labelCls}>Expedido</label><input className={inputCls} placeholder="Ej: CB, LP, OR" value={form.emision_ci} onChange={(e) => setForm((f) => ({ ...f, emision_ci: e.target.value }))} /></div>
              <div><label className={labelCls}>Teléfono</label><input className={inputCls} value={form.phone} onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))} /></div>
              <div>
                <label className={labelCls}>Correo de acceso *</label>
                <input className={inputCls} type="email" required value={form.correo} onChange={(e) => setForm((f) => ({ ...f, correo: e.target.value }))} />
              </div>
              <div><label className={labelCls}>Profesión</label><input className={inputCls} placeholder="Ej: Licenciado en Sistemas" value={form.profesion} onChange={(e) => setForm((f) => ({ ...f, profesion: e.target.value }))} /></div>
              <div>
                <label className={labelCls}>Usuario de acceso</label>
                <div className={`${inputCls} flex items-center bg-slate-50 text-slate-600`}>
                  {form.correo.trim().toLowerCase() || "Se usará el correo institucional"}
                </div>
                <p className="mt-1 text-[11px] text-slate-400">El usuario es el correo institucional; el docente solo podrá cambiar su contraseña en Mi perfil.</p>
              </div>
              {!editing ? (
                <div className="rounded-xl border border-sky-200 bg-sky-50 p-3 text-xs leading-relaxed text-sky-800">
                Acceso docente: correo institucional como usuario y contraseña inicial. Luego podrá cambiarla en Mi perfil.
                </div>
              ) : (
                <div className="flex items-center gap-3 pt-5">
                  <button type="button" onClick={() => setForm((f) => ({ ...f, activo: !f.activo }))}
                    className="relative inline-flex h-6 w-11 items-center rounded-full transition-colors"
                    style={{ background: form.activo ? PRIMARY : "#cbd5e1" }}>
                    <span className="inline-block h-4 w-4 transform rounded-full bg-white transition-transform"
                      style={{ transform: form.activo ? "translateX(22px)" : "translateX(2px)" }} />
                  </button>
                  <label className="text-sm font-semibold text-slate-700">{form.activo ? "Activo" : "Inactivo"}</label>
                </div>
              )}
            </div>
            {formError ? <p className="mt-4 text-sm text-red-600">{formError}</p> : null}
            <div className="mt-6 flex justify-end gap-3">
              <button onClick={closeModal} className="rounded-xl px-4 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-100">Cancelar</button>
              <button onClick={() => void handleSave()} disabled={saving} className="rounded-xl px-5 py-2 text-sm font-semibold text-white disabled:opacity-60" style={{ background: PRIMARY }}>
                {saving ? "Guardando..." : "Guardar"}
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {credDocente ? (
        <div className="fixed inset-0 z-50 flex items-start sm:items-center justify-center overflow-y-auto bg-black/40 px-4 py-6">
          <div className="w-full max-w-md rounded-3xl bg-white p-6 shadow-2xl sm:p-8">
            <div className="mb-4 flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-violet-50 text-violet-700">
                  <KeyRound size={18} />
                </div>
                <div>
                  <h2 className="text-lg font-bold text-slate-900">Credenciales del docente</h2>
                  <p className="text-xs font-semibold text-slate-500">
                    {credDocente.apellidos} {credDocente.nombres}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={cerrarCredenciales}
                disabled={guardandoPasswordModal}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600 disabled:opacity-40"
                title="Cerrar"
              >
                ✕
              </button>
            </div>

            {credLoading ? (
              <div className="py-6 text-center text-sm text-slate-400">Cargando credenciales...</div>
            ) : (
              <div className="space-y-4">
                <div className="space-y-3 rounded-2xl border border-slate-200 bg-slate-50 p-4 text-sm">
                  <div>
                    <p className="text-[10px] font-black uppercase tracking-wider text-slate-400">Usuario de acceso</p>
                    <p className="mt-0.5 break-all font-mono text-sm font-bold text-slate-800">
                      {credenciales?.usuario || credDocente.nombre_usuario || credDocente.correo || "—"}
                    </p>
                  </div>
                  <div>
                    <p className="text-[10px] font-black uppercase tracking-wider text-slate-400">Contraseña actual</p>
                    {credenciales?.password_visible ? (
                      <div className="mt-0.5 flex flex-wrap items-center gap-2">
                        <p className="break-all font-mono text-sm font-bold text-slate-800">
                          {verPasswordModal
                            ? credenciales.password_visible
                            : "•".repeat(Math.min(24, credenciales.password_visible.length))}
                        </p>
                        <button
                          type="button"
                          onClick={() => setVerPasswordModal((v) => !v)}
                          className="rounded-lg p-1 text-slate-400 hover:bg-slate-200 hover:text-slate-600"
                          title={verPasswordModal ? "Ocultar contraseña" : "Mostrar contraseña"}
                        >
                          {verPasswordModal ? <EyeOff size={14} /> : <Eye size={14} />}
                        </button>
                        <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
                          Inicial (correo institucional)
                        </span>
                      </div>
                    ) : (
                      <p className="mt-0.5 text-xs font-semibold text-amber-700">
                        Contraseña personalizada (no se puede mostrar por seguridad). Puedes asignar una nueva abajo.
                      </p>
                    )}
                  </div>
                </div>

                <div className="space-y-3">
                  <p className="text-xs font-black uppercase tracking-wider text-slate-500">
                    Asignar nueva contraseña
                  </p>
                  <input
                    type={verPasswordModal ? "text" : "password"}
                    className={inputCls}
                    placeholder="Nueva contraseña (mín. 4 caracteres)"
                    value={nuevaPassword}
                    onChange={(e) => setNuevaPassword(e.target.value)}
                    autoComplete="new-password"
                  />
                  <input
                    type={verPasswordModal ? "text" : "password"}
                    className={inputCls}
                    placeholder="Confirmar nueva contraseña"
                    value={confirmarPassword}
                    onChange={(e) => setConfirmarPassword(e.target.value)}
                    autoComplete="new-password"
                  />

                  {credError ? (
                    <p className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-semibold text-red-700">
                      {credError}
                    </p>
                  ) : null}
                  {credOk ? (
                    <p className="flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-700">
                      <CheckCircle2 size={14} /> {credOk}
                    </p>
                  ) : null}

                  <div className="flex flex-wrap justify-end gap-2 pt-1">
                    <button
                      type="button"
                      onClick={cerrarCredenciales}
                      disabled={guardandoPasswordModal}
                      className="rounded-xl px-4 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-100 disabled:opacity-50"
                    >
                      Cerrar
                    </button>
                    {credenciales?.correo ? (
                      <button
                        type="button"
                        onClick={() => void restablecerPasswordCorreo()}
                        disabled={guardandoPasswordModal}
                        className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-2 text-xs font-bold text-amber-700 hover:bg-amber-100 disabled:opacity-50"
                        title="La contraseña vuelve a ser el correo institucional"
                      >
                        Usar correo institucional
                      </button>
                    ) : null}
                    <button
                      type="button"
                      onClick={() => void cambiarPasswordManual()}
                      disabled={guardandoPasswordModal}
                      className="rounded-xl bg-violet-600 px-5 py-2 text-sm font-semibold text-white hover:bg-violet-700 disabled:opacity-60"
                    >
                      {guardandoPasswordModal ? "Guardando..." : "Guardar contraseña"}
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      ) : null}

      {confirmDelete ? (
        <div className="fixed inset-0 z-50 flex items-start sm:items-center justify-center overflow-y-auto bg-black/40 px-4 py-6">
          <div className="w-full max-w-sm rounded-3xl bg-white p-5 shadow-2xl sm:p-8">
            <h2 className="mb-2 text-lg font-bold text-slate-900">Eliminar docente</h2>
            <p className="mb-4 text-sm text-slate-600">Confirmas eliminar a <strong>{confirmDelete.apellidos} {confirmDelete.nombres}</strong>?</p>
            {deleteError ? <div className="mb-4 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{deleteError}</div> : null}
            <div className="flex justify-end gap-3">
              <button onClick={() => setConfirmDelete(null)} className="rounded-xl px-4 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-100">Cancelar</button>
              <button onClick={() => void handleDelete()} disabled={deleting} className="rounded-xl px-5 py-2 text-sm font-semibold text-white disabled:opacity-60" style={{ background: "#ef4444" }}>
                {deleting ? "Eliminando..." : "Eliminar"}
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {materiasModal ? (
        <div className="fixed inset-0 z-50 flex items-start sm:items-center justify-center overflow-y-auto bg-black/40 px-4 py-6">
          <div className="w-full max-w-xl rounded-3xl bg-white p-5 shadow-2xl sm:p-8">
            <div className="flex items-start justify-between gap-4 mb-3">
              <div>
                <h2 className="text-lg font-bold text-slate-900">Materias y Períodos del Docente</h2>
                <p className="text-sm font-semibold text-orange-600">
                  {materiasModal.apellidos} {materiasModal.nombres}
                  {materiasModal.correo ? <span className="text-xs font-normal text-slate-500 ml-2">({materiasModal.correo})</span> : null}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowAssignForm(!showAssignForm)}
                className="rounded-xl px-3.5 py-1.5 text-xs font-bold text-white shadow-sm transition-all"
                style={{ background: showAssignForm ? "#64748b" : PRIMARY }}
              >
                {showAssignForm ? "✕ Cancelar" : "+ Asignar Materia"}
              </button>
            </div>

            {/* Formulario desplegable para vincular nueva materia */}
            {showAssignForm && (
              <div className="mb-5 rounded-2xl border-2 border-orange-200 bg-orange-50/50 p-4">
                <p className="mb-3 text-xs font-black uppercase tracking-wider text-orange-800">
                  Asignar nueva materia a este profesor
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-3">
                  {/* Selector de Período */}
                  <div>
                    <label className={labelCls}>1. Período Académico</label>
                    <select
                      className={inputCls}
                      value={asigPeriodoId}
                      onChange={(e) => setAsigPeriodoId(e.target.value ? Number(e.target.value) : "")}
                    >
                      <option value="">— Elegir Período —</option>
                      {catalogoPeriodos.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.nombre} {p.actual ? "(Actual)" : ""}
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Selector de Carrera */}
                  <div>
                    <label className={labelCls}>2. Carrera</label>
                    <select
                      className={inputCls}
                      value={asigCarreraId}
                      onChange={(e) => setAsigCarreraId(e.target.value ? Number(e.target.value) : "")}
                    >
                      <option value="">— Todas las carreras —</option>
                      {catalogoCarreras.map((c) => (
                        <option key={c.id} value={c.id}>{c.nombre}</option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* Selector de Materia / Oferta */}
                <div className="mb-3">
                  <label className={labelCls}>3. Materia Ofertada (Turno y Grupo)</label>
                  {loadingOfertas ? (
                    <p className="py-2 text-xs text-slate-500">Buscando materias disponibles...</p>
                  ) : ofertasDisponibles.length === 0 ? (
                    <p className="rounded-xl bg-white/80 p-2 text-xs text-slate-500 border border-slate-200">
                      {asigPeriodoId
                        ? "No hay ofertas registradas para este período y carrera."
                        : "Selecciona primero un período arriba."}
                    </p>
                  ) : (
                    <select
                      className={inputCls}
                      value={asigOfertaId}
                      onChange={(e) => setAsigOfertaId(e.target.value ? Number(e.target.value) : "")}
                    >
                      <option value="">— Selecciona la materia a asignar —</option>
                      {ofertasDisponibles.map((o) => (
                        <option key={o.oferta_id} value={o.oferta_id}>
                          {o.asignatura_nombre} 
                          {o.nivel_nombre ? ` (${o.nivel_nombre})` : ""}
                          {o.turno_nombre ? ` · Turno: ${o.turno_nombre}` : ""}
                          {o.grupo_nombre ? ` (Grupo ${o.grupo_nombre})` : ""}
                          {o.docente_nombre ? ` · Docente actual: ${o.docente_nombre}` : " · (Sin docente)"}
                        </option>
                      ))}
                    </select>
                  )}
                </div>

                {asignacionMsg && (
                  <p className="mb-2 text-xs font-semibold text-red-600">{asignacionMsg}</p>
                )}

                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setShowAssignForm(false)}
                    className="rounded-xl px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-white"
                  >
                    Cerrar
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleAsignarMateria()}
                    disabled={savingAsignacion || !asigOfertaId}
                    className="rounded-xl px-4 py-1.5 text-xs font-bold text-white shadow transition-all disabled:opacity-50"
                    style={{ background: PRIMARY }}
                  >
                    {savingAsignacion ? "Guardando..." : "Confirmar Asignación"}
                  </button>
                </div>
              </div>
            )}

            {/* Listado de materias asignadas */}
            <p className="mb-2 text-xs font-black uppercase tracking-wider text-slate-400">
              Materias asignadas a este docente ({materiasData.length})
            </p>

            {materiasLoading ? (
              <p className="py-6 text-center text-sm text-slate-400">Cargando materias...</p>
            ) : materiasData.length === 0 ? (
              <div className="rounded-2xl bg-slate-50 border border-slate-100 p-6 text-center">
                <p className="text-sm font-semibold text-slate-600 mb-1">Este docente aún no tiene materias asignadas.</p>
                <p className="text-xs text-slate-400 mb-3">Haz clic en "+ Asignar Materia" arriba para asignarle sus materias y período.</p>
                <button
                  type="button"
                  onClick={() => setShowAssignForm(true)}
                  className="rounded-xl px-4 py-2 text-xs font-bold text-white"
                  style={{ background: PRIMARY }}
                >
                  + Asignar primera materia
                </button>
              </div>
            ) : (
              <div className="max-h-72 overflow-y-auto space-y-2 pr-1">
                {materiasData.map((a) => (
                  <div
                    key={a.id}
                    className="flex items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-slate-50/60 p-3.5 hover:bg-slate-50 transition-colors"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-bold text-slate-800 truncate">{a.asignatura_nombre ?? "Materia sin nombre"}</p>
                      <p className="text-xs text-slate-500 font-medium">
                        {a.carrera_nombre ?? "Carrera"} {a.periodo_nombre ? `· ${a.periodo_nombre}` : ""}
                      </p>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <span
                        className="rounded-full px-2.5 py-0.5 text-[11px] font-bold"
                        style={{ background: colorActivo(a.activo).bg, color: colorActivo(a.activo).text }}
                      >
                        {a.activo ? "Activa" : "Inactiva"}
                      </span>
                      <button
                        type="button"
                        onClick={() => void handleDesasignarMateria(a.id)}
                        className="rounded-xl border border-red-200 bg-red-50 px-2.5 py-1 text-xs font-bold text-red-600 hover:bg-red-100 transition-colors"
                        title="Desvincular materia"
                      >
                        Quitar
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            <div className="mt-5 flex justify-end">
              <button
                type="button"
                onClick={() => setMateriasModal(null)}
                className="rounded-xl px-5 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-100"
              >
                Cerrar
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {/* Modal de importación de docentes desde Excel */}
      {importModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">
          <div className="w-full max-w-lg rounded-3xl bg-white p-6 shadow-2xl">
            <div className="mb-4 flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-orange-100 text-[#dc661f]">
                  <FileSpreadsheet size={20} />
                </div>
                <div>
                  <h3 className="text-base font-black text-slate-900">Importar docentes desde Excel</h3>
                  <p className="text-[11px] text-slate-500">Usá el archivo .xlsx generado con “Exportar formato”.</p>
                </div>
              </div>
              <button
                type="button"
                onClick={cerrarImportacionDocentes}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                ×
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
                    {importResult.creados} de {importResult.total} docentes importados correctamente.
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
                  onClick={cerrarImportacionDocentes}
                  className="w-full rounded-xl bg-[#dc661f] px-4 py-2.5 text-sm font-bold text-white hover:bg-[#c2570f] transition"
                >
                  Cerrar
                </button>
              </div>
            ) : importando ? (
              <div className="space-y-4 py-2">
                <div className="rounded-2xl border border-orange-200 bg-gradient-to-br from-orange-50 via-white to-amber-50 p-5 shadow-inner">
                  <div className="flex items-center justify-between mb-3">
                    <div className="flex items-center gap-2.5">
                      <div className="h-9 w-9 rounded-xl bg-orange-100 flex items-center justify-center text-[#dc661f]">
                        <Loader2 className="h-5 w-5 animate-spin" />
                      </div>
                      <div>
                        <p className="text-xs font-black text-slate-800">Registrando docentes en el sistema</p>
                        <p className="text-[11px] font-medium text-[#dc661f]">{importPhase}</p>
                      </div>
                    </div>
                    <span className="text-lg font-black text-[#dc661f] font-mono">{Math.round(importProgress)}%</span>
                  </div>

                  {/* Barra de progreso animada */}
                  <div className="h-3 w-full rounded-full bg-slate-100 overflow-hidden p-0.5 border border-slate-200 shadow-inner">
                    <div
                      className="h-full rounded-full transition-all duration-300 ease-out shadow-sm"
                      style={{
                        width: `${importProgress}%`,
                        background: "linear-gradient(90deg, #dc661f 0%, #f97316 50%, #ea580c 100%)",
                      }}
                    />
                  </div>

                  <div className="mt-3 flex items-center justify-between text-[11px] text-slate-500">
                    <span className="flex items-center gap-1.5 font-medium">
                      <span className="inline-block h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
                      Procesando archivo ({importFile?.name})
                    </span>
                    <span className="font-mono font-semibold text-slate-600 bg-slate-100 px-2 py-0.5 rounded-md">
                      {importSeconds}s transcurridos
                    </span>
                  </div>
                </div>

                <div className="rounded-xl border border-blue-200 bg-blue-50/70 p-3 text-[11px] leading-relaxed text-blue-800">
                  ⚡ <strong>Acceso docente:</strong> Ingresará con su correo institucional como usuario; la contraseña inicial será ese mismo correo y podrá cambiarla en Mi perfil.
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                  <p className="truncate text-xs font-semibold text-slate-700">{importFile?.name}</p>
                  <p className="mt-0.5 text-[11px] text-slate-500">
                    {importFile ? `${(importFile.size / 1024).toFixed(1)} KB` : ""}
                  </p>
                </div>

                <div className="rounded-xl border border-emerald-200 bg-emerald-50/80 p-3 text-[11px] leading-relaxed text-emerald-900">
                  ✨ <strong>Carga inteligente:</strong> Se registrarán y actualizarán las fichas docentes. Para ingresar, cada docente necesita un correo institucional válido; su usuario y contraseña inicial serán ese correo.
                </div>

                {importError && (
                  <p className="rounded-lg bg-red-50 px-3 py-2 text-[12px] font-semibold text-red-700">
                    {importError}
                  </p>
                )}

                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={cerrarImportacionDocentes}
                    className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-600 hover:bg-slate-50"
                  >
                    Cancelar
                  </button>
                  <button
                    type="button"
                    onClick={() => void importarDocentes()}
                    disabled={!importFile}
                    className="inline-flex items-center gap-2 rounded-xl bg-[#dc661f] px-4 py-2.5 text-sm font-bold text-white hover:bg-[#c2570f] transition disabled:opacity-50"
                  >
                    <Upload size={14} />
                    Iniciar importación
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {confirmDeleteAll && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center gap-3 text-red-600 mb-4">
              <div className="rounded-full bg-red-100 p-2.5">
                <AlertTriangle size={24} />
              </div>
              <div>
                <h3 className="font-bold text-slate-900 text-base">¿Eliminar todos los docentes?</h3>
                <p className="text-xs text-slate-500">Acción de limpieza de datos</p>
              </div>
            </div>
            <p className="text-sm text-slate-600 mb-3 leading-relaxed">
              Esta acción eliminará <strong>todas las fichas de docentes</strong> y los usuarios con rol <strong>Docente</strong> de la base de datos para que puedas importar la lista actualizada sin que ocurran errores de doble registro o cédula/código duplicado.
            </p>
            <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 mb-5 text-xs text-amber-800 leading-relaxed">
              ⚠️ <strong>Atención:</strong> Esta acción no se puede deshacer. Se recomienda tener a mano tu archivo Excel actualizado de docentes antes de proceder.
            </div>
            <div className="flex justify-end gap-3">
              <button
                type="button"
                disabled={deletingAll}
                onClick={() => setConfirmDeleteAll(false)}
                className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-50 disabled:opacity-50"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={deletingAll}
                onClick={() => void handleDeleteAll()}
                className="inline-flex items-center gap-2 rounded-xl bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-700 disabled:opacity-50 shadow-sm"
              >
                {deletingAll ? (
                  <>
                    <Loader2 size={14} className="animate-spin" />
                    Eliminando docentes...
                  </>
                ) : (
                  <>
                    <Trash2 size={14} />
                    Sí, eliminar todos
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      <Toast toast={toast} />
    </>
  );
}

// =============================================================================
// TAB 2 – USUARIOS DEL SISTEMA
// =============================================================================
type ModalMode = "create" | "edit" | "password" | "delete" | null;

function TabUsuarios() {
  const [rows, setRows]   = useState<Usuario[]>([]);
  const [meta, setMeta]   = useState<PageMeta>(defaultMeta);
  const [page, setPage]   = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [searchDebounced, setSearchDebounced] = useState("");
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [roles, setRoles] = useState<Rol[]>([]);
  const [modalMode, setModalMode] = useState<ModalMode>(null);
  const [selected, setSelected]   = useState<Usuario | null>(null);

  const [createForm, setCreateForm] = useState({ nombre_usuario: "", nombre_completo: "", correo: "", password: "", rol_id: "" });
  const [editForm, setEditForm]     = useState({ nombre_completo: "", correo: "", rol_id: "" });
  const [passwordForm, setPasswordForm] = useState({ password: "" });
  const [saving, setSaving]   = useState(false);
  const [formError, setFormError] = useState("");
  const { toast, showToast } = useToast();

  const load = async (p: number) => {
    setLoading(true); setError("");
    try {
      const res = await fetchUsuarios({ page: p, pageSize: 20, search: searchDebounced || undefined });
      setRows(res.items); setMeta(res.meta);
    } catch { setError("No se pudieron cargar los usuarios."); }
    finally { setLoading(false); }
  };

  useEffect(() => { void fetchRoles().then(setRoles).catch(() => setRoles([])); }, []);
  useEffect(() => { void load(1); setPage(1); }, [searchDebounced]);
  useEffect(() => { if (page !== 1) void load(page); }, [page]);

  const handleSearch = (val: string) => {
    setSearch(val);
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => setSearchDebounced(val), 350);
  };

  const openCreate   = () => { setCreateForm({ nombre_usuario: "", nombre_completo: "", correo: "", password: "", rol_id: roles[0]?.id.toString() ?? "" }); setFormError(""); setModalMode("create"); };
  const openEdit     = (u: Usuario) => { setSelected(u); setEditForm({ nombre_completo: u.nombre_completo, correo: u.correo ?? "", rol_id: u.rol_id?.toString() ?? "" }); setFormError(""); setModalMode("edit"); };
  const openPassword = (u: Usuario) => { setSelected(u); setPasswordForm({ password: "" }); setFormError(""); setModalMode("password"); };
  const openDelete   = (u: Usuario) => { setSelected(u); setFormError(""); setModalMode("delete"); };
  const closeModal   = () => { setModalMode(null); setSelected(null); setFormError(""); };

  const handleCreate = async () => {
    if (!createForm.nombre_usuario.trim() || !createForm.nombre_completo.trim() || !createForm.password || !createForm.rol_id) { setFormError("Usuario, nombre, contraseña y rol son obligatorios."); return; }
    setSaving(true); setFormError("");
    try {
      await createUsuario({ nombre_usuario: createForm.nombre_usuario.trim(), nombre_completo: createForm.nombre_completo.trim(), correo: createForm.correo.trim() || null, password: createForm.password, rol_id: Number(createForm.rol_id) });
      closeModal(); setPage(1); void load(1); showToast("Usuario creado correctamente");
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { detail?: string } } })?.response?.data?.detail;
      setFormError(msg ?? "Error al crear el usuario.");
    } finally { setSaving(false); }
  };

  const handleEdit = async () => {
    if (!editForm.nombre_completo.trim()) { setFormError("El nombre completo es obligatorio."); return; }
    setSaving(true); setFormError("");
    try {
      await updateUsuario(selected!.id, { nombre_completo: editForm.nombre_completo.trim(), correo: editForm.correo.trim() || null, rol_id: editForm.rol_id ? Number(editForm.rol_id) : null });
      closeModal(); void load(page); showToast("Usuario actualizado");
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { detail?: string } } })?.response?.data?.detail;
      setFormError(msg ?? "Error al actualizar.");
    } finally { setSaving(false); }
  };

  const handlePassword = async () => {
    if (passwordForm.password.length < 4) { setFormError("La contraseña debe tener al menos 4 caracteres."); return; }
    setSaving(true); setFormError("");
    try { await cambiarPasswordUsuario(selected!.id, passwordForm.password); closeModal(); showToast("Contraseña actualizada"); }
    catch (err: unknown) {
      const msg = (err as { response?: { data?: { detail?: string } } })?.response?.data?.detail;
      setFormError(msg ?? "Error al cambiar la contraseña.");
    } finally { setSaving(false); }
  };

  const handleToggleActivo = async (u: Usuario) => {
    try { await toggleUsuarioActivo(u.id, !u.activo); void load(page); showToast(u.activo ? "Usuario suspendido" : "Usuario activado"); }
    catch (err: unknown) {
      const msg = (err as { response?: { data?: { detail?: string } } })?.response?.data?.detail;
      setError(msg ?? "Error al cambiar estado.");
    }
  };

  const handleDelete = async () => {
    if (!selected) return;
    setSaving(true);
    try { await deleteUsuario(selected.id); closeModal(); void load(page); showToast("Usuario eliminado"); }
    catch (err: unknown) {
      const msg = (err as { response?: { data?: { detail?: string } } })?.response?.data?.detail;
      setFormError(msg ?? "No se pudo eliminar el usuario.");
    } finally { setSaving(false); }
  };

  const fieldCls = "w-full rounded-xl border border-slate-200 px-4 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-orange-400";

  return (
    <>
      <div className="panel p-6">
        <div className="mb-5 flex flex-wrap items-center gap-2">
          <input type="text" className="rounded-xl border border-slate-200 px-4 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-orange-200 w-64"
            placeholder="Buscar por usuario o nombre..." value={search} onChange={(e) => handleSearch(e.target.value)} />
          {search ? <button onClick={() => { setSearch(""); setSearchDebounced(""); }} className="text-xs font-semibold text-slate-400 hover:text-slate-600">Limpiar</button> : null}
          <div className="ml-auto">
            <button onClick={openCreate} className="rounded-xl px-4 py-2 text-sm font-semibold text-white" style={{ background: PRIMARY }}>+ Nuevo usuario</button>
          </div>
        </div>

        {!loading && <p className="mb-3 text-xs text-slate-400">{meta.total === 0 ? "Sin resultados" : `${meta.total} usuario${meta.total !== 1 ? "s" : ""}`}</p>}
        {error ? <div className="mb-4 rounded-2xl bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div> : null}

        {loading ? (
          <div className="py-12 text-center text-sm text-slate-400">Cargando...</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full text-left text-sm">
              <thead className="text-xs uppercase tracking-[0.18em] text-slate-500">
                <tr>
                  <th className="pb-3 pr-6">Usuario</th>
                  <th className="pb-3 pr-6">Nombre completo</th>
                  <th className="pb-3 pr-6">Correo</th>
                  <th className="pb-3 pr-6">Rol</th>
                  <th className="pb-3 pr-6">Estado</th>
                  <th className="pb-3"></th>
                </tr>
              </thead>
              <tbody>
                {rows.map((u) => {
                  const rolMeta = ROL_DESC[u.rol_codigo ?? ""];
                  return (
                    <tr key={u.id} className="border-t border-slate-100">
                      <td className="py-4 pr-6 font-mono text-sm font-semibold text-orange-600">{u.nombre_usuario}</td>
                      <td className="py-4 pr-6 text-slate-900">{u.nombre_completo}</td>
                      <td className="py-4 pr-6 text-slate-500 text-xs">{u.correo ?? "?"}</td>
                      <td className="py-4 pr-6">
                        <span className="rounded-full px-2 py-0.5 text-xs font-semibold"
                          style={rolMeta ? { background: rolMeta.bg, color: rolMeta.color } : { background: "#f1f5f9", color: "#64748b" }}>
                          {rolMeta?.label ?? u.rol_nombre ?? "?"}
                        </span>
                      </td>
                      <td className="py-4 pr-6">
                        <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${u.activo ? "bg-emerald-50 text-emerald-700" : "bg-red-50 text-red-600"}`}>
                          {u.activo ? "Activo" : "Suspendido"}
                        </span>
                      </td>
                      <td className="py-4">
                        <div className="flex justify-end gap-2">
                          <button onClick={() => openEdit(u)} className="rounded-lg px-3 py-1 text-xs font-semibold text-slate-600 hover:bg-slate-100">Editar</button>
                          {u.rol_codigo !== "DOCENTE" && (
                            <button onClick={() => openPassword(u)} className="rounded-lg px-3 py-1 text-xs font-semibold text-sky-600 hover:bg-sky-50">Contraseña</button>
                          )}
                          <button onClick={() => void handleToggleActivo(u)} className={`rounded-lg px-3 py-1 text-xs font-semibold ${u.activo ? "text-amber-600 hover:bg-amber-50" : "text-emerald-600 hover:bg-emerald-50"}`}>
                            {u.activo ? "Suspender" : "Activar"}
                          </button>
                          <button onClick={() => openDelete(u)} className="rounded-lg px-3 py-1 text-xs font-semibold text-red-500 hover:bg-red-50">Eliminar</button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {!loading && rows.length === 0 && !error ? (
          <div className="rounded-2xl bg-slate-50 px-4 py-8 text-center text-sm text-slate-500">No hay usuarios registrados.</div>
        ) : null}

        <PaginationControls page={page} totalPages={meta.total_pages} total={meta.total}
          onPrev={() => setPage((c) => Math.max(c - 1, 1))}
          onNext={() => setPage((c) => (c < meta.total_pages ? c + 1 : c))} />
      </div>

      {modalMode === "create" ? (
        <div className="fixed inset-0 z-50 flex items-start sm:items-center justify-center overflow-y-auto bg-black/40 px-4 py-6">
          <div className="w-full max-w-md rounded-3xl bg-white p-6 shadow-2xl sm:p-8">
            <h2 className="mb-6 text-lg font-bold text-slate-900">Nuevo usuario</h2>
            <div className="flex flex-col gap-4">
              <div><label className={labelCls}>Usuario (login)</label><input className={fieldCls} placeholder="maria.garcia" value={createForm.nombre_usuario} onChange={(e) => setCreateForm((f) => ({ ...f, nombre_usuario: e.target.value }))} /></div>
              <div><label className={labelCls}>Nombre completo</label><input className={fieldCls} placeholder="Maria Garcia" value={createForm.nombre_completo} onChange={(e) => setCreateForm((f) => ({ ...f, nombre_completo: e.target.value }))} /></div>
              <div><label className={labelCls}>Correo (opcional)</label><input type="email" className={fieldCls} value={createForm.correo} onChange={(e) => setCreateForm((f) => ({ ...f, correo: e.target.value }))} /></div>
              <div><label className={labelCls}>Contraseña inicial</label><input type="password" className={fieldCls} placeholder="Mín. 4 caracteres" value={createForm.password} onChange={(e) => setCreateForm((f) => ({ ...f, password: e.target.value }))} /></div>
              <div>
                <label className={labelCls}>Rol</label>
                <select className={fieldCls} value={createForm.rol_id} onChange={(e) => setCreateForm((f) => ({ ...f, rol_id: e.target.value }))}>
                  <option value="">Seleccionar rol</option>
                  {roles.map((r) => <option key={r.id} value={r.id}>{ROL_DESC[r.nombre]?.label ?? r.nombre}</option>)}
                </select>
                {createForm.rol_id && (() => {
                  const rol = roles.find((r) => String(r.id) === createForm.rol_id);
                  const desc = rol ? ROL_DESC[rol.nombre] : null;
                  return desc ? <div className="mt-2 rounded-xl px-3 py-2 text-xs font-semibold" style={{ background: desc.bg, color: desc.color }}>{desc.label}</div> : null;
                })()}
              </div>
            </div>
            {formError ? <p className="mt-4 text-sm text-red-600">{formError}</p> : null}
            <div className="mt-6 flex justify-end gap-3">
              <button onClick={closeModal} className="rounded-xl px-4 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-100">Cancelar</button>
              <button onClick={() => void handleCreate()} disabled={saving} className="rounded-xl px-5 py-2 text-sm font-semibold text-white disabled:opacity-60" style={{ background: PRIMARY }}>
                {saving ? "Guardando..." : "Guardar"}
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {modalMode === "edit" && selected ? (
        <div className="fixed inset-0 z-50 flex items-start sm:items-center justify-center overflow-y-auto bg-black/40 px-4 py-6">
          <div className="w-full max-w-md rounded-3xl bg-white p-6 shadow-2xl sm:p-8">
            <h2 className="mb-1 text-lg font-bold text-slate-900">Editar usuario</h2>
            <p className="mb-5 font-mono text-xs text-slate-400">{selected.nombre_usuario}</p>
            <div className="flex flex-col gap-4">
              <div><label className={labelCls}>Nombre completo</label><input className={fieldCls} value={editForm.nombre_completo} onChange={(e) => setEditForm((f) => ({ ...f, nombre_completo: e.target.value }))} /></div>
              <div><label className={labelCls}>Correo (opcional)</label><input type="email" className={fieldCls} value={editForm.correo} onChange={(e) => setEditForm((f) => ({ ...f, correo: e.target.value }))} /></div>
              <div>
                <label className={labelCls}>Rol</label>
                <select className={fieldCls} value={editForm.rol_id} onChange={(e) => setEditForm((f) => ({ ...f, rol_id: e.target.value }))}>
                  <option value="">Sin rol</option>
                  {roles.map((r) => <option key={r.id} value={r.id}>{ROL_DESC[r.nombre]?.label ?? r.nombre}</option>)}
                </select>
              </div>
            </div>
            {formError ? <p className="mt-4 text-sm text-red-600">{formError}</p> : null}
            <div className="mt-6 flex justify-end gap-3">
              <button onClick={closeModal} className="rounded-xl px-4 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-100">Cancelar</button>
              <button onClick={() => void handleEdit()} disabled={saving} className="rounded-xl px-5 py-2 text-sm font-semibold text-white disabled:opacity-60" style={{ background: PRIMARY }}>
                {saving ? "Guardando..." : "Guardar"}
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {modalMode === "password" && selected ? (
        <div className="fixed inset-0 z-50 flex items-start sm:items-center justify-center overflow-y-auto bg-black/40 px-4 py-6">
          <div className="w-full max-w-sm rounded-3xl bg-white p-5 shadow-2xl sm:p-8">
            <h2 className="mb-1 text-lg font-bold text-slate-900">Cambiar contraseña</h2>
            <p className="mb-5 text-xs text-slate-400">Usuario: <span className="font-mono font-semibold">{selected.nombre_usuario}</span></p>
            <div><label className={labelCls}>Nueva contraseña</label><input type="password" className={fieldCls} placeholder="Mín. 4 caracteres" value={passwordForm.password} onChange={(e) => setPasswordForm({ password: e.target.value })} /></div>
            {formError ? <p className="mt-4 text-sm text-red-600">{formError}</p> : null}
            <div className="mt-6 flex justify-end gap-3">
              <button onClick={closeModal} className="rounded-xl px-4 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-100">Cancelar</button>
              <button onClick={() => void handlePassword()} disabled={saving} className="rounded-xl px-5 py-2 text-sm font-semibold text-white disabled:opacity-60" style={{ background: PRIMARY }}>
                {saving ? "Cambiando..." : "Cambiar"}
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {modalMode === "delete" && selected ? (
        <div className="fixed inset-0 z-50 flex items-start sm:items-center justify-center overflow-y-auto bg-black/40 px-4 py-6">
          <div className="w-full max-w-sm rounded-3xl bg-white p-5 shadow-2xl sm:p-8">
            <h2 className="mb-2 text-lg font-bold text-slate-900">Eliminar usuario</h2>
            <p className="mb-6 text-sm text-slate-600">Confirmas eliminar a <strong>{selected.nombre_completo}</strong> (<span className="font-mono">{selected.nombre_usuario}</span>)?</p>
            {formError ? <p className="mb-4 text-sm text-red-600">{formError}</p> : null}
            <div className="flex justify-end gap-3">
              <button onClick={closeModal} className="rounded-xl px-4 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-100">Cancelar</button>
              <button onClick={() => void handleDelete()} disabled={saving} className="rounded-xl px-5 py-2 text-sm font-semibold text-white disabled:opacity-60" style={{ background: "#ef4444" }}>
                {saving ? "Eliminando..." : "Eliminar"}
              </button>
            </div>
          </div>
        </div>
      ) : null}

      <Toast toast={toast} />
    </>
  );
}

// =============================================================================
// PAGINA PRINCIPAL  (con pestanas)
// =============================================================================
type Tab = "docentes" | "usuarios";

export function DocentesPage() {
  const [tab, setTab] = useState<Tab>("docentes");

  return (
    <section>
      <PageHeader
        eyebrow="Gestión de Personal"
        title="Docentes y Usuarios"
        description="Administra la planta docente y los accesos al sistema en un solo lugar."
      />

      {/* Tabs */}
      <div className="mb-5 flex gap-4">
        {(
          [
            { id: "docentes" as Tab, label: "Planta Docente",        icon: "diploma", desc: "Fichas académicas, materias asignadas y credenciales del Portal Docente." },
            { id: "usuarios" as Tab, label: "Usuarios del Sistema",   icon: "lock",    desc: "Cuentas de acceso al sistema (secretarias, administradores, cajeras)." },
          ] as const
        ).map((t) => (
          <button
            key={t.id}
            onClick={() => setTab(t.id)}
            className="flex-1 max-w-sm rounded-2xl border px-5 py-4 text-left transition-all"
            style={
              tab === t.id
                ? { background: PRIMARY, borderColor: PRIMARY, color: "#fff", boxShadow: "0 4px 20px rgba(220,102,31,.3)" }
                : { background: "#fff", borderColor: "#e2e8f0", color: "#64748b" }
            }
          >
            <div className="mb-1 text-sm font-bold">{t.label}</div>
            <p className="text-xs leading-relaxed opacity-80">{t.desc}</p>
          </button>
        ))}
      </div>

      {/* Info banner */}
      <div className="mb-5 rounded-2xl border border-sky-200 bg-sky-50 px-5 py-3 text-xs text-sky-700">
        <strong>Acceso docente:</strong> Debe ingresar con su correo institucional como usuario. La contraseña inicial es ese mismo correo y el docente puede cambiarla en su panel Mi perfil.
      </div>

      {tab === "docentes" ? <TabDocentes /> : <TabUsuarios />}
    </section>
  );
}
