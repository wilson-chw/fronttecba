import { useEffect, useState } from "react";
import { ChevronDown, ChevronRight, GraduationCap, Pencil, Plus, Trash2, Users, X, CalendarDays } from "lucide-react";
import { Toast } from "../components/Toast";
import { useToast } from "../hooks/useToast";
import { useNavigate } from "react-router-dom";

import {
  api,
  createAsignatura,
  createCarrera,
  createGrupo,
  createOferta,
  createPeriodo,
  deleteCarrera,
  deleteOferta,
  fetchAsignaturasLista,
  fetchCarreras,
  fetchFacultades,
  fetchGrupos,
  fetchModalidadesLista,
  fetchNiveles,
  fetchOfertasPorCarrera,
  fetchPeriodosLista,
  fetchTurnos,
  updateCarrera,
  updatePensumCodigo,
} from "../api/client";
import { ROLE_ADMIN, getUserRoleCode } from "../auth/roles";
import { useAuth } from "../hooks/AuthProvider";
import { PageHeader } from "../components/PageHeader";
import { PaginationControls } from "../components/PaginationControls";
import { useRealtimeRefresh } from "../realtime/useRealtimeRefresh";
import type {
  Asignatura,
  CatalogoItem,
  Carrera,
  Facultad,
  Modalidad,
  OfertaAsignaturaResumen,
  PageMeta,
  PeriodoAcademico,
} from "../types/api";

const PRIMARY      = "#dc661f";
const FACULTY_COLORS = [
  { light: "#eff6ff", border: "#3b82f6", dark: "#1d4ed8" },
  { light: "#f0fdf4", border: "#16a34a", dark: "#166534" },
  { light: "#fdf4ff", border: "#9333ea", dark: "#7e22ce" },
  { light: "#fff7ed", border: "#ea580c", dark: "#9a3412" },
  { light: "#fff1f2", border: "#e11d48", dark: "#9f1239" },
];
const defaultMeta: PageMeta = { page: 1, page_size: 20, total: 0, total_pages: 0 };
const emptyForm    = { codigo: "", nombre: "", nombre_oficial: "", duracion: "", modalidad_academica_id: "" as string | number, facultad_id: "" as string | number };
const inputCls     = "w-full rounded-xl border border-slate-200 px-4 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-orange-400";
const labelCls     = "mb-1 block text-xs font-black uppercase tracking-[0.15em] text-slate-500";

type GrupoNivel = { nivel: string; ofertas: OfertaAsignaturaResumen[] };

function agruparPorNivel(ofertas: OfertaAsignaturaResumen[]): GrupoNivel[] {
  const mapa = new Map<string, GrupoNivel>();
  for (const o of ofertas) {
    const key = o.nivel_nombre ?? o.nivel_texto ?? "Sin nivel";
    if (!mapa.has(key)) mapa.set(key, { nivel: key, ofertas: [] });
    mapa.get(key)!.ofertas.push(o);
  }
  return Array.from(mapa.values());
}

