import { useState, useEffect, useMemo } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import {
  ArrowLeft,
  Search,
  GraduationCap,
  BookOpen,
  CheckCircle2,
  X,
  Layers,
  Info,
  Calculator,
  Calendar,
  Sparkles,
  AlertCircle,
  FileSpreadsheet,
  Download,
  FileText,
  XCircle,
  Gift,
} from "lucide-react";
import * as XLSX from "xlsx";
import { PageHeader } from "../../components/PageHeader";
import {
  fetchEstudiantesInscriptos,
  fetchPagosEstudiante,
  fetchModalidadesPago,
  fetchPeriodosLista,
  fetchPensum,
  fetchBecaEstudianteCaja,
  resolveUploadUrl,
  guardarPlanPago,
  descargarPlanPagoRegistrado,
  eliminarPagosAnticiposEstudiante,
  fetchPlanesPagoRegistrados,
  uploadFotoEstudiante,
  verificarDeudaEstudiante,
  type BecaEstudiante,
  type EstudianteInscripto,
  type GuardarPlanPagoPayload,
  type ModalidadPago,
  type PagoEstudiante,
  type PensumItem,
  type PlanPagoGuardado,
  type PlanPagoResumen,
  type VerificarDeudaEstudianteData,
} from "../../api/client";
import type { PeriodoAcademico } from "../../types/api";

type GuardarPlanPagoItems = GuardarPlanPagoPayload["items"];
type TipoPlanPago = "ANUAL" | "SEMESTRAL" | "MODULAR";

const OPCIONES_TIPO_PLAN_PAGO: Array<{ value: TipoPlanPago; label: string; desc: string }> = [
  { value: "ANUAL", label: "Plan Anual", desc: "10 cuotas / gestión anual" },
  { value: "SEMESTRAL", label: "Plan Semestral", desc: "5 cuotas / semestre" },
  { value: "MODULAR", label: "Plan Modular", desc: "Por módulos" },
];

const LABEL_TIPO_PLAN_PAGO: Record<TipoPlanPago, string> = {
  ANUAL: "Plan Anual",
  SEMESTRAL: "Plan Semestral",
  MODULAR: "Plan Modular",
};

function normalizarTipoPlan(valor: string | null | undefined): TipoPlanPago | null {
  const txt = String(valor || "").trim().toUpperCase();
  if (!txt) return null;
  if (txt.includes("MODULAR") || txt.includes("MODULO") || txt.includes("MÓDULO")) return "MODULAR";
  if (txt.includes("SEMESTRAL")) return "SEMESTRAL";
  if (txt.includes("ANUAL")) return "ANUAL";
  return null;
}

const MESES_CRONOGRAMA = [
  "Enero",
  "Febrero",
  "Marzo",
  "Abril",
  "Mayo",
  "Junio",
  "Julio",
  "Agosto",
  "Septiembre",
  "Octubre",
  "Noviembre",
  "Diciembre",
];

