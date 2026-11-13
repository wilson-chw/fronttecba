import { useEffect, useRef, useState, FormEvent } from "react";
import { Search, UserCheck, UserPlus, Upload, X, CheckCircle2, AlertCircle, FileText, ArrowRight, ArrowLeft, User, GraduationCap, Eye, Sparkles, Pencil, ChevronRight, School, Camera, Briefcase, CalendarCheck } from "lucide-react";
import { useNavigate } from "react-router-dom";
import {
  createEstudiante,
  crearBecaEstudiante,
  fetchCarrerasLista,
  fetchEstadosEstudiante,
  fetchGeneros,
  fetchTurnos,
  fetchEstudiantes,
  fetchIdentificadoresEstudiantePreview,
  reinscribirEstudiante,
  uploadFotoEstudiante,
  downloadFichaInscripcionPdf,
} from "../../api/client";
import { Combobox } from "../../components/Combobox";
import type { ComboboxOption } from "../../components/Combobox";
import { colorEstadoEstudiante } from "../../utils/colors";
import type { Estudiante } from "../../types/api";
import { useAuth } from "../../hooks/AuthProvider";
import { ModalDocumentosEstudiante } from "../../components/ModalDocumentosEstudiante";

const EMISIONES = ["LP", "CB", "SC", "OR", "PO", "TJ", "CH", "BE", "PT", "EXT"];
const TIPOS_COLEGIO = ["FISCAL", "PARTICULAR", "CONVENIO", "OTRO"];
const PLANES_PAGO = [
  { value: "PLAN MENSUALIDAD", label: "Plan Mensualidad" },
  { value: "PLAN ANUAL", label: "Plan Anual" },
  { value: "PLAN MODULAR", label: "Plan Modular" },
];

const LABEL: React.CSSProperties = {
  display: "block", fontSize: 11, fontWeight: 700,
  textTransform: "uppercase" as const, letterSpacing: "0.07em",
  color: "#64748b", marginBottom: 5,
};
const FIELD: React.CSSProperties = {
  width: "100%", padding: "9px 12px", fontSize: 13,
  border: "1px solid #e2e8f0", borderRadius: 10, outline: "none",
  background: "#fff", color: "#0f172a", boxSizing: "border-box",
  transition: "border-color 0.15s, box-shadow 0.15s",
};
const FIELD_DISABLED: React.CSSProperties = {
  ...FIELD,
  background: "#f1f5f9", color: "#64748b", cursor: "not-allowed",
  border: "1px solid #e2e8f0",
};

type Modo = "nuevo" | "retorno";

const initialForm = {
  // Datos del estudiante
  nombres: "", apellido_paterno: "", apellido_materno: "",
  cedula_identidad: "", emision: "LP", extension_ci: "",
  fecha_nacimiento: "",
  telefono: "", correo: "", genero_id: "",
  direccion: "",
  trabaja: "no", lugar_trabajo: "", horario_trabajo: "",
  // Carrera y Matriculación
  carrera_id: "",
  turno_id: "",
  plan_pago: "PLAN MENSUALIDAD",
  convalidacion: "no",
  observacion: "",
  // Apoderado
  apoderado_nombre: "", apoderado_relacion: "", apoderado_direccion: "",
  apoderado_ci: "", apoderado_telefono: "",
  // Contacto de emergencia / referencia
  referencia_nombre_completo: "", referencia_parentesco: "", referencia_telefono: "",
  // Bachillerato
  nombre_colegio: "", tipo_colegio: "FISCAL", ciudad_colegio: "",
  anio_bachiller: "", anio_diploma: "", es_bth: "no",
};

// ── Datos ficticios para pruebas rápidas del formulario ───────────────────────
const NOMBRES_PRUEBA = [
  "Juan", "María", "Carlos", "Ana", "Luis", "Sofía", "Diego", "Valeria",
  "José", "Camila", "Andrés", "Lucía", "Fernando", "Daniela", "Ricardo",
  "Paola", "Miguel", "Gabriela", "Javier", "Andrea",
];
const APELLIDOS_PRUEBA = [
  "Mamani", "Quispe", "Choque", "Flores", "Vargas", "Rojas", "López",
  "Gutiérrez", "Torrez", "Cruz", "Condori", "Huanca", "Aguilar", "Mendoza",
  "Ortiz", "Ramos", "Callisaya", "Ticona",
];
const CIUDADES_PRUEBA = ["La Paz", "El Alto", "Santa Cruz", "Cochabamba", "Oruro", "Sucre", "Tarija"];
const COLEGIOS_PRUEBA = [
  "Colegio Nacional San Calixto", "Unidad Educativa Bolivia", "Colegio La Salle",
  "Unidad Educativa 6 de Agosto", "Colegio Don Bosco", "Unidad Educativa Franz Tamayo",
];
const TRABAJOS_PRUEBA = [
  "Comercial Andina", "Restaurante El Buen Sabor", "Textiles Bolivia",
  "Supermercado Central", "Farmacia San Martín", "Taller Mecánico El Amigo",
];
const HORARIOS_PRUEBA = ["08:00 - 16:00", "09:00 - 18:00", "14:00 - 22:00", "Turno mañana"];
const RELACIONES_APODERADO = ["Padre", "Madre", "Tutor", "Tía", "Hermano mayor"];
const PARENTESCOS_REFERENCIA = ["Hermano/a", "Tío/a", "Primo/a", "Amigo/a", "Vecino/a"];
const DIRECCIONES_PRUEBA = [
  "Zona Villa Fátima, Calle 3 Nº 245", "Zona Sopocachi, Av. 6 de Agosto Nº 120",
  "El Alto, Ciudad Satélite, Calle 12 Nº 88", "Zona Miraflores, Calle 21 Nº 310",
  "Zona San Pedro, Calle 8 Nº 45",
];

function randomItem<T>(items: T[]): T {
  return items[Math.floor(Math.random() * items.length)];
}

function randomDigits(length: number): string {
  let result = "";
  for (let i = 0; i < length; i++) result += Math.floor(Math.random() * 10);
  return result;
}

function slugEmail(text: string): string {
  return text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");
}

function buscarEstadoPreinscritoId(estados: { id: number; nombre: string }[]): number | null {
  return estados.find((estado) => slugEmail(estado.nombre).includes("preinscri"))?.id ?? null;
}

function generarDatosAleatorios() {
  const nombres = randomItem(NOMBRES_PRUEBA);
  const apellidoPaterno = randomItem(APELLIDOS_PRUEBA);
  const apellidoMaterno = randomItem(APELLIDOS_PRUEBA);
  const anioNacimiento = 1999 + Math.floor(Math.random() * 8);
  const mesNacimiento = 1 + Math.floor(Math.random() * 12);
  const diaNacimiento = 1 + Math.floor(Math.random() * 28);
  const fechaNacimiento = `${anioNacimiento}-${String(mesNacimiento).padStart(2, "0")}-${String(diaNacimiento).padStart(2, "0")}`;
  const anioActual = new Date().getFullYear();
  const anioBachiller = Math.min(anioActual, anioNacimiento + 18);
  const anioDiploma = Math.min(anioActual, anioBachiller + 1);

  return {
    nombres,
    apellido_paterno: apellidoPaterno,
    apellido_materno: apellidoMaterno,
    cedula_identidad: String(Math.floor(10000000 + Math.random() * 90000000)),
    emision: randomItem(EMISIONES),
    extension_ci: randomItem(["", "1A", "2B", "3C", "4D"]),
    fecha_nacimiento: fechaNacimiento,
    telefono: `${randomItem(["6", "7"])}${randomDigits(7)}`,
    correo: `${slugEmail(nombres)}.${slugEmail(apellidoPaterno)}${randomDigits(3)}@ejemplo.com`,
    direccion: randomItem(DIRECCIONES_PRUEBA),
    trabaja: "si",
    lugar_trabajo: randomItem(TRABAJOS_PRUEBA),
    horario_trabajo: randomItem(HORARIOS_PRUEBA),
    plan_pago: randomItem(["PLAN MENSUALIDAD", "PLAN ANUAL", "PLAN MODULAR"]),
    convalidacion: "no",
    observacion: "Inscripción regular registrada en módulo de Marketing.",
    apoderado_nombre: `${randomItem(NOMBRES_PRUEBA)} ${apellidoPaterno} ${apellidoMaterno}`,
    apoderado_relacion: randomItem(RELACIONES_APODERADO),
    apoderado_direccion: randomItem(DIRECCIONES_PRUEBA),
    apoderado_ci: String(Math.floor(10000000 + Math.random() * 90000000)),
    apoderado_telefono: `${randomItem(["6", "7"])}${randomDigits(7)}`,
    referencia_nombre_completo: `${randomItem(NOMBRES_PRUEBA)} ${randomItem(APELLIDOS_PRUEBA)}`,
    referencia_parentesco: randomItem(PARENTESCOS_REFERENCIA),
    referencia_telefono: `${randomItem(["6", "7"])}${randomDigits(7)}`,
    nombre_colegio: randomItem(COLEGIOS_PRUEBA),
    tipo_colegio: randomItem(TIPOS_COLEGIO),
    ciudad_colegio: randomItem(CIUDADES_PRUEBA),
    anio_bachiller: String(anioBachiller),
    anio_diploma: String(anioDiploma),
    es_bth: "no",
  };
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <label style={LABEL}>{label}</label>
      {children}
    </div>
  );
}

