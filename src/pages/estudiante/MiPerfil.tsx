import { useEffect, useRef, useState, type ChangeEvent } from "react";
import { api, resolveUploadUrl } from "../../api/client";
import {
  AlertCircle,
  Award,
  BookOpen,
  Building2,
  Calendar,
  Camera,
  Check,
  CheckCircle2,
  Clock,
  CreditCard,
  FileText,
  GraduationCap,
  Heart,
  HelpCircle,
  IdCard,
  Info,
  Loader2,
  Mail,
  MapPin,
  Pencil,
  Phone,
  Sparkles,
  User,
  Users,
  X,
} from "lucide-react";

import {
  fetchMiPerfilDetallado,
  updateMiPerfil,
  uploadFotoPerfilEstudiante,
  type EstudiantePerfilDetalle,
} from "../../api/client";

export function MiPerfilPage() {
  const [perfil, setPerfil] = useState<EstudiantePerfilDetalle | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState("");
  const [successMsg, setSuccessMsg] = useState("");

  // Modo edición de datos personales
  const [isEditing, setIsEditing] = useState(false);
  const [phoneInput, setPhoneInput] = useState("");
  const [correoInput, setCorreoInput] = useState("");
  const [direccionInput, setDireccionInput] = useState("");
  const [savingChanges, setSavingChanges] = useState(false);

  // Carga de fotografía
  const [uploadingFoto, setUploadingFoto] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const cargarPerfil = async () => {
    try {
      setLoading(true);
      const data = await fetchMiPerfilDetallado();
      setPerfil(data);
      setPhoneInput(data.phone || "");
      setCorreoInput(data.correo || data.correo_institucional || "");
      setDireccionInput(data.direccion || "");
    } catch (err: any) {
      console.error("Error al cargar perfil:", err);
      setErrorMsg("No se pudo cargar la información del perfil.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    cargarPerfil();
  }, []);

  const handleStartEdit = () => {
    if (!perfil) return;
    setPhoneInput(perfil.phone || "");
    setCorreoInput(perfil.correo || perfil.correo_institucional || "");
    setDireccionInput(perfil.direccion || "");
    setIsEditing(true);
    setErrorMsg("");
    setSuccessMsg("");
  };

  const handleCancelEdit = () => {
    if (!perfil) return;
    setPhoneInput(perfil.phone || "");
    setCorreoInput(perfil.correo || perfil.correo_institucional || "");
    setDireccionInput(perfil.direccion || "");
    setIsEditing(false);
    setErrorMsg("");
  };

  const handleSaveEdit = async () => {
    if (!perfil) return;

    // Validaciones básicas
    if (correoInput && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(correoInput)) {
      setErrorMsg("El formato del correo electrónico no es válido.");
      return;
    }

    try {
      setSavingChanges(true);
      setErrorMsg("");
      await updateMiPerfil({
        phone: phoneInput.trim(),
        correo: correoInput.trim(),
        direccion: direccionInput.trim(),
      });
      setSuccessMsg("Información personal actualizada correctamente.");
      setIsEditing(false);
      // Recargar datos
      await cargarPerfil();
      setTimeout(() => setSuccessMsg(""), 4000);
    } catch (err: any) {
      const msg = err?.response?.data?.detail || "Error al actualizar la información.";
      setErrorMsg(msg);
    } finally {
      setSavingChanges(false);
    }
  };

  const handleFotoClick = () => {
    if (fileInputRef.current) {
      fileInputRef.current.click();
    }
  };

  const handleFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // Validación formato
    const validTypes = ["image/jpeg", "image/jpg", "image/png", "image/webp"];
    if (!validTypes.includes(file.type)) {
      setErrorMsg("Formato de imagen no permitido. Solo se aceptan archivos JPG, PNG o WEBP.");
      return;
    }

    // Validación tamaño (5MB)
    if (file.size > 5 * 1024 * 1024) {
      setErrorMsg("La imagen excede el límite permitido de 5MB.");
      return;
    }

    try {
      setUploadingFoto(true);
      setErrorMsg("");
      const res = await uploadFotoPerfilEstudiante(file);
      setSuccessMsg("Fotografía de perfil actualizada exitosamente.");
      await cargarPerfil();
      window.dispatchEvent(new Event("estudiante-foto-actualizada"));
      setTimeout(() => setSuccessMsg(""), 4000);
    } catch (err: any) {
      const msg = err?.response?.data?.detail || "No se pudo subir la fotografía.";
      setErrorMsg(msg);
    } finally {
      setUploadingFoto(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    }
  };

  if (loading) {
    return (
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          minHeight: "75vh",
          gap: 12,
          color: "#64748b",
        }}
      >
        <Loader2 className="animate-spin" size={28} />
        <span style={{ fontSize: 15, fontWeight: 600 }}>Cargando información del estudiante desde la base de datos...</span>
      </div>
    );
  }

  if (!perfil) {
    return (
      <div style={{ padding: "60px 28px", maxWidth: 600, margin: "0 auto", textAlign: "center" }}>
        <div style={{ background: "#ffffff", border: "1px solid #e2e8f0", borderRadius: 18, padding: 36, boxShadow: "0 4px 12px rgba(0,0,0,0.04)" }}>
          <AlertCircle size={44} color="#dc2626" style={{ margin: "0 auto 16px" }} />
          <h3 style={{ fontSize: 18, fontWeight: 800, color: "#0f172a", margin: "0 0 8px" }}>
            No se pudo cargar el perfil
          </h3>
          <p style={{ fontSize: 13.5, color: "#64748b", margin: "0 0 20px" }}>
            {errorMsg || "No fue posible recuperar los datos del estudiante de la base de datos."}
          </p>
          <button
            onClick={cargarPerfil}
            style={{
              background: "#ea580c",
              color: "#ffffff",
              border: "none",
              borderRadius: 10,
              padding: "10px 24px",
              fontWeight: 700,
              fontSize: 13.5,
              cursor: "pointer",
            }}
          >
            Reintentar carga
          </button>
        </div>
      </div>
    );
  }

  const p = perfil;

  return (
    <div style={{ padding: "20px 28px 40px", maxWidth: 1420, margin: "0 auto" }}>
      {/* Alertas y Mensajes */}
      {errorMsg && (
        <div
          style={{
            background: "#fef2f2",
            border: "1px solid #fecaca",
            color: "#b91c1c",
            borderRadius: 12,
            padding: "12px 18px",
            marginBottom: 16,
            fontSize: 13,
            fontWeight: 600,
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <AlertCircle size={18} />
            <span>{errorMsg}</span>
          </div>
          <button
            onClick={() => setErrorMsg("")}
            style={{ background: "none", border: "none", cursor: "pointer", color: "#b91c1c" }}
          >
            <X size={16} />
          </button>
        </div>
      )}

      {successMsg && (
        <div
          style={{
            background: "#f0fdf4",
            border: "1px solid #bbf7d0",
            color: "#15803d",
            borderRadius: 12,
            padding: "12px 18px",
            marginBottom: 16,
            fontSize: 13,
            fontWeight: 600,
            display: "flex",
            alignItems: "center",
            gap: 8,
          }}
        >
          <CheckCircle2 size={18} />
          <span>{successMsg}</span>
        </div>
      )}

      {/* Input oculto para carga de fotografía */}
      <input
        type="file"
        ref={fileInputRef}
        onChange={handleFileChange}
        accept="image/jpeg,image/png,image/webp"
        style={{ display: "none" }}
      />

      {/* Título de la Sección y Estado */}
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          flexWrap: "wrap",
          gap: 14,
          marginBottom: 18,
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
          <div
            style={{
              width: 44,
              height: 44,
              borderRadius: "50%",
              background: "#0b1528",
              color: "#ffffff",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <User size={22} strokeWidth={2.2} />
          </div>
          <div>
            <h1
              style={{
                margin: "0 0 2px 0",
                fontSize: 22,
                fontWeight: 800,
                color: "#0f172a",
                letterSpacing: "-0.01em",
              }}
            >
              Mi perfil
            </h1>
            <p style={{ margin: 0, fontSize: 13, color: "#64748b" }}>
              Consulta tu información personal y académica
            </p>
          </div>
        </div>

        {/* Badge: Estudiante Activo */}
        <div
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: 7,
            background: "#22c55e",
            color: "#ffffff",
            padding: "6px 16px",
            borderRadius: 20,
            fontSize: 12.5,
            fontWeight: 700,
            boxShadow: "0 2px 6px rgba(34, 197, 94, 0.25)",
          }}
        >
          <CheckCircle2 size={15} strokeWidth={2.4} />
          <span>Estudiante Activo</span>
        </div>
      </div>

      {/* BLOQUE 1: Información General del Estudiante */}
      <div
        style={{
          background: "#ffffff",
          borderRadius: 16,
          padding: "20px 26px",
          border: "1px solid #e2e8f0",
          boxShadow: "0 2px 8px -2px rgba(15, 23, 42, 0.04)",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          flexWrap: "wrap",
          gap: 20,
          marginBottom: 20,
        }}
      >
        {/* Izquierda: Fotografía, Nombre, Código y Carrera */}
        <div style={{ display: "flex", alignItems: "center", gap: 20 }}>
          {/* Avatar con botón de cámara */}
          <div style={{ position: "relative" }}>
            <div
              style={{
                width: 90,
                height: 90,
                borderRadius: "50%",
                padding: 3,
                border: "3px solid #ea580c",
                background: "#ffffff",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                overflow: "hidden",
                position: "relative",
              }}
            >
              {p.foto_url && (
                <img
                  src={p.foto_url}
                  alt={p.nombre_completo}
                  style={{ width: "100%", height: "100%", borderRadius: "50%", objectFit: "cover" }}
                  onError={(e) => {
                    e.currentTarget.style.display = "none";
                  }}
                />
              )}
              {uploadingFoto && (
                <div
                  style={{
                    position: "absolute",
                    inset: 0,
                    background: "rgba(0,0,0,0.5)",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    borderRadius: "50%",
                  }}
                >
                  <Loader2 className="animate-spin" size={24} color="#ffffff" />
                </div>
              )}
            </div>

            {/* Botón flotante para cambiar foto */}
            <button
              type="button"
              onClick={handleFotoClick}
              disabled={uploadingFoto}
              title="Actualizar fotografía de perfil"
              style={{
                position: "absolute",
                bottom: 2,
                right: 2,
                width: 28,
                height: 28,
                borderRadius: "50%",
                background: "#0b1528",
                border: "2px solid #ffffff",
                color: "#ffffff",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                cursor: "pointer",
                boxShadow: "0 2px 5px rgba(0,0,0,0.25)",
                transition: "all 0.15s ease",
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.background = "#ea580c";
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.background = "#0b1528";
              }}
            >
              <Camera size={14} strokeWidth={2.2} />
            </button>
          </div>

          <div>
            <h2
              style={{
                margin: "0 0 3px 0",
                fontSize: 22,
                fontWeight: 800,
                color: "#0f172a",
                letterSpacing: "-0.01em",
              }}
            >
              {p.nombre_completo}
            </h2>
            <div
              style={{
                fontSize: 14.5,
                fontWeight: 800,
                color: "#2563eb",
                letterSpacing: "0.02em",
                marginBottom: 6,
              }}
            >
              {p.codigo_estudiante}
            </div>
            <div style={{ display: "inline-flex", alignItems: "center", gap: 7, color: "#0f172a", fontSize: 13.5, fontWeight: 700 }}>
              <div style={{ color: "#ea580c" }}>
                <GraduationCap size={18} strokeWidth={2.4} />
              </div>
              <span>{p.carrera_nombre}</span>
            </div>
          </div>
        </div>

        {/* Derecha: Columnas de Facultad, Gestión y Periodo */}
        <div style={{ display: "flex", alignItems: "center", gap: 36, flexWrap: "wrap" }}>
          {/* Facultad */}
          <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
            <div
              style={{
                width: 40,
                height: 40,
                borderRadius: 10,
                background: "#eff6ff",
                color: "#1e3a8a",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <Building2 size={22} strokeWidth={2.2} />
            </div>
            <div>
              <span style={{ fontSize: 12, color: "#64748b", fontWeight: 500, display: "block" }}>
                Facultad
              </span>
              <strong style={{ fontSize: 14, color: "#0f172a", fontWeight: 800 }}>
                {p.facultad_nombre || "Ingeniería"}
              </strong>
            </div>
          </div>

          {/* Gestión */}
          <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
            <div
              style={{
                width: 40,
                height: 40,
                borderRadius: 10,
                background: "#fff7ed",
                color: "#ea580c",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <Calendar size={22} strokeWidth={2.2} />
            </div>
            <div>
              <span style={{ fontSize: 12, color: "#64748b", fontWeight: 500, display: "block" }}>
                Gestión
              </span>
              <strong style={{ fontSize: 14, color: "#0f172a", fontWeight: 800 }}>
                {p.gestion}
              </strong>
            </div>
          </div>

          {/* Periodo */}
          <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
            <div
              style={{
                width: 40,
                height: 40,
                borderRadius: 10,
                background: "#eff6ff",
                color: "#1e3a8a",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <BookOpen size={22} strokeWidth={2.2} />
            </div>
            <div>
              <span style={{ fontSize: 12, color: "#64748b", fontWeight: 500, display: "block" }}>
                Periodo
              </span>
              <strong style={{ fontSize: 14, color: "#0f172a", fontWeight: 800 }}>
                {p.periodo_nombre}
              </strong>
            </div>
          </div>
        </div>
      </div>

      {/* BLOQUE 2 & 3: Datos Personales e Información Académica */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(460px, 1fr))",
          gap: 20,
          marginBottom: 20,
        }}
      >
        {/* BLOQUE 2: Datos Personales */}
        <div
          style={{
            background: "#ffffff",
            borderRadius: 16,
            border: "1px solid #e2e8f0",
            boxShadow: "0 2px 8px -2px rgba(15, 23, 42, 0.04)",
            overflow: "hidden",
            display: "flex",
            flexDirection: "column",
          }}
        >
          {/* Encabezado Azul Marino */}
          <div
            style={{
              background: "#0b1d3a",
              padding: "14px 20px",
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              color: "#ffffff",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: 9 }}>
              <div style={{ color: "#ea580c" }}>
                <User size={19} strokeWidth={2.5} />
              </div>
              <h3 style={{ margin: 0, fontSize: 15, fontWeight: 700 }}>Datos Personales</h3>
            </div>

            {/* Botones de Edición */}
            <div>
              {isEditing ? (
                <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                  <button
                    type="button"
                    onClick={handleSaveEdit}
                    disabled={savingChanges}
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: 5,
                      background: "#ea580c",
                      border: "none",
                      color: "#ffffff",
                      padding: "5px 12px",
                      borderRadius: 8,
                      fontSize: 12,
                      fontWeight: 700,
                      cursor: "pointer",
                    }}
                  >
                    {savingChanges ? <Loader2 size={13} className="animate-spin" /> : <Check size={13} strokeWidth={2.5} />}
                    <span>Guardar</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleCancelEdit}
                    disabled={savingChanges}
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: 4,
                      background: "rgba(255,255,255,0.15)",
                      border: "none",
                      color: "#ffffff",
                      padding: "5px 10px",
                      borderRadius: 8,
                      fontSize: 12,
                      fontWeight: 600,
                      cursor: "pointer",
                    }}
                  >
                    <X size={13} />
                    <span>Cancelar</span>
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={handleStartEdit}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 6,
                    background: "rgba(234, 88, 12, 0.15)",
                    border: "1px solid rgba(234, 88, 12, 0.4)",
                    color: "#f97316",
                    padding: "5px 12px",
                    borderRadius: 8,
                    fontSize: 12,
                    fontWeight: 700,
                    cursor: "pointer",
                    transition: "all 0.15s ease",
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.background = "#ea580c";
                    e.currentTarget.style.color = "#ffffff";
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.background = "rgba(234, 88, 12, 0.15)";
                    e.currentTarget.style.color = "#f97316";
                  }}
                >
                  <Pencil size={13} />
                  <span>Editar información</span>
                </button>
              )}
            </div>
          </div>

          {/* Lista de Filas */}
          <div style={{ padding: "6px 20px 14px", flex: 1 }}>
            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
              <tbody>
                {/* CI */}
                <tr style={{ borderBottom: "1px solid #f1f5f9" }}>
                  <td style={{ padding: "11px 0", color: "#64748b", width: "42%" }}>
                    <span style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
                      <IdCard size={15} color="#2563eb" />
                      <span>Cédula de Identidad:</span>
                    </span>
                  </td>
                  <td style={{ padding: "11px 0", fontWeight: 700, color: "#0f172a" }}>
                    {p.ci_completo}
                  </td>
                </tr>

                {/* Nombres */}
                <tr style={{ borderBottom: "1px solid #f1f5f9" }}>
                  <td style={{ padding: "11px 0", color: "#64748b" }}>
                    <span style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
                      <User size={15} color="#2563eb" />
                      <span>Nombres:</span>
                    </span>
                  </td>
                  <td style={{ padding: "11px 0", fontWeight: 700, color: "#0f172a" }}>
                    {p.nombres}
                  </td>
                </tr>

                {/* Apellido Paterno */}
                <tr style={{ borderBottom: "1px solid #f1f5f9" }}>
                  <td style={{ padding: "11px 0", color: "#64748b" }}>
                    <span style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
                      <User size={15} color="#2563eb" />
                      <span>Apellido Paterno:</span>
                    </span>
                  </td>
                  <td style={{ padding: "11px 0", fontWeight: 700, color: "#0f172a" }}>
                    {p.apellido_paterno || "No registrado"}
                  </td>
                </tr>

                {/* Apellido Materno */}
                <tr style={{ borderBottom: "1px solid #f1f5f9" }}>
                  <td style={{ padding: "11px 0", color: "#64748b" }}>
                    <span style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
                      <User size={15} color="#2563eb" />
                      <span>Apellido Materno:</span>
                    </span>
                  </td>
                  <td style={{ padding: "11px 0", fontWeight: 700, color: "#0f172a" }}>
                    {p.apellido_materno || "No registrado"}
                  </td>
                </tr>

                {/* Fecha de Nacimiento */}
                <tr style={{ borderBottom: "1px solid #f1f5f9" }}>
                  <td style={{ padding: "11px 0", color: "#64748b" }}>
                    <span style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
                      <Calendar size={15} color="#2563eb" />
                      <span>Fecha de Nacimiento:</span>
                    </span>
                  </td>
                  <td style={{ padding: "11px 0", fontWeight: 700, color: "#0f172a" }}>
                    {p.fecha_nacimiento_fmt}
                  </td>
                </tr>

                {/* Género */}
                <tr style={{ borderBottom: "1px solid #f1f5f9" }}>
                  <td style={{ padding: "11px 0", color: "#64748b" }}>
                    <span style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
                      <Heart size={15} color="#2563eb" />
                      <span>Género:</span>
                    </span>
                  </td>
                  <td style={{ padding: "11px 0", fontWeight: 700, color: "#0f172a" }}>
                    {p.genero}
                  </td>
                </tr>

                {/* Teléfono (Editable) */}
                <tr style={{ borderBottom: "1px solid #f1f5f9" }}>
                  <td style={{ padding: "11px 0", color: "#64748b" }}>
                    <span style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
                      <Phone size={15} color="#2563eb" />
                      <span>Teléfono:</span>
                    </span>
                  </td>
                  <td style={{ padding: "11px 0", fontWeight: 700, color: "#0f172a" }}>
                    {isEditing ? (
                      <input
                        type="text"
                        value={phoneInput}
                        onChange={(e) => setPhoneInput(e.target.value)}
                        placeholder="Ej: 70000000"
                        style={{
                          width: "100%",
                          maxWidth: 240,
                          padding: "5px 10px",
                          borderRadius: 6,
                          border: "1px solid #cbd5e1",
                          fontSize: 13,
                          fontWeight: 600,
                        }}
                      />
                    ) : (
                      p.phone || "No registrado"
                    )}
                  </td>
                </tr>

                {/* Correo Electrónico (Editable) */}
                <tr style={{ borderBottom: "1px solid #f1f5f9" }}>
                  <td style={{ padding: "11px 0", color: "#64748b" }}>
                    <span style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
                      <Mail size={15} color="#2563eb" />
                      <span>Correo Electrónico:</span>
                    </span>
                  </td>
                  <td style={{ padding: "11px 0", fontWeight: 700, color: "#0f172a", wordBreak: "break-all" }}>
                    {isEditing ? (
                      <input
                        type="email"
                        value={correoInput}
                        onChange={(e) => setCorreoInput(e.target.value)}
                        placeholder="correo@ejemplo.com"
                        style={{
                          width: "100%",
                          maxWidth: 240,
                          padding: "5px 10px",
                          borderRadius: 6,
                          border: "1px solid #cbd5e1",
                          fontSize: 13,
                          fontWeight: 600,
                        }}
                      />
                    ) : (
                      p.correo || p.correo_institucional || "No registrado"
                    )}
                  </td>
                </tr>

                {/* Dirección (Editable) */}
                <tr>
                  <td style={{ padding: "11px 0", color: "#64748b" }}>
                    <span style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
                      <MapPin size={15} color="#2563eb" />
                      <span>Dirección:</span>
                    </span>
                  </td>
                  <td style={{ padding: "11px 0", fontWeight: 700, color: "#0f172a" }}>
                    {isEditing ? (
                      <input
                        type="text"
                        value={direccionInput}
                        onChange={(e) => setDireccionInput(e.target.value)}
                        placeholder="Calle, zona o ciudad"
                        style={{
                          width: "100%",
                          maxWidth: 240,
                          padding: "5px 10px",
                          borderRadius: 6,
                          border: "1px solid #cbd5e1",
                          fontSize: 13,
                          fontWeight: 600,
                        }}
                      />
                    ) : (
                      p.direccion || "No registrada"
                    )}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>

        {/* BLOQUE 3: Información Académica */}
        <div
          style={{
            background: "#ffffff",
            borderRadius: 16,
            border: "1px solid #e2e8f0",
            boxShadow: "0 2px 8px -2px rgba(15, 23, 42, 0.04)",
            overflow: "hidden",
            display: "flex",
            flexDirection: "column",
          }}
        >
          {/* Encabezado Azul Marino */}
          <div
            style={{
              background: "#0b1d3a",
              padding: "14px 20px",
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              color: "#ffffff",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: 9 }}>
              <div style={{ color: "#ea580c" }}>
                <GraduationCap size={20} strokeWidth={2.4} />
              </div>
              <h3 style={{ margin: 0, fontSize: 15, fontWeight: 700 }}>Información Académica</h3>
            </div>
          </div>

          {/* Lista de Filas */}
          <div style={{ padding: "6px 20px 14px", flex: 1 }}>
            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
              <tbody>
                {/* Código de Estudiante */}
                <tr style={{ borderBottom: "1px solid #f1f5f9" }}>
                  <td style={{ padding: "11px 0", color: "#64748b", width: "45%" }}>
                    <span style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
                      <IdCard size={15} color="#2563eb" />
                      <span>Código de Estudiante:</span>
                    </span>
                  </td>
                  <td style={{ padding: "11px 0", fontWeight: 700, color: "#0f172a" }}>
                    {p.codigo_estudiante}
                  </td>
                </tr>

                {/* Carrera */}
                <tr style={{ borderBottom: "1px solid #f1f5f9" }}>
                  <td style={{ padding: "11px 0", color: "#64748b" }}>
                    <span style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
                      <GraduationCap size={15} color="#2563eb" />
                      <span>Carrera:</span>
                    </span>
                  </td>
                  <td style={{ padding: "11px 0", fontWeight: 700, color: "#0f172a" }}>
                    {p.carrera_nombre}
                  </td>
                </tr>

                {/* Facultad */}
                <tr style={{ borderBottom: "1px solid #f1f5f9" }}>
                  <td style={{ padding: "11px 0", color: "#64748b" }}>
                    <span style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
                      <Building2 size={15} color="#2563eb" />
                      <span>Facultad:</span>
                    </span>
                  </td>
                  <td style={{ padding: "11px 0", fontWeight: 700, color: "#0f172a" }}>
                    {p.facultad_nombre || "Ingeniería"}
                  </td>
                </tr>

                {/* Modalidad de Estudio */}
                <tr style={{ borderBottom: "1px solid #f1f5f9" }}>
                  <td style={{ padding: "11px 0", color: "#64748b" }}>
                    <span style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
                      <BookOpen size={15} color="#2563eb" />
                      <span>Modalidad de Estudio:</span>
                    </span>
                  </td>
                  <td style={{ padding: "11px 0", fontWeight: 700, color: "#0f172a" }}>
                    {p.modalidad_academica_nombre || "Regular"}
                  </td>
                </tr>

                {/* Turno */}
                <tr style={{ borderBottom: "1px solid #f1f5f9" }}>
                  <td style={{ padding: "11px 0", color: "#64748b" }}>
                    <span style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
                      <Clock size={15} color="#2563eb" />
                      <span>Turno:</span>
                    </span>
                  </td>
                  <td style={{ padding: "11px 0", fontWeight: 700, color: "#0f172a" }}>
                    {p.turno_nombre || "Mañana"}
                  </td>
                </tr>

                {/* Grupo */}
                <tr style={{ borderBottom: "1px solid #f1f5f9" }}>
                  <td style={{ padding: "11px 0", color: "#64748b" }}>
                    <span style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
                      <Users size={15} color="#2563eb" />
                      <span>Grupo:</span>
                    </span>
                  </td>
                  <td style={{ padding: "11px 0", fontWeight: 700, color: "#0f172a" }}>
                    {p.grupo_nombre?.replace(/Grupo\s+/i, "") || "A"}
                  </td>
                </tr>

                {/* Estado Académico */}
                <tr style={{ borderBottom: "1px solid #f1f5f9" }}>
                  <td style={{ padding: "11px 0", color: "#64748b" }}>
                    <span style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
                      <Award size={15} color="#2563eb" />
                      <span>Estado Académico:</span>
                    </span>
                  </td>
                  <td style={{ padding: "11px 0" }}>
                    <span
                      style={{
                        background: "#dcfce7",
                        color: "#15803d",
                        padding: "3px 12px",
                        borderRadius: 12,
                        fontSize: 12,
                        fontWeight: 700,
                      }}
                    >
                      {p.estado_estudiante_nombre?.toLowerCase().includes("inscript") ? "Regular" : p.estado_estudiante_nombre || "Regular"}
                    </span>
                  </td>
                </tr>

                {/* Fecha de Matrícula */}
                <tr>
                  <td style={{ padding: "11px 0", color: "#64748b" }}>
                    <span style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
                      <Calendar size={15} color="#2563eb" />
                      <span>Fecha de Matrícula:</span>
                    </span>
                  </td>
                  <td style={{ padding: "11px 0", fontWeight: 700, color: "#0f172a" }}>
                    {p.fecha_matricula_fmt}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* BLOQUE 4: Documentos Personales (Título de Bachiller y Fotocopia de CI) */}
      <div
        style={{
          background: "#ffffff",
          borderRadius: 16,
          border: "1px solid #e2e8f0",
          boxShadow: "0 2px 8px -2px rgba(15, 23, 42, 0.04)",
          overflow: "hidden",
        }}
      >
        <div
          style={{
            background: "#0b1d3a",
            padding: "14px 20px",
            display: "flex",
            alignItems: "center",
            gap: 9,
            color: "#ffffff",
          }}
        >
          <div
            style={{
              width: 22,
              height: 22,
              borderRadius: "50%",
              background: "#ea580c",
              color: "#ffffff",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontSize: 13,
              fontWeight: 800,
            }}
          >
            D
          </div>
          <h3 style={{ margin: 0, fontSize: 15, fontWeight: 700 }}>Documentos Personales (PDF / Foto)</h3>
        </div>

        <div style={{ padding: 20, display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))", gap: 16 }}>
          {[
            { key: "bachiller", label: "Título de Bachiller", url: (perfil as any)?.titulo_bachiller_url || (perfil as any)?.datos_personales?.titulo_bachiller_url },
            { key: "ci", label: "Fotocopia de CI", url: (perfil as any)?.fotocopia_ci_url || (perfil as any)?.datos_personales?.fotocopia_ci_url },
          ].map((docItem) => {
            const cargado = Boolean(docItem.url);
            return (
              <div
                key={docItem.key}
                style={{
                  border: "1px solid #e2e8f0",
                  borderRadius: 12,
                  padding: 14,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: 12,
                  background: "#f8fafc",
                }}
              >
                <div>
                  <div style={{ fontSize: 13, fontWeight: 700, color: "#0f172a" }}>{docItem.label}</div>
                  <span
                    style={{
                      display: "inline-block",
                      marginTop: 4,
                      fontSize: 11,
                      fontWeight: 700,
                      padding: "2px 8px",
                      borderRadius: 999,
                      background: cargado ? "#dcfce7" : "#fef3c7",
                      color: cargado ? "#166534" : "#92400e",
                    }}
                  >
                    {cargado ? "Cargado" : "No cargado"}
                  </span>
                </div>
                <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                  {cargado && (
                    <a
                      href={resolveUploadUrl(docItem.url) ?? "#"}
                      target="_blank"
                      rel="noreferrer"
                      title="Ver documento"
                      style={{
                        padding: "6px 10px",
                        borderRadius: 8,
                        border: "1px solid #cbd5e1",
                        background: "#fff",
                        color: "#0f172a",
                        fontSize: 12,
                        fontWeight: 700,
                        textDecoration: "none",
                      }}
                    >
                      👁 Ver
                    </a>
                  )}
                  <label
                    style={{
                      padding: "6px 12px",
                      borderRadius: 8,
                      background: "#0d9488",
                      color: "#fff",
                      fontSize: 12,
                      fontWeight: 700,
                      cursor: "pointer",
                    }}
                  >
                    {cargado ? "Actualizar" : "Cargar"}
                    <input
                      type="file"
                      accept="image/*,.pdf"
                      style={{ display: "none" }}
                      onChange={async (e) => {
                        const file = e.target.files?.[0];
                        if (!file) return;
                        const fd = new FormData();
                        fd.append("file", file);
                        try {
                          await api.post(`/estudiantes/mi-perfil/documento?tipo=${docItem.key}`, fd, {
                            headers: { "Content-Type": "multipart/form-data" },
                          });
                          window.location.reload();
                        } catch {
                          alert("No se pudo subir el documento.");
                        }
                      }}
                    />
                  </label>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {false && (
      <div>
        <div>
          <h3>Información Adicional</h3>
        </div>

        {/* 3 Columnas Horizontales */}
        <div
          style={{
            padding: "20px 24px",
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))",
            gap: 24,
            alignItems: "center",
          }}
        >
          {/* 1. Estado de Cuenta y Saldo */}
          <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
            <div
              style={{
                width: 44,
                height: 44,
                borderRadius: 12,
                background: "#f8fafc",
                border: "1px solid #e2e8f0",
                color: "#475569",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                flexShrink: 0,
              }}
            >
              <CreditCard size={22} color="#2563eb" />
            </div>
            <div>
              <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 4 }}>
                <span style={{ fontSize: 12.5, fontWeight: 600, color: "#64748b" }}>Estado de Cuenta:</span>
                <span
                  style={{
                    background: "#ffedd5",
                    color: "#ea580c",
                    padding: "2px 10px",
                    borderRadius: 10,
                    fontSize: 11.5,
                    fontWeight: 800,
                  }}
                >
                  {p.estado_cuenta}
                </span>
              </div>
              <div style={{ fontSize: 20, fontWeight: 900, color: "#0f172a" }}>
                {p.saldo_formateado}
              </div>
            </div>
          </div>

          {/* 2. Observaciones */}
          <div style={{ display: "flex", alignItems: "flex-start", gap: 12 }}>
            <div
              style={{
                width: 32,
                height: 32,
                borderRadius: "50%",
                background: "#eff6ff",
                color: "#2563eb",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                flexShrink: 0,
                marginTop: 2,
              }}
            >
              <Info size={17} />
            </div>
            <div>
              <span style={{ fontSize: 12.5, fontWeight: 700, color: "#0f172a", display: "block", marginBottom: 2 }}>
                Observaciones:
              </span>
              <p style={{ margin: 0, fontSize: 12.5, color: "#64748b", fontStyle: "italic", lineHeight: 1.4 }}>
                {p.observacion_texto}
              </p>
            </div>
          </div>

          {/* 3. Fecha de Registro en el Sistema */}
          <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
            <div
              style={{
                width: 44,
                height: 44,
                borderRadius: 12,
                background: "#f8fafc",
                border: "1px solid #e2e8f0",
                color: "#475569",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                flexShrink: 0,
              }}
            >
              <Calendar size={22} color="#2563eb" />
            </div>
            <div>
              <span style={{ fontSize: 12, color: "#64748b", fontWeight: 500, display: "block" }}>
                Fecha de Registro en el Sistema:
              </span>
              <strong style={{ fontSize: 15, color: "#0f172a", fontWeight: 800 }}>
                {p.fecha_registro_fmt}
              </strong>
            </div>
          </div>
        </div>
      </div>
      )}
    </div>
  );
}
