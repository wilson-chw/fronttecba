import {
  Award,
  BarChart3,
  CalendarRange,
  ClipboardList,
  GraduationCap,
  LayoutDashboard,
  LogOut,
  School,
  Settings2,
  UserCheck,
  UserCog,
  UserMinus,
  UserRound,
  UserSquare2,
  WalletCards,
} from "lucide-react";
import { NavLink, useNavigate } from "react-router-dom";

import { ROLE_ADMIN, ROLE_ASISTENTE_ACADEMICO, ROLE_DIRECCION, getUserRoleCode, userHasAnyRole } from "../auth/roles";
import { useAuth } from "../hooks/AuthProvider";
import logo from "../img/Logo.png";

type NavItem = {
  label: string;
  path: string;
  icon: typeof LayoutDashboard;
  roles: string[];
};

type NavGroup = {
  label: string;
  items: NavItem[];
};

const NAV_GROUPS: NavGroup[] = [
  {
    label: "Principal",
    items: [
      { label: "Dashboard", path: "/dashboard", icon: LayoutDashboard, roles: [ROLE_ADMIN, ROLE_DIRECCION] },
      { label: "Mi perfil", path: "/admin/perfil", icon: UserRound, roles: [ROLE_ADMIN, ROLE_ASISTENTE_ACADEMICO] },
    ],
  },
  {
    label: "Académico",
    items: [
      { label: "Malla curricular",    path: "/admin/academico",     icon: School,          roles: [ROLE_ADMIN] },
      { label: "Estudiantes",         path: "/admin/estudiantes",   icon: UserSquare2,     roles: [ROLE_ADMIN] },
      { label: "Docentes y usuarios", path: "/admin/docentes",      icon: UserCog,         roles: [ROLE_ADMIN] },
      { label: "Períodos y horarios", path: "/admin/horarios",      icon: CalendarRange,   roles: [ROLE_ADMIN, ROLE_ASISTENTE_ACADEMICO] },
      { label: "Bloques y grupos",    path: "/admin/configuracion", icon: Settings2,       roles: [ROLE_ADMIN, ROLE_ASISTENTE_ACADEMICO] },
    ],
  },
  {
    label: "Operación",
    items: [
      { label: "Matriculaciones", path: "/admin/matriculaciones", icon: WalletCards,   roles: [ROLE_ADMIN] },
      { label: "Panel de alumnos", path: "/admin/panel-alumnos",  icon: ClipboardList, roles: [ROLE_ADMIN, ROLE_ASISTENTE_ACADEMICO] },
      { label: "Asistencias",      path: "/admin/asistencias",    icon: GraduationCap, roles: [ROLE_ADMIN, ROLE_ASISTENTE_ACADEMICO] },
      { label: "Calificaciones",   path: "/admin/calificaciones", icon: Award,         roles: [ROLE_ADMIN] },
      { label: "Licencias", path: "/admin/licencias", icon: UserMinus, roles: [ROLE_ADMIN, ROLE_ASISTENTE_ACADEMICO] },
      { label: "Revisión de Notas", path: "/admin/revision-notas", icon: UserMinus, roles: [ROLE_ADMIN] },
      { label: "Estado de Estudiante", path: "/admin/estado-estudiante", icon: UserCheck, roles: [ROLE_ADMIN, ROLE_ASISTENTE_ACADEMICO] },
      { label: "Control de Entregas", path: "/admin/control-entregas", icon: CalendarRange, roles: [ROLE_ADMIN, ROLE_ASISTENTE_ACADEMICO] },
    ],
  },
  {
    label: "Análisis",
    items: [
      { label: "Reportes", path: "/admin/reportes", icon: BarChart3, roles: [ROLE_ADMIN, ROLE_DIRECCION] },
    ],
  },
];

const ROL_LABEL: Record<string, string> = {
  ADMIN:               "Administrador",
  ASISTENTE_ACADEMICO: "Asistente Académico",
  DOCENTE:             "Docente",
  DIRECCION:           "Dirección",
  MKT:                 "Marketing",
  ADMIN_CAJERA:        "Cajero",
};

function getInitials(name: string) {
  return name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => word[0].toUpperCase())
    .join("");
}

interface SidebarProps {
  open?: boolean;
  onNavigate?: () => void;
}

export function Sidebar({ open = false, onNavigate }: SidebarProps) {
  const navigate = useNavigate();
  const { user, clearSession } = useAuth();
  const initials = getInitials(user?.nombre_completo ?? "U");
  const roleCode = getUserRoleCode(user) ?? "";
  const rolLabel = ROL_LABEL[roleCode] ?? user?.rol_nombre ?? "";

  const handleLogout = () => {
    clearSession();
    navigate("/login");
  };

  const visibleGroups = NAV_GROUPS
    .map((group) => ({
      ...group,
      items: group.items.filter((item) => userHasAnyRole(user, item.roles)),
    }))
    .filter((group) => group.items.length > 0);

  return (
    <aside className={`adm-sidebar${open ? " open" : ""}`}>
      <div className="adm-brand-area">
        <div className="adm-brand">
          <img src={logo} alt="TECBA" className="adm-brand-logo" />
        </div>
        <p className="adm-brand-sub" style={{ marginTop: 10 }}>
          Sistema de Gestión Académica
        </p>
      </div>

      <nav className="adm-nav" aria-label="Navegación principal">
        {visibleGroups.map((group) => (
          <div className="adm-nav-group" key={group.label}>
            <p className="adm-nav-label">{group.label}</p>
            {group.items.map(({ label, path, icon: Icon }) => (
              <NavLink
                key={path}
                to={path}
                onClick={onNavigate}
                className={({ isActive }) => `adm-nav-link${isActive ? " active" : ""}`}
              >
                {({ isActive }) => (
                  <>
                    <span className="adm-nav-icon">
                      <Icon size={15} strokeWidth={isActive ? 2.2 : 1.8} />
                    </span>
                    <span className="adm-nav-label-text">{label}</span>
                  </>
                )}
              </NavLink>
            ))}
          </div>
        ))}
      </nav>

      <div className="adm-user-area">
        <div className="adm-user-card">
          <div className="adm-avatar">{initials}</div>
          <div className="adm-user-copy">
            <p className="adm-user-name">{user?.nombre_completo ?? "Usuario"}</p>
            <p className="adm-user-role">{rolLabel}</p>
          </div>
          <button className="adm-logout" onClick={handleLogout} title="Cerrar sesión" aria-label="Cerrar sesión">
            <LogOut size={15} />
          </button>
        </div>
      </div>
    </aside>
  );
}
