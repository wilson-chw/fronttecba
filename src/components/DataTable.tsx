import { useEffect, useRef, useState } from "react";
import { ChevronUp, ChevronDown, ChevronsUpDown, Search, X, ChevronLeft, ChevronRight } from "lucide-react";

// ── tipos ─────────────────────────────────────────────────────────────────────

export type SortDir = "asc" | "desc" | null;

export interface ColDef<T> {
  key: string;
  label: string;
  sortable?: boolean;
  width?: string;
  render?: (row: T) => React.ReactNode;
}

export interface DataTableProps<T> {
  cols: ColDef<T>[];
  rows: T[];
  keyField: keyof T;
  // paginación
  page: number;
  totalPages: number;
  total: number;
  onPageChange: (p: number) => void;
  // tamaño de página
  pageSize?: number;
  onPageSizeChange?: (size: number) => void;
  // búsqueda
  searchValue?: string;
  searchPlaceholder?: string;
  onSearch?: (val: string) => void;
  // ordenamiento
  sortKey?: string | null;
  sortDir?: SortDir;
  onSort?: (key: string) => void;
  // estado
  loading?: boolean;
  emptyMessage?: string;
  // acciones opcionales por fila
  actions?: (row: T) => React.ReactNode;
}

const PRIMARY   = "#dc661f";
const PAGE_SIZES = [10, 15, 20, 50, 0] as const; // 0 = Todos

// ── íconos de orden ───────────────────────────────────────────────────────────
function SortIcon({ dir }: { dir: SortDir }) {
  if (dir === "asc")  return <ChevronUp  size={13} style={{ color: PRIMARY }} />;
  if (dir === "desc") return <ChevronDown size={13} style={{ color: PRIMARY }} />;
  return <ChevronsUpDown size={13} style={{ color: "#cbd5e1" }} />;
}

