/** Placeholder while a section's code loads (a few milliseconds from disk): an empty panel, so the layout does not jump. */
export function ScreenLoading() {
  return <div className="panel min-h-0 flex-1" aria-busy="true" />;
}
