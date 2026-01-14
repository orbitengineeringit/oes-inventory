-- =====================================================
-- COMPREHENSIVE FIX: RLS, First-User-Owner, Role Management
-- =====================================================

-- 1. Drop existing problematic policies on material_requests
DROP POLICY IF EXISTS "Users can create requests" ON public.material_requests;
DROP POLICY IF EXISTS "Users can view own requests" ON public.material_requests;
DROP POLICY IF EXISTS "Users can update own draft requests" ON public.material_requests;
DROP POLICY IF EXISTS "Managers can view submitted requests" ON public.material_requests;
DROP POLICY IF EXISTS "Managers can update for approval" ON public.material_requests;
DROP POLICY IF EXISTS "Owner can view manager approved requests" ON public.material_requests;
DROP POLICY IF EXISTS "Owner can update for approval" ON public.material_requests;
DROP POLICY IF EXISTS "Accounts can view owner approved requests" ON public.material_requests;
DROP POLICY IF EXISTS "Accounts can update for payment" ON public.material_requests;
DROP POLICY IF EXISTS "Store can view payment completed requests" ON public.material_requests;
DROP POLICY IF EXISTS "Store can update for inward" ON public.material_requests;

-- 2. Create new INSERT policy - any authenticated user can create requests
CREATE POLICY "Users can insert own requests"
ON public.material_requests
FOR INSERT
TO authenticated
WITH CHECK (auth.uid() = created_by);

-- 3. Create SELECT policies with proper access control
-- Users can always see their own requests
CREATE POLICY "Users can select own requests"
ON public.material_requests
FOR SELECT
TO authenticated
USING (created_by = auth.uid());

-- Owner/Admin can see all requests
CREATE POLICY "Owner can select all requests"
ON public.material_requests
FOR SELECT
TO authenticated
USING (public.has_role(auth.uid(), 'owner'::app_role));

-- Managers can see submitted+ requests
CREATE POLICY "Managers can select submitted requests"
ON public.material_requests
FOR SELECT
TO authenticated
USING (
  public.is_manager(auth.uid()) 
  AND status NOT IN ('draft')
);

-- Accounts can see owner_approved+ requests
CREATE POLICY "Accounts can select requests"
ON public.material_requests
FOR SELECT
TO authenticated
USING (
  public.has_role(auth.uid(), 'accounts'::app_role) 
  AND status IN ('owner_approved', 'payment_pending', 'payment_completed', 'inward_pending', 'inward_completed', 'inventory_updated')
);

-- Store can see payment_completed+ requests  
CREATE POLICY "Store can select requests"
ON public.material_requests
FOR SELECT
TO authenticated
USING (
  public.has_role(auth.uid(), 'store'::app_role) 
  AND status IN ('payment_completed', 'inward_pending', 'inward_completed', 'inventory_updated')
);

-- 4. Create UPDATE policies
-- Users can update own drafts
CREATE POLICY "Users can update own drafts"
ON public.material_requests
FOR UPDATE
TO authenticated
USING (created_by = auth.uid() AND status = 'draft')
WITH CHECK (created_by = auth.uid() AND status IN ('draft', 'submitted'));

-- Managers can update for approval flow
CREATE POLICY "Managers can update requests"
ON public.material_requests
FOR UPDATE
TO authenticated
USING (
  public.is_manager(auth.uid()) 
  AND status IN ('submitted', 'manager_approved', 'quotation_pending', 'quotation_added')
);

-- Owner can update for final approval
CREATE POLICY "Owner can update requests"
ON public.material_requests
FOR UPDATE
TO authenticated
USING (
  public.has_role(auth.uid(), 'owner'::app_role) 
  AND status IN ('quotation_added', 'owner_approved', 're_quotation_requested')
);

-- Accounts can update for payment
CREATE POLICY "Accounts can update requests"
ON public.material_requests
FOR UPDATE
TO authenticated
USING (
  public.has_role(auth.uid(), 'accounts'::app_role) 
  AND status IN ('owner_approved', 'payment_pending')
);

