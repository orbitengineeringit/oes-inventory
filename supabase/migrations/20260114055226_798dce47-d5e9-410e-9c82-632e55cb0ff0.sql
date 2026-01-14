-- Function to check if there are any users with owner/admin role
CREATE OR REPLACE FUNCTION public.is_first_user()
RETURNS boolean
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT NOT EXISTS (
    SELECT 1 FROM public.user_roles WHERE role = 'owner'
  )
$$;

-- Function to make user an admin/owner (for first user)
CREATE OR REPLACE FUNCTION public.assign_owner_if_first()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- If this is the first user (no owner exists), make them owner
  IF NOT EXISTS (SELECT 1 FROM public.user_roles WHERE role = 'owner') THEN
    INSERT INTO public.user_roles (user_id, role)
    VALUES (NEW.id, 'owner');
    
    -- Also give them manager role for workflow access
    INSERT INTO public.user_roles (user_id, role)
    VALUES (NEW.id, 'project_manager');
    
    INSERT INTO public.user_roles (user_id, role)
    VALUES (NEW.id, 'accounts');
    
    INSERT INTO public.user_roles (user_id, role)
    VALUES (NEW.id, 'store');
  ELSE
    -- For subsequent users, assign default employee role
    INSERT INTO public.user_roles (user_id, role)
    VALUES (NEW.id, 'employee');
  END IF;
  
  RETURN NEW;
END;
$$;

-- Create trigger to auto-assign roles when profile is created
DROP TRIGGER IF EXISTS on_profile_created_assign_role ON public.profiles;
CREATE TRIGGER on_profile_created_assign_role
  AFTER INSERT ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.assign_owner_if_first();

-- Function for admin to transfer ownership
CREATE OR REPLACE FUNCTION public.transfer_ownership(new_owner_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  current_user_id uuid := auth.uid();
BEGIN
  -- Check if current user is owner
  IF NOT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = current_user_id AND role = 'owner') THEN
    RAISE EXCEPTION 'Only the current owner can transfer ownership';
  END IF;
  
  -- Check if new owner exists
  IF NOT EXISTS (SELECT 1 FROM public.profiles WHERE id = new_owner_id) THEN
    RAISE EXCEPTION 'User not found';
  END IF;
  
  -- Remove owner role from current user
  DELETE FROM public.user_roles WHERE user_id = current_user_id AND role = 'owner';
  
  -- Add owner role to new user (if not already owner)
  INSERT INTO public.user_roles (user_id, role)
  VALUES (new_owner_id, 'owner')
  ON CONFLICT (user_id, role) DO NOTHING;
  
  -- Give previous owner project_manager role if they don't have any manager role
  IF NOT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = current_user_id AND role IN ('project_manager', 'operations_manager', 'sales_manager')) THEN
    INSERT INTO public.user_roles (user_id, role)
    VALUES (current_user_id, 'project_manager');
  END IF;
END;
$$;

-- Create index for faster role lookups
CREATE INDEX IF NOT EXISTS idx_user_roles_role ON public.user_roles(role);
CREATE INDEX IF NOT EXISTS idx_user_roles_user_id ON public.user_roles(user_id);