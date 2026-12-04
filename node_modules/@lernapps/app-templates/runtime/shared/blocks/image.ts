// A bundled image at build time, in Node: whether it has no size of its own. Not part of index.ts, which the browser
// may import.
import { readFileSync } from "node:fs";
import { imageType, isSizelessSvgText } from "./image-meta.ts";

export { imageType, isSizelessSvgText };

/**
 * Whether the SVG file `file` has no size of its own: its root has neither a width nor a height (only a viewBox, or
 * percentages). In a box as wide as its content, as the image of a labelled figure is, the browser draws such an image
 * with zero width. Another kind of image has a size.
 */
export function isSizeless(file: string): boolean {
  if (!file.endsWith(".svg")) return false;
  return isSizelessSvgText(readFileSync(file, "utf8"));
}
