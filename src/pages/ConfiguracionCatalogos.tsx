/**
 * ConfiguracionCatalogos.tsx
 * Página de administración de catálogos operativos:
 *  - Bloques Horarios (periodos_clase): bloques de mañana, tarde, noche, sábado, etc.
 *  - Grupos: A, B, C, D, Paralelo 1, etc.
 *  - Turnos: sólo lectura (Mañana, Tarde, Noche, Sábado, Domingo)
 */
import { useEffect, useState } from "react";
import {
  Clock,
  Plus,
  Pencil,
  Trash2,
  Users,
  SunMedium,
  Info,
  X,
} from "lucide-react";

import { PageHeader } from "../components/PageHeader";

import {
  fetchTurnosAdmin,
  fetchPeriodosClaseAdmin,
  createPeriodoClase,
  updatePeriodoClase,
  deletePeriodoClase,
  fetchGruposAdmin,
  createGrupo,
  updateGrupo,
  deleteGrupo,
} from "../api/client";

import type { PeriodoClase, Turno, Grupo } from "../types/api";

const PRIMARY = "#dc661f";

const TAB_ITEMS = [
  { key: "bloques", label: "Bloques Horarios", icon: Clock },
  { key: "grupos",  label: "Grupos",           icon: Users },
  { key: "turnos",  label: "Turnos",            icon: SunMedium },
] as const;
type Tab = typeof TAB_ITEMS[number]["key"];

// ── Colores por turno ────────────────────────────────────────────────────────
const TURNO_COLOR: Record<string, { bg: string; text: string; border: string }> = {
  MANANA:  { bg: "#fef9c3", text: "#854d0e", border: "#fde68a" },
  MAN:     { bg: "#fef9c3", text: "#854d0e", border: "#fde68a" },
  TARDE:   { bg: "#fed7aa", text: "#9a3412", border: "#fb923c" },
  TAR:     { bg: "#fed7aa", text: "#9a3412", border: "#fb923c" },
  NOCHE:   { bg: "#ddd6fe", text: "#4c1d95", border: "#c4b5fd" },
  NOC:     { bg: "#ddd6fe", text: "#4c1d95", border: "#c4b5fd" },
  SABADO:  { bg: "#d1fae5", text: "#065f46", border: "#6ee7b7" },
  SAB:     { bg: "#d1fae5", text: "#065f46", border: "#6ee7b7" },
  DOMINGO: { bg: "#ffe4e6", text: "#9f1239", border: "#fda4af" },
  DOM:     { bg: "#ffe4e6", text: "#9f1239", border: "#fda4af" },
};

function turnoColor(codigo: string) {
  return TURNO_COLOR[codigo.toUpperCase()] ?? { bg: "#f1f5f9", text: "#475569", border: "#cbd5e1" };
}

// ── InputField helper ────────────────────────────────────────────────────────
const inputCls = "w-full rounded-xl border border-slate-200 px-4 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-orange-200";
const labelCls = "mb-1 block text-xs font-black uppercase tracking-[0.1em] text-slate-500";


// ════════════════════════════════════════════════════════════════════════════
export function ConfiguracionCatalogosPage() {
  const [tab, setTab] = useState<Tab>("bloques");

  return (
    <div className="space-y-4">
      <PageHeader
        eyebrow="Configuración"
        title="Bloques y grupos"
        description="Administrá los bloques horarios (mañana, tarde, noche, sábado…), los grupos de cursada y los turnos que se usan al planificar los períodos."
      />

      {/* Tabs */}
      <div className="flex gap-1 rounded-lg border border-app-border bg-white p-1">
        {TAB_ITEMS.map(({ key, label, icon: Icon }) => (
          <button
            key={key}
            type="button"
            onClick={() => setTab(key)}
            className={`flex flex-1 items-center justify-center gap-2 rounded-md px-3 py-2 text-[12px] font-semibold transition-colors ${
              tab === key
                ? "bg-[#dc661f] text-white"
                : "text-slate-500 hover:bg-slate-50 hover:text-slate-800"
            }`}
          >
            <Icon className="h-3.5 w-3.5" />
            {label}
          </button>
        ))}
      </div>

      {/* Contenido por tab */}
      {tab === "bloques" && <BloquesHorariosTab />}
      {tab === "grupos"  && <GruposTab />}
      {tab === "turnos"  && <TurnosTab />}
    </div>
  );
}


