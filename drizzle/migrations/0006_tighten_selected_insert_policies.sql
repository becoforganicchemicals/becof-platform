DROP POLICY IF EXISTS "system_insert_activity_logs" ON public.admin_activity_logs;
CREATE POLICY "system_insert_activity_logs"
ON public.admin_activity_logs
FOR INSERT TO authenticated
WITH CHECK (
  admin_user_id = auth.uid()
  AND (
    public.has_role(auth.uid(), 'admin'::app_role)
    OR public.has_role(auth.uid(), 'super_admin'::app_role)
  )
);

DROP POLICY IF EXISTS "Authenticated users can submit applications" ON public.career_applications;
CREATE POLICY "Authenticated users can submit applications"
ON public.career_applications
FOR INSERT TO authenticated
WITH CHECK (
  status = 'pending'
  AND char_length(btrim(full_name)) BETWEEN 2 AND 160
  AND char_length(email) BETWEEN 5 AND 254
  AND email ~* '^[A-Z0-9._%+-]+@[A-Z0-9.-]+\\.[A-Z]{2,}$'
  AND (phone IS NULL OR char_length(phone) <= 40)
  AND (cover_letter IS NULL OR char_length(cover_letter) <= 10000)
);

DROP POLICY IF EXISTS "Anyone authenticated can view permissions" ON public.permissions;
CREATE POLICY "Anyone authenticated can view permissions"
ON public.permissions
FOR SELECT TO authenticated
USING (
  public.has_role(auth.uid(), 'super_admin'::app_role)
  OR public.has_role(auth.uid(), 'admin'::app_role)
  OR public.has_role(auth.uid(), 'farmer'::app_role)
  OR public.has_role(auth.uid(), 'distributor'::app_role)
);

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
  AND email ~* '^[A-Z0-9._%+-]+@[A-Z0-9.-]+\\.[A-Z]{2,}$'
  AND char_length(btrim(phone)) BETWEEN 7 AND 40
  AND char_length(btrim(county)) BETWEEN 2 AND 100
  AND char_length(btrim(motivation)) BETWEEN 10 AND 10000
);

DROP POLICY IF EXISTS "Anyone can submit contact message" ON public.contact_messages;
CREATE POLICY "Anyone can submit contact message"
ON public.contact_messages
FOR INSERT TO anon, authenticated
WITH CHECK (
  char_length(btrim(name)) BETWEEN 2 AND 160
  AND char_length(email) BETWEEN 5 AND 254
  AND email ~* '^[A-Z0-9._%+-]+@[A-Z0-9.-]+\\.[A-Z]{2,}$'
  AND char_length(btrim(message)) BETWEEN 2 AND 10000
  AND (phone IS NULL OR char_length(phone) <= 40)
  AND (topic IS NULL OR char_length(topic) <= 200)
  AND COALESCE(read, false) = false
  AND COALESCE(replied, false) = false
);