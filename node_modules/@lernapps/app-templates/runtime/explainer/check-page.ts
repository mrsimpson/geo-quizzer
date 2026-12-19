// The checks of one page of an explainer's content at build time (or in the browser), what the schema cannot say: its
// events, its images, its blocks with their texts, formulas, links and depth, its exercises (a question of the question
// types, a generated exercise with its expression and its property test, a vue-component block with its component), and
// that its exercises have their anchors once.
import { questionTexts } from "../shared/questions/question.ts";
import { questionDetails } from "../shared/questions/validate.ts";
import { checkMaterial, type AppChecks, type MaterialBlock } from "../shared/blocks/index.ts";
import { propsProblems, resolveText, textFileNames, textPaths, withData, withTexts } from "./components/props.ts";
import type { TextFile } from "./text-file.ts";
import type { readComponents } from "./components/read.ts";
import {
  inLanguage,
  termId,
  type Block,
  type BlockOf,
  type ComponentUse,
  type DataRecord,
  type Event,
  type Text,
  type AudioFile,
  type ModelFile,
} from "./content.ts";
import { ExpressionError, parse, variables } from "./expression.ts";
import { languageTaskProblems, normalize, SyntaxProblem, wholeVariants, type LanguageItem } from "./language.ts";
import { AUDIO_LANGUAGES } from "../shared/audio.ts";
import { ChemError, dataOf, templatesOf } from "./exercises.ts";
import { exampleProblems, soundness } from "./generated/soundness.ts";
import { templateProblems, unusedVariables } from "./generated/texts.ts";
import { type Generated, type Templates } from "./generated/types.ts";
import { validators } from "./schema.ts";
import { RESERVED_PARAMS } from "./tasks.ts";
import {
  get,
  isObject,
  lineOf,
  pathText,
  schemaProblems,
  type Path,
  type Problems,
  type Texts,
  type YamlFile,
} from "../shared/content-core.ts";
import { textLanguages } from "../shared/languages.ts";
import { formulaProblems } from "../shared/text/markdown.ts";

/** A date of an event as a number to sort by: year, month, day. */
function dateOrder(date: number | string): number {
  if (typeof date === "number") return date * 10_000;
  const match = /^(-?\d{1,4})(?:-(\d{2}))?(?:-(\d{2}))?$/.exec(date);
  if (match === null) return 0;
  const year = Number(match[1]);
  return year * 10_000 + Number(match[2] ?? 0) * 100 + Number(match[3] ?? 0);
}

export interface PageCheck {
  yaml: YamlFile;
  texts: Texts;
  problems: Problems;
  /** Returns the stored file path/key for an image relative to src/ (e.g. "images/a.svg"), or undefined if missing. */
  resolveImage: (image: string) => string | undefined;
  dataFiles: ReadonlyMap<string, YamlFile>;
  /** The text files of src/texts/ (dec-annotated-text-file), and those a component names so far. */
  textFiles: ReadonlyMap<string, TextFile>;
  textsUsed: Set<string>;
  terms: Map<string, string>;
  images: Map<string, string>;
  /** The 3D models of src/models/, those of them with problems of their own, and those a figure names so far. */
  models: ReadonlyMap<string, ModelFile>;
  brokenModels: ReadonlySet<string>;
  modelsUsed: Set<string>;
  /** The audio files of src/audio/, by their path from src/ (audio/<name>.mp3). */
  audio: ReadonlyMap<string, AudioFile>;
  /** The anchors of the page's sections: warum, regel/merkhilfe. */
  anchors: Set<string>;
  /** The ids of the page's exercises, which are anchors too, with where each is. */
  exercises: Map<string, Path>;
  /** How many seeds the property test of a generated exercise draws. */
  seeds: number;
  /** The components of src/components/, when it exists. */
  components: ReturnType<typeof readComponents> | undefined;
  /** The vue-component blocks so far. */
  uses: ComponentUse[];
  /** The data files that a timeline, a generated exercise or a component prop names so far, over all pages. */
  dataUsed: Set<string>;
}

