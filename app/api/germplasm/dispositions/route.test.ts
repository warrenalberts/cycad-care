import { describe, it, expect, vi, beforeEach } from "vitest"
import { NextResponse } from "next/server"
import { GET, POST } from "./route"

vi.mock("@/lib/session", () => ({
  requireSession: vi.fn(),
}))
vi.mock("@/lib/db-dispositions", () => ({
  listDispositionsForItem: vi.fn(),
  createGermplasmDisposition: vi.fn(),
}))
vi.mock("@/lib/audit", () => ({
  appendAudit: vi.fn().mockResolvedValue(undefined),
}))

import { requireSession } from "@/lib/session"
import { listDispositionsForItem, createGermplasmDisposition } from "@/lib/db-dispositions"
import { appendAudit } from "@/lib/audit"

const validSession = { session: { userId: "user-1", email: "u@u.com", exp: 9999999999 } } as any

const sampleDisposition = {
  id: "disp-1",
  userId: "user-1",
  itemType: "plant" as const,
  itemId: "plant-1",
  disposition: "sold",
  occurredAt: "2025-01-15",
  counterparty: "Buyer",
  snapshot: { plantId: "plant-1" },
  createdAt: "2025-01-15T12:00:00Z",
}

describe("/api/germplasm/dispositions", () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.mocked(requireSession).mockReturnValue(validSession)
  })

  describe("GET", () => {
    it("returns 401 without session", async () => {
      vi.mocked(requireSession).mockReturnValue({
        response: NextResponse.json({ error: "Unauthorized" }, { status: 401 }),
      })
      const res = await GET(
        new Request("http://localhost/api/germplasm/dispositions?itemType=plant&itemId=p1")
      )
      expect(res.status).toBe(401)
    })

    it("returns 400 when itemType missing", async () => {
      const res = await GET(new Request("http://localhost/api/germplasm/dispositions?itemId=p1"))
      expect(res.status).toBe(400)
    })

    it("returns 400 when itemType invalid", async () => {
      const res = await GET(
        new Request("http://localhost/api/germplasm/dispositions?itemType=invalid&itemId=p1")
      )
      expect(res.status).toBe(400)
    })

    it("returns dispositions for plant", async () => {
      vi.mocked(listDispositionsForItem).mockResolvedValue([sampleDisposition])
      const res = await GET(
        new Request("http://localhost/api/germplasm/dispositions?itemType=plant&itemId=plant-1")
      )
      expect(res.status).toBe(200)
      const data = await res.json()
      expect(data.dispositions).toHaveLength(1)
      expect(data.dispositions[0].disposition).toBe("sold")
    })
  })

  describe("POST", () => {
    it("returns 401 without session", async () => {
      vi.mocked(requireSession).mockReturnValue({
        response: NextResponse.json({ error: "Unauthorized" }, { status: 401 }),
      })
      const req = new Request("http://localhost/api/germplasm/dispositions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          itemType: "plant",
          itemId: "p1",
          disposition: "sold",
        }),
      })
      const res = await POST(req)
      expect(res.status).toBe(401)
    })

    it("returns 400 for invalid itemType", async () => {
      const req = new Request("http://localhost/api/germplasm/dispositions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          itemType: "not_a_type",
          itemId: "p1",
          disposition: "sold",
        }),
      })
      const res = await POST(req)
      expect(res.status).toBe(400)
      const data = await res.json()
      expect(data.error).toBe("Invalid itemType")
    })

    it("returns 400 when itemId or disposition missing", async () => {
      const req = new Request("http://localhost/api/germplasm/dispositions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ itemType: "plant", disposition: "sold" }),
      })
      const res = await POST(req)
      expect(res.status).toBe(400)
    })

    it("returns 200 and records disposition", async () => {
      vi.mocked(createGermplasmDisposition).mockResolvedValue({
        ...sampleDisposition,
        itemType: "seed_bank_entry",
        itemId: "seed-99",
        disposition: "traded",
      })
      const req = new Request("http://localhost/api/germplasm/dispositions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          itemType: "seed_bank_entry",
          itemId: "seed-99",
          disposition: "traded",
          counterparty: "Club",
          snapshot: { note: "x" },
        }),
      })
      const res = await POST(req)
      expect(res.status).toBe(200)
      const data = await res.json()
      expect(data.disposition.itemType).toBe("seed_bank_entry")
      expect(data.disposition.itemId).toBe("seed-99")
      expect(createGermplasmDisposition).toHaveBeenCalledWith(
        expect.objectContaining({
          userId: "user-1",
          itemType: "seed_bank_entry",
          itemId: "seed-99",
          disposition: "traded",
        })
      )
      expect(appendAudit).toHaveBeenCalledWith(
        expect.objectContaining({
          entity_type: "germplasm_disposition",
          action: "create",
        })
      )
    })
  })
})
