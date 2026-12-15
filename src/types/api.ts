export interface PageMeta {
  page: number;
  page_size: number;
  total: number;
  total_pages: number;
}

export interface PaginatedResponse<T> {
  items: T[];
  meta: PageMeta;
}

export interface LoginPayload {
  username: string;
  password: string;
}

export interface UserSummary {
  id: number | string;
  usuario_login: string;
  nombre_completo: string;
  role_id: number | string | null;
  rol_codigo?: string | null;
  rol_nombre: string | null;
  permisos: string[];
}

export interface TokenResponse {
  access_token: string;
  token_type: string;
  user: UserSummary;
}

export interface ImportacionResultado {
  tipo: string;
  ok: boolean;
  carreras: number;
  asignaturas: number;
  estudiantes: number;
  inscripciones: number;
  asistencias: number;
  advertencias: string[];
  errores: string[];
}

export interface DistributionItem {
  label: string;
  total: number;
}

export interface MallaVigenteInfo {
  id: number;
  codigo: string;
  nombre: string;
  resolucion?: string | null;
  gestion_inicio?: string | null;
  gestion_fin?: string | null;
  descripcion?: string | null;
  total_asignaturas: number;
  total_carreras: number;
}

export interface CarreraDashboardItem {
  id: number;
  codigo: string;
  nombre: string;
  activo: boolean;
  modalidad?: string | null;
  total_asignaturas: number;
  total_estudiantes: number;
}

export interface CarreraMatriculaItem {
  carrera_id: number;
  carrera_codigo: string;
  carrera_nombre: string;
  modalidad?: string | null;
  total_matriculas: number;
  total_estudiantes: number;
  total_materias: number;
}

export interface PeriodoActualInfo {
  id: number;
  codigo: string;
  nombre: string;
  fecha_inicio?: string | null;
  fecha_fin?: string | null;
}

export interface EvolucionPeriodoItem {
  periodo_id: number;
  codigo: string;
  nombre: string;
  total_matriculas: number;
  total_estudiantes: number;
}

export interface ModalidadDistribucionItem {
  modalidad: string;
  total_estudiantes: number;
  total_matriculas: number;
  porcentaje: number;
}

export interface TopMateriaInscripcionItem {
  asignatura_id: number;
  codigo: string;
  nombre: string;
  total_inscripciones: number;
}

export interface EstudianteCarreraGraficaItem {
  carrera_id: number;
  codigo: string;
  nombre: string;
  total_estudiantes: number;
}

export interface DashboardResumen {
  total_estudiantes: number;
  total_estudiantes_activos?: number;
  total_carreras: number;
  total_carreras_activas?: number;
  total_asignaturas: number;
  total_asignaturas_malla?: number;
  total_matriculaciones: number;
  total_matriculas?: number;
  total_inscripciones?: number;
  total_estudiantes_inscriptos?: number;
  total_asistencias: number;
  malla_vigente?: MallaVigenteInfo | null;
  periodo_actual?: PeriodoActualInfo | null;
  carreras_malla?: CarreraDashboardItem[];
  estudiantes_por_carrera: DistributionItem[];
  matriculaciones_por_carrera?: CarreraMatriculaItem[];
  asistencias_por_estado: DistributionItem[];
  evolucion_matriculas?: EvolucionPeriodoItem[];
  matriculas_por_modalidad?: ModalidadDistribucionItem[];
  top_materias_inscripciones?: TopMateriaInscripcionItem[];
  estudiantes_por_carrera_grafica?: EstudianteCarreraGraficaItem[];
  tendencias?: Record<string, number>;
}

export interface DashboardDocenteResumen {
  total_asignaturas: number;
  total_matriculaciones: number;
  total_asistencias: number;
  asignaturas_por_carrera: DistributionItem[];
  asistencias_por_estado: DistributionItem[];
  matriculados_por_carrera: DistributionItem[];
}

export interface DashboardMKTCarreraItem {
  carrera_id: number | null;
  label: string;
  total: number;
}

export interface DashboardMKTSeguimientoItem {
  estudiante_id: number;
  nombre_completo: string;
  cedula_identidad: string | null;
  codigo_estudiante: string | null;
  estado_codigo: string | null;
  estado_nombre: string | null;
  carrera_preinscripcion_id: number | null;
  carrera_preinscripcion: string;
  carrera_inscripcion_id: number | null;
  carrera_inscripcion: string | null;
  condicion_beca: string;
  fecha_inscripcion: string | null;
}

