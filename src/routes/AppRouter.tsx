import { Navigate, Outlet, Route, Routes } from "react-router-dom";

import {
  getDefaultRouteForUser,
  ROLE_ADMIN,
  ROLE_ADMIN_CAJERA,
  ROLE_CAJAS,
  ROLE_ASISTENTE_ACADEMICO,
  ROLE_DIRECCION,
  ROLE_DOCENTE,
  ROLE_MKT,
  ROLE_ESTUDIANTE,
  userHasAnyRole,
} from "../auth/roles";
import { useAuth } from "../hooks/AuthProvider";
import { AdminLayout } from "../layouts/AdminLayout";
import { CajeraLayout } from "../layouts/CajeraLayout";
import { DireccionLayout } from "../layouts/DireccionLayout";
import { DocenteLayout } from "../layouts/DocenteLayout";
import { EstudianteLayout } from "../layouts/EstudianteLayout";
import { MKTLayout } from "../layouts/MKTLayout";
import { SecretariaLayout } from "../layouts/SecretariaLayout";
import { PortalEstudiantePage } from "../pages/estudiante/PortalEstudiante";
import { MiPerfilPage } from "../pages/estudiante/MiPerfil";
import { MiKardex as MiKardexPage } from "../pages/estudiante/MiKardex";
import { MiHorario as MiHorarioPage } from "../pages/estudiante/MiHorario";
import { MiEstadoCuenta as MiEstadoCuentaPage } from "../pages/estudiante/MiEstadoCuenta";
import { MisCalificacionesPage } from "../pages/estudiante/MisCalificaciones";
import { MisAsistenciasPage } from "../pages/estudiante/MisAsistencias";
import { NotificacionesEstudiantePage } from "../pages/estudiante/NotificacionesEstudiante";
import { AsignaturasPage } from "../pages/Asignaturas";
import { AsistenciasPage } from "../pages/Asistencias";
import { CarrerasPage } from "../pages/Carreras";
import { DashboardPage } from "../pages/Dashboard";
import { DocentesPage } from "../pages/Docentes";
import { EstudiantesPage } from "../pages/Estudiantes";
import { AcademicoPage } from "../pages/Academico";
import { MallaDetallePage } from "../pages/MallaDetalle";
import { LoginPage } from "../pages/Login";
import { MatriculacionesPage } from "../pages/Matriculaciones";
import { OfertasPage } from "../pages/Ofertas";
import { GruposPage } from "../pages/Grupos";
import { NivelesAcademicosPage } from "../pages/NivelesAcademicos";
import { FacultadesPage } from "../pages/Facultades";
import { ReportesPage } from "../pages/Reportes";
import { DashboardDocentePage } from "../pages/docente/DashboardDocente";
import { MisMateriasDocentePage } from "../pages/docente/MisMateriasDocente";
import { HorarioDocentePage } from "../pages/docente/HorarioDocente";
import { AsignacionNotasDocentePage } from "../pages/docente/AsignacionNotasDocente";
import { DashboardSecretariaPage } from "../pages/secretaria/DashboardSecretaria";
import { DashboardMKTPage } from "../pages/mkt/DashboardMKT";
import { InscripcionMKTPage } from "../pages/mkt/InscripcionMKT";
import { InscritosMKTPage } from "../pages/mkt/InscritosMKT";
import { CalificacionesPage } from "../pages/Calificaciones";
import { CalificacionesAdminPage } from "../pages/CalificacionesAdmin";
import { AsignacionHorariosPage } from "../pages/AsignacionHorarios";
import { PanelAlumnosPage } from "../pages/PanelAlumnos";
import { DashboardCajeraPage } from "../pages/cajera/DashboardCajera";
import { ConfiguracionCatalogosPage } from "../pages/ConfiguracionCatalogos";
import { InscripcionesCajeraPage } from "../pages/cajera/InscripcionesCajera";
import { ModalidadCobroPage } from "../pages/cajera/ModalidadCobroPage";
import { ReportesCajeraPage } from "../pages/cajera/ReportesCajeraPage";
import { PlanPagoCajeraPage } from "../pages/cajera/PlanPagoCajera";
import { CobrosCajeraPage } from "../pages/cajera/CobrosCajeraPage";
import { PagosPlanCajeraPage } from "../pages/cajera/PagosPlanCajeraPage";
import { PagoPlanDetalleCajeraPage } from "../pages/cajera/PagoPlanDetalleCajeraPage";
import { HistorialPagosPlanCajeraPage } from "../pages/cajera/HistorialPagosPlanCajeraPage";
import { ReporteMorosidadPage } from "../pages/cajera/ReporteMorosidadPage";
import { RecuperacionDeudaPage } from "../pages/cajera/RecuperacionDeudaPage";
import { TurnosCajaPage } from "../pages/cajera/TurnosCajaPage";
import PanelControlCajeraPage from "../pages/cajera/PanelControlCajeraPage";
import ReportesCobroCajeraPage from "../pages/cajera/ReportesCobroCajeraPage";
import { LicenciasPage } from "../pages/Licencias";
import { RevisionNotasPage } from "../pages/RevisionNotas";
import { EstadoEstudiantePage } from "../pages/EstadoEstudiante";
import { ControlEntregasPage } from "../pages/ControlEntregas";
import { MiPerfilUsuarioPage } from "../pages/MiPerfilUsuario";