export function CarrerasPage() {
  const navigate  = useNavigate();
  const { user }  = useAuth();
  const isAdmin   = getUserRoleCode(user) === ROLE_ADMIN;
  const [rows,    setRows]    = useState<Carrera[]>([]);
  const [meta,    setMeta]    = useState<PageMeta>(defaultMeta);
  const [page,    setPage]    = useState(1);
  const [loading, setLoading] = useState(true);
  const [error,   setError]   = useState("");

  const [modalOpen,  setModalOpen]  = useState(false);
  const [editing,    setEditing]    = useState<Carrera | null>(null);
  const [form,       setForm]       = useState(emptyForm);
  const [saving,     setSaving]     = useState(false);
  const [formError,  setFormError]  = useState("");

  const [confirmDelete,  setConfirmDelete]  = useState<Carrera | null>(null);
  const [confirmDelete2, setConfirmDelete2] = useState(false);
  const [deleting,       setDeleting]       = useState(false);
  const { toast, showToast } = useToast();

  const [modalidades, setModalidades] = useState<Modalidad[]>([]);
  const [periodos,    setPeriodos]    = useState<PeriodoAcademico[]>([]);
  const [facultades,  setFacultades]  = useState<Facultad[]>([]);

  // Drawer pensum
  const [pensumCarrera,   setPensumCarrera]   = useState<Carrera | null>(null);
  const [pensumOfertas,   setPensumOfertas]   = useState<OfertaAsignaturaResumen[]>([]);
  const [pensumLoading,   setPensumLoading]   = useState(false);
  const [pensumPeriodo,   setPensumPeriodo]   = useState<number | "">("");
  const [nivelesAbiertos, setNivelesAbiertos] = useState<Set<string>>(new Set());

  // Form agregar materia
  const [addFormOpen,    setAddFormOpen]    = useState(false);
  const [addAsignaturas, setAddAsignaturas] = useState<Asignatura[]>([]);
  const [addNiveles,     setAddNiveles]     = useState<CatalogoItem[]>([]);
  const [addTurnos,      setAddTurnos]      = useState<CatalogoItem[]>([]);
  const [addGrupos,      setAddGrupos]      = useState<CatalogoItem[]>([]);
  const [addForm,        setAddForm]        = useState({ asignatura_id: 0, nivel_academico_id: 0, turno_id: 0, grupo_id: 0 });
  const [addCodigoCarrera, setAddCodigoCarrera] = useState("");
  const [addSearch,      setAddSearch]      = useState("");
  const [addSaving,      setAddSaving]      = useState(false);
  const [addError,       setAddError]       = useState("");
  // multi-carrera: abrir la misma materia en varias carreras a la vez
  const [addExtraCarreras,   setAddExtraCarreras]   = useState<Set<number>>(new Set());
  const [extraCodigos,       setExtraCodigos]       = useState<Map<number, string>>(new Map());
  const [showExtraCarreras,  setShowExtraCarreras]  = useState(false);

  const [confirmDelOferta,  setConfirmDelOferta]  = useState<OfertaAsignaturaResumen | null>(null);
  const [confirmDelOferta2, setConfirmDelOferta2] = useState(false);
  const [deletingOferta,    setDeletingOferta]    = useState(false);

  // ── inline: nueva asignatura desde el drawer ─────────────────────────────────
  const [newAsigOpen,    setNewAsigOpen]    = useState(false);
  const [newAsigCodigo,  setNewAsigCodigo]  = useState("");
  const [newAsigNombre,  setNewAsigNombre]  = useState("");
  const [newAsigSaving,  setNewAsigSaving]  = useState(false);
  const [newAsigError,   setNewAsigError]   = useState("");

  // ── inline: nuevo grupo desde el drawer ──────────────────────────────────────
  const [newGrupoMode,    setNewGrupoMode]    = useState(false);
  const [newGrupoCodigo,  setNewGrupoCodigo]  = useState("");
  const [newGrupoNombre,  setNewGrupoNombre]  = useState("");
  const [newGrupoSaving,  setNewGrupoSaving]  = useState(false);
  const [newGrupoError,   setNewGrupoError]   = useState("");

  // ── inline: nuevo período desde el drawer (ADMIN) ────────────────────────────
  const [newPeriodoOpen,    setNewPeriodoOpen]    = useState(false);
  const [newPeriodoNombre,  setNewPeriodoNombre]  = useState("");
  const [newPeriodoCodigo,  setNewPeriodoCodigo]  = useState("");
  const [newPeriodoFechaI,  setNewPeriodoFechaI]  = useState("");
  const [newPeriodoFechaF,  setNewPeriodoFechaF]  = useState("");
  const [newPeriodoSaving,  setNewPeriodoSaving]  = useState(false);
  const [newPeriodoError,   setNewPeriodoError]   = useState("");

  const load = async (p: number) => {
    setLoading(true); setError("");
    try {
      const res = await fetchCarreras({ page: p, pageSize: 20 });
      setRows(res.items); setMeta(res.meta);
    } catch { setError("No se pudieron cargar las carreras."); }
    finally { setLoading(false); }
  };

  useEffect(() => { void load(page); }, [page]);
  useRealtimeRefresh({ modules: ["carreras"], onRefresh: () => void load(page) });

  useEffect(() => {
    void Promise.all([
      fetchModalidadesLista().then(setModalidades).catch(() => undefined),
      fetchPeriodosLista().then(setPeriodos).catch(() => undefined),
      fetchFacultades({ page: 1, pageSize: 100, soloActivas: true })
        .then((r) => setFacultades(r.items))
        .catch(() => undefined),
    ]);
  }, []);

  // ── helpers período ─────────────────────────────────────────────────────────
  const periodosDeLaCarrera = (carrera: Carrera) =>
    periodos.filter((p) => p.modalidad_academica_id === carrera.modalidad_academica_id);

  const periodoActivo = (carrera: Carrera) =>
    periodosDeLaCarrera(carrera).find((p) => p.activo);

  // ── drawer pensum ────────────────────────────────────────────────────────────
  const abrirPensum = async (carrera: Carrera) => {
    setPensumCarrera(carrera);
    setPensumLoading(true);
    setPensumOfertas([]);
    setNivelesAbiertos(new Set());
    setAddFormOpen(false);

    const activo = periodoActivo(carrera);
    const pid    = activo?.id ?? periodosDeLaCarrera(carrera)[0]?.id ?? "";
    setPensumPeriodo(pid);

    try {
      const ofertas = await fetchOfertasPorCarrera(carrera.id, pid || null);
      setPensumOfertas(ofertas);
      setNivelesAbiertos(new Set(agruparPorNivel(ofertas).map((g) => g.nivel)));
    } finally { setPensumLoading(false); }
  };

  const cerrarPensum = () => {
    setPensumCarrera(null); setPensumOfertas([]); setAddFormOpen(false); setPensumPeriodo("");
  };

  const cambiarPeriodo = async (pid: number | "") => {
    if (!pensumCarrera) return;
    setPensumPeriodo(pid);
    setPensumLoading(true);
    setAddFormOpen(false);
    try {
      const ofertas = await fetchOfertasPorCarrera(pensumCarrera.id, pid || null);
      setPensumOfertas(ofertas);
      setNivelesAbiertos(new Set(agruparPorNivel(ofertas).map((g) => g.nivel)));
    } finally { setPensumLoading(false); }
  };

  const toggleNivel = (nivel: string) => {
    setNivelesAbiertos((prev) => {
      const next = new Set(prev);
      next.has(nivel) ? next.delete(nivel) : next.add(nivel);
      return next;
    });
  };

  // ── form agregar materia ─────────────────────────────────────────────────────
  const abrirAddForm = async () => {
    if (!pensumCarrera) return;
    setAddError("");
    setAddForm({ asignatura_id: 0, nivel_academico_id: 0, turno_id: 0, grupo_id: 0 });
    setAddCodigoCarrera("");
    setAddSearch("");
    setNewAsigOpen(false); setNewAsigCodigo(""); setNewAsigNombre(""); setNewAsigError("");
    setNewGrupoMode(false); setNewGrupoCodigo(""); setNewGrupoNombre(""); setNewGrupoError("");
    setAddExtraCarreras(new Set());
    setExtraCodigos(new Map());
    setShowExtraCarreras(false);
    setAddFormOpen(true);

    const modalidadId = pensumCarrera.modalidad_academica_id ?? undefined;
    const [asigs, nivs, turns, grps] = await Promise.all([
      fetchAsignaturasLista(),
      fetchNiveles(modalidadId),
      fetchTurnos(),
      fetchGrupos(),
    ]);
    const yaEnPensum = new Set(pensumOfertas.map((o) => o.asignatura_id));
    setAddAsignaturas(asigs.filter((a) => !yaEnPensum.has(a.id)));
    setAddNiveles(nivs);
    setAddTurnos(turns);
    setAddGrupos(grps);
  };

  const handleAddOferta = async () => {
    if (!pensumCarrera || !addForm.asignatura_id) { setAddError("Seleccioná una asignatura."); return; }

    const modalidadId = pensumCarrera.modalidad_academica_id;
    if (!modalidadId) { setAddError("Esta carrera no tiene modalidad asignada. Editá la carrera primero."); return; }

    const pid = pensumPeriodo || periodoActivo(pensumCarrera)?.id;
    if (!pid) { setAddError("No hay período disponible para esta carrera. Verificá que exista un período activo."); return; }

    // Carrera actual + las adicionales seleccionadas
    const carreraIds = [pensumCarrera.id, ...addExtraCarreras];

    setAddSaving(true); setAddError("");
    try {
      for (const cid of carreraIds) {
        const carrera = cid === pensumCarrera.id ? pensumCarrera : rows.find((r) => r.id === cid);
        const modId   = carrera?.modalidad_academica_id ?? modalidadId;
        await createOferta({
          asignatura_id:          addForm.asignatura_id,
          carrera_id:             cid,
          modalidad_academica_id: modId,
          periodo_academico_id:   Number(pid),
          nivel_academico_id:     addForm.nivel_academico_id || null,
          turno_id:               addForm.turno_id || null,
          grupo_id:               addForm.grupo_id || null,
        });
      }
      if (addCodigoCarrera.trim()) {
        await updatePensumCodigo(addForm.asignatura_id, pensumCarrera.id, addCodigoCarrera.trim());
      }
      for (const [cid, cod] of extraCodigos) {
        if (cod.trim()) {
          await updatePensumCodigo(addForm.asignatura_id, cid, cod.trim());
        }
      }
      setAddFormOpen(false);
      const ofertas = await fetchOfertasPorCarrera(pensumCarrera.id, pensumPeriodo || null);
      setPensumOfertas(ofertas);
      setNivelesAbiertos(new Set(agruparPorNivel(ofertas).map((g) => g.nivel)));
      const n = carreraIds.length;
      showToast(n > 1 ? `Materia abierta en ${n} carreras` : "Materia abierta en el período");
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { detail?: string } } })?.response?.data?.detail;
      setAddError(msg ?? "Error al agregar materia.");
    } finally { setAddSaving(false); }
  };

  const handleDeleteOferta = async () => {
    if (!confirmDelOferta || !pensumCarrera) return;
    setDeletingOferta(true);
    try {
      await deleteOferta(confirmDelOferta.id);
      setConfirmDelOferta(null); setConfirmDelOferta2(false);
      const ofertas = await fetchOfertasPorCarrera(pensumCarrera.id, pensumPeriodo || null);
      setPensumOfertas(ofertas);
      setNivelesAbiertos(new Set(agruparPorNivel(ofertas).map((g) => g.nivel)));
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { detail?: string } } })?.response?.data?.detail;
      setError(msg ?? "No se pudo eliminar la materia.");
      setConfirmDelOferta(null); setConfirmDelOferta2(false);
    } finally { setDeletingOferta(false); }
  };

  // ── handlers inline ─────────────────────────────────────────────────────────
  const handleCreateAsig = async () => {
    if (!newAsigCodigo.trim() || !newAsigNombre.trim()) {
      setNewAsigError("Código y nombre son obligatorios."); return;
    }
    setNewAsigSaving(true); setNewAsigError("");
    try {
      const asig = await createAsignatura({ codigo: newAsigCodigo.trim(), nombre: newAsigNombre.trim() });
      setAddAsignaturas((prev) => [...prev, asig]);
      setAddForm((f) => ({ ...f, asignatura_id: asig.id }));
      setAddSearch(asig.nombre);
      setNewAsigOpen(false);
      setNewAsigCodigo(""); setNewAsigNombre("");
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { detail?: string } } })?.response?.data?.detail;
      setNewAsigError(msg ?? "Error al crear la asignatura.");
    } finally { setNewAsigSaving(false); }
  };

  const handleCreateGrupo = async () => {
    if (!newGrupoCodigo.trim() || !newGrupoNombre.trim()) {
      setNewGrupoError("Código y nombre son obligatorios."); return;
    }
    setNewGrupoSaving(true); setNewGrupoError("");
    try {
      const g = await createGrupo({ codigo: newGrupoCodigo.trim().toUpperCase(), nombre: newGrupoNombre.trim() });
      setAddGrupos((prev) => [...prev, g]);
      setAddForm((f) => ({ ...f, grupo_id: g.id }));
      setNewGrupoMode(false);
      setNewGrupoCodigo(""); setNewGrupoNombre("");
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { detail?: string } } })?.response?.data?.detail;
      setNewGrupoError(msg ?? "Error al crear el grupo.");
    } finally { setNewGrupoSaving(false); }
  };

  const handleCreatePeriodo = async () => {
    if (!pensumCarrera || !newPeriodoCodigo.trim() || !newPeriodoNombre.trim()) {
      setNewPeriodoError("Código y nombre son obligatorios."); return;
    }
    setNewPeriodoSaving(true); setNewPeriodoError("");
    try {
      const nuevo = await createPeriodo({
        codigo: newPeriodoCodigo.trim().toUpperCase(),
        nombre: newPeriodoNombre.trim(),
        modalidad_academica_id: pensumCarrera.modalidad_academica_id ?? null,
        fecha_inicio: newPeriodoFechaI || null,
        fecha_fin:    newPeriodoFechaF || null,
      });
      const todos = await fetchPeriodosLista();
      setPeriodos(todos);
      setNewPeriodoOpen(false);
      setNewPeriodoNombre(""); setNewPeriodoCodigo(""); setNewPeriodoFechaI(""); setNewPeriodoFechaF("");
      await cambiarPeriodo(nuevo.id);
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { detail?: string } } })?.response?.data?.detail;
      setNewPeriodoError(msg ?? "Error al crear el período.");
    } finally { setNewPeriodoSaving(false); }
  };

  // ── modal carrera ────────────────────────────────────────────────────────────
  const openCreate = () => { setEditing(null); setForm(emptyForm); setFormError(""); setModalOpen(true); };
  const openEdit   = (item: Carrera) => {
    setEditing(item);
    setForm({ codigo: item.codigo, nombre: item.nombre, nombre_oficial: item.nombre_oficial ?? "", duracion: item.duracion ?? "", modalidad_academica_id: item.modalidad_academica_id ?? "", facultad_id: item.facultad_id ?? "" });
    setFormError(""); setModalOpen(true);
  };
  const closeModal = () => { setModalOpen(false); setEditing(null); setForm(emptyForm); setFormError(""); };

  const handleSave = async () => {
    if (!form.codigo.trim() || !form.nombre.trim()) { setFormError("Código y nombre son obligatorios."); return; }
    setSaving(true); setFormError("");
    try {
      const payload = {
        codigo: form.codigo.trim(),
        nombre: form.nombre.trim(),
        nombre_oficial: form.nombre_oficial.trim() || null,
        duracion: form.duracion.trim() || null,
        modalidad_academica_id: form.modalidad_academica_id !== "" ? Number(form.modalidad_academica_id) : null,
        facultad_id: form.facultad_id !== "" ? Number(form.facultad_id) : null,
      };
      const isEdit = !!editing;
      isEdit ? await updateCarrera(editing.id, payload) : await createCarrera(payload);
      closeModal();
      void load(isEdit ? page : 1);
      if (!isEdit) setPage(1);
      showToast(isEdit ? "Carrera actualizada" : "Carrera creada correctamente");
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { detail?: string } } })?.response?.data?.detail;
      setFormError(msg ?? "Error al guardar.");
    } finally { setSaving(false); }
  };

  const handleDelete = async () => {
    if (!confirmDelete) return;
    setDeleting(true);
    try {
      await deleteCarrera(confirmDelete.id);
      setConfirmDelete(null); setConfirmDelete2(false); void load(page);
      showToast("Carrera eliminada");
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { detail?: string } } })?.response?.data?.detail;
      setError(msg ?? "No se pudo eliminar la carrera.");
      setConfirmDelete(null); setConfirmDelete2(false);
    } finally { setDeleting(false); }
  };

  const descargarMalla = async (carreraId: number, codigoCarrera: string) => {
    try {
      const res = await api.get(`/reportes/malla/${carreraId}`, { responseType: "blob" });
      const url = URL.createObjectURL(new Blob([res.data], { type: "application/pdf" }));
      const a   = document.createElement("a");
      a.href = url; a.download = `malla_${codigoCarrera}.pdf`; a.click();
      URL.revokeObjectURL(url);
    } catch { setError("No se pudo generar la malla PDF."); }
  };

  const grupos = agruparPorNivel(pensumOfertas);
  const periodoSeleccionado = pensumCarrera
    ? periodosDeLaCarrera(pensumCarrera).find((p) => p.id === Number(pensumPeriodo))
    : null;

  const rowsByFacultad = rows.reduce<{ id: string; nombre: string | null; items: Carrera[] }[]>((acc, c) => {
    const key = String(c.facultad_id ?? "none");
    let group = acc.find((g) => g.id === key);
    if (!group) { group = { id: key, nombre: c.facultad_nombre ?? null, items: [] }; acc.push(group); }
    group.items.push(c);
    return acc;
  }, []);

  return (
    <section>
      <PageHeader
        eyebrow="Académico"
        title="Carreras"
        description="Administrá las carreras. Abrí una carrera para gestionar sus materias, niveles y ofertas por período."
      />

      <div className="panel p-6">
        <div className="mb-6 flex items-center justify-between">
          <span className="text-sm text-slate-500">{meta.total} carreras registradas</span>
          <button onClick={openCreate}
            className="rounded-xl px-4 py-2 text-sm font-semibold text-white"
            style={{ background: PRIMARY }}>
            + Nueva carrera
          </button>
        </div>

        {error ? <div className="mb-4 rounded-2xl bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div> : null}

        {loading ? (
          <div className="py-12 text-center text-sm text-slate-400">Cargando...</div>
        ) : (
          <div className="flex flex-col gap-8">
            {rowsByFacultad.map((group, gi) => {
              const fcolor = FACULTY_COLORS[gi % FACULTY_COLORS.length];
              return (
                <div key={group.id}>
                  {(rowsByFacultad.length > 1 || group.nombre !== null) && (
                    <div className="mb-4 flex items-center gap-2.5">
                      <div
                        className="flex h-6 w-6 items-center justify-center rounded-lg"
                        style={{ background: fcolor.light }}>
                        <GraduationCap size={13} style={{ color: fcolor.border }} />
                      </div>
                      <span className="text-xs font-bold uppercase tracking-[0.15em] text-slate-600">
                        {group.nombre ?? "Sin facultad"}
                      </span>
                      <span className="text-xs text-slate-400">({group.items.length})</span>
                      <div className="flex-1 border-t border-slate-100" />
                    </div>
                  )}
                  <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                    {group.items.map((item) => {
                      const activo = periodoActivo(item);
                      return (
                        <article
                          key={item.id}
                          className="flex flex-col rounded-2xl bg-white p-5 transition-shadow duration-200 hover:shadow-md"
                          style={{
                            boxShadow: "0 1px 4px rgba(0,0,0,0.06)",
                            border: "1px solid #e2e8f0",
                            borderLeft: `3px solid ${fcolor.border}`,
                          }}>
                          <div className="flex items-center justify-between gap-2">
                            <span
                              className="font-mono text-[11px] font-bold uppercase tracking-[0.15em]"
                              style={{ color: fcolor.dark }}>
                              {item.codigo}
                            </span>
                            {activo && (
                              <span className="rounded-full px-2 py-0.5 text-[10px] font-semibold"
                                style={{ background: "#dcfce7", color: "#15803d" }}>
                                {activo.nombre}
                              </span>
                            )}
                          </div>
                          <h3 className="mt-2 text-sm font-bold leading-snug text-slate-900">{item.nombre}</h3>
                          {item.nombre_oficial && (
                            <p className="mt-0.5 text-xs text-slate-500">{item.nombre_oficial}</p>
                          )}
                          {item.duracion && (
                            <p className="mt-1.5 text-xs text-slate-400">{item.duracion}</p>
                          )}
                          <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3">
                            <button
                              onClick={() => void abrirPensum(item)}
                              className="flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition-colors"
                              style={{ background: "#fff7f0", color: PRIMARY, border: `1px solid #fcd5bc` }}>
                              Materias
                            </button>
                            <button
                              onClick={() => navigate(`/admin/matriculaciones?carrera_id=${item.id}`)}
                              className="flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold text-slate-500 transition-colors hover:bg-slate-100">
                              <Users size={11} /> Matriculados
                            </button>
                            <div className="ml-auto flex gap-1">
                              <button
                                onClick={() => openEdit(item)}
                                className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700"
                                title="Editar">
                                <Pencil size={13} />
                              </button>
                              <button
                                onClick={() => { setConfirmDelete(item); setConfirmDelete2(false); }}
                                className="rounded-lg p-1.5 text-slate-300 transition-colors hover:bg-red-50 hover:text-red-500"
                                title="Eliminar">
                                <Trash2 size={13} />
                              </button>
                            </div>
                          </div>
                        </article>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {!loading && rows.length === 0 && !error ? (
          <div className="flex flex-col items-center py-16 text-center">
            <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-slate-100">
              <GraduationCap size={28} className="text-slate-300" />
            </div>
            <p className="text-sm font-semibold text-slate-600">No hay carreras registradas</p>
            <p className="mt-1 text-xs text-slate-400">Creá la primera carrera para comenzar</p>
          </div>
        ) : null}

        <PaginationControls page={page} totalPages={meta.total_pages} total={meta.total}
          onPrev={() => setPage((c) => Math.max(c - 1, 1))}
          onNext={() => setPage((c) => (c < meta.total_pages ? c + 1 : c))} />
      </div>

      {/* ── DRAWER MATERIAS ──────────────────────────────────────────────────── */}
      {pensumCarrera && (
        <div className="fixed inset-0 z-50 flex justify-end">
          <div className="absolute inset-0 bg-black/30" onClick={cerrarPensum} />
          <div className="relative flex h-full w-full flex-col bg-white shadow-2xl sm:max-w-lg" style={{ overflowY: "auto" }}>

            {/* Header */}
            <div className="sticky top-0 z-10 border-b border-slate-100 bg-white px-6 py-4">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-xs font-bold uppercase tracking-widest" style={{ color: PRIMARY }}>
                    {pensumCarrera.codigo}
                  </p>
                  <h2 className="text-base font-black text-slate-900">{pensumCarrera.nombre}</h2>
                  <p className="text-xs text-slate-400">
                    {pensumCarrera.duracion ?? "Sin duración"}
                    {pensumCarrera.modalidad_academica_id
                      ? ` · ${modalidades.find((m) => m.id === pensumCarrera.modalidad_academica_id)?.nombre ?? ""}`
                      : ""}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <button
                    onClick={() => void descargarMalla(pensumCarrera.id, pensumCarrera.codigo)}
                    className="rounded-lg px-3 py-1.5 text-xs font-bold transition-colors"
                    style={{ background: "#f0fdf4", color: "#16a34a", border: "1px solid #bbf7d0" }}>
                    ↓ PDF
                  </button>
                  <button onClick={cerrarPensum}
                    className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 transition-colors">
                    <X size={18} />
                  </button>
                </div>
              </div>

              {/* Selector de período */}
              <div className="mt-3 flex items-center gap-2">
                <CalendarDays size={13} className="shrink-0 text-slate-400" />
                <select
                  className="flex-1 rounded-lg border border-slate-200 px-2 py-1.5 text-xs text-slate-700 focus:outline-none focus:ring-2 focus:ring-orange-300"
                  value={pensumPeriodo}
                  onChange={(e) => void cambiarPeriodo(e.target.value ? Number(e.target.value) : "")}
                >
                  <option value="">— Todos los períodos —</option>
                  {periodosDeLaCarrera(pensumCarrera).map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.nombre}{p.activo ? " ✓ activo" : ""}
                    </option>
                  ))}
                </select>
                <span className="shrink-0 text-xs text-slate-400">{pensumOfertas.length} mat.</span>
                {isAdmin && (
                  <button
                    onClick={() => { setNewPeriodoOpen(true); setNewPeriodoNombre(""); setNewPeriodoCodigo(""); setNewPeriodoFechaI(""); setNewPeriodoFechaF(""); setNewPeriodoError(""); }}
                    className="shrink-0 rounded-lg p-1 transition-colors hover:bg-orange-50"
                    style={{ color: PRIMARY }} title="Crear nuevo período">
                    <Plus size={14} />
                  </button>
                )}
              </div>
            </div>

            {/* Cuerpo */}
            <div className="flex-1 px-6 py-4">
              {pensumLoading ? (
                <div className="py-12 text-center text-sm text-slate-400">Cargando...</div>
              ) : grupos.length === 0 ? (
                <div className="py-12 text-center">
                  <p className="text-sm text-slate-400">
                    {pensumPeriodo
                      ? `No hay materias en ${periodoSeleccionado?.nombre ?? "este período"}.`
                      : "No hay materias ofertadas para esta carrera."}
                  </p>
                  <p className="mt-1 text-xs text-slate-300">Usá "+ Agregar materia" para empezar.</p>
                </div>
              ) : (
                <div className="flex flex-col gap-3">
                  {grupos.map((grupo) => {
                    const abierto = nivelesAbiertos.has(grupo.nivel);
                    return (
                      <div key={grupo.nivel} className="overflow-hidden rounded-xl border border-slate-100">
                        <button
                          onClick={() => toggleNivel(grupo.nivel)}
                          className="flex w-full items-center justify-between px-4 py-3 text-left transition-colors hover:bg-slate-50">
                          <div className="flex items-center gap-2">
                            <span className="text-sm font-bold text-slate-800">{grupo.nivel}</span>
                            <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-500">
                              {grupo.ofertas.length}
                            </span>
                          </div>
                          {abierto
                            ? <ChevronDown size={14} className="text-slate-400" />
                            : <ChevronRight size={14} className="text-slate-400" />}
                        </button>
                        {abierto && (
                          <div className="border-t border-slate-100">
                            {grupo.ofertas.map((o) => (
                              <div key={o.id}
                                className="flex items-center justify-between border-b border-slate-50 px-5 py-2.5 last:border-0">
                                <div className="min-w-0">
                                  <div className="flex items-baseline gap-2">
                                    <p className="truncate text-sm text-slate-700">{o.asignatura_nombre}</p>
                                    {o.codigo_en_carrera && (
                                      <span className="shrink-0 rounded px-1.5 py-0.5 text-[10px] font-bold"
                                        style={{ background: "#fff7f0", color: PRIMARY, border: "1px solid #fcd5bc" }}>
                                        {o.codigo_en_carrera}
                                      </span>
                                    )}
                                  </div>
                                  <div className="mt-0.5 flex flex-wrap gap-1">
                                    {o.turno_nombre && (
                                      <span className="rounded px-1.5 py-0.5 text-[10px] font-bold"
                                        style={{ background: "#f0f9ff", color: "#0369a1" }}>
                                        {o.turno_nombre}
                                      </span>
                                    )}
                                    {!o.activo && (
                                      <span className="rounded px-1.5 py-0.5 text-[10px] font-bold"
                                        style={{ background: "#f1f5f9", color: "#94a3b8" }}>
                                        Cerrada
                                      </span>
                                    )}
                                  </div>
                                </div>
                                {isAdmin && (
                                  <button
                                    onClick={() => { setConfirmDelOferta(o); setConfirmDelOferta2(false); }}
                                    className="ml-3 shrink-0 rounded-lg p-1 text-slate-300 hover:bg-red-50 hover:text-red-500 transition-colors"
                                    title="Quitar materia de este período">
                                    <X size={13} />
                                  </button>
                                )}
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Footer: agregar materia — solo ADMIN */}
            {isAdmin && <div className="sticky bottom-0 border-t border-slate-100 bg-white px-6 py-4">
              {!addFormOpen ? (
                <button
                  onClick={() => void abrirAddForm()}
                  className="flex w-full items-center justify-center gap-2 rounded-xl py-2.5 text-sm font-semibold transition-colors"
                  style={{ background: "#fff7f0", color: PRIMARY, border: `1px solid #fcd5bc` }}>
                  + Abrir materia en este período
                </button>
              ) : (
                <div className="flex flex-col gap-3">
                  {/* Contexto: carrera + período */}
                  <div className="flex flex-col gap-1">
                    <p className="text-xs font-black uppercase tracking-[0.15em] text-slate-400">Abrir materia en</p>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="rounded-full px-2.5 py-0.5 text-xs font-bold text-white" style={{ background: PRIMARY }}>
                        {pensumCarrera?.nombre}
                      </span>
                      {periodoSeleccionado && (
                        <span className="text-xs text-slate-500">· {periodoSeleccionado.nombre}</span>
                      )}
                    </div>
                  </div>

                  {/* Buscador asignatura */}
                  <div className="relative">
                    <input
                      className={inputCls}
                      placeholder="Buscar materia por nombre o código..."
                      value={addSearch}
                      onChange={(e) => { setAddSearch(e.target.value); setAddForm((f) => ({ ...f, asignatura_id: 0 })); }}
                      autoComplete="off" />
                    {addSearch.trim() && addForm.asignatura_id === 0 && (
                      <div className="absolute left-0 right-0 top-full z-10 mt-1 max-h-48 overflow-y-auto rounded-xl border border-slate-200 bg-white shadow-lg">
                        {addAsignaturas
                          .filter((a) =>
                            a.nombre.toLowerCase().includes(addSearch.toLowerCase()) ||
                            (a.codigo ?? "").toLowerCase().includes(addSearch.toLowerCase()))
                          .slice(0, 12)
                          .map((a) => (
                            <button key={a.id}
                              className="flex w-full flex-col px-4 py-2.5 text-left hover:bg-orange-50 border-b border-slate-50 last:border-0"
                              onClick={() => { setAddForm((f) => ({ ...f, asignatura_id: a.id })); setAddSearch(a.nombre); }}>
                              <span className="text-sm font-semibold text-slate-800">{a.nombre}</span>
                              {a.codigo ? <span className="text-xs text-slate-400">{a.codigo}</span> : null}
                            </button>
                          ))}
                        {addAsignaturas.filter((a) =>
                          a.nombre.toLowerCase().includes(addSearch.toLowerCase()) ||
                          (a.codigo ?? "").toLowerCase().includes(addSearch.toLowerCase())).length === 0 && (
                          <div className="px-4 py-3">
                            <p className="text-sm text-slate-400">Sin resultados</p>
                            {addSearch.trim().length >= 2 && (
                              <button
                                className="mt-1 text-xs font-bold hover:underline"
                                style={{ color: PRIMARY }}
                                onClick={() => { setNewAsigOpen(true); setNewAsigNombre(addSearch.trim()); setNewAsigCodigo(""); setNewAsigError(""); }}>
                                + Crear "{addSearch.trim()}"
                              </button>
                            )}
                          </div>
                        )}
                      </div>
                    )}
                    {addForm.asignatura_id !== 0 && (
                      <div className="mt-1.5 flex items-center gap-2 rounded-lg bg-orange-50 px-3 py-1.5"
                        style={{ border: `1px solid #fcd5bc` }}>
                        <span className="flex-1 text-sm font-semibold" style={{ color: PRIMARY }}>{addSearch}</span>
                        <button className="text-xs text-slate-400 hover:text-slate-600"
                          onClick={() => { setAddSearch(""); setAddForm((f) => ({ ...f, asignatura_id: 0 })); }}>✕</button>
                      </div>
                    )}
                  </div>

                  {/* Mini-form nueva asignatura */}
                  {newAsigOpen && (
                    <div className="rounded-xl border border-orange-200 bg-orange-50 p-3 flex flex-col gap-2">
                      <p className="text-xs font-black uppercase tracking-wider" style={{ color: PRIMARY }}>
                        Nueva asignatura
                      </p>
                      <div className="grid grid-cols-2 gap-2">
                        <input
                          className={inputCls}
                          placeholder="Código (ej: MAT-101)"
                          value={newAsigCodigo}
                          onChange={(e) => setNewAsigCodigo(e.target.value)} />
                        <input
                          className={inputCls}
                          placeholder="Nombre"
                          value={newAsigNombre}
                          onChange={(e) => setNewAsigNombre(e.target.value)} />
                      </div>
                      {newAsigError ? <p className="text-xs text-red-600">{newAsigError}</p> : null}
                      <div className="flex justify-end gap-2">
                        <button onClick={() => { setNewAsigOpen(false); setNewAsigError(""); }}
                          className="rounded-lg px-3 py-1 text-xs font-semibold text-slate-500 hover:bg-slate-100">
                          Cancelar
                        </button>
                        <button onClick={() => void handleCreateAsig()} disabled={newAsigSaving}
                          className="rounded-lg px-3 py-1 text-xs font-semibold text-white disabled:opacity-60"
                          style={{ background: PRIMARY }}>
                          {newAsigSaving ? "Creando..." : "Crear asignatura"}
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Código en esta carrera */}
                  <div>
                    <input
                      className={inputCls}
                      placeholder="Código en esta carrera (ej: INF-MAT-01) — opcional"
                      value={addCodigoCarrera}
                      onChange={(e) => setAddCodigoCarrera(e.target.value)}
                      autoComplete="off"
                    />
                  </div>

                  {/* Nivel */}
                  <select className={inputCls} value={addForm.nivel_academico_id}
                    onChange={(e) => setAddForm((f) => ({ ...f, nivel_academico_id: Number(e.target.value) }))}>
                    <option value={0}>— Nivel (ej: 1er Año, Semestre 2...) —</option>
                    {addNiveles.map((n) => <option key={n.id} value={n.id}>{n.nombre}</option>)}
                  </select>

                  {/* Turno y Grupo en la misma fila */}
                  <div className="grid grid-cols-2 gap-2">
                    <select className={inputCls} value={addForm.turno_id}
                      onChange={(e) => setAddForm((f) => ({ ...f, turno_id: Number(e.target.value) }))}>
                      <option value={0}>— Turno —</option>
                      {addTurnos.map((t) => <option key={t.id} value={t.id}>{t.nombre}</option>)}
                    </select>

                    {/* Grupo con creación inline */}
                    {newGrupoMode ? (
                      <div className="flex flex-col gap-1.5">
                        <div className="grid grid-cols-2 gap-1">
                          <input className={inputCls} placeholder="Cód. (A)" value={newGrupoCodigo}
                            onChange={(e) => setNewGrupoCodigo(e.target.value)} />
                          <input className={inputCls} placeholder="Nombre" value={newGrupoNombre}
                            onChange={(e) => setNewGrupoNombre(e.target.value)} />
                        </div>
                        {newGrupoError ? <p className="text-xs text-red-600">{newGrupoError}</p> : null}
                        <div className="flex gap-1">
                          <button onClick={() => { setNewGrupoMode(false); setNewGrupoError(""); }}
                            className="flex-1 rounded-lg py-1 text-xs font-semibold text-slate-500 hover:bg-slate-100">
                            ✕
                          </button>
                          <button onClick={() => void handleCreateGrupo()} disabled={newGrupoSaving}
                            className="flex-1 rounded-lg py-1 text-xs font-semibold text-white disabled:opacity-60"
                            style={{ background: PRIMARY }}>
                            {newGrupoSaving ? "..." : "✓ Crear"}
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="flex gap-1">
                        <select className={`${inputCls} flex-1`} value={addForm.grupo_id}
                          onChange={(e) => setAddForm((f) => ({ ...f, grupo_id: Number(e.target.value) }))}>
                          <option value={0}>— Grupo —</option>
                          {addGrupos.map((g) => <option key={g.id} value={g.id}>{g.nombre}</option>)}
                        </select>
                        <button onClick={() => { setNewGrupoMode(true); setNewGrupoCodigo(""); setNewGrupoNombre(""); setNewGrupoError(""); }}
                          className="shrink-0 rounded-lg px-2 transition-colors hover:bg-orange-50"
                          style={{ color: PRIMARY, border: `1px solid #fcd5bc` }} title="Nuevo grupo">
                          <Plus size={13} />
                        </button>
                      </div>
                    )}
                  </div>

                  {/* ── También abrir en otras carreras ───────────────── */}
                  {pensumCarrera && rows.filter((r) => r.id !== pensumCarrera.id).length > 0 && (
                    <div className="rounded-xl border border-slate-200 overflow-hidden">
                      <button
                        type="button"
                        onClick={() => setShowExtraCarreras((v) => !v)}
                        className="flex w-full items-center justify-between px-3 py-2.5 text-xs font-semibold text-slate-600 hover:bg-slate-50 transition-colors">
                        <span className="flex items-center gap-1.5">
                          <span className="text-slate-400">{showExtraCarreras ? "▾" : "▸"}</span>
                          También abrir en otras carreras
                        </span>
                        {addExtraCarreras.size > 0 && (
                          <span className="rounded-full px-2 py-0.5 text-xs font-bold text-white" style={{ background: PRIMARY }}>
                            +{addExtraCarreras.size}
                          </span>
                        )}
                      </button>

                      {showExtraCarreras && (
                        <div className="border-t border-slate-100 bg-slate-50 px-3 pb-3 pt-2 flex flex-col gap-2">
                          <p className="text-xs text-slate-400">
                            Se usará el mismo nivel, turno y grupo. Podés asignar un código distinto por carrera.
                          </p>
                          {rows
                            .filter((r) => r.id !== pensumCarrera.id)
                            .map((c) => (
                              <div key={c.id} className="flex items-center gap-2">
                                <label className="flex flex-1 cursor-pointer select-none items-center gap-2 min-w-0">
                                  <input
                                    type="checkbox"
                                    checked={addExtraCarreras.has(c.id)}
                                    onChange={(e) =>
                                      setAddExtraCarreras((prev) => {
                                        const next = new Set(prev);
                                        e.target.checked ? next.add(c.id) : next.delete(c.id);
                                        return next;
                                      })
                                    }
                                    className="accent-orange-500 h-3.5 w-3.5 shrink-0"
                                  />
                                  <span className="truncate text-sm font-medium text-slate-700">{c.nombre}</span>
                                  <span className="shrink-0 text-xs text-slate-400">({c.codigo})</span>
                                </label>
                                {addExtraCarreras.has(c.id) && (
                                  <input
                                    type="text"
                                    className="w-28 shrink-0 rounded-lg border border-slate-200 px-2 py-1 text-xs focus:outline-none focus:ring-1 focus:ring-orange-400"
                                    placeholder="Código (opc.)"
                                    value={extraCodigos.get(c.id) ?? ""}
                                    onClick={(e) => e.stopPropagation()}
                                    onChange={(e) =>
                                      setExtraCodigos((prev) => {
                                        const next = new Map(prev);
                                        next.set(c.id, e.target.value);
                                        return next;
                                      })
                                    }
                                  />
                                )}
                              </div>
                            ))}
                          <button
                            type="button"
                            onClick={() => {
                              const otros = rows.filter((r) => r.id !== pensumCarrera.id);
                              setAddExtraCarreras(
                                addExtraCarreras.size === otros.length
                                  ? new Set()
                                  : new Set(otros.map((r) => r.id)),
                              );
                            }}
                            className="mt-1 text-left text-xs font-bold hover:underline"
                            style={{ color: PRIMARY }}>
                            {addExtraCarreras.size === rows.filter((r) => r.id !== pensumCarrera.id).length
                              ? "✕ Quitar todas"
                              : "+ Seleccionar todas las carreras"}
                          </button>
                        </div>
                      )}
                    </div>
                  )}

                  {addError ? <p className="text-xs text-red-600">{addError}</p> : null}

                  <div className="flex gap-2">
                    <button onClick={() => setAddFormOpen(false)}
                      className="flex-1 rounded-xl py-2 text-sm font-semibold text-slate-600 hover:bg-slate-100">
                      Cancelar
                    </button>
                    <button onClick={() => void handleAddOferta()} disabled={addSaving}
                      className="flex-1 rounded-xl py-2 text-sm font-semibold text-white disabled:opacity-60"
                      style={{ background: PRIMARY }}>
                      {addSaving
                        ? "Abriendo..."
                        : addExtraCarreras.size > 0
                          ? `Abrir en ${1 + addExtraCarreras.size} carreras`
                          : "Abrir materia"}
                    </button>
                  </div>
                </div>
              )}
            </div>}
          </div>
        </div>
      )}

      {/* ── MODAL NUEVO PERÍODO ──────────────────────────────────────────────── */}
      {newPeriodoOpen && pensumCarrera && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/50 px-4">
          <div className="w-full max-w-sm rounded-3xl bg-white p-6 shadow-2xl">
            <h2 className="mb-1 text-base font-bold text-slate-900">Nuevo período académico</h2>
            <p className="mb-4 text-xs text-slate-400">
              Se creará para <strong>{pensumCarrera.nombre}</strong>
              {pensumCarrera.modalidad_academica_id
                ? ` · ${modalidades.find((m) => m.id === pensumCarrera.modalidad_academica_id)?.nombre ?? ""}`
                : ""}
            </p>
            <div className="flex flex-col gap-3">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className={labelCls}>Código <span className="font-normal normal-case text-slate-400">*</span></label>
                  <input className={inputCls} placeholder="Ej: 2026-I"
                    value={newPeriodoCodigo}
                    onChange={(e) => setNewPeriodoCodigo(e.target.value)} />
                </div>
                <div>
                  <label className={labelCls}>Nombre <span className="font-normal normal-case text-slate-400">*</span></label>
                  <input className={inputCls} placeholder="Ej: Semestre I 2026"
                    value={newPeriodoNombre}
                    onChange={(e) => setNewPeriodoNombre(e.target.value)} />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className={labelCls}>Fecha inicio <span className="font-normal normal-case text-slate-400">opcional</span></label>
                  <input type="date" className={inputCls} value={newPeriodoFechaI}
                    onChange={(e) => setNewPeriodoFechaI(e.target.value)} />
                </div>
                <div>
                  <label className={labelCls}>Fecha fin <span className="font-normal normal-case text-slate-400">opcional</span></label>
                  <input type="date" className={inputCls} value={newPeriodoFechaF}
                    onChange={(e) => setNewPeriodoFechaF(e.target.value)} />
                </div>
              </div>
            </div>
            {newPeriodoError ? <p className="mt-3 text-sm text-red-600">{newPeriodoError}</p> : null}
            <div className="mt-5 flex justify-end gap-3">
              <button onClick={() => { setNewPeriodoOpen(false); setNewPeriodoError(""); }}
                className="rounded-xl px-4 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-100">
                Cancelar
              </button>
              <button onClick={() => void handleCreatePeriodo()} disabled={newPeriodoSaving}
                className="rounded-xl px-5 py-2 text-sm font-semibold text-white disabled:opacity-60"
                style={{ background: PRIMARY }}>
                {newPeriodoSaving ? "Creando..." : "Crear período"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── CONFIRM ELIMINAR MATERIA ──────────────────────────────────────────── */}
      {confirmDelOferta ? (
        <div className="fixed inset-0 z-[60] flex items-start sm:items-center justify-center overflow-y-auto bg-black/40 px-4 py-6">
          <div className="w-full max-w-sm rounded-3xl bg-white p-5 shadow-2xl sm:p-8">
            {!confirmDelOferta2 ? (
              <>
                <h2 className="mb-2 text-lg font-bold text-slate-900">Quitar materia</h2>
                <p className="mb-6 text-sm text-slate-600">
                  ¿Quitar <strong>{confirmDelOferta.asignatura_nombre}</strong> de este período?
                </p>
                <div className="flex justify-end gap-3">
                  <button onClick={() => setConfirmDelOferta(null)}
                    className="rounded-xl px-4 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-100">Cancelar</button>
                  <button onClick={() => setConfirmDelOferta2(true)}
                    className="rounded-xl px-5 py-2 text-sm font-semibold text-white"
                    style={{ background: PRIMARY }}>Sí, quitar</button>
                </div>
              </>
            ) : (
              <>
                <h2 className="mb-2 text-lg font-bold text-red-600">⚠ Confirmación final</h2>
                <p className="mb-2 text-sm text-slate-600">
                  Esta acción es <strong>irreversible</strong>. Si tiene estudiantes matriculados no se podrá eliminar.
                </p>
                <div className="mb-6 rounded-xl bg-red-50 px-4 py-3 text-sm font-bold text-red-700">
                  {confirmDelOferta.asignatura_nombre}
                </div>
                <div className="flex justify-end gap-3">
                  <button onClick={() => setConfirmDelOferta(null)}
                    className="rounded-xl px-4 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-100">Cancelar</button>
                  <button onClick={() => void handleDeleteOferta()} disabled={deletingOferta}
                    className="rounded-xl px-5 py-2 text-sm font-semibold text-white disabled:opacity-60"
                    style={{ background: "#b91c1c" }}>
                    {deletingOferta ? "Eliminando..." : "Eliminar definitivamente"}
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      ) : null}

      {/* ── MODAL CREAR/EDITAR CARRERA ────────────────────────────────────────── */}
      {modalOpen ? (
        <div className="fixed inset-0 z-50 flex items-start sm:items-center justify-center overflow-y-auto bg-black/40 px-4 py-6">
          <div className="w-full max-w-md rounded-3xl bg-white p-6 shadow-2xl sm:p-8">
            <h2 className="mb-6 text-lg font-bold text-slate-900">
              {editing ? "Editar carrera" : "Nueva carrera"}
            </h2>
            <div className="flex flex-col gap-4">
              <div>
                <label className={labelCls}>Código</label>
                <input className={inputCls} value={form.codigo}
                  onChange={(e) => setForm((f) => ({ ...f, codigo: e.target.value }))} />
              </div>
              <div>
                <label className={labelCls}>Nombre</label>
                <input className={inputCls} value={form.nombre}
                  onChange={(e) => setForm((f) => ({ ...f, nombre: e.target.value }))} />
              </div>
              <div>
                <label className={labelCls}>Nombre oficial</label>
                <input className={inputCls} value={form.nombre_oficial}
                  onChange={(e) => setForm((f) => ({ ...f, nombre_oficial: e.target.value }))} />
              </div>
              <div>
                <label className={labelCls}>Facultad</label>
                <select className={inputCls} value={form.facultad_id}
                  onChange={(e) => setForm((f) => ({ ...f, facultad_id: e.target.value }))}>
                  <option value="">— Sin facultad —</option>
                  {facultades.map((f) => <option key={f.id} value={f.id}>{f.nombre}</option>)}
                </select>
              </div>
              <div>
                <label className={labelCls}>Modalidad</label>
                <select className={inputCls} value={form.modalidad_academica_id}
                  onChange={(e) => setForm((f) => ({ ...f, modalidad_academica_id: e.target.value }))}>
                  <option value="">— Seleccionar —</option>
                  {modalidades.map((m) => <option key={m.id} value={m.id}>{m.nombre}</option>)}
                </select>
                <p className="mt-1 text-xs text-slate-400">
                  Define qué niveles y períodos están disponibles (Semestral, Anual o Modular).
                </p>
              </div>
              <div>
                <label className={labelCls}>Duración</label>
                <input className={inputCls} placeholder="Ej: 3 años, 6 semestres" value={form.duracion}
                  onChange={(e) => setForm((f) => ({ ...f, duracion: e.target.value }))} />
              </div>
            </div>
            {formError ? <p className="mt-4 text-sm text-red-600">{formError}</p> : null}
            <div className="mt-6 flex justify-end gap-3">
              <button onClick={closeModal}
                className="rounded-xl px-4 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-100">Cancelar</button>
              <button onClick={() => void handleSave()} disabled={saving}
                className="rounded-xl px-5 py-2 text-sm font-semibold text-white disabled:opacity-60"
                style={{ background: PRIMARY }}>
                {saving ? "Guardando..." : "Guardar"}
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {/* ── CONFIRM ELIMINAR CARRERA ──────────────────────────────────────────── */}
      {confirmDelete ? (
        <div className="fixed inset-0 z-50 flex items-start sm:items-center justify-center overflow-y-auto bg-black/40 px-4 py-6">
          <div className="w-full max-w-sm rounded-3xl bg-white p-5 shadow-2xl sm:p-8">
            {!confirmDelete2 ? (
              <>
                <h2 className="mb-2 text-lg font-bold text-slate-900">Eliminar carrera</h2>
                <p className="mb-6 text-sm text-slate-600">¿Querés eliminar <strong>{confirmDelete.nombre}</strong>?</p>
                <div className="flex justify-end gap-3">
                  <button onClick={() => setConfirmDelete(null)}
                    className="rounded-xl px-4 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-100">Cancelar</button>
                  <button onClick={() => setConfirmDelete2(true)}
                    className="rounded-xl px-5 py-2 text-sm font-semibold text-white"
                    style={{ background: PRIMARY }}>Sí, eliminar</button>
                </div>
              </>
            ) : (
              <>
                <h2 className="mb-2 text-lg font-bold text-red-600">⚠ Confirmación final</h2>
                <p className="mb-2 text-sm text-slate-600">Esta acción es <strong>irreversible</strong>:</p>
                <div className="mb-6 rounded-xl bg-red-50 px-4 py-3 text-sm font-bold text-red-700">
                  {confirmDelete.nombre} ({confirmDelete.codigo})
                </div>
                <div className="flex justify-end gap-3">
                  <button onClick={() => setConfirmDelete(null)}
                    className="rounded-xl px-4 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-100">Cancelar</button>
                  <button onClick={() => void handleDelete()} disabled={deleting}
                    className="rounded-xl px-5 py-2 text-sm font-semibold text-white disabled:opacity-60"
                    style={{ background: "#b91c1c" }}>
                    {deleting ? "Eliminando..." : "Eliminar definitivamente"}
                  </button>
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
