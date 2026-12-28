// The content of an explainer, as the YAML files in src/ give it (explainer.v1.schema.json, or in format 2
// explainer.v2.schema.json) and the build reads it
// (load.ts): the app, its chapters in order, their pages in order, the data files, the bundled images and the
// components (src/components/, components.ts) with the blocks that use them.

import type { Question } from "../shared/questions/question.ts";
import type { DataRecord, Generated } from "./generated/types.ts";
import type { Credit, Drawing, MaterialBlock } from "../shared/blocks/block.ts";
import { inLanguage, type Text } from "../shared/languages.ts";
import type { AudioMeta } from "../shared/audio.ts";
import type { LanguageTaskSpec } from "./language.ts";

export type { Credit, Drawing };

export { inLanguage, type Text };

/** An exercise of one of the question types, with the fields of a question; its texts may be maps by language. */
export type QuestionBlock = Question<Text>;
/** A point of a good answer to an open task: about the content, with its source, or about the form. */
export interface OpenTaskPoint {
  text: Text;
  kind?: "content" | "form";
  /** Where its content is: /<chapter>/<page>/#<section>. */
  source?: string;
}

/** An open task: answered in the learner's own words, then compared with the points of a good answer. */
export interface OpenTask {
  type: "open-task";
  id: string;
  task: Text;
  /** Content that helps to solve the task: shown between the task and the answer, as a question's material. */
  material?: readonly MaterialBlock<Text>[];
  /** How the learner may answer; both when not given. */
  answer?: readonly ("text" | "photo")[];
  points: readonly OpenTaskPoint[];
  /** The model answer. */
  solution: Text;
  hint?: Text;
}

/** A language task: the learner writes a word, an expression or sentences in a language, and the page checks it. */
export type LanguageTask = LanguageTaskSpec<Text, MaterialBlock<Text>>;

/**
 * A speaking task: the learner hears a model (an audio file of src/audio/), records themself and compares, and rates the
 * pronunciation. The page checks nothing; the recording never leaves the browser's memory (dec-speaking-task).
 */
export interface SpeakingTask {
  type: "speaking-task";
  id: string;
  /** The language of the models: a language code. */
  language: string;
  task?: Text;
  items: readonly { audio: string; text?: string }[];
  hint?: Text;
}

/** An exercise block: one of the question types, generated, an open task, a language task or a speaking task. */
export type Exercise = QuestionBlock | Generated | OpenTask | LanguageTask | SpeakingTask;

export interface Source {
  title: Text;
  url?: string;
}

export interface App {
  /** The format of the content: 2, or none for format 1. */
  format?: 2;
  /** Format 2: the strand of the learning map the app stays in, <subject>/<strand>, or none; never with subject. */
  strand?: string;
  /** Format 2: the subject of a unit app, which practises competencies of several strands of it; never with strand. */
  subject?: string;
  title: Text;
  intro: Text;
  languages: readonly string[];
  chapters: readonly string[];
  sources?: readonly Source[];
  /** What the app adds for a KI tutor: its own rules (restricted Markdown), after the guide of each tutor page. */
  tutor?: {
    rules?: Text;
  };
  /** Where an exercise with task numbers starts without a number in the address: random (the default) or 1. */
  tasks?: {
    start?: "random" | "first";
  };
  /** The scope for the tutor: what the app is about, and what does not belong to it (scope.ts). */
  scope?: {
    text?: Text;
    out: readonly Text[];
  };
  /** The vetted engines its components use (engines/sql-build.ts, dec-vetted-engine): sql, DuckDB-WASM. */
  engines?: readonly "sql"[];
}

/**
 * A self-assessment (assessment.ts): its pages in order, each with its exercises, each as /<chapter>/<page>/#<exercise>.
 */
export interface SelfAssessment {
  pages: readonly { exercises: readonly string[] }[];
}

export interface Event {
  date: number | string;
  label?: Text;
  title: Text;
  text?: Text;
}

/** A table of forms of a word of a vocabulary block: a conjugation, a declension (vocabulary.ts). */
export interface VocabularyForms {
  caption: Text;
  header?: readonly Text[];
  /** Its rows as written; the first cell heads the row, **…** marks an ending. */
  rows: readonly (readonly string[])[];
}

