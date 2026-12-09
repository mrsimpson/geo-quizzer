// What the schema cannot say about blocks that show content, at build time: a figure is drawn or an image, not both
// and not neither; a bundled image exists, and one given by language names every declared language; every text is complete in the declared languages and holds what its kind
// allows (plain text without raw HTML, restricted Markdown, a formula, a name, the source of a credit). The place of a
// problem is a path below the blocks: [2, "caption", "en"] for the English caption of the third block.
import { inLanguage, textLanguages, type Text } from "../languages.ts";
import { checkText, type TextFinding, type TextKind } from "../text/check.ts";
import { markerOf, type MaterialBlock } from "./block.ts";

/** The definition of each type of block in the schema of the blocks (blocks.v1.schema.json). */
export const MATERIAL_DEFINITIONS: Readonly<Record<MaterialBlock["type"], string>> = {
  text: "textBlock",
  formula: "formula",
  figure: "figure",
  "labelled-figure": "labelledFigure",
  table: "table",
  quote: "quote",
  code: "code",
};

/** Whether `text` names `marker`: as a word of its own, so that the marker A is not found in "Grundriss". */
const names = (text: string, marker: string): boolean =>
  new RegExp(`(?<![\\p{L}\\p{N}])${marker.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?![\\p{L}\\p{N}])`, "u").test(text);

/** A problem in blocks: where in them (a path), in which language, in Markdown on which line below the first, and what. */
export interface BlockProblem {
  path: (string | number)[];
  lang?: string;
  line?: number;
  message: string;
}

/** A link to a page of the app in a text of a block. */
export interface BlockLink {
  path: (string | number)[];
  lang: string;
  href: string;
}

/** What the checks need to know about the app. */
export interface BlockChecks {
  /** The languages of the app, German first; ["de"] while German is the only one. */
  languages: readonly string[];
  /** Where the app declares its languages, for the message about a language it does not declare. */
  declaredIn?: string;
  /** Whether the bundled image `image` (images/<name>) is a file in src/images/ of the app. */
  imageExists(image: string): boolean;
  /**
   * The names of the nodes of the 3D model `model` (models/<name>.glb), undefined when the app has no such model, null
   * when it has one with problems of its own (said where the model is). Without it a figure may not name a model: only
   * the explainer shows one (dec-labelled-figure-3d).
   */
  modelNodes?(model: string): readonly string[] | null | undefined;
  /**
   * What to do with a link to a page of the app in a caption or a text: the page that holds the blocks resolves it
   * later. Without it such a link is a problem, as an app without pages (a quiz) has none.
   */
  onLink?(link: BlockLink): void;
}

/** What the checks need to know about the app beyond its languages. */
export type AppChecks = Pick<BlockChecks, "imageExists" | "onLink" | "modelNodes">;

/**
 * The 3D model of a labelled figure: one the app has, with a node for each label, each named once; without a model, a
 * label names no node.
 */
function checkModel(
  block: Extract<MaterialBlock<Text>, { type: "labelled-figure" }>,
  at: (string | number)[],
  checks: BlockChecks,
  problems: BlockProblem[],
): void {
  if (block.model === undefined) {
    block.labels.forEach((label, number) => {
      for (const field of ["node", "at"] as const) {
        if (label[field] !== undefined) {
          problems.push({
            path: [...at, "labels", number, field],
            message: `names a ${field === "node" ? "part" : "point"} of a 3D model, but the figure has none; add model: models/<name>.glb, or leave ${field} out`,
          });
        }
      }
    });
    return;
  }
  if (checks.modelNodes === undefined) {
    problems.push({
      path: [...at, "model"],
      message: "a 3D model shows only on a page of an explainer; leave model out here, the image shows as it is",
    });
    return;
  }
  const nodes = checks.modelNodes(block.model);
  if (nodes === null) return;
  if (nodes === undefined) {
    problems.push({
      path: [...at, "model"],
      message: `${block.model} is missing: put the file into src/models/, with ${block.model.replace(/\.glb$/, ".yaml")} beside it`,
    });
    return;
  }
  const named = new Set<string>();
  block.labels.forEach((label, number) => {
    const path = [...at, "labels", number];
    if (label.node === undefined) {
      problems.push({
        path,
        message: `node is missing; with a model, each label names the part it stands for: one of ${nodes.join(", ")}`,
      });
      return;
    }
    const found = nodes.filter((node) => node === label.node).length;
    if (found === 0) {
      problems.push({
        path: [...path, "node"],
        message: `${label.node} is no node of ${block.model}; name one of ${nodes.join(", ")}`,
      });
    } else if (found > 1) {
      problems.push({
        path: [...path, "node"],
        message: `${block.model} has ${found} nodes named ${label.node}; give each part a name of its own in the model`,
      });
    } else if (named.has(label.node)) {
      problems.push({
        path: [...path, "node"],
        message: `${label.node} is named by two labels; give each part one label`,
      });
    }
    named.add(label.node);
    // the point that fixes the marker: a node of the model, once
    if (label.at !== undefined) {
      const points = nodes.filter((node) => node === label.at).length;
      if (points !== 1) {
        problems.push({
          path: [...path, "at"],
          message:
            points === 0
              ? `${label.at} is no node of ${block.model}; name the empty that marks the place of the marker, one of ${nodes.join(", ")}`
              : `${block.model} has ${points} nodes named ${label.at}; give the empty a name of its own in the model`,
        });
      }
    }
  });
}

