-- Drop the trigger on profiles table first
DROP TRIGGER IF EXISTS on_profile_created_assign_role ON public.profiles;

-- Drop the duplicate trigger on auth.users
DROP TRIGGER IF EXISTS on_auth_user_created_assign_owner ON auth.users;

-- Now drop the function
DROP FUNCTION IF EXISTS public.assign_owner_if_first();

-- Update handle_new_user to use ON CONFLICT to prevent duplicates
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = 'public'
AS $$
BEGIN
  -- Create profile (use ON CONFLICT to handle duplicates)
  INSERT INTO public.profiles (id, email, full_name)
  VALUES (
    NEW.id, 
    NEW.email, 
    COALESCE(NEW.raw_user_meta_data->>'full_name', NEW.email)
  )
  ON CONFLICT (id) DO NOTHING;
  
  -- Check if this is the first user (no owner exists)
  IF NOT EXISTS (
    SELECT 1 FROM public.user_roles WHERE role = 'owner'::app_role
  ) THEN
    -- Make first user the owner with all necessary roles
    INSERT INTO public.user_roles (user_id, role)
    VALUES 
      (NEW.id, 'owner'::app_role),
      (NEW.id, 'project_manager'::app_role),
      (NEW.id, 'accounts'::app_role),
      (NEW.id, 'store'::app_role)
    ON CONFLICT (user_id, role) DO NOTHING;
  ELSE
    -- Give default employee role to new users
    INSERT INTO public.user_roles (user_id, role)
    VALUES (NEW.id, 'employee'::app_role)
    ON CONFLICT (user_id, role) DO NOTHING;
  END IF;
  
  RETURN NEW;
END;
$$;