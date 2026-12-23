import logoUrl from "../img/LogoTecbaPdf.png";
import type { PagoAuditoriaItem } from "../api/client";

export interface DatosReporteRegistrosCaja {
  rangoLabel: string;
  filtros: string[];
  items: PagoAuditoriaItem[];
  generadoPor?: string;
}

function fmtMoney(value: number): string {
  return Number(value || 0).toLocaleString("es-BO", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

function fmtFecha(value?: string | null): string {
  if (!value) return "—";
  const [y, m, d] = value.slice(0, 10).split("-");
  return y && m && d ? `${d}/${m}/${y}` : value;
}

function limpiarArchivo(value: string): string {
  return (
    value
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^A-Za-z0-9_-]+/g, "_")
      .replace(/^_+|_+$/g, "") || "Periodo"
  );
}

async function obtenerLogoDataUrl(): Promise<string | null> {
  try {
    const response = await fetch(logoUrl);
    if (!response.ok) return null;
    const blob = await response.blob();
    return await new Promise<string | null>((resolve) => {
      const reader = new FileReader();
      reader.onerror = () => resolve(null);
      reader.onload = () => resolve(typeof reader.result === "string" ? reader.result : null);
      reader.readAsDataURL(blob);
    });
  } catch {
    return null;
  }
}

