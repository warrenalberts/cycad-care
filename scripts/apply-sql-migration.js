/**
 * Apply a single SQL file to the database. Loads DATABASE_URL from .env.local.
 * Usage: node scripts/apply-sql-migration.js [path/to/file.sql]
 * Default file: schema/022_plant_notes_dated_only.sql
 */
const path = require("path")
const fs = require("fs")
const { Client } = require("pg")

const projectRoot = path.resolve(__dirname, "..")
const envPath = path.join(projectRoot, ".env.local")
const defaultSql = path.join(projectRoot, "schema", "022_plant_notes_dated_only.sql")
const sqlPath = path.resolve(projectRoot, process.argv[2] || defaultSql)

if (fs.existsSync(envPath)) {
  const content = fs.readFileSync(envPath, "utf8")
  content.split("\n").forEach((line) => {
    const trimmed = line.trim()
    if (trimmed && !trimmed.startsWith("#")) {
      const idx = trimmed.indexOf("=")
      if (idx > 0) {
        const key = trimmed.slice(0, idx).trim()
        let val = trimmed.slice(idx + 1).trim()
        if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
          val = val.slice(1, -1)
        }
        process.env[key] = val
      }
    }
  })
}

const connectionString = process.env.DATABASE_URL
if (!connectionString) {
  console.error("DATABASE_URL is not set. Add it to .env.local")
  process.exit(1)
}

if (!fs.existsSync(sqlPath)) {
  console.error("SQL file not found:", sqlPath)
  process.exit(1)
}

async function run() {
  const sql = fs.readFileSync(sqlPath, "utf8")
  const client = new Client({ connectionString })
  try {
    await client.connect()
    await client.query(sql)
    console.log("Migration applied:", path.relative(projectRoot, sqlPath))
  } catch (err) {
    console.error("Migration failed:", err.message)
    process.exit(1)
  } finally {
    await client.end()
  }
}

run()
