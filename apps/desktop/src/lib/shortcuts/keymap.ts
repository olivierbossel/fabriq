import { CHECKS_UI, LIBRARY_UI } from "../features";
import type { Keys } from "./registry";

const shownFirst = [...(CHECKS_UI ? ["checks"] : []), ...(LIBRARY_UI ? ["similar"] : []), "source", ...(CHECKS_UI ? [] : ["checks"]), ...(LIBRARY_UI ? [] : ["similar"])];
const buildTabKey = (tab: string) => `alt+${3 + shownFirst.indexOf(tab)}`;
const BUILD_TAB_KEYS = { checks: buildTabKey("checks"), similar: buildTabKey("similar"), source: buildTabKey("source") };

/**
 * Every key the app binds, by where it is active (DESIGN.md: Keyboard). Components take their keys from here, so the
 * key map test sees exactly what the app binds. Letters only fire outside text fields.
 */
export const KEYMAP = {
  /** Everywhere. */
  global: {
    palette: "mod+k",
    shortcuts: ["mod+?", "mod+shift+/"],
    /** The right-click menu of what is selected or focused (Windows keyboards have a Menu key for it too). */
    contextMenu: "shift+f10",
    newProject: "mod+n",
    open: "mod+o",
    settings: "mod+,",
    projects: "mod+shift+h",
    library: "mod+shift+l",
    textures: "mod+shift+t",
    importTexture: "mod+shift+i",
    browseMtextur: "mod+alt+t",
    profile: "mod+shift+u",
    /** Convert a drawing… (DESIGN.md: Drop anywhere). */
    convert: "mod+shift+o",
  },
  /** The overlay over the project, while nothing covers it (Esc itself is Radix's: inner layers close first). */
  overlay: {
    close: "escape",
    nextTab: ["ctrl+tab", "mod+shift+]"],
    previousTab: ["ctrl+shift+tab", "mod+shift+["],
  },
  /** The Textures tab, a texture's sheet open. */
  textures: {
    delete: "mod+backspace",
  },
  /** An open project, whatever its step. */
  project: {
    drawing: "mod+1",
    design: "mod+2",
    scene: "mod+3",
    render: "mod+4",
    build: "mod+5",
    save: "mod+s",
    saveAs: "mod+shift+s",
    export: "mod+e",
    panel: "mod+\\",
    panel2: "mod+alt+\\",
    focus: "mod+shift+f",
    /** Leaves focus mode when the step has no use for Escape. */
    leaveFocus: "escape",
    /** The project's meubles (units): select the nth, add, duplicate, rename, delete. */
    meuble1: "mod+alt+1",
    meuble2: "mod+alt+2",
    meuble3: "mod+alt+3",
    meuble4: "mod+alt+4",
    meuble5: "mod+alt+5",
    meuble6: "mod+alt+6",
    meuble7: "mod+alt+7",
    meuble8: "mod+alt+8",
    meuble9: "mod+alt+9",
    /** A palette of the project's units, to pick the one to edit. */
    pickMeuble: "mod+shift+p",
    addMeuble: "mod+alt+n",
    duplicateMeuble: "mod+shift+alt+n",
    renameMeuble: "mod+alt+r",
    deleteMeuble: "mod+alt+backspace",
  },
  /** The projects list (the Projects tab of the overlay). */
  projects: {
    previous: "arrowup",
    next: "arrowdown",
    open: "enter",
    create: "n",
    search: "/",
  },
  /** The Drawing step: Rework with AI, Replace drawing…. */
  drawing: {
    read: "r",
    replace: "shift+r",
  },
  /** The conversion workspace over the window (DESIGN.md: Conversion workspace). */
  conversion: {
    /** Reads the drawing before the first version, validates the shown one after. */
    validate: "mod+enter",
    compare: "c",
    point: "p",
    view: "v",
    previous: "alt+arrowleft",
    next: "alt+arrowright",
    reworkTab: "alt+1",
    valuesTab: "alt+2",
    discard: "escape",
    /** The newest rule suggestion (DESIGN.md: Drawing rules). */
    keepRule: "k",
    editRule: "e",
    dismissRule: "x",
  },
  design: {
    interior: "i",
    fronts: "f",
    back: "b",
    /** Textures and grain on the 2D drawings (the same key and setting as in Build). */
    flatTextures: "t",
    /** The 2D drawing from the front, the side, above (the same key and setting as in Build). */
    flatView: "u",
    only2d: "2",
    only3d: "3",
    both: "0",
    preview: "p",
    parent: "escape",
    child: "enter",
    previous: "arrowleft",
    next: "arrowright",
    remove: ["backspace", "delete"],
    duplicate: "mod+d",
    shelf: "s",
    glassShelf: "g",
    door: "d",
    drawer: "w",
    rail: "r",
    divideAcross: "v",
    divideHeight: "h",
    backPanel: "k",
    equalise: "e",
    /** The column of the selection: its Height and Depth fields, back to the cabinet's size, its top up or down 10 mm. */
    columnHeight: "shift+h",
    columnDepth: "shift+d",
    columnFullSize: "shift+e",
    columnTaller: "shift+arrowup",
    columnLower: "shift+arrowdown",
    /** The selected hole, by 1 mm, by 10 with ⇧. */
    holeLeft: "alt+arrowleft",
    holeRight: "alt+arrowright",
    holeUp: "alt+arrowup",
    holeDown: "alt+arrowdown",
    holeFarLeft: "shift+alt+arrowleft",
    holeFarRight: "shift+alt+arrowright",
    holeFarUp: "shift+alt+arrowup",
    holeFarDown: "shift+alt+arrowdown",
    /** The unit's top: down to the left or right (again: level), its low side's field. */
    slopeLeft: "shift+l",
    slopeRight: "shift+r",
    slopeHeight: "shift+s",
    /** The grain of the targeted piece, and of every front of the cabinet shown (or the whole unit). */
    turnGrain: "shift+g",
    turnFronts: "shift+alt+g",
    /** The texture of the targeted piece alone. */
    pieceTexture: "shift+x",
    /** A fascia on the cabinet's top line, stretched over the whole band (a piece of the unit). */
    addFascia: "shift+a",
    /** A worktop over the cabinet and those beside it (a piece of the unit). */
    addWorktop: "shift+w",
    /** A filler on the free side of the cabinet (a piece of the unit). */
    addFiller: "shift+i",
    /** A palette of the unit's cabinets (and the whole unit), to pick the one to edit. */
    pickCabinet: "mod+p",
    /** The cabinet menu's panels (the selection's cabinet). */
    dimensionsPanel: "shift+m",
    topPanel: "shift+t",
    basePanel: "shift+b",
    cornersPanel: "shift+k",
    optionsPanel: "shift+o",
    hardwarePanel: "shift+f",
    coloursPanel: "shift+c",
    handlesPanel: "shift+p",
    /** The 2D view: the whole unit, then each cabinet alone. */
    previousCabinet: "[",
    nextCabinet: "]",
  },
  /** The 3D preview of the Design step. */
  design3d: {
    open: "o",
    exploded: "x",
    dimensions: "y",
    fit: ".",
    front: "alt+1",
    side: "alt+2",
    top: "alt+3",
    threeQuarter: "alt+4",
  },
  /** The Scene step: the room, the units in it and the objects. */
  scene: {
    room: "r",
    meubles: "m",
    objects: "b",
    /** The plan of the real room. */
    plan: "p",
    /** Shows or hides the objects, in the room and on the furniture. */
    decor: "d",
    /** The room's floor and walls texture pickers (G for ground). */
    floorTexture: "g",
    wallTexture: "shift+g",
    previousRoom: "[",
    nextRoom: "]",
    nextView: "v",
    /** Cycles the fronts of the selected unit: closed, open, custom. */
    cycleFronts: "o",
    /** The selected unit: turn by 90°, show or hide, frame it, back against the wall. */
    turn: "t",
    turnBack: "shift+t",
    toggleMeuble: "h",
    focusMeuble: "z",
    wallMeuble: "w",
    /** The selected object (Objects tab; T, ⇧T and H act on it too). */
    removeObject: ["backspace", "delete"],
    leaveObject: "escape",
  },
  /** The Render step: light, camera, renders. */
  render: {
    render: "mod+enter",
    stop: "escape",
    draft: "1",
    standard: "2",
    high: "3",
    best: "4",
    light: "l",
    camera: "c",
    previousLight: ",",
    nextLight: ".",
    nextView: "v",
    engine: "f",
    decor: "d",
    cycleFronts: "o",
    previousRender: "arrowleft",
    nextRender: "arrowright",
  },
  /** The room plan window, over Scene (DESIGN.md: Scene, Room plan). */
  roomPlan: {
    use: "mod+enter",
    undo: "mod+z",
    redo: ["mod+shift+z", "mod+y"],
    remove: ["backspace", "delete"],
    turn: "t",
    /** Moves the chosen piece by 10 mm, by 100 with ⇧. */
    left: "arrowleft",
    right: "arrowright",
    up: "arrowup",
    down: "arrowdown",
    farLeft: "shift+arrowleft",
    farRight: "shift+arrowright",
    farUp: "shift+arrowup",
    farDown: "shift+arrowdown",
  },
  build: {
    view2d: "2",
    view3d: "3",
    flatView: "u",
    sheets: "s",
    /** Textures and grain on the 2D drawings and the cutting plan. */
    flatTextures: "t",
    parts: "alt+1",
    hardware: "alt+2",
    // The shown tabs are numbered in order, without gaps: the hidden ones (Checks, Similar) take the last keys.
    ...BUILD_TAB_KEYS,
    /** Every unit of the project together, or the selected one. */
    allMeubles: "a",
    /** The 2D view: the whole unit, then each cabinet in turn. */
    previousCabinet: "[",
    nextCabinet: "]",
  },

  /** The 3D view of the Build step. */
  build3d: {
    open: "o",
    exploded: "x",
    dimensions: "y",
    fit: ".",
  },
  /** The history of the step shown, or of the profile (DESIGN.md: Undo and history). */
  history: {
    undo: "mod+z",
    redo: ["mod+shift+z", "mod+y"],
    list: "mod+alt+z",
  },
  /** A tool under way: a drag in the elevation, the render viewer. */
  tool: {
    cancelDrag: "escape",
    previousRender: "arrowleft",
    nextRender: "arrowright",
  },
} as const satisfies Record<string, Record<string, Keys>>;

