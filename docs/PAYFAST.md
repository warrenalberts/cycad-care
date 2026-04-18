# PayFast integration — reference

**Official documentation (source of truth):** [PayFast Developer Documentation — Quick start](https://developers.payfast.co.za/docs#quickstart)

Bookmark the full docs index: [developers.payfast.co.za/docs](https://developers.payfast.co.za/docs)

Use the official site for field names, signature rules, sandbox vs live URLs, ITN (Instant Transaction Notification) behaviour, and security requirements. This file maps that documentation to **this codebase** and lists how we troubleshoot.

---

## Key doc sections (PayFast)

| Topic | Typical anchor / area in PayFast docs |
|--------|----------------------------------------|
| Quick start & overview | [#quickstart](https://developers.payfast.co.za/docs#quickstart) |
| Integration steps / form POST to PayFast | Step-by-step in docs (process URL, required fields) |
| Security & signature (MD5, passphrase, field order) | Signature / security section in docs |
| ITN (webhook) | Confirm payment / ITN payload and validation |
| Sandbox vs production | Sandbox credentials and `sandbox.payfast.co.za` vs `www.payfast.co.za` |

If PayFast reorganises anchors, start from [the docs home](https://developers.payfast.co.za/docs#quickstart) and use their search.

---

## This app’s implementation

| Concern | Location |
|--------|----------|
| Signing, form fields, process URLs | [`lib/payfast.ts`](../lib/payfast.ts) |
| Start payment (JSON → client posts form to PayFast) | [`app/api/payfast/initiate/route.ts`](../app/api/payfast/initiate/route.ts) |
| ITN handler (validate signature, upsert payment, email) | [`app/api/payfast/notify/route.ts`](../app/api/payfast/notify/route.ts) |
| Public base URL (return / cancel / notify) | [`lib/request-base-url.ts`](../lib/request-base-url.ts) |
| Admin credentials + **Test configuration** + ITN URL display | **Payments** (sidebar) → **Configuration** · [`components/admin-payment-configuration.tsx`](../components/admin-payment-configuration.tsx) |
| Admin diagnostics API | [`app/api/admin/payment-gateway/test/route.ts`](../app/api/admin/payment-gateway/test/route.ts) |
| Payment event logs (initiate + ITN) | **Payments** (sidebar) → **Logs** · API [`app/api/admin/payment-logs/route.ts`](../app/api/admin/payment-logs/route.ts) · [`lib/payfast-audit.ts`](../lib/payfast-audit.ts) |
| Payment health dashboard (7-day status) | **Payments** (sidebar) → **Status** · [`components/admin-payment-status-dashboard.tsx`](../components/admin-payment-status-dashboard.tsx) · API [`app/api/admin/payment-health/route.ts`](../app/api/admin/payment-health/route.ts) · [`lib/payment-health.ts`](../lib/payment-health.ts) |

**ITN URL** (must be reachable by PayFast’s servers):

`{your-public-origin}/api/payfast/notify`

Same origin logic as user-facing pages unless `NEXT_PUBLIC_APP_URL` is required for your deployment.

---

## Troubleshooting (aligned with PayFast docs)

1. **Signature / ITN rejected**  
   Compare our signing in `lib/payfast.ts` with PayFast’s documented parameter string + passphrase rules. Passphrase in **Payments → Configuration** must match **PayFast dashboard → Integration** exactly.

2. **Sandbox vs live**  
   Sandbox merchant credentials only work with the sandbox process URL; live credentials with `www.payfast.co.za`. Mismatch causes failed payments or invalid responses — see PayFast environment docs.

3. **ITN never hits the server**  
   Firewall, wrong hostname, or HTTP-only production URL. PayFast must POST to your **public** HTTPS URL. Use **Test configuration** and server logs (`PayFast ITN: signature mismatch`, etc.).

4. **Payment succeeds at PayFast but plan not updated**  
   Check ITN handler: `custom_str1` (user id) and `custom_str2` (tier id) must be present as sent from `initiate`. See `notify/route.ts`.

5. **End-to-end verification**  
   After admin **Test configuration**, run a **small sandbox payment** from Upgrade / user billing; confirm row in `user_payments` and audit logs.

---

## Maintenance

- When PayFast changes APIs or signing, update **`lib/payfast.ts`** and **`notify/route.ts`** to match [their documentation](https://developers.payfast.co.za/docs#quickstart).  
- Keep **Admin → Payment** troubleshooting copy and this file in sync when adding new checks.
