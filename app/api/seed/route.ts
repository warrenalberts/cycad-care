import { NextResponse } from "next/server"
import { queryOne } from "@/lib/db"
import { createUser } from "@/lib/db-users"
import { hashPassword } from "@/lib/password-utils"

const DEMO_PASSWORD = "demo"

/** GET: show a simple page with current user count and a button to run the seed. */
export async function GET() {
  let status = "Could not check database."
  try {
    const row = await queryOne<{ count: string }>("SELECT COUNT(*) AS count FROM users")
    const count = row ? parseInt(row.count, 10) : 0
    status =
      count === 0
        ? "You have 0 users. Click the button below to create demo users so you can log in."
        : `You have ${count} user(s). Log in with admin@demo.com, metric@demo.com, or imperial@demo.com (password: demo).`
  } catch (e) {
    status = `Database error: ${e instanceof Error ? e.message : String(e)}. Make sure PostgreSQL is running and the schema has been applied (see schema/README.md).`
  }
  const escape = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
  const html = `<!DOCTYPE html>
<html><head><meta charset="utf-8"><title>Seed demo users</title></head>
<body style="font-family:system-ui;max-width:32rem;margin:2rem auto;padding:1rem;">
  <h1>Seed demo users</h1>
  <p><strong>${escape(status)}</strong></p>
  <button id="btn" style="padding:0.5rem 1rem;cursor:pointer;">Create demo users</button>
  <p style="margin-top:1rem;"><a href="/api/import-json">Import full demo data from JSON files</a> (users, gardens, plants, tasks)</p>
  <pre id="out" style="margin-top:1rem;white-space:pre-wrap;"></pre>
  <script>
    document.getElementById('btn').onclick = async () => {
      const out = document.getElementById('out');
      const btn = document.getElementById('btn');
      btn.disabled = true;
      try {
        const r = await fetch('/api/seed', { method: 'POST' });
        const d = await r.json();
        out.textContent = JSON.stringify(d, null, 2);
        if (r.ok) out.textContent += '\\n\\nYou can now go to the login page and sign in.';
      } catch (e) { out.textContent = String(e); }
      btn.disabled = false;
    };
  </script>
</body></html>`
  return new NextResponse(html, {
    headers: { "Content-Type": "text/html; charset=utf-8" },
  })
}

/** One-time seed: creates demo users only if the database has no users. */
export async function POST() {
  try {
    const row = await queryOne<{ count: string }>("SELECT COUNT(*) AS count FROM users")
    const count = row ? parseInt(row.count, 10) : 0
    if (count > 0) {
      return NextResponse.json(
        { ok: false, message: "Users already exist. Seed only runs when there are no users." },
        { status: 400 }
      )
    }

    const hashed = hashPassword(DEMO_PASSWORD)

    await createUser({
      id: "1",
      email: "metric@demo.com",
      password_hash: hashed,
      name: "Metric Demo",
      avatar: "",
      garden_name: "My Garden",
      role: "user",
    })
    await createUser({
      id: "2",
      email: "imperial@demo.com",
      password_hash: hashed,
      name: "Imperial Demo",
      avatar: "",
      garden_name: "My Garden",
      role: "user",
    })
    await createUser({
      id: "3",
      email: "admin@demo.com",
      password_hash: hashed,
      name: "Admin Demo",
      avatar: "",
      garden_name: "Admin Garden",
      role: "admin",
    })

    return NextResponse.json({
      ok: true,
      message: "Demo users created. You can log in with metric@demo.com, imperial@demo.com, or admin@demo.com (password: demo).",
    })
  } catch (e) {
    console.error("Seed failed:", e)
    return NextResponse.json(
      { ok: false, message: e instanceof Error ? e.message : "Seed failed" },
      { status: 500 }
    )
  }
}
