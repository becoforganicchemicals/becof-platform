import { Link } from "react-router-dom";
import Layout from "@/components/layout/Layout";
import { useCart } from "@/contexts/CartContext";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Minus, Plus, Trash2, ShoppingBag, ArrowRight } from "lucide-react";
import { motion } from "framer-motion";
import PendingOrderBanner from "@/components/PendingOrderBanner";
import RecommendedProducts from "@/components/RecommendedProducts";
import SEO from "@/components/SEO";
import { deliveryFeeFor, formatKes, FREE_DELIVERY_THRESHOLD } from "@/lib/delivery";
import { formatSize, packUnitPrice, unitOf, type PackSize } from "@/lib/packs";
import { nextTier } from "@/lib/tiers";

// Pack price on this line, with the bulk price and the next tier to reach.
const CartLinePrice = ({ pack, quantity }: { pack: PackSize; quantity: number }) => {
  const unit = packUnitPrice(pack, quantity);
  const next = nextTier(pack.price, pack.variant_price_tiers, quantity);
  return (
    <div className="mt-1">
      <p className="text-primary font-bold">
        {formatKes(unit)}{" "}
        {unit < pack.price && (
          <>
            <span className="text-sm font-normal text-muted-foreground line-through">{formatKes(pack.price)}</span>{" "}
            <span className="text-xs font-normal rounded-full bg-success/10 text-success border border-success/20 px-2 py-0.5">Bulk price</span>
          </>
        )}
      </p>
      {next && (
        <p className="text-xs text-muted-foreground mt-0.5">
          Add {next.min_quantity - quantity} more to pay {formatKes(Number(next.unit_price))} per pack.
        </p>
      )}
    </div>
  );
};

// A signed-in shopper's own cart contents — never worth indexing.
const CartSEO = () => (
  <SEO title="Cart" description="Your Becof Organic Chemicals shopping cart." url="https://www.becoforganicchemicals.com/cart" noindex />
);

const Cart = () => {
  const { loading: authLoading } = useAuth();
  const { items, loading, subtotal, updateQuantity, removeFromCart, amountInCart } = useCart();
  const deliveryFee = deliveryFeeFor(subtotal);

  // Cart works for guests too (CartContext falls back to a localStorage
  // cart when signed out) — still wait on authLoading first so a logged-in
  // visitor's real DB-backed cart doesn't flash an empty/guest state for an
  // instant on hard refresh before the session resolves.
  if (authLoading) return <Layout><div className="min-h-[60vh] flex items-center justify-center"><div className="animate-spin h-8 w-8 border-4 border-primary border-t-transparent rounded-full" /></div></Layout>;

  if (loading) return <Layout><div className="min-h-[60vh] flex items-center justify-center"><div className="animate-spin h-8 w-8 border-4 border-primary border-t-transparent rounded-full" /></div></Layout>;

  if (items.length === 0) return (
    <Layout>
      <CartSEO />
      <div className="container py-20 text-center">
        <ShoppingBag className="h-16 w-16 mx-auto text-muted-foreground mb-4" />
        <h1 className="text-2xl font-bold mb-2">Your cart is empty</h1>
        <p className="text-muted-foreground mb-6">Browse our products and add items to get started.</p>
        <div className="max-w-md mx-auto text-left"><PendingOrderBanner /></div>
        <Link to="/products"><Button>Browse Products</Button></Link>
      </div>
    </Layout>
  );

  return (
    <Layout>
      <CartSEO />
      <section className="py-12 md:py-16">
        <div className="container">
          <h1 className="text-3xl font-bold mb-8">Shopping Cart</h1>
          <PendingOrderBanner />
          <div className="grid lg:grid-cols-3 gap-10">
            <div className="lg:col-span-2 space-y-4">
              {items.map((item, i) => (
                <motion.div key={item.id} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.05 }}
                  className="flex gap-4 p-4 bg-card rounded-2xl border border-border">
                  <Link to={`/products/${item.product.slug}`} className="w-20 h-20 rounded-lg overflow-hidden bg-muted shrink-0">
                    <img src={item.pack.image_url || item.product.images?.[0] || "/placeholder.svg"} alt={item.product.name} className="w-full h-full object-cover" />
                  </Link>
                  <div className="flex-1 min-w-0">
                    <Link to={`/products/${item.product.slug}`} className="font-semibold hover:text-primary">{item.product.name}</Link>
                    <p className="text-sm text-muted-foreground">
                      {formatSize(item.pack.size_liters, unitOf(item.product.unit))} pack
                    </p>
                    <CartLinePrice pack={item.pack} quantity={item.quantity} />
                    <div className="flex items-center gap-2 mt-2">
                      <div className="flex items-center border border-border rounded-md">
                        <Button variant="ghost" size="icon" className="h-8 w-8" aria-label={`Decrease quantity of ${item.product.name}`} onClick={() => updateQuantity(item.id, item.quantity - 1)}><Minus className="h-3 w-3" /></Button>
                        <span className="w-8 text-center text-sm">{item.quantity}</span>
                        <Button
                          variant="ghost" size="icon" className="h-8 w-8"
                          aria-label={`Increase quantity of ${item.product.name}`}
                          disabled={amountInCart(item.product_id) + item.pack.size_liters > item.product.stock_quantity}
                          onClick={() => updateQuantity(item.id, item.quantity + 1)}
                        ><Plus className="h-3 w-3" /></Button>
                      </div>
                      <Button variant="ghost" size="icon" className="h-8 w-8 text-destructive" aria-label={`Remove ${item.product.name} from cart`} onClick={() => removeFromCart(item.id)}><Trash2 className="h-3.5 w-3.5" /></Button>
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="font-bold">{formatKes(packUnitPrice(item.pack, item.quantity) * item.quantity)}</p>
                  </div>
                </motion.div>
              ))}
            </div>

            {/* Summary */}
            <div className="bg-card rounded-2xl border border-border p-6 h-fit sticky top-20 space-y-4">
              <h2 className="font-bold text-lg">Order Summary</h2>
              <div className="space-y-2 text-sm">
                <div className="flex justify-between"><span className="text-muted-foreground">Subtotal</span><span>KES {subtotal.toLocaleString()}</span></div>
                <div className="flex justify-between"><span className="text-muted-foreground">Delivery (anywhere in Kenya)</span><span>{deliveryFee === 0 ? "Free" : formatKes(deliveryFee)}</span></div>
                <div className="border-t border-border pt-2 flex justify-between font-bold text-lg"><span>Total</span><span className="text-primary">{formatKes(subtotal + deliveryFee)}</span></div>
              </div>
              {deliveryFee > 0 && (
                <p className="text-xs text-primary font-medium">
                  Add {formatKes(FREE_DELIVERY_THRESHOLD - subtotal)} more for free delivery.
                </p>
              )}
              <p className="text-xs text-muted-foreground">Have a coupon code? You can apply it on the checkout page.</p>

              <Link to="/checkout">
                <Button className="w-full gap-2" size="lg"><span>Checkout</span><ArrowRight className="h-4 w-4" /></Button>
              </Link>
            </div>
          </div>

          <RecommendedProducts title="You may also need" showAddButton className="mt-16" />
        </div>
      </section>
    </Layout>
  );
};

export default Cart;
