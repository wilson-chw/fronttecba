import type { ReactNode } from "react";

interface TrendProps {
  value: number;
  label?: string;
}

interface StatCardProps {
  label: string;
  value: number | string;
  icon: ReactNode;
  className?: string;
  sublabel?: string;
  progress?: number;
  trend?: TrendProps;
}

export function StatCard({ label, value, icon, className, sublabel, progress, trend }: StatCardProps) {
  const isPositiveTrend = trend ? trend.value >= 0 : false;
  const trendSign = isPositiveTrend ? "" : "";

  return (
    <div className={`sc-card${className ? ` ${className}` : ""}`}>
      <div className="sc-body">
        <span className="sc-label">{label}</span>
        <div className="sc-value-row">
          <div className="sc-value-group">
            <p className="sc-value">
              {typeof value === "number" ? value.toLocaleString("es-BO") : value}
            </p>
            {trend !== undefined && (
              <span className={`sc-trend-badge ${isPositiveTrend ? "sc-trend--up" : "sc-trend--down"}`}>
                {isPositiveTrend ? "↑" : "↓"} {trendSign}{Math.abs(trend.value).toFixed(1)}%
              </span>
            )}
          </div>
          <div className="sc-icon" aria-hidden="true">{icon}</div>
        </div>

        {sublabel && (
          <p className="sc-sublabel">{sublabel}</p>
        )}

        {trend?.label && !sublabel && (
          <div className={`sc-trend${isPositiveTrend ? " sc-trend--up" : " sc-trend--down"}`}>
            <span className="sc-trend-label">{trend.label}</span>
          </div>
        )}
      </div>

      {progress !== undefined && (
        <div className="sc-progress">
          <div className="sc-progress-track">
            <div
              className="sc-progress-fill"
              style={{ width: `${Math.min(Math.max(progress, 0), 100)}%` }}
            />
          </div>
          <span className="sc-progress-value">{progress}%</span>
        </div>
      )}
    </div>
  );
}
