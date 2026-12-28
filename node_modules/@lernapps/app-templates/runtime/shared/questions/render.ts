// Renders one question at build time, for every archetype that has questions: its controls, the button to check
// it, the place of its feedback and, hidden until it is answered, its solution (the right answer, the background of
// every option, the explanation, further reading). Without JavaScript the button stays hidden and the page reads as a
// worksheet with its answer key; the engine (engine.ts) makes a question live. The engine and the end-to-end tests
// rely on the ids, classes and data attributes written here. A page embeds a question as
//
//   renderQuestion(question) +
//   `<details><summary>${messages.solution}</summary>${renderSolution(question)}</details>`
//
// Links to other sites are plain links with rel="noopener": nothing is loaded from another server before a click.
import { numberFormatter } from "../numbers.ts";
import { translator } from "@lernapps/tooling/i18n";
import de from "./messages/de.json" with { type: "json" };
import en from "./messages/en.json" with { type: "json" };
import { escape } from "../html.ts";
import { literalText } from "../text/pieces.ts";
import { localeOf, textsIn, type Language } from "../languages.ts";
import {
  categoryOrder,
  choiceOrder,
  mixed,
  questionId,
  rightEntries,
  type Categorization,
  type Link,
  type Question,
} from "./question.ts";

export type QuestionMessages = typeof de;
/** The texts of a question for learners in each language it has them: an app may declare only these languages. */
export const QUESTION_MESSAGES: Readonly<Record<Language, QuestionMessages>> = { de, en };

/** The question's texts in `lang`; German for a language it does not have. */
export const questionMessagesIn = (lang: string): QuestionMessages => textsIn(QUESTION_MESSAGES, lang);

/** The key of what "Prüfen" says to a question of each type without an answer: what is still missing. */
export const INCOMPLETE_MESSAGE: Readonly<Record<Question["type"], keyof QuestionMessages>> = {
  "single-choice": "incompleteSingleChoice",
  "multiple-choice": "incompleteMultipleChoice",
  "true-false": "incompleteTrueFalse",
  number: "incompleteNumber",
  ordering: "incompleteOrdering",
  matching: "incompleteMatching",
  categorization: "incompleteCategorization",
};

/** What rendering in one language needs: its texts and its numbers. */
export interface Words {
  t: (key: keyof QuestionMessages, params?: Readonly<Record<string, string | number>>) => string;
  numbers: { format: (value: number) => string };
}
const languages = new Map<string, Words>();
export function questionWords(lang = "de"): Words {
  let found = languages.get(lang);
  if (found === undefined) {
    const locale = localeOf(lang);
    found = {
      t: translator(questionMessagesIn(lang), locale),
      numbers: numberFormatter(lang, locale),
    };
    languages.set(lang, found);
  }
  return found;
}

/** How a learner text becomes HTML. */
export type Format = (text: string) => string;

/** A text as words for a name, where the text itself has none (a formula); undefined where it has. */
export type Describe = (text: string) => string | undefined;

function controls(question: Question, { t }: Words, format: Format, describe?: Describe): string {
  const name = questionId(question);
  switch (question.type) {
    case "single-choice":
    case "multiple-choice": {
      const type = question.type === "single-choice" ? "radio" : "checkbox";
      return choiceOrder(question.options.length, question.id)
        .map((index) => {
          const option = question.options[index]!;
          // an option that is only a formula has no text to name its control; the page says in words what it shows
          const spoken = option.alt ?? describe?.(option.text);
          const label = spoken === undefined ? "" : ` aria-label="${escape(spoken)}"`;
          return `<label class="question-option"><input type="${type}" name="${name}" value="${index}"${label}> <span>${format(option.text)}</span></label>`;
        })
        .join("\n");
    }
    case "true-false":
      return [true, false]
        .map(
          (value) =>
            `<label class="question-option"><input type="radio" name="${name}" value="${value}"> <span>${t(value ? "true" : "false")}</span></label>`,
        )
        .join("\n");
    case "number":
      return [
        `<label class="question-number">${t("yourAnswer")}`,
        `<input type="text" inputmode="decimal" autocomplete="off" name="${name}"${question.unit === undefined ? "" : ` aria-describedby="${name}-unit"`}>`,
        question.unit === undefined ? "" : `<span id="${name}-unit">${format(question.unit)}</span>`,
        `</label>`,
      ].join(" ");
    case "ordering": {
      // the entries as a list the learner arranges: a handle to drag, buttons to move; the controls show once the
      // engine makes them live (startQuestion), so that a page without JavaScript reads as a plain list
      const live = (label: string, params: Record<string, string>, className: string, text: string, move = "") =>
        `<button type="button" class="${className}"${move} aria-label="${escape(t(label as keyof QuestionMessages, params))}" hidden>${text}</button>`;
      return [
        `<p class="question-hint">${t("orderHint")} <span class="question-order-how" hidden>${t("orderHow")}</span></p>`,
        `<ol class="question-order">`,
        ...mixed(question.items.length, question.id).map((index) => {
          const item = { item: literalText(question.items[index] ?? "") };
          return [
            `<li data-item="${index}">`,
            live("moveHandle", item, "question-handle", "⠿"),
            `<span class="question-order-text">${format(question.items[index] ?? "")}</span>`,
            live("moveUp", item, "question-move", "▲", ' data-move="-1"'),
            live("moveDown", item, "question-move", "▼", ' data-move="1"'),
            `</li>`,
          ].join("");
        }),
        `</ol>`,
        `<p class="question-order-status question-sr" role="status"></p>`,
      ].join("\n");
    }
    case "matching": {
      const entries = rightEntries(question);
      const rights = mixed(entries.length, question.id)
        // an option shows text alone: the right entries are text, never formulas (literalText)
        .map((index) => `<option value="${index}">${escape(literalText(entries[index] ?? ""))}</option>`)
        .join("");
      return [
        `<p class="question-hint">${t("matchHint")}</p>`,
        `<ul class="question-pairs">`,
        ...question.pairs.map(
          (pair, index) =>
            `<li><label><span>${format(pair.left)}</span> <select name="${name}-${index}" data-left="${index}"><option value="">${t("choose")}</option>${rights}</select></label></li>`,
        ),
        `</ul>`,
      ].join("\n");
    }
    case "categorization":
      // for each item a group of radio buttons, one per category, in the author's order
      return [
        `<p class="question-hint">${t("categorizeHint")} <strong class="question-criterion">${format(question.criterion)}</strong></p>`,
        `<ul class="question-categorize">`,
        ...itemOrder(question).map((index) => {
          const categories = question.categories.map((category, at) => {
            const spoken = describe?.(category);
            const label = spoken === undefined ? "" : ` aria-label="${escape(spoken)}"`;
            return `<label class="question-category"><input type="radio" name="${name}-${index}" value="${at}"${label}> <span>${format(category)}</span></label>`;
          });
          return [
            `<li data-item="${index}">`,
            `<fieldset><legend>${format(question.items[index]?.text ?? "")}</legend>`,
            `<div class="question-categories">${categories.join("")}</div>`,
            `</fieldset></li>`,
          ].join("");
        }),
        `</ul>`,
      ].join("\n");
  }
}