/** A word of a vocabulary block, in the target and the source language, shown as written (vocabulary.ts). */
export interface VocabularyEntry {
  target: string;
  source: string;
  gender?: "m" | "f" | "n";
  forms?: readonly string[];
  example?: { target: string; source: string };
  note?: Text;
  falseFriend?: Text;
  inflection?: readonly VocabularyForms[];
}

/** An option of a self-test block: the text, whether it is the right one, and why (selftest.ts). */
export interface SelfTestOption {
  text: Text;
  correct: boolean;
  info: Text;
}

export type Block =
  | MaterialBlock<Text>
  | { type: "timeline"; events?: readonly Event[]; data?: string }
  | { type: "definition"; term: Text; explanation: Text }
  /** A YouTube video behind two clicks (video.ts): its id, and its title and channel as YouTube names them. */
  | { type: "video"; youtube: string; title: string; channel: string }
  /** Words to learn as a vocabulary book shows them (vocabulary.ts). */
  | {
      type: "vocabulary";
      caption: Text;
      languages: { source: string; target: string };
      entries: readonly VocabularyEntry[];
    }
  /** A short question with options and immediate feedback, for a recap page; no exercise (selftest.ts). */
  | {
      type: "self-test";
      question: Text;
      options: readonly SelfTestOption[];
      right?: Text;
      wrong?: Text;
      /** Set when the block stands for a vue-component Kurztest: its texts are written under props. */
      viaComponent?: true;
    }
  | { type: "example" | "note"; title: Text; blocks: readonly Block[] }
  | { type: "section"; id: string; title: Text; blocks: readonly Block[] }
  | {
      type: "vue-component";
      /** Its anchor; an exercise component without one has its name in kebab case (assign-labels). */
      id?: string;
      component: string;
      props?: Readonly<Record<string, unknown>>;
      /** Required for a component that is no exercise; an exercise component's no-JS text is generated from describe. */
      nojs?: Text;
      examples?: ComponentExamples;
    }
  | Exercise;

export type BlockOf<T extends Block["type"]> = Extract<Block, { type: T }>;

export interface Page {
  id: string;
  chapter: string;
  /** The source file, from the app's root: src/<chapter>/<page>.yaml. */
  file: string;
  title: Text;
  description?: Text;
  /** Format 2: the ids of the competencies of the learning map that the page practises. */
  competencies?: readonly string[];
  /**
   * Format 2: prerequisites of the page's competencies that it comes before on purpose; the app practises them on
   * another page, so the catalog does not check their order.
   */
  ahead?: readonly string[];
  /**
   * Format 2: makes the page a recap page, which repeats these competencies (ones the app does not practise),
   * <subject>/<competency>, instead of practising competencies of its own: at most two exercises, a link to each competency on the
   * learning map, left out of the self-assessment. The page names one (recap: <subject>/<competency>) or several
   * (recap: [<subject>/<competency>, …]); here always a list (recaps).
   */
  recap?: readonly string[];
  /**
   * Format 2, on a recap page: the title of a competency of `recap` as the page's readers know it, by its id (a plain
   * text or a map by language). The notice at the top of the page names the competency by it; without one it names the
   * id, as before.
   */
  recapTitles?: Readonly<Record<string, Text>>;
  /** What the page teaches, for the tutor's scope (scope.ts). */
  scope?: Text;
  blocks: readonly Block[];
}

export interface Chapter {
  id: string;
  title: Text;
  summary?: Text;
  pages: readonly Page[];
  /** A self-assessment over the exercises of this chapter (assessment.ts). */
  selfAssessment?: SelfAssessment;
  /** What the chapter is about, for the tutor's scope. */
  scope?: Text;
}

export type { DataRecord };

/** An audio file of src/audio/: where it is, and what it says about itself (shared/audio.ts). */
export interface AudioFile {
  file: string;
  meta: AudioMeta;
}

export type { ModelFile } from "./model/files.ts";
import type { ModelFile } from "./model/files.ts";

