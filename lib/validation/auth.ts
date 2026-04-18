import { z } from "zod"

const emailSchema = z.string().trim().toLowerCase().email("Invalid email").max(320)
const passwordSchema = z.string().max(4096, "Password too long")

export const loginBodySchema = z.object({
  email: emailSchema,
  password: passwordSchema,
})

const addressSchema = z.object({
  line1: z.string().trim().min(1, "Street address is required").max(500),
  line2: z.string().trim().max(500).optional(),
  city: z.string().trim().min(1, "City is required").max(200),
  state: z.string().trim().max(200).optional(),
  postalCode: z.string().trim().max(40).optional(),
  country: z.string().trim().min(1, "Country is required").max(200),
})

export const registerBodySchema = z.object({
  email: emailSchema,
  password: passwordSchema.min(4, "Password must be at least 4 characters"),
  name: z.string().trim().min(1, "Name is required").max(200),
  gardenName: z.string().trim().max(200).optional(),
  phone: z.string().trim().max(50).optional(),
  address: addressSchema,
  unit: z.enum(["metric", "imperial"]).optional(),
  currency: z
    .string()
    .trim()
    .length(3, "Currency must be a 3-letter ISO code")
    .regex(/^[A-Za-z]{3}$/, "Currency must be A–Z letters only")
    .transform((s) => s.toUpperCase())
    .optional(),
})

export type RegisterBodyParsed = z.infer<typeof registerBodySchema>
