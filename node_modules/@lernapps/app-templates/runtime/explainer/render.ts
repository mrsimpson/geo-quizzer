// Renders every page of an explainer at build time into static HTML: the text, every formula as MathML, every figure
// as inline SVG or an image, tables, timelines, definitions, quotes, highlighted code, vocabulary (vocabulary.ts), the
// exercises (exercises.ts: each with its solution in a <details>, a generated one with three worked tasks), and the
// navigation (contents, breadcrumbs, previous and next, the contents of a page with three or more sections, the glossary, the language
// switch; a recap page marked in the contents, and at its top its notice with a link to the learning map for each competency it repeats). Without
// JavaScript the page is complete; the client module only adds. A vue-component block is its island:
// the component's markup as the build rendered it (`hidden` until it hydrates), its nojs text, its props in the page's
// language, and for an exercise its anchor, its task number with "Neue Aufgabe", the task of number 1 as its describe
// states it with the solution folded, and the place of its feedback. Links to other sites are plain links with rel="noopener":
// nothing is loaded from another server before a click; a video is such a link, with its player only after a click
// (video.ts). The end-to-end tests rely on the classes, ids and rel
// attributes written here.
import { LIBRARY_PLACEHOLDER } from "./model/library.ts";
import { isUrl } from "../shared/text/check.ts";
import { questionMessagesIn } from "../shared/questions/render.ts";
import { propsIn } from "./components/props.ts";
import {
  inLanguage,
  islandPrefix,
  mapUrl,
  termId as termIdOf,
  timelineEvents,
  type Block,
  type BlockOf,
  type Event,
  type Site,
  type Text,
  type Descriptions,
} from "./content.ts";
import { renderExercise } from "./exercises.ts";
import { blockId, blockPosition } from "./block-id.ts";
import { countsOf, hasChanges, total, type Ghost, type PageDiff, type SiteDiff } from "./diff.ts";
import * as markup from "./diff-render.ts";
import { isSizeless } from "../shared/blocks/image.ts";
import { renderMaterial, type MaterialContext } from "../shared/blocks/index.ts";
import { localeOf } from "../shared/languages.ts";
import { plain, renderInline, renderMarkdown } from "../shared/text/markdown.ts";
import { message, type Messages } from "./messages.ts";
import { alternateLinks, languageRoot, pageFooter, pageHeader, relative } from "../shared/pages.ts";
import { contentPages, DIFF_LOCAL, hiddenChapter, routes, terms, type Route } from "./routes.ts";
import { tutorPageOf } from "./tutor.ts";
import { LANGUAGES, languageName, NEEDS, OTHER_LANGUAGE, type Need } from "./needs.ts";
import { BASE, placeholderPrompt, plainAddress, PROVIDERS, QUERY, startPrompt } from "./prompt.ts";
import { pageExercises, sectionsOf, TUTOR_MARKDOWN } from "./tutorpage.ts";
import { NEW_TASK_ICON } from "./tasks.ts";
import { renderVideo, watchAddress } from "./video.ts";
import { renderSelfTest } from "./selftest.ts";
import { renderVocabulary } from "./vocabulary.ts";
import { mediaOf, type MediaItem } from "./media.ts";
import { languageOfAudio } from "../shared/audio.ts";
import { assessmentOf } from "./assessment.ts";
import { assessmentMain, assessmentOffer, type AssessmentContext } from "./assessment-page.ts";
import { piperDownloadSizeMb, piperVoiceFor, READ_ALOUD_TEMPOS } from "./read-aloud.ts";

/** Optional overrides for browser/single-HTML rendering without filesystem access. */
export interface RenderOptions {
  /** Overrides the URL emitted for bundled images and audio (e.g. data: URLs). */
  assetUrl?: (asset: string) => string | undefined;
  /** Overrides SVG intrinsic-size detection without reading from Node's filesystem. */
  isSizelessSvg?: (image: string) => boolean;
  /**
   * Whether a labelled figure with a 3D model offers to load it (dec-labelled-figure-3d): true by default; false where
   * no viewer comes with the page (the single-HTML bundle), so that the figure shows its image alone.
   */
  models?: boolean;
  /** The size of the 3D library in the bundle, gzipped, in bytes, as the build measured it; a placeholder without it. */
  libraryBytes?: number;
}

function sizeless(site: Site, image: string, options?: RenderOptions): boolean {
  if (options?.isSizelessSvg !== undefined) return options.isSizelessSvg(image);
  const file = site.images.get(image);
  return file !== undefined && isSizeless(file);
}

/** A rendered page: its language, what goes into <head>, and what replaces the marker in <body>. */
export interface RenderedPage {
  route: Route;
  head: string;
  body: string;
  /** Whether it has a component, which the islands module hydrates. */
  islands: boolean;
  /** Whether it offers a 3D model, which the model module shows (dec-labelled-figure-3d). */
  models: boolean;
}

/** The markup of each vue-component block in each language, as the build rendered it (plugin.ts). */
export type Islands = ReadonlyMap<Block, ReadonlyMap<string, string>>;

