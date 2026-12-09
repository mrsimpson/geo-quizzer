// Renders blocks that show content at build time into HTML: prose, a formula (MathML), a figure (an inline SVG drawn
// from data, or a bundled image), a labelled figure (a bundled image with markers and, unless it is left out, a legend), a table, a
// quotation and highlighted code, each with its caption and, for an image or a quotation, its credit. The page that
// shows them says where a bundled image is from the page and how a link to one of its pages resolves; the look is
// blocks.css.
import { escape } from "../html.ts";
import { inLanguage, localeOf, textsIn, type Language, type Text } from "../languages.ts";
import { renderSpokenFormula } from "../text/speech.ts";
import { renderInline, renderMarkdown } from "../text/markdown.ts";
import { isUrl } from "../text/check.ts";
import { markerOf, type Credit, type MaterialBlock } from "./block.ts";
import { highlight } from "./code.ts";
import { bar, hundredGrid } from "./figures.ts";
import de from "./messages/de.json" with { type: "json" };
import en from "./messages/en.json" with { type: "json" };

export const BLOCK_MESSAGES: Readonly<Record<Language, typeof de>> = { de, en };

/** What rendering blocks needs from the page that shows them. */
export interface MaterialContext {
  /** The language of the page. */
  lang: string;
  /** The address of the bundled image `image` (images/<name>) from the page. */
  href: (image: string) => string;
  /** Where a link to a page of the app leads; an https address is left as it is. */
  resolve?: (href: string) => string;
  /**
   * Whether the bundled image has no size of its own: an SVG whose root has neither a width nor a height (only a
   * viewBox, or percentages). In a box as wide as its content, as the image of a labelled figure is, the browser
   * draws such an image with zero width.
   */
  sizeless?: (image: string) => boolean;
  /**
   * The 3D model `model` of a labelled figure (models/<name>.glb): its address from the page, its size, and the size of
   * the library that shows it (or a placeholder the build fills in). Without it the figure shows its image alone.
   */
  model?: (model: string) => ModelRef | undefined;
  /** An audio file of the app by its name in src/audio/ (<name>.mp3): its address from the page, and a label when a model made the voice. */
  audio?: (name: string) => AudioRef | undefined;
}

/** What a page needs to offer a 3D model: where it is, its size in bytes, and that of the library, as text. */
export interface ModelRef {
  href: string;
  bytes: number;
  library: string;
}

/** What a page needs to show an audio file: where it is, and "KI-Stimme" (in the page's language) for a voice a model made. */
export interface AudioRef {
  src: string;
  /** The short label of a voice a model made ("KI"), with `info` as its hover text and its name for a screen reader. */
  ai?: string;
  /** What the file says about the voice: the model, the voice, the licence and the credit, as one sentence. */
  info?: string;
  /** What the file says: the transcript, which the solution of a speaking task lists. */
  text?: string;
}

/**
 * The credit of an image or a quotation: its author if given, its source and its licence, as a small "© <licence>" with the credit as its tooltip
 * (at once on hover and on focus, and as its name for a screen reader); "" without a credit. A source that is a URL
 * makes the "©" a link to it, so that the credit stays one click from its source. On an image the style lays it as an
 * overlay on the lower right corner (overlaid); in a quotation it stands at the end of the caption.
 */
export function renderCredit(item: Credit<Text>, lang: string): string {
  if (item.source === undefined || item.licence === undefined) return "";
  const given = inLanguage(item.source, lang);
  const texts = textsIn(BLOCK_MESSAGES, lang);
  // the author first, where the content names one (lernapps/apps#417)
  const author = item.author === undefined ? undefined : inLanguage(item.author, lang);
  const text = escape(
    (author === undefined ? texts.credit : texts.creditAuthor.replace("{author}", () => author))
      .replace("{licence}", () => item.licence ?? "")
      .replace("{source}", () => given),
  );
  // the licence shows in the mark itself, the source in the tooltip
  const shown = `© ${escape(item.licence)}`;
  return isUrl(given)
    ? `<a class="block-credit" href="${escape(given)}" rel="noopener" data-info="${text}" aria-label="${text}">${shown}</a>`
    : `<span class="block-credit" tabindex="0" role="img" data-info="${text}" aria-label="${text}">${shown}</span>`;
}

/**
 * An image (or drawing) with its credit as an overlay on its lower right corner; the image alone without a credit. A
 * picture without a width of its own (an SVG with only a viewBox, a bar) fills the width, as in a labelled figure, so
 * that the corner is the one of the column.
 */
const withCredit = (picture: string, credit: string, fill = false): string =>
  credit === ""
    ? picture
    : `<div class="block-image-credit${fill ? " block-image-fill" : ""}">${picture}${credit}</div>`;

