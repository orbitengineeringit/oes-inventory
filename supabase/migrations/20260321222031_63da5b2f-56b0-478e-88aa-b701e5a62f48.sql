
-- 1. Re-enable RLS on employees table
ALTER TABLE public.employees ENABLE ROW LEVEL SECURITY;

-- 2. Upgrade PIN functions to use bcrypt (pgcrypto)
CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- Upgrade verify_employee_pin to bcrypt
CREATE OR REPLACE FUNCTION public.verify_employee_pin(_employee_id uuid, _pin text)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  stored_hash TEXT;
BEGIN
  SELECT pin_hash INTO stored_hash
  FROM public.employees
  WHERE id = _employee_id AND is_active = true;
  
  IF stored_hash IS NULL THEN
    RETURN FALSE;
  END IF;
  
  -- Use bcrypt comparison
  RETURN (stored_hash = crypt(_pin, stored_hash));
END;
$function$;

-- Upgrade set_employee_pin to bcrypt
CREATE OR REPLACE FUNCTION public.set_employee_pin(_employee_id uuid, _old_pin text, _new_pin text)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  stored_hash TEXT;
BEGIN
  SELECT pin_hash INTO stored_hash
  FROM public.employees
  WHERE id = _employee_id AND is_active = true;
  
  IF NOT FOUND THEN
    RETURN FALSE;
  END IF;
  
  -- If PIN already set, verify old PIN with bcrypt
  IF stored_hash IS NOT NULL THEN
    IF NOT (stored_hash = crypt(_old_pin, stored_hash)) THEN
      RETURN FALSE;
    END IF;
  END IF;
  
  -- Set new PIN with bcrypt
  UPDATE public.employees
  SET pin_hash = crypt(_new_pin, gen_salt('bf')), pin_set_at = now()
  WHERE id = _employee_id;
  
  RETURN TRUE;
END;
$function$;

-- Reset all existing SHA-256 PINs so employees must re-set them with bcrypt
UPDATE public.employees SET pin_hash = NULL, pin_set_at = NULL WHERE pin_hash IS NOT NULL;

-- 3. Add authorization checks to notify functions
CREATE OR REPLACE FUNCTION public.notify_managers(_title text, _message text, _request_id uuid, _type text DEFAULT 'info'::text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  -- Validate caller is authenticated
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;
  
  -- Validate input lengths
  IF LENGTH(_title) > 200 OR LENGTH(_message) > 1000 THEN
    RAISE EXCEPTION 'Input too long';
  END IF;

  INSERT INTO public.notifications (user_id, title, message, request_id, type)
  SELECT DISTINCT user_id, _title, _message, _request_id, _type
  FROM public.user_roles
  WHERE role IN ('project_manager', 'operations_manager', 'sales_manager');
END;
$function$;

CREATE OR REPLACE FUNCTION public.notify_role(_role app_role, _title text, _message text, _request_id uuid, _type text DEFAULT 'info'::text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  -- Validate caller is authenticated
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;
  
  -- Validate input lengths
  IF LENGTH(_title) > 200 OR LENGTH(_message) > 1000 THEN
    RAISE EXCEPTION 'Input too long';
  END IF;

  INSERT INTO public.notifications (user_id, title, message, request_id, type)
  SELECT user_id, _title, _message, _request_id, _type
  FROM public.user_roles
  WHERE role = _role;
END;
$function$;

-- 4. Fix search_path on functions that are missing it
CREATE OR REPLACE FUNCTION public.update_updated_at_column()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.generate_request_number()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
DECLARE
  year_part TEXT;
  seq_num INTEGER;
  new_number TEXT;
BEGIN
  year_part := TO_CHAR(NOW(), 'YY');
  
  SELECT COALESCE(MAX(CAST(SUBSTRING(request_number FROM 5) AS INTEGER)), 0) + 1
  INTO seq_num
  FROM public.material_requests
  WHERE request_number LIKE 'MR' || year_part || '%';
  
  new_number := 'MR' || year_part || '-' || LPAD(seq_num::TEXT, 4, '0');
  NEW.request_number := new_number;
  
  RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.generate_challan_number()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
DECLARE
  year_part TEXT;
  seq_num INTEGER;
  new_number TEXT;
  prefix TEXT;
BEGIN
  IF NEW.transaction_type IN ('outward', 'issue_employee', 'issue_site') AND NEW.challan_number IS NULL THEN
    year_part := TO_CHAR(NOW(), 'YY');
    prefix := 'DC' || year_part || '-';
    
    SELECT COALESCE(MAX(CAST(SUBSTRING(challan_number FROM LENGTH(prefix) + 1) AS INTEGER)), 0) + 1
    INTO seq_num
    FROM public.material_transactions
    WHERE challan_number LIKE prefix || '%';
    
    new_number := prefix || LPAD(seq_num::TEXT, 5, '0');
    NEW.challan_number := new_number;
  END IF;
  
  RETURN NEW;
END;
$function$;
