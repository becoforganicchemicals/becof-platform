import { useState, useEffect, useRef } from "react";
import { useLocation, Link } from "react-router-dom";
import Layout from "@/components/layout/Layout";
import { useCart } from "@/contexts/CartContext";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";
import { ArrowLeft, CheckCircle, Smartphone, Loader2, RefreshCw, Gift } from "lucide-react";
import PendingOrderBanner from "@/components/PendingOrderBanner";
import { useLoyaltyPoints, KES_PER_POINT_REDEEMED, MAX_REDEMPTION_FRACTION } from "@/hooks/useLoyaltyPoints";
import { getStoredAffiliate } from "@/lib/affiliate";
import SEO from "@/components/SEO";
import { trackMetaEvent } from "@/lib/metaPixel";
import { trackPurchase } from "@/lib/analytics";
import { formatSize, packUnitPrice, unitOf } from "@/lib/packs";
import { deliveryFeeFor, formatKes, FREE_DELIVERY_THRESHOLD } from "@/lib/delivery";
import { functionErrorMessage } from "@/lib/functionError";
import { addressProblem, useSavedAddresses, type SavedAddress } from "@/hooks/useSavedAddresses";
import { askSafaricom, isValidMpesaPhone, PAYMENT_POLL_MAX_ATTEMPTS, PAYMENT_POLL_MS, shouldAskSafaricom } from "@/lib/mpesa";

// A signed-in shopper's own checkout flow — never worth indexing.
const CheckoutSEO = () => (
  <SEO title="Checkout" description="Complete your Becof Organic Chemicals order." url="https://www.becoforganicchemicals.com/checkout" noindex />
);

type CheckoutStep = "loading" | "details" | "mpesa" | "polling" | "success";

