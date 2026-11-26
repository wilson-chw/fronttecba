import React, { useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  Award,
  Calendar,
  CalendarCheck,
  CheckCircle2,
  ChevronRight,
  Clock,
  CreditCard,
  DollarSign,
  Eye,
  FileSpreadsheet,
  FileText,
  GraduationCap,
  HelpCircle,
  History,
  Info,
  Landmark,
  Layers,
  PieChart,
  Printer,
  Receipt,
  RotateCw,
  Tag,
  User,
  Wallet,
  X,
} from "lucide-react";
import {
  fetchMiEstadoCuenta,
  fetchReciboDetalle,
  type EstudianteEstadoCuentaData,
  type CuotaItemData,
  type PagoHistorialData,
  type ReciboDetalleData,
} from "../../api/client";
import avatarImg from "../../img/estudiante_avatar.jpg";
import campusImg from "../../img/tecba_campus.jpg";

type TabId = "resumen" | "detalle" | "cronograma" | "pagos" | "becas" | "otros";

interface TabConfig {
  id: TabId;
  label: string;
  icon: React.ElementType;
}

const TABS: TabConfig[] = [
  { id: "resumen", label: "Resumen de tu plan", icon: PieChart },
  { id: "detalle", label: "Detalle de tu cuenta", icon: FileText },
  { id: "cronograma", label: "Cronograma de cuotas", icon: CalendarCheck },
  { id: "pagos", label: "Historial de pagos", icon: History },
  { id: "becas", label: "Becas y descuentos", icon: Award },
  { id: "otros", label: "Otros ingresos", icon: DollarSign },
];

