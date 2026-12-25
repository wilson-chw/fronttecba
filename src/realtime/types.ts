export type RealtimeConnectionState =
  | "idle"
  | "connecting"
  | "connected"
  | "reconnecting"
  | "disconnected"
  | "disabled";

export interface RealtimeEvent {
  id?: number | string;
  event: string;
  entity: string;
  action: "created" | "updated" | "deleted" | "status_changed" | string;
  record_id: string;
  payload: Record<string, unknown>;
  user_id: string;
  timestamp: string;
  module: string;
  related_modules?: string[];
}

export interface RealtimeSubscription {
  modules: string[];
  onEvent: (event: RealtimeEvent) => void;
}
