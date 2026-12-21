import { useEffect, useRef, useState, type SubmitEvent } from "react";
import { Check, Send } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { contactErrors, type ContactField } from "@/lib/contact";

export interface ContactLabels {
  name: string; workshop: string; email: string; message: string; messageHint: string; demo: string;
  send: string; sending: string; sent: string; sendAnother: string; privacy: string;
  errors: { name: string; email: string; message: string; captcha: string; server: string };
}

interface Props {
  lang: string;
  labels: ContactLabels;
  /** Cloudflare Turnstile's site key; without it (local preview, tests) no spam check is shown. */
  siteKey: string | undefined;
  privacyHref: string;
  /** Ticked when the page was opened from "Book a demo". */
  demoFirst?: boolean;
}

declare global {
  interface Window {
    turnstile?: { render: (el: HTMLElement, o: Record<string, unknown>) => string; reset: (id?: string) => void };
    onTurnstileReady?: () => void;
  }
}

type Status = "idle" | "sending" | "sent" | "failed";

export default function ContactForm({ lang, labels, siteKey, privacyHref, demoFirst = false }: Props) {
  const [status, setStatus] = useState<Status>("idle");
  const [errors, setErrors] = useState<ContactField[]>([]);
  const [problem, setProblem] = useState<string | null>(null);
  const [demo, setDemo] = useState(demoFirst);
  const [token, setToken] = useState("");
  const widget = useRef<HTMLDivElement>(null);
  const widgetId = useRef<string | null>(null);
  const form = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (location.hash === "#demo") setDemo(true);
  }, []);

  // The spam check, loaded only on this page and only when the site has a key.
  useEffect(() => {
    if (!siteKey || !widget.current) return;
    const render = () => {
      if (!window.turnstile || !widget.current || widgetId.current) return;
      widgetId.current = window.turnstile.render(widget.current, {
        sitekey: siteKey, language: lang, appearance: "interaction-only",
        callback: (t: string) => setToken(t), "expired-callback": () => setToken(""),
      });
    };
    if (window.turnstile) render();
    else {
      window.onTurnstileReady = render;
      const s = document.createElement("script");
      s.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit&onload=onTurnstileReady";
      s.async = true;
      document.head.append(s);
    }
  }, [siteKey, lang]);

  async function submit(e: SubmitEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    const input = {
      name: String(data.get("name") ?? ""),
      workshop: String(data.get("workshop") ?? ""),
      email: String(data.get("email") ?? ""),
      message: String(data.get("message") ?? ""),
      website: String(data.get("website") ?? ""),
      demo,
      lang: lang as "en",
      token,
    };
    const wrong = contactErrors(input);
    setErrors(wrong);
    setProblem(null);
    if (wrong.length) {
      form.current?.querySelector<HTMLElement>(`[name="${wrong[0]}"]`)?.focus();
      return;
    }
    if (siteKey && !token) { setProblem(labels.errors.captcha); return; }
    setStatus("sending");
    try {
      const res = await fetch("/api/contact", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(input) });
      if (!res.ok) throw new Error(String(res.status));
      setStatus("sent");
    } catch {
      setStatus("failed");
      setProblem(labels.errors.server);
      if (widgetId.current) window.turnstile?.reset(widgetId.current);
      setToken("");
    }
  }

  if (status === "sent") {
    return (
      <div role="status" className="grid justify-items-start gap-4 rounded-xl border border-border bg-card p-6 shadow-plate">
        <span className="grid size-9 place-items-center rounded-full bg-primary-soft text-primary-ink"><Check aria-hidden="true" className="size-5" /></span>
        <p className="text-base font-medium">{labels.sent}</p>
        <Button variant="outline" onClick={() => { setStatus("idle"); setErrors([]); }}>{labels.sendAnother}</Button>
      </div>
    );
  }

  const field = (name: ContactField) => ({
    "aria-invalid": errors.includes(name) || undefined,
    "aria-describedby": errors.includes(name) ? `${name}-error` : undefined,
  });
  const error = (name: ContactField) => errors.includes(name) && (
    <p id={`${name}-error`} className="text-sm font-medium text-destructive">{labels.errors[name]}</p>
  );

  return (
    <form ref={form} method="post" onSubmit={submit} noValidate className="grid gap-5 rounded-xl border border-border bg-card p-6 shadow-plate sm:p-8">
      <div className="grid gap-5 sm:grid-cols-2">
        <div className="grid gap-2">
          <Label htmlFor="name">{labels.name}</Label>
          <Input id="name" name="name" autoComplete="name" required {...field("name")} />
          {error("name")}
        </div>
        <div className="grid gap-2">
          <Label htmlFor="workshop">{labels.workshop}</Label>
          <Input id="workshop" name="workshop" autoComplete="organization" />
        </div>
      </div>
      <div className="grid gap-2">
        <Label htmlFor="email">{labels.email}</Label>
        <Input id="email" name="email" type="email" autoComplete="email" inputMode="email" required {...field("email")} />
        {error("email")}
      </div>
      <div className="grid gap-2">
        <Label htmlFor="message">{labels.message}</Label>
        <Textarea id="message" name="message" rows={6} placeholder={labels.messageHint} required className="min-h-36" {...field("message")} />
        {error("message")}
      </div>
      <div className="hidden" aria-hidden="true">
        <label>Website <input name="website" tabIndex={-1} autoComplete="off" /></label>
      </div>
      <div className="flex items-center gap-3">
        <Checkbox id="demo-wanted" checked={demo} onCheckedChange={(v) => setDemo(v === true)} />
        <Label htmlFor="demo-wanted" className="font-medium">{labels.demo}</Label>
      </div>
      <div ref={widget} />
      {problem && <p role="alert" className="rounded-md border border-destructive/40 bg-destructive/5 px-3.5 py-2.5 text-sm text-destructive">{problem}</p>}
      <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
        <Button type="submit" size="lg" disabled={status === "sending"}>
          <Send aria-hidden="true" />
          {status === "sending" ? labels.sending : labels.send}
        </Button>
        <p className="text-sm text-muted-foreground">
          <a href={privacyHref} className="underline">{labels.privacy}</a>
        </p>
      </div>
    </form>
  );
}
