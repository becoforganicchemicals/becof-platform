-- Security fixes: who can grant roles, what a customer can put on an order,
-- and where order prices come from.
--
-- "Privileged" below means one of: a direct database session (no API JWT, e.g.
-- migrations or the SQL editor), our edge functions (service role), or a
-- signed-in admin / super admin. Everyone else is a customer or a visitor.

-- ── 1. Roles can only be granted by the server ─────────────────────────────
-- raw_user_meta_data is whatever the person signing up sends, so anyone could
-- sign up with { role: "distributor" } and skip the application review.
-- raw_app_meta_data can only be written with the service role:
-- send-partner-email sets it when an admin approves an application.
CREATE OR REPLACE FUNCTION public.handle_new_user_role()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  selected_role app_role := 'farmer';
BEGIN
  IF NEW.raw_app_meta_data->>'role' = 'distributor' THEN
    selected_role := 'distributor';
  END IF;

  INSERT INTO public.user_roles (user_id, role) VALUES (NEW.id, selected_role);
  RETURN NEW;
END;
$function$;

-- ── Helper: is this request privileged? ────────────────────────────────────
CREATE OR REPLACE FUNCTION public.is_privileged_request()
 RETURNS boolean
 LANGUAGE sql
 STABLE
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT auth.jwt() IS NULL
      OR auth.jwt() ->> 'role' = 'service_role'
      OR public.is_admin_or_super()
$function$;

-- ── 2. New orders always start unpaid ───────────────────────────────────────
-- Customers insert their own orders (RLS checks only user_id), so without this
-- an order could be created already "paid", "confirmed" or "delivered".
-- Affiliates also can't earn commission on their own orders.
CREATE OR REPLACE FUNCTION public.enforce_safe_order_insert()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  IF public.is_privileged_request() THEN
    RETURN NEW;
  END IF;

  NEW.payment_status := 'pending';
  NEW.status := 'received';
  NEW.mpesa_checkout_request_id := NULL;
  NEW.mpesa_receipt_number := NULL;
  NEW.payment_reference := NULL;
  NEW.tracking_number := NULL;
  NEW.delivery_partner := NULL;
  NEW.delivered_at := NULL;

  IF NEW.affiliate_id IS NOT NULL AND EXISTS (
    SELECT 1 FROM public.affiliates a
    WHERE a.id = NEW.affiliate_id AND a.user_id = NEW.user_id
  ) THEN
    NEW.affiliate_id := NULL;
  END IF;

  RETURN NEW;
END;
$function$;

DROP TRIGGER IF EXISTS enforce_safe_order_insert ON public.orders;
CREATE TRIGGER enforce_safe_order_insert
  BEFORE INSERT ON public.orders
  FOR EACH ROW EXECUTE FUNCTION public.enforce_safe_order_insert();

-- ── 3. Order line prices come from the database ─────────────────────────────
-- The browser used to send unit_price. Now the price of the pack (or, for
-- lines without a pack, the product's listed price) is filled in here, and
-- items can't be added to an order once payment has started.
CREATE OR REPLACE FUNCTION public.enforce_order_item_price()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_price numeric;
  v_payment_status text;
BEGIN
  IF public.is_privileged_request() THEN
    RETURN NEW;
  END IF;

  SELECT payment_status INTO v_payment_status FROM public.orders WHERE id = NEW.order_id;
  IF v_payment_status IS DISTINCT FROM 'pending' THEN
    RAISE EXCEPTION 'Items can only be added to an order before payment starts'
      USING ERRCODE = 'check_violation';
  END IF;

  IF NEW.quantity IS NULL OR NEW.quantity <= 0 THEN
    RAISE EXCEPTION 'Quantity must be at least 1' USING ERRCODE = 'check_violation';
  END IF;

  IF NEW.variant_id IS NOT NULL THEN
    SELECT price INTO v_price FROM public.product_variants
    WHERE id = NEW.variant_id AND product_id = NEW.product_id;
  ELSE
    SELECT price INTO v_price FROM public.products WHERE id = NEW.product_id;
  END IF;

  IF v_price IS NULL THEN
    RAISE EXCEPTION 'Unknown product or pack size' USING ERRCODE = 'check_violation';
  END IF;

  NEW.unit_price := v_price;
  NEW.total_price := v_price * NEW.quantity;
  RETURN NEW;
END;
$function$;

DROP TRIGGER IF EXISTS enforce_order_item_price ON public.order_items;
CREATE TRIGGER enforce_order_item_price
  BEFORE INSERT ON public.order_items
  FOR EACH ROW EXECUTE FUNCTION public.enforce_order_item_price();

-- ── 4. Custom order requests start without a deposit or payment ─────────────
-- The custom order form inserts directly; only an admin sets the deposit.
CREATE OR REPLACE FUNCTION public.enforce_safe_custom_order_insert()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  IF public.is_privileged_request() THEN
    RETURN NEW;
  END IF;

  NEW.user_id := auth.uid();
  NEW.status := 'pending';
  NEW.deposit_amount := NULL;
  NEW.deposit_paid := false;
  NEW.deposit_receipt := NULL;
  NEW.payment_status := NULL;
  NEW.mpesa_checkout_request_id := NULL;
  NEW.mpesa_receipt_number := NULL;
  NEW.admin_notes := NULL;
  RETURN NEW;
END;
$function$;

DROP TRIGGER IF EXISTS enforce_safe_custom_order_insert ON public.custom_orders;
CREATE TRIGGER enforce_safe_custom_order_insert
  BEFORE INSERT ON public.custom_orders
  FOR EACH ROW EXECUTE FUNCTION public.enforce_safe_custom_order_insert();

-- ── 5. Send the partner application confirmation only once ──────────────────
ALTER TABLE public.distributor_applications
  ADD COLUMN IF NOT EXISTS confirmation_sent_at timestamptz;
