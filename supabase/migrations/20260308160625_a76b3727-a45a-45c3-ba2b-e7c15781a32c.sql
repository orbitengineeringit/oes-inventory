
-- Add image_url column to materials
ALTER TABLE public.materials ADD COLUMN IF NOT EXISTS image_url text;

-- Create storage bucket for material images (public for easy access)
INSERT INTO storage.buckets (id, name, public)
VALUES ('material-images', 'material-images', true)
ON CONFLICT (id) DO NOTHING;

-- RLS: Anyone authenticated can upload
CREATE POLICY "Authenticated users can upload material images"
ON storage.objects FOR INSERT TO authenticated
WITH CHECK (bucket_id = 'material-images');

-- RLS: Anyone can view (public bucket)
CREATE POLICY "Anyone can view material images"
ON storage.objects FOR SELECT TO authenticated
USING (bucket_id = 'material-images');

-- RLS: Authenticated users can update their uploads
CREATE POLICY "Authenticated users can update material images"
ON storage.objects FOR UPDATE TO authenticated
USING (bucket_id = 'material-images');

-- RLS: Authenticated users can delete material images
CREATE POLICY "Authenticated users can delete material images"
ON storage.objects FOR DELETE TO authenticated
USING (bucket_id = 'material-images');
