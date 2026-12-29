import { useEffect, useMemo, useState } from "react";
import {
  ArrowLeft,
  BookOpen,
  Calendar,
  ChevronRight,
  Download,
  FileSpreadsheet,
  GraduationCap,
  Layers,
  RefreshCw,
} from "lucide-react";
import {
  fetchCarrerasLista,
  fetchDesgloseNotas,
  fetchOfertasParaCalificaciones,
  fetchPeriodosLista,
  type DesgloseNotaItem,
} from "../api/client";
import type { Carrera, OfertaAsignatura, PeriodoAcademico } from "../types/api";
import { PageHeader } from "../components/PageHeader";
import { exportarNotasExcel, exportarNotasPdf } from "../utils/exportarNotasDocente";

export function CalificacionesAdminPage() {
  const [periodos, setPeriodos] = useState<PeriodoAcademico[]>([]);
  const [carreras, setCarreras] = useState<Carrera[]>([]);
  const [ofertas, setOfertas] = useState<OfertaAsignatura[]>([]);
  const [notas, setNotas] = useState<DesgloseNotaItem[]>([]);

  const [selectedPeriodo, setSelectedPeriodo] = useState<PeriodoAcademico | null>(null);
  const [selectedCarrera, setSelectedCarrera] = useState<Carrera | null>(null);
  const [selectedNivel, setSelectedNivel] = useState<string | null>(null);
  const [selectedOferta, setSelectedOferta] = useState<OfertaAsignatura | null>(null);

  const [loadingInit, setLoadingInit] = useState(true);
  const [loadingOfertas, setLoadingOfertas] = useState(false);
  const [loadingNotas, setLoadingNotas] = useState(false);

  useEffect(() => {
    const init = async () => {
      setLoadingInit(true);
      try {
        const [pList, cList] = await Promise.all([fetchPeriodosLista(), fetchCarrerasLista()]);
        setPeriodos(pList);
        setCarreras(cList);
      } finally {
        setLoadingInit(false);
      }
    };
    void init();
  }, []);

  const handleSelectPeriodo = (p: PeriodoAcademico) => {
    setSelectedPeriodo(p);
    setSelectedCarrera(null);
    setSelectedNivel(null);
    setSelectedOferta(null);
    setOfertas([]);
    setNotas([]);
  };

  const handleSelectCarrera = async (c: Carrera) => {
    if (!selectedPeriodo) return;
    setSelectedCarrera(c);
    setSelectedNivel(null);
    setSelectedOferta(null);
    setNotas([]);
    setLoadingOfertas(true);
    try {
      const list = await fetchOfertasParaCalificaciones({
        periodo_academico_id: selectedPeriodo.id,
        carrera_id: c.id,
      });
      setOfertas(list);
    } finally {
      setLoadingOfertas(false);
    }
  };

  const carrerasFiltradas = useMemo(() => {
    if (!selectedPeriodo) return [];
    const modId = selectedPeriodo.modalidad_academica_id;
    const modNombre = String(selectedPeriodo.modalidad_nombre || "").trim().toLowerCase();
    if (modId == null && !modNombre) return carreras;
    return carreras.filter((c) => {
      if (modId != null && c.modalidad_academica_id != null) {
        return Number(c.modalidad_academica_id) === Number(modId);
      }
      if (modNombre && c.modalidad_nombre) {
        return c.modalidad_nombre.trim().toLowerCase() === modNombre;
      }
      return false;
    });
  }, [carreras, selectedPeriodo]);

  const nivelesDisponibles = useMemo(() => {
    const map = new Map<string, number>();
    for (const o of ofertas) {
      const nivel = o.nivel_nombre || "General";
      map.set(nivel, (map.get(nivel) || 0) + 1);
    }
    return Array.from(map.entries()).map(([nombre, count]) => ({ nombre, count }));
  }, [ofertas]);

  const ofertasDelNivel = useMemo(() => {
    if (!selectedNivel) return [];
    return ofertas.filter((o) => (o.nivel_nombre || "General") === selectedNivel);
  }, [ofertas, selectedNivel]);

  const handleSelectOferta = async (o: OfertaAsignatura) => {
    setSelectedOferta(o);
    setLoadingNotas(true);
    try {
      const resp = await fetchDesgloseNotas(o.id);
      setNotas(Array.isArray(resp) ? resp : []);
    } finally {
      setLoadingNotas(false);
    }
  };

  const handleExportPdf = () => {
    if (!selectedOferta || !selectedPeriodo || !selectedCarrera) return;
    exportarNotasPdf({
      asignatura: selectedOferta.asignatura_nombre || "Asignatura",
      codigo: (selectedOferta as any).asignatura_codigo || "",
      carrera: selectedCarrera.nombre,
      periodo: selectedPeriodo.nombre,
      nivel: selectedNivel || "",
      turno: selectedOferta.turno_nombre || "",
      grupo: selectedOferta.grupo_nombre || "",
      docente: (selectedOferta as any).docente_nombre || "Docente",
      esAnual: String(selectedPeriodo.modalidad_nombre || "").toUpperCase().includes("ANUAL"),
      esIngles: selectedCarrera.nombre.toUpperCase().includes("INGL"),
      items: notas,
    } as any);
  };

  const handleExportExcel = () => {
    if (!selectedOferta || !selectedPeriodo || !selectedCarrera) return;
    exportarNotasExcel({
      asignatura: selectedOferta.asignatura_nombre || "Asignatura",
      codigo: (selectedOferta as any).asignatura_codigo || "",
      carrera: selectedCarrera.nombre,
      periodo: selectedPeriodo.nombre,
      nivel: selectedNivel || "",
      turno: selectedOferta.turno_nombre || "",
      grupo: selectedOferta.grupo_nombre || "",
      docente: (selectedOferta as any).docente_nombre || "Docente",
      esAnual: String(selectedPeriodo.modalidad_nombre || "").toUpperCase().includes("ANUAL"),
      esIngles: selectedCarrera.nombre.toUpperCase().includes("INGL"),
      items: notas,
    } as any);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Académico / Administración"
        title="Consulta y Exportación de Calificaciones"
        description="Selecciona período, carrera, semestre/año y asignatura mediante tarjetas para consultar y exportar las notas registradas."
      />

      {/* Breadcrumb de navegación por pasos */}
      <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-slate-200 bg-white px-4 py-3 text-xs shadow-sm">
        <button
          type="button"
          onClick={() => {
            setSelectedPeriodo(null);
            setSelectedCarrera(null);
            setSelectedNivel(null);
            setSelectedOferta(null);
          }}
          className={`font-bold ${!selectedPeriodo ? "text-orange-600" : "text-slate-600 hover:text-slate-900"}`}
        >
          1. Período
        </button>
        {selectedPeriodo && (
          <>
            <ChevronRight className="h-3.5 w-3.5 text-slate-400" />
            <button
              type="button"
              onClick={() => {
                setSelectedCarrera(null);
                setSelectedNivel(null);
                setSelectedOferta(null);
              }}
              className={`font-bold ${!selectedCarrera ? "text-orange-600" : "text-slate-600 hover:text-slate-900"}`}
            >
              {selectedPeriodo.nombre}
            </button>
          </>
        )}
        {selectedCarrera && (
          <>
            <ChevronRight className="h-3.5 w-3.5 text-slate-400" />
            <button
              type="button"
              onClick={() => {
                setSelectedNivel(null);
                setSelectedOferta(null);
              }}
              className={`font-bold ${!selectedNivel ? "text-orange-600" : "text-slate-600 hover:text-slate-900"}`}
            >
              {selectedCarrera.nombre}
            </button>
          </>
        )}
        {selectedNivel && (
          <>
            <ChevronRight className="h-3.5 w-3.5 text-slate-400" />
            <button
              type="button"
              onClick={() => setSelectedOferta(null)}
              className={`font-bold ${!selectedOferta ? "text-orange-600" : "text-slate-600 hover:text-slate-900"}`}
            >
              {selectedNivel}
            </button>
          </>
        )}
        {selectedOferta && (
          <>
            <ChevronRight className="h-3.5 w-3.5 text-slate-400" />
            <span className="font-bold text-orange-600">{selectedOferta.asignatura_nombre}</span>
          </>
        )}
      </div>

      {loadingInit ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-400">
          Cargando catálogos...
        </div>
      ) : !selectedPeriodo ? (
        /* Paso 1: Períodos */
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {periodos.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => handleSelectPeriodo(p)}
              className="group flex items-start gap-3 rounded-2xl border border-slate-200 bg-white p-5 text-left shadow-sm transition hover:border-orange-400 hover:shadow-md"
            >
              <div className="rounded-xl bg-orange-50 p-2.5 text-orange-600 group-hover:bg-orange-600 group-hover:text-white">
                <Calendar className="h-5 w-5" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-bold text-slate-800">{p.nombre}</p>
                <p className="mt-0.5 text-xs text-slate-500">
                  {p.codigo} {p.modalidad_nombre ? `• ${p.modalidad_nombre}` : ""}
                </p>
              </div>
            </button>
          ))}
        </div>
      ) : !selectedCarrera ? (
        /* Paso 2: Carreras filtradas por modalidad del período */
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-xs">
            <span className="font-semibold text-slate-600">
              {selectedPeriodo.modalidad_nombre
                ? `Mostrando carreras de modalidad ${selectedPeriodo.modalidad_nombre} (${carrerasFiltradas.length})`
                : `Mostrando carreras disponibles (${carrerasFiltradas.length})`}
            </span>
            <button
              type="button"
              onClick={() => {
                setSelectedPeriodo(null);
                setSelectedCarrera(null);
                setSelectedNivel(null);
                setSelectedOferta(null);
                setOfertas([]);
                setNotas([]);
              }}
              className="inline-flex items-center gap-1 font-bold text-slate-600 hover:text-orange-600"
            >
              <ArrowLeft className="h-3.5 w-3.5" /> Cambiar período
            </button>
          </div>

          {carrerasFiltradas.length === 0 ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-400">
              No hay carreras registradas para la modalidad{" "}
              {selectedPeriodo.modalidad_nombre || "del período seleccionado"}.
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {carrerasFiltradas.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => void handleSelectCarrera(c)}
                  className="group flex items-start gap-3 rounded-2xl border border-slate-200 bg-white p-5 text-left shadow-sm transition hover:border-orange-400 hover:shadow-md"
                >
                  <div className="rounded-xl bg-slate-100 p-2.5 text-slate-700 group-hover:bg-orange-600 group-hover:text-white">
                    <GraduationCap className="h-5 w-5" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-bold text-slate-800">{c.nombre}</p>
                    <p className="mt-0.5 text-xs text-slate-500">
                      {c.codigo}
                      {c.modalidad_nombre ? ` • ${c.modalidad_nombre}` : ""}
                    </p>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      ) : !selectedNivel ? (
        /* Paso 3: Semestre / Año */
        loadingOfertas ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-400">
            Cargando semestres / años...
          </div>
        ) : nivelesDisponibles.length === 0 ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-400">
            No hay asignaturas ofertadas para esta carrera en el período seleccionado.
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {nivelesDisponibles.map((n) => (
              <button
                key={n.nombre}
                type="button"
                onClick={() => setSelectedNivel(n.nombre)}
                className="group flex items-start gap-3 rounded-2xl border border-slate-200 bg-white p-5 text-left shadow-sm transition hover:border-orange-400 hover:shadow-md"
              >
                <div className="rounded-xl bg-teal-50 p-2.5 text-teal-600 group-hover:bg-teal-600 group-hover:text-white">
                  <Layers className="h-5 w-5" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-bold text-slate-800">{n.nombre}</p>
                  <p className="mt-0.5 text-xs text-slate-500">{n.count} asignatura(s)</p>
                </div>
              </button>
            ))}
          </div>
        )
      ) : !selectedOferta ? (
        /* Paso 4: Asignaturas */
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {ofertasDelNivel.map((o) => (
            <button
              key={o.id}
              type="button"
              onClick={() => void handleSelectOferta(o)}
              className="group flex items-start gap-3 rounded-2xl border border-slate-200 bg-white p-5 text-left shadow-sm transition hover:border-orange-400 hover:shadow-md"
            >
              <div className="rounded-xl bg-indigo-50 p-2.5 text-indigo-600 group-hover:bg-indigo-600 group-hover:text-white">
                <BookOpen className="h-5 w-5" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-bold text-slate-800">{o.asignatura_nombre}</p>
                <p className="mt-0.5 text-xs text-slate-500">
                  {(o as any).asignatura_codigo || ""} • {o.turno_nombre || "Turno"} • {o.grupo_nombre || "Grupo"}
                </p>
                {(o as any).docente_nombre && (
                  <p className="mt-1 text-[11px] font-medium text-slate-400">Docente: {(o as any).docente_nombre}</p>
                )}
              </div>
            </button>
          ))}
        </div>
      ) : (
        /* Paso 5: Tabla de Notas + Exportación PDF/Excel */
        <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
            <div>
              <button
                type="button"
                onClick={() => setSelectedOferta(null)}
                className="mb-1 inline-flex items-center gap-1 text-xs font-bold text-slate-500 hover:text-slate-800"
              >
                <ArrowLeft className="h-3.5 w-3.5" /> Volver a asignaturas
              </button>
              <h3 className="text-base font-bold text-slate-800">
                {selectedOferta.asignatura_nombre} {(selectedOferta as any).asignatura_codigo ? `(${(selectedOferta as any).asignatura_codigo})` : ""}
              </h3>
              <p className="text-xs text-slate-500">
                {selectedCarrera.nombre} • {selectedNivel} • {selectedPeriodo.nombre}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => void handleSelectOferta(selectedOferta)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${loadingNotas ? "animate-spin" : ""}`} />
                Actualizar
              </button>
              <button
                type="button"
                onClick={handleExportExcel}
                disabled={notas.length === 0}
                className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-emerald-700 disabled:opacity-50"
              >
                <FileSpreadsheet className="h-3.5 w-3.5" />
                Exportar Excel
              </button>
              <button
                type="button"
                onClick={handleExportPdf}
                disabled={notas.length === 0}
                className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-rose-700 disabled:opacity-50"
              >
                <Download className="h-3.5 w-3.5" />
                Exportar PDF
              </button>
            </div>
          </div>

          {loadingNotas ? (
            <div className="p-8 text-center text-sm text-slate-400">Cargando notas registradas...</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 bg-slate-50 text-[10px] font-bold uppercase text-slate-500">
                  <tr>
                    <th className="px-3 py-2.5">N°</th>
                    <th className="px-3 py-2.5">Estudiante</th>
                    <th className="px-3 py-2.5">CI</th>
                    <th className="px-3 py-2.5 text-right">P1</th>
                    <th className="px-3 py-2.5 text-right">P2</th>
                    <th className="px-3 py-2.5 text-right">P3</th>
                    <th className="px-3 py-2.5 text-right">E. Final</th>
                    <th className="px-3 py-2.5 text-right">2da Inst.</th>
                    <th className="px-3 py-2.5 text-right">Nota Final</th>
                    <th className="px-3 py-2.5 text-center">Observación</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {notas.length === 0 ? (
                    <tr>
                      <td colSpan={10} className="px-3 py-8 text-center text-slate-400">
                        No hay notas registradas para esta asignatura.
                      </td>
                    </tr>
                  ) : (
                    notas.map((n: any, idx) => {
                      const p1 = (Number(n.p1_parcial || 0) + Number(n.p1_practicas || 0) + Number(n.p1_proyecto || 0)) || null;
                      const p2 = (Number(n.p2_parcial || 0) + Number(n.p2_practicas || 0) + Number(n.p2_proyecto || 0)) || null;
                      const p3 = (Number(n.p3_parcial || 0) + Number(n.p3_practicas || 0) + Number(n.p3_proyecto || 0)) || null;
                      const ef = (Number(n.ef_parcial || 0) + Number(n.ef_practicas || 0) + Number(n.ef_proyecto || 0)) || null;
                      return (
                      <tr key={n.estudiante_id} className="hover:bg-slate-50">
                        <td className="px-3 py-2 text-slate-500">{idx + 1}</td>
                        <td className="px-3 py-2 font-semibold text-slate-800">{n.estudiante_nombre || n.nombre_completo}</td>
                        <td className="px-3 py-2 font-mono text-slate-600">{n.cedula_identidad || "—"}</td>
                        <td className="px-3 py-2 text-right font-mono">{n.p1_total ?? p1 ?? "—"}</td>
                        <td className="px-3 py-2 text-right font-mono">{n.p2_total ?? p2 ?? "—"}</td>
                        <td className="px-3 py-2 text-right font-mono">{n.p3_total ?? p3 ?? "—"}</td>
                        <td className="px-3 py-2 text-right font-mono">{n.ef_total ?? ef ?? "—"}</td>
                        <td className="px-3 py-2 text-right font-mono">{n.segunda_instancia ?? "—"}</td>
                        <td className="px-3 py-2 text-right font-bold text-slate-900">
                          {n.nota_final ?? n.nota_final_total ?? "—"}
                        </td>
                        <td className="px-3 py-2 text-center">
                          <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-700">
                            {n.observaciones || n.observacion || "—"}
                          </span>
                        </td>
                      </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
