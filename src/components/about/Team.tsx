import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { ArrowUpRight, ChevronDown } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import type { Founder, PersonLink, TeamMember } from "@/lib/team";

const LinkPills = ({ links }: { links: PersonLink[] }) =>
  links.length === 0 ? null : (
    <div className="flex flex-wrap gap-3">
      {links.map((l) => (
        <a
          key={l.href}
          href={l.href}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 rounded-full border border-border px-4 py-2 text-sm font-medium hover:border-primary hover:text-primary transition-colors"
        >
          {l.label}
          <ArrowUpRight className="h-4 w-4" />
        </a>
      ))}
    </div>
  );

/** Featured, full-width founder profile with a "Read more" toggle. */
export const FounderProfile = ({ founder, index }: { founder: Founder; index: number }) => {
  const [open, setOpen] = useState(false);
  const flip = index % 2 === 1;
  const moreId = `founder-more-${index}`;

  return (
    <motion.article
      initial={{ opacity: 0, y: 30 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-80px" }}
      transition={{ duration: 0.6 }}
      className="grid gap-10 lg:grid-cols-12 lg:gap-16 items-center"
    >
      {/* Portrait */}
      <div className={`relative lg:col-span-5 min-w-0 ${flip ? "lg:order-2" : ""}`}>
        <div
          aria-hidden
          className={`absolute inset-0 rounded-3xl bg-primary/15 translate-y-4 ${flip ? "-translate-x-4" : "translate-x-4"}`}
        />
        <img
          src={founder.image}
          alt={`Portrait of ${founder.name}, ${founder.role}`}
          loading="lazy"
          className="relative w-full aspect-[4/5] rounded-3xl object-cover object-top shadow-lg"
        />
      </div>

      {/* Story */}
      <div className={`lg:col-span-7 min-w-0 ${flip ? "lg:order-1" : ""}`}>
        <span className="block text-6xl md:text-7xl font-bold text-primary/15 leading-none mb-4 select-none">
          0{index + 1}
        </span>
        <p className="eyebrow mb-2">
          {founder.role}
        </p>
        <h3 className="text-3xl md:text-4xl font-bold mb-6">{founder.name}</h3>

        <div className="space-y-4 text-muted-foreground leading-relaxed text-lg">
          {founder.summary.map((p) => (
            <p key={p.slice(0, 24)}>{p}</p>
          ))}

          <AnimatePresence initial={false}>
            {open && (
              <motion.div
                id={moreId}
                key="more"
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: "auto", opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                transition={{ duration: 0.3 }}
                className="overflow-hidden space-y-4"
              >
                {founder.more.map((p) => (
                  <p key={p.slice(0, 24)}>{p}</p>
                ))}
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {founder.more.length > 0 && (
          <button
            type="button"
            onClick={() => setOpen((o) => !o)}
            aria-expanded={open}
            aria-controls={moreId}
            className="mt-4 inline-flex items-center gap-1 text-sm font-semibold text-primary hover:underline underline-offset-4"
          >
            {open ? "Show less" : `Read ${founder.name.split(" ")[0]}'s full story`}
            <ChevronDown className={`h-4 w-4 transition-transform ${open ? "rotate-180" : ""}`} />
          </button>
        )}

        {founder.highlights.length > 0 && (
          <ul className="mt-8 grid gap-3 sm:grid-cols-2 border-t border-border pt-6">
            {founder.highlights.map((h) => (
              <li key={h} className="flex gap-3 text-sm">
                <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-primary" />
                <span>{h}</span>
              </li>
            ))}
          </ul>
        )}

        {founder.links.length > 0 && (
          <div className="mt-8">
            <LinkPills links={founder.links} />
          </div>
        )}
      </div>
    </motion.article>
  );
};

/** Compact card grid for the wider team; each card opens the full bio. */
export const TeamGrid = ({ members }: { members: TeamMember[] }) => (
  <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
    {members.map((m, i) => (
      <Dialog key={m.name}>
        <DialogTrigger asChild>
          <motion.button
            type="button"
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ delay: i * 0.08 }}
            className="group text-left min-w-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary rounded-2xl"
          >
            <div className="overflow-hidden rounded-2xl mb-4">
              <img
                src={m.image}
                alt={`Portrait of ${m.name}, ${m.role}`}
                loading="lazy"
                className="w-full aspect-[4/5] object-cover object-top transition-transform duration-500 group-hover:scale-105"
              />
            </div>
            <h3 className="text-lg font-semibold">{m.name}</h3>
            <p className="text-sm font-medium text-secondary mb-2">{m.role}</p>
            <p className="text-sm text-muted-foreground leading-relaxed">{m.summary}</p>
            <span className="mt-3 inline-flex items-center gap-1 text-sm font-semibold text-primary group-hover:underline underline-offset-4">
              Read bio <ArrowUpRight className="h-4 w-4" />
            </span>
          </motion.button>
        </DialogTrigger>

        <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
          <div className="grid gap-6 sm:grid-cols-[12rem_minmax(0,1fr)]">
            <img
              src={m.image}
              alt=""
              className="w-full aspect-[4/5] rounded-xl object-cover object-top"
            />
            <div className="min-w-0">
              <p className="eyebrow mb-1">
                {m.role}
              </p>
              <DialogTitle className="text-2xl font-bold mb-4">{m.name}</DialogTitle>
              <DialogDescription asChild>
                <div className="space-y-3 text-muted-foreground leading-relaxed">
                  {m.bio.map((p) => (
                    <p key={p.slice(0, 24)}>{p}</p>
                  ))}
                </div>
              </DialogDescription>
              {m.links && m.links.length > 0 && (
                <div className="mt-6">
                  <LinkPills links={m.links} />
                </div>
              )}
            </div>
          </div>
        </DialogContent>
      </Dialog>
    ))}
  </div>
);