// ── componente ────────────────────────────────────────────────────────────────
export function DataTable<T>({
  cols, rows, keyField,
  page, totalPages, total, onPageChange,
  pageSize = 20, onPageSizeChange,
  searchValue = "", searchPlaceholder = "Buscar...", onSearch,
  sortKey = null, sortDir = null, onSort,
  loading = false,
  emptyMessage = "No hay registros.",
  actions,
}: DataTableProps<T>) {

  const [inputVal, setInputVal] = useState(searchValue);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => { setInputVal(searchValue); }, [searchValue]);

  const handleInput = (val: string) => {
    setInputVal(val);
    if (!onSearch) return;
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => { onSearch(val); }, 350);
  };

  const clearSearch = () => { setInputVal(""); onSearch?.(""); };

  const effectiveSize = pageSize === 0 ? total : pageSize;
  const from = total === 0 ? 0 : (page - 1) * effectiveSize + 1;
  const to   = Math.min(page * effectiveSize, total);

  const colCount = cols.length + (actions ? 1 : 0);

  return (
    <div>
      {/* ── barra superior: búsqueda + selector de límite ── */}
      <div style={{
        marginBottom: 14,
        display: "flex",
        alignItems: "center",
        flexWrap: "wrap",
        gap: 10,
      }}>
        {/* búsqueda */}
        {onSearch && (
          <div style={{ position: "relative", flex: "1 1 180px", minWidth: 0, maxWidth: 360 }}>
            <Search
              size={14}
              style={{ position: "absolute", left: 12, top: "50%",
                transform: "translateY(-50%)", color: "#94a3b8", pointerEvents: "none" }}
            />
            <input
              value={inputVal}
              onChange={(e) => handleInput(e.target.value)}
              onKeyDown={(e) => { if (e.key === "Enter") onSearch(inputVal); }}
              placeholder={searchPlaceholder}
              style={{
                width: "100%", padding: "9px 36px 9px 34px",
                borderRadius: 10, fontSize: 13,
                border: "1px solid #e2e8f0", outline: "none",
                background: "#fff", color: "#0f172a", boxSizing: "border-box",
              }}
            />
            {inputVal && (
              <button
                type="button" onClick={clearSearch}
                style={{ position: "absolute", right: 10, top: "50%",
                  transform: "translateY(-50%)", background: "none",
                  border: "none", cursor: "pointer", color: "#94a3b8",
                  lineHeight: 0, padding: 2 }}
              >
                <X size={13} />
              </button>
            )}
          </div>
        )}

        {/* contador */}
        {onSearch && (
          <span style={{ fontSize: 12, color: "#94a3b8", whiteSpace: "nowrap", flexShrink: 0 }}>
            {loading ? "Buscando..." : `${total} resultado${total !== 1 ? "s" : ""}`}
          </span>
        )}

        {/* selector de tamaño de página */}
        {onPageSizeChange && (
          <div style={{ display: "flex", alignItems: "center", gap: 6, marginLeft: "auto", flexShrink: 0 }}>
            <span style={{ fontSize: 12, color: "#94a3b8", whiteSpace: "nowrap" }}>Mostrar</span>
            <select
              value={pageSize}
              onChange={(e) => {
                const val = Number(e.target.value);
                onPageSizeChange(val);
                onPageChange(1);
              }}
              style={{
                padding: "5px 28px 5px 10px",
                borderRadius: 8, fontSize: 13, fontWeight: 600,
                border: "1px solid #e2e8f0", outline: "none",
                background: "#fff", color: "#334155", cursor: "pointer",
                appearance: "none",
                backgroundImage: `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 24 24' fill='none' stroke='%2394a3b8' stroke-width='2'%3E%3Cpath d='M6 9l6 6 6-6'/%3E%3C/svg%3E")`,
                backgroundRepeat: "no-repeat",
                backgroundPosition: "right 8px center",
              }}
            >
              {PAGE_SIZES.map((s) => (
                <option key={s} value={s}>
                  {s === 0 ? "Todos" : s}
                </option>
              ))}
            </select>
            <span style={{ fontSize: 12, color: "#94a3b8", whiteSpace: "nowrap" }}>por página</span>
          </div>
        )}
      </div>

      {/* ── tabla ── */}
      <div style={{ overflowX: "auto", WebkitOverflowScrolling: "touch" }}>
        <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13, minWidth: 480 }}>
          <thead>
            <tr style={{ background: "#f8fafc", borderBottom: "2px solid #e2e8f0" }}>
              {cols.map((col) => (
                <th
                  key={col.key}
                  style={{
                    padding: "11px 12px", textAlign: "left",
                    fontSize: 10, fontWeight: 800,
                    letterSpacing: "0.15em", textTransform: "uppercase",
                    color: sortKey === col.key ? PRIMARY : "#64748b",
                    whiteSpace: "nowrap", width: col.width,
                    cursor: col.sortable && onSort ? "pointer" : "default",
                    userSelect: "none",
                  }}
                  onClick={() => col.sortable && onSort && onSort(col.key)}
                >
                  <span style={{ display: "inline-flex", alignItems: "center", gap: 4 }}>
                    {col.label}
                    {col.sortable && onSort && (
                      <SortIcon dir={sortKey === col.key ? sortDir : null} />
                    )}
                  </span>
                </th>
              ))}
              {actions && (
                <th style={{ padding: "11px 12px", fontSize: 10, fontWeight: 800,
                  letterSpacing: "0.15em", textTransform: "uppercase",
                  color: "#64748b", textAlign: "right", whiteSpace: "nowrap" }}>
                  Acciones
                </th>
              )}
            </tr>
          </thead>
          <tbody>
            {loading && (
              <tr>
                <td colSpan={colCount}
                  style={{ padding: "32px 16px", textAlign: "center", color: "#94a3b8", fontSize: 13 }}>
                  Cargando...
                </td>
              </tr>
            )}
            {!loading && rows.length === 0 && (
              <tr>
                <td colSpan={colCount}
                  style={{ padding: "32px 16px", textAlign: "center", color: "#94a3b8", fontSize: 13 }}>
                  {emptyMessage}
                </td>
              </tr>
            )}
            {!loading && rows.map((row, idx) => (
              <tr
                key={String(row[keyField])}
                style={{
                  background: idx % 2 === 0 ? "#fff" : "#f8fafc",
                  borderBottom: "1px solid #f1f5f9",
                  transition: "background 0.1s",
                }}
                onMouseEnter={(e) => (e.currentTarget.style.background = "#fff7f0")}
                onMouseLeave={(e) => (e.currentTarget.style.background = idx % 2 === 0 ? "#fff" : "#f8fafc")}
              >
                {cols.map((col) => (
                  <td key={col.key} style={{ padding: "10px 12px", color: "#334155" }}>
                    {col.render
                      ? col.render(row)
                      : String((row as Record<string, unknown>)[col.key] ?? "—")}
                  </td>
                ))}
                {actions && (
                  <td style={{ padding: "10px 12px", textAlign: "right" }}>
                    {actions(row)}
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* ── footer: contador + paginación ── */}
      {totalPages > 0 && (
        <div style={{
          marginTop: 14,
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          flexWrap: "wrap",
          gap: 8,
        }}>
          <span style={{ fontSize: 12, color: "#94a3b8", flexShrink: 0 }}>
            {total === 0
              ? "Sin resultados"
              : pageSize === 0
                ? `Mostrando todos (${total})`
                : `${from}–${to} de ${total}`}
          </span>

          {/* botones de página — se ocultan si "Todos" */}
          {pageSize !== 0 && (
            <div style={{ display: "flex", alignItems: "center", gap: 4, flexWrap: "wrap" }}>
              <PageBtn onClick={() => onPageChange(1)}         disabled={page <= 1}           label="«" />
              <PageBtn onClick={() => onPageChange(page - 1)} disabled={page <= 1}           icon={<ChevronLeft  size={14} />} />

              {buildPageNumbers(page, totalPages).map((p, i) =>
                p === "…" ? (
                  <span key={`ell-${i}`} style={{ padding: "0 2px", color: "#94a3b8", fontSize: 13 }}>…</span>
                ) : (
                  <PageBtn
                    key={p}
                    onClick={() => onPageChange(Number(p))}
                    active={p === page}
                    label={String(p)}
                  />
                )
              )}

              <PageBtn onClick={() => onPageChange(page + 1)} disabled={page >= totalPages} icon={<ChevronRight size={14} />} />
              <PageBtn onClick={() => onPageChange(totalPages)} disabled={page >= totalPages} label="»" />
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// ── botón de página ───────────────────────────────────────────────────────────
function PageBtn({
  onClick, disabled = false, active = false, label, icon,
}: {
  onClick: () => void;
  disabled?: boolean;
  active?: boolean;
  label?: string;
  icon?: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      style={{
        minWidth: 30, height: 30, padding: "0 7px",
        borderRadius: 8, fontSize: 13, fontWeight: active ? 800 : 500,
        border: active ? `2px solid ${PRIMARY}` : "1px solid #e2e8f0",
        background: active ? "#fff7f0" : disabled ? "#f8fafc" : "#fff",
        color: active ? PRIMARY : disabled ? "#cbd5e1" : "#334155",
        cursor: disabled ? "not-allowed" : "pointer",
        display: "inline-flex", alignItems: "center", justifyContent: "center",
        transition: "all 0.1s",
      }}
    >
      {icon ?? label}
    </button>
  );
}

// ── generar números de página con ellipsis ────────────────────────────────────
function buildPageNumbers(current: number, total: number): (number | "…")[] {
  if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1);
  const pages: (number | "…")[] = [];
  pages.push(1);
  if (current > 3) pages.push("…");
  for (let p = Math.max(2, current - 1); p <= Math.min(total - 1, current + 1); p++) {
    pages.push(p);
  }
  if (current < total - 2) pages.push("…");
  pages.push(total);
  return pages;
}