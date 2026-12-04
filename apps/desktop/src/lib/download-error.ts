/** The coded error of a failed download, split into its code and values (`disk_full:<needed>:<free>`). */
export function parseDownloadError(error: string): { code: string; values: string[] } {
  const known = ["cancelled", "busy", "disk_full", "sha_mismatch", "http", "network", "desktop_only"];
  const [code = "", ...values] = error.split(":");
  return known.includes(code.trim()) ? { code: code.trim(), values: values.map((v) => v.trim()) } : { code: "other", values: [error] };
}
