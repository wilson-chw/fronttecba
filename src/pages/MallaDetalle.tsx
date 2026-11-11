import { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import {
  ArrowLeft, BookOpen, Plus, Pencil, Trash2, X,
  Clock, CheckCircle2, FileSpreadsheet, ChevronRight,
  Layers, School, Save, Sparkles, Building2, Copy
} from "lucide-react";

import { Toast } from "../components/Toast";
import { useToast } from "../hooks/useToast";
import {
  fetchCarreras, fetchNiveles, fetchPensum, createPensumItem,
  deletePensumItem, importarMallaExcel, clonarCarreraPensum,
  updateCarrera,
  fetchMallas, type PensumItem, type MallaItem
} from "../api/client";
import type { Carrera, CatalogoItem } from "../types/api";

const PRIMARY = "#dc661f";

export function MallaDetallePage() {
  const { carreraId, mallaId } = useParams<{ carreraId: string; mallaId?: string }>();
  const navigate = useNavigate();
  const { toast, showToast } = useToast();

  const mallaIdNum = Number(mallaId || 1);

  const [carrera, setCarrera]       = useState<Carrera | null>(null);
  const [malla, setMalla]           = useState<MallaItem | null>(null);
  const [niveles, setNiveles]       = useState<CatalogoItem[]>([]);
  const [pensum, setPensum]         = useState<PensumItem[]>([]);
  const [loading, setLoading]       = useState(true);
  const [importando, setImportando] = useState(false);
  const [clonando, setClonando]     = useState(false);

  // Semestre / Nivel activo
  const [activeNivelId, setActiveNivelId] = useState<number>(3); // 3 = 1er Semestre por defecto
  const [nivelesVisiblesIds, setNivelesVisiblesIds] = useState<number[] | null>(null);
  const [menuAgregarNivel, setMenuAgregarNivel] = useState(false);

  // Formulario de Asignatura (los 8 campos del Excel)
  const [showForm, setShowForm] = useState(false);
  const [asigForm, setAsigForm] = useState({
    id: undefined as number | undefined,
    orden: 1,
    codigo_asignatura: "",
    codigo_carrera: "",
    resolucion: "0210/2023",
    nombre_asignatura: "",
    curso: "1",
    horas: 30,
    prerrequisito: "0",
  });
  const [savingAsig, setSavingAsig] = useState(false);

  useEffect(() => {
    void loadData();
  }, [carreraId, mallaId]);

  const loadData = async () => {
    if (!carreraId) return;
    setLoading(true);
    try {
      const [carsRes, nivsRes, mallasRes, pensumRes] = await Promise.all([
        fetchCarreras({ page: 1, pageSize: 100 }),
        fetchNiveles(),
        fetchMallas().catch(() => []),
        fetchPensum({ carrera_id: Number(carreraId), malla_id: mallaIdNum }),
      ]);

      const foundCar = carsRes.items.find((c) => c.id === Number(carreraId)) || null;
      setCarrera(foundCar);
      setNiveles(nivsRes);
      setPensum(pensumRes);

      const foundMalla = mallasRes.find((m) => m.id === mallaIdNum) || null;
      setMalla(foundMalla);

      // Si la carrera tiene materias en algún nivel, activamos el primero disponible
      if (pensumRes.length > 0 && pensumRes[0].nivel_academico_id) {
        setActiveNivelId(pensumRes[0].nivel_academico_id);
      }
    } catch {
      showToast("Error al cargar la malla de la carrera.");
    } finally {
      setLoading(false);
    }
  };

  // Determinar si la carrera es anual, modular o semestral
  const esAnual =
    carrera?.modalidad_academica_id === 3 ||
    (carrera?.nombre.toLowerCase().includes("enfermer") ?? false) ||
    pensum.some((p) => (p.nivel_nombre || "").toLowerCase().includes("año"));

  const esModular =
    carrera?.modalidad_academica_id === 2 ||
    pensum.some((p) => (p.nivel_nombre || "").toLowerCase().includes("modulo"));

  const esSemestral = !esAnual && !esModular;

  // Cursos / Niveles disponibles calculados dinámicamente
  const semestresDisponibles: CatalogoItem[] = (() => {
    if (nivelesVisiblesIds !== null) {
      return niveles.filter((n) => nivelesVisiblesIds.includes(n.id));
    }

    const idsConMaterias = pensum
      .map((p) => p.nivel_academico_id)
      .filter((id): id is number => Boolean(id));

    if (esAnual) {
      const anios = niveles.filter((n) => n.nombre.toLowerCase().includes("año")).slice(0, 4);
      const conMat = niveles.filter((n) => idsConMaterias.includes(n.id));
      const map = new Map<number, CatalogoItem>();
      [...anios, ...conMat].forEach((n) => map.set(n.id, n));
      return Array.from(map.values()).sort((a, b) => a.id - b.id);
    }

    if (esModular) {
      const mods = niveles.filter((n) => n.nombre.toLowerCase().includes("modulo")).slice(0, 6);
      const conMat = niveles.filter((n) => idsConMaterias.includes(n.id));
      const map = new Map<number, CatalogoItem>();
      [...mods, ...conMat].forEach((n) => map.set(n.id, n));
      return Array.from(map.values()).sort((a, b) => a.id - b.id);
    }

    // Por defecto Semestral: 1er al 6to Semestre
    const sems = niveles.filter((n) => n.nombre.toLowerCase().includes("semestre")).slice(0, 6);
    const conMat = niveles.filter((n) => idsConMaterias.includes(n.id));
    const map = new Map<number, CatalogoItem>();
    [...sems, ...conMat].forEach((n) => map.set(n.id, n));
    return Array.from(map.values()).sort((a, b) => a.id - b.id);
  })();

  const activeNivel = niveles.find((n) => n.id === activeNivelId) || semestresDisponibles[0];

  // Si activeNivelId no está en semestresDisponibles, sincronizar
  useEffect(() => {
    if (semestresDisponibles.length > 0 && !semestresDisponibles.some((n) => n.id === activeNivelId)) {
      setActiveNivelId(semestresDisponibles[0].id);
    }
  }, [semestresDisponibles, activeNivelId]);

  // Cambiar modalidad de la carrera (Semestral vs Anual vs Modular)
  const handleCambiarModalidad = async (modId: number) => {
    if (!carrera) return;
    try {
      await updateCarrera(carrera.id, { modalidad_academica_id: modId });
      setCarrera({ ...carrera, modalidad_academica_id: modId });
      setNivelesVisiblesIds(null);
      const modNombre = modId === 3 ? "Anual" : modId === 2 ? "Modular" : "Semestral";
      showToast(`Carrera configurada en modalidad ${modNombre}.`);
    } catch {
      showToast("Error al guardar la modalidad de la carrera.");
    }
  };

  // Ocultar / Quitar un nivel vacío
  const handleQuitarNivel = (nivelId: number, e: React.MouseEvent) => {
    e.stopPropagation();
    const tieneMaterias = pensum.some((p) => p.nivel_academico_id === nivelId);
    if (tieneMaterias) {
      showToast("No se puede ocultar: este nivel contiene materias asignadas.");
      return;
    }

    const actuales = semestresDisponibles.map((n) => n.id);
    const nuevos = actuales.filter((id) => id !== nivelId);
    setNivelesVisiblesIds(nuevos);

    if (activeNivelId === nivelId && nuevos.length > 0) {
      setActiveNivelId(nuevos[0]);
    }
    showToast("Nivel vacío retirado.");
  };

  // Agregar un nivel a los visibles
  const handleAgregarNivel = (nivelId: number) => {
    const actuales = semestresDisponibles.map((n) => n.id);
    if (!actuales.includes(nivelId)) {
      const nuevos = [...actuales, nivelId].sort((a, b) => a - b);
      setNivelesVisiblesIds(nuevos);
    }
    setActiveNivelId(nivelId);
    setMenuAgregarNivel(false);
    showToast("Nivel añadido al plan de estudios.");
  };

  // Asignaturas del semestre activo
  const asignaturasDelSemestre = pensum.filter(
    (p) => p.nivel_academico_id === activeNivelId
  );

  // Importar Excel oficial
  const handleImportarExcel = async () => {
    if (!carrera) return;
    setImportando(true);
    try {
      const res = await importarMallaExcel(carrera.id, mallaIdNum);
      showToast(`¡Se cargaron ${res.asignaturas_importadas} asignaturas oficiales desde el Excel!`);
      const items = await fetchPensum({ carrera_id: carrera.id, malla_id: mallaIdNum });
      setPensum(items);
    } catch (err: any) {
      showToast(err?.response?.data?.detail || "Error al cargar desde el Excel.");
    } finally {
      setImportando(false);
    }
  };

  // Copiar asignaturas de la Malla Anterior (RIIT 18-25)
  const handleClonarDesdeMallaAnterior = async (origenId: number = 1) => {
    if (!carrera) return;
    setClonando(true);
    try {
      const res = await clonarCarreraPensum({
        carrera_id: carrera.id,
        malla_origen_id: origenId,
        malla_destino_id: mallaIdNum,
      });
      showToast(`¡${res.message}! Ahora puedes agregar nuevas materias.`);
      const items = await fetchPensum({ carrera_id: carrera.id, malla_id: mallaIdNum });
      setPensum(items);
    } catch (err: any) {
      showToast(err?.response?.data?.detail || "No se pudo copiar las materias de la malla anterior.");
    } finally {
      setClonando(false);
    }
  };

  // Abrir formulario para agregar nueva asignatura
  const handleOpenAddAsignatura = () => {
    const nextOrden = asignaturasDelSemestre.length + 1;
    const cursoStr = activeNivel ? activeNivel.nombre.replace(/\D/g, "") || "1" : "1";
    setAsigForm({
      id: undefined,
      orden: nextOrden,
      codigo_asignatura: "",
      codigo_carrera: carrera?.codigo || "",
      resolucion: malla?.resolucion || "0210/2023",
      nombre_asignatura: "",
      curso: cursoStr,
      horas: 30,
      prerrequisito: "0",
    });
    setShowForm(true);
  };

  // Guardar Asignatura
  const handleSaveAsignatura = async () => {
    if (!asigForm.codigo_asignatura.trim() || !asigForm.nombre_asignatura.trim()) {
      showToast("Código y nombre de la asignatura son obligatorios.");
      return;
    }
    if (!carrera || !activeNivelId) return;

    setSavingAsig(true);
    try {
      await createPensumItem({
        carrera_id: carrera.id,
        malla_id: mallaIdNum,
        nivel_academico_id: activeNivelId,
        codigo_asignatura: asigForm.codigo_asignatura.trim().toUpperCase(),
        codigo_en_carrera: asigForm.codigo_asignatura.trim().toUpperCase(),
        nombre_asignatura: asigForm.nombre_asignatura.trim(),
        resolucion: asigForm.resolucion.trim() || malla?.resolucion || "0210/2023",
        prerrequisito: asigForm.prerrequisito.trim() || "0",
        horas: Number(asigForm.horas) || 30,
        orden: Number(asigForm.orden) || 1,
      });

      showToast("Asignatura registrada correctamente en este semestre.");
      setShowForm(false);
      const items = await fetchPensum({ carrera_id: carrera.id, malla_id: mallaIdNum });
      setPensum(items);
    } catch {
      showToast("Error al guardar asignatura.");
    } finally {
      setSavingAsig(false);
    }
  };

  // Eliminar asignatura del semestre
  const handleDelete = async (pensumId: number) => {
    if (!confirm("¿Deseas eliminar esta asignatura del semestre en esta malla?")) return;
    try {
      await deletePensumItem(pensumId);
      showToast("Asignatura eliminada del semestre.");
      if (carrera) {
        const items = await fetchPensum({ carrera_id: carrera.id, malla_id: mallaIdNum });
        setPensum(items);
      }
    } catch {
      showToast("Error al eliminar asignatura.");
    }
  };

  // Pasar al siguiente semestre
  const handleGoNextSemester = () => {
    const currentIndex = semestresDisponibles.findIndex((n) => n.id === activeNivelId);
    if (currentIndex >= 0 && currentIndex < semestresDisponibles.length - 1) {
      setActiveNivelId(semestresDisponibles[currentIndex + 1].id);
      setShowForm(false);
    }
  };

  if (loading) {
    return (
      <div className="py-24 text-center text-sm font-semibold text-slate-400">
        Cargando Malla Curricular...
      </div>
    );
  }

  if (!carrera) {
    return (
      <div className="rounded-3xl bg-white p-12 text-center border border-slate-200">
        <School size={40} className="mx-auto mb-3 text-slate-300" />
        <h3 className="text-base font-bold text-slate-800">Carrera no encontrada</h3>
        <button
          onClick={() => navigate("/admin/academico")}
          className="mt-4 rounded-xl px-4 py-2 text-xs font-bold text-white bg-orange-500"
        >
          Volver a Académico
        </button>
      </div>
    );
  }

  const totalHorasSemestre = asignaturasDelSemestre.reduce((a, c) => a + (c.horas || 0), 0);
  const totalHorasCarrera = pensum.reduce((a, c) => a + (c.horas || 0), 0);

  return (
    <section className="space-y-6 pb-12">
      {/* ── BREADCRUMB & REGRESO ────────────────────────────────────────── */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="flex items-center gap-2 text-xs font-bold text-slate-500">
          <button
            onClick={() => navigate("/admin/academico")}
            className="flex items-center gap-1 text-slate-600 hover:text-orange-600 transition"
          >
            <ArrowLeft size={14} /> Mallas Curriculares
          </button>
          <span>/</span>
          <span className="text-slate-700 font-semibold">{malla?.nombre || `Malla #${mallaIdNum}`}</span>
          <span>/</span>
          <span className="text-orange-600 font-bold">{carrera.nombre}</span>
        </div>

        <div className="flex items-center gap-2">
          {mallaIdNum !== 1 && (
            <button
              onClick={() => void handleClonarDesdeMallaAnterior(1)}
              disabled={clonando}
              className="flex items-center gap-1.5 rounded-xl border border-orange-300 bg-orange-50 px-3.5 py-2 text-xs font-bold text-orange-700 hover:bg-orange-100 transition shadow-sm disabled:opacity-50"
              title="Cargar y clonar todas las asignaturas de la Malla Oficial RIIT como base inicial"
            >
              <Copy size={14} />
              {clonando ? "Copiando..." : "📋 Copiar datos de Malla RIIT 18-25"}
            </button>
          )}

          <button
            onClick={() => void handleImportarExcel()}
            disabled={importando}
            className="flex items-center gap-2 rounded-xl border border-emerald-300 bg-emerald-50 px-4 py-2 text-xs font-bold text-emerald-800 hover:bg-emerald-100 transition shadow-sm disabled:opacity-50"
          >
            <FileSpreadsheet size={15} className="text-emerald-600" />
            {importando ? "Cargando Malla..." : "⚡ Cargar desde Excel RIIT"}
          </button>
        </div>
      </div>

      {/* ── BANNER INFORMATIVO DE LA CARRERA Y MALLA ──────────────────────── */}
      <div className="rounded-3xl bg-white p-6 sm:p-8 border border-slate-200/80 shadow-sm">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-6">
          <div className="flex items-start gap-4">
            <span
              className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl font-black text-xl text-white shadow-md shadow-orange-500/20"
              style={{ background: PRIMARY }}
            >
              {carrera.codigo}
            </span>
            <div>
              <div className="flex flex-wrap items-center gap-2 mb-1">
                <span className="rounded-full bg-orange-100 px-3 py-0.5 text-xs font-black text-orange-700">
                  Código: {carrera.codigo}
                </span>
                <span className="rounded-full bg-slate-100 px-3 py-0.5 text-xs font-bold text-slate-600">
                  {carrera.facultad_nombre || "Facultad General"}
                </span>
                <span className="rounded-full bg-amber-50 px-3 py-0.5 text-xs font-bold text-amber-800 border border-amber-200">
                  Malla: {malla?.nombre || `Malla #${mallaIdNum}`}
                </span>
                <button
                  type="button"
                  onClick={async () => {
                    if (!carrera) return;
                    const nuevoEstado = !carrera.activo;
                    setCarrera({ ...carrera, activo: nuevoEstado });
                    try {
                      await updateCarrera(carrera.id, { activo: nuevoEstado });
                      showToast(
                        nuevoEstado
                          ? `Carrera "${carrera.nombre}" activada.`
                          : `Carrera "${carrera.nombre}" desactivada (pausada este ciclo).`,
                        "ok"
                      );
                    } catch {
                      setCarrera({ ...carrera, activo: carrera.activo });
                      showToast("Error al cambiar estado de la carrera.", "error");
                    }
                  }}
                  className={`flex items-center gap-1.5 rounded-full px-3 py-0.5 text-xs font-bold border transition shadow-xs ${
                    carrera.activo
                      ? "bg-emerald-50 text-emerald-700 border-emerald-300 hover:bg-emerald-100"
                      : "bg-slate-100 text-slate-600 border-slate-300 hover:bg-amber-50 hover:text-amber-700 hover:border-amber-300"
                  }`}
                  title="Click para cambiar estado de activación"
                >
                  <span className={`h-2 w-2 rounded-full ${carrera.activo ? "bg-emerald-500 animate-pulse" : "bg-slate-400"}`} />
                  {carrera.activo ? "Carrera Activa" : "Carrera Desactivada"}
                </button>
              </div>
              <h1 className="text-2xl font-black text-slate-900 tracking-tight leading-snug">
                {carrera.nombre}
              </h1>
              {carrera.nombre_oficial && (
                <p className="text-xs text-slate-500 mt-1 font-medium">{carrera.nombre_oficial}</p>
              )}
            </div>
          </div>

          <div className="flex items-center gap-4 border-t md:border-t-0 md:border-l border-slate-100 pt-4 md:pt-0 md:pl-6">
            <div className="text-center px-3">
              <span className="block text-2xl font-black text-slate-900">{pensum.length}</span>
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Asignaturas</span>
            </div>
            <div className="h-8 w-px bg-slate-200" />
            <div className="text-center px-3">
              <span className="block text-2xl font-black text-orange-600">{totalHorasCarrera}</span>
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Horas Totales</span>
            </div>
            <div className="h-8 w-px bg-slate-200" />
            <div className="text-center px-3">
              <span className="block text-2xl font-black text-slate-900">
                {semestresDisponibles.length}
              </span>
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                {esAnual ? "Años" : esModular ? "Módulos" : "Semestres"}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* ── CUADRO DE AVISO SI ESTA CARRERA ESTÁ VACÍA EN ESTA MALLA ─────── */}
      {pensum.length === 0 && (
        <div className="rounded-3xl bg-amber-50/80 border border-amber-200 p-8 text-center space-y-4 animate-in fade-in">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-100 text-amber-700 mx-auto">
            <Sparkles size={28} />
          </div>
          <div>
            <h4 className="text-base font-black text-slate-900">
              Esta carrera aún no tiene asignaturas en {malla?.nombre || "esta Malla"}
            </h4>
            <p className="text-xs text-slate-600 max-w-lg mx-auto mt-1">
              Puedes cargar los datos de la anterior malla curricular (RIIT 18-25) como base para empezar a agregar tus nuevas materias, o cargar las asignaturas directamente.
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            {mallaIdNum !== 1 && (
              <button
                onClick={() => void handleClonarDesdeMallaAnterior(1)}
                disabled={clonando}
                className="flex items-center gap-2 rounded-xl bg-orange-600 px-5 py-2.5 text-xs font-black text-white shadow-md shadow-orange-500/20 hover:scale-[1.02] active:scale-[0.98] transition"
              >
                <Copy size={15} />
                {clonando ? "Copiando datos de la anterior..." : "📋 Copiar datos de la Malla Anterior (RIIT 18-25)"}
              </button>
            )}
            <button
              onClick={() => void handleImportarExcel()}
              disabled={importando}
              className="flex items-center gap-2 rounded-xl border border-emerald-300 bg-emerald-50 px-4 py-2.5 text-xs font-bold text-emerald-800 hover:bg-emerald-100 transition"
            >
              <FileSpreadsheet size={15} />
              ⚡ Cargar desde Excel RIIT
            </button>
            <button
              onClick={handleOpenAddAsignatura}
              className="flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-xs font-bold text-slate-700 hover:bg-slate-50 transition"
            >
              <Plus size={15} />
              + Agregar asignatura manual
            </button>
          </div>
        </div>
      )}

      {/* ── NAVEGACIÓN DE SEMESTRES O AÑOS FORMATIVOS (PESTAÑAS / CARDS) ─────── */}
      <div className="space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-black uppercase tracking-wider text-slate-800">
              1. Selecciona el {esAnual ? "Año Formativo" : esModular ? "Módulo" : "Semestre"}
            </h2>
            <p className="text-xs text-slate-400 font-medium">
              Haz clic en un curso para ver y registrar sus materias oficiales
            </p>
          </div>

          {/* Selector de Régimen y Botón de Agregar Nivel */}
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl">
              <button
                type="button"
                onClick={() => void handleCambiarModalidad(3)}
                className={`px-3 py-1 rounded-lg text-xs font-bold transition ${
                  esAnual ? "bg-white text-orange-600 shadow-sm" : "text-slate-600 hover:text-slate-900"
                }`}
                title="Cambiar carrera a modalidad Anual (Años)"
              >
                📅 Anual (Años)
              </button>
              <button
                type="button"
                onClick={() => void handleCambiarModalidad(1)}
                className={`px-3 py-1 rounded-lg text-xs font-bold transition ${
                  esSemestral ? "bg-white text-orange-600 shadow-sm" : "text-slate-600 hover:text-slate-900"
                }`}
                title="Cambiar carrera a modalidad Semestral"
              >
                🎓 Semestral
              </button>
              <button
                type="button"
                onClick={() => void handleCambiarModalidad(2)}
                className={`px-3 py-1 rounded-lg text-xs font-bold transition ${
                  esModular ? "bg-white text-orange-600 shadow-sm" : "text-slate-600 hover:text-slate-900"
                }`}
                title="Cambiar carrera a modalidad Modular"
              >
                📦 Modular
              </button>
            </div>

            {/* Menú para agregar nivel / curso */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setMenuAgregarNivel(!menuAgregarNivel)}
                className="flex items-center gap-1.5 rounded-xl border border-dashed border-orange-300 bg-orange-50 px-3.5 py-1.5 text-xs font-bold text-orange-700 hover:bg-orange-100 transition shadow-sm"
              >
                <Plus size={14} /> + Agregar Curso
              </button>

              {menuAgregarNivel && (
                <div className="absolute right-0 top-full mt-1.5 z-30 w-56 rounded-2xl bg-white p-2 shadow-xl border border-slate-200 space-y-1">
                  <p className="px-2.5 py-1 text-[11px] font-black uppercase tracking-wider text-slate-400">
                    Selecciona el nivel a añadir
                  </p>
                  <div className="max-h-52 overflow-y-auto space-y-0.5">
                    {niveles
                      .filter((n) => !semestresDisponibles.some((s) => s.id === n.id))
                      .map((n) => (
                        <button
                          key={n.id}
                          type="button"
                          onClick={() => handleAgregarNivel(n.id)}
                          className="w-full text-left px-3 py-1.5 rounded-xl text-xs font-bold text-slate-700 hover:bg-orange-50 hover:text-orange-600 transition flex items-center justify-between"
                        >
                          <span>{n.nombre}</span>
                          <Plus size={12} className="text-slate-400" />
                        </button>
                      ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3">
          {semestresDisponibles.map((niv, index) => {
            const materiasDelNiv = pensum.filter((p) => p.nivel_academico_id === niv.id);
            const hrsDelNiv = materiasDelNiv.reduce((acc, curr) => acc + (curr.horas || 0), 0);
            const isActive = activeNivelId === niv.id;

            return (
              <button
                key={niv.id}
                type="button"
                onClick={() => {
                  setActiveNivelId(niv.id);
                  setShowForm(false);
                }}
                className={`group relative flex flex-col justify-between rounded-2xl p-4 text-left transition-all duration-200 border ${
                  isActive
                    ? "bg-white border-orange-500 shadow-lg ring-2 ring-orange-400/20 -translate-y-1"
                    : "bg-white border-slate-200 hover:border-slate-300 hover:shadow"
                }`}
              >
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <span
                      className={`flex h-6 w-6 items-center justify-center rounded-lg text-xs font-black font-mono transition ${
                        isActive
                          ? "bg-orange-500 text-white"
                          : "bg-slate-100 text-slate-600 group-hover:bg-slate-200"
                      }`}
                    >
                      {index + 1}
                    </span>
                    <div className="flex items-center gap-1.5">
                      {materiasDelNiv.length > 0 ? (
                        <span className="flex h-2 w-2 rounded-full bg-emerald-500" title="Contiene asignaturas" />
                      ) : (
                        <span
                          onClick={(e) => handleQuitarNivel(niv.id, e)}
                          className="opacity-0 group-hover:opacity-100 p-0.5 rounded text-slate-400 hover:text-red-600 hover:bg-red-50 transition"
                          title="Ocultar este curso vacío"
                        >
                          <X size={13} />
                        </span>
                      )}
                    </div>
                  </div>
                  <h4 className={`text-sm font-black ${isActive ? "text-orange-600" : "text-slate-800"}`}>
                    {niv.nombre}
                  </h4>
                </div>

                <div className="mt-3 pt-2 border-t border-slate-100 flex items-center justify-between text-[11px] font-bold text-slate-400">
                  <span>{materiasDelNiv.length} mat.</span>
                  <span>{hrsDelNiv} hrs</span>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* ── TABLA OFICIAL DE ASIGNATURAS DEL SEMESTRE (CAMPOS DEL EXCEL) ─── */}
      <div className="rounded-3xl bg-white border border-slate-200/80 shadow-sm overflow-hidden">
        {/* Cabecera de la tabla */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-slate-100 px-7 py-5 bg-slate-50/60">
          <div>
            <div className="flex items-center gap-2">
              <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-orange-500 text-white font-mono text-xs font-black">
                {activeNivel?.nombre.replace(/\D/g, "") || "1"}
              </span>
              <h3 className="text-base font-black text-slate-900">
                Asignaturas del {activeNivel?.nombre}
              </h3>
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              Campos oficiales de la Malla Curricular ({malla?.nombre || "TECBA"}).
            </p>
          </div>

          <div className="flex items-center gap-3">
            <button
              onClick={handleOpenAddAsignatura}
              className="flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-bold text-white shadow-md shadow-orange-500/20 transition hover:scale-[1.02]"
              style={{ background: PRIMARY }}
            >
              <Plus size={15} /> + Agregar Asignatura a {activeNivel?.nombre}
            </button>
          </div>
        </div>

        {/* Formulario rápido desplegable para registrar Asignatura */}
        {showForm && (
          <div className="border-b border-orange-200 bg-orange-50/40 p-6 sm:p-7 space-y-4 animate-in fade-in">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Sparkles size={16} className="text-orange-600" />
                <h4 className="text-sm font-black text-slate-900">
                  {asigForm.id ? "Editar Asignatura" : `Nueva Asignatura para ${activeNivel?.nombre}`}
                </h4>
              </div>
              <button onClick={() => setShowForm(false)} className="rounded-xl p-1 text-slate-400 hover:bg-slate-200">
                <X size={16} />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
              <div>
                <label className="mb-1 block text-xs font-black uppercase text-slate-500">1. N° Orden</label>
                <input
                  type="number"
                  value={asigForm.orden}
                  onChange={(e) => setAsigForm({ ...asigForm, orden: Number(e.target.value) })}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-mono font-bold"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-black uppercase text-slate-500">2. Código Asignatura *</label>
                <input
                  value={asigForm.codigo_asignatura}
                  onChange={(e) => setAsigForm({ ...asigForm, codigo_asignatura: e.target.value.toUpperCase() })}
                  placeholder="Ej: IBA-100"
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-mono font-black text-orange-600 focus:outline-none focus:ring-2 focus:ring-orange-400"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-black uppercase text-slate-500">3. Código Carrera</label>
                <input
                  value={asigForm.codigo_carrera}
                  onChange={(e) => setAsigForm({ ...asigForm, codigo_carrera: e.target.value.toUpperCase() })}
                  className="w-full rounded-xl border border-slate-200 bg-slate-100 px-3 py-2 text-sm font-mono font-bold text-slate-700"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-black uppercase text-slate-500">4. Resolución</label>
                <input
                  value={asigForm.resolucion}
                  onChange={(e) => setAsigForm({ ...asigForm, resolucion: e.target.value })}
                  placeholder="Ej: 0210/2023"
                  className="w-full rounded-xl border border-amber-200 bg-amber-50/50 px-3 py-2 text-sm font-bold text-amber-900"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-black uppercase text-slate-500">5. Nombre de la Asignatura *</label>
                <input
                  value={asigForm.nombre_asignatura}
                  onChange={(e) => setAsigForm({ ...asigForm, nombre_asignatura: e.target.value })}
                  placeholder="Ej: INGLÉS BÁSICO I"
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-bold focus:outline-none focus:ring-2 focus:ring-orange-400"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-black uppercase text-slate-500">6. Curso / Semestre</label>
                <input
                  value={asigForm.curso}
                  onChange={(e) => setAsigForm({ ...asigForm, curso: e.target.value })}
                  placeholder="1"
                  className="w-full rounded-xl border border-slate-200 bg-slate-100 px-3 py-2 text-sm font-mono font-bold"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-black uppercase text-slate-500">7. Horas</label>
                <input
                  type="number"
                  value={asigForm.horas}
                  onChange={(e) => setAsigForm({ ...asigForm, horas: Number(e.target.value) })}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-bold"
                />
              </div>

              <div className="sm:col-span-4">
                <label className="mb-1 block text-xs font-black uppercase text-slate-500">8. Requerimiento (Prerrequisito)</label>
                <div className="flex gap-2">
                  <input
                    value={asigForm.prerrequisito}
                    onChange={(e) => setAsigForm({ ...asigForm, prerrequisito: e.target.value })}
                    placeholder="Ej: 0 (o código de materia previa como IBA-100)"
                    className="flex-1 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-mono font-bold"
                  />
                  <button
                    type="button"
                    onClick={() => setAsigForm({ ...asigForm, prerrequisito: "0" })}
                    className="rounded-xl px-3 py-2 text-xs font-bold text-slate-600 bg-slate-100 hover:bg-slate-200"
                  >
                    Sin requisito (0)
                  </button>
                </div>
              </div>
            </div>

            <div className="flex justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setShowForm(false)}
                className="rounded-xl px-4 py-2 text-xs font-bold text-slate-600 hover:bg-slate-200"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={() => void handleSaveAsignatura()}
                disabled={savingAsig}
                className="flex items-center gap-1.5 rounded-xl px-5 py-2 text-xs font-bold text-white shadow-md shadow-orange-500/20"
                style={{ background: PRIMARY }}
              >
                <Save size={14} />
                {savingAsig ? "Guardando..." : "Guardar Asignatura en este Semestre"}
              </button>
            </div>
          </div>
        )}

        {/* Tabla completa de Asignaturas */}
        <div className="overflow-x-auto">
          {asignaturasDelSemestre.length === 0 ? (
            <div className="py-16 text-center">
              <BookOpen size={40} className="mx-auto mb-3 text-slate-200" />
              <h4 className="text-base font-bold text-slate-700">
                Aún no hay asignaturas registradas en el {activeNivel?.nombre}
              </h4>
              <p className="text-xs text-slate-400 mt-1 max-w-sm mx-auto">
                Puedes registrar las materias manualmente con el botón superior o copiar desde la malla anterior.
              </p>
              <button
                onClick={handleOpenAddAsignatura}
                className="mt-4 rounded-xl px-4 py-2 text-xs font-bold text-white shadow-md shadow-orange-500/20"
                style={{ background: PRIMARY }}
              >
                + Agregar primera asignatura
              </button>
            </div>
          ) : (
            <table className="min-w-full text-left text-xs">
              <thead className="bg-slate-50 text-[11px] font-black uppercase tracking-wider text-slate-600 border-b border-slate-200">
                <tr>
                  <th className="px-5 py-3.5 text-center">N°</th>
                  <th className="px-5 py-3.5">Código Asignatura</th>
                  <th className="px-5 py-3.5 text-center">Código Carrera</th>
                  <th className="px-5 py-3.5 text-center">Resolución</th>
                  <th className="px-5 py-3.5">Nombre de la Asignatura</th>
                  <th className="px-5 py-3.5 text-center">Curso</th>
                  <th className="px-5 py-3.5 text-center">Horas</th>
                  <th className="px-5 py-3.5">Requerimiento</th>
                  <th className="px-5 py-3.5 text-center">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white">
                {asignaturasDelSemestre.map((item, idx) => (
                  <tr key={item.id} className="hover:bg-orange-50/30 transition-colors">
                    {/* 1. N° */}
                    <td className="px-5 py-3.5 font-mono font-bold text-slate-400 text-center">
                      {item.orden || idx + 1}
                    </td>

                    {/* 2. Código Asignatura */}
                    <td className="px-5 py-3.5 font-mono font-black text-orange-600 text-sm">
                      {item.asignatura_codigo}
                    </td>

                    {/* 3. Código Carrera */}
                    <td className="px-5 py-3.5 text-center">
                      <span className="rounded-md bg-blue-50 px-2.5 py-0.5 font-mono text-[10px] font-bold text-blue-700 border border-blue-200">
                        {carrera.codigo}
                      </span>
                    </td>

                    {/* 4. Resolución */}
                    <td className="px-5 py-3.5 text-center">
                      <span className="rounded-md bg-amber-50 px-2.5 py-0.5 text-[11px] font-black text-amber-800 border border-amber-200">
                        {item.resolucion || malla?.resolucion || "0210/2023"}
                      </span>
                    </td>

                    {/* 5. Nombre Asignatura */}
                    <td className="px-5 py-3.5 font-bold text-slate-800 text-sm">
                      {item.asignatura_nombre}
                    </td>

                    {/* 6. Curso */}
                    <td className="px-5 py-3.5 font-mono text-center font-bold text-slate-600">
                      {activeNivel?.nombre.replace(/\D/g, "") || "1"}
                    </td>

                    {/* 7. Horas */}
                    <td className="px-5 py-3.5 text-center">
                      <span className="rounded-md bg-slate-100 px-3 py-1 font-mono font-black text-slate-700">
                        {item.horas || 30} hrs
                      </span>
                    </td>

                    {/* 8. Requerimiento */}
                    <td className="px-5 py-3.5">
                      <span
                        className={`rounded-md px-2.5 py-0.5 font-mono text-[11px] font-bold ${
                          !item.prerrequisito || item.prerrequisito === "0" || item.prerrequisito.toUpperCase() === "NINGUNO"
                            ? "bg-slate-100 text-slate-500"
                            : "bg-purple-50 text-purple-700 border border-purple-200"
                        }`}
                      >
                        {item.prerrequisito && item.prerrequisito !== "0" ? item.prerrequisito : "0 / Ninguno"}
                      </span>
                    </td>

                    {/* Acciones */}
                    <td className="px-5 py-3.5 text-center">
                      <div className="flex items-center justify-center gap-1.5">
                        <button
                          onClick={() => {
                            setAsigForm({
                              id: item.id,
                              orden: item.orden || idx + 1,
                              codigo_asignatura: item.asignatura_codigo,
                              codigo_carrera: carrera.codigo,
                              resolucion: item.resolucion || malla?.resolucion || "0210/2023",
                              nombre_asignatura: item.asignatura_nombre,
                              curso: activeNivel?.nombre.replace(/\D/g, "") || "1",
                              horas: item.horas || 30,
                              prerrequisito: item.prerrequisito || "0",
                            });
                            setShowForm(true);
                          }}
                          className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                          title="Editar asignatura"
                        >
                          <Pencil size={14} />
                        </button>
                        <button
                          onClick={() => void handleDelete(item.id)}
                          className="rounded-lg p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600"
                          title="Eliminar de este semestre"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        {/* Pie de la tabla con métricas y botón de siguiente semestre */}
        <div className="border-t border-slate-100 px-7 py-4 bg-slate-50 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="flex items-center gap-4 text-xs font-bold text-slate-600">
            <span>Asignaturas en este semestre: {asignaturasDelSemestre.length}</span>
            <span>•</span>
            <span>Carga Horaria: {totalHorasSemestre} Horas</span>
          </div>

          <div className="flex items-center gap-3">
            <button
              onClick={handleGoNextSemester}
              className="flex items-center gap-1 rounded-xl px-4 py-2 text-xs font-bold text-orange-600 bg-orange-50 hover:bg-orange-100 transition"
            >
              <span>Ir al Siguiente Semestre</span>
              <ChevronRight size={15} />
            </button>
          </div>
        </div>
      </div>

      <Toast toast={toast} />
    </section>
  );
}
