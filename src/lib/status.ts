// One colour per status, used everywhere a status is shown (orders, payments,
// applications, affiliates, commissions, access requests…). Render with
// <StatusBadge status="…" />. Tones map to theme tokens — see "Design system"
// in CLAUDE.md.

export type StatusTone =
  | "neutral"
  | "primary"
  | "info"
  | "warning"
  | "success"
  | "destructive"
  | "earth";

const TONE_BY_STATUS: Record<string, StatusTone> = {
  // waiting on someone
  pending: "warning",
  processing: "warning",
  awaiting_pin: "warning",
  awaiting_payment: "warning",

  // received / being looked at
  received: "info",
  reviewing: "info",
  reviewed: "info",
  new: "info",
  unread: "info",

  // accepted / paid / ready
  confirmed: "primary",
  paid: "primary",
  deposit_paid: "primary",
  payable: "primary",
  ready: "primary",
  fulfilled: "primary",
  shortlisted: "primary",

  // on the road
  dispatched: "earth",
  out_for_delivery: "earth",

  // done, positive
  delivered: "success",
  completed: "success",
  approved: "success",
  hired: "success",
  active: "success",
  published: "success",
  success: "success",

  // done, negative
  cancelled: "destructive",
  rejected: "destructive",
  denied: "destructive",
  failed: "destructive",

  // inert
  refunded: "neutral",
  suspended: "neutral",
  void: "neutral",
  inactive: "neutral",
  draft: "neutral",
  archived: "neutral",
};

export const statusTone = (status: string | null | undefined): StatusTone =>
  TONE_BY_STATUS[(status ?? "").toLowerCase()] ?? "neutral";

/** "out_for_delivery" → "Out for delivery" */
export const statusLabel = (status: string | null | undefined): string => {
  const s = (status ?? "").replace(/_/g, " ").trim();
  return s ? s.charAt(0).toUpperCase() + s.slice(1) : "Unknown";
};

export const TONE_CLASSES: Record<StatusTone, string> = {
  neutral: "bg-muted text-muted-foreground border-border",
  primary: "bg-primary/10 text-primary border-primary/20",
  info: "bg-info/10 text-info border-info/20",
  warning: "bg-warning/10 text-warning border-warning/20",
  success: "bg-success/10 text-success border-success/20",
  destructive: "bg-destructive/10 text-destructive border-destructive/20",
  earth: "bg-earth/10 text-earth border-earth/20",
};
