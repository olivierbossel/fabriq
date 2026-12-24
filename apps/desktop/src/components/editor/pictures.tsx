import type { ReactNode } from "react";

/**
 * Small line drawings of the editor's option cards, in the elevation's own technique: a carcass in Drawing, fronts on a
 * Muted fill, dashed swing lines pointing at the handle's side, handles as short round-capped strokes. 64 × 44 units.
 */
export type PictureName =
  | "hinged_left" | "hinged_right" | "double" | "panel" | "lift_up" | "drop_down" | "glass_door" | "glass_pair"
  | "overlay" | "inset"
  | "runner_standard" | "runner_soft_close" | "runner_push"
  | "base_plinth" | "base_open" | "base_feet" | "base_none"
  | "rail_fixed" | "rail_fold_down" | "rail_pull_out"
  | "top_board" | "top_none" | "top_level" | "top_slope_left" | "top_slope_right"
  | "back_inset" | "back_overlay" | "back_none" | "back_rear" | "back_middle" | "back_front" | "back_panel"
  | "shelf_adjustable" | "shelf_fixed" | "shelf_glass" | "shelf_half" | "pullout"
  | "drawers_1" | "drawers_2" | "drawers_3"
  | "niches_2" | "niches_3"
  | "hole_round" | "hole_rect"
  | "handle_bar" | "handle_knob" | "handle_edge" | "handle_push" | "handle_predrill" | "handle_none"
  | "width_proportional" | "width_last"
  | "piece_fronts" | "piece_carcass" | "piece_set"
  | "depth_front" | "depth_back" | "depth_set"
  | "tpl_wardrobe" | "tpl_bookcase" | "tpl_tv_unit" | "tpl_desk" | "tpl_sideboard" | "tpl_free_form";

const line = "stroke-drawing";
const dim = "stroke-dimension";

/** The carcass box of a front view. */
const Box = ({ x = 12, y = 4, w = 40, h = 36 }: { x?: number; y?: number; w?: number; h?: number }) => (
  <rect x={x} y={y} width={w} height={h} rx={1} className={`${line} fill-card`} strokeWidth={1.4} />
);
const Front = ({ x, y, w, h, glass = false }: { x: number; y: number; w: number; h: number; glass?: boolean }) => (
  <g>
    <rect x={x} y={y} width={w} height={h} rx={0.8} className={`${line} ${glass ? "fill-card" : "fill-muted"}`} strokeWidth={1.2} />
    {glass && <path d={`M${x + w * 0.25} ${y + h * 0.7} L${x + w * 0.6} ${y + h * 0.25} M${x + w * 0.45} ${y + h * 0.8} L${x + w * 0.75} ${y + h * 0.4}`} className={dim} strokeWidth={1} />}
  </g>
);
const Swing = ({ d }: { d: string }) => <path d={d} fill="none" className={dim} strokeWidth={0.9} strokeDasharray="3 2" />;
const Handle = ({ x1, y1, x2, y2 }: { x1: number; y1: number; x2: number; y2: number }) => (
  <line x1={x1} y1={y1} x2={x2} y2={y2} className={line} strokeWidth={2} strokeLinecap="round" />
);
const Shelf = ({ y, x1 = 14, x2 = 50, dash }: { y: number; x1?: number; x2?: number; dash?: string }) => (
  <line x1={x1} x2={x2} y1={y} y2={y} className={line} strokeWidth={dash ? 1.2 : 2} strokeDasharray={dash} />
);
/** A side section: front to the left, back to the right. */
const Section = ({ children }: { children?: ReactNode }) => (
  <g>
    <rect x={16} y={4} width={32} height={36} rx={1} className={`${line} fill-card`} strokeWidth={1.4} />
    {children}
  </g>
);

/** Two cabinets seen from above under the wall line: the deep one front flush, the shallow one with its back at `y`. */
function TopView({ y }: { y: number }) {
  return (
    <>
      <line x1={4} x2={60} y1={6} y2={6} className={dim} strokeWidth={2} />
      <rect x={8} y={8} width={22} height={30} className={`${line} fill-card`} strokeWidth={1.2} />
      <rect x={33} y={y} width={22} height={18} className={`${line} fill-muted`} strokeWidth={1.2} />
      <line x1={4} x2={60} y1={38} y2={38} className={dim} strokeWidth={0.8} strokeDasharray="2 2" />
    </>
  );
}

