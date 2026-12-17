/**
 * Makes the splash screen's images (`public/splash/01.webp` … `80.webp`) from the sheets of drawn F's, 5 × 4 a sheet:
 *
 *   node scripts/splash-images.mjs ../../assets/logo-sprites
 *
 * Each F becomes its blue ink on a transparent ground, twice the sheet's size, and all are laid on the same spot (by the
 * frame they share), so that nothing but the drawing changes from one to the next. Needs ImageMagick (`magick`).
 */
import { execFileSync } from "node:child_process";
import { mkdirSync, readdirSync, rmSync } from "node:fs";
import { join } from "node:path";

const K = 2; // enlarged: the sheets are drawn small for a high-density screen
const SHEET = { w: 1536 * K, h: 1024 * K };
const CELLS = { x: [72, 365, 658, 945, 1240], y: [25, 278, 522, 770] };
/** An F with a margin for its longest strokes, and how far from the cell's usual place it is looked for. */
const F = { w: 252 * K, h: 248 * K, margin: 9 * K };
const SEARCH = 12 * K;
const INK = "0,75,196";

const [from = "../../assets/logo-sprites", to = "public/splash"] = process.argv.slice(2);
const magick = (args, input) => execFileSync("magick", args, { input, maxBuffer: 1 << 28 });

/** The ink's opacity: from the red channel, 0 in the blue and full on the paper (its grain is left out). */
const sheets = readdirSync(from).filter((f) => f.endsWith(".png")).sort().map((f) => magick([
  join(from, f), "-channel", "R", "-separate", "-negate", "-filter", "Lanczos", "-resize", `${SHEET.w}x${SHEET.h}!`, "-level", "7%,90%", "-sigmoidal-contrast", "4x50%", "-depth", "8", "gray:-",
]));

const cells = sheets.flatMap((sheet) => CELLS.y.flatMap((y) => CELLS.x.map((x) => ({ sheet, x: x * K - F.margin, y: y * K - F.margin }))));
const at = (c, px, py) => (px < 0 || py < 0 || px >= SHEET.w || py >= SHEET.h ? 0 : c.sheet[py * SHEET.w + px]);

// The frame: what is ink in almost every F. Each is moved to fit it best; twice, as the frame gets sharper once they are.
for (let pass = 0; pass < 2; pass++) {
  const sum = new Float32Array(F.w * F.h);
  for (const c of cells) for (let y = 0; y < F.h; y++) for (let x = 0; x < F.w; x++) sum[y * F.w + x] += at(c, c.x + x, c.y + y) / 255 / cells.length;
  const frame = [];
  for (let y = 0; y < F.h; y += 2) for (let x = 0; x < F.w; x += 2) {
    // The top and left beams, and the paper on their outer side, set the place.
    if (y < 30 * K || x < 34 * K) frame.push([x, y, sum[y * F.w + x]]);
  }
  for (const c of cells) {
    let best = { e: Infinity, dx: 0, dy: 0 };
    for (let dy = -SEARCH; dy <= SEARCH; dy++) for (let dx = -SEARCH; dx <= SEARCH; dx++) {
      let e = 0;
      for (const [x, y, v] of frame) e += (at(c, c.x + dx + x, c.y + dy + y) / 255 - v) ** 2;
      if (e < best.e) best = { e, dx, dy };
    }
    c.x += best.dx;
    c.y += best.dy;
  }
}

rmSync(to, { recursive: true, force: true });
mkdirSync(to, { recursive: true });
cells.forEach((c, i) => {
  const alpha = Buffer.alloc(F.w * F.h);
  for (let y = 0; y < F.h; y++) for (let x = 0; x < F.w; x++) alpha[y * F.w + x] = at(c, c.x + x, c.y + y);
  const out = join(to, `${String(i + 1).padStart(2, "0")}.webp`);
  magick(["-size", `${F.w}x${F.h}`, "-depth", "8", "gray:-", "-background", `rgb(${INK})`, "-alpha", "shape", "-quality", "60", "-define", "webp:alpha-quality=60", "-define", "webp:method=6", out], alpha);
});
console.log(`${cells.length} images of ${F.w} × ${F.h} px in ${to}`);
