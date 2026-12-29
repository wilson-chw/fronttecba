import axios from "axios";

import { invalidateApiCache, managedAdapter } from "./requestManager";
import type {
  AdminPorOfertaResponse,
  AlumnoParaSesion,
  Asignatura,
  Asistencia,
  BuscarEstudianteItem,
  CalificacionRead,
  Carrera,
  Facultad,
  GerencialCarrera,
  GerencialFacultad,
  GerencialModalidad,
  CatalogoItem,
  DashboardResumen,
  DashboardDocenteResumen,
  DashboardMKTResumen,
  DetalleOfertaDocente,
  AsignaturaDocente,
  Docente,
  EstadoAsistencia,
  Grupo,
  HistorialEstudianteResponse,
  HorarioOfertaCreate,
  HorarioOfertaOut,
  ImportacionResultado,
  InscritoEnOferta,
  Estudiante,
  LicenciaEstudiante,
  LoginPayload,
  Matriculacion,
  Modalidad,
  OfertaAsignatura,
  CarreraEstudiante,
  OfertaAsignaturaResumen,
  OfertaDisponible,
  OfertaParaMatricular,
  PaginatedResponse,
  PeriodoAcademico,
  PeriodoClase,
  Turno,
  OfertaConHorarios,
  PlanificacionMateria,
  ResumenOfertaItem,
  Rol,
  SesionResumen,
  TokenResponse,
  UserSummary,
  Usuario,
  ReporteAsistenciaAlumno,
} from "../types/api";

export const API_URL = import.meta.env.VITE_API_URL ?? "http://127.0.0.1:8000/api/v1";
const TOKEN_KEY = "sge_tecba_token";
const USER_KEY  = "sge_tecba_user";
const REALTIME_URL = import.meta.env.VITE_REALTIME_URL ?? `${API_URL.replace(/\/api\/v1$/, "")}/api/v1/realtime/stream`;

/**
 * Base del backend sin el sufijo `/api/v1`.
 * En producción la API vive en `https://sgetecba.tecba.tech/api/api/v1`,
 * por lo que los archivos estáticos `/uploads/...` se sirven en
 * `https://sgetecba.tecba.tech/api/uploads/...` (no en la raíz del frontend).
 */
const BACKEND_BASE_URL = (() => {
  const base = API_URL.replace(/\/api\/v1\/?$/i, "").replace(/\/$/, "");
  try {
    const parsed = new URL(base || "/", window.location.origin);
    return `${parsed.origin}${parsed.pathname}`.replace(/\/$/, "");
  } catch {
    return base;
  }
})();

/** Convierte las rutas relativas de archivos (/uploads/...) en URLs absolutas al backend. */
export function resolveUploadUrl(path?: string | null): string | null {
  if (!path) return null;
  if (/^(https?:|data:|blob:)/i.test(path)) return path;
  return `${BACKEND_BASE_URL}${path.startsWith("/") ? "" : "/"}${path}`;
}

export const api = axios.create({ baseURL: API_URL, timeout: 30000 });

// Todas las peticiones pasan por el gestor centralizado:
// cola con concurrencia limitada, deduplicacion GET, cache de catalogos,
// cancelacion por AbortController y reintentos con backoff para GET.
api.defaults.adapter = managedAdapter;

let redirectingToLogin = false;

api.interceptors.request.use((config) => {
  const token = localStorage.getItem(TOKEN_KEY);
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    const isLoginEndpoint = (error.config?.url ?? "").includes("/auth/login");
    if (error.response?.status === 401 && !isLoginEndpoint) {
      authStorage.clear();
      if (!redirectingToLogin && window.location.pathname !== "/login") {
        redirectingToLogin = true;
        window.location.href = "/login";
      }
    }
    return Promise.reject(error);
  }
);

export const authStorage = {
  getToken: () => localStorage.getItem(TOKEN_KEY),
  setSession: (payload: TokenResponse) => {
    invalidateApiCache();
    redirectingToLogin = false;
    localStorage.setItem(TOKEN_KEY, payload.access_token);
    localStorage.setItem(USER_KEY, JSON.stringify(payload.user));
  },
  clear: () => {
    invalidateApiCache();
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
  },
  getUser: () => {
    const raw = localStorage.getItem(USER_KEY);
    return raw ? JSON.parse(raw) : null;
  },
  updateUser: (patch: Partial<UserSummary>) => {
    const current = authStorage.getUser();
    if (!current) return;
    localStorage.setItem(USER_KEY, JSON.stringify({ ...current, ...patch }));
  },
};

export function getRealtimeUrl(): string {
  return REALTIME_URL;
}

export async function login(payload: LoginPayload): Promise<TokenResponse> {
  const { data } = await api.post<TokenResponse>("/auth/login", payload);
  authStorage.setSession(data);
  return data;
}

export interface MiPerfilUsuario {
  id: number;
  nombre_usuario: string;
  nombre_completo: string;
  correo: string | null;
  activo: boolean;
  rol_codigo: string | null;
  rol_nombre: string | null;
}

export interface MiPerfilUpdatePayload {
  nombre_usuario?: string;
  nombre_completo?: string;
  correo?: string | null;
}

export async function fetchMiPerfil(): Promise<MiPerfilUsuario> {
  const { data } = await api.get<MiPerfilUsuario>("/auth/me");
  return data;
}

export async function actualizarMiPerfil(payload: MiPerfilUpdatePayload): Promise<MiPerfilUsuario> {
  const { data } = await api.put<MiPerfilUsuario>("/auth/me", payload);
  return data;
}

export async function cambiarMiPassword(payload: {
  password_actual: string;
  password_nueva: string;
}): Promise<void> {
  await api.put("/auth/me/password", payload);
}

export async function uploadImportFile(file: File): Promise<ImportacionResultado> {
  const formData = new FormData();
  formData.append("file", file);
  const { data } = await api.post<ImportacionResultado>("/importacion", formData);
  return data;
}

export async function fetchDashboardResumen(periodos?: number[]): Promise<DashboardResumen> {
  const params = periodos && periodos.length > 0 ? { periodos: periodos.join(",") } : undefined;
  const { data } = await api.get<DashboardResumen>("/dashboard/resumen", { params });
  return data;
}

export async function fetchDashboardDocenteResumen(): Promise<DashboardDocenteResumen> {
  const { data } = await api.get<DashboardDocenteResumen>("/dashboard/docente/resumen");
  return data;
}

export async function fetchDashboardMKTResumen(): Promise<DashboardMKTResumen> {
  const { data } = await api.get<DashboardMKTResumen>("/dashboard/mkt/resumen");
  return data;
}

export async function fetchMisAsignaturas(): Promise<AsignaturaDocente[]> {
  const { data } = await api.get<AsignaturaDocente[]>("/docente/mis-asignaturas");
  return data;
}

export async function fetchEstudiantesOfertaDocente(ofertaId: number): Promise<DetalleOfertaDocente> {
  const { data } = await api.get<DetalleOfertaDocente>(`/docente/asignaturas/${ofertaId}/estudiantes`);
  return data;
}

export async function downloadPlanillaAsistenciaOfertaPdf(ofertaId: number, codigoAsignatura?: string): Promise<void> {
  const { data } = await api.get<Blob>(`/docente/asignaturas/${ofertaId}/planilla-pdf`, {
    responseType: "blob",
  });
  const href = URL.createObjectURL(new Blob([data as BlobPart], { type: "application/pdf" }));
  const anchor = document.createElement("a");
  anchor.href = href;
  anchor.download = `Planilla_Asistencia_${codigoAsignatura || ofertaId}.pdf`;
  anchor.click();
  URL.revokeObjectURL(href);
}

export async function fetchMiHorario(): Promise<HorarioOfertaOut[]> {
  const { data } = await api.get<HorarioOfertaOut[]>("/docente/horario");
  return data;
}

export async function crearHorario(payload: HorarioOfertaCreate): Promise<HorarioOfertaOut> {
  const { data } = await api.post<HorarioOfertaOut>("/docente/horario", payload);
  return data;
}

export async function fetchEstudiantes(params: {
  page: number;
  pageSize: number;
  search?: string;
  estado_estudiante_id?: number | null;
  genero_id?: number | null;
  activo?: boolean | null;
  registrado_por_id?: number | null;
  ci_duplicado?: boolean | null;
}) {
  const { data } = await api.get<PaginatedResponse<Estudiante>>("/estudiantes", {
    params: {
      page: params.page,
      page_size: params.pageSize,
      search: params.search?.trim() || undefined,
      estado_estudiante_id: params.estado_estudiante_id ?? undefined,
      genero_id: params.genero_id ?? undefined,
      activo: params.activo ?? undefined,
      registrado_por_id: params.registrado_por_id ?? undefined,
      ci_duplicado: params.ci_duplicado ?? undefined,
    },
  });
  return data;
}

export interface IdentificadoresEstudiantePreview {
  codigo_estudiante: string;
  correo_institucional: string;
  anio_ingreso: number;
}

export async function fetchIdentificadoresEstudiantePreview(params: {
  carrera_id?: number | null;
  nombres: string;
  apellido_paterno?: string | null;
  apellido_materno?: string | null;
  anio?: number | null;
}): Promise<IdentificadoresEstudiantePreview> {
  const { data } = await api.get<IdentificadoresEstudiantePreview>(
    "/estudiantes/identificadores-preview",
    {
      params: {
        carrera_id: params.carrera_id ?? undefined,
        nombres: params.nombres,
        apellido_paterno: params.apellido_paterno || undefined,
        apellido_materno: params.apellido_materno || undefined,
        anio: params.anio ?? undefined,
      },
    },
  );
  return data;
}

export async function fetchCarreras(params: { page: number; pageSize: number }) {
  const { data } = await api.get<PaginatedResponse<Carrera>>("/carreras", {
    params: { page: params.page, page_size: params.pageSize },
  });
  return data;
}

export async function fetchAsignaturas(params: {
  page: number;
  pageSize: number;
  search?: string;
  carrera_id?: number;
  sinCarrera?: boolean;
}) {
  const { data } = await api.get<PaginatedResponse<Asignatura>>("/asignaturas", {
    params: {
      page: params.page,
      page_size: params.pageSize,
      search: params.search || undefined,
      carrera_id: params.carrera_id || undefined,
      sin_carrera: params.sinCarrera || undefined,
    },
  });
  return data;
}

export async function fetchMatriculaciones(params: { page: number; pageSize: number }) {
  const { data } = await api.get<PaginatedResponse<Matriculacion>>("/matriculaciones", {
    params: { page: params.page, page_size: params.pageSize },
  });
  return data;
}

export async function fetchInscripcionesEstudiante(estudiante_id: number): Promise<Matriculacion[]> {
  const { data } = await api.get<PaginatedResponse<Matriculacion>>("/matriculaciones", {
    params: { estudiante_id, page_size: 200 },
  });
  return data.items;
}

export async function fetchAsistencias(params: { page: number; pageSize: number }) {
  const { data } = await api.get<PaginatedResponse<Asistencia>>("/asistencias", {
    params: { page: params.page, page_size: params.pageSize },
  });
  return data;
}

export async function fetchAsistenciasOfertaEstudiante(
  ofertaId: number,
  estudianteId: number,
): Promise<Asistencia[]> {
  const items: Asistencia[] = [];
  let page = 1;
  let totalPages = 1;

  while (page <= totalPages) {
    const { data } = await api.get<PaginatedResponse<Asistencia>>("/asistencias", {
      params: {
        page,
        page_size: 100,
        oferta_asignatura_id: ofertaId,
        estudiante_id: estudianteId,
      },
    });
    items.push(...data.items);
    totalPages = data.meta.total_pages;
    page += 1;
  }

  return items;
}

export async function createCarrera(data: { codigo: string; nombre: string; nombre_oficial?: string | null; duracion?: string | null; modalidad_academica_id?: number | null; facultad_id?: number | null }) {
  const { data: res } = await api.post<Carrera>("/carreras", data);
  return res;
}

export async function updateCarrera(id: number, data: { codigo?: string; nombre?: string; nombre_oficial?: string | null; duracion?: string | null; activo?: boolean; modalidad_academica_id?: number | null; facultad_id?: number | null }) {
  const { data: res } = await api.put<Carrera>(`/carreras/${id}`, data);
  return res;
}

export async function deleteCarrera(id: number): Promise<void> {
  await api.delete(`/carreras/${id}`);
}

export async function createAsignatura(data: { codigo: string; nombre: string; nombre_normalizado?: string | null }) {
  const { data: res } = await api.post<Asignatura>("/asignaturas", data);
  return res;
}

export async function updateAsignatura(id: number, data: { codigo?: string; nombre?: string; nombre_normalizado?: string | null; activo?: boolean }) {
  const { data: res } = await api.put<Asignatura>(`/asignaturas/${id}`, data);
  return res;
}

export async function deleteAsignatura(id: number): Promise<void> {
  await api.delete(`/asignaturas/${id}`);
}

export async function fetchEstadosEstudiante(): Promise<{ id: number; nombre: string }[]> {
  const { data } = await api.get("/estudiantes/estados");
  return data;
}

export async function updateEstadoEstudiante(
  id: number,
  nombre: string
): Promise<{ id: number; nombre: string }> {
  const { data } = await api.put(`/estudiantes/estados/${id}`, { nombre });
  return data;
}

export async function fetchGeneros(): Promise<{ id: number; codigo: string; nombre: string }[]> {
  const { data } = await api.get("/estudiantes/catalogos/generos");
  return data;
}

export async function fetchPlanesPago(): Promise<{ id: number; codigo: string; nombre: string }[]> {
  const { data } = await api.get("/estudiantes/catalogos/planes-pago");
  return data;
}

export async function fetchTiposBeca(): Promise<{ id: number; codigo: string; nombre: string; porcentaje_descuento: number }[]> {
  const { data } = await api.get("/estudiantes/catalogos/tipos-beca");
  return data;
}

export async function createEstudiante(data: {
  cedula_identidad?: string | null;
  emision_ci?: string | null;
  extension_ci?: string | null;
  codigo_estudiante?: string | null;
  nombres: string;
  apellido_paterno?: string | null;
  apellido_materno?: string | null;
  genero_id?: number | null;
  telefono?: string | null;
  correo?: string | null;
  estado_estudiante_id?: number | null;
  observacion?: string | null;
  activo?: boolean;
  carrera_id?: number | null;
  fecha_inscripcion?: string | null;
  fecha_nacimiento?: string | null;
  gestion_ingreso?: string | null;
  trabaja?: boolean;
  lugar_trabajo?: string | null;
  horario_trabajo?: string | null;
  plan_pago_id?: number | null;
  direccion?: string | null;
  nombre_colegio?: string | null;
  tipo_colegio?: string | null;
  ciudad_colegio?: string | null;
  anio_bachiller?: number | null;
  anio_diploma?: number | null;
  es_bth?: boolean;
  apoderado_nombre?: string | null;
  apoderado_relacion?: string | null;
  apoderado_direccion?: string | null;
  apoderado_ci?: string | null;
  apoderado_telefono?: string | null;
  referencia_nombre_completo?: string | null;
  referencia_parentesco?: string | null;
  referencia_telefono?: string | null;
  correo_institucional?: string | null;
  turno_id?: number | null;
  periodo_ingreso_id?: number | null;
  tipo_inscripcion?: string | null;
  registrado_por_id?: number | null;
}): Promise<Estudiante> {
  const { data: res } = await api.post<Estudiante>("/estudiantes", data);
  return res;
}

export async function fetchRegistradores(): Promise<{ id: number; nombre_completo: string; rol_nombre?: string; rol_codigo?: string }[]> {
  const { data } = await api.get<{ id: number; nombre_completo: string; rol_nombre?: string; rol_codigo?: string }[]>("/estudiantes/catalogos/registradores");
  return data;
}

export async function downloadFichaInscripcionPdf(estudianteId: number, codigo?: string | null): Promise<void> {
  const response = await api.get(`/estudiantes/${estudianteId}/ficha-pdf`, {
    responseType: "blob",
  });
  const url = window.URL.createObjectURL(new Blob([response.data], { type: "application/pdf" }));
  const link = document.createElement("a");
  link.href = url;
  link.setAttribute("download", `Ficha_Inscripcion_${codigo || estudianteId}.pdf`);
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.URL.revokeObjectURL(url);
}

// ── DASHBOARD ACADÉMICO ────────────────────────────────────────────────────────
export interface DashboardAcademicoFiltrosData {
  modalidades: Array<{ id: number; codigo: string; nombre: string }>;
  periodos: Array<{ id: number; codigo: string; nombre: string; modalidad_academica_id: number; actual: boolean; activo?: boolean; modalidad_nombre?: string }>;
  carreras: Array<{ id: number; codigo: string; nombre: string }>;
}

export interface DashboardAcademicoKPIs {
  total_inscritos: number;
  total_abandonos: number;
  total_egresados: number;
  activos_al_cierre: number;
  carreras_con_estudiantes: number;
  variacion_inscritos_pct: number | null;
  descripcion_variacion: string;
}

export interface DashboardAcademicoCarreraItem {
  carrera_id: number;
  carrera_nombre: string;
  total_estudiantes: number;
}

export interface DashboardAcademicoEstadoItem {
  estado: string;
  cantidad: number;
  porcentaje: number;
  color: string;
}

export interface DashboardAcademicoEvolucionItem {
  periodo_id: number;
  periodo_nombre: string;
  periodo_codigo: string;
  modalidad: string;
  matriculados: number;
  abandonos: number;
  activos: number;
}

export interface DashboardAcademicoResumenData {
  generado_en: string;
  kpis: DashboardAcademicoKPIs;
  estudiantes_por_carrera: DashboardAcademicoCarreraItem[];
  distribucion_estado: DashboardAcademicoEstadoItem[];
  evolucion: DashboardAcademicoEvolucionItem[];
}

export interface DashboardAcademicoEstudianteItem {
  estudiante_id: number;
  nombre_completo: string;
  codigo_estudiante: string | null;
  cedula_identidad: string | null;
  carrera_id: number;
  carrera_nombre: string;
  periodo_id: number;
  periodo_nombre: string;
  turno_nombre?: string | null;
  numero_matricula?: string | null;
  fecha_matricula?: string | null;
  motivo_abandono?: string | null;
  fecha_abandono?: string | null;
  tipo_abandono?: string | null;
  estado_cierre?: string | null;
}

export interface DashboardAcademicoEstudiantesResult {
  items: DashboardAcademicoEstudianteItem[];
  total: number;
  page: number;
  page_size: number;
  total_pages: number;
}

export async function fetchDashboardAcademicoFiltros(): Promise<DashboardAcademicoFiltrosData> {
  const { data } = await api.get<DashboardAcademicoFiltrosData>("/reportes/dashboard-academico/filtros");
  return data;
}

export async function fetchDashboardAcademicoResumen(params?: {
  modalidad_id?: number | null;
  periodo_id?: number | null;
  periodo_ids?: number[] | null;
  carrera_id?: number | null;
  carrera_ids?: number[] | null;
}): Promise<DashboardAcademicoResumenData> {
  const q: Record<string, unknown> = {};
  if (params?.modalidad_id) q.modalidad_id = params.modalidad_id;
  if (params?.periodo_id)   q.periodo_id   = params.periodo_id;
  if (params?.periodo_ids)  q.periodo_ids  = params.periodo_ids;
  if (params?.carrera_id)   q.carrera_id   = params.carrera_id;
  if (params?.carrera_ids?.length) q.carrera_ids = params.carrera_ids;
  const { data } = await api.get<DashboardAcademicoResumenData>("/reportes/dashboard-academico/resumen", {
    params: q,
    paramsSerializer: { indexes: null },
  });
  return data;
}

export interface DashboardAcademicoComparativaCarrera {
  carrera_id: number;
  carrera_nombre: string;
  total_estudiantes: number;
  regulares?: number;
  becados?: number;
  congelados?: number;
  egresados?: number;
  activos: number;
  abandonos: number;
}

export interface DashboardAcademicoComparativaResponse {
  periodo_id?: number | null;
  carreras: DashboardAcademicoComparativaCarrera[];
}

export async function fetchDashboardAcademicoComparativaPeriodo(
  periodoId?: number | null,
  periodoIds?: number[] | null
): Promise<DashboardAcademicoComparativaResponse> {
  const q: Record<string, unknown> = {};
  if (periodoId) q.periodo_id = periodoId;
  if (periodoIds) q.periodo_ids = periodoIds;
  const { data } = await api.get<DashboardAcademicoComparativaResponse>(
    "/reportes/dashboard-academico/comparativa-periodo",
    { params: q, paramsSerializer: { indexes: null } }
  );
  return data;
}

export type TipoDashboardEstudiante =
  | "inscritos"
  | "abandonos"
  | "activos"
  | "egresados"
  | "congelados"
  | "retirados"
  | "inactivos"
  | "licencias";

