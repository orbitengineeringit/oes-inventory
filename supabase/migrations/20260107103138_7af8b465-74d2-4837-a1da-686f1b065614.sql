-- Create custom types
CREATE TYPE public.employee_status AS ENUM ('office', 'site', 'left');
CREATE TYPE public.material_condition AS ENUM ('new', 'good', 'used', 'damaged', 'scrap');
CREATE TYPE public.site_status AS ENUM ('active', 'completed', 'on_hold', 'cancelled');
CREATE TYPE public.transaction_type AS ENUM ('inward', 'outward', 'issue_employee', 'issue_site', 'transfer', 'receive', 'return', 'adjustment', 'edit', 'status_change');

-- Profiles table (for user management)
CREATE TABLE public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT,
  full_name TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Designations table (fixed dropdown + add new)
CREATE TABLE public.designations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL UNIQUE,
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Store locations table (fixed dropdown + add new)
CREATE TABLE public.store_locations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL UNIQUE,
  description TEXT,
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Categories table (fixed dropdown + add new)
CREATE TABLE public.categories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL UNIQUE,
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Purposes table (fixed dropdown + add new)
CREATE TABLE public.purposes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL UNIQUE,
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Vendors table (customizable)
CREATE TABLE public.vendors (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL UNIQUE,
  contact_person TEXT,
  phone TEXT,
  email TEXT,
  address TEXT,
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Sites table (customizable)
CREATE TABLE public.sites (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  location TEXT,
  client_name TEXT,
  status site_status DEFAULT 'active',
  start_date DATE,
  contact_person TEXT,
  contact_phone TEXT,
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Employees table
CREATE TABLE public.employees (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  designation_id UUID REFERENCES public.designations(id),
  mobile TEXT,
  email TEXT,
  status employee_status DEFAULT 'office',
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Materials table
CREATE TABLE public.materials (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  serial_number TEXT,
  category_id UUID REFERENCES public.categories(id),
  unit TEXT DEFAULT 'pcs',
  description TEXT,
  min_stock INTEGER DEFAULT 0,
  max_stock INTEGER DEFAULT 100,
  reorder_level INTEGER DEFAULT 10,
  store_location_id UUID REFERENCES public.store_locations(id),
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Inventory table (current stock)
CREATE TABLE public.inventory (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  material_id UUID REFERENCES public.materials(id) ON DELETE CASCADE,
  store_location_id UUID REFERENCES public.store_locations(id),
  quantity INTEGER DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(material_id, store_location_id)
);

-- Material transactions (inward/outward entries)
CREATE TABLE public.material_transactions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  transaction_type transaction_type NOT NULL,
  material_id UUID REFERENCES public.materials(id),
  quantity INTEGER NOT NULL,
  transaction_date DATE DEFAULT CURRENT_DATE,
  
  -- For inward
  received_by TEXT,
  vendor_id UUID REFERENCES public.vendors(id),
  invoice_number TEXT,
  po_number TEXT,
  rate DECIMAL(10,2),
  condition material_condition DEFAULT 'new',
  
  -- For outward/issue
  issued_by TEXT,
  issue_to_employee_id UUID REFERENCES public.employees(id),
  issue_to_site_id UUID REFERENCES public.sites(id),
  purpose_id UUID REFERENCES public.purposes(id),
  expected_return_date DATE,
  
  -- For receive/return
  returned_by TEXT,
  return_condition material_condition,
  
  -- Common fields
  from_location_id UUID REFERENCES public.store_locations(id),
  to_location_id UUID REFERENCES public.store_locations(id),
  remarks TEXT,
  is_cancelled BOOLEAN DEFAULT false,
  cancel_reason TEXT,
  
  created_by UUID REFERENCES auth.users(id),
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Material history (THE BACKBONE - audit trail)
CREATE TABLE public.material_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  transaction_id UUID REFERENCES public.material_transactions(id),
  action_type transaction_type NOT NULL,
  material_id UUID REFERENCES public.materials(id),
  material_name TEXT,
  quantity INTEGER,
  
  -- Who performed
  performed_by TEXT,
  
  -- Related entities
  employee_id UUID REFERENCES public.employees(id),
  employee_name TEXT,
  site_id UUID REFERENCES public.sites(id),
  site_name TEXT,
  vendor_id UUID REFERENCES public.vendors(id),
  vendor_name TEXT,
  
  -- Locations
  from_location TEXT,
  to_location TEXT,
  
  -- For edits
  field_changed TEXT,
  old_value TEXT,
  new_value TEXT,
  edit_reason TEXT,
  
  -- Additional details
  condition material_condition,
  invoice_number TEXT,
  po_number TEXT,
  remarks TEXT,
  
  created_by UUID REFERENCES auth.users(id),
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Material assignments (track which materials are with whom)
CREATE TABLE public.material_assignments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  material_id UUID REFERENCES public.materials(id),
  transaction_id UUID REFERENCES public.material_transactions(id),
  quantity INTEGER NOT NULL,
  assigned_to_employee_id UUID REFERENCES public.employees(id),
  assigned_to_site_id UUID REFERENCES public.sites(id),
  status TEXT DEFAULT 'assigned',
  assigned_date DATE DEFAULT CURRENT_DATE,
  expected_return_date DATE,
  actual_return_date DATE,
  return_condition material_condition,
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Enable RLS on all tables
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.designations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.store_locations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.purposes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.vendors ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sites ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.employees ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.materials ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.inventory ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.material_transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.material_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.material_assignments ENABLE ROW LEVEL SECURITY;

-- RLS Policies (authenticated users can access)
CREATE POLICY "Authenticated users can view profiles" ON public.profiles FOR SELECT TO authenticated USING (true);
CREATE POLICY "Users can update own profile" ON public.profiles FOR UPDATE TO authenticated USING (auth.uid() = id);
CREATE POLICY "Users can insert own profile" ON public.profiles FOR INSERT TO authenticated WITH CHECK (auth.uid() = id);

-- Generic policies for all other tables (authenticated users have full access)
CREATE POLICY "Authenticated users can view designations" ON public.designations FOR SELECT TO authenticated USING (true);
CREATE POLICY "Authenticated users can insert designations" ON public.designations FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY "Authenticated users can update designations" ON public.designations FOR UPDATE TO authenticated USING (true);

CREATE POLICY "Authenticated users can view store_locations" ON public.store_locations FOR SELECT TO authenticated USING (true);
CREATE POLICY "Authenticated users can insert store_locations" ON public.store_locations FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY "Authenticated users can update store_locations" ON public.store_locations FOR UPDATE TO authenticated USING (true);

CREATE POLICY "Authenticated users can view categories" ON public.categories FOR SELECT TO authenticated USING (true);
CREATE POLICY "Authenticated users can insert categories" ON public.categories FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY "Authenticated users can update categories" ON public.categories FOR UPDATE TO authenticated USING (true);

CREATE POLICY "Authenticated users can view purposes" ON public.purposes FOR SELECT TO authenticated USING (true);
CREATE POLICY "Authenticated users can insert purposes" ON public.purposes FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY "Authenticated users can update purposes" ON public.purposes FOR UPDATE TO authenticated USING (true);

CREATE POLICY "Authenticated users can view vendors" ON public.vendors FOR SELECT TO authenticated USING (true);
CREATE POLICY "Authenticated users can insert vendors" ON public.vendors FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY "Authenticated users can update vendors" ON public.vendors FOR UPDATE TO authenticated USING (true);

CREATE POLICY "Authenticated users can view sites" ON public.sites FOR SELECT TO authenticated USING (true);
CREATE POLICY "Authenticated users can insert sites" ON public.sites FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY "Authenticated users can update sites" ON public.sites FOR UPDATE TO authenticated USING (true);

CREATE POLICY "Authenticated users can view employees" ON public.employees FOR SELECT TO authenticated USING (true);
CREATE POLICY "Authenticated users can insert employees" ON public.employees FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY "Authenticated users can update employees" ON public.employees FOR UPDATE TO authenticated USING (true);

CREATE POLICY "Authenticated users can view materials" ON public.materials FOR SELECT TO authenticated USING (true);
CREATE POLICY "Authenticated users can insert materials" ON public.materials FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY "Authenticated users can update materials" ON public.materials FOR UPDATE TO authenticated USING (true);

CREATE POLICY "Authenticated users can view inventory" ON public.inventory FOR SELECT TO authenticated USING (true);
CREATE POLICY "Authenticated users can insert inventory" ON public.inventory FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY "Authenticated users can update inventory" ON public.inventory FOR UPDATE TO authenticated USING (true);

CREATE POLICY "Authenticated users can view transactions" ON public.material_transactions FOR SELECT TO authenticated USING (true);
CREATE POLICY "Authenticated users can insert transactions" ON public.material_transactions FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY "Authenticated users can update transactions" ON public.material_transactions FOR UPDATE TO authenticated USING (true);

CREATE POLICY "Authenticated users can view history" ON public.material_history FOR SELECT TO authenticated USING (true);
CREATE POLICY "Authenticated users can insert history" ON public.material_history FOR INSERT TO authenticated WITH CHECK (true);

CREATE POLICY "Authenticated users can view assignments" ON public.material_assignments FOR SELECT TO authenticated USING (true);
CREATE POLICY "Authenticated users can insert assignments" ON public.material_assignments FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY "Authenticated users can update assignments" ON public.material_assignments FOR UPDATE TO authenticated USING (true);

-- Insert default data
INSERT INTO public.designations (name) VALUES 
  ('Service Engineer'),
  ('PLC Programmer'),
  ('IT'),
  ('Sales'),
  ('Accounts'),
  ('HR'),
  ('Admin');

INSERT INTO public.store_locations (name, description) VALUES 
  ('Block 12 Flat 2', 'Main store location'),
  ('Block 20 Flat 4', 'Secondary store location');

INSERT INTO public.categories (name) VALUES 
  ('Electronics'),
  ('Mechanical'),
  ('Tools'),
  ('Cables'),
  ('Consumables'),
  ('Spares');

INSERT INTO public.purposes (name) VALUES 
  ('Site Work'),
  ('Repair'),
  ('Testing'),
  ('Demo'),
  ('Installation'),
  ('Emergency');

-- Function to create profile on user signup
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (id, email, full_name)
  VALUES (NEW.id, NEW.email, NEW.raw_user_meta_data->>'full_name');
  RETURN NEW;
END;
$$;

-- Trigger for new user signup
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- Function to update updated_at timestamp
CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Create triggers for updated_at
CREATE TRIGGER update_profiles_updated_at BEFORE UPDATE ON public.profiles FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER update_vendors_updated_at BEFORE UPDATE ON public.vendors FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER update_sites_updated_at BEFORE UPDATE ON public.sites FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER update_employees_updated_at BEFORE UPDATE ON public.employees FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER update_materials_updated_at BEFORE UPDATE ON public.materials FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER update_inventory_updated_at BEFORE UPDATE ON public.inventory FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER update_transactions_updated_at BEFORE UPDATE ON public.material_transactions FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER update_assignments_updated_at BEFORE UPDATE ON public.material_assignments FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();