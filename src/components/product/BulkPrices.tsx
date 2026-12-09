import { formatKes } from "@/lib/delivery";
import { packUnitPrice, type PackSize } from "@/lib/packs";
import { usefulTiers } from "@/lib/tiers";

// "Buy more, pay less" for the selected pack. Hidden when the pack has no
// bulk prices. The tier the chosen quantity reaches is highlighted.
const BulkPrices = ({ pack, quantity, sizeLabel }: { pack: PackSize; quantity: number; sizeLabel: string }) => {
  const tiers = usefulTiers(pack.price, pack.variant_price_tiers);
  if (!tiers.length) return null;
  const current = packUnitPrice(pack, quantity);

  return (
    <div className="rounded-2xl border border-border bg-card p-4 space-y-2">
      <p className="text-sm font-semibold">Buy more, pay less ({sizeLabel} pack)</p>
      <ul className="flex flex-wrap gap-2 text-sm">
        <li className={`rounded-full border px-3 py-1 ${current === pack.price ? "border-primary bg-primary/10 text-primary" : "border-border text-muted-foreground"}`}>
          1–{tiers[0].min_quantity - 1}: {formatKes(pack.price)} each
        </li>
        {tiers.map((t, i) => {
          const upTo = tiers[i + 1] ? `–${tiers[i + 1].min_quantity - 1}` : "+";
          const active = quantity >= t.min_quantity && (!tiers[i + 1] || quantity < tiers[i + 1].min_quantity);
          return (
            <li
              key={t.min_quantity}
              className={`rounded-full border px-3 py-1 ${active ? "border-primary bg-primary/10 text-primary" : "border-border text-muted-foreground"}`}
            >
              {t.min_quantity}{upTo}: {formatKes(Number(t.unit_price))} each
            </li>
          );
        })}
      </ul>
      <p className="text-xs text-muted-foreground">The price drops automatically in your cart.</p>
    </div>
  );
};

export default BulkPrices;
