import { useState } from "react";
import { Outlet, NavLink, useNavigate } from "react-router-dom";
import { GraduationCap, LayoutDashboard, LogOut } from "lucide-react";
import { useAuth } from "../hooks/AuthProvider";
import logo from "../img/Logo.png";
import "../assets/css/layouts.css";

function getInitials(name: string) {
  return name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0].toUpperCase())
    .join("");
}

const navItems = [
  { label: "Panel Principal", path: "/estudiantes", icon: LayoutDashboard },
];

export function EstudianteLayout() {
  const { user, clearSession } = useAuth();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const handleLogout = () => {
    clearSession();
    navigate("/login");
  };

  const initials = getInitials(user?.nombre_completo ?? "E");

  return (
    <div className="lyt-layout">
      {sidebarOpen && (
        <div className="lyt-overlay open" onClick={() => setSidebarOpen(false)} />
      )}

      <div className={`lyt-sidebar-wrapper${sidebarOpen ? " open" : ""}`}>
        <aside
          style={{
            width: 260,
            minWidth: 260,
            minHeight: "100vh",
            height: "100%",
            background: "#0f172a",
            display: "flex",
            flexDirection: "column",
            justifyContent: "space-between",
            padding: "0 0 28px 0",
            flexShrink: 0,
            position: "relative",
            overflow: "hidden",
          }}
        >
          <div
            style={{
              position: "absolute",
              top: 0,
              left: 0,
              right: 0,
              height: 3,
              background: "#dc661f",
            }}
          />
          <div
            style={{
              position: "absolute",
              bottom: -60,
              left: -60,
              width: 220,
              height: 220,
              borderRadius: "50%",
              background: "#dc661f",
              opacity: 0.06,
              pointerEvents: "none",
            }}
          />
          <div
            style={{
              position: "absolute",
              top: -40,
              right: -40,
              width: 160,
              height: 160,
              borderRadius: "50%",
              background: "#2563eb",
              opacity: 0.05,
              pointerEvents: "none",
            }}
          />

          <div style={{ position: "relative", zIndex: 1 }}>
            <div style={{ padding: "36px 28px 32px" }}>
              <img
                src={logo}
                alt="TECBA"
                style={{ height: 110, width: "auto", objectFit: "contain" }}
              />
              <div
                style={{
                  marginTop: 16,
                  paddingTop: 16,
                  borderTop: "1px solid rgba(255,255,255,0.07)",
                }}
              >
                <p
                  style={{
                    margin: 0,
                    fontSize: 10,
                    fontWeight: 800,
                    letterSpacing: "0.28em",
                    textTransform: "uppercase",
                    color: "#dc661f",
                  }}
                >
                  Sistema Institucional
                </p>
                <p
                  style={{
                    margin: "3px 0 0",
                    fontSize: 10,
                    fontWeight: 600,
                    letterSpacing: "0.15em",
                    textTransform: "uppercase",
                    color: "rgba(255,255,255,0.5)",
                  }}
                >
                  Portal del Estudiante
                </p>
              </div>
            </div>

            <nav style={{ padding: "0 16px" }}>
              {navItems.map(({ label, path, icon: Icon }) => (
                <NavLink
                  key={path}
                  to={path}
                  end
                  style={({ isActive }) => ({
                    display: "flex",
                    alignItems: "center",
                    gap: 12,
                    padding: "11px 16px",
                    borderRadius: 14,
                    marginBottom: 4,
                    textDecoration: "none",
                    fontSize: 13.5,
                    fontWeight: 700,
                    letterSpacing: "0.01em",
                    transition: "all 0.15s",
                    background: isActive ? "rgba(220,102,31,0.12)" : "transparent",
                    color: isActive ? "#dc661f" : "rgba(255,255,255,0.7)",
                    borderLeft: isActive ? "3px solid #dc661f" : "3px solid transparent",
                  })}
                >
                  {({ isActive }) => (
                    <>
                      <Icon
                        size={17}
                        strokeWidth={isActive ? 2.5 : 1.7}
                        style={{ flexShrink: 0 }}
                      />
                      <span>{label}</span>
                    </>
                  )}
                </NavLink>
              ))}
            </nav>
          </div>

          <div style={{ padding: "0 16px", position: "relative", zIndex: 1 }}>
            <div
              style={{
                height: 1,
                background: "rgba(255,255,255,0.07)",
                margin: "0 16px 20px",
              }}
            />
            <button
              type="button"
              onClick={handleLogout}
              style={{
                display: "flex",
                alignItems: "center",
                gap: 10,
                width: "100%",
                padding: "11px 16px",
                borderRadius: 14,
                border: "1px solid rgba(255,255,255,0.08)",
                background: "transparent",
                color: "rgba(255,255,255,0.45)",
                fontSize: 13,
                fontWeight: 700,
                cursor: "pointer",
                transition: "all 0.15s",
                letterSpacing: "0.01em",
              }}
              onMouseEnter={(e) => {
                const b = e.currentTarget;
                b.style.borderColor = "rgba(220,102,31,0.4)";
                b.style.color = "#dc661f";
                b.style.background = "rgba(220,102,31,0.06)";
              }}
              onMouseLeave={(e) => {
                const b = e.currentTarget;
                b.style.borderColor = "rgba(255,255,255,0.08)";
                b.style.color = "rgba(255,255,255,0.45)";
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
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 12,
              position: "relative",
              zIndex: 1,
              minWidth: 0,
            }}
          >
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
            <div className="lyt-avatar" style={{ background: "linear-gradient(135deg, #2563eb, #1d4ed8)" }}>
              {initials}
            </div>
            <div style={{ minWidth: 0 }}>
              <p
                style={{
                  margin: 0,
                  fontSize: 10,
                  fontWeight: 700,
                  letterSpacing: "0.12em",
                  textTransform: "uppercase",
                  color: "#dc661f",
                }}
              >
                <span className="lyt-dot" />
                Sesión activa
              </p>
              <p
                style={{
                  margin: "3px 0 0",
                  fontSize: 14,
                  fontWeight: 700,
                  color: "#ffffff",
                  letterSpacing: "0.01em",
                  overflow: "hidden",
                  textOverflow: "ellipsis",
                  whiteSpace: "nowrap",
                }}
              >
                {user?.nombre_completo ?? "Estudiante"}
              </p>
            </div>
          </div>
          <div
            className="lyt-badge"
            style={{
              background: "#2563eb",
              display: "flex",
              alignItems: "center",
              gap: 6,
              padding: "6px 14px",
              borderRadius: 20,
              fontSize: 12,
              fontWeight: 700,
              color: "#ffffff",
            }}
          >
            <GraduationCap size={15} />
            <span>Estudiante</span>
          </div>
        </div>
        <Outlet />
      </main>
    </div>
  );
}
