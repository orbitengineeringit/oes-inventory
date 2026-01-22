-- Add challan_number column to material_transactions
ALTER TABLE public.material_transactions 
ADD COLUMN IF NOT EXISTS challan_number text UNIQUE;

-- Create function to generate unique challan number
CREATE OR REPLACE FUNCTION public.generate_challan_number()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
  year_part TEXT;
  seq_num INTEGER;
  new_number TEXT;
BEGIN
  -- Only generate for outward/issue transactions
  IF NEW.transaction_type IN ('outward', 'issue_employee', 'issue_site') AND NEW.challan_number IS NULL THEN
    year_part := TO_CHAR(NOW(), 'YY');
    
    SELECT COALESCE(MAX(CAST(SUBSTRING(challan_number FROM 4) AS INTEGER)), 0) + 1
    INTO seq_num
    FROM public.material_transactions
    WHERE challan_number LIKE 'DC' || year_part || '%';
    
    new_number := 'DC' || year_part || '-' || LPAD(seq_num::TEXT, 5, '0');
    NEW.challan_number := new_number;
  END IF;
  
  RETURN NEW;
END;
$$;

-- Create trigger for auto-generating challan number
DROP TRIGGER IF EXISTS generate_challan_number_trigger ON public.material_transactions;
CREATE TRIGGER generate_challan_number_trigger
BEFORE INSERT ON public.material_transactions
FOR EACH ROW
EXECUTE FUNCTION public.generate_challan_number();

-- Generate challan numbers for existing outward transactions that don't have one
DO $$
DECLARE
  rec RECORD;
  counter INTEGER := 1;
  year_part TEXT := TO_CHAR(NOW(), 'YY');
BEGIN
  FOR rec IN 
    SELECT id FROM public.material_transactions 
    WHERE transaction_type IN ('outward', 'issue_employee', 'issue_site') 
    AND challan_number IS NULL
    ORDER BY created_at
  LOOP
    UPDATE public.material_transactions 
    SET challan_number = 'DC' || year_part || '-' || LPAD(counter::TEXT, 5, '0')
    WHERE id = rec.id;
    counter := counter + 1;
  END LOOP;
END $$;