/** The order in which the items of a categorization show, in its controls and its solution. */
export const itemOrder = (question: Categorization): number[] =>
  categoryOrder(
    question.items.map((item) => item.category),
    question.id,
  );

/**
 * How one question renders: in a `div` on its own or an `li` of a list, with or without a button to the next one;
 * in which language (the question already in it, see questionIn); and, for a page that renders the question's text
 * itself (with formulas), its text as HTML.
 */
export interface RenderQuestionOptions {
  /** How a learner text becomes HTML, e.g. with its formulas; escaped as plain text by default. */
  format?: (text: string) => string;
  /** The words a screen reader names the control of an option by, when its text is only a formula. */
  describe?: Describe;
  element?: "div" | "li";
  next?: boolean;
  lang?: string;
  textHtml?: string;
  /** The question's material as HTML, rendered by the page (renderMaterial of the blocks): shown after its text. */
  materialHtml?: string;
  explanationHtml?: string;
}

/** How a solution renders: in which language, and, for a page that renders it itself, the explanation as HTML. */
export interface RenderSolutionOptions {
  format?: (text: string) => string;
  lang?: string;
  explanationHtml?: string;
}

/**
 * One question with its controls, the button to check it, the place of its feedback and, hidden until it is answered,
 * what the learner learns about it (the same as its solution). The engine's startQuestion makes it live; without
 * JavaScript the button stays hidden.
 */
export function renderQuestion(
  question: Question,
  {
    element = "div",
    next = false,
    lang = "de",
    textHtml,
    materialHtml,
    explanationHtml,
    format = escape,
    describe,
  }: RenderQuestionOptions = {},
): string {
  const words = questionWords(lang);
  const { t } = words;
  const id = questionId(question);
  const nextButton = next ? ` <button type="button" class="question-next" hidden>${t("next")}</button>` : "";
  return [
    `<${element} class="question" id="${id}" data-id="${question.id}" data-type="${question.type}">`,
    `<form class="question-form" novalidate>`,
    `<fieldset>`,
    `<legend class="question-text">${textHtml ?? format(question.text)}</legend>`,
    ...(materialHtml === undefined || materialHtml === ""
      ? []
      : [`<div class="question-material">${materialHtml}</div>`]),
    controls(question, words, format, describe),
    `</fieldset>`,
    `<div class="question-feedback-row"><div class="question-feedback" role="status"></div></div>`,
    `<div class="question-reveal" hidden>`,
    renderSolution(question, { lang, format, ...(explanationHtml === undefined ? {} : { explanationHtml }) }),
    `</div>`,
    `<p class="question-actions" hidden><button type="submit" class="question-check">${t("check")}</button>${nextButton}</p>`,
    `</form>`,
    `</${element}>`,
  ].join("\n");
}

/** The right answer as the solution states it, in `lang`: the right options, the number, the order, the pairs. */
export function answerText(question: Question, lang = "de", format: Format = escape): string {
  return rightAnswerText(question, questionWords(lang), format);
}

