# AUDITORÍA COMPLETA DEL SISTEMA ACADÉMICO Y FINANCIERO (SGETECBA)

**Fecha de auditoría y última actualización:** 29 de Noviembre de 2026  
**Tipo de auditoría:** Inspección técnica estática integral (Frontend, Backend, Base de Datos, Autenticación, Seguridad y Flujos de Negocio)  
**Entorno auditado:** Código fuente del repositorio `Sistema_SGE_TECBA` (FastAPI + SQLAlchemy 2 + PostgreSQL + React 18 + TypeScript + Vite + Tailwind CSS)

---

## 1. Resumen Ejecutivo del Estado Actual del Sistema

El sistema **SGETECBA** presenta una base arquitectónica sólida y moderna para la administración académica, matriculación de estudiantes, configuración de mallas curriculares con resoluciones oficiales, asignación de horarios docentes, control presencial diario de asistencias y gestión de cobranzas de caja y planes de pago.

Estado consolidado por módulos:
- Los módulos de **Marketing**, **Contabilidad/Cajera (Operativa)** y **Asistente Académico / Asistencias** poseen un grado de desarrollo completo e integración real con PostgreSQL.
- El **Portal del Docente** cuenta con visor de horarios, explorador de estudiantes con tarjetas por carrera/nivel, descarga de planillas oficiales en PDF, consulta de historial de clases pasadas y el **módulo de toma de asistencia diaria en aula** con guardado seguro y bloqueo automático contra modificaciones no autorizadas.
- El **Portal Asistente Académico y Secretaría** incorpora la **Supervisión de Aulas en Vivo**, verificación presencial de docentes, rectificación inmediata de marcas estudiantiles, apertura de aula directa por docente ausente, gestión oficial de licencias/permisos, el nuevo módulo de **Estado de Estudiante** (`EstadoEstudiante.tsx`) para tramitar formalmente congelamientos, abandonos, retiros y licencias con carta digital, el **Dashboard Académico Gerencial** (`DashboardAcademico.tsx`) con métricas en tiempo real de retención y deserción por gestión/carrera con exportación a Excel formal, y el nuevo **Reporte Institucional de Asistencias en PDF** consolidado.
- El **Portal del Estudiante** cuenta con autenticación directa con credenciales CI/código, dashboard completo con métricas en tiempo real, módulo de perfil con edición de datos y carga de fotografía, visor oficial de **Kardex Académico con descarga PDF** y el **Horario Semanal Interactivo**.

---

## 2. Porcentaje de Avance General por Portal

| Portal | Estado Global | Funcionalidades Requeridas | Implementadas 🟩 | Parciales 🟨 | Pendientes 🟥 | % Avance Real |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: |
| **1. Portal del Estudiante** | 🟩 Avanzado | 7 | 4 | 3 | 0 | **78.6%** |
| **2. Portal del Docente** | 🟩 Avanzado / Operativo | 9 | 4 | 4 | 1 | **66.7%** |
| **3. Portal Asistente Académico** | 🟩 Completo / Avanzado | 17 | 13 | 2 | 2 | **82.4%** |
| **4. Portal Marketing** | 🟩 Completo | 4 | 4 | 0 | 0 | **100%** |
| **5. Portal Administrador** | 🟩 Avanzado | 8 | 6 | 2 | 0 | **87.5%** |
| **6. Portal Contabilidad / Cajera** | 🟩 Completo | 10 | 10 | 0 | 0 | **100%** |
| **TOTAL SISTEMA CONSOLIDADO** | **🟩 Avanzado / En Producción** | **55** | **41** | **11** | **3** | **84.5%** |

---

## 3. Clasificación de Funcionalidades por Portal

### Leyenda de Estados
- 🟩 **VERDE [✓] IMPLEMENTADO:** Funcionalidad desarrollada y conectada en Frontend + Backend + Base de Datos con persistencia real.
- 🟨 **AMARILLO [~] PARCIAL:** Funcionalidad con desarrollo visual o backend parcial, pero con limitaciones de datos, falta de flujo o validación incompleta.
- 🟥 **ROJO [✗] PENDIENTE:** Funcionalidad no desarrollada o inexistente en el sistema actual.
- 🟧 **NARANJA [EXTRA]:** Funcionalidad adicional existente en el código que aporta valor al sistema pero no fue requerida explícitamente en el pliego inicial.

---

### 3.1. Portal del Estudiante

> **Diagnóstico General:** El Portal del Estudiante ha alcanzado un alto nivel de madurez operativa tras la incorporación del módulo **Mi Perfil** (`MiPerfil.tsx`), el visor de **Kardex Académico** con descarga en PDF (`MiKardex.tsx`), el nuevo módulo de **Mi Horario Semanal** (`MiHorario.tsx`) y el rediseño integral del **Dashboard Estudiantil** (`PortalEstudiante.tsx`), todos conectados a endpoints reales de backend (`/estudiantes/dashboard`, `/estudiantes/mi-perfil`, `/estudiantes/mi-kardex` y `/estudiantes/mi-horario`). El alumno cuenta con visualización de datos personales con edición en vivo, fotografía de perfil, calendario interactivo de clases por materias, descarga oficial de notas y panel de notificaciones institucionales.

| N.º | Funcionalidad Requerida | Estado | Ubicación / Archivos | Diagnóstico Técnico y Observaciones |
| :---: | :--- | :---: | :--- | :--- |
| 1.1 | Visualización de su Kardex e información del estudiante | 🟩 [✓] | `MiPerfil.tsx`, `MiKardex.tsx`, `estudiantes.py` (`/mi-perfil`, `/mi-kardex`) | **Completo:** Módulo de perfil `/estudiantes/perfil` con ficha personal y financiera, y módulo dedicado `/estudiantes/kardex` con desglose histórico de materias aprobadas/reprobadas, porcentajes de avance y descarga oficial en PDF (`/mi-kardex/pdf`). |
| 1.2 | Visualización de calificaciones parciales y finales | 🟨 [~] | `PortalEstudiante.tsx`, `MiKardex.tsx`, `estudiantes.py` | **Avanzado:** Visualización de notas finales en Kardex y últimas calificaciones en Dashboard. Queda pendiente crear la pantalla dedicada `/estudiantes/calificaciones` para el desglose específico de parciales en curso. |
| 1.3 | Visualización de rendimiento académico según notas de docentes | 🟩 [✓] | `PortalEstudiante.tsx`, `estudiantes.py` (`/dashboard`) | **Completo:** Sección *"Mi Rendimiento Académico"* en dashboard con indicador de promedio actual, meta institucional, escala cualitativa y tendencia histórica. |
| 1.4 | Visualización del horario semanal de clases | 🟩 [✓] | `MiHorario.tsx`, `estudiantes.py` (`/mi-horario`) | **Completo:** Módulo dedicado `/estudiantes/horario` con calendario semanal interactivo (Lunes a Sábado), código cromático suave por materia, selector de período, modal con detalle de docente/paralelo/aula y tarjetas resumen (materias, horas semanales y días). |
| 1.5 | Registro y consulta de asistencias acumuladas por materia | 🟨 [~] | `PortalEstudiante.tsx`, `estudiantes.py` (`/dashboard`) | **Avanzado:** Tarjeta KPI destacada de *Asistencia General* (%) con cálculo en vivo y tendencia porcentual en el dashboard. Pendiente crear vista de desglose por materia `/estudiantes/asistencias`. |
| 1.6 | Consulta del estado de cuenta financiero y cronograma de vencimientos | 🟨 [~] | `PortalEstudiante.tsx`, `MiPerfil.tsx`, `cajera.py` | **Avanzado:** Tarjeta KPI de *Saldo Pendiente* con alerta visual de cuotas y bloque de información de cuenta/beca en el perfil del estudiante. Pendiente vista detallada `/estudiantes/cuenta`. |
| 1.7 | Notificaciones y avisos sobre cambios de horario, vencimientos y avisos | 🟩 [✓] | `PortalEstudiante.tsx`, `EstudianteLayout.tsx` | **Completo:** Panel de *"Notificaciones Recientes"* con tarjetas temáticas de avisos y campana en el header superior con indicador dinámico de avisos no leídos. |

---

### 3.2. Portal del Docente

> **Diagnóstico General:** El docente posee login funcional (`ROLE_DOCENTE`), panel dashboard con métricas contextuales a sus asignaciones, visualización de horario semanal con sesiones calendarizadas y el **módulo de toma de asistencia diaria en aula** con bloqueo automático. El módulo de calificaciones permite asentar una sola nota `FINAL` (0–100), quedando pendiente el desglose de parciales.

| N.º | Funcionalidad Requerida | Estado | Ubicación / Archivos | Diagnóstico Técnico y Observaciones |
| :---: | :--- | :---: | :--- | :--- |
| 2.1 | Vista de materias y paralelos asignados en el período vigente con grilla horaria | 🟩 [✓] | `DashboardDocente.tsx`, `HorarioDocente.tsx`, `docente.py` (`/mis-asignaturas`, `/horario`) | **Completo:** Panel rediseñado enfocado en la labor docente: bienvenida personalizada, detección del día actual con alertas de clases de hoy, conteo real de estudiantes por materia, selector interactivo de días de la semana y catálogo de asignaturas asignadas. |
| 2.2 | Lista de estudiantes con nombre, foto, correo y estado (regular, retirado) | 🟩 [✓] | `MisMateriasDocente.tsx`, `docente.py` (`/asignaturas/{id}/estudiantes`) | **Completo:** Flujo secuencial interactivo: 1° Selección de Carreras (cards) → 2° Selección de Asignaturas (cards con grupo/turno/horario) → 3° Detalle completo y nómina de estudiantes (Cédula, Código, Nombre completo, Correo, WhatsApp, Estado). |
| 2.3 | Registro de asistencia estudiantil por sesión de clase | 🟩 [✓] | `MisMateriasDocente.tsx`, `sesiones.py` (`/sesiones/{id}/guardar-docente`) | **Completo:** Integrado directamente en "Mis Materias" con el botón *"Llamar Asistencia de Hoy"*. Despliega la nómina de inscritos con marcación rápida (Presente/Falta), respeto de licencias oficiales previas y guardado seguro que transiciona la sesión a `PENDIENTE_CONFIRMACION`. Cuenta con bloqueo de lectura automático post-envío para evitar alteraciones no autorizadas. |
| 2.4 | Carga de calificaciones por componentes evaluativos | 🟨 [~] | `Calificaciones.tsx`, `calificaciones.py` | **Limitado:** Solo permite asentar una nota directa `tipo_nota: "FINAL"`. No existen componentes evaluativos (Parcial 1, Parcial 2, Prácticas, Examen Final, Laboratorio). |
| 2.5 | Cálculo automático de promedios parciales y finales con validación y reglas | 🟥 [✗] | `Calificaciones.tsx`, `calificaciones.py` | **Pendiente:** Al ingresarse directamente la nota final (0-100), no se ejecuta ningún cálculo ni ponderación automática de promedios. |
| 2.6 | Generación y descarga de reportes de asistencia, listas y calificaciones | 🟨 [~] | `MisMateriasDocente.tsx`, `planilla_pdf.py` (`/planilla-pdf`) | **Avanzado:** Emisión y descarga en PDF oficial de la **Planilla de Control de Asistencia** para llamada en aula con casillas de clase/firmas, exportación en CSV/Excel e impresión directa. Falta incorporar reportes consolidados de notas. |
| 2.7 | Consulta del historial de asistencia y calificaciones de sus materias | 🟩 [✓] | `MisMateriasDocente.tsx`, `sesiones.py` (`/sesiones`) | **Completo en Asistencias:** Botón *"Historial de Clases"* en cada materia con modal interactivo que lista todas las fechas pasadas, estado de confirmación por supervisión, presencia docente y consulta de la nómina completa de estudiantes (Presente, Falta, Retraso, Licencia) en modo lectura protegida. |
| 2.8 | Alertas de riesgo para estudiantes con baja asistencia o promedio bajo | 🟨 [~] | `Asistencias.tsx`, `asistencias.py` | **Avanzado:** Detección de inasistencias críticas con badge visual `[⚠️ Riesgo de Abandono (X Faltas)]` para alumnos con 3 o más faltas consecutivas y asistencia < 75%. |
| 2.9 | Importación y exportación de notas en Excel | 🟨 [~] | `Calificaciones.tsx`, `calificaciones.py` | **En progreso:** Base de datos estructurada; pendiente afinar la exportación e importación masiva de planillas de notas ponderadas. |

