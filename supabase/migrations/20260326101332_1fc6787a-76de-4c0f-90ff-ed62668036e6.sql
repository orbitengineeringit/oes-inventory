-- Add new material types to the enum
ALTER TYPE public.material_type ADD VALUE IF NOT EXISTS 'it_asset';
ALTER TYPE public.material_type ADD VALUE IF NOT EXISTS 'electrical';
ALTER TYPE public.material_type ADD VALUE IF NOT EXISTS 'safety';
ALTER TYPE public.material_type ADD VALUE IF NOT EXISTS 'instrument';
ALTER TYPE public.material_type ADD VALUE IF NOT EXISTS 'furniture';