-- Existing installations may already have some columns from an earlier schema sync.
-- Ensure existing columns use the types expected by the Prisma model before continuing.
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = current_schema() AND table_name = 'vehicles' AND column_name = 'feature_groups'
      AND data_type <> 'jsonb'
  ) THEN RAISE EXCEPTION 'vehicles.feature_groups must be jsonb'; END IF;
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = current_schema() AND table_name = 'vehicles' AND column_name = 'video_url'
      AND data_type <> 'text'
  ) THEN RAISE EXCEPTION 'vehicles.video_url must be text'; END IF;
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = current_schema() AND table_name = 'vehicles' AND column_name = 'video_public_id'
      AND (data_type <> 'character varying' OR character_maximum_length <> 255)
  ) THEN RAISE EXCEPTION 'vehicles.video_public_id must be varchar(255)'; END IF;
END $$;

ALTER TABLE "vehicles" ADD COLUMN IF NOT EXISTS "feature_groups" JSONB;
ALTER TABLE "vehicles" ADD COLUMN IF NOT EXISTS "video_url" TEXT;
ALTER TABLE "vehicles" ADD COLUMN IF NOT EXISTS "video_public_id" VARCHAR(255);
