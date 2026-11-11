import { CheckCircle2, XCircle } from "lucide-react";
import type { ToastState } from "../hooks/useToast";

export function Toast({ toast }: { toast: ToastState }) {
  if (!toast) return null;
  const ok = toast.type === "ok";
  return (
    <div
      className={`fixed bottom-5 right-5 z-[200] flex items-center gap-2 rounded-lg border px-3.5 py-2.5 text-[12.5px] font-semibold shadow-lg
        ${ok ? "border-emerald-200 bg-white text-emerald-700" : "border-red-200 bg-white text-red-700"}`}
    >
      {ok ? <CheckCircle2 size={15} /> : <XCircle size={15} />}
      {toast.msg}
    </div>
  );
}
