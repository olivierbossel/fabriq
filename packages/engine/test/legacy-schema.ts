import { z } from "zod";
import { CabinetSchema, DesignSchema, type Design } from "../src/design.ts";
import { migrateDesign } from "../src/migrate.ts";
import { fasciasOf, fillersOf, frontEdges, topBand } from "../src/trims.ts";
import type { DesignV1Input } from "../src/design-v1.ts";

/** The version 2 design as the engines before trims read it: fillers and fascia on the cabinets. */
export const LegacyDesignSchema = DesignSchema.omit({ trims: true }).extend({
  cabinets: z.array(CabinetSchema.extend({
    fillers: z.object({ left: z.number().positive().optional(), right: z.number().positive().optional() }).optional(),
    fascia: z.object({ height: z.number().positive(), span: z.number().int().min(1).optional() }).optional(),
  })).min(1),
});

/** A design with its trims put back on the cabinets, as the engines before trims had them. */
export function lowerTrims(d: Design): Design {
  if (!d.trims?.length) return d;
  const edges = frontEdges(d);
  const cabinets = d.cabinets.map((c, i) => {
    const out: Record<string, unknown> = { ...c };
    const f = fillersOf(d, c.id);
    if (f.left || f.right) out.fillers = { ...(f.left ? { left: f.left } : {}), ...(f.right ? { right: f.right } : {}) };
    const fascia = fasciasOf(d).find((t) => t.from === c.id);
    if (fascia) {
      const band = topBand(edges, i).map((k) => d.cabinets[k]!.id);
      const span = band.indexOf(fascia.to ?? c.id) - band.indexOf(c.id) + 1;
      out.fascia = span > 1 ? { height: fascia.height, span } : { height: fascia.height };
    }
    return out;
  });
  const { trims: _, ...rest } = d;
  return { ...rest, cabinets } as Design;
}

/** Version 1 → 2 as the engines before trims migrated it. */
export const legacyMigrateDesign = (d: DesignV1Input): Design => lowerTrims(migrateDesign(d));