export async function fetchDashboardAcademicoEstudiantes(params: {
  tipo: TipoDashboardEstudiante;
  modalidad_id?: number | null;
  periodo_id?: number | null;
  periodo_ids?: number[] | null;
  carrera_id?: number | null;
  carrera_ids?: number[] | null;
  search?: string;
  page?: number;
  page_size?: number;
}): Promise<DashboardAcademicoEstudiantesResult> {
  const q: Record<string, unknown> = { tipo: params.tipo };
  if (params.modalidad_id) q.modalidad_id = params.modalidad_id;
  if (params.periodo_id)   q.periodo_id   = params.periodo_id;
  if (params.periodo_ids)  q.periodo_ids  = params.periodo_ids;
  if (params.carrera_id)   q.carrera_id   = params.carrera_id;
  if (params.carrera_ids?.length) q.carrera_ids = params.carrera_ids;
  if (params.search)       q.search       = params.search;
  if (params.page)         q.page         = params.page;
  if (params.page_size)    q.page_size    = params.page_size;
  const { data } = await api.get<DashboardAcademicoEstudiantesResult>("/reportes/dashboard-academico/estudiantes", {
    params: q,
    paramsSerializer: { indexes: null },
  });
  return data;
}

export async function downloadDashboardAcademicoPdf(params: {
  tipo: TipoDashboardEstudiante;
  modalidad_id?: number | null;
  periodo_id?: number | null;
  periodo_ids?: number[] | null;
  carrera_id?: number | null;
  carrera_ids?: number[] | null;
  search?: string;
}): Promise<Blob> {
  const q: Record<string, unknown> = { tipo: params.tipo };
  if (params.modalidad_id) q.modalidad_id = params.modalidad_id;
  if (params.periodo_id)   q.periodo_id   = params.periodo_id;
  if (params.periodo_ids)  q.periodo_ids  = params.periodo_ids;
  if (params.carrera_id)   q.carrera_id   = params.carrera_id;
  if (params.carrera_ids?.length) q.carrera_ids = params.carrera_ids;
  if (params.search)       q.search       = params.search;
  const { data } = await api.get<Blob>("/reportes/dashboard-academico/exportar-pdf", {
    params: q,
    paramsSerializer: { indexes: null },
    responseType: "blob",
  });
  return data;
}

export async function downloadDashboardAcademicoExcel(params: {
  tipo: TipoDashboardEstudiante;
  modalidad_id?: number | null;
  periodo_id?: number | null;
  periodo_ids?: number[] | null;
  carrera_id?: number | null;
  carrera_ids?: number[] | null;
  search?: string;
}): Promise<Blob> {
  const q: Record<string, unknown> = { tipo: params.tipo };
  if (params.modalidad_id) q.modalidad_id = params.modalidad_id;
  if (params.periodo_id)   q.periodo_id   = params.periodo_id;
  if (params.periodo_ids)  q.periodo_ids  = params.periodo_ids;
  if (params.carrera_id)   q.carrera_id   = params.carrera_id;
  if (params.carrera_ids?.length) q.carrera_ids = params.carrera_ids;
  if (params.search)       q.search       = params.search;
  const { data } = await api.get<Blob>("/reportes/dashboard-academico/exportar-excel", {
    params: q,
    paramsSerializer: { indexes: null },
    responseType: "blob",
  });
  return data;
}

export async function downloadReporteAsistenciasPdf(params?: {
  periodo_id?: number | null;
  carrera_id?: number | null;
}): Promise<Blob> {
  const q: Record<string, unknown> = {};
  if (params?.periodo_id) q.periodo_id = params.periodo_id;
  if (params?.carrera_id) q.carrera_id = params.carrera_id;
  const { data } = await api.get<Blob>("/reportes/asistencias/pdf", { params: q, responseType: "blob" });
  return data;
}


export async function updateEstudiante(id: number, data: {
  cedula_identidad?: string | null;
  emision_ci?: string | null;
  extension_ci?: string | null;
  codigo_estudiante?: string | null;
  nombres?: string;
  apellido_paterno?: string | null;
  apellido_materno?: string | null;
  genero_id?: number | null;
  telefono?: string | null;
  correo?: string | null;
  correo_institucional?: string | null;
  estado_estudiante_id?: number;
  observacion?: string | null;
  activo?: boolean;
  trabaja?: boolean;
  lugar_trabajo?: string | null;
  horario_trabajo?: string | null;
  plan_pago_id?: number | null;
  carrera_id?: number | null;
  fecha_nacimiento?: string | null;
  fecha_inscripcion?: string | null;
  gestion_ingreso?: string | null;
  direccion?: string | null;
  nombre_colegio?: string | null;
  tipo_colegio?: string | null;
  ciudad_colegio?: string | null;
  anio_bachiller?: number | null;
  anio_diploma?: number | null;
  es_bth?: boolean;
  apoderado_nombre?: string | null;
  apoderado_relacion?: string | null;
  apoderado_direccion?: string | null;
  apoderado_ci?: string | null;
  apoderado_telefono?: string | null;
  referencia_nombre_completo?: string | null;
  referencia_parentesco?: string | null;
  referencia_telefono?: string | null;
  turno_id?: number | null;
  periodo_ingreso_id?: number | null;
  tipo_inscripcion?: string | null;
  registrado_por_id?: number | null;
}): Promise<Estudiante> {
  const { data: res } = await api.put<Estudiante>(`/estudiantes/${id}`, data);
  return res;
}

export async function cambiarEstadoEstudiante(
  estudianteId: number,
  estadoEstudianteId: number,
  extra?: { causa?: string | null; observacion?: string | null; documento_url?: string | null },
): Promise<Estudiante> {
  const { data } = await api.patch<Estudiante>(`/estudiantes/${estudianteId}/estado`, {
    estado_estudiante_id: estadoEstudianteId,
    causa: extra?.causa ?? null,
    observacion: extra?.observacion ?? null,
    documento_url: extra?.documento_url ?? null,
  });
  return data;
}

export interface RegistrarAbandonoPayload {
  estudiante_id: number;
  inscripcion_id?: number | null;
  motivo_abandono_id?: number | null;
  fecha_abandono: string;
  observacion?: string | null;
  tipo_abandono?: "MATERIA" | "INSTITUCIONAL";
}

export async function registrarAbandonoEstudiante(payload: RegistrarAbandonoPayload): Promise<any> {
  const { data } = await api.post("/abandonos", payload);
  return data;
}

export async function cambiarEstadoEstudiantesLote(payload: {
  estudiante_ids?: number[];
  estado_estudiante_id: number;
  estado_origen_id?: number | null;
}): Promise<{ ok: boolean; total_actualizados: number; nuevo_estado: string; mensaje: string }> {
  const { data } = await api.patch<{ ok: boolean; total_actualizados: number; nuevo_estado: string; mensaje: string }>(
    "/estudiantes/cambiar-estado-lote",
    payload
  );
  return data;
}

export type ImportacionEstudiantesResult = {
  ok: boolean;
  total: number;
  creados: number;
  omitidos: number;
  errores: string[];
};

export async function descargarFormatoEstudiantes(): Promise<Blob> {
  const { data } = await api.get<Blob>("/estudiantes/formato-excel", {
    responseType: "blob",
  });
  return data;
}

export async function exportarEstudiantesExcel(filters?: {
  search?: string;
  estado_estudiante_id?: number | null;
  genero_id?: number | null;
  activo?: boolean | null;
  ci_duplicado?: boolean | null;
}): Promise<Blob> {
  const { data } = await api.get<Blob>("/estudiantes/exportar-excel", {
    responseType: "blob",
    params: {
      search: filters?.search?.trim() || undefined,
      estado_estudiante_id: filters?.estado_estudiante_id ?? undefined,
      genero_id: filters?.genero_id ?? undefined,
      activo: filters?.activo ?? undefined,
      ci_duplicado: filters?.ci_duplicado ?? undefined,
    },
  });
  return data;
}

export async function importarEstudiantesExcel(file: File): Promise<ImportacionEstudiantesResult> {
  const formData = new FormData();
  formData.append("file", file);
  const { data } = await api.post<ImportacionEstudiantesResult>("/estudiantes/importar-excel", formData, {
    timeout: 300000,
  });
  return data;
}

export interface ProgresoImportacionEstudiante {
  tipo: "inicio" | "progreso" | "fin" | "error";
  total?: number;
  actual?: number;
  estudiante?: string;
  ci?: string;
  exito?: boolean;
  creados?: number;
  omitidos?: number;
  error?: string;
  resultado?: ImportacionEstudiantesResult;
}

export async function importarEstudiantesExcelStream(
  file: File,
  onProgreso: (p: ProgresoImportacionEstudiante) => void
): Promise<ImportacionEstudiantesResult> {
  const formData = new FormData();
  formData.append("file", file);

  const token = localStorage.getItem(TOKEN_KEY);
  const response = await fetch(`${API_URL}/estudiantes/importar-excel-progreso`, {
    method: "POST",
    headers: {
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: formData,
  });

  if (!response.ok) {
    let errorMsg = "No se pudo iniciar la importación del archivo.";
    try {
      const errJson = await response.json();
      errorMsg = errJson.detail || errorMsg;
    } catch {
      // ignore
    }
    throw new Error(errorMsg);
  }

  const reader = response.body?.getReader();
  if (!reader) {
    throw new Error("El navegador no soporta lectura de flujo en tiempo real.");
  }

  const decoder = new TextDecoder("utf-8");
  let buffer = "";
  let resultadoFinal: ImportacionEstudiantesResult | null = null;

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split("\n");
    buffer = lines.pop() ?? "";

    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed) continue;
      try {
        const item = JSON.parse(trimmed) as ProgresoImportacionEstudiante;
        onProgreso(item);
        if (item.tipo === "fin" && item.resultado) {
          resultadoFinal = item.resultado;
        } else if (item.tipo === "error" && item.error) {
          throw new Error(item.error);
        }
      } catch (err: any) {
        if (err.message && err.message.startsWith("Error general")) {
          throw err;
        }
      }
    }
  }

  if (buffer.trim()) {
    try {
      const item = JSON.parse(buffer.trim()) as ProgresoImportacionEstudiante;
      onProgreso(item);
      if (item.tipo === "fin" && item.resultado) {
        resultadoFinal = item.resultado;
      }
    } catch {
      // ignore
    }
  }

  if (!resultadoFinal) {
    throw new Error("No se recibió la confirmación final de la importación.");
  }

  return resultadoFinal;
}

export async function fetchBecaActiva(estudianteId: number): Promise<{
  id: number;
  tipo_beca_id: number;
  tipo_beca_nombre: string;
  porcentaje_real: number;
  condicion?: string | null;
  documento_url?: string | null;
  documento_pendiente?: boolean;
  carrera_nombre?: string | null;
} | null> {
  try {
    const { data } = await api.get(`/estudiantes/${estudianteId}/beca-activa`);
    return data;
  } catch {
    return null;
  }
}

export async function upsertBecaActiva(estudianteId: number, tipoBecaId: number, porcentaje?: number): Promise<void> {
  await api.put(`/estudiantes/${estudianteId}/beca-activa`, { tipo_beca_id: tipoBecaId, porcentaje_real: porcentaje });
}

export async function deleteBecaActiva(estudianteId: number, forzar = false): Promise<void> {
  await api.delete(`/estudiantes/${estudianteId}/beca-activa`, {
    params: forzar ? { forzar: true } : undefined,
  });
}

export async function uploadBecaActivaDocumento(
  estudianteId: number,
  file: File,
): Promise<{ ok: boolean; url: string }> {
  const fd = new FormData();
  fd.append("file", file);
  const { data } = await api.post<{ ok: boolean; url: string }>(
    `/estudiantes/${estudianteId}/beca-activa/documento`,
    fd,
  );
  return data;
}

export async function reinscribirEstudiante(id: number, data: {
  nombres?: string;
  apellido_paterno?: string | null;
  apellido_materno?: string | null;
  cedula_identidad?: string | null;
  emision_ci?: string | null;
  extension_ci?: string | null;
  fecha_nacimiento?: string | null;
  telefono?: string | null;
  correo?: string | null;
  genero_id?: number | null;
  direccion?: string | null;
  trabaja?: boolean;
  lugar_trabajo?: string | null;
  horario_trabajo?: string | null;
  nombre_colegio?: string | null;
  tipo_colegio?: string | null;
  ciudad_colegio?: string | null;
  anio_bachiller?: number | null;
  anio_diploma?: number | null;
  es_bth?: boolean;
  apoderado_nombre?: string | null;
  apoderado_relacion?: string | null;
  apoderado_direccion?: string | null;
  apoderado_ci?: string | null;
  apoderado_telefono?: string | null;
  referencia_nombre_completo?: string | null;
  referencia_parentesco?: string | null;
  referencia_telefono?: string | null;
  estado_estudiante_id?: number | null;
  carrera_id?: number | null;
  plan_pago_id?: number | null;
  observacion?: string | null;
  activo?: boolean;
  turno_id?: number | null;
  periodo_ingreso_id?: number | null;
  tipo_inscripcion?: string | null;
}): Promise<Estudiante> {
  const { data: res } = await api.patch<Estudiante>(`/estudiantes/${id}/reinscripcion`, data);
  return res;
}

export async function fetchEstudiantesCatalogoTurnos(): Promise<CatalogoItem[]> {
  const { data } = await api.get<CatalogoItem[]>("/estudiantes/catalogos/turnos");
  return data;
}

export async function fetchEstudiantesCatalogoPeriodos(): Promise<CatalogoItem[]> {
  const { data } = await api.get<CatalogoItem[]>("/estudiantes/catalogos/periodos");
  return data;
}

export async function uploadFotoEstudiante(
  estudianteId: number,
  tipo: "ci" | "diploma" | "perfil" | "beca",
  file: File,
): Promise<{ url: string; tipo: string }> {
  const formData = new FormData();
  formData.append("file", file);
  const { data } = await api.post(`/estudiantes/${estudianteId}/fotos?tipo=${tipo}`, formData, {
    headers: { "Content-Type": "multipart/form-data" },
  });
  return data;
}

export async function fetchFotosEstudiante(
  estudianteId: number
): Promise<{ ci: string | null; diploma: string | null; perfil: string | null; beca?: string | null }> {
  const { data } = await api.get<{ ci: string | null; diploma: string | null; perfil: string | null; beca?: string | null }>(
    `/estudiantes/${estudianteId}/fotos`
  );
  return data;
}

export interface BecaEstudiante {
  id: number;
  estudiante_id: number;
  condicion: "BECADO" | "BECADO_INSTITUCIONAL" | string;
  tipo_beca_id?: number | null;
  tipo_beca_nombre?: string | null;
  porcentaje_real?: number | null;
  porcentaje_descuento?: number | null;
  carrera_id?: number | null;
  carrera_nombre?: string | null;
  periodo_academico_id?: number | null;
  periodo_nombre?: string | null;
  documento_url?: string | null;
  documento_pendiente: boolean;
  observacion?: string | null;
  version?: number;
  activo?: boolean;
}

export async function crearBecaEstudiante(
  estudianteId: number,
  payload: {
    condicion: "BECADO" | "BECADO_INSTITUCIONAL";
    carrera_id?: number | null;
    periodo_academico_id?: number | null;
    documento_url?: string | null;
    documento_pendiente?: boolean;
    observacion?: string | null;
  },
): Promise<BecaEstudiante> {
  const { data } = await api.post<BecaEstudiante>(`/estudiantes/${estudianteId}/beca`, payload);
  return data;
}

export async function actualizarBecaDocumento(
  estudianteId: number,
  becaId: number,
  payload: { documento_url?: string | null; documento_pendiente?: boolean; observacion?: string | null },
): Promise<BecaEstudiante> {
  const { data } = await api.patch<BecaEstudiante>(`/estudiantes/${estudianteId}/beca/${becaId}`, payload);
  return data;
}

export async function fetchBecaEstudianteCaja(estudianteId: number): Promise<BecaEstudiante | null> {
  const { data } = await api.get<BecaEstudiante | null>(`/cajera/estudiantes/${estudianteId}/beca`);
  return data ?? null;
}

export async function deleteEstudiante(id: number): Promise<void> {
  await api.delete(`/estudiantes/${id}`);
}

export async function limpiarTodosDatosEstudiantes(): Promise<{
  ok: boolean;
  mensaje: string;
  eliminados: Record<string, number>;
}> {
  const { data } = await api.delete("/estudiantes/limpiar-datos", { params: { confirmar: true } });
  return data;
}

// ── tipos locales ────────────────────────────────────────────────────────────
// BUG E FIX: CatalogoItem ya viene del import de ../types/api — eliminada la
// redeclaración local que causaba "Duplicate identifier 'CatalogoItem'" en TS.
export type EstudianteDropdownItem = {
  id: number;
  nombre_completo: string;
  cedula_identidad: string | null;
  codigo_estudiante?: string | null;
  foto_perfil_url?: string | null;
  estado_estudiante?: string | null;
  carrera_nombre?: string | null;
};
export type FichaMatriculaBeca = {
  id: number;
  tipo_beca_id: number;
  tipo_beca_nombre: string;
  tipo_beca_codigo?: string | null;
  condicion: string;
  porcentaje_real: number;
  carrera_id?: number | null;
  carrera_nombre?: string | null;
  periodo_academico_id?: number | null;
  periodo_nombre?: string | null;
  observacion?: string | null;
  documento_url?: string | null;
  carta_respaldo_url?: string | null;
  documento_pendiente: boolean;
  version?: number;
  creado_en?: string | null;
  aplicada_en_plan?: boolean;
};
export type FichaMatriculaMateria = {
  inscripcion_id: number;
  oferta_asignatura_id: number;
  asignatura_id: number;
  asignatura_codigo: string;
  asignatura_nombre: string;
  nivel_nombre: string;
  turno_nombre: string;
  grupo_codigo: string;
  nota_final: number | null;
  tipo_nota: string | null;
  aprobado: boolean | null;
  estado: string;
};
export type FichaMatriculaResumen = {
  total_materias: number;
  con_nota: number;
  aprobadas: number;
  reprobadas: number;
  sin_nota: number;
  promedio: number | null;
  estado_gestion: string;
};
export type FichaMatriculaCarrera = {
  carrera_id: number | null;
  carrera_nombre: string;
  materias: FichaMatriculaMateria[];
  resumen: FichaMatriculaResumen;
};
export type FichaMatriculaGestion = {
  periodo_id: number;
  periodo_codigo: string;
  periodo_nombre: string;
  periodo_activo: boolean;
  periodo_actual: boolean;
  fecha_inicio: string | null;
  fecha_fin: string | null;
  carreras: FichaMatriculaCarrera[];
  resumen: FichaMatriculaResumen;
};
export type FichaMatriculaEstudiante = {
  estudiante: {
    id: number;
    nombre_completo: string;
    cedula_identidad: string | null;
    codigo_estudiante: string | null;
    carrera_id: number | null;
    carrera_nombre: string | null;
    estado_codigo: string | null;
    estado_estudiante: string | null;
  };
  es_becado: boolean;
  condicion: string;
  beca: FichaMatriculaBeca | null;
  gestiones: FichaMatriculaGestion[];
  total_gestiones: number;
};
export type CarreraActivaItem = {
  id: number;
  codigo: string;
  nombre: string;
  facultad: string | null;
  modalidad: string | null;
  total_materias: number;
  niveles: { id: number; nombre: string; total_materias: number }[];
};
export type InscribirMatriculaPayload = {
  estudiante_id: number;
  carrera_id: number;
  periodo_academico_id: number;
  asignatura_ids: number[];
  nivel_academico_id?: number | null;
  turno_id?: number | null;
  grupo_id?: number | null;
  fecha_matricula?: string | null;
  observacion?: string | null;
  selecciones?: { asignatura_id: number; horario_ids: number[] }[];
};
export type InscribirMatriculaResponse = {
  ok: boolean;
  matriculacion_id: number;
  numero_matricula: string;
  creadas: number;
  omitidas: number;
  estudiante: {
    id: number;
    nombre_completo: string;
    cedula_identidad: string | null;
    codigo_estudiante: string | null;
  };
  carrera: { id: number; nombre: string; codigo: string };
  periodo: { id: number; nombre: string };
  materias: {
    asignatura_id: number;
    codigo: string;
    nombre: string;
    nivel: string | null;
    horas: number;
  }[];
};
type OfertaDropdownItem = { id: number; label: string };
type MatriculacionCreatePayload = {
  estudiante_id: number;
  oferta_asignatura_id: number;
  estado_inscripcion_id?: number | null;
  fecha_inscripcion?: string | null;
  codigo_estudiante_origen?: string | null;
  cedula_identidad_origen?: string | null;
  observacion?: string | null;
};
type MatriculacionUpdatePayload = {
  estado_inscripcion_id?: number | null;
  fecha_inscripcion?: string | null;
  codigo_estudiante_origen?: string | null;
  cedula_identidad_origen?: string | null;
  observacion?: string | null;
  activo?: boolean | null;
};
type OkResponse = { ok: boolean; error?: string };

