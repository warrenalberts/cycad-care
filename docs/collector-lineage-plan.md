---
name: Collector lineage model
overview: "Introduce structured germplasm and lineage (plants, offsets, seed/pollen banks, crosses, transfers) with per-plant accessions and QR deep links—designed for Internet deployment with explicit hardening (authz, IDOR prevention, validation, rate limits, no secret leakage, enumeration-safe responses). Audited mutations; Admin-tunable settings with validation and audit. Unify pedigree without JSON `offspring` as source of truth."
todos:
  - id: schema-accession
    content: Per-user unique accession on every plant row (parent + each offset/pup/sucker as its own plant); optional seed/pollen; auto-generate on create + manual override
    status: pending
  - id: ui-plant-qr
    content: Plant detail (and add-plant success): generate QR (PNG/SVG) encoding deep link to /plant/[id]; print-friendly; respect NEXT_PUBLIC base URL
    status: pending
  - id: schema-cross-provenance
    content: Add breeding_crosses + seed_bank provenance FKs + plant.germinated_from_seed_id
    status: pending
  - id: schema-vegetative-lineage
    content: Add vegetative propagation links on plants (parent_plant_id, offshoot_type) or propagation_events table; align with plant_offshoot_types
    status: pending
  - id: schema-disposition
    content: Add germplasm_dispositions with optional lineage snapshot JSON
    status: pending
  - id: api-cross-seed-plant
    content: "APIs: create cross + seed lot; germinate plant from lot; validate plant ownership"
    status: pending
  - id: api-vegetative
    content: "APIs: register offset as new plant from parent (pup/sucker/offset) with type + date; optional link from parent UI"
    status: pending
  - id: ui-seed-bank-enhance
    content: "Enhance app/(authenticated)/seed-bank/page.tsx: accession, origin filter, cross/parent columns, lineage drill-down, germinate-to-plant, disposition"
    status: pending
  - id: ui-pollen-bank-enhance
    content: "Enhance app/(authenticated)/pollen-bank/page.tsx: accession, use-on-mother flow, link to resulting cross/seed lot, source plant lineage snippet, disposition"
    status: pending
  - id: ui-lineage-trade
    content: "Plant history UI: separate tabs/sections for (1) custody/ownership timeline (2) biological provenance; seed/pollen detail history; related accession numbering; + trade actions"
    status: pending
  - id: ui-offspring-migration
    content: Migrate or sync existing JSON offspring entries into structured lineage where possible; keep JSON read-only or deprecate
    status: pending
  - id: cross-user-identity
    content: "Optional phase: global germplasm UUID, in-app transfer + single-use handoff code (OTP-style) for recipient claim, expiry + anti-replay; export (QR/JSON) for external parties"
    status: pending
  - id: audit-germplasm
    content: "appendAudit on all lineage/germplasm mutations; standard entity_type/action names; details JSON without secrets (no raw OTP)"
    status: pending
  - id: admin-germplasm-config
    content: "Admin UI (same Admin tabs pattern): Germplasm/lineage settings in system_config or dedicated keys; validation + audit on save"
    status: pending
  - id: security-hardening
    content: "Apply Internet-facing checklist: session authz, IDOR checks, input validation, rate limits on claim/login-adjacent, timing-safe compare, generic 404, admin role server-side, headers/deps review"
    status: pending
saved_to_repo: true
note: "Repository copy of the collector lineage plan. Cursor may also keep a copy under .cursor/plans/; edit this file or sync as your source of truth for git."
---

# Collector inventory, crosses, vegetative propagation, and traceable lineage

## Current state (relevant)

- **[lib/db-plants.ts](lib/db-plants.ts)** – `PlantRecord` has `id`, `source`, commerce fields (`for_sale`, etc.), and `**offspring` as JSON** used in UI for **vegetative** offshoots ([add-plant-dialog.tsx](components/add-plant-dialog.tsx)), not genetic mother/father from crosses. That JSON is **not** a reliable lineage graph (no stable parent plant FKs, hard to query or trace after trade).
- **[lib/db-seed-bank.ts](lib/db-seed-bank.ts)** – Seed lots have no link to plants, crosses, or provenance type.
- **[lib/db-pollen-bank.ts](lib/db-pollen-bank.ts)** – Optional `source_plant_id` only; no use-on-mother workflow or resulting seed.
- **Existing pages** – [app/(authenticated)/seed-bank/page.tsx](app/(authenticated)/seed-bank/page.tsx) and [app/(authenticated)/pollen-bank/page.tsx](app/(authenticated)/pollen-bank/page.tsx) are Supplies-style CRUD lists today; they **must be upgraded** in the same initiative so collectors manage inventory **and** pedigree from those screens, not only from plant detail.
- **Offshoot vocabulary** – Admin-managed `**plant_offshoot_types`** ([lib/db-site-data.ts](lib/db-site-data.ts)) already supports labels like pup / sucker / offset for UI dropdowns; structured lineage should **reuse or reference** these IDs where possible.

