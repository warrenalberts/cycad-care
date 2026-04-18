/**
 * Apply the app schema to the database. Loads DATABASE_URL from .env.local.
 * Run from project root: node scripts/run-schema.js
 */
const path = require("path");
const fs = require("fs");
const { Client } = require("pg");

const projectRoot = path.resolve(__dirname, "..");
const envPath = path.join(projectRoot, ".env.local");
const schemaPath = path.join(projectRoot, "schema", "001_initial.sql");

// Load .env.local
if (fs.existsSync(envPath)) {
  const content = fs.readFileSync(envPath, "utf8");
  content.split("\n").forEach((line) => {
    const trimmed = line.trim();
    if (trimmed && !trimmed.startsWith("#")) {
      const idx = trimmed.indexOf("=");
      if (idx > 0) {
        const key = trimmed.slice(0, idx).trim();
        let val = trimmed.slice(idx + 1).trim();
        if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
          val = val.slice(1, -1);
        }
        process.env[key] = val;
      }
    }
  });
}

const connectionString = process.env.DATABASE_URL;
if (!connectionString) {
  console.error("DATABASE_URL is not set. Add it to .env.local (e.g. DATABASE_URL=postgresql://localhost:5432/plant_data_portal)");
  process.exit(1);
}

async function run() {
  const sql = fs.readFileSync(schemaPath, "utf8");
  const client = new Client({ connectionString });
  try {
    await client.connect();
    await client.query(sql);
    console.log("Schema applied successfully. Tables created in app_db_main.");
  } catch (err) {
    console.error("Schema failed:", err.message);
    if (err.code === "ECONNREFUSED") {
      console.error("PostgreSQL is not running or the host/port is wrong. Start it with: brew services start postgresql@16");
    } else if (err.code === "3D000") {
      console.error("Database does not exist. Create it first: createdb plant_data_portal");
    }
    process.exit(1);
  } finally {
    await client.end();
  }
}

run();
