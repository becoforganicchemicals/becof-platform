import type { ReactNode } from "react";
import { motion } from "framer-motion";
import { cn } from "@/lib/utils";

type Props = {
  /** Optional trail above the eyebrow, e.g. "Crop guides / Maize". */
  breadcrumb?: ReactNode;
  /** Small spaced capitals above the title, e.g. "Our products". */
  eyebrow?: string;
  title: ReactNode;
  description?: ReactNode;
  /** Buttons, a search box or other controls under the intro. */
  children?: ReactNode;
  align?: "left" | "center";
  className?: string;
};

/**
 * The one header for public pages: a soft band with an eyebrow, a serif
 * title and an intro, styled after the company's documents. Full container
 * width; only the intro text is narrowed for line length.
 */
export const PageHeader = ({ breadcrumb, eyebrow, title, description, children, align = "left", className }: Props) => {
  const center = align === "center";
  return (
    <section className={cn("border-b border-border bg-muted/50 py-12 md:py-16", className)}>
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4 }}
        className={cn("container", center && "text-center")}
      >
        {breadcrumb && <nav aria-label="Breadcrumb" className="mb-4 text-sm text-muted-foreground">{breadcrumb}</nav>}
        {eyebrow && <p className="eyebrow mb-3">{eyebrow}</p>}
        <h1 className="text-4xl md:text-5xl font-bold leading-tight text-primary">{title}</h1>
        {description && (
          <p className={cn("mt-4 max-w-2xl text-lg leading-relaxed text-muted-foreground", center && "mx-auto")}>
            {description}
          </p>
        )}
        {children && <div className="mt-6">{children}</div>}
      </motion.div>
    </section>
  );
};

export default PageHeader;
