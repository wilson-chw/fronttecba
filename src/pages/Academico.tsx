import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  School, Building2, BookOpen, Plus, Pencil, Trash2, X,
  Search, ArrowLeft, Clock, Award, FileSpreadsheet,
  CheckCircle2, Layers, Sparkles, ChevronRight, ArrowRight, Copy,
  Laptop, HeartPulse, Palette, Factory, Compass, Briefcase,
  LayoutGrid, List
} from "lucide-react";

import { Toast } from "../components/Toast";
import { PageHeader } from "../components/PageHeader";
import { useToast } from "../hooks/useToast";
import {
  fetchCarreras, createCarrera, updateCarrera, deleteCarrera,
  fetchFacultades, createFacultad,
  fetchMallas, createMalla, deleteMalla, clonarTodaLaMalla,
  activarMallaVigente, toggleMallaActivo,
  fetchModalidades,
  type MallaItem
} from "../api/client";
import type { Facultad, Carrera, CatalogoItem } from "../types/api";

const PRIMARY = "#dc661f";

interface FacultyTheme {
  name: string;
  tag: string;
  gradient: string;
  accent: string;
  border: string;
  lightBg: string;
  codeBg: string;
  codeText: string;
  icon: any;
}

const FACULTY_THEMES: Record<string, FacultyTheme> = {
  Computación: {
    name: "Computación",
    tag: "TECNOLOGÍA",
    gradient: "from-blue-600 via-indigo-600 to-blue-700",
    accent: "#2563eb",
    border: "#93c5fd",
    lightBg: "#f8fafc",
    codeBg: "#dbeafe",
    codeText: "#1d4ed8",
    icon: Laptop,
  },
  Salud: {
    name: "Salud",
    tag: "SALUD",
    gradient: "from-teal-600 via-emerald-600 to-teal-700",
    accent: "#0d9488",
    border: "#99f6e4",
    lightBg: "#f8fafc",
    codeBg: "#ccfbf1",
    codeText: "#0f766e",
    icon: HeartPulse,
  },
  Comunicación: {
    name: "Comunicación",
    tag: "DISEÑO & MEDIOS",
    gradient: "from-purple-600 via-violet-600 to-fuchsia-600",
    accent: "#7c3aed",
    border: "#d8b4fe",
    lightBg: "#f8fafc",
    codeBg: "#f3e8ff",
    codeText: "#7e22ce",
    icon: Palette,
  },
  Industria: {
    name: "Industria",
    tag: "INDUSTRIA",
    gradient: "from-amber-600 via-orange-600 to-amber-700",
    accent: "#ea580c",
    border: "#fed7aa",
    lightBg: "#f8fafc",
    codeBg: "#ffedd5",
    codeText: "#c2410c",
    icon: Factory,
  },
  Arquitectura: {
    name: "Arquitectura",
    tag: "CONSTRUCCIÓN",
    gradient: "from-rose-600 via-red-600 to-rose-700",
    accent: "#e11d48",
    border: "#fecdd3",
    lightBg: "#f8fafc",
    codeBg: "#ffe4e6",
    codeText: "#be123c",
    icon: Compass,
  },
  Empresas: {
    name: "Empresas",
    tag: "NEGOCIOS",
    gradient: "from-indigo-600 via-blue-700 to-slate-800",
    accent: "#4338ca",
    border: "#c7d2fe",
    lightBg: "#f8fafc",
    codeBg: "#e0e7ff",
    codeText: "#3730a3",
    icon: Briefcase,
  },
  Default: {
    name: "Facultad",
    tag: "FACULTAD",
    gradient: "from-slate-700 via-slate-800 to-slate-900",
    accent: "#334155",
    border: "#cbd5e1",
    lightBg: "#f8fafc",
    codeBg: "#f1f5f9",
    codeText: "#334155",
    icon: Building2,
  },
};

function getFacultyTheme(facName?: string | null): FacultyTheme {
  if (!facName) return FACULTY_THEMES.Default;
  for (const k of Object.keys(FACULTY_THEMES)) {
    if (facName.toLowerCase().includes(k.toLowerCase())) return FACULTY_THEMES[k];
  }
  return FACULTY_THEMES.Default;
}

