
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
  -- Only generate for outward/issue transactions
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

-- Ensure the trigger exists
DROP TRIGGER IF EXISTS generate_challan_number_trigger ON public.material_transactions;
CREATE TRIGGER generate_challan_number_trigger
  BEFORE INSERT ON public.material_transactions
  FOR EACH ROW
  EXECUTE FUNCTION public.generate_challan_number();