/** The names of the data files that `value` gives as { data: <name> }, at any depth. */
function dataNames(value: unknown): string[] {
  if (Array.isArray(value)) return value.flatMap(dataNames);
  if (!isObject(value)) return [];
  const keys = Object.keys(value);
  if (keys.length === 1 && keys[0] === "data" && typeof value["data"] === "string") return [value["data"]];
  return Object.values(value).flatMap(dataNames);
}

function checkEvents(check: PageCheck, yaml: YamlFile, path: Path, events: readonly Event[]): void {
  events.forEach((event, index) => {
    const at = [...path, index];
    check.texts.check(yaml, [...at, "label"], "plain");
    check.texts.check(yaml, [...at, "title"], "plain");
    check.texts.check(yaml, [...at, "text"], "markdown");
    const before = events[index - 1];
    if (before !== undefined && dateOrder(event.date) < dateOrder(before.date)) {
      check.problems.at(
        yaml,
        at,
        `${event.date} comes before ${before.date}, the event above it; list the events from the earliest`,
      );
    }
  });
}

/** What the checks of blocks that show content need from the app: its images, and where a link to a page goes. */
function appChecks(check: PageCheck, at: Path): AppChecks {
  const { yaml, texts } = check;
  return {
    imageExists: (image) => {
      const file = check.resolveImage(image);
      if (file === undefined) return false;
      check.images.set(image, file);
      return true;
    },
    modelNodes: (model) => {
      if (check.brokenModels.has(model)) return null;
      const found = check.models.get(model);
      if (found !== undefined) check.modelsUsed.add(model);
      return found?.nodes;
    },
    onLink: (link) =>
      texts.links.push({ yaml, path: [...at, ...link.path], lang: link.lang, offset: 0, href: link.href }),
  };
}

/** A block that shows content, checked with the checks the quiz's questions share. */
function checkMaterialBlock(check: PageCheck, block: MaterialBlock<Text>, at: Path): void {
  const { yaml, problems, texts } = check;
  // the block is the one of the list [block]: its path starts with 0, which `at` already names
  const app = appChecks(check, at);
  const found = checkMaterial([block], {
    languages: texts.languages,
    ...app,
    onLink: (link) => app.onLink?.({ ...link, path: link.path.slice(1) }),
  });
  for (const problem of found) {
    problems.at(yaml, [...at, ...problem.path.slice(1)], problem.message, problem.lang, problem.line);
  }
}

