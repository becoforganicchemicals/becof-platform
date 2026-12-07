-- New features: saved delivery addresses, product questions and answers,
-- bulk price tiers, distributor stock, distributor map locations and the
-- distributor marketing kit.
--
-- Safe to run more than once. Relies on is_privileged_request() (0008),
-- has_role(), has_permission() and update_updated_at_column().

-- ── 1. Saved delivery addresses ─────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.saved_addresses (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  label text NOT NULL DEFAULT 'Home' CHECK (char_length(label) BETWEEN 1 AND 40),
  full_name text NOT NULL CHECK (char_length(full_name) BETWEEN 2 AND 160),
  phone text NOT NULL CHECK (char_length(phone) BETWEEN 7 AND 40),
  address text NOT NULL CHECK (char_length(address) BETWEEN 2 AND 500),
  city text NOT NULL CHECK (char_length(city) BETWEEN 2 AND 120),
  is_default boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.saved_addresses TO authenticated;
GRANT ALL ON TABLE public.saved_addresses TO service_role;
-- At most one default address per person.
CREATE UNIQUE INDEX IF NOT EXISTS saved_addresses_one_default
  ON public.saved_addresses (user_id) WHERE is_default;
CREATE INDEX IF NOT EXISTS saved_addresses_user ON public.saved_addresses (user_id);

ALTER TABLE public.saved_addresses ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Users manage their own addresses" ON public.saved_addresses;
CREATE POLICY "Users manage their own addresses" ON public.saved_addresses
  FOR ALL TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- Keep the list short: 20 addresses per person.
CREATE OR REPLACE FUNCTION public.limit_saved_addresses()
 RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
BEGIN
  IF (SELECT count(*) FROM public.saved_addresses WHERE user_id = NEW.user_id) >= 20 THEN
    RAISE EXCEPTION 'You can save up to 20 addresses' USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END;
$function$;
DROP TRIGGER IF EXISTS limit_saved_addresses ON public.saved_addresses;
CREATE TRIGGER limit_saved_addresses BEFORE INSERT ON public.saved_addresses
  FOR EACH ROW EXECUTE FUNCTION public.limit_saved_addresses();
DROP TRIGGER IF EXISTS saved_addresses_updated_at ON public.saved_addresses;
CREATE TRIGGER saved_addresses_updated_at BEFORE UPDATE ON public.saved_addresses
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- ── 2. Product questions and answers ────────────────────────────────────────
-- Signed-in customers ask; only questions an admin has answered and
-- published are shown. Nobody but an admin can write an answer.
CREATE TABLE IF NOT EXISTS public.product_questions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id uuid NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  user_id uuid,
  author_name text NOT NULL CHECK (char_length(author_name) BETWEEN 2 AND 80),
  question text NOT NULL CHECK (char_length(question) BETWEEN 10 AND 1000),
  answer text CHECK (answer IS NULL OR char_length(answer) BETWEEN 2 AND 4000),
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'published', 'rejected')),
  answered_by uuid,
  answered_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT published_questions_have_answers CHECK (status <> 'published' OR answer IS NOT NULL)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.product_questions TO authenticated;
GRANT ALL ON TABLE public.product_questions TO service_role;
GRANT SELECT ON TABLE public.product_questions TO anon;
CREATE INDEX IF NOT EXISTS product_questions_product ON public.product_questions (product_id, status);

ALTER TABLE public.product_questions ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Anyone can read published questions" ON public.product_questions;
CREATE POLICY "Anyone can read published questions" ON public.product_questions
  FOR SELECT USING (status = 'published');
DROP POLICY IF EXISTS "Customers read their own questions" ON public.product_questions;
CREATE POLICY "Customers read their own questions" ON public.product_questions
  FOR SELECT TO authenticated USING (auth.uid() = user_id);
DROP POLICY IF EXISTS "Customers ask questions" ON public.product_questions;
CREATE POLICY "Customers ask questions" ON public.product_questions
  FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS "Product managers manage questions" ON public.product_questions;
CREATE POLICY "Product managers manage questions" ON public.product_questions
  FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'super_admin')
         OR public.has_permission(auth.uid(), 'products.manage'))
  WITH CHECK (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'super_admin')
              OR public.has_permission(auth.uid(), 'products.manage'));

-- A customer's question always starts unanswered and unpublished, and one
-- person can ask at most 5 questions a day (keeps spam out of the queue).
CREATE OR REPLACE FUNCTION public.enforce_safe_question_insert()
 RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
BEGIN
  IF public.is_privileged_request() THEN
    RETURN NEW;
  END IF;

  NEW.user_id := auth.uid();
  NEW.status := 'pending';
  NEW.answer := NULL;
  NEW.answered_by := NULL;
  NEW.answered_at := NULL;

  IF (SELECT count(*) FROM public.product_questions
      WHERE user_id = NEW.user_id AND created_at > now() - interval '1 day') >= 5 THEN
    RAISE EXCEPTION 'You can ask up to 5 questions a day' USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END;
