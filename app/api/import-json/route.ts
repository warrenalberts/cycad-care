import { NextResponse } from "next/server"
import { readFileSync, existsSync } from "fs"
import { join } from "path"
import { randomUUID } from "crypto"
import { query } from "@/lib/db"
import { normalizeColorScheme } from "@/lib/color-schemes"
import { hashPassword } from "@/lib/password-utils"
import type { PlantRecord } from "@/lib/db-plants"

const DATA_DIR = join(process.cwd(), "data")

function importPlantNotesRecords(p: Record<string, unknown>, datePlantedRaw: string): { id: string; date: string; content: string }[] {
  const raw = p.notesRecords
  const list: { id: string; date: string; content: string }[] = []
  if (Array.isArray(raw)) {
    for (const item of raw) {
      if (
        item != null &&
        typeof item === "object" &&
        typeof (item as { id?: unknown }).id === "string" &&
        typeof (item as { date?: unknown }).date === "string" &&
        typeof (item as { content?: unknown }).content === "string"
      ) {
        list.push({
          id: (item as { id: string }).id,
          date: (item as { date: string }).date,
          content: (item as { content: string }).content,
        })
      }
    }
  }
  const legacy = String(p.notes ?? "").trim()
  if (!legacy) return list
  const d = datePlantedRaw.trim().slice(0, 10)
  const date = /^\d{4}-\d{2}-\d{2}$/.test(d) ? d : new Date().toISOString().slice(0, 10)
  return [{ id: randomUUID(), date, content: legacy }, ...list]
}

/** GET: show a page with a button to run the import. */
export async function GET() {
  const html = `<!DOCTYPE html>
<html><head><meta charset="utf-8"><title>Import JSON data</title></head>
<body style="font-family:system-ui;max-width:32rem;margin:2rem auto;padding:1rem;">
  <h1>Import demo data from JSON files</h1>
  <p>This will clear existing users, gardens, plants, tasks, etc. and load everything from the <code>data/</code> folder.</p>
  <button id="btn" style="padding:0.5rem 1rem;cursor:pointer;">Import all JSON data</button>
  <pre id="out" style="margin-top:1rem;white-space:pre-wrap;"></pre>
  <p><a href="/api/seed">Back to seed page</a></p>
  <script>
    document.getElementById('btn').onclick = async () => {
      const out = document.getElementById('out');
      const btn = document.getElementById('btn');
      btn.disabled = true;
      out.textContent = 'Importing...';
      try {
        const r = await fetch('/api/import-json', { method: 'POST' });
        const d = await r.json();
        out.textContent = JSON.stringify(d, null, 2);
        if (r.ok) out.textContent += '\\n\\nDone. You can now log in (e.g. admin@demo.com / demo).';
      } catch (e) { out.textContent = String(e); }
      btn.disabled = false;
    };
  </script>
</body></html>`
  return new NextResponse(html, {
    headers: { "Content-Type": "text/html; charset=utf-8" },
  })
}

function readJson<T>(file: string): T | null {
  const path = join(DATA_DIR, file)
  if (!existsSync(path)) return null
  try {
    return JSON.parse(readFileSync(path, "utf8")) as T
  } catch {
    return null
  }
}

