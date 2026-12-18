import type { ModuleFeature } from "./feature.js";
import { bindStyleBrowser } from "./your-turn-browser.js";
import { composeTurnStage } from "./your-turn-composition.js";
import { createThemeLoader, ELECTRIC_IMPACT, turnStyle, type PreparedTheme } from "./your-turn-themes.js";
import { createOutlinePainter, drawOutlineExclusions, normalizeOutlineMask, type OutlineMask } from "./your-turn-outline.js";

const FEATURE_ID = "your-turn";
const SETTING_ENABLED = "yourTurnEnabled";
const SETTING_SCALE = "yourTurnScale";
const SETTING_HOLD = "yourTurnHold";
const SETTING_PORTRAIT_WIDTH = "yourTurnPortraitWidth";
const DEFAULT_PORTRAIT_WIDTH = 400;
const ART_FLAG = "yourTurnArt";
const STYLE_FLAG = "yourTurnStyle";
const COLOR_FLAG = "yourTurnColor";
const SOUND_FLAG = "yourTurnSound";
const TRANSFORM_FLAG = "yourTurnPortraitTransform";
const OUTLINE_FLAG = "yourTurnOpaqueOutline";
const MASK_FLAG = "yourTurnOutlineMask";
const DEFAULT_COLOR = "#2B8CFF";
const ROOT_CLASS = "astillon-yt";
const CONFIGURE_CLASS = "astillon-your-turn-configure";
const CONFIGURE_ACTION = "astillon-your-turn";
const INK_ALPHA = 16;
const OPAQUE_ALPHA = 250;
const MAX_EDGE = 1024;
const ART_LOAD_TIMEOUT_MS = 15000;
const ART_RETRY_MS = 30000;
const ART_CACHE_LIMIT = 64;

type SliceSpec = {
  id: string;
  file: string;
  z: number;
  enterMs: number;
  exitMs: number;
  tint?: "theme" | "highlight";
  text?: "name" | "label";
};

const SLICES: SliceSpec[] = [
  { id: "backing", file: "01-dark-backing.png", z: 10, enterMs: 0, exitMs: 2240 },
  { id: "theme", file: "02-theme-panel.png", z: 20, enterMs: 45, exitMs: 2220, tint: "theme" },
  { id: "texture", file: "07-halftone-texture.png", z: 25, enterMs: 70, exitMs: 2200 },
  { id: "highlights", file: "03-highlight-shards.png", z: 30, enterMs: 90, exitMs: 2180, tint: "highlight" },
  { id: "streaks", file: "04-white-speed-streaks.png", z: 40, enterMs: 0, exitMs: 2200 },
  { id: "banner", file: "05-name-banner.png", z: 60, enterMs: 300, exitMs: 2050, text: "name" },
  { id: "label", file: "06-turn-label-strip.png", z: 70, enterMs: 350, exitMs: 2080, tint: "highlight", text: "label" },
];

const PORTRAIT_ENTER_MS = 150;
const PORTRAIT_EXIT_MS = 2150;

type CombatHistory = {
  combatantId?: string | null;
  round?: number;
  turn?: number;
  tokenId?: string | null;
};

type ArtMode = "sticker" | "frame";

type ArtResult = {
  mode: ArtMode;
  url: string;
  width: number;
  height: number;
};

type Subject = {
  name: string;
  style: string;
  art: string[];
  color: string;
  sound: string;
  transform: PortraitTransform;
  opaqueOnly: boolean;
  outlineMask: OutlineMask | null;
};

type PortraitTransform = { x: number; y: number; scale: number };
type ArtDraft = { art: string; color: string; style?: string; sound?: string; transform?: PortraitTransform; opaqueOnly?: boolean; outlineMask?: OutlineMask | null };
type EditorSession = {
  closed: boolean;
  initial?: ArtDraft;
  transform?: PortraitTransform;
  color?: string;
  artRevision?: number;
  outlineMask?: OutlineMask | null;
  painting?: boolean;
};
type Stinger = { sound?: any; starting?: Promise<unknown> };

type Rgb = { r: number; g: number; b: number };

/** Actor-specific placement, independent of the GM's shared default portrait width. */
export function normalizePortraitTransform(value: any): PortraitTransform {
  const bounded = (input: unknown, fallback: number, min: number, max: number) =>
    typeof input === "number" && Number.isFinite(input) ? Math.min(max, Math.max(min, input)) : fallback;
  return {
    x: Math.round(bounded(value?.x, 0, -1000, 1000)),
    y: Math.round(bounded(value?.y, 0, -1000, 1000)),
    scale: Math.round(bounded(value?.scale, 1, 0.25, 3) * 100) / 100,
  };
}

function portraitWidth(value: unknown): number {
  const width = Number(value);
  return Number.isFinite(width) && width > 0 ? Math.min(1000, Math.max(100, width)) : DEFAULT_PORTRAIT_WIDTH;
}

/** Enforce the configured width, including enlargement; never silently fit it down. */
export function fitTurnPortrait(width: number, height: number, targetWidth: number, framed = false): { width: number; height: number } {
  const target = portraitWidth(targetWidth);
  const padding = framed ? 16 : 0;
  const ratio = Number.isFinite(width) && width > 0 && Number.isFinite(height) && height > 0 ? width / height : 1;
  return { width: target, height: (target - padding) / ratio + padding };
}

/**
 * Radius-5 regression: 3-4-5 is the disk edge, and one step past it is outside.
 * The outline painter uses this same comparison.
 */
export function euclideanOutlineCovers(dx: number, dy: number, radius: number): boolean {
  return dx * dx + dy * dy <= radius * radius;
}

/** Mix `ratio` of the way from `hex` toward white. The demo highlight uses 0.7. */
export function mixTowardWhite(hex: string, ratio: number): string {
  const rgb = parseHex(hex) ?? parseHex(DEFAULT_COLOR)!;
  const mix = (channel: number) => Math.round(channel + (255 - channel) * ratio);
  return formatHex(mix(rgb.r), mix(rgb.g), mix(rgb.b));
}

/** Flat highlight fill from the demo: 70% of the way from the theme color toward white. */
export function turnHighlight(hex: string): string {
  const rgb = parseHex(mixTowardWhite(hex, 0.7)) ?? parseHex(DEFAULT_COLOR)!;
  return `rgb(${rgb.r},${rgb.g},${rgb.b})`;
}

export const TURN_INTRO_MS = 2600;

type TurnKeyframe = {
  opacity: number;
  transform?: string;
  offset: number;
  easing?: string;
};

/** The demo's 2.6s layer timeline. Offsets are enter/exit milliseconds over 2600. */
export function turnIntroFrames(enterMs: number, exitMs: number, reduced: boolean): TurnKeyframe[] {
  if (reduced) {
    return [
      { opacity: 0, offset: 0 },
      { opacity: 1, offset: 0.12 },
      { opacity: 1, offset: 0.8 },
      { opacity: 0, offset: 1 },
    ];
  }
  const entry = enterMs / TURN_INTRO_MS;
  const end = Math.min((enterMs + 210) / TURN_INTRO_MS, 0.22);
  const settle = Math.min((enterMs + 250) / TURN_INTRO_MS, 0.24);
  const exit = exitMs / TURN_INTRO_MS;
  return [
    { opacity: 0, transform: "translate(52%, 31%)", offset: 0 },
    { opacity: 0, transform: "translate(52%, 31%)", offset: entry, easing: "cubic-bezier(.16,.9,.26,1)" },
    { opacity: 1, transform: "translate(-1.2%, -.8%)", offset: end, easing: "ease-out" },
    { opacity: 1, transform: "translate(0, 0)", offset: settle },
    { opacity: 1, transform: "translate(0, 0)", offset: exit, easing: "cubic-bezier(.6,0,.9,.35)" },
    { opacity: 0, transform: "translate(55%, 35%)", offset: 1 },
  ];
}

/** A more saturated, slightly darker panel derived from the theme color. */
export function saturatedPanelColor(hex: string): string {
  const rgb = parseHex(hex) ?? parseHex(DEFAULT_COLOR)!;
  const hsl = rgbToHsl(rgb);
  const next = hslToRgb(hsl.h, Math.min(1, hsl.s + 0.18), Math.max(0, hsl.l * 0.82));
  return formatHex(next.r, next.g, next.b);
}

/**
 * White pixels of a padded Euclidean outline. Ink is alpha >= 16.
 * Only contour ink is stamped; the nearest ink pixel is always on that contour.
 */
export function renderOutlineMask(
  pixels: Uint8ClampedArray, width: number, height: number, radius: number, opaqueOnly = false,
): Uint8ClampedArray {
  const rows = outlineRows(pixels, width, height, radius, opaqueOnly);
  let next = rows.next();
  while (!next.done) next = rows.next();
  return next.value;
}

function* outlineRows(
  pixels: Uint8ClampedArray,
  width: number,
  height: number,
  radius: number,
  opaqueOnly = false,
): Generator<void, Uint8ClampedArray> {
  const pad = Math.max(0, radius);
  const outWidth = width + pad * 2;
  const outHeight = height + pad * 2;
  const out = new Uint8ClampedArray(outWidth * outHeight * 4);
  if (radius < 0 || width <= 0 || height <= 0) return out;

  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      if (!isContourInk(pixels, width, height, x, y, opaqueOnly ? OPAQUE_ALPHA : INK_ALPHA)) continue;
      const centerX = x + pad;
      const centerY = y + pad;
      const y0 = Math.max(0, centerY - radius);
      const y1 = Math.min(outHeight - 1, centerY + radius);
      const x0 = Math.max(0, centerX - radius);
      const x1 = Math.min(outWidth - 1, centerX + radius);
      for (let oy = y0; oy <= y1; oy += 1) {
        const dy = oy - centerY;
        for (let ox = x0; ox <= x1; ox += 1) {
          if (!euclideanOutlineCovers(ox - centerX, dy, radius)) continue;
          const index = (oy * outWidth + ox) * 4;
          out[index] = 255;
          out[index + 1] = 255;
          out[index + 2] = 255;
          out[index + 3] = 255;
        }
      }
    }
    yield;
  }

  return out;
}

async function renderOutlineAsync(pixels: Uint8ClampedArray, width: number, height: number, radius: number, opaqueOnly = false): Promise<Uint8ClampedArray> {
  const rows = outlineRows(pixels, width, height, radius, opaqueOnly);
  let deadline = performance.now() + 4;
  let next = rows.next();
  while (!next.done) {
    if (performance.now() >= deadline) {
      await new Promise(resolve => setTimeout(resolve, 0));
      deadline = performance.now() + 4;
    }
    next = rows.next();
  }
  return next.value;
}

