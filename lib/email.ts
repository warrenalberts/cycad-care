/**
 * Send transactional email via admin-configured SMTP (site_config.smtp) or env (MAIL_HOST, etc.).
 * If neither is configured, logs and skips sending.
 */

import type { Transporter } from "nodemailer"

let envTransporter: Transporter | null = null

async function getTransporter(): Promise<{ trans: Transporter | null; from: string }> {
  try {
    const config = await import("@/lib/db-site-data").then((m) => m.getSiteConfig())
    const smtp = config?.smtp
    if (smtp?.enabled && smtp?.host?.trim()) {
      const nodemailer = await import("nodemailer")
      const trans = nodemailer.createTransport({
        host: smtp.host.trim(),
        port: typeof smtp.port === "number" ? smtp.port : parseInt(String(smtp.port ?? 587), 10),
        secure: smtp.useTls === true,
        auth:
          smtp.username?.trim() && smtp.password
            ? { user: smtp.username.trim(), pass: smtp.password }
            : undefined,
      })
      return { trans, from: smtp.fromEmail?.trim() || "noreply@localhost" }
    }
  } catch (e) {
    console.warn("Email: failed to use site SMTP config", e)
  }
  const host = process.env.MAIL_HOST
  if (!host) return { trans: null, from: "Plant Data Portal <noreply@localhost>" }
  if (envTransporter) return { trans: envTransporter, from: process.env.MAIL_FROM ?? "Plant Data Portal <noreply@localhost>" }
  try {
    const nodemailer = await import("nodemailer")
    envTransporter = nodemailer.createTransport({
      host,
      port: parseInt(process.env.MAIL_PORT ?? "587", 10),
      secure: process.env.MAIL_SECURE === "true",
      auth:
        process.env.MAIL_USER && process.env.MAIL_PASSWORD
          ? { user: process.env.MAIL_USER, pass: process.env.MAIL_PASSWORD }
          : undefined,
    })
    return { trans: envTransporter, from: process.env.MAIL_FROM ?? "Plant Data Portal <noreply@localhost>" }
  } catch (e) {
    console.warn("Email: failed to create transporter", e)
    return { trans: null, from: "Plant Data Portal <noreply@localhost>" }
  }
}

export interface SendMailOptions {
  to: string
  subject: string
  text: string
  html?: string
}

/** Replace {{key}} in str with values from vars. */
export function replaceTemplateVars(str: string, vars: Record<string, string>): string {
  let out = str
  for (const [key, value] of Object.entries(vars)) {
    out = out.replace(new RegExp(`\\{\\{${key}\\}\\}`, "g"), value)
  }
  return out
}

export async function sendMail(options: SendMailOptions): Promise<boolean> {
  const { trans, from } = await getTransporter()
  if (!trans) {
    if (process.env.NODE_ENV === "development") {
      console.log("[Email] (no SMTP config) would send:", { to: options.to, subject: options.subject })
    }
    return false
  }
  const fromAddr = from.includes("<") ? from : `${from.replace(/@.*/, "")} <${from}>`
  try {
    await trans.sendMail({
      from: fromAddr,
      to: options.to,
      subject: options.subject,
      text: options.text,
      html: options.html ?? options.text.replace(/\n/g, "<br>\n"),
    })
    return true
  } catch (e) {
    console.error("Email send failed:", e)
    return false
  }
}

/** Send welcome email after registration. Fire-and-forget. */
export async function sendWelcomeEmail(to: string, name: string): Promise<void> {
  try {
    const { getEmailTemplate } = await import("@/lib/db-email-templates")
    const t = await getEmailTemplate("welcome")
    if (!t?.subject || !t?.body) return
    const subject = replaceTemplateVars(t.subject, { name, email: to })
    const text = replaceTemplateVars(t.body, { name, email: to })
    await sendMail({ to, subject, text })
  } catch (e) {
    console.error("Welcome email failed:", e)
  }
}

/** Send payment confirmation email after successful payment. Fire-and-forget. */
export async function sendPaymentConfirmationEmail(
  to: string,
  name: string,
  vars: { amount: string; currency: string; item_name: string; date: string }
): Promise<void> {
  try {
    const { getEmailTemplate } = await import("@/lib/db-email-templates")
    const t = await getEmailTemplate("payment_confirmation")
    if (!t?.subject || !t?.body) return
    const subject = replaceTemplateVars(t.subject, { name, ...vars })
    const text = replaceTemplateVars(t.body, { name, email: to, ...vars })
    await sendMail({ to, subject, text })
  } catch (e) {
    console.error("Payment confirmation email failed:", e)
  }
}