export function checkBlocks(check: PageCheck, blocks: readonly Block[], path: Path, depth: number, box?: string): void {
  const ids = new Set<string>();
  blocks.forEach((block, index) => {
    const at = [...path, index];
    const { yaml, texts, problems } = check;
    switch (block.type) {
      case "section": {
        if (box !== undefined) {
          problems.at(yaml, at, `a section inside ${box === "example" ? "an" : "a"} ${box}; a box holds no sections`);
          break;
        }
        if (depth >= 2) {
          problems.at(
            yaml,
            at,
            "a section inside a subsection; sections go two levels deep at most, so split the page",
          );
          break;
        }
        if (ids.has(block.id)) {
          problems.at(yaml, [...at, "id"], `${block.id} is used twice at this level; give each section its own id`);
        }
        ids.add(block.id);
        const anchor = [...(depth === 1 ? [String(get(yaml.value, [...path.slice(0, -1), "id"]))] : []), block.id];
        check.anchors.add(anchor.join("/"));
        texts.check(yaml, [...at, "title"], "plain");
        checkBlocks(check, block.blocks, [...at, "blocks"], depth + 1);
        break;
      }
      case "example":
      case "note":
        if (box !== undefined) {
          problems.at(
            yaml,
            at,
            `${block.type === "example" ? "an" : "a"} ${block.type} inside a ${box}; a box holds no boxes`,
          );
          break;
        }
        texts.check(yaml, [...at, "title"], "plain");
        checkBlocks(check, block.blocks, [...at, "blocks"], depth, block.type);
        break;
      case "text":
      case "formula":
      case "figure":
      case "labelled-figure":
      case "table":
      case "quote":
      case "code":
        checkMaterialBlock(check, block, at);
        break;
      case "timeline": {
        if (block.data !== undefined) check.dataUsed.add(block.data);
        if ((block.events === undefined) === (block.data === undefined)) {
          problems.at(
            yaml,
            at,
            block.events === undefined
              ? "events or data is missing; a timeline lists its events, or names a data file"
              : "events and data: a timeline lists its events or names a data file, not both",
          );
          break;
        }
        if (block.events !== undefined) {
          checkEvents(check, yaml, [...at, "events"], block.events);
          break;
        }
        const data = check.dataFiles.get(block.data ?? "");
        if (data === undefined) {
          problems.at(yaml, [...at, "data"], `src/data/${block.data ?? ""}.yaml does not exist`);
          break;
        }
        const records = Array.isArray(data.value) ? (data.value as unknown[]) : [];
        const valid = records.every((record, index) => {
          if (validators.event(record)) return true;
          schemaProblems(
            { ...data, value: data.value },
            (validators.event.errors ?? []).map((error) => ({
              ...error,
              instancePath: `/${index}${error.instancePath}`,
            })),
            problems,
          );
          return false;
        });
        if (valid) checkEvents(check, data, [], records as Event[]);
        break;
      }
      case "definition": {
        texts.check(yaml, [...at, "term"], "plain");
        texts.check(yaml, [...at, "explanation"], "markdown");
        const id = termId(block.term);
        const other = check.terms.get(id);
        if (other !== undefined) {
          problems.at(
            yaml,
            [...at, "term"],
            `${inLanguage(block.term, "de")} is defined twice (also in ${other}); define each term once`,
          );
        } else check.terms.set(id, yaml.file);
        break;
      }
      case "generated":
        checkExerciseId(check, block.id, at);
        checkGenerated(check, block, at);
        break;
      case "open-task":
        checkExerciseId(check, block.id, at);
        texts.check(yaml, [...at, "task"], "markdown");
        block.material?.forEach((material, index) => checkMaterialBlock(check, material, [...at, "material", index]));
        texts.check(yaml, [...at, "solution"], "markdown");
        if (block.hint !== undefined) texts.check(yaml, [...at, "hint"], "markdown");
        block.points.forEach((point, index) => {
          texts.check(yaml, [...at, "points", index, "text"], "plain");
          // a point's source is a link to a section of the app: checked as every link is (load.ts)
          if (point.source !== undefined)
            texts.links.push({
              yaml,
              path: [...at, "points", index, "source"],
              lang: texts.languages[0] ?? "de",
              offset: 0,
              href: point.source,
            });
        });
        break;
      case "language-task":
        checkExerciseId(check, block.id, at);
        checkLanguageTask(check, block, at);
        break;
      case "speaking-task":
        checkExerciseId(check, block.id, at);
        checkSpeakingTask(check, block, at);
        break;
      case "vue-component":
        checkComponent(check, block, at);
        break;
      case "video":
        // the schema checks its id, title and channel; they are YouTube's, in the video's own language
        break;
      case "vocabulary":
        checkVocabulary(check, block, at);
        break;
      case "self-test":
        checkSelfTest(check, block, at);
        break;
      default:
        checkExerciseId(check, block.id, at);
        for (const problem of questionDetails(block, texts.languages, undefined, appChecks(check, at))) {
          // a path that ends in the language names it already, as in a block's texts
          const path = [
            ...at,
            ...problem.path,
            ...(problem.lang === undefined || problem.path.at(-1) === problem.lang ? [] : [problem.lang]),
          ];
          problems.at(yaml, path, problem.message, problem.lang, problem.line);
        }
        // the texts of a question are plain text with formulas: $…$ must be a formula the build can render
        for (const { path, text } of questionTexts(block)) {
          for (const { lang, text: source, keyed } of textLanguages(text, texts.languages).texts) {
            for (const message of formulaProblems(source)) {
              problems.at(yaml, [...at, ...path, ...(keyed ? [lang] : [])], message, keyed ? lang : undefined);
            }
          }
        }
    }
  });
}

