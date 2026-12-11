import logoUrl from "../img/LogoTecbaPdf.png";
import type { jsPDF } from "jspdf";

export interface ComponenteNotaExportacion {
  nombre: string;
  subtitulo: string;
  maximo: number;
}

export interface EvaluacionNotaExportacion {
  nombre: string;
  valores: number[];
  total: number;
}

export interface FilaNotaExportacion {
  numero: number;
  estudiante: string;
  ci: string;
  evaluaciones: EvaluacionNotaExportacion[];
  notaFinalTotal: number;
  instancia: string;
  notaFinal: number;
  literal: string;
  observaciones: string;
}

export interface DatosExportacionNotas {
  estructuraModular?: boolean;
  asignatura: string;
  codigoAsignatura: string;
  carrera: string;
  docente: string;
  consultor: string;
  nivel: string;
  periodo: string;
  turno: string;
  grupo: string;
  regimen: string;
  componentes: ComponenteNotaExportacion[];
  evaluaciones: string[];
  filas: FilaNotaExportacion[];
}

const coloresEvaluacionExcel = ["FFDCEEF5", "FFFCE5D8", "FFF2DFE8", "FFE9E2F5"];
const coloresEvaluacionPdf: [number, number, number][] = [
  [220, 238, 245],
  [252, 229, 216],
  [242, 223, 232],
  [233, 226, 245],
];

function nombreSeguro(value: string) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-zA-Z0-9_-]+/g, "_")
    .replace(/^_+|_+$/g, "");
}

function nombreArchivo(datos: DatosExportacionNotas, extension: string) {
  return `Acta_Notas_${nombreSeguro(datos.asignatura) || "Asignatura"}.${extension}`;
}

async function obtenerLogoDataUrl(): Promise<string> {
  const response = await fetch(logoUrl);
  if (!response.ok) {
    throw new Error("No se pudo cargar el logo institucional.");
  }

  const reader = new FileReader();
  const blob = await response.blob();
  return new Promise((resolve, reject) => {
    reader.onerror = () => reject(new Error("No se pudo leer el logo institucional."));
    reader.onload = () => {
      if (typeof reader.result === "string") {
        resolve(reader.result);
      } else {
        reject(new Error("El formato del logo institucional no es válido."));
      }
    };
    reader.readAsDataURL(blob);
  });
}

function resumenFilas(filas: FilaNotaExportacion[]) {
  return {
    inscritos: filas.length,
    aprobados: filas.filter((fila) => fila.observaciones === "APROBADO").length,
    reprobados: filas.filter((fila) => fila.observaciones === "REPROBADO").length,
    abandono: filas.filter((fila) => fila.observaciones === "ABANDONO").length,
  };
}

function nombreComponentePdf(componente: ComponenteNotaExportacion) {
  const descripcion = componente.subtitulo ? ` (${componente.subtitulo})` : "";
  return `${componente.nombre}${descripcion}`;
}

function valoresTabla(datos: DatosExportacionNotas) {
  if (datos.estructuraModular) {
    const encabezados = [
      "N°",
      "NOMBRE DE ESTUDIANTES",
      ...datos.componentes.flatMap((componente) =>
        datos.evaluaciones.map((evaluacion) => `${evaluacion} - ${componente.nombre}`),
      ),
      "PROMEDIO NUMERAL",
      "PROMEDIO LITERAL",
    ];
    const filas = datos.filas.map((fila) => [
      fila.numero,
      `${fila.estudiante}\nCI: ${fila.ci}`,
      ...datos.componentes.flatMap((_, indiceComponente) =>
        datos.evaluaciones.map((__, indiceEvaluacion) => fila.evaluaciones[indiceEvaluacion]?.valores[indiceComponente] ?? ""),
      ),
      fila.notaFinalTotal,
      fila.observaciones,
    ]);
    return { encabezados, filas };
  }

  const encabezados = [
    "No.",
    "ESTUDIANTES",
    ...datos.evaluaciones.flatMap((nombre) => [
      ...datos.componentes.map((componente) => `${nombre} - ${componente.nombre} (máx. ${componente.maximo})`),
      `${nombre} - Nota total`,
    ]),
    "Nota final total",
    "2da instancia",
    "Nota final",
    "Nota en literal",
    "Observaciones",
  ];

  const filas = datos.filas.map((fila) => [
    fila.numero,
    `${fila.estudiante}\nCI: ${fila.ci}`,
    ...fila.evaluaciones.flatMap((evaluacion) => [...evaluacion.valores, evaluacion.total]),
    fila.notaFinalTotal,
    fila.instancia,
    fila.notaFinal,
    fila.literal,
    fila.observaciones,
  ]);

  return { encabezados, filas };
}