// ── Matriculaciones ──────────────────────────────────────────────────────────
export async function fetchEstadosInscripcion(): Promise<CatalogoItem[]> {
  const { data } = await api.get<CatalogoItem[]>("/matriculaciones/catalogos/estados");
  return data;
}

export async function fetchEstudiantesDropdown(q = ""): Promise<EstudianteDropdownItem[]> {
  const { data } = await api.get<EstudianteDropdownItem[]>("/matriculaciones/catalogos/estudiantes", { params: { q } });
  return data;
}

export async function fetchFichaMatriculaEstudiante(estudianteId: number): Promise<FichaMatriculaEstudiante> {
  const { data } = await api.get<FichaMatriculaEstudiante>(
    `/matriculaciones/estudiantes/${estudianteId}/ficha-matricula`,
  );
  return data;
}

export async function fetchCarrerasPorEstudiante(estudianteId: number): Promise<CarreraEstudiante[]> {
  const { data } = await api.get<CarreraEstudiante[]>("/matriculaciones/catalogos/carreras-por-estudiante", {
    params: { estudiante_id: estudianteId },
  });
  return data;
}

export async function fetchCarrerasActivas(): Promise<CarreraActivaItem[]> {
  const { data } = await api.get<CarreraActivaItem[]>("/matriculaciones/catalogos/carreras-activas");
  return data;
}

export async function inscribirMatricula(
  payload: InscribirMatriculaPayload,
): Promise<InscribirMatriculaResponse> {
  const { data } = await api.post<InscribirMatriculaResponse>("/matriculaciones/inscribir", payload);
  return data;
}

export async function downloadKardexPdf(matriculacionId: number, numero?: string | null): Promise<void> {
  const { data } = await api.get<Blob>(`/matriculaciones/${matriculacionId}/kardex-pdf`, {
    responseType: "blob",
  });
  const href = URL.createObjectURL(new Blob([data as BlobPart], { type: "application/pdf" }));
  const anchor = document.createElement("a");
  anchor.href = href;
  anchor.download = `Programacion_Estudiantil_${numero || matriculacionId}.pdf`;
  anchor.click();
  URL.revokeObjectURL(href);
}

export async function fetchOfertaParaMatricular(
  estudianteId: number,
  carreraId: number | null,
  turnoId?: number | null,
  grupoId?: number | null,
): Promise<OfertaParaMatricular[]> {
  const params: Record<string, unknown> = { estudiante_id: estudianteId };
  if (carreraId !== null) params.carrera_id = carreraId;
  if (turnoId != null) params.turno_id = turnoId;
  if (grupoId != null) params.grupo_id = grupoId;
  const { data } = await api.get<OfertaParaMatricular[]>("/matriculaciones/oferta-para-matricular", { params });
  return data;
}

export async function fetchOfertasDropdown(): Promise<OfertaDropdownItem[]> {
  const { data } = await api.get<OfertaDropdownItem[]>("/matriculaciones/catalogos/ofertas");
  return data;
}

export async function createMatriculacion(payload: MatriculacionCreatePayload): Promise<OkResponse> {
  const { data } = await api.post<OkResponse>("/matriculaciones", payload);
  return data;
}

export async function updateMatriculacion(id: number, payload: MatriculacionUpdatePayload): Promise<OkResponse> {
  const { data } = await api.put<OkResponse>(`/matriculaciones/${id}`, payload);
  return data;
}

export async function deleteMatriculacion(id: number): Promise<OkResponse> {
  const { data } = await api.delete<OkResponse>(`/matriculaciones/${id}`);
  return data;
}

export async function limpiarTodasMatriculaciones(): Promise<{
  mensaje: string;
  eliminados: {
    inscripciones: number;
    matriculaciones: number;
    detalle_asistencia: number;
    sesiones_asistencia?: number;
    notas_finales?: number;
    estudiante_carreras: number;
  };
  estudiantes_actualizados: number;
}> {
  const { data } = await api.delete("/matriculaciones/limpiar-todas", {
    params: { confirmar: true },
  });
  return data;
}

// ── Asistencia manual (Secretaría) ──────────────────────────────────────────
export async function fetchCarrerasLista(
  facultad_id?: number | null,
  filtros?: { modalidad_academica_id?: number | null; periodo_id?: number | null }
): Promise<Carrera[]> {
  const { data } = await api.get<PaginatedResponse<Carrera>>("/carreras", {
    params: {
      page: 1,
      page_size: 100,
      ...(facultad_id ? { facultad_id } : {}),
      ...(filtros?.periodo_id ? { periodo_id: filtros.periodo_id } : {}),
      ...(filtros?.modalidad_academica_id ? { modalidad_academica_id: filtros.modalidad_academica_id } : {}),
    },
  });
  return data.items;
}

export async function fetchFacultadesLista(): Promise<Facultad[]> {
  const { data } = await api.get<PaginatedResponse<Facultad>>("/facultades", {
    params: { page: 1, page_size: 100, solo_activas: true },
  });
  return data.items;
}

export async function fetchModalidadesLista(): Promise<Modalidad[]> {
  const { data } = await api.get<Modalidad[]>("/periodos-academicos/modalidades");
  return data;
}

export async function fetchOfertasPorCarrera(
  carrera_id: number | null,
  periodo_id?: number | null,
): Promise<OfertaAsignaturaResumen[]> {
  const params: Record<string, unknown> = { page_size: 300 };
  if (carrera_id === null) {
    params.cursos_libres = true;
  } else {
    params.carrera_id = carrera_id;
  }
  if (periodo_id) {
    params.periodo_academico_id = periodo_id;
  } else {
    params.activo = true;
  }
  const { data } = await api.get<OfertaAsignaturaResumen[] | PaginatedResponse<OfertaAsignaturaResumen>>("/oferta-asignaturas", {
    params,
  });
  if (Array.isArray(data)) return data;
  if (data && Array.isArray((data as PaginatedResponse<OfertaAsignaturaResumen>).items)) {
    return (data as PaginatedResponse<OfertaAsignaturaResumen>).items;
  }
  return [];
}

export async function fetchSesionesPorOferta(
  oferta_asignatura_id: number,
  sinAsistencia = false,
): Promise<SesionResumen[]> {
  const { data } = await api.get<SesionResumen[]>("/sesiones", {
    params: {
      oferta_asignatura_id,
      ...(sinAsistencia ? { sin_asistencia: true } : {}),
    },
  });
  return Array.isArray(data) ? data : [];
}

export async function fetchAlumnosPorSesion(sesion_id: number): Promise<AlumnoParaSesion[]> {
  const { data } = await api.get<AlumnoParaSesion[]>(`/sesiones/${sesion_id}/alumnos`);
  return Array.isArray(data) ? data : [];
}

export async function fetchSesionHoy(oferta_asignatura_id: number): Promise<SesionResumen> {
  const { data } = await api.get<SesionResumen>("/sesiones/hoy", {
    params: { oferta_asignatura_id },
  });
  return data;
}

export async function guardarAsistenciaDocente(
  sesion_id: number,
  items: { inscripcion_id: number; estudiante_id: number; estado_asistencia_id: number; observacion?: string | null }[],
  observacion_general?: string | null,
): Promise<SesionResumen> {
  const { data } = await api.post<SesionResumen>(`/sesiones/${sesion_id}/guardar-docente`, {
    items,
    observacion_general,
  });
  return data;
}

export async function confirmarAsistenciaAsistente(
  sesion_id: number,
  payload: {
    docente_asistio: boolean;
    observacion_asistente?: string | null;
    rectificaciones?: { inscripcion_id: number; estudiante_id: number; nuevo_estado_id: number; observacion?: string | null }[];
  },
): Promise<SesionResumen> {
  const { data } = await api.post<SesionResumen>(`/sesiones/${sesion_id}/confirmar-asistente`, {
    docente_asistio: payload.docente_asistio,
    observacion_asistente: payload.observacion_asistente,
    rectificaciones: payload.rectificaciones || [],
  });
  return data;
}

export async function fetchLicencias(params?: { estudiante_id?: number; fecha?: string }): Promise<LicenciaEstudiante[]> {
  const { data } = await api.get<LicenciaEstudiante[]>("/sesiones/licencias", { params });
  return Array.isArray(data) ? data : [];
}

export async function crearLicencia(payload: {
  estudiante_id: number;
  fecha_inicio: string;
  fecha_fin: string;
  motivo: string;
  documento_adjunto?: string | null;
  estado_anterior_id?: number | null;
  actualizar_estado?: boolean;
}): Promise<LicenciaEstudiante> {
  const { data } = await api.post<LicenciaEstudiante>("/sesiones/licencias", payload);
  return data;
}

export async function actualizarLicencia(
  licenciaId: number,
  payload: { fecha_inicio: string; fecha_fin: string; motivo?: string | null },
): Promise<LicenciaEstudiante> {
  const { data } = await api.patch<LicenciaEstudiante>(`/sesiones/licencias/${licenciaId}`, payload);
  return data;
}

export interface RegistroEstadoEstudiante {
  id: string;
  tipo: "LICENCIA" | "LICENCIA_SIN_FECHAS" | "CAMBIO_ESTADO";
  estudiante_id: number;
  estudiante_nombre: string;
  cedula_identidad?: string | null;
  codigo_estudiante?: string | null;
  fecha?: string | null;
  fecha_inicio?: string | null;
  fecha_fin?: string | null;
  retorno?: string | null;
  estado_licencia?: string | null;
  motivo?: string | null;
  activo?: boolean;
  documento_url?: string | null;
  usuario_nombre?: string | null;
  estado_anterior_codigo?: string | null;
  estado_anterior_nombre?: string | null;
  estado_nuevo_codigo?: string | null;
  estado_nuevo_nombre?: string | null;
  estado_actual_codigo?: string | null;
  estado_actual_nombre?: string | null;
  causa?: string | null;
  observacion?: string | null;
  licencia_id?: number | null;
  es_editable?: boolean;
}

export async function fetchRegistrosEstado(params?: {
  estudiante_id?: number | null;
  limit?: number;
}): Promise<RegistroEstadoEstudiante[]> {
  const query: Record<string, string | number> = { limit: params?.limit ?? 30 };
  if (params?.estudiante_id) query.estudiante_id = params.estudiante_id;
  const { data } = await api.get<RegistroEstadoEstudiante[]>("/estudiantes/estado-registros", { params: query });
  return Array.isArray(data) ? data : [];
}

export async function anularLicencia(licencia_id: number): Promise<void> {
  await api.delete(`/sesiones/licencias/${licencia_id}`);
}

export async function fetchEstadosAsistencia(): Promise<EstadoAsistencia[]> {
  const { data } = await api.get<EstadoAsistencia[]>("/asistencias/estados");
  return data;
}

export async function registrarAsistencia(payload: {
  sesion_asistencia_id: number;
  estudiante_id: number;
  estado_asistencia_id: number | null;
  observacion?: string | null;
}): Promise<OkResponse> {
  try {
    const res = await api.post("/asistencias", payload);
    const data = res.data as { ok?: boolean; error?: string };
    if (data?.ok === false) {
      return { ok: false, error: data.error ?? "Error al registrar asistencia." };
    }
    return { ok: true };
  } catch (e: unknown) {
    const status = (e as { response?: { status?: number } })?.response?.status;
    if (status === 401) throw e;
    const msg = (e as { response?: { data?: { detail?: string } } })?.response?.data?.detail;
    return { ok: false, error: msg ?? "Error al registrar asistencia." };
  }
}

// ── Docentes ─────────────────────────────────────────────────────────────────
export async function fetchDocentes(params: { page: number; pageSize: number; search?: string }) {
  const { data } = await api.get<PaginatedResponse<Docente>>("/docentes", {
    params: { page: params.page, page_size: params.pageSize, search: params.search?.trim() || undefined },
  });
  return data;
}

export async function createDocente(data: {
  codigo_docente?: string | null;
  nombres: string;
  apellidos: string;
  cedula_identidad?: string | null;
  emision_ci?: string | null;
  phone?: string | null;
  correo?: string | null;
  profesion?: string | null;
  nombre_usuario: string;
  password: string;
}): Promise<Docente> {
  const { data: res } = await api.post<Docente>("/docentes", data);
  return res;
}

export async function updateDocente(id: number, data: {
  codigo_docente?: string | null;
  nombres?: string;
  apellidos?: string;
  cedula_identidad?: string | null;
  emision_ci?: string | null;
  phone?: string | null;
  correo?: string | null;
  profesion?: string | null;
  activo?: boolean;
}): Promise<Docente> {
  const { data: res } = await api.put<Docente>(`/docentes/${id}`, data);
  return res;
}

export type ImportacionDocentesResult = {
  ok: boolean;
  total: number;
  creados: number;
  omitidos: number;
  errores: string[];
};

export async function descargarFormatoDocentes(): Promise<Blob> {
  const { data } = await api.get<Blob>("/docentes/formato-excel", {
    responseType: "blob",
  });
  return data;
}

export async function exportarDocentesExcel(): Promise<Blob> {
  const { data } = await api.get<Blob>("/docentes/exportar-excel", {
    responseType: "blob",
  });
  return data;
}

export async function importarDocentesExcel(file: File): Promise<ImportacionDocentesResult> {
  const formData = new FormData();
  formData.append("file", file);
  const { data } = await api.post<ImportacionDocentesResult>("/docentes/importar-excel", formData, {
    timeout: 180000,
  });
  return data;
}

export async function deleteDocente(id: number): Promise<void> {
  await api.delete(`/docentes/${id}`);
}

export async function cambiarUsuarioDocente(id: number, nuevo_usuario: string): Promise<void> {
  await api.post(`/docentes/${id}/cambiar-usuario`, { nuevo_usuario });
}

export interface CredencialesDocente {
  docente_id: number;
  nombre_completo: string;
  usuario: string;
  correo: string | null;
  password_es_inicial: boolean;
  password_visible: string | null;
}

export async function fetchCredencialesDocente(id: number): Promise<CredencialesDocente> {
  const { data } = await api.get<CredencialesDocente>(`/docentes/${id}/credenciales`);
  return data;
}

export async function cambiarPasswordDocente(id: number, nueva_password: string): Promise<void> {
  await api.post(`/docentes/${id}/reset-password`, { nueva_password });
}

export async function sincronizarDocentes(): Promise<{ sincronizados: number; mensaje: string }> {
  const { data } = await api.post<{ sincronizados: number; mensaje: string }>("/docentes/sincronizar");
  return data;
}

export async function eliminarTodosLosDocentes(): Promise<{ ok: boolean; eliminados_docentes: number; eliminados_usuarios: number; mensaje: string }> {
  const { data } = await api.delete<{ ok: boolean; eliminados_docentes: number; eliminados_usuarios: number; mensaje: string }>("/docentes/eliminar-todos");
  return data;
}

// ── Períodos Académicos ───────────────────────────────────────────────────────
export async function fetchModalidades(): Promise<Modalidad[]> {
  const { data } = await api.get<Modalidad[]>("/periodos-academicos/modalidades");
  return data;
}

export async function fetchPeriodos(params: { page: number; pageSize: number; search?: string }) {
  const { data } = await api.get<PaginatedResponse<PeriodoAcademico>>("/periodos-academicos", {
    params: { page: params.page, page_size: params.pageSize, search: params.search?.trim() || undefined },
  });
  return data;
}

export async function createPeriodo(data: {
  codigo: string;
  nombre: string;
  modalidad_academica_id?: number | null;
  fecha_inicio?: string | null;
  fecha_fin?: string | null;
  actual?: boolean;
}): Promise<PeriodoAcademico> {
  const { data: res } = await api.post<PeriodoAcademico>("/periodos-academicos", data);
  return res;
}

export async function updatePeriodo(id: number, data: {
  codigo?: string;
  nombre?: string;
  modalidad_academica_id?: number | null;
  fecha_inicio?: string | null;
  fecha_fin?: string | null;
  actual?: boolean;
  activo?: boolean;
}): Promise<{ ok: boolean }> {
  const { data: res } = await api.put<{ ok: boolean }>(`/periodos-academicos/${id}`, data);
  return res;
}

export async function deletePeriodo(id: number): Promise<{ ok: boolean }> {
  const { data: res } = await api.delete<{ ok: boolean }>(`/periodos-academicos/${id}`);
  return res;
}

export async function establecerPeriodoActual(id: number): Promise<PeriodoAcademico> {
  const { data: res } = await api.post<PeriodoAcademico>(`/periodos-academicos/${id}/establecer-actual`);
  return res;
}

export async function limpiarPlanificacionPeriodo(id: number): Promise<{ ok: boolean; mensaje: string }> {
  const { data: res } = await api.delete<{ ok: boolean; mensaje: string }>(`/periodos-academicos/${id}/planificacion`);
  return res;
}

export async function limpiarTodosLosPeriodos(): Promise<{ ok: boolean; eliminados: number; mensaje: string }> {
  const { data: res } = await api.delete<{ ok: boolean; eliminados: number; mensaje: string }>(`/periodos-academicos/limpiar-todos`);
  return res;
}

export interface CarreraCierreResumen {
  carrera_nombre: string;
  total: number;
  inscritos: number;
  abandonos: number;
  congelados: number;
  egresados: number;
  otros: number;
}

export interface TurnoGrupoCierreResumen {
  carrera_nombre: string;
  turno_nombre: string;
  grupo_codigo: string;
  total: number;
}

export interface ResumenCierrePeriodo {
  periodo_id: number;
  periodo_codigo: string;
  periodo_nombre: string;
  activo: boolean;
  actual: boolean;
  total_inscriptos: number;
  total_otros_estados: number;
  total_abandonos?: number;
  total_congelados?: number;
  total_egresados?: number;
  total_estudiantes: number;
  carreras?: CarreraCierreResumen[];
  turnos_grupos?: TurnoGrupoCierreResumen[];
}

export async function fetchResumenCierrePeriodo(id: number): Promise<ResumenCierrePeriodo> {
  const { data } = await api.get<ResumenCierrePeriodo>(`/periodos-academicos/${id}/resumen-cierre`);
  return data;
}

export async function descargarReporteCierrePeriodoPdf(id: number): Promise<Blob> {
  const { data } = await api.get<Blob>(`/periodos-academicos/${id}/reporte-cierre-pdf`, {
    responseType: "blob",
  });
  return data;
}

export async function descargarReporteRendimientoPeriodoPdf(id: number): Promise<Blob> {
  const { data } = await api.get<Blob>(`/periodos-academicos/${id}/reporte-rendimiento-pdf`, {
    responseType: "blob",
  });
  return data;
}

export async function cerrarPeriodoAcademico(
  id: number,
  payload: { desactivar_periodo: boolean; reiniciar_estados: boolean }
): Promise<{ ok: boolean; periodo_id: number; periodo_nombre: string; estudiantes_actualizados: number; mensaje: string }> {
  const { data } = await api.post(`/periodos-academicos/${id}/cerrar`, payload);
  return data;
}

// ── Ofertas de Asignatura ─────────────────────────────────────────────────────
export async function fetchNiveles(modalidad_academica_id?: number | null): Promise<CatalogoItem[]> {
  const { data } = await api.get<CatalogoItem[]>("/oferta-asignaturas/catalogos/niveles", {
    params: modalidad_academica_id ? { modalidad_academica_id } : undefined,
  });
  return data;
}

export async function fetchTurnos(): Promise<CatalogoItem[]> {
  try {
    const { data } = await api.get<CatalogoItem[]>("/oferta-asignaturas/catalogos/turnos");
    if (Array.isArray(data) && data.length > 0) return data;
  } catch {
    // Fallback al catálogo de estudiantes
  }
  const { data } = await api.get<CatalogoItem[]>("/estudiantes/catalogos/turnos");
  return data;
}

export async function fetchGrupos(): Promise<CatalogoItem[]> {
  const { data } = await api.get<CatalogoItem[]>("/oferta-asignaturas/catalogos/grupos");
  return data;
}

export async function fetchOfertas(params: {
  page: number;
  pageSize: number;
  carrera_id?: number | null;
  periodo_academico_id?: number | null;
  turno_id?: number | null;
  nivel_academico_id?: number | null;
}) {
  const { data } = await api.get<PaginatedResponse<OfertaAsignatura>>("/oferta-asignaturas", {
    params: {
      page: params.page,
      page_size: params.pageSize,
      carrera_id: params.carrera_id ?? undefined,
      periodo_academico_id: params.periodo_academico_id ?? undefined,
      turno_id: params.turno_id ?? undefined,
      nivel_academico_id: params.nivel_academico_id ?? undefined,
    },
  });
  return data;
}

export async function createOferta(data: {
  asignatura_id: number;
  carrera_id: number | null;
  modalidad_academica_id: number | null;
  periodo_academico_id: number;
  nivel_academico_id?: number | null;
  turno_id?: number | null;
  grupo_id?: number | null;
  cupo_maximo?: number | null;
}): Promise<OfertaAsignatura> {
  const { data: res } = await api.post<OfertaAsignatura>("/oferta-asignaturas", data);
  return res;
}

