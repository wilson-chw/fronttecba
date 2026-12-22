import { useEffect, useState } from "react";
import { Outlet, NavLink, useNavigate, useLocation } from "react-router-dom";
import {
  Bell,
  Calendar,
  CalendarDays,
  CheckSquare,
  ClipboardCheck,
  CreditCard,
  FileText,
  Home,
  LogOut,
  User,
  ArrowRight,
} from "lucide-react";
import { useAuth } from "../hooks/AuthProvider";
import { fetchEstudianteDashboard, fetchMiPerfilDetallado } from "../api/client";
import logo from "../img/Logo.png";
import edificioImg from "../img/tecba_edificio.jpg";
import "../assets/css/layouts.css";

const navItems = [
  { label: "Inicio", path: "/estudiantes", icon: Home },
  { label: "Mi perfil", path: "/estudiantes/perfil", icon: User },
  { label: "Mi Kardex", path: "/estudiantes/kardex", icon: FileText },
  { label: "Calificaciones", path: "/estudiantes/calificaciones", icon: CheckSquare },
  { label: "Mi horario", path: "/estudiantes/horario", icon: CalendarDays },
  { label: "Mis asistencias", path: "/estudiantes/asistencias", icon: ClipboardCheck },
  { label: "Estado de cuenta", path: "/estudiantes/cuenta", icon: CreditCard },
  { label: "Notificaciones", path: "/estudiantes/notificaciones", icon: Bell },
];

