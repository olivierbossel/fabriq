# texture-browser Specification

## Purpose
Lets the user browse mtextur.com in an isolated timbr window (or a tab in the browser preview) behind a terms gate, and hands each texture file they download, or that appears in their Downloads folder when watched, to the import dialog, without timbr ever reading or automating the site.

## Requirements

### Requirement: Isolated mtextur window
The desktop app SHALL open mtextur.com in a separate window labelled `texture-browser`, in the app's language, with its own persistent website data and its size and place remembered. The window SHALL belong to no capability (no IPC), SHALL run no injected script, and timbr SHALL NOT read, scrape or automate its pages.

#### Scenario: Login lasts
- **WHEN** the user logs in on mtextur, closes the window and opens it again later
- **THEN** the user is still logged in

#### Scenario: No access to timbr
- **WHEN** a page in the window calls the Tauri IPC
- **THEN** the call is refused

### Requirement: Navigation allowlist
The window SHALL navigate only to https pages on mtextur.com and its subdomains (a list kept in code); any other http(s) link SHALL open in the system browser and the window SHALL stay where it was. New-window requests to allowed hosts SHALL open in the same window.

#### Scenario: External link
- **WHEN** the user clicks a link to a manufacturer's own site in the mtextur window
- **THEN** the page opens in the system browser

### Requirement: Download capture
Downloads in the window SHALL be kept only when their extension is zip, jpg, jpeg, png, webp, tif, tiff, glb or gltf and they are at most 512 MB, under `<app data>/downloads/textures/` with a random name; the main window SHALL receive `texture-downloaded` with the file's path, the page URL and the original file name, and open the import dialog prefilled with the name, the source page and the licence note. Several downloads SHALL queue. A refused download SHALL say why. Downloaded files SHALL be deleted once their import is added or dismissed, and files older than 7 days at start.

#### Scenario: Download a decor
- **WHEN** the user downloads a texture zip in the mtextur window
- **THEN** the import dialog opens in the main window with the maps detected and the source page filled in

#### Scenario: Apply to a slot
- **WHEN** the user chose Find on mtextur… from a slot's texture picker and then downloads a texture
- **THEN** Add and apply puts it on that slot, and Undo is offered

### Requirement: Terms gate
The mtextur browser SHALL be off by default. Turning it on SHALL require confirming a dialog that links to mtextur's terms and has an "I've read the terms" checkbox; the decision and its date SHALL be stored in the settings. While off, Browse mtextur buttons SHALL be disabled with an explanation and file import SHALL keep working. In the browser preview, Open mtextur SHALL open a normal tab.

#### Scenario: First use
- **WHEN** the user presses ⌥⌘T while the mtextur browser is off
- **THEN** the terms dialog opens, and the window opens only after the user confirms

### Requirement: Watch Downloads
An option "Watch Downloads for textures", off by default, SHALL offer new zip, image and glTF files appearing in the Downloads folder in the same import dialog.

#### Scenario: A texture saved by another browser
- **WHEN** the option is on and a texture zip appears in Downloads
- **THEN** the import dialog opens for it
