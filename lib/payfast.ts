/**
 * PayFast custom integration helpers.
 * Official reference: https://developers.payfast.co.za/docs#quickstart
 * In-repo map + troubleshooting: docs/PAYFAST.md
 * Signature: MD5 of url-encoded param string (attribute order) + passphrase.
 */

function urlEncode(val: string): string {
  return encodeURIComponent(val.trim()).replace(/%20/g, "+")
}

/** Build param string in PayFast attribute order (merchant, customer, transaction, subscription). Non-blank only. */
function buildParamString(data: Record<string, string | number | boolean | undefined>): string {
  const parts: string[] = []
  for (const [key, val] of Object.entries(data)) {
    if (val === undefined || val === "") continue
    const str = typeof val === "number" ? String(val) : typeof val === "boolean" ? (val ? "1" : "0") : String(val)
    if (str === "") continue
    parts.push(`${key}=${urlEncode(str)}`)
  }
  return parts.join("&")
}

/** Generate PayFast MD5 signature. Passphrase is required for subscriptions. */
export function generateSignature(
  data: Record<string, string | number | boolean | undefined>,
  passphrase: string | null
): string {
  const paramString = buildParamString(data)
  const toHash = passphrase ? `${paramString}&passphrase=${urlEncode(passphrase)}` : paramString
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const crypto = require("crypto")
  return crypto.createHash("md5").update(toHash).digest("hex")
}

export interface PayFastConfig {
  merchantId: string
  merchantKey: string
  passphrase: string
  sandbox: boolean
}

export interface InitiatePaymentParams {
  amount: number
  itemName: string
  itemDescription?: string
  mPaymentId: string
  returnUrl: string
  cancelUrl: string
  notifyUrl: string
  nameFirst?: string
  nameLast?: string
  emailAddress: string
  /** Subscription: 1 = subscription, 2 = tokenization */
  subscriptionType?: 1 | 2
  billingDate?: string
  recurringAmount?: number
  frequency?: 1 | 2 | 3 | 4 | 5 | 6
  cycles?: number
  /** Pass-through: returned in ITN as custom_str1 (e.g. user_id) */
  customStr1?: string
  /** Pass-through: returned in ITN as custom_str2 (e.g. tier id to set after payment) */
  customStr2?: string
}

/** Build form data for PayFast (custom integration). Amount in ZAR, 2 decimals. */
export function buildPaymentFormData(
  config: PayFastConfig,
  params: InitiatePaymentParams
): Record<string, string> {
  const amountStr = params.amount.toFixed(2)
  const data: Record<string, string | number | boolean | undefined> = {
    merchant_id: config.merchantId,
    merchant_key: config.merchantKey,
    return_url: params.returnUrl,
    cancel_url: params.cancelUrl,
    notify_url: params.notifyUrl,
    name_first: params.nameFirst ?? "",
    name_last: params.nameLast ?? "",
    email_address: params.emailAddress,
    m_payment_id: params.mPaymentId,
    amount: amountStr,
    item_name: params.itemName,
    item_description: params.itemDescription ?? "",
  }
  if (params.subscriptionType !== undefined) {
    data.subscription_type = params.subscriptionType
    if (params.billingDate) data.billing_date = params.billingDate
    if (params.recurringAmount !== undefined) data.recurring_amount = params.recurringAmount.toFixed(2)
    if (params.frequency !== undefined) data.frequency = params.frequency
    if (params.cycles !== undefined) data.cycles = params.cycles
  }
  if (params.customStr1) data.custom_str1 = params.customStr1
  if (params.customStr2) data.custom_str2 = params.customStr2
  const passphrase = (config.passphrase || "").trim() || null
  const signature = generateSignature(data, passphrase)
  const out: Record<string, string> = {}
  for (const [k, v] of Object.entries(data)) {
    if (v !== undefined && v !== "") out[k] = String(v)
  }
  out.signature = signature
  return out
}

export function getPayFastProcessUrl(sandbox: boolean): string {
  return sandbox
    ? "https://sandbox.payfast.co.za/eng/process"
    : "https://www.payfast.co.za/eng/process"
}
