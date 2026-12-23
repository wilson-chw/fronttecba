import { useState } from "react";
import { Outlet, NavLink, useNavigate } from "react-router-dom";
import {
  LayoutDashboard,
  CreditCard,
  FileBarChart,
  LogOut,
  Receipt,
  FilePlus2,
  Search,
  AlertTriangle,
  Calculator,
  UserRound,
} from "lucide-react";
import { useAuth } from "../hooks/AuthProvider";
import { getUserRoleCode, ROLE_CAJAS } from "../auth/roles";
import logo from "../img/Logo.png";
import "../assets/css/layouts.css";
import "../assets/css/sidebar.css";

const navItems = [
  { label: "Dashboard",           path: "/cajera/dashboard",       icon: LayoutDashboard },
  { label: "Generar plan de pago", path: "/cajera/inscripciones",  icon: FilePlus2       },
  { label: "Cobros y anticipos",  path: "/cajera/cobros",          icon: Receipt         },
  { label: "Control Cajas y Turnos", path: "/cajera/turnos",       icon: Calculator      },
  { label: "Búsqueda de plan",    path: "/cajera/pagos-plan",      icon: Search          },
  { label: "Reporte Morosidad",   path: "/cajera/morosidad",       icon: AlertTriangle   },
  { label: "Recuperación de Deuda", path: "/cajera/recuperacion-deuda", icon: FileBarChart },
  { label: "Modalidad de cobro",  path: "/cajera/modalidad-cobro", icon: CreditCard      },
  { label: "Finalización de Gestión", path: "/cajera/reportes",   icon: FileBarChart    },
  { label: "Mi perfil",           path: "/cajera/perfil",         icon: UserRound       },
];

const cajeroNavItems = [
  { label: "Panel de control",   path: "/cajera/panel-control", icon: LayoutDashboard },
  { label: "Cobros y anticipos",  path: "/cajera/cobros",        icon: Receipt         },
  { label: "Búsqueda de plan",    path: "/cajera/pagos-plan",    icon: Search          },
  { label: "Reportes de Cobro",   path: "/cajera/mis-reportes",  icon: FileBarChart    },
  { label: "Mi perfil",           path: "/cajera/perfil",        icon: UserRound       },
];

function getInitials(name: string) {
  return name.split(" ").filter(Boolean).slice(0, 2).map((w) => w[0].toUpperCase()).join("");
}

