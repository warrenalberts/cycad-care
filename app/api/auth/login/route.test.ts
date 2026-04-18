import { describe, it, expect, vi, beforeEach } from "vitest"
import { hashPassword } from "@/lib/password-utils"
import { POST } from "./route"

vi.mock("@/lib/db-users", () => ({
  getUserByEmail: vi.fn(),
}))
vi.mock("@/lib/db-profiles", () => ({
  getProfile: vi.fn(),
}))
vi.mock("@/lib/audit", () => ({
  appendAudit: vi.fn().mockResolvedValue(undefined),
}))
vi.mock("@/lib/db-site-data", () => ({
  getSiteConfig: vi.fn(),
  getTierFromPlan: vi.fn(),
}))
vi.mock("@/lib/db-user-account-status", () => ({
  accountStatusAllowsLogin: vi.fn().mockResolvedValue(true),
}))

import { getUserByEmail } from "@/lib/db-users"
import { getProfile } from "@/lib/db-profiles"
import { getSiteConfig, getTierFromPlan } from "@/lib/db-site-data"

const mockTiers = [
  { id: "free", name: "Free", maxPlants: 5, maxImagesPerPlant: 1, menuItems: ["dashboard", "garden"] },
  { id: "monthly", name: "Monthly", maxPlants: -1, maxImagesPerPlant: -1, menuItems: ["dashboard", "bulk"] },
] as const

describe("POST /api/auth/login", () => {
  beforeEach(() => {
    vi.mocked(getUserByEmail).mockReset()
    vi.mocked(getProfile).mockReset()
    vi.mocked(getSiteConfig).mockResolvedValue({ tier_limits: [...mockTiers] } as any)
    vi.mocked(getTierFromPlan).mockImplementation((tiers: { id: string; menuItems: string[] }[], planId: string) => {
      const t = tiers.find((x) => x.id === planId)
      return (t ?? tiers[0]!) as any
    })
    vi.mocked(getProfile).mockResolvedValue({
      user_id: "user-1",
      phone: "",
      address: {},
      billing: { plan: "free", sameAsAddress: true, billingAddress: {} as any },
    } as any)
  })

  it("returns 401 when user not found", async () => {
    vi.mocked(getUserByEmail).mockResolvedValue(null)
    const req = new Request("http://localhost/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: "nobody@example.com", password: "any" }),
    })
    const res = await POST(req)
    expect(res.status).toBe(401)
    const data = await res.json()
    expect(data.error).toBe("Invalid credentials")
  })

  it("returns 401 when password is wrong", async () => {
    const validHash = hashPassword("correct")
    vi.mocked(getUserByEmail).mockResolvedValue({
      id: "user-1",
      email: "user@example.com",
      name: "User",
      password_hash: validHash,
      avatar: null,
      garden_name: null,
      role: "user",
    } as any)
    const req = new Request("http://localhost/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: "user@example.com", password: "wrong" }),
    })
    const res = await POST(req)
    expect(res.status).toBe(401)
    const data = await res.json()
    expect(data.error).toBe("Invalid credentials")
  })

  it("returns 200 with user including plan when credentials valid", async () => {
    const validHash = hashPassword("correct")
    vi.mocked(getUserByEmail).mockResolvedValue({
      id: "user-1",
      email: "user@example.com",
      name: "User",
      password_hash: validHash,
      avatar: "/av.png",
      garden_name: "My Garden",
      role: "user",
    } as any)
    vi.mocked(getProfile).mockResolvedValue({
      user_id: "user-1",
      phone: "",
      address: {},
      billing: { plan: "monthly", sameAsAddress: true, billingAddress: {} as any },
    } as any)
    const req = new Request("http://localhost/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: "user@example.com", password: "correct" }),
    })
    const res = await POST(req)
    expect(res.status).toBe(200)
    const data = await res.json()
    expect(data.user).toBeDefined()
    expect(data.user.id).toBe("user-1")
    expect(data.user.email).toBe("user@example.com")
    expect(data.user.plan).toBe("monthly")
  })

  it("returns 200 with plan free when profile has no billing plan", async () => {
    const validHash = hashPassword("correct")
    vi.mocked(getUserByEmail).mockResolvedValue({
      id: "user-1",
      email: "user@example.com",
      name: "User",
      password_hash: validHash,
      avatar: null,
      garden_name: null,
      role: "user",
    } as any)
    vi.mocked(getProfile).mockResolvedValue(null)
    const req = new Request("http://localhost/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: "user@example.com", password: "correct" }),
    })
    const res = await POST(req)
    expect(res.status).toBe(200)
    const data = await res.json()
    expect(data.user.plan).toBe("free")
  })
})
