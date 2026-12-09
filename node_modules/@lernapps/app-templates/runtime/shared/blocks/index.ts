// The blocks that show content (@lernapps/app-templates/blocks): see block.ts, validate.ts and render.ts.
export * from "./block.ts";
export { highlight, type CodeLanguage } from "./code.ts";
export { bar, hundredGrid } from "./figures.ts";
export { watchTables, WIDE_TABLE } from "./table-client.ts";
export { renderCredit, renderMaterial, type AudioRef, type MaterialContext, type ModelRef } from "./render.ts";
export {
  checkMaterial,
  MATERIAL_DEFINITIONS,
  type AppChecks,
  type BlockChecks,
  type BlockLink,
  type BlockProblem,
} from "./validate.ts";