/** The problems of `blocks`. */
export function checkMaterial(blocks: readonly MaterialBlock<Text>[], checks: BlockChecks): BlockProblem[] {
  const problems: BlockProblem[] = [];
  const text = (at: (string | number)[], value: Text | undefined, kind: TextKind) => {
    if (value === undefined) return;
    const { findings, links } = checkText(value, kind, checks.languages, checks.declaredIn);
    for (const finding of findings as TextFinding[]) problems.push({ ...finding, path: [...at, ...finding.path] });
    for (const link of links) {
      const place = [...at, ...link.path];
      if (checks.onLink !== undefined) checks.onLink({ ...link, path: place });
      else {
        problems.push({
          path: place,
          lang: link.lang,
          message: `${link.href} is a link to a page of the app; here there are no pages: link an https address`,
        });
      }
    }
  };
  blocks.forEach((block, index) => {
    const at: (string | number)[] = [index];
    switch (block.type) {
      case "text":
        text([...at, "text"], block.text, "markdown");
        break;
      case "formula":
        text([...at, "formula"], block.formula, "latex");
        break;
      case "figure":
      case "labelled-figure": {
        if (block.type === "figure" && (block.draw === undefined) === (block.image === undefined)) {
          problems.push({
            path: at,
            message:
              block.draw === undefined
                ? "draw or image is missing; a figure is drawn from data (draw) or a bundled image (image)"
                : "draw and image: a figure is either drawn from data or a bundled image",
          });
        }
        if (block.image !== undefined) {
          // one path is the same in every language, as a formula is; a map names a file for each language
          const { texts, problems: languages } = textLanguages(block.image, checks.languages, true, checks.declaredIn);
          for (const problem of languages)
            problems.push({ path: [...at, "image"], lang: problem.lang, message: problem.message });
          const missing = new Set<string>();
          for (const { lang, text: image, keyed } of texts) {
            if (missing.has(image) || checks.imageExists(image)) continue;
            if (!keyed) missing.add(image);
            problems.push({
              path: keyed ? [...at, "image", lang] : [...at, "image"],
              ...(keyed ? { lang } : {}),
              message: `${image} is missing: put the file into src/images/`,
            });
          }
        }
        text([...at, "alt"], block.alt, "plain");
        text([...at, "caption"], block.caption, "markdown");
        if (block.type === "labelled-figure") {
          const seen = new Set<string>();
          block.labels.forEach((label, number) => {
            text([...at, "labels", number, "text"], label.text, "plain");
            const marker = markerOf(label, number);
            if (seen.has(marker)) {
              problems.push({
                path: [...at, "labels", number, "marker"],
                message: `${marker} is used twice; give each label its own marker`,
              });
            }
            seen.add(marker);
          });
          checkModel(block, at, checks, problems);
          // without a legend, alt is the only text that tells which part a marker stands for
          if (block.legend === false) {
            for (const lang of checks.languages) {
              const alt = inLanguage(block.alt, lang);
              block.labels.forEach((label, number) => {
                const marker = markerOf(label, number);
                if (!names(alt, marker)) {
                  problems.push({
                    path: [...at, "alt"],
                    lang,
                    message: `alt does not name the marker ${marker}; with legend: false, alt names every marker with its part`,
                  });
                }
              });
            }
          }
        }
        text([...at, "source"], block.source, "credit");
        text([...at, "author"], block.author, "name");
        break;
      }
      case "table": {
        text([...at, "caption"], block.caption, "plain");
        block.header?.forEach((cell, number) => text([...at, "header", number], cell, "markdown"));
        const columns = block.header?.length ?? block.rows[0]?.length ?? 0;
        block.rows.forEach((row, line) => {
          if (row.length !== columns) {
            problems.push({
              path: [...at, "rows", line],
              message: `${row.length} cells, but the table has ${columns} columns; give each row a cell per column`,
            });
          }
          row.forEach((_cell, number) => text([...at, "rows", line, number], row[number], "markdown"));
        });
        break;
      }
      case "quote":
        text([...at, "text"], block.text, "markdown");
        text([...at, "origin", "author"], block.origin.author, "name");
        text([...at, "origin", "work"], block.origin.work, "name");
        if (typeof block.origin.year !== "number") text([...at, "origin", "year"], block.origin.year, "plain");
        text([...at, "source"], block.source, "credit");
        text([...at, "author"], block.author, "name");
        break;
      case "code":
        text([...at, "caption"], block.caption, "plain");
        break;
    }
  });
  return problems;
}
