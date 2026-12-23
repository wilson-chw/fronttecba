import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import {
  AlertCircle,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Mail,
  Save,
  ShieldCheck,
  UserRound,
} from "lucide-react";

import {
  actualizarMiPerfil,
  authStorage,
  cambiarMiPassword,
  fetchMiPerfil,
  type MiPerfilUsuario,
} from "../api/client";
import { getUserRoleCode, ROLE_DOCENTE } from "../auth/roles";
import { PageHeader } from "../components/PageHeader";
import { useAuth } from "../hooks/AuthProvider";

function errorDetail(err: unknown, fallback: string): string {
  const detail = (err as { response?: { data?: { detail?: unknown } } })?.response?.data?.detail;
  return typeof detail === "string" && detail.trim() ? detail : fallback;
}

export function MiPerfilUsuarioPage() {
  const { user, setSession } = useAuth();
  const [perfil, setPerfil] = useState<MiPerfilUsuario | null>(null);
  const [loading, setLoading] = useState(true);

  const [nombreUsuario, setNombreUsuario] = useState("");
  const [nombreCompleto, setNombreCompleto] = useState("");
  const [correo, setCorreo] = useState("");
  const [guardandoDatos, setGuardandoDatos] = useState(false);
  const [errorDatos, setErrorDatos] = useState("");
  const [okDatos, setOkDatos] = useState("");

  const [passwordActual, setPasswordActual] = useState("");
  const [passwordNueva, setPasswordNueva] = useState("");
  const [passwordConfirmar, setPasswordConfirmar] = useState("");
  const [verPassword, setVerPassword] = useState(false);
  const [guardandoPassword, setGuardandoPassword] = useState(false);
  const [errorPassword, setErrorPassword] = useState("");
  const [okPassword, setOkPassword] = useState("");

  useEffect(() => {
    let activo = true;
    setLoading(true);
    fetchMiPerfil()
      .then((data) => {
        if (!activo) return;
        setPerfil(data);
        setNombreUsuario(data.nombre_usuario);
        setNombreCompleto(data.nombre_completo);
        setCorreo(data.correo ?? "");
      })
      .catch((err) => {
        if (activo) setErrorDatos(errorDetail(err, "No se pudo cargar la información de tu perfil."));
      })
      .finally(() => {
        if (activo) setLoading(false);
      });
    return () => {
      activo = false;
    };
  }, []);

  const guardarDatos = async (e: FormEvent) => {
    e.preventDefault();
    setErrorDatos("");
    setOkDatos("");
    const login = nombreUsuario.trim();
    const nombre = nombreCompleto.trim();
    const mail = correo.trim();
    if (login.length < 3) {
      setErrorDatos("El nombre de usuario debe tener al menos 3 caracteres.");
      return;
    }
    if (!nombre) {
      setErrorDatos("El nombre completo no puede estar vacío.");
      return;
    }
    if (mail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(mail)) {
      setErrorDatos("Ingresá un correo electrónico válido.");
      return;
    }
    setGuardandoDatos(true);
    try {
      const actualizado = await actualizarMiPerfil({
        nombre_usuario: login,
        nombre_completo: nombre,
        correo: mail || null,
      });
      setPerfil(actualizado);
      setNombreUsuario(actualizado.nombre_usuario);
      setNombreCompleto(actualizado.nombre_completo);
      setCorreo(actualizado.correo ?? "");
      authStorage.updateUser({
        usuario_login: actualizado.nombre_usuario,
        nombre_completo: actualizado.nombre_completo,
      });
      if (user) {
        setSession({
          ...user,
          usuario_login: actualizado.nombre_usuario,
          nombre_completo: actualizado.nombre_completo,
        });
      }
      setOkDatos("Datos actualizados correctamente.");
    } catch (err) {
      setErrorDatos(errorDetail(err, "No se pudieron actualizar los datos."));
    } finally {
      setGuardandoDatos(false);
    }
  };

  const guardarPassword = async (e: FormEvent) => {
    e.preventDefault();
    setErrorPassword("");
    setOkPassword("");
    if (!passwordActual || !passwordNueva || !passwordConfirmar) {
      setErrorPassword("Completá todos los campos de contraseña.");
      return;
    }
    if (passwordNueva.length < 4) {
      setErrorPassword("La nueva contraseña debe tener al menos 4 caracteres.");
      return;
    }
    if (passwordNueva !== passwordConfirmar) {
      setErrorPassword("Las contraseñas nuevas no coinciden.");
      return;
    }
    if (passwordNueva === passwordActual) {
      setErrorPassword("La nueva contraseña debe ser diferente a la actual.");
      return;
    }
    setGuardandoPassword(true);
    try {
      await cambiarMiPassword({
        password_actual: passwordActual,
        password_nueva: passwordNueva,
      });
      setPasswordActual("");
      setPasswordNueva("");
      setPasswordConfirmar("");
      setOkPassword("Contraseña actualizada correctamente.");
    } catch (err) {
      setErrorPassword(errorDetail(err, "No se pudo cambiar la contraseña."));
    } finally {
      setGuardandoPassword(false);
    }
  };

  const esDocente = getUserRoleCode(user) === ROLE_DOCENTE || perfil?.rol_codigo === "DOCENTE";
  const descripcionPerfil = esDocente
    ? "Tu usuario de acceso es tu correo institucional. Desde aquí podés cambiar únicamente tu contraseña."
    : "Actualizá tus datos de acceso y tu contraseña.";

  if (loading) {
    return (
      <div className="mx-auto max-w-5xl space-y-6 p-4 sm:p-6">
        <PageHeader
          eyebrow="Cuenta de usuario"
          title={esDocente ? "Mi perfil" : "Mi perfil y credenciales"}
          description={descripcionPerfil}
        />
        <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-400">
          Cargando perfil...
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-5xl space-y-6 p-4 sm:p-6">
      <PageHeader
        eyebrow="Cuenta de usuario"
        title={esDocente ? "Mi perfil" : "Mi perfil y credenciales"}
        description={descripcionPerfil}
      />

      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex flex-wrap items-center gap-4">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-teal-50 text-teal-700">
            <UserRound className="h-7 w-7" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-lg font-black text-slate-900">
              {perfil?.nombre_completo || user?.nombre_completo || "Usuario"}
            </p>
            <p className="text-sm text-slate-500">
              {esDocente
                ? perfil?.correo || perfil?.nombre_usuario || user?.usuario_login || "docente"
                : `@${perfil?.nombre_usuario || user?.usuario_login || "usuario"}`}
            </p>
          </div>
          {perfil?.rol_nombre && (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-teal-200 bg-teal-50 px-3 py-1 text-xs font-bold text-teal-700">
              <ShieldCheck className="h-3.5 w-3.5" />
              {perfil.rol_nombre}
            </span>
          )}
        </div>
      </div>

      <div className={esDocente ? "grid grid-cols-1 gap-5" : "grid grid-cols-1 gap-5 lg:grid-cols-2"}>
        {/* Datos de la cuenta (los docentes solo pueden cambiar su contraseña) */}
        {!esDocente && (
        <form
          onSubmit={(e) => void guardarDatos(e)}
          className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
        >
          <div>
            <h3 className="text-sm font-black text-slate-900">Datos de la cuenta</h3>
            <p className="mt-0.5 text-xs text-slate-500">
              Modificá tu nombre de usuario, nombre visible o correo.
            </p>
          </div>

          <div>
            <label className="mb-1.5 block text-[11px] font-bold uppercase tracking-wider text-slate-500">
              Nombre de usuario
            </label>
            <input
              type="text"
              value={nombreUsuario}
              onChange={(e) => setNombreUsuario(e.target.value)}
              autoComplete="username"
              minLength={3}
              maxLength={50}
              required
              className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm font-medium text-slate-800 outline-none focus:border-teal-500 focus:ring-2 focus:ring-teal-500/10"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-[11px] font-bold uppercase tracking-wider text-slate-500">
              Nombre completo
            </label>
            <input
              type="text"
              value={nombreCompleto}
              onChange={(e) => setNombreCompleto(e.target.value)}
              maxLength={200}
              required
              className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm font-medium text-slate-800 outline-none focus:border-teal-500 focus:ring-2 focus:ring-teal-500/10"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-[11px] font-bold uppercase tracking-wider text-slate-500">
              Correo electrónico
            </label>
            <div className="relative">
              <Mail className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="email"
                value={correo}
                onChange={(e) => setCorreo(e.target.value)}
                autoComplete="email"
                maxLength={254}
                placeholder="correo@tecba.edu.bo"
                className="w-full rounded-xl border border-slate-200 py-2.5 pl-9 pr-3 text-sm font-medium text-slate-800 outline-none focus:border-teal-500 focus:ring-2 focus:ring-teal-500/10"
              />
            </div>
          </div>

          {errorDatos && (
            <div className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3 py-2.5 text-xs font-semibold text-red-700">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{errorDatos}</span>
            </div>
          )}
          {okDatos && (
            <div className="flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2.5 text-xs font-semibold text-emerald-700">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{okDatos}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={guardandoDatos}
            className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-teal-600 px-4 py-2.5 text-sm font-bold text-white hover:bg-teal-700 disabled:opacity-50"
          >
            <Save className="h-4 w-4" />
            {guardandoDatos ? "Guardando..." : "Guardar datos"}
          </button>
        </form>
        )}

        {/* Cambio de contraseña */}
        <form
          onSubmit={(e) => void guardarPassword(e)}
          className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
        >
          <div>
            <h3 className="flex items-center gap-2 text-sm font-black text-slate-900">
              <KeyRound className="h-4 w-4 text-teal-600" />
              Cambiar contraseña
            </h3>
            <p className="mt-0.5 text-xs text-slate-500">
              Ingresá tu contraseña actual y elegí una nueva.
            </p>
            {esDocente && (
              <p className="mt-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-[11px] font-semibold text-slate-600">
                Usuario: {perfil?.correo || perfil?.nombre_usuario || user?.usuario_login}
              </p>
            )}
          </div>

          <div>
            <label className="mb-1.5 block text-[11px] font-bold uppercase tracking-wider text-slate-500">
              Contraseña actual
            </label>
            <div className="relative">
              <input
                type={verPassword ? "text" : "password"}
                value={passwordActual}
                onChange={(e) => setPasswordActual(e.target.value)}
                autoComplete="current-password"
                className="w-full rounded-xl border border-slate-200 px-3 py-2.5 pr-10 text-sm font-medium text-slate-800 outline-none focus:border-teal-500 focus:ring-2 focus:ring-teal-500/10"
              />
              <button
                type="button"
                onClick={() => setVerPassword((v) => !v)}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
                title={verPassword ? "Ocultar contraseñas" : "Mostrar contraseñas"}
              >
                {verPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-[11px] font-bold uppercase tracking-wider text-slate-500">
              Nueva contraseña
            </label>
            <input
              type={verPassword ? "text" : "password"}
              value={passwordNueva}
              onChange={(e) => setPasswordNueva(e.target.value)}
              autoComplete="new-password"
              className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm font-medium text-slate-800 outline-none focus:border-teal-500 focus:ring-2 focus:ring-teal-500/10"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-[11px] font-bold uppercase tracking-wider text-slate-500">
              Confirmar nueva contraseña
            </label>
            <input
              type={verPassword ? "text" : "password"}
              value={passwordConfirmar}
              onChange={(e) => setPasswordConfirmar(e.target.value)}
              autoComplete="new-password"
              className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm font-medium text-slate-800 outline-none focus:border-teal-500 focus:ring-2 focus:ring-teal-500/10"
            />
          </div>

          {errorPassword && (
            <div className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3 py-2.5 text-xs font-semibold text-red-700">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{errorPassword}</span>
            </div>
          )}
          {okPassword && (
            <div className="flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2.5 text-xs font-semibold text-emerald-700">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{okPassword}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={guardandoPassword}
            className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-slate-800 px-4 py-2.5 text-sm font-bold text-white hover:bg-slate-900 disabled:opacity-50"
          >
            <KeyRound className="h-4 w-4" />
            {guardandoPassword ? "Actualizando..." : "Actualizar contraseña"}
          </button>
        </form>
      </div>
    </div>
  );
}
