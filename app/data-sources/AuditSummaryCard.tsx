import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

export default function AuditSummaryCard({ label, value, description, icon: Icon, date = false }: {
  label: string;
  value: ReactNode;
  description: string;
  icon: LucideIcon;
  date?: boolean;
}) {
  return <article className={date ? "audit-summary-date" : undefined}>
    <div className="sales-margin-kpi-head"><small>{label}</small><Icon aria-hidden="true" /></div>
    <div className="sales-margin-kpi-value"><b>{value}</b></div>
    <div className="sales-margin-kpi-variation"><small>{description}</small></div>
  </article>;
}
