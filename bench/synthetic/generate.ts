/**
 * Synthetic benchmark drawings: a joinery drawing (front elevation with dimension chains, side view for the depth,
 * title block) drawn as SVG from a known design, then rasterised to PNG or printed to PDF with headless Chrome.
 *
 *   node bench/synthetic/generate.ts            # writes bench/drawings/<name>.(png|pdf) and <name>.expected.json
 *   CHROME=/path/to/chrome node bench/synthetic/generate.ts
 *
 * These drawings are clean and computer-made. They test the pipeline, not a model's skill on real scans.
 */
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { deriveParts, sampleSwissWorkshop, type DesignV1Input, type ResolvedCabinet } from "@timbr/engine";
import { sections } from "../src/score.ts";

const here = dirname(fileURLToPath(import.meta.url));
const out = join(here, "..", "drawings");

interface Sample {
  name: string;
  title: string;
  format: "png" | "pdf";
  /** Which sizes the drawing states; the expected design gives exactly those. */
  showColumnWidths: boolean;
  showSectionHeights: boolean;
  design: DesignV1Input;
}

export const SAMPLES: Sample[] = [
  {
    name: "synthetic-sideboard",
    title: "Sideboard",
    format: "png",
    showColumnWidths: true,
    showSectionHeights: false,
    design: {
      schemaVersion: 1,
      cabinets: [{
        id: "c1", name: "Sideboard", width: 1800, height: 850, depth: 450,
        columns: [
          { width: 600, sections: [{ kind: "door", door: "left", shelves: 1 }] },
          { width: 524, sections: [{ kind: "drawers", drawers: 4 }] },
          { width: 600, sections: [{ kind: "door", door: "right", shelves: 1 }] },
        ],
      }],
    },
  },
  {
    name: "synthetic-wardrobe",
    title: "Wardrobe",
    format: "png",
    showColumnWidths: false,
    showSectionHeights: true,
    design: {
      schemaVersion: 1,
      cabinets: [{
        id: "c1", name: "Wardrobe", width: 1000, height: 2200, depth: 600,
        columns: [
          { sections: [{ kind: "door", door: "left", shelves: 4 }] },
          { sections: [{ kind: "drawers", drawers: 3, height: 600 }, { kind: "door", door: "right", shelves: 2 }] },
        ],
      }],
    },
  },
  {
    name: "synthetic-wall-unit",
    title: "Living-room wall unit",
    format: "pdf",
    showColumnWidths: false,
    showSectionHeights: true,
    design: {
      schemaVersion: 1,
      cabinets: [{
        id: "c1", name: "Living-room wall unit", width: 2400, height: 2000, depth: 420,
        columns: [
          { sections: [{ kind: "door", door: "double", shelves: 1, height: 720 }, { kind: "open", shelves: 2 }] },
          { sections: [{ kind: "drawers", drawers: 3, height: 720 }, { kind: "open", shelves: 2 }] },
          { sections: [{ kind: "door", door: "double", shelves: 1, height: 720 }, { kind: "open", shelves: 2 }] },
        ],
      }],
    },
  },
];

const fmt = (v: number) => (Math.round(v * 10) / 10).toString();

