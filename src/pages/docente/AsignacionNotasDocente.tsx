import { Fragment, useEffect, useMemo, useState } from "react";
import { PlazosDocenteBanner } from "../../components/PlazosDocenteBanner";
import { AlertTriangle, ArrowLeft, BookOpen, Check, FileSpreadsheet, FileText, GraduationCap, Lock, Pencil, Upload, Users, X } from "lucide-react";
import {
  fetchDesgloseNotas,
  fetchEstudiantesOfertaDocente,
  fetchMisAsignaturas,
  saveDesgloseNotas,
} from "../../api/client";
import type { AsignaturaDocente, DetalleOfertaDocente } from "../../types/api";
import { PageHeader } from "../../components/PageHeader";
import { useAuth } from "../../hooks/AuthProvider";
import {
  exportarNotasExcel,
  exportarNotasPdf,
  type DatosExportacionNotas,
} from "../../utils/exportarNotasDocente";

interface ParcialNotas {
  tekno: string;
  mitek: string;
  etek: string;
  desing: string;
  training: string;
}

interface NotasElementoCompetencia {
  p1: string;
  p2: string;
  p3: string;
}

type InstanciaElementoCompetencia = "p1" | "p2" | "p3";

interface FilaNotaEstudiante {
  estudiante_id: number;
  nombre_completo: string;
  cedula_identidad: string;
  p1: ParcialNotas;
  p2: ParcialNotas;
  p3: ParcialNotas;
  ef: ParcialNotas;
  instancia: string;
  elementos: NotasElementoCompetencia[];
}

const emptyParcial = (): ParcialNotas => ({
  tekno: "",
  mitek: "",
  etek: "",
  desing: "",
  training: "",
});

const num = (v: string) => {
  const n = parseFloat(v);
  return Number.isFinite(n) ? n : 0;
};

const sumParcial = (p: ParcialNotas) =>
  num(p.tekno) + num(p.mitek) + num(p.etek) + num(p.desing) + num(p.training);

const normalizarTexto = (value: string) =>
  value
    .toUpperCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\s+/g, " ")
    .trim();

const CATALOGO_EC_POR_CODIGO: Record<string, number> = {
  // Rayos X (RAX)
  "PSB-101": 4,
  "MFB-102": 3,
  "SBV-103": 3,
  "ILI-104": 3,
  "FEL-105": 2,
  "PPR-106": 3,
  "RPB-107": 3,
  "TRT-108": 4,
  "TMS-109": 3,
  "PPI-110": 1,
  "TCC-201": 3,
  "ART-202": 2,
  "ECR-203": 3,
  "EDI-204": 5,
  "PPP-205": 1,
  // Enfermería (ENF)
  "PAU-102": 5,
  "ECS-103": 3,
  "TPB-104": 5,
  "SSR-105": 6,
  "AIM-106": 4,
  "SAB-201": 4,
  "VIG-202": 4,
  "MTR-203": 3,
  "IAP-204": 3,
};

const CATALOGO_EC_POR_NOMBRE: Record<string, number> = {
  "PROCESO DE SALUD EN BOLIVIA": 4,
  "MORFOFISIOLOGIA BASICA": 3,
  "SOPORTE BASICO DE VIDA": 3,
  "INTRODUCCION AL ROL LABORAL EN IMAGENOLOGIA": 3,
  "FISICA RADIOLOGICA Y EQUIPAMIENTO DE RAYOS X": 2,
  "TOMA Y PROCESAMIENTO DE IMAGENES RADIOGRAFICAS": 3,
  "RADIOBIOLOGIA, PROTECCION RADIOLOGICA Y BIOSEGURIDAD": 3,
  "TECNICA RADIOGRAFICA DE TORAX Y ABDOMEN": 4,
  "TECNICA RADIOGRAFICA DE LOS MIEMBROS SUPERIORES E INFERIORES": 3,
  "PRACTICA INTEGRADA": 1,
  "TECNICA RADIOGRAFICA DE LA COLUMNA VERTEBRAL Y CRANEO-CARA": 3,
  "ANATOMIA RADIOLOGICA, TOMOGRAFICA Y PATOLOGIA BASICA": 2,
  "ESTUDIOS CONTRASTADOS Y RADIOLOGIA INTRAOPERATORIA": 3,
  "ESTUDIOS ESPECIALES DE APOYO AL DIAGNOSTICO POR IMAGEN": 5,
  "PRACTICA PRE PROFESIONAL HOSPITALARIA": 1,
  "PRIMEROS AUXILIOS": 5,
  "EDUCACION, COMUNICACION Y SUS ESTRATEGIAS PARA LA PROMOCION DE LA SALUD": 3,
  "TECNICAS Y PROCEDIMIENTO BASICOS DE ENFERMERIA": 5,
  "SALUD SEXUAL Y REPRODUCTIVA": 6,
  "ATENCION INTEGRAL AL MENOR DE CINCO ANOS Y ESCOLAR": 4,
  "SANEAMIENTO BASICO": 4,
  "VIGILENCIA EPIDEMIOLOGICA": 4,
  "VIGILANCIA EPIDEMIOLOGICA": 4,
  "MEDICINA TRADICIONAL": 3,
  "INVESTIGACION, ACCION PARTICIPATIVA Y OPERATIVA": 3,
  "PRACTICA PRE PROFESIONAL EN ESTABLECIMIENTOS URBANOS Y RURALES": 1,
};

function obtenerCantidadECConfigurada(oferta: AsignaturaDocente): number | null {
  const codigo = normalizarTexto(oferta.asignatura_codigo || "");
  if (codigo && CATALOGO_EC_POR_CODIGO[codigo] !== undefined) {
    return CATALOGO_EC_POR_CODIGO[codigo];
  }
  const nombre = normalizarTexto(oferta.asignatura_nombre || "");
  if (nombre && CATALOGO_EC_POR_NOMBRE[nombre] !== undefined) {
    return CATALOGO_EC_POR_NOMBRE[nombre];
  }
  return null;
}

function notaElemento(fila: FilaNotaEstudiante, index: number): number | null {
  const elemento = fila.elementos[index];
  if (!elemento) return null;
  const notas = [elemento.p1, elemento.p2, elemento.p3]
    .map((nota) => String(nota ?? "").trim())
    .filter((nota) => nota !== "");
  if (notas.length === 0) return null;
  const ultima = Number(notas[notas.length - 1]);
  return Number.isFinite(ultima) ? ultima : null;
}

function calcularResultadoModular(
  fila: FilaNotaEstudiante,
  cantidadEC: number,
  indicesVisibles?: number[],
  minimoAprobacion = 61,
) {
  const indices = (indicesVisibles ?? Array.from({ length: cantidadEC }, (_, index) => index))
    .filter((index) => index >= 0 && index < cantidadEC);
  const notasPorElemento = indices
    .map((index) => notaElemento(fila, index))
    .filter((nota): nota is number => nota !== null);
  const promedio = notasPorElemento.length > 0
    ? Math.round((notasPorElemento.reduce((suma, nota) => suma + nota, 0) / notasPorElemento.length) * 100) / 100
    : 0;
  const aprobado = promedio >= minimoAprobacion;
  return {
    notasPorElemento,
    promedio,
    aprobado,
    observaciones: aprobado ? "APROBADO" : "REPROBADO",
  };
}


function calcularResultadoNota(fila: FilaNotaEstudiante, esIngles: boolean, esAnual: boolean) {
  const t1 = sumParcial(fila.p1);
  const t2 = sumParcial(fila.p2);
  const t3 = sumParcial(fila.p3);
  const t4 = sumParcial(fila.ef);
  const divisor = esIngles ? 3 : esAnual ? 4 : 3;
  const suma = esIngles ? t1 + t2 + t4 : esAnual ? t1 + t2 + t3 + t4 : t1 + t2 + t3;
  const prom = Math.round((suma / divisor) * 100) / 100;
  const instancia = num(fila.instancia);
  const notaFinal = esIngles
    ? prom < 61 && prom > 34 && instancia > 0
      ? instancia
      : prom
    : instancia > 0
      ? Math.max(prom, Math.min(instancia, 51))
      : prom;
  const aprobado = esIngles ? notaFinal > 60 : notaFinal >= 51;
  const observaciones = esIngles
    ? notaFinal === 0
      ? "ABANDONO"
      : aprobado
        ? "APROBADO"
        : "REPROBADO"
    : aprobado
      ? "APROBADO"
      : "REPROBADO";

  return { t1, t2, t3, t4, prom, instancia, notaFinal, aprobado, observaciones };
}

function numeroALiteral(n: number): string {
  const val = Math.round(Math.max(0, Math.min(100, n)));
  if (val === 100) return "CIEN";
  const unidades = ["CERO", "UNO", "DOS", "TRES", "CUATRO", "CINCO", "SEIS", "SIETE", "OCHO", "NUEVE"];
  const especiales = ["DIEZ", "ONCE", "DOCE", "TRECE", "CATORCE", "QUINCE", "DIECISÉIS", "DIECISIETE", "DIECIOCHO", "DIECINUEVE"];
  const decenas = ["", "", "VEINTE", "TREINTA", "CUARENTA", "CINCUENTA", "SESENTA", "SETENTA", "OCHENTA", "NOVENTA"];
  if (val < 10) return unidades[val];
  if (val < 20) return especiales[val - 10];
  if (val < 30) return val === 20 ? "VEINTE" : `VEINTI${unidades[val - 20]}`;
  const d = Math.floor(val / 10);
  const u = val % 10;
  return u === 0 ? decenas[d] : `${decenas[d]} Y ${unidades[u]}`;
}

