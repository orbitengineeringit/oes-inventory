
-- 1) Revoke column-level access to pin_hash so it can never be SELECTed by clients
REVOKE SELECT (pin_hash) ON public.employees FROM anon, authenticated;

-- 2) Tighten user_roles SELECT policy: users can only see their own roles; owner sees all
DROP POLICY IF EXISTS "Authenticated users can view all roles" ON public.user_roles;

CREATE POLICY "Users can view own roles"
ON public.user_roles
FOR SELECT
TO authenticated
USING (user_id = auth.uid() OR public.has_role(auth.uid(), 'owner'::app_role));

-- 3) Harden set_employee_pin: only the owner may set a PIN for an employee that has none.
-- An employee with an existing PIN can still rotate it by providing the old PIN.
CREATE OR REPLACE FUNCTION public.set_employee_pin(_employee_id uuid, _old_pin text, _new_pin text)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  stored_hash TEXT;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  -- Basic input guards
  IF _new_pin IS NULL OR length(_new_pin) < 4 OR length(_new_pin) > 12 THEN
    RAISE EXCEPTION 'PIN must be 4-12 characters';
  END IF;

  SELECT pin_hash INTO stored_hash
  FROM public.employees
  WHERE id = _employee_id AND is_active = true;

  IF NOT FOUND THEN
    RETURN FALSE;
  END IF;

  IF stored_hash IS NULL THEN
    -- Initial PIN setup: only the owner may initialize a PIN for an employee.
    IF NOT public.has_role(auth.uid(), 'owner'::app_role) THEN
      RAISE EXCEPTION 'Only the owner can initialize an employee PIN';
    END IF;
  ELSE
    -- Rotation: must provide correct existing PIN
    IF NOT (stored_hash = crypt(_old_pin, stored_hash)) THEN
      RETURN FALSE;
    END IF;
  END IF;

  UPDATE public.employees
  SET pin_hash = crypt(_new_pin, gen_salt('bf')), pin_set_at = now()
  WHERE id = _employee_id;

  RETURN TRUE;
END;
$function$;

-- 4) Make signatures bucket private (signed URLs will be issued by clients)
UPDATE storage.buckets SET public = false WHERE id = 'signatures';

-- Replace the broad public SELECT policy with an authenticated-only one
DROP POLICY IF EXISTS "Anyone can view signatures" ON storage.objects;
DROP POLICY IF EXISTS "Public can view signatures" ON storage.objects;
DROP POLICY IF EXISTS "Authenticated can view signatures" ON storage.objects;

CREATE POLICY "Authenticated can view signatures"
ON storage.objects
FOR SELECT
TO authenticated
USING (bucket_id = 'signatures');
