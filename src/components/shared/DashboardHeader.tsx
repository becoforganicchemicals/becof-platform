import type { ChangeEvent, ElementType, ReactNode } from "react";
import { motion } from "framer-motion";
import { Camera } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Card } from "@/components/ui/card";

type Detail = { icon: ElementType; text: ReactNode };

type Props = {
  title: ReactNode;
  email?: string;
  /** Extra line under the email, e.g. the business name. */
  subtitle?: ReactNode;
  avatarSrc?: string;
  initials: string;
  onAvatarChange?: (e: ChangeEvent<HTMLInputElement>) => void;
  /** Role pill, e.g. Farmer or Distributor. */
  badge?: { icon: ElementType; label: string };
  details?: Detail[];
  /** Buttons on the right. */
  actions?: ReactNode;
};

/** Shared green header for the account and distributor dashboards. */
export const DashboardHeader = ({
  title, email, subtitle, avatarSrc, initials, onAvatarChange, badge, details = [], actions,
}: Props) => (
  <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}>
    <Card className="overflow-hidden">
      <div className="bg-primary px-6 py-8 sm:px-8">
        <div className="flex flex-col sm:flex-row sm:items-center gap-5">
          <div className="relative shrink-0 self-start sm:self-auto">
            <Avatar className="h-20 w-20 border-4 border-primary-foreground/25 shadow-sm">
              <AvatarImage src={avatarSrc} alt="" />
              <AvatarFallback className="text-2xl font-bold bg-primary-foreground/15 text-primary-foreground">
                {initials}
              </AvatarFallback>
            </Avatar>
            {onAvatarChange && (
              <label className="absolute bottom-0 right-0 flex h-7 w-7 cursor-pointer items-center justify-center rounded-full bg-primary-foreground shadow-sm focus-within:ring-2 focus-within:ring-primary-foreground focus-within:ring-offset-2 focus-within:ring-offset-primary">
                <Camera className="h-3.5 w-3.5 text-primary" aria-hidden />
                <span className="sr-only">Change profile photo</span>
                <input type="file" accept="image/*" className="sr-only" onChange={onAvatarChange} />
              </label>
            )}
          </div>

          <div className="flex-1 min-w-0 space-y-1">
            <h1 className="text-2xl font-bold leading-tight text-primary-foreground break-words">{title}</h1>
            {email && <p className="text-sm text-primary-foreground/85 break-all">{email}</p>}
            {subtitle && <div className="text-sm font-bold text-primary-foreground">{subtitle}</div>}
            {(badge || details.length > 0) && (
              <div className="flex flex-wrap items-center gap-x-3 gap-y-2 pt-1">
                {badge && (
                  <span className="inline-flex items-center gap-1 rounded-full border border-primary-foreground/30 bg-primary-foreground/15 px-2.5 py-0.5 text-xs font-bold text-primary-foreground">
                    <badge.icon className="h-3 w-3" aria-hidden />
                    {badge.label}
                  </span>
                )}
                {details.map((d, i) => (
                  <span key={i} className="inline-flex items-center gap-1 text-xs text-primary-foreground/85">
                    <d.icon className="h-3 w-3" aria-hidden />
                    {d.text}
                  </span>
                ))}
              </div>
            )}
          </div>

          {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
        </div>
      </div>
    </Card>
  </motion.div>
);

export default DashboardHeader;
