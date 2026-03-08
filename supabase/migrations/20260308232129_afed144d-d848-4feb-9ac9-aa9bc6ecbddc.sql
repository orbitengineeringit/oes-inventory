
-- Create app_settings table for system-wide configuration
CREATE TABLE public.app_settings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  key text NOT NULL UNIQUE,
  value text NOT NULL,
  description text,
  updated_by uuid,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

ALTER TABLE public.app_settings ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Authenticated users can view settings"
ON public.app_settings FOR SELECT TO authenticated
USING (true);

CREATE POLICY "Owner or admin can update settings"
ON public.app_settings FOR UPDATE TO authenticated
USING (has_role(auth.uid(), 'owner'::app_role) OR has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Owner or admin can insert settings"
ON public.app_settings FOR INSERT TO authenticated
WITH CHECK (has_role(auth.uid(), 'owner'::app_role) OR has_role(auth.uid(), 'admin'::app_role));

-- Add RLS policies for admin role on material_requests
CREATE POLICY "Admin can select requests"
ON public.material_requests FOR SELECT TO authenticated
USING (has_role(auth.uid(), 'admin'::app_role) AND status <> 'draft'::request_status);

CREATE POLICY "Admin can update requests for approval"
ON public.material_requests FOR UPDATE TO authenticated
USING (has_role(auth.uid(), 'admin'::app_role) AND status = 'quotation_added'::request_status);

-- Insert default threshold setting
INSERT INTO public.app_settings (key, value, description) 
VALUES ('admin_approval_threshold', '1000', 'Maximum quotation amount (₹) that Admin/CEO can approve without Owner approval');