## Design principle: two propagation paths, one lineage story


| Path           | Meaning               | Parent(s)                                          | Typical next step                           |
| -------------- | --------------------- | -------------------------------------------------- | ------------------------------------------- |
| **Sexual**     | Seed from pollination | Mother plant + pollen (plant or pollen-bank entry) | `seed_bank_entry` → germinate → new `plant` |
| **Vegetative** | Clone / offset        | **One** parent plant (same genotype)               | New `plant` detached from parent            |


Both paths should appear in a **single “Lineage” or “Provenance” view** on each plant, and both should feed **disposition snapshots** when you sell/trade.

### Recursive lifecycle: every plant can spawn the next generation

There are **no terminal nodes** in the collector’s workflow:

- A plant created from a **seed** (germination) is still a normal `plant` row: it can later be the **mother** in a cross, the **father** (pollen donor), the **source** of pollen-bank entries, and the **parent** of new pups/suckers/offsets—each of those actions creates **new** lots or **new** plant rows that repeat the same pattern.
- A plant created from an **offshoot** (vegetative child) is the same: it has its own accession and can produce **further** offsets **and** participate in **new** crosses producing **new** seed lots.

So the data model should treat **`plants` as peers**: provenance fields (`germinated_from_seed…`, `vegetative_parent_plant_id`) explain **how this individual entered the collection**, not **what it is allowed to do next**. APIs and UI must allow selecting **any** of the user’s plants as cross parent, pollen source, or vegetative parent (subject to ownership), including plants that themselves came from seed or from an offset.

**Lineage UI** should support **walking up** (ancestors: seed cross chain + clonal chain) and **walking down** (descendants: clonal children + seed lots / child plants derived from this plant as mother or father), recursively within sensible depth limits for performance.

```mermaid
flowchart TB
  subgraph sexual [Sexual]
    M[mother_plant]
    P[pollen_or_father_plant]
    X[breeding_cross]
    S[seed_bank_entry]
    C1[child_plant_from_seed]
    M --> X
    P --> X
    X --> S
    S --> C1
  end
  subgraph veg [Vegetative]
    Par[parent_plant]
    C2[child_plant_from_offset]
    Par -->|"pup_sucker_offset"| C2
  end
```

*(Same roles as `M` / `Par` can be played later by `C1` or `C2` in new crosses or as parents of new offsets—the graph repeats.)*



## Recommended approach

### 1) Stable **unique numbers** (accession) for every plant **and** every offset

- Keep internal PKs (`plants.id`, etc.) for joins and for URLs.
- **Requirement:** Each **individual** the collector tracks as a living unit gets its **own** unique number—not only “mother” plants. In the data model, a **pup / sucker / offset** registered as its own inventory item is a **`plants` row** (with `vegetative_parent_plant_id`), so it receives its **own** `accession` / stock number just like a seed-grown plant.
- **User-scoped uniqueness:** `accession` (or `stock_number`) **unique per `user_id`** (enforce with DB unique index on `(user_id, accession)`).
- **Human-readable relationship in the number (configurable):** Admin-configurable **pattern** so offsets are obviously tied to the parent without opening the app—e.g. **suffix scheme** `GT-0042-O1`, `GT-0042-O2` (offset sequence per parent) or `GT-0042-P1` (pup). Implementation: on “register offset from parent,” default accession = `f(parent.accession, nextChildIndex)`; user may override. Store **`vegetative_parent_plant_id`** as canonical FK regardless of display string. **Flat** unrelated numbers remain allowed if the collector prefers (toggle in germplasm admin settings).
- **Clone lineage root (optional column):** For clonal chains, store **`clonal_lineage_root_plant_id`** or **`clonal_root_accession`** (denormalized) so labels can print “clone line of GT-0042” even when the number is flat.
- **Auto-generation:** on create (add plant, germinate from seed, register offset), assign per rules above with optional **manual override** for collectors who already label pots. Germination from seed might use seed-lot accession as prefix hint (e.g. `SLOT-12-P3` = third plant from lot 12)—also configurable.
- Also apply **accession** (or equivalent) on seed lots and pollen entries for trade/labels—aligned with seed/pollen page enhancements.
- Disposition **snapshots** store these numbers so lineage stays readable after transfer.

