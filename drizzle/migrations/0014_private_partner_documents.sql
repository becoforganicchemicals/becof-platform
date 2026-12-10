-- Distributor applicants' business registration certificates move to a private
-- bucket. Until now they sat in the public "partner-assets" bucket next to the
-- partner logos, where anyone could list and download them.
--
-- The bucket itself is created outside this migration (the migration service
-- refuses inserts into storage.buckets):
--   id/name "partner-documents", public = false,
--   file size limit 10 MB, allowed types application/pdf, image/jpeg, image/png.
--
-- Applicants (signed in or not) may upload a certificate but never read one.
-- Admins and partner managers read it through short-lived signed links.

-- Who counts as a partner manager, in one place.
CREATE OR REPLACE FUNCTION public.is_partner_manager(_user_id uuid)
 RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $function$
  SELECT public.has_role(_user_id, 'admin')
      OR public.has_role(_user_id, 'super_admin')
      OR public.has_permission(_user_id, 'partners.manage');
$function$;
REVOKE ALL ON FUNCTION public.is_partner_manager(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_partner_manager(uuid) TO authenticated, service_role;

-- ── partner-documents (private) ──────────────────────────────────────────
-- Only random names in the certs folder, e.g. certs/<uuid>.pdf
DROP POLICY IF EXISTS "Applicants upload certificates" ON storage.objects;
CREATE POLICY "Applicants upload certificates" ON storage.objects
  FOR INSERT TO anon, authenticated
  WITH CHECK (
    bucket_id = 'partner-documents'
    AND name ~ '^certs/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(pdf|jpg|png)$'
  );

DROP POLICY IF EXISTS "Partner managers read certificates" ON storage.objects;
CREATE POLICY "Partner managers read certificates" ON storage.objects
  FOR SELECT TO authenticated
  USING (bucket_id = 'partner-documents' AND public.is_partner_manager(auth.uid()));

DROP POLICY IF EXISTS "Partner managers delete certificates" ON storage.objects;
CREATE POLICY "Partner managers delete certificates" ON storage.objects
  FOR DELETE TO authenticated
  USING (bucket_id = 'partner-documents' AND public.is_partner_manager(auth.uid()));

-- ── partner-assets (public: logos) ───────────────────────────────────────
-- Partner managers keep uploading and replacing logos, and can read, list and
-- delete files (needed to move the old certificates out and clean up).
-- Public logo links keep working without any policy, as the bucket is public.
DROP POLICY IF EXISTS "Partner managers read partner assets" ON storage.objects;
CREATE POLICY "Partner managers read partner assets" ON storage.objects
  FOR SELECT TO authenticated
  USING (bucket_id = 'partner-assets' AND public.is_partner_manager(auth.uid()));

DROP POLICY IF EXISTS "Partner managers upload partner assets" ON storage.objects;
CREATE POLICY "Partner managers upload partner assets" ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'partner-assets' AND public.is_partner_manager(auth.uid()));

DROP POLICY IF EXISTS "Partner managers change partner assets" ON storage.objects;
CREATE POLICY "Partner managers change partner assets" ON storage.objects
  FOR UPDATE TO authenticated
  USING (bucket_id = 'partner-assets' AND public.is_partner_manager(auth.uid()));

DROP POLICY IF EXISTS "Partner managers delete partner assets" ON storage.objects;
CREATE POLICY "Partner managers delete partner assets" ON storage.objects
  FOR DELETE TO authenticated
  USING (bucket_id = 'partner-assets' AND public.is_partner_manager(auth.uid()));

-- Older rules that let anyone list or upload files in partner-assets, and let
-- any signed-in user write to a folder named after their user id (unused).
DROP POLICY IF EXISTS "Public read partner assets" ON storage.objects;
DROP POLICY IF EXISTS "Anyone can upload application docs" ON storage.objects;
DROP POLICY IF EXISTS "storage_distributor_partner_assets" ON storage.objects;

-- ── distributor_applications ─────────────────────────────────────────────
-- New applications must point at an uploaded certificate in the private
-- bucket, not at an arbitrary web address an admin would then click.
-- (All other conditions are unchanged from migration 0007.)
DROP POLICY IF EXISTS "Anyone can submit a distributor application" ON public.distributor_applications;
CREATE POLICY "Anyone can submit a distributor application"
ON public.distributor_applications
FOR INSERT TO anon, authenticated
WITH CHECK (
  status = 'pending'
  AND user_id IS NULL
  AND reviewed_by IS NULL
  AND reviewed_at IS NULL
  AND admin_notes IS NULL
  AND rejection_reason IS NULL
  AND COALESCE(portal_account_created, false) = false
  AND COALESCE(temp_password_sent, false) = false
  AND char_length(btrim(full_name)) BETWEEN 2 AND 160
  AND char_length(email) BETWEEN 5 AND 254
  AND email ~* '^[A-Z0-9._%+-]+@[A-Z0-9.-]+[.][A-Z]{2,}$'
  AND char_length(btrim(phone)) BETWEEN 7 AND 40
  AND char_length(btrim(county)) BETWEEN 2 AND 100
  AND char_length(btrim(motivation)) BETWEEN 10 AND 10000
  AND (
    business_reg_cert_url IS NULL
    OR business_reg_cert_url ~ '^certs/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(pdf|jpg|png)$'
  )
);