/** What rendering one page needs. */
class Context {
  readonly locale: string;
  readonly site: Site;
  readonly route: Route;
  readonly islands: Islands;
  readonly descriptions: Descriptions;
  /** What the blocks that show content need from this page. */
  readonly material: MaterialContext;
  /** Whether a component was rendered. */
  hasIslands = false;
  /** Whether the page offers a 3D model so far. */
  hasModels = false;
  /** The blocks of the page wrapped so far, for the order of the next (renderBlocks). */
  blockOrder = 0;
  /** What the version differs in from its base, when the build compares (diff.ts), and for this page. */
  readonly diff: SiteDiff | undefined;
  readonly pageDiff: PageDiff | undefined;
  /** More than 0 while an earlier version or a removed block is rendered: no marks, addresses or live parts (quiet). */
  quiet = 0;
  /** The marks written on this page so far, for its list of changes (diff-render.ts, bar). */
  readonly marks: markup.Entry[] = [];
  constructor(
    site: Site,
    route: Route,
    islands: Islands,
    descriptions: Descriptions,
    diff?: SiteDiff,
    options?: RenderOptions,
  ) {
    this.diff = diff;
    this.pageDiff = route.page === undefined ? undefined : diff?.of(route.page);
    this.site = site;
    this.route = route;
    this.islands = islands;
    this.descriptions = descriptions;
    this.locale = localeOf(route.lang);
    this.material = {
      lang: route.lang,
      href: (image) => options?.assetUrl?.(image) ?? relative(route.path, image),
      resolve: this.resolve,
      sizeless: (image) => sizeless(site, image, options),
      model: (model) => {
        const file = site.models?.get(model);
        if (file === undefined || options?.models === false || this.quiet > 0) return undefined;
        this.hasModels = true;
        return {
          href: options?.assetUrl?.(model) ?? relative(route.path, model),
          bytes: file.bytes,
          library: String(options?.libraryBytes ?? LIBRARY_PLACEHOLDER),
        };
      },
      audio: (name) => {
        const asset = `audio/${name}`;
        const file = site.audio.get(asset);
        if (file === undefined) return undefined;
        return {
          src: options?.assetUrl?.(asset) ?? relative(route.path, asset),
          text: file.meta.text,
          ...(file.meta.synthetic
            ? {
                ai: message(route.lang, "audioAiShort"),
                info: [
                  `${message(route.lang, "mediaAiVoice")}.`,
                  message(route.lang, "mediaVoice", {
                    model: file.meta.model ?? "",
                    voice: file.meta.voice ?? "",
                    date: file.meta.date,
                  }),
                  message(route.lang, "mediaLicence", { licence: file.meta.licence }),
                  ...(file.meta.attribution === undefined || file.meta.attribution === "none"
                    ? []
                    : [message(route.lang, "mediaAttribution", { attribution: file.meta.attribution })]),
                ].join(" "),
              }
            : {}),
        };
      },
    };
  }
  get lang(): string {
    return this.route.lang;
  }
  t(key: keyof Messages, params?: Readonly<Record<string, string>>): string {
    return message(this.lang, key, params);
  }
  /** The text in this page's language, as plain HTML. */
  text(text: Text): string {
    return plain(inLanguage(text, this.lang));
  }
  /** A link from this page to `local` (an address within the language tree, e.g. "prozent/prozentwert/#regel"). */
  to(local: string): string {
    return relative(this.route.path, languageRoot(this.lang) + local);
  }
  /** Where a link inside a text leads: /<chapter>/<page>/#<section> within this language's tree. */
  readonly resolve = (href: string): string => this.to(href.replace(/^\//, ""));
  markdown(text: Text): string {
    return renderMarkdown(inLanguage(text, this.lang), this.resolve, this.lang);
  }
  inline(text: Text): string {
    return renderInline(inLanguage(text, this.lang), this.resolve, this.lang);
  }
}

const external = (url: string, text = url) => `<a href="${plain(url)}" rel="noopener">${plain(text)}</a>`;

function dateLabel(context: Context, event: Event): { label: string; datetime?: string } {
  const date = String(event.date);
  const match = /^(-?\d{1,4})(?:-(\d{2}))?(?:-(\d{2}))?$/.exec(date);
  const year = Number(match?.[1] ?? 0);
  const datetime = year >= 0 && match !== null ? date.replace(/^\d+/, (digits) => digits.padStart(4, "0")) : undefined;
  if (event.label !== undefined)
    return { label: context.text(event.label), ...(datetime === undefined ? {} : { datetime }) };
  if (year < 0) return { label: plain(context.t("beforeChrist", { year: String(-year) })) };
  let label = String(year);
  if (match?.[2] !== undefined) {
    const when = new Date(Date.UTC(year, Number(match[2]) - 1, Number(match[3] ?? 1)));
    when.setUTCFullYear(year);
    label = new Intl.DateTimeFormat(context.locale, {
      timeZone: "UTC",
      year: "numeric",
      month: "long",
      ...(match[3] === undefined ? {} : { day: "numeric" }),
    }).format(when);
  }
  return { label: plain(label), ...(datetime === undefined ? {} : { datetime }) };
}

function renderEvents(context: Context, events: readonly Event[]): string {
  const items = events.map((event) => {
    const { label, datetime } = dateLabel(context, event);
    const when =
      datetime === undefined
        ? `<span class="explainer-date">${label}</span>`
        : `<time class="explainer-date" datetime="${datetime}">${label}</time>`;
    const text =
      event.text === undefined ? "" : `<div class="explainer-event-text">${context.markdown(event.text)}</div>`;
    return `<li><p class="explainer-event">${when} <strong>${context.text(event.title)}</strong></p>${text}</li>`;
  });
  return `<ol class="explainer-timeline">${items.join("")}</ol>`;
}

/**
 * The blocks, at heading level `level` (the level of the heading they are under: 1 for the page), in the sections
 * `anchor`. Every block but a section is in a wrapper with its address for the feedback mode (block-id.ts): its
 * position under `at` (the sections and the places of the boxes it is in), its id, its type and its order on the page.
 */
function renderBlocks(
  context: Context,
  blocks: readonly Block[],
  level: number,
  anchor: string[] = [],
  at: readonly (string | number)[] = anchor,
): string {
  const diff = context.quiet === 0 ? context.pageDiff : undefined;
  let place = 0;
  const parts: string[] = [];
  const ghosts = (list: readonly Ghost[] | undefined) => {
    for (const ghost of list ?? []) parts.push(renderGhost(context, ghost, level, anchor, at));
  };
  for (const block of blocks) {
    ghosts(diff?.before.get(block));
    if (context.quiet > 0) {
      parts.push(renderBlock(context, block, level, anchor, at));
      continue;
    }
    if (block.type === "section") {
      parts.push(renderBlock(context, block, level, anchor, at));
      continue;
    }
    place += 1;
    const position = blockPosition(at, place);
    const order = ++context.blockOrder;
    const change = diff?.changes.get(block);
    const attributes = `data-block="${position}" data-block-id="${blockId(block)}" data-block-type="${block.type}" data-block-order="${order}"`;
    const inner = renderBlock(context, block, level, anchor, [...at, place]);
    if (change === undefined) {
      parts.push(`<div class="explainer-block" ${attributes}>\n${inner}\n</div>`);
      continue;
    }
    // a block that the version adds, changes or moves: marked, with its earlier version when it changed
    const where = `${block.type} · ${markup.shorten(markup.visibleText(inner), 60)}`;
    const id = markPlace(context, change.status, where);
    const from =
      change.from === undefined
        ? undefined
        : change.from === diff?.key
          ? plain(context.t("diffMovedHere"))
          : plain(context.t("diffMovedFrom", { page: titleOfKey(context, change.from) }));
    const old =
      change.status === "changed" && change.old !== undefined
        ? markup.earlierVersion(
            context.lang,
            quietHtml(context, change.old, level, anchor, [...at, place]),
            markup.differenceOf(change.old, block, context.lang),
          )
        : "";
    parts.push(
      `<div class="explainer-block" id="${id}" data-diff="${change.status}" ${attributes}>\n${markup.blockLabel(context.lang, change.status, `${block.type} · ${position}`, from)}\n${inner}\n${old}\n</div>`,
    );
  }
  if (diff !== undefined) ghosts(diff.atEnd.get(blocks));
  return parts.join("\n");
}

/** The title, in the page's language, of the page with the key <chapter>/<page> of either version. */
function titleOfKey(context: Context, key: string): string {
  const page = context.diff?.pages.find((candidate) => candidate.key === key);
  const found = page?.target ?? page?.base;
  return found === undefined ? key : inLanguage(found.title, context.lang);
}

/** Notes a mark on the page: the id its block gets (the list of changes links to it). */
function markPlace(context: Context, mark: markup.Mark, text: string): string {
  const id = `aenderung-${context.marks.length + 1}`;
  context.marks.push({ id, mark, text });
  return id;
}

/** The block types that render without a live part: an earlier version or a removed block shows these as they were. */
const STILL = new Set([
  "text",
  "formula",
  "figure",
  "labelled-figure",
  "table",
  "timeline",
  "definition",
  "quote",
  "code",
  "vocabulary",
  "example",
  "note",
  "section",
]);

/** A block that has a live part (an exercise, a component, a video) as a line: its type and its first words. */
function summaryOf(context: Context, block: Block): string {
  const fields = ["question", "task", "title", "text", "term", "caption", "component"];
  const found = fields
    .map((field) => (block as unknown as Record<string, unknown>)[field])
    .find((value) => value !== undefined);
  let words = "";
  try {
    words = typeof found === "string" ? found : found === undefined ? "" : inLanguage(found as Text, context.lang);
  } catch {
    words = "";
  }
  return `<p class="explainer-diff-summary"><code>${plain(block.type)}</code> ${plain(markup.shorten(words, 120))}</p>`;
}

/**
 * A block of the base as it was, without what makes it live: no addresses for the feedback mode, no ids that the page
 * has once already, and a block with a live part (an exercise, a component, a video) as a line.
 */
function quietHtml(
  context: Context,
  block: Block,
  level: number,
  anchor: string[],
  at: readonly (string | number)[],
): string {
  context.quiet += 1;
  try {
    return renderBlock(context, block, level, anchor, at).replace(/\s(?:id|for|aria-[a-z]+)="[^"]*"/g, "");
  } catch {
    return summaryOf(context, block);
  } finally {
    context.quiet -= 1;
  }
}

/** A block the base has and the version has not: shown where it was, marked as removed (a moved block is not shown). */
function renderGhost(
  context: Context,
  ghost: Ghost,
  level: number,
  anchor: string[],
  at: readonly (string | number)[],
): string {
  if (ghost.moved) return "";
  const html = quietHtml(context, ghost.block, level, anchor, at);
  const where = `${ghost.block.type} · ${markup.shorten(markup.visibleText(html), 60)}`;
  const id = markPlace(context, "removed", where);
  return `<div class="explainer-diff-ghost" id="${id}" data-diff="removed">\n${markup.blockLabel(context.lang, "removed", ghost.block.type)}\n<div class="explainer-diff-ghost-body">${html}</div>\n</div>`;
}

function renderBlock(
  context: Context,
  block: Block,
  level: number,
  anchor: string[],
  at: readonly (string | number)[],
): string {
  if (context.quiet > 0 && !STILL.has(block.type)) return summaryOf(context, block);
  switch (block.type) {
    case "section": {
      const id = [...anchor, block.id];
      const change = context.quiet === 0 ? context.pageDiff?.changes.get(block) : undefined;
      const mark =
        change === undefined
          ? ""
          : ` id="${markPlace(context, change.status, `section · ${plain(inLanguage(block.title, context.lang))}`)}" data-diff="${change.status}"`;
      const chip = change === undefined ? "" : ` ${markup.chip(context.lang, change.status)}`;
      const before =
        change?.old?.type === "section"
          ? ` <span class="explainer-diff-before-title"><del>${context.text(change.old.title)}</del></span>`
          : "";
      return [
        `<section class="explainer-section"${mark}>`,
        `<h${level + 1} id="${id.join("/")}">${context.text(block.title)}${chip}${before}</h${level + 1}>`,
        renderBlocks(context, block.blocks, level + 1, id, [...at, block.id]),
        `</section>`,
      ].join("\n");
    }
    case "example":
    case "note":
      return [
        `<div class="explainer-box explainer-${block.type}">`,
        `<h${level + 1} class="explainer-box-title">${context.text(block.title)}</h${level + 1}>`,
        renderBlocks(context, block.blocks, level + 1, anchor, at),
        `</div>`,
      ].join("\n");
    case "text":
    case "formula":
    case "figure":
    case "labelled-figure":
    case "table":
      return renderMaterial([block], context.material);
    case "timeline":
      return renderEvents(context, timelineEvents(context.site, block));
    case "definition": {
      const id = termIdOf(block.term);
      return [
        `<dl class="explainer-definition">`,
        `<dt><dfn id="begriff-${id}"><a href="${context.to(`glossar/#${id}`)}">${context.text(block.term)}</a></dfn></dt>`,
        `<dd>${context.markdown(block.explanation)}</dd>`,
        `</dl>`,
      ].join("");
    }
    case "quote":
    case "code":
      return renderMaterial([block], context.material);
    case "video":
      return renderVideo(block, context.lang, context.site.storage ?? "explainer");
    case "vocabulary":
      return renderVocabulary(
        { lang: context.lang, text: (text) => context.text(text), inline: (text) => context.inline(text) },
        block,
      );
    case "self-test":
      return renderSelfTest({ lang: context.lang, inline: (text) => context.inline(text) }, block);
    case "vue-component":
      return renderComponent(context, block);
    default:
      return renderExercise(
        block,
        context.lang,
        context.site.data,
        context.resolve,
        context.material,
        context.site.storage ?? "explainer",
      );
  }
}

const json = (value: unknown) => JSON.stringify(value).replace(/</g, "\\u003c");

/**
 * A vue-component block: its island, hidden until it hydrates, its nojs text, its props and its feedback. An exercise
 * component is a card with the label of an exercise; it has its anchor, its task number with "Neue Aufgabe" (hidden
 * until it hydrates), its island in a form with the explainer's "Prüfen" and "Lösung zeigen" (the row of the shared
 * questions, hidden until it hydrates; Enter in a field of the component checks too), the solution of each task
 * number in a template, for the islands to show, and as its no-JS text the task of number 1 as its describe states
 * it, with the solution folded, under the block's own nojs text if it has one.
 */
function renderComponent(context: Context, block: BlockOf<"vue-component">): string {
  const use = context.site.components.find((candidate) => candidate.block === block);
  if (use === undefined) return "";
  context.hasIslands = true;
  const { component } = use;
  const markup = context.islands.get(block)?.get(context.lang) ?? "";
  const messages = questionMessagesIn(context.lang);
  // before an answer: the component's own words, else the explainer's
  const unanswered = context.descriptions.get(block)?.unanswered?.[context.lang] ?? context.t("componentUnanswered");
  const feedback = component.exercise
    ? `<p class="question-feedback" data-right="${plain(messages.right)}" data-wrong="${plain(messages.wrong)}" data-incomplete="${plain(unanswered)}"></p>`
    : "";
  const first = context.descriptions.get(block)?.tasks[context.lang]?.[0];
  const number = (seed: number) => plain(context.t("taskNumber", { n: String(seed) }));
  const described =
    first === undefined
      ? ""
      : [
          `<div class="explainer-described">`,
          `<p class="explainer-task-number">${number(first.number)}</p>`,
          `<div class="explainer-task">${renderMarkdown(first.task, context.resolve)}</div>`,
          `<details class="explainer-solution"><summary>${plain(messages.solution)}</summary>${renderMarkdown(first.solution, context.resolve)}</details>`,
          `</div>`,
        ].join("");
  const nojs = (block.nojs === undefined ? "" : context.markdown(block.nojs)) + described;
  const controls = component.exercise
    ? `<p class="explainer-task-controls" hidden><span class="explainer-task-number" tabindex="-1" data-template="${plain(context.t("taskNumber"))}">${number(1)}</span> <button type="button" class="explainer-new-task" title="${plain(context.t("newTask"))}">${NEW_TASK_ICON}<span class="explainer-new-task-text">${plain(context.t("newTask"))}</span></button></p>`
    : "";
  const attributes = [
    ...(use.id === undefined ? [] : [`id="${use.id}"`]),
    `data-component="${component.name}"`,
    `data-island="${plain(islandPrefix(context.site, use))}"`,
    // the seed of each task number, which the islands draw the task from
    ...(component.exercise
      ? [`data-exercise data-seeds="${JSON.stringify(context.descriptions.get(block)?.seeds ?? [1])}"`]
      : []),
    // it declares the prop checked, which the islands set once "Prüfen" judged its answer
    ...(component.checked ? ["data-checked"] : []),
    ...(component.lang === true ? ["data-lang"] : []),
    ...(component.caption ? [`data-nojs="caption" data-caption="${plain(context.t("textDescription"))}"`] : []),
  ];
  // the solution of each task number, as its describe states it: after the right answer, or on "Lösung zeigen" after a
  // wrong one, the islands show the one of the number shown
  const tasks = context.descriptions.get(block)?.tasks[context.lang] ?? [];
  const solutions =
    component.exercise && tasks.length > 0
      ? [
          `<div class="explainer-component-solution" hidden tabindex="-1"><p class="explainer-component-solution-label">${plain(messages.solution)}</p><div class="explainer-component-solution-text"></div></div>`,
          `<template class="explainer-component-solutions">${tasks.map((task) => `<div data-number="${task.number}">${renderMarkdown(task.solution, context.resolve)}</div>`).join("")}</template>`,
        ].join("\n")
      : "";
  const solve =
    tasks.length > 0
      ? ` <button type="button" class="question-solve" hidden>${plain(messages.showSolution)}</button>`
      : "";
  return [
    `<div class="explainer-component" ${attributes.join(" ")}>`,
    // an exercise component is a card with its label, as every exercise is
    component.exercise ? `<p class="explainer-exercise-label">${plain(context.t("exerciseLabel"))}</p>` : "",
    controls,
    component.exercise
      ? `<form class="explainer-component-form" novalidate><div class="explainer-island" hidden>${markup}</div><p class="question-actions" hidden><button type="submit" class="question-check">${plain(messages.check)}</button>${solve}</p></form>`
      : `<div class="explainer-island" hidden>${markup}</div>`,
    `<div class="explainer-nojs">${nojs}</div>`,
    feedback,
    solutions,
    `<script type="application/json" class="explainer-component-props">${json(propsIn(block.props, component, context.lang))}</script>`,
    `</div>`,
  ]
    .filter((part) => part !== "")
    .join("\n");
}

/** The contents of a page with three or more sections: the sections and their subsections. */
function pageContents(context: Context, blocks: readonly Block[]): string {
  const sections = blocks.filter((block) => block.type === "section");
  if (sections.length < 3) return "";
  const list = (items: readonly Block[], anchor: string[]): string =>
    `<ol>${items
      .filter((block) => block.type === "section")
      .map((section) => {
        const id = [...anchor, section.id];
        const inner = section.blocks.some((block) => block.type === "section") ? list(section.blocks, id) : "";
        return `<li><a href="#${id.join("/")}">${context.text(section.title)}</a>${inner}</li>`;
      })
      .join("")}</ol>`;
  return `<nav class="explainer-toc" aria-label="${plain(context.t("onThisPage"))}"><p class="explainer-toc-title">${plain(context.t("onThisPage"))}</p>${list(blocks, [])}</nav>`;
}

function header(context: Context): string {
  const { site, route } = context;
  // only the language switch: the breadcrumbs lead to the start page, and the way back to the catalog is the platform's
  return pageHeader({
    ...route,
    languages: site.app.languages,
    label: plain(context.t("languages")),
    name: (lang) => plain(message(lang, "language")),
  });
}

function breadcrumbs(context: Context): string {
  const { route, site } = context;
  if (route.kind === "start") return "";
  const items = [`<li><a href="${context.to("")}">${plain(context.t("start"))}</a></li>`];
  if ((route.kind === "page" || route.kind === "assessment") && route.chapter !== undefined && !hiddenChapter(site)) {
    items.push(`<li><a href="${context.to(`${route.chapter.id}/`)}">${context.text(route.chapter.title)}</a></li>`);
  }
  items.push(`<li aria-current="page">${plain(route.title)}</li>`);
  return `<nav class="explainer-breadcrumbs" aria-label="${plain(context.t("breadcrumbs"))}"><ol>${items.join("")}</ol></nav>`;
}

function pager(context: Context): string {
  const { route, site } = context;
  if (route.page === undefined) return "";
  const pages = contentPages(site);
  const index = pages.indexOf(route.page);
  const link = (rel: "prev" | "next", key: "previous" | "next", offset: number) => {
    const other = pages[index + offset];
    if (other === undefined) return "";
    const title = inLanguage(other.title, context.lang);
    return `<a rel="${rel}" href="${context.to(`${other.chapter}/${other.id}/`)}">${plain(context.t(key, { title }))}</a>`;
  };
  return `<nav class="explainer-pager" aria-label="${plain(context.t("pager"))}">${link("prev", "previous", -1)}${link("next", "next", 1)}</nav>`;
}

function pageList(context: Context, pages: readonly NonNullable<Route["page"]>[]): string {
  return `<ol class="explainer-pages">${pages
    .map((page) => {
      const description =
        page.description === undefined
          ? ""
          : ` <span class="explainer-description">${context.text(page.description)}</span>`;
      // a recap page repeats competencies the app does not practise: marked, so that no one takes it for the app's own
      const recap =
        page.recap === undefined ? "" : ` <span class="explainer-recap-note">(${plain(context.t("recapNote"))})</span>`;
      const cls = page.recap === undefined ? "" : ' class="explainer-page-recap"';
      const key = `${page.chapter}/${page.id}`;
      return `<li${cls}><a href="${context.to(`${key}/`)}" data-page-key="${plain(key)}">${context.text(page.title)}</a>${recap}${description}</li>`;
    })
    .join("")}</ol>`;
}

/** The first learning page of the app: the first page that is not a recap, or the very first page if all are recaps. */
function firstContentPage(site: Site): NonNullable<Route["page"]> | undefined {
  const all = contentPages(site);
  return all.find((page) => page.recap === undefined) ?? all[0];
}

/**
 * On the app's first learning page: the app's intro in a box, open. "Loslegen" in the catalog and the start button of the
 * start page lead here and skip the start page, which is where the intro stands; what the first page may take for granted
 * (the setting, the characters, the material) stays in reach. Nowhere else, and never on a recap page.
 */
function introBox(context: Context): string {
  const { route, site } = context;
  if (route.page === undefined || route.page.recap !== undefined || route.page !== firstContentPage(site)) return "";
  return `<details class="explainer-intro-box" open><summary>${plain(context.t("introBox"))}</summary><div class="explainer-intro">${context.markdown(site.app.intro)}</div></details>`;
}

/**
 * At the top of a recap page: that it is a recap, and a button to the next page that is not one. Whoever knows the
 * topic skips straight to the lesson; "Loslegen" in the catalog leads to the first page of the app, a recap page
 * included. The first lesson page then shows the intro in its box. No lesson page after the recap: no banner.
 */
function recapSkip(context: Context): string {
  const { route, site } = context;
  const page = route.page;
  if (page === undefined || page.recap === undefined) return "";
  const pages = contentPages(site);
  const index = pages.indexOf(page);
  const target = pages.slice(index + 1).find((other) => other.recap === undefined);
  if (target === undefined) return "";
  const first = pages.slice(0, index).every((other) => other.recap !== undefined);
  const label = plain(context.t("recap"));
  const title = inLanguage(target.title, context.lang);
  return `<aside class="explainer-recap-skip" aria-label="${label}"><div><span class="explainer-recap-chip">${label}</span><p>${plain(context.t(first ? "recapSkipFirst" : "recapSkipNext"))}</p></div><a class="explainer-recap-skip-button" href="${context.to(`${target.chapter}/${target.id}/`)}" aria-label="${plain(context.t("recapSkipGo", { title }))}">${plain(context.t("recapSkipButton"))}</a></aside>`;
}

/** Thin progress bar at the top of a content page, computed statically from the page's place in the app. */
function lessonProgress(context: Context): string {
  const { route, site } = context;
  if (route.kind !== "page" || route.page === undefined) return "";
  const pages = contentPages(site);
  if (pages.length < 2) return "";
  const index = pages.indexOf(route.page);
  if (index < 0) return "";
  const pct = Math.round(((index + 1) / pages.length) * 100);
  const label = context.t("lessonProgress", { current: String(index + 1), total: String(pages.length) });
  return `<div class="explainer-progress" role="progressbar" aria-valuenow="${index + 1}" aria-valuemin="1" aria-valuemax="${pages.length}" aria-label="${plain(label)}"><span class="explainer-progress-fill" style="width: ${pct}%"></span></div>`;
}

/** Learning-path navigation beside a content page (desktop sidebar) or folded above it (mobile), complete without JS. */
function sidebarNav(context: Context): string {
  const { route, site } = context;
  if (route.kind !== "page" || route.page === undefined) return "";
  const all = contentPages(site);
  if (all.length < 2) return "";
  const renderItems = (pages: readonly NonNullable<Route["page"]>[]) =>
    `<ul class="explainer-nav-pages">${pages
      .map((page) => {
        const key = `${page.chapter}/${page.id}`;
        const current = page === route.page ? ' aria-current="page"' : "";
        const cls = page.recap === undefined ? "" : ' class="explainer-nav-recap"';
        return `<li${cls}><a href="${context.to(`${key}/`)}" data-page-key="${plain(key)}"${current}>${context.text(page.title)}</a></li>`;
      })
      .join("")}</ul>`;
  const tree = hiddenChapter(site)
    ? renderItems(site.chapters[0]?.pages ?? [])
    : `<ol class="explainer-nav-chapters">${site.chapters
        .map((chapter) => {
          const open = chapter === route.chapter ? " open" : "";
          return `<li><details class="explainer-nav-chapter"${open}><summary>${context.text(chapter.title)}</summary>${renderItems(chapter.pages)}</details></li>`;
        })
        .join("")}</ol>`;
  const glossary =
    terms(site).length === 0
      ? ""
      : `<p class="explainer-nav-footer"><a href="${context.to("glossar/")}">${plain(context.t("glossary"))}</a></p>`;
  return [
    `<aside class="explainer-sidebar">`,
    `<details class="explainer-nav">`,
    `<summary class="explainer-nav-toggle"><span class="explainer-nav-burger" aria-hidden="true">☰</span><span>${plain(context.t("contents"))}</span></summary>`,
    `<nav class="explainer-nav-body" aria-label="${plain(context.t("navLabel"))}">`,
    `<p class="explainer-nav-overview"><a href="${context.to("")}">← ${plain(context.t("overview"))}</a></p>`,
    tree,
    glossary,
    `</nav>`,
    `</details>`,
    `</aside>`,
  ]
    .filter((part) => part !== "")
    .join("\n");
}

/** The page "Medienübersicht": the images, audio files and videos of the app, each with its credit and where it is used. */
function mediaOverview(context: Context): string {
  const items = mediaOf(context.site);
  const uses = (item: MediaItem) =>
    `<p class="explainer-media-uses">${
      item.uses.length === 0
        ? plain(context.t("mediaUnused"))
        : `${plain(context.t("mediaUsedOn"))} ${item.uses
            .map(
              ({ chapter, page }) =>
                `<a href="${context.to(`${chapter.id}/${page.id}/`)}">${context.text(page.title)}</a>`,
            )
            .join(", ")}`
    }</p>`;
  const entry = (item: MediaItem): string => {
    switch (item.kind) {
      case "image": {
        // the credit as text, as the content gives it: author, source (a link when it is a URL) and licence, which a
        // licence with attribution asks for (lernapps/apps#417)
        const source = item.source === undefined ? undefined : inLanguage(item.source, context.lang);
        const credit = [
          item.author === undefined
            ? ""
            : plain(context.t("mediaModelAuthor", { author: inLanguage(item.author, context.lang) })),
          source === undefined
            ? ""
            : `${plain(context.t("mediaModelSource"))} ${isUrl(source) ? external(source, source) : plain(source)}.`,
          item.licence === undefined ? "" : plain(context.t("mediaLicence", { licence: item.licence })),
        ]
          .filter((part) => part !== "")
          .join(" ");
        return `<li><img class="explainer-media-preview" src="${plain(context.material.href(item.name))}" alt="${context.text(item.alt)}" loading="lazy" decoding="async"><p><code>${plain(item.name)}</code></p>${credit === "" ? "" : `<p class="explainer-media-credit">${credit}</p>`}${uses(item)}</li>`;
      }
      case "audio": {
        const { meta } = item;
        const spoken = languageOfAudio(meta.language);
        const voice = meta.synthetic
          ? `<span class="explainer-ai-voice">${plain(context.t("mediaAiVoice"))}</span> ${plain(
              context.t("mediaVoice", { model: meta.model ?? "", voice: meta.voice ?? "", date: meta.date }),
            )}`
          : `<span class="explainer-ai-voice">${plain(context.t("mediaHumanVoice"))}</span>`;
        const attribution =
          meta.attribution === undefined || meta.attribution === "none"
            ? ""
            : ` ${plain(context.t("mediaAttribution", { attribution: meta.attribution }))}`;
        return `<li><p><code>${plain(item.name)}</code></p><span class="explainer-audio"><audio controls preload="none" src="${plain(context.material.href(item.name))}" aria-label="${plain(context.t("mediaPlay", { text: meta.text }))}"></audio></span><p class="explainer-media-text">${plain(context.t("mediaText"))} <span lang="${plain(spoken)}">${plain(meta.text)}</span></p><p>${voice}${attribution} ${plain(context.t("mediaLicence", { licence: meta.licence }))}</p>${uses(item)}</li>`;
      }
      case "video":
        return `<li><p>${external(watchAddress(item.youtube), item.title)} ${plain(context.t("mediaVideoBy", { channel: item.channel }))}</p>${uses(item)}</li>`;
      case "model": {
        const { model } = item;
        const source = inLanguage(model.source, context.lang);
        const size = context.t("mediaModelSize", {
          size: `${new Intl.NumberFormat(context.locale, { maximumFractionDigits: 1 }).format(model.bytes / 1_000_000)} MB`,
          triangles: new Intl.NumberFormat(context.locale).format(model.triangles),
        });
        return `<li><p><strong>${context.text(model.title)}</strong> <code>${plain(item.name)}</code> (${plain(size)})</p><p>${plain(context.t("mediaModelAuthor", { author: inLanguage(model.author, context.lang) }))} ${plain(context.t("mediaModelSource"))} ${isUrl(source) ? external(source, source) : plain(source)}. ${plain(context.t("mediaLicence", { licence: model.licence }))}</p>${uses(item)}</li>`;
      }
    }
  };
  const section = (
    kind: MediaItem["kind"],
    title: "mediaImages" | "mediaModels" | "mediaAudio" | "mediaVideos",
  ): string => {
    const list = items.filter((item) => item.kind === kind);
    return list.length === 0
      ? ""
      : `<section class="explainer-media-section"><h2>${plain(context.t(title))}</h2><ul class="explainer-media">${list.map(entry).join("")}</ul></section>`;
  };
  return [
    section("image", "mediaImages"),
    section("model", "mediaModels"),
    section("audio", "mediaAudio"),
    section("video", "mediaVideos"),
  ]
    .filter((part) => part !== "")
    .join("\n");
}

function main(context: Context): string {
  const { route, site } = context;
  const title = `<h1>${plain(route.title)}</h1>`;
  switch (route.kind) {
    case "start": {
      const first = firstContentPage(site);
      const startCta =
        first === undefined
          ? ""
          : `<div class="explainer-start-actions"><a class="explainer-start-cta" href="${context.to(`${first.chapter}/${first.id}/`)}" data-continue-template="${plain(context.t("continueLearning", { title: "{title}" }))}">${plain(context.t("startLearning", { title: inLanguage(first.title, context.lang) }))}</a></div>`;
      const contents = hiddenChapter(site)
        ? pageList(context, site.chapters[0]?.pages ?? [])
        : `<ol class="explainer-chapters">${site.chapters
            .map((chapter) => {
              const summary = chapter.summary === undefined ? "" : context.markdown(chapter.summary);
              const chapterAssessment = assessmentOf(site, chapter.id);
              const offer =
                chapterAssessment === undefined
                  ? ""
                  : `<p class="explainer-chapter-assessment"><a href="${context.to(chapterAssessment.local)}">${plain(context.t("assessmentTitle"))}</a></p>`;
              // every chapter open: the start page shows what the app holds; the learner may fold one (dec-start-outline-open)
              return `<li><details class="explainer-chapter-group" open><summary class="explainer-chapter-summary"><span class="explainer-chapter-title">${context.text(chapter.title)}</span></summary><div class="explainer-chapter-body">${summary}${offer}${pageList(context, chapter.pages)}</div></details></li>`;
            })
            .join("")}</ol>`;
      const glossary =
        terms(site).length === 0
          ? ""
          : `<p><a href="${context.to("glossar/")}">${plain(context.t("glossary"))}</a></p>`;
      const media =
        mediaOf(site).length === 0 ? "" : `<p><a href="${context.to("medien/")}">${plain(context.t("media"))}</a></p>`;
      const sources =
        site.app.sources === undefined
          ? ""
          : `<section class="explainer-sources"><h2>${plain(context.t("sources"))}</h2><p>${plain(context.t("sourcesIntro"))}</p><ul>${site.app.sources
              .map((source) => {
                const text = inLanguage(source.title, context.lang);
                return `<li>${source.url === undefined ? plain(text) : external(source.url, text)}</li>`;
              })
              .join("")}</ul></section>`;
      const assessment = assessmentOf(site);
      return [
        title,
        `<div class="explainer-intro">${context.markdown(site.app.intro)}</div>`,
        startCta,
        assessment === undefined ? "" : assessmentOffer(assessmentContext(context), assessment),
        `<nav class="explainer-contents" aria-labelledby="inhalt"><h2 id="inhalt">${plain(context.t("contents"))}</h2>${contents}</nav>`,
        glossary,
        media,
        tutorAbout(context),
        readAloudAbout(context),
        feedbackAbout(context),
        sources,
      ]
        .filter((part) => part !== "")
        .join("\n");
    }
    case "chapter": {
      const chapter = route.chapter;
      if (chapter === undefined) return title;
      const summary =
        chapter.summary === undefined ? "" : `<div class="explainer-intro">${context.markdown(chapter.summary)}</div>`;
      const assessment = assessmentOf(site, chapter.id);
      return [
        title,
        summary,
        assessment === undefined ? "" : assessmentOffer(assessmentContext(context), assessment),
        `<nav class="explainer-contents" aria-label="${plain(context.t("pages"))}">${pageList(context, chapter.pages)}</nav>`,
      ]
        .filter((part) => part !== "")
        .join("\n");
    }
    case "assessment":
      return route.assessment === undefined ? title : assessmentMain(assessmentContext(context), route.assessment);
    case "glossary": {
      const collator = new Intl.Collator(context.locale);
      const entries = terms(site)
        .sort((a, b) => collator.compare(inLanguage(a.term, context.lang), inLanguage(b.term, context.lang)))
        .map((term) => {
          const page = inLanguage(term.page.title, context.lang);
          const back = `<a href="${context.to(`${term.page.chapter}/${term.page.id}/#begriff-${term.id}`)}">${plain(context.t("explainedOn", { page }))}</a>`;
          return `<dt id="${term.id}"><dfn>${context.text(term.term)}</dfn></dt><dd>${context.markdown(term.explanation)}<p>${back}</p></dd>`;
        });
      return [
        title,
        `<p>${plain(context.t("glossaryIntro"))}</p>`,
        `<dl class="explainer-glossary">${entries.join("")}</dl>`,
      ].join("\n");
    }
    case "media":
      return [title, `<p>${plain(context.t("mediaIntro"))}</p>`, mediaOverview(context)].join("\n");
    case "page": {
      const page = route.page;
      if (page === undefined) return title;
      // the title and way A in one row: beside it on a wide screen, below it on a narrow one (explainer.css)
      // a recap page says first what it is for; the tutor comes after that, and its sections are short enough to need
      // no table of contents
      if (page.recap !== undefined) {
        return [
          recapSkip(context),
          `<div class="explainer-title-row explainer-title-row-recap">`,
          title,
          `</div>`,
          recapNotice(context, page.recap, page.recapTitles),
          `<div class="explainer-title-row explainer-title-row-recap">`,
          tutorSection(context),
          `</div>`,
          renderBlocks(context, page.blocks, 1),
          feedbackInvite(context),
        ].join("\n");
      }
      return [
        `<div class="explainer-title-row">`,
        title,
        tutorSection(context),
        `</div>`,
        introBox(context),
        diffPageNote(context),
        pageContents(context, page.blocks),
        renderBlocks(context, page.blocks, 1),
        feedbackInvite(context),
      ].join("\n");
    }
    case "diff":
      return diffOverview(context);
  }
}

/** On a page that the version adds or changes: the chip, and the page's own fields (title, description …) that differ. */
function diffPageNote(context: Context): string {
  const diff = context.pageDiff;
  const mark = diff === undefined ? undefined : markup.pageMark(diff);
  if (diff === undefined || mark === undefined) return "";
  // a page whose blocks changed says so in its bar and in the blocks themselves
  if (diff.status === "changed" && diff.fields.length === 0) return "";
  const fields =
    diff.fields.length === 0
      ? ""
      : `<p>${plain(context.t("diffPageFields"))}</p>${markup.fieldTable(context.lang, diff.fields)}`;
  return `<div class="explainer-diff-page-note" data-diff="${mark.mark}">${markup.chip(context.lang, mark.mark, mark.label)}${fields}</div>`;
}

/** The blocks of a page of the base as they were, quiet (see quietHtml). */
function quietBlocks(context: Context, blocks: readonly Block[]): string {
  context.quiet += 1;
  try {
    return renderBlocks(context, blocks, 1).replace(/\s(?:id|for|aria-[a-z]+)="[^"]*"/g, "");
  } finally {
    context.quiet -= 1;
  }
}

const CHAPTER_LABEL = {
  added: "diffChapterAdded",
  removed: "diffChapterRemoved",
  changed: "diffChapterChanged",
} as const;

/** The overview of what the version changes: the app's fields, and per chapter its changed and its removed pages. */
function diffOverview(context: Context): string {
  const { diff, lang } = context;
  const title = `<h1>${plain(context.route.title)}</h1>`;
  if (diff === undefined || !hasChanges(diff)) return [title, `<p>${plain(context.t("diffNoChanges"))}</p>`].join("\n");
  const parts = [title, `<p>${plain(context.t("diffOverviewIntro"))}</p>`];
  if (diff.app.length > 0)
    parts.push(`<h2>${plain(context.t("diffAppFields"))}</h2>`, markup.fieldTable(lang, diff.app));
  parts.push(`<h2>${plain(context.t("diffPages"))}</h2>`);
  for (const chapter of diff.chapters) {
    if (chapter.status === "same") continue;
    const name = (chapter.target ?? chapter.base)?.title ?? chapter.id;
    parts.push(
      `<h3>${context.text(name)} ${markup.chip(lang, chapter.status, CHAPTER_LABEL[chapter.status])}</h3>`,
      markup.fieldTable(lang, chapter.fields),
    );
    const items = diff.pages
      .filter((page) => page.status !== "same" && (page.target ?? page.base)?.chapter === chapter.id)
      .map((page) => {
        const current = page.target ?? page.base;
        if (current === undefined) return "";
        const pageMark = markup.pageMark(page);
        const counts = countsOf(page);
        const link =
          page.target === undefined
            ? `<span class="explainer-diff-gone">${context.text(current.title)}</span>`
            : `<a href="${context.to(`${page.target.chapter}/${page.target.id}/`)}">${context.text(current.title)}</a>`;
        const chips = [
          pageMark === undefined ? "" : markup.chip(lang, pageMark.mark, pageMark.label),
          page.status === "changed" ? markup.countChips(lang, counts) : "",
        ].join(" ");
        const content =
          page.status === "removed" && page.base !== undefined
            ? `<details class="explainer-diff-old"><summary>${plain(context.t("diffGhostPage"))}</summary><div class="explainer-diff-ghost-body">${quietBlocks(context, page.base.blocks)}</div></details>`
            : markup.fieldTable(lang, page.fields);
        return `<li id="seite-${page.key.replace("/", "-")}">${link} ${chips}${content}</li>`;
      });
    parts.push(`<ul class="explainer-diff-pages">${items.join("")}</ul>`);
  }
  return parts.filter((part) => part !== "").join("\n");
}

/** The banner, the floating bar of the page's changes and the list of the app's pages: the diff mode's own parts. */
function diffChrome(context: Context): string[] {
  const { diff, lang, route, pageDiff } = context;
  if (diff === undefined) return [];
  const none = { added: 0, changed: 0, removed: 0, moved: 0 };
  const entries: markup.NavEntry[] = [];
  const hidden = hiddenChapter(context.site);
  for (const chapter of diff.chapters) {
    const current = chapter.target ?? chapter.base;
    if (current === undefined) continue;
    if (!hidden) {
      const mark = chapter.status === "same" ? undefined : (chapter.status as markup.Mark);
      entries.push({
        title: inLanguage(current.title, lang),
        chapter: true,
        current: false,
        ...(mark === undefined ? {} : { mark, label: CHAPTER_LABEL[chapter.status as keyof typeof CHAPTER_LABEL] }),
      });
    }
    for (const page of diff.pages.filter((candidate) => (candidate.target ?? candidate.base)?.chapter === chapter.id)) {
      const shown = page.target ?? page.base;
      if (shown === undefined) continue;
      const marked = markup.pageMark(page);
      const count = page.status === "changed" ? total(countsOf(page)) : 0;
      entries.push({
        title: inLanguage(shown.title, lang),
        href:
          page.target === undefined
            ? context.to(`${DIFF_LOCAL}#seite-${page.key.replace("/", "-")}`)
            : context.to(`${shown.chapter}/${shown.id}/`),
        chapter: false,
        current: page.target !== undefined && page.target === route.page,
        ...(marked === undefined ? {} : { mark: marked.mark, label: marked.label, count }),
      });
    }
  }
  entries.push({
    title: plain(context.t("diffOverviewTitle")),
    href: context.to(DIFF_LOCAL),
    chapter: false,
    current: route.kind === "diff",
  });
  return [
    markup.banner(lang, diff.baseRevision, route.kind !== "diff"),
    ...(route.kind === "page"
      ? [markup.bar(lang, pageDiff === undefined ? none : countsOf(pageDiff), context.marks, context.to(DIFF_LOCAL))]
      : []),
    markup.nav(lang, entries),
  ];
}

/**
 * At the top of a recap page: that it is a recap, and a link to each competency's page on the learning map, where the
 * apps are that practise it; the link's text is the competency's id. The runtime writes it, so that it cannot be
 * missing; what the page repeats, its content says. Plain links, nothing loaded before a click.
 */
function recapNotice(context: Context, recap: readonly string[], titles: Readonly<Record<string, Text>> = {}): string {
  // the link leaves the app: the page says so, as a link to another site should
  const link = (competency: string) =>
    `${external(mapUrl(competency), titles[competency] === undefined ? competency : inLanguage(titles[competency], context.lang))} <span class="explainer-recap-hint">(${plain(context.t("recapLinkHint"))})</span>`;
  const label = plain(context.t("recap"));
  let text: string;
  if (recap.length === 1) {
    // the message keeps its placeholder {link} unfilled: the link goes in its place as markup
    const [before = "", after = ""] = context.t("recapText").split("{link}");
    text = `<p>${plain(before)}${link(recap[0] ?? "")}${plain(after)}</p>`;
  } else {
    text = [
      `<p>${plain(context.t("recapTextSeveral"))}</p>`,
      `<ul>${recap.map((competency) => `<li>${link(competency)}</li>`).join("")}</ul>`,
    ].join("\n");
  }
  return [
    `<aside class="explainer-recap" aria-label="${label}">`,
    `<p class="explainer-recap-label">${label}</p>`,
    text,
    `</aside>`,
  ].join("\n");
}

/** What a part of a self-assessment needs of the page it is on (assessment-page.ts). */
const assessmentContext = (context: Context): AssessmentContext => ({
  site: context.site,
  lang: context.lang,
  to: (local) => context.to(local),
  resolve: context.resolve,
  material: context.material,
  ways: wayOptions(context),
  component: (block, key) => assessmentComponent(context, block, key),
});

/**
 * An exercise component as one exercise of a self-assessment, by its key: its island with the task of number 1 as the
 * build rendered it, its props and its task numbers, without "Prüfen", feedback, task number or nojs text (the
 * self-assessment runs with JavaScript only); the islands hydrate it with the task the self-assessment draws.
 */
function assessmentComponent(
  context: Context,
  block: BlockOf<"vue-component">,
  key: string,
): { html: string; seeds: number[] } | undefined {
  const use = context.site.components.find((candidate) => candidate.block === block);
  if (use === undefined || !use.component.exercise) return undefined;
  context.hasIslands = true;
  const { component } = use;
  const seeds = context.descriptions.get(block)?.seeds ?? [1];
  const attributes = [
    `id="aufgabe-${key}"`,
    `data-component="${component.name}"`,
    `data-exercise data-assessment data-seeds="${JSON.stringify(seeds)}"`,
    ...(component.checked ? ["data-checked"] : []),
    ...(component.lang === true ? ["data-lang"] : []),
  ];
  const html = [
    `<div class="explainer-component" ${attributes.join(" ")}>`,
    `<div class="explainer-island" hidden>${context.islands.get(block)?.get(context.lang) ?? ""}</div>`,
    `<script type="application/json" class="explainer-component-props">${json(propsIn(block.props, component, context.lang))}</script>`,
    `</div>`,
  ].join("\n");
  return { html, seeds: [...seeds] };
}

/**
 * What a KI tutor is, on the start page: a section of its own that says what the tutor does and where it shows, the
 * choice of the learner's assistant ("Keiner" first; shown by the client module, which keeps it on the device), that the
 * learner uses an account of their own and the assistant is no offer of lernapps.net, and that nothing leaves the app
 * before a click. It starts no tutor itself.
 */
function tutorAbout(context: Context): string {
  const { site } = context;
  return [
    `<section class="explainer-tutor-about" aria-labelledby="ki-tutor">`,
    `<h2 id="ki-tutor">${plain(context.t("tutorTitle"))}</h2>`,
    `<p>${plain(context.t("tutorAbout"))}</p>`,
    `<p>${plain(context.t("tutorAboutStart"))}</p>`,
    `<p class="explainer-tutor-choice" hidden><label>${plain(context.t("tutorChoose"))} <select class="explainer-tutor-choose" data-storage="${plain(site.storage ?? "explainer")}"><option value="">${plain(context.t("tutorNone"))}</option>${wayOptions(context)}</select></label> <button type="button" class="explainer-tutor-needs-open" aria-haspopup="dialog" aria-label="${plain(context.t("needsOpen"))}" title="${plain(context.t("needsOpen"))}">${SETTINGS_ICON}</button></p>`,
    `<p class="explainer-tutor-hint" role="status" aria-live="polite" hidden></p>`,
    `<p>${plain(context.t("tutorAccount"))}</p>`,
    `<p>${plain(context.t("tutorAboutPrivacy"))}</p>`,
    `</section>`,
    needsChoice(context),
  ].join("\n");
}

/** The symbol of "Einstellungen", which opens the dialog of the learner's needs: a gear, its name in aria-label. */
const SETTINGS_ICON =
  '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>';

/** The name and the description of each need on the start page. */
const NEED_TEXTS: Readonly<Record<Need, readonly [keyof Messages, keyof Messages]>> = {
  "kurze-schritte": ["needKurzeSchritte", "needKurzeSchritteAbout"],
  "wenig-lesen": ["needWenigLesen", "needWenigLesenAbout"],
  "mehr-tiefe": ["needMehrTiefe", "needMehrTiefeAbout"],
  "andere-muttersprache": ["needAndereMuttersprache", "needAndereMutterspracheAbout"],
  "klar-und-woertlich": ["needKlarUndWoertlich", "needKlarUndWoertlichAbout"],
  "rechnen-anschaulich": ["needRechnenAnschaulich", "needRechnenAnschaulichAbout"],
};

/**
 * The choice of the learner's needs for the tutor, on the start page (dec-tutor-needs): a dialog that "Einstellungen"
 * beside the choice of the assistant opens, with a box per need and one or two sentences on what it does, the first
 * language below `andere-muttersprache`, and whether the choice holds for every explainer or for this app only. The
 * tutor needs JavaScript, so the dialog does too: it stays in a <template> until the client module puts it into the
 * page, opens it and keeps the choice on the device.
 */
function needsChoice(context: Context): string {
  const { site, lang } = context;
  const languages = [...LANGUAGES]
    .map((tag) => ({ tag, name: languageName(tag, lang) }))
    .sort((a, b) => a.name.localeCompare(b.name, lang));
  const language = [
    `<p class="explainer-tutor-language-choice" hidden><label>${plain(context.t("needsLanguage"))} <select class="explainer-tutor-language">`,
    `<option value="">${plain(context.t("needsLanguageNone"))}</option>`,
    ...languages.map(({ tag, name }) => `<option value="${plain(tag)}">${plain(name)}</option>`),
    `</select></label></p>`,
  ].join("");
  const needs = NEEDS.map((need) => {
    const [name, about] = NEED_TEXTS[need];
    const id = `bedarf-${need}`;
    return [
      `<div class="explainer-tutor-need-choice"><input type="checkbox" class="explainer-tutor-need" id="${id}" value="${need}" aria-describedby="${id}-text" />`,
      `<label for="${id}">${plain(context.t(name))}</label>`,
      `<p class="explainer-tutor-need-text" id="${id}-text">${plain(context.t(about))}</p></div>`,
      need === OTHER_LANGUAGE ? language : "",
    ].join("");
  });
  const scope = (value: string, key: keyof Messages) =>
    `<label><input type="radio" class="explainer-tutor-needs-scope" name="bedarf-gilt" value="${value}" /> ${plain(context.t(key))}</label>`;
  return [
    `<template class="explainer-tutor-needs-template">`,
    `<dialog class="explainer-tutor-needs" data-storage="${plain(site.storage ?? "explainer")}" aria-labelledby="bedarf-titel">`,
    `<form method="dialog">`,
    `<h2 id="bedarf-titel">${plain(context.t("needsTitle"))}</h2>`,
    `<p>${plain(context.t("needsAbout"))}</p>`,
    ...needs,
    `<fieldset class="explainer-tutor-needs-where"><legend>${plain(context.t("needsScopeTitle"))}</legend>${scope("archetype", "needsScopeAll")} ${scope("app", "needsScopeApp")}</fieldset>`,
    `<p class="explainer-tutor-note">${plain(context.t("needsPrivacy"))}</p>`,
    `<p><button class="explainer-tutor-needs-done">${plain(context.t("needsDone"))}</button></p>`,
    `</form>`,
    `</dialog>`,
    `</template>`,
  ].join("\n");
}

/**
 * The read-aloud section on the start page, mirroring `tutorAbout` and `needsChoice` (dec-explainer-read-aloud):
 * a select to activate device speech or the local Piper AI voice, a gear button opening the configuration dialog
 * (kept in a <template> until the client module runs) with the download explanation, size, AI-voice disclosure
 * (consciously omitting a spoken "KI-Stimme" announcement while reading), tempo, optional highlighting, scope,
 * and the bottom activation toggle. Without JavaScript the controls stay hidden.
 */
function readAloudAbout(context: Context): string {
  const { site, lang } = context;
  const storage = plain(site.storage ?? "explainer");
  const voice = piperVoiceFor(lang);
  const size = String(piperDownloadSizeMb(lang));
  const formatRate = (rate: number) => `${lang.startsWith("de") ? String(rate).replace(".", ",") : String(rate)}×`;
  const scope = (value: string, key: keyof Messages) =>
    `<label><input type="radio" class="explainer-read-aloud-scope" name="vorlesen-gilt" value="${value}" /> ${plain(context.t(key))}</label>`;
  const tempos = READ_ALOUD_TEMPOS.map(
    (rate) =>
      `<button type="button" class="explainer-read-aloud-rate" data-rate="${rate}" aria-pressed="${rate === 1}">${plain(formatRate(rate))}</button>`,
  ).join("");
  return [
    `<section class="explainer-read-aloud-about" aria-labelledby="vorlesen">`,
    `<h2 id="vorlesen">${plain(context.t("readAloudTitle"))}</h2>`,
    `<p>${plain(context.t("readAloudAbout"))}</p>`,
    `<p class="explainer-read-aloud-choice" hidden><label>${plain(context.t("readAloudChoose"))} <select class="explainer-read-aloud-choose" data-storage="${storage}"><option value="off">${plain(context.t("readAloudOff"))}</option><option value="device">${plain(context.t("readAloudDeviceOption"))}</option><option value="piper">${plain(context.t("readAloudPiperOption", { voice: voice.label, size }))}</option></select></label> <button type="button" class="explainer-read-aloud-config-open" aria-haspopup="dialog" aria-label="${plain(context.t("readAloudConfigOpen"))}" title="${plain(context.t("readAloudConfigOpen"))}">${SETTINGS_ICON}</button></p>`,
    `<p class="explainer-read-aloud-hint" role="status" aria-live="polite" hidden></p>`,
    `</section>`,
    `<template class="explainer-read-aloud-dialog-template">`,
    `<dialog class="explainer-read-aloud-dialog" data-storage="${storage}" aria-labelledby="vorlesen-dialog-titel">`,
    `<form method="dialog">`,
    `<div class="explainer-read-aloud-dialog-head">`,
    `<h2 id="vorlesen-dialog-titel">${plain(context.t("readAloudDialogTitle"))}</h2>`,
    `<button type="submit" class="explainer-read-aloud-dialog-close" aria-label="${plain(context.t("readAloudDialogClose"))}" title="${plain(context.t("readAloudDialogClose"))}">✕</button>`,
    `</div>`,
    `<div class="explainer-read-aloud-engine" role="radiogroup" aria-label="${plain(context.t("readAloudChoose"))}">`,
    `<button type="button" class="explainer-read-aloud-engine-btn" data-engine="device" role="radio" aria-checked="true">${plain(context.t("readAloudDeviceShort"))}</button>`,
    `<button type="button" class="explainer-read-aloud-engine-btn" data-engine="piper" role="radio" aria-checked="false">${plain(context.t("readAloudPiperShort"))}</button>`,
    `</div>`,
    `<p class="explainer-read-aloud-device-info">${plain(context.t("readAloudDeviceInfo"))}</p>`,
    `<div class="explainer-read-aloud-piper-info" hidden>`,
    `<p>${plain(context.t("readAloudPiperDownloadInfo", { voice: voice.label, size, licence: voice.licence }))}</p>`,
    `<p>${plain(context.t("readAloudPiperAiNotice"))}</p>`,
    `<p class="explainer-read-aloud-piper-actions"><button type="button" class="explainer-read-aloud-download">${plain(context.t("readAloudDownload", { size }))}</button> <button type="button" class="explainer-read-aloud-delete" hidden>${plain(context.t("readAloudDelete"))}</button></p>`,
    `<progress class="explainer-read-aloud-progress" max="100" value="0" hidden></progress>`,
    `<p class="explainer-read-aloud-download-status" role="status" aria-live="polite"></p>`,
    `</div>`,
    `<div class="explainer-read-aloud-options">`,
    `<div class="explainer-read-aloud-option-row"><span>${plain(context.t("audioSpeed"))}</span><div class="explainer-read-aloud-speed" role="group" aria-label="${plain(context.t("audioSpeed"))}">${tempos}</div></div>`,
    `<label class="explainer-read-aloud-option-row"><span>${plain(context.t("readAloudHighlight"))}</span><input type="checkbox" class="explainer-read-aloud-highlight" /></label>`,
    `<fieldset class="explainer-read-aloud-where"><legend>${plain(context.t("needsScopeTitle"))}</legend>${scope("archetype", "needsScopeAll")} ${scope("app", "needsScopeApp")}</fieldset>`,
    `</div>`,
    `<div class="explainer-read-aloud-enable-box">`,
    `<label class="explainer-read-aloud-enable-row"><span>${plain(context.t("readAloudEnable"))}</span><input type="checkbox" class="explainer-read-aloud-enable" role="switch" /></label>`,
    `<p class="explainer-read-aloud-enable-hint" role="status" aria-live="polite"></p>`,
    `</div>`,
    `</form>`,
    `</dialog>`,
    `</template>`,
  ].join("\n");
}

/**
 * The assistants of the app as options of a select, each by its name, and copying the prompt last (COPY). An assistant
 * that needs pasting (`paste`) carries its explanation in data-hint, which the client module shows once it is chosen.
 */
function wayOptions(context: Context): string {
  return [
    ...PROVIDERS.map((provider) => {
      const hint =
        provider.paste === true ? ` data-hint="${plain(context.t("tutorPasteHint", { name: provider.name }))}"` : "";
      return `<option value="${plain(provider.name)}"${hint}>${plain(provider.name)}</option>`;
    }),
    `<option value="copy">${plain(context.t("tutorOther"))}</option>`,
  ].join("");
}

/**
 * "Mit einem KI-Tutor lernen", way A to the tutor, on each content page alone, beside its title. Folded while no
 * assistant is switched on: unfolded, a select of the app's assistants and copying the text, "Einschalten" (hidden
 * until the client module runs; without it a plain link per assistant), that the learner uses an account of their own
 * and the assistant is no offer of lernapps.net, and the link to the page's tutor page. Once an assistant is on
 * (chosen here or on the start page, kept on the device), a bar in its place: "Mit <name> lernen"; it is changed or
 * switched off on the start page. Then a status line, and what the client module needs (prompt.ts): the start prompt
 * with BASE before its address, the page's tutor page and its Markdown, and the page's id, title, exercises and
 * sections, for the learner's position (position.ts), the result line of "Zurück" (result.ts) and the lines of
 * "Hilfe" (stuck.ts), whose button the client module adds to each exercise with the way chosen here.
 */
function tutorSection(context: Context): string {
  const { site, lang, route } = context;
  const plainLinks = PROVIDERS.map(
    (provider) =>
      `<a class="explainer-tutor-provider" href="${plain(plainAddress(provider.url))}" rel="noopener" target="_blank">${plain(context.t("tutorOpenWith", { name: provider.name }))}</a>`,
  ).join(" ");
  const { page } = route;
  const data = {
    start: startPrompt(route),
    base: BASE,
    query: QUERY,
    // the root of the language tree, from this page: the base of the prompt's address is never the page's own folder
    root: context.to(""),
    storage: site.storage ?? "explainer",
    ...(page === undefined
      ? {}
      : {
          page: {
            id: page.id,
            title: inLanguage(page.title, lang).replace(/\s+/g, " ").trim(),
            exercises: pageExercises(site, page, context.descriptions).map((exercise) => ({
              id: exercise.id,
              ...(exercise.section === undefined ? {} : { section: exercise.section }),
              numbered: exercise.count > 0,
            })),
            sections: sectionsOf(page),
          },
        }),
    ...(page === undefined ? {} : { tutor: tutorPageOf(page), markdown: `${tutorPageOf(page)}${TUTOR_MARKDOWN}` }),
    ways: PROVIDERS.map((provider) => ({
      name: provider.name,
      url: provider.url,
      ...(provider.paste === true ? { paste: true } : {}),
    })),
    placeholder: placeholderPrompt(lang),
    go: context.t("tutorGo"),
    done: context.t("tutorDone"),
    copy: context.t("tutorCopy"),
    copied: context.t("tutorCopied"),
    failed: context.t("tutorCopyFailed"),
  };
  const tutorPage =
    page === undefined
      ? ""
      : `<p><a class="explainer-tutor-guide" href="${context.to(tutorPageOf(page))}">${plain(context.t("tutorPageLink"))}</a></p>`;
  return [
    `<div class="explainer-tutor explainer-tutor-page">`,
    `<details class="explainer-tutor-off">`,
    `<summary>${plain(context.t("tutorTitle"))}</summary>`,
    `<p>${plain(context.t("tutorPageIntro"))}</p>`,
    `<p class="explainer-tutor-actions"><span class="explainer-tutor-way" hidden><select class="explainer-tutor-select" aria-label="${plain(context.t("tutorWay"))}">${wayOptions(context)}</select> <button type="button" class="explainer-tutor-on">${plain(context.t("tutorOn"))}</button></span> <span class="explainer-tutor-plain">${plainLinks}</span></p>`,
    `<p class="explainer-tutor-hint" role="status" aria-live="polite" hidden></p>`,
    `<p class="explainer-tutor-note">${plain(context.t("tutorAccount"))} ${plain(context.t("tutorScope"))}</p>`,
    tutorPage,
    `</details>`,
    `<p class="explainer-tutor-bar" hidden><button type="button" class="explainer-tutor-go"></button></p>`,
    `<p class="explainer-tutor-status" role="status" aria-live="polite"></p>`,
    `<script type="application/json" class="explainer-tutor-prompt">${json(data)}</script>`,
    `</div>`,
  ]
    .filter((part) => part !== "")
    .join("\n");
}

/**
 * The way into the feedback mode at the end of a content page, inside its content, so that it is clearly about this
 * app (the footer is the platform's): "Fehler gefunden oder eine Idee für diese App? Feedback zu „<App>“ geben".
 * Hidden until the client module runs (feedback-client.ts): the mode needs JavaScript.
 */
function feedbackInvite(context: Context): string {
  const app = inLanguage(context.site.app.title, context.lang);
  return [
    `<p class="explainer-feedback-invite" hidden>`,
    `<span>${plain(context.t("feedbackInvite"))}</span> `,
    `<button type="button" class="explainer-feedback-switch">${plain(context.t("feedbackSwitch", { app }))}</button>`,
    `</p>`,
  ].join("");
}

/**
 * The start page's section on the feedback mode, for teachers and parents: in a <template>, which the client module
 * puts into the page (the mode needs JavaScript, and a page shows no heading that is hidden without it).
 */
function feedbackAbout(context: Context): string {
  return [
    `<template class="explainer-feedback-about-template">`,
    `<section class="explainer-feedback-about" aria-labelledby="verbesserungen">`,
    `<h2 id="verbesserungen">${plain(context.t("feedbackStartTitle"))}</h2>`,
    `<p>${plain(context.t("feedbackStartText"))}</p>`,
    `<p class="explainer-feedback-about-privacy">${plain(context.t("feedbackStartPrivacy"))}</p>`,
    `<p><button type="button" class="explainer-feedback-switch explainer-feedback-start">${FEEDBACK_ICON}${plain(context.t("feedbackStartOn"))}</button></p>`,
    `</section>`,
    `</template>`,
  ].join("\n");
}

const FEEDBACK_ICON =
  '<svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 5h16v11H9l-5 4z"/></svg>';
const COLLAPSE_ICON =
  '<svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 6l6 6-6 6"/></svg>';

/** What the client module needs of the page for the feedback mode (feedback-client.ts, FeedbackData). */
function feedbackData(context: Context): Record<string, unknown> {
  const { site, route, lang } = context;
  const page = route.page;
  const order = page === undefined ? -1 : contentPages(site).indexOf(page);
  return {
    storage: site.storage ?? "explainer",
    app: inLanguage(site.app.title, lang).replace(/\s+/g, " ").trim(),
    root: context.to(""),
    ...(site.repository === undefined ? {} : { repository: site.repository }),
    ...(site.revision === undefined ? {} : { revision: site.revision }),
    ...(page === undefined ? {} : { page: { title: route.title, order } }),
  };
}

/**
 * The bar of the feedback mode, on every page, in a <template> that the client module puts into the page, hidden until
 * the mode is on (feedback-client.ts): its help, the form of a note, the notes of the app with copying and the link to
 * a new issue, deleting, and "Beenden". The client module fills the notes; the page's data for it is in a script in it.
 */
function feedbackPanel(context: Context): string {
  const t = (key: keyof Messages) => plain(context.t(key));
  const issue =
    context.site.repository === undefined
      ? ""
      : `<a class="explainer-feedback-issue" href="#" target="_blank" rel="noopener">${t("feedbackIssue")}</a>`;
  return [
    `<template class="explainer-feedback-template">`,
    `<aside class="explainer-feedback" aria-labelledby="feedback-titel" hidden>`,
    `<div class="explainer-feedback-head">`,
    `<h2 id="feedback-titel">${t("feedbackPanel")}</h2>`,
    `<button type="button" class="explainer-feedback-help-open" aria-expanded="false" aria-controls="feedback-hilfe">${t("feedbackHelpOpen")}</button>`,
    `<button type="button" class="explainer-feedback-collapse" aria-expanded="true" aria-controls="feedback-inhalt" aria-label="${t("feedbackCollapse")}" title="${t("feedbackCollapse")}">${COLLAPSE_ICON}</button>`,
    `</div>`,
    `<button type="button" class="explainer-feedback-expand" hidden>${FEEDBACK_ICON}<span>${t("feedbackExpand")}</span></button>`,
    `<div class="explainer-feedback-body" id="feedback-inhalt">`,
    `<section class="explainer-feedback-help" id="feedback-hilfe" aria-labelledby="feedback-hilfe-titel" hidden>`,
    `<h3 id="feedback-hilfe-titel">${t("feedbackHelpTitle")}</h3>`,
    `<ol><li>${t("feedbackHelpStep1")}</li><li>${t("feedbackHelpStep2")}</li><li>${t("feedbackHelpStep3")}</li></ol>`,
    `<p class="explainer-feedback-privacy">${t("feedbackHelpPrivacy")}</p>`,
    `<p><button type="button" class="explainer-feedback-help-done">${t("feedbackHelpDone")}</button></p>`,
    `</section>`,
    `<form class="explainer-feedback-form" hidden>`,
    `<p class="explainer-feedback-new">${t("feedbackNew")}</p>`,
    `<p class="explainer-feedback-where"></p>`,
    `<blockquote class="explainer-feedback-quote" hidden></blockquote>`,
    `<label for="feedback-text">${t("feedbackYourNote")}</label>`,
    `<textarea id="feedback-text" class="explainer-feedback-text" rows="5" required></textarea>`,
    `<p class="explainer-feedback-buttons"><button type="submit" class="explainer-feedback-save">${t("feedbackSave")}</button> <button type="button" class="explainer-feedback-cancel">${t("feedbackCancel")}</button></p>`,
    `</form>`,
    `<p class="explainer-feedback-status" role="status" aria-live="polite"></p>`,
    `<section class="explainer-feedback-notes" aria-labelledby="feedback-notizen">`,
    `<h3 id="feedback-notizen" class="explainer-feedback-count"></h3>`,
    `<p class="explainer-feedback-actions"><button type="button" class="explainer-feedback-copy">${t("feedbackCopy")}</button> ${issue}</p>`,
    `<textarea class="explainer-feedback-export" readonly rows="6" aria-label="${t("feedbackExportLabel")}" hidden></textarea>`,
    `<div class="explainer-feedback-list"></div>`,
    `</section>`,
    `</div>`,
    `<div class="explainer-feedback-foot">`,
    `<button type="button" class="explainer-feedback-delete-all">${t("feedbackDeleteAll")}</button>`,
    `<span class="explainer-feedback-local">${t("feedbackLocal")}</span>`,
    `<button type="button" class="explainer-feedback-off">${t("feedbackOff")}</button>`,
    `</div>`,
    `<script type="application/json" class="explainer-feedback-data">${json(feedbackData(context))}</script>`,
    `</aside>`,
    `</template>`,
  ].join("\n");
}

function head(context: Context): string {
  const { route, site } = context;
  const app = inLanguage(site.app.title, context.lang);
  const title = route.kind === "start" ? app : `${route.title} – ${app}`;
  const description =
    route.page?.description !== undefined
      ? inLanguage(route.page.description, context.lang)
      : route.chapter?.summary !== undefined && route.kind === "chapter"
        ? inLanguage(route.chapter.summary, context.lang)
        : inLanguage(site.app.intro, context.lang);
  const alternates = alternateLinks({ ...route, languages: site.app.languages }).join("\n    ");
  return [
    `<title>${plain(title)}</title>`,
    `<meta name="description" content="${plain(description.replace(/\s+/g, " ").trim())}" />`,
    `<meta name="lernapps-archetype" content="explainer" />`,
    alternates,
  ].join("\n    ");
}

function footer(context: Context): string {
  return pageFooter({
    footer: plain(context.t("footer")),
    imprint: plain(context.t("imprint")),
    privacy: plain(context.t("privacy")),
  });
}

/** One page of the app, with the markup of its components as the build rendered them. */
export function renderPage(
  site: Site,
  route: Route,
  islands: Islands = new Map(),
  descriptions: Descriptions = new Map(),
  diff?: SiteDiff,
  options?: RenderOptions,
): RenderedPage {
  const context = new Context(site, route, islands, descriptions, diff, options);
  const content = main(context);
  const storageAttr = ` data-storage="${plain(site.storage ?? "explainer")}"`;
  const pageKeyAttr =
    route.kind === "page" && route.page !== undefined
      ? ` data-page-key="${plain(`${route.page.chapter}/${route.page.id}`)}"`
      : "";
  const taskStartAttr = site.app.tasks?.start === "first" ? ' data-task-start="first"' : "";
  const mainHtml = `<main class="explainer" id="inhalt-der-seite"${taskStartAttr}${storageAttr}${pageKeyAttr}>\n${content}\n</main>`;
  const sidebar = sidebarNav(context);
  const crumbs = breadcrumbs(context);
  const pageNav = pager(context);
  const layout =
    sidebar === ""
      ? [crumbs, mainHtml, pageNav].filter((part) => part !== "").join("\n")
      : `<div class="explainer-layout">\n${sidebar}\n<div class="explainer-content">\n${[crumbs, mainHtml, pageNav].filter((part) => part !== "").join("\n")}\n</div>\n</div>`;
  const body = [
    ...diffChrome(context),
    lessonProgress(context),
    header(context),
    // where an exercise with task numbers starts without a number in the address (tasks.ts startNumber)
    layout,
    feedbackPanel(context),
    footer(context),
  ]
    .filter((part) => part !== "")
    .join("\n");
  return { route, head: head(context), body, islands: context.hasIslands, models: context.hasModels };
}

/** Every page of the app, in every language. */
export function renderSite(
  site: Site,
  islands: Islands = new Map(),
  descriptions: Descriptions = new Map(),
  diff?: SiteDiff,
  options?: RenderOptions,
): RenderedPage[] {
  return routes(site, diff !== undefined).map((route) => renderPage(site, route, islands, descriptions, diff, options));
}
