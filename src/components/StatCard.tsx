interface TrendProps {
  value: number;
  label?: string;
}

interface StatCardProps {
  label: string;
  value: number | string;
  icon: JSX.Element;
  className?: string;
  progress?: number;
  trend?: TrendProps;
}

export function StatCard({ label, value, icon, className, progress, trend }: StatCardProps) {
  const isPositiveTrend = trend ? trend.value >= 0 : false;
  const trendSign = isPositiveTrend ? "+" : "";

  return (
    <div className={`sc-card${className ? ` ${className}` : ""}`}>
      <div className="sc-body">
        <span className="sc-label">{label}</span>
        <div className="sc-value-row">
          <p className="sc-value">
            {typeof value === "number" ? value.toLocaleString("es-BO") : value}
          </p>
          <div className="sc-icon" aria-hidden="true">{icon}</div>
        </div>

        {trend && (
          <div className={`sc-trend${isPositiveTrend ? " sc-trend--up" : " sc-trend--down"}`}>
            <span className="sc-trend-badge">
              {isPositiveTrend ? "↑" : "↓"} {trendSign}{Math.abs(trend.value)}%
            </span>
            {trend.label && <span className="sc-trend-label">{trend.label}</span>}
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
