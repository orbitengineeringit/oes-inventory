-- Create allowed_emails table for controlling who can sign up/sign in
CREATE TABLE public.allowed_emails (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email text UNIQUE NOT NULL,
  created_at timestamp with time zone DEFAULT now(),
  created_by uuid REFERENCES auth.users(id),
  notes text
);

-- Enable RLS
ALTER TABLE public.allowed_emails ENABLE ROW LEVEL SECURITY;

-- Only owner can manage allowed emails
CREATE POLICY "Owner can view allowed emails"
ON public.allowed_emails
FOR SELECT
USING (has_role(auth.uid(), 'owner'));

CREATE POLICY "Owner can insert allowed emails"
ON public.allowed_emails
FOR INSERT
WITH CHECK (has_role(auth.uid(), 'owner'));

CREATE POLICY "Owner can update allowed emails"
ON public.allowed_emails
FOR UPDATE
USING (has_role(auth.uid(), 'owner'));

CREATE POLICY "Owner can delete allowed emails"
ON public.allowed_emails
FOR DELETE
USING (has_role(auth.uid(), 'owner'));

-- Create a function to check if an email is allowed (can be called without authentication)
CREATE OR REPLACE FUNCTION public.is_email_allowed(_email text)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.allowed_emails
    WHERE LOWER(email) = LOWER(_email)
  )
$$;

-- Insert the first allowed email (you can change this to your email)
-- This ensures the first user can sign up
INSERT INTO public.allowed_emails (email, notes) 
VALUES ('admin@orbitengineering.com', 'Initial admin email - change this to actual owner email');