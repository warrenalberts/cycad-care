import { describe, it, expect, vi, beforeEach } from "vitest"
import { NextResponse } from "next/server"
import { GET } from "./route"

vi.mock("@/lib/session", () => ({
  requireSession: vi.fn(),
}))
vi.mock("@/lib/db-users", () => ({
  getUserById: vi.fn(),
}))
vi.mock("@/lib/db-profiles", () => ({
  getProfile: vi.fn(),
}))
vi.mock("@/lib/db-site-data", () => ({
  getSiteConfig: vi.fn(),
  getTierFromPlan: vi.fn(),
}))
vi.mock("@/lib/db-user-account-status", () => ({
  accountStatusAllowsLogin: vi.fn().mockResolvedValue(true),
}))

import { requireSession } from "@/lib/session"
import { getUserById } from "@/lib/db-users"
import { getProfile } from "@/lib/db-profiles"
import { getSiteConfig, getTierFromPlan } from "@/lib/db-site-data"

const mockTiers = [
  { id: "free", name: "Free", maxPlants: 5, maxImagesPerPlant: 1, menuItems: ["dashboard", "garden"] },
  { id: "yearly", name: "Yearly", maxPlants: -1, maxImagesPerPlant: -1, menuItems: ["dashboard", "garden", "bulk"] },
] as const

describe("GET /api/auth/session", () => {
  beforeEach(() => {
    vi.mocked(requireSession).mockReset()
    vi.mocked(getUserById).mockReset()
    vi.mocked(getProfile).mockReset()
    vi.mocked(getSiteConfig).mockResolvedValue({ tier_limits: [...mockTiers] } as any)
    vi.mocked(getTierFromPlan).mockImplementation((tiers: { id: string; menuItems: string[] }[], planId: string) => {
      const t = tiers.find((x) => x.id === planId)
      return (t ?? tiers[0]!) as any
    })
  })

  it("returns 401 when no valid session", async () => {
    vi.mocked(requireSession).mockReturnValue({
      response: NextResponse.json({ error: "Unauthorized", message: "Session required" }, { status: 401 }),
    })
    const req = new Request("http://localhost/api/auth/session")
    const res = await GET(req)
    expect(res.status).toBe(401)
    expect(getUserById).not.toHaveBeenCalled()
  })

  it("returns 200 with user and plan when session valid", async () => {
    vi.mocked(requireSession).mockReturnValue({
      session: { userId: "user-1", email: "user@example.com", exp: 9999999999 },
    } as any)
    vi.mocked(getUserById).mockResolvedValue({
      id: "user-1",
      email: "user@example.com",
      name: "User",
      password_hash: "hash",
      avatar: "/av.png",
      garden_name: "My Garden",
      role: "user",
    } as any)
    vi.mocked(getProfile).mockResolvedValue({
      user_id: "user-1",
      phone: "",
      address: {},
      billing: { plan: "yearly", sameAsAddress: true, billingAddress: {} as any },
    } as any)
    const req = new Request("http://localhost/api/auth/session")
    const res = await GET(req)
    expect(res.status).toBe(200)
    const data = await res.json()
    expect(data.user).toBeDefined()
    expect(data.user.id).toBe("user-1")
    expect(data.user.plan).toBe("yearly")
  })

  it("returns 401 when user not found for session userId", async () => {
    vi.mocked(requireSession).mockReturnValue({
      session: { userId: "missing-user", email: "x@x.com", exp: 9999999999 },
    } as any)
    vi.mocked(getUserById).mockResolvedValue(null)
    const req = new Request("http://localhost/api/auth/session")
    const res = await GET(req)
    expect(res.status).toBe(401)
    const data = await res.json()
    expect(data.error).toBe("User not found")
  })
})