export function AcademicoPage() {
  const navigate = useNavigate();
  const { toast, showToast } = useToast();

  // Datos base
  const [mallas, setMallas]         = useState<MallaItem[]>([]);
  const [carreras, setCarreras]     = useState<Carrera[]>([]);
  const [facultades, setFacultades] = useState<Facultad[]>([]);
  const [loading, setLoading]       = useState(true);

  // Filtros
  const [search, setSearch]         = useState("");
  const [facFilter, setFacFilter]   = useState<number | "">("");
  const [viewLayout, setViewLayout] = useState<"grid" | "list">("grid");

  // Nivel 1: Malla seleccionada (si es null, muestra la lista de todas las Mallas)
  const [selectedMalla, setSelectedMalla] = useState<MallaItem | null>(null);

  // Modal para Crear Malla Curricular
  const [modalMalla, setModalMalla] = useState(false);
  const [mallaForm, setMallaForm]   = useState({
    codigo: "",
    nombre: "",
    resolucion: "0210/2023",
    gestion_inicio: "2018",
    gestion_fin: "2025",
    descripcion: "",
  });
  const [clonarBaseMalla, setClonarBaseMalla] = useState(true);
  const [mallaBaseOrigenId, setMallaBaseOrigenId] = useState<number>(1);
  const [savingMalla, setSavingMalla] = useState(false);
  const [clonarTodaMallaLoading, setClonarTodaMallaLoading] = useState(false);

  // Modal para Crear / Editar Carrera
  const [modalidades, setModalidades]   = useState<CatalogoItem[]>([]);
  const [modalCarrera, setModalCarrera] = useState(false);
  const [carEditing, setCarEditing]     = useState<Carrera | null>(null);
  const [carStatusFilter, setCarStatusFilter] = useState<"todas" | "activas" | "inactivas">("todas");
  const [carForm, setCarForm]           = useState({
    codigo: "",
    nombre: "",
    nombre_oficial: "",
    duracion: "6 Semestres",
    modalidad_academica_id: 1 as number | "",
    facultad_id: "" as string | number,
    activo: true,
  });
  const [savingCar, setSavingCar]       = useState(false);

  // Modal para Crear Facultad
  const [modalFacultad, setModalFacultad] = useState(false);
  const [facForm, setFacForm]             = useState({ codigo: "", nombre: "" });
  const [savingFac, setSavingFac]         = useState(false);

  // Carga inicial
  useEffect(() => {
    void loadData();
  }, []);

  const loadData = async () => {
    setLoading(true);
    try {
      const [mallasRes, carsRes, facsRes, modsRes] = await Promise.all([
        fetchMallas().catch(() => []),
        fetchCarreras({ page: 1, pageSize: 100 }),
        fetchFacultades({ page: 1, pageSize: 50 }),
        fetchModalidades().catch(() => []),
      ]);
      setMallas(mallasRes);
      setCarreras(carsRes.items);
      setFacultades(facsRes.items);
      setModalidades(modsRes);

      if (selectedMalla) {
        const found = mallasRes.find((m) => m.id === selectedMalla.id);
        if (found) setSelectedMalla(found);
      }
    } catch {
      showToast("Error al cargar la información curricular.");
    } finally {
      setLoading(false);
    }
  };

  // Guardar Malla Curricular (con opción de clonar datos de la malla anterior)
  const handleSaveMalla = async () => {
    if (!mallaForm.codigo.trim() || !mallaForm.nombre.trim()) {
      showToast("Código y nombre de la malla son obligatorios.");
      return;
    }
    setSavingMalla(true);
    try {
      const nueva = await createMalla({
        codigo: mallaForm.codigo.trim().toUpperCase(),
        nombre: mallaForm.nombre.trim(),
        resolucion: mallaForm.resolucion.trim() || "0210/2023",
        gestion_inicio: mallaForm.gestion_inicio.trim() || "2018",
        gestion_fin: mallaForm.gestion_fin.trim() || "2025",
        descripcion: mallaForm.descripcion.trim(),
        clonar_de_malla_id: clonarBaseMalla ? mallaBaseOrigenId : undefined,
      });

      if (clonarBaseMalla) {
        showToast("¡Nueva malla creada con las materias de la malla anterior como base!");
      } else {
        showToast("Malla Curricular registrada como plantilla limpia.");
      }

      setModalMalla(false);
      void loadData();
      setSelectedMalla(nueva);
    } catch (err: any) {
      showToast(err?.response?.data?.detail || "Error al crear la malla curricular.");
    } finally {
      setSavingMalla(false);
    }
  };

  // Clonar toda la malla anterior en la malla actual
  const handleClonarTodaLaMalla = async (destinoId: number, origenId: number = 1) => {
    if (!confirm("¿Deseas cargar todas las asignaturas de la Malla Oficial RIIT 18-25 como base?")) return;
    setClonarTodaMallaLoading(true);
    try {
      const res = await clonarTodaLaMalla(destinoId, origenId);
      showToast(`¡${res.message}! Ahora puedes agregar nuevas materias.`);
      void loadData();
    } catch (err: any) {
      showToast(err?.response?.data?.detail || "Error al clonar datos de la malla.");
    } finally {
      setClonarTodaMallaLoading(false);
    }
  };

  // Eliminar Malla
  const handleDeleteMalla = async (malla: MallaItem, e: React.MouseEvent) => {
    e.stopPropagation();
    if (malla.id === 1) {
      showToast("No se puede eliminar la Malla Oficial Principal.");
      return;
    }
    if (!confirm(`¿Deseas eliminar la malla "${malla.nombre}" y sus asignaturas vinculadas?`)) return;
    try {
      await deleteMalla(malla.id);
      showToast("Malla eliminada.");
      if (selectedMalla?.id === malla.id) setSelectedMalla(null);
      void loadData();
    } catch (err: any) {
      showToast(err?.response?.data?.detail || "Error al eliminar malla.");
    }
  };

  // Establecer como Malla Vigente Oficial
  const handleEstablecerVigente = async (malla: MallaItem, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    try {
      const res = await activarMallaVigente(malla.id);
      showToast(`¡${res.message}!`);
      if (selectedMalla?.id === malla.id) {
        setSelectedMalla({ ...selectedMalla, activo: true });
      }
      await loadData();
    } catch (err: any) {
      showToast(err?.response?.data?.detail || "Error al establecer malla vigente.");
    }
  };

  // Alternar Activo / Desactivado
  const handleToggleActivo = async (malla: MallaItem, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    try {
      const res = await toggleMallaActivo(malla.id);
      showToast(res.message);
      if (selectedMalla?.id === malla.id) {
        setSelectedMalla({ ...selectedMalla, activo: res.activo });
      }
      await loadData();
    } catch (err: any) {
      showToast(err?.response?.data?.detail || "Error al cambiar estado de la malla.");
    }
  };

  // Guardar Facultad
  const handleSaveFacultad = async () => {
    if (!facForm.codigo.trim() || !facForm.nombre.trim()) {
      showToast("Código y nombre de la facultad son obligatorios.");
      return;
    }
    setSavingFac(true);
    try {
      await createFacultad({
        codigo: facForm.codigo.trim().toUpperCase(),
        nombre: facForm.nombre.trim(),
      });
      showToast("Facultad registrada.");
      setModalFacultad(false);
      setFacForm({ codigo: "", nombre: "" });
      void loadData();
    } catch {
      showToast("Error al guardar facultad.");
    } finally {
      setSavingFac(false);
    }
  };

  // Guardar Carrera
  const handleSaveCarrera = async () => {
    if (!carForm.codigo.trim() || !carForm.nombre.trim()) {
      showToast("Código y nombre de carrera son obligatorios.");
      return;
    }
    setSavingCar(true);
    try {
      if (carEditing) {
        await updateCarrera(carEditing.id, {
          codigo: carForm.codigo.trim().toUpperCase(),
          nombre: carForm.nombre.trim(),
          nombre_oficial: carForm.nombre_oficial || null,
          duracion: carForm.duracion || null,
          activo: carForm.activo,
          modalidad_academica_id: carForm.modalidad_academica_id ? Number(carForm.modalidad_academica_id) : 1,
          facultad_id: carForm.facultad_id !== "" ? Number(carForm.facultad_id) : null,
        });
        showToast("Carrera actualizada.");
      } else {
        const created = await createCarrera({
          codigo: carForm.codigo.trim().toUpperCase(),
          nombre: carForm.nombre.trim(),
          nombre_oficial: carForm.nombre_oficial || null,
          duracion: carForm.duracion || null,
          modalidad_academica_id: carForm.modalidad_academica_id ? Number(carForm.modalidad_academica_id) : 1,
          facultad_id: carForm.facultad_id !== "" ? Number(carForm.facultad_id) : null,
        });
        showToast("Carrera creada correctamente.");
        setModalCarrera(false);
        const targetMallaId = selectedMalla ? selectedMalla.id : 1;
        navigate(`/admin/mallas/${targetMallaId}/${created.id}`);
        return;
      }
      setModalCarrera(false);
      void loadData();
    } catch {
      showToast("Error al guardar carrera.");
    } finally {
      setSavingCar(false);
    }
  };

  // Toggle rápido de carrera Activa / Inactiva
  const handleToggleCarreraActivo = async (car: Carrera, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    const nuevoEstado = !car.activo;

    // Actualización optimista instantánea
    setCarreras((prev) =>
      prev.map((c) => (c.id === car.id ? { ...c, activo: nuevoEstado } : c))
    );

    try {
      await updateCarrera(car.id, { activo: nuevoEstado });
      showToast(
        nuevoEstado
          ? `Carrera "${car.nombre}" activada exitosamente.`
          : `Carrera "${car.nombre}" desactivada (pausada este ciclo).`,
        "ok"
      );
    } catch {
      // Revertir si ocurre error
      setCarreras((prev) =>
        prev.map((c) => (c.id === car.id ? { ...c, activo: car.activo } : c))
      );
      showToast("Error al cambiar estado de la carrera.", "error");
    }
  };

  // Filtrado de carreras
  const filteredCarreras = carreras.filter((c) => {
    const matchSearch =
      c.nombre.toLowerCase().includes(search.toLowerCase()) ||
      c.codigo.toLowerCase().includes(search.toLowerCase());
    const matchFac = facFilter === "" || c.facultad_id === Number(facFilter);
    const matchStatus =
      carStatusFilter === "todas"
        ? true
        : carStatusFilter === "activas"
        ? c.activo
        : !c.activo;
    return matchSearch && matchFac && matchStatus;
  });

  return (
    <section className="space-y-6 pb-12">
      {/* ═══════════════════════════════════════════════════════════════════ */}
      {/* ── VISTA 1: TODAS LAS MALLAS CURRICULARES REGISTRADAS ─────────────── */}
      {/* ═══════════════════════════════════════════════════════════════════ */}
      {!selectedMalla ? (
        <div className="space-y-6">
          <PageHeader
            eyebrow="Académico"
            title="Mallas curriculares"
            description="Seleccioná una malla para administrar sus facultades, carreras y semestres."
            action={
              <button
                type="button"
                onClick={() => {
                  setMallaForm({
                    codigo: "",
                    nombre: "",
                    resolucion: "0210/2023",
                    gestion_inicio: "2018",
                    gestion_fin: "2025",
                    descripcion: "",
                  });
                  setClonarBaseMalla(true);
                  setMallaBaseOrigenId(1);
                  setModalMalla(true);
                }}
                className="app-btn app-btn-primary"
              >
                <Plus size={14} /> Registrar malla
              </button>
            }
          />

          {/* Grid de Cards de Mallas Curriculares */}
          {loading ? (
            <div className="py-20 text-center text-sm font-semibold text-slate-400">
              Cargando mallas curriculares...
            </div>
          ) : mallas.length === 0 ? (
            <div className="rounded-3xl border border-dashed border-slate-300 bg-white p-12 text-center">
              <Layers size={44} className="mx-auto mb-3 text-slate-300" />
              <h3 className="text-base font-bold text-slate-800">No hay mallas registradas</h3>
              <p className="text-xs text-slate-500 mt-1">Registra una malla para comenzar a estructurar las facultades y carreras.</p>
              <button
                onClick={() => setModalMalla(true)}
                className="mt-4 rounded-xl px-4 py-2 text-xs font-bold text-white bg-orange-500"
              >
                + Crear primera malla
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {mallas.map((m) => (
                <div
                  key={m.id}
                  onClick={() => setSelectedMalla(m)}
                  className="group relative flex flex-col justify-between rounded-3xl bg-white p-7 border border-slate-200/90 shadow-sm transition-all duration-200 hover:shadow-xl hover:-translate-y-1 hover:border-orange-400 cursor-pointer overflow-hidden"
                >
                  <div className="absolute top-0 right-0 w-32 h-32 bg-gradient-to-br from-orange-500/10 to-transparent rounded-bl-full pointer-events-none" />

                  <div>
                    {/* Header Card */}
                    <div className="flex items-start justify-between gap-3 mb-4">
                      <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-orange-50 text-orange-600 font-mono font-black text-xs border border-orange-200 shadow-sm">
                        {m.codigo.slice(0, 8)}
                      </span>
                      {m.activo ? (
                        <span className="flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-[11px] font-black text-emerald-700 border border-emerald-300 shadow-sm">
                          <CheckCircle2 size={13} className="text-emerald-600" /> Vigente Oficial
                        </span>
                      ) : (
                        <span className="flex items-center gap-1 rounded-full bg-slate-100 px-3 py-1 text-[11px] font-bold text-slate-500 border border-slate-200">
                          Inactiva / Histórica
                        </span>
                      )}
                    </div>

                    {/* Título de la Malla */}
                    <h3 className="text-lg font-black text-slate-900 group-hover:text-orange-600 transition-colors leading-snug">
                      {m.nombre}
                    </h3>
                    {m.descripcion && (
                      <p className="text-xs text-slate-500 mt-1.5 line-clamp-2">{m.descripcion}</p>
                    )}

                    {/* Metadatos */}
                    <div className="mt-5 space-y-2">
                      <div className="flex items-center gap-2 text-xs font-semibold text-slate-600">
                        <span className="rounded-lg bg-amber-50 px-2.5 py-1 text-amber-800 border border-amber-200 font-bold">
                          Resolución: {m.resolucion || "0210/2023"}
                        </span>
                        <span className="rounded-lg bg-slate-100 px-2.5 py-1 text-slate-600 font-bold">
                          Periodo: {m.gestion_inicio} - {m.gestion_fin}
                        </span>
                      </div>

                      <div className="flex items-center gap-3 pt-2 text-xs font-bold text-slate-500">
                        <span className="flex items-center gap-1.5">
                          <Building2 size={14} className="text-slate-400" />
                          {facultades.length} Facultades
                        </span>
                        <span>•</span>
                        <span className="flex items-center gap-1.5">
                          <BookOpen size={14} className="text-slate-400" />
                          {m.total_asignaturas} Asignaturas
                        </span>
                      </div>
                    </div>
                  </div>

                    {/* Control de Activación y Vigencia */}
                    <div
                      className="mt-4 pt-3 border-t border-slate-100/90 flex items-center justify-between gap-2"
                      onClick={(e) => e.stopPropagation()}
                    >
                      {m.activo ? (
                        <div className="flex items-center justify-between w-full">
                          <span className="text-[11px] font-bold text-emerald-700 flex items-center gap-1.5">
                            <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" /> Malla Activa en el Sistema
                          </span>
                          <button
                            type="button"
                            onClick={(e) => void handleToggleActivo(m, e)}
                            className="text-[10px] font-bold text-slate-500 hover:text-amber-700 px-2 py-0.5 rounded-lg border border-slate-200 hover:bg-amber-50 hover:border-amber-300 transition"
                            title="Desactivar temporalmente"
                          >
                            Desactivar
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={(e) => void handleEstablecerVigente(m, e)}
                          className="w-full flex items-center justify-center gap-1.5 rounded-xl bg-orange-500 hover:bg-orange-600 active:scale-95 text-white py-1.5 px-3 text-xs font-bold shadow-sm transition"
                        >
                          <Sparkles size={13} /> Activar como Vigente Oficial
                        </button>
                      )}
                    </div>

                    {/* Pie de la card */}
                    <div className="mt-3 pt-3 border-t border-slate-100 flex items-center justify-between">
                      <div className="flex items-center gap-1.5 text-xs font-black text-orange-600 group-hover:translate-x-1.5 transition-transform">
                        <span>Abrir Facultades y Carreras</span>
                        <ArrowRight size={14} />
                      </div>

                      {m.id !== 1 && (
                        <button
                          onClick={(e) => void handleDeleteMalla(m, e)}
                          className="rounded-xl p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600 transition"
                          title="Eliminar malla"
                        >
                          <Trash2 size={14} />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
          )}
        </div>
      ) : (
        /* ═══════════════════════════════════════════════════════════════════ */
        /* ── VISTA 2: FACULTADES Y CARRERAS DE LA MALLA SELECCIONADA ──────── */
        /* ═══════════════════════════════════════════════════════════════════ */
        <div className="space-y-6">
          {/* Barra de navegación de retorno (Breadcrumb) */}
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <button
              onClick={() => setSelectedMalla(null)}
              className="flex items-center gap-2 text-xs font-bold text-slate-600 hover:text-orange-600 transition self-start"
            >
              <ArrowLeft size={16} /> Volver a Mallas Curriculares
            </button>

            <div className="flex items-center gap-2">
              <button
                onClick={() => setModalFacultad(true)}
                className="flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 transition shadow-sm"
              >
                <Plus size={14} /> + Nueva Facultad
              </button>
              <button
                onClick={() => {
                  setCarEditing(null);
                  setCarForm({
                    codigo: "",
                    nombre: "",
                    nombre_oficial: "",
                    duracion: "6 Semestres",
                    modalidad_academica_id: 1,
                    facultad_id: facultades.length > 0 ? facultades[0].id : "",
                    activo: true,
                  });
                  setModalCarrera(true);
                }}
                className="flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold text-white shadow-md shadow-orange-500/20 transition hover:scale-[1.02]"
                style={{ background: PRIMARY }}
              >
                <Plus size={14} /> + Nueva Carrera
              </button>
            </div>
          </div>

          {/* Banner de la Malla Seleccionada */}
          <div className="rounded-3xl bg-white p-6 sm:p-7 border border-slate-200/90 shadow-sm">
            <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-6">
              <div className="flex items-start gap-4">
                <span
                  className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl font-black text-lg text-white shadow-md shadow-orange-500/20"
                  style={{ background: PRIMARY }}
                >
                  <Layers size={26} />
                </span>
                <div>
                  <div className="flex flex-wrap items-center gap-2 mb-1">
                    <span className="rounded-full bg-orange-100 px-3 py-0.5 text-xs font-black text-orange-700">
                      Malla: {selectedMalla.codigo}
                    </span>
                    <span className="rounded-full bg-amber-50 px-3 py-0.5 text-xs font-bold text-amber-800 border border-amber-200">
                      Res. Min. {selectedMalla.resolucion || "0210/2023"}
                    </span>
                    <span className="rounded-full bg-slate-100 px-3 py-0.5 text-xs font-bold text-slate-600">
                      Vigencia {selectedMalla.gestion_inicio} - {selectedMalla.gestion_fin}
                    </span>
                    {selectedMalla.activo ? (
                      <span className="flex items-center gap-1 rounded-full bg-emerald-50 px-3 py-0.5 text-xs font-black text-emerald-700 border border-emerald-300">
                        <CheckCircle2 size={13} className="text-emerald-600" /> Vigente Oficial
                      </span>
                    ) : (
                      <span className="flex items-center gap-2">
                        <span className="rounded-full bg-slate-100 px-3 py-0.5 text-xs font-bold text-slate-500 border border-slate-200">
                          Inactiva / Histórica
                        </span>
                        <button
                          type="button"
                          onClick={() => void handleEstablecerVigente(selectedMalla)}
                          className="flex items-center gap-1 rounded-full bg-orange-500 hover:bg-orange-600 text-white px-3 py-0.5 text-xs font-bold shadow-sm transition"
                        >
                          <Sparkles size={12} /> Activar como Vigente
                        </button>
                      </span>
                    )}
                  </div>
                  <h2 className="text-xl font-black text-slate-900 tracking-tight leading-snug">
                    {selectedMalla.nombre}
                  </h2>
                  <p className="text-xs text-slate-500 mt-1">
                    Selecciona una Facultad o Carrera para entrar a la página oficial de sus Semestres y Asignaturas.
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-4 border-t md:border-t-0 md:border-l border-slate-100 pt-4 md:pt-0 md:pl-6">
                <div className="text-center px-3">
                  <span className="block text-2xl font-black text-slate-900">{facultades.length}</span>
                  <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Facultades</span>
                </div>
                <div className="h-8 w-px bg-slate-200" />
                <div className="text-center px-3">
                  <span className="block text-2xl font-black text-orange-600">{carreras.length}</span>
                  <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Carreras</span>
                </div>
                <div className="h-8 w-px bg-slate-200" />
                <div className="text-center px-3">
                  <span className="block text-2xl font-black text-emerald-600">{selectedMalla.total_asignaturas}</span>
                  <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Materias</span>
                </div>
              </div>
            </div>
          </div>

          {/* ── CUADRO PARA CLONAR / CARGAR DATOS DE LA MALLA ANTERIOR ───────── */}
          {selectedMalla.id !== 1 && (
            <div className="rounded-3xl bg-gradient-to-r from-orange-50/90 to-amber-50/90 border border-orange-200/90 p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 shadow-sm">
              <div className="flex items-center gap-3.5">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-orange-100 text-orange-600 shadow-sm font-bold">
                  <Copy size={20} />
                </div>
                <div>
                  <h4 className="text-sm font-black text-slate-900">
                    Cargar datos de la Malla Anterior como base inicial
                  </h4>
                  <p className="text-xs text-slate-600 mt-0.5">
                    {selectedMalla.total_asignaturas === 0
                      ? "Esta nueva malla no tiene asignaturas cargadas. Puedes precargar todas las materias de la Malla Oficial RIIT 18-25 como base y luego agregar nuevas materias a esta malla."
                      : `Esta malla tiene actualmente ${selectedMalla.total_asignaturas} asignaturas. Puedes recargar o sincronizar las materias de la malla oficial anterior.`}
                  </p>
                </div>
              </div>
              <button
                onClick={() => void handleClonarTodaLaMalla(selectedMalla.id, 1)}
                disabled={clonarTodaMallaLoading}
                className="flex items-center gap-2 rounded-2xl bg-orange-600 px-5 py-2.5 text-xs font-black text-white shadow-md shadow-orange-500/20 hover:scale-[1.02] active:scale-[0.98] transition self-start sm:self-auto shrink-0"
              >
                <Copy size={14} />
                {clonarTodaMallaLoading ? "Cargando datos..." : "⚡ Cargar datos de la Malla Anterior (RIIT 18-25)"}
              </button>
            </div>
          )}

          {/* Barra de Filtro y Búsqueda */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-white p-3 border border-slate-200/80 shadow-sm">
            <div className="relative flex-1 min-w-[260px]">
              <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Buscar carrera (ej: Inglés, SIS, Enfermería, Radiología)..."
                className="w-full rounded-xl border border-slate-200 pl-10 pr-4 py-2 text-sm text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-orange-400"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {/* Filtro de Estado: Todas / Activas / Inactivas */}
              <div className="flex items-center rounded-xl bg-slate-100 p-1 text-xs font-bold text-slate-600">
                <button
                  type="button"
                  onClick={() => setCarStatusFilter("todas")}
                  className={`rounded-lg px-2.5 py-1 transition-all ${
                    carStatusFilter === "todas" ? "bg-white text-slate-900 shadow-xs" : "hover:text-slate-900"
                  }`}
                >
                  Todas ({carreras.length})
                </button>
                <button
                  type="button"
                  onClick={() => setCarStatusFilter("activas")}
                  className={`flex items-center gap-1 rounded-lg px-2.5 py-1 transition-all ${
                    carStatusFilter === "activas" ? "bg-emerald-500 text-white shadow-xs" : "hover:text-emerald-700"
                  }`}
                >
                  <CheckCircle2 size={12} />
                  Activas ({carreras.filter((c) => c.activo).length})
                </button>
                <button
                  type="button"
                  onClick={() => setCarStatusFilter("inactivas")}
                  className={`flex items-center gap-1 rounded-lg px-2.5 py-1 transition-all ${
                    carStatusFilter === "inactivas" ? "bg-slate-700 text-white shadow-xs" : "hover:text-slate-900"
                  }`}
                >
                  Inactivas ({carreras.filter((c) => !c.activo).length})
                </button>
              </div>

              <Building2 size={16} className="text-slate-400 hidden sm:block" />
              <select
                value={facFilter}
                onChange={(e) => setFacFilter(e.target.value ? Number(e.target.value) : "")}
                className="rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-orange-400"
              >
                <option value="">Todas las Facultades ({facultades.length})</option>
                {facultades.map((f) => (
                  <option key={f.id} value={f.id}>{f.nombre}</option>
                ))}
              </select>

              {/* Selector de Vista: Cuadrícula vs Lista */}
              <div className="hidden sm:flex items-center rounded-xl border border-slate-200 p-0.5 bg-slate-50">
                <button
                  type="button"
                  onClick={() => setViewLayout("grid")}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition ${
                    viewLayout === "grid"
                      ? "bg-white text-orange-600 shadow-sm"
                      : "text-slate-500 hover:text-slate-700"
                  }`}
                  title="Vista en Tarjetas (Card y Subcard)"
                >
                  <LayoutGrid size={14} /> Cuadrícula
                </button>
                <button
                  type="button"
                  onClick={() => setViewLayout("list")}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition ${
                    viewLayout === "list"
                      ? "bg-white text-orange-600 shadow-sm"
                      : "text-slate-500 hover:text-slate-700"
                  }`}
                  title="Vista Extendida"
                >
                  <List size={14} /> Lista
                </button>
              </div>
            </div>
          </div>

          {/* ── ARQUITECTURA CARD & SUBCARD POR FACULTADES ─────────────────────── */}
          <div className={viewLayout === "grid" ? "grid grid-cols-1 xl:grid-cols-2 gap-6" : "space-y-6"}>
            {facultades
              .filter((fac) => facFilter === "" || fac.id === Number(facFilter))
              .map((fac) => {
                const theme = getFacultyTheme(fac.nombre);
                const FacultyIcon = theme.icon;
                const carrerasFac = filteredCarreras.filter((c) => c.facultad_id === fac.id);

                if (search && carrerasFac.length === 0) return null;

                return (
                  <div
                    key={fac.id}
                    className="flex flex-col justify-between rounded-3xl bg-white border shadow-sm hover:shadow-lg transition-all duration-300 overflow-hidden group/fac"
                    style={{ borderColor: theme.border + "80" }}
                  >
                    {/* ── CARD PRINCIPAL: CABECERA DE LA FACULTAD ── */}
                    <div className={`bg-gradient-to-r ${theme.gradient} px-6 py-4 text-white flex items-center justify-between shadow-sm relative overflow-hidden`}>
                      <div className="absolute right-0 top-0 -mt-2 -mr-4 w-28 h-28 bg-white/10 rounded-full blur-xl pointer-events-none" />

                      <div className="flex items-center gap-3.5 relative z-10">
                        <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-white/20 backdrop-blur-md text-white shadow-sm border border-white/25">
                          <FacultyIcon size={24} />
                        </div>
                        <div>
                          <div className="flex items-center gap-2 mb-1">
                            <span className="text-[10px] font-black uppercase tracking-wider bg-white/20 px-2.5 py-0.5 rounded-full text-white/95 backdrop-blur-sm border border-white/15">
                              {theme.tag}
                            </span>
                            <span className="text-xs font-semibold text-white/85">
                              {carrerasFac.length} {carrerasFac.length === 1 ? "carrera activa" : "carreras activas"}
                            </span>
                          </div>
                          <h3 className="text-base font-black text-white tracking-tight leading-tight">
                            {fac.nombre}
                          </h3>
                        </div>
                      </div>

                      <button
                        onClick={() => {
                          setCarEditing(null);
                          setCarForm({
                            codigo: "",
                            nombre: "",
                            nombre_oficial: "",
                            duracion: "6 Semestres",
                            modalidad_academica_id: 1,
                            facultad_id: fac.id,
                            activo: true,
                          });
                          setModalCarrera(true);
                        }}
                        className="relative z-10 flex items-center gap-1.5 rounded-xl bg-white/20 hover:bg-white/30 px-3.5 py-2 text-xs font-bold text-white backdrop-blur-sm border border-white/25 transition hover:scale-105 active:scale-95 shrink-0 shadow-sm"
                      >
                        <Plus size={14} /> Carrera
                      </button>
                    </div>

                    {/* ── CARD BODY: SUBCARDS DE CARRERAS ── */}
                    <div className="p-5 grow bg-slate-50/50">
                      {carrerasFac.length === 0 ? (
                        <div className="py-10 text-center rounded-2xl border border-dashed border-slate-200 bg-white p-6">
                          <School size={32} className="mx-auto mb-2 text-slate-300" />
                          <p className="text-xs font-bold text-slate-600">
                            No hay carreras registradas en {fac.nombre}.
                          </p>
                          <p className="text-[11px] text-slate-400 mt-0.5">
                            Haz clic en el botón superior para agregar la primera carrera.
                          </p>
                        </div>
                      ) : (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                          {carrerasFac.map((car) => (
                            <div
                              key={car.id}
                              onClick={() => navigate(`/admin/mallas/${selectedMalla.id}/${car.id}`)}
                              className={`group relative flex flex-col justify-between rounded-2xl p-4 border transition-all duration-200 cursor-pointer ${
                                car.activo
                                  ? "bg-white border-slate-200 shadow-sm hover:shadow-md hover:border-orange-400 hover:-translate-y-0.5"
                                  : "bg-slate-50/80 border-slate-200/70 shadow-none opacity-80 hover:opacity-100 hover:border-slate-300"
                              }`}
                            >
                              <div>
                                {/* Fila superior de la subcard: Código, Modalidad, Estado y Duración */}
                                <div className="flex items-center justify-between gap-2 mb-2.5">
                                  <span
                                    className="flex h-7 px-2.5 items-center justify-center rounded-lg font-mono font-black text-xs tracking-wider shadow-xs"
                                    style={{ background: theme.codeBg, color: theme.codeText }}
                                  >
                                    {car.codigo}
                                  </span>
                                  <div className="flex items-center gap-1.5 flex-wrap justify-end">
                                    {/* Badge con Toggle de Activación */}
                                    <button
                                      type="button"
                                      onClick={(e) => void handleToggleCarreraActivo(car, e)}
                                      className={`inline-flex items-center gap-1 text-[10px] font-black uppercase px-2 py-0.5 rounded-md border transition-all ${
                                        car.activo
                                          ? "bg-emerald-50 text-emerald-700 border-emerald-300 hover:bg-emerald-100"
                                          : "bg-slate-100 text-slate-500 border-slate-300 hover:bg-amber-50 hover:text-amber-700 hover:border-amber-300"
                                      }`}
                                      title={car.activo ? "Carrera Activa · Click para desactivar este ciclo" : "Carrera Desactivada · Click para activar"}
                                    >
                                      <span className={`h-1.5 w-1.5 rounded-full ${car.activo ? "bg-emerald-500" : "bg-slate-400"}`} />
                                      {car.activo ? "Activa" : "Desactivada"}
                                    </button>

                                    <span className={`text-[10px] font-black uppercase px-2 py-0.5 rounded-md ${
                                      car.modalidad_academica_id === 3
                                        ? "bg-amber-100 text-amber-800 border border-amber-200"
                                        : car.modalidad_academica_id === 2
                                        ? "bg-purple-100 text-purple-800 border border-purple-200"
                                        : "bg-blue-100 text-blue-800 border border-blue-200"
                                    }`}>
                                      {car.modalidad_academica_id === 3 ? "📅 Anual" : car.modalidad_academica_id === 2 ? "📦 Modular" : "⏱️ Semestral"}
                                    </span>
                                    <span className="flex items-center gap-1 text-[11px] font-bold text-slate-500 bg-slate-100 px-2 py-0.5 rounded-md">
                                      <Clock size={11} className="text-slate-400" />
                                      {car.duracion || (car.modalidad_academica_id === 3 ? "3 Años" : "6 Semestres")}
                                    </span>
                                  </div>
                                </div>

                                {/* Título de la Carrera */}
                                <h4 className="text-sm font-black text-slate-900 group-hover:text-orange-600 transition-colors leading-snug line-clamp-2">
                                  {car.nombre}
                                </h4>
                                {car.nombre_oficial && car.nombre_oficial !== car.nombre && (
                                  <p className="text-[11px] text-slate-400 mt-1 line-clamp-1 font-medium">{car.nombre_oficial}</p>
                                )}
                              </div>

                              {/* Fila inferior de la subcard: Acción y Botones */}
                              <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between">
                                <div className="flex items-center gap-1 text-xs font-black text-orange-600 group-hover:translate-x-1 transition-transform">
                                  <span>Ver Malla y Semestres</span>
                                  <ArrowRight size={13} />
                                </div>

                                <div className="flex items-center gap-2" onClick={(e) => e.stopPropagation()}>
                                  {/* Switch visual de activación */}
                                  <button
                                    type="button"
                                    onClick={(e) => void handleToggleCarreraActivo(car, e)}
                                    className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                                      car.activo ? "bg-emerald-500" : "bg-slate-300"
                                    }`}
                                    title={car.activo ? "Desactivar carrera" : "Activar carrera"}
                                  >
                                    <span
                                      className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow-sm ring-0 transition duration-200 ease-in-out ${
                                        car.activo ? "translate-x-4" : "translate-x-0"
                                      }`}
                                    />
                                  </button>

                                  <div className="h-4 w-px bg-slate-200" />

                                  <button
                                    onClick={() => {
                                      setCarEditing(car);
                                      setCarForm({
                                        codigo: car.codigo,
                                        nombre: car.nombre,
                                        nombre_oficial: car.nombre_oficial ?? "",
                                        duracion: car.duracion ?? "",
                                        modalidad_academica_id: car.modalidad_academica_id ?? 1,
                                        facultad_id: car.facultad_id ?? "",
                                        activo: car.activo ?? true,
                                      });
                                      setModalCarrera(true);
                                    }}
                                    className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 transition"
                                    title="Editar datos de carrera"
                                  >
                                    <Pencil size={13} />
                                  </button>
                                  <button
                                    onClick={async () => {
                                      if (confirm(`¿Eliminar la carrera "${car.nombre}"?`)) {
                                        await deleteCarrera(car.id);
                                        showToast("Carrera eliminada.");
                                        void loadData();
                                      }
                                    }}
                                    className="rounded-lg p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600 transition"
                                    title="Eliminar carrera"
                                  >
                                    <Trash2 size={13} />
                                  </button>
                                </div>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
          </div>
        </div>
      )}

      {/* ── MODAL: REGISTRAR NUEVA MALLA CURRICULAR (CON OPCIÓN DE COPIAR ANTERIOR) ── */}
      {modalMalla && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm animate-in fade-in">
          <div className="w-full max-w-lg rounded-3xl bg-white p-7 shadow-2xl border border-slate-100">
            <div className="flex items-center gap-3 mb-5">
              <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-orange-100 text-orange-600 font-bold">
                <Layers size={22} />
              </span>
              <div>
                <h3 className="text-base font-black text-slate-900">
                  Nueva Malla Curricular
                </h3>
                <p className="text-xs text-slate-400">
                  Registra un nuevo plan o versión curricular para el instituto
                </p>
              </div>
            </div>

            <div className="space-y-4">
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-black uppercase text-slate-500">Código *</label>
                  <input
                    value={mallaForm.codigo}
                    onChange={(e) => setMallaForm({ ...mallaForm, codigo: e.target.value.toUpperCase() })}
                    placeholder="MALLA-2026"
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm font-mono font-black text-orange-600 focus:outline-none focus:ring-2 focus:ring-orange-400"
                  />
                </div>
                <div className="col-span-2">
                  <label className="mb-1 block text-xs font-black uppercase text-slate-500">Nombre de la Malla *</label>
                  <input
                    value={mallaForm.nombre}
                    onChange={(e) => setMallaForm({ ...mallaForm, nombre: e.target.value })}
                    placeholder="Ej: Malla Curricular 2026 - 2028"
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm font-bold focus:outline-none focus:ring-2 focus:ring-orange-400"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-black uppercase text-slate-500">Resolución</label>
                  <input
                    value={mallaForm.resolucion}
                    onChange={(e) => setMallaForm({ ...mallaForm, resolucion: e.target.value })}
                    placeholder="0210/2023"
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm font-bold text-amber-900 bg-amber-50/40"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-black uppercase text-slate-500">Gestión Inicio</label>
                  <input
                    value={mallaForm.gestion_inicio}
                    onChange={(e) => setMallaForm({ ...mallaForm, gestion_inicio: e.target.value })}
                    placeholder="2026"
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm font-mono"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-black uppercase text-slate-500">Gestión Fin</label>
                  <input
                    value={mallaForm.gestion_fin}
                    onChange={(e) => setMallaForm({ ...mallaForm, gestion_fin: e.target.value })}
                    placeholder="2028"
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm font-mono"
                  />
                </div>
              </div>

              {/* Opción clave: Cargar datos de la malla anterior */}
              <div className="rounded-2xl border border-orange-200 bg-orange-50/60 p-4 space-y-2">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={clonarBaseMalla}
                    onChange={(e) => setClonarBaseMalla(e.target.checked)}
                    className="h-4 w-4 rounded text-orange-600 focus:ring-orange-500"
                  />
                  <span className="text-xs font-black text-slate-900">
                    Cargar asignaturas de la Malla Anterior como base inicial
                  </span>
                </label>
                <p className="text-[11px] text-slate-600 pl-6 leading-relaxed">
                  Se copiarán automáticamente todas las asignaturas de la malla anterior para que solo tengas que agregar o ajustar las nuevas materias de esta versión curricular.
                </p>
                {clonarBaseMalla && mallas.length > 0 && (
                  <div className="pl-6 pt-1">
                    <label className="block text-[10px] font-black uppercase text-slate-500 mb-1">Malla Origen a Copiar:</label>
                    <select
                      value={mallaBaseOrigenId}
                      onChange={(e) => setMallaBaseOrigenId(Number(e.target.value))}
                      className="w-full rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-700"
                    >
                      {mallas.map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.nombre} ({m.total_asignaturas} asignaturas)
                        </option>
                      ))}
                    </select>
                  </div>
                )}
              </div>

              <div>
                <label className="mb-1 block text-xs font-black uppercase text-slate-500">Descripción / Alcance</label>
                <textarea
                  value={mallaForm.descripcion}
                  onChange={(e) => setMallaForm({ ...mallaForm, descripcion: e.target.value })}
                  placeholder="Descripción de la malla, normativas o características..."
                  rows={2}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-700"
                />
              </div>
            </div>

            <div className="mt-6 flex justify-end gap-3 pt-3 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setModalMalla(false)}
                className="rounded-xl px-4 py-2 text-xs font-bold text-slate-600 hover:bg-slate-100"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={() => void handleSaveMalla()}
                disabled={savingMalla}
                className="rounded-xl px-5 py-2 text-xs font-bold text-white shadow-md shadow-orange-500/20"
                style={{ background: PRIMARY }}
              >
                {savingMalla ? "Guardando..." : "Crear Malla Curricular"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── MODAL: REGISTRAR NUEVA FACULTAD ──────────────────────────────── */}
      {modalFacultad && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm animate-in fade-in">
          <div className="w-full max-w-md rounded-3xl bg-white p-7 shadow-2xl border border-slate-100">
            <div className="flex items-center gap-3 mb-5">
              <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-blue-100 text-blue-600 font-bold">
                <Building2 size={22} />
              </span>
              <div>
                <h3 className="text-base font-black text-slate-900">Nueva Facultad</h3>
                <p className="text-xs text-slate-400">Registra una nueva facultad institucional</p>
              </div>
            </div>

            <div className="space-y-4">
              <div>
                <label className="mb-1 block text-xs font-black uppercase text-slate-500">Código de Facultad *</label>
                <input
                  value={facForm.codigo}
                  onChange={(e) => setFacForm({ ...facForm, codigo: e.target.value.toUpperCase() })}
                  placeholder="Ej: TECNOLOGIA / IDIOMAS"
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm font-mono font-bold"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-black uppercase text-slate-500">Nombre de la Facultad *</label>
                <input
                  value={facForm.nombre}
                  onChange={(e) => setFacForm({ ...facForm, nombre: e.target.value })}
                  placeholder="Ej: Fatek Idiomas / Fatek Tecnología"
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm font-bold"
                />
              </div>
            </div>

            <div className="mt-6 flex justify-end gap-3 pt-3 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setModalFacultad(false)}
                className="rounded-xl px-4 py-2 text-xs font-bold text-slate-600 hover:bg-slate-100"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={() => void handleSaveFacultad()}
                disabled={savingFac}
                className="rounded-xl px-5 py-2 text-xs font-bold text-white shadow-md shadow-blue-500/20 bg-blue-600"
              >
                {savingFac ? "Guardando..." : "Crear Facultad"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── MODAL: REGISTRAR / EDITAR CARRERA ────────────────────────────── */}
      {modalCarrera && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm animate-in fade-in">
          <div className="w-full max-w-lg rounded-3xl bg-white p-7 shadow-2xl border border-slate-100">
            <div className="flex items-center gap-3 mb-5">
              <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-orange-100 text-orange-600 font-bold">
                <School size={22} />
              </span>
              <div>
                <h3 className="text-base font-black text-slate-900">
                  {carEditing ? "Editar Carrera" : "Nueva Carrera"}
                </h3>
                <p className="text-xs text-slate-400">
                  {selectedMalla ? `Para la Malla: ${selectedMalla.nombre}` : "Configura los datos de la carrera"}
                </p>
              </div>
            </div>

            <div className="space-y-4">
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-black uppercase text-slate-500">Código *</label>
                  <input
                    value={carForm.codigo}
                    onChange={(e) => setCarForm({ ...carForm, codigo: e.target.value.toUpperCase() })}
                    placeholder="ING / SIS / ELE"
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm font-mono font-black text-orange-600"
                  />
                </div>
                <div className="col-span-2">
                  <label className="mb-1 block text-xs font-black uppercase text-slate-500">Nombre de la Carrera *</label>
                  <input
                    value={carForm.nombre}
                    onChange={(e) => setCarForm({ ...carForm, nombre: e.target.value })}
                    placeholder="Ej: Idioma Inglés"
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm font-bold"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-black uppercase text-slate-500">Facultad Perteneciente *</label>
                <select
                  value={carForm.facultad_id}
                  onChange={(e) => setCarForm({ ...carForm, facultad_id: e.target.value ? Number(e.target.value) : "" })}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm font-semibold text-slate-700"
                >
                  <option value="">Selecciona una Facultad</option>
                  {facultades.map((f) => (
                    <option key={f.id} value={f.id}>{f.nombre}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-black uppercase text-slate-500">
                  Régimen Académico (Tipo de Tiempo) *
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { id: 1, label: "⏱️ Semestral", desc: "6 Semestres" },
                    { id: 3, label: "📅 Anual", desc: "3 Años" },
                    { id: 2, label: "📦 Modular", desc: "Módulos" },
                  ].map((m) => {
                    const active = Number(carForm.modalidad_academica_id) === m.id;
                    return (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => {
                          setCarForm((prev) => ({
                            ...prev,
                            modalidad_academica_id: m.id,
                            duracion: !prev.duracion || prev.duracion === "6 Semestres" || prev.duracion === "3 Años" || prev.duracion === "Modular" || prev.duracion === "3 Años / 6 Semestres"
                              ? (m.id === 3 ? "3 Años" : m.id === 2 ? "Modular" : "6 Semestres")
                              : prev.duracion,
                          }));
                        }}
                        className={`flex flex-col items-center justify-center p-2.5 rounded-2xl border text-xs font-bold transition-all ${
                          active
                            ? "border-orange-500 bg-orange-50 text-orange-700 shadow-sm ring-1 ring-orange-400"
                            : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                        }`}
                      >
                        <span className="text-xs mb-0.5">{m.label}</span>
                        <span className="text-[10px] font-medium text-slate-400">{m.desc}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-black uppercase text-slate-500">Nombre Oficial (Resolución / Título)</label>
                <input
                  value={carForm.nombre_oficial}
                  onChange={(e) => setCarForm({ ...carForm, nombre_oficial: e.target.value })}
                  placeholder="Ej: Técnico Superior en Idioma Inglés"
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-black uppercase text-slate-500">Texto de Duración Visible</label>
                <input
                  value={carForm.duracion}
                  onChange={(e) => setCarForm({ ...carForm, duracion: e.target.value })}
                  placeholder="Ej: 3 Años o 6 Semestres"
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm font-medium"
                />
              </div>

              {/* Estado Operativo de la Carrera */}
              <div className="flex items-center justify-between rounded-2xl border border-slate-200 bg-slate-50/80 p-3.5">
                <div>
                  <p className="text-xs font-black uppercase text-slate-700">Estado de la Carrera</p>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    {carForm.activo
                      ? "Carrera ACTIVA para inscripciones y planificación este ciclo"
                      : "Carrera DESACTIVADA (inactiva este ciclo por falta de estudiantes)"}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setCarForm((prev) => ({ ...prev, activo: !prev.activo }))}
                  className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                    carForm.activo ? "bg-emerald-500" : "bg-slate-300"
                  }`}
                  title={carForm.activo ? "Desactivar carrera" : "Activar carrera"}
                >
                  <span
                    className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out ${
                      carForm.activo ? "translate-x-5" : "translate-x-0"
                    }`}
                  />
                </button>
              </div>
            </div>

            <div className="mt-6 flex justify-end gap-3 pt-3 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setModalCarrera(false)}
                className="rounded-xl px-4 py-2 text-xs font-bold text-slate-600 hover:bg-slate-100"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={() => void handleSaveCarrera()}
                disabled={savingCar}
                className="rounded-xl px-5 py-2 text-xs font-bold text-white shadow-md shadow-orange-500/20"
                style={{ background: PRIMARY }}
              >
                {savingCar ? "Guardando..." : carEditing ? "Actualizar" : "Crear e Ir a Semestres"}
              </button>
            </div>
          </div>
        </div>
      )}

      <Toast toast={toast} />
    </section>
  );
}