export async function generarOfertasDesdePensum(payload: {
  carrera_id: number;
  periodo_academico_id: number;
  turno_id?: number | null;
  grupo_id?: number | null;
}): Promise<{ creadas: number; mensaje: string }> {
  const { data } = await api.post<{ creadas: number; mensaje: string }>("/oferta-asignaturas/generar-desde-pensum", payload);
  return data;
}

export async function updateOferta(id: number, data: {
  nivel_academico_id?: number | null;
  turno_id?: number | null;
  grupo_id?: number | null;
  activo?: boolean;
}): Promise<OfertaAsignatura> {
  const { data: res } = await api.put<OfertaAsignatura>(`/oferta-asignaturas/${id}`, data);
  return res;
}

export async function obtenerOCrearGrupo(data: {
  asignatura_id: number;
  carrera_id: number | null;
  modalidad_academica_id: number | null;
  periodo_academico_id: number;
  nivel_academico_id?: number | null;
  turno_id: number;
  grupo_id: number;
}): Promise<OfertaAsignatura> {
  const { data: res } = await api.post<OfertaAsignatura>("/oferta-asignaturas/grupo", data);
  return res;
}

export async function deleteOferta(id: number): Promise<void> {
  await api.delete(`/oferta-asignaturas/${id}`);
}

export async function fetchInscritosPorOferta(oferta_id: number): Promise<InscritoEnOferta[]> {
  const { data } = await api.get<InscritoEnOferta[]>(`/oferta-asignaturas/${oferta_id}/inscritos`);
  return Array.isArray(data) ? data : [];
}

export async function fetchPeriodosLista(): Promise<PeriodoAcademico[]> {
  const { data } = await api.get<PaginatedResponse<PeriodoAcademico>>("/periodos-academicos", {
    params: { page: 1, page_size: 100, solo_activos: false },
  });
  return data.items;
}

export async function fetchAsignaturasLista(carrera_id?: number): Promise<Asignatura[]> {
  const { data } = await api.get<PaginatedResponse<Asignatura>>("/asignaturas", {
    params: { page: 1, page_size: 200, ...(carrera_id ? { carrera_id } : {}) },
  });
  return data.items;
}

// ── Usuarios ─────────────────────────────────────────────────────────────────
export async function fetchRoles(): Promise<Rol[]> {
  const { data } = await api.get<Rol[]>("/usuarios/catalogos/roles");
  return data;
}

export async function fetchUsuarios(params: { page: number; pageSize: number; search?: string }) {
  const { data } = await api.get<PaginatedResponse<Usuario>>("/usuarios", {
    params: { page: params.page, page_size: params.pageSize, search: params.search?.trim() || undefined },
  });
  return data;
}

export async function createUsuario(data: {
  nombre_usuario: string;
  nombre_completo: string;
  correo?: string | null;
  password: string;
  rol_id: number;
}): Promise<Usuario> {
  const { data: res } = await api.post<Usuario>("/usuarios", data);
  return res;
}

export async function updateUsuario(id: number, data: {
  nombre_completo?: string;
  correo?: string | null;
  rol_id?: number | null;
}): Promise<Usuario> {
  const { data: res } = await api.put<Usuario>(`/usuarios/${id}`, data);
  return res;
}

export async function toggleUsuarioActivo(id: number, activo: boolean): Promise<Usuario> {
  const { data: res } = await api.patch<Usuario>(`/usuarios/${id}/activo`, { activo });
  return res;
}

export async function cambiarPasswordUsuario(id: number, password: string): Promise<void> {
  await api.patch(`/usuarios/${id}/password`, { password });
}

export async function deleteUsuario(id: number): Promise<void> {
  await api.delete(`/usuarios/${id}`);
}

export async function fetchAsignaturasPorCarreraNivel(
  carrera_id: number,
  nivel_academico_id?: number | null,
): Promise<Asignatura[]> {
  if (!carrera_id) return [];
  const { data } = await api.get<PaginatedResponse<OfertaAsignatura>>("/oferta-asignaturas", {
    params: {
      page: 1,
      page_size: 100,
      carrera_id,
      ...(nivel_academico_id ? { nivel_academico_id } : {}),
    },
  });
  if (data.items.length === 0) {
    const all = await api.get<PaginatedResponse<Asignatura>>("/asignaturas", {
      params: { page: 1, page_size: 100 },
    });
    return all.data.items;
  }
  const seen = new Set<number>();
  return data.items
    .filter((o) => { if (seen.has(o.asignatura_id)) return false; seen.add(o.asignatura_id); return true; })
    .map((o) => ({
      id: o.asignatura_id,
      codigo: "",
      nombre: o.asignatura_nombre,
      nombre_normalizado: null,
      activo: true,
      carreras: [],
    }));
}

// ── Niveles Académicos ────────────────────────────────────────────────────────
export async function fetchNivelesAcademicos(): Promise<import("../types/api").NivelAcademico[]> {
  const { data } = await api.get<import("../types/api").NivelAcademico[]>("/niveles-academicos");
  return data;
}

export async function createNivelAcademico(payload: {
  codigo: string;
  nombre: string;
  descripcion?: string | null;
}): Promise<import("../types/api").NivelAcademico> {
  const { data } = await api.post<import("../types/api").NivelAcademico>("/niveles-academicos", payload);
  return data;
}

export async function updateNivelAcademico(
  id: number,
  payload: { codigo?: string; nombre?: string; descripcion?: string | null; activo?: boolean },
): Promise<import("../types/api").NivelAcademico> {
  const { data } = await api.put<import("../types/api").NivelAcademico>(`/niveles-academicos/${id}`, payload);
  return data;
}

export async function deleteNivelAcademico(id: number): Promise<void> {
  await api.delete(`/niveles-academicos/${id}`);
}

// ── Pensum ────────────────────────────────────────────────────────────────────
export interface PensumItem {
  id: number;
  asignatura_id: number;
  asignatura_nombre: string;
  asignatura_codigo: string;
  carrera_id: number;
  carrera_nombre: string;
  nivel_academico_id: number | null;
  nivel_nombre: string | null;
  codigo_en_carrera: string | null;
  resolucion: string | null;
  prerrequisito: string | null;
  horas: number | null;
  orden: number | null;
}

export async function fetchPensumVersiones(): Promise<number[]> {
  const { data } = await api.get<number[]>("/pensum/versiones");
  return Array.isArray(data) ? data : [];
}

export async function fetchPensum(
  params?: { carrera_id?: number; nivel_academico_id?: number; malla_id?: number } | number,
  malla_id?: number
): Promise<PensumItem[]> {
  const queryParams = typeof params === "number" ? { carrera_id: params, malla_id } : (params || {});
  const { data } = await api.get<PensumItem[]>("/pensum", {
    params: queryParams,
  });
  return Array.isArray(data) ? data : [];
}

export async function createPensumItem(payload: {
  carrera_id: number;
  nivel_academico_id?: number | null;
  codigo_asignatura?: string;
  nombre_asignatura?: string;
  codigo_en_carrera?: string;
  resolucion?: string;
  prerrequisito?: string;
  horas?: number;
  orden?: number;
  asignatura_id?: number;
  malla_id?: number;
}): Promise<PensumItem> {
  const { data: res } = await api.post<PensumItem>("/pensum", payload);
  return res;
}

export async function deletePensumItem(id: number): Promise<void> {
  await api.delete(`/pensum/${id}`);
}

export async function importarMallaExcel(
  carreraId: number,
  mallaId: number = 1
): Promise<{ ok: boolean; carrera: string; asignaturas_importadas: number }> {
  const { data } = await api.post(`/pensum/importar-excel/${carreraId}`, null, {
    params: { malla_id: mallaId },
  });
  return data;
}

export async function clonarCarreraPensum(payload: {
  carrera_id: number;
  malla_origen_id?: number;
  malla_destino_id: number;
}): Promise<{ ok: boolean; materias_clonadas: number; message: string }> {
  const { data } = await api.post("/pensum/clonar-carrera", {
    carrera_id: payload.carrera_id,
    malla_origen_id: payload.malla_origen_id ?? 1,
    malla_destino_id: payload.malla_destino_id,
  });
  return data;
}

// ── Docente self-assign ───────────────────────────────────────────────────────
export async function fetchOfertasDisponibles(): Promise<OfertaDisponible[]> {
  const { data } = await api.get<OfertaDisponible[]>("/docente/ofertas-disponibles");
  return Array.isArray(data) ? data : [];
}

export async function asignarseAOferta(oferta_asignatura_id: number): Promise<{ ok: boolean; asignacion_id: number }> {
  const { data } = await api.post<{ ok: boolean; asignacion_id: number }>("/docente/asignarse", { oferta_asignatura_id });
  return data;
}

export async function divorciarseDeOferta(asignacion_id: number): Promise<void> {
  await api.delete(`/docente/asignaciones/${asignacion_id}`);
}

export async function eliminarHorarioDocente(asignacion_id: number): Promise<void> {
  await api.delete(`/docente/asignaciones/${asignacion_id}/horario`);
}

// ── Grupos (admin) ────────────────────────────────────────────────────────────
export async function fetchGruposAdmin(): Promise<Grupo[]> {
  const { data } = await api.get<Grupo[]>("/grupos");
  return Array.isArray(data) ? data : [];
}

export async function createGrupo(data: { codigo: string; nombre: string }): Promise<Grupo> {
  const { data: res } = await api.post<Grupo>("/grupos", data);
  return res;
}

export async function updateGrupo(id: number, data: { codigo?: string; nombre?: string; activo?: boolean }): Promise<Grupo> {
  const { data: res } = await api.put<Grupo>(`/grupos/${id}`, data);
  return res;
}

export async function deleteGrupo(id: number): Promise<void> {
  await api.delete(`/grupos/${id}`);
}

// ── Admin: asignaciones de un docente ────────────────────────────────────────
export interface AsignacionRead {
  id: number;
  docente_id: number;
  oferta_asignatura_id: number;
  activo: boolean;
  docente_nombre: string | null;
  asignatura_nombre: string | null;
  carrera_nombre: string | null;
  periodo_nombre: string | null;
  creado_en: string;
  actualizado_en: string;
}

export async function fetchAsignacionesDocente(docente_id: number): Promise<AsignacionRead[]> {
  const { data } = await api.get<AsignacionRead[]>(`/docentes/${docente_id}/asignaciones`);
  return Array.isArray(data) ? data : [];
}

export async function fetchFacultades(params: { page: number; pageSize: number; soloActivas?: boolean }) {
  const { data } = await api.get<PaginatedResponse<Facultad>>("/facultades", {
    params: { page: params.page, page_size: params.pageSize, solo_activas: params.soloActivas ?? false },
  });
  return data;
}

export async function createFacultad(data: { codigo: string; nombre: string; descripcion?: string | null }) {
  const { data: res } = await api.post<Facultad>("/facultades", data);
  return res;
}

export async function updateFacultad(id: number, data: { codigo?: string; nombre?: string; descripcion?: string | null; activo?: boolean }) {
  const { data: res } = await api.put<Facultad>(`/facultades/${id}`, data);
  return res;
}

export async function deleteFacultad(id: number): Promise<void> {
  await api.delete(`/facultades/${id}`);
}

export async function fetchGerencialFacultades(): Promise<GerencialFacultad[]> {
  const { data } = await api.get<GerencialFacultad[]>("/reportes/gerencial/facultades");
  return data;
}

export async function fetchGerencialCarreras(params?: { facultad_id?: number; modalidad_id?: number }): Promise<GerencialCarrera[]> {
  const { data } = await api.get<GerencialCarrera[]>("/reportes/gerencial/carreras", { params });
  return data;
}

export async function fetchGerencialModalidades(): Promise<GerencialModalidad[]> {
  const { data } = await api.get<GerencialModalidad[]>("/reportes/gerencial/modalidades");
  return data;
}

export async function fetchReporteFacultad(params?: {
  periodo_id?: number | null;
  carrera_id?: number | null;
}): Promise<unknown> {
  const q: Record<string, unknown> = {};
  if (params?.periodo_id) q.periodo_id = params.periodo_id;
  if (params?.carrera_id) q.carrera_id = params.carrera_id;
  const { data } = await api.get("/reportes/facultad", { params: q });
  return data;
}

export async function downloadReporteMatriculacionesPdf(params: {
  search?: string;
  carrera_id?: number | null;
  periodo_academico_id?: number | null;
  fecha_desde?: string;
  fecha_hasta?: string;
}): Promise<Blob> {
  const q: Record<string, unknown> = {};
  if (params.search)               q.search = params.search;
  if (params.carrera_id)           q.carrera_id = params.carrera_id;
  if (params.periodo_academico_id) q.periodo_academico_id = params.periodo_academico_id;
  if (params.fecha_desde)          q.fecha_desde = params.fecha_desde;
  if (params.fecha_hasta)          q.fecha_hasta = params.fecha_hasta;
  const { data } = await api.get<Blob>("/reportes/matriculaciones/pdf", { params: q, responseType: "blob" });
  return data;
}

export async function downloadReportePadronPdf(params: {
  search?: string;
  activo?: boolean | null;
}): Promise<Blob> {
  const q: Record<string, unknown> = {};
  if (params.search)            q.search = params.search;
  if (params.activo !== null && params.activo !== undefined) q.activo = params.activo;
  const { data } = await api.get<Blob>("/reportes/estudiantes/padron", { params: q, responseType: "blob" });
  return data;
}

export async function downloadReporteMallaPdf(carreraId: number): Promise<Blob> {
  const { data } = await api.get<Blob>(`/reportes/malla/${carreraId}`, { responseType: "blob" });
  return data;
}

export async function downloadHorarioClasesPdf(params: {
  periodo_id: number;
  carrera_id: number;
  nivel_id?: number | null;
  turno_id?: number | null;
  grupo_id?: number | null;
  nombre_archivo?: string;
}): Promise<void> {
  const query: Record<string, unknown> = {
    periodo_id: params.periodo_id,
    carrera_id: params.carrera_id,
  };
  if (params.nivel_id) query.nivel_id = params.nivel_id;
  if (params.turno_id) query.turno_id = params.turno_id;
  if (params.grupo_id) query.grupo_id = params.grupo_id;

  const response = await api.get<Blob>("/reportes/horario-clases-pdf", {
    params: query,
    responseType: "blob",
  });
  const url = window.URL.createObjectURL(new Blob([response.data], { type: "application/pdf" }));
  const link = document.createElement("a");
  link.href = url;
  link.setAttribute("download", params.nombre_archivo || "Horario_Clases.pdf");
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.URL.revokeObjectURL(url);
}


export async function updatePensumCodigo(
  asignatura_id: number,
  carrera_id: number,
  codigo_en_carrera: string | null,
): Promise<void> {
  await api.patch("/pensum/codigo-en-carrera", { asignatura_id, carrera_id, codigo_en_carrera });
}

export async function fetchResumenOferta(ofertaId: number, tipoNota = "FINAL"): Promise<ResumenOfertaItem[]> {
  const { data } = await api.get<ResumenOfertaItem[]>(`/calificaciones/resumen-oferta/${ofertaId}`, { params: { tipo_nota: tipoNota } });
  return data;
}

export async function createCalificacion(payload: {
  inscripcion_id: number;
  tipo_nota: string;
  valor: number;
  observacion?: string | null;
}): Promise<CalificacionRead> {
  const { data } = await api.post<CalificacionRead>("/calificaciones", payload);
  return data;
}

export async function updateCalificacion(id: number, payload: { valor?: number; observacion?: string | null }): Promise<CalificacionRead> {
  const { data } = await api.put<CalificacionRead>(`/calificaciones/${id}`, payload);
  return data;
}

export interface DesgloseNotaItem {
  estudiante_id: number;
  p1: Record<string, string>;
  p2: Record<string, string>;
  p3: Record<string, string>;
  ef: Record<string, string>;
  instancia: string;
  p1_locked: boolean;
  p2_locked: boolean;
  p3_locked: boolean;
  ef_locked: boolean;
  ec_locked?: Record<string, boolean>;
  nota_final: number;
  sync_final?: boolean;
}

export async function fetchDesgloseNotas(ofertaId: number): Promise<DesgloseNotaItem[]> {
  const { data } = await api.get<DesgloseNotaItem[]>(`/calificaciones/desglose/${ofertaId}`);
  return Array.isArray(data) ? data : [];
}

export async function saveDesgloseNotas(ofertaId: number, items: DesgloseNotaItem[]): Promise<{ ok: boolean; actualizados: number }> {
  const { data } = await api.post<{ ok: boolean; actualizados: number }>(`/calificaciones/desglose/${ofertaId}`, { items });
  return data;
}

// ── Horarios de ofertas (asignación) ─────────────────────────────────────────
export interface ImportacionHorariosResult {
  ok: boolean;
  total: number;
  creados: number;
  actualizados: number;
  omitidos: number;
  errores: string[];
}

export interface ProgresoImportacionHorario {
  tipo: "inicio" | "progreso" | "fin" | "error";
  total?: number;
  actual?: number;
  materia?: string;
  horario?: string;
  exito?: boolean;
  creados?: number;
  actualizados?: number;
  omitidos?: number;
  error?: string;
  resultado?: ImportacionHorariosResult;
}

export async function exportarHorariosExcel(
  periodo_academico_id: number,
  carrera_id?: number | null,
  turno_id?: number | null,
): Promise<Blob> {
  const { data } = await api.get<Blob>("/horario-clases/exportar-excel", {
    params: {
      periodo_academico_id,
      carrera_id: carrera_id ?? undefined,
      turno_id: turno_id ?? undefined,
    },
    responseType: "blob",
    timeout: 180000,
  });
  return data;
}

export async function importarHorariosExcelStream(
  periodo_academico_id: number,
  file: File,
  carrera_id?: number | null,
  onProgreso?: (p: ProgresoImportacionHorario) => void,
): Promise<ImportacionHorariosResult> {
  const formData = new FormData();
  formData.append("file", file);

  const token = localStorage.getItem(TOKEN_KEY);
  const url = new URL(`${API_URL}/horario-clases/importar-excel-progreso`);
  url.searchParams.set("periodo_academico_id", String(periodo_academico_id));
  url.searchParams.set("limpiar_anteriores", "true");
  if (carrera_id) {
    url.searchParams.set("carrera_id", String(carrera_id));
  }

  const response = await fetch(url.toString(), {
    method: "POST",
    headers: {
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: formData,
  });

  if (!response.ok) {
    let errorMsg = "No se pudo iniciar la importación de horarios.";
    try {
      const errJson = await response.json();
      errorMsg = errJson.detail || errorMsg;
    } catch {
      // ignore
    }
    throw new Error(errorMsg);
  }

  const reader = response.body?.getReader();
  if (!reader) {
    throw new Error("El navegador no soporta lectura de flujo en tiempo real.");
  }

  const decoder = new TextDecoder("utf-8");
  let buffer = "";
  let resultadoFinal: ImportacionHorariosResult | null = null;

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split("\n");
    buffer = lines.pop() ?? "";

    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed) continue;
      try {
        const item = JSON.parse(trimmed) as ProgresoImportacionHorario;
        if (onProgreso) onProgreso(item);
        if (item.tipo === "fin" && item.resultado) {
          resultadoFinal = item.resultado;
        } else if (item.tipo === "error" && item.error) {
          throw new Error(item.error);
        }
      } catch (err: any) {
        if (err.message && err.message.startsWith("Error general")) {
          throw err;
        }
      }
    }
  }

  if (buffer.trim()) {
    try {
      const item = JSON.parse(buffer.trim()) as ProgresoImportacionHorario;
      if (onProgreso) onProgreso(item);
      if (item.tipo === "fin" && item.resultado) {
        resultadoFinal = item.resultado;
      }
    } catch {
      // ignore
    }
  }

  if (!resultadoFinal) {
    throw new Error("No se recibió la confirmación final de la importación de horarios.");
  }

  return resultadoFinal;
}

export async function fetchHorariosPorPeriodo(params: {
  periodo_academico_id: number;
  carrera_id?: number | null;
  turno_id?: number | null;
}): Promise<OfertaConHorarios[]> {
  const { data } = await api.get<OfertaConHorarios[]>("/horario-clases/por-periodo", {
    params: {
      periodo_academico_id: params.periodo_academico_id,
      carrera_id: params.carrera_id ?? undefined,
      turno_id: params.turno_id ?? undefined,
    },
  });
  return Array.isArray(data) ? data : [];
}

export async function fetchPlanificacion(
  periodo_academico_id: number,
  carrera_id: number,
): Promise<PlanificacionMateria[]> {
  const { data } = await api.get<PlanificacionMateria[]>("/oferta-asignaturas/planificacion", {
    params: { periodo_academico_id, carrera_id },
  });
  return Array.isArray(data) ? data : [];
}