export type KeymapScope = keyof typeof KEYMAP;

/**
 * Text-editing keys bound outside text fields only: ⌥← / ⌥→ step between a conversion's versions. They are named keys,
 * which never fire while a field has the focus, so the word moves of a field are left alone.
 */
export const OUTSIDE_FIELDS: ReadonlySet<string> = new Set(["conversion.previous", "conversion.next", "design.holeLeft", "design.holeRight", "design.holeUp", "design.holeDown"]);

/** Shortcuts that give way to any more specific one on the same key (not conflicts). */
export const FALLBACKS: ReadonlySet<string> = new Set(["project.leaveFocus"]);

/**
 * The scopes that can be active together (tool scopes stand alone: a dialog or a drag suspends the rest; the overlay puts
 * the project's screen, step and tool keys to sleep).
 */
export const ACTIVE_TOGETHER: ReadonlyArray<readonly KeymapScope[]> = [
  ["global", "projects"],
  ["global", "project", "history", "drawing"],
  ["global", "project", "history", "design", "design3d"],
  ["global", "project", "history", "scene"],
  ["global", "project", "history", "render"],
  ["global", "project", "history", "build", "build3d"],
  ["global", "tool"],
  ["global", "conversion", "history"],
  ["global", "roomPlan"],
  ["global", "textures"],
  ["global", "overlay"],
  ["global", "overlay", "history"],
  ["global", "overlay", "projects"],
  ["global", "overlay", "textures"],
];
