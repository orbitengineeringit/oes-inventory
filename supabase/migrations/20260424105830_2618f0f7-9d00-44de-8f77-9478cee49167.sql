
-- ============================================================================
-- 1) Protect employees.pin_hash, mobile, email from broad authenticated reads
--    Strategy: split SELECT policy + drop sensitive cols from default grants
-- ============================================================================

-- Revoke privileges from authenticated/anon for sensitive columns
REVOKE SELECT (pin_hash, mobile, email) ON public.employees FROM authenticated;
REVOKE SELECT (pin_hash, mobile, email) ON public.employees FROM anon;
REVOKE SELECT (pin_hash, mobile, email) ON public.employees FROM PUBLIC;

-- Re-grant SELECT on safe columns to authenticated (so existing queries that
-- don't request the sensitive columns continue to work)
GRANT SELECT (id, name, designation_id, status, is_active, created_at, updated_at, pin_set_at)
ON public.employees TO authenticated;

-- Provide a security-definer accessor for owner/admin to read sensitive fields
CREATE OR REPLACE FUNCTION public.get_employee_contact(_employee_id uuid)
RETURNS TABLE(id uuid, name text, mobile text, email text)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $$
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;
  IF NOT (public.has_role(auth.uid(), 'owner'::app_role)
       OR public.has_role(auth.uid(), 'admin'::app_role)) THEN
    RAISE EXCEPTION 'Not authorized';
  END IF;

  RETURN QUERY
    SELECT e.id, e.name, e.mobile, e.email
    FROM public.employees e
    WHERE (_employee_id IS NULL OR e.id = _employee_id)
      AND e.is_active = true;
END;
$$;

REVOKE ALL ON FUNCTION public.get_employee_contact(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_employee_contact(uuid) TO authenticated;

-- ============================================================================
-- 2) Prevent privilege escalation: lock down user_roles INSERT bootstrapping
--    Add a RESTRICTIVE policy so the ONLY way to insert is via the
--    transfer_ownership() / has_role(owner) path. Bootstrapping the first
--    owner is now done exclusively via the SECURITY DEFINER function.
-- ============================================================================

-- Ensure existing permissive INSERT policy still requires owner check (it does).
-- Add a RESTRICTIVE policy: explicitly deny self-promotion to owner unless
-- there is already an owner OR the inserting user is the current owner.
DROP POLICY IF EXISTS "Block self owner bootstrap" ON public.user_roles;
CREATE POLICY "Block self owner bootstrap"
ON public.user_roles
AS RESTRICTIVE
FOR INSERT
TO authenticated
WITH CHECK (
  -- Allow only if the caller is already an owner inserting any role
  public.has_role(auth.uid(), 'owner'::app_role)
);

-- Provide a SECURITY DEFINER function to bootstrap the first owner.
-- This can ONLY succeed when no owner exists, and it grants ownership to
-- the calling user.
CREATE OR REPLACE FUNCTION public.bootstrap_first_owner()
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  -- Only allow when no owner exists yet
  IF EXISTS (SELECT 1 FROM public.user_roles WHERE role = 'owner'::app_role) THEN
    RAISE EXCEPTION 'An owner already exists';
  END IF;

  INSERT INTO public.user_roles (user_id, role)
  VALUES (auth.uid(), 'owner'::app_role)
  ON CONFLICT DO NOTHING;

  RETURN TRUE;
END;
$$;

REVOKE ALL ON FUNCTION public.bootstrap_first_owner() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.bootstrap_first_owner() TO authenticated;

-- ============================================================================
-- 3) Storage: require ownership (or owner role) to delete files in
--    'material-images' and 'signatures' buckets.
-- ============================================================================

DROP POLICY IF EXISTS "Authenticated can delete material-images" ON storage.objects;
DROP POLICY IF EXISTS "Authenticated users can delete material-images" ON storage.objects;
DROP POLICY IF EXISTS "Anyone can delete material-images" ON storage.objects;
DROP POLICY IF EXISTS "Public can delete material-images" ON storage.objects;
DROP POLICY IF EXISTS "Authenticated can delete signatures" ON storage.objects;
DROP POLICY IF EXISTS "Authenticated users can delete signatures" ON storage.objects;
DROP POLICY IF EXISTS "Anyone can delete signatures" ON storage.objects;
DROP POLICY IF EXISTS "Public can delete signatures" ON storage.objects;

CREATE POLICY "Owner or uploader can delete material-images"
ON storage.objects
FOR DELETE
TO authenticated
USING (
  bucket_id = 'material-images'
  AND (owner = auth.uid() OR public.has_role(auth.uid(), 'owner'::app_role))
);

CREATE POLICY "Owner or uploader can delete signatures"
ON storage.objects
FOR DELETE
TO authenticated
USING (
  bucket_id = 'signatures'
  AND (owner = auth.uid() OR public.has_role(auth.uid(), 'owner'::app_role))
);

-- Same for UPDATE (overwriting is effectively delete+insert)
DROP POLICY IF EXISTS "Authenticated can update material-images" ON storage.objects;
DROP POLICY IF EXISTS "Authenticated can update signatures" ON storage.objects;

CREATE POLICY "Owner or uploader can update material-images"
ON storage.objects
FOR UPDATE
TO authenticated
USING (
  bucket_id = 'material-images'
  AND (owner = auth.uid() OR public.has_role(auth.uid(), 'owner'::app_role))
);

CREATE POLICY "Owner or uploader can update signatures"
ON storage.objects
FOR UPDATE
TO authenticated
USING (
  bucket_id = 'signatures'
  AND (owner = auth.uid() OR public.has_role(auth.uid(), 'owner'::app_role))
);