export async function exportarNotasExcel(datos: DatosExportacionNotas) {
  const esModular = Boolean(datos.estructuraModular);
  const { default: ExcelJS } = await import("exceljs");
  const logo = await obtenerLogoDataUrl();
  const libro = new ExcelJS.Workbook();
  libro.creator = "TECBA";
  libro.subject = `Acta de calificaciones: ${datos.asignatura}`;
  libro.created = new Date();

  const hoja = libro.addWorksheet("Acta de notas", {
    pageSetup: {
      paperSize: 5,
      orientation: "landscape",
      fitToPage: true,
      fitToWidth: 1,
      fitToHeight: 0,
      margins: { left: 0.25, right: 0.25, top: 0.45, bottom: 0.45, header: 0.2, footer: 0.2 },
    },
  });
  // No. + estudiante + CI + evaluaciones + cinco columnas finales.
  const totalColumnas = esModular
    ? 4 + datos.componentes.length * datos.evaluaciones.length
    : 8 + datos.evaluaciones.length * (datos.componentes.length + 1);
  const ultimaColumna = hoja.getColumn(totalColumnas).letter;

  hoja.getColumn(1).width = 5;
  hoja.getColumn(2).width = 38;
  if (esModular) {
    for (let columna = 3; columna <= totalColumnas - 2; columna += 1) hoja.getColumn(columna).width = 12;
    hoja.getColumn(totalColumnas - 1).width = 18;
    hoja.getColumn(totalColumnas).width = 24;
  } else {
    hoja.getColumn(3).width = 18;
    for (let columna = 4; columna <= totalColumnas - 5; columna += 1) hoja.getColumn(columna).width = 7;
  hoja.getColumn(totalColumnas - 4).width = 14;
  hoja.getColumn(totalColumnas - 3).width = 14;
  hoja.getColumn(totalColumnas - 2).width = 12;
    hoja.getColumn(totalColumnas - 1).width = 28;
    hoja.getColumn(totalColumnas).width = 22;
  }

  for (let fila = 1; fila <= 4; fila += 1) {
    hoja.getRow(fila).height = 23;
  }
  const imagenId = libro.addImage({ base64: logo, extension: "png" });
  hoja.addImage(imagenId, "A1:C4");

  hoja.mergeCells(`A5:${ultimaColumna}5`);
  hoja.getCell("A5").value = `ACTA DE CALIFICACIONES ${datos.regimen} POR ÁREA DE SABER Y CONOCIMIENTO`;
  hoja.getCell("A5").font = { bold: true, size: 15, color: { argb: "FF000000" } };
  hoja.getCell("A5").alignment = { horizontal: "center", vertical: "middle", wrapText: true };
  hoja.getCell("A5").border = {
    top: { style: "medium", color: { argb: "FF000000" } },
    bottom: { style: "medium", color: { argb: "FF000000" } },
    left: { style: "medium", color: { argb: "FF000000" } },
    right: { style: "medium", color: { argb: "FF000000" } },
  };
  hoja.getRow(5).height = 28;

  const primeraFilaEncabezado = 7;
  const segundaFilaEncabezado = 8;
  const columnasTotalesParcial: number[] = [];
  if (esModular) {
    ["N°", "NOMBRE DE ESTUDIANTES"].forEach((titulo, indice) => {
      hoja.mergeCells(primeraFilaEncabezado, indice + 1, segundaFilaEncabezado, indice + 1);
      hoja.getCell(primeraFilaEncabezado, indice + 1).value = titulo;
    });
    let columnaModular = 3;
    datos.componentes.forEach((componente, indiceComponente) => {
      const inicio = columnaModular;
      const fin = inicio + datos.evaluaciones.length - 1;
      hoja.mergeCells(primeraFilaEncabezado, inicio, primeraFilaEncabezado, fin);
      hoja.getCell(primeraFilaEncabezado, inicio).value = componente.nombre;
      hoja.getCell(primeraFilaEncabezado, inicio).fill = {
        type: "pattern", pattern: "solid",
        fgColor: { argb: coloresEvaluacionExcel[indiceComponente % coloresEvaluacionExcel.length] },
      };
      datos.evaluaciones.forEach((evaluacion, indiceEvaluacion) => {
        const celda = hoja.getCell(segundaFilaEncabezado, columnaModular + indiceEvaluacion);
        celda.value = evaluacion.replace(" INSTANCIA", "");
        celda.fill = {
          type: "pattern", pattern: "solid",
          fgColor: { argb: coloresEvaluacionExcel[indiceComponente % coloresEvaluacionExcel.length] },
        };
      });
      columnaModular = fin + 1;
    });
    ["PROMEDIO NUMERAL", "PROMEDIO LITERAL"].forEach((titulo) => {
      hoja.mergeCells(primeraFilaEncabezado, columnaModular, segundaFilaEncabezado, columnaModular);
      hoja.getCell(primeraFilaEncabezado, columnaModular).value = titulo;
      columnaModular += 1;
    });
  } else {
  hoja.mergeCells(primeraFilaEncabezado, 1, segundaFilaEncabezado, 1);
  hoja.getCell(primeraFilaEncabezado, 1).value = "No.";
  hoja.mergeCells(primeraFilaEncabezado, 2, segundaFilaEncabezado, 2);
  hoja.getCell(primeraFilaEncabezado, 2).value = "ESTUDIANTES";
  hoja.mergeCells(primeraFilaEncabezado, 3, segundaFilaEncabezado, 3);
  hoja.getCell(primeraFilaEncabezado, 3).value = "CI";

  let columna = 4;
  datos.evaluaciones.forEach((nombre, indiceEvaluacion) => {
    const inicio = columna;
    const fin = columna + datos.componentes.length;
    hoja.mergeCells(primeraFilaEncabezado, inicio, primeraFilaEncabezado, fin);
    hoja.getCell(primeraFilaEncabezado, inicio).value = `EVALUACIÓN ${nombre}`;
    hoja.getCell(primeraFilaEncabezado, inicio).fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: coloresEvaluacionExcel[indiceEvaluacion % coloresEvaluacionExcel.length] },
    };
    datos.componentes.forEach((componente) => {
      const celda = hoja.getCell(segundaFilaEncabezado, columna);
      celda.value = {
        richText: [
          { text: `${componente.nombre}${componente.subtitulo ? `\n(${componente.subtitulo})` : ""}\n` },
          {
            text: `(MAXIMO ${componente.maximo} PUNTOS)`,
            font: { color: { argb: "FFFF0000" }, bold: true },
          },
        ],
      };
      celda.alignment = {
        horizontal: "center",
        vertical: "middle",
        textRotation: 90,
        wrapText: true,
      };
      columna += 1;
    });
    const total = hoja.getCell(segundaFilaEncabezado, columna);
    columnasTotalesParcial.push(columna);
    total.value = "NOTA TOTAL (MÁXIMO 100 PUNTOS)";
    total.alignment = { horizontal: "center", vertical: "middle", textRotation: 90, wrapText: true };
    columna += 1;
  });

  [
    { titulo: "NOTA\nFINAL\nTOTAL", rotacion: 0 },
    { titulo: "2DA\nINSTANCIA", rotacion: 0 },
    { titulo: "NOTA\nFINAL", rotacion: 0 },
    { titulo: "NOTA EN LITERAL", rotacion: 0 },
    { titulo: "OBSERVACIONES", rotacion: 0 },
  ].forEach(({ titulo, rotacion }) => {
    hoja.mergeCells(primeraFilaEncabezado, columna, segundaFilaEncabezado, columna);
    hoja.getCell(primeraFilaEncabezado, columna).value = titulo;
    hoja.getCell(primeraFilaEncabezado, columna).alignment = {
      horizontal: "center",
      vertical: "middle",
      textRotation: rotacion,
      wrapText: true,
    };
    columna += 1;
  });
  }

  for (let fila = primeraFilaEncabezado; fila <= segundaFilaEncabezado; fila += 1) {
    for (let columnaActual = 1; columnaActual <= totalColumnas; columnaActual += 1) {
      const celda = hoja.getCell(fila, columnaActual);
      celda.font = { ...(celda.font ?? {}), bold: true, size: 8, color: { argb: "FF000000" } };
      celda.alignment = {
        horizontal: "center",
        vertical: "middle",
        wrapText: true,
        ...(celda.alignment ?? {}),
      };
      celda.border = {
        top: { style: "thin", color: { argb: "FF000000" } },
        bottom: { style: "thin", color: { argb: "FF000000" } },
        left: { style: "thin", color: { argb: "FF000000" } },
        right: { style: "thin", color: { argb: "FF000000" } },
      };
      if (fila === segundaFilaEncabezado && !celda.fill) {
        celda.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFF8FAFC" } };
      }
    }
  }
  hoja.getRow(primeraFilaEncabezado).height = 26;
  hoja.getRow(segundaFilaEncabezado).height = esModular ? 30 : 130;

  datos.filas.forEach((fila, indice) => {
    const filaHoja = primeraFilaEncabezado + 2 + indice;
    const evaluaciones = esModular
      ? datos.componentes.flatMap((_, indiceComponente) =>
          fila.evaluaciones.map((evaluacion) => evaluacion.valores[indiceComponente] ?? ""),
        )
      : fila.evaluaciones.flatMap((evaluacion) => [...evaluacion.valores, evaluacion.total]);
    const valores = esModular
      ? [fila.numero, `${fila.estudiante}\nCI: ${fila.ci}`, ...evaluaciones, fila.notaFinalTotal, fila.observaciones]
      : [fila.numero, fila.estudiante, fila.ci, ...evaluaciones, fila.notaFinalTotal, fila.instancia, fila.notaFinal, fila.literal, fila.observaciones];
    const row = hoja.getRow(filaHoja);
    // ExcelJS coloca el primer elemento del array en la columna A. El undefined
    // inicial desplazaba todos los datos una columna a la derecha.
    row.values = valores;
    row.height = 30;
    row.eachCell((celda, numeroColumna) => {
      celda.alignment = { vertical: "middle", horizontal: "center", wrapText: true };
      celda.border = {
        top: { style: "thin", color: { argb: "FF000000" } },
        bottom: { style: "thin", color: { argb: "FF000000" } },
        left: { style: "thin", color: { argb: "FF000000" } },
        right: { style: "thin", color: { argb: "FF000000" } },
      };
      if (indice % 2 === 1) {
        celda.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFF8FAFC" } };
      }
      const totalParcialIndex = columnasTotalesParcial.indexOf(numeroColumna);
      if (totalParcialIndex >= 0) {
        celda.fill = {
          type: "pattern",
          pattern: "solid",
          fgColor: { argb: coloresEvaluacionExcel[totalParcialIndex % coloresEvaluacionExcel.length] },
        };
      }
    });
    row.getCell(2).alignment = { vertical: "middle", horizontal: "left", wrapText: true };
    if (!esModular) row.getCell(3).alignment = { vertical: "middle", horizontal: "center", wrapText: true };
    const celdaObservacion = row.getCell(totalColumnas);
    celdaObservacion.font = {
      bold: true,
      color: { argb: fila.observaciones === "APROBADO" ? "FF047857" : "FFB91C1C" },
    };
  });

  const filaResumen = primeraFilaEncabezado + 3 + datos.filas.length;
  const resumen = resumenFilas(datos.filas);
  const filaDatos = filaResumen + 2;
  const bordeFooter = {
    top: { style: "thin" as const, color: { argb: "FF000000" } },
    bottom: { style: "thin" as const, color: { argb: "FF000000" } },
    left: { style: "thin" as const, color: { argb: "FF000000" } },
    right: { style: "thin" as const, color: { argb: "FF000000" } },
  };
  const camposFooter = [
    ["PERIODO:", datos.periodo],
    ["TURNO:", datos.turno],
    ["CONSULTOR:", datos.consultor],
    ["ASIGNATURA:", `${datos.codigoAsignatura} - ${datos.asignatura}`],
    ["CARRERA:", datos.carrera],
    ["GRUPO / NIVEL:", `${datos.grupo} / ${datos.nivel}`],
  ];
  camposFooter.forEach(([etiqueta, valor], indice) => {
    const fila = filaDatos + indice;
    hoja.mergeCells(fila, 1, fila, 2);
    hoja.mergeCells(fila, 3, fila, 8);
    hoja.getCell(fila, 1).value = etiqueta;
    hoja.getCell(fila, 3).value = valor;
    [hoja.getCell(fila, 1), hoja.getCell(fila, 3)].forEach((celda) => {
      celda.border = bordeFooter;
      celda.alignment = { vertical: "middle", wrapText: true };
    });
    hoja.getCell(fila, 1).font = { bold: true, size: 9 };
    hoja.getRow(fila).height = 20;
  });

  const columnasResumen = [
    ["INSCRITOS", resumen.inscritos],
    ["APROBADOS", resumen.aprobados],
    ["REPROBADOS", resumen.reprobados],
    ["ABANDONO", resumen.abandono],
  ] as const;
  columnasResumen.forEach(([titulo, cantidad], indice) => {
    const inicio = indice * 2 + 1;
    hoja.mergeCells(filaDatos + 7, inicio, filaDatos + 7, inicio + 1);
    hoja.mergeCells(filaDatos + 8, inicio, filaDatos + 8, inicio + 1);
    const encabezado = hoja.getCell(filaDatos + 7, inicio);
    encabezado.value = titulo;
    encabezado.font = { bold: true, size: 8 };
    encabezado.alignment = { horizontal: "center", vertical: "middle" };
    encabezado.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFF1F5F9" } };
    encabezado.border = bordeFooter;
    const valor = hoja.getCell(filaDatos + 8, inicio);
    valor.value = cantidad;
    valor.alignment = { horizontal: "center", vertical: "middle" };
    valor.border = bordeFooter;
  });

  const inicioDocente = 1;
  hoja.mergeCells(filaDatos + 10, inicioDocente, filaDatos + 10, totalColumnas);
  hoja.getCell(filaDatos + 10, inicioDocente).value = "NOMBRE DOCENTE:";
  hoja.getCell(filaDatos + 10, inicioDocente).font = { bold: true, size: 9 };
  hoja.mergeCells(filaDatos + 11, inicioDocente, filaDatos + 11, totalColumnas);
  hoja.getCell(filaDatos + 11, inicioDocente).value = datos.docente;
  hoja.getCell(filaDatos + 11, inicioDocente).alignment = { vertical: "middle", wrapText: true };
  hoja.getCell(filaDatos + 11, inicioDocente).border = {
    bottom: { style: "thin", color: { argb: "FF000000" } },
  };
  hoja.mergeCells(filaDatos + 12, inicioDocente, filaDatos + 12, totalColumnas);
  hoja.getCell(filaDatos + 12, inicioDocente).value = "FECHA:";
  hoja.getCell(filaDatos + 12, inicioDocente).font = { bold: true, size: 9 };
  hoja.mergeCells(filaDatos + 13, inicioDocente, filaDatos + 13, totalColumnas);
  hoja.getCell(filaDatos + 13, inicioDocente).value = new Date().toLocaleDateString("es-BO");
  hoja.getCell(filaDatos + 13, inicioDocente).border = {
    bottom: { style: "thin", color: { argb: "FF000000" } },
  };
  hoja.mergeCells(filaDatos + 15, inicioDocente, filaDatos + 15, totalColumnas);
  hoja.getCell(filaDatos + 15, inicioDocente).value = "DIRECCIÓN ACADÉMICA";
  hoja.getCell(filaDatos + 15, inicioDocente).font = { bold: true, size: 9 };
  hoja.getCell(filaDatos + 15, inicioDocente).alignment = { horizontal: "center", vertical: "middle" };
  hoja.mergeCells(filaDatos + 16, inicioDocente, filaDatos + 16, totalColumnas);
  hoja.getCell(filaDatos + 16, inicioDocente).border = {
    bottom: { style: "thin", color: { argb: "FF000000" } },
  };

  // Evita que Excel abra la hoja dividida y repita visualmente el acta en dos paneles.
  const buffer = await libro.xlsx.writeBuffer();
  const blob = new Blob([new Uint8Array(buffer)], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  });
  const url = URL.createObjectURL(blob);
  const enlace = document.createElement("a");
  enlace.href = url;
  enlace.download = nombreArchivo(datos, "xlsx");
  enlace.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function exportarNotasPdf(datos: DatosExportacionNotas) {
  const [{ jsPDF }, { default: autoTable }] = await Promise.all([
    import("jspdf"),
    import("jspdf-autotable"),
  ]);
  const logo = await obtenerLogoDataUrl();
  const { filas } = valoresTabla(datos);
  const pdf = new jsPDF({ orientation: "landscape", unit: "pt", format: "a3" });
  const resumen = resumenFilas(datos.filas);
  const fecha = new Date().toLocaleDateString("es-BO");
  if (datos.estructuraModular) {
    const head: Array<Array<string | { content: string; colSpan?: number; rowSpan?: number }>> = [[], []];
    head[0].push(
      { content: "N°", rowSpan: 2 },
      { content: "NOMBRE DE ESTUDIANTES", rowSpan: 2 },
    );
    datos.componentes.forEach((componente) => {
      head[0].push({ content: componente.nombre, colSpan: datos.evaluaciones.length });
      datos.evaluaciones.forEach((evaluacion) => head[1].push(evaluacion.replace(" INSTANCIA", "")));
    });
    head[0].push({ content: "PROMEDIO NUMERAL", rowSpan: 2 }, { content: "PROMEDIO LITERAL", rowSpan: 2 });
    const anchoPagina = pdf.internal.pageSize.getWidth();
    const anchoDisponible = anchoPagina - 48;
    const anchoEstudiante = 190;
    const anchoNumero = 30;
    const anchoPromedio = 85;
    const anchoLiteral = 120;
    const anchoNota = (anchoDisponible - anchoEstudiante - anchoNumero - anchoPromedio - anchoLiteral) /
      Math.max(1, datos.componentes.length * datos.evaluaciones.length);
    const estilos: Record<number, { cellWidth: number; halign: "center" | "left" }> = {
      0: { cellWidth: anchoNumero, halign: "center" },
      1: { cellWidth: anchoEstudiante, halign: "left" },
    };
    let indiceColumna = 2;
    datos.componentes.forEach(() => datos.evaluaciones.forEach(() => {
      estilos[indiceColumna++] = { cellWidth: anchoNota, halign: "center" };
    }));
    estilos[indiceColumna++] = { cellWidth: anchoPromedio, halign: "center" };
    estilos[indiceColumna] = { cellWidth: anchoLiteral, halign: "center" };
    let ultimaPosicion = 82;
    autoTable(pdf, {
      head,
      body: filas,
      startY: 82,
      margin: { top: 82, right: 24, bottom: 190, left: 24 },
      theme: "grid",
      styles: { fontSize: 7, cellPadding: 4, overflow: "linebreak", valign: "middle", lineWidth: 0.6, lineColor: [0, 0, 0] },
      headStyles: { fillColor: [240, 248, 252], textColor: [30, 58, 95], fontStyle: "bold", halign: "center", minCellHeight: 28 },
      alternateRowStyles: { fillColor: [248, 250, 252] },
      columnStyles: estilos,
      didParseCell: (cell) => {
        if (cell.section === "body" && cell.column.index === filas[0].length - 1) {
          cell.cell.styles.fontStyle = "bold";
          const estado = String(cell.cell.raw ?? "");
          cell.cell.styles.textColor = estado === "APROBADO" ? [4, 120, 87] : [185, 28, 28];
        }
      },
      didDrawPage: (page) => {
        dibujarEncabezadoPdf(pdf, logo, datos);
        pdf.setFont("helvetica", "bold");
        pdf.setFontSize(7);
        pdf.setTextColor(100);
        pdf.text(`Página ${page.pageNumber}`, anchoPagina - 24, pdf.internal.pageSize.getHeight() - 18, { align: "right" });
        ultimaPosicion = page.cursor?.y ?? ultimaPosicion;
      },
    });
    const altoPagina = pdf.internal.pageSize.getHeight();
    let inicioFooter = ultimaPosicion + 14;
    if (inicioFooter + 156 > altoPagina - 28) {
      pdf.addPage();
      inicioFooter = 96;
      dibujarEncabezadoPdf(pdf, logo, datos);
    }
    dibujarBloqueFinalPdf(pdf, datos, resumen, fecha, inicioFooter);
    pdf.save(nombreArchivo(datos, "pdf"));
    return;
  }
  const encabezados: Array<Array<string | {
    content: string;
    colSpan?: number;
    rowSpan?: number;
    styles?: { fillColor?: [number, number, number]; fontStyle?: "bold"; halign?: "center" };
  }>> = [[], []];
  const componentesPorColumna = new Map<number, ComponenteNotaExportacion>();
  const columnasTotalesPdf = new Set<number>();
  const titulosFinalesRotados = new Map<number, string>();
  const filaGrupos = encabezados[0];
  const filaComponentes = encabezados[1];
  const estiloGrupo = (fillColor: [number, number, number]) => ({
    fillColor,
    fontStyle: "bold" as const,
    halign: "center" as const,
  });

  filaGrupos.push(
    { content: "No.", rowSpan: 2, styles: estiloGrupo([255, 255, 255]) },
    { content: "ESTUDIANTES", rowSpan: 2, styles: estiloGrupo([255, 255, 255]) },
  );
  let columna = 2;
  datos.evaluaciones.forEach((nombre, indice) => {
    const colorGrupo = coloresEvaluacionPdf[indice % coloresEvaluacionPdf.length];
    filaGrupos.push({
      content: `EVALUACIÓN ${nombre}`,
      colSpan: datos.componentes.length + 1,
      styles: estiloGrupo(colorGrupo),
    });
    datos.componentes.forEach((componente) => {
      filaComponentes.push({
        content: `${nombreComponentePdf(componente)} (MAXIMO ${componente.maximo} PUNTOS)`,
        styles: { fillColor: [248, 250, 252], fontStyle: "bold", halign: "center" },
      });
      componentesPorColumna.set(columna, componente);
      columna += 1;
    });
    filaComponentes.push({
      content: "NOTA TOTAL (MÁXIMO 100 PUNTOS)",
      styles: { fillColor: [248, 250, 252], fontStyle: "bold", halign: "center" },
    });
    columnasTotalesPdf.add(columna);
    columna += 1;
  });
  const encabezadosFinales = [
    "NOTA FINAL TOTAL",
    "2DA INSTANCIA",
    "NOTA FINAL",
    "NOTA EN LITERAL",
    "OBSERVACIONES",
  ];
  encabezadosFinales.forEach((titulo, indice) => {
    filaGrupos.push({ content: titulo, rowSpan: 2, styles: estiloGrupo([255, 255, 255]) });
    if (indice < 3) {
      titulosFinalesRotados.set(
        columna,
        ["NOTA\nFINAL\nTOTAL", "2DA\nINSTANCIA", "NOTA\nFINAL"][indice],
      );
    }
    columna += 1;
  });

  const estilosColumnas: Record<
    number,
    { cellWidth: number; halign?: "center" | "left"; fillColor?: [number, number, number] }
  > = {
    0: { cellWidth: 24, halign: "center" },
    1: { cellWidth: 120, halign: "left" },
  };
  const anchoComponente = datos.evaluaciones.length <= 3 ? 48 : 38;
  columna = 2;
  datos.evaluaciones.forEach((_, indiceEvaluacion) => {
    datos.componentes.forEach(() => {
      estilosColumnas[columna] = { cellWidth: anchoComponente, halign: "center" };
      columna += 1;
    });
    estilosColumnas[columna] = {
      cellWidth: 42,
      halign: "center",
      fillColor: coloresEvaluacionPdf[indiceEvaluacion % coloresEvaluacionPdf.length],
    };
    columna += 1;
  });
  [42, 42, 42, 105, 78].forEach((cellWidth, indice) => {
    estilosColumnas[columna + indice] = { cellWidth, halign: "center" };
  });

  // Aprovecha el ancho de A3 y mantiene proporciones para que los encabezados
  // no queden amontonados en una franja pequeña de la página.
  const anchoDisponible = pdf.internal.pageSize.getWidth() - 48;
  const anchoBase = Object.values(estilosColumnas).reduce((suma, estilo) => suma + estilo.cellWidth, 0);
  const factorAncho = anchoDisponible / anchoBase;
  Object.values(estilosColumnas).forEach((estilo) => {
    estilo.cellWidth *= factorAncho;
  });

  let ultimaPaginaTabla = 1;
  let ultimaPosicionTabla = 80;
  autoTable(pdf, {
    head: encabezados,
    body: filas,
    startY: 82,
    margin: { top: 82, right: 24, bottom: 36, left: 24 },
    theme: "grid",
    styles: {
      fontSize: 7,
      cellPadding: 3,
      overflow: "linebreak",
      valign: "middle",
      lineWidth: 0.6,
      lineColor: [0, 0, 0],
    },
    headStyles: {
      fillColor: [248, 250, 252],
      textColor: 0,
      fontStyle: "bold",
      halign: "center",
      lineWidth: 0.6,
      lineColor: [0, 0, 0],
    },
    alternateRowStyles: { fillColor: [248, 250, 252] },
    columnStyles: estilosColumnas,
    didParseCell: (data) => {
      if (data.section !== "head") return;
      const esComponente = data.row.index === 1 && componentesPorColumna.has(data.column.index);
      const esTotalParcial = data.row.index === 1 && columnasTotalesPdf.has(data.column.index);
      const esTituloFinal =
        data.row.index === 0 && titulosFinalesRotados.has(data.column.index);
      if (esComponente || esTotalParcial || esTituloFinal) {
        data.cell.text = [""];
        data.cell.styles.minCellHeight = 78;
      }
    },
    didDrawCell: (data) => {
      const componente =
        data.section === "head" && data.row.index === 1
          ? componentesPorColumna.get(data.column.index)
          : undefined;
      const esTotalParcial =
        data.section === "head" &&
        data.row.index === 1 &&
        columnasTotalesPdf.has(data.column.index);
      const tituloFinal =
        data.section === "head" && data.row.index === 0
          ? titulosFinalesRotados.get(data.column.index)
          : undefined;
      if (!componente && !esTotalParcial && !tituloFinal) return;
      const centerX = data.cell.x + data.cell.width / 2;
      const centerY = data.cell.y + data.cell.height / 2;
      pdf.setFont("helvetica", "bold");
      pdf.setFontSize(5.5);
      pdf.setTextColor(20, 32, 48);
      if (componente) {
        const lineasNombre = pdf.splitTextToSize(
          componente.nombre,
          Math.max(20, data.cell.width - 6),
        ) as string[];
        const lineasSubtitulo = componente.subtitulo
          ? (pdf.splitTextToSize(componente.subtitulo, Math.max(20, data.cell.width - 6)) as string[])
          : [];
        const lineas = [...lineasNombre, ...lineasSubtitulo];
        const altoLinea = 7;
        const altoTexto = (lineas.length + 1) * altoLinea;
        const inicioY = centerY - altoTexto / 2 + 5;
        pdf.text(lineas, centerX, inicioY, { align: "center", lineHeightFactor: 1.1 });
        pdf.setFontSize(5);
        pdf.setTextColor(220, 38, 38);
        pdf.text(`MAX. ${componente.maximo} PTS`, centerX, inicioY + lineas.length * altoLinea, {
          align: "center",
        });
      } else if (esTotalParcial) {
        pdf.text("NOTA TOTAL", centerX, centerY - 3, { align: "center" });
        pdf.setFontSize(5.5);
        pdf.setTextColor(220, 38, 38);
        pdf.text("MAX. 100 PTS", centerX, centerY + 6, { align: "center" });
      } else if (tituloFinal) {
        pdf.text(tituloFinal.split("\n"), centerX, centerY - 4, {
          align: "center",
          lineHeightFactor: 1.15,
        });
      }
    },
    didDrawPage: (data) => {
      if (data.pageNumber !== ultimaPaginaTabla) {
        ultimaPaginaTabla = data.pageNumber;
        ultimaPosicionTabla = data.cursor?.y ?? 82;
      } else if (data.cursor) {
        ultimaPosicionTabla = Math.max(ultimaPosicionTabla, data.cursor.y);
      }
      dibujarEncabezadoPdf(pdf, logo, datos);
      pdf.setFont("helvetica", "bold");
      pdf.setTextColor(100);
      pdf.text(
        `Página ${data.pageNumber}`,
        pdf.internal.pageSize.getWidth() - 24,
        pdf.internal.pageSize.getHeight() - 18,
        { align: "right" },
      );
    },
  });

  const alturaFooter = 156;
  const altoPagina = pdf.internal.pageSize.getHeight();
  let inicioFooter = ultimaPosicionTabla + 14;
  if (inicioFooter + alturaFooter > altoPagina - 28) {
    pdf.addPage();
    inicioFooter = 96;
    dibujarEncabezadoPdf(pdf, logo, datos);
    pdf.setTextColor(100);
    pdf.setFontSize(7);
    pdf.text(
      `Página ${pdf.getNumberOfPages()}`,
      pdf.internal.pageSize.getWidth() - 24,
      altoPagina - 18,
      { align: "right" },
    );
  }
  dibujarBloqueFinalPdf(pdf, datos, resumen, fecha, inicioFooter);
  pdf.save(nombreArchivo(datos, "pdf"));
}