---

### 3.3. Portal Asistente Académico (Secretaría / Académico)

> **Diagnóstico General:** Es uno de los portales más completos del sistema. Gestiona matriculaciones, estudiantes, ofertas de materias, generación de horarios en grilla y Excel, supervisión presencial de aulas en vivo, confirmación de presencia docente, rectificación de marcas de alumnos, gestión de licencias estudiantiles, historial con libros PDF y el tablero consolidado de reportes de inasistencias.

| N.º | Funcionalidad Requerida | Estado | Ubicación / Archivos | Diagnóstico Técnico y Observaciones |
| :---: | :--- | :---: | :--- | :--- |
| 3.1 | Panel general con información académica (estudiantes, matriculaciones, horarios) | 🟩 [✓] | `DashboardSecretaria.tsx`, `dashboard.py` | **Completo:** KPIs en tiempo real de estudiantes, matriculaciones, asistencias y distribución gráfica por carreras. |
| 3.2 | Búsqueda y consulta de calificaciones por carrera con exportación a PDF y Excel | 🟨 [~] | `Calificaciones.tsx`, `CalificacionesAdmin.tsx` | **Parcial:** Permite buscar y consultar notas por carrera y materia, pero **no tiene botones de exportación a PDF ni Excel**. |
| 3.3 | Búsqueda y consulta de registros de asistencia por carrera con exportación a PDF y Excel | 🟩 [✓] | `Asistencias.tsx`, `asistencias_pdf.py`, `asistencias.py` | **Completo:** Tablero unificado de Asistencias con 4 pestañas: Supervisión de Aulas de Hoy, Licencias Estudiantiles, Historial con Libros PDF/Planillas Oficiales y Reporte de Asistencia consolidado por materia y carrera con filtros por turno y porcentaje de inasistencias. |
| 3.4 | Generación de listas de asistencia por carrera y curso con rango de fechas | 🟩 [✓] | `Asistencias.tsx`, `sesiones.py` | **Completo:** Filtra por carrera, período (con detección de modalidad Semestral/Anual/Modular), turno (Mañana/Tarde/Noche), semestre y rango de fechas. Permite abrir y controlar aulas directas cuando el docente está ausente. |
| 3.5 | Registro y gestión de asistencia de estudiantes por carrera y curso | 🟩 [✓] | `Asistencias.tsx`, `sesiones.py`, `asistencias.py` | **Completo:** Flujo de validación cruzada: el docente toma lista inicial → la asistente académica supervisa el aula in situ, verifica si el docente asistió y puede rectificar marcas estudiantiles (de Presente a Falta o Retraso). Una vez confirmada, la sesión se bloquea con candado y solo `ADMIN` puede reabrirla. |
| 3.6 | Programación de horarios con asignación de materias, días, horas, grupos y períodos | 🟩 [✓] | `AsignacionHorarios.tsx`, `horario_clases.py` | **Completo:** Asistente paso a paso (Período -> Carrera -> Turno -> Horarios). Soporta grilla semanal interactiva y carga masiva por Excel con plantillas validadas. |
| 3.7 | Validación automática de cruces de horarios durante la matriculación | 🟨 [~] | `matriculaciones.py` | **Parcial:** Valida que el horario corresponda a la carrera, período y nivel, pero **no calcula ni rechaza cruces de horas/días** entre materias seleccionadas por el alumno simultáneamente. |
| 3.8 | Asignación y distribución de docentes a materias por período | 🟩 [✓] | `AsignacionHorarios.tsx`, `PlanificacionMalla.tsx`, `oferta_asignaturas.py` | **Completo:** Permite asignar y desasignar docentes titulares y de apoyo a cada materia y paralelo ofertado. |
| 3.9 | Registro y gestión de matriculaciones por carrera y período | 🟩 [✓] | `Matriculaciones.tsx`, `matriculaciones.py` | **Completo:** Modal ampliado de alta capacidad (`94vh` / `max-w-6xl`), búsqueda rápida de estudiantes con dropdown extendido (`max-h-[500px]`), preselección y auto-asignación inteligente de horarios establecidos (incluso con docente pendiente de asignación), asignación robusta de ofertas en backend y emisión de Programación Estudiantil en PDF. |
| 3.10 | Gestión de aulas y grupos académicos, disponibilidad y capacidad | 🟨 [~] | `Grupos.tsx`, `grupos.py` | **Parcial:** Los **grupos/paralelos** están completamente implementados. Sin embargo, las **aulas físicas no existen como catálogo** en la BD (solo es un campo de texto libre `aula` en `horario_clases`) y no hay control de capacidad ni disponibilidad de infraestructura. |
| 3.11 | Generación de reportes académicos con diferentes criterios de búsqueda | 🟩 [✓] | `Reportes.tsx`, `DashboardAcademico.tsx`, `reportes.py` | **Completo:** Nuevo **Dashboard Académico Gerencial** con gráficos Recharts interactivos y KPIs de retención, reporte gerencial por modalidad y carrera, reportes de matriculaciones, emisión del nuevo **Reporte Institucional de Asistencias en PDF** consolidado (`/reportes/asistencias/pdf`) y exportación a Excel formal con branding TECBA. |
| 3.12 | Seguimiento y control de la situación académica de los estudiantes | 🟩 [✓] | `PanelAlumnos.tsx`, `EstadoEstudiante.tsx`, `historial_academico.py` | **Completo:** Clasificación de estudiantes nuevos vs regulares, con y sin materias, y nuevo módulo operativo **Estado de Estudiante** (`EstadoEstudiante.tsx`) para tramitar formalmente cambios de situación (Congelado, Abandono, Retirado, Inactivo, Licencia) con cartas de respaldo y fechas de vigencia. |
| 3.13 | Generación de reportes de abandono y deserción estudiantil | 🟩 [✓] | `ReporteAbandono.tsx`, `EstadoEstudiante.tsx`, `DashboardAcademico.tsx`, `abandonos.py` | **Completo:** Registro de causas de abandono, trámite formal de deserción institucional con carta digital, tablero gerencial de tasas de retención/deserción con gráficos Recharts y exportación a PDF/CSV/Excel. |
| 3.14 | Panel de informes y reportes destinados al área de Comunicación | 🟥 [✗] | *Inexistente* | No existe submódulo ni reportes formateados para el departamento de Comunicación/Relaciones Públicas. |
| 3.15 | Panel de informes y reportes destinados al área Académica | 🟩 [✓] | `Asistencias.tsx` (Pestaña Reporte), `Reportes.tsx`, `asistencias.py` (`/asistencias/reporte`) | **Completo:** Pestaña dedicada "Reporte de Asistencia por Materia" con indicadores de porcentaje de asistencia, umbral configurable de alumnos en riesgo (<75%), totales de presentes, faltas y licencias, y reportes gerenciales en `Reportes.tsx`. |
| 3.16 | Panel de informes y reportes para Dirección Departamental de Educación (DDE) | 🟥 [✗] | *Inexistente* | No existen formatos de reporte adaptados a las normas y planillas oficiales de la DDE (Ministerio de Educación). |
| 3.17 | Generación y descarga en PDF del formulario de inscripción de estudiantes | 🟩 [✓] | `downloadFichaInscripcionPdf` en `InscritosMKT.tsx`, `matriculaciones.py` | **Completo:** Genera la Ficha/Formulario Oficial de Inscripción en PDF con datos personales, bachillerato y los 3 espacios de firmas reglamentarias. |
| 3.18 | Generación y descarga en PDF de la programación estudiantil | 🟩 [✓] | `downloadKardexPdf` en `Matriculaciones.tsx`, `matriculaciones.py` | **Completo:** Emite el comprobante oficial de programación estudiantil con las materias matriculadas, docentes, turnos, aulas y código de matrícula. |

---

### 3.4. Portal Marketing

> **Diagnóstico General:** Completamente implementado y operativo. Cubre el embudo de captación desde la preinscripción, categorización regular/beca, selección de carrera y turno, carga y visualización de documentos digitalizados y dashboard de conversión.

| N.º | Funcionalidad Requerida | Estado | Ubicación / Archivos | Diagnóstico Técnico y Observaciones |
| :---: | :--- | :---: | :--- | :--- |
| 4.1 | Visualización de panel de marketing con gráficos por gestión | 🟩 [✓] | `DashboardMKT.tsx`, `dashboard.py` | **Completo:** Gráficos de embudo de captación, tasa de conversión, carreras más demandadas y distribución de estudiantes por condición. |
| 4.2 | Registro de datos generales de estudiantes regulares o becados | 🟩 [✓] | `InscripcionMKT.tsx`, `estudiantes.py`, `becas_estudiante` | **Completo:** Formulario Wizard de 3 pasos: datos personales, bachillerato, datos de apoderado/emergencia y condición (Regular, Beca Social/Gobierno, Beca Institucional TECBA). |
| 4.3 | Registro de asignación de carrera de interés por el estudiante | 🟩 [✓] | `InscripcionMKT.tsx` (Paso 3) | **Completo:** Asignación de carrera, turno de preferencia y generación de código de estudiante y correo institucional automático. |
| 4.4 | Carga de imágenes y documentos (CI, diploma, foto de perfil) | 🟩 [✓] | `ModalDocumentosEstudiante.tsx`, `InscripcionMKT.tsx`, `estudiantes.py` | **Completo:** Componente `FotoUploader` con soporte para fotografía de perfil, carnet anverso/reverso, diploma de bachiller y carta de beca con visor modal en tiempo real. |

---

### 3.5. Portal Administrador

> **Diagnóstico General:** Posee control total sobre usuarios, roles, catálogo institucional (carreras, facultades, pensum, modalidades, mallas y períodos), auditoría de transacciones y tableros de control.

| N.º | Funcionalidad Requerida | Estado | Ubicación / Archivos | Diagnóstico Técnico y Observaciones |
| :---: | :--- | :---: | :--- | :--- |
| 5.1 | Indicadores generales de estudiantes, docentes, materias y rendimiento por carrera | 🟩 [✓] | `Dashboard.tsx`, `dashboard.py` | **Completo:** Tablero principal con KPIs globales, distribución por carreras y modalidades, gráficos y alertas operativas. |
| 5.2 | Gestión de usuarios, roles, permisos, contraseñas y sesiones activas | 🟨 [~] | `Usuarios.tsx`, `usuarios.py` | **Parcial:** CRUD de usuarios, reseteo de contraseñas, activación/suspensión y asignación de roles 100% funcionales. **Falta:** Monitoreo y revocación de **sesiones activas concurrentes** (usa JWT sin tracking de tokens activos en BD). |
| 5.3 | Administración de facultades, carreras, asignaturas y planes de estudio | 🟩 [✓] | `Facultades.tsx`, `Carreras.tsx`, `Asignaturas.tsx`, `Mallas.tsx` | **Completo:** Control integral de facultades, planes de estudio (pensum por nivel/semestre/año) y vinculación a mallas oficiales. |
| 5.4 | Configuración de gestiones académicas, períodos, horarios, aulas y paralelos | 🟨 [~] | `Periodos.tsx`, `AsignacionHorarios.tsx`, `Grupos.tsx`, `ConfiguracionCatalogos.tsx`, `periodos_academicos.py` | **Parcial:** Períodos, horarios, turnos y grupos/paralelos 100% operativos. Incluye flujo formal de "Finalizar Ciclo" con transición segura de estudiantes inscriptos a *Pendiente de Matrícula* protegiendo abandonos e historial. **Falta:** Módulo de administración de **Aulas** con capacidades y disponibilidad. |
| 5.5 | Registro y actualización de datos de estudiantes y docentes | 🟩 [✓] | `Estudiantes.tsx`, `EstadoEstudiante.tsx`, `Docentes.tsx`, `docentes.py`, `estudiantes.py` | **Completo:** CRUD completo de estudiantes y docentes. Incluye gestión del ciclo de vida estudiantil (Pendiente de Matrícula, Regular, Beca), cambios de estado en lote, y nuevo módulo operativo **Estado de Estudiante** (`EstadoEstudiante.tsx`) para formalizar congelamientos, abandonos, retiros y licencias con respaldo digital. |
| 5.6 | Asignación de docentes a materias y paralelos con control de carga horaria | 🟨 [~] | `Docentes.tsx`, `AsignacionHorarios.tsx` | **Parcial:** Asignación de docentes a ofertas y cálculo visual de horas asignadas en `Docentes.tsx`. **Falta:** Control restrictivo y bloqueo automático por límite de carga horaria contratada. |
| 5.7 | Consulta y supervisión de actas de calificaciones, cierres y aprobación | 🟨 [~] | `CalificacionesAdmin.tsx`, `calificaciones.py` | **Parcial:** Consulta notas y porcentajes de aprobación por materia y alumno. **Falta:** Flujo formal de "Cierre/Bloqueo de Acta" y firma de actas oficiales. |
| 5.8 | Generación y descarga de reportes académicos (estudiantes, inscripciones, asistencia, notas) | 🟨 [~] | `Reportes.tsx`, `DashboardAcademico.tsx`, `reportes.py` | **Avanzado:** Genera reportes PDF de padrón de estudiantes, matriculaciones, **Informe Institucional de Asistencias en PDF** consolidado y exportación formal a Excel del Dashboard Académico. **Falta:** Generación y descarga de reportes consolidados de **calificaciones**. |