export interface DashboardMKTResumen {
  total_preinscritos: number;
  total_inscritos: number;
  total_pendientes: number;
  total_regulares: number;
  total_becados: number;
  preinscritos_por_carrera: DashboardMKTCarreraItem[];
  estudiantes: DashboardMKTSeguimientoItem[];
}

export interface HorarioSimpleDocente {
  id: number;
  dia_semana: number;
  hora_inicio: string;
  hora_fin: string;
  aula?: string | null;
}

export interface AsignaturaDocente {
  asignacion_id: number;
  oferta_id: number;
  asignatura_id: number;
  asignatura_codigo?: string | null;
  asignatura_nombre: string;
  carrera_id?: number | null;
  carrera_codigo?: string | null;
  carrera_nombre: string;
  facultad_nombre?: string | null;
  periodo_nombre: string;
  fecha_inicio: string | null;
  fecha_fin: string | null;
  nivel_academico_id?: number | null;
  nivel_nombre?: string | null;
  turno_id?: number | null;
  turno_nombre: string | null;
  grupo_id?: number | null;
  grupo_nombre?: string | null;
  aula?: string | null;
  total_estudiantes?: number;
  horarios?: HorarioSimpleDocente[];
}

export interface EstudianteOfertaDocente {
  estudiante_id: number;
  cedula_identidad?: string | null;
  codigo_estudiante?: string | null;
  nombre_completo: string;
  nombres?: string | null;
  apellido_paterno?: string | null;
  apellido_materno?: string | null;
  correo?: string | null;
  telefono?: string | null;
  estado_estudiante?: string | null;
  estado_inscripcion?: string | null;
  fecha_inscripcion?: string | null;
}

export interface DetalleOfertaDocente {
  oferta_id: number;
  asignatura_id: number;
  asignatura_codigo?: string | null;
  asignatura_nombre: string;
  carrera_id?: number | null;
  carrera_codigo?: string | null;
  carrera_nombre: string;
  facultad_nombre?: string | null;
  periodo_nombre?: string | null;
  nivel_nombre?: string | null;
  turno_nombre?: string | null;
  grupo_nombre?: string | null;
  horarios: HorarioSimpleDocente[];
  total_estudiantes: number;
  estudiantes: EstudianteOfertaDocente[];
}

export interface OfertaDisponible {
  oferta_id: number;
  asignatura_nombre: string;
  carrera_nombre: string;
  periodo_nombre: string | null;
  fecha_inicio: string | null;
  fecha_fin: string | null;
  turno_nombre: string | null;
  nivel_nombre: string | null;
  grupo_nombre: string | null;
}

export interface Grupo {
  id: number;
  codigo: string;
  nombre: string;
  activo: boolean;
}

export interface Turno {
  id: number;
  codigo: string;
  nombre: string;
  activo: boolean;
}

export interface PeriodoClase {
  id: number;
  codigo: string;
  nombre: string;
  turno_id: number;
  turno_nombre?: string | null;
  es_modular: boolean;
  hora_inicio: string;
  hora_fin: string;
  activo: boolean;
}

export interface HorarioClaseCreate {
  dia_semana: number;
  hora_inicio: string;
  hora_fin: string;
}

export interface HorarioOfertaCreate {
  oferta_asignatura_id: number;
  horarios: HorarioClaseCreate[];
}

export interface HorarioClaseOut {
  id: number;
  dia_semana: number;
  hora_inicio: string;
  hora_fin: string;
}

export interface SesionOut {
  id: number;
  fecha_clase: string;
  estado_sesion: string;
}

export interface HorarioOfertaOut {
  oferta_asignatura_id: number;
  asignatura_nombre: string;
  carrera_nombre: string;
  horarios: HorarioClaseOut[];
  sesiones: SesionOut[];
}

export interface Estudiante {
  id: number;
  cedula_identidad: string | null;
  emision_ci: string | null;
  nombres: string;
  apellido_paterno: string | null;
  apellido_materno: string | null;
  nombre_completo: string;
  telefono: string | null;
  correo: string | null;
  correo_institucional?: string | null;
  genero_id: number | null;
  genero_nombre: string | null;
  estado_estudiante_id: number;
  estado_estudiante_nombre: string | null;
  observacion: string | null;
  activo: boolean;
  codigo_estudiante: string | null;
  ci_duplicado?: boolean;
  trabaja?: boolean;
  lugar_trabajo?: string | null;
  horario_trabajo?: string | null;
  plan_pago_id?: number | null;
  plan_pago_nombre?: string | null;
  carrera_id?: number | null;
  carrera_nombre?: string | null;
  carrera_preinscripcion_id?: number | null;
  fecha_nacimiento?: string | null;
  fecha_inscripcion?: string | null;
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
  turno_nombre?: string | null;
  periodo_ingreso_id?: number | null;
  tipo_inscripcion?: string | null;
  extension_ci?: string | null;
  gestion_ingreso?: string | null;
  registrado_por_id?: number | null;
  registrado_por_nombre?: string | null;
  foto_perfil_url?: string | null;
  foto_ci_url?: string | null;
  foto_diploma_url?: string | null;
}

