import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Boxes, Loader2, Save, ShoppingCart, AlertTriangle } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { useCart } from "@/contexts/CartContext";
import { formatSize, sortPacks, unitOf, type PackSize } from "@/lib/packs";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import StatusBadge from "@/components/shared/StatusBadge";
import { toast } from "sonner";

type Line = { productId: string; productName: string; variantId: string; label: string; quantity: string; reorder: string };

/** Packs to reorder to get back to twice the reorder level. */
export const restockQuantity = (quantity: number, reorderLevel: number) =>
  Math.max(1, reorderLevel * 2 - quantity);

// Distributor → Stock: record what you hold of each Becof pack, see what is
// running low, and reorder it in one click (through the normal cart, where
// bulk prices apply). Becof's admins can see these levels.
const StockManager = () => {
  const { user } = useAuth();
  const { addPacksToCart } = useCart();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [lines, setLines] = useState<Line[]>([]);
  const [saving, setSaving] = useState(false);
  const [ordering, setOrdering] = useState(false);

  const { data, isLoading } = useQuery({
    queryKey: ["distributor-stock", user?.id],
    enabled: !!user,
    queryFn: async () => {
      const [{ data: products, error: pErr }, { data: stock, error: sErr }] = await Promise.all([
        supabase.from("products").select("id, name, unit, product_variants (id, size_liters, price, sku, is_active)").eq("is_published", true).order("name"),
        supabase.from("distributor_stock").select("variant_id, quantity, reorder_level").eq("user_id", user!.id),
      ]);
      if (pErr) throw pErr;
      if (sErr) throw sErr;
      return { products: products || [], stock: stock || [] };
    },
  });

  // One editable line per pack on sale, filled from what was saved.
  useEffect(() => {
    if (!data) return;
    const saved = new Map(data.stock.map((s) => [s.variant_id, s]));
    setLines(data.products.flatMap((p) =>
      sortPacks((p.product_variants || []) as PackSize[]).filter((v) => v.is_active !== false).map((v) => ({
        productId: p.id,
        productName: p.name,
        variantId: v.id,
        label: `${p.name} · ${formatSize(v.size_liters, unitOf(p.unit))}`,
        quantity: String(saved.get(v.id)?.quantity ?? 0),
        reorder: String(saved.get(v.id)?.reorder_level ?? 5),
      }))
    ));
  }, [data]);

  const savedByVariant = useMemo(() => new Map((data?.stock || []).map((s) => [s.variant_id, s])), [data]);
  const isLow = (l: Line) => Number(l.quantity) <= Number(l.reorder);
  const tracked = (l: Line) => savedByVariant.has(l.variantId) || Number(l.quantity) > 0;
  const low = lines.filter((l) => tracked(l) && isLow(l));
  const dirty = lines.some((l) => {
    const s = savedByVariant.get(l.variantId);
    return Number(l.quantity) !== (s?.quantity ?? 0) || Number(l.reorder) !== (s?.reorder_level ?? 5);
  });

  const setLine = (variantId: string, patch: Partial<Line>) =>
    setLines((ls) => ls.map((l) => (l.variantId === variantId ? { ...l, ...patch } : l)));

  const save = async () => {
    if (!user) return;
    const bad = lines.find((l) => !/^\d+$/.test(l.quantity) || !/^\d+$/.test(l.reorder));
    if (bad) { toast.error(`Use whole numbers for ${bad.label}.`); return; }
    const rows = lines
      .filter((l) => {
        const s = savedByVariant.get(l.variantId);
        return Number(l.quantity) !== (s?.quantity ?? 0) || Number(l.reorder) !== (s?.reorder_level ?? 5);
      })
      .map((l) => ({ user_id: user.id, variant_id: l.variantId, quantity: Number(l.quantity), reorder_level: Number(l.reorder) }));
    if (!rows.length) return;
    setSaving(true);
    const { error } = await supabase.from("distributor_stock").upsert(rows, { onConflict: "user_id,variant_id" });
    setSaving(false);
    if (error) { toast.error("Stock could not be saved: " + error.message); return; }
    toast.success("Stock saved");
    queryClient.invalidateQueries({ queryKey: ["distributor-stock", user.id] });
  };

  const reorder = async (which: Line[]) => {
    if (!which.length) return;
    setOrdering(true);
    const ok = await addPacksToCart(which.map((l) => ({
      productId: l.productId, variantId: l.variantId, quantity: restockQuantity(Number(l.quantity), Number(l.reorder)),
    })));
    setOrdering(false);
    if (ok) { toast.success("Added to your cart. Bulk prices apply automatically."); navigate("/cart"); }
  };

  return (
    <Card>
      <CardHeader className="flex flex-row flex-wrap items-start justify-between gap-4 space-y-0">
        <div>
          <CardTitle className="flex items-center gap-2"><Boxes className="h-5 w-5" /> My stock</CardTitle>
          <CardDescription>
            Record how many packs you hold. Anything at or below its reorder level is flagged, and you can reorder it in one click.
          </CardDescription>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" onClick={() => reorder(low)} disabled={!low.length || ordering || dirty} className="gap-2"
            title={dirty ? "Save your changes first" : undefined}>
            {ordering ? <Loader2 className="h-4 w-4 animate-spin" /> : <ShoppingCart className="h-4 w-4" />} Reorder low stock{low.length ? ` (${low.length})` : ""}
          </Button>
          <Button onClick={save} disabled={!dirty || saving} className="gap-2">
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />} Save stock
          </Button>
        </div>
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <Loader2 className="h-5 w-5 animate-spin text-primary" />
        ) : (
          <>
            {low.length > 0 && !dirty && (
              <p className="mb-4 flex items-center gap-2 rounded-2xl border border-warning/20 bg-warning/10 p-3 text-sm">
                <AlertTriangle className="h-4 w-4 text-warning shrink-0" aria-hidden />
                {low.length === 1 ? "1 product is" : `${low.length} products are`} running low.
              </p>
            )}
            <div className="overflow-x-auto">
              <table className="w-full text-sm min-w-[32rem]">
                <thead>
                  <tr className="text-left text-xs text-muted-foreground">
                    <th className="font-normal pb-2">Product and pack</th>
                    <th className="font-normal pb-2 w-28">Packs in stock</th>
                    <th className="font-normal pb-2 w-28">Reorder at</th>
                    <th className="font-normal pb-2 w-24 text-right">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {lines.map((l) => (
                    <tr key={l.variantId} className="border-t border-border">
                      <td className="py-2 pr-2">{l.label}</td>
                      <td className="py-2 pr-2">
                        <Input type="number" min="0" step="1" inputMode="numeric" className="h-8" aria-label={`Packs in stock: ${l.label}`}
                          value={l.quantity} onChange={(e) => setLine(l.variantId, { quantity: e.target.value })} />
                      </td>
                      <td className="py-2 pr-2">
                        <Input type="number" min="0" step="1" inputMode="numeric" className="h-8" aria-label={`Reorder level: ${l.label}`}
                          value={l.reorder} onChange={(e) => setLine(l.variantId, { reorder: e.target.value })} />
                      </td>
                      <td className="py-2 text-right">
                        {!tracked(l) ? <span className="text-xs text-muted-foreground">Not stocked</span>
                          : isLow(l) ? <StatusBadge tone="warning">Low</StatusBadge>
                          : <StatusBadge tone="success">OK</StatusBadge>}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="text-xs text-muted-foreground mt-4">
              Reorder low stock adds enough packs to reach twice your reorder level. Products you stock show as in stock at your shop on Find a Distributor (quantities stay private).
            </p>
          </>
        )}
      </CardContent>
    </Card>
  );
};

export default StockManager;
