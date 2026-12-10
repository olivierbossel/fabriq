import { useEffect, useRef } from "react";

/** A hidden file input; `open` shows the chooser. */
export function useFilePicker(accept: string, multiple: boolean, onFiles: (files: File[]) => void, onCancel?: () => void) {
  const ref = useRef<HTMLInputElement>(null);
  const cancel = useRef(onCancel);
  cancel.current = onCancel;
  // The chooser closed without a file (the input's "cancel" event).
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const f = () => cancel.current?.();
    el.addEventListener("cancel", f);
    return () => el.removeEventListener("cancel", f);
  }, []);
  const input = (
    <input ref={ref} type="file" accept={accept} multiple={multiple} className="sr-only" tabIndex={-1} aria-hidden="true"
      onChange={(e) => {
        const files = [...(e.target.files ?? [])];
        e.target.value = "";
        if (files.length) onFiles(files);
      }} />
  );
  return { input, open: () => ref.current?.click() };
}
