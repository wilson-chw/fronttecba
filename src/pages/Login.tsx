import { FormEvent, useRef, useState } from "react";
import {
  Eye,
  EyeOff,
  AlertCircle,
  User,
  Lock,
  ArrowRight,
  ShieldCheck,
  GraduationCap,
  CalendarCheck,
  FileSpreadsheet,
  BarChart3,
} from "lucide-react";
import { useNavigate } from "react-router-dom";

import { login } from "../api/client";
import { getDefaultRouteForUser } from "../auth/roles";
import { useAuth } from "../hooks/AuthProvider";
import logo from "../img/Logo.png";
import "../assets/css/login.css";

export function LoginPage() {
  const navigate = useNavigate();
  const { setSession } = useAuth();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [hasError, setHasError] = useState(false);
  const [shaking, setShaking] = useState(false);
  const passwordRef = useRef<HTMLInputElement>(null);

  const clearError = () => {
    if (hasError) {
      setHasError(false);
      setError("");
    }
  };

  const triggerShake = () => {
    setShaking(true);
    setTimeout(() => setShaking(false), 450);
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setLoading(true);
    setError("");
    setHasError(false);
    try {
      const res = await login({ username, password });
      setSession(res.user);
      navigate(getDefaultRouteForUser(res.user), { replace: true });
    } catch (err: any) {
      const serverDetail = err?.response?.data?.detail;
      setError(serverDetail || "Usuario o contraseña incorrectos.");
      setHasError(true);
      triggerShake();
      setPassword("");
      setTimeout(() => passwordRef.current?.focus(), 50);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="login-page">
      {/* Elementos decorativos y ambientales animados */}
      <div className="login-bg-grid" />
      <div className="login-ambient-orb login-ambient-orb-1" />
      <div className="login-ambient-orb login-ambient-orb-2" />
      <div className="login-ambient-orb login-ambient-orb-3" />

      <div className={`login-card${shaking ? " login-shake" : ""}`}>
        {/* Panel izquierdo (Marca y características) */}
        <section className="login-left">
          <div className="login-left-bar" />
          <div className="login-left-glow-bottom" />
          <div className="login-left-glow-top" />

          <div style={{ position: "relative", zIndex: 1 }}>
            <div className="login-icon-wrap">
              <img src={logo} alt="TECBA" className="login-logo-img" />
            </div>

            <h1 className="login-headline">
              Sistema <span className="login-headline-accent">TECBA</span>
            </h1>
            <p className="login-desc">
              Plataforma institucional para la gestión académica, seguimiento estudiantil y control administrativo del sistemas.
            </p>
          </div>

          <div className="login-features-wrap">
            <div className="login-divider" />
            <div className="login-features">
              {[
                { label: "Estudiantes", desc: "Registro y seguimiento", icon: GraduationCap },
                { label: "Asistencias", desc: "Control por sesión", icon: CalendarCheck },
                { label: "Matriculaciones", desc: "Gestión académica", icon: FileSpreadsheet },
                { label: "Reportes", desc: "Indicadores institucionales", icon: BarChart3 },
              ].map((item) => {
                const IconComponent = item.icon;
                return (
                  <div key={item.label} className="login-feature-item">
                    <div className="login-feature-icon">
                      <IconComponent size={15} />
                    </div>
                    <span className="login-feature-name">{item.label}</span>
                    <span className="login-feature-sub">{item.desc}</span>
                  </div>
                );
              })}
            </div>

            <div className="login-trust-badge">
              <span className="login-trust-dot" />
              <ShieldCheck size={14} />
              <span>Acceso Seguro Institucional</span>
            </div>
          </div>
        </section>

        {/* Panel derecho (Formulario de autenticación) */}
        <section className="login-right">
          <div className="login-form-header">
            <div className="login-form-badge">
              <span className="login-badge-dot" />
              <span>Acceso al sistema</span>
            </div>
            <h2 className="login-form-title">Iniciar sesión</h2>
            <p className="login-form-sub">Ingresá tus credenciales para continuar.</p>
          </div>

          <form onSubmit={handleSubmit} className="login-form" noValidate>
            <div className="login-field-group">
              <label htmlFor="username" className="login-label">Correo institucional (docentes) o usuario</label>
              <div className="login-input-wrapper">
                <User size={17} className="login-field-icon" />
                <input
                  id="username"
                  value={username}
                  onChange={(e) => {
                    setUsername(e.target.value);
                    clearError();
                  }}
                  placeholder="Correo institucional del docente o usuario"
                  autoComplete="username"
                  required
                  className={`login-input login-input-with-icon${username ? " filled" : ""}${
                    hasError ? " login-input--error" : ""
                  }`}
                />
              </div>
            </div>

            <div className="login-field-group">
              <label htmlFor="password" className="login-label">Contraseña</label>
              <div className="login-input-wrapper">
                <Lock size={17} className="login-field-icon" />
                <input
                  id="password"
                  ref={passwordRef}
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    clearError();
                  }}
                  placeholder="Contraseña"
                  autoComplete="current-password"
                  required
                  className={`login-input login-input-with-icon login-input-password${
                    password ? " filled" : ""
                  }${hasError ? " login-input--error" : ""}`}
                />
                <button
                  type="button"
                  tabIndex={-1}
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? "Ocultar contraseña" : "Mostrar contraseña"}
                  className={`login-eye-btn${hasError ? " login-eye-btn--error" : ""}`}
                >
                  {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
                </button>
              </div>
            </div>

            <p style={{ margin: "-8px 0 0", color: "#94a3b8", fontSize: 11, lineHeight: 1.5 }}>
              Docentes: ingresen con su correo institucional. La contraseña inicial es ese mismo correo y pueden cambiarla en Mi perfil.
            </p>

            {error && (
              <div className="login-error" role="alert" aria-live="assertive">
                <AlertCircle size={16} strokeWidth={2.2} />
                <span>{error}</span>
              </div>
            )}

            <button type="submit" disabled={loading} className="login-submit">
              <span className="login-submit-shimmer" />
              {loading ? (
                <>
                  <span className="login-spinner" />
                  <span>Verificando...</span>
                </>
              ) : (
                <>
                  <span>Entrar al sistema</span>
                  <ArrowRight size={17} className="login-btn-arrow" />
                </>
              )}
            </button>
          </form>

          <p className="login-footer">SGE TECBa © {new Date().getFullYear()}</p>
        </section>
      </div>
    </div>
  );
}
