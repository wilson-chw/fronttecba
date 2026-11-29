import { useState, useEffect, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import {
  Search,
  User,
  GraduationCap,
  Layers,
  BookOpen,
  CreditCard,
  ChevronLeft,
  ChevronRight,
  Eye,
  CheckCircle2,
  X as XIcon,
} from "lucide-react";
import { PageHeader } from "../../components/PageHeader";
import {
  fetchEstudiantesInscriptos,
  type EstudianteInscripto,
} from "../../api/client";

export function InscripcionesCajeraPage() {
  const navigate = useNavigate();
  const [searchTerm, setSearchTerm] = useState("");
  const [loading, setLoading] = useState(false);
  const [estudiantes, setEstudiantes] = useState<EstudianteInscripto[]>([]);
  const [viewStudent, setViewStudent] = useState<EstudianteInscripto | null>(null);
  const [filtroPlan, setFiltroPlan] = useState<"todos" | "con_plan" | "sin_plan">("todos");
  const [page, setPage] = useState(1);
  const PAGE_SIZE = 10;

  useEffect(() => {
    let active = true;
    const timer = setTimeout(async () => {
      setLoading(true);
      try {
        const data = await fetchEstudiantesInscriptos({
          search: searchTerm.trim() || undefined,
        });
        if (active) setEstudiantes(data);
      } catch (err) {
        console.error("Error al cargar estudiantes inscriptos:", err);
      } finally {
        if (active) setLoading(false);
      }
    }, 280);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [searchTerm]);

  // Contadores para filtros
  const conteoConPlan = useMemo(
    () => estudiantes.filter((e) => Boolean(e.tiene_plan_pago)).length,
    [estudiantes]
  );
  const conteoSinPlan = useMemo(
    () => estudiantes.filter((e) => !e.tiene_plan_pago).length,
    [estudiantes]
  );

  // Filtrado por estado de plan
  const estudiantesFiltrados = useMemo(() => {
    if (filtroPlan === "con_plan") {
      return estudiantes.filter((e) => Boolean(e.tiene_plan_pago));
    }
    if (filtroPlan === "sin_plan") {
      return estudiantes.filter((e) => !e.tiene_plan_pago);
    }
    return estudiantes;
  }, [estudiantes, filtroPlan]);

  // Reset page when search or filtroPlan changes
  useEffect(() => {
    setPage(1);
  }, [searchTerm, filtroPlan]);

  const totalPages = Math.max(1, Math.ceil(estudiantesFiltrados.length / PAGE_SIZE));
  const paginatedEstudiantes = useMemo(
    () => estudiantesFiltrados.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE),
    [estudiantesFiltrados, page]
  );

  return (
    <section className="space-y-6">
      <PageHeader
        eyebrow="Caja & Planes TECBA"
        title="Generar plan de pago"
        description="Seleccioná un estudiante inscripto para revisar sus materias, consultar si ya tiene plan de pago o generar uno nuevo."
      />

      {/* ── Barra de búsqueda + filtros rápidos ────────────────────────────── */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <div className="relative flex-1">
            <Search className="absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Buscar por CI (ej: 123123123) o nombre del estudiante..."
              className="w-full rounded-xl border border-slate-200 bg-slate-50/70 py-3 pl-12 pr-10 text-sm font-medium text-slate-800 placeholder-slate-400 transition-colors focus:border-emerald-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
            />
            {searchTerm && (
              <button
                onClick={() => setSearchTerm("")}
                className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
              >
                <XIcon className="h-4 w-4" />
              </button>
            )}
          </div>

          <div className="flex items-center gap-3 self-start md:self-auto">
            <span className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-700">
              <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
              {loading ? "Buscando..." : `${estudiantes.length} inscriptos`}
            </span>

            <button
              type="button"
              onClick={() => navigate("/cajera/plan-pago")}
              className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-5 py-2.5 text-xs font-bold text-white shadow-sm shadow-emerald-200 transition-all hover:bg-emerald-700 hover:shadow-md active:scale-95"
            >
              <CreditCard className="h-4 w-4" />
              Registrar Plan de Pago
            </button>
          </div>
        </div>

        {/* Filtros rápidos por estado de plan */}
        <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3">
          <span className="text-xs font-bold uppercase tracking-wider text-slate-500 mr-1">
            Filtrar por plan:
          </span>

          <button
            type="button"
            onClick={() => setFiltroPlan("todos")}
            className={`rounded-lg px-3 py-1.5 text-xs font-bold transition ${
              filtroPlan === "todos"
                ? "bg-slate-800 text-white shadow-sm"
                : "bg-slate-100 text-slate-600 hover:bg-slate-200"
            }`}
          >
            Todos ({estudiantes.length})
          </button>

          <button
            type="button"
            onClick={() => setFiltroPlan("con_plan")}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition ${
              filtroPlan === "con_plan"
                ? "bg-emerald-600 text-white shadow-sm"
                : "bg-emerald-50 text-emerald-700 hover:bg-emerald-100 border border-emerald-200"
            }`}
          >
            <CheckCircle2 className="h-3.5 w-3.5" />
            Con Plan ({conteoConPlan})
          </button>

          <button
            type="button"
            onClick={() => setFiltroPlan("sin_plan")}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition ${
              filtroPlan === "sin_plan"
                ? "bg-orange-600 text-white shadow-sm"
                : "bg-orange-50 text-orange-700 hover:bg-orange-100 border border-orange-200"
            }`}
          >
            <CreditCard className="h-3.5 w-3.5" />
            Sin Plan ({conteoSinPlan})
          </button>
        </div>
      </div>

      {/* ── Tabla de Estudiantes Inscriptos ─────────────────────────────────── */}
      <div className="rounded-2xl border border-slate-200 bg-white shadow-sm overflow-hidden">
        {/* Encabezado */}
        <div className="hidden md:grid md:grid-cols-12 gap-2 px-5 py-3 bg-slate-50 border-b border-slate-200 text-xs font-bold uppercase tracking-wider text-slate-500">
          <div className="col-span-3">Estudiante</div>
          <div className="col-span-2">C.I.</div>
          <div className="col-span-3">Carreras</div>
          <div className="col-span-1 text-center">Materias</div>
          <div className="col-span-3 text-center">Plan de Pago / Acción</div>
        </div>

        {/* Filas */}
        <div className="divide-y divide-slate-100">
          {loading && estudiantes.length === 0 ? (
            <div className="flex flex-col items-center justify-center p-12 text-slate-400">
              <div className="h-8 w-8 animate-spin rounded-full border-2 border-emerald-500 border-t-transparent mb-3" />
              <p className="text-sm">Cargando estudiantes inscriptos...</p>
            </div>
          ) : estudiantesFiltrados.length === 0 ? (
            <div className="flex flex-col items-center justify-center p-12 text-slate-500">
              <User className="h-10 w-10 text-slate-300 mb-3" />
              <p className="text-sm font-semibold">No se encontraron estudiantes</p>
              <p className="text-xs text-slate-400 mt-1">
                {filtroPlan !== "todos"
                  ? "Pruebe cambiando el filtro de plan de pago."
                  : "Intente con otro CI o nombre."}
              </p>
            </div>
          ) : (
            paginatedEstudiantes.map((est) => {
              const hasMulti = est.carreras.length > 1;

              return (
                <div
                  key={est.estudiante_id}
                  className="grid grid-cols-1 md:grid-cols-12 gap-2 px-5 py-3.5 items-center hover:bg-slate-50/70 transition-colors"
                >
                  {/* Nombre */}
                  <div className="col-span-3 flex items-center gap-3">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-sm font-bold text-slate-600">
                      {est.nombre_completo.substring(0, 2).toUpperCase()}
                    </div>
                    <div className="min-w-0">
                      <h4 className="text-sm font-bold text-slate-800 leading-snug truncate" title={est.nombre_completo}>
                        {est.nombre_completo}
                      </h4>
                      {est.codigo_estudiante && (
                        <span className="text-[11px] text-slate-400">#{est.codigo_estudiante}</span>
                      )}
                    </div>
                  </div>

                  {/* CI */}
                  <div className="col-span-2">
                    <span className="rounded bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-700">
                      {est.cedula_identidad || "S/CI"}
                    </span>
                  </div>

                  {/* Carreras */}
                  <div className="col-span-3 flex flex-wrap gap-1.5">
                    {est.carreras.map((c) => (
                      <span
                        key={c.carrera_id}
                        className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600"
                      >
                        <GraduationCap className="h-3 w-3 text-emerald-600" />
                        {c.carrera_nombre}
                      </span>
                    ))}
                    {hasMulti && (
                      <span className="inline-flex items-center gap-0.5 rounded-full bg-amber-50 border border-amber-200 px-2 py-0.5 text-[10px] font-bold text-amber-700">
                        <Layers className="h-3 w-3" />
                        {est.carreras.length}
                      </span>
                    )}
                  </div>

                  {/* Total Materias */}
                  <div className="col-span-1 text-center">
                    <span className="inline-flex items-center gap-1 text-xs font-bold text-slate-700">
                      <BookOpen className="h-3.5 w-3.5 text-emerald-600" />
                      {est.total_materias}
                    </span>
                  </div>

                  {/* Acción / Botón de Plan de Pago */}
                  <div className="col-span-3 flex items-center justify-center gap-2">
                    {est.tiene_plan_pago ? (
                      <button
                        type="button"
                        onClick={() => {
                          if (est.plan_pago_id) {
                            navigate(`/cajera/pagos-plan/${est.plan_pago_id}`);
                          } else {
                            navigate(`/cajera/pagos-plan?ci=${est.cedula_identidad}`);
                          }
                        }}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-300 bg-emerald-50 px-3 py-1.5 text-xs font-bold text-emerald-800 shadow-sm transition hover:bg-emerald-100 hover:border-emerald-400 active:scale-95"
                        title={`Estudiante con plan de pago (${est.plan_pago_estado || "ACTIVO"}). Clic para ver cuotas.`}
                      >
                        <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
                        <span>Con Plan</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => navigate(`/cajera/plan-pago?ci=${est.cedula_identidad}`)}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-orange-600 px-3 py-1.5 text-xs font-bold text-white shadow-sm shadow-orange-500/20 transition hover:bg-orange-700 active:scale-95"
                        title="Estudiante sin plan de pago. Clic para generar su plan."
                      >
                        <CreditCard className="h-3.5 w-3.5 shrink-0" />
                        <span>Generar Plan</span>
                      </button>
                    )}

                    {/* Botón Ver Materias */}
                    <button
                      type="button"
                      onClick={() => setViewStudent(est)}
                      className="inline-flex h-8 w-8 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-500 transition-all hover:bg-slate-100 hover:border-slate-300 hover:text-slate-700 active:scale-95"
                      title="Ver materias inscritas"
                    >
                      <Eye className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* ── Paginación ──────────────────────────────────────────────────── */}
        {estudiantesFiltrados.length > 0 && (
          <div className="flex items-center justify-between border-t border-slate-200 px-5 py-3 bg-slate-50/60">
            <span className="text-xs text-slate-500">
              Mostrando{" "}
              <strong className="text-slate-700">
                {(page - 1) * PAGE_SIZE + 1}–{Math.min(page * PAGE_SIZE, estudiantesFiltrados.length)}
              </strong>{" "}
              de <strong className="text-slate-700">{estudiantesFiltrados.length}</strong> estudiantes
            </span>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-100 disabled:opacity-40 disabled:pointer-events-none"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
                Anterior
              </button>

              {/* Page numbers */}
              {Array.from({ length: totalPages }, (_, i) => i + 1)
                .filter((p) => p === 1 || p === totalPages || Math.abs(p - page) <= 1)
                .reduce<(number | "dots")[]>((acc, p, idx, arr) => {
                  if (idx > 0 && p - (arr[idx - 1] as number) > 1) acc.push("dots");
                  acc.push(p);
                  return acc;
                }, [])
                .map((item, idx) =>
                  item === "dots" ? (
                    <span key={`dots-${idx}`} className="px-1 text-xs text-slate-400">…</span>
                  ) : (
                    <button
                      key={item}
                      type="button"
                      onClick={() => setPage(item as number)}
                      className={`h-7 min-w-[28px] rounded-lg text-xs font-bold transition-colors ${
                        page === item
                          ? "bg-emerald-600 text-white shadow-sm"
                          : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-100"
                      }`}
                    >
                      {item}
                    </button>
                  )
                )}

              <button
                type="button"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-100 disabled:opacity-40 disabled:pointer-events-none"
              >
                Siguiente
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* ── Modal: Detalle de Materias del Estudiante ──────────────────────── */}
      {viewStudent && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-sm">
          <div className="w-full max-w-2xl max-h-[85vh] flex flex-col rounded-3xl bg-white shadow-2xl overflow-hidden">
            {/* Header */}
            <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
              <div className="flex items-center gap-3">
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-600 text-sm font-bold text-white shadow-sm shadow-emerald-200">
                  {viewStudent.nombre_completo.substring(0, 2).toUpperCase()}
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="text-base font-bold text-slate-800">
                      {viewStudent.nombre_completo}
                    </h3>
                    {viewStudent.tiene_plan_pago ? (
                      <span className="inline-flex items-center gap-1 rounded-md bg-emerald-50 border border-emerald-200 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
                        <CheckCircle2 className="h-3 w-3" />
                        Con Plan
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 rounded-md bg-orange-50 border border-orange-200 px-2 py-0.5 text-[10px] font-bold text-orange-700">
                        <CreditCard className="h-3 w-3" />
                        Sin Plan
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-2 text-xs text-slate-500 mt-0.5">
                    <span className="font-semibold text-slate-700">
                      C.I.: {viewStudent.cedula_identidad || "S/CI"}
                    </span>
                    <span>•</span>
                    <span>Estado: {viewStudent.estado_estudiante}</span>
                    {viewStudent.telefono && (
                      <>
                        <span>•</span>
                        <span>Tel: {viewStudent.telefono}</span>
                      </>
                    )}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setViewStudent(null)}
                className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-slate-400 hover:bg-slate-100 hover:text-slate-600 transition-colors"
              >
                <XIcon className="h-4 w-4" />
              </button>
            </div>

            {/* Body scrollable */}
            <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5">
              {viewStudent.carreras.map((carr) => (
                <div key={carr.carrera_id}>
                  {/* Carrera header */}
                  <div className="flex items-center justify-between mb-3">
                    <div className="flex items-center gap-2">
                      <GraduationCap className="h-4 w-4 text-emerald-600" />
                      <h4 className="text-sm font-bold text-slate-800">
                        {carr.carrera_nombre}
                      </h4>
                      {carr.carrera_codigo && (
                        <span className="text-[11px] font-mono text-slate-400">
                          ({carr.carrera_codigo})
                        </span>
                      )}
                    </div>
                    <span className="rounded-lg bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 text-[11px] font-bold text-emerald-700">
                      {carr.total_materias} materias
                    </span>
                  </div>

                  {/* Tabla de materias */}
                  <div className="rounded-xl border border-slate-200 overflow-hidden">
                    <table className="w-full text-xs">
                      <thead>
                        <tr className="bg-slate-50 text-slate-500 font-bold uppercase tracking-wider">
                          <th className="px-3 py-2 text-left">Materia</th>
                          <th className="px-3 py-2 text-left">Código</th>
                          <th className="px-3 py-2 text-left">Nivel</th>
                          <th className="px-3 py-2 text-left">Turno</th>
                          <th className="px-3 py-2 text-left">Grupo</th>
                          <th className="px-3 py-2 text-left">Estado</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {carr.materias.map((m) => (
                          <tr key={m.inscripcion_id} className="hover:bg-slate-50/60 transition-colors">
                            <td className="px-3 py-2.5 font-semibold text-slate-800">
                              {m.asignatura_nombre}
                            </td>
                            <td className="px-3 py-2.5">
                              <span className="font-mono text-slate-500 bg-slate-100 px-1.5 py-0.5 rounded">
                                {m.asignatura_codigo || "—"}
                              </span>
                            </td>
                            <td className="px-3 py-2.5 text-slate-600">{m.nivel_nombre}</td>
                            <td className="px-3 py-2.5 text-slate-600">{m.turno_nombre}</td>
                            <td className="px-3 py-2.5">
                              <span className="font-bold text-slate-700">{m.grupo_codigo}</span>
                            </td>
                            <td className="px-3 py-2.5">
                              <span className="rounded-full bg-emerald-50 border border-emerald-200 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
                                {m.estado_inscripcion}
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              ))}
            </div>

            {/* Footer */}
            <div className="border-t border-slate-100 px-6 py-3 flex items-center justify-between">
              <div>
                {viewStudent.tiene_plan_pago ? (
                  <button
                    type="button"
                    onClick={() => {
                      if (viewStudent.plan_pago_id) {
                        navigate(`/cajera/pagos-plan/${viewStudent.plan_pago_id}`);
                      } else {
                        navigate(`/cajera/pagos-plan?ci=${viewStudent.cedula_identidad}`);
                      }
                    }}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-300 bg-emerald-50 px-3.5 py-2 text-xs font-bold text-emerald-800 hover:bg-emerald-100 transition active:scale-95"
                  >
                    <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                    Ver Plan de Pagos
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => navigate(`/cajera/plan-pago?ci=${viewStudent.cedula_identidad}`)}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-orange-600 px-3.5 py-2 text-xs font-bold text-white shadow-sm shadow-orange-500/20 hover:bg-orange-700 transition active:scale-95"
                  >
                    <CreditCard className="h-4 w-4" />
                    Generar Plan de Pago
                  </button>
                )}
              </div>

              <button
                type="button"
                onClick={() => setViewStudent(null)}
                className="rounded-xl bg-slate-100 px-5 py-2 text-xs font-bold text-slate-700 hover:bg-slate-200 transition-colors"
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
