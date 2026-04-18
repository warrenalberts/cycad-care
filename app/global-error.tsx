"use client"

/** Inline styles: global error page has no CSS bundle — uses Option 1 palette hex. */
const bone = "#E1DBCB"
const finch = "#5D624C"
const lemonGrass = "#9CA089"
const battleship = "#868B6B"

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  return (
    <html lang="en">
      <body
        style={{
          background: bone,
          color: finch,
          fontFamily: "system-ui, sans-serif",
          padding: "2rem",
          minHeight: "100vh",
        }}
      >
        <div style={{ maxWidth: "600px", margin: "0 auto" }}>
          <h1 style={{ fontSize: "1.25rem", marginBottom: "0.5rem" }}>Something went wrong</h1>
          <p style={{ color: battleship, marginBottom: "1rem" }}>{error.message}</p>
          <button
            onClick={() => reset()}
            style={{
              background: lemonGrass,
              color: finch,
              border: "none",
              padding: "0.5rem 1rem",
              borderRadius: "0.5rem",
              cursor: "pointer",
              fontWeight: 600,
            }}
          >
            Try again
          </button>
        </div>
      </body>
    </html>
  )
}