export interface Site {
  app: App;
  chapters: readonly Chapter[];
  /** The records of each data file src/data/<name>.yaml, by name. */
  data: Readonly<Record<string, readonly DataRecord[]>>;
  /** The bundled images that blocks use, by their path from src/ (images/<name>), with the file's absolute path. */
  images: ReadonlyMap<string, string>;
  /** The 3D models of src/models/, by their path from src/ (models/<name>.glb), with their credits. */
  models?: ReadonlyMap<string, ModelFile>;
  /** The audio files of src/audio/, by their path from src/ (audio/<name>.mp3). */
  audio: ReadonlyMap<string, AudioFile>;
  /** Each vue-component block, with its component and where it is. */
  components: readonly ComponentUse[];
  /** The app's name for what it keeps on the device (its package.json name; @lernapps/tooling/storage). */
  storage?: string;
  /** The app's repository on GitHub, `owner/repo`, when the build found it (repository.ts): the feedback mode's issue. */
  repository?: string;
  /** The commit the build is of, 7 digits, when the build found it: named, unseen, in the feedback mode's export. */
  revision?: string;
}

// What the build reads of a component (components.ts). Declared here, not there: the client module reaches this file,
// and components.ts is build code that needs Node.

/** A prop type that a block's props can give. */
export type PropType =
  | { kind: "string" | "number" | "boolean" | "unknown" }
  | { kind: "literal"; values: readonly (string | number | boolean)[] }
  | { kind: "array"; of: PropType }
  | { kind: "object"; fields: Readonly<Record<string, Field>> }
  | { kind: "union"; of: readonly PropType[] };

export interface Field {
  type: PropType;
  optional: boolean;
  /**
   * Its doc comment says @verbatim: its strings are no learner texts but the same in every language (ids, codes, the
   * states of an automaton), checked as names are.
   */
  verbatim?: boolean;
  /**
   * Its doc comment says @code <language> (html, css, …): its strings are source code, the same in every language,
   * that the component shows as text; the build checks only their length, not for HTML or Markdown.
   */
  code?: string;
  /** The declaration as written, e.g. "parts: string[]". */
  source: string;
}

export interface ComponentInfo {
  name: string;
  /** src/components/<Name>.vue */
  file: string;
  /** The .vue file's absolute path. */
  path: string;
  /** The props a block gives: every declared prop but seed, checked and lang, which the explainer gives. */
  props: Readonly<Record<string, Field>>;
  /** Whether it emits answer: an exercise, which gets the seed of its task number as the prop seed. */
  exercise: boolean;
  /** Whether it declares the prop checked, which the explainer sets once it checked the answer the component has. */
  checked: boolean;
  /** Whether it keeps its nojs text, folded as a text description, once it runs, rather than replacing it. */
  caption: boolean;
  /** Whether it declares the prop lang, which the explainer sets to the page's language. */
  lang?: boolean;
  /** The vetted engine its code uses (dec-vetted-engine). */
  engine?: "sql";
  /** The building block of this runtime its code uses (dec-spreadsheet), for its end-to-end tests. */
  block?: "spreadsheet" | "annotated-text";
  /** The absolute path of its logic module <Name>.ts, for an exercise. */
  logic?: string;
}

/** An example of an exercise component: the answer its check takes, for the task of `seed`, or of every seed. */
export interface ComponentExample {
  answer: unknown;
  seed?: number;
}

/** The examples of an exercise component's block: test cases for the build, never shown to learners. */
export interface ComponentExamples {
  accepted?: readonly ComponentExample[];
  rejected?: readonly ComponentExample[];
}

/**
 * The prefix of the ids (useId) of a component's island: each island is a Vue app of its own, so that two on one page
 * would otherwise both get v-0; the build renders it with the same prefix as the islands hydrate it (data-island).
 */
export function islandPrefix(site: Pick<Site, "components">, use: ComponentUse): string {
  return `${use.id ?? `${use.component.name.toLowerCase()}-${site.components.indexOf(use) + 1}`}-`;
}

/** A vue-component block of a page, with the component it uses. */
export interface ComponentUse {
  block: BlockOf<"vue-component">;
  component: ComponentInfo;
  /** Its anchor on the page, for an exercise component or a block with an id: the block's id or the default. */
  id?: string;
  /** Where the block is, as a problem line starts: src/<chapter>/<page>.yaml:<line>: blocks[0].blocks[3] */
  place: string;
  /** The fields of its data files (`<file>.<field>`) that its prop types do not declare, so the build cut them. */
  dropped?: string[];
  /** Where each of its examples is, as a problem line starts, by kind. */
  examples: { accepted: string[]; rejected: string[] };
}

