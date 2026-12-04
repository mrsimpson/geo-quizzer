// The content of an app as YAML files, for every archetype whose content is YAML (the explainer, the interactive
// archetype): Node entry point adding filesystem-based readYaml on top of browser-safe content-core.ts.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { parseYaml, type Problems, type YamlFile } from "./content-core.ts";

export {
  get,
  isObject,
  lineOf,
  parseYaml,
  pathText,
  Problems,
  readYamlFrom,
  schemaProblems,
  Texts,
  type DescribeError,
  type Path,
  type TextLink,
  type YamlFile,
} from "./content-core.ts";

/** Reads a YAML file of the content (`file` from the app's root); undefined, with its problems, when it is not valid YAML. */
export function readYaml(root: string, file: string, problems: Problems): YamlFile | undefined {
  return parseYaml(file, readFileSync(join(root, file), "utf8"), problems);
}
