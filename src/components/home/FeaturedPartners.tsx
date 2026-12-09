import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import { Button } from "@/components/ui/button";
import { fetchFeaturedPartners } from "@/lib/publicData";
import { getPrerendered } from "@/lib/prerenderData";
import { Building2, ArrowRight, ExternalLink } from "lucide-react";

interface FeaturedPartner {
  id: string;
  display_name: string;
  tagline?: string | null;
  description?: string | null;
  logo_url?: string | null;
  website?: string | null;
}

// Columns follow the number of partners, so a few cards still span the
// full width (see CLAUDE.md) instead of leaving half the row empty.
const gridCols = (n: number) =>
  n <= 2 ? "sm:grid-cols-2" : n === 3 ? "sm:grid-cols-2 lg:grid-cols-3" : "sm:grid-cols-2 lg:grid-cols-4";

const containerVariants = {
  hidden: {},
  visible: { transition: { staggerChildren: 0.08 } },
};

const cardVariants = {
  hidden: { opacity: 0, y: 20 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.45 } },
};

const FeaturedPartners = () => {
  const [partners, setPartners] = useState<FeaturedPartner[]>(
    () => getPrerendered<FeaturedPartner[]>("featuredPartners") ?? []
  );

  useEffect(() => {
    // On failure, keep what's showing (pre-rendered content) — see publicData.ts
    fetchFeaturedPartners().then(setPartners).catch(() => {});
  }, []);

  if (partners.length === 0) return null;

  // Follows Shop by Crop on the same background: no top padding (see CLAUDE.md).
  return (
    <section className="pb-12 md:pb-16">
      <div className="container">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          className="text-center mb-10"
        >
          <p className="eyebrow mb-4">
            Trusted Partners
          </p>
          <h2 className="text-3xl md:text-4xl font-bold mb-4">Partners Powering Our Growth</h2>
          <p className="text-muted-foreground max-w-2xl mx-auto leading-relaxed">
            Distributors, agro-dealers, and organisations working alongside Becof to reach farmers across Kenya.
          </p>
        </motion.div>

        <motion.div
          className={`grid ${gridCols(partners.length)} gap-6`}
          variants={containerVariants}
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true }}
        >
          {partners.map((p) => (
            <motion.div
              key={p.id}
              variants={cardVariants}
              className="group bg-card rounded-2xl p-6 border border-border hover:border-primary/30 hover:shadow-lg transition-all duration-300 flex flex-col items-center text-center"
            >
              <div className="w-28 h-28 rounded-xl border border-border bg-background flex items-center justify-center overflow-hidden p-3 mb-4">
                {p.logo_url
                  ? <img src={p.logo_url} alt={p.display_name} className="max-w-full max-h-full object-contain" />
                  : <Building2 className="h-10 w-10 text-muted-foreground/40" />
                }
              </div>
              <h3 className="font-semibold text-base leading-tight">{p.display_name}</h3>
              {p.tagline && <p className="text-sm text-primary mt-1">{p.tagline}</p>}
              {p.description && <p className="text-sm text-muted-foreground mt-3 leading-relaxed line-clamp-4">{p.description}</p>}
              {p.website && (
                <a href={p.website} target="_blank" rel="noopener noreferrer"
                  className="mt-auto pt-4 inline-flex items-center gap-1 text-sm text-primary hover:underline">
                  <ExternalLink className="h-3.5 w-3.5" aria-hidden /> Visit website
                </a>
              )}
            </motion.div>
          ))}
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          className="text-center mt-10"
        >
          <Link to="/partners">
            <Button variant="outline" className="gap-2">
              View All Partners <ArrowRight className="h-4 w-4" />
            </Button>
          </Link>
        </motion.div>
      </div>
    </section>
  );
};

export default FeaturedPartners;
