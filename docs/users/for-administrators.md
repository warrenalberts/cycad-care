# For administrators

This page is an **overview** for people who manage the system. Step-by-step technical setup (database, payments, SMTP) lives in other files under `docs/` and in [`AGENTS.md`](../../AGENTS.md).

## What admin tools usually cover

| Area (sidebar) | Typical use |
|----------------|-------------|
| **Admin** | User accounts, roles, account status, branding, audit log review, site-wide settings exposed in that screen |
| **Payments** | Payment health, logs, gateway tests (depends on integration) |
| **Emails** | Templates or messaging configuration your build provides |
| **Tiers** | Subscription tiers: limits, prices, which sidebar areas each tier can access |
| **Plant config** | Quick management of plant reference lists (statuses, categories, sunlight, offshoot types, species) |
| **System config** | Dated versions of dropdown/reference values so lists can change over time; paired with audit entries |
| **Germplasm & lineage** | Settings and rules for accessions, lineage UI, and related behavior |

## Audit trail

Important actions (logins, profile changes, many admin edits, dropdown configuration changes, and others) are written to an **audit log** where the product exposes it—often under **Admin** with filters by user, date, entity type, or action. Use it for compliance questions and troubleshooting “who changed what.”

## Payment integration

Payment provider setup notes for operators may live in dedicated docs—for example [`PAYFAST.md`](../PAYFAST.md) if your stack uses PayFast.

## Getting help

- **End users** should use your organization’s support channel.
- **Operators and developers** should use internal runbooks plus repository docs (`AGENTS.md`, `schema/README.md`).

Back to [User guide index](README.md).