export interface EstudiantePlanificacionItem {
  estudiante_id: number;
  nombre_completo: string;
  nombres?: string | null;
  apellido_paterno?: string | null;
  apellido_materno?: string | null;
  cedula_identidad?: string | null;
  codigo_estudiante?: string | null;
  nivel_id?: number | null;
  nivel_nombre?: string | null;
  turno_id?: number | null;
  turno_nombre?: string | null;
  grupo_id?: number | null;
  grupo_nombre?: string | null;
  estado_codigo: string;
  estado_nombre: string;
  numero_matricula?: string | null;
  fecha_matricula?: string | null;
}

export async function fetchEstudiantesPlanificacion(
  periodo_academico_id: number,
  carrera_id: number,
): Promise<{ total: number; items: EstudiantePlanificacionItem[] }> {
  const { data } = await api.get<{ total: number; items: EstudiantePlanificacionItem[] }>(
    "/oferta-asignaturas/planificacion/estudiantes",
    { params: { periodo_academico_id, carrera_id } },
  );
  return data;
}

export async function egresarEstudiantesLote(payload: {
  estudiante_ids: number[];
  observacion?: string | null;
}): Promise<{
  ok: boolean;
  total_actualizados: number;
  total_omitidos: number;
  nuevo_estado: string;
  mensaje: string;
}> {
  const { data } = await api.patch("/estudiantes/egresar-lote", payload);
  return data;
}

export async function cargarMallaPlanificacion(payload: {
  carrera_id: number;
  periodo_academico_id: number;
}): Promise<{ ok: boolean; total: number; creadas: number; existentes: number; mensaje: string }> {
  const { data } = await api.post("/oferta-asignaturas/cargar-malla", payload);
  return data;
}

export async function fetchPeriodosClase(turno_id?: number | null): Promise<PeriodoClase[]> {
  const { data } = await api.get<PeriodoClase[]>("/periodos-clase", {
    params: { turno_id: turno_id ?? undefined },
  });
  return Array.isArray(data) ? data : [];
}

export async function createHorarioClase(payload: {
  oferta_asignatura_id: number;
  asignacion_docente_id?: number | null;
  sin_docente?: boolean;
  dia_semana: number;
  hora_inicio: string;
  hora_fin: string;
}): Promise<void> {
  await api.post("/horario-clases", payload);
}

export async function updateHorarioClase(
  id: number,
  payload: {
    dia_semana?: number;
    hora_inicio?: string;
    hora_fin?: string;
    activo?: boolean;
    asignacion_docente_id?: number | null;
  },
): Promise<void> {
  await api.put(`/horario-clases/${id}`, payload);
}

export async function deleteHorarioClase(id: number): Promise<void> {
  await api.delete(`/horario-clases/${id}`);
}

export async function fetchDocentesLista(): Promise<Docente[]> {
  const { data } = await api.get<PaginatedResponse<Docente>>("/docentes", {
    params: { page: 1, page_size: 100 },
  });
  return data.items;
}

export async function createAsignacionDocente(payload: {
  docente_id: number;
  oferta_asignatura_id: number;
}): Promise<AsignacionRead> {
  const { data } = await api.post<AsignacionRead>("/docentes/asignaciones", payload);
  return data;
}

export async function deleteAsignacionDocente(id: number): Promise<void> {
  await api.delete(`/docentes/asignaciones/${id}`);
}

// ── Panel de alumnos (expediente integral) ───────────────────────────────────
export interface PanelAlumnoBusquedaItem {
  id: number;
  nombre_completo: string;
  cedula_identidad: string | null;
  codigo_estudiante: string | null;
  carrera_nombre: string;
  estado_estudiante: string;
  estado_codigo: string;
  activo: boolean;
}

export interface PanelCalificacionItem {
  id: number;
  tipo_nota: string;
  valor: number;
  aprobado: boolean | null;
  fecha_registro: string | null;
  observacion: string | null;
  registrado_por_nombre: string;
}

export interface PanelMateriaItem {
  key: string;
  origen: "SISTEMA" | "HISTORICO";
  inscripcion_id: number | null;
  oferta_asignatura_id: number | null;
  asignatura_id: number | null;
  asignatura_codigo: string;
  asignatura_nombre: string;
  carrera_nombre: string;
  nivel_nombre: string;
  turno_nombre: string;
  grupo_codigo: string;
  estado_inscripcion: string;
  nota_final: number | null;
  tipo_nota: string | null;
  aprobado: boolean | null;
  estado: string;
  instancia?: number | null;
  calificaciones: PanelCalificacionItem[];
}

export interface PanelResumenMaterias {
  total_materias: number;
  con_nota: number;
  aprobadas: number;
  reprobadas: number;
  sin_nota: number;
  promedio: number | null;
  estado_gestion: string;
}

export interface PanelGestionItem {
  key: string;
  origen: "SISTEMA" | "HISTORICO";
  periodo_id: number | null;
  gestion: string;
  periodo_codigo: string;
  periodo_nombre: string;
  label: string;
  periodo_actual: boolean;
  periodo_activo: boolean;
  fecha_inicio: string | null;
  fecha_fin: string | null;
  materias: PanelMateriaItem[];
  resumen: PanelResumenMaterias;
}

export interface PanelMatriculaItem {
  id: number;
  numero_matricula: string | null;
  periodo_id: number | null;
  periodo_nombre: string;
  periodo_codigo: string;
  periodo_actual: boolean;
  carrera_id: number | null;
  carrera_nombre: string;
  tipo_inscripcion: string;
  fecha_matricula: string | null;
  observacion: string | null;
  activo: boolean;
}

export interface PanelReciboItem {
  pago_id: number;
  numero_recibo: string;
  monto: number;
  fecha_pago: string | null;
  metodo_pago: string;
  grupo_comprobante: string | null;
}

export interface PanelCuotaItem {
  id: number;
  plan_id: number;
  tipo: string;
  nro_cuota: number | null;
  descripcion: string;
  fecha_vencimiento: string | null;
  monto: number;
  monto_pagado: number;
  monto_beca: number;
  monto_descuento: number;
  monto_final: number;
  saldo: number;
  estado: string;
  vencida: boolean;
  dias_vencida: number;
  deuda_historica_id: number | null;
  observacion: string | null;
  recibos: PanelReciboItem[];
}

export interface PanelPlanPagoItem {
  id: number;
  matriculacion_id: number | null;
  periodo_id: number | null;
  periodo_nombre: string;
  periodo_codigo: string;
  periodo_actual: boolean;
  gestion: string;
  carrera_nombre: string;
  fecha_generacion: string | null;
  total_plan: number;
  total_inicial: number;
  total_colegiatura: number;
  anticipo_aplicado: number;
  total_pagado: number;
  total_beca: number;
  total_descuento: number;
  monto_final: number;
  saldo: number;
  porcentaje_pagado: number;
  estado: string;
  estado_display: string;
  observacion: string | null;
  cuotas_pendientes: number;
  cuotas_vencidas: number;
  monto_vencido: number;
  total_cuotas: number;
  items: PanelCuotaItem[];
}

export interface PanelPagoItem {
  id: number;
  numero_recibo: string;
  fecha_pago: string | null;
  concepto: string;
  descripcion: string;
  monto: number;
  metodo_pago: string;
  estado: string;
  observacion: string | null;
  grupo_comprobante: string | null;
  plan_item_id: number | null;
  plan_id: number | null;
  nro_cuota: number | null;
  item_tipo: string | null;
  periodo_id: number | null;
  periodo_nombre: string | null;
}

export interface PanelDeudaItem {
  tipo: string;
  origen: "PLAN" | "HISTORICA";
  plan_id: number | null;
  item_id: number | null;
  deuda_historica_id?: number;
  periodo_nombre: string;
  carrera_nombre: string;
  concepto: string;
  fecha_vencimiento: string | null;
  monto: number;
  monto_final: number;
  monto_pagado: number;
  monto_beca: number;
  monto_descuento: number;
  saldo: number;
  estado: string;
  vencida: boolean;
  dias_vencida: number;
  observacion?: string;
}

export interface PanelDeudaHistoricaItem {
  id: number;
  origen: string;
  ci: string | null;
  nombre_completo: string | null;
  carrera_nombre: string;
  turno: string;
  gestion: string;
  regimen: string;
  plan_pago: string;
  cantidad_materias: number | null;
  estado_academico: string;
  deuda_pasada_2025: number;
  saldo_1_2026: number;
  saldo_2_2026: number;
  monto_total: number;
  monto_pagado: number;
  saldo: number;
  observacion: string;
  plan_asignado_id: number | null;
}

export interface PanelBecaItem {
  id: number;
  tipo_beca_id: number;
  tipo_beca_nombre: string;
  tipo_beca_codigo: string;
  porcentaje_real: number;
  condicion: string;
  observacion: string | null;
  documento_pendiente: boolean;
  periodo_nombre: string | null;
}

export interface PanelEstudianteData {
  id: number;
  codigo_estudiante: string | null;
  cedula_identidad: string | null;
  emision_ci: string | null;
  extension_ci: string | null;
  nombres: string;
  apellido_paterno: string | null;
  apellido_materno: string | null;
  nombre_completo: string;
  fecha_nacimiento: string | null;
  genero_nombre: string | null;
  telefono: string | null;
  correo: string | null;
  correo_institucional: string | null;
  direccion: string | null;
  activo: boolean;
  observacion: string | null;
  carrera_id: number | null;
  carrera_nombre: string;
  facultad_nombre: string | null;
  turno_id: number | null;
  turno_nombre: string | null;
  fecha_inscripcion: string | null;
  gestion_ingreso: string | null;
  tipo_inscripcion: string | null;
  anio_pensum: number | null;
  trabaja: boolean | null;
  lugar_trabajo: string | null;
  horario_trabajo: string | null;
  estado_estudiante_id: number | null;
  estado_estudiante: string;
  estado_codigo: string;
  carrera_preinscripcion_id: number | null;
  carrera_preinscripcion_nombre: string | null;
  registrado_por_id: number | null;
  registrado_por_nombre: string | null;
  foto_perfil_url: string | null;
}

export interface PanelExpedienteResumen {
  promedio_general: number | null;
  total_materias: number;
  aprobadas: number;
  reprobadas: number;
  sin_nota: number;
  total_gestiones: number;
  tiene_deuda: boolean;
  total_deuda: number;
  total_deuda_historica: number;
  cuotas_vencidas: number;
  monto_vencido: number;
  planes_count: number;
  pagos_count: number;
  becado: boolean;
  beca_nombre: string | null;
}

export interface PanelExpedienteData {
  estudiante: PanelEstudianteData;
  resumen: PanelExpedienteResumen;
  gestiones: PanelGestionItem[];
  matriculaciones: PanelMatriculaItem[];
  planes_pago: PanelPlanPagoItem[];
  pagos: PanelPagoItem[];
  deudas: PanelDeudaItem[];
  deudas_historicas: PanelDeudaHistoricaItem[];
  beca: PanelBecaItem | null;
}

export async function buscarEstudiantesPanel(q: string): Promise<PanelAlumnoBusquedaItem[]> {
  const term = q.trim();
  if (term.length < 2) return [];
  const { data } = await api.get<PanelAlumnoBusquedaItem[]>("/panel-alumnos/buscar", {
    params: { q: term },
  });
  return Array.isArray(data) ? data : [];
}

export async function fetchExpedientePanel(estudianteId: number): Promise<PanelExpedienteData> {
  const { data } = await api.get<PanelExpedienteData>(
    `/panel-alumnos/estudiantes/${estudianteId}/expediente`
  );
  return data;
}

export async function exportarNotasPanel(
  estudianteId: number,
  filtros?: { periodo_id?: number | null; gestion?: string | null }
): Promise<Blob> {
  const { data } = await api.get<Blob>(
    `/panel-alumnos/estudiantes/${estudianteId}/exportar-notas`,
    {
      responseType: "blob",
      params: {
        periodo_id: filtros?.periodo_id ?? undefined,
        gestion: filtros?.gestion ?? undefined,
      },
    }
  );
  return data;
}

export async function exportarDeudasPanel(estudianteId: number): Promise<Blob> {
  const { data } = await api.get<Blob>(
    `/panel-alumnos/estudiantes/${estudianteId}/exportar-deudas`,
    { responseType: "blob" }
  );
  return data;
}

// ── Admin calificaciones ──────────────────────────────────────────────────────
export async function buscarEstudiantesAdmin(q: string): Promise<BuscarEstudianteItem[]> {
  if (q.length < 2) return [];
  const { data } = await api.get<BuscarEstudianteItem[]>("/calificaciones/admin/buscar-estudiantes", { params: { q } });
  return Array.isArray(data) ? data : [];
}

export async function fetchHistorialEstudiante(estudiante_id: number): Promise<HistorialEstudianteResponse> {
  const { data } = await api.get<HistorialEstudianteResponse>("/calificaciones/admin/historial-estudiante", { params: { estudiante_id } });
  return data;
}

export async function fetchAdminPorOferta(oferta_id: number): Promise<AdminPorOfertaResponse> {
  const { data } = await api.get<AdminPorOfertaResponse>(`/calificaciones/admin/por-oferta/${oferta_id}`);
  return data;
}

export async function fetchOfertasParaCalificaciones(params: {
  carrera_id: number;
  asignatura_id?: number | null;
  periodo_academico_id?: number | null;
}): Promise<OfertaAsignatura[]> {
  const { data } = await api.get<PaginatedResponse<OfertaAsignatura>>("/oferta-asignaturas", {
    params: {
      page: 1,
      page_size: 100,
      carrera_id: params.carrera_id,
      asignatura_id: params.asignatura_id ?? undefined,
      periodo_academico_id: params.periodo_academico_id ?? undefined,
    },
  });
  return data.items;
}

// ── Cajera: Estudiantes inscriptos & Cobros ─────────────────────────────────
export interface MateriaInscripta {
  inscripcion_id: number;
  oferta_asignatura_id: number;
  asignatura_id: number;
  asignatura_codigo: string;
  asignatura_nombre: string;
  nivel_academico_id?: number | null;
  nivel_nombre: string;
  turno_nombre: string;
  grupo_codigo: string;
  estado_inscripcion: string;
  fecha_inscripcion?: string | null;
}

export interface CarreraInscripta {
  carrera_id: number;
  carrera_nombre: string;
  carrera_codigo: string;
  modalidad_academica_codigo?: string | null;
  modalidad_academica_nombre?: string | null;
  matriculacion_id?: number | null;
  total_materias: number;
  materias: MateriaInscripta[];
}

export interface EstudianteInscripto {
  estudiante_id: number;
  nombre_completo: string;
  cedula_identidad: string;
  codigo_estudiante: string;
  telefono: string;
  correo: string;
  estado_estudiante: string;
  activo: boolean;
  foto_perfil_url?: string | null;
  carrera_asignada_id?: number | null;
  carrera_asignada_nombre?: string | null;
  total_carreras: number;
  total_materias: number;
  carreras: CarreraInscripta[];
  tiene_plan_pago?: boolean;
  plan_pago_id?: number | null;
  plan_pago_estado?: string | null;
  plan_pago_saldo?: number | null;
  plan_pago_total?: number | null;
}

export interface RegistrarCobroPayload {
  estudiante_id: number;
  carrera_id: number;
  inscripcion_ids: number[];
  concepto: string;
  metodo_pago: string;
  monto_total: number;
  observacion?: string;
}

export interface ComprobanteCobroResponse {
  ok: boolean;
  numero_comprobante: string;
  fecha_emision: string;
  estudiante_nombre: string;
  cedula_identidad: string;
  carrera_nombre: string;
  concepto: string;
  metodo_pago: string;
  monto_total: number;
  total_materias_cobradas: number;
  mensaje: string;
}

export async function fetchEstudiantesInscriptos(params?: { search?: string; carrera_id?: number }): Promise<EstudianteInscripto[]> {
  const { data } = await api.get<EstudianteInscripto[]>("/cajera/estudiantes-inscriptos", { params });
  return Array.isArray(data) ? data : [];
}

export async function registrarCobroCaja(payload: RegistrarCobroPayload): Promise<ComprobanteCobroResponse> {
  const { data } = await api.post<ComprobanteCobroResponse>("/cajera/registrar-cobro", payload);
  return data;
}

export interface EstudiantePorCobrar {
  estudiante_id: number;
  nombre_completo: string;
  cedula_identidad: string;
  codigo_estudiante: string;
  estado_estudiante: string;
  carrera_id?: number | null;
  carrera_nombre?: string | null;
  registrado_por_nombre?: string | null;
  total_pagado: number;
  ultimo_pago?: string | null;
  cantidad_pagos: number;
}

export interface PagoEstudiante {
  id: number;
  estudiante_id: number;
  matriculacion_id?: number | null;
  concepto: string;
  descripcion?: string | null;
  monto: number;
  metodo_pago: string;
  numero_recibo: string;
  fecha_pago: string;
  estado: string;
  observacion?: string | null;
  total_plan?: number | null;
  registrado_por_nombre?: string | null;
}

export interface RegistrarPagoPayload {
  estudiante_id: number;
  matriculacion_id?: number | null;
  concepto: "GARANTIA" | "ADMISION" | "MATRICULA" | "PRACTICA" | "GRADUACION" | "CUOTA" | "PAGO_PLAN" | "OTRO";
  descripcion?: string | null;
  monto: number;
  metodo_pago: string;
  observacion?: string | null;
  total_plan?: number | null;
}

export interface RegistrarPagoResponse {
  ok: boolean;
  pago: PagoEstudiante;
  total_pagado: number;
  saldo?: number | null;
  estado_pago?: string | null;
}

export async function fetchEstudiantesPorCobrar(params?: { search?: string }): Promise<EstudiantePorCobrar[]> {
  const { data } = await api.get<EstudiantePorCobrar[]>("/cajera/estudiantes-por-cobrar", { params });
  return Array.isArray(data) ? data : [];
}

export interface DashboardPeriodoDisponible {
  id: number;
  nombre: string;
  codigo: string;
  activo: boolean;
  actual: boolean;
  tipo_periodo: string;
}

export interface DashboardCajeraCarrera {
  carrera_id: number;
  carrera_nombre: string;
  total_estudiantes?: number;
  inscritos?: number;
  becados?: number;
  abandonos?: number;
  congelados?: number;
  licencias?: number;
  estudiantes_con_plan?: number;
  planes: number;
  total_plan: number;
  total_pagado: number;
  total_beca?: number;
  saldo: number;
}

export interface DashboardCajeraComposicion {
  regulares: number;
  becados_social: number;
  becados_institucional: number;
  abandonos?: number;
  congelados?: number;
  licencias?: number;
  total: number;
}

export interface DashboardCajeraEstudiante {
  estudiante_id: number;
  nombre_completo: string;
  cedula_identidad: string;
  codigo_estudiante: string;
  estado_estudiante?: string;
  estado_nombre?: string;
  carrera_id: number | null;
  carrera_nombre: string;
  condicion: string;
  beca_id: number | null;
  plan_id: number | null;
  total_plan: number;
  total_beca: number;
  total_pagado: number;
  saldo: number;
  estado_plan: string | null;
  licencia_id?: number | null;
  licencia_fecha_inicio?: string | null;
  licencia_fecha_fin?: string | null;
  licencia_retorno?: string | null;
  licencia_motivo?: string | null;
  licencia_estado?: string | null;
  es_licencia_vigente?: boolean;
}

export interface DashboardCajeroResumen {
  usuario_id: number;
  nombre_cajero: string;
  usuario_login: string;
  rol_codigo: string;
  rol_nombre: string;
  total_cobros: number;
  total_recaudado: number;
  ultimo_cobro?: string;
}

export interface DashboardUltimoCobro {
  id: number;
  fecha: string;
  hora: string;
  descripcion: string;
  concepto: string;
  monto: number;
  metodo_pago: string;
  numero_recibo: string;
  grupo_comprobante: string;
  estudiante_nombre: string;
  estudiante_ci: string;
  registrado_por: string;
  rol_codigo: string;
  rol_nombre: string;
}

export interface DashboardCajeraResumen {
  periodos_disponibles?: DashboardPeriodoDisponible[];
  periodos_seleccionados?: number[];
  total_estudiantes?: number;
  preinscritos: number;
  inscritos: number;
  inscritos_con_plan: number;
  abandonos?: number;
  congelados?: number;
  licencias?: number;
  licencias_vigentes?: number;
  licencias_programadas?: number;
  licencias_sin_fechas?: number;
  saldo_licencias?: number;
  becados: number;
  planes: number;
  total_plan: number;
  total_pagado: number;
  saldo: number;
  total_beca?: number;
  composicion: DashboardCajeraComposicion;
  cajeros_resumen?: DashboardCajeroResumen[];
  ultimos_cobros?: DashboardUltimoCobro[];
  estudiantes_detalle: DashboardCajeraEstudiante[];
  carreras: DashboardCajeraCarrera[];
}

export async function fetchDashboardCajera(periodos?: number[] | string): Promise<DashboardCajeraResumen> {
  const params: Record<string, string> = {};
  if (Array.isArray(periodos) && periodos.length > 0) {
    params.periodos = periodos.join(",");
  } else if (typeof periodos === "string" && periodos.trim()) {
    params.periodos = periodos.trim();
  }
  const { data } = await api.get<DashboardCajeraResumen>("/cajera/dashboard", { params });
  return data;
}

