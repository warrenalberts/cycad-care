import { query } from "@/lib/db"
import { PAYFAST_FAILURE_ACTIONS, PayfastAuditAction } from "@/lib/payfast-audit-constants"

export interface PayfastPaymentHealth {
  /** True when no failure audits in 7d and no stale PENDING rows */
  healthy: boolean
  /** Count of failure-type audit rows (last 7 days) */
  failureAuditCount7d: number
  /** initiate_error audits (7 days) */
  initiateError7d: number
  /** ITN-related failure audits (7 days): signature, missing user, handler error */
  itnFailure7d: number
  /** PENDING payments older than 48 hours (may indicate ITN never completed) */
  stuckPendingCount: number
  /** All payments currently in PENDING (any age) */
  pendingTotal: number
  /** CANCELLED payments recorded in last 7 days (informational) */
  cancelledPayments7d: number
  /** COMPLETE payments in last 7 days (by paid_at / created_at) */
  completePayments7d: number
  /** Gross amount (COMPLETE) in last 7 days */
  revenue7d: number
  /** Last few failure audit rows for dashboard snippet */
  recentFailures: {
    action: string
    created_at: string
    details: Record<string, unknown>
  }[]
  /** Successful initiates in last 7 days */
  initiateSuccess7d: number
  /** ITN processed (any status) in last 7 days */
  itnProcessed7d: number
}

/**
 * Aggregates PayFast audit + user_payments for the Payments hub (Status tab) and GET /api/admin/payment-health.
 */
export async function getPayfastPaymentHealth(): Promise<PayfastPaymentHealth> {
  const empty: PayfastPaymentHealth = {
    healthy: true,
    failureAuditCount7d: 0,
    initiateError7d: 0,
    itnFailure7d: 0,
    stuckPendingCount: 0,
    pendingTotal: 0,
    cancelledPayments7d: 0,
    completePayments7d: 0,
    revenue7d: 0,
    recentFailures: [],
    initiateSuccess7d: 0,
    itnProcessed7d: 0,
  }

  try {
    const itnFailureActions = PAYFAST_FAILURE_ACTIONS.filter(
      (a) => a !== PayfastAuditAction.INITIATE_ERROR
    )

    const [
      failRes,
      initErrRes,
      itnFailRes,
      recentFailRes,
      stuckRes,
      cancelRes,
      initOkRes,
      itnRes,
      pendingTotalRes,
      complete7dRes,
      revenue7dRes,
    ] = await Promise.all([
      query<{ c: string }>(
        `SELECT COUNT(*)::text AS c FROM audit
         WHERE entity_type = 'payfast'
           AND action = ANY($1::text[])
           AND created_at >= NOW() - INTERVAL '7 days'`,
        [PAYFAST_FAILURE_ACTIONS]
      ),
      query<{ c: string }>(
        `SELECT COUNT(*)::text AS c FROM audit
         WHERE entity_type = 'payfast'
           AND action = $1
           AND created_at >= NOW() - INTERVAL '7 days'`,
        [PayfastAuditAction.INITIATE_ERROR]
      ),
      query<{ c: string }>(
        `SELECT COUNT(*)::text AS c FROM audit
         WHERE entity_type = 'payfast'
           AND action = ANY($1::text[])
           AND created_at >= NOW() - INTERVAL '7 days'`,
        [itnFailureActions]
      ),
      query<{ action: string; created_at: string; details: unknown }>(
        `SELECT action, created_at::text AS created_at, details FROM audit
         WHERE entity_type = 'payfast' AND action = ANY($1::text[])
         ORDER BY created_at DESC LIMIT 12`,
        [PAYFAST_FAILURE_ACTIONS]
      ),
      query<{ c: string }>(
        `SELECT COUNT(*)::text AS c FROM user_payments
         WHERE payment_status = 'PENDING' AND created_at < NOW() - INTERVAL '48 hours'`
      ).catch(() => ({ rows: [{ c: "0" }] })),
      query<{ c: string }>(
        `SELECT COUNT(*)::text AS c FROM user_payments
         WHERE payment_status = 'CANCELLED' AND created_at >= NOW() - INTERVAL '7 days'`
      ).catch(() => ({ rows: [{ c: "0" }] })),
      query<{ c: string }>(
        `SELECT COUNT(*)::text AS c FROM audit
         WHERE entity_type = 'payfast'
           AND action = 'initiate_success'
           AND created_at >= NOW() - INTERVAL '7 days'`
      ),
      query<{ c: string }>(
        `SELECT COUNT(*)::text AS c FROM audit
         WHERE entity_type = 'payfast'
           AND action = 'itn_processed'
           AND created_at >= NOW() - INTERVAL '7 days'`
      ),
      query<{ c: string }>(
        `SELECT COUNT(*)::text AS c FROM user_payments WHERE payment_status = 'PENDING'`
      ).catch(() => ({ rows: [{ c: "0" }] })),
      query<{ c: string }>(
        `SELECT COUNT(*)::text AS c FROM user_payments
         WHERE payment_status = 'COMPLETE'
           AND COALESCE(paid_at, created_at) >= NOW() - INTERVAL '7 days'`
      ).catch(() => ({ rows: [{ c: "0" }] })),
      query<{ total: string }>(
        `SELECT COALESCE(SUM(amount_gross), 0)::text AS total FROM user_payments
         WHERE payment_status = 'COMPLETE'
           AND COALESCE(paid_at, created_at) >= NOW() - INTERVAL '7 days'`
      ).catch(() => ({ rows: [{ total: "0" }] })),
    ])

    const failureAuditCount7d = parseInt(failRes.rows[0]?.c ?? "0", 10)
    const initiateError7d = parseInt(initErrRes.rows[0]?.c ?? "0", 10)
    const itnFailure7d = parseInt(itnFailRes.rows[0]?.c ?? "0", 10)
    const stuckPendingCount = parseInt(stuckRes.rows[0]?.c ?? "0", 10)
    const pendingTotal = parseInt(pendingTotalRes.rows[0]?.c ?? "0", 10)
    const cancelledPayments7d = parseInt(cancelRes.rows[0]?.c ?? "0", 10)
    const completePayments7d = parseInt(complete7dRes.rows[0]?.c ?? "0", 10)
    const revenue7d = parseFloat(revenue7dRes.rows[0]?.total ?? "0")
    const initiateSuccess7d = parseInt(initOkRes.rows[0]?.c ?? "0", 10)
    const itnProcessed7d = parseInt(itnRes.rows[0]?.c ?? "0", 10)

    const recentFailures = (recentFailRes.rows ?? []).map((r) => ({
      action: r.action,
      created_at: r.created_at,
      details: (typeof r.details === "object" && r.details !== null ? r.details : {}) as Record<string, unknown>,
    }))

    const healthy = failureAuditCount7d === 0 && stuckPendingCount === 0

    return {
      healthy,
      failureAuditCount7d,
      initiateError7d,
      itnFailure7d,
      stuckPendingCount,
      pendingTotal,
      cancelledPayments7d,
      completePayments7d,
      revenue7d,
      recentFailures,
      initiateSuccess7d,
      itnProcessed7d,
    }
  } catch (e) {
    console.error("getPayfastPaymentHealth:", e)
    return empty
  }
}