/**
 * A vocabulary block: its texts, and the tables of forms of its entries: every row as long as the others and as the
 * header, so that each form stands in its column. The words themselves are strings in their own language.
 */
function checkVocabulary(check: PageCheck, block: BlockOf<"vocabulary">, at: Path): void {
  const { yaml, texts, problems } = check;
  texts.check(yaml, [...at, "caption"], "plain");
  block.entries.forEach((entry, index) => {
    const here = [...at, "entries", index];
    if (entry.note !== undefined) texts.check(yaml, [...here, "note"], "markdown");
    if (entry.falseFriend !== undefined) texts.check(yaml, [...here, "falseFriend"], "markdown");
    entry.inflection?.forEach((forms, place) => {
      const table = [...here, "inflection", place];
      texts.check(yaml, [...table, "caption"], "plain");
      forms.header?.forEach((_cell, column) => texts.check(yaml, [...table, "header", column], "plain"));
      const width = forms.header?.length ?? forms.rows[0]?.length ?? 0;
      forms.rows.forEach((row, line) => {
        if (row.length !== width)
          problems.at(
            yaml,
            [...table, "rows", line],
            `this row has ${row.length} cells, the ${forms.header === undefined ? "first row" : "header"} ${width}; give every row as many cells`,
          );
      });
    });
  });
}

/**
 * A self-test block: its texts, and exactly one right option (a test with none or two right options is a content
 * mistake). A block that stands for a Kurztest component has its texts under props, where it was written.
 */
function checkSelfTest(check: PageCheck, block: BlockOf<"self-test">, at: Path): void {
  const { yaml, texts, problems } = check;
  const here: Path = block.viaComponent === true ? [...at, "props"] : at;
  texts.check(yaml, [...here, "question"], "markdown");
  if (block.right !== undefined) texts.check(yaml, [...here, "right"], "markdown");
  if (block.wrong !== undefined) texts.check(yaml, [...here, "wrong"], "markdown");
  block.options.forEach((_option, index) => {
    texts.check(yaml, [...here, "options", index, "text"], "markdown");
    texts.check(yaml, [...here, "options", index, "info"], "markdown");
  });
  const right = block.options.filter((option) => option.correct).length;
  if (right !== 1)
    problems.at(
      yaml,
      [...here, "options"],
      `${right === 0 ? "no option is" : `${right} options are`} correct: true; a self-test has exactly one right option, each with its reason in info`,
    );
}

/** A language task: its texts, its material, and what language.ts finds in its answers, prompts and examples. */
function checkLanguageTask(check: PageCheck, block: BlockOf<"language-task">, at: Path): void {
  const { yaml, texts, problems } = check;
  for (const field of ["task", "hint", "explanation"] as const)
    if (block[field] !== undefined) texts.check(yaml, [...at, field], "markdown");
  if (block.table?.caption !== undefined) texts.check(yaml, [...at, "table", "caption"], "plain");
  block.items?.forEach((item, index) =>
    item.mistakes?.forEach((_mistake, place) =>
      texts.check(yaml, [...at, "items", index, "mistakes", place, "message"], "plain"),
    ),
  );
  block.material?.forEach((material, index) => checkMaterialBlock(check, material, [...at, "material", index]));
  for (const problem of languageTaskProblems(block)) problems.at(yaml, [...at, ...problem.path], problem.message);
  block.items?.forEach((item, index) => {
    checkAudioItem(check, block, item, [...at, "items", index, "audio"]);
  });
}