interface FotoInput { file: File | null; preview: string | null; }
const emptyFoto = (): FotoInput => ({ file: null, preview: null });

function FotoUploader({ label, foto, onChange, accept = "image/*" }: { label: string; foto: FotoInput; onChange: (f: FotoInput) => void; accept?: string }) {
  const inputRef = useRef<HTMLInputElement>(null);
  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0] ?? null;
    if (!file) return;
    onChange({ file, preview: URL.createObjectURL(file) });
  };
  const handleRemove = () => {
    if (foto.preview) URL.revokeObjectURL(foto.preview);
    onChange(emptyFoto());
    if (inputRef.current) inputRef.current.value = "";
  };
  return (
    <div>
      <label style={LABEL}>{label}</label>
      {foto.preview ? (
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          {foto.file?.type === "application/pdf" || foto.file?.name.toLowerCase().endsWith(".pdf") ? (
            <div style={{ width: 56, height: 56, borderRadius: 10, border: "1.5px solid #e2e8f0", background: "#f8fafc", display: "flex", alignItems: "center", justifyContent: "center", color: "#dc661f" }}>
              <FileText size={24} />
            </div>
          ) : (
            <img src={foto.preview} alt={label} style={{ width: 56, height: 56, objectFit: "cover", borderRadius: 10, border: "1.5px solid #e2e8f0" }} />
          )}
          <div>
            <p style={{ margin: 0, fontSize: 12, fontWeight: 600, color: "#166534" }}>{foto.file?.name}</p>
            <button type="button" onClick={handleRemove}
              style={{ marginTop: 4, display: "flex", alignItems: "center", gap: 4, fontSize: 11, color: "#dc2626", background: "none", border: "none", cursor: "pointer", padding: 0, fontWeight: 600 }}>
              <X size={12} /> Quitar
            </button>
          </div>
        </div>
      ) : (
        <button type="button" onClick={() => inputRef.current?.click()}
          style={{ display: "flex", alignItems: "center", gap: 8, padding: "10px 14px", background: "#f8fafc", border: "1.5px dashed #cbd5e1", borderRadius: 10, fontSize: 12, fontWeight: 600, color: "#64748b", cursor: "pointer", width: "100%", transition: "border-color 0.15s" }}
          onMouseEnter={e => (e.currentTarget.style.borderColor = "#dc661f")}
          onMouseLeave={e => (e.currentTarget.style.borderColor = "#cbd5e1")}>
          <Upload size={14} strokeWidth={2} /> Seleccionar archivo...
        </button>
      )}
      <input ref={inputRef} type="file" accept={accept} style={{ display: "none" }} onChange={handleChange} />
    </div>
  );
}

// ── STEPPER VISUAL ────────────────────────────────────────────────────────────
const STEPS = [
  { num: 1, label: "Datos Personales", desc: "Estudiante y Apoderado", icon: User },
  { num: 2, label: "Bachillerato", desc: "Colegio y Documentos", icon: School },
  { num: 3, label: "Matriculación y Carrera", desc: "Turno, plan de pago y carrera", icon: GraduationCap },
];

function Stepper({ step, onStep }: { step: number; onStep: (n: number) => void }) {
  return (
    <div className="flex items-center justify-center gap-0 mb-6">
      {STEPS.map((s, idx) => {
        const done = step > s.num;
        const active = step === s.num;
        const Icon = s.icon;
        return (
          <div key={s.num} className="flex items-center">
            <button
              type="button"
              onClick={() => onStep(s.num)}
              className={[
                "flex items-center gap-2.5 rounded-xl px-4 py-2.5 transition-all",
                active
                  ? "bg-orange-600 text-white shadow-lg shadow-orange-600/25"
                  : done
                  ? "bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                  : "bg-slate-50 text-slate-400 hover:bg-slate-100 hover:text-slate-600",
              ].join(" ")}
            >
              <div className={[
                "flex h-8 w-8 items-center justify-center rounded-lg text-sm font-black",
                active ? "bg-white/20" : done ? "bg-emerald-100" : "bg-slate-100",
              ].join(" ")}>
                {done ? (
                  <CheckCircle2 size={16} className="text-emerald-600" />
                ) : (
                  <Icon size={16} />
                )}
              </div>
              <div className="hidden sm:block text-left">
                <p className={`text-[10px] font-bold uppercase tracking-wider ${active ? "text-orange-100" : done ? "text-emerald-500" : "text-slate-400"}`}>
                  Paso {s.num}
                </p>
                <p className="text-xs font-bold">{s.label}</p>
              </div>
            </button>
            {idx < STEPS.length - 1 && (
              <div className={`mx-1 h-0.5 w-8 rounded ${step > s.num ? "bg-emerald-300" : "bg-slate-200"}`} />
            )}
          </div>
        );
      })}
    </div>
  );
}

// ══════════════════════════════════════════════════════════════════════════════
// COMPONENTE PRINCIPAL
// ══════════════════════════════════════════════════════════════════════════════

