import { marked } from "marked";
import { fillCompany } from "./company";

/** Legal and changelog text to HTML: source comments dropped, publisher details filled in. */
export function renderMarkdown(body: string): string {
  const text = fillCompany(body.replace(/<!--[\s\S]*?-->/g, ""));
  return marked.parse(text, { async: false, breaks: true, gfm: true });
}