### 1b) **QR codes** linking to the plant in the app

- **Payload:** Encode a **canonical HTTPS URL** to the existing plant route, e.g. `{NEXT_PUBLIC_APP_URL}/plant/{plantId}` (today: [app/(authenticated)/plant/[id]/page.tsx](app/(authenticated)/plant/[id]/page.tsx)). Using **`plants.id`** in the URL is stable; the **human number** can be shown on the label next to the QR for visual cross-check.
- **Scan behavior:** User prints QR on a stake/pot; scanning with a phone camera opens the browser → app loads **that plant’s detail** (same view they would see in the portal).
- **Auth:** Route is under authenticated layout—if not logged in, redirect to **login** with **return URL** back to `/plant/[id]` after success. If logged in as another user, show **not found / not authorized** (no cross-tenant leakage). Optional **future:** signed public token in query for read-only greenhouse display without full login (out of scope unless requested).
- **UI:** On plant detail (and optionally after “add plant” / “register offset”): **“QR code”** action → modal with large QR, **download PNG/SVG**, print-friendly page (minimal chrome). Show **accession + name** on the print sheet next to the code.
- **Library:** typical choice `qrcode` (server or client) or `react-qr-code` for display—decide at implementation time.

### 2) **Breeding events** and seed-lot provenance (sexual)

- Table `**breeding_crosses`**: `mother_plant_id`, `father_plant_id` and/or `pollen_bank_entry_id`, `crossed_at`, notes; link to resulting `**seed_bank_entries**` via `breeding_cross_id` on the lot and `origin` (`purchased` | `self_produced` | …).
- On **plants**: `germinated_from_seed_bank_entry_id` so a plant grown from inventory points to the lot (and thus the cross when set).

### 3) **Vegetative propagation** (pups, suckers, offsets)—lineage must be explicit

Do **not** rely on JSON `offspring` as the canonical parent link. Add structured fields (minimal invasive option):

- On **child plant** (the detached pup/sucker/offset):
  - `**vegetative_parent_plant_id`** → `plants.id` (the mother plant it was removed from).
  - `**vegetative_offshoot_type_id**` → optional FK to `**plant_offshoot_types**` (or free-text fallback if types are not enforced).
  - `**vegetated_detached_at**` (date) optional; notes in existing `notes` or a short `propagation_notes` column.

**Alternative** (more normalized): table `**vegetative_propagation_events`** with `parent_plant_id`, `child_plant_id`, `offshoot_type_id`, `detached_at`, `notes`. Either approach works; the FK-on-child pattern is simpler for “show parent on plant detail” queries.

**Parent plant → children**: query `plants WHERE vegetative_parent_plant_id = :id` (or join through events table). That gives you the same “family tree” feel as sexual children, with a clear **clonal** semantics (one parent).

**Existing JSON `offspring`**: treat as **legacy / UI convenience** until migrated:

- **Migration strategy (plan)**: one-off or on-save sync—when user edits a plant, offer to **copy** structured parent links from JSON into `vegetative_parent_plant_id` where the JSON stores a plant reference (today JSON may only store type/size/notes; if IDs are missing, user picks parent once). Long term: **deprecate** writing new lineage only to JSON; Lineage UI reads **only** structured fields + crosses.

### 4) **Disposition** for trade/sale

- `**germplasm_dispositions`**: `item_type`, `item_id`, `disposition`, `occurred_at`, counterparty, **snapshot JSON**.
- Snapshot for a **vegetative** child should include: child accession, **parent accession**, offshoot type label, and (if known) ultimate sexual pedigree copied from parent (optional denormalization for “full trace” on export).

### 5) **History & lineage UI** (plants, offsets, seeds)

**Your questions:** (1) **Separate screens?** (2) **Ownership vs where it came from (seed vs sucker)?** (3) **Numbers that show relationship?**

**Recommended UX (same look as rest of app—tabs/sheets on existing detail surfaces, not a one-off style):**

