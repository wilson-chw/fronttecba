import { useMemo, useState } from "react";
import { Outlet, useLocation } from "react-router-dom";
import { Menu } from "lucide-react";

import { Sidebar } from "../components/Sidebar";
import { useAuth } from "../hooks/AuthProvider";
import { getUserRoleCode } from "../auth/roles";
import "../assets/css/admin.css";

const ROL_CONFIG: Record<string, { label: string; color: string }> = {
  ADMIN:               { label: "Administrador",       color: "#dc661f" },
  ASISTENTE_ACADEMICO: { label: "Asistente Académico", color: "#0ea5e9" },
  DOCENTE:             { label: "Docente",              color: "#10b981" },
  DIRECCION:           { label: "Dirección",            color: "#8b5cf6" },
  MKT:                 { label: "Marketing",            color: "#dc661f" },
};

const PAGE_META: Array<{ prefix: string; group: string; title: string }> = [
  { prefix: "/dashboard",              group: "Principal",  title: "Dashboard" },
  { prefix: "/admin/perfil",           group: "Principal",  title: "Mi perfil" },
  { prefix: "/admin/academico",        group: "Académico",  title: "Malla curricular" },
  { prefix: "/admin/mallas",           group: "Académico",  title: "Detalle de malla" },
  { prefix: "/admin/estudiantes",      group: "Académico",  title: "Estudiantes" },
  { prefix: "/admin/docentes",         group: "Académico",  title: "Docentes y usuarios" },
  { prefix: "/admin/horarios",         group: "Académico",  title: "Períodos y horarios" },
  { prefix: "/admin/configuracion",    group: "Académico",  title: "Bloques y grupos" },
  { prefix: "/admin/matriculaciones",  group: "Operación",  title: "Matriculaciones" },
  { prefix: "/admin/panel-alumnos",    group: "Operación",  title: "Panel de alumnos" },
  { prefix: "/admin/asistencias",      group: "Operación",  title: "Asistencias" },
  { prefix: "/admin/calificaciones",   group: "Operación",  title: "Calificaciones" },
  { prefix: "/admin/reporte-abandono", group: "Operación",  title: "Reporte de abandono" },
  { prefix: "/admin/estado-estudiante", group: "Operación", title: "Estado de estudiante" },
  { prefix: "/admin/control-entregas", group: "Operación", title: "Control de entregas" },
  { prefix: "/admin/reportes",         group: "Análisis",   title: "Reportes" },
  { prefix: "/admin/ofertas",          group: "Académico",  title: "Ofertas académicas" },
  { prefix: "/admin/niveles",          group: "Académico",  title: "Niveles académicos" },
  { prefix: "/admin/grupos",           group: "Académico",  title: "Grupos" },
];

function getInitials(name: string) {
  return name.split(" ").filter(Boolean).slice(0, 2).map((w) => w[0].toUpperCase()).join("");
}

function usePageMeta(pathname: string) {
  return useMemo(() => {
    const match = [...PAGE_META]
      .sort((a, b) => b.prefix.length - a.prefix.length)
      .find((item) => pathname === item.prefix || pathname.startsWith(`${item.prefix}/`));
    return match ?? { group: "Sistema", title: "Panel" };
  }, [pathname]);
}

export function AdminLayout() {
  const { user } = useAuth();
  const location = useLocation();
  const roleCode = getUserRoleCode(user);
  const rol = ROL_CONFIG[roleCode ?? ""] ?? { label: user?.rol_nombre ?? "Sin rol", color: "#64748b" };
  const initials = getInitials(user?.nombre_completo ?? "U");
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const meta = usePageMeta(location.pathname);

  const today = new Date().toLocaleDateString("es-BO", {
    weekday: "short",
    day: "2-digit",
    month: "short",
    year: "numeric",
  });

  return (
    <div className="adm-shell">
      {sidebarOpen && (
        <div className="adm-overlay open" onClick={() => setSidebarOpen(false)} />
      )}

      <Sidebar open={sidebarOpen} onNavigate={() => setSidebarOpen(false)} />

      <div className="adm-main">
        <header className="adm-topbar">
          <button
            className="adm-hamburger"
            onClick={() => setSidebarOpen(true)}
            aria-label="Abrir menú"
          >
            <Menu size={16} />
          </button>

          <nav className="adm-breadcrumb" aria-label="Ruta actual">
            <span className="adm-breadcrumb-group">{meta.group}</span>
            <span className="adm-breadcrumb-sep">/</span>
            <span className="adm-breadcrumb-current">{meta.title}</span>
          </nav>

          <div className="adm-topbar-right">
            <span className="adm-chip">
              <span className="adm-chip-dot" />
              {today}
            </span>
            <span className="app-badge app-badge-brand">{rol.label}</span>
            <span className="adm-topbar-avatar" title={user?.nombre_completo ?? "Usuario"}>
              {initials}
            </span>
          </div>
        </header>

        <main className="adm-content">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