/**
 * An audio file a task names: it is in src/audio/ and spoken in the language of the task. Returns the file, or nothing
 * when a problem has been reported.
 */
function checkAudioFile(check: PageCheck, name: string, language: string, at: Path): AudioFile | undefined {
  const { yaml, problems } = check;
  const file = check.audio.get(`audio/${name}`);
  if (file === undefined) {
    problems.at(
      yaml,
      at,
      `audio/${name} is missing: put the file into src/audio/; the audio skill (lernapps-audio) makes it with the marking the build requires`,
    );
    return undefined;
  }
  const expected = AUDIO_LANGUAGES[language];
  if (expected !== undefined && file.meta.language !== expected) {
    problems.at(
      yaml,
      at,
      `audio/${name} is spoken in ${file.meta.language} (TLAN), but the task's language ${language} is ${expected}; use a file in ${expected}`,
    );
  }
  return file;
}

/** An item that starts from an audio file: the file is there, in the task's target language, and says a right answer. */
function checkAudioItem(check: PageCheck, block: BlockOf<"language-task">, item: LanguageItem<Text>, at: Path): void {
  if (item.audio === undefined) return;
  const file = checkAudioFile(check, item.audio, block.languages.target, at);
  // what the learner hears is a right answer, or the dictation cannot be solved; in a translation the target is optional
  const answer = item.target;
  if (file === undefined || answer === undefined) return;
  try {
    const right = [...wholeVariants(answer), ...(item.accepted ?? [])].map(normalize);
    if (!right.includes(normalize(file.meta.text))) {
      check.problems.at(
        check.yaml,
        at,
        `the text of audio/${item.audio} is "${file.meta.text}", which is no version of this item's target: the learner hears it, so write the target as this text or add it as a variant (a|b), or make the file again with the text of the target`,
      );
    }
  } catch (error) {
    if (!(error instanceof SyntaxProblem)) throw error;
  }
}

/** A speaking task: its texts, and for each item the audio file, in the language of the task, and the text it reads. */
function checkSpeakingTask(check: PageCheck, block: BlockOf<"speaking-task">, at: Path): void {
  const { yaml, texts } = check;
  for (const field of ["task", "hint"] as const)
    if (block[field] !== undefined) texts.check(yaml, [...at, field], "markdown");
  block.items.forEach((item, index) => {
    const file = checkAudioFile(check, item.audio, block.language, [...at, "items", index, "audio"]);
    if (file !== undefined && item.text !== undefined && normalize(item.text) !== normalize(file.meta.text)) {
      check.problems.at(
        yaml,
        [...at, "items", index, "text"],
        `the text is "${item.text}", but audio/${item.audio} says "${file.meta.text}": the learner reads the text aloud and compares with the model, so both must be the same; change the text, or make the file again`,
      );
    }
  });
}

