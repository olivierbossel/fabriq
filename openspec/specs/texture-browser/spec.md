# texture-browser Specification

## Purpose
Lets the user browse mtextur.com in an isolated Fabriq window (or a tab in the browser preview) behind a terms gate, and hands each texture file they download, or that appears in their Downloads folder when watched, to the import dialog, without Fabriq ever reading or automating the site.

## Requirements

### Requirement: Navigation allowlist
The mtextur webview SHALL navigate only to https pages on mtextur.com and its subdomains (a list kept in code); any other http(s) link SHALL open in the system browser and the webview SHALL stay where it was. New-window requests to allowed hosts SHALL open in the same webview.

#### Scenario: External link
- **WHEN** the user clicks a link to a manufacturer's own site in the mtextur tab
- **THEN** the page opens in the system browser

### Requirement: Download capture
Downloads in the mtextur webview SHALL be kept only when their extension is zip, jpg, jpeg, png, webp, tif, tiff, glb or gltf and they are at most 512 MB, under `<app data>/downloads/textures/` with a random name; the main webview SHALL receive `texture-downloaded` with the file's path, the page URL and the original file name, and open the import dialog prefilled with the name, the source page and the licence note, the mtextur webview hidden while the dialog is open. Several downloads SHALL queue. A refused download SHALL say why. Downloaded files SHALL be deleted once their import is added or dismissed, and files older than 7 days at start.

#### Scenario: Download a decor
- **WHEN** the user downloads a texture zip in the mtextur tab
- **THEN** the import dialog opens over the overlay with the maps detected and the source page filled in, and the site shows again when it closes

#### Scenario: Apply to a slot
- **WHEN** the user chose Find on mtextur… from a slot's texture picker and then downloads a texture
- **THEN** Add and apply puts it on that slot, and Undo is offered

### Requirement: Terms gate
The mtextur browser SHALL be off by default. Turning it on SHALL require confirming the terms, shown in the mtextur tab itself (and in a dialog from Settings), with a link to mtextur's terms and an "I've read the terms" checkbox; the decision and its date SHALL be stored in the settings. While off, Browse mtextur buttons SHALL be disabled with an explanation, the tab SHALL show the terms, and file import SHALL keep working. In the browser preview, Open mtextur SHALL open a normal tab.

#### Scenario: First use
- **WHEN** the user presses ⌥⌘T while the mtextur browser is off
- **THEN** the mtextur tab shows the terms, and the site loads only after the user confirms

### Requirement: Watch Downloads
An option "Watch Downloads for textures", off by default, SHALL offer new zip, image and glTF files appearing in the Downloads folder in the same import dialog.

#### Scenario: A texture saved by another browser
- **WHEN** the option is on and a texture zip appears in Downloads
- **THEN** the import dialog opens for it

### Requirement: mtextur tab
The desktop app SHALL show mtextur.com, in the app's language, in a child webview of the main window labelled `texture-browser`, placed over the box of the overlay's mtextur tab and following its size as the window and the overlay change. The webview SHALL be hidden, not destroyed, when another tab is chosen or the overlay closes, so the page and the login stay, and SHALL be hidden while any other dialog (import, palette, shortcuts) is on top of the overlay. It SHALL have its own persistent website data. The capability SHALL target the `main` webview only, so the mtextur webview has no IPC (checked by a test of the capability file); it SHALL run no injected script, and Fabriq SHALL NOT read, scrape or automate its pages. On macOS a View menu SHALL close the overlay with Esc and switch tabs with the tab keys while the site has the focus, and ⌘W SHALL close the overlay. In the browser preview the tab SHALL offer to open mtextur in a new browser tab.

#### Scenario: Login lasts
- **WHEN** the user logs in on mtextur, closes the overlay and opens the mtextur tab again, or relaunches the app
- **THEN** the user is still logged in

#### Scenario: No access to Fabriq
- **WHEN** a page in the mtextur webview calls the Tauri IPC
- **THEN** the call is refused

#### Scenario: Esc from the site
- **WHEN** the focus is in the mtextur page and the user presses Esc
- **THEN** the overlay closes and the mtextur webview hides

#### Scenario: Resize
- **WHEN** the user resizes the window while the mtextur tab is shown
- **THEN** the site keeps filling the tab's box
