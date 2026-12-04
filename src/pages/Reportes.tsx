import { useState } from "react";
import { LayoutDashboard } from "lucide-react";
import { PageHeader } from "../components/PageHeader";
import { DashboardAcademico } from "../components/DashboardAcademico";

const PRIMARY = "#dc661f";
const SPIN = "@keyframes spin { from { transform:rotate(0deg) } to { transform:rotate(360deg) } }";

type Tab = "dashboard" | "comparativa";

const TABS: { key: Tab; label: string }[] = [
  { key: "dashboard", label: "Dashboard académico" },
  { key: "comparativa", label: "Comparativa" },
];

export function ReportesPage() {
  const [tab, setTab] = useState<Tab>("dashboard");

  return (
    <section>
      <style>{SPIN}</style>
      <PageHeader
        eyebrow="Dirección"
        title="Reportes institucionales"
        description="Dashboard académico: análisis de matrícula, retención, deserción y nóminas oficiales."
      />

      <div style={{ display: "flex", gap: 6, marginBottom: 24, flexWrap: "wrap" }}>
        {TABS.map(({ key, label }) => {
          const active = tab === key;
          return (
            <button
              key={key}
              type="button"
              onClick={() => setTab(key)}
              style={{
                display: "flex",
                alignItems: "center",
                gap: 7,
                padding: "9px 18px",
                borderRadius: 12,
                fontSize: 13,
                fontWeight: 700,
                border: "none",
                cursor: "pointer",
                background: active ? PRIMARY : "#f1f5f9",
                color: active ? "#fff" : "#475569",
                transition: "all 0.15s",
              }}
            >
              <LayoutDashboard size={14} />
              {label}
            </button>
          );
        })}
      </div>

      {tab === "dashboard" && <DashboardAcademico modo="dashboard" />}
      {tab === "comparativa" && <DashboardAcademico modo="comparativa" />}
    </section>
  );
}
