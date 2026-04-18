# Admin System Config

The **System config** menu lets admins configure system-wide text and colors from the admin panel. All values are stored in the database and can be used by the rest of the application when wired to this config.

## Where to find it

1. Sign in as an **admin** user.
2. Open **Admin** from the sidebar.
3. Click the **System config** tab.

## What you can configure

### Texts

Editable string keys used across the system (e.g. labels, titles). Default keys include:

- `dashboardTitle`, `gardenTitle`, `tasksTitle`, `reportingTitle`, `marketplaceTitle`, `friendsTitle` – Page/section titles
- `loginTitle` – Sign-in page title
- `sidebarFooter` – Optional footer text in the sidebar

Application **name**, **tagline**, and **sidebar icon** are configured under **Admin → Branding** (`site_config`), not in system config texts.

You can add more text keys by saving; the UI shows all keys returned by the API (excluding branding-only keys).

### Colors

CSS color values (e.g. `hsl(142, 76%, 36%)` or `#22c55e`) for theming. Default keys include:

- `primary`, `primaryForeground`
- `background`, `foreground`
- `muted`, `mutedForeground`
- `accent`, `accentForeground`
- `border`, `card`, `cardForeground`
- `destructive`

Values are stored as-is and can be used by the app (e.g. CSS variables or theme providers) when the rest of the system is wired to read from system config.

## Storage

- **Table:** `app_db_main.system_config`
- **Row:** Single row with `id = 1`
- **Columns:**
  - `texts` – JSONB object of key → string
  - `colors` – JSONB object of key → string (CSS color value)
  - `updated_at` – Timestamp of last update

If the table does not exist, the app will create it on first read (see `lib/db-system-config.ts`). You can also run the migration manually:

```bash
psql $DATABASE_URL -f schema/005_system_config.sql
```

## API (admin only)

- **GET** `/api/admin/system-config` – Returns `{ config: { texts, colors, updatedAt } }`
- **PATCH** `/api/admin/system-config` – Body: `{ texts?: Record<string, string>, colors?: Record<string, string> }`. Merges with existing config and returns the updated config.

Both endpoints require an authenticated admin user.

## Scope

Only the **admin side** is changed: the System config tab, the API above, and the `system_config` table. The rest of the app (dashboard, sidebar, etc.) is **not** automatically wired to these values; you can connect them later by reading from the system config API or from `getSystemConfig()` in `lib/db-system-config.ts` where needed.