$function$;
DROP TRIGGER IF EXISTS enforce_safe_question_insert ON public.product_questions;
CREATE TRIGGER enforce_safe_question_insert BEFORE INSERT ON public.product_questions
  FOR EACH ROW EXECUTE FUNCTION public.enforce_safe_question_insert();
DROP TRIGGER IF EXISTS product_questions_updated_at ON public.product_questions;
CREATE TRIGGER product_questions_updated_at BEFORE UPDATE ON public.product_questions
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- Tell the admins a question is waiting.
CREATE OR REPLACE FUNCTION public.notify_new_product_question()
  RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
BEGIN
  IF NEW.status = 'pending' THEN
    INSERT INTO public.admin_notifications (title, message, type, metadata)
    VALUES (
      'New product question',
      left(NEW.question, 140),
      'product_question',
      jsonb_build_object('question_id', NEW.id, 'product_id', NEW.product_id)
    );
  END IF;
  RETURN NEW;
END;
$function$;
DROP TRIGGER IF EXISTS notify_new_product_question ON public.product_questions;
CREATE TRIGGER notify_new_product_question AFTER INSERT ON public.product_questions
  FOR EACH ROW EXECUTE FUNCTION public.notify_new_product_question();

-- ── 3. Bulk price tiers ─────────────────────────────────────────────────────
-- Per pack size: from min_quantity packs on one order line, each pack costs
-- unit_price. The tier with the highest min_quantity reached applies, and a
-- tier can never make a pack dearer than its normal price.
CREATE TABLE IF NOT EXISTS public.variant_price_tiers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  variant_id uuid NOT NULL REFERENCES public.product_variants(id) ON DELETE CASCADE,
  min_quantity integer NOT NULL CHECK (min_quantity BETWEEN 2 AND 100000),
  unit_price numeric NOT NULL CHECK (unit_price > 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (variant_id, min_quantity)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.variant_price_tiers TO authenticated;
GRANT ALL ON TABLE public.variant_price_tiers TO service_role;
GRANT SELECT ON TABLE public.variant_price_tiers TO anon;

ALTER TABLE public.variant_price_tiers ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Anyone can read price tiers" ON public.variant_price_tiers;
CREATE POLICY "Anyone can read price tiers" ON public.variant_price_tiers
  FOR SELECT USING (true);
DROP POLICY IF EXISTS "Product managers manage price tiers" ON public.variant_price_tiers;
CREATE POLICY "Product managers manage price tiers" ON public.variant_price_tiers
  FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'super_admin')
         OR public.has_permission(auth.uid(), 'products.manage'))
  WITH CHECK (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'super_admin')
              OR public.has_permission(auth.uid(), 'products.manage'));

-- Same rule as supabase/functions/_shared/tiers.ts.
CREATE OR REPLACE FUNCTION public.tier_unit_price(_variant_id uuid, _quantity integer, _base numeric)
 RETURNS numeric LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $function$
  SELECT LEAST(_base, COALESCE((
    SELECT t.unit_price FROM public.variant_price_tiers t
    WHERE t.variant_id = _variant_id AND t.min_quantity <= _quantity
    ORDER BY t.min_quantity DESC LIMIT 1
  ), _base))
$function$;

-- Order line prices (from 0008) now include the bulk price.
CREATE OR REPLACE FUNCTION public.enforce_order_item_price()
 RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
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
    IF v_price IS NOT NULL THEN
      v_price := public.tier_unit_price(NEW.variant_id, NEW.quantity, v_price);
    END IF;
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

-- ── 4. Distributor stock ────────────────────────────────────────────────────
-- Each distributor records how many of each Becof pack they hold, and the
-- level at which they want to reorder. Becof's admins can see it.
CREATE TABLE IF NOT EXISTS public.distributor_stock (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  variant_id uuid NOT NULL REFERENCES public.product_variants(id) ON DELETE CASCADE,
  quantity integer NOT NULL DEFAULT 0 CHECK (quantity BETWEEN 0 AND 1000000),
  reorder_level integer NOT NULL DEFAULT 5 CHECK (reorder_level BETWEEN 0 AND 100000),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, variant_id)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.distributor_stock TO authenticated;
GRANT ALL ON TABLE public.distributor_stock TO service_role;

ALTER TABLE public.distributor_stock ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Distributors manage their own stock" ON public.distributor_stock;
CREATE POLICY "Distributors manage their own stock" ON public.distributor_stock
  FOR ALL TO authenticated
  USING (auth.uid() = user_id AND public.has_role(auth.uid(), 'distributor'))
  WITH CHECK (auth.uid() = user_id AND public.has_role(auth.uid(), 'distributor'));