/** A cabinet from the side, its door to the left, over a plinth board at `x`. */
const PieceView = ({ x }: { x: number }) => (
  <>
    <rect x={20} y={4} width={34} height={26} rx={1} className={`${line} fill-card`} strokeWidth={1.4} />
    <rect x={15} y={4} width={5} height={26} className={`${line} fill-muted`} strokeWidth={1.2} />
    <rect x={x} y={31.5} width={5} height={8.5} className="stroke-highlight fill-primary-soft" strokeWidth={1.4} />
    <line x1={8} x2={58} y1={41.5} y2={41.5} className={dim} strokeWidth={0.8} />
  </>
);

const PICTURES: Record<PictureName, () => ReactNode> = {
  piece_fronts: () => <PieceView x={15} />,
  piece_carcass: () => <PieceView x={20} />,
  piece_set: () => <PieceView x={30} />,
  // Seen from above: the wall at the top, a deep cabinet on the left and the one placed on the right.
  depth_front: () => <TopView y={20} />,
  depth_back: () => <TopView y={8} />,
  depth_set: () => <><TopView y={14} /><path d="M58 38 V32 M56 38 h4 M56 32 h4" className={dim} strokeWidth={1} /></>,
  hinged_left: () => <><Box /><Front x={13.5} y={5.5} w={37} h={33} /><Swing d="M14 6 L50 22 L14 38" /><Handle x1={46} y1={18} x2={46} y2={26} /></>,
  hinged_right: () => <><Box /><Front x={13.5} y={5.5} w={37} h={33} /><Swing d="M50 6 L14 22 L50 38" /><Handle x1={18} y1={18} x2={18} y2={26} /></>,
  double: () => <><Box /><Front x={13.5} y={5.5} w={18} h={33} /><Front x={32.5} y={5.5} w={18} h={33} /><Handle x1={28.5} y1={18} x2={28.5} y2={26} /><Handle x1={35.5} y1={18} x2={35.5} y2={26} /></>,
  panel: () => <><Box /><Front x={13.5} y={5.5} w={37} h={33} /></>,
  lift_up: () => <><Box /><Front x={13.5} y={5.5} w={37} h={33} /><Swing d="M14 6 L32 38 L50 6" /><Handle x1={26} y1={34} x2={38} y2={34} /></>,
  drop_down: () => <><Box /><Front x={13.5} y={5.5} w={37} h={33} /><Swing d="M14 38 L32 6 L50 38" /><Handle x1={26} y1={10} x2={38} y2={10} /></>,
  glass_door: () => <><Box /><Front x={13.5} y={5.5} w={37} h={33} glass /><Handle x1={46} y1={18} x2={46} y2={26} /></>,
  glass_pair: () => <><Box /><Front x={13.5} y={5.5} w={18} h={33} glass /><Front x={32.5} y={5.5} w={18} h={33} glass /></>,
  overlay: () => <Section><rect x={11} y={3} width={5} height={38} className={`${line} fill-muted`} strokeWidth={1.2} /></Section>,
  inset: () => <Section><rect x={17} y={5.5} width={5} height={33} className={`${line} fill-muted`} strokeWidth={1.2} /></Section>,
  runner_standard: () => <><Box y={10} h={24} /><Front x={13.5} y={11.5} w={37} h={21} /><line x1={6} x2={58} y1={36} y2={36} className={dim} strokeWidth={1.2} /><circle cx={20} cy={36} r={1.6} className={`${line} fill-card`} /><circle cx={44} cy={36} r={1.6} className={`${line} fill-card`} /></>,
  runner_soft_close: () => <><Box y={10} h={24} /><Front x={13.5} y={11.5} w={37} h={21} /><path d="M8 38 C20 38 22 36 32 36 L56 36" fill="none" className={dim} strokeWidth={1.2} /><path d="M50 33 L56 36 L50 39" fill="none" className={line} strokeWidth={1.2} /></>,
  runner_push: () => <><Box y={10} h={24} /><Front x={13.5} y={11.5} w={37} h={21} /><path d="M32 22 m-4 0 a4 4 0 1 0 8 0 a4 4 0 1 0 -8 0" fill="none" className={line} strokeWidth={1.2} /><path d="M32 18 v8" className={line} strokeWidth={1.2} /></>,
  base_plinth: () => <><Box y={4} h={30} /><rect x={14} y={34} width={36} height={6} className={`${line} fill-muted`} strokeWidth={1.2} /></>,
  base_open: () => <><Box y={4} h={30} /><rect x={14} y={34} width={36} height={6} className={`${dim} fill-none`} strokeWidth={1} strokeDasharray="2 2" /></>,
  base_feet: () => <><Box y={4} h={30} /><rect x={15} y={34} width={4} height={6} className={`${line} fill-muted`} strokeWidth={1.2} /><rect x={45} y={34} width={4} height={6} className={`${line} fill-muted`} strokeWidth={1.2} /></>,
  base_none: () => <><Box y={4} h={36} /><line x1={6} x2={58} y1={40} y2={40} className={dim} strokeWidth={1} /></>,
  rail_fixed: () => <><Box /><line x1={16} x2={48} y1={12} y2={12} className={line} strokeWidth={2.4} strokeLinecap="round" /><path d="M26 12 l-3 6 h6 z M38 12 l-3 6 h6 z" className={`${dim} fill-none`} strokeWidth={1} /></>,
  rail_fold_down: () => <><Box /><line x1={16} x2={48} y1={22} y2={22} className={line} strokeWidth={2.4} strokeLinecap="round" /><path d="M16 22 L14 8 M48 22 L50 8" className={line} strokeWidth={1.2} /><Swing d="M32 22 C36 14 40 12 46 10" /></>,
  rail_pull_out: () => <><Section><line x1={14} x2={44} y1={12} y2={12} className={line} strokeWidth={2.4} strokeLinecap="round" /><path d="M8 12 h4 m-2 -2 l-2 2 l2 2" className={line} strokeWidth={1.2} fill="none" /></Section></>,
  top_board: () => <><rect x={10} y={4} width={44} height={5} className={`${line} fill-muted`} strokeWidth={1.2} /><rect x={12} y={9} width={40} height={31} className={`${line} fill-card`} strokeWidth={1.4} /></>,
  top_none: () => <><path d="M12 6 V40 H52 V6" className={`${line} fill-card`} strokeWidth={1.4} /></>,
  top_level: () => <><path d="M12 40 V8 H52 V40 Z" className={`${line} fill-card`} strokeWidth={1.4} /><line x1={12} x2={52} y1={12} y2={12} className={line} strokeWidth={1.2} /></>,
  top_slope_left: () => <><path d="M12 40 V20 L52 6 V40 Z" className={`${line} fill-card`} strokeWidth={1.4} /><line x1={12} x2={52} y1={24} y2={10} className={line} strokeWidth={1.2} /></>,
  top_slope_right: () => <><path d="M12 40 V6 L52 20 V40 Z" className={`${line} fill-card`} strokeWidth={1.4} /><line x1={12} x2={52} y1={10} y2={24} className={line} strokeWidth={1.2} /></>,
  back_inset: () => <Section><line x1={44} x2={44} y1={5} y2={39} className={line} strokeWidth={1.6} /></Section>,
  back_overlay: () => <Section><rect x={48} y={4} width={3} height={36} className={`${line} fill-muted`} strokeWidth={1.2} /></Section>,
  back_none: () => <Section><line x1={48} x2={48} y1={4} y2={40} className={dim} strokeWidth={1} strokeDasharray="2 2" /></Section>,
  back_rear: () => <Section><line x1={45} x2={45} y1={5} y2={39} className={line} strokeWidth={2} /></Section>,
  back_middle: () => <Section><line x1={32} x2={32} y1={5} y2={39} className={line} strokeWidth={2} /></Section>,
  back_front: () => <Section><line x1={19} x2={19} y1={5} y2={39} className={line} strokeWidth={2} /></Section>,
  back_panel: () => <><Box /><g className="fill-dimension">{[0, 1, 2, 3].flatMap((i) => [0, 1, 2, 3, 4].map((j) => <circle key={`${i}${j}`} cx={18 + j * 7} cy={10 + i * 8} r={0.9} />))}</g></>,
  shelf_adjustable: () => <><Box /><Shelf y={22} /><g className="fill-dimension">{[10, 16, 28, 34].map((y) => <circle key={y} cx={15.5} cy={y} r={0.9} />)}</g></>,
  shelf_fixed: () => <><Box /><rect x={13} y={20.5} width={38} height={3} className={`${line} fill-muted`} strokeWidth={1} /></>,
  shelf_glass: () => <><Box /><Shelf y={22} dash="2 2" /></>,
  shelf_half: () => <Section><line x1={32} x2={47} y1={22} y2={22} className={line} strokeWidth={2} /></Section>,
  pullout: () => <><Box /><Shelf y={26} /><path d="M30 18 v6 m-3 -3 l3 3 l3 -3" className={line} strokeWidth={1.2} fill="none" /></>,
  drawers_1: () => <><Box y={12} h={20} /><Front x={13.5} y={13.5} w={37} h={17} /><Handle x1={27} y1={18} x2={37} y2={18} /></>,
  drawers_2: () => <><Box /><Front x={13.5} y={5.5} w={37} h={16} /><Front x={13.5} y={22.5} w={37} h={16} /><Handle x1={27} y1={10} x2={37} y2={10} /><Handle x1={27} y1={27} x2={37} y2={27} /></>,
  drawers_3: () => <><Box /><Front x={13.5} y={5.5} w={37} h={10.3} /><Front x={13.5} y={16.8} w={37} h={10.3} /><Front x={13.5} y={28.1} w={37} h={10.4} />{[9, 20, 31.5].map((y) => <Handle key={y} x1={27} y1={y} x2={37} y2={y} />)}</>,
  niches_2: () => <><Box /><rect x={30.5} y={5} width={3} height={34} className={`${line} fill-muted`} strokeWidth={1} /></>,
  niches_3: () => <><Box /><rect x={24} y={5} width={3} height={34} className={`${line} fill-muted`} strokeWidth={1} /><rect x={37} y={5} width={3} height={34} className={`${line} fill-muted`} strokeWidth={1} /></>,
  hole_round: () => <><Box /><circle cx={32} cy={22} r={6} className={`${line} fill-none`} strokeWidth={1.4} /></>,
  hole_rect: () => <><Box /><rect x={24} y={17} width={16} height={10} rx={1} className={`${line} fill-none`} strokeWidth={1.4} /></>,
  handle_bar: () => <><rect x={14} y={4} width={36} height={36} rx={1} className={`${line} fill-muted`} strokeWidth={1.2} /><path d="M26 22 h12" className={line} strokeWidth={2.6} strokeLinecap="round" /></>,
  handle_knob: () => <><rect x={14} y={4} width={36} height={36} rx={1} className={`${line} fill-muted`} strokeWidth={1.2} /><circle cx={32} cy={22} r={3} className={`${line} fill-card`} strokeWidth={1.6} /></>,
  handle_edge: () => <><rect x={14} y={4} width={36} height={36} rx={1} className={`${line} fill-muted`} strokeWidth={1.2} /><path d="M20 6 h24" className={line} strokeWidth={3} strokeLinecap="round" /></>,
  handle_push: () => <><rect x={14} y={4} width={36} height={36} rx={1} className={`${line} fill-muted`} strokeWidth={1.2} /><path d="M32 16 v12 m-4 -4 l4 4 l4 -4" className={line} strokeWidth={1.4} fill="none" /></>,
  handle_predrill: () => <><rect x={14} y={4} width={36} height={36} rx={1} className={`${line} fill-muted`} strokeWidth={1.2} /><circle cx={26} cy={22} r={1.5} className={`${line} fill-card`} /><circle cx={38} cy={22} r={1.5} className={`${line} fill-card`} /></>,
  handle_none: () => <><rect x={14} y={4} width={36} height={36} rx={1} className={`${line} fill-muted`} strokeWidth={1.2} /></>,
  width_proportional: () => <><rect x={6} y={8} width={52} height={28} rx={1} className={`${line} fill-card`} strokeWidth={1.4} /><line x1={23} x2={23} y1={8} y2={36} className={line} strokeWidth={1.2} /><line x1={40} x2={40} y1={8} y2={36} className={line} strokeWidth={1.2} /><path d="M10 40 h44" className={dim} strokeWidth={1} /><path d="M14.5 22 h0 M31.5 22 h0 M49 22 h0" className={line} strokeWidth={4} strokeLinecap="round" /></>,
  width_last: () => <><rect x={6} y={8} width={52} height={28} rx={1} className={`${line} fill-card`} strokeWidth={1.4} /><line x1={20} x2={20} y1={8} y2={36} className={line} strokeWidth={1.2} /><line x1={34} x2={34} y1={8} y2={36} className={line} strokeWidth={1.2} /><path d="M38 22 h16 m-3 -3 l3 3 l-3 3" className={line} strokeWidth={1.4} fill="none" /></>,
  tpl_wardrobe: () => <><rect x={14} y={2} width={36} height={40} rx={1} className={`${line} fill-card`} strokeWidth={1.4} /><line x1={32} x2={32} y1={2} y2={42} className={line} strokeWidth={1.2} /><line x1={16} x2={30} y1={10} y2={10} className={line} strokeWidth={2} strokeLinecap="round" /><Shelf y={20} x1={34} x2={48} /><Shelf y={28} x1={34} x2={48} /></>,
  tpl_bookcase: () => <><rect x={14} y={2} width={36} height={40} rx={1} className={`${line} fill-card`} strokeWidth={1.4} /><line x1={32} x2={32} y1={2} y2={42} className={line} strokeWidth={1.2} />{[10, 18, 26, 34].map((y) => <g key={y}><Shelf y={y} x1={15} x2={31} /><Shelf y={y} x1={33} x2={49} /></g>)}</>,
  tpl_tv_unit: () => <><rect x={4} y={20} width={56} height={16} rx={1} className={`${line} fill-card`} strokeWidth={1.4} /><Front x={5} y={21} w={17} h={14} /><Front x={42} y={21} w={17} h={14} /><Shelf y={28} x1={23} x2={41} dash="2 2" /><path d="M8 36 v3 M56 36 v3" className={line} strokeWidth={1.4} /></>,
  tpl_desk: () => <><rect x={4} y={14} width={56} height={3} className={`${line} fill-muted`} strokeWidth={1.2} /><rect x={5} y={17} width={16} height={24} className={`${line} fill-card`} strokeWidth={1.4} /><Front x={6} y={18} w={14} h={7} /><Front x={6} y={26} w={14} h={7} /><Front x={6} y={34} w={14} h={6} /><line x1={58} x2={58} y1={17} y2={41} className={line} strokeWidth={1.4} /></>,
  tpl_sideboard: () => <><rect x={4} y={12} width={56} height={24} rx={1} className={`${line} fill-card`} strokeWidth={1.4} /><Front x={5} y={13} w={17} h={22} /><Front x={23.5} y={13} w={17} h={10.5} /><Front x={23.5} y={24.5} w={17} h={10.5} /><Front x={42} y={13} w={17} h={22} glass /><rect x={6} y={36} width={52} height={4} className={`${line} fill-muted`} strokeWidth={1} /></>,
  tpl_free_form: () => <><Box /><line x1={32} x2={32} y1={4} y2={40} className={line} strokeWidth={1.2} /></>,
};

/** One option card's drawing. */
export function Picture({ name, className }: { name: PictureName; className?: string }) {
  return (
    <svg viewBox="0 0 64 44" aria-hidden="true" className={className} strokeLinejoin="round">
      {PICTURES[name]()}
    </svg>
  );
}