/** A vue-component block: its component exists and passes its checks, its props match, its texts are complete. */
function checkComponent(check: PageCheck, block: BlockOf<"vue-component">, at: Path): void {
  const { yaml, texts, problems } = check;
  // a text of a text file (src/texts/) in place of nojs or of a text prop: { file: <name> }, resolved from here on
  for (const name of [...textFileNames(block.props), ...textFileNames(block.nojs)]) check.textsUsed.add(name);
  if (block.nojs !== undefined) {
    const found: { path: readonly (string | number)[]; message: string }[] = [];
    block.nojs = resolveText(block.nojs, check.textFiles, texts.languages, "markdown", [], found) as typeof block.nojs;
    for (const problem of found) problems.at(yaml, [...at, "nojs", ...problem.path], problem.message);
  }
  texts.check(yaml, [...at, "nojs"], "markdown");
  for (const name of dataNames(block.props)) check.dataUsed.add(name);
  const component = check.components?.components.get(block.component);
  if (component === undefined) {
    // a component with problems of its own has them reported already
    if (check.components?.names.has(block.component) === true) return;
    const others = [...(check.components?.names ?? [])];
    problems.at(
      yaml,
      [...at, "component"],
      `src/components/${block.component}.vue does not exist; ${others.length === 0 ? "put the component there" : `the components are ${others.join(", ")}`}`,
    );
    return;
  }
  if (block.nojs === undefined && !component.exercise) {
    problems.at(
      yaml,
      at,
      "nojs is missing; a vue-component that is no exercise says in nojs, for readers without JavaScript, what it shows, and gives its content (vue-component-nojs)",
    );
  }
  // the anchor of an exercise component, which its task's address names (?<id>=<n>): its id, or its name
  let id = block.id;
  if (id === undefined && component.exercise) {
    const base = kebab(component.name);
    id = base;
    for (let n = 2; check.exercises.has(id); n++) id = `${base}-${n}`;
  }
  if (id !== undefined) checkExerciseId(check, id, at);
  // a list prop given as { data: <name> } is the records of that data file from here on
  const files = Object.fromEntries([...check.dataFiles].map(([name, file]) => [name, file.value as object[]]));
  const resolved = withData(block.props, component, files);
  if (resolved.props !== undefined) block.props = resolved.props as NonNullable<typeof block.props>;
  // a text prop given as { file: <name> } is the text of that file of src/texts/ from here on
  const fromFiles = withTexts(block.props, component, check.textFiles, texts.languages);
  if (fromFiles.props !== undefined) block.props = fromFiles.props as NonNullable<typeof block.props>;
  // one line for a problem all records of a data file share
  const found =
    resolved.problems.length > 0 || fromFiles.problems.length > 0
      ? [...resolved.problems, ...fromFiles.problems]
      : propsProblems(block.props, component).filter(
          (problem, index, all) => all.findIndex(({ message }) => message === problem.message) === index,
        );
  for (const problem of found) problems.at(yaml, [...at, "props", ...problem.path], problem.message);
  if (found.length > 0) return;
  for (const [name, field] of Object.entries(component.props)) {
    const value = block.props?.[name];
    // a prop whose doc comment says @verbatim holds no learner text: the same in every language, as a name
    // and one whose doc comment says @code <language> holds source code, which may hold HTML: only its length counts
    for (const text of textPaths(value, field.type, [], field.verbatim === true, field.code !== undefined)) {
      texts.check(yaml, [...at, "props", name, ...text.path], text.code ? "code" : text.verbatim ? "name" : "plain");
    }
  }
  // an exercise's check is the component's own code: its examples, at least one answer of each kind, test it
  const examples = block.examples;
  if (!component.exercise) {
    if (examples !== undefined) {
      problems.at(
        yaml,
        [...at, "examples"],
        `${component.name} is no exercise (it emits no answer), so it has no check for examples; remove them`,
      );
    }
  } else {
    const kinds = (["accepted", "rejected"] as const).filter((kind) => (examples?.[kind] ?? []).length === 0);
    if (kinds.length > 0) {
      problems.at(
        yaml,
        examples === undefined ? at : [...at, "examples"],
        `${examples === undefined ? "examples" : kinds.map((kind) => `examples.${kind}`).join(" and ")} ${kinds.length > 1 && examples !== undefined ? "are" : "is"} missing; an exercise component's block lists answers its check must accept (the other correct answers the text allows) and must reject (typical wrong ones), e.g. examples: { accepted: [{ answer: … }], rejected: [{ answer: … }] } (vue-component-exercise-contract)`,
      );
    }
  }
  const place = (path: Path) => `${yaml.file}:${lineOf(yaml, path, 0) ?? 1}: ${pathText(path)}`;
  check.uses.push({
    block,
    component,
    ...(id === undefined ? {} : { id }),
    place: place(at),
    ...(resolved.dropped.length === 0 ? {} : { dropped: resolved.dropped }),
    examples: {
      accepted: (examples?.accepted ?? []).map((_example, index) => place([...at, "examples", "accepted", index])),
      rejected: (examples?.rejected ?? []).map((_example, index) => place([...at, "examples", "rejected", index])),
    },
  });
}

