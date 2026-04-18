/**
 * Import all data from data/*.json into the database.
 * Loads DATABASE_URL from .env.local. Run from project root: node scripts/import-json.js
 * Uses schema app_db_main (qualifies all table names).
 */
const path = require("path");
const fs = require("fs");
const crypto = require("crypto");
const { Client } = require("pg");

const SCHEMA = "app_db_main";
const projectRoot = path.resolve(__dirname, "..");
const dataDir = path.join(projectRoot, "data");
const envPath = path.join(projectRoot, ".env.local");

function loadEnv() {
  if (!fs.existsSync(envPath)) return;
  fs.readFileSync(envPath, "utf8").split("\n").forEach((line) => {
    const t = line.trim();
    if (t && !t.startsWith("#")) {
      const i = t.indexOf("=");
      if (i > 0) {
        let v = t.slice(i + 1).trim();
        if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) v = v.slice(1, -1);
        process.env[t.slice(0, i).trim()] = v;
      }
    }
  });
}

function hashPassword(password) {
  const salt = crypto.randomBytes(16);
  const hash = crypto.pbkdf2Sync(password, salt, 100000, 64, "sha256");
  return `pbkdf2$${salt.toString("hex")}$${hash.toString("hex")}`;
}

function readJson(file) {
  const p = path.join(dataDir, file);
  if (!fs.existsSync(p)) return null;
  try {
    return JSON.parse(fs.readFileSync(p, "utf8"));
  } catch {
    return null;
  }
}