1. **Plant / offset (each is a `plants` row)** — On [plant detail](app/(authenticated)/plant/[id]/page.tsx) (and the same view when opened for a sucker), use **distinct tabs** or **accordion sections** so two concerns are not conflated:
   - **“Custody / ownership”** (chronological **timeline**): in-app **transfers** (initiated → claimed), **dispositions** (sold / traded / gifted / lost), optional **garden moves** if you record them—who held the material and when. This answers **trace ownership** for compliance and collector memory.
   - **“Origin & biology”** (provenance **graph**): **Germinated from** which seed lot → optional **cross** → mother + pollen parents; **or** **Vegetative child of** which plant + **offshoot type** + detach date; recursive links **up** (ancestors) and **down** (descendants: offsets + seed lots where this plant was a parent). This answers **how and where it came from** (seed vs sucker vs purchase-with-unknown).

   **Separate route (optional):** `/plant/[id]/history` can render the same components full-page for printing/sharing; **not required** if tabs + deep links suffice.

2. **Seed bank entry** — **Detail drawer or `/seed-bank` expanded row** with the same split where applicable: **Custody** (dispositions, transfers of that lot) vs **Origin** (purchased vs cross-produced, cross + parents, link to plants germinated from this lot).

3. **Pollen bank entry** — **Source plant** + **usage** (which cross consumed it) + custody timeline if transferred.

**Numbers showing relationship:** Covered in **§1**—default **hierarchical or suffix accessions** (`GT-0042-O1`) configurable in Admin; **FKs remain source of truth** if the user overrides the display string.

**Admin / audit:** User-facing history reads from **DB tables** (transfers, dispositions, crosses, plant FKs), not only from the **audit** log; **audit** remains for security and admin search. Optionally surface “last 5 audit events for this entity” in an **Admin-only** plant footer for support.

### 6) **Seed bank & Pollen bank page enhancements** (first-class, not optional)

These routes stay the **inventory hubs** for germplasm; enhancement scope should match the data model.

**Seed bank page** ([app/(authenticated)/seed-bank/page.tsx](app/(authenticated)/seed-bank/page.tsx)):

- Show **accession** column and optional **barcode/label export** later.
- **Origin** badge or column: purchased vs self-produced (cross) vs trade-received; filter by origin.
- For self-produced lots: link to **`breeding_cross`** (mother + father / pollen entry) with short summary or “View cross” drawer.
- Row actions: **Germinate / add plant** (opens flow that creates `plant` + sets `germinated_from_seed_bank_entry_id` + garden picker).
- **Mark traded/sold** (creates disposition + snapshot) without deleting the historical row if you prefer soft “disposed” state—or hard delete only when explicitly chosen.
- Add/edit dialog: set **origin**; if self-produced, attach to cross (wizard or pick existing cross).

**Pollen bank page** ([app/(authenticated)/pollen-bank/page.tsx](app/(authenticated)/pollen-bank/page.tsx)):

- Show **accession** (if modeled) and strengthen **source plant** display (name + link to plant + optional accession).
- Primary enhancement: **Use this pollen** → pick **mother plant** → creates/updates **cross** + **seed lot** (or opens cross wizard with pollen entry pre-selected).
- Show **usage status**: unused vs linked to a cross / seed lot (read-only links once consumed, if business rules require).
- **Mark traded/sold** for vials/lots leaving the collection (disposition snapshot includes source plant accession).
- Optional: quick **Collect from plant** shortcut that jumps from pollen page with plant pre-filled (deep link or shared component with plant detail).

**Shared UX**: both pages should surface **lineage snippets** (expandable row or side panel) so users do not have to jump to plant detail for every check.

## Cross-user identity: can there be one “true” source of truth?

**Short answer:** A strict **single global row** in one database that both strangers share is only automatic if **both parties use the same system** (same app deployment / registry) and you model an explicit **handoff**. If someone trades outside the app (cash, WhatsApp, club table), you get **copied provenance** at best—not a magical merge into one row—unless they later **import** your record.

### What “single source of truth” can mean in practice

