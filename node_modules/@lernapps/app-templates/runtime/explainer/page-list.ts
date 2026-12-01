// The list of an explainer's pages for the catalog of lernapps.net (lernapps-pages.json): only an app of format 2
// (`format: 2` in src/app.yaml) has it. The build writes it at the root of the bundle, beside index.html; the catalog
// reads it instead of hand-written topics, to place the app and its pages on the learning map. It holds the version of
// the list itself (format 1), the app's strand (<subject>/<strand>, or none) or, for a unit app across the strands of
// a subject, its subject instead, and the content pages in the order of the app, each with its address relative to the
// app's root as the app links it, its title as a text (a string, or by language) and, unless the strand is none, the
// competencies it practises; a recap page names instead the competencies it repeats (recap: <subject>/<competency>
// for one, a list of them for several), with any strand or subject. A page that comes before some of its prerequisites on purpose lists them in ahead.
// recapSkip: true says that the app's recap pages carry a button to the next lesson page, so the catalog may lead to the first page, a recap page included.
import { contentPages } from "./routes.ts";
import type { Site, Text } from "./content.ts";

/** The file's name, at the root of the bundle. */
export const PAGE_LIST = "lernapps-pages.json";

/** What a recap page repeats: one competency, <subject>/<competency>, or a list of several. */
export type Recap = string | readonly string[];

export interface PageList {
  /** The version of this list's own format. */
  format: 1;
  /** The app's strand, <subject>/<strand> or none; never with subject. */
  strand?: string;
  /** The subject of a unit app; never with strand. */
  subject?: string;
  /** The app's recap pages offer a way to the next lesson page (recapSkip in render.ts). */
  recapSkip: true;
  pages: { path: string; title: Text; competencies?: readonly string[]; ahead?: readonly string[]; recap?: Recap }[];
}

/** The list of the pages of `site`; undefined for an app of format 1, which has none. */
export function pageList(site: Site): PageList | undefined {
  const { format, strand, subject } = site.app;
  if (format !== 2 || (strand === undefined && subject === undefined)) return undefined;
  return {
    format: 1,
    ...(strand !== undefined ? { strand } : subject !== undefined ? { subject } : {}),
    recapSkip: true,
    pages: contentPages(site).map((page) => ({
      path: `${page.chapter}/${page.id}/`,
      title: page.title,
      ...(page.recap !== undefined
        ? { recap: page.recap.length === 1 ? (page.recap[0] ?? "") : page.recap }
        : strand === "none" || page.competencies === undefined
          ? {}
          : { competencies: page.competencies, ...(page.ahead !== undefined ? { ahead: page.ahead } : {}) }),
    })),
  };
}
