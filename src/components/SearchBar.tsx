interface SearchBarProps {
  value: string;
  onChange: (value: string) => void;
  onSearch: () => void;
  placeholder?: string;
}

export function SearchBar({ value, onChange, onSearch, placeholder = "Buscar por nombre, código o CI" }: SearchBarProps) {
  return (
    <div style={{ display: "flex", gap: 10, marginBottom: 20, flexWrap: "wrap" }}>
      <input
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e) => { if (e.key === "Enter") onSearch(); }}
        placeholder={placeholder}
        style={{
          flex: "1 1 200px",
          padding: "10px 14px",
          borderRadius: 10,
          border: "1.5px solid #e2e8f0",
          background: "#f8fafc",
          fontSize: 13,
          color: "#0f172a",
          outline: "none",
          transition: "border-color 0.15s, background 0.15s, box-shadow 0.15s",
        }}
        onFocus={(e) => {
          e.currentTarget.style.borderColor = "#dc661f";
          e.currentTarget.style.background = "#ffffff";
          e.currentTarget.style.boxShadow = "0 0 0 3px rgba(220,102,31,0.1)";
        }}
        onBlur={(e) => {
          e.currentTarget.style.borderColor = "#e2e8f0";
          e.currentTarget.style.background = "#f8fafc";
          e.currentTarget.style.boxShadow = "none";
        }}
      />
      <button
        type="button"
        onClick={onSearch}
        style={{
          padding: "10px 20px",
          borderRadius: 10,
          border: "none",
          background: "#dc661f",
          color: "#ffffff",
          fontSize: 13,
          fontWeight: 700,
          cursor: "pointer",
          flexShrink: 0,
          boxShadow: "0 4px 14px rgba(220,102,31,0.3)",
          transition: "background 0.15s, box-shadow 0.15s",
        }}
        onMouseEnter={(e) => {
          e.currentTarget.style.background = "#c45a1a";
          e.currentTarget.style.boxShadow = "0 4px 20px rgba(220,102,31,0.45)";
        }}
        onMouseLeave={(e) => {
          e.currentTarget.style.background = "#dc661f";
          e.currentTarget.style.boxShadow = "0 4px 14px rgba(220,102,31,0.3)";
        }}
      >
        Buscar
      </button>
    </div>
  );
}