export function normalizeHexColor(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const match = /^#?([0-9a-fA-F]{6})$/.exec(value.trim());
  if (!match) return null;
  return `#${match[1].toUpperCase()}`;
}

function parseHex(value: string): Rgb | null {
  const normalized = normalizeHexColor(value);
  if (!normalized) return null;
  return {
    r: Number.parseInt(normalized.slice(1, 3), 16),
    g: Number.parseInt(normalized.slice(3, 5), 16),
    b: Number.parseInt(normalized.slice(5, 7), 16),
  };
}

function formatHex(r: number, g: number, b: number): string {
  const channel = (value: number) => Math.max(0, Math.min(255, Math.round(value))).toString(16).padStart(2, "0").toUpperCase();
  return `#${channel(r)}${channel(g)}${channel(b)}`;
}

function rgbToHsl(rgb: Rgb): { h: number; s: number; l: number } {
  const red = rgb.r / 255;
  const green = rgb.g / 255;
  const blue = rgb.b / 255;
  const max = Math.max(red, green, blue);
  const min = Math.min(red, green, blue);
  const lightness = (max + min) / 2;
  if (max === min) return { h: 0, s: 0, l: lightness };
  const delta = max - min;
  const saturation = lightness > 0.5 ? delta / (2 - max - min) : delta / (max + min);
  let hue: number;
  if (max === red) hue = (green - blue) / delta + (green < blue ? 6 : 0);
  else if (max === green) hue = (blue - red) / delta + 2;
  else hue = (red - green) / delta + 4;
  return { h: hue * 60, s: saturation, l: lightness };
}

function hslToRgb(h: number, s: number, l: number): Rgb {
  const hue = ((h % 360) + 360) % 360;
  const chroma = (1 - Math.abs(2 * l - 1)) * s;
  const x = chroma * (1 - Math.abs((hue / 60) % 2 - 1));
  const m = l - chroma / 2;
  let red = 0;
  let green = 0;
  let blue = 0;
  if (hue < 60) [red, green, blue] = [chroma, x, 0];
  else if (hue < 120) [red, green, blue] = [x, chroma, 0];
  else if (hue < 180) [red, green, blue] = [0, chroma, x];
  else if (hue < 240) [red, green, blue] = [0, x, chroma];
  else if (hue < 300) [red, green, blue] = [x, 0, chroma];
  else [red, green, blue] = [chroma, 0, x];
  return {
    r: Math.round((red + m) * 255),
    g: Math.round((green + m) * 255),
    b: Math.round((blue + m) * 255),
  };
}

function isInk(pixels: Uint8ClampedArray, width: number, height: number, x: number, y: number, minimumAlpha: number): boolean {
  if (x < 0 || y < 0 || x >= width || y >= height) return false;
  return pixels[(y * width + x) * 4 + 3] >= minimumAlpha;
}

function isContourInk(pixels: Uint8ClampedArray, width: number, height: number, x: number, y: number, minimumAlpha: number): boolean {
  if (!isInk(pixels, width, height, x, y, minimumAlpha)) return false;
  for (let dy = -1; dy <= 1; dy += 1) {
    for (let dx = -1; dx <= 1; dx += 1) {
      if (dx === 0 && dy === 0) continue;
      if (!isInk(pixels, width, height, x + dx, y + dy, minimumAlpha)) return true;
    }
  }
  return false;
}

function isOpaqueAlpha(data: Uint8ClampedArray, pixelCount: number): boolean {
  if (pixelCount <= 0) return true;
  const limit = pixelCount * 0.01;
  let clear = 0;
  for (let index = 3; index < data.length; index += 4) {
    if (data[index] < OPAQUE_ALPHA) {
      clear += 1;
      if (clear >= limit) return false;
    }
  }
  return true;
}

function outlineRadius(width: number, height: number): number {
  const radius = Math.round(Math.min(width, height) * 0.04);
  return Math.min(24, Math.max(8, radius));
}

function scaledEdge(width: number, height: number): { width: number; height: number } {
  const safeWidth = Math.max(0, Math.round(width));
  const safeHeight = Math.max(0, Math.round(height));
  const edge = Math.max(safeWidth, safeHeight);
  if (edge === 0) return { width: 0, height: 0 };
  if (edge <= MAX_EDGE) return { width: safeWidth, height: safeHeight };
  const scale = MAX_EDGE / edge;
  return {
    width: Math.max(1, Math.round(safeWidth * scale)),
    height: Math.max(1, Math.round(safeHeight * scale)),
  };
}

function fieldNamespace(): { BooleanField: new () => unknown; NumberField: new (options?: object) => unknown } {
  return foundry.fields ?? foundry.data.fields;
}

function createBooleanField(): unknown {
  const Field = fieldNamespace().BooleanField;
  return new Field();
}

function createNumberField(options: { min: number; max: number; step: number }): unknown {
  const Field = fieldNamespace().NumberField;
  return new Field(options);
}

