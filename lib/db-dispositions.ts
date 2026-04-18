import { query, queryOne } from "@/lib/db"

export type GermplasmItemType = "plant" | "seed_bank_entry" | "pollen_bank_entry"

export interface GermplasmDisposition {
  id: string
  userId: string
  itemType: GermplasmItemType
  itemId: string
  disposition: string
  occurredAt: string | null
  counterparty: string
  snapshot: Record<string, unknown>
  createdAt: string
}

interface DispositionRow {
  id: string
  user_id: string
  item_type: string
  item_id: string
  disposition: string
  occurred_at: string | null
  counterparty: string
  snapshot: unknown
  created_at: string
}

let tableEnsured: Promise<void> | null = null

export async function ensureGermplasmDispositionsTable(): Promise<void> {
  if (!tableEnsured) {
    tableEnsured = query(
      `CREATE TABLE IF NOT EXISTS germplasm_dispositions (
        id TEXT NOT NULL PRIMARY KEY,
        user_id TEXT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
        item_type TEXT NOT NULL,
        item_id TEXT NOT NULL,
        disposition TEXT NOT NULL,
        occurred_at DATE,
        counterparty TEXT NOT NULL DEFAULT '',
        snapshot JSONB NOT NULL DEFAULT '{}',
        created_at TIMESTAMPTZ NOT NULL DEFAULT now()
      )`
    ).then(() =>
      query(
        "CREATE INDEX IF NOT EXISTS idx_germplasm_disp_user_item ON germplasm_dispositions (user_id, item_type, item_id)"
      ).then(() => {})
    )
  }
  await tableEnsured
}

function rowToDisposition(r: DispositionRow): GermplasmDisposition {
  const snap = r.snapshot && typeof r.snapshot === "object" && !Array.isArray(r.snapshot) ? r.snapshot as Record<string, unknown> : {}
  return {
    id: r.id,
    userId: r.user_id,
    itemType: r.item_type as GermplasmItemType,
    itemId: r.item_id,
    disposition: r.disposition,
    occurredAt: r.occurred_at ? String(r.occurred_at).slice(0, 10) : null,
    counterparty: r.counterparty ?? "",
    snapshot: snap,
    createdAt: r.created_at,
  }
}

function nextId(): string {
  return `disp_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`
}

export async function listDispositionsForItem(
  userId: string,
  itemType: GermplasmItemType,
  itemId: string
): Promise<GermplasmDisposition[]> {
  await ensureGermplasmDispositionsTable()
  const { rows } = await query<DispositionRow>(
    `SELECT id, user_id, item_type, item_id, disposition, occurred_at, counterparty, snapshot, created_at
     FROM germplasm_dispositions
     WHERE user_id = $1 AND item_type = $2 AND item_id = $3
     ORDER BY COALESCE(occurred_at, created_at::date) DESC, created_at DESC`,
    [userId, itemType, itemId]
  )
  return rows.map(rowToDisposition)
}

export async function createGermplasmDisposition(params: {
  userId: string
  itemType: GermplasmItemType
  itemId: string
  disposition: string
  occurredAt?: string | null
  counterparty?: string
  snapshot?: Record<string, unknown>
}): Promise<GermplasmDisposition> {
  await ensureGermplasmDispositionsTable()
  const id = nextId()
  const occurredAt =
    params.occurredAt?.trim() && /^\d{4}-\d{2}-\d{2}$/.test(params.occurredAt.trim())
      ? params.occurredAt.trim()
      : null
  const snapshot = params.snapshot && typeof params.snapshot === "object" ? params.snapshot : {}
  await query(
    `INSERT INTO germplasm_dispositions (
      id, user_id, item_type, item_id, disposition, occurred_at, counterparty, snapshot
    ) VALUES ($1, $2, $3, $4, $5, $6::date, $7, $8::jsonb)`,
    [
      id,
      params.userId,
      params.itemType,
      params.itemId.trim(),
      params.disposition.trim(),
      occurredAt,
      (params.counterparty ?? "").trim(),
      JSON.stringify(snapshot),
    ]
  )
  const row = await queryOne<DispositionRow>(
    `SELECT id, user_id, item_type, item_id, disposition, occurred_at, counterparty, snapshot, created_at
     FROM germplasm_dispositions WHERE id = $1 AND user_id = $2`,
    [id, params.userId]
  )
  if (!row) throw new Error("Failed to read disposition")
  return rowToDisposition(row)
}