1. **Within one deployment (all users on your GreenThumb instance)**  
   - Mint a **global germplasm identifier** once per traceable item (e.g. UUID `germplasm_global_id` on plant, seed lot, pollen lot, or on a small `germplasm_identity` table referenced by all of them).  
   - **Internal accession** (`GT-2026-0042`) stays human-friendly; the UUID is the stable join key across users.  
   - On **in-app transfer**: create a **`provenance_handoff` / `transfer`** row in a **pending** state: `from_user_id`, intended recipient (optional: `to_user_email` or `to_user_id` if pre-linked), `germplasm_global_id`, `snapshot_json`, `created_at`, **`expires_at`**.  
   - **Handoff code (OTP-style, not 2FA for login):** Server generates a **short one-time code** (or longer alphanumeric secret) and stores only a **hash** of it (same pattern as password reset tokens). **Sender shares the code out-of-band** (in person, Signal, etc.) with the new owner—like confirming you are the intended recipient.  
   - **Recipient** uses “**Claim transfer**” in-app: enters **code** (and optionally their account is already logged in). Server verifies hash, not expired, status still `pending` → **atomically** sets status to `completed`, binds `to_user_id`, creates recipient rows, **invalidates the code** so it **cannot succeed twice** (replay / double-claim).  
   - **Sender** side: only after successful claim (or explicit cancel) should inventory move to **transferred** / disposed; optional **auto-expire** pending handoffs reverts sender item to available if recipient never claims.  
   - Then **one logical identity** (the UUID) ties both sides; each user still has **their own** rows for permissions and garden state, but lineage queries can follow the global id + transfer chain.

2. **Same app, but recipient does not register the handoff**  
   - They manually add a plant/seed and type notes. You **do not** have a single source—only narrative. Mitigation: **share link / QR** that pre-fills import (invite flow).

3. **Counterparty does not use your app (or uses another database)**  
   - There is **no shared database**. Options:  
     - **Export package**: PDF + JSON + QR encoding `germplasm_global_id` + **frozen snapshot** (parents, accessions, dates). Recipient’s system (or yours when they join later) stores it as **attested copy**, not as live FKs to your `plants` table.  
     - **Central public registry** (future): third-party or industry service that stores only ids + hashes—heavy product/legal lift.  
   - **Suckers and seeds** are the same pattern: the handoff record (or export) should state whether the material is **clonal** (vegetative) or **sexual** (lot from cross), so the recipient’s “true identity” story matches yours.

### Vegetative (sucker) vs seed in exchanges

- **Seed lot**: global id on the **lot**; transfer moves provenance of that lot (or a sub-lot if you later split quantities).  
- **Sucker / offset**: global id can be assigned to the **propagation event** or to the **new individual** at detach; clonal lineage can point to a **clone lineage root** id (ultimate ancestor) for “this is still the same genotype” messaging across trades.

### Security / trust (plan-level note)

- **Handoff code goals:** (1) **Legitimacy** — only someone the sender told the code can link the transfer to their account (reduces drive-by claiming if transfer ids leak). (2) **Single claim** — one successful redeem marks the handoff complete and **rejects further attempts** with the same code (like a spent OTP). (3) **Expiry** — codes valid for N days/hours, then handoff `expired` and sender can cancel or regenerate.  
- Store **hashed** codes only; rate-limit claim attempts per IP/user to reduce brute force on short codes (or use longer secrets + copy-paste).  
- Snapshots prevent **silent rewrite** of history on the sender side after transfer.  
- **Cryptographic signing** of export blobs is optional later (proves sender had the app at export time; does not prove biology).  
- This is **not** a replacement for 2FA on login; it is a **transfer-specific** second factor between two parties.  
- MVP in-app: **global id + handoff record + one-time claim code**; off-app still **best-effort** import from file/QR (code can be embedded in QR for single-scan claim when both use the app).

### Plan implication

- Phase 1: per-user truth + disposition snapshots (already in plan).  
- Phase 2 (optional): **`germplasm_global_id` + pending handoff + hashed one-time claim code + recipient claim UI** for cross-user join key on one server; enforce **single redeem** and **expiry**.  
- Phase 3 (optional): export/import formats for **off-app** counterparty.

## UI phasing (practical)

1. Schema + APIs for accessions, crosses, seed provenance, plant-from-seed, **vegetative parent fields**, dispositions.
2. **Enhance Seed bank page** (columns, filters, cross links, germinate action, disposition)—in parallel with APIs.
3. **Enhance Pollen bank page** (use-on-mother, cross/seed linkage, disposition, source plant context).
4. Plants: add-plant / edit-plant flows for **offset from parent**; plant detail **Lineage** tab; **unique accession + QR** (print label) on each plant row including offsets.
5. Migrate or sync JSON `offspring` → structured links; document deprecation.
6. Trade: mark disposition with snapshot (sexual + vegetative); align copy with seed/pollen page actions.
7. (Optional) **Cross-user**: `germplasm_global_id`, pending/completed handoffs, **generate & display handoff code for sender**, **claim with code** for recipient (single-use), expiry/cancel, export/QR optionally embedding one-time secret—see *Cross-user identity* above.
8. **Admin audit + configuration**: wire `appendAudit` for every new flow; add/extend **Admin** screens for germplasm settings with validation and consistent look-and-feel (see below).
9. **Security review**: walk through *Security & hardening* checklist for all new routes and flows before considering the epic done.

