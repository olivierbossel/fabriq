/** The logo: the app icon's blueprint tile (`public/favicon.png`, 128 px). Decorative: the name stands beside it. */
export function BrandMark() {
  return <img src="/favicon.png" alt="" width={28} height={28} draggable={false} data-slot="brand-mark" className="size-7 shrink-0" />;
}