export function MiEstadoCuenta() {
  const [data, setData] = useState<EstudianteEstadoCuentaData | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [activeTab, setActiveTab] = useState<TabId>("resumen");

  // Gestión seleccionada
  const [gestionSeleccionada, setGestionSeleccionada] = useState<number | undefined>(undefined);

  // Modal de Recibo
  const [reciboModalOpen, setReciboModalOpen] = useState(false);
  const [reciboCargando, setReciboCargando] = useState(false);
  const [reciboDetalle, setReciboDetalle] = useState<ReciboDetalleData | null>(null);

  const cargarEstadoCuenta = async (gestion?: number, isRefresh = false) => {
    try {
      if (isRefresh) setRefreshing(true);
      else setLoading(true);
      setErrorMsg("");

      const resp = await fetchMiEstadoCuenta(gestion);
      setData(resp);
      if (resp.gestion_activa && gestionSeleccionada === undefined) {
        setGestionSeleccionada(resp.gestion_activa);
      }
    } catch (err: any) {
      console.error("Error al cargar estado de cuenta:", err);
      const msg =
        err?.response?.data?.detail ||
        err?.message ||
        "No se pudo cargar la información financiera desde la base de datos.";
      setErrorMsg(typeof msg === "string" ? msg : JSON.stringify(msg));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    cargarEstadoCuenta(gestionSeleccionada);
  }, [gestionSeleccionada]);

  const handleCambiarGestion = (nuevaGestion: number) => {
    setGestionSeleccionada(nuevaGestion);
  };

  const handleAbrirRecibo = async (pagoId: number) => {
    try {
      setReciboModalOpen(true);
      setReciboCargando(true);
      const det = await fetchReciboDetalle(pagoId);
      setReciboDetalle(det);
    } catch (err: any) {
      console.error("Error al obtener detalle del recibo:", err);
      alert("No se pudo obtener el detalle del recibo solicitado.");
      setReciboModalOpen(false);
    } finally {
      setReciboCargando(false);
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
        <RotateCw className="animate-spin" size={28} />
        <span style={{ fontSize: 15, fontWeight: 600 }}>
          Cargando estado de cuenta financiero desde la base de datos...
        </span>
      </div>
    );
  }

  if (!data) {
    return (
      <div style={{ padding: "60px 28px", maxWidth: 600, margin: "0 auto", textAlign: "center" }}>
        <div
          style={{
            background: "#ffffff",
            border: "1px solid #e2e8f0",
            borderRadius: 18,
            padding: 36,
            boxShadow: "0 4px 12px rgba(0,0,0,0.04)",
          }}
        >
          <AlertCircle size={44} color="#dc2626" style={{ margin: "0 auto 16px" }} />
          <h3 style={{ fontSize: 18, fontWeight: 800, color: "#0f172a", margin: "0 0 8px" }}>
            No se pudo cargar el Estado de Cuenta
          </h3>
          <p style={{ fontSize: 13.5, color: "#64748b", margin: "0 0 20px" }}>
            {errorMsg || "No fue posible recuperar la información económica de la base de datos."}
          </p>
          <button
            onClick={() => cargarEstadoCuenta(gestionSeleccionada, false)}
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

  const estudiante = data.estudiante;
  const resumen = data.resumen_plan;
  const detalle = data.detalle_cuenta;
  const cuotas = data.cronograma_cuotas;
  const pagos = data.historial_pagos;
  const becas = data.becas_descuentos;
  const otros = data.otros_ingresos;
  const tienePlan = data.tiene_plan;

  return (
    <div style={{ padding: "24px 32px 48px", maxWidth: 1420, margin: "0 auto" }}>
      {/* Alerta de error si ocurre durante actualización */}
      {errorMsg && (
        <div
          style={{
            background: "#fef2f2",
            border: "1px solid #fecaca",
            color: "#b91c1c",
            borderRadius: 12,
            padding: "12px 18px",
            marginBottom: 20,
            display: "flex",
            alignItems: "center",
            gap: 10,
            fontSize: 13.5,
          }}
        >
          <AlertCircle size={18} />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* ── BREADCRUMB Y HEADER SUPERIOR ───────────────────────────────── */}
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          marginBottom: 16,
          flexWrap: "wrap",
          gap: 12,
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 13.5, color: "#64748b" }}>
          <span>Inicio</span>
          <span>/</span>
          <span style={{ color: "#0f172a", fontWeight: 700 }}>Estado de cuenta</span>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          {/* Badge Estado Estudiante */}
          <div
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 6,
              background: "#ecfdf5",
              color: "#059669",
              border: "1px solid #a7f3d0",
              borderRadius: 20,
              padding: "4px 12px",
              fontSize: 12.5,
              fontWeight: 700,
            }}
          >
            <CheckCircle2 size={14} />
            <span>Estudiante Activo</span>
          </div>

          {/* Botón Actualizar */}
          <button
            onClick={() => cargarEstadoCuenta(gestionSeleccionada, true)}
            disabled={refreshing}
            style={{
              display: "flex",
              alignItems: "center",
              gap: 6,
              background: "#ffffff",
              border: "1px solid #e2e8f0",
              borderRadius: 10,
              padding: "6px 14px",
              fontSize: 13,
              fontWeight: 600,
              color: "#334155",
              cursor: refreshing ? "not-allowed" : "pointer",
              boxShadow: "0 1px 2px rgba(0,0,0,0.04)",
            }}
          >
            <RotateCw size={14} className={refreshing ? "animate-spin" : ""} />
            <span>{refreshing ? "Actualizando..." : "Actualizar"}</span>
          </button>
        </div>
      </div>

      {/* ── TARJETA PRINCIPAL DEL ESTUDIANTE ────────────────────────────── */}
      <div
        style={{
          background: "#ffffff",
          borderRadius: 20,
          border: "1px solid #e2e8f0",
          boxShadow: "0 2px 8px rgba(0,0,0,0.04)",
          padding: "24px 28px",
          marginBottom: 24,
          position: "relative",
          overflow: "hidden",
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            flexWrap: "wrap",
            gap: 20,
          }}
        >
          {/* Identidad del estudiante */}
          <div style={{ display: "flex", alignItems: "center", gap: 20 }}>
            <div style={{ position: "relative" }}>
              <img
                src={estudiante.foto_url || avatarImg}
                alt={estudiante.nombre_completo}
                onError={(e) => {
                  (e.currentTarget as HTMLImageElement).src = avatarImg;
                }}
                style={{
                  width: 76,
                  height: 76,
                  borderRadius: "50%",
                  objectFit: "cover",
                  border: "3px solid #ffedd5",
                  boxShadow: "0 2px 8px rgba(234, 88, 12, 0.15)",
                }}
              />
            </div>

            <div>
              <h1
                style={{
                  fontSize: 22,
                  fontWeight: 800,
                  color: "#0f172a",
                  margin: "0 0 4px",
                  letterSpacing: "-0.01em",
                }}
              >
                {estudiante.nombre_completo}
              </h1>
              <div
                style={{
                  fontSize: 13.5,
                  fontWeight: 700,
                  color: "#ea580c",
                  marginBottom: 6,
                  fontFamily: "monospace",
                }}
              >
                {estudiante.codigo_estudiante || `EST-${estudiante.id}`}
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: 14, flexWrap: "wrap", fontSize: 13, color: "#64748b" }}>
                <span style={{ display: "flex", alignItems: "center", gap: 5, color: "#334155", fontWeight: 600 }}>
                  <GraduationCap size={15} color="#ea580c" />
                  {estudiante.carrera_nombre || "Carrera Técnica"}
                </span>
                <span>•</span>
                <span style={{ display: "flex", alignItems: "center", gap: 5 }}>
                  <Landmark size={14} color="#64748b" />
                  {estudiante.facultad_nombre || "Tecnológico Boliviano Alemán"}
                </span>
                {estudiante.cedula_identidad && (
                  <>
                    <span>•</span>
                    <span>CI: {estudiante.cedula_identidad}</span>
                  </>
                )}
              </div>
            </div>
          </div>

          {/* Selector Dinámico de Gestión Académica */}
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 12,
              background: "#f8fafc",
              border: "1px solid #e2e8f0",
              borderRadius: 14,
              padding: "10px 16px",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <Calendar size={18} color="#ea580c" />
              <div style={{ textAlign: "left" }}>
                <div style={{ fontSize: 11, fontWeight: 700, color: "#94a3b8", textTransform: "uppercase" }}>
                  Gestión Académica
                </div>
                <div style={{ fontSize: 13, fontWeight: 700, color: "#0f172a" }}>
                  Año Escolar
                </div>
              </div>
            </div>

            <select
              value={data.gestion_activa}
              onChange={(e) => handleCambiarGestion(Number(e.target.value))}
              style={{
                background: "#ffffff",
                border: "1.5px solid #cbd5e1",
                borderRadius: 10,
                padding: "8px 16px",
                fontSize: 14,
                fontWeight: 700,
                color: "#0f172a",
                cursor: "pointer",
                outline: "none",
                boxShadow: "0 1px 2px rgba(0,0,0,0.05)",
              }}
            >
              {data.gestiones_disponibles.map((g) => (
                <option key={g} value={g}>
                  Gestión {g}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* ── BOTONERA DE NAVEGACIÓN (6 TABS EXCLUSIVOS) ────────────────── */}
      <div
        style={{
          display: "flex",
          gap: 8,
          marginBottom: 24,
          overflowX: "auto",
          paddingBottom: 4,
          borderBottom: "1px solid #e2e8f0",
        }}
      >
        {TABS.map((tab) => {
          const IconComp = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              style={{
                display: "flex",
                alignItems: "center",
                gap: 8,
                padding: "12px 20px",
                borderRadius: "12px 12px 0 0",
                border: "none",
                background: isActive ? "#ffffff" : "transparent",
                color: isActive ? "#ea580c" : "#64748b",
                fontWeight: isActive ? 800 : 600,
                fontSize: 14,
                cursor: "pointer",
                transition: "all 0.15s ease",
                borderBottom: isActive ? "3px solid #ea580c" : "3px solid transparent",
                boxShadow: isActive ? "0 -2px 6px rgba(0,0,0,0.03)" : "none",
                whiteSpace: "nowrap",
              }}
            >
              <IconComp size={17} color={isActive ? "#ea580c" : "#94a3b8"} />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* ══════════════════════════════════════════════════════════════════ */}
      {/* VISTA 1: RESUMEN DE TU PLAN                                      */}
      {/* ══════════════════════════════════════════════════════════════════ */}
      {activeTab === "resumen" && (
        <div>
          {/* Tarjetas Estadísticas Principales */}
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))",
              gap: 16,
              marginBottom: 24,
            }}
          >
            {/* 1. Total del Plan */}
            <div
              style={{
                background: "#ffffff",
                borderRadius: 16,
                border: "1px solid #e2e8f0",
                padding: "20px 22px",
                boxShadow: "0 2px 6px rgba(0,0,0,0.03)",
                display: "flex",
                alignItems: "center",
                gap: 16,
              }}
            >
              <div
                style={{
                  width: 50,
                  height: 50,
                  borderRadius: 14,
                  background: "#eff6ff",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  flexShrink: 0,
                }}
              >
                <FileSpreadsheet size={24} color="#2563eb" />
              </div>
              <div>
                <div style={{ fontSize: 12, fontWeight: 700, color: "#64748b", textTransform: "uppercase" }}>
                  Total del Plan
                </div>
                <div style={{ fontSize: 22, fontWeight: 800, color: "#0f172a", marginTop: 2 }}>
                  Bs {resumen.total_plan.toLocaleString("es-BO", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </div>
                <div style={{ fontSize: 11.5, color: "#94a3b8", marginTop: 2 }}>
                  Inversión académica de la gestión
                </div>
              </div>
            </div>

            {/* 2. Total Pagado */}
            <div
              style={{
                background: "#ffffff",
                borderRadius: 16,
                border: "1px solid #e2e8f0",
                padding: "20px 22px",
                boxShadow: "0 2px 6px rgba(0,0,0,0.03)",
                display: "flex",
                alignItems: "center",
                gap: 16,
              }}
            >
              <div
                style={{
                  width: 50,
                  height: 50,
                  borderRadius: 14,
                  background: "#ecfdf5",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  flexShrink: 0,
                }}
              >
                <CheckCircle2 size={24} color="#059669" />
              </div>
              <div>
                <div style={{ fontSize: 12, fontWeight: 700, color: "#64748b", textTransform: "uppercase" }}>
                  Total Pagado
                </div>
                <div style={{ fontSize: 22, fontWeight: 800, color: "#059669", marginTop: 2 }}>
                  Bs {resumen.total_pagado.toLocaleString("es-BO", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </div>
                <div style={{ fontSize: 11.5, color: "#059669", fontWeight: 600, marginTop: 2 }}>
                  {resumen.porcentaje_pagado}% cubierto a la fecha
                </div>
              </div>
            </div>

            {/* 3. Saldo Pendiente */}
            <div
              style={{
                background: "#ffffff",
                borderRadius: 16,
                border: "1px solid #e2e8f0",
                padding: "20px 22px",
                boxShadow: "0 2px 6px rgba(0,0,0,0.03)",
                display: "flex",
                alignItems: "center",
                gap: 16,
              }}
            >
              <div
                style={{
                  width: 50,
                  height: 50,
                  borderRadius: 14,
                  background: resumen.saldo_pendiente > 0 ? "#fff7ed" : "#f1f5f9",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  flexShrink: 0,
                }}
              >
                <Wallet size={24} color={resumen.saldo_pendiente > 0 ? "#ea580c" : "#64748b"} />
              </div>
              <div>
                <div style={{ fontSize: 12, fontWeight: 700, color: "#64748b", textTransform: "uppercase" }}>
                  Saldo Pendiente
                </div>
                <div
                  style={{
                    fontSize: 22,
                    fontWeight: 800,
                    color: resumen.saldo_pendiente > 0 ? "#ea580c" : "#0f172a",
                    marginTop: 2,
                  }}
                >
                  Bs {resumen.saldo_pendiente.toLocaleString("es-BO", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </div>
                <div style={{ fontSize: 11.5, color: resumen.saldo_pendiente > 0 ? "#c2410c" : "#94a3b8", marginTop: 2 }}>
                  {resumen.saldo_pendiente <= 0 ? "Completamente regularizado" : "Por amortizar"}
                </div>
              </div>
            </div>

            {/* 4. Descuento Aplicado */}
            <div
              style={{
                background: "#ffffff",
                borderRadius: 16,
                border: "1px solid #e2e8f0",
                padding: "20px 22px",
                boxShadow: "0 2px 6px rgba(0,0,0,0.03)",
                display: "flex",
                alignItems: "center",
                gap: 16,
              }}
            >
              <div
                style={{
                  width: 50,
                  height: 50,
                  borderRadius: 14,
                  background: "#faf5ff",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  flexShrink: 0,
                }}
              >
                <Tag size={24} color="#9333ea" />
              </div>
              <div>
                <div style={{ fontSize: 12, fontWeight: 700, color: "#64748b", textTransform: "uppercase" }}>
                  Descuento / Beca
                </div>
                <div style={{ fontSize: 22, fontWeight: 800, color: "#9333ea", marginTop: 2 }}>
                  Bs {resumen.descuento_aplicado.toLocaleString("es-BO", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </div>
                <div style={{ fontSize: 11.5, color: "#94a3b8", marginTop: 2 }}>
                  Beneficio arancelario concedido
                </div>
              </div>
            </div>
          </div>

          {/* Barra de Progreso Visual */}
          <div
            style={{
              background: "#ffffff",
              borderRadius: 16,
              border: "1px solid #e2e8f0",
              padding: "20px 24px",
              boxShadow: "0 2px 6px rgba(0,0,0,0.03)",
              marginBottom: 24,
            }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <Clock size={16} color="#ea580c" />
                <span style={{ fontSize: 14, fontWeight: 700, color: "#0f172a" }}>
                  Avance Global del Plan de Pagos
                </span>
              </div>
              <span style={{ fontSize: 14, fontWeight: 800, color: "#059669" }}>
                {resumen.porcentaje_pagado}% completado
              </span>
            </div>

            <div
              style={{
                width: "100%",
                height: 14,
                background: "#f1f5f9",
                borderRadius: 8,
                overflow: "hidden",
                position: "relative",
              }}
            >
              <div
                style={{
                  width: `${resumen.porcentaje_pagado}%`,
                  height: "100%",
                  background:
                    resumen.porcentaje_pagado >= 100
                      ? "#10b981"
                      : "linear-gradient(90deg, #ea580c 0%, #f97316 100%)",
                  borderRadius: 8,
                  transition: "width 0.4s ease",
                }}
              />
            </div>

            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                marginTop: 8,
                fontSize: 12,
                color: "#64748b",
              }}
            >
              <span>Cancelado: Bs {resumen.total_pagado.toFixed(2)}</span>
              <span>Saldo restante: Bs {resumen.saldo_pendiente.toFixed(2)}</span>
            </div>
          </div>

          {/* Desglose Económico Institucional */}
          <div
            style={{
              background: "#ffffff",
              borderRadius: 16,
              border: "1px solid #e2e8f0",
              padding: "24px 28px",
              boxShadow: "0 2px 6px rgba(0,0,0,0.03)",
            }}
          >
            <h3 style={{ fontSize: 16, fontWeight: 800, color: "#0f172a", margin: "0 0 16px" }}>
              Desglose Económico de la Gestión
            </h3>

            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))", gap: 20 }}>
              <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                <div style={{ display: "flex", justifyContent: "space-between", padding: "8px 0", borderBottom: "1px dashed #e2e8f0" }}>
                  <span style={{ fontSize: 13.5, color: "#64748b" }}>Arancel Oficial / Monto Original:</span>
                  <span style={{ fontSize: 14, fontWeight: 700, color: "#0f172a" }}>
                    Bs {resumen.monto_original.toFixed(2)}
                  </span>
                </div>
                <div style={{ display: "flex", justifyContent: "space-between", padding: "8px 0", borderBottom: "1px dashed #e2e8f0" }}>
                  <span style={{ fontSize: 13.5, color: "#64748b" }}>Descuento por Beca Aplicado:</span>
                  <span style={{ fontSize: 14, fontWeight: 700, color: "#9333ea" }}>
                    - Bs {resumen.descuento_aplicado.toFixed(2)}
                  </span>
                </div>
                <div style={{ display: "flex", justifyContent: "space-between", padding: "8px 0", borderBottom: "1px solid #e2e8f0" }}>
                  <span style={{ fontSize: 14, fontWeight: 800, color: "#0f172a" }}>Monto Final del Plan:</span>
                  <span style={{ fontSize: 15, fontWeight: 800, color: "#ea580c" }}>
                    Bs {resumen.monto_final.toFixed(2)}
                  </span>
                </div>
              </div>

              <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                <div style={{ display: "flex", justifyContent: "space-between", padding: "8px 0", borderBottom: "1px dashed #e2e8f0" }}>
                  <span style={{ fontSize: 13.5, color: "#64748b" }}>Total Amortizado (Pagado):</span>
                  <span style={{ fontSize: 14, fontWeight: 700, color: "#059669" }}>
                    Bs {resumen.total_pagado.toFixed(2)}
                  </span>
                </div>
                <div style={{ display: "flex", justifyContent: "space-between", padding: "8px 0", borderBottom: "1px dashed #e2e8f0" }}>
                  <span style={{ fontSize: 13.5, color: "#64748b" }}>Saldo Deudor Pendiente:</span>
                  <span style={{ fontSize: 14, fontWeight: 700, color: resumen.saldo_pendiente > 0 ? "#dc2626" : "#059669" }}>
                    Bs {resumen.saldo_pendiente.toFixed(2)}
                  </span>
                </div>
                <div style={{ display: "flex", justifyContent: "space-between", padding: "8px 0", borderBottom: "1px solid #e2e8f0" }}>
                  <span style={{ fontSize: 13.5, color: "#64748b" }}>Estado del Plan:</span>
                  <span
                    style={{
                      fontSize: 12.5,
                      fontWeight: 700,
                      padding: "3px 10px",
                      borderRadius: 12,
                      background: resumen.saldo_pendiente <= 0 ? "#ecfdf5" : "#fff7ed",
                      color: resumen.saldo_pendiente <= 0 ? "#059669" : "#c2410c",
                    }}
                  >
                    {resumen.estado_display}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ══════════════════════════════════════════════════════════════════ */}
      {/* VISTA 2: DETALLE DE TU CUENTA                                    */}
      {/* ══════════════════════════════════════════════════════════════════ */}
      {activeTab === "detalle" && (
        <div
          style={{
            background: "#ffffff",
            borderRadius: 16,
            border: "1px solid #e2e8f0",
            padding: "28px",
            boxShadow: "0 2px 6px rgba(0,0,0,0.03)",
          }}
        >
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 20, flexWrap: "wrap", gap: 12 }}>
            <div>
              <h3 style={{ fontSize: 18, fontWeight: 800, color: "#0f172a", margin: "0 0 6px" }}>
                {detalle.nombre_plan}
              </h3>
              <p style={{ fontSize: 13.5, color: "#64748b", margin: 0 }}>
                Información técnica y condiciones del contrato económico de la gestión seleccionada.
              </p>
            </div>

            <div
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 6,
                background: "#f1f5f9",
                padding: "6px 14px",
                borderRadius: 20,
                fontSize: 12.5,
                fontWeight: 700,
                color: "#334155",
              }}
            >
              <span>Estado:</span>
              <span style={{ color: detalle.estado === "PAGADO" ? "#059669" : "#ea580c" }}>
                {detalle.estado}
              </span>
            </div>
          </div>

          {/* Grid de parámetros del plan */}
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))",
              gap: 20,
              background: "#f8fafc",
              borderRadius: 14,
              padding: "20px",
              border: "1px solid #e2e8f0",
              marginBottom: 24,
            }}
          >
            <div>
              <div style={{ fontSize: 12, fontWeight: 700, color: "#64748b", textTransform: "uppercase" }}>
                Programa Académico
              </div>
              <div style={{ fontSize: 14, fontWeight: 700, color: "#0f172a", marginTop: 4 }}>
                {detalle.carrera}
              </div>
            </div>

            <div>
              <div style={{ fontSize: 12, fontWeight: 700, color: "#64748b", textTransform: "uppercase" }}>
                Período Académico
              </div>
              <div style={{ fontSize: 14, fontWeight: 700, color: "#0f172a", marginTop: 4 }}>
                {detalle.periodo}
              </div>
            </div>

            <div>
              <div style={{ fontSize: 12, fontWeight: 700, color: "#64748b", textTransform: "uppercase" }}>
                Total Colegiatura
              </div>
              <div style={{ fontSize: 14, fontWeight: 700, color: "#0f172a", marginTop: 4 }}>
                Bs {detalle.total_colegiatura.toFixed(2)}
              </div>
            </div>

            <div>
              <div style={{ fontSize: 12, fontWeight: 700, color: "#64748b", textTransform: "uppercase" }}>
                Matrícula / Cuota Inicial
              </div>
              <div style={{ fontSize: 14, fontWeight: 700, color: "#0f172a", marginTop: 4 }}>
                Bs {detalle.total_inicial.toFixed(2)}
              </div>
            </div>

            <div>
              <div style={{ fontSize: 12, fontWeight: 700, color: "#64748b", textTransform: "uppercase" }}>
                Anticipo Aplicado
              </div>
              <div style={{ fontSize: 14, fontWeight: 700, color: "#0f172a", marginTop: 4 }}>
                Bs {detalle.anticipo_aplicado.toFixed(2)}
              </div>
            </div>

            <div>
              <div style={{ fontSize: 12, fontWeight: 700, color: "#64748b", textTransform: "uppercase" }}>
                Descuentos por Beca
              </div>
              <div style={{ fontSize: 14, fontWeight: 700, color: "#9333ea", marginTop: 4 }}>
                Bs {detalle.descuentos_aplicados.toFixed(2)}
              </div>
            </div>
          </div>

          {/* Observaciones institucionales */}
          <div
            style={{
              display: "flex",
              alignItems: "flex-start",
              gap: 12,
              background: "#eff6ff",
              border: "1px solid #bfdbfe",
              borderRadius: 12,
              padding: "16px 20px",
              color: "#1e3a8a",
              fontSize: 13,
            }}
          >
            <Info size={20} color="#2563eb" style={{ flexShrink: 0, marginTop: 2 }} />
            <div>
              <div style={{ fontWeight: 700, marginBottom: 2 }}>Condiciones y Observaciones del Plan</div>
              <div>{detalle.observacion || "Plan de pagos académico formalizado en plataforma SGETECBA."}</div>
            </div>
          </div>
        </div>
      )}

      {/* ══════════════════════════════════════════════════════════════════ */}
      {/* VISTA 3: CRONOGRAMA DE CUOTAS                                    */}
      {/* ══════════════════════════════════════════════════════════════════ */}
      {activeTab === "cronograma" && (
        <div
          style={{
            background: "#ffffff",
            borderRadius: 16,
            border: "1px solid #e2e8f0",
            padding: "24px",
            boxShadow: "0 2px 6px rgba(0,0,0,0.03)",
          }}
        >
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 18, flexWrap: "wrap", gap: 10 }}>
            <div>
              <h3 style={{ fontSize: 16, fontWeight: 800, color: "#0f172a", margin: "0 0 4px" }}>
                Cronograma Oficial de Cuotas
              </h3>
              <p style={{ fontSize: 13, color: "#64748b", margin: 0 }}>
                Fechas de vencimiento, importes amortizados y recibos emitidos por Caja.
              </p>
            </div>
            <div style={{ fontSize: 13, fontWeight: 700, color: "#64748b" }}>
              Total Cuotas: {cuotas.length}
            </div>
          </div>

          {cuotas.length === 0 ? (
            <div style={{ textAlign: "center", padding: "48px 20px", color: "#64748b" }}>
              <CalendarCheck size={40} color="#cbd5e1" style={{ margin: "0 auto 12px" }} />
              <div style={{ fontSize: 15, fontWeight: 700, color: "#334155" }}>
                Sin cuotas registradas
              </div>
              <div style={{ fontSize: 13, marginTop: 4 }}>
                No existen cuotas programadas para la gestión seleccionada.
              </div>
            </div>
          ) : (
            <div style={{ overflowX: "auto" }}>
              <table style={{ width: "100%", borderCollapse: "collapse", textAlign: "left", fontSize: 13.5 }}>
                <thead>
                  <tr style={{ background: "#f8fafc", borderBottom: "1.5px solid #e2e8f0", color: "#475569" }}>
                    <th style={{ padding: "12px 14px", fontWeight: 700 }}>#</th>
                    <th style={{ padding: "12px 14px", fontWeight: 700 }}>Concepto</th>
                    <th style={{ padding: "12px 14px", fontWeight: 700 }}>Vencimiento</th>
                    <th style={{ padding: "12px 14px", fontWeight: 700, textAlign: "right" }}>Monto Final</th>
                    <th style={{ padding: "12px 14px", fontWeight: 700, textAlign: "right" }}>Pagado</th>
                    <th style={{ padding: "12px 14px", fontWeight: 700, textAlign: "right" }}>Saldo</th>
                    <th style={{ padding: "12px 14px", fontWeight: 700, textAlign: "center" }}>Estado</th>
                    <th style={{ padding: "12px 14px", fontWeight: 700, textAlign: "center" }}>Recibo</th>
                  </tr>
                </thead>
                <tbody>
                  {cuotas.map((c, idx) => {
                    const isPagado = c.estado === "PAGADO" || c.estado === "CUBIERTO_BECA";
                    const isVencido = c.estado === "VENCIDO";
                    const isParcial = c.estado === "PARCIAL" || c.estado === "PAGO PARCIAL";
                    const primerRecibo = c.recibos && c.recibos.length > 0 ? c.recibos[0] : null;

                    return (
                      <tr
                        key={c.id || idx}
                        style={{
                          borderBottom: "1px solid #f1f5f9",
                          background: idx % 2 === 0 ? "#ffffff" : "#fafafa",
                        }}
                      >
                        <td style={{ padding: "14px 14px", fontWeight: 700, color: "#64748b" }}>
                          {c.nro_cuota > 0 ? `C-${c.nro_cuota}` : "INI"}
                        </td>
                        <td style={{ padding: "14px 14px", fontWeight: 600, color: "#0f172a" }}>
                          {c.concepto}
                        </td>
                        <td style={{ padding: "14px 14px", color: "#475569" }}>
                          <span style={{ display: "inline-flex", alignItems: "center", gap: 5 }}>
                            <Calendar size={13} color="#94a3b8" />
                            {c.fecha_vencimiento}
                          </span>
                        </td>
                        <td style={{ padding: "14px 14px", textAlign: "right", fontWeight: 700, color: "#0f172a" }}>
                          Bs {c.monto_final.toFixed(2)}
                        </td>
                        <td style={{ padding: "14px 14px", textAlign: "right", fontWeight: 700, color: isPagado ? "#059669" : isParcial ? "#2563eb" : "#64748b" }}>
                          Bs {c.monto_pagado.toFixed(2)}
                        </td>
                        <td style={{ padding: "14px 14px", textAlign: "right", fontWeight: 700, color: c.saldo_pendiente > 0 ? (isVencido ? "#dc2626" : "#ea580c") : "#059669" }}>
                          Bs {c.saldo_pendiente.toFixed(2)}
                        </td>
                        <td style={{ padding: "14px 14px", textAlign: "center" }}>
                          <span
                            style={{
                              display: "inline-block",
                              padding: "3px 10px",
                              borderRadius: 12,
                              fontSize: 11.5,
                              fontWeight: 700,
                              background: isPagado ? "#ecfdf5" : isVencido ? "#fef2f2" : isParcial ? "#eff6ff" : "#fff7ed",
                              color: isPagado ? "#059669" : isVencido ? "#dc2626" : isParcial ? "#2563eb" : "#c2410c",
                              border: `1px solid ${isPagado ? "#a7f3d0" : isVencido ? "#fecaca" : isParcial ? "#bfdbfe" : "#fed7aa"}`,
                            }}
                          >
                            {c.estado}
                          </span>
                        </td>
                        <td style={{ padding: "14px 14px", textAlign: "center" }}>
                          {primerRecibo ? (
                            <button
                              onClick={() => handleAbrirRecibo(primerRecibo.pago_id)}
                              style={{
                                display: "inline-flex",
                                alignItems: "center",
                                gap: 4,
                                background: "#f8fafc",
                                border: "1px solid #cbd5e1",
                                borderRadius: 8,
                                padding: "4px 10px",
                                fontSize: 12,
                                fontWeight: 700,
                                color: "#0f172a",
                                cursor: "pointer",
                              }}
                            >
                              <Eye size={13} color="#ea580c" />
                              <span>Ver</span>
                            </button>
                          ) : (
                            <span style={{ fontSize: 12, color: "#cbd5e1" }}>—</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* ══════════════════════════════════════════════════════════════════ */}
      {/* VISTA 4: HISTORIAL DE PAGOS                                      */}
      {/* ══════════════════════════════════════════════════════════════════ */}
      {activeTab === "pagos" && (
        <div
          style={{
            background: "#ffffff",
            borderRadius: 16,
            border: "1px solid #e2e8f0",
            padding: "24px",
            boxShadow: "0 2px 6px rgba(0,0,0,0.03)",
          }}
        >
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 18, flexWrap: "wrap", gap: 10 }}>
            <div>
              <h3 style={{ fontSize: 16, fontWeight: 800, color: "#0f172a", margin: "0 0 4px" }}>
                Historial de Transacciones y Recibos
              </h3>
              <p style={{ fontSize: 13, color: "#64748b", margin: 0 }}>
                Comprobantes de pago oficiales registrados y emitidos en Caja TECBA.
              </p>
            </div>
            <div style={{ fontSize: 13, fontWeight: 700, color: "#059669" }}>
              Total Pagos: {pagos.length}
            </div>
          </div>

          {pagos.length === 0 ? (
            <div style={{ textAlign: "center", padding: "48px 20px", color: "#64748b" }}>
              <Receipt size={40} color="#cbd5e1" style={{ margin: "0 auto 12px" }} />
              <div style={{ fontSize: 15, fontWeight: 700, color: "#334155" }}>
                Sin transacciones registradas
              </div>
              <div style={{ fontSize: 13, marginTop: 4 }}>
                No se encontraron pagos formalizados para la gestión seleccionada.
              </div>
            </div>
          ) : (
            <div style={{ overflowX: "auto" }}>
              <table style={{ width: "100%", borderCollapse: "collapse", textAlign: "left", fontSize: 13.5 }}>
                <thead>
                  <tr style={{ background: "#f8fafc", borderBottom: "1.5px solid #e2e8f0", color: "#475569" }}>
                    <th style={{ padding: "12px 14px", fontWeight: 700 }}>Nro. Recibo</th>
                    <th style={{ padding: "12px 14px", fontWeight: 700 }}>Fecha</th>
                    <th style={{ padding: "12px 14px", fontWeight: 700 }}>Concepto</th>
                    <th style={{ padding: "12px 14px", fontWeight: 700 }}>Descripción</th>
                    <th style={{ padding: "12px 14px", fontWeight: 700 }}>Método</th>
                    <th style={{ padding: "12px 14px", fontWeight: 700, textAlign: "right" }}>Monto</th>
                    <th style={{ padding: "12px 14px", fontWeight: 700, textAlign: "center" }}>Acción</th>
                  </tr>
                </thead>
                <tbody>
                  {pagos.map((p, idx) => (
                    <tr
                      key={p.id || idx}
                      style={{
                        borderBottom: "1px solid #f1f5f9",
                        background: idx % 2 === 0 ? "#ffffff" : "#fafafa",
                      }}
                    >
                      <td style={{ padding: "14px 14px", fontFamily: "monospace", fontWeight: 700, color: "#ea580c" }}>
                        {p.numero_recibo}
                      </td>
                      <td style={{ padding: "14px 14px", color: "#475569" }}>
                        {p.fecha_pago}
                      </td>
                      <td style={{ padding: "14px 14px", fontWeight: 600, color: "#0f172a" }}>
                        {p.concepto}
                      </td>
                      <td style={{ padding: "14px 14px", color: "#64748b", fontSize: 13 }}>
                        {p.descripcion}
                      </td>
                      <td style={{ padding: "14px 14px" }}>
                        <span
                          style={{
                            display: "inline-block",
                            padding: "2px 8px",
                            borderRadius: 6,
                            fontSize: 11.5,
                            fontWeight: 700,
                            background: "#f1f5f9",
                            color: "#334155",
                          }}
                        >
                          {p.metodo_pago}
                        </span>
                      </td>
                      <td style={{ padding: "14px 14px", textAlign: "right", fontWeight: 800, color: "#059669" }}>
                        Bs {p.monto.toFixed(2)}
                      </td>
                      <td style={{ padding: "14px 14px", textAlign: "center" }}>
                        <button
                          onClick={() => handleAbrirRecibo(p.id)}
                          style={{
                            display: "inline-flex",
                            alignItems: "center",
                            gap: 5,
                            background: "#ffffff",
                            border: "1.5px solid #ea580c",
                            color: "#ea580c",
                            borderRadius: 8,
                            padding: "5px 12px",
                            fontSize: 12.5,
                            fontWeight: 700,
                            cursor: "pointer",
                            transition: "background 0.15s ease",
                          }}
                        >
                          <Receipt size={13} />
                          <span>Ver recibo</span>
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* ══════════════════════════════════════════════════════════════════ */}
      {/* VISTA 5: BECAS Y DESCUENTOS                                      */}
      {/* ══════════════════════════════════════════════════════════════════ */}
      {activeTab === "becas" && (
        <div
          style={{
            background: "#ffffff",
            borderRadius: 16,
            border: "1px solid #e2e8f0",
            padding: "28px",
            boxShadow: "0 2px 6px rgba(0,0,0,0.03)",
          }}
        >
          <div style={{ marginBottom: 20 }}>
            <h3 style={{ fontSize: 18, fontWeight: 800, color: "#0f172a", margin: "0 0 6px" }}>
              Beneficios Arancelarios, Becas y Descuentos
            </h3>
            <p style={{ fontSize: 13.5, color: "#64748b", margin: 0 }}>
              Detalle de convenios, descuentos institucionales y becas de excelencia asignadas.
            </p>
          </div>

          {!becas.tiene_beneficio || becas.beneficios.length === 0 ? (
            <div
              style={{
                textAlign: "center",
                padding: "48px 24px",
                background: "#f8fafc",
                borderRadius: 14,
                border: "1px solid #e2e8f0",
              }}
            >
              <Award size={44} color="#94a3b8" style={{ margin: "0 auto 14px" }} />
              <h4 style={{ fontSize: 16, fontWeight: 800, color: "#334155", margin: "0 0 6px" }}>
                Sin beneficios arancelarios registrados
              </h4>
              <p style={{ fontSize: 13.5, color: "#64748b", maxWidth: 480, margin: "0 auto" }}>
                Actualmente tu plan económico no tiene asignada ninguna beca o descuento especial. Te encuentras con el arancel estándar institucional.
              </p>
            </div>
          ) : (
            <div>
              {/* Tarjetas de Beneficios */}
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))", gap: 16, marginBottom: 24 }}>
                {becas.beneficios.map((b) => (
                  <div
                    key={b.id}
                    style={{
                      background: "#faf5ff",
                      border: "1px solid #e9d5ff",
                      borderRadius: 14,
                      padding: "20px",
                    }}
                  >
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 10 }}>
                      <div style={{ fontSize: 15, fontWeight: 800, color: "#6b21a8" }}>
                        {b.tipo_beca}
                      </div>
                      <span
                        style={{
                          background: "#f3e8ff",
                          color: "#7e22ce",
                          borderRadius: 10,
                          padding: "3px 10px",
                          fontSize: 12,
                          fontWeight: 700,
                        }}
                      >
                        {b.porcentaje_descuento}% Descuento
                      </span>
                    </div>
                    <div style={{ fontSize: 13, color: "#581c87", marginBottom: 12 }}>
                      {b.descripcion}
                    </div>
                    <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12, color: "#7e22ce" }}>
                      <span>Condición: <strong>{b.condicion || "Regular"}</strong></span>
                      <span>Estado: <strong>{b.estado}</strong></span>
                    </div>
                  </div>
                ))}
              </div>

              {/* Resumen del impacto arancelario */}
              <div
                style={{
                  background: "#f8fafc",
                  borderRadius: 14,
                  border: "1px solid #e2e8f0",
                  padding: "20px 24px",
                }}
              >
                <div style={{ fontSize: 14, fontWeight: 700, color: "#0f172a", marginBottom: 12 }}>
                  Impacto Económico del Beneficio
                </div>
                <div style={{ display: "flex", justifyContent: "space-between", padding: "8px 0", borderBottom: "1px dashed #e2e8f0", fontSize: 13.5 }}>
                  <span style={{ color: "#64748b" }}>Tarifa Oficial Catálogo:</span>
                  <span style={{ fontWeight: 700 }}>Bs {becas.monto_original.toFixed(2)}</span>
                </div>
                <div style={{ display: "flex", justifyContent: "space-between", padding: "8px 0", borderBottom: "1px dashed #e2e8f0", fontSize: 13.5 }}>
                  <span style={{ color: "#64748b" }}>Ahorro / Beneficio Aplicado:</span>
                  <span style={{ fontWeight: 700, color: "#9333ea" }}>- Bs {becas.descuento_aplicado.toFixed(2)}</span>
                </div>
                <div style={{ display: "flex", justifyContent: "space-between", padding: "10px 0 0", fontSize: 14 }}>
                  <span style={{ fontWeight: 800, color: "#0f172a" }}>Arancel Final Consolidado:</span>
                  <span style={{ fontWeight: 800, color: "#ea580c" }}>Bs {becas.monto_final.toFixed(2)}</span>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ══════════════════════════════════════════════════════════════════ */}
      {/* VISTA 6: OTROS INGRESOS                                          */}
      {/* ══════════════════════════════════════════════════════════════════ */}
      {activeTab === "otros" && (
        <div
          style={{
            background: "#ffffff",
            borderRadius: 16,
            border: "1px solid #e2e8f0",
            padding: "28px",
            boxShadow: "0 2px 6px rgba(0,0,0,0.03)",
          }}
        >
          <div style={{ marginBottom: 20 }}>
            <h3 style={{ fontSize: 18, fontWeight: 800, color: "#0f172a", margin: "0 0 6px" }}>
              Otros Ingresos y Trámites Administrativos
            </h3>
            <p style={{ fontSize: 13.5, color: "#64748b", margin: 0 }}>
              Registro de pagos por conceptos adicionales como certificados, trámites, convalidaciones y derechos.
            </p>
          </div>

          {!otros.tiene_otros_ingresos ? (
            <div
              style={{
                textAlign: "center",
                padding: "36px 24px",
                background: "#f8fafc",
                borderRadius: 14,
                border: "1px solid #e2e8f0",
                marginBottom: 24,
              }}
            >
              <DollarSign size={40} color="#94a3b8" style={{ margin: "0 auto 12px" }} />
              <h4 style={{ fontSize: 15, fontWeight: 800, color: "#334155", margin: "0 0 4px" }}>
                Sin pagos por conceptos extraordinarios
              </h4>
              <p style={{ fontSize: 13, color: "#64748b", margin: 0 }}>
                No tienes pagos registrados por certificados o trámites adicionales en esta gestión.
              </p>
            </div>
          ) : (
            <div style={{ overflowX: "auto", marginBottom: 24 }}>
              <table style={{ width: "100%", borderCollapse: "collapse", textAlign: "left", fontSize: 13.5 }}>
                <thead>
                  <tr style={{ background: "#f8fafc", borderBottom: "1.5px solid #e2e8f0", color: "#475569" }}>
                    <th style={{ padding: "12px 14px", fontWeight: 700 }}>Nro. Recibo</th>
                    <th style={{ padding: "12px 14px", fontWeight: 700 }}>Fecha</th>
                    <th style={{ padding: "12px 14px", fontWeight: 700 }}>Concepto</th>
                    <th style={{ padding: "12px 14px", fontWeight: 700 }}>Descripción</th>
                    <th style={{ padding: "12px 14px", fontWeight: 700 }}>Método</th>
                    <th style={{ padding: "12px 14px", fontWeight: 700, textAlign: "right" }}>Monto</th>
                    <th style={{ padding: "12px 14px", fontWeight: 700, textAlign: "center" }}>Acción</th>
                  </tr>
                </thead>
                <tbody>
                  {otros.transacciones.map((t, idx) => (
                    <tr
                      key={t.id || idx}
                      style={{
                        borderBottom: "1px solid #f1f5f9",
                        background: idx % 2 === 0 ? "#ffffff" : "#fafafa",
                      }}
                    >
                      <td style={{ padding: "14px 14px", fontFamily: "monospace", fontWeight: 700, color: "#ea580c" }}>
                        {t.numero_recibo}
                      </td>
                      <td style={{ padding: "14px 14px", color: "#475569" }}>{t.fecha}</td>
                      <td style={{ padding: "14px 14px", fontWeight: 600, color: "#0f172a" }}>{t.concepto}</td>
                      <td style={{ padding: "14px 14px", color: "#64748b", fontSize: 13 }}>{t.descripcion}</td>
                      <td style={{ padding: "14px 14px" }}>
                        <span style={{ padding: "2px 8px", background: "#f1f5f9", borderRadius: 6, fontSize: 11.5, fontWeight: 700 }}>
                          {t.metodo_pago}
                        </span>
                      </td>
                      <td style={{ padding: "14px 14px", textAlign: "right", fontWeight: 800, color: "#059669" }}>
                        Bs {t.monto.toFixed(2)}
                      </td>
                      <td style={{ padding: "14px 14px", textAlign: "center" }}>
                        <button
                          onClick={() => handleAbrirRecibo(t.id)}
                          style={{
                            display: "inline-flex",
                            alignItems: "center",
                            gap: 4,
                            background: "#ffffff",
                            border: "1.5px solid #ea580c",
                            color: "#ea580c",
                            borderRadius: 8,
                            padding: "4px 10px",
                            fontSize: 12,
                            fontWeight: 700,
                            cursor: "pointer",
                          }}
                        >
                          <Receipt size={13} />
                          <span>Ver</span>
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* Catálogo informativo de trámites institucionales */}
          {otros.conceptos_catalogo && otros.conceptos_catalogo.length > 0 && (
            <div>
              <h4 style={{ fontSize: 14, fontWeight: 800, color: "#0f172a", margin: "0 0 12px" }}>
                Aranceles de Trámites y Certificaciones Disponibles
              </h4>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))", gap: 12 }}>
                {otros.conceptos_catalogo.map((cat) => (
                  <div
                    key={cat.id}
                    style={{
                      border: "1px solid #e2e8f0",
                      borderRadius: 12,
                      padding: "14px 16px",
                      background: "#fafafa",
                    }}
                  >
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                      <span style={{ fontSize: 13.5, fontWeight: 700, color: "#0f172a" }}>
                        {cat.nombre}
                      </span>
                      <span style={{ fontSize: 13, fontWeight: 800, color: "#ea580c" }}>
                        Bs {cat.monto_default.toFixed(2)}
                      </span>
                    </div>
                    {cat.descripcion && (
                      <div style={{ fontSize: 12, color: "#64748b", marginTop: 4 }}>
                        {cat.descripcion}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* ══════════════════════════════════════════════════════════════════ */}
      {/* MODAL OFICIAL DE RECIBO Y DESCARGA PDF                           */}
      {/* ══════════════════════════════════════════════════════════════════ */}
      {reciboModalOpen && (
        <div
          style={{
            position: "fixed",
            inset: 0,
            background: "rgba(15, 23, 42, 0.65)",
            backdropFilter: "blur(4px)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            zIndex: 9999,
            padding: 20,
          }}
          onClick={() => setReciboModalOpen(false)}
        >
          <div
            style={{
              background: "#ffffff",
              borderRadius: 20,
              maxWidth: 520,
              width: "100%",
              boxShadow: "0 20px 25px -5px rgba(0, 0, 0, 0.2)",
              overflow: "hidden",
            }}
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header Modal */}
            <div
              style={{
                background: "#0f172a",
                color: "#ffffff",
                padding: "20px 24px",
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
              }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                <Receipt size={22} color="#ea580c" />
                <div>
                  <div style={{ fontSize: 16, fontWeight: 800 }}>Comprobante Oficial de Pago</div>
                  <div style={{ fontSize: 11.5, color: "#94a3b8" }}>Sistema SGETECBA — Caja Central</div>
                </div>
              </div>
              <button
                onClick={() => setReciboModalOpen(false)}
                style={{
                  background: "transparent",
                  border: "none",
                  color: "#94a3b8",
                  cursor: "pointer",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <X size={20} />
              </button>
            </div>

            {/* Contenido Modal */}
            <div style={{ padding: "24px 28px" }}>
              {reciboCargando || !reciboDetalle ? (
                <div style={{ display: "flex", alignItems: "center", justifyContent: "center", padding: "40px 0", gap: 10, color: "#64748b" }}>
                  <RotateCw className="animate-spin" size={24} />
                  <span>Cargando detalle del recibo...</span>
                </div>
              ) : (
                <div>
                  {/* Número y Fecha */}
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      paddingBottom: 14,
                      marginBottom: 16,
                      borderBottom: "1.5px dashed #e2e8f0",
                    }}
                  >
                    <div>
                      <div style={{ fontSize: 11, fontWeight: 700, color: "#64748b", textTransform: "uppercase" }}>
                        Número de Recibo
                      </div>
                      <div style={{ fontSize: 16, fontWeight: 800, color: "#ea580c", fontFamily: "monospace" }}>
                        {reciboDetalle.numero_recibo}
                      </div>
                    </div>
                    <div style={{ textAlign: "right" }}>
                      <div style={{ fontSize: 11, fontWeight: 700, color: "#64748b", textTransform: "uppercase" }}>
                        Fecha de Pago
                      </div>
                      <div style={{ fontSize: 14, fontWeight: 700, color: "#0f172a" }}>
                        {reciboDetalle.fecha_pago}
                      </div>
                    </div>
                  </div>

                  {/* Datos del Estudiante */}
                  <div style={{ marginBottom: 16, background: "#f8fafc", padding: "14px 16px", borderRadius: 12 }}>
                    <div style={{ fontSize: 14, fontWeight: 800, color: "#0f172a" }}>
                      {reciboDetalle.nombre_estudiante}
                    </div>
                    <div style={{ fontSize: 12.5, color: "#64748b", marginTop: 2 }}>
                      Código: {reciboDetalle.codigo_estudiante} • CI: {reciboDetalle.cedula_identidad}
                    </div>
                    <div style={{ fontSize: 12.5, color: "#64748b", marginTop: 2 }}>
                      Carrera: {reciboDetalle.carrera}
                    </div>
                  </div>

                  {/* Detalle del pago */}
                  <div style={{ display: "flex", flexDirection: "column", gap: 10, marginBottom: 20 }}>
                    <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13.5 }}>
                      <span style={{ color: "#64748b" }}>Concepto:</span>
                      <span style={{ fontWeight: 700, color: "#0f172a" }}>{reciboDetalle.concepto}</span>
                    </div>
                    <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13.5 }}>
                      <span style={{ color: "#64748b" }}>Descripción:</span>
                      <span style={{ fontWeight: 600, color: "#0f172a", textAlign: "right" }}>
                        {reciboDetalle.descripcion}
                      </span>
                    </div>
                    <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13.5 }}>
                      <span style={{ color: "#64748b" }}>Método de Pago:</span>
                      <span style={{ fontWeight: 700, color: "#334155" }}>{reciboDetalle.metodo_pago}</span>
                    </div>
                    <div
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        fontSize: 16,
                        fontWeight: 800,
                        paddingTop: 10,
                        borderTop: "1.5px solid #e2e8f0",
                      }}
                    >
                      <span style={{ color: "#0f172a" }}>Monto Cancelado:</span>
                      <span style={{ color: "#059669" }}>Bs {reciboDetalle.monto.toFixed(2)}</span>
                    </div>
                  </div>

                  {/* Acciones */}
                  <div style={{ display: "flex", justifyContent: "flex-end", marginTop: 20 }}>
                    <button
                      onClick={() => setReciboModalOpen(false)}
                      style={{
                        width: "100%",
                        background: "#0f172a",
                        color: "#ffffff",
                        border: "none",
                        borderRadius: 12,
                        padding: "12px 18px",
                        fontSize: 14,
                        fontWeight: 700,
                        cursor: "pointer",
                        transition: "background 0.15s ease",
                      }}
                    >
                      Cerrar Comprobante
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
export default MiEstadoCuenta;
