// The media of an explainer, for its overview page "Medienübersicht" (medien/): every image, audio file and video the
// pages use (an image given by language with each language's file), with where they come from and under which licence. For speech a model made, it names the model and the
// voice and says that it is AI-generated, as the file's own marking does (shared/audio.ts), so that anyone can check
// the quality and the credits in one place: for an image its author, its source and its licence as the content gives
// them, which a licence with attribution asks for (lernapps/apps#417). Pure and without Node: the build writes the
// page from it, and notes an image whose credit it cannot show in full (creditHint).
import { allBlocks, type Block, type Chapter, type ModelFile, type Page, type Site, type Text } from "./content.ts";
import type { AudioMeta } from "../shared/audio.ts";
import { imagePaths } from "../shared/blocks/block.ts";

/** A page that uses a medium. */
export interface PageRef {
  chapter: Chapter;
  page: Page;
}

export type MediaItem =
  | { kind: "image"; name: string; alt: Text; source?: Text; author?: Text; licence?: string; uses: PageRef[] }
  | { kind: "model"; name: string; model: ModelFile; uses: PageRef[] }
  | { kind: "audio"; name: string; meta: AudioMeta; uses: PageRef[] }
  | { kind: "video"; youtube: string; title: string; channel: string; uses: PageRef[] };

/** The blocks of a block's material (a task's figures and tables), which are no blocks of the page. */
function materialOf(block: Block): readonly Block[] {
  return "material" in block && Array.isArray(block.material) ? (block.material as readonly Block[]) : [];
}

/** The names (audio/<name>.mp3) of the audio files a block uses, in order. */
export function audioOf(block: Block): string[] {
  const items = "items" in block && Array.isArray(block.items) ? (block.items as readonly { audio?: unknown }[]) : [];
  return items.flatMap((item) => (typeof item.audio === "string" ? [`audio/${item.audio}`] : []));
}

/** Every medium of the app, once, in the order of first use; audio files no page uses come last. */
export function mediaOf(site: Site): MediaItem[] {
  const items = new Map<string, MediaItem>();
  const use = (key: string, make: () => MediaItem, at: PageRef) => {
    const item = items.get(key) ?? make();
    items.set(key, item);
    if (!item.uses.some((ref) => ref.page === at.page)) item.uses.push(at);
  };
  for (const chapter of site.chapters) {
    for (const page of chapter.pages) {
      const at = { chapter, page };
      for (const outer of allBlocks(page.blocks)) {
        for (const block of [outer, ...materialOf(outer)]) {
          if ((block.type === "figure" || block.type === "labelled-figure") && block.image !== undefined) {
            const { image, alt, source, author, licence } = block;
            for (const name of imagePaths(image)) {
              use(
                name,
                () => ({
                  kind: "image",
                  name,
                  alt,
                  ...(source === undefined ? {} : { source }),
                  ...(author === undefined ? {} : { author }),
                  ...(licence === undefined ? {} : { licence }),
                  uses: [],
                }),
                at,
              );
            }
          }
          // a 3D model of a labelled figure, with its own credit (dec-labelled-figure-3d)
          const model = block.type === "labelled-figure" ? block.model : undefined;
          const file = model === undefined ? undefined : site.models?.get(model);
          if (model !== undefined && file !== undefined) {
            use(model, () => ({ kind: "model", name: model, model: file, uses: [] }), at);
          }
          if (block.type === "video") {
            const { youtube, title, channel } = block;
            use(`video:${youtube}`, () => ({ kind: "video", youtube, title, channel, uses: [] }), at);
          }
          for (const name of audioOf(block)) {
            const file = site.audio.get(name);
            if (file !== undefined) use(name, () => ({ kind: "audio", name, meta: file.meta, uses: [] }), at);
          }
        }
      }
    }
  }
  for (const [name, file] of site.audio) {
    if (!items.has(name)) items.set(name, { kind: "audio", name, meta: file.meta, uses: [] });
  }
  return [...items.values()];
}

/** A licence as SPDX writes it (CC-BY-SA-4.0, CC0-1.0, MIT), or gemeinfrei: one word, no author, no spaces. */
export const LICENCE = /^(?:[A-Za-z0-9.+-]+|gemeinfrei)$/;
/** A Creative Commons licence with attribution: every one but CC0. */
export const ATTRIBUTION = /^CC[- ]BY/i;

/**
 * The note of the build on the images whose credit the media overview cannot show in full, each by its page's file and
 * its name, or none: a licence with attribution without the author, or a licence that is no SPDX identifier (an author
 * written into it, as "Max Muster, CC BY-SA 4.0"). A hint, no problem: source and licence themselves are required.
 */
export function creditHint(site: Site): string | undefined {
  const found = new Set<string>();
  for (const chapter of site.chapters) {
    for (const page of chapter.pages) {
      for (const outer of allBlocks(page.blocks)) {
        for (const block of [outer, ...materialOf(outer)]) {
          if ((block.type !== "figure" && block.type !== "labelled-figure") || block.image === undefined) continue;
          const { licence, author } = block;
          if (licence === undefined) continue;
          for (const name of imagePaths(block.image)) {
            const at = `${page.file} ${name}`;
            if (!LICENCE.test(licence.trim())) {
              found.add(
                `${at}: licence "${licence}" is no SPDX identifier; write the licence alone (e.g. CC-BY-SA-4.0), the author in author and where it comes from in source`,
              );
            } else if (ATTRIBUTION.test(licence) && author === undefined) {
              found.add(`${at}: ${licence} asks for the author's name; give author`);
            }
          }
        }
      }
    }
  }
  if (found.size === 0) return undefined;
  const images = new Set([...found].map((entry) => entry.split(":")[0]));
  return `lernapps explainer: ${images.size} image${images.size === 1 ? " has a credit" : "s have credits"} to complete, which the media overview shows: ${[...found].join("; ")}`;
}
