import { useQuery } from "@tanstack/react-query";
import { Download, FolderDown, Loader2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { categoryLabel, downloadAsset, formatBytes, MARKETING_CATEGORIES, type MarketingAsset } from "@/lib/marketingAssets";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";

// Distributor → Marketing kit: logos, posters, social posts and product
// photos from Becof, ready to print or share.
const MarketingKit = () => {
  const { data: assets = [], isLoading } = useQuery({
    queryKey: ["marketing-kit"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("marketing_assets").select("*").eq("published", true).order("created_at", { ascending: false });
      if (error) throw error;
      return (data || []) as MarketingAsset[];
    },
  });

  const groups = MARKETING_CATEGORIES
    .map((c) => ({ ...c, items: assets.filter((a) => a.category === c.value) }))
    .filter((g) => g.items.length);

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2"><FolderDown className="h-5 w-5" /> Marketing kit</CardTitle>
        <CardDescription>Becof logos, posters, social media posts and product photos for your shop and pages.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        {isLoading ? (
          <Loader2 className="h-5 w-5 animate-spin text-primary" />
        ) : groups.length === 0 ? (
          <p className="text-sm text-muted-foreground">No files yet. Becof will add posters, logos and product photos here.</p>
        ) : groups.map((g) => (
          <div key={g.value} className="space-y-3">
            <h3 className="font-semibold">{g.label}</h3>
            <div className="grid sm:grid-cols-2 gap-6">
              {g.items.map((a) => (
                <div key={a.id} className="rounded-2xl border border-border p-4 space-y-2">
                  <p className="font-semibold leading-tight">{a.title}</p>
                  {a.description && <p className="text-sm text-muted-foreground">{a.description}</p>}
                  <p className="text-xs text-muted-foreground">{categoryLabel(a.category)}{a.size_bytes ? ` · ${formatBytes(a.size_bytes)}` : ""}</p>
                  <Button size="sm" variant="outline" className="gap-1.5"
                    onClick={() => downloadAsset(a).catch(() => toast.error("The file could not be opened. Please try again."))}>
                    <Download className="h-3.5 w-3.5" /> Download
                  </Button>
                </div>
              ))}
            </div>
          </div>
        ))}
        <p className="text-xs text-muted-foreground">
          Use these materials to promote Becof products only, and keep the logo and product names unchanged.
        </p>
      </CardContent>
    </Card>
  );
};

export default MarketingKit;
