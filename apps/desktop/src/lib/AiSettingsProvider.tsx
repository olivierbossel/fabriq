import { emptySettings, parseSettings, type AiSettings } from "@timbr/ai";
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { AiSettingsContext } from "./ai-settings";
import { platform } from "./platform";
import { keysTouched, settingsApplied, settingsTouched } from "./workspace/events";

const NAME = "ai";

/**
 * AI settings loaded once from the platform and shared: a route set on Settings › AI models (for example after a
 * download) is seen at once by drawing intake and the library.
 */
export function AiSettingsProvider({ children }: { children: ReactNode }) {
  const [settings, setSettings] = useState<AiSettings>(emptySettings);
  const [keys, setKeys] = useState<Record<string, boolean>>({});
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const latest = useRef(settings);

  useEffect(() => {
    let live = true;
    const load = async () => {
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
    };
    void load();
    const stop = settingsApplied.on(() => void load());
    return () => {
      live = false;
      stop();
    };
  }, []);

  const update = useCallback(async (change: (s: AiSettings) => AiSettings) => {
    const next = change(latest.current);
    latest.current = next;
    setSettings(next);
    try {
      await platform.writeSettings(NAME, next);
      setError(null);
      settingsTouched.emit();
    } catch (e) {
      setError(String(e));
    }
  }, []);

  const setKey = useCallback(async (providerId: string, key: string | null) => {
    if (key === null) await platform.deleteSecret(providerId);
    else await platform.setSecret(providerId, key);
    setKeys((k) => ({ ...k, [providerId]: key !== null }));
    keysTouched.emit();
  }, []);

  const value = useMemo(() => ({ settings, keys, loaded, error, update, setKey }), [settings, keys, loaded, error, update, setKey]);
  return <AiSettingsContext.Provider value={value}>{children}</AiSettingsContext.Provider>;
}
