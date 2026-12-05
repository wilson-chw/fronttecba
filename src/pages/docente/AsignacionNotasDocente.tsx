import { useEffect, useMemo, useState } from "react";
import { AlertTriangle, ArrowLeft, BookOpen, GraduationCap, Users, X } from "lucide-react";
import {
  fetchEstudiantesOfertaDocente,
  fetchMisAsignaturas,
} from "../../api/client";
import type { AsignaturaDocente, DetalleOfertaDocente } from "../../types/api";
import { PageHeader } from "../../components/PageHeader";

interface ParcialNotas {
  tekno: string;
  mitek: string;
  etek: string;
  desing: string;
  training: string;
}

interface FilaNotaEstudiante {
  estudiante_id: number;
  nombre_completo: string;
  cedula_identidad: string;
  p1: ParcialNotas;
  p2: ParcialNotas;
  p3: ParcialNotas;
  ef: ParcialNotas;
  instancia: string;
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

function FragmentHead() {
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
  const [asignaturas, setAsignaturas] = useState<AsignaturaDocente[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedCarrera, setSelectedCarrera] = useState<string | null>(null);
  const [selectedOferta, setSelectedOferta] = useState<AsignaturaDocente | null>(null);
  const [detalleOferta, setDetalleOferta] = useState<DetalleOfertaDocente | null>(null);
  const [loadingAlumnos, setLoadingAlumnos] = useState(false);
  const [filas, setFilas] = useState<FilaNotaEstudiante[]>([]);
  const [visibles, setVisibles] = useState({ p1: true, p2: false, p3: false, ef: false });
  const [advertencia, setAdvertencia] = useState<string | null>(null);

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
      const det = await fetchEstudiantesOfertaDocente(oferta.oferta_id);
      setDetalleOferta(det);
      const ests = det?.estudiantes || [];
      setFilas(
        ests.map((e) => ({
          estudiante_id: e.estudiante_id,
          nombre_completo: e.nombre_completo,
          cedula_identidad: e.cedula_identidad || "S/CI",
          p1: emptyParcial(),
          p2: emptyParcial(),
          p3: emptyParcial(),
          ef: emptyParcial(),
          instancia: "",
        })),
      );
    } finally {
      setLoadingAlumnos(false);
    }
  };

  const MAX_POR_CAMPO: Record<keyof ParcialNotas, { max: number; label: string }> = {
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

  const esAnual = selectedOferta
    ? (selectedOferta.periodo_nombre || "").toUpperCase().includes("ANUAL")
    : false;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Portal Docente"
        title="Asignación de Notas (Prototipo)"
        description="Selecciona tu carrera y asignatura para visualizar la planilla de calificaciones y probar los cálculos."
      />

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
              Modo Prototipo (solo cálculo en pantalla, sin guardar)
            </span>
          </div>

          <div className="rounded-2xl bg-gradient-to-r from-[#1e3a5f] to-[#2b4c7e] p-5 text-white shadow-md">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="flex items-center gap-2 mb-1">
                  <span className="rounded-full bg-[#dc661f] px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-white">
                    {esAnual ? "Régimen Anual" : "Régimen Semestral"}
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

          <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-slate-200 bg-white p-3.5 shadow-sm">
            <span className="text-xs font-extrabold uppercase tracking-wider text-slate-500 mr-1">
              Evaluaciones:
            </span>
            {(
              [
                ["p1", "1er Parcial"],
                ["p2", "2do Parcial"],
                ["p3", "3er Parcial"],
                ...(esAnual ? [["ef", "Evaluación Final"] as const] : []),
              ] as const
            ).map(([key, label]) => {
              const active = visibles[key];
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => setVisibles((prev) => ({ ...prev, [key]: !prev[key] }))}
                  className={`rounded-xl px-3.5 py-1.5 text-xs font-bold transition-all ${
                    active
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
                  {visibles.p3 && (
                    <th className="px-2 py-2 text-center bg-violet-50" colSpan={6}>
                      EVALUACIÓN TERCER PARCIAL
                    </th>
                  )}
                  {esAnual && visibles.ef && (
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
                  {visibles.p1 && <FragmentHead />}
                  {visibles.p2 && <FragmentHead />}
                  {visibles.p3 && <FragmentHead />}
                  {esAnual && visibles.ef && <FragmentHead />}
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
                    const t1 = sumParcial(f.p1);
                    const t2 = sumParcial(f.p2);
                    const t3 = sumParcial(f.p3);
                    const t4 = sumParcial(f.ef);
                    const divisor = esAnual ? 4 : 3;
                    const suma = esAnual ? t1 + t2 + t3 + t4 : t1 + t2 + t3;
                    const prom = Math.round((suma / divisor) * 100) / 100;
                    const inst = num(f.instancia);
                    const notaFinal = inst > 0 ? Math.max(prom, Math.min(inst, 51)) : prom;
                    const aprobado = notaFinal >= 51;

                    const renderInputs = (pKey: "p1" | "p2" | "p3" | "ef", total: number) => (
                      <>
                        {(
                          [
                            ["tekno", 30],
                            ["mitek", 10],
                            ["etek", 20],
                            ["desing", 20],
                            ["training", 20],
                          ] as const
                        ).map(([campo, maxVal]) => (
                          <td key={campo} className="px-1 py-1.5">
                            <input
                              type="number"
                              min={0}
                              max={maxVal}
                              placeholder="0"
                              value={f[pKey][campo]}
                              onChange={(e) => updateParcial(idx, pKey, campo, e.target.value)}
                              className="w-12 rounded-lg border border-slate-200 bg-slate-50/60 px-1 py-1.5 text-center font-mono text-[11px] font-semibold text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-[#dc661f] focus:bg-white focus:ring-2 focus:ring-[#dc661f]/20"
                            />
                          </td>
                        ))}
                        <td className="px-1.5 py-1.5 text-center font-mono font-bold text-slate-800">
                          {Math.min(total, 100)}
                        </td>
                      </>
                    );

                    return (
                      <tr key={f.estudiante_id} className="hover:bg-slate-50/70">
                        <td className="px-2 py-2 text-center font-bold text-slate-500">{idx + 1}</td>
                        <td className="px-3 py-2 min-w-[190px]">
                          <p className="font-bold text-slate-800">{f.nombre_completo}</p>
                          <p className="text-[10px] text-slate-400">CI: {f.cedula_identidad}</p>
                        </td>
                        {visibles.p1 && renderInputs("p1", t1)}
                        {visibles.p2 && renderInputs("p2", t2)}
                        {visibles.p3 && renderInputs("p3", t3)}
                        {esAnual && visibles.ef && renderInputs("ef", t4)}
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
                            className={`inline-flex rounded-full px-2 py-0.5 text-[10px] font-bold ${
                              aprobado
                                ? "bg-emerald-50 text-emerald-700"
                                : "bg-red-50 text-red-700"
                            }`}
                          >
                            {aprobado ? "APROBADO" : "REPROBADO"}
                          </span>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
