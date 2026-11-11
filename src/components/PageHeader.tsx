import type { ReactNode } from "react";

interface PageHeaderProps {
  eyebrow: string;
  title: string;
  description: string;
  action?: ReactNode;
}

export function PageHeader({ eyebrow, title, description, action }: PageHeaderProps) {
  return (
    <header className="pg-head">
      <div>
        <p className="pg-eyebrow">{eyebrow}</p>
        <h1 className="pg-title">{title}</h1>
        <p className="pg-desc">{description}</p>
      </div>
      {action && <div className="pg-actions">{action}</div>}
    </header>
  );
}