function trimmed(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

/** Foundry stores paths like `icons/foo.webp`. From `/game` those only load through getRoute. */
function resolveArtUrl(src: string): string {
  const path = src.trim();
  if (!path || /^(?:https?:|blob:|data:)/i.test(path)) return path;
  const getRoute = (foundry as { utils?: { getRoute?: (path: string) => string } }).utils?.getRoute;
  if (typeof getRoute !== "function") return path;
  try {
    const routed = getRoute(path);
    if (typeof routed === "string" && routed.trim()) return routed.trim();
  } catch {
    // The stored path is still tried by the loader.
  }
  return path;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function imageDataFrom(data: Uint8ClampedArray, width: number, height: number): ImageData {
  const ImageDataCtor = (globalThis as { ImageData?: new (data: Uint8ClampedArray, width: number, height: number) => ImageData }).ImageData;
  if (typeof ImageDataCtor === "function") {
    try {
      return new ImageDataCtor(data, width, height);
    } catch {
      // jsdom and older canvases accept a structural ImageData.
    }
  }
  return { data, width, height, colorSpace: "srgb" } as ImageData;
}

export function createYourTurnFeature(moduleId: string): ModuleFeature {
  let generation = 0;
  let overlay: HTMLElement | null = null;
  let removeTimer: ReturnType<typeof setTimeout> | undefined;
  let resizeObserver: ResizeObserver | undefined;
  let resizeFrame: number | undefined;
  let refitType: (() => void) | undefined;
  let pendingStage: AbortController | undefined;
  const loadTheme = createThemeLoader(sliceUrl, loadImage, ART_LOAD_TIMEOUT_MS);
  let presentationOwner: EditorSession | undefined;
  let stinger: Stinger | undefined;
  let soundCleanup: Promise<void> = Promise.resolve();
  let settingsMigration: Promise<void> | undefined;
  const artCache = new Map<string, ArtResult>();
  const pendingArt = new Map<string, Promise<ArtResult>>();
  const failedArt = new Map<string, number>();
  let pendingSlices: Promise<void> | undefined;
  let pendingPreload: Promise<void> | undefined;
  const artQueue = new Map<string, { art: string[]; background: boolean; opaqueOnly: boolean; outlineMask: OutlineMask | null }>();
  let preloadEpoch = 0;
  const boundEditors = new WeakSet<HTMLElement>();
  const liveBlobs = new Map<string, number>();
  const motions = new Map<HTMLElement, Animation[]>();

  function revokeIfUnused(url: string): void {
    if (!url.startsWith("blob:")) return;
    if (liveBlobs.has(url)) return;
    for (const entry of artCache.values()) {
      if (entry.url === url) return;
    }
    try {
      URL.revokeObjectURL(url);
    } catch {
      // The session cache is the owner of blob URLs that are still referenced.
    }
  }

  function rememberArt(src: string, result: ArtResult): ArtResult {
    const previous = artCache.get(src);
    artCache.delete(src);
    artCache.set(src, result);
    if (previous && previous.url !== result.url) revokeIfUnused(previous.url);
    while (artCache.size > ART_CACHE_LIMIT) {
      const oldest = artCache.entries().next().value as [string, ArtResult];
      artCache.delete(oldest[0]);
      revokeIfUnused(oldest[1].url); // An on-screen portrait keeps its blob until removed.
    }
    return result;
  }

  function readSetting(key: string): unknown {
    try {
      return game.settings.get(moduleId, key);
    } catch {
      return undefined;
    }
  }

  function isEnabled(): boolean {
    return readSetting(SETTING_ENABLED) === true;
  }

  /** V14 stores user and world settings separately, even when they share a key. */
  function migrateWorldSettings(): Promise<void> {
    if (settingsMigration) return settingsMigration;
    const mayMigrate = () => game.ready && game.user?.isGM && game.user.can("SETTINGS_MODIFY") &&
      game.users?.activeGM?.id === game.user.id;
    const storage = game.settings.storage?.get("world") as any;
    if (!mayMigrate() || typeof storage?.getSetting !== "function") return Promise.resolve();
    const defaults = [
      { key: SETTING_ENABLED, value: false, valid: (value: unknown) => typeof value === "boolean" },
      { key: SETTING_SCALE, value: 1, valid: (value: unknown) => typeof value === "number" && value >= 0.5 && value <= 1.5 },
      { key: SETTING_HOLD, value: 1.45, valid: (value: unknown) => typeof value === "number" && value >= 0.5 && value <= 4 },
    ];
    settingsMigration = (async () => {
      for (const setting of defaults) {
        if (!mayMigrate()) return;
        const key = `${moduleId}.${setting.key}`;
        if (storage.getSetting(key)) continue; // Never overwrite an existing world choice, including false.
        const previous = storage.getSetting(key, game.user.id)?.value;
        // Persist defaults too: a later GM must not replace them with different personal preferences.
        await game.settings.set(moduleId, setting.key, setting.valid(previous) ? previous : setting.value);
      }
    })().catch(error => {
      console.warn(`${moduleId} | Your Turn world settings migration`, error);
      ui.notifications?.warn?.("Your Turn: could not carry over the GM's settings. Check Configure Settings before playing.");
    }).finally(() => { settingsMigration = undefined; });
    return settingsMigration;
  }

  function readScale(): number {
    const value = Number(readSetting(SETTING_SCALE));
    return Number.isFinite(value) ? value : 1;
  }

  function prefersReducedMotion(): boolean {
    try {
      const view = document.defaultView ?? globalThis;
      return view.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches === true;
    } catch {
      return false;
    }
  }

  function flagRaw(doc: any, key: string): unknown {
    if (!doc || typeof doc.getFlag !== "function") return undefined;
    try {
      return doc.getFlag(moduleId, key);
    } catch {
      return undefined;
    }
  }

  function artChainFrom(actor: any, baseActor: any, actorImg: unknown, textureSrc: unknown, draftArt: string | null): string[] {
    const chain: string[] = [];
    const push = (value: unknown) => {
      const art = trimmed(value);
      if (art && !chain.includes(art)) chain.push(art);
    };
    if (draftArt !== null) push(draftArt);
    else push(flagRaw(actor, ART_FLAG));
    push(flagRaw(baseActor, ART_FLAG));
    push(actorImg);
    push(textureSrc);
    return chain;
  }

  function colorFrom(actor: any, baseActor: any, draftColor: string | null): string {
    if (draftColor !== null) return normalizeHexColor(draftColor) ?? DEFAULT_COLOR;
    return normalizeHexColor(flagRaw(actor, COLOR_FLAG))
      ?? normalizeHexColor(flagRaw(baseActor, COLOR_FLAG))
      ?? DEFAULT_COLOR;
  }

  function styleFrom(actor: any, baseActor: any, draft?: string): string {
    // An empty draft clears the override even before the actor update is saved.
    const value = draft === undefined ? flagRaw(actor, STYLE_FLAG) : draft;
    return turnStyle(value === "" || value == null ? flagRaw(baseActor, STYLE_FLAG) : value);
  }

  function transformFrom(actor: any, baseActor = actor?.token?.baseActor): PortraitTransform {
    return normalizePortraitTransform(flagRaw(actor, TRANSFORM_FLAG) ?? flagRaw(baseActor, TRANSFORM_FLAG));
  }

  function opaqueOutlineFrom(actor: any, baseActor = actor?.token?.baseActor): boolean {
    const value = flagRaw(actor, OUTLINE_FLAG);
    return typeof value === "boolean" ? value : flagRaw(baseActor, OUTLINE_FLAG) === true;
  }

  function outlineMaskFrom(actor: any, baseActor = actor?.token?.baseActor): OutlineMask | null {
    const value = flagRaw(actor, MASK_FLAG);
    return normalizeOutlineMask(value !== undefined ? value : flagRaw(baseActor, MASK_FLAG));
  }

  function subjectFromCombatant(combatant: any): Subject {
    const actor = combatant?.actor;
    const baseActor = combatant?.token?.baseActor;
    const name = trimmed(combatant?.name)
      || trimmed(actor?.name)
      || game.i18n.localize("ASTILLON.YourTurn.UnknownName");
    return {
      name,
      style: styleFrom(actor, baseActor),
      art: artChainFrom(actor, baseActor, actor?.img, combatant?.token?.texture?.src, null),
      color: colorFrom(actor, baseActor, null),
      sound: trimmed(flagRaw(actor ?? baseActor, SOUND_FLAG)),
      transform: transformFrom(actor, baseActor),
      opaqueOnly: opaqueOutlineFrom(actor, baseActor),
      outlineMask: outlineMaskFrom(actor, baseActor),
    };
  }

  function subjectFromActor(actor: any, draft: ArtDraft | null = null): Subject {
    const name = trimmed(actor?.name) || game.i18n.localize("ASTILLON.YourTurn.UnknownName");
    const baseActor = actor?.token?.baseActor;
    return {
      name,
      style: styleFrom(actor, baseActor, draft?.style),
      art: artChainFrom(actor, baseActor, actor?.img, actor?.token?.texture?.src, draft ? draft.art : null),
      color: colorFrom(actor, baseActor, draft ? draft.color : null),
      sound: draft?.sound !== undefined ? trimmed(draft.sound) : trimmed(flagRaw(actor, SOUND_FLAG)),
      transform: draft?.transform ? normalizePortraitTransform(draft.transform) : transformFrom(actor),
      opaqueOnly: draft?.opaqueOnly ?? opaqueOutlineFrom(actor),
      outlineMask: draft?.outlineMask !== undefined ? draft.outlineMask : outlineMaskFrom(actor),
    };
  }

  function viewport(): { width: number; height: number } {
    const view = document.defaultView;
    return {
      width: view?.innerWidth ?? 0,
      height: view?.innerHeight ?? 0,
    };
  }

  function elementRect(selector: string): DOMRect | null {
    const element = document.querySelector(selector);
    return boxOf(element);
  }

  function boxOf(element: any): DOMRect | null {
    if (!element || typeof element.getBoundingClientRect !== "function") return null;
    const rect = element.getBoundingClientRect();
    if (!rect || rect.width <= 0 || rect.height <= 0) return null;
    return rect;
  }

  /**
   * Foundry's #ui-top and #ui-bottom regions can be full-viewport wrappers.
   * Only a short strip at the matching edge is a real dock. A tall box was
   * pinning the full-height stage to the middle of the page and clipping it.
   */
  function dockInset(elements: any[], viewHeight: number, edge: "top" | "bottom"): number {
    let inset = 0;
    for (const element of elements) {
      const rect = boxOf(element);
      if (!rect || rect.height > viewHeight * 0.4) continue;
      if (edge === "top") {
        if (rect.top >= viewHeight * 0.25 || rect.bottom >= viewHeight * 0.45) continue;
        inset = Math.max(inset, rect.bottom);
      } else {
        if (rect.top <= viewHeight * 0.5 || rect.bottom <= viewHeight * 0.6) continue;
        inset = Math.max(inset, viewHeight - rect.top);
      }
    }
    return Math.round(Math.max(0, inset));
  }

  function applyInsets(root: HTMLElement): void {
    const view = viewport();
    const sidebar = ui.sidebar?.element;
    const sidebarRect = boxOf(sidebar);
    const right = sidebarRect ? Math.max(0, view.width - sidebarRect.left) : 0;
    const leftBar = elementRect("#ui-left");
    const left = leftBar ? Math.max(0, leftBar.right) : 0;
    const top = dockInset(
      [document.querySelector("#navigation"), document.querySelector("#ui-top")],
      view.height,
      "top",
    );
    const bottom = dockInset(
      [ui.hotbar?.element, document.querySelector("#hotbar"), document.querySelector("#ui-bottom")],
      view.height,
      "bottom",
    );
    root.style.setProperty("--yt-top", `${top}px`);
    root.style.setProperty("--yt-right", `${right}px`);
    root.style.setProperty("--yt-bottom", `${bottom}px`);
    root.style.setProperty("--yt-left", `${left}px`);
    // Pixel insets. A percentage height on this overlay does not resolve in Foundry,
    // which collapsed the wedge, the banner plate, and the portrait to nothing.
    root.style.top = `${top}px`;
    root.style.right = `${right}px`;
    root.style.bottom = `${bottom}px`;
    root.style.left = `${left}px`;
    let placeTop = top;
    let placeBottom = bottom;
    let usableH = view.height - placeTop - placeBottom;
    if (usableH <= 0) {
      placeTop = 0;
      placeBottom = 0;
      usableH = view.height;
    }
    // The square stays the usable page height. Its top is the top dock and its
    // bottom lands on the hotbar, so the portrait cannot leave the viewport.
    const stageSize = Math.round(usableH);
    root.style.setProperty("--yt-stage-size", `${stageSize}px`);
    const stage = root.querySelector<HTMLElement>(".astillon-yt-stage");
    if (stage) {
      stage.style.position = "fixed";
      stage.style.top = `${placeTop}px`;
      stage.style.right = `${right}px`;
      stage.style.bottom = "auto";
      stage.style.left = "auto";
      stage.style.width = `${stageSize}px`;
      stage.style.height = `${stageSize}px`;
    }
  }

  function applyThemeColors(root: HTMLElement, color: string): void {
    root.style.setProperty("--yt-color", color);
    root.style.setProperty("--turn-theme", color);
    root.style.setProperty("--turn-highlight", turnHighlight(color));
    for (const spec of SLICES) {
      if (!spec.tint) continue;
      const tint = root.querySelector<HTMLElement>(`[data-layer="${spec.id}"] .astillon-yt-tint`);
      if (tint) applyTintColor(tint, spec.tint === "theme" ? color : turnHighlight(color));
    }
  }

  function applyTheme(root: HTMLElement, color: string): void {
    applyThemeColors(root, color);
    root.style.setProperty("--yt-scale", String(readScale()));
    root.style.setProperty("--yt-portrait-width", `${portraitWidth(readSetting(SETTING_PORTRAIT_WIDTH))}px`);
  }

  function applyPortraitTransform(root: HTMLElement, value: PortraitTransform): void {
    const transform = normalizePortraitTransform(value);
    root.style.setProperty("--yt-portrait-x", `${transform.x}px`);
    root.style.setProperty("--yt-portrait-y", `${transform.y}px`);
    root.style.setProperty("--yt-portrait-scale", String(transform.scale));
  }

  function playLayer(root: HTMLElement, layer: HTMLElement, enterMs: number, exitMs: number, reduced: boolean): void {
    layer.dataset.enterMs = String(enterMs);
    layer.dataset.exitMs = String(exitMs);
    layer.dataset.motion = reduced ? "reduced" : "demo";
    if (typeof layer.animate !== "function") return;
    const animation = layer.animate(turnIntroFrames(enterMs, exitMs, reduced), {
      duration: TURN_INTRO_MS,
      fill: "forwards",
    });
    const running = motions.get(root) ?? [];
    running.push(animation);
    motions.set(root, running);
  }

  function watchComposition(root: HTMLElement, fit: () => void): void {
    refitType = fit;
    fit();
    void document.fonts.ready.then(() => {
      if (overlay === root) fit();
    });
    document.defaultView?.addEventListener("resize", refreshInsets);
    const sidebar = ui.sidebar?.element;
    if (!sidebar || typeof ResizeObserver === "undefined") return;
    resizeObserver = new ResizeObserver(refreshInsets);
    resizeObserver.observe(sidebar);
  }

  function refreshInsets(): void {
    // Electric Impact keeps its original fixed insets for the duration of the cut-in.
    if (!overlay || !refitType || resizeFrame !== undefined) return;
    resizeFrame = requestAnimationFrame(() => {
      resizeFrame = undefined;
      if (!overlay || !refitType) return;
      applyInsets(overlay);
      refitType();
    });
  }

  function releaseOverlayBlob(node: HTMLElement): void {
    const url = node.dataset.blobUrl ?? "";
    if (!url) return;
    delete node.dataset.blobUrl;
    const remaining = (liveBlobs.get(url) ?? 1) - 1;
    if (remaining) liveBlobs.set(url, remaining);
    else liveBlobs.delete(url);
    revokeIfUnused(url);
  }

  async function stopSound(sound: any): Promise<void> {
    if (!sound) return;
    try { await sound.stop({ fade: 0 }); }
    catch (error) { console.warn(`${moduleId} | Your Turn sound cleanup`, error); }
  }

  function stopStinger(): void {
    const previous = stinger;
    stinger = undefined;
    if (!previous?.sound) return;
    // A pending play may start after stop returns. Drain it before another sound plays.
    soundCleanup = Promise.all([
      soundCleanup,
      stopSound(previous.sound),
      previous.starting?.then(() => stopSound(previous.sound), () => stopSound(previous.sound)),
    ]).then(() => {});
  }

  async function playStinger(src: string, gen: number, automatic: boolean): Promise<void> {
    if (!src) return;
    const run: Stinger = {};
    stinger = run;
    const active = () => stinger === run && generation === gen && (!automatic || isEnabled());
    // Only start while the card is visible, but a started clip may outlive the card.
    // A held preview can replace its artwork within the same presentation.
    const current = () => active() && overlay?.isConnected;
    try {
      const audio = game.audio;
      if (!audio?.interface || typeof audio.create !== "function") throw new Error("Foundry audio is unavailable.");
      await audio.unlock;
      if (!current()) return;
      // V14's interface context owns the user's master interface volume and mute.
      // A unique local Sound avoids broadcasts and same-path cleanup collisions.
      run.sound = audio.create({ src, context: audio.interface, singleton: false, preload: false, autoplay: false });
      await run.sound.load({ autoplay: false });
      await soundCleanup;
      if (!current()) { await stopSound(run.sound); return; }
      if (run.sound.failed) throw new Error("The sound could not be loaded.");
      run.starting = Promise.resolve(run.sound.play({ loop: false, volume: 1, offset: 0 }));
      await run.starting;
      run.starting = undefined;
      if (!active()) await stopSound(run.sound);
    } catch (error) {
      if (current()) {
        if (automatic) console.warn(`${moduleId} | Your Turn sound playback`, error);
        else reportEditorError("play the sound", error);
      }
      run.starting = undefined;
      if (stinger === run) stopStinger();
      else await stopSound(run.sound);
    }
  }

  function removeOverlay(stopAudio = true): void {
    if (stopAudio) {
      pendingStage?.abort();
      pendingStage = undefined;
      stopStinger();
    }
    resizeObserver?.disconnect();
    resizeObserver = undefined;
    document.defaultView?.removeEventListener("resize", refreshInsets);
    if (resizeFrame !== undefined) cancelAnimationFrame(resizeFrame);
    resizeFrame = undefined;
    refitType = undefined;
    if (removeTimer !== undefined) {
      clearTimeout(removeTimer);
      removeTimer = undefined;
    }
    const current = overlay;
    overlay = null;
    if (!current) return;
    for (const animation of motions.get(current) ?? []) {
      try {
        animation.cancel();
      } catch {
        // The graphic is already leaving.
      }
    }
    motions.delete(current);
    releaseOverlayBlob(current);
    current.remove();
  }

  function layer(className: string): HTMLDivElement {
    const element = document.createElement("div");
    element.className = className;
    return element;
  }

  function sliceUrl(file: string): string {
    return resolveArtUrl(`modules/${moduleId}/assets/your-turn/${file}`);
  }

  function paintTint(tint: HTMLElement, src: string, color: string): void {
    const mask = `url("${src}")`;
    tint.style.setProperty("display", "block", "important");
    applyTintColor(tint, color);
    tint.style.setProperty("--slice-url", mask);
    tint.style.setProperty("mask-image", mask, "important");
    tint.style.setProperty("-webkit-mask-image", mask, "important");
    tint.style.setProperty("mask-size", "100% 100%", "important");
    tint.style.setProperty("-webkit-mask-size", "100% 100%", "important");
    tint.style.setProperty("mask-repeat", "no-repeat", "important");
    tint.style.setProperty("-webkit-mask-repeat", "no-repeat", "important");
    tint.style.setProperty("mask-position", "center", "important");
    tint.style.setProperty("-webkit-mask-position", "center", "important");
    tint.style.setProperty("mask-mode", "alpha", "important");
  }

  function applyTintColor(tint: HTMLElement, color: string): void {
    // Tints have an explicit !important fill; changing root variables alone is insufficient.
    tint.style.setProperty("background-color", color, "important");
    tint.style.setProperty("--slice-color", color);
    tint.dataset.tintColor = color;
  }

  function fitLine(parent: HTMLElement, stagePx: number, fraction: number, maxFont: number): void {
    const span = parent.querySelector("span");
    const text = span?.textContent ?? "";
    const start = stagePx * maxFont;
    let px = start;
    try {
      const canvas = document.createElement("canvas");
      const context = canvas.getContext("2d");
      if (context && typeof context.measureText === "function") {
        context.font = `italic 900 ${start}px Impact, Haettenschweiler, "Arial Narrow", sans-serif`;
        const measured = context.measureText(text).width;
        px = Math.min(start, start * ((stagePx * fraction) / Math.max(1, measured)));
      }
    } catch {
      // Keep the demo's maximum size when text measurement is unavailable.
    }
    parent.style.fontSize = `${px}px`;
  }

  function buildOverlay(subject: Subject, gen: number, reduced: boolean, theme?: PreparedTheme) {
    const root = document.createElement("div");
    root.className = ROOT_CLASS;
    root.dataset.generation = String(gen);
    root.dataset.motion = reduced ? "reduced" : "demo";
    root.setAttribute("role", "status");
    root.setAttribute("aria-live", "polite");
    root.style.position = "fixed";
    root.style.pointerEvents = "none";
    root.style.zIndex = "80";
    applyTheme(root, subject.color);

    const stage = layer("astillon-yt-stage");
    stage.style.position = "fixed";
    stage.style.bottom = "auto";
    stage.style.transformOrigin = "100% 100%";
    stage.style.transform = "scale(var(--yt-scale))";
    stage.style.pointerEvents = "none";

    const portrait = layer("astillon-yt-layer");
    portrait.dataset.layer = "portrait";
    const character = layer("astillon-yt-character");
    const portraitImage = document.createElement("img");
    portraitImage.alt = "";
    portraitImage.draggable = false;
    character.append(portraitImage);
    portrait.append(character);

    root.append(stage);
    applyPortraitTransform(root, subject.transform);
    applyInsets(root);
    if (theme) {
      const composition = composeTurnStage(stage, theme.design, theme.images, portrait, subject.name,
        game.i18n.localize("ASTILLON.YourTurn.Strip"));
      return { root, composition, duration: reduced ? 1250 : theme.duration };
    }

    for (const spec of SLICES) {
      const piece = layer(spec.tint ? "astillon-yt-layer can-tint" : "astillon-yt-layer");
      piece.dataset.layer = spec.id;
      piece.style.zIndex = String(spec.z);
      const image = document.createElement("img");
      image.className = "astillon-yt-slice";
      image.alt = "";
      image.draggable = false;
      const src = sliceUrl(spec.file);
      image.src = src;
      piece.append(image);
      if (spec.tint) {
        const tint = document.createElement("div");
        tint.className = "astillon-yt-tint";
        const color = spec.tint === "theme" ? subject.color : turnHighlight(subject.color);
        paintTint(tint, src, color);
        image.style.setProperty("display", "none", "important");
        piece.append(tint);
      }
      if (spec.text === "name") {
        const name = document.createElement("div");
        name.className = "astillon-yt-name";
        const span = document.createElement("span");
        span.textContent = subject.name;
        name.append(span);
        piece.append(name);
      }
      if (spec.text === "label") {
        const strip = document.createElement("div");
        strip.className = "astillon-yt-strip";
        const span = document.createElement("span");
        span.textContent = game.i18n.localize("ASTILLON.YourTurn.Strip");
        strip.append(span);
        piece.append(strip);
      }
      stage.append(piece);
      piece.dataset.enterMs = String(spec.enterMs);
      piece.dataset.exitMs = String(spec.exitMs);
    }

    portrait.style.zIndex = "50";
    stage.append(portrait);
    portrait.dataset.enterMs = String(PORTRAIT_ENTER_MS);
    portrait.dataset.exitMs = String(PORTRAIT_EXIT_MS);

    const stagePx = Number.parseInt(stage.style.width, 10) || 0;
    const name = stage.querySelector<HTMLElement>(".astillon-yt-name");
    const strip = stage.querySelector<HTMLElement>(".astillon-yt-strip");
    if (name) fitLine(name, stagePx, 0.65, 0.095);
    if (strip) fitLine(strip, stagePx, 0.31, 0.043);
    return { root, composition: undefined, duration: TURN_INTRO_MS };
  }

  function retainBlob(root: HTMLElement, url: string): void {
    if (!url.startsWith("blob:")) return;
    const previous = root.dataset.blobUrl ?? "";
    if (previous === url) return;
    if (previous) releaseOverlayBlob(root);
    root.dataset.blobUrl = url;
    // A visible preview and its decoding replacement may share the same portrait.
    liveBlobs.set(url, (liveBlobs.get(url) ?? 0) + 1);
  }

  function revealPortrait(root: HTMLElement, result: ArtResult): void {
    const character = root.querySelector<HTMLElement>(".astillon-yt-character");
    const image = character?.querySelector("img");
    if (!character || !image) return;
    character.classList.toggle("astillon-yt-frame", result.mode === "frame");
    character.classList.toggle("astillon-yt-sticker", result.mode === "sticker");
    character.classList.add("has-art");
    character.dataset.mode = result.mode;
    const fitted = fitTurnPortrait(result.width, result.height,
      Number.parseFloat(root.style.getPropertyValue("--yt-portrait-width")),
      result.mode === "frame");
    character.style.width = `${fitted.width}px`;
    character.style.height = `${fitted.height}px`;
    image.src = result.url;
    if (result.mode === "sticker") retainBlob(root, result.url);
  }

  function loadImage(src: string, signal?: AbortSignal): Promise<HTMLImageElement> {
    return new Promise((resolve, reject) => {
      signal?.throwIfAborted();
      const image = new Image();
      let settled = false;
      const aborted = () => finish(signal?.reason);
      const finish = (error?: unknown) => {
        if (settled) return;
        settled = true;
        clearTimeout(timeout);
        signal?.removeEventListener("abort", aborted);
        image.onload = image.onerror = null;
        if (error) { image.removeAttribute("src"); reject(error); }
        else resolve(image);
      };
      const timeout = setTimeout(() => finish(new Error(`Your Turn image timed out: ${src}`)), ART_LOAD_TIMEOUT_MS);
      signal?.addEventListener("abort", aborted, { once: true });
      image.onload = () => {
        // onload alone need not mean the browser has decoded the pixels for painting.
        void Promise.resolve().then(() => image.decode?.()).then(() => finish(), finish);
      };
      image.onerror = () => finish(new Error(`Your Turn image failed: ${src}`));
      image.src = src;
    });
  }

  function canvasToBlob(canvas: HTMLCanvasElement): Promise<Blob> {
    return new Promise((resolve, reject) => {
      if (typeof canvas.toBlob !== "function") {
        reject(new Error("your-turn blob unavailable"));
        return;
      }
      canvas.toBlob((blob) => {
        if (!blob) reject(new Error("your-turn blob empty"));
        else resolve(blob);
      }, "image/png");
    });
  }

  async function rasterize(image: HTMLImageElement, src: string, opaqueOnly: boolean, outlineMask: OutlineMask | null): Promise<ArtResult> {
    const drawn = scaledEdge(image.naturalWidth || image.width, image.naturalHeight || image.height);
    if (!drawn.width || !drawn.height) throw new Error("your-turn art empty");
    const canvas = document.createElement("canvas");
    canvas.width = drawn.width;
    canvas.height = drawn.height;
    const context = canvas.getContext("2d");
    if (!context) throw new Error("your-turn canvas unavailable");
    context.drawImage(image, 0, 0, drawn.width, drawn.height);

    let pixels: ImageData;
    try {
      pixels = context.getImageData(0, 0, drawn.width, drawn.height);
    } catch {
      // A tainted canvas cannot be dilated. Keep the raw image in the angular frame.
      return { mode: "frame", url: src, width: drawn.width, height: drawn.height };
    }

    if (isOpaqueAlpha(pixels.data, drawn.width * drawn.height)) {
      return { mode: "frame", url: src, width: drawn.width, height: drawn.height };
    }

    const radius = outlineRadius(drawn.width, drawn.height);
    // Only the outline mask changes. Composite the complete original RGBA art above it.
    const mask = await renderOutlineAsync(pixels.data, drawn.width, drawn.height, radius, opaqueOnly);
    const outlined = document.createElement("canvas");
    outlined.width = drawn.width + radius * 2;
    outlined.height = drawn.height + radius * 2;
    const outContext = outlined.getContext("2d");
    if (!outContext) throw new Error("your-turn canvas unavailable");
    outContext.putImageData(imageDataFrom(mask, outlined.width, outlined.height), 0, 0);
    drawOutlineExclusions(outContext, outlineMask, drawn.width, drawn.height, radius);
    outContext.drawImage(canvas, radius, radius);

    const blob = await canvasToBlob(outlined);
    const create = URL.createObjectURL;
    if (typeof create !== "function") throw new Error("your-turn blob url unavailable");
    return { mode: "sticker", url: create.call(URL, blob), width: outlined.width, height: outlined.height };
  }

  const artKey = (src: string, opaqueOnly: boolean, mask: OutlineMask | null = null) => JSON.stringify([src, opaqueOnly, mask?.image === src ? mask.strokes : []]);
  function prepareArt(src: string, opaqueOnly: boolean, outlineMask: OutlineMask | null): Promise<ArtResult> {
    const key = artKey(src, opaqueOnly, outlineMask);
    const cached = artCache.get(key);
    if (cached) { artCache.delete(key); artCache.set(key, cached); return Promise.resolve(cached); }
    const pending = pendingArt.get(key);
    if (pending) return pending;
    if ((failedArt.get(key) ?? 0) > Date.now()) return Promise.reject(new Error("Your Turn image retry deferred"));
    const job = prepareUncachedArt(src, opaqueOnly, outlineMask?.image === src ? outlineMask : null).then(result => {
      failedArt.delete(key);
      return rememberArt(key, result);
    }).catch(error => {
      failedArt.set(key, Date.now() + ART_RETRY_MS);
      throw error;
    }).finally(() => pendingArt.delete(key));
    pendingArt.set(key, job);
    return job;
  }

  async function prepareUncachedArt(src: string, opaqueOnly: boolean, outlineMask: OutlineMask | null): Promise<ArtResult> {
    const resolved = resolveArtUrl(src);
    let image: HTMLImageElement;
    let loaded = resolved;
    try {
      image = await loadImage(resolved);
    } catch (error) {
      if (resolved === src) throw error;
      image = await loadImage(src);
      loaded = src;
    }
    try {
      const prepared = await rasterize(image, loaded, opaqueOnly, outlineMask);
      if (prepared.url !== loaded) {
        try { await loadImage(prepared.url); }
        catch (error) { URL.revokeObjectURL(prepared.url); throw error; }
      }
      return prepared;
    } catch {
      // A portrait that cannot be outlined still has to appear.
      return { mode: "frame", url: loaded, width: image.naturalWidth || image.width, height: image.naturalHeight || image.height };
    }
  }

  async function firstArt(art: string[], opaqueOnly = false, outlineMask: OutlineMask | null = null): Promise<ArtResult | null> {
    for (const src of [...new Set([...art, "icons/svg/mystery-man.svg"])]) {
      try {
        return await prepareArt(src, opaqueOnly, outlineMask);
      } catch {
        // A failed custom path continues down the art chain.
      }
    }
    return null;
  }

  function preloadSlices(): Promise<void> {
    if (pendingSlices) return pendingSlices;
    pendingSlices = Promise.allSettled(SLICES.map(spec => loadImage(sliceUrl(spec.file)))).then(results => {
      // Allow a later attempt when the server temporarily could not serve a slice.
      if (results.some(result => result.status === "rejected")) pendingSlices = undefined;
    });
    return pendingSlices;
  }

  const documents = (collection: any): any[] => Array.from(collection?.values?.() ?? collection ?? []);

  function stopPreload(): void {
    preloadEpoch++;
    artQueue.clear();
  }

  function enqueueArt(art: string[], background = false, opaqueOnly = false, outlineMask: OutlineMask | null = null): void {
    if (!art.length || (background && artQueue.size >= ART_CACHE_LIMIT * 2)) return;
    const key = JSON.stringify([art, opaqueOnly, outlineMask]);
    const previous = artQueue.get(key);
    artQueue.set(key, { art, opaqueOnly, outlineMask, background: previous ? previous.background && background : background });
  }

  function drainArtQueue(): Promise<void> {
    if (pendingPreload) return pendingPreload;
    pendingPreload = (async () => {
      while (isEnabled() && artQueue.size) {
        const [key, entry] = [...artQueue].find(([, value]) => !value.background) ?? artQueue.entries().next().value!;
        artQueue.delete(key);
        // Background warming must not evict the scene/combat portraits just prepared.
        if (entry.background && artCache.size >= ART_CACHE_LIMIT) continue;
        const epoch = preloadEpoch;
        await new Promise<void>(resolve => {
          const idle = (globalThis as any).requestIdleCallback;
          if (typeof idle === "function") idle(() => resolve(), { timeout: 250 });
          else setTimeout(resolve, 25);
        });
        if (epoch !== preloadEpoch || !isEnabled()) continue;
        await firstArt(entry.art, entry.opaqueOnly, entry.outlineMask);
      }
    })().finally(() => { pendingPreload = undefined; });
    return pendingPreload;
  }

  async function preload(): Promise<void> {
    if (!isEnabled()) return;
    stopPreload();
    let needsElectric = false;
    // Only the current combat and viewed map need synthetic actors prepared now.
    for (const combatant of documents(game.combat?.combatants)) {
      const subject = subjectFromCombatant(combatant);
      needsElectric ||= subject.style === ELECTRIC_IMPACT;
      enqueueArt(subject.art, false, subject.opaqueOnly, subject.outlineMask);
    }
    if (canvas.ready) for (const token of documents(canvas.scene?.tokens)) {
      const subject = subjectFromCombatant({ actor: token.actor, token, name: token.name });
      needsElectric ||= subject.style === ELECTRIC_IMPACT;
      enqueueArt(subject.art, false, subject.opaqueOnly, subject.outlineMask);
    }
    // World actors are already instantiated; never walk inactive maps' token.actor getters.
    for (const actor of documents(game.actors)) {
      if (artQueue.size >= ART_CACHE_LIMIT * 2) break;
      enqueueArt(artChainFrom(actor, null, actor.img, actor.prototypeToken?.texture?.src, null), true, opaqueOutlineFrom(actor), outlineMaskFrom(actor));
    }
    await Promise.all([needsElectric ? preloadSlices() : undefined, drainArtQueue()]);
  }

  const artChanged = (changed: any) => Object.keys(changed ?? {}).some(key => ["img", "texture", "prototypeToken", "delta"].includes(key)
    || key.startsWith("texture.") || key.startsWith("prototypeToken.") || key.startsWith("delta.")
    || key === `flags.${moduleId}.${ART_FLAG}` || changed.flags?.[moduleId]?.[ART_FLAG] !== undefined
    || changed.flags?.[moduleId]?.[`-=${ART_FLAG}`] !== undefined);
  const outlineChanged = (changed: any) => [OUTLINE_FLAG, MASK_FLAG].some(flag => changed?.flags?.[moduleId]?.[flag] !== undefined
    || changed?.flags?.[moduleId]?.[`-=${flag}`] !== undefined
    || Object.keys(changed ?? {}).some(key => key === `flags.${moduleId}.${flag}` || key === `flags.${moduleId}.-=${flag}`));

  function warmActor(actor: any): void {
    if (!isEnabled()) return;
    enqueueArt(artChainFrom(actor, actor?.token?.baseActor, actor?.img, actor?.prototypeToken?.texture?.src, null), false, opaqueOutlineFrom(actor), outlineMaskFrom(actor));
    void drainArtQueue().catch(() => {});
  }

  function warmToken(token: any): void {
    if (!isEnabled() || token.parent?.id !== canvas.scene?.id) return;
    const subject = subjectFromCombatant({ actor: token.actor, token, name: token.name });
    enqueueArt(subject.art, false, subject.opaqueOnly, subject.outlineMask);
    void drainArtQueue().catch(() => {});
  }

  async function present(subject: Subject, owner?: EditorSession, automatic = false): Promise<void> {
    const gen = ++generation;
    removeOverlay();
    presentationOwner = owner;
    await renderPresentation(subject, gen, owner, automatic);
  }

  /** A draft refresh replaces the composition within its current generation, including during a cold load. */
  async function renderPresentation(subject: Subject, gen: number, owner?: EditorSession, automatic = false): Promise<void> {
    pendingStage?.abort();
    const request = pendingStage = new AbortController();
    const revision = owner?.artRevision;
    const current = () => !request.signal.aborted && generation === gen && presentationOwner === owner
      && !owner?.closed && owner?.artRevision === revision && (!automatic || isEnabled());
    const reduced = prefersReducedMotion();
    const art = firstArt(subject.art, subject.opaqueOnly, subject.outlineMask);
    try {
      if (subject.style !== ELECTRIC_IMPACT) {
        try {
          const [portrait, theme] = await Promise.all([art, loadTheme(subject.style, request.signal)]);
          if (current()) await mount(portrait, theme);
          return;
        } catch (error) {
          if (!current()) return;
          console.warn(`${moduleId} | Your Turn: using Electric Impact for ${subject.style}`, error);
        }
      }
      const [portrait] = await Promise.all([art, preloadSlices()]);
      if (current()) await mount(portrait);
    } finally {
      if (pendingStage === request) pendingStage = undefined;
    }

    async function mount(portrait: ArtResult | null, theme?: PreparedTheme): Promise<void> {
      const { root, composition, duration } = buildOverlay(subject, gen, reduced, theme);
      if (portrait) {
        revealPortrait(root, portrait);
        const image = root.querySelector<HTMLImageElement>(".astillon-yt-character img");
        try { await image?.decode?.(); }
        catch { releaseOverlayBlob(root); return; }
      }
      if (!current()) { releaseOverlayBlob(root); return; }
      const replacingDraft = !!owner && !!overlay;
      if (replacingDraft) removeOverlay(false);
      if (owner) {
        root.dataset.preview = "held";
        applyPortraitTransform(root, owner.transform ?? subject.transform);
        applyThemeColors(root, owner.color ?? subject.color);
      }
      document.body.append(root);
      overlay = root;
      try {
        if (composition) {
          watchComposition(root, composition.fit);
          if (!owner) {
            const animations: Animation[] = [];
            motions.set(root, animations);
            composition.play(duration, reduced, animations);
          }
        } else if (!owner) {
          for (const piece of Array.from(root.querySelectorAll<HTMLElement>(".astillon-yt-layer"))) {
            playLayer(root, piece, Number(piece.dataset.enterMs), Number(piece.dataset.exitMs), reduced);
          }
        }
      } catch (error) {
        removeOverlay(false);
        throw error;
      }
      if (!replacingDraft) void playStinger(subject.sound, gen, automatic);
      if (owner) return;
      removeTimer = setTimeout(() => {
        if (gen === generation && overlay === root) removeOverlay(false);
      }, duration);
    }
  }

  async function preview(actor: any, draft: ArtDraft | null = null, owner?: EditorSession): Promise<void> {
    try {
      if (owner?.closed) return;
      const subject = subjectFromActor(actor, draft);
      if (owner) {
        owner.transform = subject.transform;
        owner.color = subject.color;
        owner.outlineMask = subject.outlineMask;
        owner.artRevision = (owner.artRevision ?? 0) + 1;
      }
      await present(subject, owner);
    } catch (error) {
      reportEditorError("preview", error);
    }
  }

  function cancel(): void {
    generation += 1;
    presentationOwner = undefined;
    try {
      removeOverlay();
    } catch {
      overlay = null;
    }
  }

  function historyChanged(prior: CombatHistory, current: CombatHistory): boolean {
    if (!current.combatantId) return false;
    return (
      prior.combatantId !== current.combatantId
      || prior.round !== current.round
      || prior.turn !== current.turn
    );
  }

  function onCombatTurnChange(combat: any, prior: CombatHistory, current: CombatHistory): void {
    try {
      if (!isEnabled()) return;
      if (combat !== ui.combat?.viewed) return;
      if (!current.combatantId) return;
      if (!historyChanged(prior, current)) return;
      const combatant = combat.combatant;
      if (!combatant) return;
      void present(subjectFromCombatant(combatant), undefined, true).catch(error => console.warn(`${moduleId} | Your Turn playback`, error));
    } catch {
      // A bad portrait must not break the combat hook.
    }
  }

  function filePickerClass(): any {
    const picker = foundry.applications?.apps?.FilePicker;
    return picker?.implementation ?? picker ?? (globalThis as any).FilePicker;
  }

  function reportEditorError(action: string, error: unknown): void {
    console.error(`${moduleId} | Your Turn ${action}`, error);
    const detail = error instanceof Error ? error.message : String(error);
    ui.notifications?.error?.(`Your Turn: could not ${action}. ${detail}`);
  }

  async function openFilePicker(input: HTMLInputElement, type: "image" | "audio" = "image"): Promise<void> {
    const Picker = filePickerClass();
    try {
      if (typeof Picker !== "function") throw new Error("Foundry's file browser is unavailable.");
      const picker = new Picker({
        type,
        current: input.value,
        field: input,
        callback: (path: string) => {
          if (!input.isConnected) return;
          input.value = path;
          const EventClass = input.ownerDocument.defaultView?.Event ?? Event;
          input.dispatchEvent(new EventClass("change", { bubbles: true }));
        },
      });
      if (typeof picker.browse === "function") await picker.browse();
      else await picker.render({ force: true });
    } catch (error) {
      reportEditorError("open the file browser", error);
    }
  }

  async function writeFlags(actor: any, form: HTMLElement, owner: EditorSession): Promise<void> {
    if (actor?.isOwner === false || typeof actor?.update !== "function") throw new Error("You do not have permission to edit this actor.");
    const draft = editorDraft(form, owner);
    const initial = owner.initial;
    const hex = normalizeHexColor(draft.color);
    if (!hex) throw new Error("Choose a valid six-digit hex color.");
    // Write one delta. Changing only the style must not pin inherited art, color or masks on a token.
    const changes: Record<string, unknown> = {};
    const set = (key: string, value: unknown) => { changes[`flags.${moduleId}.${key}`] = value; };
    const optional = (key: string, value: string) => set(value ? key : `-=${key}`, value || null);
    if (draft.style !== initial?.style) optional(STYLE_FLAG, draft.style ? turnStyle(draft.style) : "");
    if (draft.art !== initial?.art) optional(ART_FLAG, draft.art.trim());
    if (draft.color !== initial?.color) set(COLOR_FLAG, hex);
    if (draft.sound !== initial?.sound) optional(SOUND_FLAG, draft.sound?.trim() ?? "");
    if (draft.transform?.x !== initial?.transform?.x || draft.transform?.y !== initial?.transform?.y
      || draft.transform?.scale !== initial?.transform?.scale) set(TRANSFORM_FLAG, draft.transform);
    if (draft.opaqueOnly !== initial?.opaqueOnly) set(OUTLINE_FLAG, draft.opaqueOnly);
    if (draft.outlineMask !== initial?.outlineMask) set(MASK_FLAG, normalizeOutlineMask(draft.outlineMask));
    if (!Object.keys(changes).length) return;
    await actor.update(changes);
    if (draft.art !== initial?.art || draft.opaqueOnly !== initial?.opaqueOnly || draft.outlineMask !== initial?.outlineMask) {
      if (draft.art.trim()) failedArt.delete(artKey(draft.art.trim(), !!draft.opaqueOnly, draft.outlineMask));
      warmActor(actor);
    }
  }

  function editorDraft(element: HTMLElement, owner?: EditorSession): ArtDraft {
    const style = element.querySelector<HTMLInputElement>("[name=yourTurnStyle]");
    const art = element.querySelector<HTMLInputElement>("[name=yourTurnArt]");
    const color = element.querySelector<HTMLInputElement>("[name=yourTurnColor]");
    const sound = element.querySelector<HTMLInputElement>("[name=yourTurnSound]");
    if (!style || !art || !color || !sound) throw new Error("The editor fields are missing; close it and open it again.");
    const x = element.querySelector<HTMLInputElement>("[name=yourTurnPortraitX]")?.valueAsNumber;
    const y = element.querySelector<HTMLInputElement>("[name=yourTurnPortraitY]")?.valueAsNumber;
    const scale = element.querySelector<HTMLInputElement>("[name=yourTurnPortraitScale]")?.valueAsNumber;
    return { art: art.value, color: color.value, sound: sound.value, style: style.value,
      opaqueOnly: element.querySelector<HTMLInputElement>("[name=yourTurnOpaqueOutline]")?.checked === true,
      outlineMask: owner?.outlineMask,
      transform: normalizePortraitTransform({ x, y, scale: Number(scale) / 100 }) };
  }

  function editorContent(actor: any): string {
    const art = trimmed(flagRaw(actor, ART_FLAG));
    const baseActor = actor?.token?.baseActor;
    const color = colorFrom(actor, baseActor, null);
    const sound = trimmed(flagRaw(actor, SOUND_FLAG));
    const transform = transformFrom(actor);
    const label = (key: string) => escapeHtml(game.i18n.localize(`ASTILLON.YourTurn.${key}`));
    // The synthetic actor includes base flags. Only a delta flag represents a token's own choice.
    const inherits = baseActor && baseActor !== actor;
    const own = flagRaw(inherits ? actor.token.delta ?? actor : actor, STYLE_FLAG);
    const selected = inherits && own == null ? "" : turnStyle(own);
    const baseStyle = inherits ? turnStyle(flagRaw(baseActor, STYLE_FLAG)) : "";
    // DialogV2 owns the surrounding form. Nested forms are discarded by HTML parsing.
    return `<div class="astillon-yt-editor">
      <input type="hidden" name="yourTurnStyle" value="${escapeHtml(selected)}" data-base="${escapeHtml(baseStyle)}">
      <div class="astillon-yt-picker" role="group" aria-label="${label("Style")}">
        <div class="yt-current">
          <img alt="" width="60" height="60">
          <span aria-live="polite"><strong></strong><small></small></span>
          <button type="button" class="yt-browse" aria-expanded="false">${label("BrowseStyles")}</button>
        </div>
        <div class="yt-library" hidden>
          <div class="yt-find">
            <input type="search" aria-label="${label("SearchStyles")}" placeholder="${label("SearchStyles")}" autocomplete="off">
            <span role="status"></span>
          </div>
          <div class="yt-categories" role="group" aria-label="${label("Category")}"></div>
          <div class="yt-results"></div>
          <div class="yt-empty" hidden>
            <p>${label("NoStyles")}</p>
            <button type="button">${label("ClearFilters")}</button>
          </div>
          ${inherits ? `<button type="button" class="yt-inherit">${label("InheritStyle")} (${label(`Styles.${baseStyle}`)})</button>` : ""}
        </div>
      </div>
      <div class="astillon-yt-settings">
      <p class="hint">${label("StyleHint")}</p>
      <label class="astillon-yt-editor-label">
        <span>${escapeHtml(game.i18n.localize("ASTILLON.YourTurn.Art"))}</span>
        <span class="astillon-yt-editor-file">
          <input type="text" name="yourTurnArt" value="${escapeHtml(art)}">
          <button type="button" data-action="browse">${escapeHtml(game.i18n.localize("ASTILLON.YourTurn.Browse"))}</button>
        </span>
      </label>
      <label class="astillon-yt-outline-toggle">
        <input type="checkbox" name="yourTurnOpaqueOutline" ${opaqueOutlineFrom(actor) ? "checked" : ""}>
        <span>${label("OpaqueOutline")}</span>
      </label>
      <p class="hint">${label("OpaqueOutlineHint")}</p>
      <button type="button" data-action="paint-outline">${label("PaintOutline")}</button>
      <p class="hint">${label("PaintOutlineHint")}</p>
      <fieldset class="astillon-yt-placement">
        <legend>${label("Placement")}</legend>
        <div class="astillon-yt-placement-row">
          <div class="astillon-yt-nudger" role="group" aria-label="${label("Placement")}">
            <button type="button" data-action="nudge-up" title="${label("Up")}" aria-label="${label("Up")}">↑</button>
            <button type="button" data-action="nudge-left" title="${label("Left")}" aria-label="${label("Left")}">←</button>
            <button type="button" data-action="reset-portrait" title="${label("ResetPlacement")}" aria-label="${label("ResetPlacement")}">↺</button>
            <button type="button" data-action="nudge-right" title="${label("Right")}" aria-label="${label("Right")}">→</button>
            <button type="button" data-action="nudge-down" title="${label("Down")}" aria-label="${label("Down")}">↓</button>
          </div>
          <div class="astillon-yt-placement-fields">
            <label>${label("Horizontal")}<input type="number" name="yourTurnPortraitX" value="${transform.x}" min="-1000" max="1000" step="1"></label>
            <label>${label("Vertical")}<input type="number" name="yourTurnPortraitY" value="${transform.y}" min="-1000" max="1000" step="1"></label>
          </div>
        </div>
        <label class="astillon-yt-editor-label">${label("PortraitScale")}
          <span class="astillon-yt-scale-controls">
            <button type="button" data-action="scale-down" aria-label="${label("Smaller")}" title="${label("Smaller")}">−</button>
            <input type="range" name="yourTurnPortraitScaleSlider" aria-label="${label("PortraitScale")}" min="25" max="300" step="1" value="${Math.round(transform.scale * 100)}">
            <input type="number" name="yourTurnPortraitScale" aria-label="${label("PortraitScale")}" min="25" max="300" step="1" value="${Math.round(transform.scale * 100)}">
            <button type="button" data-action="scale-up" aria-label="${label("Larger")}" title="${label("Larger")}">+</button>
          </span>
        </label>
        <p class="hint">${label("PlacementHint")}</p>
      </fieldset>
      <label class="astillon-yt-editor-label">
        <span>${escapeHtml(game.i18n.localize("ASTILLON.YourTurn.Color"))}</span>
        <input type="color" name="yourTurnColor" value="${escapeHtml(color)}">
      </label>
      <label class="astillon-yt-editor-label">
        <span>${escapeHtml(game.i18n.localize("ASTILLON.YourTurn.Sound"))}</span>
        <span class="astillon-yt-editor-file">
          <input type="text" name="yourTurnSound" value="${escapeHtml(sound)}" placeholder="${escapeHtml(game.i18n.localize("ASTILLON.YourTurn.SoundPlaceholder"))}">
          <button type="button" data-action="browse-sound">${escapeHtml(game.i18n.localize("ASTILLON.YourTurn.Browse"))}</button>
        </span>
      </label>
      <p class="hint">${escapeHtml(game.i18n.localize("ASTILLON.YourTurn.SoundHint"))}</p>
      </div>
      <p class="hint">${label("PreviewHint")}</p>
      <div class="astillon-yt-preview-actions">
        <button type="button" data-action="preview">${label("Preview")}</button>
        <button type="button" data-action="stop-preview">${label("StopPreview")}</button>
      </div>
    </div>`;
  }

  function stopEditorPreview(owner: EditorSession): void {
    if (presentationOwner === owner) cancel();
  }

  function refreshEditorArt(actor: any, form: HTMLElement, owner: EditorSession, styleChanged = false): void {
    const revision = owner.artRevision = (owner.artRevision ?? 0) + 1;
    const root = overlay, gen = generation;
    if (owner.closed || presentationOwner !== owner) return;
    const subject = subjectFromActor(actor, editorDraft(form, owner));
    if (styleChanged || pendingStage || !root) {
      void renderPresentation(subject, gen, owner).catch(error => {
        if (!owner.closed && generation === gen && owner.artRevision === revision) reportEditorError("update the preview", error);
      });
      return;
    }
    const current = () => !owner.closed && owner.artRevision === revision && generation === gen
      && presentationOwner === owner && overlay === root;
    void (async () => {
      const art = await firstArt(subject.art, subject.opaqueOnly, subject.outlineMask);
      if (!art || !current()) return;
      await loadImage(art.url);
      if (!current()) return;
      releaseOverlayBlob(root); revealPortrait(root, art);
    })().catch(error => { if (current()) reportEditorError("update the outline", error); });
  }

  async function paintOutline(actor: any, form: HTMLElement, owner: EditorSession): Promise<void> {
    if (owner.closed || owner.painting) return;
    owner.painting = true;
    let painter: ReturnType<typeof createOutlinePainter> | undefined;
    try {
      const subject = subjectFromActor(actor, editorDraft(form, owner));
      let loaded: { image: HTMLImageElement; src: string } | undefined;
      for (const src of subject.art) {
        try { loaded = { image: await loadImage(resolveArtUrl(src)), src }; break; } catch { /* Try the art fallback. */ }
      }
      if (!loaded) throw new Error("Choose a readable portrait before painting its outline.");
      if (owner.closed) return;
      const size = scaledEdge(loaded.image.naturalWidth, loaded.image.naturalHeight);
      const source = document.createElement("canvas"); source.width = size.width; source.height = size.height;
      const context = source.getContext("2d")!; context.drawImage(loaded.image, 0, 0, size.width, size.height);
      const pixels = context.getImageData(0, 0, size.width, size.height);
      if (isOpaqueAlpha(pixels.data, size.width * size.height)) throw new Error("This portrait uses the solid-image frame. Outline painting requires artwork with a transparent background.");
      const radius = outlineRadius(size.width, size.height);
      const white = await renderOutlineAsync(pixels.data, size.width, size.height, radius, subject.opaqueOnly);
      if (owner.closed) return;
      const label = (key: string) => game.i18n.localize(`ASTILLON.YourTurn.${key}`);
      painter = createOutlinePainter(source, white, radius, subject.outlineMask, loaded.src, {
        hint: label("MaskHint"), brush: label("MaskBrush"), undo: label("MaskUndo"), clear: label("MaskClear"),
        show: label("MaskShow"), limit: label("MaskLimit"), strokeLimit: label("MaskStrokeLimit"),
      });
      const result = await foundry.applications.api.DialogV2.wait({
        classes: ["dialog", "astillon-your-turn-dialog"],
        window: { title: label("PaintOutline") }, position: { width: 620 }, modal: true,
        content: '<div data-outline-painter></div>', rejectClose: false,
        buttons: [
          { action: "apply", label: label("MaskApply"), callback: () => painter!.read() },
          { action: "cancel", label: "Cancel" },
        ],
        render: (first: any, second: any) => { editorElement(first, second)?.querySelector("[data-outline-painter]")?.replaceChildren(painter!.element); },
        close: () => painter?.destroy(),
      });
      if (result && typeof result === "object" && !owner.closed) {
        owner.outlineMask = normalizeOutlineMask(result);
        refreshEditorArt(actor, form, owner);
      }
    } catch (error) { if (!owner.closed) reportEditorError("paint the outline", error); }
    finally { owner.painting = false; painter?.destroy(); }
  }

  function bindEditor(element: HTMLElement, actor: any, owner: EditorSession): void {
    const form = element.querySelector<HTMLElement>(".astillon-yt-editor");
    if (!form || boundEditors.has(form)) return;
    boundEditors.add(form);
    owner.initial ??= editorDraft(form, owner);
    bindStyleBrowser(form, sliceUrl, key => game.i18n.localize(`ASTILLON.YourTurn.${key}`),
      () => refreshEditorArt(actor, form, owner, true));
    form.querySelector<HTMLButtonElement>("[data-action=browse]")?.addEventListener("click", (event) => {
      event.preventDefault();
      event.stopPropagation();
      const input = form.querySelector<HTMLInputElement>("[name=yourTurnArt]");
      if (input) void openFilePicker(input);
    });
    form.querySelector<HTMLButtonElement>("[data-action=browse-sound]")?.addEventListener("click", (event) => {
      event.preventDefault();
      event.stopPropagation();
      const input = form.querySelector<HTMLInputElement>("[name=yourTurnSound]");
      if (input) void openFilePicker(input, "audio");
    });
    form.querySelector<HTMLButtonElement>("[data-action=preview]")?.addEventListener("click", (event) => {
      event.preventDefault();
      event.stopPropagation();
      void preview(actor, editorDraft(form, owner), owner);
    });
    form.querySelector<HTMLButtonElement>("[data-action=stop-preview]")?.addEventListener("click", (event) => {
      event.preventDefault();
      event.stopPropagation();
      stopEditorPreview(owner);
    });
    const sound = form.querySelector<HTMLInputElement>("[name=yourTurnSound]");
    for (const event of ["input", "change"]) sound?.addEventListener(event, () => stopEditorPreview(owner));
    form.querySelector<HTMLInputElement>("[name=yourTurnOpaqueOutline]")?.addEventListener("change", () => {
      refreshEditorArt(actor, form, owner);
    });
    form.querySelector<HTMLButtonElement>("[data-action=paint-outline]")?.addEventListener("click", event => {
      event.preventDefault(); event.stopPropagation(); void paintOutline(actor, form, owner);
    });
    const color = form.querySelector<HTMLInputElement>("[name=yourTurnColor]")!;
    const updateColor = () => {
      const hex = normalizeHexColor(color.value);
      if (!hex || owner.closed) return;
      owner.color = hex; // Retain the latest draft while portrait loading/decoding is pending.
      if (presentationOwner === owner && overlay?.dataset.preview === "held") applyThemeColors(overlay, hex);
    };
    // input fires while dragging inside the picker; change is a commit/fallback event.
    for (const event of ["input", "change"]) color.addEventListener(event, updateColor);
    const x = form.querySelector<HTMLInputElement>("[name=yourTurnPortraitX]")!;
    const y = form.querySelector<HTMLInputElement>("[name=yourTurnPortraitY]")!;
    const scale = form.querySelector<HTMLInputElement>("[name=yourTurnPortraitScale]")!;
    const slider = form.querySelector<HTMLInputElement>("[name=yourTurnPortraitScaleSlider]")!;
    const updatePlacement = (commit = false) => {
      const transform = editorDraft(form).transform!;
      if (commit) {
        x.value = String(transform.x); y.value = String(transform.y);
        scale.value = String(Math.round(transform.scale * 100));
      }
      slider.value = String(Math.round(transform.scale * 100));
      owner.transform = transform; // Also used if this preview's artwork is still loading.
      if (!owner.closed && presentationOwner === owner && overlay?.dataset.preview === "held") {
        applyPortraitTransform(overlay, transform);
      }
    };
    for (const input of [x, y, scale, slider]) {
      for (const event of ["input", "change"]) input.addEventListener(event, () => {
        if (input === slider) scale.value = slider.value;
        updatePlacement(event === "change" || input === slider);
      });
    }
    for (const button of Array.from(form.querySelectorAll<HTMLButtonElement>(".astillon-yt-placement button"))) {
      button.addEventListener("click", (event) => {
        event.preventDefault(); event.stopPropagation();
        const fine = event.shiftKey;
        const move = fine ? 1 : 10;
        const zoom = fine ? 1 : 5;
        const action = button.dataset.action;
        if (action === "nudge-left") x.value = String((x.valueAsNumber || 0) - move);
        if (action === "nudge-right") x.value = String((x.valueAsNumber || 0) + move);
        if (action === "nudge-up") y.value = String((y.valueAsNumber || 0) - move);
        if (action === "nudge-down") y.value = String((y.valueAsNumber || 0) + move);
        if (action === "scale-down") scale.value = String((scale.valueAsNumber || 100) - zoom);
        if (action === "scale-up") scale.value = String((scale.valueAsNumber || 100) + zoom);
        if (action === "reset-portrait") { x.value = y.value = "0"; scale.value = "100"; }
        updatePlacement(true);
      });
    }
  }

  function editorElement(first: any, second: any): HTMLElement | null {
    if (second?.element instanceof HTMLElement) return second.element;
    if (first?.element instanceof HTMLElement) return first.element;
    if (second instanceof HTMLElement) return second;
    if (first instanceof HTMLElement) return first;
    return null;
  }

  async function openEditor(actor: any): Promise<void> {
    if (!actor) return;
    const owner: EditorSession = { closed: false, outlineMask: outlineMaskFrom(actor) };
    try {
      const DialogV2 = foundry.applications?.api?.DialogV2;
      if (typeof DialogV2?.wait !== "function") {
        openFallbackEditor(actor);
        return;
      }
      await DialogV2.wait({
        classes: ["dialog", "astillon-your-turn-dialog"],
        window: { title: game.i18n.localize("ASTILLON.YourTurn.EditorTitle") },
        position: { width: 560 },
        content: editorContent(actor),
        buttons: [
          {
            action: "save",
            icon: "fas fa-save",
            label: game.i18n.localize("ASTILLON.YourTurn.Save"),
            default: true,
            callback: async (_event: Event, button: HTMLButtonElement, dialog: any) => {
              // Read this dialog's form, never another actor's last-opened editor.
              const element = htmlRoot(dialog?.element) ?? button.form;
              if (!element) throw new Error("The editor form is unavailable.");
              try { await writeFlags(actor, element, owner); }
              catch (error) { reportEditorError("save Your Turn preferences", error); throw error; }
            },
          },
          { action: "cancel", label: "Cancel" },
        ],
        render: (first: any, second: any) => {
          const element = editorElement(first, second);
          if (element) bindEditor(element, actor, owner);
        },
        close: () => { owner.closed = true; stopEditorPreview(owner); },
        rejectClose: false,
      });
    } catch (error) {
      // rejectClose:false handles normal dismissal; other failures must be visible.
      reportEditorError("open the editor", error);
    } finally {
      owner.closed = true;
      stopEditorPreview(owner);
    }
  }

  function openFallbackEditor(actor: any): void {
    const owner: EditorSession = { closed: false, outlineMask: outlineMaskFrom(actor) };
    const wrap = document.createElement("div");
    wrap.className = "astillon-yt-editor-fallback";
    wrap.innerHTML = editorContent(actor);
    const save = document.createElement("button");
    save.type = "button";
    save.dataset.action = "save";
    save.textContent = game.i18n.localize("ASTILLON.YourTurn.Save");
    save.addEventListener("click", () => {
      void writeFlags(actor, wrap, owner)
        .then(() => { owner.closed = true; stopEditorPreview(owner); wrap.remove(); })
        .catch(error => reportEditorError("save Your Turn preferences", error));
    });
    const dismiss = document.createElement("button");
    dismiss.type = "button";
    dismiss.textContent = "Cancel";
    dismiss.addEventListener("click", () => { owner.closed = true; stopEditorPreview(owner); wrap.remove(); });
    wrap.append(save, dismiss);
    document.body.append(wrap);
    bindEditor(wrap, actor, owner);
  }

  function configureLabel(): string {
    return game.i18n.localize("ASTILLON.YourTurn.Configure");
  }

  function sheetIsEditable(sheet: any): boolean {
    return sheet?.isEditable === true;
  }

  function onActorSheetHeaderButtons(sheet: any, buttons: any[]): void {
    if (!sheetIsEditable(sheet) || !Array.isArray(buttons)) return;
    if (buttons.some((button) => button?.class === CONFIGURE_CLASS)) return;
    const actor = sheet.actor ?? sheet.document;
    if (!actor) return;
    buttons.unshift({
      class: CONFIGURE_CLASS,
      icon: "fas fa-bolt",
      label: configureLabel(),
      onclick: () => {
        void openEditor(actor);
      },
    });
  }

  function onHeaderControls(app: any, controls: any[]): void {
    if (!Array.isArray(controls)) return;
    if (app?.document?.documentName !== "Actor") return;
    if (!sheetIsEditable(app)) return;
    if (controls.some((control) => control?.action === CONFIGURE_ACTION || control?.class === CONFIGURE_CLASS)) return;
    controls.push({
      icon: "fas fa-bolt",
      label: configureLabel(),
      action: CONFIGURE_ACTION,
      class: CONFIGURE_CLASS,
      onClick: () => {
        void openEditor(app.document);
      },
    });
  }

  function htmlRoot(value: any): HTMLElement | null {
    if (typeof HTMLElement !== "undefined" && value instanceof HTMLElement) return value;
    if (value?.element instanceof HTMLElement) return value.element;
    if (value?.[0] instanceof HTMLElement) return value[0];
    return null;
  }

  function onRenderApplicationV2(app: any, element: any): void {
    try {
      if (app?.document?.documentName !== "Actor") return;
      if (!sheetIsEditable(app)) return;
      const root = htmlRoot(element) ?? htmlRoot(app?.element);
      if (!root) return;
      if (root.querySelector(`.${CONFIGURE_CLASS}`)) return;
      const header = root.querySelector(".window-header") ?? root;
      const button = document.createElement("button");
      button.type = "button";
      button.className = CONFIGURE_CLASS;
      button.dataset.action = CONFIGURE_ACTION;
      button.textContent = configureLabel();
      button.addEventListener("click", (event) => {
        event.preventDefault();
        event.stopPropagation();
        void openEditor(app.document);
      });
      header.append(button);
    } catch {
      // A sheet header must still render.
    }
  }

  return {
    id: FEATURE_ID,
    api: {
      preview,
      cancel,
      preload,
      configure: openEditor,
    },
    init() {
      const localize = (key: string) => game.i18n.localize(key);
      game.settings.register(moduleId, SETTING_ENABLED, {
        name: localize("ASTILLON.YourTurn.Enabled"),
        hint: localize("ASTILLON.YourTurn.EnabledHint"),
        scope: "world",
        config: true,
        type: createBooleanField(),
        default: false,
        // Old user-scoped Setting documents can still emit this callback after upgrade.
        // Only the authoritative world value may stop playback.
        onChange: () => {
          if (!isEnabled()) { stopPreload(); cancel(); }
          else void preload().catch(error => console.warn(`${moduleId} | Your Turn preload`, error));
        },
      });
      game.settings.register(moduleId, SETTING_SCALE, {
        name: localize("ASTILLON.YourTurn.Scale"),
        hint: localize("ASTILLON.YourTurn.ScaleHint"),
        scope: "world",
        config: true,
        type: createNumberField({ min: 0.5, max: 1.5, step: 0.05 }),
        default: 1,
      });
      game.settings.register(moduleId, SETTING_HOLD, {
        name: localize("ASTILLON.YourTurn.Hold"),
        hint: localize("ASTILLON.YourTurn.HoldHint"),
        scope: "world",
        config: true,
        type: createNumberField({ min: 0.5, max: 4, step: 0.05 }),
        default: 1.45,
      });
      game.settings.register(moduleId, SETTING_PORTRAIT_WIDTH, {
        name: localize("ASTILLON.YourTurn.PortraitWidth"),
        hint: localize("ASTILLON.YourTurn.PortraitWidthHint"),
        scope: "world",
        config: true,
        type: createNumberField({ min: 100, max: 1000, step: 10 }),
        default: DEFAULT_PORTRAIT_WIDTH,
      });

      Hooks.on("combatTurnChange", onCombatTurnChange);
      Hooks.on("collapseSidebar", refreshInsets);
      Hooks.on("getActorSheetHeaderButtons", onActorSheetHeaderButtons);
      Hooks.on("getHeaderControlsApplicationV2", onHeaderControls);
      Hooks.on("renderApplicationV2", onRenderApplicationV2);
      Hooks.on("createActor", warmActor);
      Hooks.on("updateActor", (actor: any, changed: any) => { if (artChanged(changed) || outlineChanged(changed)) warmActor(actor); });
      Hooks.on("createToken", warmToken);
      Hooks.on("updateToken", (token: any, changed: any) => { if (artChanged(changed) || outlineChanged(changed)) warmToken(token); });
      const warmCombatant = (combatant: any) => {
        if (!isEnabled() || combatant.parent?.id !== game.combat?.id) return;
        const subject = subjectFromCombatant(combatant);
        enqueueArt(subject.art, false, subject.opaqueOnly, subject.outlineMask); void drainArtQueue().catch(() => {});
      };
      Hooks.on("createCombatant", warmCombatant);
      Hooks.on("updateCombatant", (combatant: any, changed: any) => { if (artChanged(changed) || changed.actorId || changed.tokenId) warmCombatant(combatant); });
      Hooks.on("canvasReady", () => { void preload().catch(error => console.warn(`${moduleId} | Your Turn preload`, error)); });
      Hooks.on("canvasTearDown", () => { stopPreload(); cancel(); });
      Hooks.on("userConnected", () => { void migrateWorldSettings(); });
      Hooks.on("updateUser", () => { void migrateWorldSettings(); });
    },
    ready() {
      // Every client warms portraits; only the primary settings-authorized GM seeds shared settings.
      void preload().catch(error => console.warn(`${moduleId} | Your Turn preload`, error));
      return migrateWorldSettings();
    },
  };
}
