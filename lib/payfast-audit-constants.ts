/** Audit `entity_type` for all PayFast-related events (Admin → Payment logs). */
export const PAYFAST_AUDIT_ENTITY = "payfast"

/** Logged actions — failures used for payment health dashboard. */
export const PayfastAuditAction = {
  INITIATE_SUCCESS: "initiate_success",
  INITIATE_ERROR: "initiate_error",
  ITN_SIGNATURE_INVALID: "itn_signature_invalid",
  ITN_MISSING_USER: "itn_missing_user",
  ITN_PROCESSED: "itn_processed",
  ITN_ERROR: "itn_error",
} as const

export type PayfastAuditActionType = (typeof PayfastAuditAction)[keyof typeof PayfastAuditAction]

/** Actions that count as integration failures for the admin health card (rolling window). */
export const PAYFAST_FAILURE_ACTIONS: readonly string[] = [
  PayfastAuditAction.INITIATE_ERROR,
  PayfastAuditAction.ITN_SIGNATURE_INVALID,
  PayfastAuditAction.ITN_MISSING_USER,
  PayfastAuditAction.ITN_ERROR,
]