export interface Facultad {
  id: number;
  codigo: string;
  nombre: string;
  descripcion: string | null;
  activo: boolean;
}

export interface Carrera {
  id: number;
  codigo: string;
  nombre: string;
  nombre_oficial: string | null;
  duracion: string | null;
  activo: boolean;
  modalidad_academica_id: number | null;
  modalidad_nombre?: string | null;
  facultad_id: number | null;
  facultad_nombre: string | null;
}

export interface Asignatura {
  id: number;
  codigo: string;
  nombre: string;
  nombre_normalizado: string | null;
  activo: boolean;
  carreras: string[];
}

export interface MateriaInscritaItem {
  id: number;
  asignatura_id?: number | null;
  asignatura_nombre: string;
  asignatura_codigo?: string | null;
  estado?: string | null;
}

export interface Matriculacion {
  id: number;
  fecha_registro: string | null;
  estado_inscripcion_id: number | null;
  estado_inscripcion_nombre: string | null;
  estudiante_id: number;
  estudiante_nombre: string;
  codigo_estudiante: string;
  asignatura_nombre: string;
  carrera_id?: number | null;
  carrera_nombre: string | null;
  periodo_academico_id?: number | null;
  periodo: string;
  nivel_texto: string;
  matriculacion_id?: number | null;
  numero_matricula?: string | null;
  tipo_inscripcion?: string | null;
  estado_pago_nombre?: string | null;
  total_materias?: number;
  materias?: MateriaInscritaItem[];
}

export interface Asistencia {
  id: number;
  fecha: string;
  estudiante_id: number;
  estudiante_nombre: string;
  codigo_estudiante: string;
  cedula_identidad?: string | null;
  asignatura_nombre: string;
  estado_asistencia_id: number | null;
  estado_asistencia: string | null;
  observacion: string | null;
  estado_estudiante: string | null;
}

export interface OfertaAsignaturaResumen {
  id: number;
  asignatura_id: number;
  asignatura_nombre: string;
  nivel_academico_id: number | null;
  nivel_nombre: string | null;
  nivel_texto?: string | null;
  turno_id: number | null;
  turno_nombre: string | null;
  grupo_id?: number | null;
  grupo_nombre?: string | null;
  grupo_codigo?: string | null;
  docente_nombre?: string | null;
  periodo_academico_id: number;
  periodo_nombre: string;
  modalidad_academica_id?: number | null;
  modalidad_nombre?: string | null;
  activo: boolean;
  codigo_en_carrera?: string | null;
}

export interface HorarioSlot {
  dia_semana: number;
  hora_inicio: string;
  hora_fin: string;
}

export interface OfertaParaMatricular extends OfertaAsignaturaResumen {
  aprobada: boolean;
  ya_activa: boolean;
  horarios: HorarioSlot[];
}

export interface CarreraEstudiante {
  id: number;
  nombre: string;
}

export interface SesionResumen {
  id: number;
  oferta_asignatura_id: number;
  fecha_clase: string;
  estado_sesion: string | null;
  observacion_general: string | null;
  asignatura_nombre: string | null;
  carrera_id?: number | null;
  carrera_nombre?: string | null;
  periodo_academico_id?: number | null;
  periodo_nombre?: string | null;
  grupo_codigo?: string | null;
  turno_nombre?: string | null;
  docente_nombre: string | null;
  docente_asistio?: boolean;
  verificado_por?: number | null;
  verificado_por_nombre?: string | null;
  verificado_en?: string | null;
  conteo_presentes?: number;
  conteo_faltas?: number;
  conteo_retrasos?: number;
  conteo_licencias?: number;
  creado_por?: number | null;
  creado_por_nombre?: string | null;
}

export interface ReporteAsistenciaAlumno {
  estudiante_id: number;
  nombre_completo: string;
  cedula_identidad?: string | null;
  codigo_estudiante?: string | null;
  carrera_nombre?: string | null;
  asignatura_nombre?: string | null;
  total_sesiones: number;
  total_presentes: number;
  total_faltas: number;
  total_licencias: number;
  porcentaje_asistencia: number;
  estado_estudiante?: string | null;
  en_riesgo_abandono?: boolean;
}