function dibujarEncabezadoPdf(pdf: jsPDF, logo: string, datos: DatosExportacionNotas) {
  const anchoPagina = pdf.internal.pageSize.getWidth();
  pdf.addImage(logo, "PNG", 24, 10, 150, 39);
  pdf.setTextColor(0, 0, 0);
  pdf.setFont("helvetica", "bold");
  pdf.setFontSize(12);
  pdf.text(
    `ACTA DE CALIFICACIONES ${datos.regimen} POR ÁREA DE SABER Y CONOCIMIENTO`,
    anchoPagina / 2,
    68,
    { align: "center" },
  );
  pdf.setLineWidth(0.8);
  pdf.setDrawColor(0, 0, 0);
  pdf.line(24, 76, anchoPagina - 24, 76);
}

function dibujarBloqueFinalPdf(
  pdf: jsPDF,
  datos: DatosExportacionNotas,
  resumen: ReturnType<typeof resumenFilas>,
  fecha: string,
  inicioY: number,
) {
  const izquierdaX = 24;
  const izquierdaAncho = 300;
  const centroX = 430;
  const centroAncho = 390;
  const derechaX = 930;
  const derechaAncho = pdf.internal.pageSize.getWidth() - derechaX - 24;
  const altoFila = 18;
  const etiquetaAncho = 88;
  const campos = [
    ["PERIODO:", datos.periodo],
    ["TURNO:", datos.turno],
    ["CONSULTOR:", datos.consultor],
    ["ASIGNATURA:", `${datos.codigoAsignatura} - ${datos.asignatura}`],
    ["CARRERA:", datos.carrera],
    ["GRUPO / NIVEL:", `${datos.grupo} / ${datos.nivel}`],
  ];

  pdf.setDrawColor(0, 0, 0);
  pdf.setLineWidth(0.5);
  campos.forEach(([etiqueta, valor], indice) => {
    const y = inicioY + indice * altoFila;
    const valorAncho = izquierdaAncho - etiquetaAncho;
    pdf.rect(izquierdaX, y, etiquetaAncho, altoFila);
    pdf.rect(izquierdaX + etiquetaAncho, y, valorAncho, altoFila);
    pdf.setFont("helvetica", "bold");
    pdf.setFontSize(6.5);
    pdf.setTextColor(0, 0, 0);
    pdf.text(etiqueta, izquierdaX + 4, y + 12);
    pdf.setFont("helvetica", "normal");
    pdf.text(pdf.splitTextToSize(valor, valorAncho - 8).slice(0, 2), izquierdaX + etiquetaAncho + 4, y + 8);
  });

  const resumenY = inicioY + campos.length * altoFila + 8;
  const anchoEstado = izquierdaAncho / 4;
  [
    ["INSCRITOS", resumen.inscritos],
    ["APROBADOS", resumen.aprobados],
    ["REPROBADOS", resumen.reprobados],
    ["ABANDONO", resumen.abandono],
  ].forEach(([etiqueta, cantidad], indice) => {
    const x = izquierdaX + indice * anchoEstado;
    pdf.rect(x, resumenY, anchoEstado, 15);
    pdf.rect(x, resumenY + 15, anchoEstado, 18);
    pdf.setFont("helvetica", "bold");
    pdf.setFontSize(5.5);
    pdf.text(String(etiqueta), x + anchoEstado / 2, resumenY + 10, { align: "center" });
    pdf.setFont("helvetica", "normal");
    pdf.setFontSize(7);
    pdf.text(String(cantidad), x + anchoEstado / 2, resumenY + 27, { align: "center" });
  });

  pdf.setFont("helvetica", "bold");
  pdf.setFontSize(8);
  pdf.text("NOMBRE DOCENTE:", centroX, inicioY + 28);
  pdf.setFont("helvetica", "normal");
  pdf.setFontSize(8);
  pdf.text(datos.docente, centroX, inicioY + 49);
  pdf.line(centroX, inicioY + 55, centroX + centroAncho, inicioY + 55);
  pdf.setFont("helvetica", "bold");
  pdf.text("FECHA:", centroX, inicioY + 82);
  pdf.setFont("helvetica", "normal");
  pdf.text(fecha, centroX + 65, inicioY + 82);
  pdf.line(centroX, inicioY + 88, centroX + centroAncho, inicioY + 88);

  pdf.setFont("helvetica", "bold");
  pdf.setFontSize(8);
  pdf.text("DIRECCIÓN ACADÉMICA", derechaX + derechaAncho / 2, inicioY + 38, {
    align: "center",
  });
  pdf.line(derechaX, inicioY + 62, derechaX + derechaAncho, inicioY + 62);
}
