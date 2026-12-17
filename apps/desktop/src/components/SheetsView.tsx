import { materialKey, type Board, type BoardNesting, type NestedSheet, type NestingResult, type PartLine } from "@timbr/engine";
import { ListOrdered } from "lucide-react";
import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Toggle } from "@/components/ui/toggle";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import { useI18n } from "../i18n";
import { limitCost, sawingText } from "../lib/cutting";
import { area, mm, pct } from "../lib/format";
import { boardUsage, sheetGroups } from "../lib/nesting";
import { decorNames } from "../lib/textures/decor";
import { useTexturesVersion } from "../lib/textures/service";
import { arrowIn, besideArrow, FALLBACK_COLOR, inkOn, PAST_CUT, sheetFill, type FlatFill } from "../lib/textures/flat";
import { Chip } from "./Chip";
import { useGrainFills } from "./GrainFill";
import { TexturesToggle } from "./TexturesToggle";
import { flatTextureOf } from "./useFlat";

const ALL = "__all";

/**
 * The cutting plan on the canvas (DESIGN.md: Sheets): per board a heading and its sheets drawn to scale, pieces in the
 * board's decor colour with their part ids, reusable offcuts dashed, identical consecutive sheets once with their
 * count. Pointing at a piece lights its part line, and the reverse. Floating controls: the board shown, Cut order, Sawing.
 */
export function SheetsView({ nesting, parts, boards, activePart, onHoverPart, pending, caption = true, controls, textures, onTextures }: {
  nesting: NestingResult | null | undefined;
  parts: readonly PartLine[];
  boards: readonly Board[];
  activePart: string | null;
  onHoverPart: (id: string | null) => void;
  /** The plan of the current design is being computed: the one shown is the previous plan. */
  pending: boolean;
  /** The kerf and trim caption at the bottom (the screen has its own note while the design is invalid). */
  caption?: boolean;
  /** More controls beside Cut order. */
  controls?: ReactNode;
  /** The pieces in the texture of their sheet, with its grain. */
  textures: boolean;
  onTextures: (on: boolean) => void;
}) {
  const { t, intl } = useI18n();
  const fig = (v: number) => new Intl.NumberFormat(intl, { maximumFractionDigits: 1, useGrouping: false }).format(v);
  const [board, setBoard] = useState<string>(ALL);
  const [cuts, setCuts] = useState(false);
  useTexturesVersion();
  const decorName = decorNames(t);
  const all = nesting?.boards ?? [];
  const shown = all.filter((b) => board === ALL || materialKey(b) === board);
  const boardOf = (id: string) => boards.find((b) => b.id === id);

  let body;
  if (!nesting) body = <p className="px-1 text-xs text-muted-foreground" role="status">{t.sheets.optimising}</p>;
  else if (all.length === 0) body = <p className="px-1 text-xs text-muted-foreground">{t.sheets.none}</p>;
  else {
    body = (
      <div className={cn("grid gap-6 transition-opacity", pending && "opacity-50")} aria-busy={pending || undefined}>
        {caption && <p className="-mb-3 text-2xs text-muted-foreground">{t.sheets.caption(fig(nesting.kerf), fig(all[0]?.trim ?? 0))}</p>}
        {(shown.length ? shown : all).map((b) => (
          <BoardSheets key={materialKey(b)} nb={b} board={boardOf(b.boardId)} parts={parts} kerf={nesting.kerf}
            activePart={activePart} onHoverPart={onHoverPart} cuts={cuts} textures={textures} />
        ))}
      </div>
    );
  }

  return (
    <>
      <div className="absolute inset-0 overflow-auto px-4 pt-16 pb-10" aria-label={t.sheets.aria(all.reduce((s, b) => s + b.sheets.length, 0))} role="region">
        {body}
      </div>
      {nesting && all.length > 0 && (
        <div className="floating absolute top-3 right-3 flex items-center gap-1 p-1">
          {all.length > 1 && (
            <Select value={shown.length ? board : ALL} onValueChange={setBoard}>
              <SelectTrigger size="sm" aria-label={t.sheets.board} className="min-w-0 border-0 shadow-none dark:bg-transparent"><SelectValue /></SelectTrigger>
              <SelectContent align="end">
                <SelectItem value={ALL}>{t.sheets.allBoards}</SelectItem>
                {all.map((b) => {
                  const bd = boardOf(b.boardId);
                  return (
                    <SelectItem key={materialKey(b)} value={materialKey(b)}>
                      <Chip color={bd?.color} textureId={b.decor} />{bd?.supplierRef ?? b.boardId} · {bd?.thickness}{b.decor && ` · ${decorName(b.decor)}`}
                    </SelectItem>
                  );
                })}
              </SelectContent>
            </Select>
          )}
          <TexturesToggle on={textures} onChange={onTextures} labelClass="hidden @[640px]/canvas:inline" />
          <Tooltip>
            <TooltipTrigger asChild>
              <Toggle size="sm" pressed={cuts} onPressedChange={setCuts} aria-label={t.sheets.cutOrder} className="gap-1.5 px-2 text-xs aria-pressed:bg-primary-soft aria-pressed:text-primary">
                <ListOrdered /><span className="hidden @[560px]/canvas:inline">{t.sheets.cutOrder}</span>
              </Toggle>
            </TooltipTrigger>
            <TooltipContent>{t.sheets.cutOrderHint}</TooltipContent>
          </Tooltip>
          {controls}
        </div>
      )}
      {pending && nesting && (
        <p className="floating absolute bottom-3 left-1/2 -translate-x-1/2 px-3 py-1.5 text-xs text-foreground" role="status">{t.sheets.optimising}</p>
      )}
    </>
  );
}