export interface AlumnoParaSesion {
  inscripcion_id: number;
  estudiante_id: number;
  nombre_completo: string;
  cedula_identidad: string | null;
  codigo_estudiante: string | null;
  ya_tiene_detalle: boolean;
  estado_asistencia_id: number | null;
  estado_asistencia: string | null;
  detalle_id: number | null;
  tiene_licencia?: boolean;
  licencia_motivo?: string | null;
  observacion?: string | null;
  estado_estudiante_codigo?: string | null;
  estado_estudiante_nombre?: string | null;
  modificado_por_asistente?: boolean;
  estado_original_docente_id?: number | null;
  estado_original_docente?: string | null;
}

export interface LicenciaEstudiante {
  id: number;
  estudiante_id: number;
  estudiante_nombre: string;
  cedula_identidad?: string | null;
  fecha_inicio: string;
  fecha_fin: string;
  motivo: string;
  documento_adjunto?: string | null;
  activo: boolean;
  registrado_por?: number | null;
  registrado_por_nombre?: string | null;
  estado_anterior_id?: number | null;
  creado_en: string;
}

export interface EstadoAsistencia {
  id: number;
  nombre: string;
}

export interface Docente {
  id: number;
  codigo_docente: string | null;
  nombres: string | null;
  apellidos: string | null;
  cedula_identidad: string | null;
  emision_ci: string | null;
  phone: string | null;
  correo: string | null;
  profesion: string | null;
  activo: boolean;
  usuario_id: number | null;
  nombre_usuario: string | null;
  creado_en: string;
  actualizado_en: string;
}

export interface Modalidad {
  id: number;
  codigo: string;
  nombre: string;
}

export interface PeriodoAcademico {
  id: number;
  codigo: string;
  nombre: string;
  modalidad_academica_id: number | null;
  modalidad_nombre: string | null;
  fecha_inicio: string | null;
  fecha_fin: string | null;
  actual: boolean;
  activo: boolean;
  creado_en: string;
  anio_pensum: number | null;
  malla_id?: number | null;
  malla_nombre?: string | null;
  malla_codigo?: string | null;
}

export interface CatalogoItem {
  id: number;
  nombre: string;
}

export interface NivelAcademico {
  id: number;
  codigo: string;
  nombre: string;
  descripcion: string | null;
  activo: boolean;
  carreras: string[];
}

export interface OfertaAsignatura {
  id: number;
  asignatura_id: number;
  asignatura_nombre: string;
  carrera_id: number;
  carrera_nombre: string;
  modalidad_academica_id: number | null;
  modalidad_nombre: string | null;
  periodo_academico_id: number;
  periodo_nombre: string;
  nivel_academico_id: number | null;
  nivel_nombre: string | null;
  turno_id: number | null;
  turno_nombre: string | null;
  grupo_id: number | null;
  grupo_nombre: string | null;
  activo: boolean;
}

export interface InscritoEnOferta {
  inscripcion_id: number;
  estudiante_id: number;
  nombre_completo: string;
  cedula_identidad: string | null;
  codigo_estudiante: string | null;
  estado_inscripcion: string | null;
}

export interface Rol {
  id: number;
  codigo: string;
  nombre: string;
}

export interface Usuario {
  id: number;
  nombre_usuario: string;
  nombre_completo: string;
  correo: string | null;
  activo: boolean;
  rol_id: number | null;
  rol_codigo: string | null;
  rol_nombre: string | null;
  creado_en: string;
  actualizado_en: string;
}

export interface GerencialFacultad {
  id: number;
  codigo: string;
  nombre: string;
  activo: boolean;
  total_carreras: number;
  total_ofertas: number;
  total_estudiantes: number;
  total_inscripciones: number;
}

export interface GerencialCarrera {
  id: number;
  codigo: string;
  nombre: string;
  activo: boolean;
  duracion: string | null;
  facultad_id: number | null;
  facultad_nombre: string | null;
  modalidad_academica_id: number | null;
  modalidad_nombre: string | null;
  total_ofertas: number;
  total_estudiantes: number;
  total_inscripciones: number;
}

export interface GerencialModalidad {
  id: number;
  nombre: string;
  total_carreras: number;
  total_ofertas: number;
  total_estudiantes: number;
  total_inscripciones: number;
}

