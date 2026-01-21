DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name = 'material_requests'
      AND column_name = 'request_type'
  ) THEN
    ALTER TABLE public.material_requests
      ADD COLUMN request_type text NOT NULL DEFAULT 'purchase';
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'material_requests_request_type_check'
  ) THEN
    ALTER TABLE public.material_requests
      ADD CONSTRAINT material_requests_request_type_check
      CHECK (request_type IN ('purchase', 'other'));
  END IF;
END $$;