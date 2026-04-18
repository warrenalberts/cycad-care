import { Pool } from "pg"

/** PostgreSQL schema that holds all app tables (users, gardens, plants, etc.). */
export const APP_SCHEMA = "app_db_main"

const rawConnectionString = process.env.DATABASE_URL
if (!rawConnectionString) {
  console.warn("DATABASE_URL is not set; database features will not work.")
}

/** Connection string with search_path set to app_db_main so unqualified table names resolve to that schema. */
function getConnectionString(): string {
  if (!rawConnectionString) throw new Error("DATABASE_URL is required")
  const searchPathOpt = `options=-c%20search_path%3D${encodeURIComponent(APP_SCHEMA)}`
  const sep = rawConnectionString.includes("?") ? "&" : "?"
  return `${rawConnectionString}${sep}${searchPathOpt}`
}

declare global {
  // eslint-disable-next-line no-var
  var __dbPool: Pool | undefined
}

function createPool(): Pool {
  if (!rawConnectionString) {
    throw new Error("DATABASE_URL is required")
  }
  return new Pool({
    connectionString: getConnectionString(),
    max: 10,
    idleTimeoutMillis: 30000,
    connectionTimeoutMillis: 10000,
  })
}

/**
 * Get the shared PostgreSQL pool. In development we attach to global to avoid creating a new pool on every hot reload.
 */
export function getPool(): Pool {
  if (!rawConnectionString) {
    throw new Error("DATABASE_URL is required")
  }
  if (process.env.NODE_ENV === "development") {
    if (!global.__dbPool) {
      global.__dbPool = createPool()
    }
    return global.__dbPool
  }
  if (!global.__dbPool) {
    global.__dbPool = createPool()
  }
  return global.__dbPool
}

/**
 * Run a query. Use for SELECT and parameterized statements.
 * Ensures search_path is set on the same connection so schema-qualified tables are found.
 */
export async function query<T = unknown>(
  text: string,
  values?: unknown[]
): Promise<{ rows: T[]; rowCount: number }> {
  const pool = getPool()
  const client = await pool.connect()
  try {
    const result =
      values != null && values.length > 0
        ? await client.query(text, values)
        : await client.query(text)
    return { rows: (result.rows as T[]) ?? [], rowCount: result.rowCount ?? 0 }
  } finally {
    client.release()
  }
}

function quoteIdentifier(name: string): string {
  return `"${name.replace(/"/g, '""')}"`
}

/**
 * Run a query and return the first row or null.
 */
export async function queryOne<T = unknown>(
  text: string,
  values?: unknown[]
): Promise<T | null> {
  const { rows } = await query<T>(text, values)
  return rows[0] ?? null
}

export type { Pool }
