
-- 1. Add material_type enum
CREATE TYPE public.material_type AS ENUM ('material', 'accessory', 'tool');

-- 2. Add material_type column to materials table
ALTER TABLE public.materials ADD COLUMN material_type public.material_type NOT NULL DEFAULT 'material';

-- 3. Create panel_projects table
CREATE TABLE public.panel_projects (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  name TEXT NOT NULL,
  panel_type TEXT DEFAULT 'PLC Panel',
  site_id UUID REFERENCES public.sites(id),
  status TEXT NOT NULL DEFAULT 'planning',
  description TEXT,
  created_by UUID,
  assigned_to TEXT,
  started_at TIMESTAMP WITH TIME ZONE,
  completed_at TIMESTAMP WITH TIME ZONE,
  dispatched_at TIMESTAMP WITH TIME ZONE,
  dispatch_challan TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);

-- 4. Create panel_bom (Bill of Materials) table
CREATE TABLE public.panel_bom (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  panel_project_id UUID NOT NULL REFERENCES public.panel_projects(id) ON DELETE CASCADE,
  material_id UUID NOT NULL REFERENCES public.materials(id),
  quantity_required INTEGER NOT NULL DEFAULT 1,
  quantity_consumed INTEGER NOT NULL DEFAULT 0,
  is_consumed BOOLEAN DEFAULT false,
  consumed_at TIMESTAMP WITH TIME ZONE,
  remarks TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);

-- 5. Enable RLS on new tables
ALTER TABLE public.panel_projects ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.panel_bom ENABLE ROW LEVEL SECURITY;

-- 6. RLS policies for panel_projects
CREATE POLICY "Authenticated users can view panel_projects" ON public.panel_projects FOR SELECT TO authenticated USING (true);
CREATE POLICY "Authenticated users can insert panel_projects" ON public.panel_projects FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY "Authenticated users can update panel_projects" ON public.panel_projects FOR UPDATE TO authenticated USING (true);

-- 7. RLS policies for panel_bom
CREATE POLICY "Authenticated users can view panel_bom" ON public.panel_bom FOR SELECT TO authenticated USING (true);
CREATE POLICY "Authenticated users can insert panel_bom" ON public.panel_bom FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY "Authenticated users can update panel_bom" ON public.panel_bom FOR UPDATE TO authenticated USING (true);

-- 8. Add updated_at trigger for panel_projects
CREATE TRIGGER update_panel_projects_updated_at BEFORE UPDATE ON public.panel_projects FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
