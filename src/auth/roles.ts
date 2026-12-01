import type { UserSummary } from "../types/api";

export const ROLE_ADMIN = "ADMIN";
export const ROLE_ASISTENTE_ACADEMICO = "ASISTENTE_ACADEMICO";
export const ROLE_SECRETARIA = "ASISTENTE_ACADEMICO";
export const ROLE_DOCENTE = "DOCENTE";
export const ROLE_DIRECCION = "DIRECCION";
export const ROLE_MKT = "MKT";
export const ROLE_ADMIN_CAJERA = "ADMIN_CAJERA";
export const ROLE_CAJAS = "CAJAS";
export const ROLE_ESTUDIANTE = "ESTUDIANTE";

function normalizeRoleCode(code: string | null | undefined): string | null {
  const normalized = code?.trim().toUpperCase();
  return normalized ? normalized : null;
}

export function getUserRoleCode(user: UserSummary | null | undefined): string | null {
  // Se prioriza un codigo de rol estable para evitar que redirecciones y guards
  // dependan de textos con encoding legacy o nombres que cambien por catalogo.
  const codeFromPayload = normalizeRoleCode(user?.rol_codigo);
  if (codeFromPayload) {
    if (codeFromPayload === "CAJAS") return ROLE_CAJAS;
    if (codeFromPayload === "ESTUDIANTE") return ROLE_ESTUDIANTE;
    return codeFromPayload;
  }

  if (user?.role_id === 1 || user?.role_id === "1") return ROLE_ADMIN;
  if (user?.role_id === 2 || user?.role_id === "2") return ROLE_ASISTENTE_ACADEMICO;
  if (user?.role_id === 3 || user?.role_id === "3") return ROLE_DOCENTE;
  if (user?.role_id === 4 || user?.role_id === "4") return ROLE_DIRECCION;
  if (user?.role_id === 5 || user?.role_id === "5") return ROLE_MKT;
  if (user?.role_id === 7 || user?.role_id === "7") return ROLE_CAJAS;
  if (user?.role_id === 8 || user?.role_id === "8") return ROLE_ESTUDIANTE;

  const normalizedName = user?.rol_nombre?.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toUpperCase();
  if (normalizedName === "CAJAS" || normalizedName?.includes("OPERADOR DE CAJA")) return ROLE_CAJAS;
  if (normalizedName?.includes("CAJERA")) return ROLE_ADMIN_CAJERA;
  if (normalizedName?.includes("CAJA")) return ROLE_CAJAS;
  if (normalizedName?.includes("ESTUDIANTE") || normalizedName?.includes("ALUMNO")) return ROLE_ESTUDIANTE;
  if (normalizedName?.includes("ASISTENTE") || normalizedName?.includes("SECRETARIA")) return ROLE_ASISTENTE_ACADEMICO;
  if (normalizedName?.includes("DOCENTE")) return ROLE_DOCENTE;
  if (normalizedName?.includes("DIRECCION")) return ROLE_DIRECCION;
  if (normalizedName?.includes("ADMIN")) return ROLE_ADMIN;
  if (normalizedName?.includes("MKT") || normalizedName?.includes("MARKETING")) return ROLE_MKT;

  return null;
}

export function getDefaultRouteForUser(user: UserSummary | null | undefined): string {
  const roleCode = getUserRoleCode(user);
  if (!user || !roleCode) return "/login";
  if (roleCode === ROLE_ESTUDIANTE) return "/estudiantes";
  if (roleCode === ROLE_DOCENTE) return "/docente/dashboard";
  if (roleCode === ROLE_ASISTENTE_ACADEMICO) return "/secretaria/dashboard";
  if (roleCode === ROLE_MKT) return "/mkt/dashboard";
  if (roleCode === ROLE_DIRECCION) return "/direccion/dashboard";
  if (roleCode === ROLE_ADMIN_CAJERA) return "/cajera/dashboard";
  if (roleCode === ROLE_CAJAS) return "/cajera/panel-control";
  if (roleCode === ROLE_ADMIN) return "/dashboard";
  return "/login";
}

export function userHasAnyRole(user: UserSummary | null | undefined, allowedRoles: string[]): boolean {
  const roleCode = getUserRoleCode(user);
  return roleCode !== null && allowedRoles.includes(roleCode);
}
