
-- Add new columns to panel_projects
ALTER TABLE public.panel_projects
  ADD COLUMN IF NOT EXISTS priority text DEFAULT 'normal',
  ADD COLUMN IF NOT EXISTS estimated_completion_date date,
  ADD COLUMN IF NOT EXISTS purpose text,
  ADD COLUMN IF NOT EXISTS client_name text,
  ADD COLUMN IF NOT EXISTS project_reference text,
  ADD COLUMN IF NOT EXISTS dispatched_by_employee_id uuid REFERENCES public.employees(id),
  ADD COLUMN IF NOT EXISTS dispatched_vehicle_no text,
  ADD COLUMN IF NOT EXISTS dispatch_remarks text,
  ADD COLUMN IF NOT EXISTS total_cost numeric,
  ADD COLUMN IF NOT EXISTS notes text;

-- Create panel_team_members table
CREATE TABLE IF NOT EXISTS public.panel_team_members (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  panel_project_id uuid NOT NULL REFERENCES public.panel_projects(id) ON DELETE CASCADE,
  employee_id uuid NOT NULL REFERENCES public.employees(id),
  role text NOT NULL DEFAULT 'Assembler',
  assigned_at timestamptz DEFAULT now(),
  UNIQUE(panel_project_id, employee_id)
);

ALTER TABLE public.panel_team_members ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Authenticated users can view panel_team_members"
  ON public.panel_team_members FOR SELECT TO authenticated
  USING (true);

CREATE POLICY "Authenticated users can insert panel_team_members"
  ON public.panel_team_members FOR INSERT TO authenticated
  WITH CHECK (true);

CREATE POLICY "Authenticated users can update panel_team_members"
  ON public.panel_team_members FOR UPDATE TO authenticated
  USING (true);

CREATE POLICY "Authenticated users can delete panel_team_members"
  ON public.panel_team_members FOR DELETE TO authenticated
  USING (true);
