-- Create enum for user roles
CREATE TYPE public.app_role AS ENUM ('employee', 'project_manager', 'operations_manager', 'sales_manager', 'owner', 'accounts', 'store');

-- Create enum for material request status
CREATE TYPE public.request_status AS ENUM (
  'draft',
  'submitted', 
  'manager_approved',
  'manager_rejected',
  'quotation_pending',
  'quotation_added',
  'owner_approved',
  'owner_rejected',
  're_quotation_requested',
  'payment_pending',
  'payment_completed',
  'inward_pending',
  'inward_completed',
  'inventory_updated',
  'cancelled'
);

-- Create user_roles table
CREATE TABLE public.user_roles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  role app_role NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  UNIQUE (user_id, role)
);

-- Enable RLS on user_roles
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;

-- Create security definer function to check roles (prevents recursive RLS)
CREATE OR REPLACE FUNCTION public.has_role(_user_id UUID, _role app_role)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.user_roles
    WHERE user_id = _user_id
      AND role = _role
  )
$$;

-- Function to get user roles
CREATE OR REPLACE FUNCTION public.get_user_roles(_user_id UUID)
RETURNS app_role[]
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT ARRAY_AGG(role) FROM public.user_roles WHERE user_id = _user_id
$$;

-- Check if user is any manager
CREATE OR REPLACE FUNCTION public.is_manager(_user_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.user_roles
    WHERE user_id = _user_id
      AND role IN ('project_manager', 'operations_manager', 'sales_manager')
  )
$$;

-- Material Requests table
CREATE TABLE public.material_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  request_number TEXT UNIQUE NOT NULL,
  created_by UUID REFERENCES auth.users(id) NOT NULL,
  
  -- Material details
  material_name TEXT NOT NULL,
  model_no TEXT,
  quantity INTEGER NOT NULL DEFAULT 1,
  unit TEXT DEFAULT 'pcs',
  
  -- Project/Site info
  project_name TEXT,
  site_id UUID REFERENCES public.sites(id),
  
  -- Dates
  required_date DATE,
  
  -- Vendor preference
  preferred_vendor_id UUID REFERENCES public.vendors(id),
  vendor_name TEXT,
  vendor_contact TEXT,
  vendor_address TEXT,
  
  -- Remarks
  remarks TEXT,
  reason TEXT,
  
  -- Status tracking
  status request_status NOT NULL DEFAULT 'draft',
  current_stage TEXT DEFAULT 'draft',
  
  -- Approval tracking
  manager_approved_by UUID REFERENCES auth.users(id),
  manager_approved_at TIMESTAMP WITH TIME ZONE,
  manager_remarks TEXT,
  
  owner_approved_by UUID REFERENCES auth.users(id),
  owner_approved_at TIMESTAMP WITH TIME ZONE,
  owner_remarks TEXT,
  selected_quotation_id UUID,
  
  -- Payment tracking
  payment_completed_by UUID REFERENCES auth.users(id),
  payment_completed_at TIMESTAMP WITH TIME ZONE,
  payment_mode TEXT,
  payment_reference TEXT,
  payment_remarks TEXT,
  
  -- Inward linking
  inward_transaction_id UUID REFERENCES public.material_transactions(id),
  inward_completed_at TIMESTAMP WITH TIME ZONE,
  inward_quantity INTEGER,
  inward_remarks TEXT,
  
  -- Auto-save for drafts
  last_auto_saved_at TIMESTAMP WITH TIME ZONE,
  
  -- Timestamps
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);

-- Enable RLS on material_requests
ALTER TABLE public.material_requests ENABLE ROW LEVEL SECURITY;

-- Request Quotations table (2-3 quotations per request)
CREATE TABLE public.request_quotations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  request_id UUID REFERENCES public.material_requests(id) ON DELETE CASCADE NOT NULL,
  
  vendor_name TEXT NOT NULL,
  vendor_id UUID REFERENCES public.vendors(id),
  amount DECIMAL(12,2) NOT NULL,
  lead_time TEXT,
  remarks TEXT,
  
  -- Attachment
  attachment_url TEXT,
  attachment_name TEXT,
  
  -- Selection
  is_selected BOOLEAN DEFAULT false,
  selected_by UUID REFERENCES auth.users(id),
  selected_at TIMESTAMP WITH TIME ZONE,
  
  -- Timestamps
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  created_by UUID REFERENCES auth.users(id)
);

-- Enable RLS on request_quotations
ALTER TABLE public.request_quotations ENABLE ROW LEVEL SECURITY;

-- Request Status History (audit trail)
CREATE TABLE public.request_status_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  request_id UUID REFERENCES public.material_requests(id) ON DELETE CASCADE NOT NULL,
  
  from_status request_status,
  to_status request_status NOT NULL,
  changed_by UUID REFERENCES auth.users(id),
  changed_by_name TEXT,
  remarks TEXT,
  
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);

-- Enable RLS on request_status_history
ALTER TABLE public.request_status_history ENABLE ROW LEVEL SECURITY;

-- Notifications table
CREATE TABLE public.notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  type TEXT DEFAULT 'info', -- info, success, warning, error
  
  -- Linking
  request_id UUID REFERENCES public.material_requests(id) ON DELETE CASCADE,
  link TEXT,
  
  -- Status
  is_read BOOLEAN DEFAULT false,
  read_at TIMESTAMP WITH TIME ZONE,
  
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);

-- Enable RLS on notifications
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;

-- Generate request number function
CREATE OR REPLACE FUNCTION public.generate_request_number()
RETURNS TRIGGER AS $$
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
$$ LANGUAGE plpgsql SET search_path = public;

