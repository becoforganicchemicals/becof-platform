import type { ElementType, ReactNode } from "react";
import { cn } from "@/lib/utils";
import { statusLabel, statusTone, TONE_CLASSES, type StatusTone } from "@/lib/status";

type Props = {
  /** A status value such as "pending" or "out_for_delivery"; sets tone and label. */
  status?: string | null;
  /** Override the tone picked from `status`. */
  tone?: StatusTone;
  /** Override the label derived from `status`. */
  children?: ReactNode;
  icon?: ElementType;
  className?: string;
};

/** The one status pill used across the site. */
export const StatusBadge = ({ status, tone, children, icon: Icon, className }: Props) => (
  <span
    className={cn(
      "inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-bold whitespace-nowrap",
      TONE_CLASSES[tone ?? statusTone(status)],
      className,
    )}
  >
    {Icon && <Icon className="h-3 w-3" aria-hidden />}
    {children ?? statusLabel(status)}
  </span>
);

export default StatusBadge;
