import { useState } from "react";
import { Outlet } from "react-router-dom";
import { useAuth } from "../hooks/AuthProvider";
import { Award, LayoutDashboard, Users, BookMarked, CalendarRange, ClipboardList, UserCheck, UserMinus, LogOut, UserRound } from "lucide-react";
import { NavLink, useNavigate } from "react-router-dom";
import { getUserRoleCode } from "../auth/roles";
import logo from "../img/Logo.png";
import "../assets/css/layouts.css";

const ROL_CONFIG: Record<string, { label: string; color: string }> = {
  ADMIN:               { label: "Administrador",       color: "#dc661f" },
  ASISTENTE_ACADEMICO: { label: "Asistente Académico", color: "#0ea5e9" },
  DOCENTE:             { label: "Docente",              color: "#10b981" },
  DIRECCION:           { label: "Dirección",            color: "#8b5cf6" },
  MKT:                 { label: "Marketing",            color: "#dc661f" },
};

function getInitials(name: string) {
  return name.split(" ").filter(Boolean).slice(0, 2).map((w) => w[0].toUpperCase()).join("");
}

const navItems = [
  { label: "Dashboard",        path: "/secretaria/dashboard",        icon: LayoutDashboard },
  { label: "Estudiantes",      path: "/secretaria/estudiantes",      icon: Users           },
  { label: "Matriculaciones",  path: "/secretaria/matriculaciones",  icon: BookMarked      },
  { label: "Horarios",         path: "/secretaria/horarios",         icon: CalendarRange   },
  { label: "Asistencias",      path: "/secretaria/asistencias",      icon: ClipboardList   },
  { label: "Calificaciones",   path: "/secretaria/calificaciones",   icon: Award           },
  { label: "Reporte Abandono", path: "/secretaria/reporte-abandono", icon: UserMinus       },
  { label: "Estado de Estudiante", path: "/secretaria/estado-estudiante", icon: UserCheck },
  { label: "Control de Entregas",  path: "/secretaria/control-entregas",  icon: CalendarRange },
  { label: "Mi perfil",        path: "/secretaria/perfil",           icon: UserRound       },
];

