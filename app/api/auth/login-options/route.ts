import { NextResponse } from "next/server"
import { getAllUsers } from "@/lib/db-users"
import { getSystemConfig } from "@/lib/db-system-config"

/**
 * GET: Return users for the login page (email + display label).
 * Used to show "Use" buttons for existing accounts. No passwords or sensitive data.
 * Also returns defaultCurrency for the registration form (from system_config.user_settings).
 */
export async function GET() {
  try {
    const [users, config] = await Promise.all([getAllUsers(), getSystemConfig()])
    const options = users.map((u) => ({
      email: u.email,
      name: u.name || u.email,
      role: u.role,
    }))
    return NextResponse.json({
      users: options,
      defaultCurrency: config.userSettings.defaultCurrency,
      availableCurrencies: config.userSettings.availableCurrencies,
    })
  } catch (e) {
    console.error("Login options:", e)
    return NextResponse.json({
      users: [],
      defaultCurrency: "USD",
      availableCurrencies: ["USD", "EUR", "GBP"],
    })
  }
}
