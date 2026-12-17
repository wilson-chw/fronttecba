import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { Banknote, CheckCircle2, Download, FileSpreadsheet, Loader2, Search, Trash2, Upload, X } from "lucide-react";
import {
  deleteDeudasHistoricas,
  fetchDeudasHistoricas,
  importarDeudasHistoricasStream,
  pagarDeudaHistorica,
  type DeudaHistoricaRow,
  type ProgresoImportacionDeuda,
} from "../../api/client";
import { PageHeader } from "../../components/PageHeader";

type FiltroDeuda = "TODOS" | "CON_DEUDA" | "SIN_DEUDA";

function fmtMoney(v: number | null | undefined): string {
  const num = Number(v || 0);
  return num.toLocaleString("es-BO", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

export function RecuperacionDeudaPage() {
  const [rows, setRows] = useState<DeudaHistoricaRow[]>([]);
  const [search, setSearch] = useState("");
  const [filtroDeuda, setFiltroDeuda] = useState<FiltroDeuda>("TODOS");
  const [msg, setMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [cargando, setCargando] = useState(false);
  const [importando, setImportando] = useState(false);
  const [borrando, setBorrando] = useState(false);
  const [progreso, setProgreso] = useState<ProgresoImportacionDeuda | null>(null);
  const [pagina, setPagina] = useState(1);
  const [pagoModalRow, setPagoModalRow] = useState<DeudaHistoricaRow | null>(null);
  const [pagoMonto, setPagoMonto] = useState("");
  const [pagoSaving, setPagoSaving] = useState(false);
  const [pagoModalError, setPagoModalError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const abrirModalPagoDirecto = (r: DeudaHistoricaRow) => {
    const saldo = Number(r.saldo ?? r.monto_total ?? 0);
    setPagoModalRow(r);
    setPagoMonto(saldo > 0 ? saldo.toFixed(2) : "");
    setPagoModalError(null);
  };

  const handleConfirmarPagoDirecto = async () => {
    if (!pagoModalRow?.id) return;
    const montoNum = Number(pagoMonto);
    const saldoActual = Number(pagoModalRow.saldo ?? pagoModalRow.monto_total ?? 0);
    if (!Number.isFinite(montoNum) || montoNum <= 0) {
      setPagoModalError("Ingresá un monto válido mayor a 0.");
      return;
    }
    if (montoNum > saldoActual + 0.01) {
      setPagoModalError(`El monto no puede superar el saldo pendiente (Bs ${fmtMoney(saldoActual)}).`);
      return;
    }
    setPagoSaving(true);
    setPagoModalError(null);
    try {
      const res = await pagarDeudaHistorica(pagoModalRow.id, montoNum);
      setRows((prev) =>
        prev.map((row) =>
          row.id === pagoModalRow.id
            ? {
                ...row,
                monto_pagado: res.monto_pagado,
                saldo: res.saldo,
                estado_deuda: res.estado_deuda,
              }
            : row
        )
      );
      setMsg(
        `Cobro directo registrado para ${pagoModalRow.nombre_completo}: Bs ${fmtMoney(montoNum)}. Saldo actual: Bs ${fmtMoney(res.saldo)}.`
      );
      setPagoModalRow(null);
    } catch (err: any) {
      setPagoModalError(err?.response?.data?.detail || "No se pudo registrar el cobro directo.");
    } finally {
      setPagoSaving(false);
    }
  };

  const cargarDesdeBD = async () => {
    setCargando(true);
    try {
      const data = await fetchDeudasHistoricas();
      setRows(data.items || []);
    } catch {
      // ignore initial load failure if table is empty
    } finally {
      setCargando(false);
    }
  };

  useEffect(() => {
    void cargarDesdeBD();
  }, []);

  const handleExportarExcel = async () => {
    const { default: ExcelJS } = await import("exceljs");
    const wb = new ExcelJS.Workbook();
    const ws = wb.addWorksheet("Recuperacion_Deuda");

    ws.columns = [
      { header: "Nº", key: "nro", width: 8 },
      { header: "CODIGO ESTUDIANTE", key: "codigo_estudiante", width: 20 },
      { header: "NOMBRE COMPLETO", key: "nombre_completo", width: 34 },
      { header: "CEDULA DE IDENTIDAD", key: "ci", width: 20 },
      { header: "GENERO", key: "genero", width: 12 },
      { header: "TELEFONO", key: "telefono", width: 15 },
      { header: "CORREO", key: "correo", width: 30 },
      { header: "CARRERA", key: "carrera", width: 34 },
      { header: "TURNO", key: "turno", width: 14 },
      { header: "ESTADO ACTUAL", key: "estado_academico", width: 18 },
      { header: "GESTION", key: "gestion", width: 12 },
      { header: "REGIMEN", key: "regimen", width: 14 },
      { header: "PLAN DE PAGO", key: "plan_pago", width: 16 },
      { header: "CANTIDAD DE MATERIAS", key: "cantidad_materias", width: 20 },
      { header: "DEUDA PASADA 2025", key: "deuda_pasada_2025", width: 20 },
      { header: "SALDO POR COBRAR 1/2026", key: "saldo_1_2026", width: 22 },
      { header: "SALDO POR COBRAR 2/2026", key: "saldo_2_2026", width: 22 },
      { header: "TOTAL POR COBRAR GESTION 2026", key: "monto_total", width: 26 },
    ];

    ws.getRow(1).font = { bold: true };

    if (rows.length > 0) {
      rows.forEach((r, idx) =>
        ws.addRow({
          nro: r.nro || idx + 1,
          codigo_estudiante: r.codigo_estudiante || "",
          nombre_completo: r.nombre_completo,
          ci: r.ci,
          genero: r.genero || "",
          telefono: r.telefono || "",
          correo: r.correo || "",
          carrera: r.carrera,
          turno: r.turno || "",
          estado_academico: r.estado_academico || "INSCRITO",
          gestion: r.gestion,
          regimen: r.regimen || "",
          plan_pago: r.plan_pago || "",
          cantidad_materias: r.cantidad_materias ?? "",
          deuda_pasada_2025: Number(r.deuda_pasada_2025 || 0),
          saldo_1_2026: Number(r.saldo_1_2026 || 0),
          saldo_2_2026: Number(r.saldo_2_2026 || 0),
          monto_total: Number(r.monto_total || 0),
        })
      );
    } else {
      ws.addRow({
        nro: 1,
        codigo_estudiante: "SIS-24001",
        nombre_completo: "EJEMPLO ESTUDIANTE",
        ci: "1234567",
        genero: "M",
        telefono: "70000000",
        correo: "ejemplo@tecba.edu.bo",
        carrera: "SISTEMAS INFORMATICOS",
        turno: "Mañana",
        estado_academico: "INSCRITO",
        gestion: "2025",
        regimen: "ANUAL",
        plan_pago: "MENSUAL",
        cantidad_materias: 12,
        deuda_pasada_2025: 0,
        saldo_1_2026: 1350,
        saldo_2_2026: 2250,
        monto_total: 3600,
      });
    }

    const buffer = await wb.xlsx.writeBuffer();
    const blob = new Blob([buffer], {
      type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "plantilla_recuperacion_deuda.xlsx";
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportarExcel = async (file: File) => {
    setMsg(null);
    setError(null);
    setImportando(true);
    setProgreso({ tipo: "inicio", procesados: 0, total: 0, porcentaje: 0, mensaje: `Leyendo archivo "${file.name}"...` });
    try {
      const res = await importarDeudasHistoricasStream(file, (ev) => {
        setProgreso(ev);
      });
      setPagina(1);
      await cargarDesdeBD();
      setMsg(
        `Importación completada desde "${file.name}": ${res.insertados} registro(s) guardados ` +
          `(${res.con_deuda} con deuda, ${res.sin_deuda} sin deuda | ${res.emparejados} emparejados, ${res.sin_vincular} sin vincular) — Total por cobrar: Bs ${fmtMoney(res.total_monto)}.`
      );
    } catch (err: any) {
      setError(
        err?.message || "No se pudo importar el archivo Excel. Verifica que sea .xlsx válido."
      );
    } finally {
      setImportando(false);
    }
  };

  const handleBorrarDeudas = async () => {
    if (rows.length === 0) return;
    if (!window.confirm(`¿Estás seguro de borrar los ${rows.length} registro(s) de deudas históricas?`)) {
      return;
    }
    setMsg(null);
    setError(null);
    setBorrando(true);
    try {
      const res = await deleteDeudasHistoricas();
      setRows([]);
      setProgreso(null);
      setPagina(1);
      setMsg(`Se eliminaron ${res.eliminados} registro(s) de deudas históricas.`);
    } catch (err: any) {
      setError(err?.response?.data?.detail || "No se pudieron borrar las deudas históricas.");
    } finally {
      setBorrando(false);
    }
  };

  const conteos = useMemo(() => {
    let conDeuda = 0;
    let sinDeuda = 0;
    let totalMonto = 0;
    for (const r of rows) {
      const saldo = Number(r.saldo ?? r.monto_total ?? 0);
      if (saldo > 0) {
        conDeuda += 1;
        totalMonto += saldo;
      } else {
        sinDeuda += 1;
      }
    }
    return { total: rows.length, conDeuda, sinDeuda, totalMonto };
  }, [rows]);

  const filtrados = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rows.filter((r) => {
      const saldo = Number(r.saldo ?? r.monto_total ?? 0);
      if (filtroDeuda === "CON_DEUDA" && saldo <= 0) return false;
      if (filtroDeuda === "SIN_DEUDA" && saldo > 0) return false;
      if (!q) return true;
      return (
        r.ci.toLowerCase().includes(q) ||
        (r.codigo_estudiante || "").toLowerCase().includes(q) ||
        r.nombre_completo.toLowerCase().includes(q) ||
        r.carrera.toLowerCase().includes(q) ||
        r.gestion.toLowerCase().includes(q) ||
        (r.estado_academico || "").toLowerCase().includes(q) ||
        (r.turno || "").toLowerCase().includes(q) ||
        (r.regimen || "").toLowerCase().includes(q)
      );
    });
  }, [rows, search, filtroDeuda]);

  const porPagina = 25;
  const totalPaginas = Math.max(1, Math.ceil(filtrados.length / porPagina));
  const paginaActual = Math.min(pagina, totalPaginas);
  const visibles = filtrados.slice((paginaActual - 1) * porPagina, paginaActual * porPagina);

  const totalDeudaFiltrada = filtrados.reduce((acc, r) => acc + Number(r.saldo ?? r.monto_total ?? 0), 0);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Admin Cajas"
        title="Recuperación de Deuda"
        description="Gestión de deudas consolidadas históricas mediante importación y exportación en Excel."
        action={
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void handleExportarExcel()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2 text-xs font-bold text-emerald-800 hover:bg-emerald-100"
            >
              <Download className="h-3.5 w-3.5" />
              Exportar Excel
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept=".xlsx"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) void handleImportarExcel(f);
                e.target.value = "";
              }}
            />
            <button
              type="button"
              disabled={importando}
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-bold text-white hover:bg-slate-800 disabled:opacity-60"
            >
              {importando ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Upload className="h-3.5 w-3.5" />}
              {importando ? "Importando..." : "Importar Excel"}
            </button>
            <button
              type="button"
              disabled={borrando || rows.length === 0}
              onClick={() => void handleBorrarDeudas()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-bold text-rose-700 hover:bg-rose-100 disabled:opacity-40"
            >
              {borrando ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Trash2 className="h-3.5 w-3.5" />}
              Borrar deudas históricas
            </button>
          </div>
        }
      />

      {/* Barra de progreso en tiempo real */}
      {importando && progreso && (
        <div className="rounded-2xl border border-teal-200 bg-teal-50/70 p-4 shadow-sm space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="inline-flex items-center gap-2 font-bold text-teal-900">
              <Loader2 className="h-4 w-4 animate-spin text-teal-600" />
              {progreso.actual
                ? `Cargando: ${progreso.actual}${progreso.ci ? ` (CI: ${progreso.ci})` : ""}`
                : progreso.mensaje || "Procesando Excel..."}
            </span>
            <span className="font-mono font-extrabold text-teal-800">
              {progreso.procesados ?? 0} / {progreso.total ?? 0} ({progreso.porcentaje ?? 0}%)
            </span>
          </div>
          <div className="h-2.5 w-full overflow-hidden rounded-full bg-teal-100">
            <div
              className="h-full rounded-full bg-teal-600 transition-all duration-200"
              style={{ width: `${Math.min(100, Math.max(4, progreso.porcentaje ?? 0))}%` }}
            />
          </div>
        </div>
      )}

      {msg && (
        <div className="rounded-xl border border-teal-200 bg-teal-50 px-4 py-2.5 text-xs font-bold text-teal-800">
          {msg}
        </div>
      )}

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs font-bold text-rose-800">
          {error}
        </div>
      )}

      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-4">
        {/* Filtros y buscador */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative w-64 sm:w-80">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPagina(1);
                }}
                placeholder="Buscar por CI, código, nombre, carrera..."
                className="w-full rounded-xl border border-slate-200 pl-9 pr-3 py-2 text-xs outline-none focus:border-teal-500"
              />
            </div>

            <div className="inline-flex rounded-xl border border-slate-200 bg-slate-50 p-1 text-xs">
              <button
                type="button"
                onClick={() => {
                  setFiltroDeuda("TODOS");
                  setPagina(1);
                }}
                className={`rounded-lg px-3 py-1 font-bold transition ${
                  filtroDeuda === "TODOS" ? "bg-slate-900 text-white" : "text-slate-600 hover:bg-white"
                }`}
              >
                Todos ({conteos.total})
              </button>
              <button
                type="button"
                onClick={() => {
                  setFiltroDeuda("CON_DEUDA");
                  setPagina(1);
                }}
                className={`rounded-lg px-3 py-1 font-bold transition ${
                  filtroDeuda === "CON_DEUDA" ? "bg-rose-600 text-white" : "text-rose-700 hover:bg-white"
                }`}
              >
                Con deuda ({conteos.conDeuda})
              </button>
              <button
                type="button"
                onClick={() => {
                  setFiltroDeuda("SIN_DEUDA");
                  setPagina(1);
                }}
                className={`rounded-lg px-3 py-1 font-bold transition ${
                  filtroDeuda === "SIN_DEUDA" ? "bg-emerald-600 text-white" : "text-emerald-700 hover:bg-white"
                }`}
              >
                Sin deuda ({conteos.sinDeuda})
              </button>
            </div>
          </div>

          <div className="flex items-center gap-3 text-xs">
            <span className="text-slate-500">
              Mostrando: <strong className="text-slate-900">{filtrados.length}</strong>
            </span>
            <span className="rounded-xl bg-rose-50 px-3 py-1.5 font-bold text-rose-700">
              Total Deuda: Bs {fmtMoney(totalDeudaFiltrada)}
            </span>
          </div>
        </div>

        {/* Tabla con todos los campos */}
        <div className="overflow-x-auto rounded-xl border border-slate-200">
          <table className="w-full text-left text-xs whitespace-nowrap">
            <thead className="border-b border-slate-200 bg-slate-50 text-[10px] font-bold uppercase text-slate-500">
              <tr>
                <th className="px-3 py-3">Nº</th>
                <th className="px-3 py-3">Código Est.</th>
                <th className="px-3 py-3">Nombre Completo</th>
                <th className="px-3 py-3">C.I.</th>
                <th className="px-3 py-3 text-center">Género</th>
                <th className="px-3 py-3">Teléfono</th>
                <th className="px-3 py-3">Correo</th>
                <th className="px-3 py-3">Carrera</th>
                <th className="px-3 py-3">Turno</th>
                <th className="px-3 py-3 text-center">Estado Actual</th>
                <th className="px-3 py-3 text-center">Gestión</th>
                <th className="px-3 py-3 text-center">Régimen</th>
                <th className="px-3 py-3 text-center">Plan Pago</th>
                <th className="px-3 py-3 text-center">Mat.</th>
                <th className="px-3 py-3 text-right">Deuda 2025</th>
                <th className="px-3 py-3 text-right">Saldo 1/2026</th>
                <th className="px-3 py-3 text-right">Saldo 2/2026</th>
                <th className="px-3 py-3 text-right">Pagado</th>
                <th className="px-3 py-3 text-right">Total Por Cobrar</th>
                <th className="px-3 py-3 text-center">Plan / Cobro</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {cargando ? (
                <tr>
                  <td colSpan={20} className="px-4 py-10 text-center text-slate-400">
                    Cargando registros...
                  </td>
                </tr>
              ) : visibles.length === 0 ? (
                <tr>
                  <td colSpan={20} className="px-4 py-10 text-center text-slate-400">
                    <FileSpreadsheet className="mx-auto mb-2 h-8 w-8 text-slate-300" />
                    Exporta la plantilla Excel o importa el archivo `.xlsx` con las deudas históricas.
                  </td>
                </tr>
              ) : (
                visibles.map((r, idx) => {
                  const totalRow = Number(r.saldo ?? r.monto_total ?? 0);
                  return (
                    <tr key={r.id ?? `${r.ci}-${idx}`} className="hover:bg-slate-50">
                      <td className="px-3 py-2.5 text-slate-500">{r.nro || idx + 1}</td>
                      <td className="px-3 py-2.5 font-mono text-slate-600">{r.codigo_estudiante || "—"}</td>
                      <td className="px-3 py-2.5">
                        <div className="font-semibold text-slate-800">{r.nombre_completo}</div>
                        {r.estudiante_id ? (
                          <span className="inline-block mt-0.5 rounded bg-emerald-50 px-1.5 py-0.2 text-[9px] font-bold text-emerald-700">
                            Emparejado
                          </span>
                        ) : (
                          <span className="inline-block mt-0.5 rounded bg-amber-50 px-1.5 py-0.2 text-[9px] font-bold text-amber-700">
                            Sin vincular
                          </span>
                        )}
                      </td>
                      <td className="px-3 py-2.5 font-mono font-bold text-slate-800">{r.ci}</td>
                      <td className="px-3 py-2.5 text-center text-slate-600">{r.genero || "—"}</td>
                      <td className="px-3 py-2.5 font-mono text-slate-600">{r.telefono || "—"}</td>
                      <td className="px-3 py-2.5 text-slate-500">{r.correo || "—"}</td>
                      <td className="px-3 py-2.5 text-slate-600">{r.carrera}</td>
                      <td className="px-3 py-2.5 text-slate-600">{r.turno || "—"}</td>
                      <td className="px-3 py-2.5 text-center">
                        <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-700">
                          {r.estado_academico || "INSCRITO"}
                        </span>
                      </td>
                      <td className="px-3 py-2.5 text-center font-mono text-slate-600">{r.gestion}</td>
                      <td className="px-3 py-2.5 text-center text-slate-600">{r.regimen || "—"}</td>
                      <td className="px-3 py-2.5 text-center text-slate-600">{r.plan_pago || "—"}</td>
                      <td className="px-3 py-2.5 text-center font-mono text-slate-600">
                        {r.cantidad_materias ?? "—"}
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono text-slate-700">
                        Bs {fmtMoney(r.deuda_pasada_2025)}
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono text-slate-700">
                        Bs {fmtMoney(r.saldo_1_2026)}
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono text-slate-700">
                        Bs {fmtMoney(r.saldo_2_2026)}
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono text-emerald-700">
                        Bs {fmtMoney(r.monto_pagado)}
                      </td>
                      <td
                        className={`px-3 py-2.5 text-right font-mono font-bold ${
                          totalRow > 0 ? "text-rose-700" : "text-emerald-700"
                        }`}
                      >
                        Bs {fmtMoney(totalRow)}
                      </td>
                      <td className="px-3 py-2.5 text-center">
                        {totalRow <= 0.01 ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-[10px] font-bold text-emerald-800">
                            <CheckCircle2 className="h-3 w-3" />
                            {Number(r.monto_pagado || 0) > 0 || r.estado_deuda === "PAGADO" ? "Pagado" : "Al día"}
                          </span>
                        ) : r.plan_asignado_id ? (
                          <Link
                            to={`/cajera/pagos-plan/${r.plan_asignado_id}`}
                            className="inline-flex items-center gap-1 rounded-lg bg-indigo-100 px-2.5 py-1 text-[10px] font-black text-indigo-800 hover:bg-indigo-200 transition-colors"
                            title="Cobrar desde el Plan de Pagos asignado"
                          >
                            Plan Nº {r.plan_asignado_id} →
                          </Link>
                        ) : (
                          <button
                            type="button"
                            onClick={() => abrirModalPagoDirecto(r)}
                            className="inline-flex items-center gap-1 rounded-lg bg-rose-600 px-2.5 py-1 text-[10px] font-bold text-white hover:bg-rose-700 transition-colors"
                          >
                            <Banknote className="h-3 w-3" />
                            Cobrar
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {totalPaginas > 1 && (
          <div className="flex items-center justify-between pt-1 text-xs text-slate-600">
            <span>
              Página {paginaActual} de {totalPaginas}
            </span>
            <div className="flex gap-2">
              <button
                type="button"
                disabled={paginaActual <= 1}
                onClick={() => setPagina((p) => Math.max(1, p - 1))}
                className="rounded-lg border border-slate-200 px-3 py-1 font-bold hover:bg-slate-50 disabled:opacity-40"
              >
                Anterior
              </button>
              <button
                type="button"
                disabled={paginaActual >= totalPaginas}
                onClick={() => setPagina((p) => Math.min(totalPaginas, p + 1))}
                className="rounded-lg border border-slate-200 px-3 py-1 font-bold hover:bg-slate-50 disabled:opacity-40"
              >
                Siguiente
              </button>
            </div>
          </div>
        )}
      </div>

      {pagoModalRow && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white shadow-xl border border-slate-200 overflow-hidden">
            <div className="flex items-center justify-between border-b border-slate-100 bg-rose-600 px-5 py-3.5 text-white">
              <div>
                <h3 className="text-sm font-black">Cobro Directo de Deuda Histórica</h3>
                <p className="text-[11px] text-rose-100">{pagoModalRow.nombre_completo} · CI {pagoModalRow.ci}</p>
              </div>
              <button
                type="button"
                onClick={() => setPagoModalRow(null)}
                className="rounded-lg p-1 text-rose-100 hover:bg-white/15"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="space-y-4 p-5 text-xs">
              <div className="grid grid-cols-2 gap-2 rounded-xl bg-slate-50 p-3 border border-slate-200">
                <div>
                  <span className="text-[10px] font-bold uppercase text-slate-400 block">Carrera / Gestión</span>
                  <span className="font-bold text-slate-800">{pagoModalRow.carrera} ({pagoModalRow.gestion})</span>
                </div>
                <div className="text-right">
                  <span className="text-[10px] font-bold uppercase text-slate-400 block">Saldo Pendiente</span>
                  <span className="text-sm font-black font-mono text-rose-700">
                    Bs {fmtMoney(pagoModalRow.saldo ?? pagoModalRow.monto_total)}
                  </span>
                </div>
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-bold text-slate-700">Monto a cobrar (Bs)</label>
                <input
                  type="number"
                  min={0.01}
                  max={Number(pagoModalRow.saldo ?? pagoModalRow.monto_total ?? 0)}
                  step="0.01"
                  value={pagoMonto}
                  onChange={(e) => setPagoMonto(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm font-bold font-mono text-slate-900 outline-none focus:border-rose-500"
                />
              </div>
              {pagoModalError && (
                <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-[11px] font-semibold text-red-700">
                  {pagoModalError}
                </p>
              )}
              <div className="flex justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setPagoModalRow(null)}
                  className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-bold text-slate-600 hover:bg-slate-50"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  disabled={pagoSaving}
                  onClick={() => void handleConfirmarPagoDirecto()}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 px-4 py-2 text-xs font-bold text-white hover:bg-rose-700 disabled:opacity-60"
                >
                  {pagoSaving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Banknote className="h-3.5 w-3.5" />}
                  Confirmar Cobro
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
