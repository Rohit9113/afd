/**
 * FILE PATH: lib/mail.ts
 *
 * Sends email through ANY SMTP provider (Gmail, Brevo, Resend, Zoho, Amazon SES ...).
 * Settings live in .env.local:
 *   SMTP_HOST, SMTP_PORT (465 = secure, 587 = STARTTLS), SMTP_USER, SMTP_PASS, MAIL_FROM ("AM Brand <no-reply@yourdomain.com>")
 *
 * No SMTP settings -> nothing is sent (it only logs "not configured"), the website keeps working.
 * MAIL_DEV_LOG=1 -> the full email is printed in the server log instead (for testing on your own computer ONLY;
 * never switch it on for the live website, the log would contain reset links).
 */
import nodemailer from "nodemailer";

export type Mail = { to: string; subject: string; text: string };

export async function sendMail(mail: Mail): Promise<boolean> {
  try {
    const host = process.env.SMTP_HOST?.trim();
    if (!host) {
      if (process.env.MAIL_DEV_LOG === "1") console.log(`[mail-dev] to=${mail.to} subject=${mail.subject}\n${mail.text}`);
      else console.warn("[mail] SMTP is not configured, email was not sent. Add SMTP_* settings to .env.local");
      return false;
    }
    const port = Number(process.env.SMTP_PORT ?? 587);
    const transport = nodemailer.createTransport({
      host,
      port,
      secure: port === 465,
      auth: process.env.SMTP_USER ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS ?? "" } : undefined,
    });
    await transport.sendMail({ from: process.env.MAIL_FROM?.trim() || process.env.SMTP_USER, to: mail.to, subject: mail.subject, text: mail.text });
    return true;
  } catch (err) {
    console.error("[mail] could not send:", err instanceof Error ? err.message : err); // never crash the request
    return false;
  }
}