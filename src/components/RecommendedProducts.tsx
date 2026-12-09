import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Sparkles } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { useCart } from "@/contexts/CartContext";
import { fetchPublishedProducts } from "@/lib/publicData";
import { recommendProducts } from "@/lib/recommendations";
import { defaultPack, formatSize, unitOf, type PackSize } from "@/lib/packs";
import { formatKes } from "@/lib/delivery";
import { Button } from "@/components/ui/button";

type Product = {
  id: string; slug: string; name: string; images: string[] | null; unit: string | null; price: number;
  product_variants?: PackSize[] | null;
};

// "Recommended for you": products from the crop programmes of the crops on
// the farmer's profile, and products used with what they bought or have in
// the cart. Shows nothing when there is nothing useful to suggest.
const RecommendedProducts = ({ title = "Recommended for you", showAddButton = false, className = "" }: { title?: string; showAddButton?: boolean; className?: string }) => {
  const { user, profile } = useAuth();
  const { items, addToCart } = useCart();

  const { data: products = [] } = useQuery({
    queryKey: ["recommendable-products"],
    queryFn: async () => (await fetchPublishedProducts()).products as Product[],
    staleTime: 5 * 60_000,
  });

  const { data: boughtIds = [] } = useQuery({
    queryKey: ["bought-product-ids", user?.id],
    enabled: !!user,
    queryFn: async () => {
      const { data } = await supabase
        .from("orders").select("order_items(product_id)")
        .eq("user_id", user!.id).eq("payment_status", "paid");
      return [...new Set((data || []).flatMap((o) => (o.order_items || []).map((i) => i.product_id)))];
    },
  });

  const slugById = new Map(products.map((p) => [p.id, p.slug]));
  const recs = recommendProducts({
    crops: profile?.crop_types,
    boughtSlugs: boughtIds.map((id) => slugById.get(id)).filter(Boolean) as string[],
    cartSlugs: items.map((i) => i.product.slug),
    availableSlugs: products.map((p) => p.slug),
    limit: 4,
  });
  if (!recs.length) return null;
  const bySlug = new Map(products.map((p) => [p.slug, p]));

  return (
    <div className={`space-y-4 ${className}`}>
      <h2 className="text-xl font-bold flex items-center gap-2">
        <Sparkles className="h-5 w-5 text-primary" aria-hidden /> {title}
      </h2>
      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-6">
        {recs.map((r) => {
          const p = bySlug.get(r.slug)!;
          const pack = defaultPack(p.product_variants);
          return (
            <div key={r.slug} className="bg-card border border-border rounded-2xl shadow-sm overflow-hidden flex flex-col">
              <Link to={`/products/${p.slug}`} className="block aspect-[4/3] bg-muted">
                <img src={pack?.image_url || p.images?.[0] || "/placeholder.svg"} alt={p.name} className="w-full h-full object-cover" loading="lazy" />
              </Link>
              <div className="p-4 flex flex-col gap-2 flex-1">
                <Link to={`/products/${p.slug}`} className="font-semibold hover:text-primary">{p.name}</Link>
                <p className="text-xs text-muted-foreground">
                  {r.reason}.{" "}
                  <Link to={`/crops/${r.cropSlug}`} className="text-primary hover:underline">See the programme</Link>
                </p>
                <p className="text-sm font-bold text-primary mt-auto">
                  {formatKes(pack?.price ?? p.price)}
                  {pack && <span className="font-normal text-muted-foreground"> · {formatSize(pack.size_liters, unitOf(p.unit))}</span>}
                </p>
                {showAddButton && (
                  <Button size="sm" variant="outline" onClick={() => addToCart(p.id, 1, pack?.id)}>Add to cart</Button>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export default RecommendedProducts;
