import { appendAudit } from "@/lib/audit"
import { PAYFAST_AUDIT_ENTITY, type PayfastAuditActionType } from "@/lib/payfast-audit-constants"

export { PAYFAST_AUDIT_ENTITY, PayfastAuditAction, PAYFAST_FAILURE_ACTIONS } from "@/lib/payfast-audit-constants"
export type { PayfastAuditActionType } from "@/lib/payfast-audit-constants"

/**
 * Record a PayFast event for troubleshooting (no secrets: never log merchant key, passphrase, or full signatures).
 */
export async function logPayfastAudit(params: {
  action: PayfastAuditActionType | string
  userId?: string | null
  entityId?: string | null
  details?: Record<string, unknown>
}): Promise<void> {
  await appendAudit({
    user_id: params.userId ?? null,
    entity_type: PAYFAST_AUDIT_ENTITY,
    entity_id: params.entityId ?? null,
    action: params.action,
    details: params.details ?? {},
  })
}