DROP POLICY IF EXISTS "Partner managers view distributor stock" ON public.distributor_stock;
CREATE POLICY "Partner managers view distributor stock" ON public.distributor_stock
  FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'super_admin')
         OR public.has_permission(auth.uid(), 'partners.manage'));
DROP TRIGGER IF EXISTS distributor_stock_updated_at ON public.distributor_stock;
CREATE TRIGGER distributor_stock_updated_at BEFORE UPDATE ON public.distributor_stock
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- ── 5. Distributor locator ──────────────────────────────────────────────────
ALTER TABLE public.partner_profiles
  ADD COLUMN IF NOT EXISTS latitude double precision CHECK (latitude BETWEEN -90 AND 90),
  ADD COLUMN IF NOT EXISTS longitude double precision CHECK (longitude BETWEEN -180 AND 180);

-- Which products each published partner has in stock, for "in stock here"
-- on the locator. Reveals only product ids, never quantities.
CREATE OR REPLACE FUNCTION public.partner_products_in_stock()
 RETURNS TABLE (partner_profile_id uuid, product_id uuid)
 LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $function$
  SELECT DISTINCT pp.id, v.product_id
  FROM public.partner_profiles pp
  JOIN public.distributor_applications da ON da.id = pp.application_id
  JOIN public.distributor_stock s ON s.user_id = da.user_id AND s.quantity > 0
  JOIN public.product_variants v ON v.id = s.variant_id
  WHERE pp.published
$function$;
GRANT EXECUTE ON FUNCTION public.partner_products_in_stock() TO anon, authenticated;

-- ── 6. Marketing kit for distributors ───────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.marketing_assets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL CHECK (char_length(title) BETWEEN 2 AND 160),
  description text CHECK (description IS NULL OR char_length(description) <= 1000),
  category text NOT NULL DEFAULT 'other'
    CHECK (category IN ('logo', 'poster', 'social', 'product_photo', 'brochure', 'other')),
  file_path text NOT NULL,
  file_name text NOT NULL,
  mime_type text,
  size_bytes bigint,
  published boolean NOT NULL DEFAULT true,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.marketing_assets TO authenticated;
GRANT ALL ON TABLE public.marketing_assets TO service_role;

ALTER TABLE public.marketing_assets ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Distributors view published marketing assets" ON public.marketing_assets;
CREATE POLICY "Distributors view published marketing assets" ON public.marketing_assets
  FOR SELECT TO authenticated
  USING (published AND public.has_role(auth.uid(), 'distributor'));
DROP POLICY IF EXISTS "Partner managers manage marketing assets" ON public.marketing_assets;
CREATE POLICY "Partner managers manage marketing assets" ON public.marketing_assets
  FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'super_admin')
         OR public.has_permission(auth.uid(), 'partners.manage'))
  WITH CHECK (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'super_admin')
              OR public.has_permission(auth.uid(), 'partners.manage'));
DROP TRIGGER IF EXISTS marketing_assets_updated_at ON public.marketing_assets;
CREATE TRIGGER marketing_assets_updated_at BEFORE UPDATE ON public.marketing_assets
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- Files live in a private bucket: distributors download them through
-- short-lived signed links.
DROP POLICY IF EXISTS "Distributors download marketing assets" ON storage.objects;
CREATE POLICY "Distributors download marketing assets" ON storage.objects
  FOR SELECT TO authenticated
  USING (bucket_id = 'marketing-assets' AND (
    public.has_role(auth.uid(), 'distributor')
    OR public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'super_admin')
    OR public.has_permission(auth.uid(), 'partners.manage')));
DROP POLICY IF EXISTS "Partner managers upload marketing assets" ON storage.objects;
CREATE POLICY "Partner managers upload marketing assets" ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'marketing-assets' AND (
    public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'super_admin')
    OR public.has_permission(auth.uid(), 'partners.manage')));
DROP POLICY IF EXISTS "Partner managers change marketing assets" ON storage.objects;
CREATE POLICY "Partner managers change marketing assets" ON storage.objects
  FOR UPDATE TO authenticated
  USING (bucket_id = 'marketing-assets' AND (
    public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'super_admin')
    OR public.has_permission(auth.uid(), 'partners.manage')));
DROP POLICY IF EXISTS "Partner managers delete marketing assets" ON storage.objects;
CREATE POLICY "Partner managers delete marketing assets" ON storage.objects
  FOR DELETE TO authenticated
  USING (bucket_id = 'marketing-assets' AND (
    public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'super_admin')
    OR public.has_permission(auth.uid(), 'partners.manage')));