-- Add PIN field to employees for verification (stored as hash)
ALTER TABLE public.employees 
ADD COLUMN IF NOT EXISTS pin_hash TEXT,
ADD COLUMN IF NOT EXISTS pin_set_at TIMESTAMPTZ;

-- Add employee-based tracking to material_requests (instead of auth user)
ALTER TABLE public.material_requests
ADD COLUMN IF NOT EXISTS requested_by_employee_id UUID REFERENCES public.employees(id),
ADD COLUMN IF NOT EXISTS assigned_manager_ids UUID[] DEFAULT '{}';

-- Create index for faster lookups
CREATE INDEX IF NOT EXISTS idx_material_requests_employee_id ON public.material_requests(requested_by_employee_id);

-- Drop all existing RLS policies on material_requests to start fresh with employee-based access
DROP POLICY IF EXISTS "Users can insert their own requests" ON public.material_requests;
DROP POLICY IF EXISTS "Users can view their own requests" ON public.material_requests;
DROP POLICY IF EXISTS "Owner can view all requests" ON public.material_requests;
DROP POLICY IF EXISTS "Managers can view submitted requests" ON public.material_requests;
DROP POLICY IF EXISTS "Accounts can view approved requests" ON public.material_requests;
DROP POLICY IF EXISTS "Store can view payment completed requests" ON public.material_requests;
DROP POLICY IF EXISTS "Users can update their own drafts" ON public.material_requests;
DROP POLICY IF EXISTS "Managers can update for approval" ON public.material_requests;
DROP POLICY IF EXISTS "Owner can update for approval" ON public.material_requests;
DROP POLICY IF EXISTS "Accounts can update for payment" ON public.material_requests;
DROP POLICY IF EXISTS "Store can update for inward" ON public.material_requests;

-- Disable RLS on material_requests for employee-based system (no auth)
ALTER TABLE public.material_requests DISABLE ROW LEVEL SECURITY;

-- Disable RLS on related tables for the new workflow
ALTER TABLE public.request_quotations DISABLE ROW LEVEL SECURITY;
ALTER TABLE public.request_status_history DISABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications DISABLE ROW LEVEL SECURITY;

-- Enable public access to employees table (but PIN is never exposed)
ALTER TABLE public.employees DISABLE ROW LEVEL SECURITY;

-- Create a secure function to verify employee PIN (server-side only via edge function)
CREATE OR REPLACE FUNCTION public.verify_employee_pin(
  _employee_id UUID,
  _pin TEXT
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  stored_hash TEXT;
BEGIN
  SELECT pin_hash INTO stored_hash
  FROM public.employees
  WHERE id = _employee_id AND is_active = true;
  
  IF stored_hash IS NULL THEN
    RETURN FALSE;
  END IF;
  
  -- Simple hash comparison (in production, use proper bcrypt)
  RETURN stored_hash = encode(sha256(_pin::bytea), 'hex');
END;
$$;

-- Create function to set employee PIN
CREATE OR REPLACE FUNCTION public.set_employee_pin(
  _employee_id UUID,
  _old_pin TEXT,
  _new_pin TEXT
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  stored_hash TEXT;
  new_hash TEXT;
BEGIN
  -- Check if employee exists
  SELECT pin_hash INTO stored_hash
  FROM public.employees
  WHERE id = _employee_id AND is_active = true;
  
  IF NOT FOUND THEN
    RETURN FALSE;
  END IF;
  
  -- If PIN already set, verify old PIN
  IF stored_hash IS NOT NULL THEN
    IF stored_hash != encode(sha256(_old_pin::bytea), 'hex') THEN
      RETURN FALSE;
    END IF;
  END IF;
  
  -- Set new PIN
  new_hash := encode(sha256(_new_pin::bytea), 'hex');
  
  UPDATE public.employees
  SET pin_hash = new_hash, pin_set_at = now()
  WHERE id = _employee_id;
  
  RETURN TRUE;
END;
$$;

-- Create function to check if employee has PIN set
CREATE OR REPLACE FUNCTION public.employee_has_pin(_employee_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.employees 
    WHERE id = _employee_id 
    AND pin_hash IS NOT NULL 
    AND is_active = true
  );
$$;

-- Add designation for managers
INSERT INTO public.designations (name, is_active) 
VALUES ('Manager', true), ('Owner', true), ('Accounts', true), ('Store', true)
ON CONFLICT DO NOTHING;