export interface PensumItem {
  id: number;
  asignatura_id: number;
  asignatura_nombre: string;
  asignatura_codigo: string;
  carrera_id: number;
  carrera_nombre: string;
  nivel_academico_id: number | null;
  nivel_nombre: string | null;
}

export interface CalificacionRead {
  id: number;
  inscripcion_id: number;
  tipo_nota: string;
  valor: number;
  aprobado: boolean | null;
  registrado_por: number | null;
  fecha_registro: string;
  observacion: string | null;
  activo: boolean;
  estudiante_id: number | null;
  estudiante_nombre: string | null;
  codigo_estudiante: string | null;
  asignatura_nombre: string | null;
  periodo_nombre: string | null;
  oferta_asignatura_id: number | null;
}

export interface ResumenOfertaItem {
  inscripcion_id: number;
  estudiante_id: number;
  nombre_completo: string;
  codigo_estudiante: string | null;
  calificacion_id: number | null;
  tipo_nota: string | null;
  valor: number | null;
  aprobado: boolean | null;
  observacion: string | null;
}



export interface HorarioSlotSimple {
  id: number;
  dia_semana: number;
  hora_inicio: string;
  hora_fin: string;
}

export interface OfertaConHorarios {
  oferta_id: number;
  asignatura_nombre: string;
  carrera_nombre: string | null;
  nivel_nombre: string | null;
  turno_nombre: string | null;
  grupo_nombre: string | null;
  docente_id: number | null;
  docente_nombre: string | null;
  asignacion_docente_id: number | null;
  horarios: HorarioSlotSimple[];
}

export interface PlanificacionHorarioSlot {
  id: number;
  dia_semana: number;
  hora_inicio: string;
  hora_fin: string;
}

export interface PlanificacionDocente {
  asignacion_id: number;
  docente_id: number;
  docente_nombre: string;
  horarios: PlanificacionHorarioSlot[];
}

export interface PlanificacionGrupo {
  oferta_id: number;
  turno_id: number | null;
  turno_nombre: string | null;
  grupo_id: number | null;
  grupo_nombre: string | null;
  cupo_maximo: number | null;
  total_inscritos?: number;
  docentes: PlanificacionDocente[];
  horarios_sin_docente: PlanificacionHorarioSlot[];
}

export interface PlanificacionMateria {
  asignatura_id: number;
  codigo: string;
  asignatura_nombre: string;
  nivel_id: number | null;
  nivel_nombre: string | null;
  base_oferta_id: number | null;
  grupos: PlanificacionGrupo[];
}

export interface PanelAlumnoItem {
  estudiante_id: number;
  nombre_completo: string;
  cedula_identidad: string | null;
  materias_count: number;
  materias: string[];
  anio_pensum: number | null;
  es_nuevo: boolean;
}

export interface PanelAlumnosResponse {
  con_materias: PanelAlumnoItem[];
  sin_materias: PanelAlumnoItem[];
}

export interface BuscarEstudianteItem {
  id: number;
  nombre_completo: string;
  cedula_identidad: string | null;
  codigo_estudiante: string | null;
}

export interface HistorialCalificacion {
  id: number;
  tipo_nota: string;
  valor: number;
  aprobado: boolean | null;
  fecha_registro: string | null;
  observacion: string | null;
  registrado_por_nombre: string | null;
}

export interface HistorialInscripcion {
  inscripcion_id: number;
  oferta_asignatura_id: number;
  asignatura_nombre: string;
  carrera_nombre: string | null;
  facultad_nombre: string | null;
  periodo_nombre: string;
  periodo_fecha_inicio: string | null;
  turno_nombre: string | null;
  grupo_nombre: string | null;
  calificaciones: HistorialCalificacion[];
}

export interface HistorialEstudianteResponse {
  estudiante_id: number;
  nombre_completo: string;
  cedula_identidad: string | null;
  codigo_estudiante: string | null;
  historial: HistorialInscripcion[];
}

export interface EstudianteConCalificaciones {
  inscripcion_id: number;
  estudiante_id: number;
  nombre_completo: string;
  codigo_estudiante: string | null;
  cedula_identidad: string | null;
  calificaciones: HistorialCalificacion[];
}

export interface AdminPorOfertaResponse {
  oferta_id: number;
  asignatura_nombre: string;
  carrera_nombre: string | null;
  periodo_nombre: string;
  turno_nombre: string | null;
  grupo_nombre: string | null;
  docente_nombre: string | null;
  estudiantes: EstudianteConCalificaciones[];
}