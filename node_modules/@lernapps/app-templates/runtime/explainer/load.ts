// Reads an explainer's content from src/ at build time (Node filesystem) and validates it using load-files.ts.
import { join } from "node:path";
import { readComponents } from "./components/read.ts";
import type { Site } from "./content.ts";
import { checkFiles, ContentError, SEEDS, type Format } from "./load-files.ts";
import { appName } from "../shared/appname.ts";
import { nodeFiles } from "../shared/files-node.ts";
import { repositoryOf, revisionOf } from "../shared/repository.ts";

export {
  checkFiles,
  ContentError,
  MAX_RECAP_EXERCISES,
  RULE_URL,
  SCHEMA_ID,
  SCHEMA_ID_V2,
  SEEDS,
  type BlockOf,
  type CheckOptions,
  type Format,
} from "./load-files.ts";

/** The problems of the content in `root`/src, and the content when there are none. */
export function check(root: string, seeds = SEEDS): { site?: Site; problems: string[]; format: Format } {
  return checkFiles(nodeFiles(root), {
    seeds,
    storage: appName(root, "explainer"),
    repository: repositoryOf(root),
    revision: revisionOf(root),
    readComponents: () => readComponents(root),
    assetPath: (srcRelative) => join(root, "src", srcRelative),
  });
}

/**
 * The content in `root`/src, its generated exercises tested over `seeds` seeds (0: not at all, for a reader of content
 * the build has checked); throws a ContentError with every problem when it is not valid. */
export function loadSite(root: string, seeds = SEEDS): Site {
  const { site, problems, format } = check(root, seeds);
  if (site === undefined) throw new ContentError(problems, format);
  return site;
}
