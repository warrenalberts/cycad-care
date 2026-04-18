import { z } from "zod"

const addressPartial = z
  .object({
    line1: z.string().max(500).optional(),
    line2: z.string().max(500).optional(),
    city: z.string().max(200).optional(),
    state: z.string().max(200).optional(),
    postalCode: z.string().max(40).optional(),
    country: z.string().max(200).optional(),
  })
  .optional()

const billingPartial = z
  .object({
    plan: z.string().max(64).optional(),
    sameAsAddress: z.boolean().optional(),
    billingAddress: addressPartial,
    cardLast4: z.string().max(8).optional(),
    cardBrand: z.string().max(64).optional(),
    billingEmail: z.union([z.string().email().max(320), z.literal("")]).optional(),
  })
  .passthrough()
  .optional()

/** Avatar: empty string clears; allow data URLs / paths with sane max length */
const avatarSchema = z
  .string()
  .max(6_000_000, "Avatar payload too large")
  .optional()

export const profilePatchBodySchema = z.object({
  email: z.string().trim().email().max(320).optional(),
  name: z.string().trim().min(1).max(200).optional(),
  gardenName: z.string().trim().max(200).optional(),
  avatar: avatarSchema,
  phone: z.string().trim().max(50).optional(),
  address: addressPartial,
  billing: billingPartial,
})

export type ProfilePatchParsed = z.infer<typeof profilePatchBodySchema>