-- Trigger for auto-generating request numbers
CREATE TRIGGER generate_request_number_trigger
BEFORE INSERT ON public.material_requests
FOR EACH ROW
WHEN (NEW.request_number IS NULL)
EXECUTE FUNCTION public.generate_request_number();

-- Update timestamp trigger
CREATE TRIGGER update_material_requests_updated_at
BEFORE UPDATE ON public.material_requests
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

-- RLS Policies for user_roles
CREATE POLICY "Users can view their own roles"
ON public.user_roles
FOR SELECT
USING (auth.uid() = user_id);

CREATE POLICY "Users can view all roles for role checking"
ON public.user_roles
FOR SELECT
TO authenticated
USING (true);

-- RLS Policies for material_requests
CREATE POLICY "Users can view own requests"
ON public.material_requests
FOR SELECT
USING (created_by = auth.uid());

CREATE POLICY "Managers can view submitted requests"
ON public.material_requests
FOR SELECT
USING (
  public.is_manager(auth.uid()) 
  AND status IN ('submitted', 'manager_approved', 'quotation_pending', 'quotation_added', 'owner_approved', 'payment_pending', 'payment_completed', 'inward_pending', 'inward_completed', 'inventory_updated')
);

CREATE POLICY "Owner can view manager approved requests"
ON public.material_requests
FOR SELECT
USING (
  public.has_role(auth.uid(), 'owner')
  AND status IN ('quotation_added', 'owner_approved', 'payment_pending', 'payment_completed', 'inward_pending', 'inward_completed', 'inventory_updated')
);

CREATE POLICY "Accounts can view owner approved requests"
ON public.material_requests
FOR SELECT
USING (
  public.has_role(auth.uid(), 'accounts')
  AND status IN ('owner_approved', 'payment_pending', 'payment_completed', 'inward_pending', 'inward_completed', 'inventory_updated')
);

CREATE POLICY "Store can view payment completed requests"
ON public.material_requests
FOR SELECT
USING (
  public.has_role(auth.uid(), 'store')
  AND status IN ('payment_completed', 'inward_pending', 'inward_completed', 'inventory_updated')
);

CREATE POLICY "Users can create requests"
ON public.material_requests
FOR INSERT
WITH CHECK (auth.uid() = created_by);

CREATE POLICY "Users can update own draft requests"
ON public.material_requests
FOR UPDATE
USING (created_by = auth.uid() AND status = 'draft');

CREATE POLICY "Managers can update for approval"
ON public.material_requests
FOR UPDATE
USING (
  public.is_manager(auth.uid())
  AND status IN ('submitted', 'manager_approved', 'quotation_pending', 'quotation_added')
);

CREATE POLICY "Owner can update for approval"
ON public.material_requests
FOR UPDATE
USING (
  public.has_role(auth.uid(), 'owner')
  AND status IN ('quotation_added', 'owner_approved', 're_quotation_requested')
);

CREATE POLICY "Accounts can update for payment"
ON public.material_requests
FOR UPDATE
USING (
  public.has_role(auth.uid(), 'accounts')
  AND status IN ('owner_approved', 'payment_pending')
);

CREATE POLICY "Store can update for inward"
ON public.material_requests
FOR UPDATE
USING (
  public.has_role(auth.uid(), 'store')
  AND status IN ('payment_completed', 'inward_pending')
);

-- RLS Policies for request_quotations
CREATE POLICY "Authenticated users can view quotations"
ON public.request_quotations
FOR SELECT
TO authenticated
USING (true);

CREATE POLICY "Managers can add quotations"
ON public.request_quotations
FOR INSERT
TO authenticated
WITH CHECK (public.is_manager(auth.uid()));

CREATE POLICY "Owner can select quotations"
ON public.request_quotations
FOR UPDATE
USING (public.has_role(auth.uid(), 'owner'));

-- RLS Policies for request_status_history
CREATE POLICY "Authenticated users can view history"
ON public.request_status_history
FOR SELECT
TO authenticated
USING (true);

CREATE POLICY "Authenticated users can insert history"
ON public.request_status_history
FOR INSERT
TO authenticated
WITH CHECK (true);

-- RLS Policies for notifications
CREATE POLICY "Users can view own notifications"
ON public.notifications
FOR SELECT
USING (user_id = auth.uid());

CREATE POLICY "System can create notifications"
ON public.notifications
FOR INSERT
TO authenticated
WITH CHECK (true);

CREATE POLICY "Users can update own notifications"
ON public.notifications
FOR UPDATE
USING (user_id = auth.uid());

-- Function to create notifications for role
CREATE OR REPLACE FUNCTION public.notify_role(_role app_role, _title TEXT, _message TEXT, _request_id UUID, _type TEXT DEFAULT 'info')
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.notifications (user_id, title, message, request_id, type)
  SELECT user_id, _title, _message, _request_id, _type
  FROM public.user_roles
  WHERE role = _role;
END;
$$;

-- Function to notify all managers
CREATE OR REPLACE FUNCTION public.notify_managers(_title TEXT, _message TEXT, _request_id UUID, _type TEXT DEFAULT 'info')
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.notifications (user_id, title, message, request_id, type)
  SELECT DISTINCT user_id, _title, _message, _request_id, _type
  FROM public.user_roles
  WHERE role IN ('project_manager', 'operations_manager', 'sales_manager');
END;
$$;

-- Add realtime for notifications
ALTER PUBLICATION supabase_realtime ADD TABLE public.notifications;
ALTER PUBLICATION supabase_realtime ADD TABLE public.material_requests;