-- Store can update for inward
CREATE POLICY "Store can update requests"
ON public.material_requests
FOR UPDATE
TO authenticated
USING (
  public.has_role(auth.uid(), 'store'::app_role) 
  AND status IN ('payment_completed', 'inward_pending')
);

-- =====================================================
-- 5. Fix user_roles table - Add proper RLS policies for owner to manage
-- =====================================================
DROP POLICY IF EXISTS "Users can view all roles for role checking" ON public.user_roles;
DROP POLICY IF EXISTS "Users can view their own roles" ON public.user_roles;

-- Everyone can view roles (needed for role checking)
CREATE POLICY "Authenticated users can view all roles"
ON public.user_roles
FOR SELECT
TO authenticated
USING (true);

-- Only owner can insert roles
CREATE POLICY "Owner can insert roles"
ON public.user_roles
FOR INSERT
TO authenticated
WITH CHECK (public.has_role(auth.uid(), 'owner'::app_role));

-- Only owner can update roles
CREATE POLICY "Owner can update roles"
ON public.user_roles
FOR UPDATE
TO authenticated
USING (public.has_role(auth.uid(), 'owner'::app_role));

-- Only owner can delete roles (except owner role)
CREATE POLICY "Owner can delete non-owner roles"
ON public.user_roles
FOR DELETE
TO authenticated
USING (
  public.has_role(auth.uid(), 'owner'::app_role) 
  AND role != 'owner'::app_role
);

-- =====================================================
-- 6. Create/Update trigger for first user as owner
-- =====================================================
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  -- Create profile
  INSERT INTO public.profiles (id, email, full_name)
  VALUES (
    NEW.id, 
    NEW.email, 
    COALESCE(NEW.raw_user_meta_data->>'full_name', NEW.email)
  );
  
  -- Check if this is the first user (no owner exists)
  IF NOT EXISTS (
    SELECT 1 FROM public.user_roles WHERE role = 'owner'::app_role
  ) THEN
    -- Make first user the owner
    INSERT INTO public.user_roles (user_id, role)
    VALUES (NEW.id, 'owner'::app_role);
  ELSE
    -- Give default employee role to new users
    INSERT INTO public.user_roles (user_id, role)
    VALUES (NEW.id, 'employee'::app_role);
  END IF;
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

-- Ensure trigger exists
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- =====================================================
-- 7. Update transfer_ownership function with proper security
-- =====================================================
CREATE OR REPLACE FUNCTION public.transfer_ownership(new_owner_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  current_owner_id uuid;
BEGIN
  -- Get current owner
  SELECT user_id INTO current_owner_id
  FROM public.user_roles
  WHERE role = 'owner'::app_role
  LIMIT 1;
  
  -- Verify caller is current owner
  IF current_owner_id IS NULL OR current_owner_id != auth.uid() THEN
    RAISE EXCEPTION 'Only the current owner can transfer ownership';
  END IF;
  
  -- Verify new owner exists
  IF NOT EXISTS (SELECT 1 FROM public.profiles WHERE id = new_owner_id) THEN
    RAISE EXCEPTION 'New owner user not found';
  END IF;
  
  -- Remove owner role from current owner
  DELETE FROM public.user_roles 
  WHERE user_id = current_owner_id AND role = 'owner'::app_role;
  
  -- Add owner role to new owner (remove if already has it to avoid duplicates)
  DELETE FROM public.user_roles 
  WHERE user_id = new_owner_id AND role = 'owner'::app_role;
  
  INSERT INTO public.user_roles (user_id, role)
  VALUES (new_owner_id, 'owner'::app_role);
  
  -- Give previous owner employee role if they have no other roles
  IF NOT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = current_owner_id) THEN
    INSERT INTO public.user_roles (user_id, role)
    VALUES (current_owner_id, 'employee'::app_role);
  END IF;
END;
$$;