import { ChevronLeft, ChevronRight } from "lucide-react";

interface PaginationControlsProps {
  page: number;
  totalPages: number;
  total: number;
  onPrev: () => void;
  onNext: () => void;
}

export function PaginationControls({ page, totalPages, total, onPrev, onNext }: PaginationControlsProps) {
  const safeTotalPages = Math.max(totalPages, 1);

  return (
    <div className="mt-4 flex flex-col gap-3 border-t border-app-border pt-4 sm:flex-row sm:items-center sm:justify-between">
      <p className="text-[12px] text-app-muted">
        Página <span className="font-semibold text-app-text">{page}</span> de{" "}
        <span className="font-semibold text-app-text">{safeTotalPages}</span>
        <span className="mx-1.5 text-slate-300">·</span>
        {total.toLocaleString("es-BO")} registros
      </p>
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={onPrev}
          disabled={page <= 1}
          className="app-btn app-btn-secondary h-8 px-2.5 text-[12px]"
        >
          <ChevronLeft size={14} />
          Anterior
        </button>
        <button
          type="button"
          onClick={onNext}
          disabled={page >= totalPages || totalPages === 0}
          className="app-btn app-btn-primary h-8 px-2.5 text-[12px]"
        >
          Siguiente
          <ChevronRight size={14} />
        </button>
      </div>
    </div>
  );
}