## Admin audit, configuration, and UI consistency

**Honest answer:** Earlier versions of this plan did **not** spell out admin-wide audit and configuration; the following is **now explicit** so implementation does not skip it.

### Auditing (searchable in Admin)

- **Existing infrastructure:** [`lib/audit.ts`](lib/audit.ts) (`appendAudit`, `getAuditEntries` with filters), Admin **Audit** tab in [`components/admin-view.tsx`](components/admin-view.tsx), [`app/api/admin/audit/route.ts`](app/api/admin/audit/route.ts) and [`app/api/admin/audit/options/route.ts`](app/api/admin/audit/options/route.ts). Filter dropdown options are built from **DISTINCT** `entity_type` / `action` values already in the table ([`getAuditFilterOptions`](lib/audit.ts)), so new types appear automatically once events exist.
- **Requirement:** For **every** user-affecting mutation introduced by this initiative, call **`appendAudit`** from the API route (same pattern as login, tier-limits, site-config). Examples: create/update/delete **breeding cross**; **germinate** plant from seed lot; register **vegetative child**; create/update **seed_bank** / **pollen_bank** lineage fields; **initiate / claim / cancel / expire** transfer handoff; **disposition** (sold/traded); **accession** assign/override; admin-only **config** changes below.
- **Conventions:** Use stable, documented **`entity_type`** strings (e.g. `breeding_cross`, `germplasm_transfer`, `seed_bank_entry`, `plant_lineage`, `pollen_bank_entry`) and **`action`** strings (`create`, `update`, `delete`, `claim`, `expire`, …). Put structured context in **`details`** (ids, accessions, from/to user ids)—**never** store raw handoff OTPs, session tokens, or passwords; at most `handoff_id` or `code_last4` if needed for support.

### Configuration via Admin (same look and feel)

- **Existing pattern:** Admin uses **Tabs**, **Card**, **Input**, **Label**, **Button**, **Select**, dialogs—see [`components/admin-view.tsx`](components/admin-view.tsx) and related admin sub-views (e.g. site-config, system-config). New work should **reuse these primitives** and spacing so germplasm settings feel native.
- **Storage:** Prefer extending **`system_config`** (or the same JSON blob pattern already used for admin-editable settings) with a dedicated key e.g. **`germplasm_lineage`** holding a **versioned JSON schema** (document fields in code + validate on save with **zod** or equivalent server-side).
- **Examples of tunables** (implement what product needs; not all must be day one):
  - Accession: **prefix**, **padding**, **auto vs manual** default, **regex / max length** validation rules exposed to client for hints.
  - Transfers: **handoff TTL** (hours), **max failed claim attempts**, **code length / alphabet**.
  - QR: **default print size**, whether to **embed base URL** override if `NEXT_PUBLIC_APP_URL` missing.
  - Feature flags: enable **in-app transfers**, **public QR token** (future), **require cross** before self-produced seed, etc.
- **Admin UI:** Add a new **tab** (e.g. “Germplasm / Lineage”) or a **section** under existing **System config**—whichever matches current information architecture—with a **single save** or field-grouped saves, **inline validation errors**, and **toast** / error banner on failure. Loading and disabled states should match other admin forms.
- **Audit admin changes:** On successful save of germplasm settings, **`appendAudit`** with `entity_type: admin_germplasm_config` (or `admin_system_config` with `details.key`) and a redacted diff summary.

### Validations

- **Server-side** validation is mandatory for config and for all new APIs (accession uniqueness, TTL bounds, handoff state machine).
- **Client-side** validation mirrors server rules where possible for immediate feedback (same patterns as other admin forms).

## Security & hardening (Internet deployment)

The plan assumes the app is **exposed on the public Internet**; feature work must not rely on “security through obscurity.” Earlier sections (hashed handoff codes, audit without secrets) are part of this; below is an explicit **checklist** to apply during implementation and review.

### Authentication & authorization