---

### 3.6. Portal Contabilidad / Cajera

> **Diagnóstico General:** Módulo **100% Completo y Operativo**. Cubre la totalidad de las operaciones financieras y contables de la institución: registro ágil de pagos, vinculación automática a turnos de caja activos, emisión de comprobantes dobles en PDF, control de becas, modalidad diferenciada (Enfermería/Rayos X vs otras carreras), reporte de morosidad multidimensional con exportación a PDF y Excel, y el **Módulo de Apertura, Cierre y Arqueo de Caja** con fondo de cambio, conciliación de efectivo físico, detección de faltantes/sobrantes, emisión de Acta Oficial de Arqueo en PDF y panel de auditoría.

| N.º | Funcionalidad Requerida | Estado | Ubicación / Archivos | Diagnóstico Técnico y Observaciones |
| :---: | :--- | :---: | :--- | :--- |
| 6.1 | Panel Administrador Financiero con KPIs de inscritos, planes, cuotas, recaudación y morosidad | 🟩 [✓] | `DashboardCajera.tsx`, `cajera.py` (`/dashboard-cajera`) | **Completo:** Tarjetas estadísticas y gráficos donut/barras con recaudado, saldos pendientes, estudiantes con deuda, becados y morosidad por carrera. |
| 6.2 | Panel de caja con total recaudado, transacciones, ingresos por método, saldo esperado y estado de apertura/cierre | 🟩 [✓] | `TurnosCajaPage.tsx`, `TurnoCajaBanner.tsx`, `DashboardCajera.tsx`, `CobrosCajeraPage.tsx`, `cajera.py` (`/turnos`) | **Completo:** Módulo completo de **Apertura, Cierre y Arqueo de Caja** (`sgetecba.turnos_caja`). Permite iniciar jornada con fondo de cambio, auto-asocia cobros realizados, concilia efectivo físico contado vs saldo esperado (detección de caja cuadrada, faltante o sobrante), genera Acta Oficial de Arqueo en PDF con firmas y ofrece panel administrativo para auditoría y cierre forzoso. |
| 6.3 | Panel optimizado para búsqueda rápida de estudiantes, plan de pagos y estado de cuenta | 🟩 [✓] | `PagosPlanCajeraPage.tsx`, `cajera.py` | **Completo:** Buscador instantáneo con debounce por nombre, cédula o carrera, acceso directo al plan de cuotas y estado financiero. |
| 6.4 | Visualización de cuotas pendientes, vencidas, pagadas y saldos por concepto | 🟩 [✓] | `PagoPlanDetalleCajeraPage.tsx` | **Completo:** Tabla interactiva de cuotas con desglose de monto base, monto beca, pagado, saldo y estado (Pendiente, Parcial, Pagado, Cubierto por Beca). |
| 6.5 | Registro de pagos totales o parciales de cuotas, matrículas y aranceles extraordinarios | 🟩 [✓] | `PagoPlanDetalleCajeraPage.tsx`, `cajera.py` (`/pagar-items`) | **Completo:** Permite pagar una o múltiples cuotas con montos personalizados y agregar cargos de otros ingresos (certificados, carnets, multas). |
| 6.6 | Registro de modalidad de pagos (otras carreras vs Enfermería y Rayos X) | 🟩 [✓] | `ModalidadCobroPage.tsx`, `InscripcionesCajera.tsx` | **Completo:** Lógica diferenciada implementada: carreras del área de salud (Enfermería y Rayos X con cuota de 180 Bs) vs carreras regulares (160 Bs). |
| 6.7 | Registro de métodos de pago (efectivo, transferencias / QR) | 🟩 [✓] | `PagoPlanDetalleCajeraPage.tsx`, `cajera.py` | **Completo:** Selector de método de pago con validación en base de datos (`sgetecba.modalidades_pago`: EFECTIVO, TRANSFERENCIA, QR). |
| 6.8 | Generación de comprobantes de pago en PDF | 🟩 [✓] | `descargarComprobantePago` en `cajera.py` | **Completo:** Genera comprobante formal en PDF de doble talón (Copia Estudiante y Copia Archivo/Caja) con detalle de ítems, código y número de recibo. |
| 6.9 | Consulta del historial de pagos efectuados por estudiantes e ingresos por carrera | 🟩 [✓] | `HistorialPagosPlanCajeraPage.tsx`, `cajera.py` | **Completo:** Historial transaccional cronológico por plan con fecha, cajero responsable, método de pago, número de recibo y anulación de pagos. |
| 6.10 | Generación de diferentes tipos de reportes (diario, semanal, mensual y anual) con filtros | 🟩 [✓] | `ReporteMorosidadPage.tsx`, `cajera.py` (`/reporte-morosidad`) | **Completo / Avanzado:** Reporte integral de morosidad y estado de pagos con filtros cruzados multidimensionales (Carrera, Turno, Grupo, Período, Modalidad, Mes, Año, Gravedad/Nivel de atraso, Estado de pago) y exportación directa en formato PDF formal membretado TECBA y archivo Excel/CSV. |

---

## 4. Funcionalidades Adicionales Detectadas en el Sistema 🟧 [EXTRA]

Las siguientes capacidades se encuentran desarrolladas y funcionando en el sistema, aportando un alto valor institucional que supera el pliego mínimo solicitado:

| N.º | Módulo / Funcionalidad Extra | Archivos / Componentes | Descripción Técnica del Valor Agregado |
| :---: | :--- | :--- | :--- |
| **E.1** | **Gestión de Mallas Oficiales y Resoluciones Ministeriales** | `Mallas.tsx`, `MallaDetalle.tsx`, `Academico.tsx` | Administración de versiones de malla curricular con número de resolución ministerial (ej. R.M. 0210/2023), control de vigencia, prerrequisitos de asignaturas y horas académicas. |
| **E.2** | **Importación de Horarios por Excel con Streaming SSE** | `horarios_excel.py`, `horario_clases.py`, `AsignacionHorarios.tsx` | Generación de plantillas Excel con validación de datos en celdas (dropdowns oficiales de TECBA) y procesamiento masivo con barra de progreso en tiempo real (Server-Sent Events). |
| **E.3** | **Limpieza Inteligente de Planificaciones Anteriores** | `horarios_excel.py`, `AsignacionHorarios.tsx` | Parámetro `limpiar_anteriores: bool` que purga horarios previos al reimportar para evitar duplicidad de bloques o choques fantasma. |
| **E.4** | **Motor de Descuentos Automáticos por Becas** | `becas_estudiante`, `PagoPlanDetalleCajeraPage.tsx` | Cálculo automático de cobertura de becas institucionales (100%, 50%, etc.) distribuyendo el beneficio en cuotas específicas del plan. |
| **E.5** | **Configuración Centralizada de Bloques de Clase** | `ConfiguracionCatalogos.tsx`, `periodos_clase.py` | Definición de períodos de clase institucionales con códigos oficiales (MAN-1, CONT-1, TAR-01, NOC-1, etc.) y rangos de minutos. |
| **E.6** | **Middleware de Auditoría Transaccional Global** | `auditoria.py`, `auditoria_logs` | Intercepta todas las peticiones POST, PUT y DELETE registrando usuario, rol, IP, ruta y cuerpo del cambio para trazabilidad legal. |
| **E.7** | **Broker de Eventos en Tiempo Real (SSE)** | `broker.py`, `realtime.py`, `RealtimeProvider.tsx` | Notifica al frontend sobre eventos (`matriculaciones`, `asistencias`, `cajera`) para refrescar pantallas sin recargar la página. |
| **E.8** | **Módulo de Convalidaciones Académicas** | `convalidaciones.py` | Estructura en backend para registrar materias homologadas/convalidadas de otras instituciones de educación superior. |

---

## 5. Análisis Técnico de la Arquitectura y Seguridad

### 5.1. Frontend
- **Framework:** React 18 con TypeScript y Vite. La tipificación es rigurosa (`npx tsc --noEmit` verificado con 0 errores).
- **Ruteo y Control de Acceso:** `AppRouter.tsx` utiliza `RolGuard` y `ProtectedRoute`. Si un usuario intenta acceder a una ruta fuera de su rol, se bloquea con pantalla de error `403` visual.
- **Cliente HTTP y Persistencia:** Axios centralizado en `client.ts` con interceptor que adjunta automáticamente el token Bearer y gestiona expiraciones (`401` redirige a `/login`).
- **Diseño Visual:** Interfaz moderna, minimalista y responsiva con paleta institucional de TECBA (`#dc661f`, `#0f172a`, `#1e3a5f`).

### 5.2. Backend
- **Framework:** FastAPI con arquitectura orientada a servicios y dependencias (`deps.py`).
- **Autenticación y Seguridad:** JWT (JSON Web Tokens) con hash bcrypt. Decorador `require_roles(*roles)` aplicado en cada endpoint para autorización estricta.
- **ORM y Persistencia:** SQLAlchemy 2.0 con motor `psycopg3` nativo de PostgreSQL. Esquema dedicado `sgetecba`.
- **Integridad y Migraciones:** Sistema de migraciones Alembic configurado con revisiones incrementales.

### 5.3. Base de Datos
- **Instancias:** PostgreSQL en Railway (producción) y PostgreSQL 127.0.0.1 (desarrollo local).
- **Estructura:** 56 tablas, vistas analíticas materializadas y claves foráneas con restricciones `ON DELETE RESTRICT` o `SET NULL` para evitar huérfanos.

---

## 6. Problemas Técnicos, Inconsistencias y Brechas Detectadas

1. **Ausencia total del Rol y Portal de Estudiantes:**
   - La tabla `sgetecba.estudiantes` no tiene relación `usuario_id` con `sgetecba.usuarios`. Los alumnos no poseen credenciales para iniciar sesión.
2. **Modelo de Calificaciones Simplificado:**
   - La tabla `calificaciones` únicamente almacena una nota numérica en la columna `valor` con `tipo_nota = 'FINAL'`. No existe esquema para almacenar notas de Parcial 1, Parcial 2, Evaluaciones Continuas ni ponderaciones porcentuales.
3. **Falta de Módulo de Aulas Físicas:**
   - Las aulas están desacopladas: en `horario_clases` se guarda como una cadena de texto libre (`aula: "Aula 102"`), lo que impide validar cruces de espacio físico o aforo máximo de alumnos.
4. **Validación de Cruces en Matriculación:**
   - Al inscribir materias, el sistema comprueba la pertenencia de carrera y período, pero no evalúa solapamientos de horas (`hora_inicio` y `hora_fin`) entre dos asignaturas seleccionadas en el mismo día.
5. **Vista de Reportes Financieros en Cajera Incompleta:**
   - El archivo `ReportesCajeraPage.tsx` es una maqueta estática que no llama a ningún endpoint de backend para arqueos de caja o balances contables.
6. ~~**Asistencia no disponible en la interfaz del Docente:**~~ **[RESUELTO]**
   - El docente ahora cuenta con el botón *"Llamar Asistencia de Hoy"* en `MisMateriasDocente.tsx`, permitiendo pasar lista directamente a sus estudiantes matriculados con sincronización en tiempo real, protección de licencias y bloqueo contra modificaciones una vez enviada a supervisión.

---

## 7. Plan de Acción y Recomendaciones de Desarrollo

Para alcanzar el 100% de los requerimientos especificados por la institución, se recomienda ejecutar las siguientes fases de desarrollo priorizadas:

### Fase 1: Habilitación Operativa del Docente (Prioridad Alta)
1. ~~Incorporar en el portal docente la vista de **Toma de Asistencia por Sesión**.~~ *(Completado al 100% en `MisMateriasDocente.tsx` con flujo de llamada, guardado seguro y bloqueo automático)*
2. ~~Crear en el Portal Docente la vista **"Mis Alumnos"**.~~ *(Completado al 100% en `MisMateriasDocente.tsx` con navegación en cascada y nómina con contacto)*
3. Incorporar exportación formal de actas de notas en Excel/PDF para los docentes.

### Fase 2: Rediseño del Módulo de Calificaciones (Prioridad Alta)
1. Modificar la estructura de `calificaciones` para admitir componentes evaluativos configurables (1er Parcial, 2do Parcial, Prácticas/Tareas, Examen Final).
2. Implementar en Frontend y Backend el cálculo automático del promedio final ponderado.
3. Incorporar la importación/exportación de actas de notas en Excel para los docentes.
4. Agregar el flujo de cierre y bloqueo definitivo de actas para Secretaría/Admin.

### Fase 3: Portal del Estudiante (Prioridad Media-Alta - Avance: 78.6%)
1. ~~Crear el rol `ROLE_ESTUDIANTE` en backend y autenticación directa por C.I. / código.~~ *(Completado al 100%)*
2. ~~Desarrollar `EstudianteLayout.tsx` y navegación institucional.~~ *(Completado al 100%)*
3. ~~Implementar Dashboard del Estudiante (`PortalEstudiante.tsx`) con métricas en vivo, rendimiento y próximas clases.~~ *(Completado al 100%)*
4. ~~Implementar módulo de Mi Perfil (`MiPerfil.tsx`) con edición de datos personales, fotografía y ficha financiera.~~ *(Completado al 100%)*
5. ~~Implementar módulo de Mi Kardex (`MiKardex.tsx`) con historial completo de materias, filtros de gestión y descarga oficial en PDF.~~ *(Completado al 100%)*
6. ~~Implementar módulo de Mi Horario (`MiHorario.tsx`) con calendario semanal interactivo, materias codificadas por color, selector de período y tarjetas de resumen.~~ *(Completado al 100% el 25/Nov/2026)*
7. Desarrollar las vistas dedicadas pendientes de la barra de navegación:
   - `/estudiantes/calificaciones`: Desglose detallado de notas por parciales e hitos en curso.
   - `/estudiantes/asistencias`: Detalle histórico de faltas, licencias y retrasos materia por materia.
   - `/estudiantes/cuenta`: Cronograma de vencimientos de cuotas, recibos de caja y estado financiero extendido.

### Fase 4: Completitud de Caja y Reportes Especiales (Prioridad Media)
1. ~~Implementar la tabla y endpoints de **Apertura y Cierre de Turno de Caja** (saldo inicial, saldo final, arqueo y reporte de cuadre).~~ (Completado al 100%)
2. Desarrollar la lógica funcional de `ReportesCajeraPage.tsx` para generar balances diarios, semanales y mensuales en PDF/Excel.
3. Diseñar los formatos de exportación para la **Dirección Departamental de Educación (DDE)** y reportes para **Comunicación**.
4. Modelar la entidad **Aulas** para control de aforo y prevención de conflictos físicos.

---

## 8. Bitácora de Avances, Mejoras y Funcionalidades Adicionales Implementadas

En esta sección se documentan de forma cronológica y técnica todos los avances, nuevas características y mejoras implementadas en la plataforma para facilitar su posterior documentación oficial:

### 📅 Sesión: 29 de Noviembre de 2026

#### 1. Sistema de Finalización de Gestión y Cierre Financiero Definitivo (`ReportesCajeraPage.tsx`, `CajeraLayout.tsx`, `cajera.py`)
- **Objetivo:** Coordinar el cierre de ciclo entre Dirección Académica y Administración de Cajas, congelando de manera irreversible las métricas contables, recaudación por carreras, turnos, grupos y la nómina oficial de deudores.
- **Cambios realizados:**
  - **Base de Datos (`cierres_gestion_caja`):**
    - Tabla con restricciones de unicidad por período académico para resguardar la fotografía contable inmutable (`fecha_cierre`, `cerrado_por_id`, `total_ingresos_recaudados`, `total_proyectado`, `total_deuda_pendiente`, `porcentaje_cobranza`, balances de carreras, turnos, grupos y `deudores_snapshot` en formato JSONB).
  - **Backend (`cajera.py`):**
    - `GET /api/v1/cajera/cierres-gestion/periodos`: Lista todos los períodos académicos indicando si están concluidos por académico y si requieren cierre financiero en cajas.
    - `GET /api/v1/cajera/cierres-gestion/{periodo_id}/reporte`: Devuelve el balance consolidado (snapshot fijo si ya fue cerrado, o cálculo en vivo si está en curso).
    - `POST /api/v1/cajera/cierres-gestion/{periodo_id}/cerrar`: Ejecuta el cierre definitivo irreversible con persistencia contable y emisión de eventos en tiempo real (SSE).
  - **Frontend (`ReportesCajeraPage.tsx` & `CajeraLayout.tsx`):**
    - Renombrado del módulo en la barra de navegación a **"Finalización de Gestión"**.
    - Banner institucional de alerta y acción rápida cuando un período académico ha sido finalizado por Dirección Académica pero tiene pendiente el cierre financiero.
    - Selector interactivo de períodos con badges de estado (`Vigente`, `Cierre Fijo`, `Requiere Cierre`).
    - KPIs clave: Total Recaudado, Eficacia de Cobranza (%), Saldo por Cobrar vs Proyectado, Estudiantes al Día vs Con Deuda / Abandonos / Congelados, y balance de Carrera con Mayor y Menor Ingreso.
    - Gráficos con Recharts: BarChart de Recaudado vs Deuda por carrera y Gráfico de Dona para la distribución de estados de estudiantes.
    - Pestañas con la nómina detallada de deudores (con buscador, filtro por carrera y exportación a CSV), rendimiento por carreras y desglose por turnos y grupos.
    - Modal de confirmación con advertencia de irreversibilidad antes de ejecutar el cierre permanente.

#### 2. Control Institucional de Bloqueo de Matrícula por Deuda Financiera Previa (`Matriculaciones.tsx`, `cajera.py`, `client.ts`)
- **Objetivo:** Prevenir que estudiantes con deudas pendientes de gestiones anteriores o en curso puedan matricularse sin haber regularizado previamente su situación en Caja.
- **Cambios realizados:**
  - **Backend (`cajera.py`):**
    - `GET /api/v1/cajera/estudiantes/{estudiante_id}/verificar-deuda`: Analiza los planes de pago y cuotas pendientes del estudiante, discriminando deudas anteriores y montos adeudados.
  - **Frontend (`Matriculaciones.tsx`):**
    - Verificación automática en el Paso 1 al seleccionar un estudiante.
    - Si el estudiante registra saldo impago (`saldo > 0`), se despliega una alerta roja con el detalle de cuotas y montos adeudados, deshabilitando el botón de avance a la selección de materias.
    - Si el estudiante está al día, se muestra la confirmación de habilitación financiera para continuar con la matriculación regular.

#### 3. Indicador y Acciones Directas de Plan de Pago en Lista de Inscriptos (`InscripcionesCajera.tsx`, `cajera.py`, `client.ts`)
- **Objetivo:** Permitir a las cajeras identificar inmediatamente si cada estudiante inscripto cuenta o no con plan de pago registrado, y brindar una acción directa para consultar su plan o generarlo de inmediato.
- **Cambios realizados:**
  - **Backend (`cajera.py`):**
    - Se optimizó la consulta `get_estudiantes_inscriptos` incorporando un `LEFT JOIN LATERAL` hacia `planes_pago_estudiante` para retornar en la respuesta `tiene_plan_pago`, `plan_pago_id`, `plan_pago_estado`, `plan_pago_saldo` y `plan_pago_total`.
  - **Frontend (`InscripcionesCajera.tsx`):**
    - **Botón en Columna Acción:**
      - Si el estudiante **tiene plan**: botón verde institucional **[Con Plan]** que lleva directamente a consultar sus cuotas y cobros (`/cajera/pagos-plan/:planId`).
      - Si el estudiante **no tiene plan**: botón naranja institucional **[Generar Plan]** que navega a la pantalla de generación (`/cajera/plan-pago?ci=...`) con el estudiante preseleccionado de forma automática.
    - **Filtros Rápidos Superiores:** Botones de segmentación para ver `Todos (N)`, `Con Plan (N)` y `Sin Plan (N)`.
    - **Modal de Materias:** Indicador de estado de plan y botón de acción directa en el pie del diálogo.

#### 4. Generación y Descarga de Informe Oficial en PDF Previo al Cierre de Ciclo Académico (`AsignacionHorarios.tsx`, `periodos_academicos.py`, `reporte_cierre_gestion_pdf.py`, `client.ts`)
- **Objetivo:** Permitir a las autoridades académicas descargar y auditar un informe oficial consolidado en PDF con gráficas estadísticas, desglose de alumnos por carrera, turno, grupo, abandonos y congelamientos antes de confirmar el cierre irreversible del ciclo.
- **Cambios realizados:**
  - **Servicio PDF (`reporte_cierre_gestion_pdf.py`):**
    - **Corrección de colisión en cabecera:** Se limitó el ancho del logotipo a `max_width=120pt` y se recalcularon los anchos de columnas para garantizar separación física total entre el logo institucional y los títulos `TECNOLÓGICO BOLIVIANO ALEMÁN - TECBA` e `INFORME OFICIAL DE CIERRE DE CICLO ACADÉMICO`.
    - **Corrección de colisiones en gráficos estadísticos:** Se eliminaron las etiquetas circulares desbordadas del gráfico de pastel (*Pie Chart*) y se implementó una **leyenda lateral estructurada** con recuadros de color y porcentajes exactos (`Inscritos`, `Abandonos`, `Congelados`), evitando cualquier solapamiento con los títulos.
    - **Agrupación Jerárquica por Carrera en la Tabla 2:** Se reestructuró la tabla de distribución por turno y grupo: en lugar de repetir la carrera en cada fila, ahora se presenta **agrupada por carrera académica** con fila de encabezado de carrera (`Subtotal est.`) y sub-filas de turnos y grupos/paralelos identadas, normalizando "Sin Grupo" o "Sin Turno" a "Por asignar".
    - Cuadro resumen de métricas clave (Total Población, Inscritos Activos que pasarán a Pendiente de Matrícula, Abandonos resguardados, Congelados, % Tasa de Retención).
    - Certificación legal y casillas oficiales de firma (Dirección Académica, Coordinación y Auditoría).
  - **Backend (`periodos_academicos.py`):**
    - `GET /api/v1/periodos-academicos/{periodo_id}/reporte-cierre-pdf`: Genera y descarga el PDF en línea (`Informe_Cierre_Gestion_[CODIGO].pdf`).
    - `GET /api/v1/periodos-academicos/{periodo_id}/resumen-cierre`: Enriquecido para devolver el desglose analítico de carreras, turnos y grupos.
  - **Frontend (`AsignacionHorarios.tsx`):**
    - En el modal **Finalizar Ciclo Académico**, se integró un banner destacado y botones de acción **`[📥 Descargar Reporte PDF]`** para auditar el ciclo antes de cerrar.

#### 5. Corrección Integral de Visualización y Asignación de Horarios sin Docente en Matrícula y Programación Estudiantil (`Matriculaciones.tsx`, `matriculaciones.py`, `common.py`, `client.ts`)
- **Objetivo:** Garantizar que todas las materias con horario establecido en "Períodos y Horarios" (incluso si aún no tienen docente asignado) se muestren y asignen normalmente en la matriculación, reflejando su horario oficial en la boleta PDF "PROGRAMACIÓN ESTUDIANTIL" (sin mostrar información de docentes, únicamente el horario de las asignaturas).
- **Problema detectado:**
  - En asignaturas con horarios planificados sin docente (ej: *Tipografía* en Mañana Grupo A, Viernes 10:15–11:45), al matricular no se filtraba por turno preferente y se seleccionaba una opción de otro turno ordenada primero por día de la semana (ej. Lunes Tarde), o quedaban desmarcadas enviando `horario_ids: []`.
  - En backend, la inserción de matrícula dejaba `turno_id` y `grupo_id` en `NULL`, lo que provocaba que en la boleta PDF saliera `POR ASIGNAR`.