export async function exportarRegistrosCajaPdf(datos: DatosReporteRegistrosCaja): Promise<void> {
  const [{ jsPDF }, { default: autoTable }] = await Promise.all([
    import("jspdf"),
    import("jspdf-autotable"),
  ]);

  const pdf = new jsPDF({ orientation: "landscape", unit: "pt", format: "a4" });
  const pageW = pdf.internal.pageSize.getWidth();
  const pageH = pdf.internal.pageSize.getHeight();
  const margin = 24;
  const contentW = pageW - margin * 2;
  const logo = await obtenerLogoDataUrl();

  const items = [...(datos.items || [])];
  const totalRecaudado = items.reduce((sum, item) => sum + Number(item.monto || 0), 0);
  const totalDescuento = items.reduce(
    (sum, item) => sum + Number(item.descuento_monto || item.descuento_aplicado || 0),
    0,
  );
  const totalEfectivo = items
    .filter((item) => ["EFECTIVO", "EFECTIVO_BS"].includes(String(item.metodo_pago || "").toUpperCase()))
    .reduce((sum, item) => sum + Number(item.monto || 0), 0);
  const totalQr = items
    .filter((item) => String(item.metodo_pago || "").toUpperCase() === "QR")
    .reduce((sum, item) => sum + Number(item.monto || 0), 0);
  const totalTransferencia = items
    .filter((item) => ["TRANSFERENCIA", "BANCO"].includes(String(item.metodo_pago || "").toUpperCase()))
    .reduce((sum, item) => sum + Number(item.monto || 0), 0);

  const fechaEmision = new Date().toLocaleString("es-BO", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });

  const dibujarEncabezado = (incluirFiltros: boolean): number => {
    pdf.setFillColor(220, 102, 31);
    pdf.rect(0, 0, pageW, 4, "F");

    let textX = margin;
    if (logo) {
      try {
        pdf.addImage(logo, "PNG", margin, 13, 74, 26);
        textX = margin + 84;
      } catch {
        /* sin logo */
      }
    }
    if (!logo) {
      pdf.setFont("helvetica", "bold");
      pdf.setFontSize(16);
      pdf.setTextColor(11, 26, 48);
      pdf.text("TECBA", margin, 32);
      textX = margin + 54;
    }

    pdf.setFont("helvetica", "bold");
    pdf.setFontSize(6.8);
    pdf.setTextColor(220, 102, 31);
    pdf.text("INSTITUTO TECNOLÓGICO SUPERIOR TECBA", textX, 19);
    pdf.setFontSize(13);
    pdf.setTextColor(11, 26, 48);
    pdf.text("REGISTROS DE CAJA", textX, 34);
    pdf.setFont("helvetica", "normal");
    pdf.setFontSize(7.2);
    pdf.setTextColor(71, 85, 105);
    pdf.text("Control de Cobros y Movimientos · Gestión de Cajas", textX, 46);

    const boxW = 190;
    const boxX = pageW - margin - boxW;
    pdf.setFillColor(248, 250, 252);
    pdf.setDrawColor(203, 213, 225);
    pdf.setLineWidth(0.5);
    pdf.roundedRect(boxX, 11, boxW, 45, 4, 4, "FD");
    pdf.setFont("helvetica", "bold");
    pdf.setFontSize(6.4);
    pdf.setTextColor(51, 65, 85);
    pdf.text(`Emisión: ${fechaEmision}`, boxX + 7, 22);
    pdf.setFont("helvetica", "normal");
    pdf.setTextColor(71, 85, 105);
    pdf.text(`Registros: ${items.length}`, boxX + 7, 31);
    pdf.text(`Recaudado: Bs ${fmtMoney(totalRecaudado)}`, boxX + 7, 40);
    pdf.text(`Descuentos: Bs ${fmtMoney(totalDescuento)}`, boxX + 7, 49);

    pdf.setDrawColor(220, 102, 31);
    pdf.setLineWidth(1.4);
    pdf.line(margin, 60, pageW - margin, 60);

    pdf.setFont("helvetica", "bold");
    pdf.setFontSize(7.4);
    pdf.setTextColor(51, 65, 85);
    pdf.text(`Rango: ${datos.rangoLabel}`, margin, 71);

    let y = 80;
    if (incluirFiltros && datos.filtros.length > 0) {
      pdf.setFont("helvetica", "normal");
      pdf.setFontSize(6.8);
      pdf.setTextColor(100, 116, 139);
      const filtrosTexto = `Filtros: ${datos.filtros.join("  ·  ")}`;
      const lineas = pdf.splitTextToSize(filtrosTexto, contentW);
      lineas.slice(0, 2).forEach((linea: string) => {
        pdf.text(linea, margin, y);
        y += 8;
      });
    }
    return y;
  };

  let y = dibujarEncabezado(true);

  // Tarjetas de resumen
  const cards = [
    { label: "TOTAL RECAUDADO", value: `Bs ${fmtMoney(totalRecaudado)}`, color: [4, 120, 87] as [number, number, number], bg: [236, 253, 245] as [number, number, number] },
    { label: "EFECTIVO", value: `Bs ${fmtMoney(totalEfectivo)}`, color: [4, 120, 87] as [number, number, number], bg: [236, 253, 245] as [number, number, number] },
    { label: "QR", value: `Bs ${fmtMoney(totalQr)}`, color: [2, 132, 199] as [number, number, number], bg: [240, 249, 255] as [number, number, number] },
    { label: "TRANSFERENCIA", value: `Bs ${fmtMoney(totalTransferencia)}`, color: [2, 132, 199] as [number, number, number], bg: [240, 249, 255] as [number, number, number] },
    { label: "DESCUENTOS", value: `Bs ${fmtMoney(totalDescuento)}`, color: [124, 58, 237] as [number, number, number], bg: [245, 243, 255] as [number, number, number] },
    { label: "REGISTROS", value: String(items.length), color: [11, 26, 48] as [number, number, number], bg: [248, 250, 252] as [number, number, number] },
  ];
  const gap = 6;
  const cardW = (contentW - gap * (cards.length - 1)) / cards.length;
  const cardH = 34;
  cards.forEach((card, index) => {
    const x = margin + index * (cardW + gap);
    pdf.setFillColor(card.bg[0], card.bg[1], card.bg[2]);
    pdf.setDrawColor(203, 213, 225);
    pdf.setLineWidth(0.4);
    pdf.roundedRect(x, y + 2, cardW, cardH, 3, 3, "FD");
    pdf.setFont("helvetica", "bold");
    pdf.setFontSize(5.8);
    pdf.setTextColor(100, 116, 139);
    pdf.text(card.label, x + cardW / 2, y + 12, { align: "center" });
    pdf.setFontSize(9);
    pdf.setTextColor(card.color[0], card.color[1], card.color[2]);
    pdf.text(card.value, x + cardW / 2, y + 26, { align: "center" });
  });
  y += cardH + 12;

  const body = items.map((r) => {
    const metodo = String(r.metodo_pago || "").toUpperCase();
    const descuento = Number(r.descuento_monto || r.descuento_aplicado || 0);
    const esDescuento = metodo === "DESCUENTO";
    return [
      fmtFecha(r.fecha_pago),
      r.hora || "—",
      r.estudiante_nombre || "—",
      r.estudiante_ci || "—",
      r.carrera_nombre || "—",
      `${r.concepto || "—"}${r.descripcion ? ` — ${r.descripcion}` : ""}`,
      metodo || "—",
      esDescuento ? "Sin cobro" : fmtMoney(Number(r.monto || 0)),
      descuento > 0.005 ? fmtMoney(descuento) : "—",
      r.cajero_nombre || "—",
      r.turno_caja_id ? `#${r.turno_caja_id}` : "—",
      r.grupo_comprobante || r.numero_recibo || "—",
    ];
  });

  autoTable(pdf, {
    head: [[
      "Fecha", "Hora", "Estudiante", "C.I.", "Carrera", "Concepto / Detalle",
      "Método", "Monto (Bs)", "Descuento (Bs)", "Registró", "Turno", "Comprobante",
    ]],
    body: body.length > 0 ? body : [["—", "—", "Sin registros para el rango seleccionado", "", "", "", "", "", "", "", "", ""]],
    startY: y,
    margin: { top: 94, right: margin, bottom: 34, left: margin },
    theme: "grid",
    showHead: "everyPage",
    styles: {
      font: "helvetica",
      fontSize: 6.7,
      cellPadding: 3,
      overflow: "linebreak",
      valign: "middle",
      lineWidth: 0.35,
      lineColor: [203, 213, 225],
      textColor: [30, 41, 59],
    },
    headStyles: {
      fillColor: [11, 26, 48],
      textColor: [255, 255, 255],
      fontStyle: "bold",
      halign: "center",
      fontSize: 6.3,
      cellPadding: 3.5,
    },
    alternateRowStyles: { fillColor: [248, 250, 252] },
    columnStyles: {
      0: { cellWidth: 44, halign: "center" },
      1: { cellWidth: 30, halign: "center" },
      2: { cellWidth: 100, fontStyle: "bold" },
      3: { cellWidth: 42, halign: "center" },
      4: { cellWidth: 72 },
      5: { cellWidth: 180 },
      6: { cellWidth: 50, halign: "center", fontStyle: "bold" },
      7: { cellWidth: 48, halign: "right", fontStyle: "bold" },
      8: { cellWidth: 52, halign: "right", fontStyle: "bold" },
      9: { cellWidth: 68 },
      10: { cellWidth: 28, halign: "center" },
      11: { cellWidth: 65, halign: "center", fontStyle: "bold" },
    },
    didParseCell: (data) => {
      if (data.section !== "body" || data.row.index >= items.length) return;
      const item = items[data.row.index];
      const metodo = String(item.metodo_pago || "").toUpperCase();
      if (data.column.index === 6) {
        if (metodo === "DESCUENTO") {
          data.cell.styles.textColor = [124, 58, 237];
          data.cell.styles.fillColor = [245, 243, 255];
        } else if (["EFECTIVO", "EFECTIVO_BS"].includes(metodo)) {
          data.cell.styles.textColor = [4, 120, 87];
        } else if (metodo === "QR") {
          data.cell.styles.textColor = [2, 132, 199];
        }
      }
      if (data.column.index === 8 && Number(item.descuento_monto || item.descuento_aplicado || 0) > 0.005) {
        data.cell.styles.textColor = [124, 58, 237];
      }
    },
    foot: [[
      { content: "TOTALES", colSpan: 6, styles: { halign: "left", fontStyle: "bold" } },
      "",
      fmtMoney(totalRecaudado),
      fmtMoney(totalDescuento),
      "",
      "",
      "",
    ]],
    footStyles: {
      fillColor: [11, 26, 48],
      textColor: [255, 255, 255],
      fontStyle: "bold",
      fontSize: 7.2,
      halign: "right",
    },
    didDrawPage: (pageData) => {
      if (pageData.pageNumber > 1) {
        dibujarEncabezado(false);
      }
    },
  });

  const totalPages = pdf.getNumberOfPages();
  for (let page = 1; page <= totalPages; page += 1) {
    pdf.setPage(page);
    pdf.setDrawColor(203, 213, 225);
    pdf.setLineWidth(0.5);
    pdf.line(margin, pageH - 25, pageW - margin, pageH - 25);
    pdf.setFont("helvetica", "normal");
    pdf.setFontSize(6.3);
    pdf.setTextColor(100, 116, 139);
    pdf.text("SGETECBA · Sistema de Gestión Estudiantil TECBA — Registros de Caja", margin, pageH - 15);
    pdf.text(`Página ${page} de ${totalPages}`, pageW - margin, pageH - 15, { align: "right" });
  }

  const hoy = new Date().toISOString().slice(0, 10);
  const nombreArchivo = `Registros_Caja_${limpiarArchivo(datos.rangoLabel)}_${hoy}.pdf`;
  pdf.save(nombreArchivo);
}
