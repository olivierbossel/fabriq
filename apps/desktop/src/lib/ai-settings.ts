import { emptySettings, parseSettings, type AiSettings } from "@timbr/ai";
import { useCallback, useEffect, useRef, useState } from "react";
import { platform } from "./platform";

const NAME = "ai";

/** AI settings (no secrets) loaded from and saved to the platform, plus which providers have a stored key. */
export function useAiSettings() {
  const [settings, setSettings] = useState<AiSettings>(emptySettings);
  const [keys, setKeys] = useState<Record<string, boolean>>({});
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const latest = useRef(settings);

  useEffect(() => {
    let live = true;
    (async () => {
      try {
        const s = parseSettings(await platform.readSettings(NAME));
        const k = await platform.secretStatus(s.providers.map((p) => p.id));
        if (!live) return;
        latest.current = s;
        setSettings(s);
        setKeys(k);
      } catch (e) {
        if (live) setError(String(e));
      } finally {
        if (live) setLoaded(true);
      }
    })();
    return () => {
      live = false;
    };
  }, []);

  /** Applies a change and saves it. */
  const update = useCallback(async (change: (s: AiSettings) => AiSettings) => {
    const next = change(latest.current);
    latest.current = next;
    setSettings(next);
    try {
      await platform.writeSettings(NAME, next);
      setError(null);
    } catch (e) {
      setError(String(e));
    }
  }, []);

  const setKey = useCallback(async (providerId: string, key: string | null) => {
    if (key === null) await platform.deleteSecret(providerId);
    else await platform.setSecret(providerId, key);
    setKeys((k) => ({ ...k, [providerId]: key !== null }));
  }, []);

  return { settings, keys, loaded, error, update, setKey };
}

export const newId = () => Math.random().toString(36).slice(2, 10);