/** A component's name in kebab case, its default anchor: AssignLabels as assign-labels. */
const kebab = (name: string): string => name.replace(/(?<=[a-z0-9])(?=[A-Z])/g, "-").toLowerCase();

/** An exercise's id is an anchor of its page: once on the page. */
function checkExerciseId(check: PageCheck, id: string, at: Path): void {
  if (RESERVED_PARAMS.includes(id)) {
    check.problems.at(
      check.yaml,
      [...at, "id"],
      `${id} is a parameter of the page's address (${RESERVED_PARAMS.join(", ")}), and the address holds the task number of each exercise under its id; give the exercise another id`,
    );
  } else if (check.exercises.has(id)) {
    check.problems.at(check.yaml, [...at, "id"], `${id} is the id of another exercise on this page; give each its own`);
  } else check.exercises.set(id, at);
}

const ARBITRARIES = ["int", "decimal", "oneOf", "pick"] as const;

/** The parsed expression at `path`, or a problem; the variables it uses must be declared. */
function checkExpression(check: PageCheck, path: Path, source: string, declared: ReadonlySet<string>): boolean {
  try {
    const used = variables(parse(source));
    const undeclared = [...used].filter((name) => !declared.has(name));
    for (const name of undeclared) {
      check.problems.at(
        check.yaml,
        path,
        `${name} is not declared; declare it in given, or use one of ${[...declared].join(", ")}`,
      );
    }
    return undeclared.length === 0;
  } catch (error) {
    check.problems.at(
      check.yaml,
      path,
      `the expression "${source}" does not parse: ${error instanceof ExpressionError ? error.message : String(error)}`,
    );
    return false;
  }
}

