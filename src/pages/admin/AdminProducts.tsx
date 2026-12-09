import { useState, useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { logAdminActivity } from "@/lib/audit-logger";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import {
  Plus, Edit, Trash2, Package, AlertTriangle, Upload,
  FileText, Loader2, Star, Search, Eye, EyeOff,
  LayoutGrid, List, RefreshCw,
} from "lucide-react";

// Every pack size the product is sold in, in the product's unit (L, kg or g).
// The product's listed price is its smallest active pack's price, and that
// pack uses the product SKU unless one is entered.
// Bulk prices per pack: from `min` packs on one order line, each costs `price` (see lib/tiers.ts).
interface TierForm { min: string; price: string }
interface PackForm { id?: string; size: string; price: string; sku: string; is_active: boolean; image_url?: string | null; tiers?: TierForm[] }
type Unit = "L" | "kg" | "g";

interface ProductForm {
  name: string; slug: string; unit: Unit; stock_quantity: string;
  short_description: string; long_description: string; usage_instructions: string;
  sku: string; is_published: boolean; is_featured: boolean;
  parent_category_id: string; subcategory_id: string;
  packs: PackForm[];
}

const emptyForm: ProductForm = {
  name: "", slug: "", unit: "L", stock_quantity: "", short_description: "",
  long_description: "", usage_instructions: "", sku: "",
  is_published: true, is_featured: false,
  parent_category_id: "", subcategory_id: "",
  packs: [{ size: "1", price: "", sku: "", is_active: true }],
};

type ViewMode = "grid" | "list";

/* ══════════════════════════════════════════════════════════════════ */
const AdminProducts = () => {
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<any>(null);
  const [form, setForm] = useState<ProductForm>(emptyForm);
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [pdfFile, setPdfFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [search, setSearch] = useState("");
  const [viewMode, setViewMode] = useState<ViewMode>("list");
  const [filterStatus, setFilterStatus] = useState<"all" | "active" | "inactive" | "featured" | "low_stock">("all");

  /* ─── Categories ─── */
  const { data: categories = [] } = useQuery({
    queryKey: ["admin-categories"],
    queryFn: async () => {
      const { data, error } = await supabase.from("categories").select("*").is("parent_id", null).order("name");
      if (error) throw error;
      return data;
    },
  });

  const { data: subcategories = [] } = useQuery({
    queryKey: ["admin-subcategories", form.parent_category_id],
    queryFn: async () => {
      if (!form.parent_category_id) return [];
      const { data, error } = await supabase.from("categories").select("*").eq("parent_id", form.parent_category_id).order("name");
      if (error) throw error;
      return data;
    },
    enabled: !!form.parent_category_id,
  });

  /* ─── Products ─── */
  const { data: products = [], isLoading, refetch } = useQuery({
    queryKey: ["admin-products"],
    queryFn: async () => {
      const { data, error } = await supabase.from("products").select(`
        *,
        categories (id, name, parent_id, parent:parent_id (id, name)),
        product_variants (id, size_liters, price, sku, is_active, image_url, variant_price_tiers (id, min_quantity, unit_price))
      `).order("created_at", { ascending: false });
      if (error) throw error;
      return data;
    },
  });

  /* ─── Filters ─── */
  const filtered = products.filter(p => {
    const matchSearch =
      p.name.toLowerCase().includes(search.toLowerCase()) ||
      (p.sku || "").toLowerCase().includes(search.toLowerCase());
    const matchFilter =
      filterStatus === "all" ? true :
        filterStatus === "active" ? p.is_published :
          filterStatus === "inactive" ? !p.is_published :
            filterStatus === "featured" ? p.is_featured :
              filterStatus === "low_stock" ? p.stock_quantity <= p.low_stock_threshold : true;
    return matchSearch && matchFilter;
  });

  const lowStockProducts = products.filter(p => p.stock_quantity <= p.low_stock_threshold);
  const featuredCount = products.filter(p => p.is_featured).length;
  const noCategoriesExist = categories.length === 0;

  /* ─── File upload ─── */
  const uploadFile = async (file: File, bucket: string, folder: string): Promise<string> => {
    const ext = file.name.split(".").pop();
    const path = `${folder}/${Date.now()}.${ext}`;
    const { error } = await supabase.storage.from(bucket).upload(path, file);
    if (error) throw error;
    if (bucket === "product-images") {
      return supabase.storage.from(bucket).getPublicUrl(path).data.publicUrl;
    }
    return path;
  };

  /* ─── SKU generation ─── */
  const generateSku = async () => {
    const today = new Date();
    const date = `${today.getFullYear()}${String(today.getMonth() + 1).padStart(2, "0")}${String(today.getDate()).padStart(2, "0")}`;
    const start = new Date(today.getFullYear(), today.getMonth(), today.getDate()).toISOString();
    const end = new Date(today.getFullYear(), today.getMonth(), today.getDate() + 1).toISOString();
    const { count } = await supabase.from("products").select("*", { count: "exact", head: true }).gte("created_at", start).lt("created_at", end);
    return `BECOF-${date}-${String((count || 0) + 1).padStart(4, "0")}`;
  };

  const generateSlug = (name: string) =>
    name.toLowerCase().trim().replace(/\s+/g, "-").replace(/[^a-z0-9-]/g, "").replace(/-+/g, "-");

  useEffect(() => {
    if (dialogOpen && !editingProduct) {
      generateSku().then(sku => setForm(f => ({ ...f, sku })));
    }
  }, [dialogOpen, editingProduct]);

  /* ─── Upsert product ─── */
  const upsertProduct = useMutation({
    mutationFn: async (product: any) => {
      setUploading(true);
      try {
        let imageUrl = editingProduct?.images?.[0] || null;
        let safetySheetPath = editingProduct?.safety_sheet_url || null;
        if (imageFile) imageUrl = await uploadFile(imageFile, "product-images", "products");
        if (pdfFile) safetySheetPath = await uploadFile(pdfFile, "product-pdfs", "manuals");

        const finalCategoryId = product.subcategory_id || product.parent_category_id || null;
        if (!finalCategoryId) throw new Error("Category is required");

        const unit = product.unit as Unit;
        const packs = (product.packs as PackForm[])
          .map(p => ({ ...p, sizeNum: Number(p.size), priceNum: Number(p.price) }))
          .sort((a, b) => a.sizeNum - b.sizeNum);
        const sizes = packs.map(p => p.sizeNum);
        if (!packs.length) throw new Error("Add at least one pack size");
        if (packs.some(p => !(p.sizeNum > 0) || !Number.isInteger(p.sizeNum))) throw new Error(`Pack sizes must be whole numbers of ${unit}`);
        if (packs.some(p => !(p.priceNum > 0))) throw new Error("Every pack size needs a price");
        if (new Set(sizes).size !== sizes.length) throw new Error("Each pack size can only be listed once");
        const onSale = packs.filter(p => p.is_active);
        if (!onSale.length) throw new Error("At least one pack size must be on sale");
        // Bulk prices: whole quantities from 2, each cheaper than the pack's normal price.
        const tiersBySize = new Map<number, { min_quantity: number; unit_price: number }[]>();
        for (const p of packs) {
          const tiers = (p.tiers || [])
            .filter(t => t.min.trim() || t.price.trim())
            .map(t => ({ min_quantity: Number(t.min), unit_price: Number(t.price) }));
          const label = `the ${p.sizeNum} ${unit} pack`;
          if (tiers.some(t => !Number.isInteger(t.min_quantity) || t.min_quantity < 2)) throw new Error(`Bulk prices for ${label} must start from 2 packs or more`);
          if (tiers.some(t => !(t.unit_price > 0) || t.unit_price >= p.priceNum)) throw new Error(`Each bulk price for ${label} must be lower than KES ${p.priceNum.toLocaleString()}`);
          if (new Set(tiers.map(t => t.min_quantity)).size !== tiers.length) throw new Error(`Each quantity can only have one bulk price for ${label}`);
          tiersBySize.set(p.sizeNum, tiers);
        }

        const payload = {
          name: product.name,
          slug: product.slug || generateSlug(product.name),
          // Listed price (cards, sorting, search) = the smallest pack on sale
          price: onSale[0].priceNum,
          unit,
          stock_quantity: Number(product.stock_quantity),
          short_description: product.short_description || null,
          long_description: product.long_description || null,
          usage_instructions: product.usage_instructions || null,
          sku: product.sku || await generateSku(),
          is_published: product.is_published,
          is_featured: product.is_featured,
          category_id: finalCategoryId,
          images: imageUrl ? [imageUrl] : [],
          safety_sheet_url: safetySheetPath,
        };

        let productId: string = product.id;
        if (product.id) {
          const { error } = await supabase.from("products").update(payload).eq("id", product.id);
          if (error) throw error;
        } else {
          let { data, error } = await supabase.from("products").insert(payload).select("id").single();
          if (error?.message?.includes("unique_sku")) {
            payload.sku = await generateSku();
            ({ data, error } = await supabase.from("products").insert(payload).select("id").single());
          }
          if (error || !data) throw error || new Error("Couldn't create product");
          productId = data.id;
        }

        // Pack sizes: saved from the editor (the smallest uses the product SKU
        // unless one is entered); sizes removed in the editor are deleted.
        const { data: savedPacks, error: packErr } = await supabase.from("product_variants").upsert(
          packs.map((p, i) => ({
            product_id: productId, size_liters: p.sizeNum, price: p.priceNum, is_active: p.is_active,
            image_url: p.image_url || null,
            sku: p.sku.trim() || (i === 0 ? payload.sku : `${payload.sku}-${p.sizeNum}${unit.toUpperCase()}`),
          })),
          { onConflict: "product_id,size_liters" }
        ).select("id, size_liters");
        if (packErr) throw packErr;

        // Bulk prices: replace each pack's tiers with the ones in the editor.
        for (const saved of savedPacks || []) {
          const { error: delErr } = await supabase.from("variant_price_tiers").delete().eq("variant_id", saved.id);
          if (delErr) throw delErr;
          const tiers = tiersBySize.get(Number(saved.size_liters)) || [];
          if (tiers.length) {
            const { error: tierErr } = await supabase.from("variant_price_tiers").insert(tiers.map(t => ({ ...t, variant_id: saved.id })));
            if (tierErr) throw tierErr;
          }
        }
        const removed = (editingProduct?.product_variants || [])
          .filter((v: any) => !sizes.includes(Number(v.size_liters)))
          .map((v: any) => v.id);
        if (removed.length) {
          const { error } = await supabase.from("product_variants").delete().in("id", removed);
          if (error) throw error;
        }
      } finally {
        setUploading(false);
      }
    },
    onSuccess: (_, product) => {
      logAdminActivity({
        action: product.id ? "UPDATE" : "INSERT",
        targetTable: "products",
        targetId: product.id || null,
        afterData: { name: product.name, unit: product.unit, packs: product.packs, is_published: product.is_published },
      });
      queryClient.invalidateQueries({ queryKey: ["admin-products"] });
      setDialogOpen(false);
      resetForm();
      toast({ title: "Product saved ✓" });
    },
    onError: (e: any) => toast({ title: "Error", description: e.message, variant: "destructive" }),
  });

  /* ─── Toggle featured inline ─── */
  const toggleFeatured = useMutation({
    mutationFn: async ({ id, is_featured }: { id: string; is_featured: boolean }) => {
      const { error } = await supabase.from("products").update({ is_featured }).eq("id", id);
      if (error) throw error;
    },
    onSuccess: (_, { id, is_featured }) => {
      logAdminActivity({ action: "UPDATE", targetTable: "products", targetId: id, afterData: { is_featured } });
      queryClient.invalidateQueries({ queryKey: ["admin-products"] });
      toast({ title: is_featured ? "⭐ Product featured on homepage" : "Product removed from featured" });
    },
    onError: (e: any) => toast({ title: "Couldn't update product", description: e.message, variant: "destructive" }),
  });

  /* ─── Toggle published inline ─── */
  const togglePublished = useMutation({
    mutationFn: async ({ id, is_published }: { id: string; is_published: boolean }) => {
      const { error } = await supabase.from("products").update({ is_published }).eq("id", id);
      if (error) throw error;
    },
    onSuccess: (_, { id, is_published }) => {
      logAdminActivity({ action: "UPDATE", targetTable: "products", targetId: id, afterData: { is_published } });
      queryClient.invalidateQueries({ queryKey: ["admin-products"] });
    },
    onError: (e: any) => toast({ title: "Couldn't update product", description: e.message, variant: "destructive" }),
  });

  /* ─── Delete ─── */
  const deleteProduct = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("products").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: (_, id) => {
      logAdminActivity({ action: "DELETE", targetTable: "products", targetId: id });
      queryClient.invalidateQueries({ queryKey: ["admin-products"] });
      toast({ title: "Product deleted" });
    },
    onError: (e: any) => toast({ title: "Couldn't delete product", description: e.message, variant: "destructive" }),
  });

  const resetForm = () => {
    setForm(emptyForm);
    setEditingProduct(null);
    setImageFile(null);
    setPdfFile(null);
  };

  const openEdit = (p: any) => {
    setEditingProduct(p);
    const cat = p.categories;
    const isSub = cat?.parent_id;
    setForm({
      name: p.name, slug: p.slug, unit: (p.unit || "L") as Unit,
      stock_quantity: String(p.stock_quantity),
      short_description: p.short_description || "",
      long_description: p.long_description || "",
      usage_instructions: p.usage_instructions || "",
      sku: p.sku || "", is_published: p.is_published,
      is_featured: p.is_featured || false,
      parent_category_id: isSub ? cat.parent_id : (p.category_id || ""),
      subcategory_id: isSub ? p.category_id : "",
      packs: (p.product_variants || [])
        .sort((a: any, b: any) => a.size_liters - b.size_liters)
        .map((v: any) => ({
          id: v.id, size: String(v.size_liters), price: String(v.price), sku: v.sku || "", is_active: v.is_active, image_url: v.image_url,
          tiers: ((v.variant_price_tiers || []) as { min_quantity: number; unit_price: number }[])
            .sort((a, b) => a.min_quantity - b.min_quantity)
            .map((t) => ({ min: String(t.min_quantity), price: String(t.unit_price) })),
        })),
    });
    setDialogOpen(true);
  };

  /* ══════════════════════════════════════════════════ RENDER ══════════════════════════════════════════════════ */
  return (
    <div className="space-y-6">

      {/* ── Low stock alert ── */}
      {lowStockProducts.length > 0 && (
        <div className="flex items-center gap-3 bg-warning/10 border border-warning/20 rounded-xl px-4 py-3">
          <AlertTriangle className="h-5 w-5 text-warning shrink-0" />
          <p className="text-sm font-medium text-warning">
            {lowStockProducts.length} product{lowStockProducts.length > 1 ? "s are" : " is"} running low on stock:{" "}
            <span className="font-normal">{lowStockProducts.map(p => p.name).join(", ")}</span>
          </p>
        </div>
      )}

      {/* ── Header ── */}
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2 text-foreground">
            <Package className="h-5 w-5 text-primary" />
            Products
          </h1>
          <p className="text-sm text-muted-foreground mt-0.5">
            {products.length} total · {featuredCount} featured · {products.filter(p => p.is_published).length} active
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button aria-label="Refresh products" variant="ghost" size="sm" onClick={() => refetch()} className="gap-1.5 text-muted-foreground">
            <RefreshCw className="h-4 w-4" />
          </Button>
          {/* view toggle */}
          <div className="flex border border-border rounded-md overflow-hidden">
            <button
              type="button"
              aria-label="List view"
              aria-pressed={viewMode === "list"}
              onClick={() => setViewMode("list")}
              className={`px-3 py-1.5 transition-colors ${viewMode === "list" ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-muted/20"}`}
            >
              <List className="h-4 w-4" />
            </button>
            <button
              type="button"
              aria-label="Grid view"
              aria-pressed={viewMode === "grid"}
              onClick={() => setViewMode("grid")}
              className={`px-3 py-1.5 transition-colors ${viewMode === "grid" ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-muted/20"}`}
            >
              <LayoutGrid className="h-4 w-4" />
            </button>
          </div>

          <Dialog open={dialogOpen} onOpenChange={o => { setDialogOpen(o); if (!o) resetForm(); }}>
            <DialogTrigger asChild>
              <Button
                disabled={noCategoriesExist}
                className="gap-2"
              >
                <Plus className="h-4 w-4" /> Add Product
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
              <DialogHeader>
                <DialogTitle className="flex items-center gap-2">
                  {editingProduct
                    ? <><Edit className="h-4 w-4 text-primary" /> Edit Product</>
                    : <><Plus className="h-4 w-4 text-primary" /> New Product</>
                  }
                </DialogTitle>
              </DialogHeader>

              <form
                onSubmit={e => { e.preventDefault(); upsertProduct.mutate({ ...form, id: editingProduct?.id }); }}
                className="space-y-5 pt-1"
              >
                {/* Section: Basic Info */}
                <div className="space-y-3">
                  <p className="text-xs font-bold text-muted-foreground uppercase tracking-widest">Basic Info</p>
                  <div>
                    <Label className="text-xs font-semibold text-muted-foreground">Product Name *</Label>
                    <Input
                      value={form.name}
                      onChange={e => setForm(f => ({ ...f, name: e.target.value, slug: generateSlug(e.target.value) }))}
                      required
                      placeholder="e.g. BioGrow Organic Fertilizer 25kg"
                      className="mt-1"
                    />
                  </div>
                  <div>
                    <Label className="text-xs font-semibold text-muted-foreground">Slug</Label>
                    <Input value={form.slug} readOnly className="mt-1 font-mono text-sm text-muted-foreground bg-muted/30" />
                  </div>
                </div>

                {/* Section: Category */}
                <div className="space-y-3">
                  <p className="text-xs font-bold text-muted-foreground uppercase tracking-widest">Category</p>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <Label className="text-xs font-semibold text-muted-foreground">Category *</Label>
                      <Select
                        value={form.parent_category_id}
                        onValueChange={v => setForm(f => ({ ...f, parent_category_id: v, subcategory_id: "" }))}
                      >
                        <SelectTrigger className="mt-1"><SelectValue placeholder="Select…" /></SelectTrigger>
                        <SelectContent>
                          {categories.map(c => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}
                        </SelectContent>
                      </Select>
                    </div>
                    <div>
                      <Label className="text-xs font-semibold text-muted-foreground">Subcategory</Label>
                      <Select
                        value={form.subcategory_id}
                        onValueChange={v => setForm(f => ({ ...f, subcategory_id: v }))}
                        disabled={!form.parent_category_id || subcategories.length === 0}
                      >
                        <SelectTrigger className="mt-1">
                          <SelectValue placeholder={subcategories.length === 0 ? "None available" : "Select…"} />
                        </SelectTrigger>
                        <SelectContent>
                          {subcategories.map(s => <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>)}
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                </div>

                {/* Section: Pricing & Stock */}
                <div className="space-y-3">
                  <p className="text-xs font-bold text-muted-foreground uppercase tracking-widest">Pricing & Stock</p>
                  <div className="grid grid-cols-3 gap-3">
                    <div>
                      <Label className="text-xs font-semibold text-muted-foreground">Sold by *</Label>
                      <Select value={form.unit} onValueChange={(v) => setForm(f => ({ ...f, unit: v as Unit }))}>
                        <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="L">Litres (L)</SelectItem>
                          <SelectItem value="kg">Kilograms (kg)</SelectItem>
                          <SelectItem value="g">Grams (g)</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div>
                      <Label className="text-xs font-semibold text-muted-foreground">Stock ({form.unit}) *</Label>
                      <Input
                        type="number" min="0" className="mt-1"
                        value={form.stock_quantity}
                        onChange={e => setForm(f => ({ ...f, stock_quantity: e.target.value }))}
                        required
                      />
                    </div>
                    <div>
                      <Label className="text-xs font-semibold text-muted-foreground">SKU</Label>
                      <Input value={form.sku} readOnly className="mt-1 font-mono text-xs text-muted-foreground bg-muted/30" />
                    </div>
                  </div>
                  <p className="text-[11px] text-muted-foreground">
                    Stock is the total amount on hand in {form.unit}, shared by every pack size — e.g. 50 × 100 g packs = 5000 g. A pack size shows as out of stock when less remains than it holds.
                  </p>

                  {/* Pack sizes */}
                  <div className="rounded-lg border border-border p-3 space-y-2">
                    <div className="flex items-center justify-between">
                      <Label className="text-xs font-semibold text-muted-foreground">Pack sizes *</Label>
                      <Button
                        type="button" variant="outline" size="sm" className="h-7 text-xs gap-1"
                        onClick={() => setForm(f => ({ ...f, packs: [...f.packs, { size: "", price: "", sku: "", is_active: true }] }))}
                      >
                        <Plus className="h-3 w-3" /> Add size
                      </Button>
                    </div>
                    <p className="text-[11px] text-muted-foreground">Size in {form.unit}, price in KES. The smallest pack on sale sets the listed price. Pack images are optional — without one, the product image is shown. Bulk prices lower the price per pack when a customer buys that many or more on one order.</p>
                    {form.packs.length === 0 && <p className="text-xs text-destructive">Add at least one pack size.</p>}
                    {form.packs.map((pack, i) => {
                      const setPack = (patch: Partial<PackForm>) =>
                        setForm(f => ({ ...f, packs: f.packs.map((p, j) => (j === i ? { ...p, ...patch } : p)) }));
                      const perUnit = Number(pack.size) > 0 && Number(pack.price) > 0
                        ? Math.round(Number(pack.price) / Number(pack.size)) : null;
                      return (
                        <div key={pack.id ?? `new-${i}`} className="space-y-1.5">
                        <div className="grid grid-cols-[2.5rem_4.5rem_1fr_1fr_auto_auto] gap-2 items-center">
                          {/* Optional image of this pack size (e.g. the 5 kg bag) */}
                          <label
                            className="relative h-10 w-10 rounded-md border border-dashed border-border bg-muted/30 overflow-hidden cursor-pointer flex items-center justify-center hover:border-primary"
                            title={pack.image_url ? "Change this pack's image" : "Add an image of this pack (optional)"}
                          >
                            {pack.image_url
                              ? <img src={pack.image_url} alt="" className="h-full w-full object-cover" />
                              : <Upload className="h-3.5 w-3.5 text-muted-foreground" />}
                            <input
                              type="file" accept="image/*" className="sr-only"
                              onChange={async e => {
                                const file = e.target.files?.[0];
                                if (!file) return;
                                try {
                                  setPack({ image_url: await uploadFile(file, "product-images", "products") });
                                } catch (err: any) {
                                  toast({ title: "Image upload failed", description: err.message, variant: "destructive" });
                                }
                              }}
                            />
                          </label>
                          <Input
                            type="number" min="1" step="1" placeholder={form.unit} aria-label={`Size in ${form.unit}`} className="h-8 text-sm"
                            value={pack.size} onChange={e => setPack({ size: e.target.value })} required
                          />
                          <div>
                            <Input
                              type="number" min="1" placeholder="Price (KES)" aria-label="Pack price" className="h-8 text-sm"
                              value={pack.price} onChange={e => setPack({ price: e.target.value })} required
                            />
                            {perUnit && form.unit !== "g" && <p className="text-[10px] text-muted-foreground mt-0.5">KES {perUnit.toLocaleString()} / {form.unit}</p>}
                          </div>
                          <Input
                            placeholder="SKU (auto)" aria-label="Pack SKU"
                            className="h-8 font-mono text-xs" value={pack.sku} onChange={e => setPack({ sku: e.target.value })}
                          />
                          <Switch checked={pack.is_active} onCheckedChange={v => setPack({ is_active: v })} aria-label="On sale" />
                          <Button
                            type="button" variant="ghost" size="icon" className="h-8 w-8 text-destructive"
                            onClick={() => setForm(f => ({ ...f, packs: f.packs.filter((_, j) => j !== i) }))}
                            aria-label="Remove pack size"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        </div>
                        {/* Bulk prices for this pack */}
                        <div className="ml-[3rem] space-y-1">
                          {(pack.tiers || []).map((t, k) => {
                            const setTier = (patch: Partial<TierForm>) =>
                              setPack({ tiers: (pack.tiers || []).map((x, j) => (j === k ? { ...x, ...patch } : x)) });
                            return (
                              <div key={k} className="flex items-center gap-2 text-xs">
                                <span className="text-muted-foreground">From</span>
                                <Input type="number" min="2" step="1" className="h-7 w-16 text-xs" aria-label="Minimum packs for this bulk price"
                                  value={t.min} onChange={e => setTier({ min: e.target.value })} />
                                <span className="text-muted-foreground">packs: KES</span>
                                <Input type="number" min="1" className="h-7 w-24 text-xs" aria-label="Bulk price per pack"
                                  value={t.price} onChange={e => setTier({ price: e.target.value })} />
                                <span className="text-muted-foreground">each</span>
                                <Button type="button" variant="ghost" size="icon" className="h-7 w-7 text-destructive" aria-label="Remove bulk price"
                                  onClick={() => setPack({ tiers: (pack.tiers || []).filter((_, j) => j !== k) })}>
                                  <Trash2 className="h-3 w-3" />
                                </Button>
                              </div>
                            );
                          })}
                          <button type="button" className="text-xs text-primary hover:underline"
                            onClick={() => setPack({ tiers: [...(pack.tiers || []), { min: "", price: "" }] })}>
                            + Add bulk price
                          </button>
                        </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Section: Descriptions */}
                <div className="space-y-3">
                  <p className="text-xs font-bold text-muted-foreground uppercase tracking-widest">Descriptions</p>
                  <div>
                    <Label className="text-xs font-semibold text-muted-foreground">Short Description</Label>
                    <Input
                      className="mt-1" value={form.short_description}
                      onChange={e => setForm(f => ({ ...f, short_description: e.target.value }))}
                      placeholder="One-line summary shown in product cards"
                    />
                  </div>
                  <div>
                    <Label className="text-xs font-semibold text-muted-foreground">Full Description</Label>
                    <Textarea
                      rows={3} className="mt-1 resize-none" value={form.long_description}
                      onChange={e => setForm(f => ({ ...f, long_description: e.target.value }))}
                    />
                  </div>
                  <div>
                    <Label className="text-xs font-semibold text-muted-foreground">Usage Instructions</Label>
                    <Textarea
                      rows={3} className="mt-1 resize-none" value={form.usage_instructions}
                      onChange={e => setForm(f => ({ ...f, usage_instructions: e.target.value }))}
                      placeholder="How to apply / use this product…"
                    />
                  </div>
                </div>

                {/* Section: Media */}
                <div className="space-y-3">
                  <p className="text-xs font-bold text-muted-foreground uppercase tracking-widest">Media</p>
                  <div className="grid grid-cols-2 gap-3">
                    <div className="border border-dashed border-border rounded-xl p-4 text-center hover:border-primary/40 transition-colors">
                      <Upload className="h-5 w-5 text-muted-foreground/40 mx-auto mb-1.5" />
                      <Label className="cursor-pointer text-xs text-muted-foreground">
                        Product Image
                        <Input type="file" accept="image/*" className="hidden" onChange={e => setImageFile(e.target.files?.[0] || null)} />
                      </Label>
                      {imageFile
                        ? <p className="text-xs text-primary mt-1 truncate">{imageFile.name}</p>
                        : editingProduct?.images?.[0]
                          ? <p className="text-xs text-muted-foreground mt-1">Current image set</p>
                          : null
                      }
                    </div>
                    <div className="border border-dashed border-border rounded-xl p-4 text-center hover:border-primary/40 transition-colors">
                      <FileText className="h-5 w-5 text-muted-foreground/40 mx-auto mb-1.5" />
                      <Label className="cursor-pointer text-xs text-muted-foreground">
                        Safety Sheet (PDF)
                        <Input type="file" accept=".pdf" className="hidden" onChange={e => setPdfFile(e.target.files?.[0] || null)} />
                      </Label>
                      {pdfFile
                        ? <p className="text-xs text-primary mt-1 truncate">{pdfFile.name}</p>
                        : editingProduct?.safety_sheet_url
                          ? <p className="text-xs text-muted-foreground mt-1">Current PDF set</p>
                          : null
                      }
                    </div>
                  </div>
                </div>

                {/* Section: Visibility & Feature */}
                <div className="space-y-3">
                  <p className="text-xs font-bold text-muted-foreground uppercase tracking-widest">Visibility</p>
                  <div className="space-y-3">
                    <div className="flex items-center justify-between py-3 px-4 bg-muted/30 rounded-xl border border-border/50">
                      <div>
                        <p className="text-sm font-medium text-foreground">Published</p>
                        <p className="text-xs text-muted-foreground">Visible to customers in the store.</p>
                      </div>
                      <Switch
                        checked={form.is_published}
                        onCheckedChange={c => setForm(f => ({ ...f, is_published: c }))}
                      />
                    </div>
                    <div className="flex items-center justify-between py-3 px-4 bg-warning/10 rounded-xl border border-warning/20">
                      <div className="flex items-start gap-2">
                        <Star className="h-4 w-4 text-warning mt-0.5 shrink-0" />
                        <div>
                          <p className="text-sm font-medium text-foreground">Featured on Homepage</p>
                          <p className="text-xs text-muted-foreground">Displays this product in the Featured Products section.</p>
                        </div>
                      </div>
                      <Switch
                        checked={form.is_featured}
                        onCheckedChange={c => setForm(f => ({ ...f, is_featured: c }))}
                      />
                    </div>
                  </div>
                </div>

                <Button
                  type="submit"
                  disabled={upsertProduct.isPending || uploading}
                  className="w-full gap-2 h-11"
                >
                  {(upsertProduct.isPending || uploading)
                    ? <><Loader2 className="h-4 w-4 animate-spin" /> Saving…</>
                    : editingProduct ? "Update Product" : "Create Product"
                  }
                </Button>
              </form>
            </DialogContent>
          </Dialog>
        </div>
      </div>

      {/* ── No categories warning ── */}
      {noCategoriesExist && (
        <div className="flex items-center gap-3 bg-warning/10 border border-warning/20 rounded-xl px-4 py-3">
          <AlertTriangle className="h-5 w-5 text-warning shrink-0" />
          <p className="text-sm text-warning font-medium">
            No categories found. Create a category first before adding products.
          </p>
        </div>
      )}

      {/* ── Stats bar ── */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[
          { label: "Total", value: products.length, color: "bg-muted/50 border-border text-foreground", filter: "all" as const },
          { label: "Active", value: products.filter(p => p.is_published).length, color: "bg-primary/10 border-primary/30 text-primary", filter: "active" as const },
          { label: "Featured", value: featuredCount, color: "bg-warning/10 border-warning/20 text-warning", filter: "featured" as const },
          { label: "Low Stock", value: lowStockProducts.length, color: "bg-destructive/10 border-destructive/20 text-destructive", filter: "low_stock" as const },
        ].map(s => (
          <button
            key={s.label}
            onClick={() => setFilterStatus(filterStatus === s.filter ? "all" : s.filter)}
            className={`rounded-xl border p-4 text-left transition-all hover:shadow-sm ${s.color} ${filterStatus === s.filter ? "ring-2 ring-offset-1 ring-primary/40" : ""}`}
          >
            <p className="text-2xl font-bold">{s.value}</p>
            <p className="text-xs font-medium mt-0.5">{s.label}</p>
          </button>
        ))}
      </div>

      {/* ── Search ── */}
      <div className="relative max-w-sm">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
        <Input
          placeholder="Search by name or SKU…"
          className="pl-9"
          value={search}
          onChange={e => setSearch(e.target.value)}
        />
      </div>

      {/* ══════════ LIST VIEW ══════════ */}
      {viewMode === "list" && (
        <div className="bg-card border border-border rounded-2xl overflow-hidden shadow-sm">
          {/* table header */}
          <div className="grid grid-cols-[2fr_1fr_1fr_80px_80px_80px_80px_100px] gap-3 px-5 py-3 border-b border-border/50 bg-muted/30">
            {["Product", "Category", "SKU", "Price", "Stock", "Published", "Featured", "Actions"].map(h => (
              <p key={h} className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">{h}</p>
            ))}
          </div>

          {isLoading && (
            <div className="flex items-center justify-center py-16 text-muted-foreground">
              <Loader2 className="h-5 w-5 animate-spin mr-2" />
              <span className="text-sm">Loading…</span>
            </div>
          )}

          {!isLoading && filtered.length === 0 && (
            <div className="text-center py-16 text-muted-foreground">
              <Package className="h-8 w-8 mx-auto mb-2 opacity-30" />
              <p className="text-sm">No products found.</p>
            </div>
          )}

          {filtered.map(p => {
            const cat = p.categories as any;
            const parentName = cat?.parent?.name || (!cat?.parent_id ? cat?.name : null);
            const subName = cat?.parent_id ? cat?.name : null;
            const isLow = p.stock_quantity <= p.low_stock_threshold;

            return (
              <div
                key={p.id}
                className="grid grid-cols-[2fr_1fr_1fr_80px_80px_80px_80px_100px] gap-3 items-center px-5 py-3.5 border-b border-border/30 last:border-0 hover:bg-muted/20 transition-colors"
              >
                {/* Product */}
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-xl bg-muted overflow-hidden shrink-0 flex items-center justify-center">
                    {p.images?.[0]
                      ? <img src={p.images[0]} alt={p.name} className="w-full h-full object-cover" />
                      : <Package className="h-4 w-4 text-muted-foreground/40" />
                    }
                  </div>
                  <div className="min-w-0">
                    <p className="font-medium text-foreground text-sm truncate">{p.name}</p>
                    {subName && <p className="text-xs text-muted-foreground truncate">{subName}</p>}
                    {p.is_featured && (
                      <span className="inline-flex items-center gap-0.5 text-xs text-warning font-medium">
                        <Star className="h-3 w-3 fill-earth text-earth" /> Featured
                      </span>
                    )}
                  </div>
                </div>

                {/* Category */}
                <p className="text-sm text-muted-foreground truncate">{parentName || "—"}</p>

                {/* SKU */}
                <p className="font-mono text-xs text-muted-foreground truncate">{p.sku || "—"}</p>

                {/* Price */}
                <p className="text-sm font-semibold text-foreground">
                  KES {Number(p.price).toLocaleString()}
                </p>

                {/* Stock */}
                <p className={`text-sm font-medium ${isLow ? "text-destructive" : "text-muted-foreground"}`}>
                  {isLow && <AlertTriangle className="h-3 w-3 inline mr-0.5" />}
                  {p.stock_quantity} {p.unit || "L"}
                </p>

                {/* Published toggle */}
                <Switch
                  checked={p.is_published}
                  onCheckedChange={v => togglePublished.mutate({ id: p.id, is_published: v })}
                />

                {/* Featured toggle */}
                <button aria-label={p.is_featured ? "Remove from featured" : "Add to featured"}
                  onClick={() => toggleFeatured.mutate({ id: p.id, is_featured: !p.is_featured })}
                  className={`w-8 h-8 rounded-lg flex items-center justify-center transition-all ${p.is_featured
                      ? "bg-earth/10 text-earth hover:bg-earth/20"
                      : "text-muted-foreground hover:bg-muted hover:text-earth"
                    }`}
                  title={p.is_featured ? "Remove from featured" : "Add to featured"}
                >
                  <Star className={`h-4 w-4 ${p.is_featured ? "fill-earth text-earth" : ""}`} />
                </button>

                {/* Actions */}
                <div className="flex items-center gap-1">
                  <Button aria-label="Edit"
                    size="sm" variant="ghost"
                    onClick={() => openEdit(p)}
                    className="h-8 w-8 p-0 text-muted-foreground hover:text-foreground"
                  >
                    <Edit className="h-3.5 w-3.5" />
                  </Button>
                  <Button aria-label="Delete"
                    size="sm" variant="ghost"
                    onClick={() => { if (confirm(`Delete "${p.name}"?`)) deleteProduct.mutate(p.id); }}
                    className="h-8 w-8 p-0 text-muted-foreground hover:text-destructive hover:bg-destructive/10"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* ══════════ GRID VIEW ══════════ */}
      {viewMode === "grid" && (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {isLoading && <p className="col-span-4 text-center text-muted-foreground py-10 text-sm animate-pulse">Loading…</p>}
          {!isLoading && filtered.length === 0 && (
            <p className="col-span-4 text-center text-muted-foreground py-10 text-sm">No products found.</p>
          )}

          {filtered.map(p => {
            const isLow = p.stock_quantity <= p.low_stock_threshold;
            return (
              <div key={p.id} className="bg-card border border-border rounded-2xl overflow-hidden hover:shadow-lg transition-all group">
                {/* image */}
                <div className="relative h-40 bg-muted">
                  {p.images?.[0]
                    ? <img src={p.images[0]} alt={p.name} className="w-full h-full object-cover" />
                    : <div className="flex items-center justify-center h-full"><Package className="h-10 w-10 text-muted-foreground/30" /></div>
                  }
                  {/* featured badge */}
                  {p.is_featured && (
                    <span className="absolute top-2 left-2 bg-earth text-earth-foreground text-xs font-bold px-2 py-0.5 rounded-full flex items-center gap-1">
                      <Star className="h-3 w-3" /> Featured
                    </span>
                  )}
                  {!p.is_published && (
                    <span className="absolute top-2 right-2 bg-foreground/70 text-background text-xs px-2 py-0.5 rounded-full">Draft</span>
                  )}
                  {isLow && (
                    <span className="absolute bottom-2 right-2 bg-destructive text-white text-xs px-2 py-0.5 rounded-full">Low Stock</span>
                  )}
                </div>

                <div className="p-4">
                  <p className="font-semibold text-foreground text-sm leading-tight truncate">{p.name}</p>
                  <p className="text-primary font-bold mt-1">KES {Number(p.price).toLocaleString()}</p>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    Stock: {p.stock_quantity} {p.unit || "L"} · {(p.product_variants || []).filter((v: any) => v.is_active).length || 1} pack size{(p.product_variants || []).filter((v: any) => v.is_active).length === 1 ? "" : "s"}
                  </p>

                  <div className="flex items-center gap-1.5 mt-3 pt-3 border-t border-border/50">
                    {/* published */}
                    <button
                      onClick={() => togglePublished.mutate({ id: p.id, is_published: !p.is_published })}
                      className={`flex items-center gap-1 text-xs px-2 py-1 rounded-lg transition-colors ${p.is_published ? "bg-primary/10 text-primary" : "bg-muted text-muted-foreground"
                        }`}
                    >
                      {p.is_published ? <Eye className="h-3 w-3" /> : <EyeOff className="h-3 w-3" />}
                      {p.is_published ? "Live" : "Draft"}
                    </button>

                    {/* featured */}
                    <button
                      onClick={() => toggleFeatured.mutate({ id: p.id, is_featured: !p.is_featured })}
                      className={`flex items-center gap-1 text-xs px-2 py-1 rounded-lg transition-colors ${p.is_featured ? "bg-warning/10 text-warning" : "bg-muted/30 text-muted-foreground"
                        }`}
                    >
                      <Star className={`h-3 w-3 ${p.is_featured ? "fill-earth" : ""}`} />
                      {p.is_featured ? "Featured" : "Feature"}
                    </button>

                    <div className="ml-auto flex gap-1">
                      <Button aria-label="Edit" size="sm" variant="ghost" onClick={() => openEdit(p)} className="h-7 w-7 p-0">
                        <Edit className="h-3.5 w-3.5 text-muted-foreground" />
                      </Button>
                      <Button aria-label="Delete"
                        size="sm" variant="ghost"
                        onClick={() => { if (confirm(`Delete "${p.name}"?`)) deleteProduct.mutate(p.id); }}
                        className="h-7 w-7 p-0 text-muted-foreground hover:text-destructive hover:bg-destructive/10"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default AdminProducts;
