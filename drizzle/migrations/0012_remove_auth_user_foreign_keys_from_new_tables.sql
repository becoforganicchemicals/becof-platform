ALTER TABLE public.saved_addresses DROP CONSTRAINT IF EXISTS saved_addresses_user_id_fkey;
ALTER TABLE public.product_questions DROP CONSTRAINT IF EXISTS product_questions_user_id_fkey;
ALTER TABLE public.product_questions DROP CONSTRAINT IF EXISTS product_questions_answered_by_fkey;
ALTER TABLE public.distributor_stock DROP CONSTRAINT IF EXISTS distributor_stock_user_id_fkey;
ALTER TABLE public.marketing_assets DROP CONSTRAINT IF EXISTS marketing_assets_created_by_fkey;