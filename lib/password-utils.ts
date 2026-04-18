import crypto from "crypto"

const PBKDF2_PREFIX = "pbkdf2$"
const SALT_LENGTH = 16
const KEY_LENGTH = 64
const ITERATIONS = 100000
const DIGEST = "sha256"

function encode(salt: Buffer, hash: Buffer): string {
  return `${PBKDF2_PREFIX}${salt.toString("hex")}$${hash.toString("hex")}`
}

function decode(stored: string): { salt: Buffer; hash: string } | null {
  if (!stored.startsWith(PBKDF2_PREFIX)) return null
  const rest = stored.slice(PBKDF2_PREFIX.length)
  const [saltHex, hashHex] = rest.split("$")
  if (!saltHex || !hashHex) return null
  return { salt: Buffer.from(saltHex, "hex"), hash: hashHex }
}

/** Hash a password for storage. Returns a string like "pbkdf2$<salt>$<hash>". */
export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(SALT_LENGTH)
  const hash = crypto.pbkdf2Sync(password, salt, ITERATIONS, KEY_LENGTH, DIGEST)
  return encode(salt, hash)
}

/** Verify a password against a stored value (either hashed or legacy plain text). */
export function verifyPassword(password: string, stored: string): boolean {
  const decoded = decode(stored)
  if (decoded) {
    const derived = crypto.pbkdf2Sync(password, decoded.salt, ITERATIONS, KEY_LENGTH, DIGEST)
    return crypto.timingSafeEqual(Buffer.from(decoded.hash, "hex"), derived)
  }
  return password === stored
}

export function isHashed(stored: string): boolean {
  return stored.startsWith(PBKDF2_PREFIX)
}
