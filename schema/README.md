# Database setup

The app uses **PostgreSQL** for all persistent data. No JSON files are used in production. All tables live in the **`app_db_main`** schema (not `public`).

## 1. Create a database

Create a PostgreSQL database (e.g. `plant_data_portal`) and set the connection string:

```bash
export DATABASE_URL="postgresql://user:password@localhost:5432/plant_data_portal"
```

Or add to `.env.local`:

```
DATABASE_URL=postgresql://user:password@localhost:5432/plant_data_portal
```

## 2. Run the schema

Run the initial schema and seed data once:

```bash
psql "$DATABASE_URL" -f schema/001_initial.sql
```

Or from the project root:

```bash
npx dotenv -e .env.local -- psql "$DATABASE_URL" -f schema/001_initial.sql
```

This creates the schema `app_db_main` and all tables inside it (users, gardens, plants, etc.) with foreign keys, indexes, and seed data for plant statuses, categories, sunlight, offshoot types, event types, and the single site-config row. The app sets the connection `search_path` to `app_db_main`, so all queries use these tables automatically.

## 3. Create demo users (first-time login)

If the database has no users, you cannot log in. Seed demo users once:

1. Start the app (`npm run dev`).
2. Open **http://localhost:3000/api/seed** in your browser.
3. Click **Create demo users**.
4. Log in with **metric@demo.com**, **imperial@demo.com**, or **admin@demo.com** (password: **demo**).

Or from the terminal: `curl -X POST http://localhost:3000/api/seed`

## 4. Migrating from JSON files

If you have existing data in `data/*.json`, you need to import it into PostgreSQL. The schema is designed so that:

- **users**: `id`, `email`, `password_hash` (use `hashPassword()` from `lib/password-utils` for existing plain-text passwords), `name`, `avatar`, `garden_name`, `role`
- **user_profiles** / **user_preferences**: one row per user
- **friends**: one row per (user_id, friend_id) pair
- **plant_statuses**, **plant_categories**, **plant_sunlight**, **plant_offshoot_types**: seed data is already in `001_initial.sql`; add more with INSERT
- **plant_species**: created and backfilled in `003_plant_species.sql`; managed via Admin → Plant config
- **gardens**: id, user_id, name, width, height; then **garden_plant_positions** for each plant placement
- **plants**: all columns map from the existing Plant type; JSON columns for images, offspring, events, documents, history, etc.
- **tasks**: id is SERIAL; user_id, type, garden_id, plant_id, title, due_date, recurrence, completed, completed_at, created_at
- **audit**: append new entries via the app; optionally backfill from `data/audit.json` with INSERT

You can write a one-off script that reads the JSON files and inserts into the DB using the same `query()` / `getPool()` from `lib/db.ts`.

## Tables and referential integrity

- **users** – base table; referenced by user_profiles, user_preferences, gardens, plants, tasks, friends, audit (nullable), reporting
- **user_profiles** – `user_id` FK to users ON DELETE CASCADE
- **user_preferences** – `user_id` FK to users ON DELETE CASCADE
- **plant_statuses**, **plant_categories**, **plant_sunlight**, **plant_offshoot_types**, **plant_species** – reference data (no FKs from app logic)
- **site_config** – single row (id = 1)
- **plant_event_types** – reference data
- **gardens** – `user_id` FK to users ON DELETE CASCADE
- **plants** – `user_id` FK to users ON DELETE CASCADE, `garden_id` FK to gardens ON DELETE SET NULL
- **garden_plant_positions** – `garden_id` FK to gardens ON DELETE CASCADE, `plant_id` FK to plants ON DELETE CASCADE
- **tasks** – `user_id` FK to users ON DELETE CASCADE, `garden_id` FK to gardens ON DELETE SET NULL, `plant_id` FK to plants ON DELETE SET NULL
- **friends** – `user_id`, `friend_id` FK to users ON DELETE CASCADE; CHECK (user_id != friend_id)
- **audit** – no FK on user_id (allows "anonymous")
- **reporting** – `user_id` FK to users ON DELETE CASCADE
- **garden_stats** – `garden_id` FK to gardens ON DELETE CASCADE