/** A generated exercise: its arbitraries, expressions and texts, then the property test over fixed seeds. */
function checkGenerated(check: PageCheck, block: Generated, at: Path): void {
  const { yaml, texts, problems } = check;
  const before = problems.lines.length;
  const declared = new Set(Object.keys(block.given));
  const data = (name: string, path: Path) => {
    const file = check.dataFiles.get(name);
    if (file === undefined) problems.at(yaml, path, `src/data/${name}.yaml does not exist`);
    return Array.isArray(file?.value) ? (file.value as unknown[]) : undefined;
  };
  for (const [name, arbitrary] of Object.entries(block.given)) {
    const path = [...at, "given", name];
    for (const used of dataNames(arbitrary.from)) check.dataUsed.add(used);
    const kinds = ARBITRARIES.filter((kind) => arbitrary[kind] !== undefined);
    if (kinds.length !== 1) {
      problems.at(
        yaml,
        path,
        `give exactly one of ${ARBITRARIES.join(", ")}${kinds.length > 1 ? `, not ${kinds.join(" and ")}` : ""}`,
      );
      continue;
    }
    const range = arbitrary.int ?? arbitrary.decimal;
    if (range !== undefined && range[0] > range[1])
      problems.at(yaml, path, `${range[0]} is more than ${range[1]}; write [min, max]`);
    if (arbitrary.decimal !== undefined && arbitrary.step === undefined) {
      problems.at(yaml, path, "a decimal needs its step, e.g. step: 0.1");
    }
    if (arbitrary.step !== undefined && range === undefined) problems.at(yaml, path, "step goes with int or decimal");
    if ((arbitrary.pick === undefined) !== (arbitrary.from === undefined)) {
      problems.at(
        yaml,
        path,
        arbitrary.pick === undefined
          ? "from goes with pick: how many to pick"
          : "pick needs from: a list or { data: <name> }",
      );
    }
    if (arbitrary.distinct !== undefined && arbitrary.pick === undefined)
      problems.at(yaml, path, "distinct goes with pick");
    const source = arbitrary.from;
    let size: number | undefined;
    if (source !== undefined && !Array.isArray(source)) {
      size = data((source as { data: string }).data, [...path, "from", "data"])?.length;
    } else if (Array.isArray(source)) size = source.length;
    if (arbitrary.distinct === true && arbitrary.pick !== undefined && size !== undefined && arbitrary.pick > size) {
      problems.at(yaml, path, `${arbitrary.pick} distinct picks from a list of ${size}; pick fewer`);
    }
    const literals = arbitrary.oneOf ?? (Array.isArray(source) ? source : []);
    const listKey = arbitrary.oneOf !== undefined ? "oneOf" : "from";
    literals.forEach((item, index) => {
      if (isObject(item)) texts.check(yaml, [...path, listKey, index], "plain");
    });
  }
  (block.where ?? []).forEach((source, index) => checkExpression(check, [...at, "where", index], source, declared));
  checkExpression(check, [...at, "answer", "value"], block.answer.value, declared);
  (block.mistakes ?? []).forEach((mistake, index) => {
    checkExpression(check, [...at, "mistakes", index, "value"], mistake.value, declared);
    texts.check(yaml, [...at, "mistakes", index, "message"], "plain");
  });
  // an example may name the task's right answer too
  const withAnswer = new Set([...declared, "answer"]);
  for (const kind of ["accepted", "rejected"] as const) {
    (block.examples?.[kind] ?? []).forEach((source, index) =>
      checkExpression(check, [...at, "examples", kind, index], source, withAnswer),
    );
  }
  const compare = block.answer.compare;
  if (typeof compare === "object") {
    const options = (compare as Record<string, unknown>)["choice"];
    if (typeof options === "string") checkExpression(check, [...at, "answer", "compare", "choice"], options, declared);
    else if (Array.isArray(options)) {
      options.forEach((item, index) => {
        if (isObject(item)) texts.check(yaml, [...at, "answer", "compare", "choice", index], "plain");
      });
    }
    if ("number" in compare) texts.check(yaml, [...at, "answer", "compare", "number", "unit"], "plain");
  }
  texts.check(yaml, [...at, "task", "text"], "markdown");
  texts.check(yaml, [...at, "hint"], "markdown");
  texts.check(yaml, [...at, "practice"], "plain");
  (block.steps ?? []).forEach((_step, index) => texts.check(yaml, [...at, "steps", index], "markdown"));
  for (const problem of templateProblems(block)) {
    problems.at(yaml, [...at, ...problem.path], problem.message, problem.lang);
  }
  for (const name of unusedVariables(block)) {
    problems.at(
      yaml,
      [...at, "given", name],
      `${name} is never used: no placeholder {{${name}}} in the task, figure, steps, hint or mistakes, and no expression of the figure, answer or mistakes names it; use it, or remove it from given`,
    );
  }
  if (problems.lines.length > before || check.seeds === 0) return;
  // the property test over fixed seeds
  const records: Record<string, DataRecord[]> = {};
  for (const [name, file] of check.dataFiles) records[name] = file.value as DataRecord[];
  let templates: Templates;
  try {
    templates = templatesOf(block, texts.languages, dataOf(block, records));
  } catch (error) {
    if (error instanceof ChemError) {
      problems.at(yaml, at, error.message);
      return;
    }
    const reason = (error instanceof Error ? error.message : String(error)).split("\n")[0] ?? "";
    problems.at(
      yaml,
      at,
      `a formula with its placeholders filled in does not parse (${reason.trim()}); check its braces: a placeholder is {{G}}, a letter is G`,
    );
    return;
  }
  const sound = soundness(block, dataOf(block, records), templates, texts.languages, check.seeds);
  for (const problem of sound) problems.at(yaml, [...at, ...problem.path], problem.message, problem.lang);
  if (sound.length > 0) return;
  for (const problem of exampleProblems(block, dataOf(block, records), templates, texts.languages, check.seeds)) {
    problems.at(yaml, [...at, ...problem.path], problem.message);
  }
}
