import { useEffect, useMemo, useState } from "react";
import { BarChart2, Check, Loader2 } from "lucide-react";
import {
  Bar,
  BarChart,
  Cell,
  ResponsiveContainer,
  Tooltip as RechartsTooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  fetchReporteCierreGestion,
  type PeriodoCierreInfo,
} from "../api/client";

const AZUL = "#1e3a5f";
const NARANJA = "#dc661f";
const BAR_COLORS = [
  "#dc661f",
  "#1e3a5f",
  "#0284c7",
  "#059669",
  "#7c3aed",
  "#d97706",
  "#0d9488",
  "#e11d48",
  "#4f46e5",
  "#ca8a04",
];

interface CarreraMontoItem {
  carrera_id: number;
  carrera_nombre: string;
  total_recaudado: number;
  total_proyectado: number;
  total_deuda: number;
  periodos_nombres: string[];
}

function fmtBs(val: number): string {
  return `Bs. ${Number(val || 0).toLocaleString("es-BO", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function ComparativaCajera({ periodos }: { periodos: PeriodoCierreInfo[] }) {
  const [comp1PeriodoIds, setComp1PeriodoIds] = useState<number[]>([]);
  const [comp1Carreras, setComp1Carreras] = useState<CarreraMontoItem[]>([]);
  const [comp1CheckedIds, setComp1CheckedIds] = useState<number[]>([]);
  const [loadingComp1, setLoadingComp1] = useState(false);

  const [comp2PeriodoIds, setComp2PeriodoIds] = useState<number[]>([]);
  const [comp2Carreras, setComp2Carreras] = useState<CarreraMontoItem[]>([]);
  const [comp2CheckedIds, setComp2CheckedIds] = useState<number[]>([]);
  const [loadingComp2, setLoadingComp2] = useState(false);

  useEffect(() => {
    if (periodos.length > 0) {
      const act = periodos.find((p) => p.actual)?.periodo_id || periodos[0].periodo_id;
      const prev = periodos.find((p) => p.periodo_id !== act)?.periodo_id || act;
      setComp1PeriodoIds((p) => (p.length > 0 ? p : [act]));
      setComp2PeriodoIds((p) => (p.length > 0 ? p : [prev]));
    }
  }, [periodos]);

  const mergeCarrerasMontos = (
    items: Array<{
      periodoNombre: string;
      carreras: Array<{
        carrera_id: number;
        carrera_nombre: string;
        total_recaudado: number;
        total_proyectado: number;
        total_deuda: number;
      }>;
    }>
  ): CarreraMontoItem[] => {
    const map = new Map<number, CarreraMontoItem>();
    for (const { periodoNombre, carreras } of items) {
      for (const c of carreras) {
        const prev = map.get(c.carrera_id);
        if (!prev) {
          map.set(c.carrera_id, {
            carrera_id: c.carrera_id,
            carrera_nombre: c.carrera_nombre,
            total_recaudado: Number(c.total_recaudado || 0),
            total_proyectado: Number(c.total_proyectado || 0),
            total_deuda: Number(c.total_deuda || 0),
            periodos_nombres: periodoNombre ? [periodoNombre] : [],
          });
        } else {
          prev.total_recaudado += Number(c.total_recaudado || 0);
          prev.total_proyectado += Number(c.total_proyectado || 0);
          prev.total_deuda += Number(c.total_deuda || 0);
          if (periodoNombre && !prev.periodos_nombres.includes(periodoNombre)) {
            prev.periodos_nombres.push(periodoNombre);
          }
        }
      }
    }
    return Array.from(map.values())
      .map((c) => ({
        ...c,
        total_recaudado: Number(c.total_recaudado.toFixed(2)),
        total_proyectado: Number(c.total_proyectado.toFixed(2)),
        total_deuda: Number(c.total_deuda.toFixed(2)),
      }))
      .sort(
        (a, b) =>
          b.total_recaudado - a.total_recaudado ||
          a.carrera_nombre.localeCompare(b.carrera_nombre)
      );
  };

  useEffect(() => {
    if (comp1PeriodoIds.length > 0) {
      setLoadingComp1(true);
      Promise.all(
        comp1PeriodoIds.map((pid) =>
          fetchReporteCierreGestion(pid).then((r) => ({
            periodoNombre:
              periodos.find((p) => p.periodo_id === pid)?.nombre ||
              r.periodo?.nombre ||
              `Período ${pid}`,
            carreras: r.resumen_carreras || [],
          }))
        )
      )
        .then((res) => {
          const merged = mergeCarrerasMontos(res);
          setComp1Carreras(merged);
          setComp1CheckedIds(merged.map((c) => c.carrera_id));
        })
        .catch(() => {
          setComp1Carreras([]);
          setComp1CheckedIds([]);
        })
        .finally(() => setLoadingComp1(false));
    } else {
      setComp1Carreras([]);
      setComp1CheckedIds([]);
    }
  }, [comp1PeriodoIds, periodos]);

  useEffect(() => {
    if (comp2PeriodoIds.length > 0) {
      setLoadingComp2(true);
      Promise.all(
        comp2PeriodoIds.map((pid) =>
          fetchReporteCierreGestion(pid).then((r) => ({
            periodoNombre:
              periodos.find((p) => p.periodo_id === pid)?.nombre ||
              r.periodo?.nombre ||
              `Período ${pid}`,
            carreras: r.resumen_carreras || [],
          }))
        )
      )
        .then((res) => {
          const merged = mergeCarrerasMontos(res);
          setComp2Carreras(merged);
          setComp2CheckedIds(merged.map((c) => c.carrera_id));
        })
        .catch(() => {
          setComp2Carreras([]);
          setComp2CheckedIds([]);
        })
        .finally(() => setLoadingComp2(false));
    } else {
      setComp2Carreras([]);
      setComp2CheckedIds([]);
    }
  }, [comp2PeriodoIds, periodos]);

  const comp1DataFiltrada = useMemo(
    () => comp1Carreras.filter((c) => comp1CheckedIds.includes(c.carrera_id)),
    [comp1Carreras, comp1CheckedIds]
  );

  const comp2DataFiltrada = useMemo(
    () => comp2Carreras.filter((c) => comp2CheckedIds.includes(c.carrera_id)),
    [comp2Carreras, comp2CheckedIds]
  );

  const handleExportPdf = () => {
    const win = window.open("", "_blank", "width=1200,height=800");
    if (!win) return;
    const wrapSvgLabel = (label: string, maxLength: number) => {
      const lines: string[] = [];
      let line = "";
      for (const word of label.trim().split(/\s+/).filter(Boolean)) {
        const parts = word.match(new RegExp(`.{1,${maxLength}}`, "g")) || [word];
        for (const part of parts) {
          if (line && `${line} ${part}`.length > maxLength) {
            lines.push(line);
            line = part;
          } else {
            line = line ? `${line} ${part}` : part;
          }
        }
      }
      if (line) lines.push(line);
      return lines.length > 0 ? lines : [""];
    };
    const renderTabla = (
      titulo: string,
      rows: CarreraMontoItem[],
      colorBar: string
    ) => {
      const rec = rows.reduce((s, x) => s + Number(x.total_recaudado || 0), 0);
      const proy = rows.reduce((s, x) => s + Number(x.total_proyectado || 0), 0);
      const deu = rows.reduce((s, x) => s + Number(x.total_deuda || 0), 0);
      const pct = proy > 0 ? ((rec / proy) * 100).toFixed(1) : "0.0";
      const maxVal = Math.max(1, ...rows.map((r) => Number(r.total_recaudado || 0)));
      const barW =
        rows.length > 0 ? Math.min(48, Math.floor(420 / rows.length) - 10) : 36;
      const svgW = Math.max(440, rows.length * (barW + 18) + 40);
      const labelsPorCarrera = rows.map((r) => wrapSvgLabel(r.carrera_nombre || "", 10));
      const svgH =
        Math.max(175, 143 + Math.max(1, ...labelsPorCarrera.map((lines) => lines.length)) * 10 + 5);
      const barsSvg = rows
        .map((r, i) => {
          const v = Number(r.total_recaudado || 0);
          const h = Math.round((v / maxVal) * 110);
          const x = 28 + i * (barW + 18);
          const y = 128 - h;
          const labelLines = labelsPorCarrera[i]
            .map(
              (line, lineIndex) =>
                `<tspan x="${x + barW / 2}" dy="${lineIndex === 0 ? 0 : 10}">${line.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")}</tspan>`
            )
            .join("");
          return `
            <rect x="${x}" y="${y}" width="${barW}" height="${h}" rx="4" fill="${i % 2 === 0 ? colorBar : "#1e3a5f"}" />
            <text x="${x + barW / 2}" y="${y - 4}" text-anchor="middle" font-size="9" font-weight="700" fill="#0f172a">${v.toLocaleString("es-BO")}</text>
            <text x="${x + barW / 2}" y="144" text-anchor="middle" font-size="8" font-weight="600" fill="#475569">${labelLines}</text>
          `;
        })
        .join("");
      const trs = rows
        .map(
          (r) =>
            `<tr><td style="font-weight:600">${r.carrera_nombre}</td><td style="text-align:right;font-weight:800;color:#059669">${fmtBs(r.total_recaudado)}</td><td style="text-align:right">${fmtBs(r.total_proyectado)}</td><td style="text-align:right;color:#dc2626">${fmtBs(r.total_deuda)}</td></tr>`
        )
        .join("");
      return `
        <div style="flex:1;border:1px solid #cbd5e1;border-radius:12px;padding:12px;background:#fff">
          <div style="display:flex;justify-content:space-between;align-items:center;border-bottom:2px solid ${colorBar};padding-bottom:6px;margin-bottom:10px">
            <h2 style="font-size:13px;margin:0;color:#1e3a5f">${titulo}</h2>
            <span style="font-size:10px;font-weight:700;color:${colorBar}">${rows.length} carrera(s)</span>
          </div>
          <div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:8px;padding:8px;margin-bottom:10px;text-align:center">
            <svg width="100%" height="${svgH}" viewBox="0 0 ${svgW} ${svgH}" preserveAspectRatio="xMidYMid meet">
              <line x1="20" y1="128" x2="${svgW - 10}" y2="128" stroke="#cbd5e1" stroke-width="1" />
              ${barsSvg || `<text x="${svgW / 2}" y="80" text-anchor="middle" font-size="11" fill="#94a3b8">Sin datos</text>`}
            </svg>
          </div>
          <div style="display:grid;grid-template-columns:repeat(4,1fr);gap:6px;margin-bottom:10px;font-size:10px">
            <div style="background:#ecfdf5;padding:6px 8px;border-radius:6px"><div style="color:#059669;font-weight:700;font-size:8px">RECAUDADO</div><div style="font-size:12px;font-weight:900;color:#047857">${fmtBs(rec)}</div></div>
            <div style="background:#f1f5f9;padding:6px 8px;border-radius:6px"><div style="color:#64748b;font-weight:700;font-size:8px">PROYECTADO</div><div style="font-size:12px;font-weight:900">${fmtBs(proy)}</div></div>
            <div style="background:#fef2f2;padding:6px 8px;border-radius:6px"><div style="color:#dc2626;font-weight:700;font-size:8px">SALDO DEUDA</div><div style="font-size:12px;font-weight:900;color:#b91c1c">${fmtBs(deu)}</div></div>
            <div style="background:#eff6ff;padding:6px 8px;border-radius:6px"><div style="color:#0284c7;font-weight:700;font-size:8px">EFICACIA</div><div style="font-size:12px;font-weight:900;color:#0369a1">${pct}%</div></div>
          </div>
          <table style="width:100%;border-collapse:collapse;font-size:10px">
            <thead><tr style="background:#f8fafc"><th style="text-align:left;border-bottom:1px solid #cbd5e1;padding:5px">Carrera</th><th style="text-align:right;border-bottom:1px solid #cbd5e1;padding:5px">Recaudado</th><th style="text-align:right;border-bottom:1px solid #cbd5e1;padding:5px">Proyectado</th><th style="text-align:right;border-bottom:1px solid #cbd5e1;padding:5px">Deuda</th></tr></thead>
            <tbody>${trs || "<tr><td colspan='4' style='text-align:center;padding:8px'>Sin datos</td></tr>"}</tbody>
          </table>
        </div>`;
    };
    win.document.write(`<!doctype html><html><head><title>Comparativa Financiera de Montos</title>
      <style>@page{size:landscape;margin:10mm}*{box-sizing:border-box;-webkit-print-color-adjust:exact;print-color-adjust:exact}body{font-family:Arial,sans-serif;color:#0f172a;margin:0;background:#f8fafc}td{padding:4px 5px;border-bottom:1px solid #f1f5f9}</style>
    </head><body>
      <div style="background:#1e3a5f;color:#fff;padding:12px 16px;border-radius:10px;margin-bottom:12px;display:flex;justify-content:space-between;align-items:center;border-bottom:3px solid #ea580c">
        <div>
          <h1 style="font-size:15px;margin:0;letter-spacing:0.04em">TECBA — COMPARATIVA DE MONTOS POR CARRERA Y PERÍODO</h1>
          <p style="font-size:10px;color:#cbd5e1;margin:2px 0 0">Reporte Comparativo de Cajas</p>
        </div>
        <div style="font-size:10px;color:#e2e8f0">Emisión: ${new Date().toLocaleString("es-BO")}</div>
      </div>
      <div style="display:flex;gap:14px">${renderTabla("Gráfica Comparativa 1", comp1DataFiltrada, "#ea580c")}${renderTabla("Gráfica Comparativa 2", comp2DataFiltrada, "#0d9488")}</div>
      <script>window.onload=()=>{window.print();}</script>
    </body></html>`);
    win.document.close();
  };

  const renderPanel = (
    idx: 1 | 2,
    periodoIds: number[],
    setPeriodoIds: React.Dispatch<React.SetStateAction<number[]>>,
    carreras: CarreraMontoItem[],
    checkedIds: number[],
    setCheckedIds: React.Dispatch<React.SetStateAction<number[]>>,
    dataFiltrada: CarreraMontoItem[],
    loading: boolean
  ) => {
    const accent = idx === 1 ? NARANJA : AZUL;
    const totalRecaudado = dataFiltrada.reduce((s, x) => s + Number(x.total_recaudado || 0), 0);
    const totalProyectado = dataFiltrada.reduce((s, x) => s + Number(x.total_proyectado || 0), 0);
    const totalDeuda = dataFiltrada.reduce((s, x) => s + Number(x.total_deuda || 0), 0);
    const eficacia = totalProyectado > 0 ? ((totalRecaudado / totalProyectado) * 100).toFixed(1) : "0.0";

    return (
      <div
        style={{
          border: "1px solid #e2e8f0",
          borderRadius: 16,
          padding: 16,
          background: "#fafbfc",
          display: "flex",
          flexDirection: "column",
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            marginBottom: 12,
            paddingBottom: 8,
            borderBottom: "1px solid #e2e8f0",
          }}
        >
          <span
            style={{
              fontSize: 13,
              fontWeight: 900,
              color: AZUL,
              display: "flex",
              alignItems: "center",
              gap: 6,
            }}
          >
            <BarChart2 size={16} color={accent} /> Gráfica Comparativa {idx}
          </span>
          <span
            style={{
              fontSize: 11,
              fontWeight: 800,
              color: accent,
              background: idx === 1 ? "#fff7ed" : "#eff6ff",
              padding: "2px 8px",
              borderRadius: 8,
              border: `1px solid ${idx === 1 ? "#fed7aa" : "#bfdbfe"}`,
            }}
          >
            {periodoIds.length === 0
              ? "Seleccionar Período"
              : periodoIds.length === 1
                ? periodos.find((p) => p.periodo_id === periodoIds[0])?.nombre || "1 período"
                : `${periodoIds.length} períodos seleccionados`}
          </span>
        </div>

        {/* 1. Período Académico con Checks */}
        <div style={{ marginBottom: 12 }}>
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              marginBottom: 6,
            }}
          >
            <label
              style={{
                fontSize: 10.5,
                fontWeight: 800,
                textTransform: "uppercase",
                color: "#64748b",
                letterSpacing: "0.05em",
              }}
            >
              1. Período Académico ({periodoIds.length} seleccionados):
            </label>
            {periodos.length > 1 && (
              <div style={{ display: "flex", gap: 8 }}>
                <button
                  type="button"
                  onClick={() => setPeriodoIds(periodos.map((p) => p.periodo_id))}
                  style={{
                    border: "none",
                    background: "none",
                    color: AZUL,
                    fontSize: 10,
                    fontWeight: 700,
                    cursor: "pointer",
                    textDecoration: "underline",
                  }}
                >
                  Marcar todos
                </button>
                <span style={{ color: "#cbd5e1", fontSize: 10 }}>·</span>
                <button
                  type="button"
                  onClick={() => setPeriodoIds([])}
                  style={{
                    border: "none",
                    background: "none",
                    color: "#64748b",
                    fontSize: 10,
                    fontWeight: 700,
                    cursor: "pointer",
                    textDecoration: "underline",
                  }}
                >
                  Limpiar
                </button>
              </div>
            )}
          </div>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
            {periodos.map((p) => {
              const isSelected = periodoIds.includes(p.periodo_id);
              return (
                <button
                  key={`comp${idx}-p-${p.periodo_id}`}
                  type="button"
                  onClick={() =>
                    setPeriodoIds((prev) =>
                      prev.includes(p.periodo_id)
                        ? prev.filter((id) => id !== p.periodo_id)
                        : [...prev, p.periodo_id]
                    )
                  }
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: 6,
                    padding: "5px 10px",
                    borderRadius: 20,
                    fontSize: 11,
                    fontWeight: isSelected ? 800 : 600,
                    border: isSelected ? `2px solid ${accent}` : "1px solid #cbd5e1",
                    background: isSelected ? (idx === 1 ? "#fff7ed" : "#eff6ff") : "#fff",
                    color: isSelected ? accent : "#475569",
                    cursor: "pointer",
                    transition: "all 0.15s ease",
                  }}
                >
                  <span
                    style={{
                      width: 14,
                      height: 14,
                      borderRadius: 4,
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      background: isSelected ? accent : "#f1f5f9",
                      color: isSelected ? "#fff" : "transparent",
                      border: isSelected ? "none" : "1px solid #94a3b8",
                    }}
                  >
                    <Check size={10} strokeWidth={3} />
                  </span>
                  {p.nombre} {p.actual ? "★" : ""}
                  {!p.activo && (
                    <span
                      style={{
                        fontSize: 9,
                        fontWeight: 800,
                        padding: "1px 6px",
                        borderRadius: 10,
                        background: "#f1f5f9",
                        color: "#64748b",
                        border: "1px solid #cbd5e1",
                      }}
                    >
                      Cerrado
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* 2. Carreras del Período con Checkboxes */}
        <div style={{ marginBottom: 14 }}>
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              marginBottom: 6,
            }}
          >
            <label
              style={{
                fontSize: 10.5,
                fontWeight: 800,
                textTransform: "uppercase",
                color: "#64748b",
                letterSpacing: "0.05em",
              }}
            >
              2. Carreras del Período ({checkedIds.length} seleccionadas):
            </label>
            {carreras.length > 0 && (
              <div style={{ display: "flex", gap: 8 }}>
                <button
                  type="button"
                  onClick={() => setCheckedIds(carreras.map((c) => c.carrera_id))}
                  style={{
                    border: "none",
                    background: "none",
                    color: AZUL,
                    fontSize: 10,
                    fontWeight: 700,
                    cursor: "pointer",
                    textDecoration: "underline",
                  }}
                >
                  Marcar todas
                </button>
                <span style={{ color: "#cbd5e1", fontSize: 10 }}>·</span>
                <button
                  type="button"
                  onClick={() => setCheckedIds([])}
                  style={{
                    border: "none",
                    background: "none",
                    color: "#64748b",
                    fontSize: 10,
                    fontWeight: 700,
                    cursor: "pointer",
                    textDecoration: "underline",
                  }}
                >
                  Desmarcar
                </button>
              </div>
            )}
          </div>

          {loading ? (
            <div style={{ fontSize: 11, color: "#94a3b8", padding: "6px 0" }}>
              <Loader2
                size={12}
                style={{ animation: "spin 1s linear infinite", display: "inline-block", marginRight: 6 }}
              />
              Cargando montos de carreras...
            </div>
          ) : carreras.length === 0 ? (
            <div
              style={{
                fontSize: 11,
                color: "#94a3b8",
                padding: "8px 12px",
                background: "#fff",
                borderRadius: 8,
                border: "1px dashed #cbd5e1",
              }}
            >
              No se encontraron montos registrados en los períodos seleccionados.
            </div>
          ) : (
            <div
              style={{
                display: "flex",
                flexWrap: "wrap",
                gap: 6,
                maxHeight: 110,
                overflowY: "auto",
                padding: "4px",
              }}
            >
              {carreras.map((c) => {
                const isChecked = checkedIds.includes(c.carrera_id);
                return (
                  <label
                    key={`comp${idx}-c-${c.carrera_id}`}
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      gap: 6,
                      padding: "4px 8px",
                      borderRadius: 8,
                      background: isChecked ? "#fff" : "#f1f5f9",
                      border: isChecked ? `1px solid ${accent}` : "1px solid #e2e8f0",
                      fontSize: 10.5,
                      fontWeight: isChecked ? 700 : 500,
                      color: isChecked ? "#0f172a" : "#64748b",
                      cursor: "pointer",
                      userSelect: "none",
                    }}
                  >
                    <input
                      type="checkbox"
                      checked={isChecked}
                      onChange={(e) => {
                        if (e.target.checked) {
                          setCheckedIds((prev) => [...prev, c.carrera_id]);
                        } else {
                          setCheckedIds((prev) => prev.filter((id) => id !== c.carrera_id));
                        }
                      }}
                      style={{ accentColor: accent, cursor: "pointer" }}
                    />
                    <span>{c.carrera_nombre}</span>
                    <span
                      style={{
                        background: isChecked ? "#ecfdf5" : "#e2e8f0",
                        color: isChecked ? "#059669" : "#64748b",
                        padding: "1px 5px",
                        borderRadius: 10,
                        fontSize: 9.5,
                        fontWeight: 800,
                      }}
                    >
                      {fmtBs(c.total_recaudado)}
                    </span>
                  </label>
                );
              })}
            </div>
          )}
        </div>

        {/* Gráfica de Barras de Montos */}
        <div
          style={{
            flex: 1,
            minHeight: 250,
            width: "100%",
            background: "#fff",
            borderRadius: 12,
            padding: 8,
            border: "1px solid #f1f5f9",
          }}
        >
          {loading ? (
            <div
              style={{
                height: 220,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                color: "#94a3b8",
                fontSize: 11,
              }}
            >
              <Loader2
                size={16}
                style={{ animation: "spin 1s linear infinite", marginRight: 6 }}
              />{" "}
              Cargando montos...
            </div>
          ) : dataFiltrada.length === 0 ? (
            <div
              style={{
                height: 220,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                color: "#94a3b8",
                fontSize: 11,
                textAlign: "center",
                padding: 12,
              }}
            >
              Marca al menos una carrera con el check para visualizar sus montos.
            </div>
          ) : (
            <ResponsiveContainer width="100%" height={230}>
              <BarChart
                data={dataFiltrada}
                margin={{ top: 10, right: 10, left: 0, bottom: 40 }}
              >
                <XAxis
                  dataKey="carrera_nombre"
                  interval={0}
                  angle={-25}
                  textAnchor="end"
                  tick={{ fontSize: 9, fill: "#475569" }}
                  height={50}
                />
                <YAxis tick={{ fontSize: 10, fill: "#64748b" }} />
                <RechartsTooltip
                  formatter={(val: any, _name: any, item: any) => [
                    `${fmtBs(Number(val))} (Proyectado: ${fmtBs(item.payload.total_proyectado)}, Deuda: ${fmtBs(item.payload.total_deuda)})`,
                    "Recaudado",
                  ]}
                  labelFormatter={(l: any, payload: any) => {
                    const pList = payload?.[0]?.payload?.periodos_nombres as
                      | string[]
                      | undefined;
                    return (
                      <div>
                        <div style={{ fontWeight: 800 }}>Carrera: {l}</div>
                        {pList && pList.length > 0 && (
                          <div
                            style={{
                              fontSize: 11,
                              color: "#0284c7",
                              fontWeight: 700,
                              marginTop: 2,
                            }}
                          >
                            Período Académico: {pList.join(", ")}
                          </div>
                        )}
                      </div>
                    );
                  }}
                  contentStyle={{
                    borderRadius: 10,
                    fontSize: 11,
                    border: "1px solid #e2e8f0",
                  }}
                />
                <Bar dataKey="total_recaudado" radius={[6, 6, 0, 0]}>
                  {dataFiltrada.map((entry, i) => (
                    <Cell
                      key={`cell-cajera-${idx}-${entry.carrera_id}`}
                      fill={BAR_COLORS[(i + (idx === 1 ? 0 : 3)) % BAR_COLORS.length]}
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>

        {/* Tarjetas de Montos */}
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(120px, 1fr))",
            gap: 8,
            marginTop: 12,
            paddingTop: 10,
            borderTop: "1px solid #e2e8f0",
          }}
        >
          <div style={{ background: "#fff", borderRadius: 10, padding: "8px 10px", border: "1px solid #d1fae5" }}>
            <div style={{ fontSize: 10, fontWeight: 700, color: "#059669", textTransform: "uppercase" }}>Total Recaudado</div>
            <div style={{ fontSize: 14, fontWeight: 900, color: "#047857" }}>{fmtBs(totalRecaudado)}</div>
          </div>
          <div style={{ background: "#fff", borderRadius: 10, padding: "8px 10px", border: "1px solid #e2e8f0" }}>
            <div style={{ fontSize: 10, fontWeight: 700, color: "#64748b", textTransform: "uppercase" }}>Proyectado Total</div>
            <div style={{ fontSize: 14, fontWeight: 900, color: "#0f172a" }}>{fmtBs(totalProyectado)}</div>
          </div>
          <div style={{ background: "#fff", borderRadius: 10, padding: "8px 10px", border: "1px solid #fecaca" }}>
            <div style={{ fontSize: 10, fontWeight: 700, color: "#dc2626", textTransform: "uppercase" }}>Saldo / Deuda</div>
            <div style={{ fontSize: 14, fontWeight: 900, color: "#b91c1c" }}>{fmtBs(totalDeuda)}</div>
          </div>
          <div style={{ background: "#fff", borderRadius: 10, padding: "8px 10px", border: "1px solid #bae6fd" }}>
            <div style={{ fontSize: 10, fontWeight: 700, color: "#0284c7", textTransform: "uppercase" }}>Eficacia Cobro</div>
            <div style={{ fontSize: 14, fontWeight: 900, color: "#0369a1" }}>{eficacia}%</div>
          </div>
        </div>

        {dataFiltrada.length > 0 && (
          <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginTop: 8 }}>
            {dataFiltrada.map((c) => (
              <span
                key={`chip-${idx}-${c.carrera_nombre}`}
                style={{
                  fontSize: 11,
                  fontWeight: 700,
                  background: "#fff",
                  border: "1px solid #e2e8f0",
                  borderRadius: 8,
                  padding: "4px 8px",
                  color: "#334155",
                }}
              >
                {c.carrera_nombre}: <strong style={{ color: "#059669" }}>{fmtBs(c.total_recaudado)}</strong>
              </span>
            ))}
          </div>
        )}
      </div>
    );
  };

  return (
    <div
      style={{
        background: "#fff",
        borderRadius: 16,
        padding: "20px 24px",
        border: "1px solid #f1f5f9",
        boxShadow: "0 2px 10px rgba(0,0,0,0.04)",
      }}
    >
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          flexWrap: "wrap",
          gap: 10,
          marginBottom: 16,
        }}
      >
        <div>
          <span
            style={{
              background: NARANJA,
              color: "#fff",
              fontSize: 10,
              fontWeight: 800,
              padding: "2px 8px",
              borderRadius: 6,
              textTransform: "uppercase",
              letterSpacing: "0.06em",
            }}
          >
            Comparativa de Montos
          </span>
          <h3
            style={{
              margin: "6px 0 0",
              fontSize: 16,
              fontWeight: 900,
              color: AZUL,
              textTransform: "uppercase",
              letterSpacing: "0.08em",
            }}
          >
            Comparativa de Montos por Carrera y Período
          </h3>
          <p style={{ margin: "3px 0 0", fontSize: 12, color: "#64748b" }}>
            Compara los montos recaudados, proyectados y saldos pendientes entre uno o más períodos académicos con filtros tipo check.
          </p>
        </div>

        <button
          type="button"
          onClick={handleExportPdf}
          style={{
            background: "#0d9488",
            color: "#fff",
            border: "none",
            borderRadius: 10,
            padding: "8px 14px",
            fontSize: 12,
            fontWeight: 800,
            cursor: "pointer",
          }}
        >
          Exportar PDF (Horizontal)
        </button>
      </div>

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(440px, 1fr))",
          gap: 20,
        }}
      >
        {renderPanel(
          1,
          comp1PeriodoIds,
          setComp1PeriodoIds,
          comp1Carreras,
          comp1CheckedIds,
          setComp1CheckedIds,
          comp1DataFiltrada,
          loadingComp1
        )}
        {renderPanel(
          2,
          comp2PeriodoIds,
          setComp2PeriodoIds,
          comp2Carreras,
          comp2CheckedIds,
          setComp2CheckedIds,
          comp2DataFiltrada,
          loadingComp2
        )}
      </div>
    </div>
  );
}