export function EstudianteLayout() {
  const { user, clearSession } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [fotoPerfilUrl, setFotoPerfilUrl] = useState<string | null>(null);
  const [notificacionesCount, setNotificacionesCount] = useState(0);

  useEffect(() => {
    let active = true;
    const cargarFotoPerfil = async () => {
      try {
        const perfil = await fetchMiPerfilDetallado();
        if (active) setFotoPerfilUrl(perfil.foto_url ?? null);
      } catch (error) {
        console.error("Error al cargar la fotografía del estudiante:", error);
      }
    };

    void cargarFotoPerfil();
    const handleFotoActualizada = () => void cargarFotoPerfil();
    window.addEventListener("estudiante-foto-actualizada", handleFotoActualizada);
    return () => {
      active = false;
      window.removeEventListener("estudiante-foto-actualizada", handleFotoActualizada);
    };
  }, []);

  useEffect(() => {
    let active = true;
    const cargarAvisos = async () => {
      try {
        const dashboard = await fetchEstudianteDashboard();
        if (active) setNotificacionesCount(dashboard.notificaciones?.length ?? 0);
      } catch (error) {
        console.error("Error al cargar las notificaciones del estudiante:", error);
      }
    };
    void cargarAvisos();
    const timer = window.setInterval(() => void cargarAvisos(), 60_000);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, []);

  const handleLogout = () => {
    clearSession();
    navigate("/login");
  };

  const isPerfil = location.pathname.includes("/perfil");
  const isKardex = location.pathname.includes("/kardex");

  return (
    <div className="lyt-layout" style={{ background: "#f8fafc", minHeight: "100vh" }}>
      {sidebarOpen && (
        <div className="lyt-overlay open" onClick={() => setSidebarOpen(false)} />
      )}

      <div className={`lyt-sidebar-wrapper${sidebarOpen ? " open" : ""}`}>
        <aside
          style={{
            width: 250,
            minWidth: 250,
            minHeight: "100vh",
            height: "100%",
            background: "#0b1528",
            display: "flex",
            flexDirection: "column",
            justifyContent: "space-between",
            padding: "0 0 16px 0",
            flexShrink: 0,
            position: "relative",
            overflow: "hidden",
            borderRight: "1px solid rgba(255,255,255,0.06)",
          }}
        >
          {/* Top subtle glow */}
          <div
            style={{
              position: "absolute",
              top: 0,
              left: 0,
              right: 0,
              height: 3,
              background: "#ea580c",
            }}
          />

          <div style={{ position: "relative", zIndex: 1 }}>
            {/* Logo */}
            <div style={{ padding: "20px 18px 12px" }}>
              <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                <img
                  src={logo}
                  alt="TECBA"
                  style={{ height: 40, width: "auto", objectFit: "contain" }}
                />
              </div>
              <div style={{ marginTop: 6 }}>
                <p
                  style={{
                    margin: 0,
                    fontSize: 9.5,
                    fontWeight: 800,
                    letterSpacing: "0.14em",
                    textTransform: "uppercase",
                    color: "rgba(255,255,255,0.75)",
                  }}
                >
                  SISTEMA DE GESTIÓN ACADÉMICA
                </p>
              </div>

              {/* Fotografía del edificio institucional TECBA */}
              <div
                style={{
                  marginTop: 12,
                  borderRadius: 10,
                  overflow: "hidden",
                  border: "1px solid rgba(255,255,255,0.12)",
                  height: 105,
                  position: "relative",
                  boxShadow: "0 4px 10px rgba(0,0,0,0.3)",
                }}
              >
                <img
                  src={edificioImg}
                  alt="Edificio TECBA"
                  style={{ width: "100%", height: "100%", objectFit: "cover" }}
                />
              </div>
            </div>

            {/* Nav list */}
            <nav style={{ padding: "4px 12px" }}>
              {navItems.map(({ label, path, icon: Icon }) => {
                const isActive =
                  (path === "/estudiantes" && (location.pathname === "/estudiantes" || location.pathname === "/estudiantes/")) ||
                  (path !== "/estudiantes" && location.pathname.startsWith(path));

                return (
                  <NavLink
                    key={path}
                    to={path}
                    end={path === "/estudiantes"}
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: 12,
                      padding: "8.5px 14px",
                      borderRadius: 10,
                      marginBottom: 3,
                      textDecoration: "none",
                      fontSize: 13,
                      fontWeight: isActive ? 700 : 500,
                      letterSpacing: "0.01em",
                      transition: "all 0.15s ease",
                      background: isActive ? "#ea580c" : "transparent",
                      color: isActive ? "#ffffff" : "rgba(255,255,255,0.75)",
                    }}
                  >
                    <Icon
                      size={16}
                      strokeWidth={isActive ? 2.5 : 1.8}
                      style={{
                        flexShrink: 0,
                        color: isActive ? "#ffffff" : "rgba(255,255,255,0.6)",
                      }}
                    />
                    <span>{label}</span>
                  </NavLink>
                );
              })}
            </nav>
          </div>

          {/* Footer of Sidebar */}
          <div style={{ padding: "0 12px", position: "relative", zIndex: 1 }}>
            {/* Cerrar sesión button */}
            <button
              type="button"
              onClick={handleLogout}
              style={{
                display: "flex",
                alignItems: "center",
                gap: 10,
                width: "100%",
                padding: "8px 14px",
                borderRadius: 10,
                border: "none",
                background: "transparent",
                color: "rgba(255,255,255,0.65)",
                fontSize: 12.5,
                fontWeight: 600,
                cursor: "pointer",
                transition: "all 0.15s",
                marginBottom: 8,
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.color = "#ea580c";
                e.currentTarget.style.background = "rgba(234, 88, 12, 0.08)";
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.color = "rgba(255,255,255,0.65)";
                e.currentTarget.style.background = "transparent";
              }}
            >
              <LogOut size={16} strokeWidth={1.8} />
              <span>Cerrar sesión</span>
            </button>

            {/* Student Bottom Card */}
            <div
              style={{
                background: "rgba(255, 255, 255, 0.04)",
                border: "1px solid rgba(255, 255, 255, 0.07)",
                borderRadius: 12,
                padding: "8px 10px",
                display: "flex",
                alignItems: "center",
                gap: 10,
              }}
            >
              <div
                style={{
                  width: 34,
                  height: 34,
                  borderRadius: "50%",
                  color: "#ffffff",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  fontSize: 12,
                  fontWeight: 700,
                  flexShrink: 0,
                  overflow: "hidden",
                  background: "#ffffff",
                }}
              >
                {fotoPerfilUrl && (
                  <img
                    src={fotoPerfilUrl}
                    alt="Fotografía del estudiante"
                    style={{ width: "100%", height: "100%", objectFit: "cover" }}
                    onError={() => setFotoPerfilUrl(null)}
                  />
                )}
              </div>
              <div style={{ flex: 1, minWidth: 0 }}>
                <p
                  style={{
                    margin: 0,
                    fontSize: 12,
                    fontWeight: 700,
                    color: "#ffffff",
                    overflow: "hidden",
                    textOverflow: "ellipsis",
                    whiteSpace: "nowrap",
                  }}
                >
                  {user?.nombre_completo ?? "Estudiante"}
                </p>
                <p
                  style={{
                    margin: "1px 0 0",
                    fontSize: 10.5,
                    color: "rgba(255,255,255,0.45)",
                  }}
                >
                  {user?.usuario_login?.includes("@") ? user.usuario_login.split("@")[0] : user?.usuario_login ?? "EST-2026-001"}
                </p>
              </div>
              <ArrowRight size={14} color="rgba(255,255,255,0.4)" style={{ flexShrink: 0 }} />
            </div>
          </div>
        </aside>
      </div>

      <main className="lyt-main" style={{ background: "#f8fafc", minHeight: "100vh" }}>
        {/* Header Bar */}
        <header
          style={{
            background: "#ffffff",
            borderBottom: "1px solid #e2e8f0",
            padding: "12px 28px",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            position: "sticky",
            top: 0,
            zIndex: 30,
          }}
        >
          {/* Breadcrumb */}
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <button
              className="lyt-hamburger"
              onClick={() => setSidebarOpen(true)}
              aria-label="Abrir menú"
              style={{ marginRight: 6 }}
            >
              <svg viewBox="0 0 24 24" width="20" height="20">
                <line x1="3" y1="6" x2="21" y2="6" stroke="#475569" strokeWidth="2" />
                <line x1="3" y1="12" x2="21" y2="12" stroke="#475569" strokeWidth="2" />
                <line x1="3" y1="18" x2="21" y2="18" stroke="#475569" strokeWidth="2" />
              </svg>
            </button>
            <div style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 13, fontWeight: 500, color: "#64748b" }}>
              <span>Inicio</span>
              <span style={{ color: "#cbd5e1" }}>/</span>
              <span style={{ color: "#0f172a", fontWeight: 700 }}>
                {isKardex ? "Mi Kardex" : isPerfil ? "Mi perfil" : "Panel del Estudiante"}
              </span>
            </div>
          </div>

          {/* Right Header items */}
          <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
            {/* Period Badge */}
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: 7,
                background: "#f0fdf4",
                border: "1px solid #bbf7d0",
                color: "#16a34a",
                padding: "6px 14px",
                borderRadius: 20,
                fontSize: 12.5,
                fontWeight: 700,
              }}
            >
              <Calendar size={14} strokeWidth={2.4} />
              <span>Semestral II-2026</span>
            </div>

            {/* Notification Bell with Badge */}
            <button
              type="button"
              onClick={() => navigate("/estudiantes/notificaciones")}
              aria-label={`Abrir notificaciones${notificacionesCount ? ` (${notificacionesCount})` : ""}`}
              style={{ position: "relative", cursor: "pointer", border: 0, padding: 0, background: "transparent" }}
            >
              <div
                style={{
                  width: 36,
                  height: 36,
                  borderRadius: "50%",
                  background: "#f1f5f9",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  color: "#475569",
                }}
              >
                <Bell size={17} strokeWidth={2} />
              </div>
              {notificacionesCount > 0 && <span
                style={{
                  position: "absolute",
                  top: -2,
                  right: -2,
                  width: 17,
                  height: 17,
                  borderRadius: "50%",
                  background: "#ef4444",
                  color: "#ffffff",
                  fontSize: 10,
                  fontWeight: 800,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  border: "2px solid #ffffff",
                }}
              >
                {notificacionesCount > 99 ? "99+" : notificacionesCount}
              </span>}
            </button>

            {/* User Avatar Circle */}
            <div
              style={{
                width: 38,
                height: 38,
                borderRadius: "50%",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                overflow: "hidden",
                border: "2px solid #e2e8f0",
                cursor: "pointer",
                background: "#ffffff",
              }}
            >
              {fotoPerfilUrl && (
                <img
                  src={fotoPerfilUrl}
                  alt="Fotografía del estudiante"
                  style={{ width: "100%", height: "100%", objectFit: "cover" }}
                  onError={() => setFotoPerfilUrl(null)}
                />
              )}
            </div>
          </div>
        </header>

        {/* Content Outlet */}
        <Outlet />
      </main>
    </div>
  );
}
