/**
 * The logo in the window's header: the F drawn as a cupboard, without the name, in ink blue on the light theme and plain
 * white on the dark one (`public/logo-*.png`, 123 × 128 px, one flat colour each, from `assets/fabriq-app-icon.png`).
 * Both are in the page and the theme's class shows one, so it changes with the theme.
 */
export function BrandMark() {
  const shared = { alt: "Fabriq", width: 31, height: 32, draggable: false, "data-slot": "brand-mark" };
  return (
    <>
      <img {...shared} src="/logo-light.png" className="h-8 w-[31px] shrink-0 dark:hidden" />
      <img {...shared} src="/logo-dark.png" className="hidden h-8 w-[31px] shrink-0 dark:block" />
    </>
  );
}
