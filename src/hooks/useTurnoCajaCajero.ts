import { useCallback, useEffect, useState } from "react";
import { fetchEstadoActualTurnoCaja } from "../api/client";
import { getUserRoleCode, ROLE_CAJAS } from "../auth/roles";
import { useRealtimeRefresh } from "../realtime/useRealtimeRefresh";
import { useAuth } from "./AuthProvider";

/** Consulta y sincroniza si el operador con rol CAJAS tiene una jornada de caja abierta. */
export function useTurnoCajaCajero() {
  const { user } = useAuth();
  const esCajasOperativo = getUserRoleCode(user) === ROLE_CAJAS;
  const [turnoActivo, setTurnoActivo] = useState<boolean | null>(esCajasOperativo ? null : true);

  const cargarEstadoTurno = useCallback(async () => {
    if (!esCajasOperativo) {
      setTurnoActivo(true);
      return;
    }
    try {
      const res = await fetchEstadoActualTurnoCaja();
      setTurnoActivo(Boolean(res.tiene_turno_abierto));
    } catch {
      setTurnoActivo(false);
    }
  }, [esCajasOperativo]);

  useEffect(() => {
    void cargarEstadoTurno();
  }, [cargarEstadoTurno]);

  useRealtimeRefresh({
    modules: ["cajera", "turnos_caja"],
    onRefresh: () => void cargarEstadoTurno(),
  });

  const sinJornada = esCajasOperativo && turnoActivo !== true;

  return { esCajasOperativo, turnoActivo, sinJornada, cargarEstadoTurno };
}