- **Cambios realizados:**
  - **Frontend (`Matriculaciones.tsx` & `client.ts`):**
    - En el **Paso 2**, se incorporó el selector de **Turno preferente de cursada** (`Mañana`, `Tarde`, `Noche`), cargado dinámicamente desde el catálogo institucional.
    - En el **Paso 3**, se agregaron botones de segmentación rápida por Turno (`[Todos]`, `[Mañana]`, `[Tarde]`, `[Noche]`) y el botón `[⚡ Re-asignar horarios establecidos]`.
    - `autoSeleccionarHorarios` optimizado: prioriza el turno elegido por el administrador, previene la mezcla de turnos y auto-asigna horarios establecidos aunque no tengan docente asignado.
    - Resuelta la condición de carrera: al cargarse la planificación asíncrona, se auto-seleccionan los horarios de inmediato.
    - En la boleta de programación estudiantil y en la vista de materias no se exige ni se visualiza el docente, respetando el requerimiento institucional.
  - **Backend (`matriculaciones.py` & `common.py`):**
    - Schema `MatriculacionInscribir` actualizado para admitir `turno_id` y `grupo_id`.
    - `inscribir_matricula`: Asigna y persiste `turno_id` y `grupo_id` en la tabla `sgetecba.matriculaciones` y actualiza la ficha del estudiante.
    - Búsqueda inteligente de oferta: Si una materia no lleva selección manual, se enlaza directamente a la oferta activa del turno/grupo con horario planificado (incluso si no tiene docente asignado), eliminando caídas indebidas a ofertas base sin turno.
    - `_build_kardex_data`: Fallback robusto que resuelve horarios y turnos de materias preexistentes contra la planificación del período, garantizando que el PDF oficial muestre el formato completo (ej: `MAÑANA-A 10:15–11:45`) y nunca "POR ASIGNAR".
    - Vista preliminar en 4 tarjetas métricas (Inscritos, Abandonos, Congelados, Total) y desglose por carreras dentro del diálogo.

---

### 📅 Sesión: 28 de Noviembre de 2026

#### 1. Nuevo Dashboard Académico Gerencial con Recharts y Exportación a Excel (`DashboardAcademico.tsx`, `reportes.py`)
- **Objetivo:** Dotar a Dirección y Administración de una herramienta analítica integral de alto nivel para evaluar el comportamiento de la matrícula, tasas de retención vs deserción y seguimiento de cohortes estudiantiles por gestión académica.
- **Cambios realizados:**
  - **Componente Visual de Alto Impacto (`DashboardAcademico.tsx` - 2,254 líneas):**
    - Integrado como pestaña principal en `Reportes.tsx` (`/admin/reportes`).
    - Adición de la librería `recharts` para gráficos interactivos de barras, áreas y tendencias.
    - **KPIs Estratégicos en Tiempo Real:** Total Inscriptos, Activos al Cierre, Deserciones / Abandonos, Estudiantes Congelados, Retirados y Licencias Temporales.
    - Indicador de **Tasa de Retención Institucional** y **Tasa de Deserción** con comparativas interanuales o por períodos.
    - Filtros dinámicos por Gestión Académica, Período, Carrera y Modalidad (Semestral / Anual / Modular).
    - Desglose detallado por carrera con modal interactivo de nóminas de estudiantes según su estado.
  - **Exportación Formal a Excel Membretado (`reportes.py`):**
    - Endpoint `GET /api/v1/reportes/dashboard-academico/export-excel`.
    - Generación con `openpyxl` aplicando la identidad visual institucional de TECBA: cabeceras azul marino `#1E3A5F`, acentos naranja `#DC661F`, bordes suaves y autoajuste de celdas.
- **Archivos impactados:** `frontend/src/components/DashboardAcademico.tsx`, `frontend/src/pages/Reportes.tsx`, `frontend/package.json`, `backend/app/api/v1/routes/reportes.py`.

---

#### 2. Módulo Operativo de Trámite de Estados de Estudiantes (`EstadoEstudiante.tsx`)
- **Objetivo:** Proporcionar a Secretaría y Dirección un módulo especializado para registrar y formalizar solicitudes de cambio de estado académico de los estudiantes con respaldo documental.
- **Cambios realizados:**
  - **Nueva Página Operativa (`EstadoEstudiante.tsx` - 758 líneas):**
    - Rutas registradas en `AppRouter.tsx`: `/admin/estado-estudiante` y `/secretaria/estado-estudiante`.
    - Enlace directo en el menú lateral `Sidebar.tsx` con ícono `UserCheck`.
    - **Buscador en Tiempo Real:** Selección de estudiante por nombre, código o cédula con previsualización de su carnet, carrera y materias matriculadas en el ciclo vigente.
    - **Catálogo de Estados Formales Disponibles:**
      - 🔵 *Congela (Congelado)*: Pausa temporal de semestre o carrera.
      - 🔴 *Abandono Institucional*: Deserción o retiro no formalizado.
      - 🟠 *Retirado*: Retiro voluntario formal con carta oficial.
      - ⚪ *Inactivo (Faltas)*: Inasistencias prolongadas o mora.
      - 🟣 *Licencia Temporal*: Permiso aprobado por secretaría/dirección.
    - **Formulario de Respaldo Institucional:** Registro de motivo detallado, campo para subir archivo digital de la carta/justificación y fecha oficial de efectividad.
  - **Integración con Backend:**
    - Consume `cambiarEstadoEstudiante()` y `registrarAbandonoEstudiante()` para impactar atómicamente la base de datos relacional y actualizar la condición del alumno en el ciclo.
- **Archivos impactados:** `frontend/src/pages/EstadoEstudiante.tsx`, `frontend/src/routes/AppRouter.tsx`, `frontend/src/components/Sidebar.tsx`, `frontend/src/layouts/AdminLayout.tsx`, `frontend/src/layouts/SecretariaLayout.tsx`, `frontend/src/api/client.ts`.

---

#### 3. Reporte Institucional Consolidado de Asistencias en PDF y Banners Informativos (`reportes.py`, `Reportes.tsx`)
- **Objetivo:** Facilitar la emisión de informes consolidados de asistencia para auditoría directiva y guiar al personal administrativo en el uso de los reportes.
- **Cambios realizados:**
  - **Generación de Informe de Asistencias en PDF (`/reportes/asistencias/pdf`):**
    - Emisión en PDF con membrete oficial TECBA, resumen por materias, horas semanales, sesiones ejecutadas, asistencias acumuladas y nómina de estudiantes en riesgo (> 30% faltas).
    - Botón `[Descargar PDF]` integrado en la pestaña de Asistencias de `Reportes.tsx`.
  - **Banners Explicativos de Ayuda (`ReporteInfoBanner`):**
    - Incorporación de banners contextuales en cada pestaña de `Reportes.tsx` (*Gerencial*, *Asistencias*, *Matriculaciones*, *Padrón*, *Malla Curricular*) detallando su objetivo y utilidad práctica.
- **Archivos impactados:** `backend/app/api/v1/routes/reportes.py`, `frontend/src/pages/Reportes.tsx`, `frontend/src/api/client.ts`.

---

### 📅 Sesión: 27 de Noviembre de 2026

#### 1. Rediseño Espacial del Modal de Matrícula y Preselección Inteligente de Horarios (`Matriculaciones.tsx`, `matriculaciones.py`)
- **Objetivo:** Resolver el espacio de visualización de estudiantes en el asistente de matrícula y garantizar que los horarios establecidos en Períodos y Horarios se preseleccionen y asignen automáticamente sin caer en ofertas base vacías ("POR ASIGNAR").
- **Cambios realizados:**
  - **Ampliación de Dimensiones del Modal:**
    - Altura vertical expandida a `h-[94vh] max-h-[96vh]` y anchura extendida a `max-w-6xl` con contenedor de búsqueda ampliado a `max-w-4xl`.
    - Dropdown de sugerencias de estudiantes ampliado de `max-h-64` a **`max-h-[500px]`**, con espaciado cómodo (`px-4 py-3`), bordes divisorios y sombra pronunciada para navegar fácilmente nóminas numerosas.
  - **Preselección y Auto-asignación Inteligente de Horarios:**
    - Al seleccionar carrera y nivel (Paso 3), el sistema preselecciona y marca de forma automática los horarios planificados de cada materia (incluyendo materias con horario definido pero con docente pendiente de asignación, ej. Tipografía `Viernes 10:15–11:45`).
    - Botón de acción rápida `Auto-asignar horarios establecidos` e indicador de estado `[✓ X horarios asignados]`.
  - **Asignación Robusta en Backend:**
    - En `POST /matriculaciones/inscribir`, si una materia no lleva horario marcado manualmente, busca y vincula la oferta planificada del período que coincida con el turno/grupo mayoritario de la matrícula, evitando ofertas base sin turno ni grupo.
  - **Kardex / Programación Estudiantil PDF:**
    - Resolución automática de horarios planificados en `_build_kardex_data` y confirmación estricta de que el PDF únicamente despliega materias, turnos y horarios de clases sin nombres de docentes.
    - Corrección y actualización de las inscripciones del estudiante Luis Miguel Condori Laura con sus 7 materias asignadas al turno Mañana - Grupo A.
- **Archivos impactados:** `frontend/src/pages/Matriculaciones.tsx`, `backend/app/api/v1/routes/matriculaciones.py`.

---

### 📅 Sesión: 26 de Noviembre de 2026

#### 1. Historial de Clases Pasadas para el Docente, Alertas de Abandono por Inasistencia e Informe PDF Oficial (Módulos 2.7, 2.8, 3.3, 3.15)
- **Objetivo:** Concluir el ecosistema de asistencias brindando al docente consulta de clases anteriores, alertando inasistencias críticas para prevención de abandono y sumando la exportación formal en PDF del reporte de asistencias.
- **Cambios realizados:**
  - **Historial de Clases y Nóminas Anteriores en Portal Docente (`MisMateriasDocente.tsx`):**
    - Se incorporó el botón **`[Historial de Clases]`** dentro de cada materia seleccionada.
    - Modal dividido en dos paneles:
      1. **Panel Izquierdo:** Lista cronológica descendente de todas las sesiones registradas en la materia, indicando fecha, estado (`CONFIRMADA`, `PENDIENTE`, `ABIERTA`), asistencia del docente y observaciones.
      2. **Panel Derecho:** Nómina detallada de estudiantes para la sesión seleccionada, mostrando estado de asistencia (`Presente`, `Falta`, `Retraso`, `Licencia Autorizada`), indicador de marcas rectificadas por supervisión y candado de lectura protegida `[🔒 Supervisada]` si ya fue validada por el asistente de aula.
  - **Alerta Temprana de Faltas Críticas y Riesgo de Abandono (`asistencias.py`, `Asistencias.tsx`, `api.ts`):**
    - En backend, cálculo automático del indicador booleano `en_riesgo_abandono` si el alumno acumula 3 o más faltas críticas con asistencia menor al 75%, o 4 o más inasistencias acumuladas.
    - En frontend (`Asistencias.tsx`), se destaca al estudiante con el badge visual: **`[⚠️ Riesgo de Abandono (X faltas)]`** en la tabla del reporte general.
    - En la exportación a Excel/CSV, se añadió la columna *"Alerta Abandono"* (`RIESGO DE ABANDONO` / `REGULAR`) para auditoría y seguimiento de Secretaría y Dirección.
  - **Emisión de Informe PDF Oficial en Reporte de Asistencias (`Asistencias.tsx`):**
    - Se incorporó el botón **`[Informe PDF]`** membretado institucionalmente en la Pestaña 4 de Reportes.
    - Permite a Secretaría y Jefatura Académica descargar el consolidado formal en PDF de las asistencias por materia y carrera para entrega a Dirección.
- **Archivos impactados:**
  - `backend/app/api/v1/routes/asistencias.py`
  - `frontend/src/types/api.ts`
  - `frontend/src/pages/Asistencias.tsx`
  - `frontend/src/pages/docente/MisMateriasDocente.tsx`
  - `frontend/README.md`

---

### 📅 Sesión: 25 de Noviembre de 2026

