## 1. Window and downloads (Rust)

- [x] 1.1 `texture_browser.rs`: window with its own data store, no capability, navigation allowlist, new windows, download filter and folder, `texture-downloaded` event, open/close/discard commands, 7-day cleanup, debug-only URL override (tests)
- [x] 1.2 Downloads watcher (polling, off by default) (tests)
- [x] 1.3 Commit: `feat(desktop): mtextur window that catches texture downloads`

## 2. Gate, import flow and shortcut

- [ ] 2.1 Settings `textureBrowser` (enabled, acceptedAt, watchDownloads), terms dialog, Settings › General section
- [ ] 2.2 Browse mtextur in Library › Textures, the texture picker (with pending target) and the palette (⌥⌘T); browser preview opens a tab
- [ ] 2.3 Downloads open the import dialog prefilled; queue; files deleted when done
- [ ] 2.4 en/fr/de/it; keymap test
- [ ] 2.5 Local stand-in page walkthrough, screenshots, finish review
- [ ] 2.6 Commit: `feat(desktop): browse mtextur and import its downloads`
