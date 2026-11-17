import {
  BarChart2,
  BookOpen,
  ChevronDown,
  PieChart,
  TrendingUp,
} from "lucide-react";
import { useState } from "react";
import type {
  EstudianteCarreraGraficaItem,
  EvolucionPeriodoItem,
  ModalidadDistribucionItem,
  TopMateriaInscripcionItem,
} from "../../types/api";

function fmt(n: number) {
  return n.toLocaleString("es-BO");
}

/** Convierte texto a Title Case cuidando artículos y preposiciones */
function toTitleCase(str: string): string {
  if (!str) return "";
  return str
    .toLowerCase()
    .split(" ")
    .filter(Boolean)
    .map((word) => {
      if (["de", "en", "y", "la", "el", "los", "las", "del", "al", "para"].includes(word)) {
        return word;
      }
      return word.charAt(0).toUpperCase() + word.slice(1);
    })
    .join(" ");
}

/** Formatea nombres de carreras largos en 2 líneas legibles que nunca se solapan */
function getCarreraDisplayLines(rawName: string): { line1: string; line2?: string } {
  const clean = toTitleCase(rawName);

  if (clean.toLowerCase().includes("administración") && clean.toLowerCase().includes("empresas")) {
    return { line1: "Administración", line2: "de Empresas" };
  }
  if (clean.toLowerCase().includes("comercio") && clean.toLowerCase().includes("internacional")) {
    return { line1: "Comercio", line2: "Internacional" };
  }
  if (clean.toLowerCase().includes("comunicación") || clean.toLowerCase().includes("comunicacion")) {
    return { line1: "Comunicación", line2: "en Plataformas" };
  }
  if (clean.toLowerCase().includes("construcción") || clean.toLowerCase().includes("construccion")) {
    return { line1: "Construcción", line2: "Civil" };
  }
  if (clean.toLowerCase().includes("automática") || clean.toLowerCase().includes("automatica")) {
    return { line1: "Automática", line2: "Industrial" };
  }
  if (clean.toLowerCase().includes("informática") || clean.toLowerCase().includes("informatica")) {
    return { line1: "Informática", line2: "Industrial" };
  }
  if (clean.toLowerCase().includes("contaduría") || clean.toLowerCase().includes("contaduria")) {
    return { line1: "Contaduría", line2: "General" };
  }
  if (clean.toLowerCase().includes("sistemas")) {
    return { line1: "Ingeniería", line2: "de Sistemas" };
  }
  if (clean.toLowerCase().includes("marketing") || clean.toLowerCase().includes("mercadotecnia")) {
    return { line1: "Marketing", line2: "y Publicidad" };
  }
  if (clean.toLowerCase().includes("diseño") || clean.toLowerCase().includes("diseno")) {
    return { line1: "Diseño", line2: "Gráfico" };
  }
  if (clean.toLowerCase().includes("gastronomía") || clean.toLowerCase().includes("gastronomia")) {
    return { line1: "Gastronomía", line2: "y Culinaria" };
  }
  if (clean.toLowerCase().includes("enfermería") || clean.toLowerCase().includes("enfermeria")) {
    return { line1: "Enfermería", line2: "General" };
  }

  // Partición genérica equilibrada
  const words = clean.split(" ");
  if (words.length <= 1) {
    return { line1: words[0].slice(0, 14) };
  }
  if (words.length === 2) {
    return { line1: words[0], line2: words[1] };
  }
  const mid = Math.ceil(words.length / 2);
  const l1 = words.slice(0, mid).join(" ");
  const l2 = words.slice(mid).join(" ");
  return {
    line1: l1.length > 15 ? l1.slice(0, 14) + "." : l1,
    line2: l2.length > 15 ? l2.slice(0, 14) + "." : l2,
  };
}

/* ─────────────────────────────────────────────────────────────
   1. Gráfica de Líneas: Evolución de matrículas por período
   ───────────────────────────────────────────────────────────── */
interface EvolucionChartProps {
  items: EvolucionPeriodoItem[];
}