function BoardSheets({ nb, board, parts, kerf, activePart, onHoverPart, cuts, textures }: {
  nb: BoardNesting;
  board: Board | undefined;
  parts: readonly PartLine[];
  kerf: number;
  activePart: string | null;
  onHoverPart: (id: string | null) => void;
  cuts: boolean;
  textures: boolean;
}) {
  const { t, intl } = useI18n();
  const groups = sheetGroups(nb);
  const cost = limitCost(nb);
  useTexturesVersion();
  const decor = nb.decor && decorNames(t)(nb.decor);
  const notPlaced = [...new Set(nb.unplaced.map((u) => u.partId))].map((id) => `${id} (${nb.unplaced.filter((u) => u.partId === id).length})`);
  return (
    <section aria-label={[board?.supplierRef ?? nb.boardId, board?.name ?? "", decor].filter((x) => x !== undefined).join(" · ")} className="grid gap-3">
      <header className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs">
        <Chip color={board?.color} textureId={nb.decor} size="legend" />
        <span className="font-semibold">{board?.supplierRef ?? nb.boardId} · {board?.thickness ?? ""}</span>
        {decor && <span>{decor}</span>}
        <span className="min-w-0 truncate text-muted-foreground">{board?.name}</span>
        <span className="flex-1" />
        <span className="text-muted-foreground">
          {t.boards.sheets(nb.sheets.length)}
          {cost > 0 && <span className="font-medium text-foreground"> ({t.cutting.cost(cost)})</span>}
          {" · "}{sawingText(t, nb)} · {t.sheets.used(pct(boardUsage(nb), intl))}
          {nb.offcutArea > 0 && <> · {t.sheets.offcuts(area(nb.offcutArea, intl))}</>}
        </span>
      </header>
      {notPlaced.length > 0 && <p className="text-xs font-medium text-block-foreground">{t.sheets.notPlaced(notPlaced.join(", "))}</p>}
      <ul className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,300px),1fr))] gap-x-4 gap-y-5">
        {groups.map((g) => (
          <li key={g.first} className="grid content-start gap-1.5">
            <SheetDrawing sheet={g.sheet} nb={nb} color={board?.color ?? FALLBACK_COLOR} flat={textures ? sheetFill(board, nb.decor, flatTextureOf) : null} parts={parts} kerf={kerf}
              activePart={activePart} onHoverPart={onHoverPart} cuts={cuts} />
            <p className="flex items-baseline gap-1.5 text-xs">
              <span className="font-semibold">{g.count > 1 ? t.sheets.sheetRange(g.first, g.first + g.count - 1) : t.sheets.sheet(g.first)}</span>
              {g.count > 1 && <span className="rounded-full bg-muted px-1.5 text-2xs leading-5 text-muted-foreground">× {g.count}</span>}
              <span className="text-muted-foreground">· {pct(g.sheet.usage, intl)} · {t.sheets.pieces(g.sheet.placements.length)}</span>
            </p>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** One sheet to scale in SVG: the raw sheet, the trim, the pieces, the offcuts and (on demand) the numbered cuts. */
function SheetDrawing({ sheet, nb, color, flat, parts, kerf, activePart, onHoverPart, cuts }: {
  sheet: NestedSheet;
  nb: BoardNesting;
  color: string;
  /** The texture and grain of the sheet, when they are shown. */
  flat: FlatFill | null;
  parts: readonly PartLine[];
  kerf: number;
  activePart: string | null;
  onHoverPart: (id: string | null) => void;
  cuts: boolean;
}) {
  const { t, intl } = useI18n();
  const ref = useRef<HTMLDivElement>(null);
  const [w, setW] = useState(0);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => e && setW(e.contentRect.width));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const L = nb.sheetLength;
  const W = nb.sheetWidth;
  /** Millimetres per screen pixel: text and strokes are sized in pixels. */
  const k = w > 0 ? L / w : 1;
  // The texture runs over the whole sheet: the pieces are cut out of it.
  const grain = useGrainFills({ scale: 1, px: k });
  const fill: Partial<ReturnType<typeof grain.fill>> = flat ? grain.fill(flat) : { fill: color };
  // Over a texture or grain lines the names sit on a plate, which is the same in both themes as the decor is.
  const plated = fill["data-fill"] === "texture" || fill["data-fill"] === "lines";
  const ink = plated ? "#1f2322" : inkOn(color);
  const fig = (v: number) => new Intl.NumberFormat(intl, { maximumFractionDigits: 1, useGrouping: false }).format(v);
  const role = (id: string) => {
    const p = parts.find((x) => x.id === id);
    return p ? t.role[p.role] : "";
  };
  const font = 11 * k;
  const small = 9.5 * k;

  return (
    <div ref={ref} className="w-full">
      <svg viewBox={`0 0 ${L} ${W}`} className="block h-auto w-full overflow-visible" role="img"
        aria-label={`${t.sheets.pieces(sheet.placements.length)}, ${pct(sheet.usage, intl)}`}>
        <rect x={0} y={0} width={L} height={W} className="fill-card stroke-drawing" strokeWidth={1.2 * k} />
        {nb.trim > 0 && (
          <rect x={nb.trim} y={nb.trim} width={L - 2 * nb.trim} height={W - 2 * nb.trim} className="fill-none stroke-scale" strokeWidth={k} strokeDasharray={`${4 * k} ${3 * k}`} />
        )}
        {sheet.offcuts.map((o, i) => {
          // The label along the offcut's longer screen side, shortened (size only) or left out when it does not fit.
          const full = `${t.sheets.offcut} ${fig(o.length)} × ${fig(o.width)}`;
          const dims = `${fig(o.length)} × ${fig(o.width)}`;
          const fits = (text: string, along: number, across: number) => along >= text.length * 5.4 + 10 && across >= 16;
          const wPx = o.length / k;
          const hPx = o.width / k;
          const vertical = hPx > wPx;
          const [along, across] = vertical ? [hPx, wPx] : [wPx, hPx];
          const label = fits(full, along, across) ? full : fits(dims, along, across) ? dims : null;
          const cx = o.x + o.length / 2;
          const cy = o.y + o.width / 2;
          return (
            <g key={`o${i}`}>
              <rect x={o.x} y={o.y} width={o.length} height={o.width} className="fill-muted stroke-dimension" strokeWidth={k} strokeDasharray={`${5 * k} ${3 * k}`} />
              {label && (
                <text x={cx} y={cy} textAnchor="middle" dominantBaseline="central" className="fill-dimension" fontSize={small}
                  transform={vertical ? `rotate(-90 ${cx} ${cy})` : undefined}>{label}</text>
              )}
            </g>
          );
        })}
        {sheet.placements.map((p) => {
          const on = activePart === p.partId;
          const pw = p.length / k;
          const ph = p.width / k;
          const label = `${p.rotated ? "↻ " : ""}${p.partId}`;
          const size = `${fig(p.rotated ? p.width : p.length)} × ${fig(p.rotated ? p.length : p.width)}`;
          const showId = pw >= 24 && ph >= 13;
          const showSize = pw >= size.length * 5.6 + 8 && ph >= (plated ? 46 : 30); // room for the grain around the plate
          const plate = Math.min(pw - 2, Math.max(label.length * 7, showSize ? size.length * 5.6 : 0) + 8);
          // The name moves out of the arrow's way; on a piece too small for both, the name stays.
          const shift = cuts ? PAST_CUT : 0;
          const arrow = flat?.grain && flat.arrow ? arrowIn({ x: 0, y: 0, w: pw, h: ph }, flat.grain, shift) : null;
          const clear = arrow && showId ? besideArrow({ w: pw, h: ph }, { w: plate, h: showSize ? 29 : 15 }, arrow) : { dx: 0, dy: 0 };
          const nx = p.x + p.length / 2 + (clear?.dx ?? 0) * k;
          const ny = p.y + p.width / 2 + (clear?.dy ?? 0) * k;
          return (
            <g key={`${p.partId}#${p.copy}`} onMouseEnter={() => onHoverPart(p.partId)} onMouseLeave={() => onHoverPart(null)} className="cursor-default"
              data-tip={`${p.partId} ${role(p.partId)} · ${size}${p.rotated ? ` · ${t.sheets.turned}` : ""}`}>
              <rect x={p.x} y={p.y} width={p.length} height={p.width} {...fill} className="stroke-chip-border" strokeWidth={k} />
              {on && <rect x={p.x} y={p.y} width={p.length} height={p.width} className="fill-primary-soft stroke-highlight" fillOpacity={0.75} strokeWidth={2.2 * k} />}
              {plated && showId && !on && (
                <rect x={nx - (plate / 2) * k} y={ny - (showSize ? 15 : 7.5) * k} width={plate * k} height={(showSize ? 29 : 15) * k} rx={3 * k} fill="#ffffff" fillOpacity={0.88} pointerEvents="none" />
              )}
              {flat && clear && grain.arrow(flat, { x: p.x, y: p.y, w: p.length, h: p.width }, shift)}
              {showId && (
                <text x={nx} y={ny - (showSize ? font * 0.6 : 0)} data-name textAnchor="middle" dominantBaseline="central"
                  fontSize={font} fontWeight={600} fill={on ? "var(--primary-ink)" : ink}>{label}</text>
              )}
              {showId && showSize && (
                <text x={nx} y={ny + font * 0.75} textAnchor="middle" dominantBaseline="central"
                  fontSize={small} fill={on ? "var(--primary-ink)" : ink} fillOpacity={0.8}>{size}</text>
              )}
            </g>
          );
        })}
        {flat && grain.defs()}
        {cuts && sheet.cuts.map((c, i) => {
          const mid = c.pos + kerf / 2;
          const [x1, y1, x2, y2] = c.axis === "y" ? [c.from, mid, c.to, mid] : [mid, c.from, mid, c.to];
          const r = 7 * k;
          const cx = c.axis === "y" ? c.from + r * 1.4 : mid;
          const cy = c.axis === "y" ? mid : c.from + r * 1.4;
          return (
            <g key={`c${i}`} className="pointer-events-none">
              <line x1={x1} y1={y1} x2={x2} y2={y2} className="stroke-drawing" strokeWidth={1.2 * k} strokeDasharray={`${6 * k} ${3 * k}`} />
              <circle cx={cx} cy={cy} r={r} className="fill-card stroke-drawing" strokeWidth={k} />
              <text x={cx} y={cy} textAnchor="middle" dominantBaseline="central" fontSize={8.5 * k} fontWeight={600} className="fill-foreground">{i + 1}</text>
            </g>
          );
        })}
      </svg>
      <span className="sr-only">{sheet.placements.map((p) => `${p.partId} ${mm(p.length, intl)} × ${mm(p.width, intl)}`).join(", ")}</span>
    </div>
  );
}
