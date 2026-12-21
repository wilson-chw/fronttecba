import { useEffect, useRef, useState } from "react";
import { Check, ChevronDown } from "lucide-react";

export interface MultiSelectOption {
  id: string | number;
  label: string;
}

interface MultiSelectDropdownProps {
  options: MultiSelectOption[];
  selected: (string | number)[];
  onChange: (next: (string | number)[]) => void;
  placeholder: string;
  disabled?: boolean;
  title?: string;
}

export function MultiSelectDropdown({
  options,
  selected,
  onChange,
  placeholder,
  disabled = false,
  title = "Seleccionar (1 o más)",
}: MultiSelectDropdownProps) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const labelText =
    selected.length === 0
      ? placeholder
      : selected.length === 1
        ? options.find((o) => o.id === selected[0])?.label || "1 seleccionado"
        : `${selected.length} seleccionados`;

  const toggle = (id: string | number) => {
    onChange(
      selected.includes(id)
        ? selected.filter((x) => x !== id)
        : [...selected, id]
    );
  };

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        disabled={disabled}
        onClick={() => setOpen((o) => !o)}
        className="flex w-full items-center justify-between rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:bg-slate-100 disabled:text-slate-400 cursor-pointer disabled:cursor-not-allowed"
      >
        <span className="truncate">{labelText}</span>
        <ChevronDown className="h-3.5 w-3.5 shrink-0 text-slate-400 ml-1" />
      </button>

      {open && !disabled && (
        <div className="absolute left-0 z-40 mt-1.5 w-64 rounded-2xl border border-slate-200 bg-white p-3 shadow-xl">
          <div className="mb-2 flex items-center justify-between border-b border-slate-100 pb-2">
            <span className="text-[11px] font-black uppercase tracking-wider text-slate-500">
              {title}
            </span>
            <div className="flex items-center gap-2 text-[11px] font-bold">
              <button
                type="button"
                onClick={() => onChange(options.map((o) => o.id))}
                className="text-[#dc661f] hover:underline cursor-pointer"
              >
                Todos
              </button>
              <span className="text-slate-300">|</span>
              <button
                type="button"
                onClick={() => onChange([])}
                className="text-slate-500 hover:underline cursor-pointer"
              >
                Limpiar
              </button>
            </div>
          </div>

          <div className="max-h-52 space-y-1 overflow-y-auto">
            {options.length === 0 ? (
              <p className="py-3 text-center text-xs text-slate-400">Sin opciones disponibles</p>
            ) : (
              options.map((opt) => {
                const checked = selected.includes(opt.id);
                return (
                  <button
                    key={String(opt.id)}
                    type="button"
                    onClick={() => toggle(opt.id)}
                    className={`flex w-full items-center justify-between rounded-xl px-2.5 py-1.5 text-left text-xs font-bold cursor-pointer ${
                      checked
                        ? "bg-orange-50 text-orange-800"
                        : "text-slate-600 hover:bg-slate-50"
                    }`}
                  >
                    <span className="truncate">{opt.label}</span>
                    <span
                      className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border ${
                        checked
                          ? "border-[#dc661f] bg-[#dc661f] text-white"
                          : "border-slate-300 bg-white"
                      }`}
                    >
                      {checked && <Check className="h-3 w-3" />}
                    </span>
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}