export function CajeraLayout() {
  const { user, clearSession } = useAuth();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const roleCode = getUserRoleCode(user);
  const esCajasOperativo = roleCode === ROLE_CAJAS;

  // Para el rol CAJAS: Panel de control, Cobros y anticipos, Búsqueda de plan y Reportes de Cobro (sin Control de Cajas)
  const visibleNavItems = esCajasOperativo ? cajeroNavItems : navItems;

  const handleLogout = () => {
    clearSession();
    navigate("/login");
  };

  const initials = getInitials(user?.nombre_completo ?? (esCajasOperativo ? "Cajas" : "AC"));

  return (
    <div className="lyt-layout">
      {sidebarOpen && (
        <div className="lyt-overlay open" onClick={() => setSidebarOpen(false)} />
      )}

      {/* Sidebar con las clases oficiales del sistema */}
      <div className={`lyt-sidebar-wrapper${sidebarOpen ? " open" : ""}`}>
        <aside className="sb-aside">
          <div className="sb-glow-top" />
          <div className="sb-glow-bottom" />

          <div className="sb-inner">
            <div className="sb-logo-area">
              <div className="sb-logo-row">
                <img src={logo} alt="TECBA" className="sb-logo-img" />
              </div>
              <div className="sb-system-badge" style={{ borderColor: "rgba(5, 150, 105, 0.3)", background: "rgba(5, 150, 105, 0.1)" }}>
                <div className="sb-system-dot" style={{ background: "#059669" }} />
                <span className="sb-system-text" style={{ color: "#10b981" }}>
                  {esCajasOperativo ? "Operador de Cajas" : "Módulo de Caja"}
                </span>
              </div>
            </div>

            <nav className="sb-nav">
              <p className="sb-nav-label">COBRANZAS & ALUMNOS</p>
              {visibleNavItems.map(({ label, path, icon: Icon }) => (
                <NavLink
                  key={path}
                  to={path}
                  onClick={() => setSidebarOpen(false)}
                  className={({ isActive }) => `sb-link${isActive ? " active" : ""}`}
                >
                  {({ isActive }) => (
                    <>
                      <div
                        className="sb-icon-wrap"
                        style={isActive ? { background: "#059669", boxShadow: "0 4px 14px rgba(5, 150, 105, 0.45)" } : {}}
                      >
                        <Icon size={16} strokeWidth={isActive ? 2.4 : 1.8} style={{ color: isActive ? "#ffffff" : "inherit" }} />
                      </div>
                      <span className="sb-link-label">{label}</span>
                      {isActive && (
                        <div className="sb-active-dot" style={{ background: "#10b981", boxShadow: "0 0 6px rgba(16, 185, 129, 0.8)" }} />
                      )}
                    </>
                  )}
                </NavLink>
              ))}
            </nav>

            <div className="sb-bottom">
              <div className="sb-user-card">
                <div
                  className="sb-user-avatar"
                  style={{
                    background: "linear-gradient(135deg, rgba(5, 150, 105, 0.35), rgba(16, 185, 129, 0.15))",
                    border: "1.5px solid rgba(5, 150, 105, 0.5)",
                    color: "#34d399",
                  }}
                >
                  {initials}
                </div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <p className="sb-user-name">{user?.nombre_completo ?? (esCajasOperativo ? "Operador de Cajas" : "Admin Cajera")}</p>
                  <p className="sb-user-rol" style={{ color: "#34d399" }}>
                    {esCajasOperativo ? "Cajas" : "Admin Cajera"}
                  </p>
                  <div className="sb-user-status">
                    <span className="sb-status-dot" style={{ background: "#10b981" }} />
                    <span className="sb-status-text">Caja activa</span>
                  </div>
                </div>
              </div>

              <button onClick={handleLogout} className="sb-logout" title="Cerrar sesión">
                <div className="sb-logout-icon">
                  <LogOut size={15} />
                </div>
                <span>Cerrar sesión</span>
              </button>
            </div>
          </div>
        </aside>
      </div>

      {/* Área central con diseño consistente y centrado */}
      <main className="lyt-main">
        <div className="lyt-header" style={{ borderLeftColor: "#059669" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 12, position: "relative", zIndex: 1, minWidth: 0 }}>
            <button
              className="lyt-hamburger"
              onClick={() => setSidebarOpen(true)}
              aria-label="Abrir menú"
            >
              <svg viewBox="0 0 24 24">
                <line x1="3" y1="6" x2="21" y2="6" />
                <line x1="3" y1="12" x2="21" y2="12" />
                <line x1="3" y1="18" x2="21" y2="18" />
              </svg>
            </button>

            <div
              className="lyt-avatar"
              style={{
                background: "linear-gradient(135deg, #059669, #10b981)",
                color: "#ffffff",
                fontWeight: 800,
              }}
            >
              {initials}
            </div>

            <div style={{ minWidth: 0 }}>
              <p style={{ margin: 0, fontSize: 10, fontWeight: 700, letterSpacing: "0.12em", textTransform: "uppercase", color: "#10b981" }}>
                <span className="lyt-dot" style={{ background: "#10b981" }} />
                Sesión de Caja Activa
              </p>
              <p style={{ margin: "3px 0 0", fontSize: 14, fontWeight: 700, color: "#ffffff", letterSpacing: "0.01em", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                {user?.nombre_completo ?? "Admin Cajera"}
              </p>
            </div>
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: 12, position: "relative", zIndex: 1 }}>
            <span
              className="lyt-badge"
              style={{ background: "#059669", boxShadow: "0 2px 10px rgba(5, 150, 105, 0.35)" }}
            >
              {esCajasOperativo ? "Cajas" : "Admin Cajera"}
            </span>

            <button
              onClick={handleLogout}
              className="lyt-hamburger"
              title="Cerrar sesión"
              style={{ display: "flex" }}
            >
              <LogOut size={16} />
            </button>
          </div>
        </div>

        {/* Contenedor centralizado para el contenido */}
        <div style={{ maxWidth: 1380, margin: "0 auto", width: "100%" }}>
          <Outlet />
        </div>
      </main>
    </div>
  );
}
