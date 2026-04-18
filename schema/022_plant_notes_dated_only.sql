-- Move legacy plants.notes (free text) into notes_records, then drop plants.notes.
-- Safe if notes column was never created (e.g. fresh DB from updated 001_initial.sql).
-- Date chosen: date_planted, else created_at (UTC date), else current date.

ALTER TABLE app_db_main.plants ADD COLUMN IF NOT EXISTS notes_records JSONB NOT NULL DEFAULT '[]';

DO $plant_notes_migration$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM information_schema.columns
    WHERE table_schema = 'app_db_main'
      AND table_name = 'plants'
      AND column_name = 'notes'
  ) THEN
    UPDATE app_db_main.plants p
    SET
      notes_records = COALESCE(p.notes_records, '[]'::jsonb)
        || CASE
          WHEN NULLIF(TRIM(p.notes), '') IS NULL THEN '[]'::jsonb
          ELSE jsonb_build_array(
            jsonb_build_object(
              'id', gen_random_uuid()::text,
              'date',
              COALESCE(
                to_char(p.date_planted, 'YYYY-MM-DD'),
                to_char((p.created_at AT TIME ZONE 'UTC')::date, 'YYYY-MM-DD'),
                to_char(CURRENT_DATE, 'YYYY-MM-DD')
              ),
              'content',
              TRIM(p.notes)
            )
          )
        END
    WHERE NULLIF(TRIM(p.notes), '') IS NOT NULL;

    ALTER TABLE app_db_main.plants DROP COLUMN notes;
  END IF;
END
$plant_notes_migration$;
