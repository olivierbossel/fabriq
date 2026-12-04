/**
 * Resolves a CSS colour (a token such as `var(--highlight)`, or a `color-mix()`) to `#rrggbb`, for code that cannot read
 * CSS variables (three.js materials). The browser computes the colour; a 1×1 canvas turns any colour space into sRGB.
 */
export function resolveCssColor(css: string, fallback: string, scope: Element = document.documentElement): string {
  try {
    const probe = document.createElement("span");
    probe.style.color = css;
    probe.style.display = "none";
    scope.appendChild(probe);
    const computed = getComputedStyle(probe).color;
    probe.remove();
    const ctx = document.createElement("canvas").getContext("2d", { willReadFrequently: true });
    if (!ctx || !computed) return fallback;
    ctx.fillStyle = fallback;
    ctx.fillStyle = computed;
    ctx.fillRect(0, 0, 1, 1);
    const [r, g, b] = ctx.getImageData(0, 0, 1, 1).data;
    return `#${[r, g, b].map((v) => (v ?? 0).toString(16).padStart(2, "0")).join("")}`;
  } catch {
    return fallback;
  }
}
