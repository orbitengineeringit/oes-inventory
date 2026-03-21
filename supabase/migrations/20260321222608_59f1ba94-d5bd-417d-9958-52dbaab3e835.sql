
-- 1. Add auth guards to PIN RPC functions
CREATE OR REPLACE FUNCTION public.verify_employee_pin(_employee_id uuid, _pin text)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  stored_hash TEXT;
BEGIN
  -- Auth guard
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  SELECT pin_hash INTO stored_hash
  FROM public.employees
  WHERE id = _employee_id AND is_active = true;
  
  IF stored_hash IS NULL THEN
    RETURN FALSE;
  END IF;
  
  RETURN (stored_hash = crypt(_pin, stored_hash));
END;
$function$;

CREATE OR REPLACE FUNCTION public.set_employee_pin(_employee_id uuid, _old_pin text, _new_pin text)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  stored_hash TEXT;
BEGIN
  -- Auth guard
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  SELECT pin_hash INTO stored_hash
  FROM public.employees
  WHERE id = _employee_id AND is_active = true;
  
  IF NOT FOUND THEN
    RETURN FALSE;
  END IF;
  
  IF stored_hash IS NOT NULL THEN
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

CREATE OR REPLACE FUNCTION public.employee_has_pin(_employee_id uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT EXISTS (
    SELECT 1 FROM public.employees 
    WHERE id = _employee_id 
    AND pin_hash IS NOT NULL 
    AND is_active = true
  );
$function$;

-- Revoke anonymous access
REVOKE EXECUTE ON FUNCTION public.verify_employee_pin FROM anon;
REVOKE EXECUTE ON FUNCTION public.set_employee_pin FROM anon;
REVOKE EXECUTE ON FUNCTION public.employee_has_pin FROM anon;
REVOKE EXECUTE ON FUNCTION public.reset_employee_pin FROM anon;

-- 2. Fix notification INSERT: create RPC for cross-user notifications and drop permissive INSERT policy
CREATE OR REPLACE FUNCTION public.notify_employees(_employee_ids uuid[], _title text, _message text, _request_id uuid, _type text DEFAULT 'info'::text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;
  
  IF LENGTH(_title) > 200 OR LENGTH(_message) > 1000 THEN
    RAISE EXCEPTION 'Input too long';
  END IF;

  INSERT INTO public.notifications (user_id, title, message, request_id, type)
  SELECT unnest(_employee_ids), _title, _message, _request_id, _type;
END;
$function$;

CREATE OR REPLACE FUNCTION public.notify_user(_user_id uuid, _title text, _message text, _request_id uuid, _type text DEFAULT 'info'::text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;
  
  IF LENGTH(_title) > 200 OR LENGTH(_message) > 1000 THEN
    RAISE EXCEPTION 'Input too long';
  END IF;

  INSERT INTO public.notifications (user_id, title, message, request_id, type)
  VALUES (_user_id, _title, _message, _request_id, _type);
END;
$function$;

-- Drop the permissive INSERT policy
DROP POLICY IF EXISTS "System can create notifications" ON public.notifications;

-- 3. Make material-images bucket private
UPDATE storage.buckets SET public = false WHERE id = 'material-images';
