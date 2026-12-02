import { useEffect, useState } from "react";
import { api } from "../../api/client";
import { PageHeader } from "../../components/PageHeader";

export function PortalEstudiantePage() {
  const [perfil, setPerfil] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .get("/estudiantes/mi-perfil")
      .then((res) => setPerfil(res.data))
      .catch(() => setPerfil(null))
      .finally(() => setLoading(false));
  }, []);

  const nombre: string =
    perfil?.datos_personales?.nombres ||
    perfil?.datos_personales?.nombre_completo ||
    "Estudiante";
  const iniciales = nombre
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((p: string) => p[0]?.toUpperCase() || "")
    .join("");

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Portal del Estudiante"
        title="Inicio"
        description="Bienvenido a tu portal académico."
      />

      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        {loading ? (
          <p className="text-sm text-slate-400">Cargando información...</p>
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              {perfil?.foto_perfil_url ? (
                <img
                  src={perfil.foto_perfil_url}
                  alt={nombre}
                  className="h-14 w-14 rounded-2xl object-cover border border-slate-200"
                />
              ) : (
                <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-100 text-lg font-black text-slate-600">
                  {iniciales || "ES"}
                </div>
              )}
              <div>
                <h2 className="text-lg font-black text-slate-800">¡Bienvenido, {nombre}!</h2>
                <p className="text-xs text-slate-500">
                  CI: {perfil?.datos_personales?.cedula_identidad || "—"} · Código:{" "}
                  {perfil?.datos_academicos?.codigo_estudiante || "—"}
                </p>
              </div>
            </div>
            <div className="text-right text-xs text-slate-600">
              <p className="font-bold text-slate-800">
                {perfil?.datos_academicos?.carrera || "Sin carrera asignada"}
              </p>
              <p className="text-slate-400">
                {perfil?.datos_academicos?.periodo || "Sin período activo"}
              </p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
