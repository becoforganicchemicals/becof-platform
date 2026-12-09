import { useQuery } from "@tanstack/react-query";
import { Boxes, Loader2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { formatSize, unitOf } from "@/lib/packs";
import StatusBadge from "@/components/shared/StatusBadge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

type Row = {
  id: string; user_id: string; quantity: number; reorder_level: number; updated_at: string;
  product_variants: { size_liters: number; products: { name: string; unit: string | null } | null } | null;
};

// Admin → Distributor stock: what each distributor says they hold, so Becof
// can see who is running low and plan deliveries.
const AdminDistributorStock = () => {
  const { data, isLoading } = useQuery({
    queryKey: ["admin-distributor-stock"],
    queryFn: async () => {
      const { data: rows, error } = await supabase
        .from("distributor_stock")
        .select("id, user_id, quantity, reorder_level, updated_at, product_variants (size_liters, products (name, unit))")
        .order("updated_at", { ascending: false });
      if (error) throw error;
      const stock = (rows || []) as unknown as Row[];
      const ids = [...new Set(stock.map((r) => r.user_id))];
      const { data: profiles } = ids.length
        ? await supabase.from("profiles").select("user_id, full_name, business_name").in("user_id", ids)
        : { data: [] };
      const names = new Map((profiles || []).map((p) => [p.user_id, p.business_name || p.full_name || "Distributor"]));
      const byDistributor = new Map<string, Row[]>();
      for (const r of stock) byDistributor.set(r.user_id, [...(byDistributor.get(r.user_id) || []), r]);
      return [...byDistributor.entries()]
        .map(([userId, items]) => ({ userId, name: names.get(userId) || "Distributor", items, low: items.filter((i) => i.quantity <= i.reorder_level).length }))
        .sort((a, b) => b.low - a.low || a.name.localeCompare(b.name));
    },
  });

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Distributor stock</h1>
          <p className="text-sm text-muted-foreground mt-0.5">Stock levels distributors record in their dashboard. Low stock first.</p>
        </div>
        <Boxes className="h-6 w-6 text-muted-foreground" aria-hidden />
      </div>

      {isLoading ? (
        <Loader2 className="h-6 w-6 animate-spin text-primary" />
      ) : !data?.length ? (
        <p className="text-sm text-muted-foreground">No distributor has recorded stock yet.</p>
      ) : (
        <div className="grid lg:grid-cols-2 gap-6">
          {data.map((d) => (
            <Card key={d.userId}>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-3">
                <CardTitle className="text-base">{d.name}</CardTitle>
                {d.low > 0
                  ? <StatusBadge tone="warning">{d.low} low</StatusBadge>
                  : <StatusBadge tone="success">Stocked</StatusBadge>}
              </CardHeader>
              <CardContent>
                <table className="w-full text-sm">
                  <thead>
                    <tr className="text-left text-xs text-muted-foreground">
                      <th className="font-normal pb-2">Product</th>
                      <th className="font-normal pb-2 text-right">Packs</th>
                      <th className="font-normal pb-2 text-right">Reorder at</th>
                    </tr>
                  </thead>
                  <tbody>
                    {d.items.map((i) => {
                      const v = i.product_variants;
                      const low = i.quantity <= i.reorder_level;
                      return (
                        <tr key={i.id} className="border-t border-border">
                          <td className="py-2">{v?.products?.name ?? "Product"} {v ? `· ${formatSize(v.size_liters, unitOf(v.products?.unit))}` : ""}</td>
                          <td className={`py-2 text-right font-semibold ${low ? "text-warning" : ""}`}>{i.quantity}</td>
                          <td className="py-2 text-right text-muted-foreground">{i.reorder_level}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
                <p className="text-xs text-muted-foreground mt-3">
                  Last updated {new Date(Math.max(...d.items.map((i) => +new Date(i.updated_at)))).toLocaleDateString("en-KE", { day: "numeric", month: "short", year: "numeric" })}
                </p>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
};

export default AdminDistributorStock;
