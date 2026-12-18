import { turnCatalog } from "./your-turn-catalog.js";
import type { TurnDesign } from "./your-turn-composition.js";

export const ELECTRIC_IMPACT = "electric-impact";
const styles = new Map(turnCatalog.map(entry => [entry.id, entry]));

export function turnStyle(value: unknown): string {
  return typeof value === "string" && styles.has(value) ? value : ELECTRIC_IMPACT;
}

export type PreparedTheme = {
  design: TurnDesign;
  images: HTMLImageElement[];
  duration: number;
};

/** Keep small manifests only. The browser caches PNGs by URL, while each stage owns its decoded nodes. */
export function createThemeLoader(
  assetUrl: (file: string) => string,
  loadImage: (url: string, signal: AbortSignal) => Promise<HTMLImageElement>,
  timeoutMs: number,
) {
  const recent = new Map<string, TurnDesign>();

  return async (id: string, signal: AbortSignal): Promise<PreparedTheme> => {
    const entry = styles.get(id);
    if (!entry) throw new Error("Unknown Your Turn style");
    // All paths start at a catalog entry, never an actor-supplied path.
    // Collections can share artwork beside their individual manifests.
    const folder = `themes/${entry.manifest.slice(0, entry.manifest.lastIndexOf("/") + 1)}`;
    const request = new AbortController();
    const abort = () => request.abort();
    signal.throwIfAborted();
    signal.addEventListener("abort", abort, { once: true });
    const timeout = setTimeout(abort, timeoutMs);
    try {
      let design = recent.get(id);
      if (!design) {
        const response = await fetch(assetUrl(`themes/${entry.manifest}`), { signal: request.signal });
        if (!response.ok) throw new Error(`Your Turn ${entry.id}: HTTP ${response.status}`);
        design = await response.json() as TurnDesign;
        if (design.id !== entry.id || !design.layers.length || design.layers.length > 12 ||
            design.layers.some(layer => !/^[a-z0-9-]+\.png$/.test(layer.file))) {
          throw new Error(`Invalid Your Turn design: ${entry.id}`);
        }
      }
      request.signal.throwIfAborted();
      const images = await Promise.all(design.layers.map(layer => loadImage(assetUrl(folder + layer.file), request.signal)));
      request.signal.throwIfAborted();
      recent.delete(id);
      recent.set(id, design);
      if (recent.size > 3) recent.delete(recent.keys().next().value!);
      return { design, images, duration: entry.durationMs };
    } catch (error) {
      if (!signal.aborted) recent.delete(id);
      throw error;
    } finally {
      clearTimeout(timeout);
      signal.removeEventListener("abort", abort);
      abort(); // Cancel sibling decodes if any slice failed.
    }
  };
}