/** The events of a timeline: its own, or the records of its data file. */
export function timelineEvents(site: Site, block: BlockOf<"timeline">): readonly Event[] {
  if (block.events !== undefined) return block.events;
  return (site.data[block.data ?? ""] ?? []) as unknown as readonly Event[];
}

/**
 * What an exercise component says about itself (the export about of its logic module), for a tutor: what the learner
 * does, the answer's format, what counts as right, and the typical mistakes. Each a text, a map by language when the
 * app has more than one.
 */
export interface ComponentAbout {
  task: Text;
  answer: Text;
  correct: Text;
  mistakes: readonly Text[];
}

/** A task of an exercise component, as its describe(task, props, lang) states it: restricted Markdown each. */
export interface DescribedTask {
  /** Its task number, from 1. */
  number: number;
  seed: number;
  task: string;
  solution: string;
}

/**
 * An exercise component as a tutor reads it, in one language, from the exports template, params, mistakes and show
 * of its logic: the task once with a placeholder for each input, and each task number's inputs and outputs, as a
 * generated exercise has them (its typical mistakes are those of about).
 */
export interface ComponentExercise {
  /** The task as a learner reads it, with {name} for each input, on one line: template(props, lang). */
  template: string;
  /** The names of the inputs in order, the columns before the solution: the keys of params(task, props, lang). */
  inputs: readonly string[];
  /** Each task number's task, from 1: the values of its inputs, its solution and what each typical mistake gives ("" for none), as text. */
  tasks: readonly { inputs: readonly string[]; solution: string; mistakes: readonly string[] }[];
}

/** What the build learnt from an exercise component's logic for one block: its about, and its tasks by language. */
export interface ComponentDescription {
  about: ComponentAbout;
  /** The seed of each task number, from 1: the seeds of its distinct tasks (distinctSeeds of tasks.ts). */
  seeds: readonly number[];
  /** The task of each number, in each language. */
  tasks: Readonly<Record<string, readonly DescribedTask[]>>;
  /** The exercise in each language, when its logic declares its inputs and outputs; else none. */
  exercise?: Readonly<Record<string, ComponentExercise>>;
  /** What "Prüfen" says before the component emits an answer, in each language, when its logic gives it; else none. */
  unanswered?: Readonly<Record<string, string>>;
}

/** Every block of `blocks`, depth first, with the blocks inside sections and boxes. */
export function* allBlocks(blocks: readonly Block[]): Generator<Block> {
  for (const block of blocks) {
    yield block;
    if (block.type === "section" || block.type === "example" || block.type === "note") yield* allBlocks(block.blocks);
  }
}

/** The competencies a recap page repeats, as a list: `recap` as written in the page, one or several (format 2). */
export function recaps(recap: string | readonly string[] | undefined): readonly string[] | undefined {
  if (recap === undefined) return undefined;
  return typeof recap === "string" ? [recap] : recap;
}

/** The page of a competency on the learning map of lernapps.net, from <subject>/<competency> (a recap page's recap). */
export function mapUrl(recap: string): string {
  const [subject = "", competency = ""] = recap.split("/");
  return `https://lernapps.net/apps/map/${subject}/c/${competency}/`;
}

/** Whether a block is an exercise. */
export const isExercise = (block: Block): block is Exercise =>
  block.type === "generated" ||
  block.type === "open-task" ||
  block.type === "language-task" ||
  block.type === "speaking-task" ||
  ["single-choice", "multiple-choice", "true-false", "number", "ordering", "matching", "categorization"].includes(
    block.type,
  );

/** The anchor of a term in the glossary: the German term in lower case, umlauts spelled out, hyphens for the rest. */
export function termId(term: Text): string {
  return inLanguage(term, "de")
    .toLowerCase()
    .replace(/ä/g, "ae")
    .replace(/ö/g, "oe")
    .replace(/ü/g, "ue")
    .replace(/ß/g, "ss")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

/** What the logic of each exercise component's block describes (plugin.ts): its about, and its tasks by language. */
export type Descriptions = ReadonlyMap<Block, ComponentDescription>;
