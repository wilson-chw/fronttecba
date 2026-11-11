import { useState, useRef, useEffect } from "react";

export interface ComboboxOption {
  value: string | number;
  label: string;
}

interface Props {
  options: ComboboxOption[];
  value: string | number | null | undefined;
  onChange: (value: string | number | null) => void;
  placeholder?: string;
  disabled?: boolean;
  required?: boolean;
  hasError?: boolean;
  /** Después de seleccionar una opción, avanza el foco al siguiente campo del formulario */
  advanceOnSelect?: boolean;
}

export function Combobox({
  options, value, onChange,
  placeholder = "Buscar...",
  disabled = false, required = false, hasError = false,
  advanceOnSelect = false,
}: Props) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [highlighted, setHighlighted] = useState(0);
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const selected = options.find(o => String(o.value) === String(value ?? "")) ?? null;
  const displayValue = open ? query : (selected?.label ?? "");

  const filtered = query.trim()
    ? options.filter(o => o.label.toLowerCase().includes(query.toLowerCase().trim()))
    : options;

  useEffect(() => { setHighlighted(0); }, [query]);

  useEffect(() => {
    const onDown = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
        setQuery("");
      }
    };
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, []);

  const advance = () => {
    if (!advanceOnSelect) return;
    setTimeout(() => {
      const form = inputRef.current?.closest("form");
      if (!form) return;
      const inputs = Array.from(form.querySelectorAll<HTMLElement>(
        'input:not([disabled]):not([type="hidden"]):not([readonly]):not([type="radio"]):not([type="file"]), select:not([disabled]), textarea:not([disabled])'
      ));
      const idx = inputs.indexOf(inputRef.current!);
      if (idx >= 0 && idx < inputs.length - 1) inputs[idx + 1].focus();
    }, 0);
  };

  const handleFocus = () => {
    if (!disabled) { setOpen(true); setQuery(""); }
  };

  const handleInput = (e: React.ChangeEvent<HTMLInputElement>) => {
    setQuery(e.target.value);
    setOpen(true);
  };

  const handleSelect = (opt: ComboboxOption) => {
    onChange(opt.value);
    setOpen(false);
    setQuery("");
    advance();
  };

  const handleClear = (e: React.MouseEvent) => {
    e.stopPropagation();
    onChange(null);
    setQuery("");
    setOpen(false);
    inputRef.current?.focus();
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      if (!open) { setOpen(true); return; }
      setHighlighted(h => Math.min(h + 1, filtered.length - 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setHighlighted(h => Math.max(h - 1, 0));
    } else if (e.key === "Enter") {
      e.preventDefault();
      if (open && filtered.length > 0) {
        handleSelect(filtered[highlighted] ?? filtered[0]);
      } else if (!open && value != null && value !== "") {
        // Already has a value, just advance
        advance();
      } else {
        setOpen(true);
      }
    } else if (e.key === "Escape") {
      setOpen(false);
      setQuery("");
    } else if (e.key === "Tab") {
      setOpen(false);
      setQuery("");
    }
  };

  const borderColor = hasError ? "#e24b4a" : open ? "#dc661f" : "#cbd5e1";
  const shadow = hasError
    ? "0 0 0 3px rgba(226,75,74,0.1)"
    : open ? "0 0 0 3px rgba(220,102,31,0.1)" : "none";

  return (
    <div ref={containerRef} style={{ position: "relative" }}>
      <div style={{ position: "relative" }}>
        <input
          ref={inputRef}
          value={displayValue}
          onChange={handleInput}
          onFocus={handleFocus}
          onKeyDown={handleKeyDown}
          placeholder={placeholder}
          disabled={disabled}
          required={required && !value}
          style={{
            width: "100%", padding: "8px 28px 8px 11px", fontSize: 13,
            border: `1px solid ${borderColor}`, borderRadius: 8, outline: "none",
            background: disabled ? "#f1f5f9" : "#f8fafc", color: "#0f172a",
            boxSizing: "border-box", cursor: disabled ? "not-allowed" : "text",
            transition: "border-color 0.15s, box-shadow 0.15s",
            boxShadow: shadow,
          }}
        />
        {value != null && value !== "" && !disabled ? (
          <button
            type="button"
            onMouseDown={handleClear}
            style={{ position: "absolute", right: 8, top: "50%", transform: "translateY(-50%)", background: "none", border: "none", cursor: "pointer", color: "#94a3b8", fontSize: 16, padding: 0, lineHeight: 1 }}
            aria-label="Limpiar"
          >×</button>
        ) : (
          <span style={{ position: "absolute", right: 9, top: "50%", transform: "translateY(-50%)", color: "#94a3b8", fontSize: 10, pointerEvents: "none" }}>▾</span>
        )}
      </div>

      {open && (
        <div style={{
          position: "absolute", top: "calc(100% + 3px)", left: 0, right: 0, zIndex: 100,
          background: "#fff", border: "1px solid #e2e8f0", borderRadius: 8,
          boxShadow: "0 8px 24px rgba(0,0,0,0.1)", maxHeight: 220, overflowY: "auto",
        }}>
          {filtered.length === 0 ? (
            <div style={{ padding: "10px 12px", fontSize: 12, color: "#94a3b8", fontStyle: "italic" }}>
              Sin resultados para "{query}"
            </div>
          ) : (
            filtered.map((opt, i) => {
              const isSelected = String(opt.value) === String(value ?? "");
              const isHighlighted = i === highlighted;
              return (
                <div
                  key={opt.value}
                  onMouseDown={() => handleSelect(opt)}
                  onMouseEnter={() => setHighlighted(i)}
                  style={{
                    padding: "9px 12px", fontSize: 13, cursor: "pointer",
                    background: isSelected ? "#fff7f0" : isHighlighted ? "#f8fafc" : "#fff",
                    color: isSelected ? "#dc661f" : "#0f172a",
                    fontWeight: isSelected ? 700 : 400,
                    borderBottom: "1px solid #f8fafc",
                    outline: isHighlighted && !isSelected ? "1px solid #fed7aa" : "none",
                    outlineOffset: -1,
                  }}
                >
                  {opt.label}
                  {isSelected && <span style={{ float: "right", fontSize: 11 }}>✓</span>}
                </div>
              );
            })
          )}
        </div>
      )}
    </div>
  );
}
