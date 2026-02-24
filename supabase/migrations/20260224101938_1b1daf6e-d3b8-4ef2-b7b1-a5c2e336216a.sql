
-- Function for owner/admin to reset an employee's PIN (clears it so they can set a new one)
CREATE OR REPLACE FUNCTION public.reset_employee_pin(_employee_id uuid)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
BEGIN
  -- Verify caller is owner
  IF NOT has_role(auth.uid(), 'owner'::app_role) THEN
    RAISE EXCEPTION 'Only owner can reset employee PINs';
  END IF;

  -- Clear the PIN
  UPDATE public.employees
  SET pin_hash = NULL, pin_set_at = NULL
  WHERE id = _employee_id AND is_active = true;

  IF NOT FOUND THEN
    RETURN FALSE;
  END IF;

  RETURN TRUE;
END;
$function$;
