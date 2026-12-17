import { useEffect, useState } from "react";
import { Calendar, Clock, Megaphone } from "lucide-react";
import { api } from "../api/client";

interface PlazoItem {
  id: number;
  tipo: "ASISTENCIA" | "NOTAS";
  periodo_nombre: string;
  titulo: string;
  fecha_inicio: string;
  hora_inicio?: string;
  fecha_fin: string;
  hora_fin?: string;
  descripcion: string | null;
}

export function PlazosDocenteBanner({ tipo }: { tipo: "ASISTENCIA" | "NOTAS" }) {
  const [plazos, setPlazos] = useState<PlazoItem[]>([]);

  useEffect(() => {
    api
      .get<PlazoItem[]>("/control-entregas/plazos", { params: { tipo } })
      .then((r) => setPlazos(Array.isArray(r.data) ? r.data : []))
      .catch(() => setPlazos([]));
  }, [tipo]);

  if (plazos.length === 0) return null;

  return (
    <div className="mb-4 rounded-2xl border border-amber-200 bg-amber-50/70 p-4 shadow-2xs">
      <div className="flex items-center gap-2 text-xs font-black uppercase tracking-wider text-amber-800 mb-2">
        <Megaphone className="h-4 w-4 text-amber-600" />
        <span>
          Comunicado de Entrega ({tipo === "ASISTENCIA" ? "Asistencia" : "Notas / Calificaciones"})
        </span>
      </div>
      <div className="space-y-2">
        {plazos.slice(0, 3).map((p) => (
          <div
            key={p.id}
            className="flex flex-col gap-1 rounded-xl border border-amber-200/80 bg-white px-3.5 py-2.5 text-xs sm:flex-row sm:items-center sm:justify-between"
          >
            <div>
              <span className="font-black text-slate-900">{p.titulo}</span>{" "}
              <span className="text-[11px] font-semibold text-slate-500">({p.periodo_nombre})</span>
              {p.descripcion && <p className="text-[11px] text-slate-600 mt-0.5">{p.descripcion}</p>}
            </div>
            <div className="flex items-center gap-1.5 font-mono text-[11px] font-bold text-amber-700 shrink-0">
              <Calendar className="h-3.5 w-3.5" />
              <span>
                {p.fecha_inicio} ({p.hora_inicio || "00:00"})
              </span>
              <Clock className="h-3.5 w-3.5 ml-1" />
              <span>
                hasta {p.fecha_fin} ({p.hora_fin || "23:59"})
              </span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