export function EvolucionMatriculasChart({ items }: EvolucionChartProps) {
  const [hoverIndex, setHoverIndex] = useState<number | null>(null);

  const displayItems = items.length > 0 ? items : [];
  const maxValRaw = Math.max(...displayItems.map((d) => d.total_matriculas), 0);

  // Escala Y adaptativa inteligente
  let maxVal = 10;
  let yTicks = [0, 3, 5, 8, 10];
  if (maxValRaw <= 3) {
    maxVal = 4;
    yTicks = [0, 1, 2, 3, 4];
  } else if (maxValRaw <= 6) {
    maxVal = 6;
    yTicks = [0, 2, 4, 6];
  } else if (maxValRaw <= 10) {
    maxVal = 10;
    yTicks = [0, 2, 5, 8, 10];
  } else if (maxValRaw <= 50) {
    maxVal = 50;
    yTicks = [0, 15, 30, 40, 50];
  } else {
    maxVal = Math.ceil(maxValRaw / 50) * 50;
    yTicks = [0, Math.round(maxVal * 0.25), Math.round(maxVal * 0.5), Math.round(maxVal * 0.75), maxVal];
  }

  // Dimensiones SVG
  const width = 500;
  const height = 230;
  const pTop = 28;
  const pBottom = 42;
  const pLeft = 40;
  const pRight = 30;

  const chartW = width - pLeft - pRight;
  const chartH = height - pTop - pBottom;

  // Puntos calculados
  const points = displayItems.map((item, idx) => {
    const x =
      displayItems.length === 1
        ? pLeft + chartW / 2
        : pLeft + (idx / (displayItems.length - 1)) * chartW;
    const y = pTop + chartH - (item.total_matriculas / Math.max(maxVal, 1)) * chartH;
    return { x, y, item, idx };
  });

  // Generación de línea suave Bezier
  const linePath =
    points.length === 0
      ? ""
      : points.length === 1
      ? `M ${points[0].x - 35} ${points[0].y} L ${points[0].x + 35} ${points[0].y}`
      : points.reduce((acc, pt, i) => {
          if (i === 0) return `M ${pt.x} ${pt.y}`;
          const prev = points[i - 1];
          const cx1 = prev.x + (pt.x - prev.x) / 2;
          const cy1 = prev.y;
          const cx2 = prev.x + (pt.x - prev.x) / 2;
          const cy2 = pt.y;
          return `${acc} C ${cx1} ${cy1}, ${cx2} ${cy2}, ${pt.x} ${pt.y}`;
        }, "");

  const areaPath =
    points.length === 0
      ? ""
      : `${linePath} L ${points[points.length - 1].x} ${pTop + chartH} L ${points[0].x} ${pTop + chartH} Z`;

  return (
    <div className="app-card flex flex-col justify-between overflow-hidden shadow-[0_2px_10px_rgba(0,0,0,0.03)] border border-slate-100 rounded-2xl bg-white">
      <div className="app-card-head flex items-center justify-between border-b border-slate-100 px-4 py-3 bg-white">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-orange-50 text-[#dc661f]">
            <TrendingUp size={17} />
          </div>
          <div>
            <h2 className="text-[14px] font-bold text-slate-800">Evolución de matrículas por período</h2>
            <p className="text-[11px] text-slate-400">Tendencia histórica de inscripciones</p>
          </div>
        </div>

        <span className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50/80 px-2.5 py-1 text-[11px] font-semibold text-slate-600 shadow-2xs">
          Últimos {displayItems.length || 6} períodos
          <ChevronDown size={12} className="text-slate-400" />
        </span>
      </div>

      <div className="p-3">
        {displayItems.length === 0 ? (
          <div className="flex h-[200px] flex-col items-center justify-center text-center text-slate-400">
            <TrendingUp size={26} className="mb-2 opacity-30" />
            <p className="text-xs font-medium">No hay registros de períodos anteriores</p>
          </div>
        ) : (
          <div className="relative w-full">
            <svg
              viewBox={`0 0 ${width} ${height}`}
              className="h-[210px] w-full overflow-visible"
              preserveAspectRatio="none"
            >
              <defs>
                <linearGradient id="evolucionGradient" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#f97316" stopOpacity="0.32" />
                  <stop offset="70%" stopColor="#f97316" stopOpacity="0.08" />
                  <stop offset="100%" stopColor="#f97316" stopOpacity="0.0" />
                </linearGradient>
              </defs>

              {/* Guías horizontales de fondo */}
              {yTicks.map((tick) => {
                const y = pTop + chartH - (tick / Math.max(maxVal, 1)) * chartH;
                return (
                  <g key={tick}>
                    <line
                      x1={pLeft}
                      y1={y}
                      x2={width - pRight}
                      y2={y}
                      stroke="#f1f5f9"
                      strokeWidth="1.2"
                      strokeDasharray={tick === 0 ? "none" : "3 3"}
                    />
                    <text
                      x={pLeft - 8}
                      y={y + 3.5}
                      textAnchor="end"
                      fontSize="9.5"
                      fontWeight="500"
                      fill="#94a3b8"
                    >
                      {tick}
                    </text>
                  </g>
                );
              })}

              {/* Área degradada */}
              {areaPath && <path d={areaPath} fill="url(#evolucionGradient)" />}

              {/* Línea principal vibrante */}
              {linePath && (
                <path
                  d={linePath}
                  fill="none"
                  stroke="#ea580c"
                  strokeWidth="3"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              )}

              {/* Puntos de datos interactivos */}
              {points.map((pt) => {
                const isHovered = hoverIndex === pt.idx;
                return (
                  <g
                    key={pt.item.periodo_id}
                    onMouseEnter={() => setHoverIndex(pt.idx)}
                    onMouseLeave={() => setHoverIndex(null)}
                    className="cursor-pointer"
                  >
                    <title>{`${pt.item.codigo || pt.item.nombre}: ${pt.item.total_matriculas} matrículas`}</title>

                    {/* Aura exterior suave */}
                    <circle
                      cx={pt.x}
                      cy={pt.y}
                      r={isHovered ? 9 : 6}
                      fill="#ea580c"
                      opacity={isHovered ? 0.25 : 0.15}
                      className="transition-all duration-150"
                    />

                    {/* Círculo central */}
                    <circle
                      cx={pt.x}
                      cy={pt.y}
                      r={isHovered ? 5.5 : 4}
                      fill="#ffffff"
                      stroke="#ea580c"
                      strokeWidth={isHovered ? 3 : 2.5}
                      className="transition-all duration-150"
                    />

                    {/* Valor sobre el punto */}
                    <text
                      x={pt.x}
                      y={pt.y - 10}
                      textAnchor="middle"
                      fontSize="11"
                      fontWeight="800"
                      fill="#ea580c"
                    >
                      {pt.item.total_matriculas}
                    </text>

                    {/* Etiqueta del período en el eje X */}
                    <text
                      x={pt.x}
                      y={pTop + chartH + 18}
                      textAnchor="middle"
                      fontSize="10"
                      fontWeight={isHovered ? "700" : "600"}
                      fill={isHovered ? "#0f172a" : "#64748b"}
                    >
                      {pt.item.codigo || pt.item.nombre}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>
        )}
      </div>
    </div>
  );
}

/* ─────────────────────────────────────────────────────────────
   2. Gráfica de Barras Verticales: Estudiantes por carrera
   (Totalmente legibles, en 2 líneas, sin solapamientos)
   ───────────────────────────────────────────────────────────── */
interface EstudiantesCarreraChartProps {
  items: EstudianteCarreraGraficaItem[];
}

export function EstudiantesCarreraChart({ items }: EstudiantesCarreraChartProps) {
  const [hoverIndex, setHoverIndex] = useState<number | null>(null);

  // Limitamos estrictamente a 5 carreras principales para darles espacio y claridad total
  const displayItems = items.slice(0, 5);
  const maxValRaw = Math.max(...displayItems.map((d) => d.total_estudiantes), 0);

  // Escala Y adaptativa: si los números son pequeños (ej: 2, 1, 1), no escala a 10 sino a 3 o 4
  let maxVal = 10;
  let yTicks = [0, 3, 5, 8, 10];
  if (maxValRaw <= 2) {
    maxVal = 3;
    yTicks = [0, 1, 2, 3];
  } else if (maxValRaw <= 4) {
    maxVal = 4;
    yTicks = [0, 1, 2, 3, 4];
  } else if (maxValRaw <= 6) {
    maxVal = 6;
    yTicks = [0, 2, 4, 6];
  } else if (maxValRaw <= 10) {
    maxVal = 10;
    yTicks = [0, 2, 5, 8, 10];
  } else if (maxValRaw <= 50) {
    maxVal = 50;
    yTicks = [0, 15, 30, 40, 50];
  } else {
    maxVal = Math.ceil(maxValRaw / 20) * 20;
    yTicks = [0, Math.round(maxVal * 0.25), Math.round(maxVal * 0.5), Math.round(maxVal * 0.75), maxVal];
  }

  // Dimensiones ampliadas para garantizar espacio generoso para el texto inferior
  const width = 500;
  const height = 240;
  const pTop = 30;
  const pBottom = 55;
  const pLeft = 35;
  const pRight = 20;

  const chartW = width - pLeft - pRight;
  const chartH = height - pTop - pBottom;

  const barCount = displayItems.length;
  const slotW = barCount > 0 ? chartW / barCount : 0;
  // Ancho de barra óptimo
  const barW = Math.min(42, Math.max(26, slotW * 0.48));

  return (
    <div className="app-card flex flex-col justify-between overflow-hidden shadow-[0_2px_10px_rgba(0,0,0,0.03)] border border-slate-100 rounded-2xl bg-white">
      <div className="app-card-head flex items-center justify-between border-b border-slate-100 px-4 py-3 bg-white">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-blue-50 text-[#1570ef]">
            <BarChart2 size={17} />
          </div>
          <div>
            <h2 className="text-[14px] font-bold text-slate-800">Estudiantes por carrera</h2>
            <p className="text-[11px] text-slate-400">Alumnos matriculados por programa académico</p>
          </div>
        </div>
      </div>

      <div className="p-3">
        {displayItems.length === 0 ? (
          <div className="flex h-[200px] flex-col items-center justify-center text-center text-slate-400">
            <BarChart2 size={26} className="mb-2 opacity-30" />
            <p className="text-xs font-medium">No hay estudiantes matriculados en las carreras</p>
          </div>
        ) : (
          <div className="relative w-full">
            <svg
              viewBox={`0 0 ${width} ${height}`}
              className="h-[220px] w-full overflow-visible"
              preserveAspectRatio="none"
            >
              <defs>
                <linearGradient id="barBlueGradient" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#2563eb" />
                  <stop offset="100%" stopColor="#1d4ed8" />
                </linearGradient>
                <linearGradient id="barHoverGradient" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#1d4ed8" />
                  <stop offset="100%" stopColor="#1e40af" />
                </linearGradient>
              </defs>

              {/* Guías horizontales de fondo */}
              {yTicks.map((tick) => {
                const y = pTop + chartH - (tick / Math.max(maxVal, 1)) * chartH;
                return (
                  <g key={tick}>
                    <line
                      x1={pLeft}
                      y1={y}
                      x2={width - pRight}
                      y2={y}
                      stroke="#f1f5f9"
                      strokeWidth="1.2"
                      strokeDasharray={tick === 0 ? "none" : "3 3"}
                    />
                    <text
                      x={pLeft - 8}
                      y={y + 3.5}
                      textAnchor="end"
                      fontSize="9.5"
                      fontWeight="500"
                      fill="#94a3b8"
                    >
                      {tick}
                    </text>
                  </g>
                );
              })}

              {/* Barras verticales estilizadas */}
              {displayItems.map((item, idx) => {
                const barH = (item.total_estudiantes / Math.max(maxVal, 1)) * chartH;
                const x = pLeft + idx * slotW + (slotW - barW) / 2;
                const y = pTop + chartH - barH;
                const isHovered = hoverIndex === idx;

                // Formatear texto en dos líneas limpias Title Case
                const { line1, line2 } = getCarreraDisplayLines(item.nombre);

                return (
                  <g
                    key={item.carrera_id}
                    onMouseEnter={() => setHoverIndex(idx)}
                    onMouseLeave={() => setHoverIndex(null)}
                    className="cursor-pointer"
                  >
                    <title>{`${toTitleCase(item.nombre)}: ${item.total_estudiantes} estudiantes`}</title>

                    {/* Barra moderna con bordes redondeados superiores */}
                    <rect
                      x={x}
                      y={y}
                      width={barW}
                      height={Math.max(barH, 3)}
                      rx="6"
                      ry="6"
                      fill={isHovered ? "url(#barHoverGradient)" : "url(#barBlueGradient)"}
                      className="transition-all duration-200"
                    />

                    {/* Valor numérico destacado sobre la barra */}
                    <text
                      x={x + barW / 2}
                      y={y - 8}
                      textAnchor="middle"
                      fontSize="11.5"
                      fontWeight="800"
                      fill="#0f172a"
                    >
                      {item.total_estudiantes}
                    </text>

                    {/* Línea 1 del nombre de carrera (separada, sin pegarse) */}
                    <text
                      x={x + barW / 2}
                      y={pTop + chartH + 16}
                      textAnchor="middle"
                      fontSize="9.5"
                      fontWeight={isHovered ? "700" : "600"}
                      fill={isHovered ? "#0f172a" : "#475569"}
                    >
                      {line1}
                    </text>

                    {/* Línea 2 del nombre de carrera */}
                    {line2 && (
                      <text
                        x={x + barW / 2}
                        y={pTop + chartH + 30}
                        textAnchor="middle"
                        fontSize="9"
                        fontWeight="500"
                        fill={isHovered ? "#334155" : "#64748b"}
                      >
                        {line2}
                      </text>
                    )}
                  </g>
                );
              })}
            </svg>
          </div>
        )}
      </div>
    </div>
  );
}

/* ─────────────────────────────────────────────────────────────
   3. Gráfica Circular Tipo Donut: Matrículas por modalidad
   ───────────────────────────────────────────────────────────── */
interface ModalidadDonutChartProps {
  items: ModalidadDistribucionItem[];
}

export function ModalidadDonutChart({ items }: ModalidadDonutChartProps) {
  const total = items.reduce((sum, item) => sum + item.total_estudiantes, 0);

  // Paleta complementaria institucional TECBA
  const colors = ["#ea580c", "#2563eb", "#12b76a", "#7c3aed"];

  const size = 175;
  const strokeWidth = 28;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;

  const hasData = total > 0;
  let accumulatedAngle = 0;

  // Modalidad principal para el centro del Donut
  const mainItem = items[0] ?? { modalidad: "Sin datos", porcentaje: 0, total_estudiantes: 0 };

  return (
    <div className="app-card flex flex-col justify-between overflow-hidden shadow-[0_2px_10px_rgba(0,0,0,0.03)] border border-slate-100 rounded-2xl bg-white">
      <div className="app-card-head flex items-center justify-between border-b border-slate-100 px-4 py-3 bg-white">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-orange-50 text-[#ea580c]">
            <PieChart size={17} />
          </div>
          <div>
            <h2 className="text-[14px] font-bold text-slate-800">Matrículas por modalidad</h2>
            <p className="text-[11px] text-slate-400">Distribución según régimen de cursado</p>
          </div>
        </div>
      </div>

      <div className="flex flex-1 items-center justify-center p-4">
        {!hasData ? (
          <div className="flex h-[180px] flex-col items-center justify-center text-center text-slate-400">
            <PieChart size={26} className="mb-2 opacity-30" />
            <p className="text-xs font-medium">No hay matrículas registradas por modalidad</p>
          </div>
        ) : (
          <div className="flex w-full items-center justify-around gap-6">
            {/* SVG Donut */}
            <div className="relative flex shrink-0 items-center justify-center">
              <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90">
                <circle
                  cx={size / 2}
                  cy={size / 2}
                  r={radius}
                  fill="transparent"
                  stroke="#f8fafc"
                  strokeWidth={strokeWidth}
                />
                {items.map((item, i) => {
                  const sliceFraction = item.total_estudiantes / total;
                  const strokeDasharray = `${sliceFraction * circumference} ${circumference}`;
                  const strokeDashoffset = -accumulatedAngle * circumference;
                  accumulatedAngle += sliceFraction;
                  const color = colors[i % colors.length];

                  return (
                    <circle
                      key={item.modalidad}
                      cx={size / 2}
                      cy={size / 2}
                      r={radius}
                      fill="transparent"
                      stroke={color}
                      strokeWidth={strokeWidth}
                      strokeDasharray={strokeDasharray}
                      strokeDashoffset={strokeDashoffset}
                      strokeLinecap="butt"
                      className="transition-all duration-300"
                    />
                  );
                })}
              </svg>

              {/* Centro de la dona con porcentaje principal y etiqueta */}
              <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
                <span className="text-[24px] font-black leading-none text-slate-900 tracking-tight">
                  {mainItem.porcentaje}%
                </span>
                <span className="mt-1 text-[11px] font-bold text-slate-500">
                  {mainItem.modalidad}
                </span>
              </div>
            </div>

            {/* Leyenda moderna a la derecha */}
            <div className="flex flex-col gap-3">
              {items.map((item, i) => {
                const color = colors[i % colors.length];
                return (
                  <div key={item.modalidad} className="flex items-center gap-2.5">
                    <span
                      className="h-3.5 w-3.5 shrink-0 rounded-full shadow-2xs"
                      style={{ backgroundColor: color }}
                    />
                    <div className="text-[12.5px] leading-tight">
                      <span className="font-bold text-slate-700">{item.modalidad}</span>{" "}
                      <span className="text-slate-400 font-medium">({item.total_estudiantes})</span>
                      <span className="ml-2 inline-block rounded-md bg-slate-50 px-1.5 py-0.5 text-[10.5px] font-bold text-slate-500 border border-slate-100">
                        {item.porcentaje}%
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

/* ─────────────────────────────────────────────────────────────
   4. Gráfica de Barras Horizontales: Materias con más inscripciones
   ───────────────────────────────────────────────────────────── */
interface TopMateriasChartProps {
  items: TopMateriaInscripcionItem[];
}

export function TopMateriasChart({ items }: TopMateriasChartProps) {
  const maxInscripciones = Math.max(...items.map((m) => m.total_inscripciones), 1);
  const scaleMax = maxInscripciones <= 4 ? 4 : maxInscripciones <= 10 ? 10 : Math.ceil(maxInscripciones / 5) * 5;
  const ticks = [0, Math.round(scaleMax * 0.25), Math.round(scaleMax * 0.5), Math.round(scaleMax * 0.75), scaleMax];

  return (
    <div className="app-card flex flex-col justify-between overflow-hidden shadow-[0_2px_10px_rgba(0,0,0,0.03)] border border-slate-100 rounded-2xl bg-white">
      <div className="app-card-head flex items-center justify-between border-b border-slate-100 px-4 py-3 bg-white">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-purple-50 text-[#7c3aed]">
            <BookOpen size={17} />
          </div>
          <div>
            <h2 className="text-[14px] font-bold text-slate-800">Materias con mayor cantidad de inscripciones</h2>
            <p className="text-[11px] text-slate-400">Top 5 asignaturas más demandadas</p>
          </div>
        </div>
      </div>

      <div className="flex-1 p-4">
        {items.length === 0 ? (
          <div className="flex h-[180px] flex-col items-center justify-center text-center text-slate-400">
            <BookOpen size={26} className="mb-2 opacity-30" />
            <p className="text-xs font-medium">No hay asignaturas con inscripciones activas</p>
          </div>
        ) : (
          <div className="space-y-3">
            <defs>
              <linearGradient id="purpleGradient" x1="0" y1="0" x2="1" y2="0">
                <stop offset="0%" stopColor="#8b5cf6" />
                <stop offset="100%" stopColor="#6d28d9" />
              </linearGradient>
            </defs>

            {items.map((m) => {
              const pct = (m.total_inscripciones / scaleMax) * 100;
              const nombreCorto = toTitleCase(m.nombre);

              return (
                <div key={m.asignatura_id} className="group">
                  <div className="flex items-center justify-between text-[12px] font-semibold text-slate-700 mb-1">
                    <span className="truncate pr-3 font-bold" title={`${m.codigo} - ${m.nombre}`}>
                      {nombreCorto}
                    </span>
                    <span className="shrink-0 rounded-md bg-purple-50 px-2 py-0.5 text-[11px] font-black text-[#7c3aed] border border-purple-100">
                      {fmt(m.total_inscripciones)}
                    </span>
                  </div>

                  <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                    <div
                      className="h-full rounded-full bg-[#7c3aed] transition-all duration-300 group-hover:bg-[#6d28d9]"
                      style={{ width: `${Math.max(pct, 5)}%` }}
                    />
                  </div>
                </div>
              );
            })}

            {/* Eje X inferior con marcas de escala legibles */}
            <div className="mt-3.5 flex items-center justify-between border-t border-slate-100 pt-2 text-[9.5px] font-bold text-slate-400">
              {ticks.map((t) => (
                <span key={t}>{t}</span>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
