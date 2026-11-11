import { FormEvent, useRef, useState } from "react";
import { Eye, EyeOff, AlertCircle } from "lucide-react";
import { useNavigate } from "react-router-dom";

import { login } from "../api/client";
import { getDefaultRouteForUser } from "../auth/roles";
import { useAuth } from "../hooks/AuthProvider";
import logo from "../img/LOGO.png";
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
    } catch {
      setError("Usuario o contraseña incorrectos.");
      setHasError(true);
      triggerShake();
      setPassword("");
      setTimeout(() => passwordRef.current?.focus(), 50);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="login-page login-bg">
      <div className={`login-card${shaking ? " login-shake" : ""}`}>

        {/* Panel izquierdo */}
        <section className="login-left">
          <div className="login-left-bar" />
          <div className="login-left-glow-bottom" />
          <div className="login-left-glow-top" />

          <div style={{ position: "relative", zIndex: 1 }}>
            <div style={{ marginBottom: 32 }}>
              <div className="login-icon-wrap">
                <img src={logo} alt="TECBa" style={{ height: 56, width: "auto", objectFit: "contain" }} />
              </div>
            </div>
            <h1 className="login-headline">
              Sistema de
              <br />
              <span className="login-headline-accent">Gestión</span>
              <br />
              Educativa
            </h1>
            <p className="login-desc">
              Panel administrativo para gestión de estudiantes, carreras, asignaturas, matriculaciones y asistencias.
            </p>
          </div>

          <div style={{ position: "relative", zIndex: 1, marginTop: 32 }}>
            <div className="login-divider" />
            <div className="login-features">
              {[
                { label: "Estudiantes", desc: "Registro y seguimiento" },
                { label: "Asistencias", desc: "Control por sesión" },
                { label: "Matriculaciones", desc: "Gestión académica" },
                { label: "Reportes", desc: "Indicadores institucionales" },
              ].map((item) => (
                <div key={item.label} className="login-feature-item">
                  <div className="login-feature-dot" />
                  <span className="login-feature-name">{item.label}</span>
                  <span className="login-feature-sub">{item.desc}</span>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Panel derecho */}
        <section className="login-right">
          <div className="login-form-header">
            <p className="login-form-eyebrow">Acceso al sistema</p>
            <h2 className="login-form-title">Iniciar sesión</h2>
            <p className="login-form-sub">Ingresá tus credenciales para continuar.</p>
          </div>

          <form onSubmit={handleSubmit} className="login-form" noValidate>
            <div>
              <label htmlFor="username" className="login-label">Usuario</label>
              <input
                id="username"
                value={username}
                onChange={(e) => { setUsername(e.target.value); clearError(); }}
                placeholder="Nombre de usuario"
                autoComplete="username"
                required
                className={`login-input${username ? " filled" : ""}${hasError ? " login-input--error" : ""}`}
              />
            </div>

            <div>
              <label htmlFor="password" className="login-label">Contraseña</label>
              <div style={{ position: "relative" }}>
                <input
                  id="password"
                  ref={passwordRef}
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(e) => { setPassword(e.target.value); clearError(); }}
                  placeholder="••••••••"
                  autoComplete="current-password"
                  required
                  className={`login-input login-input-password${password ? " filled" : ""}${hasError ? " login-input--error" : ""}`}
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

            {error && (
              <div className="login-error" role="alert" aria-live="assertive">
                <AlertCircle size={15} strokeWidth={2.5} />
                {error}
              </div>
            )}

            <button type="submit" disabled={loading} className="login-submit">
              {loading ? (
                <>
                  <span className="login-spinner" />
                  Verificando...
                </>
              ) : (
                "Entrar al sistema →"
              )}
            </button>
          </form>

          <p className="login-footer">SGE TECBa © {new Date().getFullYear()}</p>
        </section>
      </div>
    </div>
  );
}
