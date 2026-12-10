## Why

Workshops pick decors on mtextur.com, where manufacturers publish their textures. Today the user has to download a zip in a browser, find it in Downloads and drop it on Library › Textures. A window that browses mtextur inside timbr and hands each download straight to the import dialog (and, from a slot of the editor, straight onto that slot) removes those steps, without timbr ever reading or automating the site.

## What Changes

- **A separate browser window** (`texture-browser`) for https://www.mtextur.com in the app's language: its own persistent website data so the user's login lasts, its size and place remembered. It has no capability (no IPC), no injected script, and timbr never reads its pages.
- **Navigation allowlist** in Rust: mtextur.com and its subdomains (list in code); any other link opens in the system browser. Pop-ups to allowed hosts open in the same window.
- **Downloads** are caught in Rust: only zip, images and glTF within a size limit are kept, in `<app data>/downloads/textures/<random>.<ext>`; the main window gets `texture-downloaded {path, pageUrl, fileName}` and opens the import dialog prefilled (name, source page, licence note "mtextur.com, check the manufacturer's terms"). Several downloads queue. A texture-slot "Find on mtextur…" sets a pending target: Add and apply puts the texture on that slot, with Undo. Downloaded files are deleted after their import is added or dismissed, and any left after 7 days at start.
- **Gate**: Settings › General gets "mtextur browser", off by default. Turning it on (there or the first time Browse mtextur is used) shows the terms dialog (link to mtextur's terms, "I've read the terms"); the decision and date are kept in the settings. Until then Browse mtextur buttons are disabled with an InfoTip; file import keeps working. The browser preview's "Open mtextur" opens a normal tab instead.
- **Watch Downloads for textures** (optional, off by default): new texture files in the Downloads folder are offered in the same import dialog.
- **Shortcut** ⌥⌘T Browse mtextur (desktop, palette, tooltips).

## Non-goals

- No scraping, crawling, scripting or reading of mtextur pages; no bundled mtextur content. timbr only stores files the user downloads, per user.
- No in-window toolbar: back, forward and reload stay the trackpad gestures and the page's own links (decided in design.md).

## Capabilities

### New Capabilities
- `texture-browser`: the mtextur window, download capture, terms gate and Downloads watching.

### Modified Capabilities
- `keyboard-shortcuts`: Browse mtextur key.