/** SVG of one cabinet: front elevation and side view, in mm-based user units scaled to the page. */
export function drawingSvg(c: ResolvedCabinet, sample: Sample, doorGap: number): string {
  const pageW = 1600;
  const pageH = 1130;
  const margin = { left: 150, top: 150, right: 130, bottom: 210 };
  const sideGap = 220;
  const availW = pageW - margin.left - margin.right - sideGap;
  const availH = pageH - margin.top - margin.bottom;
  const s = Math.min(availW / (c.width + c.depth), availH / c.height);
  const X = (x: number) => margin.left + x * s;
  const Y = (z: number) => margin.top + (c.height - z) * s;
  const t = c.thickness;
  const el: string[] = [];
  const line = (x1: number, y1: number, x2: number, y2: number, cls = "l") => el.push(`<line class="${cls}" x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}"/>`);
  const rect = (x: number, z: number, w: number, h: number, cls = "l") =>
    el.push(`<rect class="${cls}" x="${X(x).toFixed(1)}" y="${Y(z + h).toFixed(1)}" width="${(w * s).toFixed(1)}" height="${(h * s).toFixed(1)}"/>`);
  const text = (x: number, y: number, v: string, rotate = false, anchor = "middle", cls = "d") =>
    el.push(`<text class="${cls}" x="${x.toFixed(1)}" y="${y.toFixed(1)}" text-anchor="${anchor}"${rotate ? ` transform="rotate(-90 ${x.toFixed(1)} ${y.toFixed(1)})"` : ""}>${v}</text>`);

  // Horizontal dimension between page x1 and x2 at page y, value in mm.
  const hdim = (x1: number, x2: number, y: number, value: number, ext: [number, number]) => {
    line(x1, ext[0], x1, y + 8, "e");
    line(x2, ext[1], x2, y + 8, "e");
    line(x1, y, x2, y, "m");
    line(x1 - 6, y + 6, x1 + 6, y - 6, "m");
    line(x2 - 6, y + 6, x2 + 6, y - 6, "m");
    text((x1 + x2) / 2, y - 7, fmt(value));
  };
  const vdim = (y1: number, y2: number, x: number, value: number, ext: [number, number]) => {
    line(ext[0], y1, x - 8, y1, "e");
    line(ext[1], y2, x - 8, y2, "e");
    line(x, y1, x, y2, "m");
    line(x - 6, y1 + 6, x + 6, y1 - 6, "m");
    line(x - 6, y2 + 6, x + 6, y2 - 6, "m");
    text(x - 8, (y1 + y2) / 2, fmt(value), true);
  };

  // Carcass.
  rect(0, c.baseHeight, t, c.carcassHeight);
  rect(c.width - t, c.baseHeight, t, c.carcassHeight);
  rect(t, c.height - t, c.width - 2 * t, t);
  rect(t, c.baseHeight, c.width - 2 * t, t);
  if (c.baseHeight > 0) rect(30, 0, c.width - 60, c.baseHeight);
  for (const col of c.columns.slice(1)) rect(col.x - t, c.baseHeight + t, t, c.carcassHeight - 2 * t);

  const g = doorGap;
  for (const col of c.columns) {
    sections(col).forEach((sec, k) => {
      if (k > 0) rect(col.x, sec.z - t, col.width, t);
      const x0 = col.x;
      const z0 = sec.z;
      if (sec.kind === "open" || sec.kind === "door") {
        for (let i = 1; i <= sec.shelves; i++) {
          const z = z0 + (sec.height * i) / (sec.shelves + 1);
          line(X(x0 + 10), Y(z), X(x0 + col.width - 10), Y(z), "h");
        }
      }
      if (sec.kind === "door") {
        const leaves = sec.door === "double" ? 2 : 1;
        const lw = (col.width + 2 * t - (leaves + 1) * g) / leaves;
        for (let i = 0; i < leaves; i++) {
          const lx = x0 - t + g + i * (lw + g);
          const lz = z0 - t + g;
          const lh = sec.height + 2 * t - 2 * g;
          // Unfilled, so the shelves behind the door show as hidden (dashed) lines.
          rect(lx, lz, lw, lh, "l");
          // Swing lines: the apex points to the hinge side.
          const hingeLeft = leaves === 2 ? i === 0 : sec.door === "left";
          const hx = hingeLeft ? lx : lx + lw;
          const ox = hingeLeft ? lx + lw : lx;
          line(X(ox), Y(lz), X(hx), Y(lz + lh / 2), "w");
          line(X(hx), Y(lz + lh / 2), X(ox), Y(lz + lh), "w");
          const handleX = hingeLeft ? lx + lw - 40 : lx + 40;
          line(X(handleX), Y(lz + lh / 2 - 80), X(handleX), Y(lz + lh / 2 + 80), "k");
        }
      }
      if (sec.kind === "drawers") {
        const n = sec.drawers ?? 1;
        const fh = (sec.height + 2 * t - (n + 1) * g) / n;
        for (let i = 0; i < n; i++) {
          const fz = z0 - t + g + i * (fh + g);
          rect(x0 - t + g, fz, col.width + 2 * t - 2 * g, fh, "f");
          line(X(x0 + col.width / 2 - 80), Y(fz + fh - 40), X(x0 + col.width / 2 + 80), Y(fz + fh - 40), "k");
        }
      }
    });
  }

  // Dimensions: overall width on top, overall height on the left.
  hdim(X(0), X(c.width), Y(c.height) - 70, c.width, [Y(c.height) - 10, Y(c.height) - 10]);
  vdim(Y(c.height), Y(0), X(0) - 80, c.height, [X(0) - 10, X(0) - 10]);
  if (c.baseHeight > 0) vdim(Y(c.baseHeight), Y(0), X(0) - 40, c.baseHeight, [X(0) - 10, X(0) - 10]);
  if (sample.showColumnWidths) {
    for (const col of c.columns) hdim(X(col.x), X(col.x + col.width), Y(0) + 50, col.width, [Y(c.baseHeight) + 4, Y(c.baseHeight) + 4]);
    text(X(c.width / 2), Y(0) + 85, "clear widths between boards", false, "middle", "n");
  }
  if (sample.showSectionHeights) {
    const col = c.columns[c.columns.length - 1]!;
    const right = X(c.width);
    sections(col).forEach((sec, k) => {
      const given = sample.design.cabinets[0]!.columns[c.columns.length - 1]!.sections[k]!.height;
      if (given !== undefined) vdim(Y(sec.z + sec.height), Y(sec.z), right + 60, sec.height, [right + 10, right + 10]);
    });
    const first = sections(col).find((_, k) => sample.design.cabinets[0]!.columns[c.columns.length - 1]!.sections[k]!.height !== undefined);
    if (first) text(right + 75, Y(first.z + first.height / 2) + 40, "clear height", false, "start", "n");
  }

  // Side view for the depth.
  const sx = X(c.width) + sideGap;
  const SX = (d: number) => sx + d * s;
  el.push(`<rect class="l" x="${SX(0).toFixed(1)}" y="${Y(c.height).toFixed(1)}" width="${(c.depth * s).toFixed(1)}" height="${(c.height * s).toFixed(1)}"/>`);
  if (c.baseHeight > 0) line(SX(0), Y(c.baseHeight), SX(c.depth), Y(c.baseHeight));
  hdim(SX(0), SX(c.depth), Y(0) + 50, c.depth, [Y(0) + 4, Y(0) + 4]);
  text(SX(c.depth / 2), Y(c.height) - 20, "Side view", false, "middle", "n");
  text(X(c.width / 2), Y(c.height) - 110, "Front view", false, "middle", "n");

  // Title block.
  const tb = pageH - 120;
  el.push(`<rect class="l" x="${margin.left - 100}" y="${tb}" width="${pageW - margin.left - margin.right + 200}" height="90"/>`);
  text(margin.left - 80, tb + 38, sample.title, false, "start", "t");
  text(margin.left - 80, tb + 70, "Synthetic test drawing (timbr benchmark) · all dimensions in mm · outside dimensions", false, "start", "n");

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${pageW}" height="${pageH}" viewBox="0 0 ${pageW} ${pageH}">
<style>
.l{fill:none;stroke:#222;stroke-width:2}
.f{fill:#fff;stroke:#222;stroke-width:2}
.h{stroke:#555;stroke-width:1.5;stroke-dasharray:10 6}
.w{stroke:#666;stroke-width:1.2;stroke-dasharray:8 6}
.k{stroke:#222;stroke-width:4;stroke-linecap:round}
.e{stroke:#666;stroke-width:1}
.m{stroke:#333;stroke-width:1.3}
text{font-family:Helvetica,Arial,sans-serif;fill:#111}
.d{font-size:22px}
.n{font-size:18px;fill:#444}
.t{font-size:28px;font-weight:bold}
</style>
<rect width="100%" height="100%" fill="#fff"/>
${el.join("\n")}
</svg>`;
}

function chrome(): string {
  const candidates = [
    process.env.CHROME,
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    "/usr/bin/google-chrome",
    "/usr/bin/chromium",
    "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
  ].filter((x): x is string => !!x);
  const found = candidates.find((p) => existsSync(p));
  if (!found) throw new Error("Chrome not found: set CHROME to the Chrome or Chromium executable");
  return found;
}

function main() {
  mkdirSync(out, { recursive: true });
  const work = join(tmpdir(), `timbr-synthetic-${process.pid}`);
  mkdirSync(work, { recursive: true });
  const bin = chrome();
  for (const sample of SAMPLES) {
    const r = deriveParts(sample.design, sampleSwissWorkshop);
    const svg = drawingSvg(r.cabinets[0]!, sample, sampleSwissWorkshop.construction.doorGap ?? 3);
    const html = join(work, `${sample.name}.html`);
    writeFileSync(html, `<!doctype html><html><head><style>@page{size:1600px 1130px;margin:0}html,body{margin:0;overflow:hidden}svg{display:block}</style></head><body>${svg}</body></html>`);
    const target = join(out, `${sample.name}.${sample.format}`);
    const args = ["--headless", "--disable-gpu", "--hide-scrollbars", "--no-pdf-header-footer"];
    if (sample.format === "png") execFileSync(bin, [...args, `--screenshot=${target}`, "--window-size=1600,1130", `file://${html}`], { stdio: "ignore" });
    else execFileSync(bin, [...args, `--print-to-pdf=${target}`, `file://${html}`], { stdio: "ignore" });
    writeFileSync(join(out, `${sample.name}.expected.json`), JSON.stringify(sample.design, null, 2) + "\n");
    console.log(`${target}`);
  }
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) main();