function FragmentHead({ esIngles = false }: { esIngles?: boolean }) {
  if (esIngles) {
    return (
      <>
        <th className="px-1 py-1.5 text-center min-w-[75px]">SPEAKING (MAXIMO 20 PUNTOS)</th>
        <th className="px-1 py-1.5 text-center min-w-[75px]">LISTENING (MAXIMO 20 PUNTOS)</th>
        <th className="px-1 py-1.5 text-center min-w-[75px]">GRAMMAR (MAXIMO 30 PUNTOS)</th>
        <th className="px-1 py-1.5 text-center min-w-[75px]">WRITING (MAXIMO 10 PUNTOS)</th>
        <th className="px-1 py-1.5 text-center min-w-[75px]">READING (MAXIMO 20 PUNTOS)</th>
        <th className="px-1.5 py-1.5 text-center min-w-[75px]">NOTA TOTAL (MAXIMO 100 PUNTOS)</th>
      </>
    );
  }
  return (
    <>
      <th className="px-1 py-1.5 text-center min-w-[70px]">EXAMEN TEKNO (MAXIMO 30 PUNTOS)</th>
      <th className="px-1 py-1.5 text-center min-w-[70px]">EJERCICIOS MI-TEK (MAXIMO 10 PUNTOS)</th>
      <th className="px-1 py-1.5 text-center min-w-[70px]">EJERCICIOS E-TEK (MAXIMO 20 PUNTOS)</th>
      <th className="px-1 py-1.5 text-center min-w-[70px]">DESING-LAB (MAXIMO 20 PUNTOS)</th>
      <th className="px-1 py-1.5 text-center min-w-[75px]">TRAINING TECNOLÓGICO (MAXIMO 20 PUNTOS)</th>
      <th className="px-1.5 py-1.5 text-center min-w-[75px]">NOTA TOTAL (MAXIMO 100 PUNTOS)</th>
    </>
  );
}

