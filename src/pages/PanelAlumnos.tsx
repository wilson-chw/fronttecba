import { useEffect, useMemo, useRef, useState } from "react";
import type { ReactNode } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  BookOpen,
  CreditCard,
  Download,
  FileSpreadsheet,
  GraduationCap,
  Loader2,
  Mail,
  MapPin,
  Phone,
  RefreshCw,
  Search,
  User,
  Wallet,
  XCircle,
} from "lucide-react";

import {
  buscarEstudiantesPanel,
  exportarDeudasPanel,
  exportarNotasPanel,
  fetchExpedientePanel,
  resolveUploadUrl,
  type PanelAlumnoBusquedaItem,
  type PanelExpedienteData,
  type PanelGestionItem,
  type PanelMateriaItem,
} from "../api/client";
import { PageHeader } from "../components/PageHeader";
import { Toast } from "../components/Toast";
import { useToast } from "../hooks/useToast";

type Tab = "academico" | "financiero";

function fmtMoney(value?: number | null) {
  return `Bs ${Number(value ?? 0).toLocaleString("es-BO", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function fmtDate(value?: string | null) {
  if (!value) return "—";
  const [y, m, d] = value.slice(0, 10).split("-");
  return y && m && d ? `${d}/${m}/${y}` : value;
}

function fmtDateTime(value?: string | null) {
  if (!value) return "—";
  const dt = new Date(value);
  if (Number.isNaN(dt.getTime())) return fmtDate(value);
  return dt.toLocaleString("es-BO", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function iniciales(nombre?: string | null) {
  return (
    (nombre ?? "")
      .split(" ")
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() ?? "")
      .join("") || "?"
  );
}

function sanitizeFilename(value: string) {
  return (
    value
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^A-Za-z0-9_-]+/g, "_")
      .replace(/^_+|_+$/g, "") || "archivo"
  );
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

function estadoEstudianteClasses(codigo?: string | null, nombre?: string | null) {
  const value = `${codigo ?? ""} ${nombre ?? ""}`.toUpperCase();
  if (value.includes("INACTIV")) return "border-slate-200 bg-slate-50 text-slate-600";
  if (value.includes("ACTIV")) return "border-emerald-200 bg-emerald-50 text-emerald-700";
  if (value.includes("INSCRIT") || value.includes("PREINSCRIT")) return "border-sky-200 bg-sky-50 text-sky-700";
  if (value.includes("INTERESAD") || value.includes("PENDIENTE")) return "border-amber-200 bg-amber-50 text-amber-700";
  if (value.includes("ABANDON") || value.includes("SUSPEND") || value.includes("RETIRAD")) return "border-red-200 bg-red-50 text-red-700";
  if (value.includes("GRADUAD") || value.includes("EGRESAD") || value.includes("TITULAD")) return "border-indigo-200 bg-indigo-50 text-indigo-700";
  if (value.includes("LICENC") || value.includes("CONGELAD")) return "border-violet-200 bg-violet-50 text-violet-700";
  return "border-slate-200 bg-slate-50 text-slate-600";
}

function estadoMateriaClasses(estado?: string | null) {
  const value = (estado ?? "").toUpperCase();
  if (value === "APROBADO") return "border-emerald-200 bg-emerald-50 text-emerald-700";
  if (value === "REPROBADO") return "border-red-200 bg-red-50 text-red-700";
  if (value === "ABANDONO") return "border-amber-200 bg-amber-50 text-amber-700";
  return "border-slate-200 bg-slate-50 text-slate-500";
}

function estadoCuotaClasses(estado?: string | null) {
  const value = (estado ?? "").toUpperCase();
  if (value === "PAGADO") return "border-emerald-200 bg-emerald-50 text-emerald-700";
  if (value === "VENCIDO" || value === "HISTORICA") return "border-red-200 bg-red-50 text-red-700";
  if (value === "PARCIAL") return "border-amber-200 bg-amber-50 text-amber-700";
  return "border-slate-200 bg-slate-50 text-slate-600";
}

function Badge({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${className}`}
    >
      {children}
    </span>
  );
}

function InfoItem({
  icon,
  label,
  value,
}: {
  icon?: ReactNode;
  label: string;
  value: ReactNode;
}) {
  return (
    <div className="min-w-0">
      <p className="mb-0.5 flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-slate-400">
        {icon}
        {label}
      </p>
      <p className="break-words text-sm font-semibold text-slate-700">{value || "—"}</p>
    </div>
  );
}

function StatCard({
  label,
  value,
  detail,
  tone = "slate",
}: {
  label: string;
  value: ReactNode;
  detail?: string;
  tone?: "slate" | "emerald" | "red" | "amber" | "sky";
}) {
  const tones: Record<string, string> = {
    slate: "border-slate-200 bg-white text-slate-800",
    emerald: "border-emerald-200 bg-emerald-50/70 text-emerald-700",
    red: "border-red-200 bg-red-50/70 text-red-700",
    amber: "border-amber-200 bg-amber-50/70 text-amber-700",
    sky: "border-sky-200 bg-sky-50/70 text-sky-700",
  };
  return (
    <div className={`rounded-2xl border p-4 shadow-sm ${tones[tone]}`}>
      <p className="text-[11px] font-bold uppercase tracking-wide opacity-70">{label}</p>
      <p className="mt-1 text-2xl font-black leading-tight">{value}</p>
      {detail && <p className="mt-1 text-[11.5px] font-medium text-slate-500">{detail}</p>}
    </div>
  );
}

function EmptyState({
  icon,
  children,
  danger,
}: {
  icon: ReactNode;
  children: ReactNode;
  danger?: boolean;
}) {
  return (
    <div
      className={`rounded-2xl border px-6 py-10 text-center text-sm font-medium ${
        danger
          ? "border-red-200 bg-red-50 text-red-600"
          : "border-slate-200 bg-slate-50 text-slate-400"
      }`}
    >
      <div className="mb-2 flex justify-center">{icon}</div>
      {children}
    </div>
  );
}