function fmt(value: number) {
  return value.toLocaleString("es-BO", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function normalizeText(text: string): string {
  return text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");
}

function fmtFechaISO(value: string | null | undefined): string {
  if (!value) return "—";
  const [anio, mes, dia] = value.split("-");
  return anio && mes && dia ? `${dia}/${mes}/${anio}` : value;
}

export function PlanPagoCajeraPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const ciFromUrl = searchParams.get("ci") || "";

  // Estados de Búsqueda de Estudiantes
  const [searchTerm, setSearchTerm] = useState(ciFromUrl);
  const [loadingSearch, setLoadingSearch] = useState(false);
  const [estudiantes, setEstudiantes] = useState<EstudianteInscripto[]>([]);
  const [selectedStudent, setSelectedStudent] = useState<EstudianteInscripto | null>(null);
  const [selectedCarreraId, setSelectedCarreraId] = useState<number | null>(null);
  const [descuentoTipo, setDescuentoTipo] = useState<"PCT" | "BS">("PCT");
  const [descuentoPct, setDescuentoPct] = useState<number>(0);
  const [cuotasConDescuento, setCuotasConDescuento] = useState<Set<number>>(new Set());
  const [planesGenerados, setPlanesGenerados] = useState<Record<number, boolean>>({});
  const [planesExistentesEstudiante, setPlanesExistentesEstudiante] = useState<PlanPagoResumen[]>([]);

  // Catálogo de Modalidades de Pago desde la BD
  const [modalidadesCatalogo, setModalidadesCatalogo] = useState<ModalidadPago[]>([]);
  const [, setLoadingModalidades] = useState(true);
  const [selectedModalidadId, setSelectedModalidadId] = useState<number | null>(null);
  const [tipoPlanPago, setTipoPlanPago] = useState<TipoPlanPago>("ANUAL");
  const [tipoPlanManual, setTipoPlanManual] = useState(false);
  const [periodos, setPeriodos] = useState<PeriodoAcademico[]>([]);
  // Mes manual de inicio del cronograma (null = mes automático del período/actualidad)
  const [mesInicioManual, setMesInicioManual] = useState<number | null>(null);

  // Cargos Iniciales: Admisión y Matrícula
  const [cobrarAdmision, setCobrarAdmision] = useState(false);
  const [descuentoAdmision, setDescuentoAdmision] = useState<number>(0);

  const [cobrarMatricula, setCobrarMatricula] = useState(true);
  const [descuentoMatricula, setDescuentoMatricula] = useState<number>(0);

  // Cargos opcionales de práctica empresarial y modalidad de graduación
  const [cobrarPractica, setCobrarPractica] = useState(false);
  const [descuentoPractica, setDescuentoPractica] = useState<number>(0);
  const [cobrarGraduacion, setCobrarGraduacion] = useState(false);
  const [descuentoGraduacion, setDescuentoGraduacion] = useState<number>(0);

  // Materias oficiales del semestre/nivel según la malla de la carrera
  const [pensumCarrera, setPensumCarrera] = useState<PensumItem[]>([]);
  const [loadingPensum, setLoadingPensum] = useState(false);
  const [generandoPdf, setGenerandoPdf] = useState(false);

  // Pagos/anticipos ya registrados por Caja
  const [pagos, setPagos] = useState<PagoEstudiante[]>([]);
  const [planRegistrado, setPlanRegistrado] = useState<PlanPagoGuardado | null>(null);
  const [descargandoPlan, setDescargandoPlan] = useState(false);
  const [planModalError, setPlanModalError] = useState("");

  // Beca aplicada antes de generar el plan
  const [becaEstudiante, setBecaEstudiante] = useState<BecaEstudiante | null>(null);
  const [modalBecaPlan, setModalBecaPlan] = useState(false);
  const [coberturaBeca, setCoberturaBeca] = useState<Record<string, string>>({});
  const [becaPlanObservacion, setBecaPlanObservacion] = useState("");
  const [becaPlanArchivo, setBecaPlanArchivo] = useState<File | null>(null);
  const [becaPlanDocumentoUrl, setBecaPlanDocumentoUrl] = useState<string | null>(null);
  const [becaPlanError, setBecaPlanError] = useState("");

  // Eliminar pagos/anticipos anteriores
  const [confirmarEliminarPagos, setConfirmarEliminarPagos] = useState(false);
  const [eliminandoPagos, setEliminandoPagos] = useState(false);
  const [mensajeEliminacion, setMensajeEliminacion] = useState("");
  const [deudasHistoricasEst, setDeudasHistoricasEst] = useState<NonNullable<VerificarDeudaEstudianteData["deudas_historicas"]>>([]);
  const [totalDeudaHistoricaEst, setTotalDeudaHistoricaEst] = useState(0);
  const [deudasHistoricasSeleccionadas, setDeudasHistoricasSeleccionadas] = useState<Set<number>>(new Set());

  // Cargar catálogo de modalidades de pago al iniciar
  useEffect(() => {
    async function loadModalidades() {
      try {
        setLoadingModalidades(true);
        const [data, periodosData] = await Promise.all([
          fetchModalidadesPago(),
          fetchPeriodosLista(),
        ]);
        setModalidadesCatalogo(data);
        setPeriodos(periodosData);
      } catch (err) {
        console.error("Error al cargar modalidades de pago:", err);
      } finally {
        setLoadingModalidades(false);
      }
    }
    loadModalidades();
  }, []);

  useEffect(() => {
    if (!selectedStudent) {
      setPagos([]);
      setBecaEstudiante(null);
      setCoberturaBeca({});
      setPlanesExistentesEstudiante([]);
      setDeudasHistoricasEst([]);
      setTotalDeudaHistoricaEst(0);
      setDeudasHistoricasSeleccionadas(new Set());
      return;
    }
    let active = true;
    void fetchPlanesPagoRegistrados(
      selectedStudent.cedula_identidad || selectedStudent.codigo_estudiante || selectedStudent.nombre_completo,
    )
      .then((list) => {
        if (active) {
          setPlanesExistentesEstudiante(
            list.filter((p) => p.estudiante_id === selectedStudent.estudiante_id),
          );
        }
      })
      .catch(() => {
        if (active) setPlanesExistentesEstudiante([]);
      });
    void fetchPagosEstudiante(selectedStudent.estudiante_id, true)
      .then((data) => {
        if (active) setPagos(data);
      })
      .catch(() => {
        if (active) setPagos([]);
      });
    void fetchBecaEstudianteCaja(selectedStudent.estudiante_id)
      .then((data) => {
        if (active) {
          setBecaEstudiante(data);
          setBecaPlanDocumentoUrl(data?.documento_url ?? null);
          setBecaPlanObservacion(data?.observacion ?? "");
        }
      })
      .catch(() => {
        if (active) setBecaEstudiante(null);
      });
    void verificarDeudaEstudiante(selectedStudent.estudiante_id)
      .then((res) => {
        if (active) {
          setDeudasHistoricasEst(res.deudas_historicas || []);
          setTotalDeudaHistoricaEst(Number(res.total_deuda_historica || 0));
        }
      })
      .catch(() => {
        if (active) {
          setDeudasHistoricasEst([]);
          setTotalDeudaHistoricaEst(0);
        }
      });
    return () => {
      active = false;
    };
  }, [selectedStudent]);

  // Búsqueda de estudiante con debounce
  useEffect(() => {
    let active = true;
    const timer = setTimeout(async () => {
      if (!searchTerm.trim()) {
        setEstudiantes([]);
        return;
      }
      setLoadingSearch(true);
      try {
        const data = await fetchEstudiantesInscriptos({ search: searchTerm.trim() });
        if (active) {
          setEstudiantes(data);
          // Si coincide exacto por CI y solo hay 1, auto-seleccionar
          if (data.length === 1 && !selectedStudent) {
            handleSelectStudent(data[0]);
          }
        }
      } catch (err) {
        console.error("Error buscando estudiantes:", err);
      } finally {
        if (active) setLoadingSearch(false);
      }
    }, 300);

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [searchTerm]);

  const handleSelectStudent = (student: EstudianteInscripto) => {
    setSelectedStudent(student);
    setSelectedModalidadId(null);
    setTipoPlanManual(false);
    setMesInicioManual(null);
    // La cobertura de beca se recalcula según la beca del estudiante seleccionado.
    setCoberturaBeca({});
    setBecaPlanArchivo(null);
    setBecaPlanError("");
    setDeudasHistoricasSeleccionadas(new Set());

    // La carrera oficial es la que el administrador dejó en la ficha del estudiante.
    const carreraAsignada = student.carrera_asignada_id
      ? student.carreras.find((c) => c.carrera_id === student.carrera_asignada_id)
      : null;
    const carreraBase = carreraAsignada ?? student.carreras[0] ?? null;

    setSelectedCarreraId(carreraBase?.carrera_id ?? null);

    const nombreTarifa = student.carrera_asignada_nombre ?? carreraBase?.carrera_nombre ?? "";
    if (nombreTarifa) autoAsociarModalidad(nombreTarifa);
  };

  // Buscar coincidencia automática con la tabla modalidades_pago
  const autoAsociarModalidad = (carreraNombre: string) => {
    if (!modalidadesCatalogo.length) return;
    const normCarrera = normalizeText(carreraNombre);

    // 1. Buscar coincidencia exacta o por subcadena
    let encontrada = modalidadesCatalogo.find((m) => {
      const normCatalogo = normalizeText(m.carrera);
      return normCatalogo === normCarrera || normCarrera.includes(normCatalogo) || normCatalogo.includes(normCarrera);
    });

    if (encontrada) {
      setSelectedModalidadId(encontrada.id);
    } else {
      // Fallback a la primera carrera regular si no hay match
      const fallback = modalidadesCatalogo.find((m) => m.regimen !== null);
      if (fallback) setSelectedModalidadId(fallback.id);
    }
  };

  // Cuando se carguen las modalidades y ya haya carrera seleccionada, auto-asociar
  useEffect(() => {
    if (selectedStudent && selectedCarreraId && modalidadesCatalogo.length && !selectedModalidadId) {
      const current = selectedStudent.carreras.find((c) => c.carrera_id === selectedCarreraId);
      const nombre = selectedStudent.carrera_asignada_nombre ?? current?.carrera_nombre;
      if (nombre) {
        autoAsociarModalidad(nombre);
      }
    }
  }, [modalidadesCatalogo, selectedStudent, selectedCarreraId]);

  const currentCarrera = useMemo(() => {
    if (!selectedStudent || !selectedCarreraId) return null;
    return selectedStudent.carreras.find((c) => c.carrera_id === selectedCarreraId) || null;
  }, [selectedStudent, selectedCarreraId]);

  const esEnfermeria = useMemo(() => {
    const nombre = currentCarrera?.carrera_nombre || selectedStudent?.carrera_asignada_nombre || "";
    return normalizeText(nombre).includes("enfermeria");
  }, [currentCarrera, selectedStudent]);

  const esRayosX = useMemo(() => {
    const nombre = currentCarrera?.carrera_nombre || selectedStudent?.carrera_asignada_nombre || "";
    const norm = normalizeText(nombre);
    return norm.includes("rayosx") || norm.includes("radiologia");
  }, [currentCarrera, selectedStudent]);

  // Trae la malla oficial de la carrera para conocer todas las materias del semestre/nivel.
  useEffect(() => {
    if (!currentCarrera) {
      setPensumCarrera([]);
      return;
    }
    let activo = true;
    setLoadingPensum(true);
    fetchPensum({ carrera_id: currentCarrera.carrera_id })
      .then((items) => {
        if (activo) setPensumCarrera(items);
      })
      .catch(() => {
        if (activo) setPensumCarrera([]);
      })
      .finally(() => {
        if (activo) setLoadingPensum(false);
      });
    return () => {
      activo = false;
    };
  }, [currentCarrera]);

  const materiasSemestre = useMemo(() => {
    if (!currentCarrera) return [];
    // El semestre/nivel principal es el que concentra la mayor cantidad de materias inscritas.
    const conteoNiveles = new Map<number, number>();
    for (const m of currentCarrera.materias) {
      if (typeof m.nivel_academico_id === "number") {
        conteoNiveles.set(m.nivel_academico_id, (conteoNiveles.get(m.nivel_academico_id) ?? 0) + 1);
      }
    }
    let nivelPrincipal: number | null = null;
    let maximo = 0;
    for (const [id, count] of conteoNiveles) {
      if (count > maximo) {
        maximo = count;
        nivelPrincipal = id;
      }
    }

    let base = pensumCarrera;
    if (nivelPrincipal !== null) {
      base = base.filter((p) => p.nivel_academico_id === nivelPrincipal);
    } else {
      const conteoNombres = new Map<string, number>();
      for (const m of currentCarrera.materias) {
        const nombre = normalizeText(m.nivel_nombre);
        conteoNombres.set(nombre, (conteoNombres.get(nombre) ?? 0) + 1);
      }
      let nombrePrincipal = "";
      maximo = 0;
      for (const [nombre, count] of conteoNombres) {
        if (count > maximo) {
          maximo = count;
          nombrePrincipal = nombre;
        }
      }
      base = base.filter((p) => p.nivel_nombre && normalizeText(p.nivel_nombre) === nombrePrincipal);
    }

    const vistos = new Set<number>();
    return base.filter((p) => {
      if (vistos.has(p.asignatura_id)) return false;
      vistos.add(p.asignatura_id);
      return true;
    });
  }, [pensumCarrera, currentCarrera]);

  const materiasNoInscritas = useMemo(() => {
    if (!currentCarrera) return [];
    const inscritas = new Set(currentCarrera.materias.map((m) => m.asignatura_id));
    return materiasSemestre.filter((p) => !inscritas.has(p.asignatura_id));
  }, [materiasSemestre, currentCarrera]);

  const totalMateriasSemestre = materiasSemestre.length > 0
    ? Math.max(materiasSemestre.length, currentCarrera?.materias.length ?? 0)
    : currentCarrera?.materias.length ?? 0;

  const nivelPrincipalNombre =
    materiasSemestre[0]?.nivel_nombre || currentCarrera?.materias[0]?.nivel_nombre || "";

  const anioEnfermeria = useMemo(() => {
    if (!esEnfermeria) return null;
    const nivel = normalizeText(nivelPrincipalNombre);
    if (nivel.includes("2")) return 2;
    if (nivel.includes("1")) return 1;
    return null;
  }, [esEnfermeria, nivelPrincipalNombre]);

  const anioRayosX = useMemo(() => {
    if (!esRayosX) return null;
    const nivel = normalizeText(nivelPrincipalNombre);
    if (nivel.includes("modulo2") || nivel.includes("2ano") || nivel.includes("2doano") || nivel.includes("segundo")) return 2;
    if (nivel.includes("modulo1") || nivel.includes("1erano") || nivel.includes("1roano") || nivel.includes("primero")) return 1;
    return null;
  }, [esRayosX, nivelPrincipalNombre]);

  const materiasSemestreUI = useMemo(() => {
    if (!currentCarrera) return [];
    const inscritasPorId = new Map(currentCarrera.materias.map((m) => [m.asignatura_id, m]));
    if (materiasSemestre.length > 0) {
      return materiasSemestre.map((p) => {
        const inscrita = inscritasPorId.get(p.asignatura_id);
        return {
          key: `pensum-${p.asignatura_id}`,
          nombre: p.asignatura_nombre,
          codigo: p.codigo_en_carrera || p.asignatura_codigo,
          nivel: p.nivel_nombre || "",
          turno: inscrita?.turno_nombre ?? null,
          paralelo: inscrita?.grupo_codigo ?? null,
          inscrita: Boolean(inscrita),
        };
      });
    }
    return currentCarrera.materias.map((m) => ({
      key: `inscrita-${m.inscripcion_id}`,
      nombre: m.asignatura_nombre,
      codigo: m.asignatura_codigo,
      nivel: m.nivel_nombre,
      turno: m.turno_nombre,
      paralelo: m.grupo_codigo,
      inscrita: true,
    }));
  }, [materiasSemestre, currentCarrera]);

  // Enfermería usa dos tarifas: 1º año (10 cuotas) y 2º año (11 cuotas).
  const modalidadEnfermeria = useMemo(() => {
    if (!esEnfermeria) return null;
    const filas = modalidadesCatalogo.filter((m) => normalizeText(m.carrera).includes("enfermeria"));
    if (filas.length === 0) return null;
    if (anioEnfermeria === 2) {
      return filas.find((m) => normalizeText(m.carrera).includes("2")) ?? filas[0];
    }
    if (anioEnfermeria === 1) {
      return filas.find((m) => normalizeText(m.carrera).includes("1")) ?? filas[0];
    }
    return filas[0];
  }, [esEnfermeria, anioEnfermeria, modalidadesCatalogo]);

  // Rayos X (Radiología) usa una tarifa mensual por módulo y conceptos de práctica separados.
  const modalidadRayosX = useMemo(() => {
    if (!esRayosX) return null;
    const filas = modalidadesCatalogo.filter((m) => {
      const nombre = normalizeText(m.carrera);
      const tipo = normalizeText(m.modalidad_pago || "");
      return nombre.includes("rayosx") && (tipo.includes("modulo") || nombre.includes("modulo")) && !nombre.includes("practica");
    });
    if (filas.length === 0) return null;
    const anioBuscado = anioRayosX === 2 ? "2" : "1";
    return filas.find((m) => normalizeText(m.carrera).includes(anioBuscado)) ?? filas[0];
  }, [esRayosX, anioRayosX, modalidadesCatalogo]);

  const practicaRayosX = useMemo(() => {
    if (!esRayosX) return null;
    const nombreBuscado = normalizeText(
      anioRayosX === 2 ? "practica pre profesional final" : "practica pre profesional inicial",
    );
    return modalidadesCatalogo.find((m) => normalizeText(m.carrera) === nombreBuscado)
      ?? modalidadesCatalogo.find((m) => normalizeText(m.carrera).includes(nombreBuscado))
      ?? null;
  }, [esRayosX, anioRayosX, modalidadesCatalogo]);

  const practicaMensualRayosX = useMemo(() => {
    if (!esRayosX) return null;
    const nombreBuscado = anioRayosX === 2 ? "rayos x 2º ano practica" : "practica complementaria";
    return modalidadesCatalogo.find((m) => normalizeText(m.carrera).includes(normalizeText(nombreBuscado)))
      ?? null;
  }, [esRayosX, anioRayosX, modalidadesCatalogo]);

  // Modalidad de pago actualmente activa
  const activeModalidad = useMemo(() => {
    if (modalidadEnfermeria) return modalidadEnfermeria;
    if (modalidadRayosX) return modalidadRayosX;
    if (!modalidadesCatalogo.length) return null;
    if (selectedModalidadId) {
      const found = modalidadesCatalogo.find((m) => m.id === selectedModalidadId);
      if (found) return found;
    }
    return modalidadesCatalogo.find((m) => m.regimen !== null) || null;
  }, [modalidadesCatalogo, selectedModalidadId, modalidadEnfermeria, modalidadRayosX]);

  // Tipo de plan de pago sugerido automáticamente según la carrera y su modalidad/tarifario
  const tipoPlanSugerido = useMemo<TipoPlanPago>(() => {
    const modCarrera = normalizarTipoPlan(currentCarrera?.modalidad_academica_codigo);
    const modPagoTipo = normalizarTipoPlan(activeModalidad?.modalidad_pago);
    const regTarifa = normalizarTipoPlan(activeModalidad?.regimen);
    if (modCarrera === "MODULAR" || modPagoTipo === "MODULAR" || esRayosX) return "MODULAR";
    if (regTarifa) return regTarifa;
    if (modCarrera) return modCarrera;
    return "ANUAL";
  }, [currentCarrera, activeModalidad, esRayosX]);

  // Sincroniza automáticamente el tipo de plan al cambiar de estudiante o carrera
  useEffect(() => {
    setTipoPlanManual(false);
  }, [selectedStudent?.estudiante_id, selectedCarreraId]);

  useEffect(() => {
    if (!tipoPlanManual) {
      setTipoPlanPago(tipoPlanSugerido);
    }
  }, [tipoPlanSugerido, tipoPlanManual]);

  const labelTipoPlanPago = LABEL_TIPO_PLAN_PAGO[tipoPlanPago];

  // Mantiene el tarifario visible sincronizado con la tarifa de Enfermería o Rayos X del año.
  useEffect(() => {
    if (modalidadEnfermeria && selectedModalidadId !== modalidadEnfermeria.id) {
      setSelectedModalidadId(modalidadEnfermeria.id);
    }
  }, [modalidadEnfermeria, selectedModalidadId]);

  useEffect(() => {
    if (modalidadRayosX && selectedModalidadId !== modalidadRayosX.id) {
      setSelectedModalidadId(modalidadRayosX.id);
    }
  }, [modalidadRayosX, selectedModalidadId]);

  // Enfermería no cobra práctica empresarial y la graduación corresponde a 2º año.
  // Rayos X tiene práctica pre profesional y su graduación también corresponde a 2º año.
  const puedeCobrarGraduacion = (!esEnfermeria || anioEnfermeria === 2) && (!esRayosX || anioRayosX === 2);
  useEffect(() => {
    if (!esEnfermeria) return;
    setCobrarPractica(false);
    setDescuentoPractica(0);
    if (anioEnfermeria !== 2) {
      setCobrarGraduacion(false);
      setDescuentoGraduacion(0);
    }
  }, [esEnfermeria, anioEnfermeria]);

  useEffect(() => {
    if (!esRayosX) return;
    setCobrarAdmision(false);
    setDescuentoAdmision(0);
    setCobrarMatricula(false);
    setDescuentoMatricula(0);
    setCobrarPractica(true);
    setDescuentoPractica(0);
    setCobrarGraduacion(anioRayosX === 2);
    setDescuentoGraduacion(0);
  }, [esRayosX, anioRayosX]);

  // Elige el período vigente que corresponde a la modalidad de la carrera
  // (anual, semestral o modular). Pueden coexistir varios períodos vigentes.
  const periodoPlan = useMemo(() => {
    const vigentes = periodos.filter((periodo) => periodo.actual);
    const regimenObjetivo = tipoPlanPago || activeModalidad?.regimen;
    if (regimenObjetivo) {
      const match = vigentes.find(
        (periodo) => normalizeText(periodo.modalidad_nombre || "") === normalizeText(regimenObjetivo),
      );
      if (match) return match;
    }
    return vigentes[0] ?? periodos[0] ?? null;
  }, [periodos, activeModalidad, tipoPlanPago]);

  // Valores de arancel de Admisión y Matrícula desde el catálogo
  const arancelAdmisionBase = useMemo(() => {
    const item = modalidadesCatalogo.find((m) => normalizeText(m.carrera).includes("admision"));
    return item ? item.pago : 250;
  }, [modalidadesCatalogo]);

  const arancelMatriculaBase = useMemo(() => {
    const item = modalidadesCatalogo.find((m) => normalizeText(m.carrera).includes("matricula"));
    return item ? item.pago : 250;
  }, [modalidadesCatalogo]);

  const arancelPracticaBase = useMemo(() => {
    if (esRayosX) {
      return practicaRayosX?.pago ?? (anioRayosX === 2 ? 3850 : 2500);
    }
    const item = modalidadesCatalogo.find((m) => normalizeText(m.carrera).includes("practica"));
    return item ? item.pago : 2800;
  }, [modalidadesCatalogo, esRayosX, anioRayosX, practicaRayosX]);

  const arancelGraduacionBase = useMemo(() => {
    const item = modalidadesCatalogo.find((m) => normalizeText(m.carrera).includes("graduacion"));
    return item ? item.pago : 3500;
  }, [modalidadesCatalogo]);

  const clearSelection = () => {
    setSelectedStudent(null);
    setSelectedCarreraId(null);
    setSelectedModalidadId(null);
    setTipoPlanPago("ANUAL");
    setTipoPlanManual(false);
    setMesInicioManual(null);
    setSearchTerm("");
    setCobrarAdmision(false);
    setDescuentoAdmision(0);
    setCobrarMatricula(true);
    setDescuentoMatricula(0);
    setCobrarPractica(false);
    setDescuentoPractica(0);
    setCobrarGraduacion(false);
    setDescuentoGraduacion(0);
    setPensumCarrera([]);
  };

  // =========================================================================
  // MOTOR DE CÁLCULO DE PLAN DE PAGO (SOLICITADO POR EL USUARIO)
  // =========================================================================
  const calculos = useMemo(() => {
    // Todas las materias inscriptas de la carrera entran en el cálculo; no se seleccionan a mano.
    const cantMaterias = currentCarrera?.materias.length ?? 0;
    // Total oficial de materias del semestre/nivel según la malla de la carrera.
    const totalPensumRegular = totalMateriasSemestre > 0 ? totalMateriasSemestre : cantMaterias;

    let nroCuotas = activeModalidad?.nro_cuotas || (activeModalidad?.regimen === "ANUAL" ? 10 : 5);
    if (tipoPlanManual && !esEnfermeria && !esRayosX) {
      if (tipoPlanPago === "ANUAL") {
        nroCuotas = activeModalidad?.regimen === "ANUAL" ? (activeModalidad.nro_cuotas || 10) : 10;
      } else if (tipoPlanPago === "SEMESTRAL") {
        nroCuotas = activeModalidad?.regimen === "SEMESTRAL" ? (activeModalidad.nro_cuotas || 5) : 5;
      }
    }
    const pagoMensualRegular = activeModalidad?.pago || 450;
    const costoCreditoMateria =
      activeModalidad?.costo_credito || (activeModalidad?.regimen === "ANUAL" ? 562.5 : 375.0);

    // Lleva todas las materias del semestre/nivel si está inscrito en todas las de la malla.
    const esPensumCompleto = totalPensumRegular > 0 && cantMaterias >= totalPensumRegular;
    // Enfermería cobra una cuota mensual fija, sin importar la cantidad de materias.
    const esTarifaFijaEnfermeria = esEnfermeria && modalidadEnfermeria !== null;
    // Rayos X cobra por módulo mensual más prácticas separadas.
    const esTarifaFijaRayosX = esRayosX && modalidadRayosX !== null;

    let cuotaMensualCalculada = 0;
    let totalColegiatura = 0;
    let tipoCobro: "COMPLETO" | "REDUCIDO" | "ENFERMERIA" | "RAYOS_X" | "VACIO" = "VACIO";
    let detalleFormula = "";

    if (cantMaterias === 0) {
      cuotaMensualCalculada = 0;
      totalColegiatura = 0;
      tipoCobro = "VACIO";
      detalleFormula = "El estudiante no tiene materias inscritas en esta carrera.";
    } else if (esTarifaFijaEnfermeria) {
      // Enfermería: plan anual con cuota mensual fija (10 cuotas en 1º año, 11 en 2º año).
      tipoCobro = "ENFERMERIA";
      cuotaMensualCalculada = pagoMensualRegular;
      totalColegiatura = pagoMensualRegular * nroCuotas;
      const anioTxt = anioEnfermeria === 2 ? "2º" : anioEnfermeria === 1 ? "1º" : "";
      detalleFormula = `Enfermería ${anioTxt} Año — Plan anual: ${nroCuotas} cuotas mensuales de Bs ${pagoMensualRegular.toFixed(
        2
      )}. No se calcula por materias ni créditos.`;
    } else if (esTarifaFijaRayosX) {
      tipoCobro = "RAYOS_X";
      cuotaMensualCalculada = pagoMensualRegular;
      totalColegiatura = pagoMensualRegular * nroCuotas;
      const anioTxt = anioRayosX === 2 ? "2º" : "1º";
      const practicaMensual = Number(practicaMensualRayosX?.pago ?? 380);
      const cantidadPracticas = anioRayosX === 2 ? nroCuotas : 3;
      totalColegiatura += practicaMensual * cantidadPracticas;
      detalleFormula = `Rayos X ${anioTxt} Año — ${nroCuotas} módulos de Bs ${pagoMensualRegular.toFixed(
        2
      )} + ${cantidadPracticas} práctica(s) de Bs ${practicaMensual.toFixed(2)}.`;
    } else if (esPensumCompleto) {
      // Caso 1: Pensum Completo -> Paga mensualidad base regular (PAGO Bs.) durante nro_cuotas
      tipoCobro = "COMPLETO";
      cuotaMensualCalculada = pagoMensualRegular;
      totalColegiatura = pagoMensualRegular * nroCuotas;
      detalleFormula = `Lleva el pensum completo del semestre (${cantMaterias} de ${totalPensumRegular} materias): Tarifa regular de Bs ${pagoMensualRegular.toFixed(
        2
      )}/mes × ${nroCuotas} cuotas = Bs ${totalColegiatura.toFixed(2)}.`;
    } else {
      // Caso 2: Carga reducida (reprobó o toma menos materias del pensum)
      // Fórmula: costo_credito * materias = Total
      // Total / nro_cuotas = Cuota Mensual distribuida
      tipoCobro = "REDUCIDO";
      totalColegiatura = costoCreditoMateria * cantMaterias;
      cuotaMensualCalculada = totalColegiatura / nroCuotas;
      detalleFormula = `Carga reducida (${cantMaterias} de ${totalPensumRegular} materias del semestre): (Bs ${costoCreditoMateria.toFixed(
        2
      )} × ${cantMaterias} mat.) = Bs ${totalColegiatura.toFixed(
        2
      )} ÷ ${nroCuotas} cuotas = Bs ${cuotaMensualCalculada.toFixed(2)}/mes.`;
    }

    // Cálculos de Admisión, Matrícula, Práctica y Graduación
    const montoNetoAdmision = cobrarAdmision ? Math.max(0, arancelAdmisionBase - descuentoAdmision) : 0;
    const montoNetoMatricula = cobrarMatricula ? Math.max(0, arancelMatriculaBase - descuentoMatricula) : 0;
    const montoNetoPractica = cobrarPractica ? Math.max(0, arancelPracticaBase - descuentoPractica) : 0;
    const montoNetoGraduacion = cobrarGraduacion ? Math.max(0, arancelGraduacionBase - descuentoGraduacion) : 0;
    const totalInicialInscripcion =
      montoNetoAdmision + montoNetoMatricula + montoNetoPractica + montoNetoGraduacion;

    // Gran Total del Plan (Colegiatura + Costos Iniciales)
    const granTotalPlan = totalColegiatura + totalInicialInscripcion;

    // Fechas de vencimiento basadas en el período académico.
    const parseIsoDate = (value: string | null | undefined): Date | null => {
      if (!value) return null;
      const [year, month, day] = value.split("-").map(Number);
      if (!year || !month || !day) return null;
      return new Date(year, month - 1, day);
    };
    const inicioPeriodo = parseIsoDate(periodoPlan?.fecha_inicio);
    const finPeriodo = parseIsoDate(periodoPlan?.fecha_fin);
    const hoy = new Date();
    let primeraCuota = new Date(hoy.getFullYear(), hoy.getMonth(), 15);
    if (hoy.getDate() > 15) {
      primeraCuota = new Date(hoy.getFullYear(), hoy.getMonth() + 1, 15);
    }
    if (inicioPeriodo) {
      primeraCuota = new Date(inicioPeriodo.getFullYear(), inicioPeriodo.getMonth(), 15);
      if (primeraCuota < inicioPeriodo) {
        primeraCuota = new Date(inicioPeriodo.getFullYear(), inicioPeriodo.getMonth() + 1, 15);
      }
    }
    // El mes de inicio se puede fijar manualmente; los meses siguientes se
    // desplazan automáticamente manteniendo el día 15 de vencimiento.
    if (mesInicioManual !== null) {
      primeraCuota = new Date(primeraCuota.getFullYear(), mesInicioManual - 1, 15);
    }

    const formatearFecha = (fechaVenc: Date) => {
      const dia = String(fechaVenc.getDate()).padStart(2, "0");
      const mesNum = String(fechaVenc.getMonth() + 1).padStart(2, "0");
      const anio = fechaVenc.getFullYear();
      const mesNombre = fechaVenc.toLocaleDateString("es-BO", { month: "long" });
      return {
        fechaCorta: `${dia}/${mesNum}/${anio}`,
        mesFormateado: `${dia} de ${mesNombre.charAt(0).toUpperCase() + mesNombre.slice(1)}, ${anio}`,
        fechaIso: `${anio}-${mesNum}-${dia}`,
      };
    };

    const crearCuota = (nro: number, concepto: string, monto: number, fechaVenc: Date) => {
      const fecha = formatearFecha(fechaVenc);
      return {
        nro,
        concepto,
        fechaVencimiento: fecha.fechaCorta,
        mesReferencia: fecha.mesFormateado,
        fechaIso: fecha.fechaIso,
        monto,
        fechaOrden: fechaVenc.getTime(),
      };
    };

    const fechaParaMes = (mes: number) => {
      let fecha = new Date(primeraCuota.getFullYear(), mes - 1, 15);
      if (fecha < primeraCuota) {
        fecha = new Date(primeraCuota.getFullYear() + 1, mes - 1, 15);
      }
      if (finPeriodo && fecha > finPeriodo) {
        fecha = new Date(finPeriodo);
      }
      return fecha;
    };

    let cuotasSimuladas = [];
    if (esTarifaFijaRayosX) {
      const anioTxt = anioRayosX === 2 ? "2º" : "1º";
      const montoPractica = Number(practicaMensualRayosX?.pago ?? 380);

      for (let i = 1; i <= nroCuotas; i++) {
        let fechaVenc = new Date(primeraCuota.getFullYear(), primeraCuota.getMonth() + (i - 1), 15);
        if (finPeriodo && fechaVenc > finPeriodo) {
          fechaVenc = new Date(finPeriodo);
        }
        cuotasSimuladas.push(
          crearCuota(0, `Módulo ${i} de ${nroCuotas} — Rayos X ${anioTxt} Año`, cuotaMensualCalculada, fechaVenc),
        );
        if (anioRayosX === 2) {
          cuotasSimuladas.push(
            crearCuota(0, `Práctica ${i} de ${nroCuotas} — Rayos X 2º Año`, montoPractica, fechaVenc),
          );
        }
      }

      if (anioRayosX !== 2) {
        [12, 1, 2].forEach((mes, index) => {
          cuotasSimuladas.push(
            crearCuota(
              0,
              `Práctica Complementaria ${index + 1} de 3 — Rayos X 1º Año`,
              montoPractica,
              fechaParaMes(mes),
            ),
          );
        });
      }

      cuotasSimuladas.sort((a, b) => a.fechaOrden - b.fechaOrden);
      cuotasSimuladas = cuotasSimuladas.map((cuota, index) => ({ ...cuota, nro: index + 1 }));
      totalColegiatura = cuotasSimuladas.reduce((sum, cuota) => sum + cuota.monto, 0);
    } else {
      for (let i = 1; i <= nroCuotas; i++) {
        let fechaVenc = new Date(primeraCuota.getFullYear(), primeraCuota.getMonth() + (i - 1), 15);
        if (finPeriodo && fechaVenc > finPeriodo) {
          fechaVenc = new Date(finPeriodo);
        }
        cuotasSimuladas.push(
          crearCuota(
            i,
            `Cuota ${i} de ${nroCuotas} — ${labelTipoPlanPago}`,
            cuotaMensualCalculada,
            fechaVenc,
          ),
        );
      }
    }

    const fechaPracticaRayosX = esRayosX
      ? formatearFecha(fechaParaMes(anioRayosX === 2 ? 7 : 10)).fechaIso
      : null;
    const fechaGraduacionRayosX = esRayosX && anioRayosX === 2
      ? formatearFecha(fechaParaMes(10)).fechaIso
      : null;

    return {
      cantMaterias,
      totalPensumRegular,
      nroCuotas,
      nroCuotasCronograma: cuotasSimuladas.length,
      pagoMensualRegular,
      costoCreditoMateria,
      esPensumCompleto,
      esTarifaFija: esTarifaFijaEnfermeria || esTarifaFijaRayosX,
      esRayosX,
      anioEnfermeria,
      anioRayosX,
      tipoCobro,
      detalleFormula,
      cuotaMensualCalculada,
      totalColegiatura,
      montoNetoAdmision,
      montoNetoMatricula,
      montoNetoPractica,
      montoNetoGraduacion,
      totalInicialInscripcion,
      granTotalPlan,
      cuotasSimuladas,
      fechaPracticaRayosX,
      fechaGraduacionRayosX,
      mesInicioCronograma: primeraCuota.getMonth() + 1,
      anioInicioCronograma: primeraCuota.getFullYear(),
      mesInicioAutomatico: mesInicioManual === null,
    };
  }, [
    currentCarrera,
    activeModalidad,
    tipoPlanPago,
    tipoPlanManual,
    labelTipoPlanPago,
    totalMateriasSemestre,
    esEnfermeria,
    esRayosX,
    modalidadEnfermeria,
    modalidadRayosX,
    anioEnfermeria,
    anioRayosX,
    practicaMensualRayosX,
    cobrarAdmision,
    descuentoAdmision,
    cobrarMatricula,
    descuentoMatricula,
    cobrarPractica,
    descuentoPractica,
    cobrarGraduacion,
    descuentoGraduacion,
    arancelAdmisionBase,
    arancelMatriculaBase,
    arancelPracticaBase,
    arancelGraduacionBase,
    periodoPlan,
    mesInicioManual,
  ]);

  const totalPagado = useMemo(
    () => pagos.reduce((sum, pago) => sum + Number(pago.monto || 0), 0),
    [pagos],
  );

  // Saldo de planes ya registrados para el estudiante (deuda anterior real).
  const deudaRegistrada = useMemo(
    () =>
      planesExistentesEstudiante.reduce(
        (sum, plan) => sum + Number(plan.saldo || 0),
        0,
      ),
    [planesExistentesEstudiante],
  );

  // Aplica los pagos/anticipos a los cargos iniciales y luego a las cuotas,
  // para que el PDF oficial muestre exactamente lo que falta pagar.
  const planAplicado = useMemo(() => {
    let restante = totalPagado;
    const aplicar = (monto: number) => {
      const aplicado = Math.min(restante, monto);
      restante -= aplicado;
      return { neto: Math.max(0, monto - aplicado), aplicado };
    };

    const admision = aplicar(calculos.montoNetoAdmision);
    const matricula = aplicar(calculos.montoNetoMatricula);
    const practica = aplicar(calculos.montoNetoPractica);
    const graduacion = aplicar(calculos.montoNetoGraduacion);
    const cuotas = calculos.cuotasSimuladas.map((cuota) => {
      const aplicaDesc = cuotasConDescuento.has(cuota.nro) && descuentoPct > 0;
      const descRaw = aplicaDesc
        ? descuentoTipo === "PCT"
          ? (cuota.monto * descuentoPct) / 100
          : descuentoPct
        : 0;
      const desc = Math.min(cuota.monto, Math.max(0, Math.round(descRaw * 100) / 100));
      const montoConDesc = Math.max(0, Math.round((cuota.monto - desc) * 100) / 100);
      const resultado = aplicar(montoConDesc);
      return {
        ...cuota,
        montoBaseOriginal: cuota.monto,
        descuentoCuota: desc,
        monto: resultado.neto,
        anticipoAplicado: resultado.aplicado,
      };
    });
    const totalInicial = admision.neto + matricula.neto + practica.neto + graduacion.neto;
    const totalCuotas = cuotas.reduce((sum, cuota) => sum + cuota.monto, 0);
    const totalDescuentoCuotas = cuotas.reduce((sum, cuota) => sum + cuota.descuentoCuota, 0);

    return {
      admision: admision.neto,
      matricula: matricula.neto,
      practica: practica.neto,
      graduacion: graduacion.neto,
      admisionAplicado: admision.aplicado,
      matriculaAplicado: matricula.aplicado,
      practicaAplicado: practica.aplicado,
      graduacionAplicado: graduacion.aplicado,
      cuotas,
      totalInicial,
      totalCuotas,
      totalDescuentoCuotas,
      granTotal: totalInicial + totalCuotas,
      anticipoAplicado: totalPagado - restante,
    };
  }, [calculos, totalPagado, cuotasConDescuento, descuentoTipo, descuentoPct]);

  const claveItemPlan = (tipo: string, nroCuota?: number | null) =>
    tipo === "CUOTA" ? `CUOTA-${nroCuota ?? 0}` : tipo;

  // Porcentaje cargado en la Beca del estudiante (Estado del Estudiante → Beca).
  const porcentajeBeca = useMemo(() => {
    const pct = Number(becaEstudiante?.porcentaje_real ?? becaEstudiante?.porcentaje_descuento ?? 0);
    if (!Number.isFinite(pct) || pct <= 0) return 0;
    return Math.min(100, Math.round(pct * 100) / 100);
  }, [becaEstudiante]);

  const selectedDeudasHistoricas = useMemo(
    () =>
      deudasHistoricasEst.filter(
        (dh) =>
          dh.id &&
          !dh.plan_asignado_id &&
          Number(dh.saldo || 0) > 0.01 &&
          deudasHistoricasSeleccionadas.has(dh.id),
      ),
    [deudasHistoricasEst, deudasHistoricasSeleccionadas],
  );

  const totalDeudaHistoricaIncluida = useMemo(
    () => selectedDeudasHistoricas.reduce((sum, dh) => sum + Number(dh.saldo || 0), 0),
    [selectedDeudasHistoricas],
  );

  const toggleDeudaHistorica = (id: number) => {
    setDeudasHistoricasSeleccionadas((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const itemsPlan = useMemo<GuardarPlanPagoItems>(() => {
    const items: GuardarPlanPagoItems = [];
    const observacionAnticipo = (montoAplicado: number) =>
      montoAplicado > 0
        ? `Se descontó Bs ${montoAplicado.toFixed(2)} del anticipo/pago registrado en Caja.`
        : null;
    const montoBecaDe = (tipo: string, nroCuota: number | null | undefined, monto: number) => {
      if (tipo === "DEUDA_HISTORICA" || monto <= 0) return 0;
      const key = claveItemPlan(tipo, nroCuota);
      const manual = coberturaBeca[key];
      // Sin edición manual, la cobertura se calcula sola con el porcentaje de la beca.
      const raw = manual !== undefined
        ? Number(manual || 0)
        : porcentajeBeca > 0
          ? (monto * porcentajeBeca) / 100
          : 0;
      if (!Number.isFinite(raw) || raw <= 0) return 0;
      return Math.min(Math.round(raw * 100) / 100, monto);
    };

    if (cobrarAdmision) {
      const monto = planAplicado.admision;
      items.push({
        tipo: "ADMISION",
        descripcion: "Costo de Admisión",
        observacion: observacionAnticipo(planAplicado.admisionAplicado),
        monto,
        monto_beca: montoBecaDe("ADMISION", null, monto),
        orden: 0,
      });
    }
    if (cobrarMatricula) {
      const monto = planAplicado.matricula;
      items.push({
        tipo: "MATRICULA",
        descripcion: "Matrícula Regular",
        observacion: observacionAnticipo(planAplicado.matriculaAplicado),
        monto,
        monto_beca: montoBecaDe("MATRICULA", null, monto),
        orden: 1,
      });
    }
    if (cobrarPractica) {
      const monto = planAplicado.practica;
      items.push({
        tipo: "PRACTICA",
        descripcion: esRayosX
          ? anioRayosX === 2
            ? "Práctica Pre Profesional Final"
            : "Práctica Pre Profesional Inicial"
          : "Práctica Empresarial",
        observacion: observacionAnticipo(planAplicado.practicaAplicado),
        fecha_vencimiento: esRayosX ? calculos.fechaPracticaRayosX : undefined,
        monto,
        monto_beca: montoBecaDe("PRACTICA", null, monto),
        orden: 2,
      });
    }
    if (cobrarGraduacion) {
      const monto = planAplicado.graduacion;
      items.push({
        tipo: "GRADUACION",
        descripcion: "Modalidad de Graduación",
        observacion: observacionAnticipo(planAplicado.graduacionAplicado),
        fecha_vencimiento: esRayosX ? calculos.fechaGraduacionRayosX : undefined,
        monto,
        monto_beca: montoBecaDe("GRADUACION", null, monto),
        orden: 3,
      });
    }

    planAplicado.cuotas.forEach((cuota, index) => {
      const [dia, mes, anio] = cuota.fechaVencimiento.split("/");
      const monto = cuota.monto;
      items.push({
        tipo: "CUOTA",
        nro_cuota: cuota.nro,
        descripcion: cuota.concepto,
        observacion: observacionAnticipo(cuota.anticipoAplicado),
        fecha_vencimiento: `${anio}-${mes}-${dia}`,
        monto,
        monto_beca: montoBecaDe("CUOTA", cuota.nro, monto),
        orden: 10 + index,
      });
    });

    selectedDeudasHistoricas.forEach((dh, idxDh) => {
      items.push({
        tipo: "DEUDA_HISTORICA",
        deuda_historica_id: dh.id,
        descripcion: `Deuda Histórica (Gest. ${dh.gestion || "—"} — ${dh.carrera || "—"})`,
        observacion: dh.estado_academico ? `Estado histórico: ${dh.estado_academico}` : null,
        monto: Number(dh.saldo || 0),
        monto_beca: 0,
        orden: 100 + idxDh,
      });
    });

    return items;
  }, [
    planAplicado,
    cobrarAdmision,
    cobrarMatricula,
    cobrarPractica,
    cobrarGraduacion,
    coberturaBeca,
    porcentajeBeca,
    esRayosX,
    anioRayosX,
    calculos.fechaPracticaRayosX,
    calculos.fechaGraduacionRayosX,
    selectedDeudasHistoricas,
  ]);

  const totalBecaPlan = useMemo(
    () => itemsPlan.reduce((sum, item) => sum + Number(item.monto_beca || 0), 0),
    [itemsPlan],
  );

  const planTotalBruto = planAplicado.granTotal + totalDeudaHistoricaIncluida;
  const saldoEstudiantePlan = Math.max(0, planTotalBruto - totalBecaPlan);

  const becaPorClave = useMemo(() => {
    const mapa: Record<string, number> = {};
    for (const item of itemsPlan) {
      mapa[claveItemPlan(item.tipo, item.nro_cuota)] = Number(item.monto_beca || 0);
    }
    return mapa;
  }, [itemsPlan]);

  const becaAdmision = becaPorClave["ADMISION"] ?? 0;
  const becaMatricula = becaPorClave["MATRICULA"] ?? 0;
  const becaPractica = becaPorClave["PRACTICA"] ?? 0;
  const becaGraduacion = becaPorClave["GRADUACION"] ?? 0;

  const totalBecaInicial = useMemo(
    () => itemsPlan
      .filter((item) => item.tipo !== "CUOTA" && item.tipo !== "DEUDA_HISTORICA")
      .reduce((sum, item) => sum + Number(item.monto_beca || 0), 0),
    [itemsPlan],
  );
  const totalBecaCuotas = Math.max(0, totalBecaPlan - totalBecaInicial);
  const totalInicialNeto = Math.max(0, planAplicado.totalInicial - totalBecaInicial);
  const totalCuotasNeto = Math.max(0, planAplicado.totalCuotas - totalBecaCuotas);
  const totalPlanConBeca = Math.max(0, calculos.granTotalPlan - totalBecaPlan);

  const cuotasConBeca = useMemo(
    () => planAplicado.cuotas.map((cuota) => {
      const beca = Number(becaPorClave[`CUOTA-${cuota.nro}`] || 0);
      return { ...cuota, beca, aPagar: Math.max(0, cuota.monto - beca) };
    }),
    [planAplicado, becaPorClave],
  );

  const abrirModalBecaPlan = () => {
    const valores: Record<string, string> = {};
    for (const item of itemsPlan) {
      const key = claveItemPlan(item.tipo, item.nro_cuota);
      valores[key] = Number(item.monto_beca || 0).toFixed(2);
    }
    setCoberturaBeca(valores);
    setBecaPlanError("");
    setModalBecaPlan(true);
  };

  const setCoberturaPlan = (key: string, value: string) => {
    setCoberturaBeca((prev) => ({ ...prev, [key]: value }));
  };

  const cubrirTodoPlan = () => {
    const valores: Record<string, string> = {};
    for (const item of itemsPlan) {
      valores[claveItemPlan(item.tipo, item.nro_cuota)] =
        item.tipo === "DEUDA_HISTORICA" ? "0.00" : Number(item.monto).toFixed(2);
    }
    setCoberturaBeca(valores);
  };

  const cubrirCuotasPlan = () => {
    const valores: Record<string, string> = {};
    for (const item of itemsPlan) {
      valores[claveItemPlan(item.tipo, item.nro_cuota)] =
        item.tipo === "CUOTA" ? Number(item.monto).toFixed(2) : "0.00";
    }
    setCoberturaBeca(valores);
  };

  const limpiarCoberturaPlan = () => {
    const valores: Record<string, string> = {};
    for (const item of itemsPlan) {
      valores[claveItemPlan(item.tipo, item.nro_cuota)] = "0.00";
    }
    setCoberturaBeca(valores);
  };

  // Vuelve a la cobertura automática: porcentaje cargado en la Beca del estudiante.
  const aplicarPorcentajePlan = () => {
    setCoberturaBeca({});
    setBecaPlanError("");
  };

  // Función para exportar el Plan de Pagos a Excel tipo Kardex
  const exportarKardexExcel = () => {
    if (!selectedStudent || !currentCarrera) {
      alert("Por favor seleccione un estudiante y carrera primero.");
      return;
    }

    const wb = XLSX.utils.book_new();

    // Contenido estructurado del Kardex
    const kardexRows: any[][] = [
      ["INSTITUTO TÉCNICO TECBA"],
      ["KARDEX ECONÓMICO Y PLAN DE PAGOS OFICIAL"],
      [`Fecha de Emisión: ${new Date().toLocaleDateString("es-BO")} ${new Date().toLocaleTimeString("es-BO")}`],
      [],
      ["1. DATOS DEL ESTUDIANTE"],
      ["Nombre Completo:", selectedStudent.nombre_completo],
      ["Cédula de Identidad:", selectedStudent.cedula_identidad || "S/CI"],
      ["Código Institucional:", selectedStudent.codigo_estudiante],
      ["Teléfono / Celular:", selectedStudent.telefono || "S/T"],
      ["Carrera:", currentCarrera.carrera_nombre],
      ["Plan de Pago:", labelTipoPlanPago],
      ["Régimen Académico:", activeModalidad?.regimen || "Regular"],
      ["Período Académico:", periodoPlan?.nombre ?? "—"],
      ["Vigencia:", periodoPlan?.fecha_inicio && periodoPlan?.fecha_fin
        ? `${periodoPlan.fecha_inicio} al ${periodoPlan.fecha_fin}`
        : "—"],
      ["Materias Cursadas:", `${currentCarrera.materias.length} materias de ${calculos.totalPensumRegular} del pensum`],
      ["Condición Financiera:", calculos.esRayosX
        ? `RAYOS X ${calculos.anioRayosX === 2 ? "2º" : "1º"} AÑO — MÓDULOS + PRÁCTICAS`
        : calculos.esTarifaFija
          ? "ENFERMERÍA — TARIFA FIJA"
          : calculos.esPensumCompleto ? "PENSUM COMPLETO" : "CARGA REDUCIDA (PROPORCIONAL)"],
      [],
      ["2. CARGOS INICIALES"],
      ["Concepto", "Arancel Base (Bs)", "Descuento Aplicado (Bs)", "Beca (Bs)", "Monto a Cobrar (Bs)"],
      [
        "Costo de Admisión",
        cobrarAdmision ? arancelAdmisionBase : 0,
        cobrarAdmision ? descuentoAdmision : 0,
        cobrarAdmision ? becaAdmision : 0,
        Math.max(0, planAplicado.admision - becaAdmision),
      ],
      [
        "Matrícula Regular",
        cobrarMatricula ? arancelMatriculaBase : 0,
        cobrarMatricula ? descuentoMatricula : 0,
        cobrarMatricula ? becaMatricula : 0,
        Math.max(0, planAplicado.matricula - becaMatricula),
      ],
      [
        calculos.esRayosX
          ? calculos.anioRayosX === 2
            ? "Práctica Pre Profesional Final"
            : "Práctica Pre Profesional Inicial"
          : "Práctica Empresarial",
        cobrarPractica ? arancelPracticaBase : 0,
        cobrarPractica ? descuentoPractica : 0,
        cobrarPractica ? becaPractica : 0,
        Math.max(0, planAplicado.practica - becaPractica),
      ],
      [
        "Modalidad de Graduación",
        cobrarGraduacion ? arancelGraduacionBase : 0,
        cobrarGraduacion ? descuentoGraduacion : 0,
        cobrarGraduacion ? becaGraduacion : 0,
        Math.max(0, planAplicado.graduacion - becaGraduacion),
      ],
      ["SUBTOTAL INICIAL (DESPUÉS DEL ANTICIPO Y BECA)", "", "", totalBecaInicial, totalInicialNeto],
      [],
      ["3. CRONOGRAMA DE CUOTAS (FECHAS SEGÚN PERÍODO ACADÉMICO)"],
      ["Nº Cuota", "Concepto", "Fecha de Vencimiento", "Monto Base (Bs)", "Beca (Bs)", "A Pagar (Bs)", "Estado"],
    ];

    cuotasConBeca.forEach((c) => {
      const cubiertaPorBeca = c.beca >= c.monto - 0.005 && c.monto > 0;
      kardexRows.push([
        c.nro,
        c.concepto,
        c.fechaVencimiento,
        c.monto,
        c.beca,
        c.aPagar,
        cubiertaPorBeca ? "CUBIERTA POR BECA" : c.monto <= 0 ? "CUBIERTA CON ANTICIPO" : c.beca > 0 ? "PARCIAL" : "PENDIENTE",
      ]);
    });

    if (selectedDeudasHistoricas.length > 0) {
      kardexRows.push([]);
      kardexRows.push(["3B. DEUDA HISTÓRICA INCLUIDA EN ESTE PLAN"]);
      kardexRows.push(["Gestión", "Carrera", "Estado Histórico", "Saldo Incluido (Bs)"]);
      selectedDeudasHistoricas.forEach((dh) => {
        kardexRows.push([dh.gestion, dh.carrera, dh.estado_academico, Number(dh.saldo || 0)]);
      });
    }

    kardexRows.push([]);
    kardexRows.push(["4. RESUMEN FINANCIERO"]);
    kardexRows.push(["Total Inicial a pagar:", "", "", "", totalInicialNeto]);
    kardexRows.push(["Total Colegiatura a pagar:", "", "", "", totalCuotasNeto]);
    if (totalDeudaHistoricaIncluida > 0) {
      kardexRows.push(["Deuda Histórica incluida:", "", "", "", totalDeudaHistoricaIncluida]);
    }
    kardexRows.push(["ANTICIPO / PAGOS APLICADOS:", "", "", "", planAplicado.anticipoAplicado]);
    kardexRows.push(["BECA APLICADA:", "", "", "", totalBecaPlan]);
    kardexRows.push(["SALDO A CARGO DEL ESTUDIANTE:", "", "", "", saldoEstudiantePlan]);
    kardexRows.push([]);
    kardexRows.push(["5. MATERIAS REGISTRADAS EN ESTE PLAN"]);
    kardexRows.push(["Nº", "Código", "Materia", "Semestre / Nivel", "Turno", "Paralelo"]);

    const materiasSeleccionadasObj = currentCarrera.materias;

    materiasSeleccionadasObj.forEach((m, idx) => {
      kardexRows.push([
        idx + 1,
        m.asignatura_codigo || "-",
        m.asignatura_nombre,
        m.nivel_nombre,
        m.turno_nombre,
        m.grupo_codigo,
      ]);
    });

    const ws = XLSX.utils.aoa_to_sheet(kardexRows);

    // Ancho de columnas para visualización clara
    ws["!cols"] = [
      { wch: 10 },
      { wch: 40 },
      { wch: 24 },
      { wch: 24 },
      { wch: 16 },
      { wch: 16 },
      { wch: 16 },
    ];

    XLSX.utils.book_append_sheet(wb, ws, "Kardex_Plan_Pago");

    const nombreLimpio = selectedStudent.nombre_completo.replace(/\s+/g, "_");
    const filename = `Kardex_PlanPago_${nombreLimpio}_${selectedStudent.codigo_estudiante}.xlsx`;
    XLSX.writeFile(wb, filename);
  };

  // Función para descargar el PDF oficial con el logo institucional de TECBA
  const registrarPlanPago = async () => {
    if (!selectedStudent || !currentCarrera) {
      alert("Por favor seleccione un estudiante y carrera primero.");
      return;
    }

    setGenerandoPdf(true);
    setPlanModalError("");
    try {
      if (totalBecaPlan > 0 && !becaEstudiante) {
        setPlanModalError("El estudiante no tiene una beca activa. No se puede aplicar la cobertura.");
        return;
      }

      let documentoUrl = becaPlanDocumentoUrl;
      if (totalBecaPlan > 0 && becaPlanArchivo) {
        const subida = await uploadFotoEstudiante(selectedStudent.estudiante_id, "beca", becaPlanArchivo);
        documentoUrl = subida.url;
        setBecaPlanDocumentoUrl(documentoUrl);
        setBecaPlanArchivo(null);
      }

      const observacion = planAplicado.anticipoAplicado > 0
        ? `Se aplicó un anticipo/pago de Bs ${planAplicado.anticipoAplicado.toFixed(2)} al plan. El saldo ya contempla ese descuento.`
        : "Plan generado sin anticipo registrado.";

      const plan = await guardarPlanPago({
        estudiante_id: selectedStudent.estudiante_id,
        matriculacion_id: currentCarrera.matriculacion_id ?? null,
        periodo_academico_id: periodoPlan?.id ?? null,
        carrera_id: currentCarrera.carrera_id,
        tipo_plan_pago: tipoPlanPago,
        total_plan: planTotalBruto,
        total_inicial: planAplicado.totalInicial,
        total_colegiatura: planAplicado.totalCuotas,
        anticipo_aplicado: planAplicado.anticipoAplicado,
        observacion,
        beca_id: totalBecaPlan > 0 ? becaEstudiante?.id ?? null : null,
        beca_documento_url: totalBecaPlan > 0 ? documentoUrl : null,
        beca_observacion: totalBecaPlan > 0 ? (becaPlanObservacion.trim() || null) : null,
        items: itemsPlan,
      });
      setPlanRegistrado(plan);
      setPlanesGenerados((prev) => ({ ...prev, [currentCarrera.carrera_id]: true }));
      setDeudasHistoricasSeleccionadas(new Set());
      void fetchPlanesPagoRegistrados(
        selectedStudent.cedula_identidad || selectedStudent.codigo_estudiante || selectedStudent.nombre_completo,
      ).then((list) =>
        setPlanesExistentesEstudiante(
          list.filter((p) => p.estudiante_id === selectedStudent.estudiante_id),
        ),
      );
      void verificarDeudaEstudiante(selectedStudent.estudiante_id).then((res) => {
        setDeudasHistoricasEst(res.deudas_historicas || []);
        setTotalDeudaHistoricaEst(Number(res.total_deuda_historica || 0));
      });
    } catch (err: unknown) {
      const detail = (err as { response?: { data?: { detail?: unknown } } })?.response?.data?.detail;
      setPlanModalError(typeof detail === "string" ? detail : "No se pudo registrar el plan de pagos.");
    } finally {
      setGenerandoPdf(false);
    }
  };

  const eliminarPagosAnticipos = async () => {
    if (!selectedStudent) return;
    setEliminandoPagos(true);
    setMensajeEliminacion("");
    try {
      const res = await eliminarPagosAnticiposEstudiante(selectedStudent.estudiante_id);
      setMensajeEliminacion(res.mensaje);
      // Refrescar pagos
      const nuevos = await fetchPagosEstudiante(selectedStudent.estudiante_id, true);
      setPagos(nuevos);
    } catch {
      setMensajeEliminacion("Error al eliminar los pagos/anticipos.");
    } finally {
      setEliminandoPagos(false);
      setConfirmarEliminarPagos(false);
    }
  };

  const descargarPlanRegistrado = async () => {
    if (!planRegistrado) return;
    setDescargandoPlan(true);
    setPlanModalError("");
    try {
      const blob = await descargarPlanPagoRegistrado(planRegistrado.id);
      const url = window.URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = `Plan_Pago_${planRegistrado.id}.pdf`;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      window.URL.revokeObjectURL(url);
    } catch (err: unknown) {
      const detail = (err as { response?: { data?: { detail?: unknown } } })?.response?.data?.detail;
      setPlanModalError(typeof detail === "string" ? detail : "No se pudo descargar el PDF oficial.");
    } finally {
      setDescargandoPlan(false);
    }
  };

  const cerrarPlanModal = () => {
    setPlanRegistrado(null);
    setPlanModalError("");
  };

  return (
    <section className="space-y-6 pb-16">
      {/* Cabecera */}
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={() => navigate("/cajera/inscripciones")}
          className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-500 shadow-sm transition-colors hover:bg-slate-50 hover:text-slate-800"
        >
          <ArrowLeft className="h-5 w-5" />
        </button>
        <div className="flex-1">
          <PageHeader
            eyebrow="Cobranzas TECBA"
            title="Cálculos para Plan de Pago"
            description="Simulador y configuración de cuotas, aranceles por pensum completo o materias sueltas, y costos de ingreso."
          />
        </div>
      </div>

      {/* ── Buscador de Estudiante ─────────────────────────────────────────── */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-2">
          Buscar Estudiante Inscripto
        </label>
        <div className="relative">
          <Search className="absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => {
              setSearchTerm(e.target.value);
              setSelectedStudent(null);
              setSelectedCarreraId(null);
            }}
            placeholder="Escriba el CI (ej: 123123123) o nombre del estudiante..."
            autoFocus
            className="w-full rounded-xl border border-slate-200 bg-slate-50/70 py-3.5 pl-12 pr-10 text-sm font-medium text-slate-800 placeholder-slate-400 transition-colors focus:border-emerald-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
          />
          {searchTerm && (
            <button
              onClick={clearSelection}
              className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        {/* Dropdown de resultados de búsqueda */}
        {searchTerm.trim() && !selectedStudent && (
          <div className="mt-3 max-h-72 overflow-y-auto rounded-xl border border-slate-100 bg-slate-50/50">
            {loadingSearch ? (
              <div className="flex items-center justify-center p-6 text-slate-400">
                <div className="h-5 w-5 animate-spin rounded-full border-2 border-emerald-500 border-t-transparent mr-2" />
                <span className="text-sm">Buscando en la base de datos...</span>
              </div>
            ) : estudiantes.length === 0 ? (
              <div className="p-6 text-center text-sm text-slate-500">
                No se encontraron estudiantes para "<strong>{searchTerm}</strong>"
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {estudiantes.map((est) => (
                  <button
                    key={est.estudiante_id}
                    type="button"
                    onClick={() => handleSelectStudent(est)}
                    className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left transition-colors hover:bg-emerald-50/60"
                  >
                    <div className="flex items-center gap-3">
                      {est.foto_perfil_url ? (
                        <img
                          src={resolveUploadUrl(est.foto_perfil_url) ?? undefined}
                          alt={est.nombre_completo}
                          className="h-9 w-9 shrink-0 rounded-lg border border-emerald-200 object-cover"
                          onError={(e) => { e.currentTarget.style.display = "none"; }}
                        />
                      ) : (
                        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-emerald-100 text-xs font-bold text-emerald-800">
                          {est.nombre_completo.substring(0, 2).toUpperCase()}
                        </div>
                      )}
                      <div>
                        <div className="text-sm font-bold text-slate-800">{est.nombre_completo}</div>
                        <div className="flex items-center gap-2 text-xs text-slate-500">
                          <span className="font-semibold text-emerald-700">CI: {est.cedula_identidad || "S/CI"}</span>
                          <span>•</span>
                          <span>{est.carreras.map((c) => c.carrera_nombre).join(", ")}</span>
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      {est.carreras.length > 1 && (
                        <span className="inline-flex items-center gap-0.5 rounded-full bg-amber-50 border border-amber-200 px-2 py-0.5 text-[10px] font-bold text-amber-700">
                          <Layers className="h-3 w-3" />
                          {est.carreras.length} carreras
                        </span>
                      )}
                      <span className="rounded bg-slate-100 px-2 py-1 text-xs font-semibold text-slate-600">
                        {est.total_materias} mat.
                      </span>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* ── Contenido Principal (Si hay estudiante seleccionado) ────────────── */}
      {selectedStudent && (
        <div className="space-y-6">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* COLUMNA IZQUIERDA: Info Estudiante + Materias (5 de 12 columnas) */}
          <div className="lg:col-span-5 space-y-5">
            {/* Tarjeta del Estudiante */}
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex items-center justify-between gap-3 border-b border-slate-100 pb-3">
                <div className="flex min-w-0 items-center gap-3">
                  {selectedStudent.foto_perfil_url ? (
                    <img
                      src={resolveUploadUrl(selectedStudent.foto_perfil_url) ?? undefined}
                      alt={selectedStudent.nombre_completo}
                      className="h-14 w-14 shrink-0 rounded-xl border border-emerald-200 object-cover"
                      onError={(e) => { e.currentTarget.style.display = "none"; }}
                    />
                  ) : (
                    <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl bg-emerald-100 text-lg font-black text-emerald-700">
                      {selectedStudent.nombre_completo.substring(0, 2).toUpperCase()}
                    </div>
                  )}
                  <div className="min-w-0">
                    <h3 className="truncate font-bold text-slate-900 leading-tight">{selectedStudent.nombre_completo}</h3>
                    <p className="text-xs font-mono font-medium text-slate-500">
                      CI: {selectedStudent.cedula_identidad || "S/CI"} • Cód: {selectedStudent.codigo_estudiante}
                    </p>
                    <p className="mt-0.5 text-[11px] font-semibold text-emerald-700">
                      Estado: {selectedStudent.estado_estudiante}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={clearSelection}
                  className="shrink-0 rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
                  title="Cambiar de estudiante"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              {/* Datos de contacto del estudiante */}
              <div className="mt-3 grid grid-cols-1 gap-1.5 rounded-xl border border-slate-100 bg-slate-50/70 p-3 text-xs text-slate-600 sm:grid-cols-2">
                <div>
                  <span className="font-bold text-slate-500">Teléfono: </span>
                  {selectedStudent.telefono || "—"}
                </div>
                <div className="truncate">
                  <span className="font-bold text-slate-500">Correo: </span>
                  {selectedStudent.correo || "—"}
                </div>
                <div>
                  <span className="font-bold text-slate-500">Carreras en sistema: </span>
                  {selectedStudent.total_carreras}
                </div>
                <div>
                  <span className="font-bold text-slate-500">Materias: </span>
                  {currentCarrera?.total_materias ?? 0} de {calculos.totalPensumRegular} del semestre
                </div>
                <div>
                  <span className="font-bold text-slate-500">Semestre / Nivel: </span>
                  <span className="font-semibold text-emerald-700">
                    {currentCarrera?.materias?.[0]?.nivel_nombre || "—"}
                  </span>
                </div>
                <div>
                  <span className="font-bold text-slate-500">Turno: </span>
                  <span className="font-semibold text-slate-700">
                    {currentCarrera?.materias?.[0]?.turno_nombre || "—"}
                  </span>
                </div>
              </div>

              {/* Carreras asignadas por el administrador */}
              <div className="mt-4">
                <label className="mb-2 block text-xs font-bold uppercase tracking-wider text-slate-500">
                  {selectedStudent.carreras.length > 1
                    ? `Carreras inscritas (${selectedStudent.carreras.length}) — Selecciona para calcular plan`
                    : "Carrera asignada por el administrador"}
                </label>
                <div className="space-y-2">
                  {(selectedStudent.carreras.length > 0
                    ? selectedStudent.carreras
                    : [
                        {
                          carrera_id: currentCarrera?.carrera_id ?? 0,
                          carrera_nombre:
                            selectedStudent.carrera_asignada_nombre ||
                            currentCarrera?.carrera_nombre ||
                            "Sin carrera asignada",
                          total_materias: currentCarrera?.total_materias ?? 0,
                        },
                      ]
                  ).map((car) => {
                    const isSel = car.carrera_id === (currentCarrera?.carrera_id ?? car.carrera_id);
                    const planYaCreado = planesExistentesEstudiante.find(
                      (p) =>
                        ((car as any).matriculacion_id && p.matriculacion_id === (car as any).matriculacion_id) ||
                        (!p.matriculacion_id && normalizeText(p.carrera_nombre || "") === normalizeText(car.carrera_nombre || "")),
                    );
                    return (
                      <button
                        key={car.carrera_id}
                        type="button"
                        onClick={() => {
                          if (selectedStudent.carreras.length > 1) {
                            setSelectedCarreraId(car.carrera_id);
                            setSelectedModalidadId(null);
                            setDescuentoPct(0);
                            setCuotasConDescuento(new Set());
                          }
                        }}
                        className={`flex w-full items-center justify-between gap-2 rounded-xl border p-3 text-left transition ${
                          isSel
                            ? "border-emerald-300 bg-emerald-50/70"
                            : "border-slate-200 bg-white hover:border-teal-300"
                        }`}
                      >
                        <div className="flex min-w-0 items-center gap-2.5">
                          <GraduationCap
                            className={`h-4 w-4 shrink-0 ${isSel ? "text-emerald-700" : "text-slate-400"}`}
                          />
                          <div className="min-w-0">
                            <span
                              className={`block truncate text-xs font-bold ${
                                isSel ? "text-emerald-900" : "text-slate-700"
                              }`}
                            >
                              {car.carrera_nombre}
                            </span>
                            {planYaCreado && (
                              <span className="mt-0.5 inline-flex rounded-full bg-teal-100 px-2 py-0.5 text-[10px] font-bold text-teal-800">
                                ✓ Plan Nº {planYaCreado.id} ya generado
                              </span>
                            )}
                          </div>
                        </div>
                        <span
                          className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-semibold ${
                            isSel
                              ? "bg-emerald-200/60 text-emerald-800"
                              : "bg-slate-100 text-slate-600"
                          }`}
                        >
                          {car.total_materias ?? 0} materias
                        </span>
                      </button>
                    );
                  })}
                </div>
                {selectedStudent.carreras.length > 1 && (
                  <p className="mt-1 text-[10px] text-teal-700 font-semibold">
                    Haz clic en cada carrera para ver sus materias, aplicar descuento y generar su plan de pagos.
                  </p>
                )}
              </div>
            </div>

            {/* Lista de materias del semestre: inscritas y no inscritas */}
            {currentCarrera && (
              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                  <div className="flex items-center gap-2">
                    <BookOpen className="h-4 w-4 text-emerald-700" />
                    <h4 className="font-bold text-xs uppercase tracking-wider text-slate-700">
                      Materias del Semestre ({currentCarrera.materias.length} de {calculos.totalPensumRegular})
                    </h4>
                  </div>
                </div>

                <p className="mt-2.5 text-xs text-slate-500">
                  <span className="font-semibold text-emerald-700">Verde</span> = materia inscrita.{" "}
                  <span className="font-semibold text-slate-500">Gris</span> = materia del pensum que el estudiante no está cursando.
                </p>

                {loadingPensum ? (
                  <div className="mt-4 flex items-center justify-center gap-2 py-8 text-xs text-slate-400">
                    <div className="h-4 w-4 animate-spin rounded-full border-2 border-emerald-500 border-t-transparent" />
                    Cargando materias del pensum...
                  </div>
                ) : (
                  <div className="mt-3 space-y-2 max-h-[420px] overflow-y-auto pr-1">
                    {materiasSemestreUI.map((m) => (
                      <div
                        key={m.key}
                        className={`flex items-center justify-between gap-2 rounded-xl border p-2.5 ${
                          m.inscrita
                            ? "border-emerald-200 bg-emerald-50/40"
                            : "border-slate-200 bg-slate-50/70"
                        }`}
                      >
                        <div className="flex min-w-0 items-center gap-2.5">
                          {m.inscrita ? (
                            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                          ) : (
                            <XCircle className="h-4 w-4 shrink-0 text-slate-400" />
                          )}
                          <div className="min-w-0">
                            <span className={`block truncate text-xs font-bold leading-tight ${m.inscrita ? "text-slate-800" : "text-slate-500"}`}>
                              {m.nombre}
                            </span>
                            <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[10px] text-slate-400">
                              <span>{m.nivel}</span>
                              {m.codigo && <><span>•</span><span>Cód: {m.codigo}</span></>}
                              {m.inscrita && m.turno && <><span>•</span><span>Turno: {m.turno}</span></>}
                              {m.inscrita && m.paralelo && <><span>•</span><span>Paralelo: {m.paralelo}</span></>}
                            </div>
                          </div>
                        </div>
                        <span
                          className={`shrink-0 rounded px-1.5 py-0.5 text-[10px] font-bold ${
                            m.inscrita
                              ? "bg-emerald-100 text-emerald-800"
                              : "bg-slate-200 text-slate-600"
                          }`}
                        >
                          {m.inscrita ? "Inscrita" : "No inscrita"}
                        </span>
                      </div>
                    ))}
                  </div>
                )}

                {!loadingPensum && materiasSemestre.length === 0 && (
                  <p className="mt-2 rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-2 text-[10px] leading-relaxed text-amber-800">
                    No se encontraron materias del pensum para este nivel. Se muestran solo las materias inscritas.
                  </p>
                )}

                <div className="mt-3 flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-2 text-[10px]">
                  <span className="font-bold text-emerald-700">
                    {currentCarrera.materias.length} inscrita(s)
                  </span>
                  <span className="font-bold text-slate-500">
                    {materiasNoInscritas.length} no inscrita(s)
                  </span>
                </div>
              </div>
            )}
          </div>

          {/* COLUMNA DERECHA: MOTOR DE CÁLCULO PARA PLAN DE PAGO (7 de 12 columnas) */}
          <div className="lg:col-span-7 space-y-5">
            {/* Panel de Configuración Arancelaria vinculada a modalidades_pago */}
            <div className="rounded-2xl border border-emerald-200 bg-white p-5 shadow-sm">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <div className="flex items-center gap-2.5">
                  <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-100 text-emerald-700">
                    <Calculator className="h-4 w-4" />
                  </div>
                  <div>
                    <h3 className="font-bold text-slate-900 text-sm">Cálculos para Plan de Pago</h3>
                    <p className="text-xs text-slate-500">Parámetros obtenidos de la tabla Modalidades de Pago</p>
                  </div>
                </div>

                {/* Tarifario automático según la carrera asignada; bloqueado para evitar cambios */}
                {modalidadesCatalogo.length > 0 && (
                  <div className="flex items-center gap-2">
                    <label className="text-[11px] font-bold text-slate-500 uppercase">Tarifario:</label>
                    <select
                      value={selectedModalidadId || ""}
                      disabled
                      title="Se selecciona automáticamente según la carrera asignada al estudiante."
                      className="cursor-not-allowed rounded-lg border border-slate-200 bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-600 focus:outline-none"
                    >
                      {modalidadesCatalogo
                        .filter((m) => m.regimen !== null)
                        .map((m) => (
                          <option key={m.id} value={m.id}>
                            {m.carrera} ({m.regimen})
                          </option>
                        ))}
                    </select>
                  </div>
                )}
              </div>

              {/* Selector de Tipo de Plan de Pago (por defecto según la carrera) */}
              <div className="mt-4 rounded-xl border border-emerald-200/80 bg-emerald-50/40 p-3">
                <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                  <div className="flex items-center gap-2">
                    <span className="text-[11px] font-black uppercase tracking-wider text-emerald-900">
                      Plan de Pago
                    </span>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[9px] font-bold ${
                        tipoPlanManual
                          ? "bg-amber-100 text-amber-800 border border-amber-200"
                          : "bg-emerald-100 text-emerald-800 border border-emerald-200"
                      }`}
                    >
                      {tipoPlanManual
                        ? `Modificado (carrera: ${LABEL_TIPO_PLAN_PAGO[tipoPlanSugerido]})`
                        : "Por defecto según carrera"}
                    </span>
                  </div>
                  {tipoPlanManual && (
                    <button
                      type="button"
                      onClick={() => {
                        setTipoPlanManual(false);
                        setTipoPlanPago(tipoPlanSugerido);
                      }}
                      className="text-[10px] font-bold text-emerald-700 underline hover:text-emerald-900"
                    >
                      Usar {LABEL_TIPO_PLAN_PAGO[tipoPlanSugerido]}
                    </button>
                  )}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  {OPCIONES_TIPO_PLAN_PAGO.map((op) => {
                    const activo = tipoPlanPago === op.value;
                    const esSugerido = op.value === tipoPlanSugerido;
                    return (
                      <button
                        key={op.value}
                        type="button"
                        onClick={() => {
                          setTipoPlanPago(op.value);
                          setTipoPlanManual(op.value !== tipoPlanSugerido);
                        }}
                        className={`flex items-center justify-between rounded-xl border px-3 py-2 text-left transition-all ${
                          activo
                            ? "border-emerald-500 bg-white shadow-sm ring-1 ring-emerald-400"
                            : "border-slate-200 bg-white/70 hover:border-emerald-300 hover:bg-white"
                        }`}
                      >
                        <div>
                          <div className="flex items-center gap-1.5">
                            <span className={`text-xs font-extrabold ${activo ? "text-emerald-800" : "text-slate-700"}`}>
                              {op.label}
                            </span>
                            {esSugerido && (
                              <span className="rounded bg-slate-100 px-1 py-0.5 text-[8px] font-bold uppercase text-slate-500">
                                Carrera
                              </span>
                            )}
                          </div>
                          <span className="block text-[10px] text-slate-500">{op.desc}</span>
                        </div>
                        {activo && <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Fila de Parámetros de la Carrera Activa */}
              {activeModalidad && (
                <div className="mt-4 grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  <div className="rounded-xl border border-slate-100 bg-slate-50/80 p-3">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
                      RÉGIMEN
                    </span>
                    <span className="mt-1 inline-block text-xs font-extrabold text-amber-700 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded-md">
                      {activeModalidad.regimen || "REGULAR"}
                    </span>
                  </div>

                  <div className="rounded-xl border border-slate-100 bg-slate-50/80 p-3">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
                      Nº CUOTAS
                    </span>
                    <span className="mt-1 text-sm font-black text-slate-800">
                      {calculos.nroCuotas} {esRayosX ? "módulos" : "cuotas"}
                    </span>
                  </div>

                  <div className="rounded-xl border border-slate-100 bg-slate-50/80 p-3">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
                      {esEnfermeria || esRayosX ? "PAGO MENSUAL (Bs)" : "PAGO COMPLETO (Bs)"}
                    </span>
                    <span className="mt-1 text-sm font-black text-emerald-700">
                      Bs {calculos.pagoMensualRegular.toFixed(2)}
                    </span>
                  </div>

                  <div className="rounded-xl border border-slate-100 bg-slate-50/80 p-3">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
                      COSTO CRÉDITO / MAT.
                    </span>
                    <span className={`mt-1 text-sm font-black ${esEnfermeria || esRayosX ? "text-slate-400" : "text-blue-700"}`}>
                      {esEnfermeria || esRayosX ? "No aplica" : `Bs ${calculos.costoCreditoMateria.toFixed(2)}`}
                    </span>
                  </div>
                </div>
              )}

              {becaEstudiante && (
                <div className="mt-4 rounded-xl border border-violet-200 bg-violet-50/70 p-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <Gift className="h-4 w-4 text-violet-700" />
                      <h4 className="text-[10px] font-black uppercase tracking-wider text-violet-800">
                        Beca del estudiante
                      </h4>
                      <span className="rounded-full border border-violet-200 bg-white px-2 py-0.5 text-[9px] font-bold text-violet-700">
                        {becaEstudiante.condicion === "BECADO_INSTITUCIONAL" ? "Institucional" : "Social / Gobierno"}
                      </span>
                      {porcentajeBeca > 0 && (
                        <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[9px] font-black text-emerald-700">
                          {porcentajeBeca}% de cobertura
                        </span>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={abrirModalBecaPlan}
                      className="rounded-lg border border-violet-300 bg-white px-2.5 py-1 text-[10px] font-bold text-violet-700 hover:bg-violet-100"
                    >
                      Definir cobertura
                    </button>
                  </div>

                  <div className="mt-2 grid grid-cols-2 gap-2">
                    <div className="rounded-lg bg-white/80 px-2.5 py-1.5">
                      <span className="block text-[9px] font-bold uppercase tracking-wider text-slate-400">
                        Tipo seleccionado
                      </span>
                      <span className="text-[11px] font-bold text-slate-700">
                        {becaEstudiante.tipo_beca_nombre || "Beca registrada"}
                      </span>
                    </div>
                    <div className="rounded-lg bg-white/80 px-2.5 py-1.5">
                      <span className="block text-[9px] font-bold uppercase tracking-wider text-slate-400">
                        Porcentaje cargado
                      </span>
                      <span className={`text-[11px] font-black ${porcentajeBeca > 0 ? "text-violet-700" : "text-slate-400"}`}>
                        {porcentajeBeca > 0 ? `${porcentajeBeca}%` : "Sin porcentaje"}
                      </span>
                    </div>
                  </div>

                  <p className="mt-1.5 text-[10px] text-slate-600">
                    {becaEstudiante.documento_url ? (
                      <a href={resolveUploadUrl(becaEstudiante.documento_url) ?? "#"} target="_blank" rel="noreferrer" className="font-bold text-violet-700 underline">
                        Ver documento de beca
                      </a>
                    ) : (
                      <span className="font-semibold text-amber-700">Documento pendiente de carga</span>
                    )}
                    {becaEstudiante.observacion ? ` · ${becaEstudiante.observacion}` : ""}
                  </p>
                  <div className="mt-2 flex items-center justify-between rounded-lg bg-white/80 px-2.5 py-1.5 text-[10px]">
                    <span className="text-slate-500">
                      Cobertura aplicada{porcentajeBeca > 0 ? ` (${porcentajeBeca}%)` : ""}
                    </span>
                    <span className="font-black text-violet-700">Bs {totalBecaPlan.toFixed(2)}</span>
                  </div>
                  <div className="mt-1 flex items-center justify-between rounded-lg bg-white/80 px-2.5 py-1.5 text-[10px]">
                    <span className="text-slate-500">Saldo a cargo del estudiante</span>
                    <span className="font-black text-orange-700">Bs {saldoEstudiantePlan.toFixed(2)}</span>
                  </div>
                </div>
              )}

              {/* Estado de cuenta: pagos y anticipos ya registrados */}
              <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50/80 p-3">
                <div className="grid grid-cols-3 gap-2 text-center">
                  <div>
                    <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                      {totalBecaPlan > 0 ? "Total nuevo plan con beca" : "Total nuevo plan"}
                    </p>
                    <p className="mt-0.5 text-sm font-black text-slate-800">
                      Bs {(saldoEstudiantePlan + planAplicado.anticipoAplicado).toFixed(2)}
                    </p>
                  </div>
                  <div>
                    <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Pagado / anticipo</p>
                    <p className="mt-0.5 text-sm font-black text-emerald-700">Bs {totalPagado.toFixed(2)}</p>
                  </div>
                  <div>
                    <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Saldo nuevo plan</p>
                    <p className="mt-0.5 text-sm font-black text-orange-700">Bs {saldoEstudiantePlan.toFixed(2)}</p>
                  </div>
                </div>
                <div className="mt-2 flex items-center justify-between rounded-lg bg-white/80 px-2.5 py-1.5 text-[10px]">
                  <span className="text-slate-500">Deuda anterior registrada</span>
                  <span className={`font-black ${deudaRegistrada > 0.005 ? "text-red-700" : "text-emerald-700"}`}>
                    Bs {deudaRegistrada.toFixed(2)}
                  </span>
                </div>
                {deudaRegistrada <= 0.005 ? (
                  <p className="mt-1.5 rounded-lg border border-blue-200 bg-blue-50 px-2 py-1 text-[10px] font-semibold text-blue-700">
                    El estudiante no tiene deuda pendiente en planes anteriores. El saldo mostrado corresponde al
                    nuevo plan que se va a generar.
                  </p>
                ) : (
                  <p className="mt-1.5 rounded-lg border border-amber-200 bg-amber-50 px-2 py-1 text-[10px] font-semibold text-amber-800">
                    El estudiante tiene Bs {deudaRegistrada.toFixed(2)} pendientes en planes anteriores. Este cálculo
                    corresponde al nuevo plan.
                  </p>
                )}
                {totalBecaPlan > 0 && (
                  <p className="mt-1.5 text-center text-[10px] font-semibold text-violet-700">
                    Gran total base Bs {calculos.granTotalPlan.toFixed(2)} − beca Bs {totalBecaPlan.toFixed(2)}
                  </p>
                )}
                <div className="mt-2 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                  <p className="text-[10px] text-slate-500">
                    {pagos.length > 0
                      ? `${pagos.length} pago(s) registrado(s). El anticipo ya está aplicado al plan.`
                      : "No hay anticipos registrados. El PDF mostrará el plan completo."}
                  </p>
                  {pagos.length > 0 && (
                    <button
                      type="button"
                      onClick={() => { setConfirmarEliminarPagos(true); setMensajeEliminacion(""); }}
                      className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-red-50 px-2 py-1 text-[10px] font-bold text-red-700 hover:bg-red-100 transition-colors"
                    >
                      <X className="h-3 w-3" />
                      Eliminar pagos / anticipos
                    </button>
                  )}
                </div>

                {/* Mensaje resultado eliminación */}
                {mensajeEliminacion && (
                  <p className="mt-1.5 rounded-lg bg-emerald-50 px-2 py-1 text-[10px] font-medium text-emerald-700 border border-emerald-200">
                    ✓ {mensajeEliminacion}
                  </p>
                )}
              </div>

              {/* Card aparte en rojo: Deuda Histórica (opcional para incluir en el nuevo plan) */}
              {deudasHistoricasEst.length > 0 && (
                <div className="mt-3 rounded-xl border-2 border-rose-300 bg-rose-50 p-3.5 shadow-sm space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <AlertCircle className="h-4 w-4 text-rose-600 shrink-0" />
                      <div>
                        <h4 className="text-xs font-black uppercase tracking-wider text-rose-800">
                          Deuda Histórica Registrada
                        </h4>
                        <p className="text-[10px] text-rose-700">
                          Podés marcar una deuda pendiente para cobrarla como ítem en este nuevo plan (no aplica beca). Al pagarse en Caja, su saldo pasará a Bs 0.00.
                        </p>
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      {deudasHistoricasEst.some((d) => !d.plan_asignado_id && Number(d.saldo || 0) > 0.01) && (
                        <button
                          type="button"
                          onClick={() => {
                            const elegibles = deudasHistoricasEst
                              .filter((d) => !d.plan_asignado_id && Number(d.saldo || 0) > 0.01)
                              .map((d) => d.id);
                            const todasMarcadas = elegibles.length > 0 && elegibles.every((id) => deudasHistoricasSeleccionadas.has(id));
                            setDeudasHistoricasSeleccionadas(todasMarcadas ? new Set() : new Set(elegibles));
                          }}
                          className="rounded-lg border border-rose-400 bg-white px-2.5 py-1 text-[10px] font-bold text-rose-700 hover:bg-rose-100 transition-colors"
                        >
                          {deudasHistoricasEst.filter((d) => !d.plan_asignado_id && Number(d.saldo || 0) > 0.01).every((d) => deudasHistoricasSeleccionadas.has(d.id))
                            ? "Quitar selección"
                            : "Incluir en este plan"}
                        </button>
                      )}
                      {totalDeudaHistoricaIncluida > 0 && (
                        <span className="rounded-lg bg-emerald-600 px-2.5 py-1 text-xs font-black text-white font-mono">
                          Incluida: +Bs {totalDeudaHistoricaIncluida.toFixed(2)}
                        </span>
                      )}
                      <span className="rounded-lg bg-rose-600 px-2.5 py-1 text-xs font-black text-white font-mono">
                        Total: Bs {totalDeudaHistoricaEst.toFixed(2)}
                      </span>
                    </div>
                  </div>

                  <div className="overflow-x-auto rounded-lg border border-rose-200 bg-white">
                    <table className="w-full text-left text-[11px] whitespace-nowrap">
                      <thead className="border-b border-rose-100 bg-rose-100/60 text-[9px] font-black uppercase text-rose-800">
                        <tr>
                          <th className="px-2.5 py-2 text-center">Cobrar en Plan</th>
                          <th className="px-2.5 py-2">Carrera</th>
                          <th className="px-2.5 py-2">Turno</th>
                          <th className="px-2.5 py-2 text-center">Estado Actual</th>
                          <th className="px-2.5 py-2 text-center">Gestión</th>
                          <th className="px-2.5 py-2 text-center">Régimen</th>
                          <th className="px-2.5 py-2 text-center">Plan Pago</th>
                          <th className="px-2.5 py-2 text-center">Mat.</th>
                          <th className="px-2.5 py-2 text-right">Deuda 2025</th>
                          <th className="px-2.5 py-2 text-right">Saldo 1/2026</th>
                          <th className="px-2.5 py-2 text-right">Saldo 2/2026</th>
                          <th className="px-2.5 py-2 text-right">Total Por Cobrar</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-rose-100">
                        {deudasHistoricasEst.map((dh) => {
                          const marcada = deudasHistoricasSeleccionadas.has(dh.id);
                          const yaEnPlan = Boolean(dh.plan_asignado_id);
                          return (
                          <tr
                            key={dh.id}
                            onClick={() => {
                              if (!yaEnPlan && Number(dh.saldo || 0) > 0.01) toggleDeudaHistorica(dh.id);
                            }}
                            className={`transition-colors ${
                              yaEnPlan
                                ? "bg-slate-50/70"
                                : marcada
                                  ? "bg-emerald-50/70 cursor-pointer"
                                  : "hover:bg-rose-50/40 cursor-pointer"
                            }`}
                          >
                            <td className="px-2.5 py-2 text-center" onClick={(e) => e.stopPropagation()}>
                              {yaEnPlan ? (
                                <span className="inline-block rounded-full bg-indigo-100 px-2 py-0.5 text-[9px] font-black text-indigo-800 border border-indigo-200">
                                  En Plan Nº {dh.plan_asignado_id}
                                </span>
                              ) : (
                                <label className="inline-flex items-center gap-1.5 cursor-pointer font-bold text-[10px] text-rose-800">
                                  <input
                                    type="checkbox"
                                    checked={marcada}
                                    onChange={() => toggleDeudaHistorica(dh.id)}
                                    className="h-3.5 w-3.5 rounded border-rose-400 text-rose-600 focus:ring-rose-500"
                                  />
                                  <span>{marcada ? "Incluida" : "Incluir"}</span>
                                </label>
                              )}
                            </td>
                            <td className="px-2.5 py-2 font-semibold text-slate-800">{dh.carrera}</td>
                            <td className="px-2.5 py-2 text-slate-600">{dh.turno || "—"}</td>
                            <td className="px-2.5 py-2 text-center">
                              <span className="rounded bg-rose-100 px-1.5 py-0.5 text-[9px] font-bold text-rose-800">
                                {dh.estado_academico}
                              </span>
                            </td>
                            <td className="px-2.5 py-2 text-center font-mono text-slate-700">{dh.gestion}</td>
                            <td className="px-2.5 py-2 text-center text-slate-600">{dh.regimen || "—"}</td>
                            <td className="px-2.5 py-2 text-center text-slate-600">{dh.plan_pago || "—"}</td>
                            <td className="px-2.5 py-2 text-center font-mono text-slate-700">
                              {dh.cantidad_materias ?? "—"}
                            </td>
                            <td className="px-2.5 py-2 text-right font-mono text-slate-700">
                              Bs {Number(dh.deuda_pasada_2025 || 0).toFixed(2)}
                            </td>
                            <td className="px-2.5 py-2 text-right font-mono text-slate-700">
                              Bs {Number(dh.saldo_1_2026 || 0).toFixed(2)}
                            </td>
                            <td className="px-2.5 py-2 text-right font-mono text-slate-700">
                              Bs {Number(dh.saldo_2_2026 || 0).toFixed(2)}
                            </td>
                            <td className="px-2.5 py-2 text-right font-mono font-black text-rose-700">
                              Bs {Number(dh.saldo || 0).toFixed(2)}
                            </td>
                          </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* Modal confirmación eliminar pagos */}
              {confirmarEliminarPagos && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm">
                  <div className="w-full max-w-sm rounded-2xl border border-red-200 bg-white p-6 shadow-2xl">
                    <div className="flex items-start gap-3 mb-4">
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-red-100">
                        <AlertCircle className="h-5 w-5 text-red-600" />
                      </div>
                      <div>
                        <h3 className="text-sm font-black text-slate-900">Eliminar pagos / anticipos</h3>
                        <p className="mt-1 text-xs text-slate-600">
                          Se eliminarán <strong>todos los pagos y anticipos</strong> registrados para{" "}
                          <strong>{selectedStudent?.nombre_completo}</strong>. Esta acción también restablecerá el saldo del plan a su valor original.
                        </p>
                        <p className="mt-2 rounded-lg bg-amber-50 px-2 py-1 text-[11px] font-medium text-amber-700 border border-amber-200">
                          ⚠ Esta acción no se puede deshacer.
                        </p>
                      </div>
                    </div>
                    <div className="flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setConfirmarEliminarPagos(false)}
                        disabled={eliminandoPagos}
                        className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                      >
                        Cancelar
                      </button>
                      <button
                        type="button"
                        onClick={() => void eliminarPagosAnticipos()}
                        disabled={eliminandoPagos}
                        className="rounded-xl bg-red-600 px-4 py-2 text-xs font-bold text-white hover:bg-red-700 disabled:opacity-50"
                      >
                        {eliminandoPagos ? "Eliminando..." : "Sí, eliminar"}
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {/* ── LAYOUT HORIZONTAL: 2 columnas lado a lado ── */}
              <div className="mt-4 grid grid-cols-2 gap-3 items-start">

                {/* COLUMNA IZQUIERDA del panel: Cargos Iniciales */}
                <div className="rounded-xl border border-slate-200/90 bg-slate-50/60 p-3">
                  <div className="flex items-center gap-2 mb-2.5 pb-2 border-b border-slate-200">
                    <Sparkles className="h-3.5 w-3.5 text-purple-600" />
                    <h4 className="text-[11px] font-bold uppercase tracking-wider text-slate-600">
                      Cargos Iniciales — Opcionales
                    </h4>
                  </div>
                  <div className="space-y-2">
                  {/* Costo de Admisión */}
                  <div
                    className={`rounded-lg border p-2.5 transition-all ${
                      cobrarAdmision
                        ? "border-purple-300 bg-purple-50/40"
                        : "border-slate-200 bg-white"
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <label className="flex items-center gap-1.5 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={cobrarAdmision}
                          onChange={(e) => setCobrarAdmision(e.target.checked)}
                          className="h-3.5 w-3.5 rounded border-slate-300 text-purple-600 focus:ring-purple-500"
                        />
                        <span className="text-[11px] font-semibold text-slate-800">Costo de Admisión</span>
                      </label>
                      <span className="text-[11px] font-mono text-slate-500">
                        Bs {arancelAdmisionBase}
                      </span>
                    </div>

                    {cobrarAdmision && (
                      <div className="mt-2 pt-2 border-t border-purple-100 flex items-center justify-between gap-2">
                        <div className="flex-1">
                          <label className="block text-[10px] font-bold uppercase text-purple-900 mb-1">
                            Descuento / Beca (Bs):
                          </label>
                          <input
                            type="number"
                            min="0"
                            max={arancelAdmisionBase}
                            value={descuentoAdmision}
                            onChange={(e) => setDescuentoAdmision(Math.min(arancelAdmisionBase, Math.max(0, Number(e.target.value))))}
                            className="w-full rounded border border-purple-200 bg-white px-2 py-0.5 text-xs font-bold text-purple-900 focus:outline-none focus:ring-1 focus:ring-purple-400"
                          />
                        </div>
                        <div className="text-right">
                          <span className="text-[10px] font-medium text-slate-500 block">
                            {becaAdmision > 0 ? "A cobrar con beca:" : "A cobrar:"}
                          </span>
                          <span className="text-sm font-extrabold text-purple-700">
                            Bs {Math.max(0, calculos.montoNetoAdmision - becaAdmision).toFixed(2)}
                          </span>
                          {becaAdmision > 0 && (
                            <span className="block text-[9px] font-bold text-violet-700">
                              Beca −Bs {becaAdmision.toFixed(2)}
                            </span>
                          )}
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Matrícula */}
                  <div
                    className={`rounded-lg border p-2.5 transition-all ${
                      cobrarMatricula
                        ? "border-emerald-300 bg-emerald-50/40"
                        : "border-slate-200 bg-white"
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <label className="flex items-center gap-2 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={cobrarMatricula}
                          onChange={(e) => setCobrarMatricula(e.target.checked)}
                          className="h-3.5 w-3.5 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
                        />
                        <span className="text-[11px] font-semibold text-slate-800">Matrícula Regular</span>
                      </label>
                      <span className="text-[11px] font-mono text-slate-500">
                        Bs {arancelMatriculaBase}
                      </span>
                    </div>

                    {cobrarMatricula && (
                      <div className="mt-2 pt-2 border-t border-emerald-100 flex items-center justify-between gap-2">
                        <div className="flex-1">
                          <label className="block text-[10px] font-bold uppercase text-emerald-900 mb-1">
                            Descuento / Beca (Bs):
                          </label>
                          <input
                            type="number"
                            min="0"
                            max={arancelMatriculaBase}
                            value={descuentoMatricula}
                            onChange={(e) => setDescuentoMatricula(Math.min(arancelMatriculaBase, Math.max(0, Number(e.target.value))))}
                            className="w-full rounded border border-emerald-200 bg-white px-2 py-0.5 text-xs font-bold text-emerald-900 focus:outline-none focus:ring-1 focus:ring-emerald-400"
                          />
                        </div>
                        <div className="text-right">
                          <span className="text-[10px] font-medium text-slate-500 block">
                            {becaMatricula > 0 ? "A cobrar con beca:" : "A cobrar:"}
                          </span>
                          <span className="text-sm font-extrabold text-emerald-700">
                            Bs {Math.max(0, calculos.montoNetoMatricula - becaMatricula).toFixed(2)}
                          </span>
                          {becaMatricula > 0 && (
                            <span className="block text-[9px] font-bold text-violet-700">
                              Beca −Bs {becaMatricula.toFixed(2)}
                            </span>
                          )}
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Práctica empresarial / práctica pre profesional */}
                  {!esEnfermeria && (
                  <div className={`rounded-lg border p-2.5 transition-all ${
                    cobrarPractica ? "border-sky-300 bg-sky-50/40" : "border-slate-200 bg-white"
                  }`}>
                    <div className="flex items-center justify-between">
                      <label className="flex items-center gap-2 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={cobrarPractica}
                          onChange={(e) => setCobrarPractica(e.target.checked)}
                          className="h-3.5 w-3.5 rounded border-slate-300 text-sky-600 focus:ring-sky-500"
                        />
                        <span className="text-[11px] font-semibold text-slate-800">
                          {esRayosX
                            ? anioRayosX === 2
                              ? "Práctica Pre Profesional Final"
                              : "Práctica Pre Profesional Inicial"
                            : "Práctica Empresarial"}
                        </span>
                      </label>
                      <span className="text-[11px] font-mono text-slate-500">Bs {arancelPracticaBase}</span>
                    </div>
                    {esRayosX && (
                      <p className="mt-1 text-[9px] font-semibold text-sky-700">
                        Pago único: {fmtFechaISO(calculos.fechaPracticaRayosX)}
                      </p>
                    )}
                    {cobrarPractica && (
                      <div className="mt-2 pt-2 border-t border-sky-100 flex items-center justify-between gap-2">
                        <div className="flex-1">
                          <label className="block text-[10px] font-bold uppercase text-sky-900 mb-1">
                            Descuento / Beca (Bs):
                          </label>
                          <input
                            type="number"
                            min="0"
                            max={arancelPracticaBase}
                            value={descuentoPractica}
                            onChange={(e) => setDescuentoPractica(Math.min(arancelPracticaBase, Math.max(0, Number(e.target.value))))}
                            className="w-full rounded border border-sky-200 bg-white px-2 py-0.5 text-xs font-bold text-sky-900 focus:outline-none focus:ring-1 focus:ring-sky-400"
                          />
                        </div>
                        <div className="text-right">
                          <span className="text-[10px] font-medium text-slate-500 block">
                            {becaPractica > 0 ? "A cobrar con beca:" : "A cobrar:"}
                          </span>
                          <span className="text-sm font-extrabold text-sky-700">
                            Bs {Math.max(0, calculos.montoNetoPractica - becaPractica).toFixed(2)}
                          </span>
                          {becaPractica > 0 && (
                            <span className="block text-[9px] font-bold text-violet-700">
                              Beca −Bs {becaPractica.toFixed(2)}
                            </span>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                  )}

                  {/* Modalidad de Graduación (opcional) */}
                  {puedeCobrarGraduacion && (
                  <div className={`rounded-lg border p-2.5 transition-all ${
                    cobrarGraduacion ? "border-amber-300 bg-amber-50/40" : "border-slate-200 bg-white"
                  }`}>
                    <div className="flex items-center justify-between">
                      <label className="flex items-center gap-2 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={cobrarGraduacion}
                          onChange={(e) => setCobrarGraduacion(e.target.checked)}
                          className="h-3.5 w-3.5 rounded border-slate-300 text-amber-600 focus:ring-amber-500"
                        />
                        <span className="text-[11px] font-semibold text-slate-800">Modalidad de Graduación</span>
                      </label>
                      <span className="text-[11px] font-mono text-slate-500">Bs {arancelGraduacionBase}</span>
                    </div>
                    {esRayosX && (
                      <p className="mt-1 text-[9px] font-semibold text-amber-700">
                        Pago único: {fmtFechaISO(calculos.fechaGraduacionRayosX)}
                      </p>
                    )}
                    {cobrarGraduacion && (
                      <div className="mt-2 pt-2 border-t border-amber-100 flex items-center justify-between gap-2">
                        <div className="flex-1">
                          <label className="block text-[10px] font-bold uppercase text-amber-900 mb-1">
                            Descuento / Beca (Bs):
                          </label>
                          <input
                            type="number"
                            min="0"
                            max={arancelGraduacionBase}
                            value={descuentoGraduacion}
                            onChange={(e) => setDescuentoGraduacion(Math.min(arancelGraduacionBase, Math.max(0, Number(e.target.value))))}
                            className="w-full rounded border border-amber-200 bg-white px-2 py-0.5 text-xs font-bold text-amber-900 focus:outline-none focus:ring-1 focus:ring-amber-400"
                          />
                        </div>
                        <div className="text-right">
                          <span className="text-[10px] font-medium text-slate-500 block">
                            {becaGraduacion > 0 ? "A cobrar con beca:" : "A cobrar:"}
                          </span>
                          <span className="text-sm font-extrabold text-amber-700">
                            Bs {Math.max(0, calculos.montoNetoGraduacion - becaGraduacion).toFixed(2)}
                          </span>
                          {becaGraduacion > 0 && (
                            <span className="block text-[9px] font-bold text-violet-700">
                              Beca −Bs {becaGraduacion.toFixed(2)}
                            </span>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                  )}

                  {(esEnfermeria || esRayosX) && !puedeCobrarGraduacion && (
                    <p className="rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-2 text-[10px] leading-relaxed text-amber-800">
                      La modalidad de graduación de {esRayosX ? "Rayos X" : "Enfermería"} se cobra en 2º año.
                    </p>
                  )}

                    {/* Subtotal inicial */}
                    <div className="rounded-lg bg-slate-100 px-3 py-1.5">
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] font-bold uppercase text-slate-500">
                          {totalBecaInicial > 0 ? "Subtotal con beca:" : "Subtotal:"}
                        </span>
                        <span className="text-sm font-extrabold text-purple-700">
                          Bs {totalInicialNeto.toFixed(2)}
                        </span>
                      </div>
                      {totalBecaInicial > 0 && (
                        <p className="mt-0.5 text-right text-[9.5px] font-bold text-violet-700">
                          Beca −Bs {totalBecaInicial.toFixed(2)} · base Bs {planAplicado.totalInicial.toFixed(2)}
                        </p>
                      )}
                    </div>
                  </div>
                </div>

                {/* COLUMNA DERECHA del panel: Pensum + Resultado + Totales */}
                <div className="space-y-3">

                  {/* ── Resumen de materias del semestre (calculado desde la malla) ── */}
                  <div className="rounded-xl border border-blue-200 bg-gradient-to-br from-blue-50/90 via-indigo-50/40 to-slate-50 p-3.5 shadow-sm">
                    <div className="flex items-center gap-2 mb-2.5">
                      <BookOpen className="h-4 w-4 text-blue-700" />
                      <h4 className="text-xs font-bold uppercase tracking-wider text-blue-900">
                        Materias del Semestre / Nivel
                      </h4>
                    </div>

                    <div className="grid grid-cols-3 gap-2 text-center">
                      <div className="rounded-lg border border-blue-200 bg-white p-2">
                        <span className="block text-[9px] font-bold uppercase tracking-wider text-slate-400">En el semestre</span>
                        <span className="text-lg font-black text-blue-800">{calculos.totalPensumRegular}</span>
                      </div>
                      <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-2">
                        <span className="block text-[9px] font-bold uppercase tracking-wider text-emerald-600">Inscritas</span>
                        <span className="text-lg font-black text-emerald-700">{calculos.cantMaterias}</span>
                      </div>
                      <div className="rounded-lg border border-slate-200 bg-slate-50 p-2">
                        <span className="block text-[9px] font-bold uppercase tracking-wider text-slate-500">No inscritas</span>
                        <span className="text-lg font-black text-slate-600">{materiasNoInscritas.length}</span>
                      </div>
                    </div>

                    <div className={`mt-2.5 flex items-start gap-1.5 rounded-lg border px-2.5 py-2 text-[10px] leading-relaxed ${
                      calculos.esTarifaFija || calculos.esPensumCompleto
                        ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                        : "border-amber-200 bg-amber-50 text-amber-800"
                    }`}>
                      {calculos.esTarifaFija || calculos.esPensumCompleto ? (
                        <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                      ) : (
                        <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                      )}
                      <p>
                        {calculos.esRayosX
                          ? `Rayos X ${calculos.anioRayosX === 2 ? "2º" : "1º"} Año: ${calculos.nroCuotas} módulos mensuales de Bs ${calculos.pagoMensualRegular.toFixed(2)}, más las prácticas del plan.`
                          : calculos.esTarifaFija
                            ? `Enfermería: ${calculos.nroCuotas} cuotas mensuales fijas de Bs ${calculos.pagoMensualRegular.toFixed(2)}. No se calcula por materias ni créditos.`
                            : calculos.totalPensumRegular === 0
                              ? "El estudiante no tiene materias inscritas en esta carrera."
                              : calculos.esPensumCompleto
                                ? "Cursa todas las materias del semestre: se aplica la tarifa regular (Pago Completo)."
                                : `Cursa ${calculos.cantMaterias} de ${calculos.totalPensumRegular} materias del semestre: se aplica el costo crédito / materia.`}
                      </p>
                    </div>

                    {loadingPensum && (
                      <p className="mt-2 text-center text-[10px] font-medium text-blue-600">Cargando pensum de la carrera...</p>
                    )}
                  </div>

                  {/* Resumen compacto de Cálculo */}
                  <div className={`rounded-xl border p-3 ${
                    calculos.esTarifaFija || calculos.esPensumCompleto
                      ? "border-emerald-300 bg-emerald-50/60"
                      : "border-amber-300 bg-amber-50/60"
                  }`}>
                    {/* Fila: condición + cuota */}
                    <div className="flex items-center justify-between gap-2 mb-2.5">
                      <div className="flex items-center gap-2">
                        {calculos.esTarifaFija || calculos.esPensumCompleto
                          ? <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
                          : <AlertCircle className="h-4 w-4 text-amber-600 shrink-0" />
                        }
                        <span className={`text-[11px] font-bold ${calculos.esTarifaFija || calculos.esPensumCompleto ? "text-emerald-800" : "text-amber-800"}`}>
                          {calculos.esRayosX
                            ? `Rayos X ${calculos.anioRayosX === 2 ? "2º" : "1º"} Año — Módulos + prácticas`
                            : calculos.esTarifaFija
                              ? `Enfermería ${calculos.anioEnfermeria === 2 ? "2º" : calculos.anioEnfermeria === 1 ? "1º" : ""} Año — Tarifa mensual fija`
                              : calculos.esPensumCompleto
                                ? "Pensum Completo — Tarifa estándar"
                                : "Carga Reducida — Cálculo proporcional"}
                        </span>
                      </div>
                      <div className="text-right shrink-0">
                        <span className={`text-lg font-black leading-none ${calculos.esTarifaFija || calculos.esPensumCompleto ? "text-emerald-700" : "text-amber-700"}`}>
                          Bs {calculos.cuotaMensualCalculada.toFixed(2)}
                        </span>
                        <span className="text-[10px] text-slate-500 block">
                          × {calculos.nroCuotas} {calculos.esRayosX ? "módulos" : "cuotas"}
                        </span>
                      </div>
                    </div>

                    {/* Fórmula */}
                    <div className="rounded-lg bg-white/80 border border-slate-200 px-2.5 py-2 mb-2.5">
                      <div className="flex items-start gap-1.5">
                        <Info className="h-3 w-3 text-slate-400 shrink-0 mt-0.5" />
                        <p className="font-mono text-[10px] text-slate-600 leading-relaxed">{calculos.detalleFormula}</p>
                      </div>
                    </div>

                    {/* Totales en fila */}
                    <div className="grid grid-cols-3 gap-1.5 text-center">
                      <div className="rounded-lg bg-white/80 border border-purple-200 py-1.5">
                        <span className="text-[9px] font-bold text-purple-500 uppercase block">Inicial</span>
                        <span className="text-xs font-extrabold text-purple-700">Bs {totalInicialNeto.toFixed(2)}</span>
                        {totalBecaInicial > 0 && (
                          <span className="block text-[8.5px] font-bold text-violet-700">Beca −Bs {totalBecaInicial.toFixed(2)}</span>
                        )}
                      </div>
                      <div className="rounded-lg bg-white/80 border border-slate-200 py-1.5">
                        <span className="text-[9px] font-bold text-slate-400 uppercase block">Colegiatura</span>
                        <span className="text-xs font-extrabold text-slate-700">Bs {totalCuotasNeto.toFixed(2)}</span>
                        {totalBecaCuotas > 0 && (
                          <span className="block text-[8.5px] font-bold text-violet-700">Beca −Bs {totalBecaCuotas.toFixed(2)}</span>
                        )}
                      </div>
                      <div className={`rounded-lg border py-1.5 ${calculos.esTarifaFija || calculos.esPensumCompleto ? "bg-emerald-100/80 border-emerald-300" : "bg-amber-100/80 border-amber-300"}`}>
                        <span className={`text-[9px] font-bold uppercase block ${calculos.esTarifaFija || calculos.esPensumCompleto ? "text-emerald-600" : "text-amber-600"}`}>
                          {totalBecaPlan > 0 ? "Total con beca" : "Gran Total"}
                        </span>
                        <span className="text-xs font-extrabold text-slate-900">Bs {saldoEstudiantePlan.toFixed(2)}</span>
                        {totalDeudaHistoricaIncluida > 0 && (
                          <span className="block text-[8.5px] font-bold text-rose-700">
                            Incl. Deuda Hist. Bs {totalDeudaHistoricaIncluida.toFixed(2)}
                          </span>
                        )}
                        {totalBecaPlan > 0 && (
                          <span className="block text-[8.5px] font-bold text-slate-500 line-through">
                            Bs {planTotalBruto.toFixed(2)}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                </div>
              </div>
            </div>
          </div>
        </div>


        {/* ── CRONOGRAMA: Sección full-width debajo del grid principal ─────── */}
        <div className="rounded-2xl border border-slate-200 bg-white shadow-sm overflow-hidden">
          {/* Header del cronograma */}
          <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-100 bg-slate-50/60">
            <div className="flex items-center gap-2">
              <Calendar className="h-4 w-4 text-emerald-600" />
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-800">
                Cronograma de Pagos — {calculos.nroCuotasCronograma} {esRayosX ? "movimientos" : "Cuotas"} ({labelTipoPlanPago})
                <div className="ml-auto flex flex-wrap items-center gap-2">
                  <select
                    value={descuentoTipo}
                    onChange={(e) => setDescuentoTipo(e.target.value as "PCT" | "BS")}
                    className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs font-bold text-slate-700 outline-none focus:border-teal-500"
                  >
                    <option value="PCT">Descuento (%)</option>
                    <option value="BS">Descuento (Bs)</option>
                  </select>
                  <input
                    type="number"
                    min={0}
                    max={descuentoTipo === "PCT" ? 100 : 10000}
                    value={descuentoPct}
                    onChange={(e) => setDescuentoPct(Math.max(0, Number(e.target.value) || 0))}
                    className="w-20 rounded-lg border border-slate-200 px-2 py-1 text-center font-mono text-xs font-bold text-slate-800 outline-none focus:border-teal-500"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      setCuotasConDescuento(new Set(planAplicado.cuotas.map((c) => c.nro)))
                    }
                    className="rounded-lg border border-teal-200 bg-teal-50 px-2 py-1 text-[11px] font-bold text-teal-700 hover:bg-teal-100"
                  >
                    Todas
                  </button>
                  <button
                    type="button"
                    onClick={() => setCuotasConDescuento(new Set())}
                    className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-[11px] font-semibold text-slate-500 hover:bg-slate-50"
                  >
                    Ninguna
                  </button>
                </div>
              </h4>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <label className="inline-flex items-center gap-1.5 rounded-md border border-emerald-200 bg-emerald-50 px-2 py-1 text-[11px] font-bold text-emerald-800">
                <span>Inicio de cuotas:</span>
                <select
                  value={calculos.mesInicioCronograma}
                  onChange={(e) => setMesInicioManual(Number(e.target.value))}
                  title="Elegí el mes de la primera cuota; las siguientes se calculan automáticamente."
                  className="rounded border border-emerald-200 bg-white px-1.5 py-0.5 text-[11px] font-bold text-emerald-800 outline-none focus:border-emerald-500"
                >
                  {MESES_CRONOGRAMA.map((nombreMes, index) => (
                    <option key={nombreMes} value={index + 1}>
                      {nombreMes}
                    </option>
                  ))}
                </select>
                <span className="font-semibold text-emerald-700">{calculos.anioInicioCronograma}</span>
              </label>
              <span className="text-[11px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-md">
                📅 Vence día 15 de cada mes
              </span>
              {/* Resumen cuota en header */}
              <span className={`text-[11px] font-bold px-2.5 py-0.5 rounded-md border ${
                calculos.esTarifaFija || calculos.esPensumCompleto
                  ? "bg-emerald-50 border-emerald-300 text-emerald-800"
                  : "bg-amber-50 border-amber-300 text-amber-800"
              }`}>
                Cuota base Bs {calculos.cuotaMensualCalculada.toFixed(2)}
              </span>
            </div>
          </div>

          {/* Tabla sin scroll — completa */}
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-600 font-bold uppercase tracking-wider border-b border-slate-200">
              <tr>
                <th className="py-3 pl-5 pr-3 w-10">Nº</th>
                <th className="px-3 py-3">Concepto</th>
                <th className="px-3 py-3">Fecha Vencimiento</th>
                <th className="px-3 py-3">Mes Programado</th>
                <th className="px-3 py-3 text-center w-24">Estado</th>
                <th className="px-3 py-3 text-right w-24">Monto base</th>
                <th className="px-3 py-3 text-right w-24 text-violet-700">Beca (Bs)</th>
                <th className="py-3 pl-3 pr-5 text-right w-28">A pagar (Bs)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-slate-700">
              {cuotasConBeca.map((c) => {
                const cubiertaPorBeca = c.beca >= c.monto - 0.005 && c.monto > 0;
                const estado = cubiertaPorBeca
                  ? "Beca"
                  : c.beca > 0
                    ? "Parcial"
                    : c.monto <= 0
                      ? "Anticipo"
                      : "Pendiente";
                return (
                  <tr key={c.nro} className="hover:bg-emerald-50/30 transition-colors">
                    <td className="py-2.5 pl-5 pr-3 font-black text-slate-900">{c.nro}</td>
                    <td className="px-3 py-2.5 font-medium">
                      <label className="inline-flex items-center gap-2 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={cuotasConDescuento.has(c.nro)}
                          onChange={() => {
                            setCuotasConDescuento((prev) => {
                              const next = new Set(prev);
                              if (next.has(c.nro)) next.delete(c.nro);
                              else next.add(c.nro);
                              return next;
                            });
                          }}
                          className="rounded border-slate-300 text-teal-600"
                        />
                        <span>{c.concepto}</span>
                      </label>
                    </td>
                    <td className="px-3 py-2.5">
                      <span className="inline-flex items-center gap-1 bg-emerald-50 border border-emerald-200/60 px-2 py-0.5 rounded font-mono font-bold text-emerald-800">
                        📅 {c.fechaVencimiento}
                      </span>
                    </td>
                    <td className="px-3 py-2.5 text-slate-600">{c.mesReferencia}</td>
                    <td className="px-3 py-2.5 text-center">
                      <span className={`inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                        estado === "Beca"
                          ? "bg-violet-50 border-violet-200 text-violet-700"
                          : estado === "Parcial"
                            ? "bg-orange-50 border-orange-200 text-orange-700"
                            : estado === "Anticipo"
                              ? "bg-emerald-50 border-emerald-200 text-emerald-700"
                              : "bg-amber-50 border-amber-200 text-amber-700"
                      }`}>
                        {estado}
                      </span>
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono font-bold text-slate-700">
                      Bs {c.montoBaseOriginal.toFixed(2)}
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono font-bold text-violet-700">
                      {c.beca > 0 ? `− Bs ${c.beca.toFixed(2)}` : "—"}
                    </td>
                    <td className={`py-2.5 pl-3 pr-5 text-right font-mono font-black ${
                      c.aPagar <= 0 ? "text-violet-700" : "text-emerald-700"
                    }`}>
                      Bs {c.aPagar.toFixed(2)}
                      {c.descuentoCuota > 0 && (
                        <span className="block text-[10px] font-semibold text-teal-600">
                          (−Bs {c.descuentoCuota.toFixed(2)})
                        </span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
            <tfoot className="border-t-2 border-slate-200 bg-slate-50/80">
              <tr>
                <td colSpan={5} className="py-3 pl-5 pr-3 text-xs font-bold text-slate-600 uppercase tracking-wider">
                  {esRayosX ? "Total módulos y prácticas" : "Total Colegiatura"} ({calculos.nroCuotasCronograma} {esRayosX ? "movimientos" : "cuotas"})
                </td>
                <td className="px-3 py-3 text-right font-mono font-black text-slate-700 text-sm">
                  Bs {(planAplicado.totalCuotas + planAplicado.totalDescuentoCuotas).toFixed(2)}
                </td>
                <td className="px-3 py-3 text-right font-mono font-black text-violet-700 text-sm">
                  {totalBecaCuotas > 0 ? `− Bs ${totalBecaCuotas.toFixed(2)}` : "—"}
                </td>
                <td className="py-3 pl-3 pr-5 text-right font-mono font-black text-emerald-800 text-sm">
                  Bs {totalCuotasNeto.toFixed(2)}
                </td>
              </tr>
            </tfoot>
          </table>

          {/* Botones de exportación debajo del cronograma */}
          <div className="flex items-center justify-between px-5 py-4 border-t border-slate-100 bg-slate-50/40">
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
              <span className="font-semibold">{totalBecaPlan > 0 ? "Gran Total con beca:" : "Gran Total del Plan:"}</span>
              <span className="font-black text-slate-900">Bs {saldoEstudiantePlan.toFixed(2)}</span>
              <span className="text-slate-400">
                (Inicial Bs {totalInicialNeto.toFixed(2)} + Colegiatura Bs {totalCuotasNeto.toFixed(2)}
                {totalDeudaHistoricaIncluida > 0 ? ` + Deuda Histórica Bs ${totalDeudaHistoricaIncluida.toFixed(2)}` : ""})
              </span>
              {planAplicado.totalDescuentoCuotas > 0 && (
                <span className="font-bold text-teal-700">
                  Descuento aplicado −Bs {planAplicado.totalDescuentoCuotas.toFixed(2)}
                </span>
              )}
              {totalBecaPlan > 0 && (
                <span className="font-bold text-violet-700">
                  Beca aplicada −Bs {totalBecaPlan.toFixed(2)} sobre Bs {planTotalBruto.toFixed(2)}
                </span>
              )}
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={exportarKardexExcel}
                className="flex items-center gap-1.5 rounded-xl border-2 border-emerald-600 bg-white hover:bg-emerald-50 text-emerald-800 py-2.5 px-4 font-bold text-xs transition-all shadow-sm active:scale-[0.99]"
              >
                <FileSpreadsheet className="h-4 w-4 text-emerald-600" />
                <span>Exportar Excel</span>
              </button>
              {(() => {
                const planYaCreadoActual = currentCarrera
                  ? planesExistentesEstudiante.find(
                      (p) =>
                        (currentCarrera.matriculacion_id &&
                          p.matriculacion_id === currentCarrera.matriculacion_id) ||
                        (!p.matriculacion_id &&
                          normalizeText(p.carrera_nombre || "") ===
                            normalizeText(currentCarrera.carrera_nombre || "")),
                    )
                  : null;
                return (
                  <button
                    type="button"
                    disabled={generandoPdf || Boolean(planYaCreadoActual)}
                    onClick={() => void registrarPlanPago()}
                    title={
                      planYaCreadoActual
                        ? `Esta carrera ya tiene el Plan N° ${planYaCreadoActual.id} generado para esta matrícula`
                        : "Registrar plan de pagos"
                    }
                    className={`flex items-center gap-1.5 rounded-xl py-2.5 px-4 font-bold text-xs shadow-md transition-all disabled:opacity-70 ${
                      planYaCreadoActual
                        ? "bg-emerald-600 text-white cursor-not-allowed"
                        : "bg-red-600 hover:bg-red-700 text-white hover:shadow-lg active:scale-[0.99]"
                    }`}
                  >
                    <FileText className="h-4 w-4" />
                    <span>
                      {generandoPdf
                        ? "Registrando plan..."
                        : planYaCreadoActual
                          ? `Plan Nº ${planYaCreadoActual.id} ya generado`
                          : "Registrar plan de pagos"}
                    </span>
                    {!planYaCreadoActual && <Download className="h-3.5 w-3.5 opacity-80" />}
                  </button>
                );
              })()}
            </div>
          </div>
        </div>
        </div>
      )}

      {/* Modal: plan de pagos registrado */}
      {modalBecaPlan && becaEstudiante && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4" role="dialog" aria-modal="true">
          <div className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white shadow-2xl">
            <div className="flex items-start justify-between gap-3 bg-violet-700 px-5 py-4 text-white">
              <div className="flex items-start gap-3">
                <div className="rounded-full bg-white/15 p-2">
                  <Gift size={22} />
                </div>
                <div>
                  <h2 className="text-base font-black">Cobertura de beca en el plan</h2>
                  <p className="mt-0.5 text-[11px] text-violet-100">
                    {becaEstudiante.tipo_beca_nombre
                      || (becaEstudiante.condicion === "BECADO_INSTITUCIONAL"
                        ? "Beca por la Institución (TECBA)"
                        : "Beca Social / Gobierno")}
                    {porcentajeBeca > 0 ? ` · ${porcentajeBeca}% cargado en la beca del estudiante` : ""}
                  </p>
                </div>
              </div>
              <button type="button" onClick={() => setModalBecaPlan(false)} aria-label="Cerrar" className="rounded-lg p-1 text-violet-100 hover:bg-white/15 hover:text-white">
                <X size={18} />
              </button>
            </div>

            <div className="space-y-4 p-5">
              <div className="flex flex-wrap gap-2">
                {porcentajeBeca > 0 && (
                  <button type="button" onClick={aplicarPorcentajePlan} className="rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1.5 text-[10px] font-bold text-emerald-700 hover:bg-emerald-100">
                    Aplicar {porcentajeBeca}% del plan
                  </button>
                )}
                <button type="button" onClick={cubrirTodoPlan} className="rounded-lg border border-violet-200 bg-violet-50 px-2.5 py-1.5 text-[10px] font-bold text-violet-700 hover:bg-violet-100">
                  Cubrir todo el plan
                </button>
                <button type="button" onClick={cubrirCuotasPlan} className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[10px] font-bold text-slate-600 hover:bg-slate-50">
                  Cubrir solo cuotas
                </button>
                <button type="button" onClick={limpiarCoberturaPlan} className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[10px] font-bold text-slate-500 hover:bg-slate-50">
                  Limpiar cobertura
                </button>
              </div>

              <div className="overflow-hidden rounded-xl border border-slate-200">
                <div className="grid grid-cols-[1fr_90px_120px] gap-2 border-b border-slate-100 bg-slate-50 px-3 py-2 text-[9px] font-black uppercase tracking-wider text-slate-500">
                  <span>Concepto</span>
                  <span className="text-right">Monto</span>
                  <span className="text-right">Beca (Bs)</span>
                </div>
                <div className="max-h-64 divide-y divide-slate-100 overflow-y-auto">
                  {itemsPlan.map((item) => {
                    const key = claveItemPlan(item.tipo, item.nro_cuota);
                    const esHist = item.tipo === "DEUDA_HISTORICA";
                    return (
                      <div key={`${key}-${item.deuda_historica_id ?? ""}`} className="grid grid-cols-[1fr_90px_120px] items-center gap-2 px-3 py-2">
                        <div className="min-w-0">
                          <p className="truncate text-[11px] font-bold text-slate-700">{item.descripcion}</p>
                          <p className="text-[9.5px] text-slate-400">
                            {item.tipo}{item.nro_cuota ? ` · Cuota ${item.nro_cuota}` : ""}
                          </p>
                        </div>
                        <p className="text-right text-[11px] font-bold text-slate-700">Bs {fmt(item.monto)}</p>
                        {esHist ? (
                          <span className="justify-self-end rounded-lg border border-rose-200 bg-rose-50 px-2 py-1 text-[10px] font-bold text-rose-700">
                            No aplica beca
                          </span>
                        ) : (
                        <input
                          type="number"
                          min={0}
                          max={item.monto}
                          step="0.01"
                          value={coberturaBeca[key] ?? (Number(item.monto_beca || 0) > 0 ? Number(item.monto_beca).toFixed(2) : "")}
                          onChange={(event) => setCoberturaPlan(key, event.target.value)}
                          className="w-24 justify-self-end rounded-lg border border-slate-200 px-2 py-1.5 text-right text-xs font-bold text-violet-800 focus:border-violet-400 focus:outline-none"
                        />
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2 text-center">
                <div className="rounded-xl border border-violet-200 bg-violet-50 p-2.5">
                  <p className="text-[9px] font-bold uppercase tracking-wider text-violet-600">Cubierto por beca</p>
                  <p className="mt-1 text-base font-black text-violet-700">Bs {fmt(totalBecaPlan)}</p>
                </div>
                <div className="rounded-xl border border-orange-200 bg-orange-50 p-2.5">
                  <p className="text-[9px] font-bold uppercase tracking-wider text-orange-600">Saldo a cargo del estudiante</p>
                  <p className="mt-1 text-base font-black text-orange-700">Bs {fmt(saldoEstudiantePlan)}</p>
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-[10px] font-bold uppercase tracking-wider text-slate-500">Carta o adenda (imagen o PDF)</label>
                  <input
                    type="file"
                    accept="image/*,application/pdf"
                    onChange={(event) => setBecaPlanArchivo(event.target.files?.[0] ?? null)}
                    className="block w-full text-[10px] text-slate-600 file:mr-2 file:rounded-lg file:border-0 file:bg-violet-50 file:px-2 file:py-1.5 file:text-[10px] file:font-bold file:text-violet-700"
                  />
                  {becaPlanDocumentoUrl && (
                    <a href={resolveUploadUrl(becaPlanDocumentoUrl) ?? "#"} target="_blank" rel="noreferrer" className="mt-1 inline-flex items-center gap-1 text-[10px] font-bold text-violet-700 underline">
                      <FileText size={11} /> Ver documento actual
                    </a>
                  )}
                </div>
                <div>
                  <label className="mb-1 block text-[10px] font-bold uppercase tracking-wider text-slate-500">Observación</label>
                  <input
                    value={becaPlanObservacion}
                    onChange={(event) => setBecaPlanObservacion(event.target.value)}
                    placeholder="Ej: cubre 3 cuotas según carta..."
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
                  />
                </div>
              </div>

              <p className="rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-2 text-[10px] leading-relaxed text-amber-800">
                La cobertura se guardará junto con el plan. El PDF oficial y el kardex se generarán con estos montos.
              </p>
              {becaPlanError && <p className="rounded-lg bg-red-50 px-3 py-2 text-[11px] font-semibold text-red-700">{becaPlanError}</p>}
            </div>

            <div className="flex items-center justify-end gap-2 border-t border-slate-100 bg-slate-50 px-5 py-3">
              <button type="button" onClick={() => setModalBecaPlan(false)} className="rounded-xl px-3 py-2 text-xs font-bold text-slate-500 hover:bg-slate-100">
                Cancelar
              </button>
              <button
                type="button"
                onClick={() => {
                  for (const item of itemsPlan) {
                    const key = claveItemPlan(item.tipo, item.nro_cuota);
                    const raw = Number(coberturaBeca[key] || 0);
                    if (Number.isFinite(raw) && raw > Number(item.monto) + 0.005) {
                      setBecaPlanError(`La beca de "${item.descripcion}" no puede superar Bs ${fmt(item.monto)}.`);
                      return;
                    }
                  }
                  setBecaPlanError("");
                  setModalBecaPlan(false);
                }}
                className="inline-flex items-center gap-2 rounded-xl bg-violet-700 px-4 py-2 text-xs font-bold text-white hover:bg-violet-800"
              >
                <Gift size={13} />
                Aplicar al plan
              </button>
            </div>
          </div>
        </div>
      )}

      {planRegistrado && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl">
            <div className="text-center">
              <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-full bg-emerald-100">
                <CheckCircle2 size={28} className="text-emerald-600" />
              </div>
              <h3 className="text-base font-black text-slate-900">Plan de pagos registrado</h3>
              <p className="mt-1 text-sm text-slate-600">{selectedStudent?.nombre_completo}</p>
              {currentCarrera && (
                <p className="mt-1 text-xs font-bold text-emerald-700">
                  Carrera: {currentCarrera.carrera_nombre}
                </p>
              )}
              {selectedStudent && selectedStudent.carreras.length > 1 && (
                <div className="mt-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
                  {(() => {
                    const pendientes = selectedStudent.carreras.filter(
                      (c) => c.carrera_id !== currentCarrera?.carrera_id && !planesGenerados[c.carrera_id],
                    );
                    if (pendientes.length === 0) {
                      return "Todas las carreras de este estudiante ya tienen plan generado.";
                    }
                    return `Falta generar el plan de: ${pendientes.map((p) => p.carrera_nombre).join(", ")}`;
                  })()}
                </div>
              )}

              <div className="mt-4 rounded-xl border border-emerald-100 bg-emerald-50 p-4 text-left text-xs">
                <div className="flex justify-between py-0.5">
                  <span className="text-slate-500">Plan Nº</span>
                  <span className="font-mono font-bold text-slate-800">{planRegistrado.id}</span>
                </div>
                <div className="flex justify-between py-0.5">
                  <span className="text-slate-500">Tipo de Plan</span>
                  <span className="font-bold text-emerald-700">
                    {LABEL_TIPO_PLAN_PAGO[normalizarTipoPlan(planRegistrado.tipo_plan_pago) ?? tipoPlanPago]}
                  </span>
                </div>
                <div className="flex justify-between py-0.5">
                  <span className="text-slate-500">Total del plan (base)</span>
                  <span className="font-bold text-slate-800">Bs {planRegistrado.total_plan.toFixed(2)}</span>
                </div>
                {Number(planRegistrado.total_beca || 0) > 0 && (
                  <div className="flex justify-between py-0.5">
                    <span className="text-slate-500">Cobertura de beca</span>
                    <span className="font-bold text-violet-700">− Bs {Number(planRegistrado.total_beca || 0).toFixed(2)}</span>
                  </div>
                )}
                <div className="flex justify-between py-0.5">
                  <span className="text-slate-500">Anticipo aplicado</span>
                  <span className="font-bold text-emerald-700">Bs {planRegistrado.anticipo_aplicado.toFixed(2)}</span>
                </div>
                <div className="flex justify-between border-t border-emerald-200 pt-1">
                  <span className="font-semibold text-slate-600">Saldo pendiente</span>
                  <span className="font-black text-orange-700">Bs {planRegistrado.saldo.toFixed(2)}</span>
                </div>
              </div>

              {planRegistrado.observacion && (
                <p className="mt-3 rounded-lg bg-slate-50 px-3 py-2 text-left text-[11px] leading-relaxed text-slate-600">
                  {planRegistrado.observacion}
                </p>
              )}
              {planModalError && (
                <p className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-[11px] font-semibold text-red-700">
                  {planModalError}
                </p>
              )}

              <button
                type="button"
                onClick={() => void descargarPlanRegistrado()}
                disabled={descargandoPlan}
                className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl bg-red-600 px-4 py-2.5 text-sm font-bold text-white hover:bg-red-700 disabled:opacity-50"
              >
                <FileText size={15} />
                {descargandoPlan ? "Generando PDF..." : "Descargar PDF Oficial (TECBA)"}
                <Download size={14} className="opacity-80" />
              </button>
              <button
                type="button"
                onClick={cerrarPlanModal}
                className="mt-2 w-full rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-600 hover:bg-slate-50"
              >
                Cerrar
              </button>
              <button
                type="button"
                onClick={() => navigate(`/cajera/pagos-plan/${planRegistrado.id}`)}
                className="mt-2 w-full rounded-xl bg-sky-700 px-4 py-2.5 text-sm font-bold text-white hover:bg-sky-800"
              >
                Ver plan y aplicar beca
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