export interface CuotaMoraItem {
  item_id: number;
  descripcion: string;
  nro_cuota: number;
  fecha_vencimiento?: string;
  monto: number;
  saldo_item: number;
  estado: string;
}

export interface EstudianteMoraItem {
  estudiante_id: number;
  nombre_completo: string;
  cedula_identidad: string;
  codigo_estudiante: string;
  telefono: string;
  carrera_id: number;
  carrera_nombre: string;
  turno_id: number;
  turno_nombre: string;
  grupo_id: number;
  grupo_nombre: string;
  periodo_id: number;
  periodo_nombre: string;
  periodo_codigo: string;
  modalidad_nombre: string;
  plan_id: number;
  total_plan: number;
  total_pagado: number;
  saldo_plan: number;
  cuotas_vencidas: number;
  total_items: number;
  items_pagados: number;
  monto_mora: number;
  nivel_atraso: "LEVE" | "MEDIA" | "SEVERA" | "AL_DIA" | "PENDIENTE" | "ABANDONO" | "CONGELADO" | "LICENCIA";
  nivel_atraso_label: string;
  estado_pago: "MOROSO" | "AL_DIA" | "PENDIENTE" | "ABANDONO" | "CONGELADO" | "LICENCIA";
  estado_estudiante: string;
  estado_estudiante_codigo?: string;
  estudiante_activo?: boolean;
  condicion_academica?: "REGULAR" | "ABANDONO" | "CONGELADO" | "LICENCIA";
  es_baja?: boolean;
  es_congelado?: boolean;
  es_licencia?: boolean;
  licencia_id?: number | null;
  licencia_fecha_inicio?: string | null;
  licencia_fecha_fin?: string | null;
  licencia_retorno?: string | null;
  licencia_motivo?: string | null;
  licencia_estado?: string | null;
  es_licencia_vigente?: boolean;
  cuotas_detalle: CuotaMoraItem[];
}

export interface CarreraMoraItem {
  carrera: string;
  carrera_id: number;
  total_estudiantes: number;
  morosos: number;
  al_dia: number;
  pendientes: number;
  total_plan: number;
  total_pagado: number;
  monto_mora: number;
  saldo: number;
}

export interface PeriodoMoraItem {
  periodo_id: number;
  periodo_nombre: string;
  periodo_codigo: string;
  modalidad: string;
  total_estudiantes: number;
  morosos: number;
  al_dia: number;
  pendientes: number;
  total_plan: number;
  total_pagado: number;
  monto_mora: number;
  saldo: number;
}

export interface ReporteMorosidadResponse {
  total_estudiantes: number;
  total_estudiantes_mora: number;
  total_estudiantes_al_dia: number;
  total_estudiantes_pendientes?: number;
  total_monto_mora: number;
  total_plan_global: number;
  total_pagado_global: number;
  total_saldo_global?: number;
  porcentaje_cobranza: number;
  distribucion_niveles: {
    LEVE: number;
    MEDIA: number;
    SEVERA: number;
    AL_DIA: number;
    PENDIENTE: number;
    ABANDONO?: number;
    CONGELADO?: number;
    LICENCIA?: number;
  };
  total_estudiantes_abandonos?: number;
  total_estudiantes_congelados?: number;
  total_estudiantes_licencias?: number;
  total_estudiantes_licencias_vigentes?: number;
  total_estudiantes_licencias_programadas?: number;
  total_estudiantes_licencias_sin_fechas?: number;
  por_carrera: CarreraMoraItem[];
  por_turno: Array<{ turno: string; turno_id?: number; monto_mora?: number; total_estudiantes?: number; morosos?: number; al_dia?: number }>;
  por_grupo: Array<{ grupo: string; grupo_id?: number; monto_mora?: number; total_estudiantes?: number; morosos?: number }>;
  por_periodo?: PeriodoMoraItem[];
  estudiantes: EstudianteMoraItem[];
}

export async function fetchReporteMorosidad(params?: {
  carrera_id?: number | "";
  turno_id?: number | "";
  grupo_id?: number | "";
  nivel_id?: number | "";
  periodo_id?: number | "";
  periodo_ids?: number[];
  modalidad?: string;
  mes?: number | "";
  mes_desde?: number | "";
  mes_hasta?: number | "";
  anio?: number | "";
  nivel_atraso?: string;
  estado_pago?: string;
  estado_academico?: string;
}): Promise<ReporteMorosidadResponse> {
  const cleanParams: Record<string, any> = {};
  if (params?.carrera_id) cleanParams.carrera_id = params.carrera_id;
  if (params?.turno_id) cleanParams.turno_id = params.turno_id;
  if (params?.grupo_id) cleanParams.grupo_id = params.grupo_id;
  if (params?.nivel_id) cleanParams.nivel_id = params.nivel_id;
  if (params?.periodo_id) cleanParams.periodo_id = params.periodo_id;
  if (params?.periodo_ids && params.periodo_ids.length > 0) cleanParams.periodo_ids = params.periodo_ids.join(",");
  if (params?.mes_desde) cleanParams.mes_desde = params.mes_desde;
  if (params?.mes_hasta) cleanParams.mes_hasta = params.mes_hasta;
  if (params?.modalidad) cleanParams.modalidad = params.modalidad;
  if (params?.mes) cleanParams.mes = params.mes;
  if (params?.anio) cleanParams.anio = params.anio;
  if (params?.nivel_atraso) cleanParams.nivel_atraso = params.nivel_atraso;
  if (params?.estado_pago) cleanParams.estado_pago = params.estado_pago;
  if (params?.estado_academico) cleanParams.estado_academico = params.estado_academico;

  const { data } = await api.get<ReporteMorosidadResponse>("/cajera/reporte-morosidad", {
    params: cleanParams,
  });
  return data;
}

export async function fetchPagosEstudiante(
  estudianteId: number,
  soloDisponibles = false,
): Promise<PagoEstudiante[]> {
  const { data } = await api.get<PagoEstudiante[]>("/cajera/pagos", {
    params: {
      estudiante_id: estudianteId,
      ...(soloDisponibles ? { solo_disponibles: true } : {}),
    },
  });
  return Array.isArray(data) ? data : [];
}

export async function registrarPagoEstudiante(payload: RegistrarPagoPayload): Promise<RegistrarPagoResponse> {
  const { data } = await api.post<RegistrarPagoResponse>("/cajera/pagos", payload);
  return data;
}

export async function eliminarPagosAnticiposEstudiante(
  estudianteId: number
): Promise<{ ok: boolean; mensaje: string; eliminados: number }> {
  const { data } = await api.delete<{ ok: boolean; mensaje: string; eliminados: number }>(
    `/cajera/estudiantes/${estudianteId}/pagos-anticipos`
  );
  return data;
}

export async function eliminarAnticipoPlan(
  planId: number
): Promise<{ ok: boolean; mensaje: string }> {
  const { data } = await api.delete<{ ok: boolean; mensaje: string }>(
    `/cajera/planes/${planId}/anticipo`
  );
  return data;
}

export async function eliminarPago(
  pagoId: number
): Promise<{ ok: boolean; mensaje: string }> {
  const { data } = await api.delete<{ ok: boolean; mensaje: string }>(
    `/cajera/pagos/${pagoId}`
  );
  return data;
}

export async function eliminarPlanPago(
  planId: number
): Promise<{ ok: boolean; mensaje: string }> {
  const { data } = await api.delete<{ ok: boolean; mensaje: string }>(
    `/cajera/planes/${planId}`
  );
  return data;
}

// ==========================================
// MODALIDADES DE PAGO (OTRAS CARRERAS Y ARANCELES)
// ==========================================

export interface ModalidadPago {
  id: number;
  carrera: string;
  regimen: string | null;
  modalidad_pago: string | null;
  nro_cuotas: number | null;
  costo_credito: number | null;
  pago: number;
  observacion: string | null;
  tomar_en_cuenta: string | null;
  activo: boolean;
}

export interface ModalidadPagoCreateUpdate {
  carrera: string;
  regimen?: string | null;
  modalidad_pago?: string | null;
  nro_cuotas?: number | null;
  costo_credito?: number | null;
  pago: number;
  observacion?: string | null;
  tomar_en_cuenta?: string | null;
  activo?: boolean;
}

export async function fetchModalidadesPago(params?: { search?: string; regimen?: string }): Promise<ModalidadPago[]> {
  const { data } = await api.get<ModalidadPago[]>("/cajera/modalidades-pago", { params });
  return Array.isArray(data) ? data : [];
}

export async function crearModalidadPago(payload: ModalidadPagoCreateUpdate): Promise<ModalidadPago> {
  const { data } = await api.post<ModalidadPago>("/cajera/modalidades-pago", payload);
  return data;
}

export async function actualizarModalidadPago(id: number, payload: ModalidadPagoCreateUpdate): Promise<ModalidadPago> {
  const { data } = await api.put<ModalidadPago>(`/cajera/modalidades-pago/${id}`, payload);
  return data;
}

export async function descargarPlanPagoPdf(payload: any): Promise<Blob> {
  const res = await api.post("/cajera/plan-pago/pdf", payload, {
    responseType: "blob",
  });
  return res.data;
}

export interface PlanPagoItem {
  id: number;
  plan_id?: number;
  tipo: string;
  nro_cuota?: number | null;
  descripcion: string;
  observacion?: string | null;
  fecha_vencimiento?: string | null;
  monto: number;
  monto_pagado: number;
  monto_beca: number;
  monto_descuento: number;
  beca_id?: number | null;
  deuda_historica_id?: number | null;
  estado: string;
  orden: number;
}

export interface PlanPagoGuardado {
  id: number;
  estudiante_id: number;
  matriculacion_id?: number | null;
  periodo_academico_id?: number | null;
  carrera_id?: number | null;
  tipo_plan_pago?: string | null;
  total_plan: number;
  total_inicial: number;
  total_colegiatura: number;
  anticipo_aplicado: number;
  total_pagado: number;
  total_beca: number;
  total_descuento: number;
  saldo: number;
  estado: string;
  observacion?: string | null;
  fecha_generacion?: string | null;
  nombre_completo?: string | null;
  cedula_identidad?: string | null;
  codigo_estudiante?: string | null;
  telefono?: string | null;
  correo?: string | null;
  foto_perfil_url?: string | null;
  estudiante_activo?: boolean;
  estado_estudiante_codigo?: string | null;
  estado_estudiante_nombre?: string | null;
  carrera_nombre?: string | null;
  periodo_nombre?: string | null;
  planes_estudiante?: Array<{
    id: number;
    periodo_academico_id?: number | null;
    periodo_nombre: string;
    periodo_actual: boolean;
    carrera_nombre: string;
    total_plan: number;
    total_pagado: number;
    total_descuento: number;
    saldo: number;
    estado: string;
  }>;
  descuentos?: Array<{
    id: number;
    grupo_comprobante?: string | null;
    tipo: string;
    porcentaje: number;
    subtotal: number;
    monto_descuento: number;
    total_pagado: number;
    motivo?: string | null;
    documento_url?: string | null;
    creado_en?: string | null;
    aplicado_por_nombre?: string | null;
  }>;
  items: PlanPagoItem[];
}

export interface PlanPagoResumen {
  id: number;
  estudiante_id: number;
  matriculacion_id?: number | null;
  total_plan: number;
  total_pagado: number;
  total_beca?: number;
  total_descuento?: number;
  saldo: number;
  estado: string;
  fecha_generacion?: string | null;
  nombre_completo: string;
  cedula_identidad?: string | null;
  codigo_estudiante?: string | null;
  carrera_nombre?: string | null;
  tipo_plan_pago?: string | null;
  estudiante_activo?: boolean;
  estado_estudiante_codigo?: string | null;
  estado_estudiante_nombre?: string | null;
  periodo_nombre?: string | null;
  total_items: number;
  items_pendientes: number;
}

export interface GuardarPlanPagoPayload {
  estudiante_id: number;
  matriculacion_id?: number | null;
  periodo_academico_id?: number | null;
  carrera_id?: number | null;
  tipo_plan_pago?: string | null;
  total_plan: number;
  total_inicial: number;
  total_colegiatura: number;
  anticipo_aplicado?: number;
  observacion?: string | null;
  beca_id?: number | null;
  beca_documento_url?: string | null;
  beca_observacion?: string | null;
  items: Array<{
    tipo: string;
    nro_cuota?: number | null;
    descripcion: string;
    observacion?: string | null;
    fecha_vencimiento?: string | null;
    monto: number;
    monto_beca?: number;
    deuda_historica_id?: number | null;
    orden?: number;
  }>;
}

export async function guardarPlanPago(payload: GuardarPlanPagoPayload): Promise<PlanPagoGuardado> {
  const { data } = await api.post<PlanPagoGuardado>("/cajera/planes", payload);
  return data;
}

export async function fetchPlanesPagoRegistrados(search?: string): Promise<PlanPagoResumen[]> {
  const { data } = await api.get<PlanPagoResumen[]>("/cajera/planes", { params: { search } });
  return Array.isArray(data) ? data : [];
}

export async function fetchPlanPago(id: number): Promise<PlanPagoGuardado> {
  const { data } = await api.get<PlanPagoGuardado>(`/cajera/planes/${id}`);
  return data;
}

export async function descargarPlanPagoRegistrado(id: number): Promise<Blob> {
  const { data } = await api.get<Blob>(`/cajera/planes/${id}/pdf`, { responseType: "blob" });
  return data;
}

export interface PagoPlanHistorial {
  id: number;
  fecha_pago: string;
  concepto: string;
  descripcion: string;
  monto: number;
  descuento_aplicado?: number;
  metodo_pago: string;
  numero_recibo: string;
  grupo_comprobante: string;
  observacion?: string | null;
  creado_en?: string | null;
  registrado_por_nombre?: string | null;
  es_descuento?: boolean;
  descuento_documento_url?: string | null;
}

export async function pagarItemsPlan(
  planId: number,
  payload: {
    items: Array<{ item_id: number; monto: number }>;
    metodo_pago: string;
    observacion?: string | null;
    descuento_pct?: number;
    descuento_documento_url?: string | null;
  },
): Promise<{
  ok: boolean;
  grupo_comprobante: string;
  pagos: Array<{ item_id: number; concepto: string; descripcion: string; monto: number; descuento_aplicado?: number; numero_recibo: string }>;
  total_pagado: number;
  total_beca: number;
  total_descuento: number;
  saldo: number;
  estado: string;
  metodo_pago: string;
  fecha_pago: string;
  registrado_por: string;
  observacion?: string | null;
  descuento_id?: number | null;
  descuento_pct?: number;
  descuento_monto?: number;
  descuento_motivo?: string | null;
  descuento_documento_url?: string | null;
  plan: PlanPagoGuardado;
}> {
  const { data } = await api.post(`/cajera/planes/${planId}/pagos`, payload);
  return data;
}

export async function subirDocumentoDescuentoPlan(planId: number, file: File): Promise<{ url: string }> {
  const formData = new FormData();
  formData.append("file", file);
  const { data } = await api.post<{ url: string }>(`/cajera/planes/${planId}/descuento/documento`, formData, {
    headers: { "Content-Type": "multipart/form-data" },
  });
  return data;
}

export async function fetchPagosPlan(planId: number): Promise<PagoPlanHistorial[]> {
  const { data } = await api.get<PagoPlanHistorial[]>(`/cajera/planes/${planId}/pagos`);
  return Array.isArray(data) ? data : [];
}

export async function aplicarBecaPlan(
  planId: number,
  payload: {
    beca_id: number;
    documento_url?: string | null;
    observacion?: string | null;
    items: Array<{ item_id: number; monto_beca: number }>;
  },
): Promise<PlanPagoGuardado> {
  const { data } = await api.post<PlanPagoGuardado>(`/cajera/planes/${planId}/beca`, payload);
  return data;
}

export async function descargarComprobantePago(
  grupoComprobante: string,
  incluirDescuento = false,
): Promise<Blob> {
  const { data } = await api.get<Blob>(`/cajera/comprobantes/${encodeURIComponent(grupoComprobante)}/pdf`, {
    responseType: "blob",
    params: incluirDescuento ? { incluir_descuento: true } : undefined,
  });
  return data;
}

export async function descargarHistorialPagosPlan(planId: number): Promise<Blob> {
  const { data } = await api.get<Blob>(`/cajera/planes/${planId}/pagos/pdf`, { responseType: "blob" });
  return data;
}

// ── Otros Ingresos / Aranceles Adicionales ──────────────────────────────────
export interface ConceptoOtroIngreso {
  id: number;
  codigo: string;
  nombre: string;
  monto_default: number;
  carreras_aplicables: string;
  descripcion: string | null;
  activo: boolean;
}

export interface AgregarCargoPlanPayload {
  concepto_id?: number | null;
  descripcion: string;
  monto: number;
  tipo?: string;
  observacion?: string | null;
  cobrar_inmediato?: boolean;
  monto_a_cobrar?: number | null;
  metodo_pago?: string;
}

export interface AgregarCargoPlanResponse {
  ok: boolean;
  item_id: number;
  descripcion: string;
  monto: number;
  total_plan: number;
  total_pagado: number;
  saldo: number;
  pago?: {
    pago_id: number;
    numero_recibo: string;
    grupo_comprobante: string;
    monto_pagado: number;
    saldo_pendiente: number;
  } | null;
  mensaje: string;
}

export async function fetchConceptosOtrosIngresos(): Promise<ConceptoOtroIngreso[]> {
  const { data } = await api.get<ConceptoOtroIngreso[]>("/cajera/conceptos-otros-ingresos");
  return Array.isArray(data) ? data : [];
}

export async function crearConceptoOtroIngreso(payload: {
  codigo: string;
  nombre: string;
  monto_default: number;
  carreras_aplicables?: string;
  descripcion?: string;
}): Promise<{ ok: boolean; id: number; mensaje: string }> {
  const { data } = await api.post("/cajera/conceptos-otros-ingresos", payload);
  return data;
}

export async function agregarCargoAPlan(
  planId: number,
  payload: AgregarCargoPlanPayload,
): Promise<AgregarCargoPlanResponse> {
  const { data } = await api.post<AgregarCargoPlanResponse>(`/cajera/planes/${planId}/agregar-cargo`, payload);
  return data;
}

export async function obtenerOCrearPlanEstudiante(
  estudianteId: number,
): Promise<{ plan_id: number; creado: boolean }> {
  const { data } = await api.post<{ plan_id: number; creado: boolean }>(
    `/cajera/estudiantes/${estudianteId}/obtener-o-crear-plan`,
  );
  return data;
}

// ── Mallas Curriculares ───────────────────────────────────────────────────────
export interface MallaItem {
  id: number;
  codigo: string;
  nombre: string;
  resolucion?: string | null;
  gestion_inicio?: string | null;
  gestion_fin?: string | null;
  descripcion?: string | null;
  activo: boolean;
  total_facultades: number;
  total_carreras: number;
  total_asignaturas: number;
}

export async function fetchMallas(): Promise<MallaItem[]> {
  const { data } = await api.get<MallaItem[]>("/mallas");
  return data;
}

export async function createMalla(payload: {
  codigo: string;
  nombre: string;
  resolucion?: string;
  gestion_inicio?: string;
  gestion_fin?: string;
  descripcion?: string;
  clonar_de_malla_id?: number;
}): Promise<MallaItem> {
  const { data } = await api.post<MallaItem>("/mallas", payload);
  return data;
}

export async function clonarTodaLaMalla(
  destinoId: number,
  origenId: number
): Promise<{ ok: boolean; total_asignaturas_clonadas: number; message: string }> {
  const { data } = await api.post(`/mallas/${destinoId}/clonar-desde/${origenId}`);
  return data;
}

export async function activarMallaVigente(
  mallaId: number
): Promise<{ ok: boolean; malla_id: number; nombre: string; message: string }> {
  const { data } = await api.post(`/mallas/${mallaId}/activar`);
  return data;
}

export async function toggleMallaActivo(
  mallaId: number
): Promise<{ ok: boolean; malla_id: number; activo: boolean; message: string }> {
  const { data } = await api.patch(`/mallas/${mallaId}/toggle`);
  return data;
}

export async function updateMalla(
  mallaId: number,
  payload: Partial<MallaItem>
): Promise<MallaItem> {
  const { data } = await api.patch<MallaItem>(`/mallas/${mallaId}`, payload);
  return data;
}

export async function deleteMalla(id: number): Promise<{ ok: boolean }> {
  const { data } = await api.delete<{ ok: boolean }>(`/mallas/${id}`);
  return data;
}


// ── Turnos (admin) ─────────────────────────────────────────────────────────────

export async function fetchTurnosAdmin(): Promise<Turno[]> {
  const { data } = await api.get<Turno[]>("/periodos-clase/turnos");
  return Array.isArray(data) ? data : [];
}


// ── Bloques Horarios / PeriodosClase (admin CRUD) ──────────────────────────────