function ProtectedRoute() {
  const { isAuthenticated } = useAuth();
  return isAuthenticated ? <Outlet /> : <Navigate to="/login" replace />;
}

function GuestRoute() {
  const { isAuthenticated, user } = useAuth();
  if (!isAuthenticated) return <Outlet />;
  return <Navigate to={getDefaultRouteForUser(user)} replace />;
}

function RolGuard({ allowed }: { allowed: string[] }) {
  const { user } = useAuth();
  if (!user) return null;

  if (!userHasAnyRole(user, allowed)) {
    return (
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          minHeight: "100vh",
          flexDirection: "column",
          gap: 12,
          background: "#f8fafc",
          color: "#64748b",
        }}
      >
        <span style={{ fontSize: 48 }}>🔒</span>
        <p style={{ fontWeight: 700, fontSize: 16, margin: 0 }}>Sin acceso a esta sección</p>
        <p style={{ fontSize: 13, margin: 0 }}>Tu rol no tiene permiso para ver esta página.</p>
      </div>
    );
  }

  return <Outlet />;
}

export function AppRouter() {
  return (
    <Routes>
      <Route path="/" element={<LoginPage />} />

      <Route element={<GuestRoute />}>
        <Route path="/login" element={<LoginPage />} />
      </Route>

      <Route element={<ProtectedRoute />}>
        <Route element={<EstudianteLayout />}>
          <Route element={<RolGuard allowed={[ROLE_ESTUDIANTE, ROLE_ADMIN]} />}>
            <Route path="/estudiantes" element={<PortalEstudiantePage />} />
            <Route path="/estudiantes/perfil" element={<MiPerfilPage />} />
            <Route path="/estudiantes/kardex" element={<MiKardexPage />} />
            <Route path="/estudiantes/calificaciones" element={<MisCalificacionesPage />} />
            <Route path="/estudiantes/rendimiento" element={<Navigate to="/estudiantes" replace />} />
            <Route path="/estudiantes/asistencias" element={<MisAsistenciasPage />} />
            <Route path="/estudiantes/horario" element={<MiHorarioPage />} />
            <Route path="/estudiantes/cuenta" element={<MiEstadoCuentaPage />} />
            <Route path="/estudiantes/notificaciones" element={<NotificacionesEstudiantePage />} />
          </Route>
        </Route>

        <Route element={<MKTLayout />}>
          <Route element={<RolGuard allowed={[ROLE_MKT, ROLE_ADMIN]} />}>
            <Route path="/mkt/dashboard" element={<DashboardMKTPage />} />
            <Route path="/mkt/inscripcion" element={<InscripcionMKTPage />} />
            <Route path="/mkt/inscritos" element={<InscritosMKTPage />} />
          </Route>
        </Route>

        <Route element={<DocenteLayout />}>
          <Route element={<RolGuard allowed={[ROLE_DOCENTE, ROLE_ADMIN]} />}>
            <Route path="/docente/dashboard"      element={<DashboardDocentePage />} />
            <Route path="/docente/materias"       element={<MisMateriasDocentePage />} />
            <Route path="/docente/horario"        element={<HorarioDocentePage />} />
            <Route path="/docente/calificaciones" element={<CalificacionesPage />} />
            <Route path="/docente/asignacion-notas" element={<AsignacionNotasDocentePage />} />
            <Route path="/docente/desglose-notas" element={<AsignacionNotasDocentePage />} />
            <Route path="/docente/perfil" element={<MiPerfilUsuarioPage />} />
          </Route>
        </Route>

        <Route element={<SecretariaLayout />}>
          <Route element={<RolGuard allowed={[ROLE_ASISTENTE_ACADEMICO, ROLE_ADMIN]} />}>
            <Route path="/secretaria/dashboard"       element={<DashboardSecretariaPage />} />
            <Route path="/secretaria/estudiantes"     element={<EstudiantesPage />} />
            <Route path="/secretaria/matriculaciones" element={<MatriculacionesPage />} />
            <Route path="/secretaria/horarios"        element={<AsignacionHorariosPage />} />
            <Route path="/secretaria/panel-alumnos"   element={<PanelAlumnosPage />} />
            <Route path="/secretaria/asistencias"     element={<AsistenciasPage />} />
            <Route path="/secretaria/calificaciones"  element={<CalificacionesPage />} />
            <Route path="/secretaria/licencias" element={<LicenciasPage />} />
            <Route path="/secretaria/estado-estudiante" element={<EstadoEstudiantePage />} />
            <Route path="/secretaria/control-entregas"  element={<ControlEntregasPage />} />
            <Route path="/secretaria/perfil" element={<MiPerfilUsuarioPage />} />
          </Route>
        </Route>

        <Route element={<DireccionLayout />}>
          <Route element={<RolGuard allowed={[ROLE_DIRECCION, ROLE_ADMIN]} />}>
            <Route path="/direccion/dashboard"       element={<DashboardPage />} />
            <Route path="/direccion/carreras"        element={<CarrerasPage />} />
            <Route path="/direccion/reportes"        element={<ReportesPage />} />
            <Route path="/direccion/calificaciones"  element={<CalificacionesPage />} />
          </Route>
        </Route>

        <Route element={<CajeraLayout />}>
          {/* Rutas habilitadas para el operador de CAJAS: Panel de control, Cobros, Búsqueda de plan, Reportes de Cobro */}
          <Route element={<RolGuard allowed={[ROLE_ADMIN_CAJERA, ROLE_ADMIN, ROLE_CAJAS]} />}>
            <Route path="/cajera/panel-control"   element={<PanelControlCajeraPage />} />
            <Route path="/cajera/cobros"          element={<CobrosCajeraPage />} />
            <Route path="/cajera/turnos"          element={<TurnosCajaPage />} />
            <Route path="/cajera/pagos-plan"      element={<PagosPlanCajeraPage />} />
            <Route path="/cajera/pagos-plan/:planId" element={<PagoPlanDetalleCajeraPage />} />
            <Route path="/cajera/pagos-plan/:planId/historial" element={<HistorialPagosPlanCajeraPage />} />
            <Route path="/cajera/mis-reportes"    element={<ReportesCobroCajeraPage />} />
            <Route path="/cajera/perfil"          element={<MiPerfilUsuarioPage />} />
          </Route>
          {/* Rutas reservadas para ADMIN_CAJERA y ADMIN */}
          <Route element={<RolGuard allowed={[ROLE_ADMIN_CAJERA, ROLE_ADMIN]} />}>
            <Route path="/cajera/dashboard"       element={<DashboardCajeraPage />} />
            <Route path="/cajera/plan-pago"       element={<PlanPagoCajeraPage />} />
            <Route path="/cajera/estudiantes"     element={<Navigate to="/cajera/dashboard" replace />} />
            <Route path="/cajera/inscripciones"   element={<InscripcionesCajeraPage />} />
            <Route path="/cajera/morosidad"       element={<ReporteMorosidadPage />} />
            <Route path="/cajera/recuperacion-deuda" element={<RecuperacionDeudaPage />} />
            <Route path="/cajera/modalidad-cobro" element={<ModalidadCobroPage />} />
            <Route path="/cajera/reportes"        element={<ReportesCajeraPage />} />
          </Route>
        </Route>

        <Route element={<AdminLayout />}>
          <Route element={<RolGuard allowed={[ROLE_ADMIN]} />}>
            <Route path="/dashboard" element={<DashboardPage />} />
            <Route path="/carreras" element={<CarrerasPage />} />
            <Route path="/admin/reportes" element={<ReportesPage />} />
          </Route>

          <Route element={<RolGuard allowed={[ROLE_ADMIN]} />}>
            <Route path="/admin/mallas" element={<Navigate to="/admin/academico" replace />} />
            <Route path="/admin/mallas/:carreraId" element={<MallaDetallePage />} />
            <Route path="/admin/mallas/:mallaId/:carreraId" element={<MallaDetallePage />} />
            <Route path="/admin/academico" element={<AcademicoPage />} />
            <Route path="/admin/facultades" element={<FacultadesPage />} />
            <Route path="/admin/estudiantes" element={<EstudiantesPage />} />
            <Route path="/admin/asignaturas" element={<AsignaturasPage />} />
            <Route path="/admin/docentes" element={<DocentesPage />} />
            <Route path="/admin/matriculaciones" element={<MatriculacionesPage />} />
            <Route path="/admin/periodos" element={<Navigate to="/admin/horarios" replace />} />
            <Route path="/admin/ofertas" element={<OfertasPage />} />
            <Route path="/admin/niveles" element={<NivelesAcademicosPage />} />
            <Route path="/admin/grupos" element={<GruposPage />} />
            <Route path="/admin/usuarios" element={<Navigate to="/admin/docentes" replace />} />
          </Route>

          <Route element={<RolGuard allowed={[ROLE_ADMIN, ROLE_ASISTENTE_ACADEMICO]} />}>
            <Route path="/admin/horarios"         element={<AsignacionHorariosPage />} />
            <Route path="/admin/configuracion"     element={<ConfiguracionCatalogosPage />} />
            <Route path="/admin/panel-alumnos"     element={<PanelAlumnosPage />} />
            <Route path="/admin/asistencias"       element={<AsistenciasPage />} />
            <Route path="/admin/licencias" element={<LicenciasPage />} />
            <Route path="/admin/revision-notas" element={<RevisionNotasPage />} />
            <Route path="/admin/estado-estudiante" element={<EstadoEstudiantePage />} />
            <Route path="/admin/control-entregas"  element={<ControlEntregasPage />} />
            <Route path="/admin/perfil"            element={<MiPerfilUsuarioPage />} />
          </Route>

          <Route element={<RolGuard allowed={[ROLE_ADMIN]} />}>
            <Route path="/admin/calificaciones" element={<CalificacionesAdminPage />} />
          </Route>
        </Route>
      </Route>

      <Route path="*" element={<Navigate to="/login" replace />} />
    </Routes>
  );
}
