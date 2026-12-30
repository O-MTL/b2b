-- ============================================
-- SECURITY FIX: Isolate Platform Admins from Customer Company Admins
-- ============================================
-- Previously, is_admin_or_manager() returned TRUE for any user with role
-- ('admin', 'manager') in ANY row of company_users. Because self-service
-- company registration (/api/company/setup) assigns role = 'admin' for the
-- user's own company, any new customer gained global cross-tenant admin access.
--
-- This migration switches platform-wide RLS checks to read the server-controlled
-- JWT claim `app_metadata.platform_role IN ('superadmin', 'admin')`, which
-- cannot be modified by end users via the Supabase Auth client API.

CREATE OR REPLACE FUNCTION public.is_platform_admin()
RETURNS BOOLEAN AS $$
  SELECT COALESCE(
    (auth.jwt() -> 'app_metadata' ->> 'platform_role') IN ('superadmin', 'admin'),
    false
  );
$$ LANGUAGE sql STABLE SET search_path = public;

CREATE OR REPLACE FUNCTION public.is_admin_or_manager()
RETURNS BOOLEAN AS $$
  SELECT public.is_platform_admin();
$$ LANGUAGE sql STABLE SET search_path = public;

-- Also restrict anonymous users from reading variants of private products
DROP POLICY IF EXISTS "Active variants of public products visible" ON public.product_variants;

CREATE POLICY "Active variants of public products visible to anon" ON public.product_variants
  FOR SELECT TO anon
  USING (
    is_active = true
    AND EXISTS (
      SELECT 1 FROM public.products
      WHERE products.id = product_variants.product_id
        AND products.is_active = true
        AND products.visibility = 'public'
    )
  );

CREATE POLICY "Active variants of catalog products visible to authenticated" ON public.product_variants
  FOR SELECT TO authenticated
  USING (
    is_active = true
    AND EXISTS (
      SELECT 1 FROM public.products
      WHERE products.id = product_variants.product_id
        AND products.is_active = true
        AND products.visibility IN ('public', 'private')
    )
  );
