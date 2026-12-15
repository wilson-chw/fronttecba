import { useEffect, useRef, useState } from "react";
import { Download, FileSpreadsheet, Search, Trash2, Upload } from "lucide-react";
import { api } from "../../api/client";
import { PageHeader } from "../../components/PageHeader";

interface DeudaRecuperacionRow {
  ci: string;
  nombre_completo: string;
  monto_total: number;
  carrera: string;
  gestion: string;
  estado_academico?: string;
  observacion?: string;
}

export function RecuperacionDeudaPage() {
  const [rows, setRows] = useState<DeudaRecuperacionRow[]>([]);
  const [search, setSearch] = useState("");
  const [msg, setMsg] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const cargarDesdeBD = async () => {
    try {
      const { data } = await api.get<{ items: DeudaRecuperacionRow[] }>("/cajera/deudas-historicas");
      setRows(data.items || []);
    } catch {
      // ignore initial error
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
      { header: "CORREO", key: "correo", width: 28 },
      { header: "CARRERA", key: "carrera", width: 28 },
      { header: "TURNO", key: "turno", width: 14 },
      { header: "ESTADO ACTUAL", key: "estado_academico", width: 18 },
      { header: "GESTION", key: "gestion", width: 14 },
      { header: "REGIMEN", key: "regimen", width: 16 },
      { header: "PLAN DE PAGO", key: "plan_pago", width: 18 },
      { header: "CANTIDAD DE MATERIAS", key: "cantidad_materias", width: 20 },
      { header: "TOTAL POR COBRAR GESTION 2026", key: "monto_total", width: 26 },
      { header: "observacion", key: "observacion", width: 32 },
    ];

    ws.getRow(1).font = { bold: true };

    if (rows.length > 0) {
      rows.forEach((r, idx) =>
        ws.addRow({
          nro: idx + 1,
          codigo_estudiante: "",
          nombre_completo: r.nombre_completo,
          ci: r.ci,
          genero: "",
          telefono: "",
          correo: "",
          carrera: r.carrera,
          turno: "",
          estado_academico: r.estado_academico || "INSCRITO",
          gestion: r.gestion,
          regimen: "",
          plan_pago: "",
          cantidad_materias: "",
          monto_total: r.monto_total,
          observacion: r.observacion || "",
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
        carrera: "SISTEMAS",
        turno: "Mañana",
        estado_academico: "INSCRITO",
        gestion: "2025",
        regimen: "SEMESTRAL",
        plan_pago: "CUOTAS",
        cantidad_materias: 6,
        monto_total: 1500,
        observacion: "Deuda gestión anterior",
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
    try {
      const { default: ExcelJS } = await import("exceljs");
      const wb = new ExcelJS.Workbook();
      const buffer = await file.arrayBuffer();
      await wb.xlsx.load(buffer);
      const ws = wb.worksheets[0];
      if (!ws) return;

      const parsed: DeudaRecuperacionRow[] = [];
      ws.eachRow((row, rowNumber) => {
        if (rowNumber === 1) return;
        const nombre_completo = String(row.getCell(3).value ?? "").trim();
        const ci = String(row.getCell(4).value ?? "").trim();
        const carrera = String(row.getCell(8).value ?? "").trim();
        const estado_academico = String(row.getCell(10).value ?? "INSCRITO").trim();
        const gestion = String(row.getCell(11).value ?? "").trim();
        const montoRaw = Number(row.getCell(15).value ?? 0);
        const observacion = String(row.getCell(16).value ?? "").trim();
        if (!ci) return;
        parsed.push({
          ci,
          nombre_completo: nombre_completo || "—",
          monto_total: Number.isFinite(montoRaw) ? montoRaw : 0,
          carrera: carrera || "—",
          gestion: gestion || "—",
          estado_academico: estado_academico || "INSCRITO",
          observacion,
        });
      });

      await api.post("/cajera/deudas-historicas/importar", { items: parsed });
      await cargarDesdeBD();
      setMsg(`Se importaron y guardaron ${parsed.length} registro(s) en la base de datos desde "${file.name}".`);
    } catch (err: any) {
      setMsg(err?.response?.data?.detail || err?.message || "No se pudo leer el archivo Excel. Verifica que sea .xlsx válido.");
    }
  };

  const filtrados = rows.filter((r) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      r.ci.toLowerCase().includes(q) ||
      r.nombre_completo.toLowerCase().includes(q) ||
      r.carrera.toLowerCase().includes(q) ||
      r.gestion.toLowerCase().includes(q)
    );
  });

  const totalDeuda = filtrados.reduce((acc, r) => acc + (r.monto_total || 0), 0);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Admin Cajas"
        title="Recuperación de Deuda"
        description="Gestión de deudas consolidadas de gestiones anteriores mediante importación y exportación en Excel."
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
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-bold text-white hover:bg-slate-800"
            >
              <Upload className="h-3.5 w-3.5" />
              Importar Excel
            </button>
            {rows.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  setRows([]);
                  setMsg(null);
                }}
                className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-bold text-rose-700 hover:bg-rose-100"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Limpiar
              </button>
            )}
          </div>
        }
      />

      {msg && (
        <div className="rounded-xl border border-teal-200 bg-teal-50 px-4 py-2.5 text-xs font-bold text-teal-800">
          {msg}
        </div>
      )}

      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="relative w-full max-w-sm">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar por CI, nombre, carrera o gestión..."
              className="w-full rounded-xl border border-slate-200 pl-9 pr-3 py-2 text-xs outline-none focus:border-teal-500"
            />
          </div>
          <div className="flex items-center gap-4 text-xs">
            <span className="text-slate-500">
              Registros: <strong className="text-slate-900">{filtrados.length}</strong>
            </span>
            <span className="rounded-xl bg-rose-50 px-3 py-1.5 font-bold text-rose-700">
              Total Deuda: Bs {totalDeuda.toLocaleString("es-BO", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </span>
          </div>
        </div>

        <div className="overflow-x-auto rounded-xl border border-slate-200">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 bg-slate-50 text-[10px] font-bold uppercase text-slate-500">
              <tr>
                <th className="px-4 py-3">CI</th>
                <th className="px-4 py-3">Nombre Completo</th>
                <th className="px-4 py-3">Carrera</th>
                <th className="px-4 py-3 text-center">Gestión</th>
                <th className="px-4 py-3 text-right">Monto Total Deuda</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtrados.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-4 py-10 text-center text-slate-400">
                    <FileSpreadsheet className="mx-auto mb-2 h-8 w-8 text-slate-300" />
                    Exporta la plantilla Excel o importa un archivo `.xlsx` con columnas: CI, Nombre Completo, Monto Total, Carrera, Gestión.
                  </td>
                </tr>
              ) : (
                filtrados.map((r, idx) => (
                  <tr key={`${r.ci}-${idx}`} className="hover:bg-slate-50">
                    <td className="px-4 py-2.5 font-mono font-bold text-slate-800">{r.ci}</td>
                    <td className="px-4 py-2.5 font-semibold text-slate-800">{r.nombre_completo}</td>
                    <td className="px-4 py-2.5 text-slate-600">{r.carrera}</td>
                    <td className="px-4 py-2.5 text-center font-mono text-slate-600">{r.gestion}</td>
                    <td className="px-4 py-2.5 text-right font-mono font-bold text-rose-700">
                      Bs {r.monto_total.toLocaleString("es-BO", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
