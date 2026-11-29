import "server-only";
import { Resend } from "resend";

const FROM = process.env.EMAIL_FROM || "Liigassa <onboarding@resend.dev>";
const SITE = process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";

/** Sends a transactional email if RESEND_API_KEY is configured; otherwise logs and skips. */
export async function sendEmail(to: string, subject: string, html: string) {
  const key = process.env.RESEND_API_KEY;
  if (!key) {
    console.info(`[email skipped: no RESEND_API_KEY] ${subject} → ${to}`);
    return;
  }
  try {
    await new Resend(key).emails.send({ from: FROM, to, subject, html });
  } catch (e) {
    console.error("sendEmail failed", e);
  }
}

const wrap = (body: string) => `
<div style="font-family:Arial,sans-serif;background:#0b0b0b;color:#fff6dc;padding:32px">
  <div style="max-width:520px;margin:auto;border-top:4px solid #c8102e;background:#141414;padding:28px">
    <p style="letter-spacing:3px;color:#e9b949;font-size:12px;margin:0">★ ★ ★ RED STAR LIIGASSA</p>
    ${body}
    <p style="color:#888;font-size:12px;margin-top:28px">Anthoor Football League · Organised by Red Star Thaliyil</p>
  </div>
</div>`;

export function approvalEmail(name: string, regNo?: string) {
  return wrap(`
    <h1 style="font-size:24px;margin:12px 0">You're in the auction pool, ${name}</h1>
    <p>Your registration${regNo ? ` (<b>${regNo}</b>)` : ""} has been approved. Your auction card is ready.</p>
    <p><a href="${SITE}/me" style="display:inline-block;background:#c8102e;color:#fff;padding:12px 20px;text-decoration:none">See your card</a></p>
    <p>Watch the auction live at <a style="color:#e9b949" href="${SITE}/auction">${SITE.replace(/^https?:\/\//, "")}/auction</a>.</p>`);
}

export function rejectionEmail(name: string, reason?: string) {
  return wrap(`
    <h1 style="font-size:22px;margin:12px 0">About your Liigassa registration</h1>
    <p>Hi ${name}, the organisers couldn't approve your registration this time.</p>
    ${reason ? `<p style="border-left:3px solid #e9b949;padding-left:12px">${reason.replace(/</g, "&lt;")}</p>` : ""}
    <p>You can sign in at <a style="color:#e9b949" href="${SITE}/me">${SITE.replace(/^https?:\/\//, "")}/me</a> to update your details or photo.</p>`);
}