function renderBlock(block: MaterialBlock<Text>, context: MaterialContext): string {
  const { lang } = context;
  const resolve = context.resolve ?? ((href: string) => href);
  const plain = (text: Text) => escape(inLanguage(text, lang));
  const markdown = (text: Text) => renderMarkdown(inLanguage(text, lang), resolve, lang);
  const inline = (text: Text) => renderInline(inLanguage(text, lang), resolve, lang);
  switch (block.type) {
    case "text":
      return `<div class="block-text">${markdown(block.text)}</div>`;
    case "formula":
      return `<div class="block-formula">${renderSpokenFormula(inLanguage(block.formula, lang), true, lang)}</div>`;
    case "figure": {
      const alt = inLanguage(block.alt, lang);
      const image = block.image === undefined ? undefined : inLanguage(block.image, lang);
      let picture = "";
      if (block.draw?.kind === "hundred-grid") picture = hundredGrid(block.draw.filled, alt);
      else if (block.draw?.kind === "bar") picture = bar(block.draw.part, block.draw.whole, alt, localeOf(lang));
      else if (image !== undefined)
        picture = `<img src="${escape(context.href(image))}" alt="${escape(alt)}" loading="lazy" decoding="async">`;
      const fill = block.draw?.kind === "bar" || (image !== undefined && context.sizeless?.(image) === true);
      return `<figure class="block-figure">${withCredit(picture, renderCredit(block, lang), fill)}<figcaption>${markdown(block.caption)}</figcaption></figure>`;
    }
    case "labelled-figure": {
      const image = inLanguage(block.image, lang);
      // a 3D model the learner may load in place of the image (dec-labelled-figure-3d): the client module offers it
      const model = block.model === undefined ? undefined : context.model?.(block.model);
      const node = (label: (typeof block.labels)[number]) =>
        model === undefined || label.node === undefined
          ? ""
          : ` data-node="${escape(label.node)}"${label.at === undefined ? "" : ` data-at="${escape(label.at)}"`}`;
      const markers = block.labels
        .map(
          (label, index) =>
            `<span class="block-marker" style="left: ${label.x}%; top: ${label.y}%"${node(label)} aria-hidden="true">${escape(markerOf(label, index))}</span>`,
        )
        .join("");
      // a legend names the markers the image shows: numbered by the list as long as no label names its own marker
      const named = block.labels.some((label) => label.marker !== undefined);
      const item = (label: (typeof block.labels)[number], index: number) =>
        named
          ? `<li${node(label)}><b>${escape(markerOf(label, index))}</b> ${plain(label.text)}</li>`
          : `<li${node(label)}>${plain(label.text)}</li>`;
      const legend =
        block.legend === false
          ? ""
          : `<ol class="block-legend${named ? " block-legend-named" : ""}">${block.labels.map(item).join("")}</ol>`;
      const caption = block.caption === undefined ? "" : markdown(block.caption);
      const fill = context.sizeless?.(image) === true ? " block-labelled-fill" : "";
      // without a caption the figure has no name of its own (the credit used to be its figcaption): its alt text names it
      const offer =
        model === undefined
          ? ""
          : ` data-model="${escape(model.href)}" data-model-bytes="${model.bytes}" data-library-bytes="${escape(model.library)}"`;
      const load =
        model === undefined
          ? ""
          : `<div class="block-model-bar block-model-offer" hidden><button type="button" class="block-model-load">${escape(textsIn(BLOCK_MESSAGES, lang).modelLoad)}</button></div>`;
      return [
        `<figure class="block-figure block-labelled"${offer}${caption === "" ? ` aria-label="${plain(block.alt)}"` : ""}>`,
        `${model === undefined ? "" : `<div class="block-model-view">`}<div class="block-labelled-image${fill}"><img src="${escape(context.href(image))}" alt="${plain(block.alt)}" loading="lazy" decoding="async">${markers}${renderCredit(block, lang)}</div>${load}${model === undefined ? "" : "</div>"}`,
        legend,
        caption === "" ? "" : `<figcaption>${caption}</figcaption>`,
        `</figure>`,
      ].join("");
    }
    case "table": {
      const caption = plain(block.caption);
      const head =
        block.header === undefined
          ? ""
          : `<thead><tr>${block.header.map((cell) => `<th scope="col">${inline(cell)}</th>`).join("")}</tr></thead>`;
      const rows = block.rows
        .map(
          (row) =>
            `<tr>${row
              .map((cell, index) =>
                index === 0 && block.rowHeaders === true
                  ? `<th scope="row">${inline(cell)}</th>`
                  : `<td>${inline(cell)}</td>`,
              )
              .join("")}</tr>`,
        )
        .join("");
      // a table wider than the column scrolls in its own box (.block-table), which the keyboard reaches; the browser
      // shows the note above it and a shadow at the edge where it goes on while it is wider (table-client.ts). A
      // screen reader reads the table cell by cell, so not the note (lernapps/apps#417)
      const more = `<p class="block-table-more" aria-hidden="true" hidden>${escape(textsIn(BLOCK_MESSAGES, lang).tableMore)}</p>`;
      const box = `<div class="block-table" role="region" aria-label="${caption}" tabindex="0"><table><caption>${caption}</caption>${head}<tbody>${rows}</tbody></table></div>`;
      return `<div class="block-table-frame">${more}<div class="block-table-view">${box}</div></div>`;
    }
    case "quote": {
      const { author, work, year } = block.origin;
      const origin = [
        plain(author),
        ...(work === undefined ? [] : [`<cite>${plain(work)}</cite>`]),
        ...(year === undefined ? [] : [typeof year === "number" ? String(year) : plain(year)]),
      ].join(", ");
      const credit = renderCredit(block, lang);
      return `<figure class="block-quote"><blockquote>${markdown(block.text)}</blockquote><figcaption>— ${origin}.${credit === "" ? "" : ` ${credit}`}</figcaption></figure>`;
    }
    case "code": {
      const label = textsIn(BLOCK_MESSAGES, lang).code.replace("{language}", () => block.language);
      const caption = block.caption === undefined ? "" : `<figcaption>${plain(block.caption)}</figcaption>`;
      return `<figure class="block-code"><pre role="region" aria-label="${escape(label)}" tabindex="0"><code class="hljs language-${block.language}">${highlight(block.code, block.language)}</code></pre>${caption}</figure>`;
    }
  }
}

/** The blocks as HTML, one after the other. */
export const renderMaterial = (blocks: readonly MaterialBlock<Text>[], context: MaterialContext): string =>
  blocks.map((block) => renderBlock(block, context)).join("");