/** POST: import all data from data/*.json into the database. Clears existing app data first. */
export async function POST() {
  try {
    const usersJson = readJson<{ users: Array<{ id: string; email: string; password: string; name: string; avatar?: string; gardenName?: string; role?: string }> }>("users.json")
    const gardensJson = readJson<{ gardens: Array<{ id: string; userId: string; name: string; width: number; height: number; plantPositions?: Array<{ plantId: string; x: number; y: number; zoneLabel?: string }> }> }>("garden-layout.json")
    const plantsJson = readJson<{ plants: unknown[] }>("plants.json")
    const tasksJson = readJson<{ tasks: Array<{ id: string; userId: string; type: string; gardenId?: string; plantId?: string; title: string; dueDate?: string; recurrence?: string; completed?: boolean; createdAt?: string }> }>("tasks.json")
    const friendsJson = readJson<{ friends: Record<string, string[]> }>("friends.json")
    const profilesJson = readJson<{ profiles: Record<string, { phone?: string; address?: unknown; billing?: unknown }> }>("user-profiles.json")
    const prefsJson = readJson<{ preferences: Record<string, { unit?: string; currency?: string }> }>("user-preferences.json")

    if (!usersJson?.users?.length) {
      return NextResponse.json({ ok: false, message: "data/users.json not found or has no users" }, { status: 400 })
    }

    // Delete in reverse FK order
    await query("DELETE FROM audit")
    await query("DELETE FROM reporting")
    await query("DELETE FROM garden_stats")
    await query("DELETE FROM garden_plant_positions")
    await query("DELETE FROM tasks")
    await query("DELETE FROM plants")
    await query("DELETE FROM friends")
    await query("DELETE FROM user_profiles")
    await query("DELETE FROM user_preferences")
    await query("DELETE FROM gardens")
    await query("DELETE FROM users")

    const defaultAddress = { line1: "", line2: "", city: "", state: "", postalCode: "", country: "" }
    const defaultBilling = { plan: "free", sameAsAddress: true, billingAddress: defaultAddress, cardLast4: "", cardBrand: "", billingEmail: "" }

    for (const u of usersJson.users) {
      const passwordHash = hashPassword(u.password || "demo")
      const gardenName = (u as { gardenName?: string }).gardenName ?? "My Garden"
      const role = (u as { role?: string }).role === "admin" ? "admin" : "user"
      await query(
        `INSERT INTO users (id, email, password_hash, name, avatar, garden_name, role) VALUES ($1, $2, $3, $4, $5, $6, $7)`,
        [u.id, (u.email || "").trim().toLowerCase(), passwordHash, (u.name || "").trim(), u.avatar || "", gardenName.trim(), role]
      )
      const profile = profilesJson?.profiles?.[u.id]
      const address = profile?.address ? JSON.stringify(profile.address) : JSON.stringify(defaultAddress)
      const billing = profile?.billing ? JSON.stringify(profile.billing) : JSON.stringify(defaultBilling)
      await query(
        `INSERT INTO user_profiles (user_id, phone, address, billing) VALUES ($1, $2, $3, $4)`,
        [u.id, profile?.phone ?? "", address, billing]
      )
      const prefs = prefsJson?.preferences?.[u.id] as { unit?: string; currency?: string; colorScheme?: string } | undefined
      await query(
        `INSERT INTO user_preferences (user_id, unit, currency, color_scheme) VALUES ($1, $2, $3, $4)`,
        [
          u.id,
          prefs?.unit ?? "metric",
          prefs?.currency ?? "USD",
          normalizeColorScheme(prefs?.colorScheme),
        ]
      )
    }

    if (friendsJson?.friends) {
      for (const [userId, friendIds] of Object.entries(friendsJson.friends)) {
        if (Array.isArray(friendIds)) {
          for (const friendId of friendIds) {
            if (friendId && friendId !== userId) {
              await query(`INSERT INTO friends (user_id, friend_id) VALUES ($1, $2) ON CONFLICT (user_id, friend_id) DO NOTHING`, [userId, friendId])
            }
          }
        }
      }
    }

    if (gardensJson?.gardens?.length) {
      for (const g of gardensJson.gardens) {
        await query(
          `INSERT INTO gardens (id, user_id, name, width, height) VALUES ($1, $2, $3, $4, $5)`,
          [g.id, g.userId, g.name || "Garden", g.width ?? 1000, g.height ?? 600]
        )
      }
    }
    // Ensure every user has at least one garden (so garden dropdown and views work)
    const { rows: userRowsForGarden } = await query<{ id: string }>("SELECT id FROM users ORDER BY id")
    const { rows: gardenUserIds } = await query<{ user_id: string }>("SELECT DISTINCT user_id FROM gardens")
    const userIdsWithGarden = new Set(gardenUserIds.map((r) => r.user_id))
    for (const u of userRowsForGarden) {
      if (userIdsWithGarden.has(u.id)) continue
      const defaultGardenId = `garden-${u.id}`
      await query(
        `INSERT INTO gardens (id, user_id, name, width, height) VALUES ($1, $2, $3, $4, $5)`,
        [defaultGardenId, u.id, "My Garden", 1000, 600]
      )
    }

    if (plantsJson?.plants?.length) {
      let plantIndex = 0
      for (const p of plantsJson.plants as Array<Record<string, unknown>>) {
        const rawId = p.id != null ? String(p.id) : ""
        const rawUserId = p.userId != null ? String(p.userId) : ""
        if (!rawUserId.trim()) continue
        const datePlantedStr = p.datePlanted != null ? String(p.datePlanted) : ""
        const notesRecords = importPlantNotesRecords(p, datePlantedStr)
        const rec: PlantRecord = {
          id: rawId.trim() || `imported-${plantIndex++}`,
          userId: rawUserId.trim(),
          gardenId: p.gardenId != null ? String(p.gardenId) : undefined,
          name: String(p.name ?? ""),
          species: String(p.species ?? ""),
          images: Array.isArray(p.images) ? (p.images as string[]) : [],
          status: String(p.status ?? ""),
          location: String(p.location ?? ""),
          datePlanted: datePlantedStr,
          lastWatered: p.lastWatered != null ? String(p.lastWatered) : "",
          wateringSchedule: String(p.wateringSchedule ?? ""),
          sunlight: String(p.sunlight ?? ""),
          height: String(p.height ?? ""),
          category: String(p.category ?? ""),
          source: p.source != null ? String(p.source) : undefined,
          purchaseDate: p.purchaseDate != null ? String(p.purchaseDate) : undefined,
          purchasePrice: p.purchasePrice != null ? Number(p.purchasePrice) : undefined,
          marketValue: p.marketValue != null ? Number(p.marketValue) : undefined,
          forSale: Boolean(p.forSale),
          saleVisibility: p.saleVisibility != null ? String(p.saleVisibility) : undefined,
          offspring: Array.isArray(p.offspring) ? p.offspring : [],
          events: Array.isArray(p.events) ? p.events : [],
          documents: Array.isArray(p.documents) ? p.documents : [],
          growthRecords: Array.isArray(p.growthRecords) ? p.growthRecords : [],
          floweringRecords: Array.isArray(p.floweringRecords) ? p.floweringRecords : [],
          leafSproutRecords: Array.isArray(p.leafSproutRecords) ? p.leafSproutRecords : [],
          history: Array.isArray(p.history) ? p.history : [],
          historicPhotos: Array.isArray(p.historicPhotos) ? p.historicPhotos : [],
          notesRecords,
        }
        await query(
          `INSERT INTO plants (
            id, user_id, garden_id, name, species, images, status, location, date_planted, last_watered,
            watering_schedule, sunlight, height, category, source, purchase_date, purchase_price, market_value,
            for_sale, sale_visibility, offspring, events, documents, growth_records, flowering_records, leaf_sprout_records,
            history, historic_photos, notes_records
          ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19, $20, $21, $22, $23, $24, $25, $26, $27, $28, $29)`,
          [
            rec.id,
            rec.userId,
            rec.gardenId ?? null,
            rec.name,
            rec.species,
            JSON.stringify(rec.images),
            rec.status,
            rec.location,
            rec.datePlanted || null,
            rec.lastWatered || null,
            rec.wateringSchedule,
            rec.sunlight,
            rec.height,
            rec.category,
            rec.source ?? null,
            rec.purchaseDate ?? null,
            rec.purchasePrice ?? null,
            rec.marketValue ?? null,
            rec.forSale ?? false,
            rec.saleVisibility ?? null,
            JSON.stringify(rec.offspring ?? []),
            JSON.stringify(rec.events ?? []),
            JSON.stringify(rec.documents ?? []),
            JSON.stringify(rec.growthRecords ?? []),
            JSON.stringify(rec.floweringRecords ?? []),
            JSON.stringify(rec.leafSproutRecords ?? []),
            JSON.stringify(rec.history ?? []),
            JSON.stringify(rec.historicPhotos ?? []),
            JSON.stringify(rec.notesRecords ?? []),
          ]
        )
      }
      // Ensure users "2" and "admin" have at least one plant so they see something
      const { rows: userRows } = await query<{ id: string }>("SELECT id FROM users ORDER BY id")
      const userIdsWithPlants = new Set((plantsJson.plants as Array<Record<string, unknown>>).map((p) => String(p.userId ?? "").trim()))
      for (const u of userRows) {
        if (userIdsWithPlants.has(u.id)) continue
        const sampleId = `sample-${u.id}`
        await query(
          `INSERT INTO plants (
            id, user_id, garden_id, name, species, images, status, location, date_planted, last_watered,
            watering_schedule, sunlight, height, category, source, purchase_date, purchase_price, market_value,
            for_sale, sale_visibility, offspring, events, documents, growth_records, flowering_records, leaf_sprout_records,
            history, historic_photos, notes_records
          ) VALUES ($1, $2, NULL, $3, $4, '[]', 'healthy', '', NULL, NULL, '', 'Full Sun', '', 'Other', NULL, NULL, NULL, NULL, false, NULL, '[]', '[]', '[]', '[]', '[]', '[]', '[]', '[]', '[]'::jsonb)`,
          [sampleId, u.id, "Sample plant", "Demo species"]
        )
      }
    }

    if (gardensJson?.gardens?.length) {
      for (const g of gardensJson.gardens) {
        if (g.plantPositions?.length) {
          for (const pos of g.plantPositions) {
            await query(
              `INSERT INTO garden_plant_positions (garden_id, plant_id, x, y, zone_label) VALUES ($1, $2, $3, $4, $5) ON CONFLICT (garden_id, plant_id) DO NOTHING`,
              [g.id, pos.plantId, pos.x ?? 0, pos.y ?? 0, pos.zoneLabel ?? "1"]
            )
          }
        }
      }
    }

    if (tasksJson?.tasks?.length) {
      for (const t of tasksJson.tasks) {
        const tid = parseInt(String(t.id), 10)
        if (Number.isNaN(tid)) continue
        await query(
          `INSERT INTO tasks (id, user_id, type, garden_id, plant_id, title, due_date, recurrence, completed) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
          [
            tid,
            t.userId,
            t.type || "independent",
            t.gardenId ?? null,
            t.plantId ?? null,
            t.title || "",
            t.dueDate ?? null,
            t.recurrence ?? "none",
            t.completed ?? false,
          ]
        )
      }
      await query(`SELECT setval('app_db_main.tasks_id_seq', (SELECT COALESCE(MAX(id), 1) FROM tasks))`)
    }

    const userCount = usersJson.users.length
    const gardenCount = gardensJson.gardens?.length ?? 0
    const plantCount = plantsJson?.plants?.length ?? 0
    const taskCount = tasksJson?.tasks?.length ?? 0

    return NextResponse.json({
      ok: true,
      message: "Demo data imported from JSON files.",
      counts: { users: userCount, gardens: gardenCount, plants: plantCount, tasks: taskCount },
    })
  } catch (e) {
    console.error("Import failed:", e)
    return NextResponse.json(
      { ok: false, message: e instanceof Error ? e.message : "Import failed" },
      { status: 500 }
    )
  }
}