export function PanelAlumnosPage() {
  const [query, setQuery] = useState("");
  const [searchResults, setSearchResults] = useState<PanelAlumnoBusquedaItem[]>([]);
  const [searching, setSearching] = useState(false);
  const [searchTouched, setSearchTouched] = useState(false);
  const [searchError, setSearchError] = useState("");
  const searchInputRef = useRef<HTMLInputElement>(null);

  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [expediente, setExpediente] = useState<PanelExpedienteData | null>(null);
  const [expLoading, setExpLoading] = useState(false);
  const [expError, setExpError] = useState("");

  const [tab, setTab] = useState<Tab>("academico");
  const [gestionKey, setGestionKey] = useState("todas");
  const [exportandoNotas, setExportandoNotas] = useState(false);
  const [exportandoDeudas, setExportandoDeudas] = useState(false);

  const { toast, showToast } = useToast();

  useEffect(() => {
    const term = query.trim();
    if (term.length < 2) {
      setSearchResults([]);
      setSearching(false);
      setSearchTouched(false);
      setSearchError("");
      return;
    }
    let active = true;
    setSearching(true);
    setSearchError("");
    const timer = setTimeout(() => {
      buscarEstudiantesPanel(term)
        .then((data) => {
          if (!active) return;
          setSearchResults(data);
          setSearchTouched(true);
        })
        .catch(() => {
          if (!active) return;
          setSearchResults([]);
          setSearchError("No se pudo realizar la búsqueda.");
          setSearchTouched(true);
        })
        .finally(() => {
          if (active) setSearching(false);
        });
    }, 350);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [query]);

  const cargarExpediente = async (id: number) => {
    setExpLoading(true);
    setExpError("");
    try {
      const data = await fetchExpedientePanel(id);
      setExpediente(data);
    } catch {
      setExpediente(null);
      setExpError("No se pudo cargar el expediente del estudiante.");
    } finally {
      setExpLoading(false);
    }
  };

  useEffect(() => {
    if (selectedId == null) {
      setExpediente(null);
      setExpError("");
      return;
    }
    void cargarExpediente(selectedId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedId]);

  const seleccionarEstudiante = (item: PanelAlumnoBusquedaItem) => {
    setSelectedId(item.id);
    setQuery("");
    setSearchResults([]);
    setSearchTouched(false);
    setSearchError("");
    setTab("academico");
    setGestionKey("todas");
  };

  const volverABuscar = () => {
    setSelectedId(null);
    setExpediente(null);
    setExpError("");
    setTimeout(() => searchInputRef.current?.focus(), 0);
  };

  const gestiones = expediente?.gestiones ?? [];
  const gestionesVisibles = useMemo(() => {
    if (gestionKey === "todas") return gestiones;
    return gestiones.filter((g) => g.key === gestionKey);
  }, [gestiones, gestionKey]);

  const gestionSeleccionada = useMemo(
    () => (gestionKey === "todas" ? null : gestiones.find((g) => g.key === gestionKey) ?? null),
    [gestiones, gestionKey]
  );

  const deudasPlan = useMemo(
    () => (expediente?.deudas ?? []).filter((d) => d.origen === "PLAN"),
    [expediente]
  );

  const exportarNotas = async (gestion?: PanelGestionItem) => {
    if (!expediente) return;
    const objetivo = gestion ?? gestionSeleccionada;
    let filtros: { periodo_id?: number | null; gestion?: string | null } = {};
    if (objetivo) {
      if (objetivo.origen === "SISTEMA" && objetivo.periodo_id != null) {
        filtros = { periodo_id: objetivo.periodo_id };
      } else if (objetivo.origen === "HISTORICO") {
        filtros = { gestion: objetivo.gestion };
      }
    }
    setExportandoNotas(true);
    try {
      const blob = await exportarNotasPanel(expediente.estudiante.id, filtros);
      const codigo = sanitizeFilename(
        String(expediente.estudiante.codigo_estudiante || expediente.estudiante.id)
      );
      const etiqueta = sanitizeFilename(objetivo?.label ?? "Todas");
      descargarBlob(blob, `Notas_${codigo}_${etiqueta}.xlsx`);
      showToast("Notas exportadas correctamente");
    } catch {
      showToast("No se pudieron exportar las notas.", "error");
    } finally {
      setExportandoNotas(false);
    }
  };

  const exportarDeudas = async () => {
    if (!expediente) return;
    setExportandoDeudas(true);
    try {
      const blob = await exportarDeudasPanel(expediente.estudiante.id);
      const codigo = sanitizeFilename(
        String(expediente.estudiante.codigo_estudiante || expediente.estudiante.id)
      );
      const fecha = new Date().toISOString().slice(0, 10);
      descargarBlob(blob, `Deudas_${codigo}_${fecha}.xlsx`);
      showToast("Reporte de deudas exportado correctamente");
    } catch {
      showToast("No se pudo exportar el reporte de deudas.", "error");
    } finally {
      setExportandoDeudas(false);
    }
  };

  return (
    <section className="pb-10">
      <PageHeader
        eyebrow="Estudiantes"
        title="Panel de Alumnos"
        description="Buscá un estudiante por nombre, CI o código para consultar su expediente: datos personales, notas por gestión, historial académico, planes de pago y deudas."
      />

      {/* Buscador */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <label className="flex items-center gap-3 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 transition focus-within:border-[#dc661f] focus-within:bg-white focus-within:ring-2 focus-within:ring-orange-100">
          <Search size={18} className="shrink-0 text-slate-400" />
          <input
            ref={searchInputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Buscar estudiante por nombre, CI, código o correo..."
            className="w-full bg-transparent text-sm font-medium text-slate-800 outline-none placeholder:text-slate-400"
          />
          {searching && <Loader2 size={17} className="shrink-0 animate-spin text-[#dc661f]" />}
          {query && (
            <button
              type="button"
              onClick={() => {
                setQuery("");
                searchInputRef.current?.focus();
              }}
              className="shrink-0 rounded-full p-0.5 text-slate-400 transition hover:bg-slate-200 hover:text-slate-600"
              aria-label="Limpiar búsqueda"
            >
              <XCircle size={17} />
            </button>
          )}
        </label>

        {query.trim().length > 0 && query.trim().length < 2 && (
          <p className="mt-3 text-xs font-medium text-slate-400">
            Escribí al menos 2 caracteres para buscar.
          </p>
        )}

        {searchError && (
          <p className="mt-3 text-xs font-semibold text-red-600">{searchError}</p>
        )}

        {query.trim().length >= 2 && !searching && searchTouched && searchResults.length === 0 && !searchError && (
          <div className="mt-3 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm font-medium text-slate-500">
            No se encontraron estudiantes para “{query.trim()}”.
          </div>
        )}

        {searchResults.length > 0 && (
          <div className="mt-4 overflow-hidden rounded-xl border border-slate-200">
            <div className="flex items-center justify-between border-b border-slate-100 bg-slate-50 px-4 py-2">
              <span className="text-[11px] font-bold uppercase tracking-wide text-slate-500">
                {searchResults.length} resultado{searchResults.length !== 1 ? "s" : ""}
              </span>
              <span className="text-[11px] font-medium text-slate-400">
                Hacé clic en un estudiante para abrir su expediente
              </span>
            </div>
            <div className="divide-y divide-slate-100">
              {searchResults.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => seleccionarEstudiante(item)}
                  className={`flex w-full flex-wrap items-center justify-between gap-3 px-4 py-3 text-left transition hover:bg-orange-50/60 ${
                    selectedId === item.id ? "bg-orange-50/80" : "bg-white"
                  }`}
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#dc661f]/10 text-xs font-black text-[#dc661f]">
                      {iniciales(item.nombre_completo)}
                    </div>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-bold text-slate-800">
                        {item.nombre_completo}
                      </p>
                      <p className="mt-0.5 text-xs text-slate-500">
                        {[
                          item.cedula_identidad ? `CI ${item.cedula_identidad}` : null,
                          item.codigo_estudiante ? `Cód. ${item.codigo_estudiante}` : null,
                          item.carrera_nombre || null,
                        ]
                          .filter(Boolean)
                          .join(" · ") || "Sin datos adicionales"}
                      </p>
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    {item.estado_estudiante && (
                      <Badge className={estadoEstudianteClasses(item.estado_codigo, item.estado_estudiante)}>
                        {item.estado_estudiante}
                      </Badge>
                    )}
                    {!item.activo && (
                      <Badge className="border-slate-200 bg-slate-100 text-slate-500">Inactivo</Badge>
                    )}
                  </div>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Estado de carga / error del expediente */}
      {selectedId != null && expLoading && (
        <div className="mt-5 flex items-center justify-center gap-2 rounded-2xl border border-slate-200 bg-white px-6 py-14 text-sm font-semibold text-slate-500 shadow-sm">
          <Loader2 size={20} className="animate-spin text-[#dc661f]" />
          Cargando expediente del estudiante...
        </div>
      )}

      {selectedId != null && !expLoading && expError && (
        <div className="mt-5">
          <EmptyState icon={<AlertTriangle size={34} className="text-red-500" />} danger>
            <p className="mb-3">{expError}</p>
            <button
              type="button"
              onClick={() => void cargarExpediente(selectedId)}
              className="rounded-xl bg-[#dc661f] px-4 py-2 text-xs font-bold text-white transition hover:bg-[#c25717]"
            >
              Reintentar
            </button>
          </EmptyState>
        </div>
      )}

      {expediente && !expLoading && (
        <ExpedienteView
          expediente={expediente}
          tab={tab}
          setTab={setTab}
          gestionKey={gestionKey}
          setGestionKey={setGestionKey}
          gestionesVisibles={gestionesVisibles}
          deudasPlan={deudasPlan}
          exportandoNotas={exportandoNotas}
          exportandoDeudas={exportandoDeudas}
          onExportarNotas={exportarNotas}
          onExportarDeudas={exportarDeudas}
          onVolver={volverABuscar}
          onRefrescar={() => void cargarExpediente(expediente.estudiante.id)}
        />
      )}

      {selectedId == null && !query && (
        <div className="mt-5">
          <EmptyState icon={<User size={34} className="text-slate-300" />}>
            Buscá un estudiante para ver su información personal, notas, planes de pago y deudas.
          </EmptyState>
        </div>
      )}

      <Toast toast={toast} />
    </section>
  );
}

function ExpedienteView({
  expediente,
  tab,
  setTab,
  gestionKey,
  setGestionKey,
  gestionesVisibles,
  deudasPlan,
  exportandoNotas,
  exportandoDeudas,
  onExportarNotas,
  onExportarDeudas,
  onVolver,
  onRefrescar,
}: {
  expediente: PanelExpedienteData;
  tab: Tab;
  setTab: (tab: Tab) => void;
  gestionKey: string;
  setGestionKey: (key: string) => void;
  gestionesVisibles: PanelGestionItem[];
  deudasPlan: PanelExpedienteData["deudas"];
  exportandoNotas: boolean;
  exportandoDeudas: boolean;
  onExportarNotas: (gestion?: PanelGestionItem) => Promise<void>;
  onExportarDeudas: () => Promise<void>;
  onVolver: () => void;
  onRefrescar: () => void;
}) {
  const { estudiante, resumen, gestiones, matriculaciones, planes_pago, pagos, deudas_historicas, beca } =
    expediente;
  const fotoUrl = resolveUploadUrl(estudiante.foto_perfil_url);

  return (
    <div className="mt-5 space-y-5">
      {/* Ficha del estudiante */}
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="flex flex-col gap-4 border-b border-slate-100 bg-gradient-to-r from-orange-50/80 via-white to-white p-5 md:flex-row md:items-start md:justify-between lg:p-6">
          <div className="flex min-w-0 flex-col gap-4 sm:flex-row sm:items-start">
            {fotoUrl ? (
              <img
                src={fotoUrl}
                alt={estudiante.nombre_completo}
                className="h-16 w-16 shrink-0 rounded-2xl border border-orange-200 object-cover shadow-sm"
              />
            ) : (
              <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-[#dc661f] text-xl font-black text-white shadow-sm">
                {iniciales(estudiante.nombre_completo)}
              </div>
            )}
            <div className="min-w-0">
              <h2 className="text-lg font-black text-slate-900 sm:text-xl">
                {estudiante.nombre_completo}
              </h2>
              <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                {estudiante.estado_estudiante && (
                  <Badge
                    className={estadoEstudianteClasses(
                      estudiante.estado_codigo,
                      estudiante.estado_estudiante
                    )}
                  >
                    {estudiante.estado_estudiante}
                  </Badge>
                )}
                <Badge
                  className={
                    estudiante.activo
                      ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                      : "border-slate-200 bg-slate-100 text-slate-500"
                  }
                >
                  {estudiante.activo ? "Activo" : "Inactivo"}
                </Badge>
                {beca && (
                  <Badge className="border-violet-200 bg-violet-50 text-violet-700">
                    <GraduationCap size={11} />
                    {beca.tipo_beca_nombre} · {beca.porcentaje_real}%
                  </Badge>
                )}
                {estudiante.carrera_nombre && (
                  <Badge className="border-sky-200 bg-sky-50 text-sky-700">
                    {estudiante.carrera_nombre}
                  </Badge>
                )}
              </div>
              <p className="mt-2 text-xs font-medium text-slate-500">
                {[
                  estudiante.codigo_estudiante ? `Código ${estudiante.codigo_estudiante}` : null,
                  estudiante.cedula_identidad ? `CI ${estudiante.cedula_identidad}` : null,
                  estudiante.fecha_inscripcion
                    ? `Inscripción ${fmtDate(estudiante.fecha_inscripcion)}`
                    : null,
                ]
                  .filter(Boolean)
                  .join(" · ") || "Sin identificadores registrados"}
              </p>
            </div>
          </div>
          <div className="flex shrink-0 flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onRefrescar}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-600 transition hover:bg-slate-50"
            >
              <RefreshCw size={13} />
              Actualizar
            </button>
            <button
              type="button"
              onClick={onVolver}
              className="inline-flex items-center gap-1.5 rounded-xl border border-orange-200 bg-orange-50 px-3 py-2 text-xs font-bold text-[#b45309] transition hover:bg-orange-100"
            >
              <ArrowLeft size={13} />
              Buscar otro estudiante
            </button>
          </div>
        </div>

        <div className="grid gap-x-6 gap-y-4 p-5 sm:grid-cols-2 lg:grid-cols-4 lg:p-6">
          <InfoItem icon={<CreditCard size={11} />} label="Código" value={estudiante.codigo_estudiante} />
          <InfoItem
            icon={<User size={11} />}
            label="CI"
            value={[
              estudiante.cedula_identidad,
              estudiante.extension_ci ? `Ext. ${estudiante.extension_ci}` : null,
            ]
              .filter(Boolean)
              .join(" ")}
          />
          <InfoItem label="Carrera" value={estudiante.carrera_nombre || "Sin carrera asignada"} />
          <InfoItem label="Facultad" value={estudiante.facultad_nombre} />
          <InfoItem label="Turno" value={estudiante.turno_nombre} />
          <InfoItem label="Fecha de nacimiento" value={fmtDate(estudiante.fecha_nacimiento)} />
          <InfoItem label="Género" value={estudiante.genero_nombre} />
          <InfoItem label="Tipo de inscripción" value={estudiante.tipo_inscripcion} />
          <InfoItem icon={<Phone size={11} />} label="Teléfono" value={estudiante.telefono} />
          <InfoItem icon={<Mail size={11} />} label="Correo" value={estudiante.correo} />
          <InfoItem icon={<Mail size={11} />} label="Correo institucional" value={estudiante.correo_institucional} />
          <InfoItem icon={<MapPin size={11} />} label="Dirección" value={estudiante.direccion} />
          <InfoItem label="Gestión de ingreso" value={fmtDate(estudiante.gestion_ingreso)} />
          <InfoItem label="Registrado por" value={estudiante.registrado_por_nombre} />
          {beca && (
            <InfoItem
              label="Beca activa"
              value={`${beca.tipo_beca_nombre} (${beca.porcentaje_real}%)${beca.periodo_nombre ? ` · ${beca.periodo_nombre}` : ""}`}
            />
          )}
          {estudiante.observacion && (
            <InfoItem label="Observación" value={estudiante.observacion} />
          )}
        </div>
      </div>

      {/* Tarjetas resumen */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Promedio general"
          value={resumen.promedio_general != null ? resumen.promedio_general.toFixed(1) : "—"}
          detail={`${resumen.total_materias} materia${resumen.total_materias !== 1 ? "s" : ""} registrada${resumen.total_materias !== 1 ? "s" : ""}`}
          tone="sky"
        />
        <StatCard
          label="Materias aprobadas"
          value={resumen.aprobadas}
          detail={`${resumen.reprobadas} reprobada${resumen.reprobadas !== 1 ? "s" : ""} · ${resumen.sin_nota} sin nota`}
          tone="emerald"
        />
        <StatCard
          label="Gestiones con historial"
          value={resumen.total_gestiones}
          detail={`${matriculaciones.length} matrícula${matriculaciones.length !== 1 ? "s" : ""} registrada${matriculaciones.length !== 1 ? "s" : ""}`}
          tone="slate"
        />
        <StatCard
          label="Deuda pendiente"
          value={fmtMoney(resumen.total_deuda)}
          detail={
            resumen.total_deuda_historica > 0.01
              ? `+ ${fmtMoney(resumen.total_deuda_historica)} en deuda histórica`
              : resumen.cuotas_vencidas > 0
                ? `${resumen.cuotas_vencidas} cuota(s) vencida(s) · ${fmtMoney(resumen.monto_vencido)}`
                : resumen.tiene_deuda
                  ? "Pendiente en cuotas no vencidas"
                  : "Sin deudas pendientes"
          }
          tone={resumen.tiene_deuda ? "red" : "emerald"}
        />
      </div>

      {resumen.tiene_deuda && (
        <div className="flex items-start gap-3 rounded-2xl border border-red-200 bg-red-50 px-4 py-3.5 text-sm text-red-800">
          <AlertTriangle size={18} className="mt-0.5 shrink-0 text-red-500" />
          <div>
            <p className="font-bold">El estudiante tiene deuda pendiente.</p>
            <p className="mt-0.5 text-xs font-medium text-red-700">
              Deuda en planes: {fmtMoney(resumen.total_deuda)}
              {resumen.cuotas_vencidas > 0 &&
                ` · ${resumen.cuotas_vencidas} cuota(s) vencida(s) por ${fmtMoney(resumen.monto_vencido)}`}
              {resumen.total_deuda_historica > 0.01 &&
                ` · Deuda histórica: ${fmtMoney(resumen.total_deuda_historica)}`}
            </p>
          </div>
        </div>
      )}

      {/* Tabs */}
      <div className="flex gap-1 border-b border-slate-200">
        <button
          type="button"
          onClick={() => setTab("academico")}
          className={`inline-flex items-center gap-2 border-b-2 px-4 py-2.5 text-sm font-bold transition ${
            tab === "academico"
              ? "border-[#dc661f] text-[#dc661f]"
              : "border-transparent text-slate-400 hover:text-slate-600"
          }`}
        >
          <BookOpen size={15} />
          Historial académico y notas
          <span
            className={`rounded-full px-2 py-0.5 text-[11px] font-black ${
              tab === "academico" ? "bg-[#dc661f] text-white" : "bg-slate-100 text-slate-500"
            }`}
          >
            {gestiones.length}
          </span>
        </button>
        <button
          type="button"
          onClick={() => setTab("financiero")}
          className={`inline-flex items-center gap-2 border-b-2 px-4 py-2.5 text-sm font-bold transition ${
            tab === "financiero"
              ? "border-[#dc661f] text-[#dc661f]"
              : "border-transparent text-slate-400 hover:text-slate-600"
          }`}
        >
          <Wallet size={15} />
          Planes de pago y deudas
          <span
            className={`rounded-full px-2 py-0.5 text-[11px] font-black ${
              tab === "financiero" ? "bg-[#dc661f] text-white" : "bg-slate-100 text-slate-500"
            }`}
          >
            {planes_pago.length}
          </span>
        </button>
      </div>

      {tab === "academico" ? (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-3 shadow-sm">
            <div className="flex flex-wrap items-center gap-2">
              <label className="text-xs font-bold uppercase tracking-wide text-slate-500">
                Gestión / Período
              </label>
              <select
                value={gestionKey}
                onChange={(e) => setGestionKey(e.target.value)}
                className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-slate-700 outline-none focus:border-[#dc661f]"
              >
                <option value="todas">Todas las gestiones ({gestiones.length})</option>
                {gestiones.map((g) => (
                  <option key={g.key} value={g.key}>
                    {g.label}
                    {g.origen === "HISTORICO" ? " (histórico)" : ""}
                    {g.periodo_actual ? " · actual" : ""}
                  </option>
                ))}
              </select>
            </div>
            <button
              type="button"
              onClick={() => void onExportarNotas()}
              disabled={exportandoNotas || gestiones.length === 0}
              className="inline-flex items-center gap-2 rounded-xl bg-[#dc661f] px-4 py-2 text-xs font-bold text-white transition hover:bg-[#c25717] disabled:cursor-not-allowed disabled:opacity-50"
            >
              {exportandoNotas ? <Loader2 size={14} className="animate-spin" /> : <FileSpreadsheet size={14} />}
              {exportandoNotas ? "Exportando..." : "Exportar notas (Excel)"}
            </button>
          </div>

          {gestiones.length === 0 && (
            <EmptyState icon={<BookOpen size={32} className="text-slate-300" />}>
              No hay notas ni historial académico registrado para este estudiante.
            </EmptyState>
          )}

          {gestionesVisibles.map((gestion) => (
            <GestionCard
              key={gestion.key}
              gestion={gestion}
              exportando={exportandoNotas}
              onExportar={() => void onExportarNotas(gestion)}
            />
          ))}

          {matriculaciones.length > 0 && (
            <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
              <div className="border-b border-slate-100 px-5 py-3.5">
                <h3 className="text-sm font-black text-slate-800">Matrículas registradas</h3>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="bg-slate-50 text-[11px] font-bold uppercase tracking-wide text-slate-500">
                      <th className="px-4 py-2.5">Período</th>
                      <th className="px-4 py-2.5">Carrera</th>
                      <th className="px-4 py-2.5">N° matrícula</th>
                      <th className="px-4 py-2.5">Tipo</th>
                      <th className="px-4 py-2.5">Fecha</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {matriculaciones.map((m) => (
                      <tr key={m.id} className="text-xs text-slate-600">
                        <td className="px-4 py-2.5 font-semibold text-slate-700">{m.periodo_nombre}</td>
                        <td className="px-4 py-2.5">{m.carrera_nombre}</td>
                        <td className="px-4 py-2.5">{m.numero_matricula || "—"}</td>
                        <td className="px-4 py-2.5">{m.tipo_inscripcion || "—"}</td>
                        <td className="px-4 py-2.5">{fmtDate(m.fecha_matricula)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-3 shadow-sm">
            <div>
              <p className="text-sm font-black text-slate-800">Situación financiera</p>
              <p className="text-xs font-medium text-slate-500">
                {planes_pago.length} plan(es) de pago · {pagos.length} pago(s) registrado(s) ·{" "}
                {deudas_historicas.length} deuda(s) histórica(s)
              </p>
            </div>
            <button
              type="button"
              onClick={() => void onExportarDeudas()}
              disabled={exportandoDeudas}
              className="inline-flex items-center gap-2 rounded-xl bg-[#dc661f] px-4 py-2 text-xs font-bold text-white transition hover:bg-[#c25717] disabled:cursor-not-allowed disabled:opacity-50"
            >
              {exportandoDeudas ? <Loader2 size={14} className="animate-spin" /> : <Download size={14} />}
              {exportandoDeudas ? "Exportando..." : "Exportar deudas (Excel)"}
            </button>
          </div>

          {planes_pago.length === 0 && pagos.length === 0 && deudas_historicas.length === 0 && (
            <EmptyState icon={<Wallet size={32} className="text-slate-300" />}>
              El estudiante no tiene planes de pago, pagos ni deudas registradas.
            </EmptyState>
          )}

          {planes_pago.map((plan) => (
            <div
              key={plan.id}
              className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm"
            >
              <div className="border-b border-slate-100 bg-slate-50/70 px-5 py-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-sm font-black text-slate-800">{plan.periodo_nombre}</h3>
                      {plan.periodo_actual && (
                        <Badge className="border-emerald-200 bg-emerald-50 text-emerald-700">Actual</Badge>
                      )}
                      <Badge
                        className={estadoCuotaClasses(
                          plan.saldo <= 0.01
                            ? "PAGADO"
                            : plan.estado_display === "Pago parcial"
                              ? "PARCIAL"
                              : plan.estado_display === "Pendiente de pago"
                                ? "VENCIDO"
                                : "PENDIENTE"
                        )}
                      >
                        {plan.estado_display}
                      </Badge>
                    </div>
                    <p className="mt-1 text-xs font-medium text-slate-500">
                      {[
                        plan.carrera_nombre,
                        plan.gestion ? `Gestión ${plan.gestion}` : null,
                        plan.fecha_generacion ? `Generado ${fmtDateTime(plan.fecha_generacion)}` : null,
                      ]
                        .filter(Boolean)
                        .join(" · ")}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-[11px] font-bold uppercase tracking-wide text-slate-400">Saldo</p>
                    <p
                      className={`text-lg font-black ${
                        plan.saldo > 0.01 ? "text-red-600" : "text-emerald-600"
                      }`}
                    >
                      {fmtMoney(plan.saldo)}
                    </p>
                  </div>
                </div>

                <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  <div>
                    <p className="text-[11px] font-bold uppercase tracking-wide text-slate-400">Total plan</p>
                    <p className="text-sm font-bold text-slate-700">{fmtMoney(plan.total_plan)}</p>
                  </div>
                  <div>
                    <p className="text-[11px] font-bold uppercase tracking-wide text-slate-400">Beca / descuento</p>
                    <p className="text-sm font-bold text-slate-700">
                      {fmtMoney(plan.total_beca + plan.total_descuento)}
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] font-bold uppercase tracking-wide text-slate-400">Pagado</p>
                    <p className="text-sm font-bold text-emerald-700">{fmtMoney(plan.total_pagado)}</p>
                  </div>
                  <div>
                    <p className="text-[11px] font-bold uppercase tracking-wide text-slate-400">Monto final</p>
                    <p className="text-sm font-bold text-slate-700">{fmtMoney(plan.monto_final)}</p>
                  </div>
                </div>

                <div className="mt-3 flex items-center gap-3">
                  <div className="h-2 flex-1 overflow-hidden rounded-full bg-slate-200">
                    <div
                      className={`h-full rounded-full transition-all ${
                        plan.porcentaje_pagado >= 100 ? "bg-emerald-500" : "bg-[#dc661f]"
                      }`}
                      style={{ width: `${Math.min(100, Math.max(0, plan.porcentaje_pagado))}%` }}
                    />
                  </div>
                  <span className="text-[11px] font-bold text-slate-500">
                    {plan.porcentaje_pagado.toFixed(1)}% pagado
                  </span>
                </div>
                {plan.observacion && (
                  <p className="mt-2 text-xs font-medium text-slate-500">Observación: {plan.observacion}</p>
                )}
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="bg-slate-50 text-[11px] font-bold uppercase tracking-wide text-slate-500">
                      <th className="px-4 py-2.5">Concepto</th>
                      <th className="px-4 py-2.5">Vencimiento</th>
                      <th className="px-4 py-2.5 text-right">Monto final</th>
                      <th className="px-4 py-2.5 text-right">Pagado</th>
                      <th className="px-4 py-2.5 text-right">Saldo</th>
                      <th className="px-4 py-2.5">Estado</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {plan.items.length === 0 && (
                      <tr>
                        <td colSpan={6} className="px-4 py-4 text-center text-xs font-medium text-slate-400">
                          Sin cuotas registradas en este plan.
                        </td>
                      </tr>
                    )}
                    {plan.items.map((cuota) => (
                      <tr key={cuota.id} className={cuota.vencida ? "bg-red-50/40" : undefined}>
                        <td className="px-4 py-2.5">
                          <p className="text-xs font-bold text-slate-700">{cuota.descripcion}</p>
                          {cuota.recibos.length > 0 && (
                            <p className="mt-0.5 text-[11px] text-slate-400">
                              Recibo(s): {cuota.recibos.map((r) => r.numero_recibo).join(", ")}
                            </p>
                          )}
                        </td>
                        <td className="px-4 py-2.5 text-xs text-slate-500">
                          {fmtDate(cuota.fecha_vencimiento)}
                          {cuota.vencida && (
                            <span className="ml-1.5 font-bold text-red-600">
                              ({cuota.dias_vencida} día{cuota.dias_vencida !== 1 ? "s" : ""})
                            </span>
                          )}
                        </td>
                        <td className="px-4 py-2.5 text-right text-xs font-semibold text-slate-700">
                          {fmtMoney(cuota.monto_final)}
                        </td>
                        <td className="px-4 py-2.5 text-right text-xs font-semibold text-emerald-700">
                          {fmtMoney(cuota.monto_pagado)}
                        </td>
                        <td
                          className={`px-4 py-2.5 text-right text-xs font-bold ${
                            cuota.saldo > 0.01 ? "text-red-600" : "text-slate-400"
                          }`}
                        >
                          {fmtMoney(cuota.saldo)}
                        </td>
                        <td className="px-4 py-2.5">
                          <Badge className={estadoCuotaClasses(cuota.estado)}>{cuota.estado}</Badge>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ))}

          {deudasPlan.length > 0 && (
            <div className="overflow-hidden rounded-2xl border border-red-200 bg-white shadow-sm">
              <div className="border-b border-red-100 bg-red-50/60 px-5 py-3.5">
                <h3 className="flex items-center gap-2 text-sm font-black text-red-800">
                  <AlertTriangle size={15} className="text-red-500" />
                  Cuotas pendientes ({deudasPlan.length})
                </h3>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="bg-slate-50 text-[11px] font-bold uppercase tracking-wide text-slate-500">
                      <th className="px-4 py-2.5">Período</th>
                      <th className="px-4 py-2.5">Concepto</th>
                      <th className="px-4 py-2.5">Vencimiento</th>
                      <th className="px-4 py-2.5 text-right">Saldo</th>
                      <th className="px-4 py-2.5">Estado</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {deudasPlan.map((deuda) => (
                      <tr key={`${deuda.plan_id}-${deuda.item_id}`}>
                        <td className="px-4 py-2.5 text-xs font-semibold text-slate-600">
                          {deuda.periodo_nombre}
                        </td>
                        <td className="px-4 py-2.5 text-xs text-slate-700">{deuda.concepto}</td>
                        <td className="px-4 py-2.5 text-xs text-slate-500">
                          {fmtDate(deuda.fecha_vencimiento)}
                          {deuda.vencida && (
                            <span className="ml-1.5 font-bold text-red-600">
                              ({deuda.dias_vencida} día{deuda.dias_vencida !== 1 ? "s" : ""})
                            </span>
                          )}
                        </td>
                        <td className="px-4 py-2.5 text-right text-xs font-bold text-red-600">
                          {fmtMoney(deuda.saldo)}
                        </td>
                        <td className="px-4 py-2.5">
                          <Badge className={estadoCuotaClasses(deuda.estado)}>{deuda.estado}</Badge>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {deudas_historicas.length > 0 && (
            <div className="overflow-hidden rounded-2xl border border-amber-200 bg-white shadow-sm">
              <div className="border-b border-amber-100 bg-amber-50/70 px-5 py-3.5">
                <h3 className="text-sm font-black text-amber-800">
                  Deudas históricas ({deudas_historicas.length})
                </h3>
                <p className="mt-0.5 text-[11px] font-medium text-amber-700">
                  Registros de deuda de gestiones anteriores vinculados por CI o estudiante.
                </p>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="bg-slate-50 text-[11px] font-bold uppercase tracking-wide text-slate-500">
                      <th className="px-4 py-2.5">Gestión</th>
                      <th className="px-4 py-2.5">Carrera</th>
                      <th className="px-4 py-2.5">Plan de pago</th>
                      <th className="px-4 py-2.5 text-right">Materias</th>
                      <th className="px-4 py-2.5 text-right">Monto total</th>
                      <th className="px-4 py-2.5 text-right">Saldo</th>
                      <th className="px-4 py-2.5">Estado académico</th>
                      <th className="px-4 py-2.5">Observación</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {deudas_historicas.map((dh) => (
                      <tr key={dh.id}>
                        <td className="px-4 py-2.5 text-xs font-bold text-slate-700">{dh.gestion}</td>
                        <td className="px-4 py-2.5 text-xs text-slate-600">{dh.carrera_nombre}</td>
                        <td className="px-4 py-2.5 text-xs text-slate-600">{dh.plan_pago}</td>
                        <td className="px-4 py-2.5 text-right text-xs text-slate-600">
                          {dh.cantidad_materias ?? "—"}
                        </td>
                        <td className="px-4 py-2.5 text-right text-xs font-semibold text-slate-700">
                          {fmtMoney(dh.monto_total)}
                        </td>
                        <td className="px-4 py-2.5 text-right text-xs font-bold text-red-600">
                          {fmtMoney(dh.saldo)}
                        </td>
                        <td className="px-4 py-2.5 text-xs text-slate-600">{dh.estado_academico}</td>
                        <td className="px-4 py-2.5 text-xs text-slate-500">{dh.observacion || "—"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
            <div className="border-b border-slate-100 px-5 py-3.5">
              <h3 className="text-sm font-black text-slate-800">
                Historial de pagos ({pagos.length})
              </h3>
            </div>
            {pagos.length === 0 ? (
              <p className="px-5 py-6 text-center text-xs font-medium text-slate-400">
                Sin pagos registrados.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="bg-slate-50 text-[11px] font-bold uppercase tracking-wide text-slate-500">
                      <th className="px-4 py-2.5">Recibo</th>
                      <th className="px-4 py-2.5">Fecha</th>
                      <th className="px-4 py-2.5">Período</th>
                      <th className="px-4 py-2.5">Concepto</th>
                      <th className="px-4 py-2.5">Método</th>
                      <th className="px-4 py-2.5 text-right">Monto</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {pagos.map((pago) => (
                      <tr key={pago.id}>
                        <td className="px-4 py-2.5 text-xs font-bold text-slate-700">
                          {pago.numero_recibo}
                        </td>
                        <td className="px-4 py-2.5 text-xs text-slate-500">
                          {fmtDate(pago.fecha_pago)}
                        </td>
                        <td className="px-4 py-2.5 text-xs text-slate-500">
                          {pago.periodo_nombre || "—"}
                        </td>
                        <td className="px-4 py-2.5 text-xs text-slate-600">
                          <span className="font-semibold">{pago.concepto}</span>
                          {pago.descripcion && pago.descripcion !== pago.concepto && (
                            <span className="text-slate-400"> · {pago.descripcion}</span>
                          )}
                        </td>
                        <td className="px-4 py-2.5 text-xs text-slate-500">{pago.metodo_pago || "—"}</td>
                        <td className="px-4 py-2.5 text-right text-xs font-bold text-emerald-700">
                          {fmtMoney(pago.monto)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function GestionCard({
  gestion,
  exportando,
  onExportar,
}: {
  gestion: PanelGestionItem;
  exportando: boolean;
  onExportar: () => void;
}) {
  return (
    <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 bg-slate-50/70 px-5 py-3.5">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-sm font-black text-slate-800">{gestion.label}</h3>
            {gestion.origen === "HISTORICO" && (
              <Badge className="border-amber-200 bg-amber-50 text-amber-700">Histórico</Badge>
            )}
            {gestion.periodo_actual && (
              <Badge className="border-emerald-200 bg-emerald-50 text-emerald-700">Actual</Badge>
            )}
            {gestion.gestion && gestion.gestion !== gestion.label && (
              <span className="text-[11px] font-semibold text-slate-400">
                Gestión {gestion.gestion}
              </span>
            )}
          </div>
          <p className="mt-1 text-xs font-medium text-slate-500">
            {gestion.resumen.total_materias} materia{gestion.resumen.total_materias !== 1 ? "s" : ""} ·{" "}
            {gestion.resumen.aprobadas} aprobada{gestion.resumen.aprobadas !== 1 ? "s" : ""} ·{" "}
            {gestion.resumen.reprobadas} reprobada{gestion.resumen.reprobadas !== 1 ? "s" : ""}
            {gestion.resumen.promedio != null
              ? ` · Promedio ${gestion.resumen.promedio}`
              : ""}
          </p>
        </div>
        <button
          type="button"
          onClick={onExportar}
          disabled={exportando || gestion.materias.length === 0}
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-[11px] font-bold text-slate-600 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
        >
          <Download size={12} />
          Exportar
        </button>
      </div>

      {gestion.materias.length === 0 ? (
        <p className="px-5 py-6 text-center text-xs font-medium text-slate-400">
          Sin materias registradas en esta gestión.
        </p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="bg-slate-50 text-[11px] font-bold uppercase tracking-wide text-slate-500">
                <th className="px-4 py-2.5">Código</th>
                <th className="px-4 py-2.5">Asignatura</th>
                <th className="px-4 py-2.5">Carrera</th>
                <th className="px-4 py-2.5">Nivel / Turno / Grupo</th>
                <th className="px-4 py-2.5">Notas</th>
                <th className="px-4 py-2.5 text-right">Nota final</th>
                <th className="px-4 py-2.5">Estado</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {gestion.materias.map((materia) => (
                <MateriaRow key={materia.key} materia={materia} />
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

function MateriaRow({ materia }: { materia: PanelMateriaItem }) {
  const meta = [materia.nivel_nombre, materia.turno_nombre, materia.grupo_codigo]
    .filter(Boolean)
    .join(" · ");

  return (
    <tr className="align-top">
      <td className="whitespace-nowrap px-4 py-2.5 text-xs font-semibold text-slate-500">
        {materia.asignatura_codigo || "—"}
      </td>
      <td className="px-4 py-2.5">
        <p className="text-xs font-bold text-slate-700">{materia.asignatura_nombre}</p>
        {materia.estado_inscripcion && materia.origen === "SISTEMA" && (
          <p className="mt-0.5 text-[11px] text-slate-400">{materia.estado_inscripcion}</p>
        )}
      </td>
      <td className="px-4 py-2.5 text-xs text-slate-500">{materia.carrera_nombre || "—"}</td>
      <td className="px-4 py-2.5 text-xs text-slate-500">{meta || "—"}</td>
      <td className="px-4 py-2.5">
        {materia.calificaciones.length > 0 ? (
          <div className="flex flex-wrap gap-1">
            {materia.calificaciones.map((cal) => (
              <span
                key={cal.id}
                className={`inline-flex rounded-md border px-1.5 py-0.5 text-[10.5px] font-bold ${
                  cal.aprobado === true
                    ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                    : cal.aprobado === false
                      ? "border-red-200 bg-red-50 text-red-700"
                      : "border-slate-200 bg-slate-50 text-slate-600"
                }`}
              >
                {cal.tipo_nota}: {cal.valor}
              </span>
            ))}
          </div>
        ) : materia.instancia != null ? (
          <span className="text-xs text-slate-500">Instancia: {materia.instancia}</span>
        ) : (
          <span className="text-xs text-slate-300">—</span>
        )}
      </td>
      <td className="px-4 py-2.5 text-right">
        <span
          className={`text-sm font-black ${
            materia.aprobado === true
              ? "text-emerald-700"
              : materia.aprobado === false
                ? "text-red-600"
                : "text-slate-400"
          }`}
        >
          {materia.nota_final != null ? materia.nota_final : "—"}
        </span>
      </td>
      <td className="px-4 py-2.5">
        <Badge className={estadoMateriaClasses(materia.estado)}>{materia.estado}</Badge>
      </td>
    </tr>
  );
}
