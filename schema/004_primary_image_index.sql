-- Which image index (0-based) is used as the plant's primary/dashboard image.
ALTER TABLE app_db_main.plants
  ADD COLUMN IF NOT EXISTS primary_image_index INTEGER NOT NULL DEFAULT 0;
