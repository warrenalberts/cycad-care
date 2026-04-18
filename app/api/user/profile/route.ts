import { NextResponse } from "next/server"
import { appendAudit } from "@/lib/audit"
import { getUserById, updateUser, emailExists } from "@/lib/db-users"
import { getProfile, updateProfile, type Address, type BillingInfo } from "@/lib/db-profiles"
import { requireSession } from "@/lib/session"
import { profilePatchBodySchema } from "@/lib/validation/profile-patch"
import { logRouteError } from "@/lib/log"

const emptyAddress = (): Address => ({
  line1: "",
  line2: "",
  city: "",
  state: "",
  postalCode: "",
  country: "",
})

const defaultBilling = (): BillingInfo => ({
  plan: "free",
  sameAsAddress: true,
  billingAddress: emptyAddress(),
  cardLast4: "",
  cardBrand: "",
  billingEmail: "",
})

export async function GET(request: Request) {
  const auth = requireSession(request)
  if ("response" in auth) return auth.response
  const userId = auth.session.userId

  try {
    const user = await getUserById(userId)
    if (!user) {
      return NextResponse.json({ error: "User not found" }, { status: 404 })
    }

    const profile = await getProfile(userId)
    const extended = profile ?? {
      phone: "",
      address: emptyAddress(),
      billing: defaultBilling(),
    }

    return NextResponse.json({
      profile: {
        name: user.name,
        email: user.email,
        gardenName: user.garden_name,
        avatar: user.avatar,
        ...extended,
      },
    })
  } catch (e) {
    logRouteError("GET /api/user/profile", e)
    return NextResponse.json({ error: "Failed to load profile" }, { status: 500 })
  }
}

export async function PATCH(request: Request) {
  const auth = requireSession(request)
  if ("response" in auth) return auth.response
  const userId = auth.session.userId

  try {
    let raw: unknown
    try {
      raw = await request.json()
    } catch {
      return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 })
    }
    const parsed = profilePatchBodySchema.safeParse(raw)
    if (!parsed.success) {
      const first = parsed.error.flatten().fieldErrors
      const msg =
        Object.entries(first)
          .map(([k, v]) => (Array.isArray(v) && v[0] ? `${k}: ${v[0]}` : null))
          .filter(Boolean)
          .join("; ") || "Validation failed"
      return NextResponse.json({ error: msg, details: parsed.error.flatten() }, { status: 400 })
    }

    const { email, name, gardenName, avatar, phone, address, billing } = parsed.data

    const user = await getUserById(userId)
    if (!user) {
      return NextResponse.json({ error: "User not found" }, { status: 404 })
    }

    if (email !== undefined && email.toLowerCase() !== user.email) {
      if (await emailExists(email, userId)) {
        return NextResponse.json({ error: "An account with this email already exists." }, { status: 400 })
      }
    }

    if (email !== undefined || name !== undefined || gardenName !== undefined || avatar !== undefined) {
      await updateUser(userId, {
        ...(email !== undefined && { email }),
        ...(name !== undefined && { name }),
        ...(gardenName !== undefined && { garden_name: gardenName }),
        ...(avatar !== undefined && { avatar }),
      })
    }

    if (phone !== undefined || address !== undefined || billing !== undefined) {
      await updateProfile(userId, { phone, address, billing })
    }

    const changedFields = [
      email !== undefined && "email",
      name !== undefined && "name",
      gardenName !== undefined && "gardenName",
      avatar !== undefined && "avatar",
      phone !== undefined && "phone",
      address !== undefined && "address",
      billing !== undefined && "billing",
    ].filter(Boolean) as string[]
    if (changedFields.length) {
      await appendAudit({
        user_id: String(userId),
        entity_type: "user_profile",
        entity_id: userId,
        action: "update",
        details: { fields: changedFields },
      })
    }

    const updatedUser = await getUserById(userId)
    const nextProfile = await getProfile(userId)
    const nextExtended = nextProfile ?? { phone: "", address: emptyAddress(), billing: defaultBilling() }
    if (!updatedUser) {
      return NextResponse.json({ error: "User not found" }, { status: 404 })
    }

    return NextResponse.json({
      profile: {
        name: updatedUser.name,
        email: updatedUser.email,
        gardenName: updatedUser.garden_name,
        avatar: updatedUser.avatar,
        ...nextExtended,
      },
    })
  } catch (e) {
    logRouteError("PATCH /api/user/profile", e)
    return NextResponse.json({ error: "Failed to save profile" }, { status: 500 })
  }
}