export function InscripcionMKTPage() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [modo, setModo] = useState<Modo>("nuevo");
  const [step, setStep] = useState(1);

  // Catálogos
  const [carrerasOpts, setCarrerasOpts] = useState<ComboboxOption[]>([]);
  const [generosOpts, setGenerosOpts]   = useState<ComboboxOption[]>([]);
  const [turnosOpts, setTurnosOpts]     = useState<ComboboxOption[]>([]);
  const [estadoPreinscritoId, setEstadoPreinscritoId] = useState<number | null>(null);

  // Búsqueda retorno
  const [ciSearch, setCiSearch]                           = useState("");
  const [buscando, setBuscando]                           = useState(false);
  const [estudianteEncontrado, setEstudianteEncontrado]   = useState<Estudiante | null>(null);
  const [noEncontrado, setNoEncontrado]                   = useState(false);

  // Form & Result
  const [form, setForm]                         = useState(initialForm);
  const [loading, setLoading]                   = useState(false);
  const [estudianteInscrito, setEstudianteInscrito] = useState<Estudiante | null>(null);
  const [showSuccessModal, setShowSuccessModal] = useState(false);
  const [estudianteDoc, setEstudianteDoc]       = useState<Estudiante | null>(null);
  const [error, setError]                       = useState<string | null>(null);
  const [descargandoPdf, setDescargandoPdf]     = useState(false);
  const [identificadores, setIdentificadores]   = useState<{ codigo_estudiante: string; correo_institucional: string } | null>(null);
  const [cargandoIdentificadores, setCargandoIdentificadores] = useState(false);

  // Fotos
  const [fotoCI, setFotoCI]             = useState<FotoInput>(emptyFoto());
  const [fotoDiploma, setFotoDiploma]   = useState<FotoInput>(emptyFoto());
  const [fotoPerfil, setFotoPerfil]     = useState<FotoInput>(emptyFoto());
  const [uploadStatus, setUploadStatus] = useState<string | null>(null);

  // Condición de beca (registro de Marketing)
  const [condicionBeca, setCondicionBeca] = useState<"REGULAR" | "BECADO" | "BECADO_INSTITUCIONAL">("REGULAR");
  const [becaDocumento, setBecaDocumento] = useState<FotoInput>(emptyFoto());
  const [becaObservacion, setBecaObservacion] = useState("");

  useEffect(() => {
    Promise.all([
      fetchCarrerasLista(),
      fetchGeneros(),
      fetchEstadosEstudiante(),
      fetchTurnos().catch(() => []),
    ]).then(([c, g, estados, t]) => {
      setCarrerasOpts(c.map(x => ({ value: x.id, label: x.nombre })));
      setGenerosOpts(g.map(x => ({ value: x.id, label: x.nombre })));
      // Turnos filtrados a los principales o todos los activos
      setTurnosOpts(t.map(x => ({ value: x.id, label: x.nombre })));
      const preinscrito = buscarEstadoPreinscritoId(estados);
      setEstadoPreinscritoId(preinscrito ?? null);
    }).catch(() => setError("No se pudieron cargar los catálogos. Verificá que el servidor esté activo."));
  }, []);

  useEffect(() => {
    if (modo !== "nuevo") {
      setIdentificadores(null);
      setCargandoIdentificadores(false);
      return;
    }
    const tieneNombre = Boolean(
      form.nombres.trim() || form.apellido_paterno.trim() || form.apellido_materno.trim(),
    );
    if (!tieneNombre) {
      setIdentificadores(null);
      setCargandoIdentificadores(false);
      return;
    }

    let activo = true;
    const timer = window.setTimeout(() => {
      setCargandoIdentificadores(true);
      fetchIdentificadoresEstudiantePreview({
        carrera_id: form.carrera_id ? Number(form.carrera_id) : null,
        nombres: form.nombres,
        apellido_paterno: form.apellido_paterno,
        apellido_materno: form.apellido_materno,
      })
        .then((res) => {
          if (activo) setIdentificadores(res);
        })
        .catch(() => {
          if (activo) setIdentificadores(null);
        })
        .finally(() => {
          if (activo) setCargandoIdentificadores(false);
        });
    }, 350);

    return () => {
      activo = false;
      window.clearTimeout(timer);
    };
  }, [modo, form.nombres, form.apellido_paterno, form.apellido_materno, form.carrera_id]);

  const set = (field: keyof typeof initialForm) =>
    (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
      setForm(f => ({ ...f, [field]: e.target.value }));
      setError(null);
    };

  const setCombo = (field: keyof typeof initialForm) => (val: string | number | null) => {
    setForm(f => ({ ...f, [field]: val === null ? "" : String(val) }));
    setError(null);
  };

  const generarDatosPrueba = () => {
    const aleatorios = generarDatosAleatorios();
    const genero = generosOpts.length > 0 ? String(randomItem(generosOpts).value) : "";
    const carrera = carrerasOpts.length > 0 ? String(randomItem(carrerasOpts).value) : "";
    const turno = turnosOpts.length > 0 ? String(randomItem(turnosOpts).value) : "";
    setForm({
      ...initialForm,
      ...aleatorios,
      genero_id: genero,
      carrera_id: carrera,
      turno_id: turno,
    });
    setError(null);
    setUploadStatus(null);
  };

  const onEnter = (e: React.KeyboardEvent<HTMLInputElement | HTMLSelectElement>) => {
    if (e.key !== "Enter") return;
    e.preventDefault();
    const frm = e.currentTarget.closest("form");
    if (!frm) return;
    const inputs = Array.from(frm.querySelectorAll<HTMLElement>(
      'input:not([disabled]):not([type="hidden"]):not([readonly]):not([type="radio"]):not([type="file"]), select:not([disabled]), textarea:not([disabled])'
    ));
    const idx = inputs.indexOf(e.currentTarget);
    if (idx >= 0 && idx < inputs.length - 1) inputs[idx + 1].focus();
  };

  const resetFotos = () => {
    if (fotoCI.preview) URL.revokeObjectURL(fotoCI.preview);
    if (fotoDiploma.preview) URL.revokeObjectURL(fotoDiploma.preview);
    if (fotoPerfil.preview) URL.revokeObjectURL(fotoPerfil.preview);
    if (becaDocumento.preview) URL.revokeObjectURL(becaDocumento.preview);
    setFotoCI(emptyFoto()); setFotoDiploma(emptyFoto()); setFotoPerfil(emptyFoto());
    setBecaDocumento(emptyFoto());
  };

  const uploadFotos = async (estudianteId: number): Promise<string | null> => {
    const uploads: { file: File; tipo: "ci" | "diploma" | "perfil" | "beca" }[] = [];
    if (fotoCI.file) uploads.push({ file: fotoCI.file, tipo: "ci" });
    if (fotoDiploma.file) uploads.push({ file: fotoDiploma.file, tipo: "diploma" });
    if (fotoPerfil.file) uploads.push({ file: fotoPerfil.file, tipo: "perfil" });
    if (becaDocumento.file) uploads.push({ file: becaDocumento.file, tipo: "beca" });
    if (uploads.length === 0) return null;
    setUploadStatus(`Subiendo ${uploads.length} archivo(s)...`);
    let ok = 0;
    let becaUrl: string | null = null;
    for (const { file, tipo } of uploads) {
      try {
        const res = await uploadFotoEstudiante(estudianteId, tipo, file);
        if (tipo === "beca") becaUrl = res.url;
        ok++;
      } catch { /* non-critical */ }
    }
    setUploadStatus(ok === uploads.length
      ? `${ok} archivo(s) guardado(s) correctamente.`
      : `${ok}/${uploads.length} archivos subidos.`);
    return becaUrl;
  };

  const handleDescargarPdf = async (est: Estudiante) => {
    setDescargandoPdf(true);
    try {
      await downloadFichaInscripcionPdf(est.id, est.cedula_identidad);
    } catch {
      setError("No se pudo generar el PDF de registro.");
    } finally {
      setDescargandoPdf(false);
    }
  };

  const editarEstudianteInscrito = () => {
    if (!estudianteInscrito) return;
    const est = estudianteInscrito;
    setModo("retorno");
    setEstudianteEncontrado(est);
    setCiSearch(est.cedula_identidad ?? "");
    setForm({ ...initialForm, ...formDesdeEstudiante(est) });
    setEstudianteInscrito(null);
    setShowSuccessModal(false);
    setError(null);
    setStep(1);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  // ── Búsqueda por CI ──────────────────────────────────────────────────────────

  const formDesdeEstudiante = (match: Estudiante): Partial<typeof initialForm> => {
    const ciParts = (match.cedula_identidad ?? "").split("-");
    const obsLower = (match.observacion ?? "").toLowerCase();
    let planPagoDetectado = "PLAN MENSUALIDAD";
    if (obsLower.includes("plan anual")) planPagoDetectado = "PLAN ANUAL";
    else if (obsLower.includes("modular")) planPagoDetectado = "PLAN MODULAR";

    let convalidacionDetectada = "no";
    if (obsLower.includes("convalidación: sí") || obsLower.includes("convalidacion: si") || obsLower.includes("convalidacion")) {
      convalidacionDetectada = "si";
    }

    return {
      nombres:           match.nombres,
      apellido_paterno:  match.apellido_paterno ?? "",
      apellido_materno:  match.apellido_materno ?? "",
      cedula_identidad:  ciParts[0] ?? "",
      emision:           match.emision_ci ?? ciParts[1] ?? "LP",
      extension_ci:      match.extension_ci ?? "",
      fecha_nacimiento:  match.fecha_nacimiento ?? "",
      telefono:          match.telefono ?? "",
      correo:            match.correo ?? "",
      genero_id:         match.genero_id ? String(match.genero_id) : "",
      direccion:         match.direccion ?? "",
      carrera_id:        match.carrera_id ? String(match.carrera_id) : "",
      turno_id:          match.turno_id ? String(match.turno_id) : "",
      plan_pago:         planPagoDetectado,
      convalidacion:     convalidacionDetectada,
      trabaja:           match.trabaja ? "si" : "no",
      lugar_trabajo:     match.lugar_trabajo ?? "",
      horario_trabajo:   match.horario_trabajo ?? "",
      apoderado_nombre:  match.apoderado_nombre ?? "",
      apoderado_relacion: match.apoderado_relacion ?? "",
      apoderado_direccion: match.apoderado_direccion ?? "",
      apoderado_ci:      match.apoderado_ci ?? "",
      apoderado_telefono: match.apoderado_telefono ?? "",
      referencia_nombre_completo: match.referencia_nombre_completo ?? "",
      referencia_parentesco: match.referencia_parentesco ?? "",
      referencia_telefono: match.referencia_telefono ?? "",
      nombre_colegio:    match.nombre_colegio ?? "",
      tipo_colegio:      match.tipo_colegio ?? "FISCAL",
      ciudad_colegio:    match.ciudad_colegio ?? "",
      anio_bachiller:    match.anio_bachiller ? String(match.anio_bachiller) : "",
      anio_diploma:      match.anio_diploma ? String(match.anio_diploma) : "",
      es_bth:            match.es_bth ? "si" : "no",
      observacion:       match.observacion ?? "",
    };
  };

  const buscarPorCI = async () => {
    if (!ciSearch.trim()) return;
    setBuscando(true); setNoEncontrado(false); setEstudianteEncontrado(null); setError(null);
    try {
      const res = await fetchEstudiantes({ page: 1, pageSize: 10, search: ciSearch.trim() });
      const match = res.items.find(e =>
        e.cedula_identidad?.toLowerCase().startsWith(ciSearch.trim().toLowerCase())
      );
      if (match) {
        setEstudianteEncontrado(match);
        setForm(f => ({ ...f, ...formDesdeEstudiante(match) }));
      } else {
        setNoEncontrado(true);
      }
    } catch {
      setError("Error al buscar estudiante. Verificá la conexión.");
    } finally {
      setBuscando(false);
    }
  };

  // ── Submit ───────────────────────────────────────────────────────────────────

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!form.nombres.trim()) { setError("El nombre del estudiante es obligatorio."); setStep(1); return; }

    setLoading(true); setError(null); setUploadStatus(null); setEstudianteInscrito(null);

    try {
      let estudianteId: number;
      let estGuardado: Estudiante;

      // Construir metadatos de matriculación en la observación institucional
      const metaMatriculacion = [
        `Plan de Pago: ${form.plan_pago}`,
        `Convalidación: ${form.convalidacion === "si" ? "SÍ" : "NO"}`,
      ];
      const observacionFinal = [
        form.observacion.trim(),
        metaMatriculacion.join(" | "),
      ].filter(Boolean).join("\n");

      const datosFormulario = {
        nombres:            form.nombres.trim(),
        apellido_paterno:   form.apellido_paterno.trim() || null,
        apellido_materno:   form.apellido_materno.trim() || null,
        cedula_identidad:   form.cedula_identidad.trim() || null,
        emision_ci:         form.emision || null,
        extension_ci:       form.extension_ci.trim() || null,
        genero_id:          form.genero_id ? Number(form.genero_id) : null,
        telefono:           form.telefono.trim() || null,
        correo:             form.correo.trim() || null,
        carrera_id:         form.carrera_id ? Number(form.carrera_id) : null,
        turno_id:           form.turno_id ? Number(form.turno_id) : null,
        trabaja:            form.trabaja === "si",
        lugar_trabajo:      form.trabaja === "si" ? (form.lugar_trabajo.trim() || null) : null,
        horario_trabajo:    form.trabaja === "si" ? (form.horario_trabajo.trim() || null) : null,
        observacion:        observacionFinal || null,
        fecha_nacimiento:   form.fecha_nacimiento || null,
        direccion:          form.direccion.trim() || null,
        nombre_colegio:     form.nombre_colegio.trim() || null,
        tipo_colegio:       form.tipo_colegio || null,
        ciudad_colegio:     form.ciudad_colegio.trim() || null,
        anio_bachiller:     form.anio_bachiller ? Number(form.anio_bachiller) : null,
        anio_diploma:       form.anio_diploma ? Number(form.anio_diploma) : null,
        es_bth:             form.es_bth === "si",
        apoderado_nombre:   form.apoderado_nombre.trim() || null,
        apoderado_relacion: form.apoderado_relacion.trim() || null,
        apoderado_direccion: form.apoderado_direccion.trim() || null,
        apoderado_ci:       form.apoderado_ci.trim() || null,
        apoderado_telefono: form.apoderado_telefono.trim() || null,
        referencia_nombre_completo: form.referencia_nombre_completo.trim() || null,
        referencia_parentesco:      form.referencia_parentesco.trim() || null,
        referencia_telefono:        form.referencia_telefono.trim() || null,
      };

      if (modo === "retorno" && estudianteEncontrado) {
        const updated = await reinscribirEstudiante(estudianteEncontrado.id, {
          ...datosFormulario,
          activo: true,
        });
        estudianteId = updated.id;
        estGuardado = updated;
      } else {
        let estadoId = estadoPreinscritoId;
        if (!estadoId) {
          const estadosActuales = await fetchEstadosEstudiante();
          estadoId = buscarEstadoPreinscritoId(estadosActuales);
          if (!estadoId) {
            setError("No se encontró el estado Preinscripto. Revisá los estados de estudiante.");
            return;
          }
          setEstadoPreinscritoId(estadoId);
        }
        const nuevo = await createEstudiante({
          ...datosFormulario,
          estado_estudiante_id: estadoId,
          fecha_inscripcion:  new Date().toISOString().slice(0, 10),
          gestion_ingreso:    new Date().toISOString().slice(0, 10),
          activo:             true,
        });
        estudianteId = nuevo.id;
        estGuardado = nuevo;
      }

      setEstudianteInscrito(estGuardado);
      setShowSuccessModal(true);
      const becaUrl = await uploadFotos(estudianteId);

      if (modo === "nuevo" && condicionBeca !== "REGULAR") {
        try {
          await crearBecaEstudiante(estudianteId, {
            condicion: condicionBeca,
            carrera_id: form.carrera_id ? Number(form.carrera_id) : null,
            documento_url: becaUrl,
            documento_pendiente: !becaUrl,
            observacion: becaObservacion.trim() || null,
          });
        } catch (becaErr: unknown) {
          const detalle = (becaErr as { response?: { data?: { detail?: string } } })?.response?.data?.detail;
          setError(detalle ?? "El estudiante se registró, pero no se pudo guardar la beca. Editá el registro para completarla.");
        }
      }

      resetFotos();
      setBecaObservacion("");
      setCondicionBeca("REGULAR");

      // Reset form
      setForm(initialForm);
      setEstudianteEncontrado(null);
      setStep(1);
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { detail?: string } } })?.response?.data?.detail;
      setError(msg ?? "Error al registrar al estudiante. Verificá los datos ingresados.");
    } finally {
      setLoading(false);
    }
  };

  // Marketing puede corregir nombres, CI y demás datos de estudiantes ya registrados.
  const readOnly = false;

  // ── Render ───────────────────────────────────────────────────────────────────

  return (
    <div style={{ padding: "28px 32px", maxWidth: 1100 }}>
      {/* Header */}
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-black text-slate-900 tracking-tight">Registro de Estudiantes</h1>
          <p className="mt-1 text-sm text-slate-500">Formulario oficial de inscripción en 3 pasos — datos, bachillerato y matriculación.</p>
        </div>
        <div className="flex items-center gap-3 flex-wrap">
          {modo === "nuevo" && (
            <button
              type="button"
              onClick={generarDatosPrueba}
              title="Completa el formulario con datos ficticios"
              className="inline-flex items-center gap-2 rounded-xl border-2 border-dashed border-orange-300 bg-orange-50 px-3.5 py-2 text-xs font-bold text-orange-700 hover:bg-orange-100 transition-colors"
            >
              <Sparkles size={14} /> Generar datos de prueba
            </button>
          )}
          <div className="flex items-center gap-2.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 shadow-sm">
            <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-amber-100">
              <User size={14} className="text-amber-600" />
            </div>
            <div>
              <p className="text-[9px] font-bold uppercase tracking-wider text-slate-400">Registrando como</p>
              <p className="text-xs font-bold text-slate-800">{user?.nombre_completo || user?.usuario_login || "Marketing"}</p>
            </div>
          </div>
        </div>
      </div>

      {/* Toggle modo */}
      <div className="mb-5 flex w-fit overflow-hidden rounded-xl border border-slate-200 shadow-sm">
        {([
          { key: "nuevo",   icon: <UserPlus size={14} strokeWidth={2.5} />,  label: "Nuevo estudiante" },
          { key: "retorno", icon: <UserCheck size={14} strokeWidth={2.5} />, label: "Estudiante existente / Retorno" },
        ] as { key: Modo; icon: React.ReactNode; label: string }[]).map(({ key, icon, label }) => (
          <button key={key} type="button"
            onClick={() => { setModo(key); setError(null); setEstudianteInscrito(null); setEstudianteEncontrado(null); setNoEncontrado(false); setCiSearch(""); setStep(1); }}
            className={`flex items-center gap-2 px-5 py-2.5 text-xs font-bold transition-all ${modo === key ? "bg-orange-600 text-white" : "bg-white text-slate-500 hover:bg-slate-50"}`}>
            {icon} {label}
          </button>
        ))}
      </div>

      {/* ══ Modal de éxito ══ */}
      {showSuccessModal && estudianteInscrito && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-[9999] flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-5"
          onClick={() => setShowSuccessModal(false)}
        >
          <div
            className="w-full max-w-md rounded-2xl bg-white shadow-2xl border border-slate-100 overflow-hidden"
            style={{ animation: "modalSpringIn 0.22s cubic-bezier(0.16, 1, 0.3, 1)" }}
            onClick={(e) => e.stopPropagation()}
          >
            <style>{`@keyframes modalSpringIn { 0% { opacity:0; transform:scale(0.9) translateY(14px); } 100% { opacity:1; transform:scale(1) translateY(0); } }`}</style>

            {/* Header */}
            <div className="px-6 pt-7 pb-5 text-center bg-gradient-to-b from-emerald-50 to-white border-b border-slate-100 relative">
              <button type="button" onClick={() => setShowSuccessModal(false)} className="absolute right-3 top-3 flex h-8 w-8 items-center justify-center rounded-full bg-slate-100 text-slate-500 hover:bg-slate-200">
                <X size={15} />
              </button>
              <div className="inline-flex h-14 w-14 items-center justify-center rounded-full bg-emerald-600 shadow-lg shadow-emerald-600/30 mb-3">
                <CheckCircle2 size={30} className="text-white" />
              </div>
              <h2 className="text-lg font-black text-slate-900">Estudiante registrado correctamente</h2>
              <p className="mt-1 text-sm text-slate-500">Los datos fueron guardados exitosamente.</p>
            </div>

            {/* Resumen */}
            <div className="p-5 space-y-3">
              <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 space-y-2.5">
                {[
                  { label: "Estudiante", value: estudianteInscrito.nombre_completo },
                  { label: "C.I.", value: estudianteInscrito.cedula_identidad, color: "#0369a1" },
                  { label: "Código", value: estudianteInscrito.codigo_estudiante || "Se asignará", mono: true },
                  { label: "Correo institucional", value: estudianteInscrito.correo_institucional || "Se asignará", color: "#0369a1" },
                  { label: "Carrera", value: estudianteInscrito.carrera_nombre || "Sin especificar", badge: true },
                  { label: "Turno", value: estudianteInscrito.turno_nombre || "Mañana" },
                  { label: "Registrado por", value: estudianteInscrito.registrado_por_nombre || user?.nombre_completo || "Marketing", color: "#166534" },
                ].map(({ label, value, color, mono, badge }) => (
                  <div key={label} className="flex justify-between items-baseline gap-2">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">{label}</span>
                    {badge ? (
                      <span className="rounded-md bg-amber-100 px-2 py-0.5 text-xs font-bold text-amber-800">{value}</span>
                    ) : (
                      <span className={`text-xs font-bold text-right ${mono ? "font-mono" : ""}`} style={{ color: color ?? "#0f172a" }}>{value}</span>
                    )}
                  </div>
                ))}
              </div>

              {uploadStatus && (
                <div className="flex items-center gap-2 rounded-xl bg-emerald-50 border border-emerald-200 px-3 py-2 text-xs font-semibold text-emerald-700">
                  <CheckCircle2 size={13} /> {uploadStatus}
                </div>
              )}

              <p className="text-[10px] text-slate-400">Podés descargar el <b>Formulario de Inscripción</b> oficial con los espacios para las 3 firmas (Estudiante, Apoderado y Registrador).</p>

              {/* Acciones */}
              <div className="grid grid-cols-2 gap-2.5">
                <button type="button" onClick={() => handleDescargarPdf(estudianteInscrito)} disabled={descargandoPdf}
                  className="flex items-center justify-center gap-2 rounded-xl bg-slate-900 px-3 py-2.5 text-xs font-bold text-white hover:bg-slate-800 disabled:opacity-50 shadow-md">
                  <FileText size={14} /> {descargandoPdf ? "Generando..." : "Descargar Formulario PDF"}
                </button>
                <button type="button" onClick={() => setEstudianteDoc(estudianteInscrito)}
                  className="flex items-center justify-center gap-2 rounded-xl border border-sky-200 bg-sky-50 px-3 py-2.5 text-xs font-bold text-sky-700 hover:bg-sky-100">
                  <Eye size={14} /> Ver documentos
                </button>
              </div>
              <button type="button" onClick={editarEstudianteInscrito}
                className="flex w-full items-center justify-center gap-2 rounded-xl border-2 border-dashed border-orange-300 bg-orange-50 px-3 py-2.5 text-xs font-bold text-orange-700 hover:bg-orange-100">
                <Pencil size={13} /> Editar datos registrados
              </button>
              <div className="grid grid-cols-2 gap-2.5">
                <button type="button" onClick={() => { setShowSuccessModal(false); navigate("/mkt/inscritos"); }}
                  className="flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-xs font-bold text-slate-600 hover:bg-slate-50">
                  Ver mis registros <ArrowRight size={13} />
                </button>
                <button type="button" onClick={() => { setShowSuccessModal(false); setEstudianteInscrito(null); }}
                  className="flex items-center justify-center gap-2 rounded-xl bg-orange-600 px-3 py-2.5 text-xs font-bold text-white hover:bg-orange-700">
                  <UserPlus size={13} /> Registrar otro
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Tarjeta de resumen inline */}
      {estudianteInscrito && !showSuccessModal && (
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-emerald-50 border border-emerald-200 px-5 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-emerald-700">
              <CheckCircle2 size={20} className="text-white" />
            </div>
            <div>
              <p className="text-sm font-black text-slate-900">{estudianteInscrito.nombre_completo}</p>
              <p className="text-xs text-slate-600">
                {estudianteInscrito.carrera_nombre ? `Carrera: ${estudianteInscrito.carrera_nombre}` : "Sin carrera"}
                {` · Turno: ${estudianteInscrito.turno_nombre || "Mañana"}`}
                {` · Registrado por: ${estudianteInscrito.registrado_por_nombre || user?.nombre_completo || "Marketing"}`}
              </p>
            </div>
          </div>
          <div className="flex gap-2">
            <button type="button" onClick={() => handleDescargarPdf(estudianteInscrito)} disabled={descargandoPdf}
              className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-2 text-xs font-bold text-white hover:bg-slate-800 disabled:opacity-50">
              <FileText size={13} /> Formulario PDF
            </button>
            <button type="button" onClick={() => setEstudianteDoc(estudianteInscrito)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-sky-200 bg-sky-50 px-3 py-2 text-xs font-bold text-sky-700 hover:bg-sky-100">
              <Eye size={13} /> Docs
            </button>
            <button type="button" onClick={editarEstudianteInscrito}
              className="inline-flex items-center gap-1.5 rounded-lg border border-orange-300 bg-orange-50 px-3 py-2 text-xs font-bold text-orange-700 hover:bg-orange-100">
              <Pencil size={13} /> Editar
            </button>
            <button type="button" onClick={() => setShowSuccessModal(true)}
              className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-500 hover:bg-slate-50">
              Ver modal
            </button>
          </div>
        </div>
      )}

      {/* Alerts */}
      {error && (
        <div className="mb-5 flex items-center gap-2 rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-sm font-semibold text-red-700">
          <AlertCircle size={16} /> {error}
        </div>
      )}

      {/* Búsqueda retorno */}
      {modo === "retorno" && !estudianteEncontrado && (
        <div className="mb-5 rounded-2xl bg-white border border-slate-200 p-6 shadow-sm">
          <p className="text-xs font-black uppercase tracking-wider text-orange-600 mb-1">Buscar estudiante por CI</p>
          <p className="text-sm text-slate-500 mb-4">Ingresá el número de CI para encontrar al alumno registrado en el sistema.</p>
          <div className="flex gap-3 items-start">
            <div className="relative flex-1 max-w-xs">
              <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input value={ciSearch} onChange={e => { setCiSearch(e.target.value); setNoEncontrado(false); }}
                onKeyDown={e => e.key === "Enter" && buscarPorCI()}
                placeholder="Ej: 12345678"
                className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pl-9 pr-3 text-sm focus:border-orange-400 focus:outline-none focus:ring-2 focus:ring-orange-400/20" />
            </div>
            <button type="button" onClick={buscarPorCI} disabled={buscando || !ciSearch.trim()}
              className="rounded-xl bg-slate-900 px-5 py-2.5 text-sm font-bold text-white hover:bg-slate-800 disabled:opacity-50">
              {buscando ? "Buscando..." : "Buscar"}
            </button>
          </div>
          {noEncontrado && (
            <div className="mt-4 rounded-xl bg-slate-50 border border-slate-200 p-4">
              <p className="text-sm font-bold text-slate-700">No se encontró ningún estudiante con ese CI.</p>
              <p className="text-xs text-slate-500 mt-1 mb-3">¿Es un estudiante nuevo? Podés registrar sus datos ahora.</p>
              <button type="button"
                onClick={() => { setModo("nuevo"); setNoEncontrado(false); setForm(f => ({ ...f, cedula_identidad: ciSearch })); setStep(1); }}
                className="inline-flex items-center gap-2 rounded-xl bg-orange-600 px-4 py-2.5 text-xs font-bold text-white hover:bg-orange-700">
                <UserPlus size={14} /> Registrar como nuevo estudiante
              </button>
            </div>
          )}
        </div>
      )}

      {/* Tarjeta alumno encontrado */}
      {modo === "retorno" && estudianteEncontrado && (
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-emerald-50 border border-emerald-200 px-5 py-3.5">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-emerald-700">
              <UserCheck size={18} className="text-white" />
            </div>
            <div>
              <p className="text-sm font-black text-slate-900">{estudianteEncontrado.nombre_completo}</p>
              <p className="text-xs text-slate-600">
                CI: {estudianteEncontrado.cedula_identidad ?? "—"} · Carrera: {estudianteEncontrado.carrera_nombre ?? "Sin especificar"} ·{" "}
                <span style={{ color: colorEstadoEstudiante(estudianteEncontrado.estado_estudiante_nombre, estudianteEncontrado.activo).text }} className="font-bold">
                  {estudianteEncontrado.estado_estudiante_nombre ?? (estudianteEncontrado.activo ? "Activo" : "Inactivo")}
                </span>
              </p>
            </div>
          </div>
          <button type="button"
            onClick={() => { setEstudianteEncontrado(null); setCiSearch(""); setNoEncontrado(false); setForm(initialForm); setStep(1); }}
            className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-300 bg-white px-3.5 py-2 text-xs font-bold text-emerald-700 hover:bg-emerald-100">
            <X size={13} /> Cambiar
          </button>
        </div>
      )}

      {/* ══════════════════════════════════════════════════════
          FORMULARIO WIZARD DE 3 PASOS
      ══════════════════════════════════════════════════════ */}
      {(modo === "nuevo" || (modo === "retorno" && estudianteEncontrado)) && (
        <form onSubmit={handleSubmit} onKeyDown={(e) => { if (e.key === "Enter" && step < 3) e.preventDefault(); }}>
          <Stepper step={step} onStep={setStep} />

          {/* ── PASO 1: Datos del Estudiante + Apoderado ── */}
          {step === 1 && (
            <div className="grid gap-5 lg:grid-cols-2">
              {/* Datos del estudiante */}
              <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                <div className="flex items-center gap-2.5 mb-5">
                  <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-orange-100">
                    <User size={16} className="text-orange-600" />
                  </div>
                  <div>
                    <p className="text-xs font-black uppercase tracking-wider text-orange-600">Datos del Estudiante</p>
                    <p className="text-[10px] text-slate-400">Información personal y de contacto</p>
                  </div>
                </div>
                <div className="space-y-3">
                  <Field label="Nombres *">
                    <input style={FIELD} value={form.nombres} onChange={set("nombres")} onKeyDown={onEnter}
                      placeholder="Nombres completos" required readOnly={readOnly} />
                  </Field>
                  <div className="grid grid-cols-2 gap-3">
                    <Field label="Apellido Paterno">
                      <input style={FIELD} value={form.apellido_paterno} onChange={set("apellido_paterno")} onKeyDown={onEnter}
                        placeholder="Paterno" readOnly={readOnly} />
                    </Field>
                    <Field label="Apellido Materno">
                      <input style={FIELD} value={form.apellido_materno} onChange={set("apellido_materno")} onKeyDown={onEnter}
                        placeholder="Materno" readOnly={readOnly} />
                    </Field>
                  </div>
                  <div className="grid grid-cols-[2fr_1fr_1fr] gap-2">
                    <Field label="CI (Número)">
                      <input style={FIELD} value={form.cedula_identidad} onChange={set("cedula_identidad")} onKeyDown={onEnter}
                        placeholder="Número de CI" readOnly={readOnly} />
                    </Field>
                    <Field label="Extensión">
                      <input style={FIELD} value={form.extension_ci} onChange={set("extension_ci")} onKeyDown={onEnter}
                        placeholder="1A" readOnly={readOnly} />
                    </Field>
                    <Field label="Emisión">
                      <select style={{ ...FIELD, cursor: "pointer" }} value={form.emision} onChange={set("emision")} onKeyDown={onEnter} disabled={readOnly}>
                        {EMISIONES.map(em => <option key={em}>{em}</option>)}
                      </select>
                    </Field>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <Field label="Fecha de Nacimiento">
                      <input style={FIELD} type="date" value={form.fecha_nacimiento} onChange={set("fecha_nacimiento")} onKeyDown={onEnter} readOnly={readOnly} />
                    </Field>
                    <Field label="Sexo / Género">
                      <Combobox options={generosOpts} value={form.genero_id || null} onChange={setCombo("genero_id")} placeholder="Seleccionar..." advanceOnSelect />
                    </Field>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <Field label="Teléfono / Celular">
                      <input style={FIELD} value={form.telefono} onChange={set("telefono")} onKeyDown={onEnter} placeholder="7x xxx xxxx" />
                    </Field>
                    <Field label="Correo Electrónico">
                      <input style={FIELD} type="email" value={form.correo} onChange={set("correo")} onKeyDown={onEnter} placeholder="email@ejemplo.com" />
                    </Field>
                  </div>
                  <Field label="Dirección de Domicilio">
                    <input style={FIELD} value={form.direccion} onChange={set("direccion")} onKeyDown={onEnter} placeholder="Zona, calle, número..." />
                  </Field>
                  <div>
                    <label style={LABEL}>¿Trabaja actualmente?</label>
                    <div className="flex gap-5">
                      {["si", "no"].map(v => (
                        <label key={v} className="flex items-center gap-1.5 cursor-pointer text-sm font-semibold text-slate-700">
                          <input type="radio" name="trabaja" value={v} checked={form.trabaja === v} onChange={set("trabaja")} />
                          {v === "si" ? "Sí" : "No"}
                        </label>
                      ))}
                    </div>
                  </div>
                  {form.trabaja === "si" && (
                    <div className="grid grid-cols-2 gap-3">
                      <Field label="Lugar de trabajo">
                        <input style={FIELD} value={form.lugar_trabajo} onChange={set("lugar_trabajo")} onKeyDown={onEnter} placeholder="Empresa / institución" />
                      </Field>
                      <Field label="Horario de trabajo">
                        <input style={FIELD} value={form.horario_trabajo} onChange={set("horario_trabajo")} onKeyDown={onEnter} placeholder="Ej: 08:00 - 16:00" />
                      </Field>
                    </div>
                  )}
                </div>
              </div>

              {/* Apoderado + Contacto emergencia */}
              <div className="space-y-5">
                <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                  <div className="flex items-center gap-2.5 mb-5">
                    <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-100">
                      <Briefcase size={16} className="text-indigo-600" />
                    </div>
                    <div>
                      <p className="text-xs font-black uppercase tracking-wider text-indigo-600">Datos del Apoderado</p>
                      <p className="text-[10px] text-slate-400">Responsable principal del estudiante</p>
                    </div>
                  </div>
                  <div className="space-y-3">
                    <Field label="Nombre Completo Apoderado">
                      <input style={FIELD} value={form.apoderado_nombre} onChange={set("apoderado_nombre")} onKeyDown={onEnter} placeholder="Nombre del apoderado" />
                    </Field>
                    <div className="grid grid-cols-2 gap-3">
                      <Field label="Relación / Parentesco">
                        <input style={FIELD} value={form.apoderado_relacion} onChange={set("apoderado_relacion")} onKeyDown={onEnter} placeholder="Padre, madre, tutor..." />
                      </Field>
                      <Field label="CI del Apoderado">
                        <input style={FIELD} value={form.apoderado_ci} onChange={set("apoderado_ci")} onKeyDown={onEnter} placeholder="Número de CI" />
                      </Field>
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <Field label="Dirección Apoderado">
                        <input style={FIELD} value={form.apoderado_direccion} onChange={set("apoderado_direccion")} onKeyDown={onEnter} placeholder="Dirección" />
                      </Field>
                      <Field label="Teléfono Apoderado">
                        <input style={FIELD} value={form.apoderado_telefono} onChange={set("apoderado_telefono")} onKeyDown={onEnter} placeholder="7x xxx xxxx" />
                      </Field>
                    </div>
                  </div>
                </div>

                <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                  <div className="flex items-center gap-2.5 mb-5">
                    <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-rose-100">
                      <AlertCircle size={16} className="text-rose-600" />
                    </div>
                    <div>
                      <p className="text-xs font-black uppercase tracking-wider text-rose-600">Contacto de Emergencia</p>
                      <p className="text-[10px] text-slate-400">Referencia adicional</p>
                    </div>
                  </div>
                  <div className="space-y-3">
                    <Field label="Nombre Completo Referencia">
                      <input style={FIELD} value={form.referencia_nombre_completo} onChange={set("referencia_nombre_completo")} onKeyDown={onEnter} placeholder="Nombre del contacto" />
                    </Field>
                    <div className="grid grid-cols-2 gap-3">
                      <Field label="Parentesco">
                        <input style={FIELD} value={form.referencia_parentesco} onChange={set("referencia_parentesco")} onKeyDown={onEnter} placeholder="Familiar, amigo..." />
                      </Field>
                      <Field label="Teléfono de Emergencia">
                        <input style={FIELD} value={form.referencia_telefono} onChange={set("referencia_telefono")} onKeyDown={onEnter} placeholder="7x xxx xxxx" />
                      </Field>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* ── PASO 2: Bachillerato + Documentación ── */}
          {step === 2 && (
            <div className="grid gap-5 lg:grid-cols-2">
              {/* Bachillerato */}
              <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                <div className="flex items-center gap-2.5 mb-5">
                  <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-teal-100">
                    <School size={16} className="text-teal-600" />
                  </div>
                  <div>
                    <p className="text-xs font-black uppercase tracking-wider text-teal-600">Datos de Bachillerato</p>
                    <p className="text-[10px] text-slate-400">Información del colegio de egreso</p>
                  </div>
                </div>
                <div className="space-y-3">
                  <Field label="Nombre del Colegio / Unidad Educativa">
                    <input style={FIELD} value={form.nombre_colegio} onChange={set("nombre_colegio")} onKeyDown={onEnter}
                      placeholder="Nombre de la unidad educativa" readOnly={readOnly} />
                  </Field>
                  <div className="grid grid-cols-2 gap-3">
                    <Field label="Tipo de Colegio / Entidad">
                      <select style={{ ...FIELD, cursor: "pointer" }} value={form.tipo_colegio} onChange={set("tipo_colegio")} onKeyDown={onEnter} disabled={readOnly}>
                        {TIPOS_COLEGIO.map(t => <option key={t} value={t}>{t.charAt(0) + t.slice(1).toLowerCase()}</option>)}
                      </select>
                    </Field>
                    <Field label="Ciudad">
                      <input style={FIELD} value={form.ciudad_colegio} onChange={set("ciudad_colegio")} onKeyDown={onEnter}
                        placeholder="Ej: Cochabamba" readOnly={readOnly} />
                    </Field>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <Field label="Título Bachiller (Año)">
                      <input style={FIELD} type="number" min={1990} max={2099} value={form.anio_bachiller} onChange={set("anio_bachiller")} onKeyDown={onEnter}
                        placeholder="Ej: 2024" readOnly={readOnly} />
                    </Field>
                    <Field label="Título Diploma (Año)">
                      <input style={FIELD} type="number" min={1990} max={2099} value={form.anio_diploma} onChange={set("anio_diploma")} onKeyDown={onEnter}
                        placeholder="Ej: 2024" readOnly={readOnly} />
                    </Field>
                  </div>
                  <div>
                    <label style={LABEL}>¿Es BTH? (Bachiller Técnico Humanístico)</label>
                    <div className="flex gap-5">
                      {["si", "no"].map(v => (
                        <label key={v} className="flex items-center gap-1.5 cursor-pointer text-sm font-semibold text-slate-700">
                          <input type="radio" name="es_bth" value={v} checked={form.es_bth === v} onChange={set("es_bth")} disabled={readOnly} />
                          {v === "si" ? "Sí" : "No"}
                        </label>
                      ))}
                    </div>
                  </div>
                </div>
              </div>

              {/* Documentación y Fotografías */}
              <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                <div className="flex items-center gap-2.5 mb-5">
                  <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-violet-100">
                    <Camera size={16} className="text-violet-600" />
                  </div>
                  <div>
                    <p className="text-xs font-black uppercase tracking-wider text-violet-600">Documentación y Fotografías</p>
                    <p className="text-[10px] text-slate-400">Cargá CI, diploma y foto de perfil</p>
                  </div>
                </div>
                <div className="space-y-4">
                  <FotoUploader label="Fotocopia de Cédula de Identidad" foto={fotoCI} onChange={setFotoCI} />
                  <FotoUploader label="Fotocopia de Diploma de Bachiller" foto={fotoDiploma} onChange={setFotoDiploma} />
                  <FotoUploader label="Fotografía del Estudiante" foto={fotoPerfil} onChange={setFotoPerfil} />
                </div>
                {uploadStatus && (
                  <div className="mt-3 flex items-center gap-2 rounded-xl bg-emerald-50 border border-emerald-200 px-3 py-2 text-xs font-semibold text-emerald-700">
                    <CheckCircle2 size={13} /> {uploadStatus}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* ── PASO 3: Carrera, Matriculación, Turno, Código y Beca ── */}
          {step === 3 && (
            <div className="grid gap-5 lg:grid-cols-2">
              {/* DATOS DE MATRICULACION & CARRERA */}
              <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                <div className="flex items-center gap-2.5 mb-5">
                  <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-100">
                    <CalendarCheck size={16} className="text-amber-600" />
                  </div>
                  <div>
                    <p className="text-xs font-black uppercase tracking-wider text-amber-600">Datos de Matriculación</p>
                    <p className="text-[10px] text-slate-400">Carrera, turno, plan de pago y código oficial</p>
                  </div>
                </div>
                <div className="space-y-3.5">
                  <Field label="Carrera Seleccionada *">
                    <Combobox
                      options={carrerasOpts}
                      value={form.carrera_id || null}
                      onChange={setCombo("carrera_id")}
                      placeholder="Seleccionar carrera de interés..."
                      advanceOnSelect
                    />
                  </Field>

                  <div className="grid grid-cols-2 gap-3">
                    <Field label="Turno *">
                      <select
                        style={{ ...FIELD, cursor: "pointer" }}
                        value={form.turno_id}
                        onChange={set("turno_id")}
                      >
                        <option value="">Seleccionar turno...</option>
                        {turnosOpts.length > 0 ? (
                          turnosOpts.map(t => (
                            <option key={t.value} value={t.value}>{t.label}</option>
                          ))
                        ) : (
                          <>
                            <option value="1">Mañana</option>
                            <option value="2">Tarde</option>
                            <option value="3">Noche</option>
                            <option value="4">Sábado</option>
                            <option value="5">Domingo</option>
                          </>
                        )}
                      </select>
                    </Field>

                    <Field label="Plan de Pago *">
                      <select
                        style={{ ...FIELD, cursor: "pointer" }}
                        value={form.plan_pago}
                        onChange={set("plan_pago")}
                      >
                        {PLANES_PAGO.map(p => (
                          <option key={p.value} value={p.value}>{p.label}</option>
                        ))}
                      </select>
                    </Field>
                  </div>

                  <div>
                    <label style={LABEL}>¿Convalidación?</label>
                    <div className="flex gap-5">
                      {["si", "no"].map(v => (
                        <label key={v} className="flex items-center gap-1.5 cursor-pointer text-sm font-semibold text-slate-700">
                          <input type="radio" name="convalidacion" value={v} checked={form.convalidacion === v} onChange={set("convalidacion")} />
                          {v === "si" ? "Sí" : "No"}
                        </label>
                      ))}
                    </div>
                  </div>

                  {/* Bloque de Identificadores automáticos bloqueados */}
                  <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 space-y-3 mt-2">
                    <p className="text-[9px] font-black uppercase tracking-widest text-slate-500 mb-2">
                      Identificadores Oficiales (Bloqueados - Generación Automática)
                    </p>
                    <Field label="Código de estudiante">
                      <input
                        style={FIELD_DISABLED}
                        value={
                          modo === "retorno"
                            ? estudianteEncontrado?.codigo_estudiante ?? "Se generará al guardar"
                            : identificadores?.codigo_estudiante ?? (cargandoIdentificadores ? "Generando..." : "Se generará al guardar")
                        }
                        readOnly disabled
                        title="Se genera automáticamente con el código de carrera, año de ingreso y correlativo."
                      />
                    </Field>
                    <Field label="Correo institucional">
                      <input
                        style={FIELD_DISABLED}
                        value={
                          modo === "retorno"
                            ? estudianteEncontrado?.correo_institucional ?? "Se generará al guardar"
                            : identificadores?.correo_institucional ?? (cargandoIdentificadores ? "Generando..." : "Se generará al guardar")
                        }
                        readOnly disabled
                        title="Se genera automáticamente con apellido, nombre, carrera y año."
                      />
                    </Field>
                    <p className="text-[9px] text-slate-400 leading-relaxed">
                      El código usa carrera + últimos dos dígitos del año de ingreso + correlativo.
                      El correo usa apellido, primer nombre, carrera y año. Ambos se asignan de forma automática.
                    </p>
                  </div>

                  <Field label="Observaciones adicionales">
                    <textarea
                      style={{ ...FIELD, resize: "vertical", minHeight: 52 }}
                      value={form.observacion}
                      onChange={set("observacion")}
                      placeholder="Notas de marketing, horario preferido o seguimiento..."
                    />
                  </Field>
                </div>
              </div>

              {/* Beca y Resumen Pre-Envío */}
              <div className="space-y-5">
                {modo === "nuevo" && (
                  <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                    <div className="flex items-center gap-2.5 mb-5">
                      <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-sky-100">
                        <GraduationCap size={16} className="text-sky-600" />
                      </div>
                      <div>
                        <p className="text-xs font-black uppercase tracking-wider text-sky-600">Condición de Beca</p>
                        <p className="text-[10px] text-slate-400">Indicar si el estudiante tiene beca o es regular</p>
                      </div>
                    </div>
                    <div className="space-y-3">
                      <Field label="Condición del estudiante">
                        <select
                          style={{ ...FIELD, cursor: "pointer" }}
                          value={condicionBeca}
                          onChange={(e) => setCondicionBeca(e.target.value as "REGULAR" | "BECADO" | "BECADO_INSTITUCIONAL")}
                        >
                          <option value="REGULAR">Regular</option>
                          <option value="BECADO">Becado — Social / Gobierno</option>
                          <option value="BECADO_INSTITUCIONAL">Becado por la Institución (TECBA)</option>
                        </select>
                      </Field>
                      {condicionBeca !== "REGULAR" && (
                        <>
                          <p className="text-[10px] text-slate-500 leading-relaxed">
                            Adjuntá la carta o autorización firmada por la directora. Si todavía no está firmada,
                            podés registrar la condición y cargarla después desde Contabilidad.
                          </p>
                          <FotoUploader label="Documento de beca (imagen o PDF)" foto={becaDocumento} onChange={setBecaDocumento} accept="image/*,application/pdf" />
                          <Field label="Observación de la beca">
                            <input style={FIELD} value={becaObservacion} onChange={(e) => setBecaObservacion(e.target.value)} placeholder="Ej: carta pendiente de firma, cubre 3 cuotas..." />
                          </Field>
                        </>
                      )}
                    </div>
                  </div>
                )}

                {/* Resumen visual pre-envío */}
                <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-5 shadow-sm">
                  <p className="text-xs font-black uppercase tracking-wider text-emerald-800 mb-3 flex items-center gap-2">
                    <CheckCircle2 size={15} /> Resumen del Formulario de Inscripción
                  </p>
                  <div className="space-y-2 text-xs">
                    {[
                      { label: "Estudiante", value: `${form.nombres} ${form.apellido_paterno} ${form.apellido_materno}`.trim() || "—" },
                      { label: "CI", value: form.cedula_identidad || "—" },
                      { label: "Carrera", value: carrerasOpts.find(c => String(c.value) === form.carrera_id)?.label || "Sin seleccionar" },
                      { label: "Turno", value: turnosOpts.find(t => String(t.value) === form.turno_id)?.label || "Por asignar" },
                      { label: "Plan de Pago", value: form.plan_pago },
                      { label: "Convalidación", value: form.convalidacion === "si" ? "SÍ" : "NO" },
                      { label: "Apoderado", value: form.apoderado_nombre || "—" },
                      { label: "Colegio", value: form.nombre_colegio || "—" },
                    ].map(({ label, value }) => (
                      <div key={label} className="flex justify-between gap-2 border-b border-emerald-100/60 pb-1">
                        <span className="text-emerald-700 font-semibold">{label}</span>
                        <span className="text-slate-800 font-bold text-right truncate">{value}</span>
                      </div>
                    ))}
                  </div>
                  <p className="mt-3 text-[10px] text-emerald-700 font-medium">
                    Al confirmar, se guardará el estudiante y se generará el <b>Formulario de Inscripción</b> oficial con los espacios para las 3 firmas.
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* ── Navegación de pasos + botón submit ── */}
          <div className="mt-6 flex items-center justify-between">
            <div>
              {step > 1 && (
                <button type="button" onClick={() => setStep(step - 1)}
                  className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-5 py-2.5 text-sm font-bold text-slate-600 hover:bg-slate-50 shadow-sm transition-colors">
                  <ArrowLeft size={15} /> Anterior
                </button>
              )}
            </div>
            <div className="flex gap-3">
              {modo === "retorno" && (
                <button type="button"
                  onClick={() => { setEstudianteEncontrado(null); setCiSearch(""); setStep(1); }}
                  className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-bold text-slate-500 hover:bg-slate-50 transition-colors">
                  ← Buscar otro
                </button>
              )}
              {step < 3 ? (
                <button
                  type="button"
                  onClick={(e) => {
                    e.preventDefault();
                    if (step === 1 && !form.nombres.trim()) {
                      setError("Por favor ingresá al menos el nombre del estudiante.");
                      return;
                    }
                    setError(null);
                    setStep(step + 1);
                  }}
                  className="inline-flex items-center gap-2 rounded-xl bg-orange-600 px-6 py-2.5 text-sm font-bold text-white hover:bg-orange-700 shadow-lg shadow-orange-600/20 transition-colors"
                >
                  Siguiente <ChevronRight size={15} />
                </button>
              ) : (
                <button
                  type="submit"
                  disabled={loading}
                  className="inline-flex items-center gap-2 rounded-xl bg-orange-600 px-7 py-2.5 text-sm font-bold text-white hover:bg-orange-700 disabled:opacity-60 shadow-lg shadow-orange-600/20 transition-colors"
                >
                  {loading ? "Guardando..." : modo === "retorno" ? "Actualizar Datos →" : "Registrar Estudiante →"}
                </button>
              )}
            </div>
          </div>
        </form>
      )}

      {/* Modal Visor de Documentos */}
      <ModalDocumentosEstudiante
        estudiante={estudianteDoc}
        onClose={() => setEstudianteDoc(null)}
      />
    </div>
  );
}