export async function fetchPeriodosClaseAdmin(solo_activos = false): Promise<PeriodoClase[]> {
  const { data } = await api.get<PeriodoClase[]>("/periodos-clase", {
    params: { solo_activos },
  });
  return Array.isArray(data) ? data : [];
}

export async function createPeriodoClase(payload: {
  codigo: string;
  nombre: string;
  turno_id: number;
  es_modular: boolean;
  hora_inicio: string;
  hora_fin: string;
}): Promise<PeriodoClase> {
  const { data } = await api.post<PeriodoClase>("/periodos-clase", payload);
  return data;
}

export async function updatePeriodoClase(
  id: number,
  payload: Partial<{
    codigo: string;
    nombre: string;
    turno_id: number;
    es_modular: boolean;
    hora_inicio: string;
    hora_fin: string;
    activo: boolean;
  }>
): Promise<PeriodoClase> {
  const { data } = await api.patch<PeriodoClase>(`/periodos-clase/${id}`, payload);
  return data;
}

export async function deletePeriodoClase(id: number): Promise<void> {
  await api.delete(`/periodos-clase/${id}`);
}

export interface PerfilEstudiante {
  id: number;
  cedula_identidad: string;
  emision_ci?: string | null;
  nombres: string;
  apellido_paterno?: string | null;
  apellido_materno?: string | null;
  nombre_completo: string;
  correo_institucional?: string | null;
  correo?: string | null;
  codigo_estudiante?: string | null;
  phone?: string | null;
  activo: boolean;
  matricula_id?: number | null;
  numero_matricula?: string | null;
  carrera_id?: number | null;
  carrera_nombre?: string | null;
  periodo_id?: number | null;
  periodo_nombre?: string | null;
}

export async function fetchMiPerfilEstudiante(): Promise<PerfilEstudiante> {
  const { data } = await api.get<PerfilEstudiante>("/estudiantes/mi-perfil");
  return data;
}

export interface EstudianteDashboardData {
  estudiante: {
    id: number;
    nombre_completo: string;
    nombres: string;
    primer_nombre: string;
    codigo_estudiante: string;
    carrera_nombre: string;
    periodo_nombre: string;
    gestion: string;
    numero_matricula?: string | null;
  };
  metricas: {
    materias_inscritas: number;
    materias_trend: string;
    promedio_general: number;
    promedio_trend: string;
    asistencia_general: number;
    asistencia_trend: string;
    saldo_pendiente: number;
    saldo_formateado: string;
    alerta_saldo: boolean;
  };
  rendimiento: {
    promedio_actual: number;
    meta: number;
    calificacion_texto: string;
    historico: { periodo: string; promedio: number }[];
  };
  proximas_clases: {
    hora: string;
    asignatura: string;
    aula: string;
  }[];
  ultimas_calificaciones: {
    materia: string;
    evaluacion: string;
    nota: number;
    estado: string;
  }[];
  notificaciones: {
    id: number | string;
    tipo?: "CALIFICACION" | "CUOTA" | string;
    titulo: string;
    descripcion: string;
    fecha: string;
    color: string;
    monto?: number;
    destino?: string;
  }[];
}

export async function fetchEstudianteDashboard(): Promise<EstudianteDashboardData> {
  const { data } = await api.get<EstudianteDashboardData>("/estudiantes/dashboard");
  return data;
}

export interface EstudiantePerfilDetalle {
  id: number;
  cedula_identidad: string;
  emision_ci?: string | null;
  extension_ci?: string | null;
  ci_completo: string;
  nombres: string;
  apellido_paterno?: string | null;
  apellido_materno?: string | null;
  nombre_completo: string;
  fecha_nacimiento?: string | null;
  fecha_nacimiento_fmt?: string | null;
  phone?: string | null;
  correo?: string | null;
  correo_institucional?: string | null;
  direccion?: string | null;
  codigo_estudiante: string;
  fecha_registro_fmt?: string | null;
  observacion_texto?: string | null;
  genero: string;
  estado_estudiante_nombre?: string | null;
  carrera_id?: number | null;
  carrera_nombre?: string | null;
  facultad_id?: number | null;
  facultad_nombre?: string | null;
  modalidad_academica_nombre?: string | null;
  turno_nombre?: string | null;
  grupo_nombre?: string | null;
  matricula_id?: number | null;
  numero_matricula?: string | null;
  fecha_matricula_fmt?: string | null;
  periodo_nombre?: string | null;
  gestion?: string | number | null;
  saldo_pendiente_num: number;
  saldo_formateado: string;
  estado_cuenta: string;
  estado_beca: string;
  foto_url?: string | null;
}

export async function fetchMiPerfilDetallado(): Promise<EstudiantePerfilDetalle> {
  const { data } = await api.get<EstudiantePerfilDetalle>("/estudiantes/mi-perfil");
  return data;
}

export async function updateMiPerfil(payload: {
  phone?: string;
  correo?: string;
  direccion?: string;
}): Promise<{ ok: boolean; message: string }> {
  const { data } = await api.patch<{ ok: boolean; message: string }>("/estudiantes/mi-perfil", payload);
  return data;
}

export async function uploadFotoPerfilEstudiante(file: File): Promise<{ ok: boolean; url: string; message: string }> {
  const formData = new FormData();
  formData.append("file", file);
  const { data } = await api.post<{ ok: boolean; url: string; message: string }>("/estudiantes/mi-perfil/foto", formData, {
    headers: { "Content-Type": "multipart/form-data" },
  });
  return data;
}

// ── Kardex Académico del Estudiante ──────────────────────────────────
export interface EstudianteKardexMateria {
  id: string;
  inscripcion_id?: number | null;
  asignatura_id: number;
  gestion: string;
  periodo: string;
  codigo: string;
  materia: string;
  nombre?: string;
  nivel: string;
  nota_final?: number | null;
  instancia?: number | null;
  periodo_nombre?: string;
  carrera_nombre?: string;
  es_extra?: boolean;
  estado: "Aprobado" | "Reprobado" | "En curso" | "Convalidado" | "Baja";
  docente?: string;
  estado_inscripcion?: string;
  historial_calificaciones?: {
    tipo: string;
    valor: number;
    aprobado: boolean;
  }[];
  convalidacion?: {
    institucion_origen: string;
    resolucion: string;
    fecha: string;
    materia_reconocida: string;
  } | null;
}

export interface EstudianteKardexResumen {
  aprobadas_count: number;
  aprobadas_pct: number;
  reprobadas_count: number;
  reprobadas_pct: number;
  pendientes_count: number;
  pendientes_pct: number;
  convalidadas_count: number;
  convalidadas_pct: number;
  en_curso_count: number;
  total_materias: number;
}

export interface EstudianteKardexData {
  estudiante: {
    id: number;
    cedula_identidad: string;
    emision_ci?: string | null;
    extension_ci?: string | null;
    nombres: string;
    apellido_paterno?: string | null;
    apellido_materno?: string | null;
    nombre_completo: string;
    codigo_estudiante: string;
    estado_estudiante_nombre?: string | null;
    carrera_nombre?: string | null;
    facultad_nombre?: string | null;
    periodo_nombre?: string | null;
    gestion?: string | number | null;
    foto_url?: string | null;
  };
  resumen: EstudianteKardexResumen;
  materias: EstudianteKardexMateria[];
  gestiones_disponibles: string[];
  periodos_disponibles: string[];
}

export async function fetchMiKardex(): Promise<EstudianteKardexData> {
  const { data } = await api.get<EstudianteKardexData>("/estudiantes/mi-kardex");
  return data;
}

// ── Asistencias del Estudiante ──────────────────────────────────────────
export interface EstudianteAsistenciaSesion {
  fecha: string | null;
  estado_codigo: string;
  estado_nombre: string;
  cuenta_como_falta: boolean;
  observacion?: string | null;
}

export interface EstudianteAsistenciaMateria {
  oferta_asignatura_id: number;
  asignatura_nombre: string;
  asignatura_codigo: string;
  carrera_nombre: string;
  periodo_nombre: string;
  turno_nombre: string;
  grupo_nombre: string;
  total_sesiones: number;
  presentes: number;
  retrasos: number;
  licencias: number;
  faltas: number;
  porcentaje_asistencia: number;
  en_riesgo: boolean;
  sesiones: EstudianteAsistenciaSesion[];
}

export interface EstudianteAsistenciasResponse {
  resumen: {
    total_materias: number;
    total_sesiones: number;
    presentes: number;
    retrasos: number;
    licencias: number;
    faltas: number;
    porcentaje_general: number;
  };
  materias: EstudianteAsistenciaMateria[];
}

export async function fetchMisAsistencias(): Promise<EstudianteAsistenciasResponse> {
  const { data } = await api.get<EstudianteAsistenciasResponse>("/estudiantes/mis-asistencias");
  return data;
}

export interface EstudianteCalificacionParcial {
  inscripcion_id?: number;
  oferta_asignatura_id: number | null;
  asignatura_nombre: string;
  asignatura_codigo: string;
  carrera_nombre: string;
  periodo_nombre: string;
  gestion?: string | null;
  p1_total: number | null;
  p2_total: number | null;
  p3_total: number | null;
  ef_total: number | null;
  nota_final_total: number | null;
  segunda_instancia: number | null;
  nota_final: number | null;
  observacion: string | null;
}

export async function fetchMisCalificacionesParciales(): Promise<{ items: EstudianteCalificacionParcial[] }> {
  const { data } = await api.get<{ items: EstudianteCalificacionParcial[] }>("/estudiantes/mis-calificaciones-parciales");
  return data;
}

export interface RiesgoAsistenciaCarrera {
  carrera_id: number | null;
  carrera_nombre: string;
  total_registros: number;
  presentes: number;
  retrasos: number;
  licencias: number;
  faltas: number;
  porcentaje_asistencia: number;
}

export interface RiesgoAsistenciaEstudiante {
  estudiante_id: number;
  nombre_completo: string;
  cedula_identidad: string;
  phone: string;
  carrera_nombre: string;
  asignatura_nombre: string;
  total_sesiones: number;
  presentes: number;
  retrasos: number;
  licencias: number;
  faltas: number;
  porcentaje_asistencia: number;
}

export interface ReporteRiesgoAsistenciaResponse {
  umbral_aplicado: number;
  por_carrera: RiesgoAsistenciaCarrera[];
  estudiantes_riesgo: RiesgoAsistenciaEstudiante[];
}

export async function fetchReporteRiesgoAsistencia(params: {
  periodo_academico_id?: number;
  periodo_ids?: number[];
  carrera_ids?: number[];
  fecha_inicio?: string;
  fecha_fin?: string;
  min_faltas?: number;
}): Promise<ReporteRiesgoAsistenciaResponse> {
  const query: Record<string, string | number> = {};
  if (params.periodo_academico_id) query.periodo_academico_id = params.periodo_academico_id;
  if (params.periodo_ids && params.periodo_ids.length > 0) query.periodo_ids = params.periodo_ids.join(",");
  if (params.carrera_ids && params.carrera_ids.length > 0) query.carrera_ids = params.carrera_ids.join(",");
  if (params.fecha_inicio) query.fecha_inicio = params.fecha_inicio;
  if (params.fecha_fin) query.fecha_fin = params.fecha_fin;
  if (params.min_faltas) query.min_faltas = params.min_faltas;
  const { data } = await api.get<ReporteRiesgoAsistenciaResponse>("/asistencias/reporte-riesgo", { params: query });
  return data;
}

// ── Horario del Estudiante ─────────────────────────────────────────────
export interface EstudianteHorarioBloque {
  id: number;
  oferta_id: number;
  asignatura_id: number;
  asignatura_codigo: string;
  asignatura_nombre: string;
  docente_id?: number | null;
  docente_nombre: string;
  dia_semana: number;
  dia_nombre: string;
  hora_inicio: string;
  hora_fin: string;
  duracion_horas: number;
  turno?: string;
  grupo?: string;
}

export interface EstudianteHorarioMateria {
  oferta_id: number;
  asignatura_id: number;
  codigo: string;
  nombre: string;
  carrera_nombre?: string;
  docente_nombre: string;
  turno: string;
  grupo: string;
  estado_inscripcion: string;
  horarios: string[];
  horas_semanales: number;
}

export interface EstudianteHorarioResumen {
  materias_inscritas: number;
  horas_semanales: number;
  dias_clases: number;
}

export interface PeriodoDisponibleItem {
  id: number;
  nombre: string;
  gestion: string | number;
}

export interface EstudianteHorarioData {
  estudiante: {
    id: number;
    nombre_completo?: string | null;
    codigo_estudiante?: string | null;
    cedula_identidad?: string | null;
    carrera_nombre?: string | null;
    facultad_nombre?: string | null;
    gestion?: string | number | null;
    periodo_nombre?: string | null;
    periodo_id?: number | null;
    turno_nombre?: string | null;
    grupo_nombre?: string | null;
    foto_url?: string | null;
  };
  resumen: EstudianteHorarioResumen;
  periodos_disponibles: PeriodoDisponibleItem[];
  periodo_activo_id: number | null;
  horario_semanal: EstudianteHorarioBloque[];
  materias: EstudianteHorarioMateria[];
}

export async function fetchMiHorarioEstudiante(periodoAcademicoId?: number): Promise<EstudianteHorarioData> {
  const params = periodoAcademicoId ? { periodo_academico_id: periodoAcademicoId } : {};
  const { data } = await api.get<EstudianteHorarioData>("/estudiantes/mi-horario", { params });
  return data;
}

export async function fetchMateriaDetalle(ofertaId: number): Promise<EstudianteHorarioMateria> {
  const { data } = await api.get<EstudianteHorarioMateria>(`/estudiantes/materias/${ofertaId}/detalle`);
  return data;
}

// ── Turnos de Caja y Arqueo ──────────────────────────────────────────
export interface TurnoCajaActual {
  id: number;
  usuario_id: number;
  cajero_nombre: string;
  cajero_usuario: string;
  fecha_apertura: string;
  monto_inicial: number;
  total_efectivo: number;
  total_qr: number;
  total_transferencia: number;
  total_otros: number;
  total_recaudado: number;
  cantidad_transacciones: number;
  saldo_esperado_efectivo: number;
  estado: string;
  observacion_apertura?: string | null;
}

export interface EstadoActualTurnoResponse {
  tiene_turno_abierto: boolean;
  turno: TurnoCajaActual | null;
}

export interface AbrirTurnoCajaPayload {
  monto_inicial?: number;
  observacion?: string;
}

export interface ReciboTurnoItem {
  id?: number;
  numero_recibo: string;
  grupo_comprobante?: string;
  concepto: string;
  descripcion?: string;
  monto: number;
  metodo_pago: string;
  fecha_pago?: string;
  hora?: string;
  estudiante_nombre: string;
  estudiante_ci?: string;
}

export interface ResumenActualTurnoResponse {
  turno_id: number;
  usuario_id: number;
  cajero_nombre: string;
  cajero_usuario: string;
  fecha_apertura: string;
  monto_inicial: number;
  total_efectivo: number;
  total_qr: number;
  total_transferencia: number;
  total_otros: number;
  total_recaudado: number;
  saldo_esperado_efectivo: number;
  cantidad_transacciones: number;
  por_concepto: { concepto: string; monto: number }[];
  recibos: ReciboTurnoItem[];
}

export interface CerrarTurnoCajaPayload {
  total_efectivo_real: number;
  observacion_cierre?: string;
  turno_id?: number;
}

export interface CerrarTurnoCajaResponse {
  ok: boolean;
  mensaje: string;
  turno_id: number;
  monto_inicial: number;
  total_efectivo_cobrado: number;
  saldo_esperado_efectivo: number;
  total_efectivo_real: number;
  diferencia_efectivo: number;
  cuadre: "CUADRADO" | "FALTANTE" | "SOBRANTE";
  total_qr_cobrado: number;
  total_transferencia_cobrado: number;
  total_recaudado: number;
  total_transacciones: number;
}

export interface TurnoCajaListItem {
  id: number;
  usuario_id: number;
  cajero_nombre: string;
  cajero_usuario: string;
  fecha_apertura: string;
  fecha_cierre?: string | null;
  monto_inicial: number;
  total_efectivo_cobrado: number;
  total_qr_cobrado: number;
  total_transferencia_cobrado: number;
  total_otros_cobrado: number;
  total_recaudado: number;
  total_transacciones: number;
  saldo_esperado_efectivo: number;
  total_efectivo_real?: number | null;
  diferencia_efectivo?: number | null;
  estado: string;
  cerrado_por_nombre?: string | null;
  observacion_apertura?: string | null;
  observacion_cierre?: string | null;
}

export interface TurnosCajaListResponse {
  items: TurnoCajaListItem[];
  total: number;
  page: number;
  page_size: number;
  totales: {
    suma_recaudado: number;
    suma_efectivo: number;
    suma_qr: number;
    suma_transferencia: number;
    suma_diferencias: number;
    abiertos_count: number;
    cerrados_count: number;
  };
}

export async function fetchEstadoActualTurnoCaja(): Promise<EstadoActualTurnoResponse> {
  const { data } = await api.get<EstadoActualTurnoResponse>("/cajera/turnos/estado-actual");
  return data;
}

export async function abrirTurnoCaja(payload: AbrirTurnoCajaPayload): Promise<{ ok: boolean; mensaje: string; turno: any }> {
  const { data } = await api.post("/cajera/turnos/abrir", payload);
  return data;
}

export async function fetchResumenActualTurnoCaja(): Promise<ResumenActualTurnoResponse> {
  const { data } = await api.get<ResumenActualTurnoResponse>("/cajera/turnos/resumen-actual");
  return data;
}

export async function cerrarTurnoCaja(payload: CerrarTurnoCajaPayload): Promise<CerrarTurnoCajaResponse> {
  const { data } = await api.post<CerrarTurnoCajaResponse>("/cajera/turnos/cerrar", payload);
  return data;
}

export async function fetchTurnosCaja(params?: {
  fecha_inicio?: string;
  fecha_fin?: string;
  usuario_id?: number;
  estado?: string;
  page?: number;
  page_size?: number;
}): Promise<TurnosCajaListResponse> {
  const { data } = await api.get<TurnosCajaListResponse>("/cajera/turnos", { params });
  return data;
}

export async function fetchDetalleTurnoCaja(turnoId: number): Promise<TurnoCajaListItem & { recibos: ReciboTurnoItem[] }> {
  const { data } = await api.get(`/cajera/turnos/${turnoId}`);
  return data;
}

export async function descargarActaArqueoPdf(turnoId: number): Promise<Blob> {
  const { data } = await api.get<Blob>(`/cajera/turnos/${turnoId}/acta-pdf`, { responseType: "blob" });
  return data;
}

// ── Control de Cajas en Vivo y Auditoría de Cobros ──────────────────────────
export interface CajaEstadoItem {
  caja_numero: number;
  caja_codigo: string;
  usuario_id: number;
  nombre_usuario: string;
  nombre_completo: string;
  rol: string;
  en_funcion: boolean;
  estado: "EN_FUNCION" | "SIN_INICIAR";
  turno_id: number | null;
  fecha_apertura: string | null;
  hora_apertura: string | null;
  monto_inicial: number;
  total_efectivo: number;
  total_qr: number;
  total_transferencia: number;
  total_recaudado: number;
  saldo_esperado_efectivo: number;
  cantidad_transacciones: number;
  observacion_apertura?: string | null;
  ultimo_cierre?: string | null;
  ultimo_recaudado?: number | null;
}

export interface ResumenControlCajas {
  total_cajas: number;
  cajas_activas: number;
  cajas_sin_iniciar: number;
  operaciones_hoy: number;
  total_recaudado_hoy: number;
  total_efectivo_hoy: number;
  total_qr_hoy: number;
  total_transferencia_hoy: number;
}

export interface ControlCajasResponse {
  cajas: CajaEstadoItem[];
  resumen_global: ResumenControlCajas;
}

export async function fetchEstadoControlCajas(): Promise<ControlCajasResponse> {
  const { data } = await api.get<ControlCajasResponse>("/cajera/control-cajas/estado");
  return data;
}

export interface AuditoriaCobrosParams {
  cajero_id?: number | null;
  fecha_inicio?: string;
  fecha_fin?: string;
  filtro_temporal?: "hoy" | "semana" | "mes" | "personalizado" | "todos";
  concepto?: string;
  metodo_pago?: string;
  search?: string;
  page?: number;
  page_size?: number;
}

export interface PagoAuditoriaItem {
  id: number;
  numero_recibo: string;
  grupo_comprobante?: string | null;
  cantidad_cuotas?: number;
  concepto: string;
  descripcion?: string | null;
  monto: number;
  descuento_aplicado?: number;
  metodo_pago: string;
  fecha_pago: string;
  hora?: string | null;
  creado_en?: string | null;
  turno_caja_id?: number | null;
  observacion?: string | null;
  estado: string;
  estudiante_id: number;
  estudiante_nombre: string;
  estudiante_ci?: string | null;
  carrera_nombre?: string | null;
  cajero_id: number;
  cajero_nombre: string;
  cajero_usuario: string;
  descuento_pct?: number;
  descuento_subtotal?: number;
  descuento_monto?: number;
  descuento_motivo?: string | null;
  descuento_documento_url?: string | null;
  descuento_aplicado_por?: string | null;
  descuento_creado_en?: string | null;
  cuotas_detalle?: Array<{
    numero_recibo: string;
    descripcion: string;
    nro_cuota?: number | null;
    monto: number;
    descuento_aplicado: number;
  }>;
}