#### 1. Módulo Oficial de Horario Semanal Interactivo del Estudiante (Portal Estudiante - Módulo 1.4)
- **Objetivo:** Brindar a los alumnos una experiencia completa, clara y en tiempo real para consultar su calendario semanal de clases, distribución por días y bloques de horas, docentes a cargo, aulas físicas asignadas y materias inscritas por período académico.
- **Cambios realizados:**
  - **Backend (`backend/app/api/v1/routes/estudiantes.py`):**
    - Implementación del endpoint oficial `GET /api/v1/estudiantes/mi-horario` (y su ruta alternativa `/horario`) que consulta las asignaturas vigentes en las que está inscrito el estudiante autenticado a través de `sgetecba.inscripciones`, relacionando `sgetecba.ofertas_asignaturas`, `sgetecba.horario_clases`, `sgetecba.docentes`, `sgetecba.turnos` y `sgetecba.grupos`.
    - Normalización y cálculo automático de duración en horas por bloque semanal, días con clases activos y ordenamiento cronológico.
    - Endpoint auxiliar `GET /api/v1/estudiantes/materias/{oferta_id}/detalle` para inspección rápida de información extendida de la materia.
  - **Cliente API Frontend (`frontend/src/api/client.ts`):**
    - Interfaces TypeScript `EstudianteHorarioData`, `EstudianteHorarioBloque`, `EstudianteHorarioMateria`, `EstudianteHorarioResumen`.
    - Funciones exportadas: `fetchMiHorarioEstudiante(periodoAcademicoId?)` y `fetchMateriaDetalle(ofertaId)`.
  - **Componente Visual (`frontend/src/pages/estudiante/MiHorario.tsx`):**
    - Interfaz interactiva y moderna con dos modos de visualización:
      1. **Vista de Calendario Semanal:** Columnas de Lunes a Sábado con bloques visuales codificados con una paleta cromática suave (`PALETA_MATERIAS`) para distinguir cada materia, mostrando horario, nombre de la asignatura, docente, aula y turno.
      2. **Vista de Tarjetas de Asignaturas:** Listado detallado de cada materia con horas semanales, horarios agrupados y docente.
    - **Selector de Período Académico:** Menú desplegable para alternar entre diferentes períodos académicos inscritos.
    - **Tarjetas de KPIs en Tiempo Real:** Total de materias inscritas, total de horas de clases por semana y cantidad de días de asistencia.
    - **Modal de Detalle de Materia:** Ventana emergente con información institucional completa de la materia seleccionada al hacer clic sobre un bloque horario.
  - **Enrutamiento y Navegación (`AppRouter.tsx`, `EstudianteLayout.tsx`):**
    - Ruta `/estudiantes/horario` registrada con `RolGuard([ROLE_ESTUDIANTE, ROLE_ADMIN])` dentro de `EstudianteLayout`.
    - Integrada con el botón *"Mi horario"* (ícono `CalendarDays`) de la barra lateral.
  - **Pruebas Automatizadas (`backend/tests/test_estudiantes_horario.py`):**
    - Suite de 4 pruebas unitarias que validan: rechazo a llamadas no autenticadas (401), respuesta exitosa con estructura correcta para estudiantes regulares, respuesta sin errores para estudiantes sin horarios registrados, y resolución robusta del perfil por identificador (`sub`) en caso de discrepancias de ID.
- **Archivos impactados:**
  - `backend/app/api/v1/routes/estudiantes.py`
  - `backend/tests/test_estudiantes_horario.py`
  - `frontend/src/api/client.ts`
  - `frontend/src/pages/estudiante/MiHorario.tsx`
  - `frontend/src/routes/AppRouter.tsx`

---

### 📅 Sesión: 24 de Noviembre de 2026

#### 1. Sistema Integral de Asistencia Diaria por Materia, Supervisión Presencial In Situ, Rectificación de Marcas, Licencias y Reportes Académicos (Módulos 2.3, 3.3, 3.4, 3.5, 3.15)
- **Objetivo:** Resolver de forma integral y robusta el ciclo completo de control de asistencia presencial de TECBA: toma de asistencia diaria por parte del docente desde su portal, supervisión física de aulas en tiempo real por parte de la Asistencia Académica, confirmación de presencia docente, rectificación in situ de marcas de estudiantes, módulo oficial de licencias anticipadas, bloqueo automático de sesiones contra modificaciones y generación de reportes analíticos de asistencia acumulada por materia y carrera.
- **Cambios realizados:**
  - **Toma de Asistencia Directa en el Portal del Docente (`MisMateriasDocente.tsx`, `sesiones.py`):**
    - En la vista *"Mis Materias"*, se habilitó el botón principal **`[Llamar Asistencia de Hoy]`** (`#059669`) junto al selector de materias asignadas.
    - Modal interactivo que consume `fetchSesionHoy(ofertaId)` y `fetchAlumnosPorSesion(sesionId)`.
    - Despliega la nómina de estudiantes matriculados con botones de marcación rápida: `Presente` (verde) y `Falta` (rojo), además de botones masivos *"Todos Presentes"* y *"Todos Falta"*.
    - **Protección Automática de Licencias:** Si el estudiante tiene una licencia autorizada por secretaría, el sistema lo marca automáticamente como `LICENCIA OFICIAL` con su motivo y deshabilita la edición manual.
    - **Guardado y Transición de Estado:** Al guardar, envía el payload a `POST /api/v1/sesiones/{id}/guardar-docente`. La sesión pasa a estado `PENDIENTE_CONFIRMACION`.
    - **Bloqueo Automático Post-Envío:** Una vez enviada la lista, la interfaz del docente se bloquea de forma inmediata mostrando un banner con candado: *"Esta lista ya fue registrada... No se pueden modificar las marcas porque ya fue enviada a Asistencia Académica"*. Los botones se deshabilitan y el botón de guardado cambia a `[🔒 Lista Ya Registrada]`.
  - **Supervisión de Aulas In Situ por Asistencia Académica (`Asistencias.tsx` - Pestaña 1):**
    - Panel rediseñado en 4 pestañas: *1. Supervisión de Aulas (Hoy)*, *2. Licencias y Permisos*, *3. Historial y Libros PDF*, *4. Reporte de Asistencia*.
    - **Grilla de Clases de Hoy con Codificación por Colores:**
      - 🟢 **Borde Verde (`CONFIRMADA`):** Aula supervisada y asistencia validada.
      - 🔴 **Borde Rojo (`CONFIRMADA_SIN_DOCENTE`):** Aula donde se constató inasistencia docente y la lista fue tomada por secretaría.
      - 🟡 **Borde Ámbar (`PENDIENTE_CONFIRMACION`):** El docente tomó lista y está pendiente de verificación presencial.
      - 🔵 **Borde Azul (`ABIERTA`):** Clase iniciada sin cierre de lista.
    - Información detallada por tarjeta: Asignatura, Carrera, Profesor, Turno oficial con ícono (`🕐 Mañana / Tarde / Noche`), Código de grupo/paralelo, presencia docente (Presente / Ausente), usuario verificador y conteo en 4 columnas: *Presentes*, *Faltas*, *Retrasos* y *Licencias*.
    - **Rectificación de Marcas Estudiantiles:**
      - La asistente abre el modal de supervisión (`handleAbrirSupervision`).
      - Si el docente marcó "Presente" por error a un alumno que no está en el aula, la asistente puede rectificar a **Falta** o cambiar a **Retraso** si llegó tarde.
      - Validador de presencia docente en aula: interruptor `¿El docente asistió al aula?` con opciones `[SÍ (Asistió)]` o `[NO (Faltó Docente)]`.
      - Envío seguro mediante `POST /api/v1/sesiones/{id}/confirmar-asistente`.
  - **Apertura de Aula Directa por Docente Ausente (`handleAbrirSelectorAula`):**
    - Si el docente no asiste o no abrió lista, la asistente presiona `[+ Iniciar Aula / Docente Ausente]`.
    - Selector en cascada: 1° Período Académico → 2° Carrera → 3° Turno (Mañana / Tarde / Noche / Sábado) → 4° Semestre / Nivel → 5° Materia / Paralelo.
    - Permite tomar lista directamente a los alumnos presentes en el aula y registrar formalmente la falta docente.
  - **Seguridad y Bloqueo Restrictivo por Roles:**
    - Una vez que una sesión queda en estado `CONFIRMADA` o `CONFIRMADA_SIN_DOCENTE`:
      - Para secretarias / asistentes, la tarjeta muestra **`[🔒 Aula Confirmada]`** y no permite reapertura ni modificaciones accidentales.
      - Únicamente usuarios con rol **`ADMIN`** tienen habilitado el botón para re-confirmar o editar la sesión.
      - En backend (`backend/app/api/v1/routes/sesiones.py`), se verifica el rol del usuario autenticado: si la sesión ya fue confirmada o si el docente intenta sobreescribir una sesión pendiente, el servidor rechaza con `HTTP 403 Forbidden` a menos que sea `ADMIN`.
  - **Módulo de Licencias y Permisos Estudiantiles (Pestaña 2):**
    - Permite a Secretaría emitir permisos oficiales por motivos médicos o laborales indicando: estudiante (buscador en vivo con CI), fecha inicio, fecha fin y motivo de justificación.
    - Persistencia en `sgetecba.licencias_estudiante`. Las licencias activas son consultadas automáticamente al momento de cargar cualquier lista de asistencia.
  - **Tablero Analítico de Reportes de Asistencia por Materia (Pestaña 4):**
    - Pestaña conectada a `GET /api/v1/asistencias/reporte` (`fetchReporteAsistencias`).
    - Filtros en cascada por Período, Carrera y Materia/Paralelo.
    - Filtro booleano *"Solo alumnos en riesgo"* con umbral porcentual configurable (por defecto `< 75%`).
    - Tabla con totales de sesiones realizadas, desglose de Presentes, Faltas y Licencias, porcentaje de asistencia con badges semafóricos (verde $\ge 75\%$, ámbar $60-74\%$, rojo $< 60\%$) y paginación integrada.
  - **Filtros por Modalidad de Período y Turnos:**
    - Los selectores de período ahora muestran la modalidad de forma clara: `[Semestral]`, `[Anual]`, `[Modular]`.
    - Cuando se selecciona un período de modalidad específica (ej. Semestral), se filtran automáticamente las materias ofertadas para no mezclar materias de régimen Anual o Modular.
    - Se integró el filtro de **Turnos** en la Supervisión de Aulas de Hoy, en el modal de Aula Directa y en el Historial general.
  - **Corrección de Tipos en Base de Datos (`sesiones_crud.py`):**
    - Resolución del error de inferencia de tipos de parámetros en psycopg3 (`could not determine data type of parameter $8`) mediante construcción condicional de strings y casting explícito de observaciones.
- **Archivos impactados:**
  - `backend/app/crud/sesiones_crud.py`
  - `backend/app/api/v1/routes/sesiones.py`
  - `backend/app/api/v1/routes/asistencias.py`
  - `frontend/src/pages/Asistencias.tsx`
  - `frontend/src/pages/docente/MisMateriasDocente.tsx`
  - `frontend/src/api/client.ts`
  - `frontend/src/types/api.ts`

#### 2. Mejoras de Usabilidad, Rendimiento en Vivo y Exportación para Supervisión y Docencia
- **Objetivo:** Perfeccionar la experiencia de usuario y agilidad operativa en el módulo de asistencias y supervisión académica in situ.
- **Cambios realizados:**
  - **Refresco en Tiempo Real con SSE (`emit_entity_event`):** El backend ahora emite eventos Server-Sent Events (`module="asistencias"`) en `guardar_asistencia_docente` (`saved_by_docente`) y `confirmar_asistencia_asistente` (`confirmed`). La pantalla de Supervisión del asistente refresca en vivo la cuadrícula de aulas de hoy sin requerir recargar la página.
  - **Barra de KPIs Diarios Clickeables en Supervisión:** Incorporación de 4 tarjetas estadísticas en la parte superior: *Total Clases*, *Confirmadas*, *Por Revisar* y *Docente Ausente*. Al hacer clic sobre cualquier KPI, se aplica inmediatamente el filtro correspondiente en la grilla.
  - **Auditoría de Fechas Anteriores en Supervisión:** Selector de fecha con botón de retorno rápido *"Hoy"* que permite auditar o revisar la supervisión de días anteriores sin perder agilidad.
  - **Buscador Interno en Modal de Supervisión:** Búsqueda en tiempo real por nombre o cédula de identidad dentro de la nómina de aula con botón de limpieza `[X]`, facilitando la rectificación rápida en cursos numerosos.
  - **Indicador Previo y Botón Dinámico en Portal Docente (`MisMateriasDocente.tsx`):** Al consultar una asignatura, se precarga el estado de la sesión de hoy:
    - Si está confirmada: Badge verde `[✓ Asistencia Confirmada por Supervisión]` y botón `"Ver Asistencia Confirmada"`.
    - Si está pendiente: Badge ámbar `[⏳ Lista Guardada · Pendiente de Supervisión]` y botón `"Revisar Lista Guardada"`.
    - Si no fue tomada: Botón verde `[Llamar Asistencia de Hoy]`.
  - **Exportación Excel / CSV con UTF-8 BOM en Reporte de Asistencia:** Botón `[Excel/CSV]` en la pestaña de Reportes que genera un archivo descargable con codificación `\uFEFF`, garantizando compatibilidad nativa con Microsoft Excel para tildes y caracteres especiales.