- **Every new API route** uses the same pattern as existing protected routes: derive **`user_id` from the session** (or admin role from session)—**never** trust a client-supplied `userId` for authorization.
- **IDOR prevention:** Any access by id (`plant`, `seed_bank`, `pollen_bank`, `cross`, `transfer`, `handoff`) must verify **`resource.user_id === session.userId`** (or explicit transfer recipient) before read/update/delete. Admin routes must verify **`role === admin`** **on the server** on every request.
- **Plant / QR URLs:** For unauthorized access, return a **generic “not found” or forbidden** response **without** revealing whether the id exists (reduces **enumeration** of other users’ plants).

### Input, data layer, and leakage

- **Validate all inputs** with shared schemas (e.g. **zod**) on the server; reject oversize payloads and unexpected fields.
- **Parameterized SQL only** (existing [`lib/db`](lib/db.ts) pattern)—no string-concatenated queries.
- **Never** return raw handoff codes, password hashes, or session tokens in JSON or audit **`details`**; log **ids** and non-sensitive metadata only.
- **XSS:** Treat user-entered names/notes as **text** in React; avoid `dangerouslySetInnerHTML` for lineage content.

### Abuse & availability

- **Rate limiting** on **handoff claim**, **login**, and other brute-forceable endpoints (per IP + optionally per account); surface **429** with backoff. Configurable caps should align with Admin **germplasm** settings where relevant.
- **Handoff verification:** Store **only a hash** of the code; use **constant-time** comparison; **single redeem** via atomic DB update (already planned).
- **Depth / pagination limits** on lineage tree APIs to avoid **DoS** via deep recursion or huge responses.

### Transport, cookies, admin

- Enforce **HTTPS** in production; **Secure** / **HttpOnly** / **SameSite** on session cookies per existing auth design.
- **Security headers** (CSP, X-Frame-Options, etc.)—align with current Next.js / hosting setup; extend if new inline scripts or embeds are added.
- **Admin config changes:** only admins; validate ranges (e.g. TTL min/max) so misconfiguration cannot disable security.

### Supply chain & process

- Run **`npm audit`** / dependency updates on a schedule; document **secrets** only in env (never in repo).
- Optional **security pass** before release: OWASP ASVS lite or internal checklist against this section.

### Plan implication

- The **`security-hardening`** todo is a **gate** alongside feature todos—not an afterthought.

## Design choices to decide later

- **QR vs accession in URL:** QR uses stable `plant.id` in path; label printout shows human **accession**—avoid putting only accession in URL unless you add a resolver (duplicate risk across users in multi-tenant).  
- **Handoff code format**: 6-digit numeric (UX-friendly, needs rate limits) vs 8+ char alphanumeric (stronger); whether to require **pre-linked recipient account** (email) in addition to code.  
- **Depth limits** for “show full tree” vs lazy-expand per generation to keep UI and API responsive on deep chains.
- Multi-level clonal chains: child’s parent may itself be vegetative from another plant—**recursive walk** in UI/API is enough for MVP.
- **Tissue culture** / **grafting**: later extensions (graft could be two parents: rootstock + scion as separate FKs).

## Files you would touch (when implementing)

- New: `lib/db-breeding.ts`, `lib/db-lineage.ts` or extend `db-plants.ts`, `schema/0xx_*.sql`.
- Extend: [lib/db-seed-bank.ts](lib/db-seed-bank.ts), [lib/db-pollen-bank.ts](lib/db-pollen-bank.ts), [lib/db-plants.ts](lib/db-plants.ts).
- APIs: `app/api/breeding/`, `app/api/dispositions/`, `app/api/plants/...` for vegetative registration.
- UI: **must substantially enhance** [app/(authenticated)/seed-bank/page.tsx](app/(authenticated)/seed-bank/page.tsx) and [app/(authenticated)/pollen-bank/page.tsx](app/(authenticated)/pollen-bank/page.tsx); plus plant dialogs, plant detail modal, optional admin offshoot types already exist.
- Admin: [components/admin-view.tsx](components/admin-view.tsx) (new tab or system-config section), [app/api/admin/site-config](app/api/admin/site-config) or parallel route for germplasm settings; ensure [lib/audit.ts](lib/audit.ts) coverage on all new mutations and config saves.

This keeps **inventory** and **collector workflow** separate from **pedigree**, while covering **both** sexual and **pup/sucker/offset** propagation under one traceable lineage model.