// ════════════════════════════════════════════════════════════════════════════
// TAB: Bloques Horarios
// ════════════════════════════════════════════════════════════════════════════
function BloquesHorariosTab() {
  const [turnos,  setTurnos]  = useState<Turno[]>([]);
  const [bloques, setBloques] = useState<PeriodoClase[]>([]);
  const [loading, setLoading] = useState(true);
  const [error,   setError]   = useState("");

  // Modal
  const [modalOpen, setModalOpen] = useState(false);
  const [editing,   setEditing]   = useState<PeriodoClase | null>(null);
  const [form, setForm] = useState({
    codigo: "", nombre: "", turno_id: "" as number | "",
    hora_inicio: "", hora_fin: "", es_modular: false,
  });
  const [saving,     setSaving]     = useState(false);
  const [formError,  setFormError]  = useState("");

  // Confirm delete
  const [confirmDel, setConfirmDel] = useState<PeriodoClase | null>(null);
  const [deleting,   setDeleting]   = useState(false);

  // Filter
  const [filterTurno, setFilterTurno] = useState<number | "">("");

  const load = async () => {
    setLoading(true); setError("");
    try {
      const [t, b] = await Promise.all([fetchTurnosAdmin(), fetchPeriodosClaseAdmin(false)]);
      setTurnos(t);
      setBloques(b);
    } catch {
      setError("Error al cargar los bloques horarios.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { void load(); }, []);

  const openCreate = () => {
    setEditing(null);
    setForm({ codigo: "", nombre: "", turno_id: "", hora_inicio: "", hora_fin: "", es_modular: false });
    setFormError("");
    setModalOpen(true);
  };

  const openEdit = (b: PeriodoClase) => {
    setEditing(b);
    setForm({
      codigo: b.codigo, nombre: b.nombre, turno_id: b.turno_id,
      hora_inicio: b.hora_inicio.slice(0, 5), hora_fin: b.hora_fin.slice(0, 5),
      es_modular: b.es_modular,
    });
    setFormError("");
    setModalOpen(true);
  };

  const handleSave = async () => {
    if (!form.codigo.trim()) { setFormError("El código es obligatorio."); return; }
    if (!form.nombre.trim()) { setFormError("El nombre es obligatorio."); return; }
    if (!form.turno_id)      { setFormError("Selecciona el turno.");      return; }
    if (!form.hora_inicio)   { setFormError("Ingresa la hora de inicio."); return; }
    if (!form.hora_fin)      { setFormError("Ingresa la hora de fin.");    return; }
    setSaving(true); setFormError("");
    try {
      if (editing) {
        await updatePeriodoClase(editing.id, {
          codigo: form.codigo.trim().toUpperCase(),
          nombre: form.nombre.trim(),
          turno_id: Number(form.turno_id),
          hora_inicio: form.hora_inicio,
          hora_fin: form.hora_fin,
          es_modular: form.es_modular,
        });
      } else {
        await createPeriodoClase({
          codigo: form.codigo.trim().toUpperCase(),
          nombre: form.nombre.trim(),
          turno_id: Number(form.turno_id),
          hora_inicio: form.hora_inicio,
          hora_fin: form.hora_fin,
          es_modular: form.es_modular,
        });
      }
      setModalOpen(false);
      void load();
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { detail?: string } } })?.response?.data?.detail;
      setFormError(msg ?? "Error al guardar.");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!confirmDel) return;
    setDeleting(true);
    try {
      await deletePeriodoClase(confirmDel.id);
      setConfirmDel(null);
      void load();
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { detail?: string } } })?.response?.data?.detail;
      alert(msg ?? "No se pudo eliminar el bloque.");
    } finally {
      setDeleting(false);
    }
  };

  const handleToggleActivo = async (b: PeriodoClase) => {
    try {
      await updatePeriodoClase(b.id, { activo: !b.activo });
      void load();
    } catch { /* silent */ }
  };

  const bloquesFiltrados = filterTurno
    ? bloques.filter((b) => b.turno_id === Number(filterTurno))
    : bloques;

  // Agrupar por turno para display
  const agrupados = turnos.map((t) => ({
    turno: t,
    items: bloquesFiltrados.filter((b) => b.turno_id === t.id),
  })).filter((g) => g.items.length > 0 || !filterTurno);

  return (
    <>
      {/* Toolbar */}
      <div className="mb-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-slate-800">Bloques Horarios</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Define los bloques de clase (ej: Tarde 1 · 14:00–15:30). Se usan en los horarios de materias.
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <select
            value={filterTurno}
            onChange={(e) => setFilterTurno(e.target.value ? Number(e.target.value) : "")}
            className="rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 focus:outline-none focus:ring-2 focus:ring-orange-200"
          >
            <option value="">Todos los turnos</option>
            {turnos.map((t) => <option key={t.id} value={t.id}>{t.nombre}</option>)}
          </select>
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex items-center gap-2 rounded-2xl px-4 py-2 text-sm font-bold text-white shadow-md hover:scale-105 transition-transform"
            style={{ background: PRIMARY }}
          >
            <Plus className="h-4 w-4" />
            Nuevo Bloque
          </button>
        </div>
      </div>

      {loading ? (
        <div className="py-16 text-center text-slate-400 text-sm">Cargando bloques...</div>
      ) : error ? (
        <div className="rounded-2xl border border-red-200 bg-red-50 p-6 text-center text-red-700 text-sm">{error}</div>
      ) : bloques.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-slate-300 bg-white p-14 text-center">
          <Clock className="mx-auto h-10 w-10 text-slate-300 mb-3" />
          <h3 className="font-bold text-slate-700 mb-1">No hay bloques horarios</h3>
          <p className="text-xs text-slate-400 mb-4">Crea bloques de mañana, tarde, noche o sábado.</p>
          <button onClick={openCreate} className="rounded-xl px-4 py-2 text-xs font-bold text-white" style={{ background: PRIMARY }}>
            + Crear Primer Bloque
          </button>
        </div>
      ) : (
        <div className="space-y-5">
          {agrupados.map(({ turno, items }) => {
            if (items.length === 0) return null;
            const col = turnoColor(turno.codigo);
            return (
              <div key={turno.id} className="rounded-3xl border border-slate-200 bg-white overflow-hidden shadow-sm">
                {/* Cabecera del turno */}
                <div
                  className="flex items-center gap-2 px-5 py-3"
                  style={{ background: col.bg, borderBottom: `1px solid ${col.border}` }}
                >
                  <SunMedium className="h-4 w-4" style={{ color: col.text }} />
                  <span className="font-black text-sm" style={{ color: col.text }}>{turno.nombre}</span>
                  <span className="ml-auto text-xs font-semibold" style={{ color: col.text }}>
                    {items.length} bloque(s)
                  </span>
                </div>

                {/* Lista de bloques */}
                <div className="divide-y divide-slate-100">
                  {items.map((b) => (
                    <div
                      key={b.id}
                      className={`flex items-center justify-between px-5 py-3.5 hover:bg-slate-50 transition-colors ${!b.activo ? "opacity-50" : ""}`}
                    >
                      <div className="flex items-center gap-3">
                        <div
                          className="rounded-lg px-2.5 py-0.5 text-xs font-mono font-bold"
                          style={{ background: col.bg, color: col.text, border: `1px solid ${col.border}` }}
                        >
                          {b.codigo}
                        </div>
                        <div>
                          <p className="text-sm font-bold text-slate-800">{b.nombre}</p>
                          <p className="text-xs text-slate-500">
                            {b.hora_inicio.slice(0,5)} – {b.hora_fin.slice(0,5)}
                            {b.es_modular && (
                              <span className="ml-2 rounded-full bg-blue-100 text-blue-700 px-2 py-0.5 text-[10px] font-bold">Modular</span>
                            )}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-1">
                        {/* Toggle activo */}
                        <button
                          onClick={() => void handleToggleActivo(b)}
                          title={b.activo ? "Desactivar" : "Activar"}
                          className={`rounded-lg px-2 py-1 text-[11px] font-bold transition-colors ${
                            b.activo
                              ? "bg-emerald-100 text-emerald-700 hover:bg-red-100 hover:text-red-700"
                              : "bg-slate-100 text-slate-500 hover:bg-emerald-100 hover:text-emerald-700"
                          }`}
                        >
                          {b.activo ? "Activo" : "Inactivo"}
                        </button>
                        <button
                          onClick={() => openEdit(b)}
                          className="rounded-lg p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors"
                          title="Editar"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button
                          onClick={() => setConfirmDel(b)}
                          className="rounded-lg p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 transition-colors"
                          title="Eliminar"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Modal Crear/Editar Bloque */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-md rounded-3xl bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-black text-slate-900">
                {editing ? "Editar Bloque Horario" : "Nuevo Bloque Horario"}
              </h3>
              <button onClick={() => setModalOpen(false)} className="text-slate-400 hover:text-slate-700">
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Info explicativa */}
            <div className="mb-4 rounded-xl bg-orange-50 border border-orange-100 p-3 flex gap-2">
              <Info className="h-4 w-4 text-orange-500 mt-0.5 shrink-0" />
              <p className="text-xs text-orange-700">
                Un <strong>bloque horario</strong> es el intervalo de clase para un turno.
                Ej: <em>Tarde 1 · 14:00–15:30</em>. Créalos aquí para que aparezcan en los horarios de materias.
              </p>
            </div>

            <div className="space-y-3.5">
              {/* Turno */}
              <div>
                <label className={labelCls}>Turno</label>
                <select
                  required
                  value={form.turno_id}
                  onChange={(e) => setForm({ ...form, turno_id: e.target.value ? Number(e.target.value) : "" })}
                  className={inputCls}
                >
                  <option value="">— Selecciona el turno —</option>
                  {turnos.map((t) => <option key={t.id} value={t.id}>{t.nombre}</option>)}
                </select>
              </div>

              {/* Código */}
              <div>
                <label className={labelCls}>Código <span className="text-slate-400 normal-case font-normal">(ej: TAR-1, TAR-2)</span></label>
                <input
                  type="text"
                  required
                  placeholder="TAR-1"
                  value={form.codigo}
                  onChange={(e) => setForm({ ...form, codigo: e.target.value })}
                  className={`${inputCls} font-mono`}
                />
              </div>

              {/* Nombre */}
              <div>
                <label className={labelCls}>Nombre descriptivo</label>
                <input
                  type="text"
                  required
                  placeholder="Período 1 Tarde"
                  value={form.nombre}
                  onChange={(e) => setForm({ ...form, nombre: e.target.value })}
                  className={inputCls}
                />
              </div>

              {/* Horas */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className={labelCls}>Hora inicio</label>
                  <input
                    type="time"
                    required
                    value={form.hora_inicio}
                    onChange={(e) => setForm({ ...form, hora_inicio: e.target.value })}
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className={labelCls}>Hora fin</label>
                  <input
                    type="time"
                    required
                    value={form.hora_fin}
                    onChange={(e) => setForm({ ...form, hora_fin: e.target.value })}
                    className={inputCls}
                  />
                </div>
              </div>

              {/* Modular */}
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.es_modular}
                  onChange={(e) => setForm({ ...form, es_modular: e.target.checked })}
                  className="h-4 w-4 rounded border-slate-300 text-orange-600"
                />
                <span className="text-xs font-bold text-slate-700">Es bloque modular</span>
              </label>

              {formError && <p className="text-xs font-semibold text-red-600">{formError}</p>}

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="rounded-xl px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  onClick={() => void handleSave()}
                  disabled={saving}
                  className="rounded-xl px-5 py-2 text-xs font-bold text-white shadow disabled:opacity-50"
                  style={{ background: PRIMARY }}
                >
                  {saving ? "Guardando..." : editing ? "Guardar Cambios" : "Crear Bloque"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modal Confirmar Eliminar */}
      {confirmDel && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-sm rounded-3xl bg-white p-6 shadow-2xl text-center">
            <Trash2 className="mx-auto h-10 w-10 text-red-500 mb-3" />
            <h3 className="text-base font-black text-slate-900 mb-1">¿Eliminar bloque?</h3>
            <p className="text-xs text-slate-500 mb-4">
              Se desactivará el bloque <strong>{confirmDel.nombre}</strong> ({confirmDel.codigo}).
              No se borrarán horarios ya asignados.
            </p>
            <div className="flex justify-center gap-2">
              <button onClick={() => setConfirmDel(null)} className="rounded-xl px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100">
                Cancelar
              </button>
              <button
                onClick={() => void handleDelete()}
                disabled={deleting}
                className="rounded-xl px-5 py-2 text-xs font-bold text-white bg-red-500 hover:bg-red-600 disabled:opacity-50"
              >
                {deleting ? "Eliminando..." : "Sí, eliminar"}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}


// ════════════════════════════════════════════════════════════════════════════
// TAB: Grupos
// ════════════════════════════════════════════════════════════════════════════
function GruposTab() {
  const [rows,    setRows]    = useState<Grupo[]>([]);
  const [loading, setLoading] = useState(true);
  const [error,   setError]   = useState("");

  const [modalOpen, setModalOpen] = useState(false);
  const [editing,   setEditing]   = useState<Grupo | null>(null);
  const [form, setForm]           = useState({ codigo: "", nombre: "", activo: true });
  const [saving,    setSaving]    = useState(false);
  const [formError, setFormError] = useState("");

  const [confirmDel, setConfirmDel] = useState<Grupo | null>(null);
  const [deleting,   setDeleting]   = useState(false);

  const load = async () => {
    setLoading(true); setError("");
    try { setRows(await fetchGruposAdmin()); }
    catch { setError("Error al cargar los grupos."); }
    finally { setLoading(false); }
  };

  useEffect(() => { void load(); }, []);

  const openCreate = () => {
    setEditing(null); setForm({ codigo: "", nombre: "", activo: true }); setFormError(""); setModalOpen(true);
  };
  const openEdit = (g: Grupo) => {
    setEditing(g); setForm({ codigo: g.codigo, nombre: g.nombre, activo: g.activo }); setFormError(""); setModalOpen(true);
  };

  const handleSave = async () => {
    if (!form.codigo.trim()) { setFormError("El código es obligatorio."); return; }
    if (!form.nombre.trim()) { setFormError("El nombre es obligatorio.");  return; }
    setSaving(true); setFormError("");
    try {
      if (editing) {
        await updateGrupo(editing.id, { codigo: form.codigo.trim(), nombre: form.nombre.trim(), activo: form.activo });
      } else {
        await createGrupo({ codigo: form.codigo.trim(), nombre: form.nombre.trim() });
      }
      setModalOpen(false); void load();
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { detail?: string } } })?.response?.data?.detail;
      setFormError(msg ?? "Error al guardar.");
    } finally { setSaving(false); }
  };

  const handleDelete = async () => {
    if (!confirmDel) return;
    setDeleting(true);
    try { await deleteGrupo(confirmDel.id); setConfirmDel(null); void load(); }
    catch (err: unknown) {
      const msg = (err as { response?: { data?: { detail?: string } } })?.response?.data?.detail;
      alert(msg ?? "No se pudo eliminar el grupo.");
    } finally { setDeleting(false); }
  };

  return (
    <>
      <div className="mb-5 flex items-center justify-between">
        <div>
          <h2 className="text-base font-bold text-slate-800">Grupos</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Grupos de cursada que se asignan a las aperturas de materias. Ej: Grupo A, Grupo B, Paralelo 1.
          </p>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center gap-2 rounded-2xl px-4 py-2 text-sm font-bold text-white shadow-md hover:scale-105 transition-transform"
          style={{ background: PRIMARY }}
        >
          <Plus className="h-4 w-4" />
          Nuevo Grupo
        </button>
      </div>

      {loading ? (
        <div className="py-16 text-center text-slate-400 text-sm">Cargando grupos...</div>
      ) : error ? (
        <div className="rounded-2xl border border-red-200 bg-red-50 p-6 text-center text-red-700 text-sm">{error}</div>
      ) : rows.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-slate-300 bg-white p-14 text-center">
          <Users className="mx-auto h-10 w-10 text-slate-300 mb-3" />
          <h3 className="font-bold text-slate-700 mb-1">No hay grupos registrados</h3>
          <p className="text-xs text-slate-400 mb-4">Crea el primer grupo para usarlo en las ofertas de materias.</p>
          <button onClick={openCreate} className="rounded-xl px-4 py-2 text-xs font-bold text-white" style={{ background: PRIMARY }}>
            + Crear Primer Grupo
          </button>
        </div>
      ) : (
        <div className="rounded-3xl border border-slate-200 bg-white overflow-hidden shadow-sm">
          <div className="divide-y divide-slate-100">
            {rows.map((g) => (
              <div key={g.id} className={`flex items-center justify-between px-5 py-3.5 hover:bg-slate-50 transition-colors ${!g.activo ? "opacity-50" : ""}`}>
                <div className="flex items-center gap-3">
                  <div className="rounded-xl bg-orange-100 text-orange-700 font-black text-sm w-9 h-9 flex items-center justify-center">
                    {g.codigo}
                  </div>
                  <div>
                    <p className="text-sm font-bold text-slate-800">{g.nombre}</p>
                    <p className="text-xs text-slate-400">Código: {g.codigo}</p>
                  </div>
                </div>
                <div className="flex items-center gap-1">
                  <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${g.activo ? "bg-emerald-100 text-emerald-700" : "bg-slate-100 text-slate-500"}`}>
                    {g.activo ? "Activo" : "Inactivo"}
                  </span>
                  <button onClick={() => openEdit(g)} className="rounded-lg p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors" title="Editar">
                    <Pencil className="h-3.5 w-3.5" />
                  </button>
                  <button onClick={() => setConfirmDel(g)} className="rounded-lg p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 transition-colors" title="Eliminar">
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Modal Grupo */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-sm rounded-3xl bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-black text-slate-900">{editing ? "Editar Grupo" : "Nuevo Grupo"}</h3>
              <button onClick={() => setModalOpen(false)} className="text-slate-400 hover:text-slate-700"><X className="h-5 w-5" /></button>
            </div>
            <div className="space-y-3">
              <div>
                <label className={labelCls}>Código <span className="text-slate-400 normal-case font-normal">(ej: A, B, P1)</span></label>
                <input type="text" placeholder="A" value={form.codigo} onChange={(e) => setForm({ ...form, codigo: e.target.value })} className={`${inputCls} font-mono`} />
              </div>
              <div>
                <label className={labelCls}>Nombre descriptivo</label>
                <input type="text" placeholder="Grupo A" value={form.nombre} onChange={(e) => setForm({ ...form, nombre: e.target.value })} className={inputCls} />
              </div>
              {editing && (
                <label className="flex items-center gap-2 cursor-pointer">
                  <input type="checkbox" checked={form.activo} onChange={(e) => setForm({ ...form, activo: e.target.checked })} className="h-4 w-4 rounded" />
                  <span className="text-xs font-bold text-slate-700">Activo</span>
                </label>
              )}
              {formError && <p className="text-xs font-semibold text-red-600">{formError}</p>}
              <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                <button onClick={() => setModalOpen(false)} className="rounded-xl px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100">Cancelar</button>
                <button onClick={() => void handleSave()} disabled={saving} className="rounded-xl px-5 py-2 text-xs font-bold text-white shadow disabled:opacity-50" style={{ background: PRIMARY }}>
                  {saving ? "Guardando..." : editing ? "Guardar" : "Crear"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Confirm delete */}
      {confirmDel && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-sm rounded-3xl bg-white p-6 shadow-2xl text-center">
            <Trash2 className="mx-auto h-10 w-10 text-red-500 mb-3" />
            <h3 className="text-base font-black text-slate-900 mb-1">¿Eliminar grupo?</h3>
            <p className="text-xs text-slate-500 mb-4">Grupo <strong>{confirmDel.nombre}</strong></p>
            <div className="flex justify-center gap-2">
              <button onClick={() => setConfirmDel(null)} className="rounded-xl px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100">Cancelar</button>
              <button onClick={() => void handleDelete()} disabled={deleting} className="rounded-xl px-5 py-2 text-xs font-bold text-white bg-red-500 hover:bg-red-600 disabled:opacity-50">
                {deleting ? "Eliminando..." : "Sí, eliminar"}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}


// ════════════════════════════════════════════════════════════════════════════
// TAB: Turnos (solo lectura)
// ════════════════════════════════════════════════════════════════════════════
function TurnosTab() {
  const [turnos,  setTurnos]  = useState<Turno[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchTurnosAdmin().then(setTurnos).finally(() => setLoading(false));
  }, []);

  return (
    <>
      <div className="mb-5">
        <h2 className="text-base font-bold text-slate-800">Turnos</h2>
        <p className="text-xs text-slate-500 mt-0.5">
          Los turnos son las franjas del día (Mañana, Tarde, Noche, Sábado, Domingo). Son de sólo lectura.
          Para agregar bloques horarios dentro de un turno, usa la pestaña <strong>Bloques Horarios</strong>.
        </p>
      </div>

      {loading ? (
        <div className="py-12 text-center text-slate-400 text-sm">Cargando turnos...</div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
          {turnos.map((t) => {
            const col = turnoColor(t.codigo);
            return (
              <div
                key={t.id}
                className="rounded-2xl border p-4 flex items-center gap-3"
                style={{ background: col.bg, borderColor: col.border }}
              >
                <SunMedium className="h-6 w-6 shrink-0" style={{ color: col.text }} />
                <div>
                  <p className="font-black text-sm" style={{ color: col.text }}>{t.nombre}</p>
                  <p className="text-xs font-mono opacity-70" style={{ color: col.text }}>{t.codigo}</p>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <div className="mt-5 rounded-2xl bg-slate-50 border border-slate-200 p-4 flex gap-2">
        <Info className="h-4 w-4 text-slate-400 mt-0.5 shrink-0" />
        <p className="text-xs text-slate-500">
          Los turnos son categorías fijas del sistema. Si necesitas agregar un nuevo turno (ej: Sabatino especial),
          contacta al administrador de base de datos.
        </p>
      </div>
    </>
  );
}