function rightAnswerText(question: Question, { t, numbers }: Words, format: Format): string {
  switch (question.type) {
    case "single-choice":
    case "multiple-choice":
      return question.options
        .filter((option) => option.correct)
        .map((option) => format(option.text))
        .join("; ");
    case "true-false":
      return t(question.answer ? "statementTrue" : "statementFalse");
    case "number": {
      const unit = question.unit === undefined ? "" : ` ${format(question.unit)}`;
      const tolerance =
        question.tolerance > 0
          ? ` ${t("tolerance", { tolerance: `${numbers.format(question.tolerance)}${unit}` })}`
          : "";
      return `${numbers.format(question.answer)}${unit}${tolerance}`;
    }
    case "ordering":
      return question.items.map((item, index) => `${index + 1}. ${format(item)}`).join(", ");
    case "matching":
      return question.pairs.map((pair) => `${format(pair.left)} – ${escape(literalText(pair.right))}`).join("; ");
    case "categorization":
      return question.items.map((item) => `${format(item.text)} – ${format(item.category)}`).join("; ");
  }
}

/** A link to another site: opened like any link, never loaded before a click, without access to this page. */
export const external = (link: Link) => `<a href="${escape(link.url)}" rel="noopener">${escape(link.title)}</a>`;

/** An "i" in a circle, in the colour of the text around it. */
const INFO_ICON =
  `<svg class="question-more-icon" viewBox="0 0 16 16" width="16" height="16" aria-hidden="true" focusable="false">` +
  `<circle cx="8" cy="8" r="7" fill="none" stroke="currentColor" stroke-width="1.5"/>` +
  `<circle cx="8" cy="4.75" r="1" fill="currentColor"/>` +
  `<path d="M8 7v5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>`;

/**
 * A link for further reading: a small "i" with "Mehr dazu: <title>". In the solution the words show beside the "i";
 * moved beside the feedback (engine.ts) only the "i" shows, the words stay its name and tooltip.
 */
function moreLink(link: Link, more: string): string {
  return `<a class="question-more-link" href="${escape(link.url)}" rel="noopener" title="${escape(link.title)}">${INFO_ICON}<span class="question-more-text">${escape(more)} ${escape(link.title)}</span></a>`;
}

/** Every option with its background, the right ones marked; the engine marks the learner's choice. */
function optionInfo(question: Question, words: Words, format: Format): string {
  const { t } = words;
  if (question.type === "categorization") return categoryInfo(question, words, format);
  if (question.type !== "single-choice" && question.type !== "multiple-choice") {
    return `<p><strong>${t("rightAnswer")}</strong> ${rightAnswerText(question, words, format)}</p>`;
  }
  return [
    `<ul class="question-infos">`,
    // in the order of the controls
    ...choiceOrder(question.options.length, question.id).map((index) => {
      const option = question.options[index]!;
      return [
        `<li class="question-info${option.correct ? " question-info-right" : ""}" data-option="${index}">`,
        `<p class="question-info-head"><strong>${format(option.text)}</strong>${option.correct ? ` <span class="question-badge question-badge-right">${t("rightOption")}</span>` : ""}</p>`,
        option.info === "" ? "" : `<p>${format(option.info)}</p>`,
        option.link === undefined ? "" : `<p>${external(option.link)}</p>`,
        `</li>`,
      ].join("");
    }),
    `</ul>`,
  ].join("\n");
}

/**
 * Every item with its category and why, and each other category that counts with its reason; the engine marks the
 * learner's choice. In the order of the controls.
 */
function categoryInfo(question: Categorization, { t }: Words, format: Format): string {
  return [
    `<p><strong>${t("rightAnswer")}</strong></p>`,
    `<ul class="question-infos question-sorted">`,
    ...itemOrder(question).map((index) => {
      const item = question.items[index]!;
      const lines = [{ category: item.category, reason: item.reason }, ...(item.alsoAccepted ?? [])].map(
        ({ category, reason }, at) =>
          `<p class="question-sorted-into" data-category="${question.categories.indexOf(category)}">${at === 0 ? "" : `${t("alsoRight")} `}<strong>${format(category)}</strong>: ${format(reason)}</p>`,
      );
      return `<li class="question-info question-info-right" data-item="${index}"><p class="question-info-head">${format(item.text)}</p>${lines.join("")}</li>`;
    }),
    `</ul>`,
  ].join("\n");
}

/**
 * What the learner learns about a question, its solution: the right answer (the right options marked), each option's
 * background, the explanation, further reading. A fragment without ids, e.g. for a <details>.
 */
export function renderSolution(
  question: Question,
  { lang = "de", explanationHtml, format = escape }: RenderSolutionOptions = {},
): string {
  const words = questionWords(lang);
  const links = question.links ?? [];
  const more =
    links.length === 0
      ? []
      : [`<p class="question-more">${links.map((link) => moreLink(link, words.t("moreReading"))).join(" ")}</p>`];
  const explanation =
    explanationHtml ??
    (question.explanation === "" ? "" : `<p class="question-explanation">${format(question.explanation)}</p>`);
  return [optionInfo(question, words, format), explanation, ...more].filter((part) => part !== "").join("\n");
}