export interface AuditoriaCobrosResponse {
  items: PagoAuditoriaItem[];
  total: number;
  total_registros?: number;
  page: number;
  page_size: number;
  totales: {
    suma_recaudado: number;
    suma_efectivo: number;
    suma_qr: number;
    suma_transferencia: number;
    suma_descuento?: number;
    cantidad_operaciones: number;
  };
}

export async function fetchAuditoriaCobros(params?: AuditoriaCobrosParams): Promise<AuditoriaCobrosResponse> {
  const { data } = await api.get<AuditoriaCobrosResponse>("/cajera/auditoria-cobros", { params });
  return data;
}

export async function fetchReporteAsistencias(params: {
  page?: number;
  page_size?: number;
  carrera_id?: number | null;
  oferta_asignatura_id?: number | null;
  periodo_academico_id?: number | null;
  nivel_academico_id?: number | null;
  turno_id?: number | null;
  estado?: "PRESENTE" | "FALTA" | "JUSTIFICADO" | "RETRASO" | "LICENCIA" | "CONGELADO" | "ABANDONO" | null;
  solo_en_riesgo?: boolean;
  umbral_riesgo?: number;
}): Promise<{ items: ReporteAsistenciaAlumno[]; meta: { page: number; page_size: number; total: number; total_pages: number } }> {
  const q: Record<string, string | number | boolean> = {
    page: params.page ?? 1,
    page_size: params.page_size ?? 25,
  };
  if (params.carrera_id) q.carrera_id = params.carrera_id;
  if (params.oferta_asignatura_id) q.oferta_asignatura_id = params.oferta_asignatura_id;
  if (params.periodo_academico_id) q.periodo_academico_id = params.periodo_academico_id;
  if (params.nivel_academico_id) q.nivel_academico_id = params.nivel_academico_id;
  if (params.turno_id) q.turno_id = params.turno_id;
  if (params.estado) q.estado = params.estado;
  if (params.solo_en_riesgo) q.solo_en_riesgo = true;
  if (params.umbral_riesgo != null) q.umbral_riesgo = params.umbral_riesgo;
  const { data } = await api.get("/asistencias/reporte", { params: q });
  return data as { items: ReporteAsistenciaAlumno[]; meta: { page: number; page_size: number; total: number; total_pages: number } };
}

// ── Mi Estado de Cuenta Estudiante ────────────────────────────────────
export interface EstudianteEstadoCuentaHeader {
  id: number;
  nombres: string;
  apellido_paterno?: string | null;
  apellido_materno?: string | null;
  nombre_completo: string;
  codigo_estudiante?: string | null;
  cedula_identidad?: string | null;
  carrera_id?: number | null;
  carrera_nombre?: string | null;
  facultad_id?: number | null;
  facultad_nombre?: string | null;
  periodo_nombre?: string | null;
  gestion?: number | null;
  foto_url?: string | null;
}

export interface ResumenPlanData {
  total_plan: number;
  total_pagado: number;
  saldo_pendiente: number;
  descuento_aplicado: number;
  monto_original: number;
  monto_final: number;
  porcentaje_pagado: number;
  estado: string;
  estado_display: string;
}

export interface DetalleCuentaData {
  plan_id?: number | null;
  nombre_plan: string;
  carrera: string;
  periodo: string;
  total_colegiatura: number;
  total_inicial: number;
  anticipo_aplicado: number;
  monto_original: number;
  descuentos_aplicados: number;
  monto_final: number;
  total_pagado: number;
  saldo_pendiente: number;
  estado: string;
  observacion?: string | null;
}

export interface ReciboAsociadoItem {
  pago_id: number;
  numero_recibo: string;
  monto: number;
  fecha_pago?: string | null;
  metodo_pago: string;
  grupo_comprobante?: string | null;
}

export interface CuotaItemData {
  id: number;
  nro_cuota: number;
  tipo: string;
  concepto: string;
  fecha_vencimiento: string;
  monto_original: number;
  descuento_aplicado: number;
  monto_final: number;
  monto_pagado: number;
  saldo_pendiente: number;
  estado: "PAGADO" | "PENDIENTE" | "VENCIDO" | string;
  recibos?: ReciboAsociadoItem[];
}

export interface PagoHistorialData {
  id: number;
  numero_recibo: string;
  fecha_pago: string;
  concepto: string;
  descripcion: string;
  monto: number;
  metodo_pago: string;
  estado: string;
  grupo_comprobante?: string | null;
  plan_item_id?: number | null;
  nro_cuota?: number | null;
}

export interface BecaBeneficioItem {
  id: number;
  tipo_beca: string;
  codigo?: string | null;
  descripcion?: string | null;
  porcentaje_descuento: number;
  monto_descontado: number;
  estado: string;
  condicion?: string | null;
}

export interface BecaDescuentoData {
  tiene_beneficio: boolean;
  beneficios: BecaBeneficioItem[];
  monto_original: number;
  descuento_aplicado: number;
  monto_final: number;
}

export interface OtroIngresoTransaccion {
  id: number;
  numero_recibo: string;
  fecha: string;
  concepto: string;
  descripcion: string;
  monto: number;
  metodo_pago: string;
  estado: string;
  grupo_comprobante?: string | null;
}

export interface ConceptoCatalogoItem {
  id: number;
  codigo: string;
  nombre: string;
  monto_default: number;
  descripcion?: string | null;
  carreras_aplicables?: string | null;
}

export interface OtrosIngresosData {
  tiene_otros_ingresos: boolean;
  transacciones: OtroIngresoTransaccion[];
  conceptos_catalogo: ConceptoCatalogoItem[];
}

export interface EstudianteEstadoCuentaData {
  estudiante: EstudianteEstadoCuentaHeader;
  gestiones_disponibles: number[];
  gestion_activa: number;
  tiene_plan: boolean;
  resumen_plan: ResumenPlanData;
  detalle_cuenta: DetalleCuentaData;
  cronograma_cuotas: CuotaItemData[];
  historial_pagos: PagoHistorialData[];
  becas_descuentos: BecaDescuentoData;
  otros_ingresos: OtrosIngresosData;
}

export interface ReciboDetalleData {
  pago_id: number;
  numero_recibo: string;
  nombre_estudiante: string;
  codigo_estudiante: string;
  cedula_identidad: string;
  carrera: string;
  fecha_pago: string;
  metodo_pago: string;
  concepto: string;
  descripcion: string;
  monto: number;
  estado: string;
  grupo_comprobante?: string | null;
  observacion?: string | null;
}

export async function fetchMiEstadoCuenta(gestion?: number): Promise<EstudianteEstadoCuentaData> {
  const params = gestion ? { gestion } : {};
  const { data } = await api.get<EstudianteEstadoCuentaData>("/estudiantes/estado-cuenta", { params });
  return data;
}

export async function fetchReciboDetalle(pagoId: number): Promise<ReciboDetalleData> {
  const { data } = await api.get<ReciboDetalleData>(`/estudiantes/recibos/${pagoId}/detalle`);
  return data;
}

export async function descargarReciboPdf(pagoId: number): Promise<Blob> {
  const { data } = await api.get<Blob>(`/estudiantes/recibos/${pagoId}/pdf`, { responseType: "blob" });
  return data;
}

export interface PeriodoCierreInfo {
  periodo_id: number;
  nombre: string;
  codigo: string;
  activo: boolean;
  actual: boolean;
  academico_cerrado: boolean;
  cierre_financiero: {
    id: number;
    fecha_cierre: string;
    cerrado_por_id: number;
    cerrado_por_nombre: string;
    total_ingresos_recaudados: number;
    porcentaje_cobranza: number;
  } | null;
  requiere_cierre_caja: boolean;
}

export interface ReporteCierreGestionData {
  periodo: {
    id: number;
    nombre: string;
    codigo: string;
    activo: boolean;
    actual: boolean;
    academico_cerrado: boolean;
  };
  es_historico_fijo: boolean;
  cierre_info: {
    id: number;
    fecha_cierre: string;
    cerrado_por_id: number;
    cerrado_por_nombre: string;
    observacion?: string | null;
  } | null;
  resumen_general: {
    total_ingresos_recaudados: number;
    total_proyectado: number;
    total_deuda_pendiente: number;
    porcentaje_cobranza: number;
    total_estudiantes_evaluados: number;
    total_estudiantes_concluidos: number;
    total_estudiantes_con_deuda: number;
    total_estudiantes_abandono: number;
    total_estudiantes_congelados: number;
    total_estudiantes_licencia?: number;
    total_estudiantes_licencia_vigentes?: number;
    total_estudiantes_licencia_programadas?: number;
    total_estudiantes_licencia_sin_fechas?: number;
    saldo_licencias?: number;
    carrera_mayor_ingreso: string;
    carrera_menor_ingreso: string;
  };
  resumen_carreras: Array<{
    carrera_id: number;
    carrera_nombre: string;
    total_estudiantes: number;
    total_recaudado: number;
    total_proyectado: number;
    total_deuda: number;
    porcentaje_cobranza: number;
    al_dia_count: number;
    deudores_count: number;
    abandono_count?: number;
    congelado_count?: number;
    licencia_count?: number;
  }>;
  resumen_turnos: Array<{
    turno_nombre: string;
    total_estudiantes: number;
    total_recaudado: number;
    total_proyectado: number;
    total_deuda: number;
    porcentaje_cobranza: number;
  }>;
  resumen_grupos: Array<{
    grupo_codigo: string;
    total_estudiantes: number;
    total_recaudado: number;
    total_deuda: number;
  }>;
  deudores_snapshot: Array<{
    plan_id: number;
    estudiante_id: number;
    nombre_completo: string;
    codigo_estudiante: string;
    cedula_identidad: string;
    carrera_id: number;
    carrera_nombre: string;
    nivel_id?: number;
    nivel_nombre?: string;
    turno_id?: number;
    turno_nombre: string;
    grupo_id?: number;
    grupo_codigo: string;
    total_plan: number;
    total_pagado: number;
    total_beca?: number;
    saldo: number;
    cuotas_adeudadas: number;
    estado_academico: string;
    estado?: string;
    es_licencia?: boolean;
    licencia_fecha_inicio?: string | null;
    licencia_fecha_fin?: string | null;
    licencia_retorno?: string | null;
    licencia_motivo?: string | null;
    licencia_estado?: string | null;
  }>;
  filtros_disponibles?: {
    carreras: Array<{ id: number; nombre: string }>;
    niveles: Array<{ id: number; nombre: string }>;
    turnos: Array<{ id: number; nombre: string }>;
    grupos: Array<{ id: number; nombre: string }>;
  };
}

export interface VerificarDeudaEstudianteData {
  estudiante_id: number;
  tiene_deuda: boolean;
  total_deuda: number;
  tiene_deuda_anterior: boolean;
  total_deuda_anterior: number;
  detalles: Array<{
    plan_id: number;
    periodo_id: number;
    periodo_nombre: string;
    periodo_codigo: string;
    periodo_actual: boolean;
    carrera_nombre: string;
    total_plan: number;
    total_pagado: number;
    saldo: number;
    cuotas_adeudadas: number;
    plan_estado: string;
  }>;
  tiene_deuda_historica?: boolean;
  total_deuda_historica?: number;
  deudas_historicas?: Array<{
    id: number;
    ci: string;
    nombre_completo: string;
    carrera: string;
    turno?: string;
    estado_academico: string;
    gestion: string;
    regimen?: string;
    plan_pago?: string;
    cantidad_materias?: number | null;
    deuda_pasada_2025: number;
    saldo_1_2026: number;
    saldo_2_2026: number;
    monto_total?: number;
    saldo: number;
    observacion?: string;
    plan_asignado_id?: number | null;
  }>;
}

export async function fetchPeriodosParaCierre(): Promise<PeriodoCierreInfo[]> {
  const { data } = await api.get<PeriodoCierreInfo[]>("/cajera/cierres-gestion/periodos");
  return data;
}

export async function fetchReporteCierreGestion(periodoId: number): Promise<ReporteCierreGestionData> {
  const { data } = await api.get<ReporteCierreGestionData>(`/cajera/cierres-gestion/${periodoId}/reporte`);
  return data;
}

export async function ejecutarCierreGestion(periodoId: number, observacion?: string): Promise<ReporteCierreGestionData> {
  const { data } = await api.post<ReporteCierreGestionData>(`/cajera/cierres-gestion/${periodoId}/cerrar`, { observacion });
  return data;
}

export async function exportarInformeEjecutivoCierrePdf(periodoId: number): Promise<Blob> {
  const { data } = await api.get<Blob>(`/cajera/cierres-gestion/${periodoId}/informe-ejecutivo-pdf`, {
    responseType: "blob",
  });
  return data;
}

export async function exportarInformeConsolidadoCierrePdf(periodoIds: number[]): Promise<Blob> {
  const { data } = await api.get<Blob>(`/cajera/cierres-gestion/informe-consolidado-pdf`, {
    params: { periodo_ids: periodoIds.join(",") },
    responseType: "blob",
  });
  return data;
}

export async function exportarPadronDeudoresPdf(periodoId: number): Promise<Blob> {
  const { data } = await api.get<Blob>(`/cajera/cierres-gestion/${periodoId}/padron-deudores-pdf`, {
    responseType: "blob",
  });
  return data;
}

export async function exportarPadronEstudiantesPdf(params: {
  periodoIds: number[];
  carreraId?: number | "";
  nivelId?: number | "";
  turnoId?: number | "";
  grupoId?: number | "";
}): Promise<Blob> {
  const query: Record<string, string | number> = {
    periodo_ids: params.periodoIds.join(","),
  };
  if (params.carreraId !== undefined && params.carreraId !== "") query.carrera_id = params.carreraId;
  if (params.nivelId !== undefined && params.nivelId !== "") query.nivel_id = params.nivelId;
  if (params.turnoId !== undefined && params.turnoId !== "") query.turno_id = params.turnoId;
  if (params.grupoId !== undefined && params.grupoId !== "") query.grupo_id = params.grupoId;
  const { data } = await api.get<Blob>(`/cajera/cierres-gestion/padron-estudiantes-pdf`, {
    params: query,
    responseType: "blob",
  });
  return data;
}

export async function verificarDeudaEstudiante(estudianteId: number): Promise<VerificarDeudaEstudianteData> {
  const { data } = await api.get<VerificarDeudaEstudianteData>(`/cajera/estudiantes/${estudianteId}/verificar-deuda`);
  return data;
}

// ═══════════════════════════════════════════════════════════════════════
// PANEL DE CONTROL CAJERA
// ═══════════════════════════════════════════════════════════════════════

export interface PagoCobroCajera {
  id: number;
  numero_recibo: string;
  fecha_pago: string | null;
  creado_en: string | null;
  monto: number;
  metodo_pago: string;
  concepto: string;
  estado: string;
  nombre_completo: string;
  cedula_identidad: string;
  carrera_nombre: string;
}

export interface ResumenCobrosCajera {
  total_cobrado: number;
  efectivo: number;
  qr: number;
  transferencia: number;
  otros: number;
  cantidad_recibos: number;
}

export interface MiPanelCajeraData {
  fecha: string;
  es_hoy: boolean;
  cajera: string;
  resumen: ResumenCobrosCajera;
  pagos: PagoCobroCajera[];
}

export interface MisReportesCajeraData {
  tipo_filtro: string;
  fecha_inicio: string;
  fecha_fin: string;
  cajera: string;
  resumen: ResumenCobrosCajera;
  pagos: PagoCobroCajera[];
}

export interface MisReportesCajeraParams {
  tipo_filtro?: "diario" | "semanal" | "personalizado";
  fecha_inicio?: string;
  fecha_fin?: string;
  metodo_pago?: string;
}

export async function fetchMiPanelCajera(fecha?: string): Promise<MiPanelCajeraData> {
  const params: Record<string, string> = {};
  if (fecha) params.fecha = fecha;
  const { data } = await api.get<MiPanelCajeraData>("/cajera/mi-panel", { params });
  return data;
}

export async function fetchMisReportesCajera(params: MisReportesCajeraParams): Promise<MisReportesCajeraData> {
  const { data } = await api.get<MisReportesCajeraData>("/cajera/mis-reportes", { params });
  return data;
}

export async function exportarReporteCobrosCajeraPdf(params: MisReportesCajeraParams): Promise<Blob> {
  const { data } = await api.get<Blob>("/cajera/mis-reportes/exportar-pdf", {
    params,
    responseType: "blob",
  });
  return data;
}

// ── Deudas Históricas (Recuperación de Deuda) ─────────────────────────────
export interface DeudaHistoricaRow {
  id?: number;
  estudiante_id?: number | null;
  nro?: string | null;
  codigo_estudiante?: string | null;
  ci: string;
  nombre_completo: string;
  genero?: string | null;
  telefono?: string | null;
  correo?: string | null;
  carrera: string;
  turno?: string | null;
  estado_academico?: string | null;
  gestion: string;
  regimen?: string | null;
  plan_pago?: string | null;
  cantidad_materias?: number | null;
  deuda_pasada_2025: number;
  saldo_1_2026: number;
  saldo_2_2026: number;
  monto_total: number;
  monto_pagado?: number;
  saldo?: number;
  estado_deuda?: string;
  observacion?: string | null;
  plan_asignado_id?: number | null;
}

export interface ImportDeudaHistoricaResult {
  ok: boolean;
  insertados: number;
  emparejados: number;
  sin_vincular: number;
  con_deuda: number;
  sin_deuda: number;
  omitidos_sin_deuda: number;
  total_monto: number;
}

export interface ProgresoImportacionDeuda {
  tipo: "inicio" | "progreso" | "fin" | "error";
  total?: number;
  procesados?: number;
  porcentaje?: number;
  actual?: string;
  ci?: string;
  mensaje?: string;
  error?: string;
  resultado?: ImportDeudaHistoricaResult;
}

export async function fetchDeudasHistoricas(): Promise<{ items: DeudaHistoricaRow[] }> {
  const { data } = await api.get<{ items: DeudaHistoricaRow[] }>("/cajera/deudas-historicas");
  return data;
}

export async function deleteDeudasHistoricas(): Promise<{ ok: boolean; eliminados: number }> {
  const { data } = await api.delete<{ ok: boolean; eliminados: number }>("/cajera/deudas-historicas");
  return data;
}

export async function pagarDeudaHistorica(
  deudaId: number,
  monto: number
): Promise<{ ok: boolean; saldo: number; monto_pagado: number; estado_deuda: string }> {
  const { data } = await api.post<{ ok: boolean; saldo: number; monto_pagado: number; estado_deuda: string }>(
    `/cajera/deudas-historicas/${deudaId}/pagar`,
    { monto }
  );
  return data;
}

export async function importarDeudasHistoricasStream(
  file: File,
  onProgreso: (p: ProgresoImportacionDeuda) => void
): Promise<ImportDeudaHistoricaResult> {
  const formData = new FormData();
  formData.append("file", file);

  const token = localStorage.getItem(TOKEN_KEY);
  const response = await fetch(`${API_URL}/cajera/deudas-historicas/importar-excel-progreso`, {
    method: "POST",
    headers: {
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: formData,
  });

  if (!response.ok) {
    let errorMsg = "No se pudo iniciar la importación del archivo.";
    try {
      const errJson = await response.json();
      errorMsg = errJson.detail || errorMsg;
    } catch {
      // ignore
    }
    throw new Error(errorMsg);
  }

  const reader = response.body?.getReader();
  if (!reader) {
    throw new Error("El navegador no soporta lectura de flujo en tiempo real.");
  }

  const decoder = new TextDecoder("utf-8");
  let buffer = "";
  let resultadoFinal: ImportDeudaHistoricaResult | null = null;

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split("\n");
    buffer = lines.pop() ?? "";

    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed) continue;
      const item = JSON.parse(trimmed) as ProgresoImportacionDeuda;
      onProgreso(item);
      if (item.tipo === "fin" && item.resultado) {
        resultadoFinal = item.resultado;
      } else if (item.tipo === "error" && item.error) {
        throw new Error(item.error);
      }
    }
  }

  if (buffer.trim()) {
    const item = JSON.parse(buffer.trim()) as ProgresoImportacionDeuda;
    onProgreso(item);
    if (item.tipo === "fin" && item.resultado) {
      resultadoFinal = item.resultado;
    } else if (item.tipo === "error" && item.error) {
      throw new Error(item.error);
    }
  }

  if (!resultadoFinal) {
    throw new Error("No se recibió confirmación final del servidor.");
  }
  return resultadoFinal;
}