async function run() {
  loadEnv();
  const conn = process.env.DATABASE_URL;
  if (!conn) {
    console.error("DATABASE_URL not set. Add it to .env.local");
    process.exit(1);
  }

  const usersJson = readJson("users.json");
  const gardensJson = readJson("garden-layout.json");
  const plantsJson = readJson("plants.json");
  const tasksJson = readJson("tasks.json");
  const friendsJson = readJson("friends.json");
  const profilesJson = readJson("user-profiles.json");
  const prefsJson = readJson("user-preferences.json");

  if (!usersJson?.users?.length) {
    console.error("data/users.json not found or has no users.");
    process.exit(1);
  }

  const client = new Client({ connectionString: conn });
  const q = (text, values) => client.query(text, values);

  try {
    await client.connect();
    await client.query(`SET search_path TO ${SCHEMA}`);

    console.log("Deleting existing data...");
    await q(`DELETE FROM ${SCHEMA}.audit`);
    await q(`DELETE FROM ${SCHEMA}.reporting`);
    await q(`DELETE FROM ${SCHEMA}.garden_stats`);
    await q(`DELETE FROM ${SCHEMA}.garden_plant_positions`);
    await q(`DELETE FROM ${SCHEMA}.tasks`);
    await q(`DELETE FROM ${SCHEMA}.plants`);
    await q(`DELETE FROM ${SCHEMA}.friends`);
    await q(`DELETE FROM ${SCHEMA}.user_profiles`);
    await q(`DELETE FROM ${SCHEMA}.user_preferences`);
    await q(`DELETE FROM ${SCHEMA}.gardens`);
    await q(`DELETE FROM ${SCHEMA}.users`);

    const defaultAddr = JSON.stringify({ line1: "", line2: "", city: "", state: "", postalCode: "", country: "" });
    const defaultBilling = JSON.stringify({
      plan: "free",
      sameAsAddress: true,
      billingAddress: { line1: "", line2: "", city: "", state: "", postalCode: "", country: "" },
      cardLast4: "",
      cardBrand: "",
      billingEmail: "",
    });

    console.log("Inserting users...");
    for (const u of usersJson.users) {
      const hash = hashPassword(u.password || "demo");
      const gardenName = u.gardenName ?? "My Garden";
      const role = u.role === "admin" ? "admin" : "user";
      await q(
        `INSERT INTO ${SCHEMA}.users (id, email, password_hash, name, avatar, garden_name, role) VALUES ($1, $2, $3, $4, $5, $6, $7)`,
        [u.id, (u.email || "").trim().toLowerCase(), hash, (u.name || "").trim(), u.avatar || "", gardenName.trim(), role]
      );
      const profile = profilesJson?.profiles?.[u.id];
      await q(
        `INSERT INTO ${SCHEMA}.user_profiles (user_id, phone, address, billing) VALUES ($1, $2, $3, $4)`,
        [u.id, profile?.phone ?? "", profile?.address ? JSON.stringify(profile.address) : defaultAddr, profile?.billing ? JSON.stringify(profile.billing) : defaultBilling]
      );
      const prefs = prefsJson?.preferences?.[u.id];
      await q(
        `INSERT INTO ${SCHEMA}.user_preferences (user_id, unit, currency) VALUES ($1, $2, $3)`,
        [u.id, prefs?.unit ?? "metric", prefs?.currency ?? "USD"]
      );
    }

    if (friendsJson?.friends) {
      for (const [userId, friendIds] of Object.entries(friendsJson.friends)) {
        if (Array.isArray(friendIds)) {
          for (const fid of friendIds) {
            if (fid && fid !== userId) {
              await q(`INSERT INTO ${SCHEMA}.friends (user_id, friend_id) VALUES ($1, $2) ON CONFLICT (user_id, friend_id) DO NOTHING`, [userId, fid]);
            }
          }
        }
      }
    }

    console.log("Inserting gardens (without positions)...");
    if (gardensJson?.gardens?.length) {
      for (const g of gardensJson.gardens) {
        await q(
          `INSERT INTO ${SCHEMA}.gardens (id, user_id, name, width, height) VALUES ($1, $2, $3, $4, $5)`,
          [g.id, g.userId, g.name || "Garden", g.width ?? 1000, g.height ?? 600]
        );
      }
    }

    const { rows: userRows } = await q(`SELECT id FROM ${SCHEMA}.users ORDER BY id`);
    const { rows: gardenUserRows } = await q(`SELECT DISTINCT user_id FROM ${SCHEMA}.gardens`);
    const hasGarden = new Set(gardenUserRows.map((r) => r.user_id));
    for (const u of userRows) {
      if (hasGarden.has(u.id)) continue;
      await q(
        `INSERT INTO ${SCHEMA}.gardens (id, user_id, name, width, height) VALUES ($1, $2, $3, $4, $5)`,
        [`garden-${u.id}`, u.id, "My Garden", 1000, 600]
      );
    }
    console.log("Gardens:", (await q(`SELECT COUNT(*) AS c FROM ${SCHEMA}.gardens`)).rows[0].c);

    if (plantsJson?.plants?.length) {
      console.log("Inserting plants...");
      let pi = 0;
      for (const p of plantsJson.plants) {
        const uid = p.userId != null ? String(p.userId).trim() : "";
        if (!uid) continue;
        const id = (p.id != null ? String(p.id) : "").trim() || `imported-${pi++}`;
        const datePlanted = p.datePlanted != null && String(p.datePlanted).trim() ? String(p.datePlanted).trim() : null;
        const lastWatered = p.lastWatered != null && String(p.lastWatered).trim() ? String(p.lastWatered).trim() : null;
        const purchaseDate = p.purchaseDate != null && String(p.purchaseDate).trim() ? String(p.purchaseDate).trim() : null;
        await q(
          `INSERT INTO ${SCHEMA}.plants (id, user_id, garden_id, name, species, images, status, location, date_planted, last_watered, watering_schedule, sunlight, notes, height, category, source, purchase_date, purchase_price, market_value, for_sale, sale_visibility, offspring, events, documents, growth_records, flowering_records, leaf_sprout_records, history, historic_photos) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19, $20, $21, $22, $23, $24, $25, $26, $27, $28, $29)`,
          [
            id,
            uid,
            p.gardenId != null ? String(p.gardenId) : null,
            String(p.name ?? ""),
            String(p.species ?? ""),
            JSON.stringify(Array.isArray(p.images) ? p.images : []),
            String(p.status ?? ""),
            String(p.location ?? ""),
            datePlanted,
            lastWatered,
            String(p.wateringSchedule ?? ""),
            String(p.sunlight ?? ""),
            String(p.notes ?? ""),
            String(p.height ?? ""),
            String(p.category ?? ""),
            p.source != null ? String(p.source) : null,
            purchaseDate,
            p.purchasePrice != null ? Number(p.purchasePrice) : null,
            p.marketValue != null ? Number(p.marketValue) : null,
            Boolean(p.forSale),
            p.saleVisibility != null ? String(p.saleVisibility) : null,
            JSON.stringify(Array.isArray(p.offspring) ? p.offspring : []),
            JSON.stringify(Array.isArray(p.events) ? p.events : []),
            JSON.stringify(Array.isArray(p.documents) ? p.documents : []),
            JSON.stringify(Array.isArray(p.growthRecords) ? p.growthRecords : []),
            JSON.stringify(Array.isArray(p.floweringRecords) ? p.floweringRecords : []),
            JSON.stringify(Array.isArray(p.leafSproutRecords) ? p.leafSproutRecords : []),
            JSON.stringify(Array.isArray(p.history) ? p.history : []),
            JSON.stringify(Array.isArray(p.historicPhotos) ? p.historicPhotos : []),
          ]
        );
      }
      const userIdsWithPlants = new Set(plantsJson.plants.map((p) => String(p.userId ?? "").trim()).filter(Boolean));
      for (const u of userRows) {
        if (userIdsWithPlants.has(u.id)) continue;
        await q(
          `INSERT INTO ${SCHEMA}.plants (id, user_id, garden_id, name, species, images, status, location, watering_schedule, sunlight, notes, height, category, offspring, events, documents, growth_records, flowering_records, leaf_sprout_records, history, historic_photos) VALUES ($1, $2, NULL, $3, $4, '[]', 'healthy', '', '', 'Full Sun', '', '', 'Other', '[]', '[]', '[]', '[]', '[]', '[]', '[]', '[]')`,
          [`sample-${u.id}`, u.id, "Sample plant", "Demo species"]
        );
      }
    }

    console.log("Inserting garden plant positions...");
    if (gardensJson?.gardens?.length) {
      for (const g of gardensJson.gardens) {
        if (g.plantPositions?.length) {
          for (const pos of g.plantPositions) {
            await q(
              `INSERT INTO ${SCHEMA}.garden_plant_positions (garden_id, plant_id, x, y, zone_label) VALUES ($1, $2, $3, $4, $5) ON CONFLICT (garden_id, plant_id) DO NOTHING`,
              [g.id, pos.plantId, pos.x ?? 0, pos.y ?? 0, pos.zoneLabel ?? "1"]
            );
          }
        }
      }
    }

    if (tasksJson?.tasks?.length) {
      console.log("Inserting tasks...");
      for (const t of tasksJson.tasks) {
        const tid = parseInt(String(t.id), 10);
        if (Number.isNaN(tid)) continue;
        await q(
          `INSERT INTO ${SCHEMA}.tasks (id, user_id, type, garden_id, plant_id, title, due_date, recurrence, completed) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
          [tid, t.userId, t.type || "independent", t.gardenId ?? null, t.plantId ?? null, t.title || "", t.dueDate ?? null, t.recurrence ?? "none", t.completed ?? false]
        );
      }
      await q(`SELECT setval('${SCHEMA}.tasks_id_seq', (SELECT COALESCE(MAX(id), 1) FROM ${SCHEMA}.tasks))`);
    }

    const gardenCount = (await q(`SELECT COUNT(*) AS c FROM ${SCHEMA}.gardens`)).rows[0].c;
    const userCount = usersJson.users.length;
    const plantCount = plantsJson?.plants?.length ?? 0;
    const taskCount = tasksJson?.tasks?.length ?? 0;
    console.log("Import done. Users:", userCount, "Gardens:", gardenCount, "Plants:", plantCount, "Tasks:", taskCount);
  } catch (err) {
    console.error("Import failed:", err.message);
    process.exit(1);
  } finally {
    await client.end();
  }
}

run();