export function SecretariaLayout() {
  const { user, clearSession } = useAuth();
  const navigate = useNavigate();
  const handleLogout = () => { clearSession(); navigate("/login"); };
  const roleCode = getUserRoleCode(user);
  const rol      = ROL_CONFIG[roleCode ?? ""] ?? { label: user?.rol_nombre ?? "Sin rol", color: "#64748b" };
  const initials = getInitials(user?.nombre_completo ?? "U");
  const [sidebarOpen, setSidebarOpen] = useState(false);

  return (
    <div className="lyt-layout">
      {sidebarOpen && (
        <div className="lyt-overlay open" onClick={() => setSidebarOpen(false)} />
      )}

      <div className={`lyt-sidebar-wrapper${sidebarOpen ? " open" : ""}`}>
        <aside style={{
          width: 260, minWidth: 260, minHeight: "100vh", height: "100%", background: "#0f172a",
          display: "flex", flexDirection: "column", justifyContent: "space-between",
          padding: "0 0 28px 0", flexShrink: 0, position: "relative", overflow: "hidden",
        }}>
          <div style={{ position: "absolute", top: 0, left: 0, right: 0, height: 3, background: "#dc661f" }} />
          <div style={{ position: "absolute", bottom: -60, left: -60, width: 220, height: 220, borderRadius: "50%", background: "#dc661f", opacity: 0.06, pointerEvents: "none" }} />
          <div style={{ position: "absolute", top: -40, right: -40, width: 160, height: 160, borderRadius: "50%", background: "#dc661f", opacity: 0.04, pointerEvents: "none" }} />

          <div style={{ position: "relative", zIndex: 1 }}>
            <div style={{ padding: "36px 28px 32px" }}>
              <img src={logo} alt="TECBA" style={{ height: 120, width: "auto", objectFit: "contain" }} />
              <div style={{ marginTop: 16, paddingTop: 16, borderTop: "1px solid rgba(255,255,255,0.07)" }}>
                <p style={{ margin: 0, fontSize: 10, fontWeight: 800, letterSpacing: "0.28em", textTransform: "uppercase", color: "#dc661f" }}>
                  Sistema de Gestión
                </p>
                <p style={{ margin: "3px 0 0", fontSize: 10, fontWeight: 600, letterSpacing: "0.15em", textTransform: "uppercase", color: "rgba(255,255,255,0.5)" }}>
                  Panel Asistente Académico
                </p>
              </div>
            </div>

            <nav style={{ padding: "0 16px" }}>
              {navItems.map(({ label, path, icon: Icon }) => (
                <NavLink
                  key={path}
                  to={path}
                  style={({ isActive }) => ({
                    display: "flex", alignItems: "center", gap: 12,
                    padding: "11px 16px", borderRadius: 14, marginBottom: 3,
                    textDecoration: "none", fontSize: 13.5, fontWeight: 700,
                    letterSpacing: "0.01em", transition: "all 0.15s",
                    background: isActive ? "rgba(220,102,31,0.12)" : "transparent",
                    color: isActive ? "#dc661f" : "rgba(255,255,255,0.7)",
                    borderLeft: isActive ? "3px solid #dc661f" : "3px solid transparent",
                  })}
                >
                  {({ isActive }) => (
                    <>
                      <Icon size={17} strokeWidth={isActive ? 2.5 : 1.7} style={{ flexShrink: 0 }} />
                      <span>{label}</span>
                    </>
                  )}
                </NavLink>
              ))}
            </nav>
          </div>

          <div style={{ padding: "0 16px", position: "relative", zIndex: 1 }}>
            <div style={{ height: 1, background: "rgba(255,255,255,0.07)", margin: "0 16px 20px" }} />
            <button
              type="button"
              onClick={handleLogout}
              style={{
                display: "flex", alignItems: "center", gap: 10,
                width: "100%", padding: "11px 16px", borderRadius: 14,
                border: "1px solid rgba(255,255,255,0.08)", background: "transparent",
                color: "rgba(255,255,255,0.35)", fontSize: 13, fontWeight: 700,
                cursor: "pointer", transition: "all 0.15s", letterSpacing: "0.01em",
              }}
              onMouseEnter={e => {
                const b = e.currentTarget;
                b.style.borderColor = "rgba(220,102,31,0.4)";
                b.style.color = "#dc661f";
                b.style.background = "rgba(220,102,31,0.06)";
              }}
              onMouseLeave={e => {
                const b = e.currentTarget;
                b.style.borderColor = "rgba(255,255,255,0.08)";
                b.style.color = "rgba(255,255,255,0.35)";
                b.style.background = "transparent";
              }}
            >
              <LogOut size={15} strokeWidth={2} />
              <span>Cerrar sesión</span>
            </button>
          </div>
        </aside>
      </div>

      <main className="lyt-main">
        <div className="lyt-header">
          <div style={{ display: "flex", alignItems: "center", gap: 12, position: "relative", zIndex: 1, minWidth: 0 }}>
            <button className="lyt-hamburger" onClick={() => setSidebarOpen(true)} aria-label="Abrir menú">
              <svg viewBox="0 0 24 24">
                <line x1="3" y1="6"  x2="21" y2="6"  />
                <line x1="3" y1="12" x2="21" y2="12" />
                <line x1="3" y1="18" x2="21" y2="18" />
              </svg>
            </button>
            <div className="lyt-avatar">{initials}</div>
            <div style={{ minWidth: 0 }}>
              <p style={{ margin: 0, fontSize: 10, fontWeight: 700, letterSpacing: "0.12em", textTransform: "uppercase", color: "#dc661f" }}>
                <span className="lyt-dot" />
                Sesión activa
              </p>
              <p style={{ margin: "3px 0 0", fontSize: 14, fontWeight: 700, color: "#ffffff", letterSpacing: "0.01em", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                {user?.nombre_completo ?? "Asistente Académico"}
              </p>
            </div>
          </div>
          <div className="lyt-badge" style={{ background: rol.color }}>{rol.label}</div>
        </div>
        <Outlet />
      </main>
    </div>
  );
}