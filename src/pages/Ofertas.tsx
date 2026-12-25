import { useEffect, useState } from "react";

import { Toast } from "../components/Toast";
import { useToast } from "../hooks/useToast";
import {
  createOferta,
  deleteOferta,
  fetchAsignaturasLista,
  fetchCarrerasLista,
  fetchGrupos,
  fetchInscritosPorOferta,
  fetchNiveles,
  fetchOfertas,
  fetchPensum,
  fetchPeriodosLista,
  fetchTurnos,
  updateOferta,
} from "../api/client";
import { PageHeader } from "../components/PageHeader";
import { PaginationControls } from "../components/PaginationControls";
import { useRealtimeRefresh } from "../realtime/useRealtimeRefresh";
import { colorEstadoInscripcion, colorModalidad, colorTurno } from "../utils/colors";
import type { Asignatura, CatalogoItem, InscritoEnOferta, OfertaAsignatura, PageMeta, PensumItem, PeriodoAcademico } from "../types/api";

const defaultMeta: PageMeta = { page: 1, page_size: 20, total: 0, total_pages: 0 };

const emptyForm = {
  asignatura_id: "" as string | number,
  carrera_id:    "" as string | number,
  periodo_academico_id: "" as string | number,
  nivel_academico_id:   "" as string | number,
  turno_id:  "" as string | number,
  grupo_id:  "" as string | number,
};

const inputCls = "w-full rounded-xl border border-slate-200 px-4 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-orange-400";
const labelCls = "mb-1 block text-xs font-black uppercase tracking-[0.15em] text-slate-500";
const PRIMARY = "#dc661f";

