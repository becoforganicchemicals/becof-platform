import { Link, useLocation } from "react-router-dom";
import { useEffect } from "react";
import { ArrowRight, BookOpen, Home, ShoppingBag } from "lucide-react";
import Layout from "@/components/layout/Layout";
import SEO from "@/components/SEO";
import PageHeader from "@/components/shared/PageHeader";
import { Button } from "@/components/ui/button";

const SUGGESTIONS = [
  { to: "/products", label: "Shop products", desc: "Biofertilizers, biopesticides and soil amendments.", icon: ShoppingBag },
  { to: "/crops", label: "Shop by crop", desc: "See what to use, when, and how much for your farm.", icon: ArrowRight },
  { to: "/learn", label: "Learning Hub", desc: "Guides and insights for sustainable farming.", icon: BookOpen },
];

const NotFound = () => {
  const location = useLocation();

  useEffect(() => {
    console.error("404 Error: User attempted to access non-existent route:", location.pathname);
  }, [location.pathname]);

  return (
    <Layout>
      <SEO
        title="Page Not Found"
        description="The page you're looking for doesn't exist."
        url={`https://www.becoforganicchemicals.com${location.pathname}`}
        noindex
      />
      <PageHeader
        eyebrow="Error 404"
        title="We couldn't find that page"
        description="The link may be broken, or the page may have moved. Here are some places to go instead."
      >
        <Button asChild className="gap-2">
          <Link to="/"><Home className="h-4 w-4" /> Back to home</Link>
        </Button>
      </PageHeader>
      <section className="py-12 md:py-16">
        <div className="container grid gap-6 md:grid-cols-3">
          {SUGGESTIONS.map((s) => (
            <Link
              key={s.to}
              to={s.to}
              className="group rounded-2xl border border-border bg-card p-6 shadow-sm transition-all hover:shadow-lg hover:border-primary/40"
            >
              <s.icon className="h-6 w-6 text-primary mb-4" aria-hidden />
              <h2 className="text-xl font-bold mb-1 group-hover:text-primary">{s.label}</h2>
              <p className="text-sm text-muted-foreground">{s.desc}</p>
            </Link>
          ))}
        </div>
      </section>
    </Layout>
  );
};

export default NotFound;
