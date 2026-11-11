import { useState, useEffect, useMemo } from "react";
import {
  CreditCard,
  DollarSign,
  Search,
  Plus,
  Edit2,
  CheckCircle2,
  AlertCircle,
  FileSpreadsheet,
  Calendar,
  Layers,
  GraduationCap,
  Briefcase,
  X,
  HelpCircle,
  Info
} from "lucide-react";
import { PageHeader } from "../../components/PageHeader";
import {
  fetchModalidadesPago,
  crearModalidadPago,
  actualizarModalidadPago,
  type ModalidadPago,
  type ModalidadPagoCreateUpdate
} from "../../api/client";

export function ModalidadCobroPage() {
  const [modalidades, setModalidades] = useState<ModalidadPago[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Filtros
  const [searchTerm, setSearchTerm] = useState("");
  const [regimenFilter, setRegimenFilter] = useState<string>("TODOS");

  // Modal Crear / Editar
  const [modalOpen, setModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<ModalidadPago | null>(null);
  const [formCarrera, setFormCarrera] = useState("");
  const [formRegimen, setFormRegimen] = useState("");
  const [formModalidadPago, setFormModalidadPago] = useState("");
  const [formNroCuotas, setFormNroCuotas] = useState<string>("");
  const [formCostoCredito, setFormCostoCredito] = useState<string>("");
  const [formPago, setFormPago] = useState<string>("");
  const [formObservacion, setFormObservacion] = useState("");
  const [formTomarEnCuenta, setFormTomarEnCuenta] = useState("");
  const [saving, setSaving] = useState(false);

  const cargarDatos = async () => {
    try {
      setLoading(true);
      setError(null);
      const data = await fetchModalidadesPago();
      setModalidades(data);
    } catch (err: any) {
      console.error("Error al cargar modalidades de pago:", err);
      setError(err?.response?.data?.detail || "No se pudo cargar la información de modalidades de pago.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    cargarDatos();
  }, []);

  // Filtrado
  const filteredList = useMemo(() => {
    return modalidades.filter((item) => {
      const matchSearch =
        item.carrera.toLowerCase().includes(searchTerm.toLowerCase()) ||
        (item.observacion && item.observacion.toLowerCase().includes(searchTerm.toLowerCase())) ||
        (item.modalidad_pago && item.modalidad_pago.toLowerCase().includes(searchTerm.toLowerCase()));

      let matchRegimen = true;
      if (regimenFilter === "ANUAL") {
        matchRegimen = item.regimen === "ANUAL";
      } else if (regimenFilter === "SEMESTRAL") {
        matchRegimen = item.regimen === "SEMESTRAL";
      } else if (regimenFilter === "OTROS") {
        matchRegimen = !item.regimen;
      }

      return matchSearch && matchRegimen;
    });
  }, [modalidades, searchTerm, regimenFilter]);

  // Contadores para métricas
  const totalAnuales = modalidades.filter((m) => m.regimen === "ANUAL").length;
  const totalSemestrales = modalidades.filter((m) => m.regimen === "SEMESTRAL").length;
  const totalOtros = modalidades.filter((m) => !m.regimen).length;

  const handleOpenModal = (item?: ModalidadPago) => {
    if (item) {
      setEditingItem(item);
      setFormCarrera(item.carrera);
      setFormRegimen(item.regimen || "");
      setFormModalidadPago(item.modalidad_pago || "");
      setFormNroCuotas(item.nro_cuotas !== null && item.nro_cuotas !== undefined ? String(item.nro_cuotas) : "");
      setFormCostoCredito(item.costo_credito !== null && item.costo_credito !== undefined ? String(item.costo_credito) : "");
      setFormPago(String(item.pago));
      setFormObservacion(item.observacion || "");
      setFormTomarEnCuenta(item.tomar_en_cuenta || "");
    } else {
      setEditingItem(null);
      setFormCarrera("");
      setFormRegimen("");
      setFormModalidadPago("MENSUAL");
      setFormNroCuotas("10");
      setFormCostoCredito("");
      setFormPago("450");
      setFormObservacion("");
      setFormTomarEnCuenta("");
    }
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formCarrera.trim()) {
      alert("Por favor ingresa el nombre de la Carrera o Concepto.");
      return;
    }
    const pagoNum = parseFloat(formPago);
    if (isNaN(pagoNum) || pagoNum < 0) {
      alert("Por favor ingresa un monto de pago válido.");
      return;
    }

    const payload: ModalidadPagoCreateUpdate = {
      carrera: formCarrera.trim(),
      regimen: formRegimen.trim() ? formRegimen.trim() : null,
      modalidad_pago: formModalidadPago.trim() ? formModalidadPago.trim() : null,
      nro_cuotas: formNroCuotas ? parseInt(formNroCuotas, 10) : null,
      costo_credito: formCostoCredito ? parseFloat(formCostoCredito) : null,
      pago: pagoNum,
      observacion: formObservacion.trim() ? formObservacion.trim() : null,
      tomar_en_cuenta: formTomarEnCuenta.trim() ? formTomarEnCuenta.trim() : null,
      activo: true,
    };

    try {
      setSaving(true);
      if (editingItem) {
        await actualizarModalidadPago(editingItem.id, payload);
        setSuccessMsg("¡Modalidad de pago actualizada con éxito!");
      } else {
        await crearModalidadPago(payload);
        setSuccessMsg("¡Nueva modalidad de pago registrada con éxito!");
      }
      setModalOpen(false);
      await cargarDatos();
      setTimeout(() => setSuccessMsg(null), 4000);
    } catch (err: any) {
      console.error("Error al guardar:", err);
      alert(err?.response?.data?.detail || "Ocurrió un error al guardar.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="space-y-6 pb-12">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <PageHeader
          eyebrow="Cobranzas & Aranceles"
          title="Modalidad de Pago (Otras Carreras)"
          description="Estructura oficial de pagos, régimen académico, número de cuotas, costo por crédito y observaciones institucionales."
        />
        <div className="flex items-center gap-3">
          <button
            onClick={() => handleOpenModal()}
            className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition-all hover:bg-emerald-700 hover:shadow-md"
          >
            <Plus className="h-4 w-4" />
            Nuevo Arancel
          </button>
        </div>
      </div>

      {/* Alertas */}
      {error && (
        <div className="flex items-center gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          <AlertCircle className="h-5 w-5 shrink-0 text-red-500" />
          <span>{error}</span>
        </div>
      )}

      {successMsg && (
        <div className="flex items-center gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800">
          <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600" />
          <span>{successMsg}</span>
        </div>
      )}

      {/* Tarjetas de Métricas */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-slate-100 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500">Total Aranceles</span>
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
              <FileSpreadsheet className="h-5 w-5" />
            </div>
          </div>
          <div className="mt-2 text-2xl font-extrabold text-slate-900">{modalidades.length}</div>
          <p className="mt-1 text-xs text-slate-400">Conceptos y carreras en lista oficial</p>
        </div>

        <div className="rounded-2xl border border-slate-100 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500">Régimen Anual</span>
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
              <Calendar className="h-5 w-5" />
            </div>
          </div>
          <div className="mt-2 text-2xl font-extrabold text-amber-600">{totalAnuales}</div>
          <p className="mt-1 text-xs text-slate-400">10 cuotas mensuales / 8 materias</p>
        </div>

        <div className="rounded-2xl border border-slate-100 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500">Régimen Semestral</span>
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
              <Layers className="h-5 w-5" />
            </div>
          </div>
          <div className="mt-2 text-2xl font-extrabold text-blue-600">{totalSemestrales}</div>
          <p className="mt-1 text-xs text-slate-400">5 cuotas mensuales / 6 materias</p>
        </div>

        <div className="rounded-2xl border border-slate-100 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500">Admisión, Matrícula & Grad.</span>
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-purple-50 text-purple-600">
              <GraduationCap className="h-5 w-5" />
            </div>
          </div>
          <div className="mt-2 text-2xl font-extrabold text-purple-600">{totalOtros}</div>
          <p className="mt-1 text-xs text-slate-400">Pagos únicos y procesos institucionales</p>
        </div>
      </div>

      {/* Barra de Filtros y Búsqueda */}
      <div className="flex flex-col gap-3 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            placeholder="Buscar por carrera, observación o modalidad..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full rounded-xl border border-slate-200 bg-slate-50/60 py-2 pl-10 pr-4 text-sm text-slate-800 placeholder-slate-400 transition-all focus:border-emerald-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
          />
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto">
          <button
            onClick={() => setRegimenFilter("TODOS")}
            className={`rounded-xl px-3.5 py-1.5 text-xs font-bold transition-all ${
              regimenFilter === "TODOS"
                ? "bg-slate-900 text-white shadow-sm"
                : "bg-slate-100 text-slate-600 hover:bg-slate-200"
            }`}
          >
            Todos ({modalidades.length})
          </button>
          <button
            onClick={() => setRegimenFilter("ANUAL")}
            className={`rounded-xl px-3.5 py-1.5 text-xs font-bold transition-all ${
              regimenFilter === "ANUAL"
                ? "bg-amber-600 text-white shadow-sm"
                : "bg-amber-50 text-amber-700 hover:bg-amber-100"
            }`}
          >
            Anual ({totalAnuales})
          </button>
          <button
            onClick={() => setRegimenFilter("SEMESTRAL")}
            className={`rounded-xl px-3.5 py-1.5 text-xs font-bold transition-all ${
              regimenFilter === "SEMESTRAL"
                ? "bg-blue-600 text-white shadow-sm"
                : "bg-blue-50 text-blue-700 hover:bg-blue-100"
            }`}
          >
            Semestral ({totalSemestrales})
          </button>
          <button
            onClick={() => setRegimenFilter("OTROS")}
            className={`rounded-xl px-3.5 py-1.5 text-xs font-bold transition-all ${
              regimenFilter === "OTROS"
                ? "bg-purple-600 text-white shadow-sm"
                : "bg-purple-50 text-purple-700 hover:bg-purple-100"
            }`}
          >
            Trámites / Otros ({totalOtros})
          </button>
        </div>
      </div>

      {/* Tabla Oficial de Modalidad de Pago */}
      <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm">
        <div className="border-b border-slate-100 bg-slate-50/70 px-6 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="flex h-2.5 w-2.5 rounded-full bg-emerald-500"></span>
              <h3 className="text-sm font-bold uppercase tracking-wider text-slate-700">
                Tarifario Oficial — OTRAS CARRERAS
              </h3>
            </div>
            <span className="text-xs text-slate-500">
              Mostrando {filteredList.length} de {modalidades.length} registros
            </span>
          </div>
        </div>

        {loading ? (
          <div className="flex flex-col items-center justify-center py-20 text-slate-400">
            <div className="h-8 w-8 animate-spin rounded-full border-2 border-emerald-600 border-t-transparent" />
            <span className="mt-3 text-sm">Cargando aranceles y modalidades...</span>
          </div>
        ) : filteredList.length === 0 ? (
          <div className="py-16 text-center text-slate-400">
            <HelpCircle className="mx-auto h-10 w-10 text-slate-300" />
            <p className="mt-2 text-sm font-medium text-slate-600">No se encontraron modalidades de pago</p>
            <p className="text-xs text-slate-400">Prueba ajustando los filtros de búsqueda.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-100/70 text-xs font-bold uppercase tracking-wider text-slate-600">
                <tr>
                  <th className="py-3.5 pl-6 pr-3">CARRERA / CONCEPTO</th>
                  <th className="px-3 py-3.5">RÉGIMEN</th>
                  <th className="px-3 py-3.5">MODALIDAD DE PAGO</th>
                  <th className="px-3 py-3.5 text-center">Nº CUOTAS</th>
                  <th className="px-3 py-3.5 text-right">COSTO CRÉDITO</th>
                  <th className="px-3 py-3.5 text-right">PAGO (Bs)</th>
                  <th className="px-3 py-3.5">OBSERVACIÓN</th>
                  <th className="py-3.5 pl-3 pr-6 text-center">ACCIÓN</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-slate-700">
                {filteredList.map((item) => {
                  const isSpecial = !item.regimen;
                  return (
                    <tr
                      key={item.id}
                      className="transition-colors hover:bg-slate-50/80"
                    >
                      {/* Carrera */}
                      <td className="py-4 pl-6 pr-3 font-semibold text-slate-900">
                        <div className="flex items-center gap-2.5">
                          {isSpecial ? (
                            <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-purple-100 text-purple-700">
                              <GraduationCap className="h-4 w-4" />
                            </div>
                          ) : item.regimen === "ANUAL" ? (
                            <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-amber-100 text-amber-700">
                              <Calendar className="h-4 w-4" />
                            </div>
                          ) : (
                            <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-blue-100 text-blue-700">
                              <Layers className="h-4 w-4" />
                            </div>
                          )}
                          <div>
                            <span className="block leading-tight">{item.carrera}</span>
                            {item.tomar_en_cuenta && (
                              <span className="mt-0.5 inline-flex items-center gap-1 rounded bg-amber-50 px-1.5 py-0.5 text-[10px] font-semibold text-amber-700">
                                <Info className="h-3 w-3" />
                                {item.tomar_en_cuenta}
                              </span>
                            )}
                          </div>
                        </div>
                      </td>

                      {/* Régimen */}
                      <td className="px-3 py-4">
                        {item.regimen === "ANUAL" ? (
                          <span className="inline-flex items-center rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-bold text-amber-700 border border-amber-200/60">
                            ANUAL
                          </span>
                        ) : item.regimen === "SEMESTRAL" ? (
                          <span className="inline-flex items-center rounded-full bg-blue-50 px-2.5 py-0.5 text-xs font-bold text-blue-700 border border-blue-200/60">
                            SEMESTRAL
                          </span>
                        ) : (
                          <span className="text-xs text-slate-400 italic">No aplica</span>
                        )}
                      </td>

                      {/* Modalidad de pago */}
                      <td className="px-3 py-4">
                        {item.modalidad_pago ? (
                          <span className="inline-flex items-center gap-1 text-xs font-semibold text-slate-800">
                            <CreditCard className="h-3.5 w-3.5 text-slate-400" />
                            {item.modalidad_pago}
                          </span>
                        ) : (
                          <span className="text-xs text-slate-400 italic">Pago único</span>
                        )}
                      </td>

                      {/* Nº Cuotas */}
                      <td className="px-3 py-4 text-center">
                        {item.nro_cuotas !== null ? (
                          <span className="inline-block rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-bold text-slate-800">
                            {item.nro_cuotas} {item.nro_cuotas === 1 ? "cuota" : "cuotas"}
                          </span>
                        ) : (
                          <span className="text-xs text-slate-400">-</span>
                        )}
                      </td>

                      {/* Costo Crédito */}
                      <td className="px-3 py-4 text-right">
                        {item.costo_credito !== null && item.costo_credito !== undefined ? (
                          <span className="font-mono text-xs font-medium text-slate-600">
                            Bs {item.costo_credito.toFixed(2)}
                          </span>
                        ) : (
                          <span className="text-xs text-slate-400">-</span>
                        )}
                      </td>

                      {/* Pago */}
                      <td className="px-3 py-4 text-right">
                        <span className="font-mono text-sm font-extrabold text-emerald-700">
                          Bs {item.pago.toLocaleString("es-BO", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                        </span>
                      </td>

                      {/* Observación */}
                      <td className="px-3 py-4 text-xs text-slate-500">
                        {item.observacion ? (
                          <span>{item.observacion}</span>
                        ) : (
                          <span className="text-slate-400 italic">-</span>
                        )}
                      </td>

                      {/* Acción */}
                      <td className="py-4 pl-3 pr-6 text-center">
                        <button
                          onClick={() => handleOpenModal(item)}
                          title="Editar arancel"
                          className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 transition-colors hover:border-emerald-500 hover:bg-emerald-50 hover:text-emerald-700"
                        >
                          <Edit2 className="h-3.5 w-3.5" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Modal Crear / Editar Modalidad de Pago */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-sm">
          <div className="w-full max-w-lg rounded-2xl bg-white shadow-2xl overflow-hidden border border-slate-100 animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between border-b border-slate-100 bg-slate-50/80 px-6 py-4">
              <div className="flex items-center gap-2">
                <CreditCard className="h-5 w-5 text-emerald-600" />
                <h3 className="text-base font-bold text-slate-900">
                  {editingItem ? "Editar Modalidad de Pago" : "Nueva Modalidad de Pago"}
                </h3>
              </div>
              <button
                onClick={() => setModalOpen(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-200 hover:text-slate-600 transition-colors"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSave} className="p-6 space-y-4">
              {/* Carrera / Concepto */}
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1">
                  Carrera / Concepto de Cobro *
                </label>
                <input
                  type="text"
                  required
                  placeholder="Ej. SISTEMAS INFORMATICOS o MATRICULA"
                  value={formCarrera}
                  onChange={(e) => setFormCarrera(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm text-slate-800 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                />
              </div>

              {/* Régimen y Modalidad de Pago */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1">
                    Régimen
                  </label>
                  <select
                    value={formRegimen}
                    onChange={(e) => setFormRegimen(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-800 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                  >
                    <option value="">(Ninguno / No aplica)</option>
                    <option value="ANUAL">ANUAL</option>
                    <option value="SEMESTRAL">SEMESTRAL</option>
                    <option value="MODULAR">MODULAR</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1">
                    Modalidad de Pago
                  </label>
                  <input
                    type="text"
                    placeholder="MENSUAL, PRACTICA..."
                    value={formModalidadPago}
                    onChange={(e) => setFormModalidadPago(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-800 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                  />
                </div>
              </div>

              {/* Nº Cuotas, Costo Crédito y Monto Pago */}
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1">
                    Nº Cuotas
                  </label>
                  <input
                    type="number"
                    min="1"
                    placeholder="Ej. 10 o 5"
                    value={formNroCuotas}
                    onChange={(e) => setFormNroCuotas(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-800 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1">
                    Costo Crédito (Bs)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    placeholder="Ej. 562.50"
                    value={formCostoCredito}
                    onChange={(e) => setFormCostoCredito(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-800 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1">
                    Pago (Bs) *
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    required
                    placeholder="Ej. 450.00"
                    value={formPago}
                    onChange={(e) => setFormPago(e.target.value)}
                    className="w-full rounded-xl border border-emerald-400 bg-emerald-50/40 px-3 py-2 text-sm font-bold text-emerald-900 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                  />
                </div>
              </div>

              {/* Observación */}
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1">
                  Observación
                </label>
                <input
                  type="text"
                  placeholder="Ej. Carrera semestral lleva 6 materias"
                  value={formObservacion}
                  onChange={(e) => setFormObservacion(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-800 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                />
              </div>

              {/* Tomar en cuenta */}
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1">
                  Nota / Tomar en Cuenta
                </label>
                <input
                  type="text"
                  placeholder="Ej. Este año no se cobrara"
                  value={formTomarEnCuenta}
                  onChange={(e) => setFormTomarEnCuenta(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-800 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-100 transition-colors"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-xl bg-emerald-600 px-5 py-2 text-sm font-bold text-white shadow-sm hover:bg-emerald-700 disabled:opacity-50 transition-all"
                >
                  {saving ? "Guardando..." : editingItem ? "Actualizar Arancel" : "Registrar Arancel"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </section>
  );
}