export function OfertasPage() {
  const [rows, setRows] = useState<OfertaAsignatura[]>([]);
  const [meta, setMeta] = useState<PageMeta>(defaultMeta);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [filtroCarrera, setFiltroCarrera] = useState("");
  const [filtroPeriodo, setFiltroPeriodo] = useState("");
  const [filtroTurno, setFiltroTurno] = useState("");

  const [inscritosModal, setInscritosModal] = useState<{ oferta: OfertaAsignatura; lista: InscritoEnOferta[] } | null>(null);
  const [loadingInscritos, setLoadingInscritos] = useState(false);

  const [carreras, setCarreras] = useState<CatalogoItem[]>([]);
  const [periodos, setPeriodos] = useState<PeriodoAcademico[]>([]);
  const [niveles, setNiveles] = useState<CatalogoItem[]>([]);
  const [turnos, setTurnos] = useState<CatalogoItem[]>([]);
  const [grupos, setGrupos] = useState<CatalogoItem[]>([]);

  // Pensum items + asignaturas para el modal
  const [pensumCarrera, setPensumCarrera] = useState<PensumItem[]>([]);
  const [asignaturasLibres, setAsignaturasLibres] = useState<Asignatura[]>([]);
  const [loadingAsignaturas, setLoadingAsignaturas] = useState(false);

  // Combobox asignatura
  const [asignaturaQuery, setAsignaturaQuery] = useState("");
  const [asignaturaDropdownOpen, setAsignaturaDropdownOpen] = useState(false);

  // Combobox nivel
  const [nivelQuery, setNivelQuery] = useState("");
  const [nivelDropdownOpen, setNivelDropdownOpen] = useState(false);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<OfertaAsignatura | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [cursoLibre, setCursoLibre] = useState(false);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");

  const [confirmDelete, setConfirmDelete] = useState<OfertaAsignatura | null>(null);
  const [deleting, setDeleting] = useState(false);
  const { toast, showToast } = useToast();
  const [togglingId, setTogglingId] = useState<number | null>(null);

  const load = async (p: number) => {
    setLoading(true); setError("");
    try {
      const res = await fetchOfertas({
        page: p, pageSize: 20,
        carrera_id: filtroCarrera ? Number(filtroCarrera) : null,
        periodo_academico_id: filtroPeriodo ? Number(filtroPeriodo) : null,
        turno_id: filtroTurno ? Number(filtroTurno) : null,
      });
      setRows(res.items); setMeta(res.meta);
    } catch {
      setError("No se pudieron cargar los dictados.");
    } finally { setLoading(false); }
  };

  useEffect(() => {
    void Promise.all([
      fetchCarrerasLista().then(setCarreras).catch(() => undefined),
      fetchPeriodosLista().then(setPeriodos).catch(() => undefined),
      fetchNiveles().then(setNiveles).catch(() => undefined),
      fetchTurnos().then(setTurnos).catch(() => undefined),
      fetchGrupos().then(setGrupos).catch(() => undefined),
    ]);
  }, []);

  useEffect(() => { void load(page); }, [page, filtroCarrera, filtroPeriodo, filtroTurno]);
  useRealtimeRefresh({ modules: ["ofertas"], onRefresh: () => void load(page) });

  const periodosPorModalidad = periodos.reduce<Record<string, PeriodoAcademico[]>>((acc, p) => {
    const key = p.modalidad_nombre ?? "Sin modalidad";
    if (!acc[key]) acc[key] = [];
    acc[key].push(p);
    return acc;
  }, {});

  const periodoSeleccionado = periodos.find((p) => p.id === Number(form.periodo_academico_id));

  const handleCarreraChange = async (val: string) => {
    setForm((f) => ({ ...f, carrera_id: val, asignatura_id: "", nivel_academico_id: "" }));
    setAsignaturaQuery(""); setNivelQuery("");
    if (!val) { setPensumCarrera([]); return; }
    setLoadingAsignaturas(true);
    try {
      const items = await fetchPensum(Number(val));
      setPensumCarrera(items);
    } finally { setLoadingAsignaturas(false); }
  };

  const handleCursoLibreToggle = async (checked: boolean) => {
    setCursoLibre(checked);
    setForm((f) => ({ ...f, carrera_id: "", asignatura_id: "", nivel_academico_id: "" }));
    setAsignaturaQuery(""); setNivelQuery("");
    if (checked) {
      setLoadingAsignaturas(true);
      try {
        const lista = await fetchAsignaturasLista();
        setAsignaturasLibres(lista);
      } finally { setLoadingAsignaturas(false); }
    } else {
      setPensumCarrera([]); setAsignaturasLibres([]);
    }
  };

  const handleAsignaturaSelect = (pensumItem: PensumItem) => {
    setForm((f) => ({
      ...f,
      asignatura_id: pensumItem.asignatura_id,
      nivel_academico_id: pensumItem.nivel_academico_id ?? "",
    }));
    setAsignaturaQuery(pensumItem.asignatura_nombre);
    if (pensumItem.nivel_nombre) setNivelQuery(pensumItem.nivel_nombre);
    setAsignaturaDropdownOpen(false);
  };

  const handleAsignaturaLibreSelect = (a: Asignatura) => {
    setForm((f) => ({ ...f, asignatura_id: a.id }));
    setAsignaturaQuery(a.nombre);
    setAsignaturaDropdownOpen(false);
  };

  const openCreate = () => {
    setEditing(null);
    const activos = periodos.filter((p) => p.activo);
    const pre = activos.length === 1 ? activos[0] : null;
    setForm({ ...emptyForm, periodo_academico_id: pre?.id ?? "" });
    setPensumCarrera([]); setAsignaturasLibres([]);
    setAsignaturaQuery(""); setAsignaturaDropdownOpen(false);
    setNivelQuery(""); setNivelDropdownOpen(false);
    setCursoLibre(false); setFormError("");
    setModalOpen(true);
  };

  const openEdit = (item: OfertaAsignatura) => {
    setEditing(item);
    setForm({
      asignatura_id: item.asignatura_id,
      carrera_id: item.carrera_id,
      periodo_academico_id: item.periodo_academico_id,
      nivel_academico_id: item.nivel_academico_id ?? "",
      turno_id: item.turno_id ?? "",
      grupo_id: item.grupo_id ?? "",
    });
    const nivelActual = niveles.find((n) => n.id === item.nivel_academico_id);
    setNivelQuery(nivelActual?.nombre ?? ""); setNivelDropdownOpen(false);
    setAsignaturaQuery(""); setAsignaturaDropdownOpen(false);
    setFormError(""); setModalOpen(true);
  };

  const closeModal = () => {
    setModalOpen(false); setEditing(null); setForm(emptyForm);
    setCursoLibre(false); setPensumCarrera([]); setAsignaturasLibres([]);
    setAsignaturaQuery(""); setAsignaturaDropdownOpen(false);
    setNivelQuery(""); setNivelDropdownOpen(false); setFormError("");
  };

  const handleSave = async () => {
    if (!form.periodo_academico_id) { setFormError("Seleccioná un período."); return; }
    if (!cursoLibre && !form.carrera_id) { setFormError("Seleccioná una carrera."); return; }
    if (!form.asignatura_id) { setFormError("Seleccioná una materia."); return; }
    setSaving(true); setFormError("");
    try {
      if (editing) {
        await updateOferta(editing.id, {
          nivel_academico_id: form.nivel_academico_id !== "" ? Number(form.nivel_academico_id) : null,
          turno_id: form.turno_id !== "" ? Number(form.turno_id) : null,
          grupo_id: form.grupo_id !== "" ? Number(form.grupo_id) : null,
        });
      } else {
        const modalidadId = cursoLibre ? null : (periodoSeleccionado?.modalidad_academica_id ?? null);
        await createOferta({
          asignatura_id: Number(form.asignatura_id),
          carrera_id: cursoLibre ? null : Number(form.carrera_id),
          modalidad_academica_id: modalidadId,
          periodo_academico_id: Number(form.periodo_academico_id),
          nivel_academico_id: form.nivel_academico_id !== "" ? Number(form.nivel_academico_id) : null,
          turno_id: form.turno_id !== "" ? Number(form.turno_id) : null,
          grupo_id: form.grupo_id !== "" ? Number(form.grupo_id) : null,
        });
      }
      void load(page); closeModal();
      showToast(editing ? "Dictado actualizado" : "Materia abierta para inscripción");
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { detail?: string } } })?.response?.data?.detail;
      setFormError(msg ?? "Error al guardar. Intenta de nuevo.");
    } finally { setSaving(false); }
  };

  const handleDelete = async () => {
    if (!confirmDelete) return;
    setDeleting(true);
    try {
      await deleteOferta(confirmDelete.id);
      setConfirmDelete(null); void load(page);
      showToast("Dictado eliminado");
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { detail?: string } } })?.response?.data?.detail;
      setError(msg ?? "No se pudo eliminar.");
      setConfirmDelete(null);
    } finally { setDeleting(false); }
  };

  const handleToggleActivo = async (item: OfertaAsignatura) => {
    setTogglingId(item.id);
    try {
      await updateOferta(item.id, { activo: !item.activo });
      void load(page);
    } catch { setError("No se pudo cambiar el estado."); }
    finally { setTogglingId(null); }
  };

  const abrirInscritos = async (item: OfertaAsignatura) => {
    setLoadingInscritos(true); setInscritosModal({ oferta: item, lista: [] });
    try {
      const lista = await fetchInscritosPorOferta(item.id);
      setInscritosModal({ oferta: item, lista });
    } catch { setInscritosModal({ oferta: item, lista: [] }); }
    finally { setLoadingInscritos(false); }
  };

  // Combobox de asignaturas (pensum o libres)
  const asignaturasFiltradas = (() => {
    const q = asignaturaQuery.toLowerCase();
    if (cursoLibre) {
      return asignaturasLibres.filter((a) =>
        a.nombre.toLowerCase().includes(q) || (a.codigo ?? "").toLowerCase().includes(q)
      );
    }
    return pensumCarrera.filter((p) =>
      p.asignatura_nombre.toLowerCase().includes(q) || p.asignatura_codigo.toLowerCase().includes(q)
    );
  })();

  return (
    <section>
      <PageHeader
        eyebrow="Inscripción"
        title="Apertura de materias"
        description="Abrí las materias de cada carrera para que los alumnos puedan inscribirse. Para cada materia elegís el período, el turno y el grupo."
      />

      <div className="panel overflow-hidden p-6">
        <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap gap-2">
            <select className="rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-orange-400"
              value={filtroCarrera} onChange={(e) => { setFiltroCarrera(e.target.value); setPage(1); }}>
              <option value="">Todas las carreras</option>
              {carreras.map((c) => <option key={c.id} value={c.id}>{c.nombre}</option>)}
            </select>
            <select className="rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-orange-400"
              value={filtroPeriodo} onChange={(e) => { setFiltroPeriodo(e.target.value); setPage(1); }}>
              <option value="">Todos los períodos</option>
              {Object.entries(periodosPorModalidad).map(([mod, items]) => (
                <optgroup key={mod} label={mod}>
                  {items.filter((p) => p.activo).map((p) => (
                    <option key={p.id} value={p.id}>{p.nombre}</option>
                  ))}
                </optgroup>
              ))}
            </select>
            <select className="rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-orange-400"
              value={filtroTurno} onChange={(e) => { setFiltroTurno(e.target.value); setPage(1); }}>
              <option value="">Todos los turnos</option>
              {turnos.map((t) => <option key={t.id} value={t.id}>{t.nombre}</option>)}
            </select>
          </div>
          <button onClick={openCreate} className="rounded-xl px-4 py-2 text-sm font-semibold text-white" style={{ background: PRIMARY }}>
            + Abrir materia
          </button>
        </div>

        {error ? <div className="mb-4 rounded-2xl bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div> : null}

        {loading ? (
          <div className="py-12 text-center text-sm text-slate-400">Cargando...</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full text-left text-sm">
              <thead className="text-xs uppercase tracking-[0.18em] text-slate-500">
                <tr>
                  <th className="pb-3 pr-4">Materia</th>
                  <th className="pb-3 pr-4">Carrera</th>
                  <th className="pb-3 pr-4">Período</th>
                  <th className="pb-3 pr-4">Nivel</th>
                  <th className="pb-3 pr-4">Turno</th>
                  <th className="pb-3 pr-4">Grupo</th>
                  <th className="pb-3 pr-4">Inscritos</th>
                  <th className="pb-3 pr-4">Estado</th>
                  <th className="pb-3"></th>
                </tr>
              </thead>
              <tbody>
                {rows.map((item) => (
                  <tr key={item.id} className="border-t border-slate-100">
                    <td className="py-4 pr-4 font-semibold text-slate-900">{item.asignatura_nombre}</td>
                    <td className="py-4 pr-4 text-slate-600">{item.carrera_nombre ?? <span className="text-xs text-slate-400">Curso libre</span>}</td>
                    <td className="py-4 pr-4 text-slate-600">{item.periodo_nombre}</td>
                    <td className="py-4 pr-4 text-slate-500">{item.nivel_nombre ?? "—"}</td>
                    <td className="py-4 pr-4">
                      {item.turno_nombre ? (() => {
                        const c = colorTurno(item.turno_nombre);
                        return <span className="rounded-full px-2 py-0.5 text-xs font-semibold" style={{ background: c.bg, color: c.text }}>{item.turno_nombre}</span>;
                      })() : <span className="text-slate-400">—</span>}
                    </td>
                    <td className="py-4 pr-4 text-slate-500">{item.grupo_nombre ?? "—"}</td>
                    <td className="py-4 pr-4">
                      <button onClick={() => void abrirInscritos(item)}
                        className="rounded-lg px-2 py-1 text-xs font-semibold text-orange-700 hover:bg-orange-50"
                        style={{ minWidth: "2rem" }}>Ver</button>
                    </td>
                    <td className="py-4 pr-4">
                      <button onClick={() => void handleToggleActivo(item)} disabled={togglingId === item.id}
                        className="flex items-center gap-2 disabled:opacity-50">
                        <div className="relative h-5 w-9 rounded-full transition-colors" style={{ background: item.activo ? PRIMARY : "#e2e8f0" }}>
                          <div className="absolute top-0.5 h-4 w-4 rounded-full bg-white shadow transition-transform"
                            style={{ transform: item.activo ? "translateX(16px)" : "translateX(2px)" }} />
                        </div>
                        <span className="text-xs font-semibold" style={{ color: item.activo ? PRIMARY : "#94a3b8" }}>
                          {item.activo ? "Abierta" : "Cerrada"}
                        </span>
                      </button>
                    </td>
                    <td className="py-4">
                      <div className="flex justify-end gap-2">
                        <button onClick={() => openEdit(item)} className="rounded-lg px-3 py-1 text-xs font-semibold text-slate-600 hover:bg-slate-100">Editar</button>
                        <button onClick={() => setConfirmDelete(item)} className="rounded-lg px-3 py-1 text-xs font-semibold text-red-500 hover:bg-red-50">Eliminar</button>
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
            No hay materias abiertas para los filtros aplicados.
          </div>
        ) : null}

        <PaginationControls
          page={page} totalPages={meta.total_pages} total={meta.total}
          onPrev={() => setPage((c) => Math.max(c - 1, 1))}
          onNext={() => setPage((c) => (c < meta.total_pages ? c + 1 : c))}
        />
      </div>

      {/* Modal crear/editar */}
      {modalOpen ? (
        <div className="fixed inset-0 z-50 flex items-start sm:items-center justify-center overflow-y-auto bg-black/40 px-4 py-6">
          <div className="w-full max-w-lg rounded-3xl bg-white p-6 shadow-2xl sm:p-8">
            <h2 className="mb-1 text-lg font-bold text-slate-900">
              {editing ? "Editar dictado" : "Abrir materia para inscripción"}
            </h2>
            {editing && <p className="mb-5 text-xs text-slate-400">Solo podés cambiar nivel, turno y grupo.</p>}

            <div className="flex flex-col gap-4 mt-5">
              {!editing ? (
                <>
                  {/* Período */}
                  <div>
                    <label className={labelCls}>Período académico <span className="text-orange-500">*</span></label>
                    <select className={inputCls} value={form.periodo_academico_id}
                      onChange={(e) => setForm((f) => ({
                        ...f,
                        periodo_academico_id: e.target.value,
                      }))}>
                      <option value="">Seleccionar período...</option>
                      {Object.entries(periodosPorModalidad).map(([mod, items]) => (
                        <optgroup key={mod} label={mod}>
                          {items.map((p) => (
                            <option key={p.id} value={p.id}>{p.nombre}{p.activo ? " ✓" : ""}</option>
                          ))}
                        </optgroup>
                      ))}
                    </select>
                    {periodoSeleccionado?.modalidad_nombre ? (
                      <p className="mt-1 text-xs text-slate-400">
                        Modalidad: <span className="font-semibold" style={{ color: colorModalidad(periodoSeleccionado.modalidad_nombre).text }}>{periodoSeleccionado.modalidad_nombre}</span>
                      </p>
                    ) : null}
                  </div>

                  {/* Curso libre toggle */}
                  <label className="flex cursor-pointer items-center gap-3 rounded-xl border border-slate-200 px-4 py-3 hover:border-orange-200 hover:bg-orange-50">
                    <input type="checkbox" checked={cursoLibre}
                      onChange={(e) => void handleCursoLibreToggle(e.target.checked)}
                      className="h-4 w-4 accent-orange-500" />
                    <span>
                      <span className="block text-sm font-semibold text-slate-800">Curso libre / optativa</span>
                      <span className="block text-xs text-slate-400">La materia no pertenece a ninguna carrera</span>
                    </span>
                  </label>

                  {/* Carrera */}
                  {!cursoLibre && (
                    <div>
                      <label className={labelCls}>Carrera <span className="text-orange-500">*</span></label>
                      <select className={inputCls} value={form.carrera_id}
                        onChange={(e) => void handleCarreraChange(e.target.value)}>
                        <option value="">Seleccionar carrera...</option>
                        {carreras.map((c) => <option key={c.id} value={c.id}>{c.nombre}</option>)}
                      </select>
                      {form.carrera_id && pensumCarrera.length === 0 && !loadingAsignaturas && (
                        <p className="mt-1 text-xs text-orange-500">
                          Esta carrera no tiene materias asignadas aún. Primero agregalas en <strong>Asignaturas</strong>.
                        </p>
                      )}
                    </div>
                  )}

                  {/* Materia */}
                  {(form.carrera_id || cursoLibre) && (
                    <div className="relative">
                      <label className={labelCls}>
                        Materia {loadingAsignaturas ? "(cargando...)" : ""} <span className="text-orange-500">*</span>
                      </label>
                      <input className={inputCls}
                        placeholder={loadingAsignaturas ? "Cargando..." : "Buscar materia..."}
                        disabled={loadingAsignaturas}
                        value={asignaturaQuery}
                        onChange={(e) => {
                          setAsignaturaQuery(e.target.value);
                          setAsignaturaDropdownOpen(true);
                          if (!e.target.value) setForm((f) => ({ ...f, asignatura_id: "", nivel_academico_id: "" }));
                        }}
                        onFocus={() => setAsignaturaDropdownOpen(true)}
                        onBlur={() => setTimeout(() => setAsignaturaDropdownOpen(false), 150)}
                        autoComplete="off"
                      />
                      {form.asignatura_id && !asignaturaDropdownOpen ? (
                        <div className="mt-1.5 flex items-center gap-2">
                          <span className="rounded-lg bg-orange-50 px-2 py-0.5 text-xs font-semibold text-orange-700">
                            {cursoLibre
                              ? asignaturasLibres.find((a) => a.id === Number(form.asignatura_id))?.nombre
                              : pensumCarrera.find((p) => p.asignatura_id === Number(form.asignatura_id))?.asignatura_nombre}
                          </span>
                          <button type="button"
                            onClick={() => { setForm((f) => ({ ...f, asignatura_id: "", nivel_academico_id: "" })); setAsignaturaQuery(""); setNivelQuery(""); }}
                            className="text-xs text-slate-400 hover:text-red-500">✕</button>
                        </div>
                      ) : null}
                      {asignaturaDropdownOpen && !loadingAsignaturas && (
                        asignaturasFiltradas.length > 0 ? (
                          <ul className="absolute z-50 mt-1 max-h-52 w-full overflow-y-auto rounded-xl border border-slate-200 bg-white shadow-lg">
                            {cursoLibre
                              ? (asignaturasFiltradas as Asignatura[]).map((a) => (
                                  <li key={a.id} onMouseDown={() => handleAsignaturaLibreSelect(a)}
                                    className="cursor-pointer px-4 py-2 text-sm text-slate-800 hover:bg-orange-50">
                                    <span className="font-semibold text-orange-600">{a.codigo}</span>{" — "}{a.nombre}
                                  </li>
                                ))
                              : (asignaturasFiltradas as PensumItem[]).map((p) => (
                                  <li key={p.asignatura_id} onMouseDown={() => handleAsignaturaSelect(p)}
                                    className="cursor-pointer px-4 py-2 text-sm text-slate-800 hover:bg-orange-50">
                                    <span className="font-semibold text-orange-600">{p.asignatura_codigo}</span>{" — "}{p.asignatura_nombre}
                                    {p.nivel_nombre ? <span className="ml-2 text-xs text-slate-400">{p.nivel_nombre}</span> : null}
                                  </li>
                                ))}
                          </ul>
                        ) : (
                          <div className="absolute z-50 mt-1 w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-400 shadow-lg">
                            Sin resultados para "{asignaturaQuery}"
                          </div>
                        )
                      )}
                    </div>
                  )}
                </>
              ) : (
                /* Modo edición — resumen */
                <div className="rounded-xl bg-slate-50 px-4 py-3 text-sm text-slate-600 flex flex-col gap-1">
                  <p><span className="font-bold">Materia:</span> {editing.asignatura_nombre}</p>
                  <p><span className="font-bold">Carrera:</span> {editing.carrera_nombre ?? "Curso libre"}</p>
                  <p><span className="font-bold">Período:</span> {editing.periodo_nombre}</p>
                </div>
              )}

              {/* Nivel — combobox, siempre visible */}
              <div className="relative">
                <label className={labelCls}>Nivel / Semestre <span className="font-normal normal-case text-slate-400 text-xs">(opcional)</span></label>
                <input className={inputCls} placeholder="Ej: Semestre 1, Módulo 2..."
                  value={nivelQuery}
                  onChange={(e) => {
                    setNivelQuery(e.target.value);
                    setNivelDropdownOpen(true);
                    if (!e.target.value) setForm((f) => ({ ...f, nivel_academico_id: "" }));
                  }}
                  onFocus={() => setNivelDropdownOpen(true)}
                  onBlur={() => setTimeout(() => setNivelDropdownOpen(false), 150)}
                  autoComplete="off"
                />
                {form.nivel_academico_id && !nivelDropdownOpen ? (
                  <div className="mt-1.5 flex items-center gap-2">
                    <span className="rounded-lg bg-orange-50 px-2 py-0.5 text-xs font-semibold text-orange-700">
                      {niveles.find((n) => n.id === Number(form.nivel_academico_id))?.nombre}
                    </span>
                    <button type="button" onClick={() => { setForm((f) => ({ ...f, nivel_academico_id: "" })); setNivelQuery(""); }}
                      className="text-xs text-slate-400 hover:text-red-500">✕</button>
                  </div>
                ) : null}
                {nivelDropdownOpen ? (
                  <ul className="absolute z-50 mt-1 max-h-52 w-full overflow-y-auto rounded-xl border border-slate-200 bg-white shadow-lg">
                    <li onMouseDown={() => { setForm((f) => ({ ...f, nivel_academico_id: "" })); setNivelQuery(""); setNivelDropdownOpen(false); }}
                      className="cursor-pointer px-4 py-2 text-sm text-slate-400 hover:bg-orange-50">— Sin nivel</li>
                    {(() => {
                      const q = nivelQuery.toLowerCase();
                      const opts = niveles.filter((n) => !q || n.nombre.toLowerCase().includes(q));
                      return opts.map((n) => (
                        <li key={n.id}
                          onMouseDown={() => { setForm((f) => ({ ...f, nivel_academico_id: n.id })); setNivelQuery(n.nombre); setNivelDropdownOpen(false); }}
                          className={`cursor-pointer px-4 py-2 text-sm hover:bg-orange-50 ${Number(form.nivel_academico_id) === n.id ? "font-semibold text-orange-700" : "text-slate-800"}`}>
                          {n.nombre}
                        </li>
                      ));
                    })()}
                  </ul>
                ) : null}
              </div>

              {/* Turno + Grupo */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className={labelCls}>Turno</label>
                  <select className={inputCls} value={form.turno_id}
                    onChange={(e) => setForm((f) => ({ ...f, turno_id: e.target.value }))}>
                    <option value="">Sin turno asignado</option>
                    {turnos.map((t) => <option key={t.id} value={t.id}>{t.nombre}</option>)}
                  </select>
                </div>
                <div>
                  <label className={labelCls}>Grupo</label>
                  <select className={inputCls} value={form.grupo_id}
                    onChange={(e) => setForm((f) => ({ ...f, grupo_id: e.target.value }))}>
                    <option value="">Sin grupo (único)</option>
                    {grupos.map((g) => <option key={g.id} value={g.id}>{g.nombre}</option>)}
                  </select>
                </div>
              </div>
            </div>

            {formError ? <p className="mt-4 text-sm text-red-600">{formError}</p> : null}

            <div className="mt-6 flex justify-end gap-3">
              <button onClick={closeModal} className="rounded-xl px-4 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-100">Cancelar</button>
              <button onClick={() => void handleSave()} disabled={saving}
                className="rounded-xl px-5 py-2 text-sm font-semibold text-white disabled:opacity-60" style={{ background: PRIMARY }}>
                {saving ? "Guardando..." : editing ? "Guardar cambios" : "Abrir materia"}
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {/* Modal eliminar */}
      {confirmDelete ? (
        <div className="fixed inset-0 z-50 flex items-start sm:items-center justify-center overflow-y-auto bg-black/40 px-4 py-6">
          <div className="w-full max-w-sm rounded-3xl bg-white p-5 shadow-2xl sm:p-8">
            <h2 className="mb-2 text-lg font-bold text-slate-900">Cerrar dictado</h2>
            <p className="mb-6 text-sm text-slate-600">
              ¿Confirmás eliminar el dictado de <strong>{confirmDelete.asignatura_nombre}</strong>? Si tiene estudiantes inscriptos no se podrá eliminar.
            </p>
            <div className="flex justify-end gap-3">
              <button onClick={() => setConfirmDelete(null)} className="rounded-xl px-4 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-100">Cancelar</button>
              <button onClick={() => void handleDelete()} disabled={deleting}
                className="rounded-xl px-5 py-2 text-sm font-semibold text-white disabled:opacity-60" style={{ background: PRIMARY }}>
                {deleting ? "Eliminando..." : "Eliminar"}
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {/* Modal inscritos */}
      {inscritosModal ? (
        <div className="fixed inset-0 z-50 flex items-start sm:items-center justify-center overflow-y-auto bg-black/40 px-4 py-6">
          <div className="w-full max-w-2xl rounded-3xl bg-white p-6 shadow-2xl sm:p-8">
            <div className="mb-4 flex items-start justify-between gap-4">
              <div>
                <h2 className="text-lg font-bold text-slate-900">{inscritosModal.oferta.asignatura_nombre}</h2>
                <p className="mt-0.5 text-sm text-slate-500">
                  {inscritosModal.oferta.carrera_nombre ?? "Curso libre"}
                  {inscritosModal.oferta.nivel_nombre ? ` · ${inscritosModal.oferta.nivel_nombre}` : ""}
                  {inscritosModal.oferta.turno_nombre ? ` · ${inscritosModal.oferta.turno_nombre}` : ""}
                  {" · "}{inscritosModal.oferta.periodo_nombre}
                </p>
              </div>
              <button onClick={() => setInscritosModal(null)}
                className="rounded-lg px-3 py-1.5 text-sm font-semibold text-slate-500 hover:bg-slate-100">Cerrar</button>
            </div>
            {loadingInscritos ? (
              <div className="py-8 text-center text-sm text-slate-400">Cargando inscritos...</div>
            ) : inscritosModal.lista.length === 0 ? (
              <div className="rounded-2xl bg-slate-50 px-4 py-8 text-center text-sm text-slate-500">
                No hay estudiantes inscriptos en este dictado.
              </div>
            ) : (
              <>
                <p className="mb-3 text-xs font-semibold text-slate-400 uppercase tracking-wider">
                  {inscritosModal.lista.length} estudiante{inscritosModal.lista.length !== 1 ? "s" : ""}
                </p>
                <div className="max-h-96 overflow-y-auto">
                  <table className="min-w-full text-left text-sm">
                    <thead className="text-xs uppercase tracking-[0.15em] text-slate-500">
                      <tr>
                        <th className="pb-3 pr-4">Nombre</th>
                        <th className="pb-3 pr-4">Cédula</th>
                        <th className="pb-3 pr-4">Código</th>
                        <th className="pb-3">Estado</th>
                      </tr>
                    </thead>
                    <tbody>
                      {inscritosModal.lista.map((ins) => {
                        const ec = colorEstadoInscripcion(ins.estado_inscripcion);
                        return (
                          <tr key={ins.inscripcion_id} className="border-t border-slate-100">
                            <td className="py-3 pr-4 font-medium text-slate-900">{ins.nombre_completo}</td>
                            <td className="py-3 pr-4 text-slate-500">{ins.cedula_identidad ?? "—"}</td>
                            <td className="py-3 pr-4 text-slate-500">{ins.codigo_estudiante ?? "—"}</td>
                            <td className="py-3">
                              {ins.estado_inscripcion
                                ? <span className="rounded-full px-2 py-0.5 text-xs font-semibold" style={{ background: ec.bg, color: ec.text }}>{ins.estado_inscripcion}</span>
                                : <span className="text-slate-400">—</span>}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </div>
        </div>
      ) : null}

      <Toast toast={toast} />
    </section>
  );
}
