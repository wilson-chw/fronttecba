/** Paleta semántica única — toda la app debe tomar sus colores de estado de aquí. */
export type ColorTrio = { bg: string; text: string; border: string };

export const COLOR_VERDE: ColorTrio     = { bg: "#dcfce7", text: "#166534", border: "#bbf7d0" };
export const COLOR_ROJO: ColorTrio      = { bg: "#fee2e2", text: "#991b1b", border: "#fecaca" };
export const COLOR_AMARILLO: ColorTrio  = { bg: "#fef9c3", text: "#854d0e", border: "#fde68a" };
export const COLOR_AZUL: ColorTrio      = { bg: "#dbeafe", text: "#1e40af", border: "#bfdbfe" };
export const COLOR_NARANJA: ColorTrio   = { bg: "#fff7ed", text: "#9a3412", border: "#fed7aa" };
export const COLOR_MORADO: ColorTrio    = { bg: "#ede9fe", text: "#6d28d9", border: "#ddd6fe" };
export const COLOR_GRIS: ColorTrio      = { bg: "#f1f5f9", text: "#475569", border: "#e2e8f0" };

/** Activo/Inactivo genérico — usado por catálogos (Grupos, Niveles, Docentes, Períodos, etc). */
export function colorActivo(activo: boolean): ColorTrio {
  return activo ? COLOR_VERDE : COLOR_GRIS;
}

/** Estado de asistencia: Presente / Ausente / Tardanza / Justificado. */
export function colorEstadoAsistencia(nombre?: string | null): ColorTrio {
  if (!nombre) return COLOR_GRIS;
  const n = nombre.toLowerCase();
  if (n.includes("present")) return COLOR_VERDE;
  if (n.includes("ausent") || n.includes("falta")) return COLOR_ROJO;
  if (n.includes("tard")) return COLOR_AMARILLO;
  if (n.includes("justif") || n.includes("licen")) return COLOR_AZUL;
  return COLOR_GRIS;
}

/** Estado del estudiante: Activo / Inactivo / Egresado / Abandono / Suspendido. */
export function colorEstadoEstudiante(nombre?: string | null, activoFallback?: boolean): ColorTrio {
  if (!nombre) return activoFallback ? COLOR_VERDE : COLOR_GRIS;
  const n = nombre.toLowerCase();
  if (n.includes("activ")) return COLOR_VERDE;
  if (n.includes("egresad")) return COLOR_AZUL;
  if (n.includes("suspend")) return COLOR_AMARILLO;
  if (n.includes("abandon")) return COLOR_ROJO;
  return COLOR_GRIS; // Inactivo
}

/** Estado de inscripción: Activa / Baja / Pendiente / Aprobada / Reprobada / Abandono / Convalidada. */
export function colorEstadoInscripcion(nombre?: string | null): ColorTrio {
  if (!nombre) return COLOR_GRIS;
  const n = nombre.toLowerCase();
  if (n.includes("activ") || n.includes("aprob")) return COLOR_VERDE;
  if (n.includes("baja") || n.includes("reprob") || n.includes("abandon")) return COLOR_ROJO;
  if (n.includes("pendient")) return COLOR_AMARILLO;
  if (n.includes("convalid")) return COLOR_AZUL;
  return COLOR_GRIS;
}

/** Turno: Mañana / Tarde / Noche / Sábado / Domingo. */
export function colorTurno(nombre?: string | null): ColorTrio {
  if (!nombre) return COLOR_GRIS;
  const n = nombre.toLowerCase();
  if (n.includes("mañana") || n.includes("manana")) return COLOR_VERDE;
  if (n.includes("tarde")) return COLOR_NARANJA;
  if (n.includes("noche")) return COLOR_AZUL;
  return COLOR_GRIS; // Sábado, Domingo
}

/** Modalidad académica: Semestral / Modular / Anual. */
export function colorModalidad(nombre?: string | null): ColorTrio {
  if (!nombre) return COLOR_GRIS;
  const n = nombre.toLowerCase();
  if (n.includes("semestral")) return COLOR_AZUL;
  if (n.includes("modular")) return COLOR_MORADO;
  if (n.includes("anual")) return COLOR_VERDE;
  return COLOR_GRIS;
}
