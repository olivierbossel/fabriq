import type { CompanyProfile, AnyDesignInput } from "@timbr/engine";
import { useEffect, useMemo, useState } from "react";
import { useAiSettings } from "../ai-settings";
import { similarJobs } from "./rank";
import { embeddingRoute, useLibraryJobs, vectorSimilarities } from "./service";

/**
 * Reviewed past jobs similar to a design, by structure and, when an embedding model is routed, by meaning of `text`.
 * Informational only: nothing here feeds the engine.
 */
export function useSimilarJobs(o: { design: AnyDesignInput | null; text: string; profile: CompanyProfile; exclude?: string }) {
  const { jobs } = useLibraryJobs();
  const ai = useAiSettings();
  const route = useMemo(() => (ai.loaded ? embeddingRoute(ai.settings, (id) => !!ai.keys[id]) : null), [ai.loaded, ai.settings, ai.keys]);
  const [vectors, setVectors] = useState<Map<string, number> | undefined>(undefined);
  const [vectorError, setVectorError] = useState(false);
  const hasReviewed = !!jobs?.some((j) => j.status === "reviewed");

  useEffect(() => {
    setVectors(undefined);
    setVectorError(false);
    if (!route || !o.text.trim() || !hasReviewed) return;
    let live = true;
    const timer = setTimeout(async () => {
      try {
        const v = await vectorSimilarities(route, o.text);
        if (live) setVectors(v);
      } catch {
        if (live) setVectorError(true);
      }
    }, 600);
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [route, o.text, hasReviewed]);

  const ranked = useMemo(() => {
    if (!jobs) return undefined;
    return similarJobs({ jobs, design: o.design, vectors, profile: o.profile, exclude: o.exclude ? new Set([o.exclude]) : undefined });
  }, [jobs, o.design, vectors, o.profile, o.exclude]);
  const loading = jobs === undefined || (!!route && !vectors && !vectorError && !!o.text.trim() && hasReviewed);
  return { ranked, loading, model: route && vectors ? route.model : null };
}
