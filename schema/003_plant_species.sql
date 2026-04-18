-- Species reference table (admin-managed); used in Add/Edit Plant dropdowns.
-- Run: psql $DATABASE_URL -f schema/003_plant_species.sql

CREATE TABLE IF NOT EXISTS app_db_main.plant_species (
  id TEXT NOT NULL PRIMARY KEY,
  label TEXT NOT NULL
);

-- Seed default species (idempotent)
INSERT INTO app_db_main.plant_species (id, label) VALUES
  ('solanum-lycopersicum', 'Solanum lycopersicum'),
  ('capsicum-annuum', 'Capsicum annuum'),
  ('ocimum-basilicum', 'Ocimum basilicum'),
  ('petroselinum-crispum', 'Petroselinum crispum'),
  ('rosmarinus-officinalis', 'Rosmarinus officinalis'),
  ('other', 'Other')
ON CONFLICT (id) DO NOTHING;

-- Backfill from existing plants: distinct species (by slug) become rows.
INSERT INTO app_db_main.plant_species (id, label)
SELECT id, max(label) AS label
FROM (
  SELECT
    lower(regexp_replace(regexp_replace(trim(species), '\s+', '-', 'g'), '[^a-z0-9\-]', '', 'g')) AS id,
    trim(species) AS label
  FROM app_db_main.plants
  WHERE trim(species) <> ''
) sub
GROUP BY id
ON CONFLICT (id) DO NOTHING;

-- Normalize plants.species to store species id where label matches (so dropdowns show correct selection).
UPDATE app_db_main.plants p
SET species = ps.id
FROM app_db_main.plant_species ps
WHERE trim(p.species) = ps.label AND p.species <> ps.id;