const Checkout = () => {
  const location = useLocation();
  const { user, loading: authLoading } = useAuth();
  const { items, subtotal, clearCart } = useCart();
  const resumeOrderId = (location.state as any)?.resumeOrderId as string | undefined;
  const { balance: pointsBalance } = useLoyaltyPoints();

  const [couponCode, setCouponCode] = useState("");
  const [appliedCoupon, setAppliedCoupon] = useState<any>((location.state as any)?.coupon || null);
  const [discount, setDiscount] = useState((location.state as any)?.discount || 0);
  const [applyingCoupon, setApplyingCoupon] = useState(false);
  const [usePoints, setUsePoints] = useState(false);

  const maxPointsByCap = Math.floor(((subtotal - discount) * MAX_REDEMPTION_FRACTION) / KES_PER_POINT_REDEEMED);
  const pointsToRedeem = usePoints ? Math.min(pointsBalance, maxPointsByCap) : 0;
  const pointsDiscount = pointsToRedeem * KES_PER_POINT_REDEEMED;
  const deliveryFee = deliveryFeeFor(subtotal);
  const total = subtotal - discount - pointsDiscount + deliveryFee;

  const [step, setStep] = useState<CheckoutStep>(resumeOrderId ? "loading" : "details");
  const [form, setForm] = useState({ fullName: "", email: "", phone: "", address: "", city: "", notes: "" });

  // Saved delivery addresses (signed-in only). The default one fills the
  // form; a new address can be saved for next time.
  const { addresses, save: saveAddressToBook } = useSavedAddresses();
  const [selectedAddressId, setSelectedAddressId] = useState<string | null>(null);
  const [saveAddress, setSaveAddress] = useState(true);
  const pickAddress = (a: SavedAddress) => {
    setSelectedAddressId(a.id);
    setForm(prev => ({ ...prev, fullName: a.full_name, phone: a.phone, address: a.address, city: a.city }));
  };
  const newAddress = () => {
    setSelectedAddressId(null);
    setForm(prev => ({ ...prev, fullName: "", phone: "", address: "", city: "" }));
  };
  const prefilledAddress = useRef(false);
  useEffect(() => {
    if (prefilledAddress.current || !addresses.length) return;
    prefilledAddress.current = true;
    if (!form.address && !form.city) pickAddress(addresses.find(a => a.is_default) || addresses[0]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [addresses]);
  const [mpesaPhone, setMpesaPhone] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [orderId, setOrderId] = useState("");
  const [orderRef, setOrderRef] = useState("");
  const [receipt, setReceipt] = useState("");
  // Set only when resuming an existing order — its already-locked-in total
  // (post-discount) overrides the live cart-derived `total` in the mpesa/polling steps.
  const [resumedTotal, setResumedTotal] = useState<number | null>(null);
  const displayTotal = resumedTotal ?? total;
  const pollIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // Resume an existing unpaid order — skip straight to the M-Pesa step, no
  // re-entering shipping details or the coupon.
  useEffect(() => {
    if (!resumeOrderId || !user) return;
    (async () => {
      const { data, error } = await supabase
        .from("orders")
        .select("id, total_amount, shipping_address, phone_number, payment_status")
        .eq("id", resumeOrderId)
        .eq("user_id", user.id)
        .maybeSingle();

      if (error || !data || data.payment_status === "paid") {
        setStep("details");
        return;
      }

      setOrderId(data.id);
      setOrderRef(data.id.slice(0, 8).toUpperCase());
      setMpesaPhone(data.phone_number || (data.shipping_address as any)?.phone || "");
      setResumedTotal(data.total_amount);
      setStep("mpesa");
    })();
  }, [resumeOrderId, user]);

  const applyCoupon = async () => {
    if (!couponCode.trim()) return;
    setApplyingCoupon(true);
    const { data } = await supabase.from("coupons").select("*").eq("code", couponCode.trim().toUpperCase()).eq("is_active", true).maybeSingle();
    if (!data) { toast.error("Invalid or expired coupon"); setApplyingCoupon(false); return; }
    if (data.expires_at && new Date(data.expires_at) < new Date()) { toast.error("Coupon has expired"); setApplyingCoupon(false); return; }
    if (data.max_uses && data.current_uses >= data.max_uses) { toast.error("Coupon usage limit reached"); setApplyingCoupon(false); return; }
    if (data.min_order_amount && subtotal < Number(data.min_order_amount)) { toast.error(`Minimum order of KES ${Number(data.min_order_amount).toLocaleString()} required`); setApplyingCoupon(false); return; }

    const disc = data.discount_type === "percentage" ? subtotal * Number(data.discount_value) / 100 : Number(data.discount_value);
    setDiscount(Math.min(disc, subtotal));
    setAppliedCoupon(data);
    toast.success("Coupon applied!");
    setApplyingCoupon(false);
  };

  const removeCoupon = () => { setDiscount(0); setAppliedCoupon(null); setCouponCode(""); };

  // A fixed-amount coupon can't take off more than the products cost (it
  // never covers delivery). Say how much of it goes unused, so a big coupon on
  // a small order doesn't look broken.
  const couponUnused = appliedCoupon && appliedCoupon.discount_type !== "percentage"
    ? Math.max(0, Number(appliedCoupon.discount_value || 0) - discount)
    : 0;

  // Clear polling interval on unmount to prevent memory leaks
  useEffect(() => {
    return () => {
      if (pollIntervalRef.current) clearInterval(pollIntervalRef.current);
    };
  }, []);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    setForm(prev => ({ ...prev, [e.target.name]: e.target.value }));
  };

  /* ── Step 1: Create order, move to M-Pesa step ── */
  const handleSubmitDetails = async (e: React.FormEvent) => {
    e.preventDefault();
    if (items.length === 0) return;
    if (!form.fullName || !form.phone || !form.address || !form.city) {
      toast.error("Please fill all required fields"); return;
    }
    if (!user && !form.email) {
      toast.error("Please enter your email address"); return;
    }
    setSubmitting(true);

    const shippingAddress = {
      full_name: form.fullName, phone: form.phone,
      address: form.address, city: form.city,
    };

    // Resolve any active affiliate attribution (?aff=CODE, captured client-side
    // with a 30-day window) to its affiliate id — never trust the raw code
    // as a foreign key, resolve_affiliate_code only returns APPROVED affiliates.
    let affiliateId: string | null = null;
    const storedAffiliate = getStoredAffiliate();
    if (storedAffiliate) {
      const { data: resolvedId } = await supabase.rpc("resolve_affiliate_code", { _code: storedAffiliate.code });
      affiliateId = resolvedId || null;
    }

    // The pack size goes in the name too, so every existing view of an order
    // (admin, profile, emails) shows it without changes.
    const orderItemsPayload = items.map(item => ({
      product_id: item.product_id,
      variant_id: item.variant_id,
      pack_size_liters: item.pack.size_liters,
      product_name: `${item.product.name} — ${formatSize(item.pack.size_liters, unitOf(item.product.unit))}`,
      quantity: item.quantity,
      unit_price: packUnitPrice(item.pack, item.quantity),
      total_price: packUnitPrice(item.pack, item.quantity) * item.quantity,
    }));

    let newOrderId: string;

    if (user) {
      const { data: order, error } = await supabase.from("orders").insert({
        user_id: user.id,
        total_amount: total,
        delivery_fee: deliveryFee,
        shipping_address: shippingAddress,
        notes: form.notes || null,
        coupon_id: appliedCoupon?.id || null,
        discount_amount: discount,
        points_redeemed: pointsToRedeem,
        points_discount: pointsDiscount,
        payment_method: "mpesa",
        payment_status: "pending",
        status: "received",
        order_type: "standard",
        affiliate_id: affiliateId,
      }).select("id").single();

      if (error || !order) {
        toast.error("Failed to create order. Please try again.");
        setSubmitting(false); return;
      }

      // Prices are re-read from the database as the items are saved (see
      // migration 0008); the ones sent here are only a starting value.
      const { error: itemsError } = await supabase.from("order_items").insert(
        orderItemsPayload.map(item => ({ ...item, order_id: order.id }))
      );
      if (itemsError) {
        // Stop here: an order without its items can't be paid for
        // (mpesa-stk-push refuses it). Customers can't delete orders, so the
        // empty one stays unpaid for the admin to clear.
        console.error("Order items not saved:", itemsError);
        toast.error("Some items in your cart are no longer available. Please refresh your cart and try again.");
        setSubmitting(false); return;
      }
      newOrderId = order.id;

      // Remember a newly typed address, if they asked to. Never blocks the order.
      if (selectedAddressId === null && saveAddress) {
        const input = { label: form.city.trim().slice(0, 40) || "Home", full_name: form.fullName, phone: form.phone, address: form.address, city: form.city };
        if (!addressProblem(input)) saveAddressToBook(input).catch(() => {});
      }
    } else {
      // Guest checkout — routed through a service-role edge function since
      // orders/order_items RLS is scoped to auth.uid() and doesn't (and
      // shouldn't) grant anon write access directly.
      const { data, error } = await supabase.functions.invoke("create-guest-order", {
        body: {
          email: form.email,
          full_name: form.fullName,
          phone: form.phone,
          address: form.address,
          city: form.city,
          notes: form.notes || null,
          total_amount: total,
          delivery_fee: deliveryFee,
          coupon_id: appliedCoupon?.id || null,
          discount_amount: discount,
          affiliate_id: affiliateId,
          items: orderItemsPayload,
        },
      });

      if (error || !data?.success || !data?.order_id) {
        toast.error(error
          ? await functionErrorMessage(error, "Failed to create order. Please try again.")
          : "Failed to create order. Please try again.");
        setSubmitting(false); return;
      }
      newOrderId = data.order_id;
    }

    // Coupon usage and points redemption are intentionally NOT applied here.
    // This order is still payment_status: "pending" — if the customer
    // abandons the M-Pesa step or the payment fails, nothing should be
    // spent. Both are applied server-side (mpesa-callback / mpesa-stk-query)
    // at the exact moment payment_status actually transitions to "paid".

    // Send the admin alert for the new (unpaid) order. The customer is NOT
    // emailed here — their first email is "Payment Confirmed" once M-Pesa
    // actually confirms the payment (mpesa-callback / mpesa-stk-push mock).
    await supabase.functions.invoke("send-order-email", {
      body: { order_id: newOrderId, order_type: "standard", type: "order_placed" },
    });

    setOrderId(newOrderId);
    setOrderRef(newOrderId.slice(0, 8).toUpperCase());
    setMpesaPhone(form.phone);
    setSubmitting(false);
    setStep("mpesa");
  };

  /* ── Step 2: Trigger STK Push ── */
  const handleStkPush = async () => {
    if (!mpesaPhone) { toast.error("Enter your M-Pesa phone number"); return; }
    // Same normalisation mpesa-stk-push applies server-side — catch an
    // obviously malformed number here with a specific message, instead of
    // letting it reach Daraja and come back as a generic "request failed".
    if (!isValidMpesaPhone(mpesaPhone)) {
      toast.error("Enter a valid Safaricom number, e.g. 0712 345 678");
      return;
    }
    setSubmitting(true);

    // The function works out the amount from the order itself; the amount
    // sent here is ignored.
    const { data, error } = await supabase.functions.invoke("mpesa-stk-push", {
      body: { phone: mpesaPhone, order_id: orderId, order_type: "standard" },
    });

    if (error || !data?.success) {
      toast.error(error
        ? await functionErrorMessage(error, "Failed to send payment request. Try again.")
        : data?.error || "Failed to send payment request. Try again.");
      setSubmitting(false); return;
    }

    toast.success("Check your phone — enter your M-Pesa PIN to pay");
    setSubmitting(false);
    setStep("polling");
    pollForPayment();
  };

  /* ── Step 3: Poll DB for payment confirmation ── */
  const pollForPayment = () => {
    // Clear any existing interval before starting a new one
    if (pollIntervalRef.current) clearInterval(pollIntervalRef.current);

    let attempts = 0;

    pollIntervalRef.current = setInterval(async () => {
      attempts++;
      if (shouldAskSafaricom(attempts)) askSafaricom(orderId, "standard");

      // Logged-in orders are read directly (RLS: auth.uid() = user_id).
      // Guest orders have no session to authorize that read, so they go
      // through a SECURITY DEFINER RPC scoped to user_id IS NULL rows only.
      let data: { payment_status: string; mpesa_receipt_number: string | null } | null = null;
      if (user) {
        const { data: row } = await supabase
          .from("orders")
          .select("payment_status, mpesa_receipt_number")
          .eq("id", orderId)
          .single();
        data = row;
      } else {
        const { data: rows } = await supabase.rpc("get_guest_order_status", { _order_id: orderId });
        data = rows?.[0] || null;
      }

      if (data?.payment_status === "paid") {
        clearInterval(pollIntervalRef.current!);
        pollIntervalRef.current = null;
        setReceipt(data.mpesa_receipt_number || "");
        trackMetaEvent("Purchase", { value: displayTotal, currency: "KES" }, orderId);
        // A resumed order's items aren't necessarily what's in the cart now,
        // so only itemise purchases placed in this checkout session.
        trackPurchase(
          orderId,
          displayTotal,
          resumeOrderId
            ? []
            : items.map((item) => ({
                // Same ID as the pack's g:id in merchant-feed.xml
                item_id: item.pack.sku || item.pack.id || item.product_id,
                item_name: item.product.name,
                item_variant: formatSize(item.pack.size_liters, unitOf(item.product.unit)),
                price: packUnitPrice(item.pack, item.quantity),
                quantity: item.quantity,
              })),
        );
        await clearCart();
        setStep("success");
      } else if (data?.payment_status === "failed" || data?.payment_status === "cancelled") {
        clearInterval(pollIntervalRef.current!);
        pollIntervalRef.current = null;
        toast.error(
          data.payment_status === "cancelled"
            ? "Payment cancelled. Tap resend to try again."
            : "Payment failed. Tap resend to try again."
        );
      } else if (attempts >= PAYMENT_POLL_MAX_ATTEMPTS) {
        clearInterval(pollIntervalRef.current!);
        pollIntervalRef.current = null;
        toast.error("Payment timeout. If you paid, check your orders in your profile.");
      }
    }, PAYMENT_POLL_MS);
  };

  // AuthContext resolves asynchronously — check its own loading state first,
  // so an already-logged-in visitor doesn't briefly see a "sign in" wall on
  // every hard refresh before the session actually resolves.
  if (authLoading) return (
    <Layout>
      <div className="container py-24 flex justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    </Layout>
  );

  /* ── LOADING (resuming an existing order) ── */
  if (step === "loading") return (
    <Layout>
      <div className="container py-24 flex justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    </Layout>
  );

  if (items.length === 0 && step === "details") return (
    <Layout>
      <div className="container py-20 text-center">
        <h1 className="text-2xl font-bold mb-4">Your cart is empty</h1>
        <Link to="/products"><Button>Browse Products</Button></Link>
      </div>
    </Layout>
  );

  /* ── SUCCESS ── */
  if (step === "success") return (
    <Layout>
      <div className="container py-20 text-center">
        <div className="bg-card rounded-2xl border border-border p-10 shadow-sm max-w-lg mx-auto">
          <CheckCircle className="h-16 w-16 text-primary mx-auto mb-4" />
          <h1 className="text-3xl font-bold mb-2">Payment Confirmed!</h1>
          <p className="text-muted-foreground mb-1">Order #{orderRef}</p>
          {receipt && <p className="text-sm text-primary font-medium mb-4">M-Pesa Receipt: {receipt}</p>}
          <p className="text-sm text-muted-foreground mb-8">
            A confirmation email has been sent to you. We'll notify you when your order is dispatched.
          </p>
          {!user && (
            <p className="text-sm text-muted-foreground mb-6">
              <Link to="/signin" className="text-primary font-medium hover:underline">Create an account</Link> to track this order and future purchases.
            </p>
          )}
          <div className="flex gap-3 justify-center">
            {user && <Link to="/profile"><Button variant="outline">View My Orders</Button></Link>}
            <Link to="/products"><Button>Continue Shopping</Button></Link>
          </div>
        </div>
      </div>
    </Layout>
  );

  /* ── POLLING ── */
  if (step === "polling") return (
    <Layout>
      <div className="container py-20 text-center">
        <div className="bg-card rounded-2xl border border-border p-10 shadow-sm max-w-lg mx-auto">
          <div className="w-16 h-16 bg-primary/10 rounded-full flex items-center justify-center mx-auto mb-4">
            <Smartphone className="h-8 w-8 text-primary" />
          </div>
          <h1 className="text-2xl font-bold mb-2">Enter Your PIN</h1>
          <p className="text-muted-foreground mb-6">
            An M-Pesa prompt has been sent to <span className="font-semibold text-foreground">{mpesaPhone}</span>.<br />
            Please enter your PIN to complete payment of <span className="font-semibold text-primary">KES {displayTotal.toLocaleString()}</span>.
          </p>

          <div className="flex items-center justify-center gap-2 text-sm text-muted-foreground mb-6">
            <Loader2 className="h-4 w-4 animate-spin" />
            Waiting for payment confirmation…
          </div>

          <div className="bg-muted/50 rounded-xl p-4 mb-6 text-left text-sm">
            <p className="font-medium text-foreground mb-1">Paying to:</p>
            <p className="text-muted-foreground">Becof Organic Chemicals Limited</p>
            <p className="text-muted-foreground text-xs mt-1">Order #{orderRef}</p>
          </div>

          <Button
            variant="outline"
            className="w-full gap-2"
            onClick={() => handleStkPush()}
          >
            <RefreshCw className="h-4 w-4" /> Resend Payment Request
          </Button>
          <p className="text-xs text-muted-foreground mt-3">
            Didn't receive a prompt? Check your phone is on and has M-Pesa enabled, then resend.
          </p>
        </div>
      </div>
    </Layout>
  );

  /* ── MPESA STEP ── */
  if (step === "mpesa") return (
    <Layout>
      <div className="container py-10">
       <div className="max-w-lg mx-auto">
        {resumedTotal === null ? (
          <button onClick={() => setStep("details")} className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-primary mb-6">
            <ArrowLeft className="h-4 w-4" /> Back to details
          </button>
        ) : (
          <Link to="/cart" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-primary mb-6">
            <ArrowLeft className="h-4 w-4" /> Back to Cart
          </Link>
        )}

        <div className="bg-card rounded-2xl border border-border p-8 shadow-sm">
          <div className="flex items-center gap-3 mb-6">
            <div className="w-10 h-10 bg-primary/10 rounded-xl flex items-center justify-center">
              <Smartphone className="h-5 w-5 text-primary" />
            </div>
            <div>
              <h1 className="text-xl font-bold">Pay via M-Pesa</h1>
              <p className="text-sm text-muted-foreground">Order #{orderRef}</p>
            </div>
          </div>

          {/* Amount summary */}
          <div className="bg-primary/5 border border-primary/20 rounded-xl p-4 mb-6">
            <div className="flex justify-between items-center">
              <span className="text-muted-foreground text-sm">Amount to Pay</span>
              <span className="text-2xl font-bold text-primary">KES {displayTotal.toLocaleString()}</span>
            </div>
            {resumedTotal === null && discount > 0 && (
              <p className="text-xs text-primary mt-1">Includes discount of KES {discount.toLocaleString()}</p>
            )}
          </div>

          <div className="space-y-4">
            <div>
              <Label htmlFor="mpesaPhone">M-Pesa Phone Number</Label>
              <Input
                id="mpesaPhone"
                placeholder="07XX XXX XXX or 2547XX XXX XXX"
                value={mpesaPhone}
                onChange={e => setMpesaPhone(e.target.value)}
                className="mt-1"
              />
              <p className="text-xs text-muted-foreground mt-1">
                You will receive an STK push on this number to enter your PIN.
              </p>
            </div>

            <Button
              onClick={handleStkPush}
              disabled={submitting || !mpesaPhone}
              className="w-full h-12 text-base gap-2"
            >
              {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Smartphone className="h-4 w-4" />}
              {submitting ? "Sending request…" : "Send M-Pesa Request"}
            </Button>
          </div>

          <div className="mt-6 p-4 bg-muted/50 rounded-xl text-xs text-muted-foreground space-y-1">
            <p className="font-medium text-foreground">How it works:</p>
            <p>1. Click "Send M-Pesa Request"</p>
            <p>2. A pop-up will appear on your phone</p>
            <p>3. Enter your M-Pesa PIN to confirm payment</p>
            <p>4. You'll receive a confirmation SMS from M-Pesa</p>
          </div>
        </div>
       </div>
      </div>
    </Layout>
  );

  /* ── DETAILS STEP ── */
  return (
    <Layout>
      <CheckoutSEO />
      <section className="py-12 md:py-16">
        <div className="container">
          <Link to="/cart" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-primary mb-6">
            <ArrowLeft className="h-4 w-4" /> Back to Cart
          </Link>
          <h1 className="text-3xl font-bold mb-8">Checkout</h1>
          <PendingOrderBanner />

          <div className="grid md:grid-cols-5 gap-10">
            <form onSubmit={handleSubmitDetails} className="md:col-span-3 space-y-4">
              <h2 className="font-semibold text-lg">Shipping Details</h2>
              {!user && (
                <p className="text-xs text-muted-foreground -mt-2">
                  Checking out as a guest. <Link to="/signin" className="text-primary hover:underline">Sign in</Link> to track orders and earn loyalty points.
                </p>
              )}
              {user && addresses.length > 0 && (
                <div className="space-y-2">
                  <p className="text-sm font-medium">Deliver to</p>
                  <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Saved addresses">
                    {addresses.map(a => {
                      const active = selectedAddressId === a.id;
                      return (
                        <button key={a.id} type="button" role="radio" aria-checked={active} onClick={() => pickAddress(a)}
                          className={`rounded-lg border px-3 py-2 text-left text-sm transition-colors ${active ? "border-primary bg-primary/10 ring-1 ring-primary" : "border-border hover:border-primary/50"}`}>
                          <span className="block font-semibold">{a.label}</span>
                          <span className="block text-xs text-muted-foreground">{a.address}, {a.city}</span>
                        </button>
                      );
                    })}
                    <button type="button" role="radio" aria-checked={selectedAddressId === null} onClick={newAddress}
                      className={`rounded-lg border px-3 py-2 text-left text-sm transition-colors ${selectedAddressId === null ? "border-primary bg-primary/10 ring-1 ring-primary" : "border-border hover:border-primary/50"}`}>
                      <span className="block font-semibold">New address</span>
                      <span className="block text-xs text-muted-foreground">Type a different one</span>
                    </button>
                  </div>
                </div>
              )}
              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="fullName">Full Name *</Label>
                  <Input id="fullName" name="fullName" value={form.fullName} onChange={handleChange} required />
                </div>
                <div>
                  <Label htmlFor="phone">Phone Number *</Label>
                  <Input id="phone" name="phone" value={form.phone} onChange={handleChange} required placeholder="+254..." />
                </div>
              </div>
              {!user && (
                <div>
                  <Label htmlFor="email">Email Address *</Label>
                  <Input id="email" name="email" type="email" value={form.email} onChange={handleChange} required placeholder="you@example.com" />
                  <p className="text-xs text-muted-foreground mt-1">We'll send your order confirmation and receipt here.</p>
                </div>
              )}
              <div>
                <Label htmlFor="address">Address *</Label>
                <Input id="address" name="address" value={form.address} onChange={handleChange} required />
              </div>
              <div>
                <Label htmlFor="city">City / Town *</Label>
                <Input id="city" name="city" value={form.city} onChange={handleChange} required />
              </div>
              {user && selectedAddressId === null && (
                <label className="flex items-center gap-2 text-sm cursor-pointer">
                  <input type="checkbox" checked={saveAddress} onChange={e => setSaveAddress(e.target.checked)} className="h-4 w-4 accent-primary" />
                  Save this address to my account for next time
                </label>
              )}
              <div>
                <Label htmlFor="notes">Order Notes (optional)</Label>
                <Textarea id="notes" name="notes" value={form.notes} onChange={handleChange} placeholder="Special delivery instructions..." />
              </div>
              <div className="bg-muted/50 border border-border rounded-xl p-4 text-sm text-muted-foreground">
                <p className="font-medium text-foreground mb-1">📦 Delivery</p>
                {deliveryFee === 0 ? (
                  <p>Your order qualifies for free delivery anywhere in Kenya.</p>
                ) : (
                  <>
                    <p>{formatKes(deliveryFee)} delivery anywhere in Kenya.</p>
                    <p>Included in your total.</p>
                    <p>Free on orders over {formatKes(FREE_DELIVERY_THRESHOLD)}.</p>
                  </>
                )}
              </div>
              <Button type="submit" className="w-full" size="lg" disabled={submitting}>
                {submitting ? <><Loader2 className="h-4 w-4 animate-spin mr-2" />Processing…</> : `Continue to Payment · KES ${total.toLocaleString()}`}
              </Button>
            </form>

            {/* Order Summary */}
            <div className="md:col-span-2 bg-card rounded-2xl border border-border p-5 h-fit sticky top-20 space-y-3">
              <h2 className="font-semibold">Order Summary ({items.length} items)</h2>
              <div className="space-y-2 max-h-60 overflow-y-auto">
                {items.map(item => (
                  <div key={item.id} className="flex justify-between text-sm">
                    <span className="text-muted-foreground">{item.product.name} ({formatSize(item.pack.size_liters, unitOf(item.product.unit))}) × {item.quantity}</span>
                    <span>KES {(packUnitPrice(item.pack, item.quantity) * item.quantity).toLocaleString()}</span>
                  </div>
                ))}
              </div>
              <div className="border-t border-border pt-2 space-y-1 text-sm">
                <div className="flex justify-between"><span className="text-muted-foreground">Subtotal</span><span>KES {subtotal.toLocaleString()}</span></div>
                {discount > 0 && <div className="flex justify-between text-primary"><span>Discount ({appliedCoupon?.code})</span><span>-KES {discount.toLocaleString()}</span></div>}
                {pointsDiscount > 0 && <div className="flex justify-between text-primary"><span>Points redeemed ({pointsToRedeem} pts)</span><span>-KES {pointsDiscount.toLocaleString()}</span></div>}
                <div className="flex justify-between"><span className="text-muted-foreground">Delivery</span><span>{deliveryFee === 0 ? "Free" : formatKes(deliveryFee)}</span></div>
                <div className="flex justify-between font-bold text-lg pt-1"><span>Total</span><span className="text-primary">KES {total.toLocaleString()}</span></div>
              </div>

              {/* Coupon */}
              {!appliedCoupon ? (
                <div className="flex gap-2">
                  <Input placeholder="Coupon code" value={couponCode} onChange={e => setCouponCode(e.target.value)} className="uppercase" />
                  <Button type="button" variant="outline" onClick={applyCoupon} disabled={applyingCoupon}>Apply</Button>
                </div>
              ) : (
                <div className="space-y-1">
                  <div className="flex items-center justify-between bg-primary/10 p-2 rounded-lg text-sm">
                    <span className="font-medium text-primary">{appliedCoupon.code} applied</span>
                    <Button type="button" variant="ghost" size="sm" onClick={removeCoupon}>Remove</Button>
                  </div>
                  {couponUnused > 0 && (
                    <p className="text-xs text-muted-foreground">
                      {appliedCoupon.code} is worth KES {Number(appliedCoupon.discount_value).toLocaleString()}, but coupons
                      only cover products, not delivery, so KES {couponUnused.toLocaleString()} of it is unused on this order.
                    </p>
                  )}
                </div>
              )}

              {/* Loyalty points */}
              {pointsBalance > 0 && (
                <label className="flex items-center justify-between gap-2 bg-muted/50 p-3 rounded-lg text-sm cursor-pointer">
                  <span className="flex items-center gap-2">
                    <Gift className="h-4 w-4 text-primary shrink-0" />
                    Use points ({pointsBalance} available, up to {maxPointsByCap} on this order)
                  </span>
                  <input type="checkbox" checked={usePoints} onChange={e => setUsePoints(e.target.checked)} className="accent-primary h-4 w-4 shrink-0" />
                </label>
              )}

              {deliveryFee > 0 && (
                <p className="text-xs text-muted-foreground pt-2">
                  Add {formatKes(FREE_DELIVERY_THRESHOLD - subtotal)} more for free delivery.
                </p>
              )}
            </div>
          </div>
        </div>
      </section>
    </Layout>
  );
};

export default Checkout;
