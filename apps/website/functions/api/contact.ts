/**
 * POST /api/contact (Cloudflare Pages Function): checks the form, the Turnstile spam token, then sends the message
 * by email through Resend. Settings, as encrypted variables of the Pages project (never in the code):
 * - RESEND_API_KEY: Resend's API key;
 * - CONTACT_TO: the address that receives the messages;
 * - CONTACT_FROM: the sender, on a domain verified in Resend (e.g. "Fabriq website <website@fabriq.example>");
 * - TURNSTILE_SECRET_KEY: Turnstile's secret key (without it, no spam check: for previews only).
 */
import { contactSchema } from "../../src/lib/contact";

export interface Env {
  RESEND_API_KEY?: string;
  CONTACT_TO?: string;
  CONTACT_FROM?: string;
  TURNSTILE_SECRET_KEY?: string;
}

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json; charset=utf-8" } });

const escape = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

export async function handleContact(request: Request, env: Env, fetcher: typeof fetch = fetch): Promise<Response> {
  if (!env.RESEND_API_KEY || !env.CONTACT_TO || !env.CONTACT_FROM) return json(503, { error: "not-configured" });
  let raw: unknown;
  try {
    raw = await request.json();
  } catch {
    return json(400, { error: "invalid" });
  }
  const parsed = contactSchema.safeParse(raw);
  if (!parsed.success) return json(400, { error: "invalid", fields: parsed.error.issues.map((i) => i.path[0]) });
  const form = parsed.data;

  if (env.TURNSTILE_SECRET_KEY) {
    const body = new FormData();
    body.append("secret", env.TURNSTILE_SECRET_KEY);
    body.append("response", form.token);
    const ip = request.headers.get("cf-connecting-ip");
    if (ip) body.append("remoteip", ip);
    const check = await fetcher("https://challenges.cloudflare.com/turnstile/v0/siteverify", { method: "POST", body });
    const result = (await check.json().catch(() => ({}))) as { success?: boolean };
    if (!result.success) return json(403, { error: "captcha" });
  }

  const subject = `${form.demo ? "Demo request" : "Message"} from ${form.name}${form.workshop ? ` (${form.workshop})` : ""}`;
  const lines = [
    `Name: ${form.name}`,
    `Workshop: ${form.workshop || "-"}`,
    `Email: ${form.email}`,
    `Demo: ${form.demo ? "yes" : "no"}`,
    `Language: ${form.lang}`,
    "",
    form.message,
  ];
  const sent = await fetcher("https://api.resend.com/emails", {
    method: "POST",
    headers: { authorization: `Bearer ${env.RESEND_API_KEY}`, "content-type": "application/json" },
    body: JSON.stringify({
      from: env.CONTACT_FROM,
      to: [env.CONTACT_TO],
      reply_to: form.email,
      subject,
      text: lines.join("\n"),
      html: `<pre style="font:14px/1.5 sans-serif;white-space:pre-wrap">${escape(lines.join("\n"))}</pre>`,
    }),
  });
  if (!sent.ok) return json(502, { error: "send" });
  return json(200, { ok: true });
}

export const onRequestPost = (context: { request: Request; env: Env }) => {
  // The hidden field filled in: a robot. Answered as sent, and dropped.
  return context.request.clone().json()
    .then((b: { website?: string }) => (b?.website ? json(200, { ok: true }) : handleContact(context.request, context.env)))
    .catch(() => handleContact(context.request, context.env));
};
