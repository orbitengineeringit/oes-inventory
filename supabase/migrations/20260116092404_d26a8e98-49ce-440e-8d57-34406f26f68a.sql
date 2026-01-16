-- Add serial_numbers column to material_transactions table to store serial numbers separately from remarks
ALTER TABLE public.material_transactions 
ADD COLUMN IF NOT EXISTS serial_numbers text[] DEFAULT '{}';

-- Add serial_numbers column to material_history table 
ALTER TABLE public.material_history
ADD COLUMN IF NOT EXISTS serial_numbers text[] DEFAULT '{}';

-- Add serial_numbers column to inventory table to track which serial numbers are at which location
ALTER TABLE public.inventory
ADD COLUMN IF NOT EXISTS serial_numbers text[] DEFAULT '{}';