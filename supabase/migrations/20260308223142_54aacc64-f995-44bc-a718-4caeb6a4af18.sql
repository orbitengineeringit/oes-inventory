
-- Create signatures table
CREATE TABLE public.signatures (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  designation text,
  role text NOT NULL DEFAULT 'authorized_by',
  image_url text NOT NULL,
  is_active boolean DEFAULT true,
  created_by uuid,
  created_at timestamptz DEFAULT now()
);

ALTER TABLE public.signatures ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Authenticated users can view signatures" ON public.signatures FOR SELECT TO authenticated USING (true);
CREATE POLICY "Authenticated users can insert signatures" ON public.signatures FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY "Authenticated users can update signatures" ON public.signatures FOR UPDATE TO authenticated USING (true);

-- Create signatures storage bucket
INSERT INTO storage.buckets (id, name, public) VALUES ('signatures', 'signatures', true);

-- Storage policies for signatures bucket
CREATE POLICY "Authenticated users can upload signatures" ON storage.objects FOR INSERT TO authenticated WITH CHECK (bucket_id = 'signatures');
CREATE POLICY "Anyone can view signatures" ON storage.objects FOR SELECT USING (bucket_id = 'signatures');
CREATE POLICY "Authenticated users can delete signatures" ON storage.objects FOR DELETE TO authenticated USING (bucket_id = 'signatures');
