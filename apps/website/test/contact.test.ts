import { describe, expect, it, vi } from "vitest";
import { handleContact, onRequestPost, type Env } from "../functions/api/contact";
import { contactErrors } from "@/lib/contact";

const env: Env = { RESEND_API_KEY: "re_test", CONTACT_TO: "team@example.test", CONTACT_FROM: "Site <site@example.test>", TURNSTILE_SECRET_KEY: "secret" };
const form = { name: "Anna Muster", workshop: "Muster AG", email: "anna@example.test", message: "We would like to try a drawing.", demo: true, lang: "de", token: "tok" };
const post = (body: unknown) => new Request("https://site.test/api/contact", { method: "POST", body: JSON.stringify(body), headers: { "cf-connecting-ip": "203.0.113.5" } });

/** A fake of Turnstile and Resend: answers each with the given result, and records what was sent. */
function services({ captcha = true, send = 200 } = {}) {
  const calls: { url: string; init?: RequestInit }[] = [];
  const fetcher = vi.fn(async (url: string, init?: RequestInit) => {
    calls.push({ url, init });
    if (url.includes("turnstile")) return new Response(JSON.stringify({ success: captcha }));
    return new Response("{}", { status: send });
  });
  return { calls, fetcher: fetcher as unknown as typeof fetch };
}

describe("contact function", () => {
  it("checks the spam token, then sends the message through Resend", async () => {
    const s = services();
    const res = await handleContact(post(form), env, s.fetcher);
    expect(res.status).toBe(200);
    const [check, send] = s.calls;
    expect(check?.url).toContain("turnstile");
    const checked = check?.init?.body as FormData;
    expect(checked.get("response")).toBe("tok");
    expect(checked.get("remoteip")).toBe("203.0.113.5");
    expect(send?.url).toBe("https://api.resend.com/emails");
    const email = JSON.parse(String(send?.init?.body));
    expect(email).toMatchObject({ to: ["team@example.test"], reply_to: "anna@example.test", subject: "Demo request from Anna Muster (Muster AG)" });
    expect(email.text).toContain("We would like to try a drawing.");
  });
  it("escapes the message in the HTML email", async () => {
    const s = services();
    await handleContact(post({ ...form, message: "<script>alert(1)</script> hello" }), env, s.fetcher);
    expect(JSON.parse(String(s.calls[1]?.init?.body)).html).not.toContain("<script>");
  });
  it("refuses a form with missing fields, and names them", async () => {
    const s = services();
    const res = await handleContact(post({ ...form, name: " ", email: "nope" }), env, s.fetcher);
    expect(res.status).toBe(400);
    expect((await res.json()).fields).toEqual(expect.arrayContaining(["name", "email"]));
    expect(s.calls).toHaveLength(0);
  });
  it("refuses a failed spam check without sending", async () => {
    const s = services({ captcha: false });
    expect((await handleContact(post(form), env, s.fetcher)).status).toBe(403);
    expect(s.calls).toHaveLength(1);
  });
  it("reports a Resend failure", async () => {
    expect((await handleContact(post(form), env, services({ send: 500 }).fetcher)).status).toBe(502);
  });
  it("answers not configured without its settings", async () => {
    expect((await handleContact(post(form), {}, services().fetcher)).status).toBe(503);
  });
  it("skips the spam check when Turnstile has no secret (previews)", async () => {
    const s = services();
    const { TURNSTILE_SECRET_KEY: _, ...preview } = env;
    expect((await handleContact(post(form), preview, s.fetcher)).status).toBe(200);
    expect(s.calls.map((c) => c.url)).toEqual(["https://api.resend.com/emails"]);
  });
  it("answers a filled hidden field as sent, and sends nothing", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    const res = await onRequestPost({ request: post({ ...form, website: "spam.example" }), env });
    expect(res.status).toBe(200);
    expect(fetchSpy).not.toHaveBeenCalled();
    fetchSpy.mockRestore();
  });
});

describe("contact form check", () => {
  it("names the fields to correct", () => {
    expect(contactErrors({ name: "", email: "x", message: "short" })).toEqual(["name", "email", "message"]);
    expect(contactErrors({ name: "A", email: "a@b.ch", message: "Long enough message" })).toEqual([]);
  });
});