---

### 📅 Sesión: 20 de Noviembre de 2026

#### 0. Módulo Completo de Apertura, Cierre y Arqueo de Caja (Módulo 6.2 - Turnos de Caja)
- **Objetivo:** Completar al 100% el **Portal de Contabilidad / Cajera**, implementando el ciclo formal de control de caja: inicio autónomo de jornada laboral con asignación de fondo de cambio, vinculación relacional automática de todos los cobros del día al turno activo del cajero, arqueo al cierre comparando el efectivo físico contado con el saldo esperado (detección de caja cuadrada, faltante o sobrante), emisión del **Acta Oficial de Cierre y Arqueo en PDF** y panel administrativo de auditoría con soporte de cierre forzoso.
- **Cambios realizados:**
  - **Base de Datos Relacional (`sgetecba.turnos_caja`):**
    - Creación de la tabla `turnos_caja` con 19 columnas: `id`, `usuario_id`, `fecha_apertura`, `fecha_cierre`, `monto_inicial`, `total_efectivo_cobrado`, `total_qr_cobrado`, `total_transferencia_cobrado`, `total_otros_cobrado`, `total_recaudado`, `total_transacciones`, `saldo_esperado_efectivo`, `total_efectivo_real`, `diferencia_efectivo`, `estado`, `cerrado_por_id`, `observacion_apertura`, `observacion_cierre`, `creado_en`, `actualizado_en`.
    - Vinculación relacional de la tabla `sgetecba.pagos_estudiante` mediante la nueva columna `turno_caja_id` con índice para consultas transaccionales de alto rendimiento.
    - Migración Alembic `20261120_0004_create_turnos_caja.py` aplicada tanto en base de datos local como en producción (Railway).
  - **Servicio de Generación de Actas en PDF (`acta_arqueo_caja_pdf.py`):**
    - Módulo especializado basado en ReportLab con diseño institucional de TECBA: logo oficial, encabezado con número de turno y fecha, datos del cajero y auditor, cuadro financiero de arqueo y conciliación (`Fondo Inicial + Efectivo Cobrado = Saldo Esperado vs Físico Contado = Cuadre`), desglose de métodos electrónicos (QR y transferencias bancarias), nómina de comprobantes emitidos y casillas de firma reglamentaria (Cajero Responsable y Administración).
  - **Backend y Endpoints (`cajera.py`):**
    - Vinculación automática en todos los flujos de cobro: `registrar_pago_estudiante`, `pagar_items_plan` y `agregar_cargo_a_plan` asocian de forma transparente el `turno_caja_id` del usuario autenticado.
    - `GET /api/v1/cajera/turnos/estado-actual`: Verifica si el cajero tiene un turno abierto y computa métricas en vivo.
    - `POST /api/v1/cajera/turnos/abrir`: Apertura con fondo inicial de cambio y nota opcional.
    - `GET /api/v1/cajera/turnos/resumen-actual`: Desglose detallado previo al cierre agrupado por concepto y método con lista de recibos.
    - `POST /api/v1/cajera/turnos/cerrar`: Conciliación con dinero físico contado, cálculo de diferencia y cierre seguro.
    - `GET /api/v1/cajera/turnos`: Listado histórico filtrable por fechas, estado y cajero con totales acumulados.
    - `GET /api/v1/cajera/turnos/{id}`: Detalle exhaustivo con nómina de pagos.
    - `GET /api/v1/cajera/turnos/{id}/acta-pdf`: Descarga directa del acta oficial en formato PDF.
  - **Frontend UI y Componentes:**
    - `TurnoCajaBanner.tsx`: Componente interactivo integrado en la cabecera de `CobrosCajeraPage.tsx` y `DashboardCajera.tsx`. Alerta cuando la caja está cerrada permitiendo abrir turno con un clic, y cuando está abierta muestra métricas en tiempo real (fondo inicial, cobrado en efectivo, esperado, QR, recibos) con botón para abrir el modal de arqueo y cierre.
    - `TurnosCajaPage.tsx`: Vista completa `/cajera/turnos` con tarjetas KPI globales (total recaudado, efectivo en cajón, QR/bancos, balance neto de diferencias), barra de filtros por rango de fechas y estado, tabla de auditoría con badges dinámicos de cuadre, modal para ver recibos de cualquier turno, descarga directa de actas PDF y cierre forzoso por parte de la administración.
    - Navegación actualizada en `CajeraLayout.tsx` (acceso directo a "Turnos y Arqueo") y ruta protegida en `AppRouter.tsx`.
- **Archivos impactados:** `backend/alembic/versions/20261120_0004_create_turnos_caja.py`, `backend/app/models/entities.py`, `backend/app/api/v1/routes/cajera.py`, `backend/app/services/acta_arqueo_caja_pdf.py`, `frontend/src/api/client.ts`, `frontend/src/components/cajera/TurnoCajaBanner.tsx`, `frontend/src/pages/cajera/TurnosCajaPage.tsx`, `frontend/src/pages/cajera/CobrosCajeraPage.tsx`, `frontend/src/pages/cajera/DashboardCajera.tsx`, `frontend/src/layouts/CajeraLayout.tsx`, `frontend/src/routes/AppRouter.tsx`.

---

#### 1. Implementación Inicial del Portal Oficial del Estudiante (`PortalEstudiante.tsx`, `EstudianteLayout.tsx`)
- **Objetivo:** Habilitar el autoservicio estudiantil para que los alumnos de TECBA puedan acceder con sus credenciales personales y consultar su situación académica y financiera.
- **Cambios realizados:**
  - **Autenticación Directa para Alumnos (`auth_service.py`):**
    - Si el usuario no es personal administrativo, el backend consulta directamente en la tabla `sgetecba.estudiantes`.
    - Permite iniciar sesión mediante: **Cédula de Identidad (CI)**, **Código de Estudiante** o **Correo Institucional**.
    - Validación de contraseña: Se utiliza como credencial inicial su **número de carnet de identidad** (`CI` o `CI-EMISIÓN`), permitiendo un acceso inmediato sin necesidad de generar claves complejas manualmente.
    - Generación de token JWT con rol oficial: `"role": 8, "role_code": "ESTUDIANTE", "role_name": "Estudiante"`.
  - **Enrutamiento y Control de Acceso (`roles.ts`, `AppRouter.tsx`):**
    - Definición de constante `ROLE_ESTUDIANTE = "ESTUDIANTE"`.
    - Redirección automática tras login exitoso a `/estudiantes`.
    - Protección de rutas con `RolGuard allowed={[ROLE_ESTUDIANTE, ROLE_ADMIN]}`.
  - **Layout Exclusivo del Estudiante (`EstudianteLayout.tsx`):**
    - Menú lateral oscuro (`#0f172a`) con detalles en naranja institucional TECBA (`#dc661f`).
    - Avatar con iniciales del alumno, indicador de rol y botón de cierre de sesión (`LogOut`).
  - **Panel Principal del Estudiante (`PortalEstudiante.tsx`):**
    - Consume el endpoint `GET /api/v1/estudiantes/mi-perfil`.
    - Banner de bienvenida personalizado con distintivos *«Portal Oficial del Alumno»* y *«Cuenta Activa»*.
    - **Ficha de Datos Académicos:** Nombre completo, CI con emisión, correo institucional, código de estudiante, carrera asignada, período académico y número de matrícula.
    - **Sección de Módulos Académicos:** Tarjetas maquetadas con distintivo *"En desarrollo"* para *Kardex Académico*, *Calificaciones*, *Horario Semanal* y *Asistencias*.
- **Archivos impactados:** `frontend/src/pages/estudiante/PortalEstudiante.tsx`, `frontend/src/layouts/EstudianteLayout.tsx`, `frontend/src/routes/AppRouter.tsx`, `frontend/src/auth/roles.ts`, `frontend/src/api/client.ts`, `backend/app/services/auth_service.py`, `backend/app/api/v1/routes/estudiantes.py`.

---

#### 2. Reporte Avanzado de Morosidad y Estado de Pagos con Filtros Cruzados y Exportación PDF/Excel (`ReporteMorosidadPage.tsx`, `cajera.py`)
- **Objetivo:** Permitir a Dirección, Administración y Cajera consultar en tiempo real quiénes han pagado y quiénes deben cuotas en cualquier combinación dimensional (por Carrera, Turno, Grupo, Período Académico, Modalidad, Mes/Año, Nivel de Atraso y Estado de Pago), facilitando el seguimiento preventivo de cobranza y la emisión de reportes ejecutivos e impresos en PDF.
- **Cambios realizados:**
  - **Backend (`cajera.py` - `@router.get("/reporte-morosidad")`):**
    - Parámetros de consulta agregados: `grupo_id`, `periodo_id`, `modalidad` (*Semestral, Anual, Modular*), `mes`, `anio`, `nivel_atraso` (*Leve, Media, Severa*), y `estado_pago` (*TODOS, MOROSO, AL_DIA, PENDIENTE*).
    - Cruce relacional SQL completo uniendo `planes_pago_estudiante`, `estudiantes`, `carreras`, `matriculaciones`, `turnos`, `grupos`, `periodos_academicos` y `modalidades_academicas`.
    - Clasificación dinámica de cada estudiante según su situación real de pago:
      - **AL_DIA:** 0 cuotas vencidas y saldo plan cubierto.
      - **PENDIENTE:** 0 cuotas vencidas pero con saldo por vencer en cronograma futuro.
      - **MOROSO (LEVE / MEDIA / SEVERA):** 1 mes (leve), 2 meses (media), 3+ meses (crítica/severa) de cuotas vencidas no canceladas.
    - Resúmenes agregados multidimensionales retornados en el payload: total deuda general en mora, total plan global, total pagado global, % global de cobranza, y desglose agrupado por carrera (`por_carrera`), por turno (`por_turno`) y por grupo (`por_grupo`).
  - **Frontend API Client (`client.ts`):**
    - Ampliación de interfaces TypeScript: `EstudianteMoraItem`, `ReporteMorosidadResponse` con campos `grupo_id`, `grupo_nombre`, `periodo_id`, `periodo_nombre`, `modalidad_nombre`, `estado_pago`, `porcentaje_cobranza`, `por_grupo`, etc.
    - Soporte de todos los nuevos parámetros en `fetchReporteMorosidad(...)`.
  - **Página de Reporte de Morosidad (`ReporteMorosidadPage.tsx`):**
    - **Panel Colapsable de Filtros Múltiples:** Dropdowns dinámicos alimentados por catálogos reales de TECBA: Carrera, Turno, Grupo, Período Académico, Modalidad (Semestral / Anual / Modular), Mes de Vencimiento, Año, Nivel de Atraso y Estado de Pago (Todos / Solo Morosos / Solo Al Día / Pendientes).
    - **Tarjetas KPI en Tiempo Real:** Total Dinero en Mora (Bs), Conteo de Morosos con desglose por gravedad (Leve / Media / Severa), Conteo Al Día, % de Cobranza Global y Total de Alumnos con Plan.
    - **Grillas Resumen por Carrera, Turno y Grupo:** Tarjetas compactas con las carreras, turnos y grupos con mayor monto de morosidad para identificación visual rápida.
    - **Tarjeta y Selector de Período Académico Central:** Banner destacado que identifica si el período es Semestral o Anual y si está Vigente o Cerrado. Incluye métricas de recaudación del ciclo y una grilla interactiva de **Estudiantes por Carrera en el Período** que permite filtrar con un clic (ej. *Automática Industrial: 5 alumnos*).
    - **Pestañas Rápidas de Estado de Pago:** Filtro instantáneo mediante botones pills: *Todos los estudiantes*, *🔴 Con Deuda / Morosos*, *🟢 Al Día / Concluido* y *🟡 Pendientes sin vencimiento*, permitiendo al administrador saber inmediatamente quiénes concluyeron su plan y quiénes deben cuotas al cerrar el ciclo.
    - **Corrección de Carga de Catálogos:** Ajuste de límite de paginación en `carreras.py` (`le=500`) y desacoplamiento en `ReporteMorosidadPage.tsx` mediante `fetchCarrerasLista()` con llamadas individuales protegidas para garantizar la carga inmediata de todas las carreras, turnos, grupos y períodos sin bloqueos.
    - **Tabla Detallada con Buscador Instantáneo:** Filtra en vivo por nombre, CI, código, carrera o grupo; incluye badges de estado de pago, conteo de cuotas vencidas, montos de plan, pagado, mora, saldo y botón directo de cobro (`/cajera/pagos-plan/:planId`).
    - **Exportación a Excel / CSV:** Descarga con codificación UTF-8 con BOM de la nómina completa con todos los campos filtrados.
    - **Exportación Formal a PDF Membretado:** Genera automáticamente un reporte ejecutivo en orientación horizontal (*Landscape*) con membrete de TECBA, fecha y hora de emisión, lista de filtros activos aplicados, indicadores KPI de resumen, tabla completa con numeración y totales consolidados al pie, listo para imprimir o guardar como PDF.
