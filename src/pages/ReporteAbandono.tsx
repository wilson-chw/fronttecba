import { useState, useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import {
  ArrowLeft,
  Calendar,
  CheckCircle2,
  FileText,
  GraduationCap,
  Image as ImageIcon,
  Search,
  Trash2,
  UploadCloud,
  UserCheck,
  UserMinus,
  X,
  AlertCircle,
  Building2,
  Clock,
  IdCard,
} from "lucide-react";
import { fetchEstudiantes, fetchInscripcionesEstudiante } from "../api/client";
import type { Estudiante, Matriculacion } from "../types/api";

type ModalidadTipo = "Anual" | "Semestral" | "Modular";
type NuevoEstadoTipo = "ABANDONO" | "RETIRADO" | "INACTIVO" | "LICENCIA";

const CAUSAS_ABANDONO = [
  "trabajo",
  "familiar",
  "viaje",
  "salud",
  "sin motivo",
  "carta de licencia",
  "económico",
  "tiempo",
  "otra carrera",
  "otros motivos",
  "nivelación",
  "No hizo toma de materia",
  "Reprobado",
];

export function ReporteAbandonoPage() {
  const navigate = useNavigate();

  // 1. Modalidad
  const [modalidad, setModalidad] = useState<ModalidadTipo>("Semestral");

  // 2. Búsqueda y Estudiante Seleccionado
  const [searchTerm, setSearchTerm] = useState("");
  const [buscando, setBuscando] = useState(false);
  const [sugerencias, setSugerencias] = useState<Estudiante[]>([]);
  const [mostrarDropdown, setMostrarDropdown] = useState(false);
  const [estudianteSeleccionado, setEstudianteSeleccionado] = useState<Estudiante | null>(null);
  const [matriculaActual, setMatriculaActual] = useState<Matriculacion | null>(null);
  const [cargandoDetalle, setCargandoDetalle] = useState(false);

  // 3. Nuevo estado
  const [nuevoEstado, setNuevoEstado] = useState<NuevoEstadoTipo>("ABANDONO");

  // 4. Fecha de abandono
  const [fechaAbandono, setFechaAbandono] = useState(() => {
    return new Date().toISOString().split("T")[0];
  });

  // 5. Causa y Observaciones
  const [causa, setCausa] = useState("");
  const [observacion, setObservacion] = useState("");

  // 6. Archivo / Carta física firmada
  const [archivo, setArchivo] = useState<File | null>(null);
  const [archivoPreview, setArchivoPreview] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // 7. Estado del modal de éxito (prototipo visual)
  const [showExitoModal, setShowExitoModal] = useState(false);
  const [errorValidacion, setErrorValidacion] = useState<string | null>(null);

  // Búsqueda en tiempo real (debounce 300ms)
  useEffect(() => {
    if (!searchTerm.trim() || estudianteSeleccionado) {
      setSugerencias([]);
      setMostrarDropdown(false);
      return;
    }

    const timer = setTimeout(async () => {
      setBuscando(true);
      try {
        const resp = await fetchEstudiantes({
          page: 1,
          pageSize: 8,
          search: searchTerm.trim(),
        });
        setSugerencias(resp.items || []);
        setMostrarDropdown(true);
      } catch (err) {
        console.error("Error al buscar estudiantes:", err);
      } finally {
        setBuscando(false);
      }
    }, 300);

    return () => clearTimeout(timer);
  }, [searchTerm, estudianteSeleccionado]);

  // Al seleccionar un estudiante, cargamos su última matrícula / nivel
  const handleSelectEstudiante = async (est: Estudiante) => {
    setEstudianteSeleccionado(est);
    setSearchTerm(est.cedula_identidad ? `${est.cedula_identidad} ${est.emision_ci || ""}`.trim() : est.nombre_completo);
    setMostrarDropdown(false);
    setErrorValidacion(null);

    // Intentar deducir la modalidad del estudiante si tiene carrera
    if (est.carrera_nombre) {
      const lower = est.carrera_nombre.toLowerCase();
      if (lower.includes("modular")) setModalidad("Modular");
      else if (lower.includes("anual")) setModalidad("Anual");
      else setModalidad("Semestral");
    }

    // Cargar matrícula activa para saber curso/semestre y período
    setCargandoDetalle(true);
    try {
      const matriculas = await fetchInscripcionesEstudiante(est.id);
      if (matriculas && matriculas.length > 0) {
        // Tomar la más reciente
        setMatriculaActual(matriculas[0]);
      } else {
        setMatriculaActual(null);
      }
    } catch {
      setMatriculaActual(null);
    } finally {
      setCargandoDetalle(false);
    }
  };

  const handleLimpiarEstudiante = () => {
    setEstudianteSeleccionado(null);
    setMatriculaActual(null);
    setSearchTerm("");
    setSugerencias([]);
    setMostrarDropdown(false);
  };

  // Manejo de archivo / carta
  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setArchivo(file);
    if (file.type.startsWith("image/")) {
      const reader = new FileReader();
      reader.onload = (event) => {
        setArchivoPreview(event.target?.result as string);
      };
      reader.readAsDataURL(file);
    } else {
      setArchivoPreview(null);
    }
  };

  const handleRemoveFile = () => {
    setArchivo(null);
    setArchivoPreview(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  // Enviar / Confirmar (Prototipo visual)
  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    if (!estudianteSeleccionado) {
      setErrorValidacion("Por favor busca y selecciona un estudiante por Cédula de Identidad o Nombre.");
      return;
    }
    if (!causa) {
      setErrorValidacion("Debe seleccionar una causa de abandono.");
      return;
    }

    setErrorValidacion(null);
    setShowExitoModal(true);
  };

  const handleReiniciarFormulario = () => {
    setShowExitoModal(false);
    handleLimpiarEstudiante();
    setCausa("");
    setObservacion("");
    handleRemoveFile();
    setNuevoEstado("ABANDONO");
  };

  return (
    <div className="min-h-screen bg-slate-50/50 py-8 px-4 sm:px-6 lg:px-8">
      <div className="max-w-3xl mx-auto">
        {/* Encabezado Institucional idéntico a la imagen de referencia */}
        <div className="text-center mb-6">
          <p className="text-sm font-semibold tracking-wide text-slate-500 uppercase">
            TECNOLÓGICO BOLIVIANO ALEMÁN
          </p>
          <div className="h-0.5 w-full bg-gradient-to-r from-transparent via-amber-400 to-transparent mt-2 mb-6" />
        </div>

        {/* Botón Volver */}
        <div className="mb-4">
          <button
            type="button"
            onClick={() => navigate(-1)}
            className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full border border-slate-300 bg-white text-xs font-semibold text-slate-700 shadow-sm hover:bg-slate-100 hover:text-slate-900 transition-colors"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Volver
          </button>
        </div>

        {/* Tarjeta Principal */}
        <div className="bg-white rounded-2xl border border-slate-200/90 shadow-sm overflow-hidden p-6 sm:p-8">
          {/* Título de la sección con icono */}
          <div className="flex items-center justify-center gap-2.5 pb-6 border-b border-slate-100 mb-6">
            <div className="p-2 rounded-xl bg-rose-50 text-rose-600">
              <UserMinus className="h-6 w-6 stroke-[2.2]" />
            </div>
            <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
              Reporte de Abandono
            </h1>
          </div>

          <form onSubmit={handleSubmit} className="space-y-6">
            {/* 1. Modalidad */}
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-2">
                Modalidad
              </label>
              <div className="grid grid-cols-3 gap-2.5">
                {(["Anual", "Semestral", "Modular"] as ModalidadTipo[]).map((m) => {
                  const activa = modalidad === m;
                  return (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setModalidad(m)}
                      className={`py-2.5 px-4 text-xs font-bold rounded-xl border transition-all text-center ${
                        activa
                          ? "border-sky-500 bg-sky-50/80 text-sky-800 shadow-sm ring-1 ring-sky-400/50"
                          : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50 hover:border-slate-300"
                      }`}
                    >
                      {m}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 2. Cédula de Identidad con Búsqueda */}
            <div className="relative">
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-2">
                Cédula de Identidad
              </label>

              <div className="relative">
                <input
                  type="text"
                  value={searchTerm}
                  onChange={(e) => {
                    setSearchTerm(e.target.value);
                    if (estudianteSeleccionado) setEstudianteSeleccionado(null);
                  }}
                  onFocus={() => {
                    if (sugerencias.length > 0 && !estudianteSeleccionado) {
                      setMostrarDropdown(true);
                    }
                  }}
                  placeholder="Ej: 1234567 LP (o nombre del estudiante)"
                  className="w-full rounded-xl border border-slate-300 bg-white pl-4 pr-10 py-2.5 text-sm text-slate-800 placeholder-slate-400 shadow-sm focus:border-sky-500 focus:outline-none focus:ring-2 focus:ring-sky-500/20"
                />
                <div className="absolute inset-y-0 right-0 pr-3 flex items-center pointer-events-none">
                  {buscando ? (
                    <div className="h-4 w-4 border-2 border-sky-600 border-t-transparent rounded-full animate-spin" />
                  ) : (
                    <Search className="h-4 w-4 text-slate-400" />
                  )}
                </div>
              </div>

              {/* Dropdown de Sugerencias */}
              {mostrarDropdown && sugerencias.length > 0 && (
                <div className="absolute z-30 mt-1.5 w-full bg-white rounded-xl border border-slate-200 shadow-xl max-h-60 overflow-y-auto divide-y divide-slate-100">
                  {sugerencias.map((est) => (
                    <button
                      key={est.id}
                      type="button"
                      onClick={() => handleSelectEstudiante(est)}
                      className="w-full px-4 py-2.5 text-left text-xs hover:bg-sky-50/70 transition-colors flex items-center justify-between gap-3"
                    >
                      <div>
                        <p className="font-bold text-slate-900">{est.nombre_completo}</p>
                        <p className="text-[11px] text-slate-500">
                          CI: {est.cedula_identidad || "S/CI"} {est.emision_ci || ""} · Carrera: {est.carrera_nombre || "Sin carrera"}
                        </p>
                      </div>
                      <span className="shrink-0 px-2 py-0.5 rounded-md bg-slate-100 text-[10px] font-semibold text-slate-700">
                        {est.codigo_estudiante || `#${est.id}`}
                      </span>
                    </button>
                  ))}
                </div>
              )}

              {/* Ficha del Estudiante Seleccionado */}
              {estudianteSeleccionado && (
                <div className="mt-3 p-4 rounded-xl bg-slate-50 border border-slate-200/90 relative">
                  <button
                    type="button"
                    onClick={handleLimpiarEstudiante}
                    title="Cambiar estudiante"
                    className="absolute top-3 right-3 p-1 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-200/80 transition-colors"
                  >
                    <X className="h-4 w-4" />
                  </button>

                  <div className="flex items-center gap-2 mb-2.5">
                    <span className="p-1.5 rounded-lg bg-emerald-100 text-emerald-800">
                      <UserCheck className="h-4 w-4" />
                    </span>
                    <span className="text-xs font-bold text-slate-900">
                      Estudiante Seleccionado
                    </span>
                    <span className="ml-auto mr-7 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-50 border border-emerald-200 text-emerald-700">
                      {estudianteSeleccionado.estado_estudiante_nombre || "Activo"}
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-2 text-xs">
                    <div>
                      <span className="text-slate-500 font-medium">Nombre:</span>{" "}
                      <span className="font-bold text-slate-900">{estudianteSeleccionado.nombre_completo}</span>
                    </div>
                    <div>
                      <span className="text-slate-500 font-medium">Carnet:</span>{" "}
                      <span className="font-semibold text-slate-800">
                        {estudianteSeleccionado.cedula_identidad || "—"} {estudianteSeleccionado.emision_ci || ""}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-500 font-medium">Carrera:</span>{" "}
                      <span className="font-semibold text-slate-800">
                        {matriculaActual?.carrera_nombre || estudianteSeleccionado.carrera_nombre || "No asignada"}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-500 font-medium">Curso / Nivel:</span>{" "}
                      <span className="font-bold text-sky-700">
                        {cargandoDetalle ? "Cargando..." : (matriculaActual?.nivel_texto || "1er Semestre")}
                      </span>
                    </div>
                    {matriculaActual?.periodo && (
                      <div>
                        <span className="text-slate-500 font-medium">Gestión / Período:</span>{" "}
                        <span className="font-medium text-slate-700">{matriculaActual.periodo}</span>
                      </div>
                    )}
                    {estudianteSeleccionado.codigo_estudiante && (
                      <div>
                        <span className="text-slate-500 font-medium">Código:</span>{" "}
                        <span className="font-mono text-slate-700">{estudianteSeleccionado.codigo_estudiante}</span>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* 3. Nuevo Estado a Asignar */}
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-2">
                Nuevo Estado en el Sistema
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {[
                  { id: "ABANDONO", label: "Abandono", color: "rose" },
                  { id: "RETIRADO", label: "Retirado", color: "amber" },
                  { id: "INACTIVO", label: "Inactivo (Faltas)", color: "slate" },
                  { id: "LICENCIA", label: "Licencia Temporal", color: "sky" },
                ].map((item) => {
                  const sel = nuevoEstado === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setNuevoEstado(item.id as NuevoEstadoTipo)}
                      className={`p-2 text-xs font-bold rounded-xl border text-center transition-all ${
                        sel
                          ? "border-rose-500 bg-rose-50 text-rose-800 ring-1 ring-rose-400"
                          : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                      }`}
                    >
                      {item.label}
                    </button>
                  );
                })}
              </div>
              <p className="mt-1 text-[11px] text-slate-400 italic">
                Al procesar el reporte, el estado del estudiante cambiará automáticamente en la base de datos y notificará a Cajas.
              </p>
            </div>

            {/* 4. Fecha de Abandono */}
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-2">
                Fecha de Abandono
              </label>
              <div className="relative">
                <input
                  type="date"
                  value={fechaAbandono}
                  onChange={(e) => setFechaAbandono(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm text-slate-800 shadow-sm focus:border-sky-500 focus:outline-none focus:ring-2 focus:ring-sky-500/20"
                />
              </div>
            </div>

            {/* 5. Causa (Dropdown idéntico a la imagen) */}
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-2">
                Causa
              </label>
              <select
                value={causa}
                onChange={(e) => setCausa(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm text-slate-800 shadow-sm focus:border-sky-500 focus:outline-none focus:ring-2 focus:ring-sky-500/20"
              >
                <option value="">-- Seleccione una causa --</option>
                {CAUSAS_ABANDONO.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            {/* 6. Observación */}
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-2">
                Observación
              </label>
              <textarea
                rows={3}
                value={observacion}
                onChange={(e) => setObservacion(e.target.value)}
                placeholder="Añada detalles adicionales aquí..."
                className="w-full rounded-xl border border-slate-300 bg-white p-3.5 text-sm text-slate-800 placeholder-slate-400 shadow-sm focus:border-sky-500 focus:outline-none focus:ring-2 focus:ring-sky-500/20"
              />
            </div>

            {/* 7. Carga de Carta Física Firmada / Comprobante */}
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
                Carta Física Firmada (Justificante para Cajas)
              </label>
              <p className="text-[11px] text-slate-500 mb-2.5">
                Sube la fotografía o escaneo de la carta firmada por el estudiante o apoderado. El módulo de Cajas podrá consultar este archivo para no cobrar mensualidades.
              </p>

              <input
                ref={fileInputRef}
                type="file"
                accept="image/*,application/pdf"
                onChange={handleFileChange}
                className="hidden"
              />

              {!archivo ? (
                <div
                  onClick={() => fileInputRef.current?.click()}
                  className="border-2 border-dashed border-slate-300 rounded-2xl p-6 text-center cursor-pointer hover:border-sky-500 hover:bg-sky-50/40 transition-all flex flex-col items-center justify-center gap-2"
                >
                  <div className="p-3 rounded-full bg-slate-100 text-slate-600">
                    <UploadCloud className="h-6 w-6" />
                  </div>
                  <div>
                    <span className="text-xs font-bold text-sky-700 hover:underline">
                      Haga clic para subir la carta firmada
                    </span>
                    <span className="text-xs text-slate-500"> o arrastre el archivo aquí</span>
                  </div>
                  <p className="text-[10px] text-slate-400">
                    Formatos admitidos: PNG, JPG, JPEG o PDF (máx. 10 MB)
                  </p>
                </div>
              ) : (
                <div className="border border-slate-200 rounded-2xl p-4 bg-slate-50 flex items-center justify-between gap-4">
                  <div className="flex items-center gap-3 min-w-0">
                    {archivoPreview ? (
                      <img
                        src={archivoPreview}
                        alt="Vista previa carta"
                        className="h-12 w-12 rounded-lg object-cover border border-slate-200 shrink-0"
                      />
                    ) : (
                      <div className="h-12 w-12 rounded-lg bg-sky-100 text-sky-700 flex items-center justify-center shrink-0">
                        <FileText className="h-6 w-6" />
                      </div>
                    )}
                    <div className="min-w-0 truncate">
                      <p className="text-xs font-bold text-slate-800 truncate">{archivo.name}</p>
                      <p className="text-[10px] text-slate-500">
                        {(archivo.size / 1024).toFixed(1)} KB · Listo para adjuntar
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={handleRemoveFile}
                    className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 transition-colors shrink-0"
                    title="Eliminar archivo"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              )}
            </div>

            {/* Error de validación si falta campo */}
            {errorValidacion && (
              <div className="flex items-center gap-2 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-medium">
                <AlertCircle className="h-4 w-4 shrink-0 text-rose-600" />
                <span>{errorValidacion}</span>
              </div>
            )}

            {/* Botones de Acción */}
            <div className="pt-4 flex flex-col sm:flex-row items-center justify-end gap-3 border-t border-slate-100">
              <button
                type="button"
                onClick={handleReiniciarFormulario}
                className="w-full sm:w-auto px-5 py-2.5 rounded-xl border border-slate-300 text-slate-700 text-xs font-bold hover:bg-slate-100 transition-colors"
              >
                Limpiar Formulario
              </button>

              <button
                type="submit"
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-2.5 rounded-xl bg-rose-600 text-white text-xs font-bold shadow-sm hover:bg-rose-700 active:bg-rose-800 transition-colors"
              >
                <UserMinus className="h-4 w-4" />
                Registrar Reporte de Abandono
              </button>
            </div>
          </form>
        </div>
      </div>

      {/* Modal de Confirmación / Éxito (Prototipo Visual) */}
      {showExitoModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm animate-in fade-in duration-150">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-slate-200 relative">
            <div className="flex items-center justify-center w-12 h-12 rounded-full bg-emerald-100 text-emerald-600 mx-auto mb-4">
              <CheckCircle2 className="h-6 w-6" />
            </div>

            <h3 className="text-center text-lg font-bold text-slate-900 mb-1">
              Reporte de Abandono Registrado
            </h3>
            <p className="text-center text-xs text-slate-500 mb-5">
              (Modo Prototipo Visual - Asistente Académico)
            </p>

            <div className="bg-slate-50 rounded-xl p-4 border border-slate-200 text-xs space-y-2 mb-6">
              <div className="flex justify-between">
                <span className="text-slate-500">Estudiante:</span>
                <span className="font-bold text-slate-900">{estudianteSeleccionado?.nombre_completo}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Carnet CI:</span>
                <span className="font-semibold text-slate-800">
                  {estudianteSeleccionado?.cedula_identidad} {estudianteSeleccionado?.emision_ci || ""}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Carrera / Nivel:</span>
                <span className="font-semibold text-slate-800">
                  {matriculaActual?.carrera_nombre || estudianteSeleccionado?.carrera_nombre} ({matriculaActual?.nivel_texto || "1er Semestre"})
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Nuevo Estado:</span>
                <span className="font-bold text-rose-700 bg-rose-50 border border-rose-200 px-2 py-0.5 rounded-md">
                  {nuevoEstado}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Fecha:</span>
                <span className="font-medium text-slate-800">{fechaAbandono}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Causa:</span>
                <span className="font-semibold text-slate-900 capitalize">{causa}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Carta Adjunta:</span>
                <span className="font-medium text-emerald-700">
                  {archivo ? `✓ ${archivo.name}` : "Sin archivo"}
                </span>
              </div>
            </div>

            <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-[11px] mb-6 flex gap-2">
              <AlertCircle className="h-4 w-4 shrink-0 text-amber-600 mt-0.5" />
              <span>
                El estudiante ha sido marcado para baja. El personal de <b>Cajas</b> verá el estado <b>{nuevoEstado}</b> y el justificante de carta firmado para no generar cobros.
              </span>
            </div>

            <div className="flex gap-2.5">
              <button
                type="button"
                onClick={handleReiniciarFormulario}
                className="flex-1 py-2.5 px-4 rounded-xl border border-slate-300 text-xs font-bold text-slate-700 hover:bg-slate-50 transition-colors"
              >
                Nuevo Reporte
              </button>
              <button
                type="button"
                onClick={() => navigate("/secretaria/dashboard")}
                className="flex-1 py-2.5 px-4 rounded-xl bg-slate-900 text-white text-xs font-bold hover:bg-slate-800 transition-colors"
              >
                Ir al Dashboard
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

