/**
 * Visit statistics with PostHog, only after the visitor's consent. Nothing is loaded, set or sent before "Accept";
 * "Refuse" is kept as well, so the question is asked once. The footer's "Cookie settings" asks again.
 */
export const CONSENT_KEY = "fabriq.consent";
export const ASK_AGAIN = "fabriq:consent";
export type Choice = "accepted" | "refused";

export function storedChoice(): Choice | null {
  try {
    const v = localStorage.getItem(CONSENT_KEY);
    return v === "accepted" || v === "refused" ? v : null;
  } catch {
    return null;
  }
}

export function storeChoice(choice: Choice) {
  try { localStorage.setItem(CONSENT_KEY, choice); } catch { /* storage unavailable: asked again next time */ }
}

type PostHog = typeof import("posthog-js").default;
let loaded: Promise<PostHog> | null = null;

/** Starts PostHog (EU cloud): page views only, no session recording, no autocapture of clicks. */
export function startAnalytics(key: string, host: string): Promise<PostHog> {
  loaded ??= import("posthog-js").then(({ default: posthog }) => {
    posthog.init(key, {
      api_host: host,
      person_profiles: "identified_only",
      persistence: "localStorage",
      capture_pageview: true,
      capture_pageleave: true,
      autocapture: false,
      disable_session_recording: true,
      disable_surveys: true,
      respect_dnt: true,
    });
    return posthog;
  });
  return loaded;
}

/** Stops PostHog and removes what it stored, after a visitor withdraws consent. */
export async function stopAnalytics() {
  if (loaded) (await loaded).opt_out_capturing();
  try {
    for (const k of Object.keys(localStorage)) if (k.startsWith("ph_")) localStorage.removeItem(k);
  } catch { /* nothing stored */ }
}