export function AsignacionNotasDocentePage() {
  const { user } = useAuth();
  const [asignaturas, setAsignaturas] = useState<AsignaturaDocente[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedCarrera, setSelectedCarrera] = useState<string | null>(null);
  const [selectedOferta, setSelectedOferta] = useState<AsignaturaDocente | null>(null);
  const [detalleOferta, setDetalleOferta] = useState<DetalleOfertaDocente | null>(null);
  const [loadingAlumnos, setLoadingAlumnos] = useState(false);
  const [filas, setFilas] = useState<FilaNotaEstudiante[]>([]);
  const [cantidadEC, setCantidadEC] = useState(4);
  const [elementosVisibles, setElementosVisibles] = useState<boolean[]>([]);
  const [visibles, setVisibles] = useState({ p1: true, p2: false, p3: false, ef: false });
  const [advertencia, setAdvertencia] = useState<string | null>(null);
  const [mensajeExito, setMensajeExito] = useState<string | null>(null);
  const [exportando, setExportando] = useState<"pdf" | "excel" | null>(null);

  // Estado de notas bloqueadas por estudiante y parcial
  const [bloqueados, setBloqueados] = useState<
    Record<number, { p1?: boolean; p2?: boolean; p3?: boolean; ef?: boolean }>
  >({});
  // Bloqueo por Elemento de Competencia (Rayos X / Enfermería): estudiante -> E.C. -> bloqueado
  const [bloqueadosEC, setBloqueadosEC] = useState<Record<number, Record<number, boolean>>>({});

  // Modal de Registrar / Subir Notas
  const [modalSubir, setModalSubir] = useState(false);
  const [alcanceEstudiantes, setAlcanceEstudiantes] = useState<"todos" | "individual">("todos");
  const [estudiantesSeleccionados, setEstudiantesSeleccionados] = useState<number[]>([]);
  const [parcialesASubir, setParcialesASubir] = useState<{
    p1: boolean;
    p2: boolean;
    p3: boolean;
    ef: boolean;
  }>({ p1: true, p2: false, p3: false, ef: false });
  const [competenciasASubir, setCompetenciasASubir] = useState<number[]>([]);
  const [confirmandoSubida, setConfirmandoSubida] = useState(false);
  const [guardandoNotas, setGuardandoNotas] = useState(false);

  // Modal de Editar Notas (desbloquear parciales)
  const [modalEditar, setModalEditar] = useState(false);
  const [confirmandoEdicion, setConfirmandoEdicion] = useState(false);
  const [competenciasAEditar, setCompetenciasAEditar] = useState<number[]>([]);

  useEffect(() => {
    if (!advertencia) return;
    const t = setTimeout(() => setAdvertencia(null), 4500);
    return () => clearTimeout(t);
  }, [advertencia]);

  useEffect(() => {
    setLoading(true);
    fetchMisAsignaturas()
      .then((res) => setAsignaturas(Array.isArray(res) ? res : []))
      .finally(() => setLoading(false));
  }, []);

  const carreras = useMemo(() => {
    const map = new Map<string, AsignaturaDocente[]>();
    for (const a of asignaturas) {
      const key = a.carrera_nombre || "Sin Carrera";
      const list = map.get(key) || [];
      list.push(a);
      map.set(key, list);
    }
    return Array.from(map.entries()).map(([nombre, materias]) => ({
      nombre,
      materias,
      esAnual: materias.some((m) => (m.periodo_nombre || "").toUpperCase().includes("ANUAL")),
    }));
  }, [asignaturas]);

  const materiasCarrera = useMemo(() => {
    if (!selectedCarrera) return [];
    return asignaturas.filter((a) => (a.carrera_nombre || "Sin Carrera") === selectedCarrera);
  }, [asignaturas, selectedCarrera]);

  const handleSelectOferta = async (oferta: AsignaturaDocente) => {
    setSelectedOferta(oferta);
    setLoadingAlumnos(true);
    try {
      const [det, guardados] = await Promise.all([
        fetchEstudiantesOfertaDocente(oferta.oferta_id),
        fetchDesgloseNotas(oferta.oferta_id),
      ]);
      setDetalleOferta(det);
      const ests = det?.estudiantes || [];
      const mapGuardados = new Map(guardados.map((g) => [g.estudiante_id, g]));
      const cantidadECConfigurada = obtenerCantidadECConfigurada(oferta);
      const cantidadGuardada = guardados
        .map((g) => Number(g.p1?.cantidad_elementos_competencia))
        .find((cantidad) => Number.isInteger(cantidad) && cantidad >= 1 && cantidad <= 6);
      const cantidadElementos = cantidadECConfigurada ?? cantidadGuardada ?? 0;
      setCantidadEC(cantidadElementos);
      setElementosVisibles(Array.from({ length: cantidadElementos }, () => true));
      const nextBloq: Record<number, { p1?: boolean; p2?: boolean; p3?: boolean; ef?: boolean }> = {};
      const nextBloqEC: Record<number, Record<number, boolean>> = {};
      setFilas(
        ests.map((e) => {
          const g = mapGuardados.get(e.estudiante_id);
          if (g) {
            nextBloq[e.estudiante_id] = {
              p1: g.p1_locked,
              p2: g.p2_locked,
              p3: g.p3_locked,
              ef: g.ef_locked,
            };
            const ecLocksGuardados = g.ec_locked || {};
            const ecMap: Record<number, boolean> = {};
            for (let index = 0; index < cantidadElementos; index += 1) {
              const key = `ec_${index + 1}`;
              const lockGuardado = ecLocksGuardados[key];
              const tieneNota = [g.p1, g.p2, g.p3].some(
                (src) => String(src?.[key] ?? "").trim() !== "",
              );
              ecMap[index] = lockGuardado !== undefined
                ? Boolean(lockGuardado)
                : tieneNota && Boolean(g.p1_locked || g.p2_locked || g.p3_locked);
            }
            nextBloqEC[e.estudiante_id] = ecMap;
          }
          const toParcial = (src?: Record<string, string>): ParcialNotas => ({
            tekno: String(src?.tekno ?? ""),
            mitek: String(src?.mitek ?? ""),
            etek: String(src?.etek ?? ""),
            desing: String(src?.desing ?? ""),
            training: String(src?.training ?? ""),
          });
          return {
            estudiante_id: e.estudiante_id,
            nombre_completo: e.nombre_completo,
            cedula_identidad: e.cedula_identidad || "S/CI",
            p1: g ? toParcial(g.p1) : emptyParcial(),
            p2: g ? toParcial(g.p2) : emptyParcial(),
            p3: g ? toParcial(g.p3) : emptyParcial(),
            ef: g ? toParcial(g.ef) : emptyParcial(),
            instancia: g?.instancia ?? "",
            elementos: Array.from({ length: cantidadElementos }, (_, index) => {
              const key = `ec_${index + 1}`;
              return {
                p1: String(g?.p1?.[key] ?? ""),
                p2: String(g?.p2?.[key] ?? ""),
                p3: String(g?.p3?.[key] ?? ""),
              };
            }),
          };
        }),
      );
      setBloqueados(nextBloq);
      setBloqueadosEC(nextBloqEC);
    } catch (error) {
      setSelectedOferta(null);
      setAdvertencia(
        error instanceof Error
          ? `No se pudieron cargar las calificaciones: ${error.message}`
          : "No se pudieron cargar las calificaciones. Intente nuevamente.",
      );
    } finally {
      setLoadingAlumnos(false);
    }
  };

  const esCarreraModular = (() => {
    const carrera = normalizarTexto(selectedOferta?.carrera_nombre || selectedCarrera || "");
    return carrera.includes("ENFERMERIA") || carrera.includes("RAYOS X");
  })();

  const esIngles =
    (selectedCarrera || selectedOferta?.carrera_nombre || "")
      .toUpperCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .includes("INGLES") ||
    (selectedOferta?.asignatura_nombre || "")
      .toUpperCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .includes("INGLES");

  const MAX_POR_CAMPO: Record<keyof ParcialNotas, { max: number; label: string }> = esIngles
    ? {
        tekno: { max: 20, label: "SPEAKING" },
        mitek: { max: 20, label: "LISTENING" },
        etek: { max: 30, label: "GRAMMAR" },
        desing: { max: 10, label: "WRITING" },
        training: { max: 20, label: "READING" },
      }
    : {
        tekno: { max: 30, label: "EXAMEN TEKNO" },
        mitek: { max: 10, label: "EJERCICIOS MI-TEK" },
        etek: { max: 20, label: "EJERCICIOS E-TEK" },
        desing: { max: 20, label: "DESING-LAB" },
        training: { max: 20, label: "TRAINING TECNOLÓGICO" },
      };

  const updateParcial = (
    idx: number,
    parcialKey: "p1" | "p2" | "p3" | "ef",
    campo: keyof ParcialNotas,
    valor: string,
  ) => {
    const estId = filas[idx]?.estudiante_id;
    if (estId && bloqueados[estId]?.[parcialKey]) {
      setAdvertencia("Estas notas ya fueron registradas y están bloqueadas. No se pueden modificar.");
      return;
    }
    let validado = valor;
    if (valor !== "") {
      const parsed = Number(valor);
      if (Number.isNaN(parsed)) return;
      const { max, label } = MAX_POR_CAMPO[campo];
      if (parsed < 0) {
        validado = "0";
        setAdvertencia(`La nota mínima para "${label}" es 0 puntos. Se ajustó automáticamente.`);
      } else if (parsed > max) {
        validado = String(max);
        setAdvertencia(`El puntaje máximo para "${label}" es ${max} puntos. No puede exceder ese límite.`);
      }
    }
    setFilas((prev) =>
      prev.map((f, i) =>
        i === idx ? { ...f, [parcialKey]: { ...f[parcialKey], [campo]: validado } } : f,
      ),
    );
  };

  const updateNotaEC = (
    filaIndex: number,
    elementoIndex: number,
    instancia: InstanciaElementoCompetencia,
    valor: string,
  ) => {
    const fila = filas[filaIndex];
    const estaBloqueada = esCarreraModular
      ? Boolean(bloqueadosEC[fila.estudiante_id]?.[elementoIndex])
      : Boolean(bloqueados[fila.estudiante_id]?.[instancia]);
    if (estaBloqueada) {
      setAdvertencia(
        esCarreraModular
          ? "Este E.C. ya fue registrado y está bloqueado. Usá 'Editar Notas' para habilitarlo."
          : "Esta instancia ya fue registrada y está bloqueada. Desbloquéela para editarla.",
      );
      return;
    }
    if (valor !== "" && (!Number.isFinite(Number(valor)) || Number(valor) < 0 || Number(valor) > 100)) {
      setAdvertencia("La nota de cada Elemento de Competencia debe estar entre 0 y 100.");
      return;
    }
    setFilas((prev) =>
      prev.map((item, index) => {
        if (index !== filaIndex) return item;
        const elementos = [...item.elementos];
        elementos[elementoIndex] = { ...elementos[elementoIndex], [instancia]: valor };
        return { ...item, elementos };
      }),
    );
  };

  const cambiarCantidadEC = (cantidad: number) => {
    if (!Number.isInteger(cantidad) || cantidad < 0 || cantidad > 6) return;
    if (
      cantidad < cantidadEC &&
      filas.some((fila) =>
        fila.elementos.slice(cantidad).some((elemento) => elemento.p1 || elemento.p2 || elemento.p3),
      )
    ) {
      setAdvertencia("No se puede reducir el número de E.C. mientras los elementos que se quitarían tengan notas.");
      return;
    }
    setCantidadEC(cantidad);
    setElementosVisibles((prev) =>
      Array.from({ length: cantidad }, (_, index) => prev[index] !== false),
    );
    setFilas((prev) =>
      prev.map((fila) => ({
        ...fila,
        elementos: Array.from(
          { length: cantidad },
          (_, index) => fila.elementos[index] || { p1: "", p2: "", p3: "" },
        ),
      })),
    );
  };

  const esAnual = selectedOferta
    ? (selectedOferta.periodo_nombre || "").toUpperCase().includes("ANUAL")
    : false;
  const cantidadECConfigurada = selectedOferta
    ? obtenerCantidadECConfigurada(selectedOferta)
    : null;

  const indicesVisibles = useMemo(
    () =>
      elementosVisibles
        .map((visible, index) => (visible ? index : -1))
        .filter((index) => index >= 0 && index < cantidadEC),
    [elementosVisibles, cantidadEC],
  );

  const toggleElementoVisible = (index: number) => {
    setElementosVisibles((prev) => {
      const next = prev.map((visible, i) => (i === index ? !visible : visible));
      if (!next.some(Boolean)) return prev;
      return next;
    });
  };

  const mostrarTodosLosElementos = () => {
    setElementosVisibles(Array.from({ length: cantidadEC }, () => true));
  };

  const opcionesEvaluacion: Array<[keyof typeof visibles, string]> = esCarreraModular
    ? [
        ["p1", "1ra instancia"],
        ["p2", "2da instancia"],
        ["p3", "3ra instancia"],
      ]
    : esIngles
      ? [
          ["p1", "1er Parcial"],
          ["p2", "2do Parcial"],
          ["ef", "Evaluación Final"],
        ]
      : [
          ["p1", "1er Parcial"],
          ["p2", "2do Parcial"],
          ["p3", "3er Parcial"],
          ...(esAnual ? [["ef", "Evaluación Final"] as [keyof typeof visibles, string]] : []),
        ];
  const exportarNotas = async (formato: "pdf" | "excel") => {
    if (!selectedOferta) return;
    setExportando(formato);
    try {
      if (esCarreraModular) {
        const evaluaciones = [
          { key: "p1" as const, nombre: "1RA INSTANCIA" },
          { key: "p2" as const, nombre: "2DA INSTANCIA" },
          { key: "p3" as const, nombre: "3RA INSTANCIA" },
        ];
        const indicesExportar = indicesVisibles.length > 0
          ? indicesVisibles
          : Array.from({ length: cantidadEC }, (_, index) => index);
        const datos: DatosExportacionNotas = {
          estructuraModular: true,
          asignatura: selectedOferta.asignatura_nombre,
          codigoAsignatura: selectedOferta.asignatura_codigo || "-",
          carrera: selectedOferta.carrera_nombre || selectedCarrera || "Sin carrera",
          docente: user?.nombre_completo || "Docente",
          consultor: "-",
          nivel: selectedOferta.nivel_nombre || "Sin nivel",
          periodo: selectedOferta.periodo_nombre || "Sin periodo",
          turno: selectedOferta.turno_nombre || "Sin turno",
          grupo: selectedOferta.grupo_nombre || "Sin grupo",
          regimen: "MÓDULOS",
          componentes: indicesExportar.map((index) => ({
            nombre: `ELEMENTO DE COMPETENCIA N°${index + 1}`,
            subtitulo: "",
            maximo: 100,
          })),
          evaluaciones: evaluaciones.map(({ nombre }) => nombre),
          filas: filas.map((fila, index) => {
            const resultado = calcularResultadoModular(fila, cantidadEC, indicesExportar);
            return {
              numero: index + 1,
              estudiante: fila.nombre_completo,
              ci: fila.cedula_identidad,
              evaluaciones: evaluaciones.map(({ key, nombre }) => {
                const valores = indicesExportar.map((ecIndex) => num(fila.elementos[ecIndex]?.[key]));
                return {
                  nombre,
                  valores,
                  total: valores.length > 0
                    ? valores.reduce((suma, nota) => suma + nota, 0) / valores.length
                    : 0,
                };
              }),
              notaFinalTotal: resultado.promedio,
              instancia: "",
              notaFinal: resultado.promedio,
              literal: numeroALiteral(resultado.promedio),
              observaciones: resultado.observaciones,
            };
          }),
        };
        if (formato === "pdf") {
          await exportarNotasPdf(datos);
        } else {
          await exportarNotasExcel(datos);
        }
        return;
      }

      const evaluaciones = esIngles
        ? [
            { key: "p1" as const, nombre: "PRIMER PARCIAL" },
            { key: "p2" as const, nombre: "SEGUNDO PARCIAL" },
            { key: "ef" as const, nombre: "EVALUACIÓN FINAL" },
          ]
        : [
            { key: "p1" as const, nombre: "PRIMER PARCIAL" },
            { key: "p2" as const, nombre: "SEGUNDO PARCIAL" },
            { key: "p3" as const, nombre: "TERCER PARCIAL" },
            ...(esAnual ? [{ key: "ef" as const, nombre: "EVALUACIÓN FINAL" }] : []),
          ];
      const componentes = Object.entries(MAX_POR_CAMPO).map(([campo, item]) => ({
        campo: campo as keyof ParcialNotas,
        nombre: item.label,
        subtitulo: esIngles
          ? {
              tekno: "Expresión Oral",
              mitek: "Comprensión Auditiva",
              etek: "Gramática",
              desing: "Expresión Escrita",
              training: "Comprensión Lectora",
            }[campo as keyof ParcialNotas]
          : "",
        maximo: item.max,
      }));
      const datos: DatosExportacionNotas = {
        asignatura: selectedOferta.asignatura_nombre,
        codigoAsignatura: selectedOferta.asignatura_codigo || "-",
        carrera: selectedOferta.carrera_nombre || selectedCarrera || "Sin carrera",
        docente: user?.nombre_completo || "Docente",
        consultor: "-",
        nivel: selectedOferta.nivel_nombre || "Sin nivel",
        periodo: selectedOferta.periodo_nombre || "Sin periodo",
        turno: selectedOferta.turno_nombre || "Sin turno",
        grupo: selectedOferta.grupo_nombre || "Sin grupo",
        regimen: esAnual ? "ANUAL" : "SEMESTRAL",
        componentes: componentes.map(({ nombre, subtitulo, maximo }) => ({ nombre, subtitulo, maximo })),
        evaluaciones: evaluaciones.map((evaluacion) => evaluacion.nombre),
        filas: filas.map((fila, index) => {
          const resultado = calcularResultadoNota(fila, esIngles, esAnual);
          return {
            numero: index + 1,
            estudiante: fila.nombre_completo,
            ci: fila.cedula_identidad,
            evaluaciones: evaluaciones.map(({ key, nombre }) => ({
              nombre,
              valores: componentes.map(({ campo }) => num(fila[key][campo])),
              total: Math.min(resultado[
                key === "p1" ? "t1" : key === "p2" ? "t2" : key === "p3" ? "t3" : "t4"
              ], 100),
            })),
            notaFinalTotal: resultado.prom,
            instancia: fila.instancia,
            notaFinal: resultado.notaFinal,
            literal:
              resultado.observaciones === "ABANDONO"
                ? "------------------------------"
                : numeroALiteral(resultado.notaFinal),
            observaciones: resultado.observaciones,
          };
        }),
      };

      if (formato === "pdf") {
        await exportarNotasPdf(datos);
      } else {
        await exportarNotasExcel(datos);
      }
    } catch (error) {
      setAdvertencia(
        error instanceof Error
          ? `No se pudo exportar la planilla: ${error.message}`
          : "No se pudo exportar la planilla. Intente nuevamente.",
      );
    } finally {
      setExportando(null);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Portal Docente"
        title="Asignación de Notas"
        description="Selecciona tu carrera y asignatura para registrar, clasificar y consultar las calificaciones."
      />
      <PlazosDocenteBanner tipo="NOTAS" />

      {!selectedCarrera && (
        <div className="space-y-3">
          <h2 className="text-sm font-bold uppercase tracking-wider text-slate-500">
            1. Selecciona una Carrera
          </h2>
          {loading ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-400">
              Cargando carreras asignadas...
            </div>
          ) : carreras.length === 0 ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-400">
              No tienes asignaturas asignadas actualmente.
            </div>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {carreras.map((c) => (
                <button
                  key={c.nombre}
                  type="button"
                  onClick={() => setSelectedCarrera(c.nombre)}
                  className="flex flex-col items-start gap-2 rounded-2xl border border-slate-200 bg-white p-5 text-left shadow-sm transition hover:border-teal-400 hover:shadow-md"
                >
                  <div className="flex w-full items-center justify-between">
                    <span className="rounded-xl bg-teal-50 p-2 text-teal-700">
                      <GraduationCap className="h-5 w-5" />
                    </span>
                    <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-bold text-slate-700">
                      {c.esAnual ? "ANUAL" : "SEMESTRAL"}
                    </span>
                  </div>
                  <p className="mt-1 text-base font-bold text-slate-800">{c.nombre}</p>
                  <p className="text-xs text-slate-500">{c.materias.length} asignatura(s)</p>
                </button>
              ))}
            </div>
          )}
          {esCarreraModular && cantidadEC === 0 && (
            <p className="text-xs font-semibold text-amber-800" role="alert">
              No se encontró una configuración para esta asignatura. Indique su N° de E.C. (1 a 6) para continuar.
            </p>
          )}
        </div>
      )}

      {selectedCarrera && !selectedOferta && (
        <div className="space-y-4">
          <button
            type="button"
            onClick={() => setSelectedCarrera(null)}
            className="inline-flex items-center gap-1.5 text-xs font-bold text-teal-700 hover:underline"
          >
            <ArrowLeft className="h-4 w-4" /> Volver a Carreras
          </button>

          <h2 className="text-sm font-bold uppercase tracking-wider text-slate-500">
            2. Asignaturas de {selectedCarrera}
          </h2>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {materiasCarrera.map((m) => {
              const anual = (m.periodo_nombre || "").toUpperCase().includes("ANUAL");
              return (
                <button
                  key={m.oferta_id}
                  type="button"
                  onClick={() => void handleSelectOferta(m)}
                  className="flex flex-col items-start gap-2 rounded-2xl border border-slate-200 bg-white p-5 text-left shadow-sm transition hover:border-teal-400 hover:shadow-md"
                >
                  <div className="flex w-full items-center justify-between">
                    <span className="rounded-xl bg-indigo-50 p-2 text-indigo-700">
                      <BookOpen className="h-5 w-5" />
                    </span>
                    <span className="rounded-full bg-amber-50 px-2.5 py-0.5 text-[11px] font-bold text-amber-700">
                      {anual ? "ANUAL" : "SEMESTRAL"}
                    </span>
                  </div>
                  <p className="mt-1 text-sm font-bold text-slate-800">{m.asignatura_nombre}</p>
                  <p className="text-xs text-slate-500">
                    Turno: {m.turno_nombre} · Grupo: {m.grupo_nombre}
                  </p>
                  <p className="text-[11px] text-slate-400">{m.periodo_nombre}</p>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {selectedOferta && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => {
                setSelectedOferta(null);
                setDetalleOferta(null);
                setFilas([]);
              }}
              className="inline-flex items-center gap-1.5 text-xs font-bold text-teal-700 hover:underline"
            >
              <ArrowLeft className="h-4 w-4" /> Volver a Asignaturas
            </button>
            <span className="rounded-full bg-amber-50 px-3 py-1 text-xs font-bold text-amber-800">
              Calificaciones en línea
            </span>
          </div>

          <div className="rounded-2xl bg-gradient-to-r from-[#1e3a5f] to-[#2b4c7e] p-5 text-white shadow-md">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="flex items-center gap-2 mb-1">
                  <span className="rounded-full bg-[#dc661f] px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-white">
                    {esCarreraModular ? "Módulos" : esAnual ? "Régimen Anual" : "Régimen Semestral"}
                  </span>
                  <span className="text-xs text-slate-200">
                    {selectedOferta.carrera_nombre}
                  </span>
                </div>
                <h3 className="text-lg font-black tracking-tight text-white">
                  {selectedOferta.asignatura_nombre}
                </h3>
                <p className="mt-0.5 text-xs text-slate-300">
                  Turno: <strong className="text-white">{selectedOferta.turno_nombre}</strong> · Grupo:{" "}
                  <strong className="text-white">{selectedOferta.grupo_nombre}</strong>
                </p>
              </div>
              <div className="inline-flex items-center gap-2 rounded-xl bg-white/15 px-3.5 py-2 text-xs font-bold text-white backdrop-blur-sm">
                <Users className="h-4 w-4 text-amber-300" />
                {detalleOferta?.estudiantes?.length ?? filas.length} estudiante(s)
              </div>
            </div>
          </div>

          {advertencia && (
            <div className="flex items-center justify-between gap-3 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-xs font-semibold text-amber-900 shadow-sm">
              <div className="flex items-center gap-2.5">
                <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600" />
                <span>{advertencia}</span>
              </div>
              <button
                type="button"
                onClick={() => setAdvertencia(null)}
                className="rounded-lg p-1 text-amber-700 hover:bg-amber-100"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-200 bg-white p-3.5 shadow-sm">
            <div className="flex flex-wrap items-center gap-2">
              <div className={esCarreraModular ? "hidden" : "flex flex-wrap items-center gap-2"}>
                <span className="text-xs font-extrabold uppercase tracking-wider text-slate-500 mr-1">
                  Evaluaciones:
                </span>
                {(
                  (esIngles
                  ? [
                      ["p1", "1er Parcial"],
                      ["p2", "2do Parcial"],
                      ["ef", "Evaluación Final"],
                    ]
                  : [
                      ["p1", "1er Parcial"],
                      ["p2", "2do Parcial"],
                      ["p3", "3er Parcial"],
                      ...(esAnual ? [["ef", "Evaluación Final"] as const] : []),
                    ]) as ReadonlyArray<readonly ["p1" | "p2" | "p3" | "ef", string]>
                ).map(([key, label]) => {
                  const active = visibles[key];
                  return (
                    <button
                      key={key}
                      type="button"
                      aria-pressed={active}
                      aria-label={`${active ? "Ocultar" : "Mostrar"} ${label}`}
                      onClick={() => setVisibles((prev) => ({ ...prev, [key]: !prev[key] }))}
                      className={`rounded-xl px-3.5 py-1.5 text-xs font-bold transition-all ${active
                        ? "bg-[#1e3a5f] text-white shadow-sm ring-2 ring-[#1e3a5f]/20"
                        : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                        }`}
                    >
                      {active ? "✓ " : "+ "}
                      {label}
                    </button>
                  );
                })}
              </div>
              {esCarreraModular && cantidadEC > 0 && (
                <div className="ml-2 flex flex-wrap items-center gap-1.5 border-l border-slate-200 pl-3">
                  <span className="mr-1 text-xs font-bold text-slate-600">Elementos:</span>
                  {Array.from({ length: cantidadEC }, (_, index) => {
                    const activo = elementosVisibles[index] !== false;
                    return (
                      <button
                        key={`seleccionar-ec-${index + 1}`}
                        type="button"
                        aria-pressed={activo}
                        aria-label={`${activo ? "Ocultar" : "Mostrar"} elemento de competencia número ${index + 1}`}
                        title={activo ? "Ocultar de la tabla y de la exportación" : "Mostrar en la tabla y en la exportación"}
                        onClick={() => toggleElementoVisible(index)}
                        className={`rounded-lg px-2.5 py-1.5 text-xs font-bold transition-all ${
                          activo
                            ? "bg-sky-100 text-sky-800 ring-1 ring-sky-300"
                            : "bg-slate-100 text-slate-500 hover:bg-slate-200"
                        }`}
                      >
                        {activo ? "✓ " : ""}E.C. N°{index + 1}
                      </button>
                    );
                  })}
                  <button
                    type="button"
                    onClick={mostrarTodosLosElementos}
                    className="rounded-lg px-2 py-1.5 text-[11px] font-bold text-[#1e3a5f] underline"
                  >
                    Todos
                  </button>
                </div>
              )}
              {esCarreraModular && (
                <label className="ml-2 inline-flex items-center gap-2 text-xs font-bold text-slate-600">
                  N° de E.C.
                  <input
                    aria-label="Número de elementos de competencia"
                    type="number"
                    min={1}
                    max={6}
                    step={1}
                    value={cantidadEC || ""}
                    disabled={cantidadECConfigurada !== null}
                    title={
                      cantidadECConfigurada !== null
                        ? "Cantidad definida por el código o nombre de la asignatura."
                        : "Asigne entre 1 y 6 E.C. para esta asignatura."
                    }
                    onChange={(event) => cambiarCantidadEC(Number(event.target.value))}
                    className="w-16 rounded-lg border border-slate-200 px-2 py-1.5 text-center font-mono text-xs font-semibold outline-none focus:border-teal-500"
                  />
                </label>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setAlcanceEstudiantes("todos");
                  setEstudiantesSeleccionados(filas.map((f) => f.estudiante_id));
                  setParcialesASubir({
                    p1: esCarreraModular || visibles.p1,
                    p2: esCarreraModular || visibles.p2,
                    p3: esCarreraModular || visibles.p3,
                    ef: !esCarreraModular && esAnual && visibles.ef,
                  });
                  if (esCarreraModular) {
                    const bloqueadas = new Set<number>();
                    for (const f of filas) {
                      const locks = bloqueadosEC[f.estudiante_id] || {};
                      for (const [idx, locked] of Object.entries(locks)) {
                        if (locked) bloqueadas.add(Number(idx));
                      }
                    }
                    setCompetenciasAEditar(
                      bloqueadas.size > 0
                        ? Array.from(bloqueadas).sort((a, b) => a - b)
                        : Array.from({ length: cantidadEC }, (_, index) => index),
                    );
                  }
                  setConfirmandoEdicion(false);
                  setModalEditar(true);
                }}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#1e3a5f] bg-white px-3.5 py-2 text-xs font-extrabold text-[#1e3a5f] shadow-sm transition hover:bg-blue-50 active:scale-95"
              >
                <Pencil className="h-3.5 w-3.5" />
                Editar Notas
              </button>

              <button
                type="button"
                onClick={() => {
                  setAlcanceEstudiantes("todos");
                  setEstudiantesSeleccionados(filas.map((f) => f.estudiante_id));
                  setParcialesASubir({
                    p1: esCarreraModular || visibles.p1,
                    p2: esCarreraModular || visibles.p2,
                    p3: esCarreraModular || visibles.p3,
                    ef: !esCarreraModular && esAnual && visibles.ef,
                  });
                  if (esCarreraModular) {
                    const ecsConDatos = Array.from(
                      new Set(
                        filas.flatMap((f) =>
                          f.elementos.map((elemento, index) =>
                            [elemento.p1, elemento.p2, elemento.p3].some(
                              (valor) => String(valor ?? "").trim() !== "",
                            )
                              ? index
                              : -1,
                          ),
                        ),
                      ),
                    )
                      .filter((index) => index >= 0)
                      .sort((a, b) => a - b);
                    setCompetenciasASubir(
                      ecsConDatos.length > 0
                        ? ecsConDatos
                        : indicesVisibles.length > 0
                          ? indicesVisibles
                          : Array.from({ length: cantidadEC }, (_, index) => index),
                    );
                  }
                  setConfirmandoSubida(false);
                  setModalSubir(true);
                }}
                className="inline-flex items-center gap-2 rounded-xl bg-[#dc661f] px-4 py-2 text-xs font-extrabold text-white shadow-sm transition hover:bg-[#c55615] active:scale-95"
              >
                <Upload className="h-3.5 w-3.5" />
                Registrar / Subir Notas
              </button>

              <button
                type="button"
                disabled={exportando !== null || filas.length === 0 || (esCarreraModular && cantidadEC === 0)}
                onClick={() => void exportarNotas("pdf")}
                className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-white px-3.5 py-2 text-xs font-extrabold text-rose-700 shadow-sm transition hover:bg-rose-50 active:scale-95 disabled:cursor-not-allowed disabled:opacity-50"
                title={esCarreraModular ? "Descargar PDF de los E.C. marcados" : "Descargar todas las notas en PDF"}
              >
                <FileText className="h-3.5 w-3.5" />
                {exportando === "pdf" ? "Generando PDF..." : "Exportar PDF"}
              </button>

              <button
                type="button"
                disabled={exportando !== null || filas.length === 0 || (esCarreraModular && cantidadEC === 0)}
                onClick={() => void exportarNotas("excel")}
                className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-white px-3.5 py-2 text-xs font-extrabold text-emerald-700 shadow-sm transition hover:bg-emerald-50 active:scale-95 disabled:cursor-not-allowed disabled:opacity-50"
                title={esCarreraModular ? "Descargar Excel de los E.C. marcados" : "Descargar todas las notas en Excel"}
              >
                <FileSpreadsheet className="h-3.5 w-3.5" />
                {exportando === "excel" ? "Generando Excel..." : "Exportar Excel"}
              </button>
            </div>
          </div>

          {mensajeExito && (
            <div className="flex items-center justify-between gap-3 rounded-xl border border-emerald-300 bg-emerald-50 px-4 py-3 text-xs font-semibold text-emerald-900 shadow-sm">
              <div className="flex items-center gap-2">
                <Lock className="h-4 w-4 text-emerald-600" />
                <span>{mensajeExito}</span>
              </div>
              <button
                type="button"
                onClick={() => setMensajeExito(null)}
                className="rounded-lg p-1 text-emerald-700 hover:bg-emerald-100"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          )}

          {esCarreraModular && cantidadEC > 0 && (
            <p className="text-[10px] font-semibold text-slate-500">
              El promedio y estado se calculan con los E.C. marcados. Al registrar, la nota final usa todos los E.C.
              calificados. Mínimo aprobatorio: 61.
            </p>
          )}

          {esCarreraModular ? (
            <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-md">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 bg-slate-50 text-[10px] font-bold uppercase text-slate-600">
                  <tr>
                    <th className="px-2 py-2.5 text-center" rowSpan={2}>N°</th>
                    <th className="px-3 py-2.5" rowSpan={2}>Nombre de estudiantes</th>
                    {indicesVisibles.map((ecIndex) => (
                      <th key={`ec-head-${ecIndex}`} className="bg-sky-50 px-2 py-2 text-center" colSpan={3}>
                        ELEMENTO DE COMPETENCIA N°{ecIndex + 1}
                      </th>
                    ))}
                    <th className="px-3 py-2.5 text-center" rowSpan={2}>PROMEDIO NUMERAL</th>
                    <th className="px-3 py-2.5 text-center" rowSpan={2}>PROMEDIO LITERAL</th>
                    <th className="px-3 py-2.5 text-center" rowSpan={2}>ESTADO</th>
                  </tr>
                  <tr>
                    {indicesVisibles.map((ecIndex) => (
                      <Fragment key={`ec-sub-${ecIndex}`}>
                        <th className="px-2 py-2 text-center">1RA</th>
                        <th className="px-2 py-2 text-center">2DA</th>
                        <th className="px-2 py-2 text-center">3RA</th>
                      </Fragment>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {loadingAlumnos ? (
                    <tr>
                      <td colSpan={2 + indicesVisibles.length * 3 + 3} className="px-4 py-8 text-center text-slate-400">
                        Cargando estudiantes...
                      </td>
                    </tr>
                  ) : filas.length === 0 ? (
                    <tr>
                      <td colSpan={2 + indicesVisibles.length * 3 + 3} className="px-4 py-8 text-center text-slate-400">
                        No hay estudiantes inscritos en esta asignatura.
                      </td>
                    </tr>
                  ) : (
                    filas.map((fila, filaIndex) => {
                      const resultado = calcularResultadoModular(fila, cantidadEC, indicesVisibles);
                      const instancias: Array<[InstanciaElementoCompetencia, string]> = [
                        ["p1", "1ra"],
                        ["p2", "2da"],
                        ["p3", "3ra"],
                      ];
                      return (
                        <tr key={fila.estudiante_id} className="hover:bg-slate-50/70">
                          <td className="px-2 py-2 text-center font-bold text-slate-500">{filaIndex + 1}</td>
                          <td className="px-3 py-2 min-w-[190px]">
                            <p className="font-bold text-slate-800">{fila.nombre_completo}</p>
                            <p className="text-[10px] text-slate-400">CI: {fila.cedula_identidad}</p>
                          </td>
                          {indicesVisibles.map((ecIndex) =>
                            instancias.map(([key, label]) => {
                              const isLocked = Boolean(bloqueadosEC[fila.estudiante_id]?.[ecIndex]);
                              return (
                                <td key={`${ecIndex}-${key}`} className="px-1 py-1.5 text-center">
                                  <input
                                    aria-label={`${fila.nombre_completo}, E.C. ${ecIndex + 1}, ${label} instancia`}
                                    type="number"
                                    min={0}
                                    max={100}
                                    step="any"
                                    placeholder="—"
                                    disabled={isLocked}
                                    value={fila.elementos[ecIndex]?.[key] ?? ""}
                                    onChange={(event) =>
                                      updateNotaEC(filaIndex, ecIndex, key, event.target.value)
                                    }
                                    title={isLocked ? "Instancia registrada y bloqueada" : undefined}
                                    className={`w-14 rounded-lg border px-1 py-1.5 text-center font-mono text-[11px] font-semibold outline-none ${isLocked
                                      ? "cursor-not-allowed border-slate-200 bg-slate-100 text-slate-500"
                                      : "border-slate-200 bg-slate-50/60 text-slate-800 focus:border-[#dc661f] focus:bg-white focus:ring-2 focus:ring-[#dc661f]/20"
                                      }`}
                                  />
                                </td>
                              );
                            }),
                          )}
                          <td className="px-3 py-2 text-center font-mono font-bold text-slate-800">
                            {cantidadEC > 0 && indicesVisibles.length > 0 ? resultado.promedio : "—"}
                          </td>
                          <td className="px-3 py-2 text-center text-[10px] font-bold text-slate-700">
                            {cantidadEC > 0 && indicesVisibles.length > 0 ? numeroALiteral(resultado.promedio) : "—"}
                          </td>
                          <td className="px-3 py-2 text-center">
                            <span
                              className={`inline-flex rounded-full px-2 py-0.5 text-[10px] font-bold ${resultado.aprobado
                                ? "bg-emerald-50 text-emerald-700"
                                : "bg-red-50 text-red-700"
                                }`}
                            >
                              {cantidadEC > 0 && indicesVisibles.length > 0 ? resultado.observaciones : "SIN E.C."}
                            </span>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          ) : (
          <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-md">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 text-[10px] font-bold uppercase text-slate-600">
                <tr>
                  <th className="px-2 py-2.5 text-center" rowSpan={2}>No.</th>
                  <th className="px-3 py-2.5" rowSpan={2}>ESTUDIANTES</th>
                  {visibles.p1 && (
                    <th className="px-2 py-2 text-center bg-sky-50" colSpan={6}>
                      EVALUACIÓN PRIMER PARCIAL
                    </th>
                  )}
                  {visibles.p2 && (
                    <th className="px-2 py-2 text-center bg-orange-50" colSpan={6}>
                      EVALUACIÓN SEGUNDO PARCIAL
                    </th>
                  )}
                  {!esIngles && visibles.p3 && (
                    <th className="px-2 py-2 text-center bg-violet-50" colSpan={6}>
                      EVALUACIÓN TERCER PARCIAL
                    </th>
                  )}
                  {(esIngles || esAnual) && visibles.ef && (
                    <th className="px-2 py-2 text-center bg-rose-50" colSpan={6}>
                      EVALUACIÓN FINAL
                    </th>
                  )}
                  <th className="px-2 py-2.5 text-center" rowSpan={2}>NOTA FINAL TOTAL</th>
                  <th className="px-2 py-2.5 text-center" rowSpan={2}>2DA INSTANCIA</th>
                  <th className="px-2 py-2.5 text-center" rowSpan={2}>NOTA FINAL</th>
                  <th className="px-2 py-2.5 text-center" rowSpan={2}>NOTA EN LITERAL</th>
                  <th className="px-2 py-2.5 text-center" rowSpan={2}>OBSERVACIONES</th>
                </tr>
                <tr className="text-[9px] text-slate-500">
                  {visibles.p1 && <FragmentHead esIngles={esIngles} />}
                  {visibles.p2 && <FragmentHead esIngles={esIngles} />}
                  {!esIngles && visibles.p3 && <FragmentHead esIngles={esIngles} />}
                  {(esIngles || esAnual) && visibles.ef && <FragmentHead esIngles={esIngles} />}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {loadingAlumnos ? (
                  <tr>
                    <td colSpan={23} className="px-4 py-8 text-center text-slate-400">
                      Cargando estudiantes...
                    </td>
                  </tr>
                ) : filas.length === 0 ? (
                  <tr>
                    <td colSpan={23} className="px-4 py-8 text-center text-slate-400">
                      No hay estudiantes inscritos en esta asignatura.
                    </td>
                  </tr>
                ) : (
                  filas.map((f, idx) => {
                    const { t1, t2, t3, t4, prom, notaFinal, aprobado, observaciones } =
                      calcularResultadoNota(f, esIngles, esAnual);

                    const renderInputs = (pKey: "p1" | "p2" | "p3" | "ef", total: number) => {
                      const isLocked = Boolean(bloqueados[f.estudiante_id]?.[pKey]);
                      const camposLista = esIngles
                        ? ([
                            ["tekno", 20],
                            ["mitek", 20],
                            ["etek", 30],
                            ["desing", 10],
                            ["training", 20],
                          ] as const)
                        : ([
                            ["tekno", 30],
                            ["mitek", 10],
                            ["etek", 20],
                            ["desing", 20],
                            ["training", 20],
                          ] as const);
                      return (
                        <>
                          {camposLista.map(([campo, maxVal]) => (
                            <td key={campo} className="px-1 py-1.5">
                              <input
                                type="number"
                                min={0}
                                max={maxVal}
                                placeholder="0"
                                disabled={isLocked}
                                readOnly={isLocked}
                                value={f[pKey][campo]}
                                onChange={(e) => updateParcial(idx, pKey, campo, e.target.value)}
                                title={isLocked ? "Nota registrada y bloqueada" : undefined}
                                className={`w-12 rounded-lg border px-1 py-1.5 text-center font-mono text-[11px] font-semibold outline-none transition placeholder:text-slate-400 ${isLocked
                                  ? "cursor-not-allowed border-slate-200 bg-slate-100 text-slate-500"
                                  : "border-slate-200 bg-slate-50/60 text-slate-800 focus:border-[#dc661f] focus:bg-white focus:ring-2 focus:ring-[#dc661f]/20"
                                  }`}
                              />
                            </td>
                          ))}
                          <td className="px-1.5 py-1.5 text-center font-mono font-bold text-slate-800">
                            <span className="inline-flex items-center gap-1">
                              {Math.min(total, 100)}
                              {isLocked && <Lock className="h-3 w-3 text-emerald-600" />}
                            </span>
                          </td>
                        </>
                      );
                    };

                    return (
                      <tr key={f.estudiante_id} className="hover:bg-slate-50/70">
                        <td className="px-2 py-2 text-center font-bold text-slate-500">{idx + 1}</td>
                        <td className="px-3 py-2 min-w-[190px]">
                          <p className="font-bold text-slate-800">{f.nombre_completo}</p>
                          <p className="text-[10px] text-slate-400">CI: {f.cedula_identidad}</p>
                        </td>
                        {visibles.p1 && renderInputs("p1", t1)}
                        {visibles.p2 && renderInputs("p2", t2)}
                        {!esIngles && visibles.p3 && renderInputs("p3", t3)}
                        {(esIngles || esAnual) && visibles.ef && renderInputs("ef", t4)}
                        <td className="px-2 py-2 text-center font-mono font-bold text-slate-700">
                          {prom}
                        </td>
                        <td className="px-1 py-1.5">
                          <input
                            type="number"
                            min={0}
                            max={100}
                            placeholder="0"
                            value={f.instancia}
                            onChange={(e) =>
                              setFilas((prev) =>
                                prev.map((row, i) =>
                                  i === idx ? { ...row, instancia: e.target.value } : row,
                                ),
                              )
                            }
                            className="w-12 rounded border border-slate-200 px-1 py-1 text-center font-mono text-[11px] outline-none focus:border-teal-500"
                          />
                        </td>
                        <td className="px-2 py-2 text-center font-mono text-sm font-black text-slate-900">
                          {notaFinal}
                        </td>
                        <td className="px-2 py-2 text-center text-[10px] font-bold text-slate-700">
                          {numeroALiteral(notaFinal)}
                        </td>
                        <td className="px-2 py-2 text-center">
                          <span
                            className={`inline-flex rounded-full px-2 py-0.5 text-[10px] font-bold ${aprobado
                              ? "bg-emerald-50 text-emerald-700"
                              : "bg-red-50 text-red-700"
                              }`}
                          >
                            {observaciones}
                          </span>
                          {notaFinal > 0 && notaFinal < 51 && (
                            <span
                              title="Promedio bajo (< 51)"
                              className="mt-1 inline-flex items-center gap-0.5 rounded-full bg-amber-50 px-2 py-0.5 text-[9px] font-bold text-amber-700"
                            >
                              ⚠️ Riesgo (&lt;51)
                            </span>
                          )}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
          )}
        </div>
      )}

      {/* MODAL: REGISTRAR / SUBIR NOTAS */}
      {modalSubir && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-sm">
          <div className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-orange-100 text-[#dc661f]">
                  <Upload className="h-4 w-4" />
                </div>
                <div>
                  <h4 className="text-sm font-black text-[#1e3a5f] uppercase tracking-wide">
                    Registrar / Subir Notas
                  </h4>
                  <p className="text-[11px] text-slate-500">{selectedOferta?.asignatura_nombre}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setModalSubir(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {!confirmandoSubida ? (
              <div className="mt-4 space-y-4">
                {/* Paso 1: Elegir estudiantes */}
                <div>
                  <label className="block text-xs font-extrabold uppercase tracking-wider text-slate-600 mb-2">
                    1. ¿A quiénes deseas subir las notas?
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setAlcanceEstudiantes("todos");
                        setEstudiantesSeleccionados(filas.map((f) => f.estudiante_id));
                      }}
                      className={`rounded-xl border px-3 py-2 text-xs font-bold transition ${alcanceEstudiantes === "todos"
                        ? "border-[#1e3a5f] bg-blue-50 text-[#1e3a5f]"
                        : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                        }`}
                    >
                      Todos los estudiantes ({filas.length})
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setAlcanceEstudiantes("individual");
                        setEstudiantesSeleccionados([]);
                      }}
                      className={`rounded-xl border px-3 py-2 text-xs font-bold transition ${alcanceEstudiantes === "individual"
                        ? "border-[#dc661f] bg-orange-50 text-[#dc661f]"
                        : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                        }`}
                    >
                      Uno por uno (Elegir)
                    </button>
                  </div>

                  {alcanceEstudiantes === "individual" && (
                    <div className="mt-2 max-h-36 overflow-y-auto rounded-xl border border-slate-200 bg-slate-50 p-2 space-y-1">
                      {filas.map((f) => {
                        const checked = estudiantesSeleccionados.includes(f.estudiante_id);
                        return (
                          <label
                            key={f.estudiante_id}
                            className="flex items-center gap-2 rounded-lg px-2 py-1 text-xs cursor-pointer hover:bg-white"
                          >
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={(e) => {
                                if (e.target.checked) {
                                  setEstudiantesSeleccionados((p) => [...p, f.estudiante_id]);
                                } else {
                                  setEstudiantesSeleccionados((p) =>
                                    p.filter((id) => id !== f.estudiante_id)
                                  );
                                }
                              }}
                              className="accent-[#dc661f]"
                            />
                            <span className="font-semibold text-slate-700">{f.nombre_completo}</span>
                          </label>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Paso 2: Elegir competencias (modular) o parciales */}
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <label className="block text-xs font-extrabold uppercase tracking-wider text-slate-600">
                      2. ¿Qué {esCarreraModular ? "competencias deseas registrar y bloquear" : "evaluaciones deseas subir"}?
                    </label>
                    <button
                      type="button"
                      onClick={() => {
                        if (esCarreraModular) {
                          setCompetenciasASubir(Array.from({ length: cantidadEC }, (_, index) => index));
                        } else {
                          setParcialesASubir({
                            p1: true,
                            p2: true,
                            p3: true,
                            ef: !esCarreraModular && esAnual,
                          });
                        }
                      }}
                      className="text-[11px] font-bold text-[#1e3a5f] underline"
                    >
                      {esCarreraModular ? "Todas las competencias" : "Todos los parciales"}
                    </button>
                  </div>
                  {esCarreraModular ? (
                    <div className="flex flex-wrap gap-2">
                      {Array.from({ length: cantidadEC }, (_, index) => {
                        const active = competenciasASubir.includes(index);
                        return (
                          <button
                            key={`subir-ec-${index}`}
                            type="button"
                            onClick={() =>
                              setCompetenciasASubir((prev) =>
                                prev.includes(index)
                                  ? prev.filter((i) => i !== index)
                                  : [...prev, index].sort((a, b) => a - b),
                              )
                            }
                            className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-bold transition ${active
                              ? "border-[#1e3a5f] bg-[#1e3a5f] text-white"
                              : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                              }`}
                          >
                            {active && <Check className="h-3 w-3" />}
                            E.C. N°{index + 1}
                          </button>
                        );
                      })}
                    </div>
                  ) : (
                    <div className="flex flex-wrap gap-2">
                      {opcionesEvaluacion.map(([key, label]) => {
                        const active = parcialesASubir[key];
                        return (
                          <button
                            key={key}
                            type="button"
                            onClick={() =>
                              setParcialesASubir((prev) => ({ ...prev, [key]: !prev[key] }))
                            }
                            className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-bold transition ${active
                              ? "border-[#1e3a5f] bg-[#1e3a5f] text-white"
                              : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                              }`}
                          >
                            {active && <Check className="h-3 w-3" />}
                            {label}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>

                <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
                  <button
                    type="button"
                    onClick={() => setModalSubir(false)}
                    className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-bold text-slate-600 hover:bg-slate-50"
                  >
                    Cancelar
                  </button>
                  <button
                    type="button"
                    disabled={
                      estudiantesSeleccionados.length === 0 ||
                      (esCarreraModular
                        ? cantidadEC === 0 || competenciasASubir.length === 0
                        : !parcialesASubir.p1 &&
                          !parcialesASubir.p2 &&
                          !parcialesASubir.p3 &&
                          !parcialesASubir.ef)
                    }
                    onClick={() => setConfirmandoSubida(true)}
                    className="rounded-xl bg-[#dc661f] px-4 py-2 text-xs font-extrabold text-white shadow-sm transition hover:bg-[#c55615] disabled:opacity-50"
                  >
                    Continuar
                  </button>
                </div>
              </div>
            ) : (
              <div className="mt-4 space-y-4">
                <div className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-xs text-amber-900 space-y-2">
                  <div className="flex items-center gap-2 font-extrabold text-amber-800">
                    <AlertTriangle className="h-4 w-4 text-amber-600" />
                    ¿Está seguro de subir y registrar estas notas?
                  </div>
                  <p>
                    Una vez registradas, las notas de{" "}
                    <strong>{estudiantesSeleccionados.length} estudiante(s)</strong>{" "}
                    {esCarreraModular
                      ? `en ${competenciasASubir.map((index) => `E.C. N°${index + 1}`).join(", ")}`
                      : "en las evaluaciones seleccionadas"}{" "}
                    quedarán <strong>bloqueadas</strong> y ya no se podrán modificar.
                  </p>
                </div>

                <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
                  <button
                    type="button"
                    onClick={() => setConfirmandoSubida(false)}
                    className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-bold text-slate-600 hover:bg-slate-50"
                  >
                    Cancelar
                  </button>
                  <button
                    type="button"
                    disabled={guardandoNotas}
                    onClick={async () => {
                      if (!selectedOferta) return;
                      setGuardandoNotas(true);
                      try {
                        const nextBloq = { ...bloqueados };
                        const nextBloqEC = { ...bloqueadosEC };
                        for (const estId of estudiantesSeleccionados) {
                          if (esCarreraModular) {
                            const ecActuales = { ...(nextBloqEC[estId] || {}) };
                            for (const index of competenciasASubir) ecActuales[index] = true;
                            nextBloqEC[estId] = ecActuales;
                          } else {
                            nextBloq[estId] = {
                              ...(nextBloq[estId] || {}),
                              ...(parcialesASubir.p1 ? { p1: true } : {}),
                              ...(parcialesASubir.p2 ? { p2: true } : {}),
                              ...(parcialesASubir.p3 ? { p3: true } : {}),
                              ...(parcialesASubir.ef ? { ef: true } : {}),
                            };
                          }
                        }
                        const itemsToSave = filas
                          .filter((f) => estudiantesSeleccionados.includes(f.estudiante_id))
                          .map((f) => {
                            let notaFinal: number;
                            let aprobado: boolean;
                            if (esCarreraModular) {
                              const resultado = calcularResultadoModular(f, cantidadEC);
                              notaFinal = resultado.promedio;
                              aprobado = resultado.aprobado;
                            } else {
                              const resultado = calcularResultadoNota(f, esIngles, esAnual);
                              notaFinal = resultado.notaFinal;
                              aprobado = resultado.aprobado;
                            }
                            const bl = nextBloq[f.estudiante_id] || {};
                            const ecLocksActuales = nextBloqEC[f.estudiante_id] || {};
                            const serializarInstancia = (instancia: InstanciaElementoCompetencia) =>
                              Object.fromEntries([
                                ...f.elementos.slice(0, cantidadEC).map((elemento, index) => [
                                  `ec_${index + 1}`,
                                  elemento[instancia],
                                ]),
                                ["cantidad_elementos_competencia", String(cantidadEC)],
                              ]);
                            return {
                              estudiante_id: f.estudiante_id,
                              p1: esCarreraModular ? serializarInstancia("p1") : { ...f.p1 },
                              p2: esCarreraModular ? serializarInstancia("p2") : { ...f.p2 },
                              p3: esCarreraModular ? serializarInstancia("p3") : { ...f.p3 },
                              ef: esCarreraModular ? {} : { ...f.ef },
                              instancia: esCarreraModular ? "" : f.instancia,
                              p1_locked: esCarreraModular ? false : Boolean(bl.p1),
                              p2_locked: esCarreraModular ? false : Boolean(bl.p2),
                              p3_locked: esCarreraModular ? false : Boolean(bl.p3),
                              ef_locked: esCarreraModular ? false : Boolean(bl.ef),
                              ec_locked: esCarreraModular
                                ? Object.fromEntries(
                                    Array.from({ length: cantidadEC }, (_, index) => [
                                      `ec_${index + 1}`,
                                      Boolean(ecLocksActuales[index]),
                                    ]),
                                  )
                                : {},
                              nota_final: notaFinal,
                              aprobado,
                              sync_final: true,
                            };
                          });
                        await saveDesgloseNotas(selectedOferta.oferta_id, itemsToSave);
                        setBloqueados(nextBloq);
                        setBloqueadosEC(nextBloqEC);
                        setModalSubir(false);
                        setConfirmandoSubida(false);
                        setMensajeExito(
                          esCarreraModular
                            ? `Notas guardadas y bloqueadas para ${estudiantesSeleccionados.length} estudiante(s) en ${competenciasASubir.map((index) => `E.C. N°${index + 1}`).join(", ")}. Ya son visibles para Estudiante y Administrador. Para corregirlas, usá "Editar Notas".`
                            : `Notas guardadas en el sistema y bloqueadas para ${estudiantesSeleccionados.length} estudiante(s). Ya son visibles para Estudiante y Administrador. Para corregirlas, usá "Editar Notas".`
                        );
                      } catch (error) {
                        setAdvertencia(
                          error instanceof Error
                            ? `No se pudieron guardar las notas: ${error.message}`
                            : "No se pudieron guardar las notas en el servidor. Intente nuevamente.",
                        );
                      } finally {
                        setGuardandoNotas(false);
                      }
                    }}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-extrabold text-white shadow-sm hover:bg-emerald-700 disabled:opacity-50"
                  >
                    <Lock className="h-3.5 w-3.5" />
                    {guardandoNotas ? "Guardando..." : "Aceptar"}
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
      {/* MODAL: EDITAR NOTAS (DESBLOQUEAR PARCIALES) */}
      {modalEditar && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-sm">
          <div className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-100 text-[#1e3a5f]">
                  <Pencil className="h-4 w-4" />
                </div>
                <div>
                  <h4 className="text-sm font-black text-[#1e3a5f] uppercase tracking-wide">
                    Editar Notas Registradas
                  </h4>
                  <p className="text-[11px] text-slate-500">{selectedOferta?.asignatura_nombre}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setModalEditar(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {!confirmandoEdicion ? (
              <div className="mt-4 space-y-4">
                <div>
                  <label className="block text-xs font-extrabold uppercase tracking-wider text-slate-600 mb-2">
                    1. ¿De quiénes deseas editar las notas?
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setAlcanceEstudiantes("todos");
                        setEstudiantesSeleccionados(filas.map((f) => f.estudiante_id));
                      }}
                      className={`rounded-xl border px-3 py-2 text-xs font-bold transition ${alcanceEstudiantes === "todos"
                        ? "border-[#1e3a5f] bg-blue-50 text-[#1e3a5f]"
                        : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                        }`}
                    >
                      Todos los estudiantes ({filas.length})
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setAlcanceEstudiantes("individual");
                        setEstudiantesSeleccionados([]);
                      }}
                      className={`rounded-xl border px-3 py-2 text-xs font-bold transition ${alcanceEstudiantes === "individual"
                        ? "border-[#dc661f] bg-orange-50 text-[#dc661f]"
                        : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                        }`}
                    >
                      Uno por uno (Elegir)
                    </button>
                  </div>

                  {alcanceEstudiantes === "individual" && (
                    <div className="mt-2 max-h-36 overflow-y-auto rounded-xl border border-slate-200 bg-slate-50 p-2 space-y-1">
                      {filas.map((f) => {
                        const checked = estudiantesSeleccionados.includes(f.estudiante_id);
                        return (
                          <label
                            key={f.estudiante_id}
                            className="flex items-center gap-2 rounded-lg px-2 py-1 text-xs cursor-pointer hover:bg-white"
                          >
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={(e) => {
                                if (e.target.checked) {
                                  setEstudiantesSeleccionados((p) => [...p, f.estudiante_id]);
                                } else {
                                  setEstudiantesSeleccionados((p) =>
                                    p.filter((id) => id !== f.estudiante_id)
                                  );
                                }
                              }}
                              className="accent-[#1e3a5f]"
                            />
                            <span className="font-semibold text-slate-700">{f.nombre_completo}</span>
                          </label>
                        );
                      })}
                    </div>
                  )}
                </div>

                <div>
                  <div className="flex items-center justify-between mb-2">
                    <label className="block text-xs font-extrabold uppercase tracking-wider text-slate-600">
                      2. ¿Qué {esCarreraModular ? "competencias deseas desbloquear para editar" : "evaluaciones deseas desbloquear para editar"}?
                    </label>
                    <button
                      type="button"
                      onClick={() => {
                        if (esCarreraModular) {
                          setCompetenciasAEditar(Array.from({ length: cantidadEC }, (_, index) => index));
                        } else {
                          setParcialesASubir({
                            p1: true,
                            p2: true,
                            p3: true,
                            ef: !esCarreraModular && esAnual,
                          });
                        }
                      }}
                      className="text-[11px] font-bold text-[#1e3a5f] underline"
                    >
                      {esCarreraModular ? "Todas las competencias" : "Todos los parciales"}
                    </button>
                  </div>
                  {esCarreraModular ? (
                    <>
                      <p className="mb-2 rounded-lg bg-blue-50 px-2.5 py-1.5 text-[10px] font-semibold text-blue-800">
                        Se habilitarán todas las instancias de las competencias que marques.
                      </p>
                      <div className="flex flex-wrap gap-2">
                        {Array.from({ length: cantidadEC }, (_, index) => {
                          const active = competenciasAEditar.includes(index);
                          return (
                            <button
                              key={`editar-ec-${index}`}
                              type="button"
                              onClick={() =>
                                setCompetenciasAEditar((prev) =>
                                  prev.includes(index)
                                    ? prev.filter((i) => i !== index)
                                    : [...prev, index].sort((a, b) => a - b),
                                )
                              }
                              className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-bold transition ${active
                                ? "border-[#1e3a5f] bg-[#1e3a5f] text-white"
                                : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                                }`}
                            >
                              {active && <Check className="h-3 w-3" />}
                              E.C. N°{index + 1}
                            </button>
                          );
                        })}
                      </div>
                    </>
                  ) : (
                    <div className="flex flex-wrap gap-2">
                      {opcionesEvaluacion.map(([key, label]) => {
                        const active = parcialesASubir[key];
                        return (
                          <button
                            key={key}
                            type="button"
                            onClick={() =>
                              setParcialesASubir((prev) => ({ ...prev, [key]: !prev[key] }))
                            }
                            className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-bold transition ${active
                              ? "border-[#1e3a5f] bg-[#1e3a5f] text-white"
                              : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                              }`}
                          >
                            {active && <Check className="h-3 w-3" />}
                            {label}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>

                <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
                  <button
                    type="button"
                    onClick={() => setModalEditar(false)}
                    className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-bold text-slate-600 hover:bg-slate-50"
                  >
                    Cancelar
                  </button>
                  <button
                    type="button"
                    disabled={
                      estudiantesSeleccionados.length === 0 ||
                      (esCarreraModular
                        ? competenciasAEditar.length === 0
                        : !parcialesASubir.p1 &&
                          !parcialesASubir.p2 &&
                          !parcialesASubir.p3 &&
                          !parcialesASubir.ef)
                    }
                    onClick={() => setConfirmandoEdicion(true)}
                    className="rounded-xl bg-[#1e3a5f] px-4 py-2 text-xs font-extrabold text-white shadow-sm transition hover:bg-[#162d4b] disabled:opacity-50"
                  >
                    Continuar
                  </button>
                </div>
              </div>
            ) : (
              <div className="mt-4 space-y-4">
                <div className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-xs text-amber-900 space-y-2">
                  <div className="flex items-center gap-2 font-extrabold text-amber-800">
                    <AlertTriangle className="h-4 w-4 text-amber-600" />
                    ¿Está seguro de habilitar la edición de estas notas?
                  </div>
                  <p>
                    {esCarreraModular ? (
                      <>
                        Se desbloquearán las competencias{" "}
                        <strong>
                          {competenciasAEditar.map((index) => `E.C. N°${index + 1}`).join(", ")}
                        </strong>{" "}
                        para <strong>{estudiantesSeleccionados.length} estudiante(s)</strong> para que
                        pueda corregirlas.
                      </>
                    ) : (
                      <>
                        Se desbloquearán las casillas seleccionadas para{" "}
                        <strong>{estudiantesSeleccionados.length} estudiante(s)</strong> para que pueda
                        corregirlas.
                      </>
                    )}{" "}
                    Recuerde volver a presionar <strong>Registrar / Subir Notas</strong> cuando termine.
                  </p>
                </div>

                <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
                  <button
                    type="button"
                    onClick={() => setConfirmandoEdicion(false)}
                    className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-bold text-slate-600 hover:bg-slate-50"
                  >
                    Cancelar
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (esCarreraModular) {
                        setBloqueadosEC((prev) => {
                          const next = { ...prev };
                          for (const estId of estudiantesSeleccionados) {
                            const actuales = { ...(next[estId] || {}) };
                            for (const index of competenciasAEditar) actuales[index] = false;
                            next[estId] = actuales;
                          }
                          return next;
                        });
                      } else {
                        setBloqueados((prev) => {
                          const next = { ...prev };
                          for (const estId of estudiantesSeleccionados) {
                            next[estId] = {
                              ...(next[estId] || {}),
                              ...(parcialesASubir.p1 ? { p1: false } : {}),
                              ...(parcialesASubir.p2 ? { p2: false } : {}),
                              ...(parcialesASubir.p3 ? { p3: false } : {}),
                              ...(parcialesASubir.ef ? { ef: false } : {}),
                            };
                          }
                          return next;
                        });
                      }
                      setModalEditar(false);
                      setConfirmandoEdicion(false);
                      setAdvertencia(
                        esCarreraModular
                          ? `Edición habilitada para ${competenciasAEditar.map((index) => `E.C. N°${index + 1}`).join(", ")}. Modifique las notas y vuelva a presionar 'Registrar / Subir Notas' para guardar los cambios.`
                          : "Edición habilitada. Modifique las notas y vuelva a presionar 'Registrar / Subir Notas' para guardar los cambios.",
                      );
                    }}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#1e3a5f] px-4 py-2 text-xs font-extrabold text-white shadow-sm hover:bg-[#162d4b]"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                    Aceptar
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
