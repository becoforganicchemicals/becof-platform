import { lazy, Suspense, useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { MapPin, Phone, Navigation, Building2, Search } from "lucide-react";
import Layout from "@/components/layout/Layout";
import SEO from "@/components/SEO";
import PageHeader from "@/components/shared/PageHeader";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { fetchPartnerProfiles } from "@/lib/publicData";
import { getPrerendered } from "@/lib/prerenderData";
import type { MapPin as Pin } from "@/components/LocatorMap";

// The map is browser-only and fairly heavy: load it after the page.
const LocatorMap = lazy(() => import("@/components/LocatorMap"));

type Partner = {
  id: string; display_name: string; tagline?: string | null; logo_url?: string | null;
  phone?: string | null; address?: string | null; county?: string | null; town?: string | null;
  latitude?: number | null; longitude?: number | null; featured?: boolean | null;
  partner_type?: string | null;
};

// Only partners who sell Becof products to farmers belong here: research
// bodies, sponsors, suppliers and the like stay on the Partners page.
const SELLING_TYPES = new Set(["agrovet", "cooperative", "wholesale_distributor", "general_trader"]);
const sellsToFarmers = (p: Partner) => SELLING_TYPES.has(p.partner_type ?? "");

const directionsUrl = (p: Partner) =>
  p.latitude != null && p.longitude != null
    ? `https://www.google.com/maps/dir/?api=1&destination=${p.latitude},${p.longitude}`
    : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent([p.display_name, p.town, p.county, "Kenya"].filter(Boolean).join(", "))}`;

const selectClass = "w-full border border-border rounded-md px-3 py-2 text-sm bg-background focus:outline-none focus:ring-2 focus:ring-primary";

const Distributors = () => {
  const [partners, setPartners] = useState<Partner[]>(() => (getPrerendered<Partner[]>("partnerProfiles") ?? []).filter(sellsToFarmers));
  const [products, setProducts] = useState<{ id: string; name: string }[]>([]);
  const [stock, setStock] = useState<{ partner_profile_id: string; product_id: string }[]>([]);
  const [county, setCounty] = useState("");
  const [productId, setProductId] = useState("");
  const [query, setQuery] = useState("");
  const [focusId, setFocusId] = useState<string | null>(null);

  useEffect(() => {
    fetchPartnerProfiles().then((rows) => setPartners((rows as Partner[]).filter(sellsToFarmers))).catch(() => {});
    supabase.from("products").select("id, name").eq("is_published", true).order("name")
      .then(({ data }) => setProducts(data || []));
    // Which distributors have which products in stock (no quantities).
    supabase.rpc("partner_products_in_stock").then(({ data }) => setStock(data || []));
  }, []);

  const counties = useMemo(
    () => [...new Set(partners.map((p) => p.county).filter(Boolean) as string[])].sort(),
    [partners],
  );
  const productsAt = useMemo(() => {
    const names = new Map(products.map((p) => [p.id, p.name]));
    const by = new Map<string, string[]>();
    for (const s of stock) {
      const name = names.get(s.product_id);
      if (name) by.set(s.partner_profile_id, [...(by.get(s.partner_profile_id) || []), name]);
    }
    return by;
  }, [stock, products]);

  const shown = useMemo(() => partners.filter((p) => {
    if (county && p.county !== county) return false;
    if (productId && !stock.some((s) => s.partner_profile_id === p.id && s.product_id === productId)) return false;
    const q = query.trim().toLowerCase();
    if (q && ![p.display_name, p.town, p.county, p.address].some((v) => v?.toLowerCase().includes(q))) return false;
    return true;
  }), [partners, county, productId, query, stock]);

  const pins: Pin[] = useMemo(
    () => shown
      .filter((p) => p.latitude != null && p.longitude != null)
      .map((p) => ({ id: p.id, lat: p.latitude!, lng: p.longitude!, title: p.display_name, subtitle: [p.town, p.county].filter(Boolean).join(", ") })),
    [shown],
  );
  const onSelect = useCallback((id: string) => {
    setFocusId(id);
    document.getElementById(`distributor-${id}`)?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }, []);

  return (
    <Layout>
      <SEO
        title="Find a Distributor"
        description="Find a Becof Organic Chemicals distributor or agro-dealer near you in Kenya: location, phone number, directions and which products they stock."
        url="https://www.becoforganicchemicals.com/distributors"
      />
      <PageHeader
        eyebrow="Find a distributor"
        title="Buy Becof products near you"
        description="Becof's approved distributors and agro-dealers across Kenya. Call ahead to check stock, or order online for delivery anywhere in the country."
      />

      <section className="py-12 md:py-16">
        <div className="container">
          <div className="grid gap-6 sm:grid-cols-3 mb-10">
            <div className="relative">
              <label htmlFor="locator-search" className="sr-only">Search by name or town</label>
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" aria-hidden />
              <Input id="locator-search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search by name or town" className="pl-9" />
            </div>
            <div>
              <label htmlFor="locator-county" className="sr-only">County</label>
              <select id="locator-county" value={county} onChange={(e) => setCounty(e.target.value)} className={selectClass}>
                <option value="">All counties</option>
                {counties.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>
            <div>
              <label htmlFor="locator-product" className="sr-only">Product in stock</label>
              <select id="locator-product" value={productId} onChange={(e) => setProductId(e.target.value)} className={selectClass}>
                <option value="">Any product</option>
                {products.map((p) => <option key={p.id} value={p.id}>Has {p.name} in stock</option>)}
              </select>
            </div>
          </div>

          <div className="grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)] gap-10">
            <div className="min-w-0 space-y-6 order-2 lg:order-1">
              <p className="text-sm text-muted-foreground">
                {shown.length === 1 ? "1 distributor" : `${shown.length} distributors`}
                {county ? ` in ${county}` : ""}
              </p>
              {shown.length === 0 ? (
                <div className="rounded-2xl border border-border bg-card p-6 text-sm text-muted-foreground">
                  No distributors match yet. <Link to="/products" className="text-primary hover:underline">Order online</Link> for
                  delivery anywhere in Kenya, or <Link to="/partners" className="text-primary hover:underline">become a distributor</Link> in your area.
                </div>
              ) : shown.map((p) => {
                const inStock = productsAt.get(p.id) || [];
                return (
                  <div
                    key={p.id}
                    id={`distributor-${p.id}`}
                    className={`rounded-2xl border bg-card p-5 shadow-sm transition-colors ${focusId === p.id ? "border-primary ring-1 ring-primary" : "border-border"}`}
                  >
                    <div className="flex gap-4">
                      <div className="w-14 h-14 rounded-xl border border-border bg-background overflow-hidden flex items-center justify-center shrink-0">
                        {p.logo_url ? <img src={p.logo_url} alt="" className="max-w-full max-h-full object-contain p-1" /> : <Building2 className="h-6 w-6 text-muted-foreground" aria-hidden />}
                      </div>
                      <div className="min-w-0 flex-1">
                        <h2 className="font-bold text-lg leading-tight">{p.display_name}</h2>
                        {p.tagline && <p className="text-xs text-muted-foreground mt-0.5">{p.tagline}</p>}
                        {(p.address || p.town || p.county) && (
                          <p className="flex items-start gap-1.5 text-sm text-muted-foreground mt-2">
                            <MapPin className="h-4 w-4 shrink-0 mt-0.5" aria-hidden />
                            {[p.address, p.town, p.county].filter(Boolean).join(", ")}
                          </p>
                        )}
                        {inStock.length > 0 && (
                          <div className="flex flex-wrap gap-1 mt-3">
                            {inStock.map((name) => (
                              <span key={name} className="text-xs rounded-full bg-success/10 text-success border border-success/20 px-2 py-0.5">{name} in stock</span>
                            ))}
                          </div>
                        )}
                        <div className="flex flex-wrap gap-2 mt-4">
                          {p.phone && (
                            <a href={`tel:${p.phone.replace(/\s/g, "")}`}>
                              <Button size="sm" variant="outline" className="gap-1.5"><Phone className="h-3.5 w-3.5" /> {p.phone}</Button>
                            </a>
                          )}
                          <a href={directionsUrl(p)} target="_blank" rel="noopener noreferrer">
                            <Button size="sm" variant="outline" className="gap-1.5"><Navigation className="h-3.5 w-3.5" /> Directions</Button>
                          </a>
                          {p.latitude != null && p.longitude != null && (
                            <Button size="sm" variant="ghost" onClick={() => setFocusId(p.id)} className="gap-1.5">
                              <MapPin className="h-3.5 w-3.5" /> Show on map
                            </Button>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="order-1 lg:order-2 lg:sticky lg:top-24 h-[22rem] lg:h-[36rem]">
              <Suspense fallback={<div className="h-full rounded-2xl border border-border bg-muted" />}>
                <LocatorMap pins={pins} focusId={focusId} onSelect={onSelect} />
              </Suspense>
            </div>
          </div>
        </div>
      </section>
    </Layout>
  );
};

export default Distributors;