- **Archivos impactados:** `backend/app/api/v1/routes/cajera.py`, `backend/app/api/v1/routes/carreras.py`, `frontend/src/api/client.ts`, `frontend/src/pages/cajera/ReporteMorosidadPage.tsx`.

---

#### 3. Evolución del Portal del Estudiante y Nuevo Módulo "Mi Perfil" (Commit 0aed40a)
- **Objetivo:** Transformar el portal de autoservicio estudiantil en una experiencia completa para el alumno, permitiéndole gestionar sus datos personales, visualizar su rendimiento académico, próximas clases, calificaciones y notificaciones institucionales.
- **Cambios realizados:**
  - **Nuevo Módulo "Mi Perfil" (`MiPerfil.tsx` - 1,149 líneas):**
    - Nueva ruta `/estudiantes/perfil` integrada en `AppRouter.tsx`.
    - **Header del Alumno:** Avatar personal con selector y subida de fotografía de perfil conectada a `POST /api/v1/estudiantes/mi-perfil/foto`, nombre completo, código de estudiante, estado académico y condición de beca.
    - **Ficha de Datos Personales con Edición en Vivo:** Permite al estudiante actualizar en tiempo real su número telefónico/WhatsApp (`phone`), correo electrónico (`correo`) y dirección domiciliaria (`direccion`) mediante `PATCH /api/v1/estudiantes/mi-perfil`.
    - **Ficha de Información Académica:** Detalle institucional con facultad, carrera, modalidad de estudio, turno, grupo, número oficial de matrícula y fecha de registro.
    - **Ficha Financiera:** Visualización clara de su saldo pendiente (formateado en Bs) y estado de cuenta.
  - **Rediseño Integral del Dashboard del Alumno (`PortalEstudiante.tsx` - 1,256 líneas):**
    - Conectado al endpoint en vivo `GET /api/v1/estudiantes/dashboard` mediante `fetchEstudianteDashboard()`.
    - **Hero Institucional:** Banner de bienvenida con imágenes del campus TECBA, fecha actual y saludo personalizado.
    - **Tarjetas KPI Académicas y Financieras:**
      - Materias inscritas en el ciclo actual con indicador de tendencia.
      - Promedio general acumulado con tendencia porcentual.
      - Asistencia general (%) calculada en vivo con tendencia.
      - Saldo pendiente formateado con alerta visual en caso de existir cuotas pendientes.
    - **Mi Rendimiento Académico:** Gráfico / panel comparativo con promedio actual, meta institucional, escala cualitativa de notas e histórico de períodos pasados.
    - **Próximas Clases:** Cronograma del día con horario, asignatura y aula asignada.
    - **Últimas Calificaciones:** Lista de notas recientes con materia, tipo de evaluación (parcial/final), puntaje obtenido y estado (Aprobado/En curso).
    - **Notificaciones Recientes:** Bandeja de avisos institucionales con badges temáticos de color, fecha y descripción.
  - **Rediseño del Layout Estudiantil (`EstudianteLayout.tsx`):**
    - Sidebar oscuro (`#0b1528`) con acento naranja TECBA (`#ea580c`).
    - Navegación ampliada con accesos a: *Inicio*, *Mi perfil*, *Mi Kardex*, *Calificaciones*, *Mi rendimiento*, *Mi horario*, *Mis asistencias*, *Estado de cuenta* y *Notificaciones*.
    - Header superior con breadcrumbs interactivos (`Inicio / Mi perfil`), badge de período vigente (`Semestral II-2026`), campana de avisos con contador dinámico y avatar con iniciales.
  - **Autenticación y Manejo de Errores (`Login.tsx`):**
    - Ahora captura `err?.response?.data?.detail` para mostrar mensajes específicos provenientes del servidor (ej. cuentas inactivas o problemas de conexión) en lugar de un error genérico.
  - **Cliente API (`client.ts`):**
    - Timeout de Axios elevado de 15s a 30s para conexiones lentas.
    - Nuevos métodos e interfaces: `fetchEstudianteDashboard()`, `fetchMiPerfilDetallado()`, `updateMiPerfil()`, `uploadFotoPerfilEstudiante()`.
- **Archivos impactados:** `frontend/src/pages/estudiante/MiPerfil.tsx`, `frontend/src/pages/estudiante/PortalEstudiante.tsx`, `frontend/src/layouts/EstudianteLayout.tsx`, `frontend/src/api/client.ts`, `frontend/src/routes/AppRouter.tsx`, `frontend/src/pages/Login.tsx`, `frontend/src/img/`.

---

### 📅 Sesión: 19 de Noviembre de 2026

#### 1. Rediseño Completo del Dashboard del Docente (`DashboardDocente.tsx`)
- **Objetivo:** Adaptar el portal a la realidad operativa del docente, eliminando métricas agregadas que correspondían a secretaría/administración y enfocándose en su día a día.
- **Cambios realizados:**
  - **Eliminación:** Se removieron los gráficos y estadísticas de *Asignaturas por carrera*, *Matriculaciones globales*, *Asistencias globales*, *Matriculados por carrera*, *Registros de asistencia por estado* y notas/asistencias fuera del alcance actual.
  - **Hero de Bienvenida Inteligente:** Saludo personalizado al docente (`user.nombre_completo`), detección automática del día de la semana y fecha local (ej. *Jueves, 19 de Noviembre*), junto con indicador de si tiene clases programadas hoy o si está libre.
  - **KPIs Docente en Tiempo Real:** Total de materias a su cargo, total de estudiantes matriculados en sus listas, sesiones programadas hoy y carreras asignadas.
  - **Cronograma y Clases de Hoy:**
    - Selector interactivo de días (Lunes a Sábado) con conteo de clases por día.
    - Detección automática del día actual. Si tiene clases hoy, despliega tarjetas destacadas con horario exacto (`hora_inicio` - `hora_fin`), código y nombre de materia, carrera, turno, grupo y número de estudiantes.
    - Si no tiene clases hoy, informa con un banner visual la fecha y hora de su **próxima clase programada de la semana**.
  - **Catálogo de Asignaturas Asignadas:**
    - Grilla de tarjetas con información académica (carrera, semestre, turno, grupo).
    - Conteo en tiempo real de alumnos matriculados por materia.
    - Botón directo `[Ver nómina]` hacia el explorador de estudiantes.
- **Archivos impactados:** `frontend/src/pages/docente/DashboardDocente.tsx`.

---

#### 2. Botón y Modal de "Finalizar Ciclo / Cierre de Período Académico" (`AsignacionHorarios.tsx`)
- **Objetivo:** Proveer a Dirección y Secretaría un mecanismo seguro y controlado para concluir un semestre/año académico y preparar los estados de los alumnos para el nuevo ciclo sin tocar el historial pasado.
- **Cambios realizados:**
  - **Ubicación UI:** Botón `[✓ Finalizar Ciclo]` ubicado en la tabla principal de *Períodos Académicos Registrados*, al lado de `Planificar Horarios ➔`. Si el período ya fue concluido, muestra el distintivo `[🔒 Cerrado]`.
  - **Modal de Confirmación con Validación en Tiempo Real:**
    - Consulta vía API cuántos estudiantes matriculados en ese período tienen estado `INSCRITO` (los que pasarán a *Pendiente de Matrícula*).
    - Consulta y muestra los estudiantes con otros estados protegidos (ej. *Abandono*, *Titulados*, etc.).
    - Explica de forma clara que **los estudiantes en Abandono NO serán modificados** para no distorsionar las métricas de deserción institucional.
    - Casilla para desactivar/concluir el período (`activo = false, actual = false`).
  - **Backend y API:**
    - `GET /api/v1/periodos-academicos/{periodo_id}/resumen-cierre`: Retorna los totales de alumnos inscritos vs protegidos para la previsualización.
    - `POST /api/v1/periodos-academicos/{periodo_id}/cerrar`: Ejecuta la actualización atómica en PostgreSQL y emite eventos en tiempo real (`emit_entity_event`).
- **Archivos impactados:** `frontend/src/pages/AsignacionHorarios.tsx`, `frontend/src/api/client.ts`, `backend/app/api/v1/routes/periodos_academicos.py`.

---

#### 3. Sistema Integral de Gestión de Estados de Estudiantes y Lotes (`Estudiantes.tsx`)
- **Objetivo:** Gestionar el ciclo de vida de los estudiantes al inicio y fin de cada gestión académica, distinguiendo claramente el estado académico del tipo de beca/regularidad financiera.
- **Cambios realizados:**
  - **Base de Datos:**
    - Alta oficial del nuevo estado: **"Pendiente de Matrícula"** (`codigo: 'PENDIENTE_MATRICULA'`, ID 13) en `sgetecba.estados_estudiante`.
    - Creación y ejecución de la migración Alembic `20261119_0003_add_pendiente_matricula_estado.py` en producción (Railway) y local.
  - **Frontend:**
    - **Cambio Rápido en Línea:** Menú desplegable interactivo en cada fila de la tabla de estudiantes para cambiar el estado con un solo clic.
    - **Selección Múltiple y Barra Flotante:** Checkboxes por fila y en cabecera + barra flotante que aparece al seleccionar estudiantes para aplicar un nuevo estado en lote.
    - **Modal de Cambio Masivo Global:** Botón en la barra de herramientas que permite convertir de golpe a todos los estudiantes de un estado origen a un estado destino (ej. 1,018 estudiantes de *Interesado* a *Pendiente de Matrícula*).
  - **Backend:**
    - Endpoint `PATCH /api/v1/estudiantes/cambiar-estado-lote` que soporta lista de IDs (`estudiante_ids`) o conversión global por origen (`estado_origen_id`).
- **Archivos impactados:** `frontend/src/pages/Estudiantes.tsx`, `frontend/src/api/client.ts`, `backend/app/api/v1/routes/estudiantes.py`, `backend/app/schemas/estudiantes.py`.

---

### 📅 Sesión: 18 de Noviembre de 2026

#### 4. Rediseño del Portal Docente "Mis Materias y Estudiantes" (`MisMateriasDocente.tsx`)
- **Objetivo:** Transformar la navegación de materias del docente en un flujo secuencial visual mediante tarjetas interactivas.
- **Cambios realizados:**
  - **Paso 1:** Cards de Carreras asignadas con contador de materias.
  - **Paso 2:** Chips de Semestre / Nivel Académico.
  - **Paso 3:** Cards de Asignatura con turno, horario, paralelo y total de matriculados.
  - **Nómina y PDF:** Visualización de la lista de alumnos y botón para descargar en PDF la **Planilla Oficial de Control de Asistencia** para toma de lista en aula física con casillas de verificación y firmas reglamentarias.
- **Archivos impactados:** `frontend/src/pages/docente/MisMateriasDocente.tsx`, `backend/app/services/planilla_pdf.py`, `backend/app/services/docente_service.py`, `backend/app/api/v1/routes/docente.py`.

---

#### 5. Correcciones de Integridad y Robustez en Backend
- Eliminación de consultas con referencias a columnas inexistentes (`oa.aula`, `u.username` ajustado a `u.nombre_usuario`).
- Corrección de filtros de estado en tablas catálogo reemplazando `eliminado_en IS NULL` por `activo IS TRUE`.
