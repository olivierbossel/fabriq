import { operationCounts, type MachiningProgram, type Operation } from "@timbr/engine";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useI18n, type Messages } from "../i18n";
import { mm } from "../lib/format";

/**
 * The machining of one parts-list line: one drawing per program (hand), seen from the inner face with Y up, the
 * other face's operations dashed and the edge bores drawn from their edge. Positions are the engine's, the same ones
 * the machine files hold.
 */
export function MachiningPreview({ partLabel, programs, onClose }: { partLabel: string | null; programs: MachiningProgram[]; onClose: () => void }) {
  const { t, intl } = useI18n();
  const p = t.machining.preview;
  const machined = programs.filter((g) => g.operations.length > 0);
  return (
    <Dialog open={partLabel !== null} onOpenChange={(o) => !o && onClose()}>
      <DialogContent closeLabel={p.close}
        className="flex max-h-[calc(100vh-3rem)] w-[min(60rem,calc(100vw-3rem))] max-w-none! flex-col gap-0 overflow-hidden p-0 sm:max-w-none">
        <DialogHeader className="border-b px-6 pt-4 pb-3 pr-12">
          <DialogTitle>{partLabel ? p.title(partLabel) : ""}</DialogTitle>
          <DialogDescription className="text-xs">{p.frame}. {p.edges}.</DialogDescription>
        </DialogHeader>
        <div className="min-h-0 flex-1 overflow-auto bg-canvas px-6 py-4">
          {machined.length === 0 ? (
            <p className="text-sm text-muted-foreground">{p.none}</p>
          ) : machined.map((g) => {
            const c = operationCounts(g.operations);
            return (
              <figure key={g.variant} className="mb-4 last:mb-0">
                <figcaption className="mb-1.5 flex flex-wrap justify-between gap-x-4 text-xs text-muted-foreground">
                  <span><span className="font-semibold text-foreground">{p.hand(`${g.partId}${g.variant}`, g.quantity)}</span> · {mm(g.length, intl)} × {mm(g.width, intl)} × {g.thickness} mm</span>
                  <span>{p.counts(c.holes, c.hingeCups, c.grooves)}</span>
                </figcaption>
                <ProgramDrawing t={t} program={g} />
              </figure>
            );
          })}
        </div>
        <div className="flex flex-col gap-2 border-t px-6 py-3">
          <Legend t={t} />
          <p className="rounded-md bg-warn-soft px-2.5 py-1.5 text-xs text-warn-foreground">{p.note}</p>
        </div>
      </DialogContent>
    </Dialog>
  );
}

const STROKE = { vectorEffect: "non-scaling-stroke" } as const;

function describe(t: Messages, o: Operation): string {
  if (o.kind === "groove") return `${t.machining.purpose[`groove_${o.purpose}`]} · ${o.width} × ${o.depth} mm`;
  if (o.kind === "cutout") return `${t.machining.purpose[o.purpose]} · ${o.shape === "round" ? `Ø ${o.width}` : `${o.width} × ${o.height}`} mm · X ${o.x} Y ${o.y}`;
  return `${t.machining.purpose[o.purpose]} · Ø ${o.diameter} × ${o.depth} mm · X ${o.x} Y ${o.y}${o.side === "top" || o.side === "bottom" ? "" : ` Z ${o.z}`}`;
}

/** The piece outline in its own frame (Y up), every operation on it. */
function ProgramDrawing({ t, program }: { t: Messages; program: MachiningProgram }) {
  const { length: L, width: W } = program;
  const m = Math.max(L, W) * 0.03;
  const rMin = Math.max(L, W) / 180;
  // Y up: draw at (x, W - y).
  const Y = (y: number) => W - y;
  return (
    <svg viewBox={`${-m} ${-m} ${L + 2 * m} ${W + 2 * m}`} className="block max-h-[min(22rem,45vh)] w-full" role="img" aria-label={`${program.partId}${program.variant} ${L} × ${W} mm`}>
      <rect x={0} y={0} width={L} height={W} fill="var(--color-canvas)" stroke="var(--color-drawing)" strokeWidth={1.25} style={STROKE} />
      {program.operations.map((o, i) => {
        const title = <title>{describe(t, o)}</title>;
        if (o.kind === "groove") {
          return (
            <line key={i} x1={o.x1} y1={Y(o.y1)} x2={o.x2} y2={Y(o.y2)} stroke="var(--color-warn-foreground)" strokeWidth={Math.max(o.width, rMin)} strokeOpacity={0.55}
              strokeDasharray={o.side === "bottom" ? `${rMin * 3} ${rMin * 2}` : undefined}>{title}</line>
          );
        }
        if (o.kind === "cutout") {
          return o.shape === "round"
            ? <circle key={i} cx={o.x} cy={Y(o.y)} r={o.width / 2} fill="var(--color-canvas)" stroke="var(--color-drawing)" strokeWidth={1.25} style={STROKE}>{title}</circle>
            : <rect key={i} x={o.x - o.width / 2} y={Y(o.y + o.height / 2)} width={o.width} height={o.height} fill="var(--color-canvas)" stroke="var(--color-drawing)" strokeWidth={1.25} style={STROKE}>{title}</rect>;
        }
        if (o.side === "top" || o.side === "bottom") {
          const r = Math.max(o.diameter / 2, rMin);
          return o.side === "top"
            ? <circle key={i} cx={o.x} cy={Y(o.y)} r={r} fill="var(--color-primary)" fillOpacity={o.purpose === "hinge_cup" ? 0.35 : 1} stroke="var(--color-primary)" strokeWidth={1} style={STROKE}>{title}</circle>
            : <circle key={i} cx={o.x} cy={Y(o.y)} r={r} fill="none" stroke="var(--color-muted-foreground)" strokeWidth={1.25} strokeDasharray="3 2" style={STROKE}>{title}</circle>;
        }
        const d = o.depth;
        const [x1, y1, x2, y2] = o.side === "x0" ? [0, o.y, d, o.y] : o.side === "xL" ? [L, o.y, L - d, o.y] : o.side === "y0" ? [o.x, 0, o.x, d] : [o.x, W, o.x, W - d];
        return <line key={i} x1={x1} y1={Y(y1)} x2={x2} y2={Y(y2)} stroke="var(--color-dimension)" strokeWidth={Math.max(o.diameter, rMin)} strokeLinecap="butt">{title}</line>;
      })}
    </svg>
  );
}

function Legend({ t }: { t: Messages }) {
  const l = t.machining.preview.legend;
  const item = "inline-flex items-center gap-1.5";
  return (
    <ul className="flex flex-wrap gap-x-4 gap-y-1 text-2xs text-muted-foreground">
      <li className={item}><svg width="10" height="10" aria-hidden><circle cx="5" cy="5" r="4" fill="var(--color-primary)" /></svg>{l.bore}</li>
      <li className={item}><svg width="10" height="10" aria-hidden><circle cx="5" cy="5" r="4" fill="none" stroke="var(--color-muted-foreground)" strokeDasharray="2 1.5" /></svg>{l.other}</li>
      <li className={item}><svg width="14" height="10" aria-hidden><rect x="0" y="3" width="14" height="4" fill="var(--color-dimension)" /></svg>{l.edge}</li>
      <li className={item}><svg width="14" height="10" aria-hidden><rect x="0" y="3.5" width="14" height="3" fill="var(--color-warn-foreground)" fillOpacity={0.55} /></svg>{l.groove}</li>
    </ul>
  );
}
