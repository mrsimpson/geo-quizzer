# Blocks

A page is a list of blocks: those below, the exercises, and in `components.md` the `vue-component`.

<!-- schema: blocks (written by scripts/schema-refs.ts) -->

```ts
type Text = string | Record<Lang, string> // string if only [de], else map per language
type Markdown = string | Record<Lang, string>
type ImageFile = string // images/<id>.(svg|png|jpg|webp)
type Image = ImageFile | Record<Lang, ImageFile>
type Section = { type: "section"; id: Id; title: Text; blocks: Block[] }
type TextBlock = { type: "text"; text: Markdown }
type Formula = { type: "formula"; formula: Latex }
type Drawing = { kind: "hundred-grid"; filled: number /* 0..100 */ } | { kind: "bar"; part: number /* >=0 */; whole: number /* >0 */ }
type Credit = { source?: string | Record<string, string>; author?: string | Record<string, string>; licence?: string }
type Figure = { type: "figure"; draw?: Drawing; image?: Image /* requires source, licence */; alt: Text; caption: Markdown } & Credit
type LabelledFigure = {
  type: "labelled-figure"
  image: Image
  alt: Text
  caption?: Markdown
  legend?: boolean
  model?: string /* /^models/[a-z0-9]+(-[a-z0-9]+)*\.glb$/ */
  labels: ({ marker?: string /* 1..3 chars */; x: number /* 0..100 */; y: number /* 0..100 */; text: Text; node?: string; at?: string })[] /* 1+ */
} & Credit /* source, licence required */
type Table = { type: "table"; caption: Text; header?: Markdown[] /* 1+ */; rowHeaders?: boolean; rows: (Markdown[] /* 1+ */)[] /* 1+ */ }
type Event = { date: number | string /* YYYY[-MM[-DD]] */; label?: Text; title: Text; text?: Markdown }
type Timeline = { type: "timeline"; events?: Event[] /* 1+ */; data?: Id }
type Definition = { type: "definition"; term: Text; explanation: Markdown }
type Quote = { type: "quote"; text: Markdown; origin: { author: Text; work?: Text; year?: number | Text } } & Credit /* source, licence required */
type Code = {
  type: "code"
  language: "bash" | "c" | "css" | "html" | "java" | "javascript" | "json" | "plaintext" | "python" | "sql" | "typescript"
  code: string
  caption?: Text
}
type Video = { type: "video"; youtube: string /* 11-char YouTube id */; title: string; channel: string }
type Box = { type: "example" | "note"; title: Text; blocks: Block[] }
type SelfTest = {
  type: "self-test"
  question: Text
  options: { text: Text; correct: boolean; info: Text }[] /* 2..5 */
  right?: Text
  wrong?: Text
}
```

<!-- end of schema: blocks -->

1. In a text, use only paragraphs, `**bold**`, `*italics*`, lists, links, line breaks and `$…$`; all else has its block.
2. Link inside the app from its root: `/prozent/grundwert/#regel`. The build checks the link.
3. `figure`: draw a `bar` only for a part of a whole. For two quantities or a value above the whole, take an `image` or a
   `table`.
4. `labelled-figure`: give `x` and `y` in %; a label without `marker` is numbered. Name every marker with its part in
   `alt`. In an exercise (`material` of a `matching` with `pairsFrom: material`) write `legend: false`.
5. `labelled-figure` with `model`: a 3D model with its credit in `models/<name>.yaml`; the image is its poster, and each
   label names its `node`.
6. `self-test`: an unchecked question for a recap page, not an exercise.
7. `definition` also fills the glossary. `timeline` sorts its events, the earliest first.

## Images

1. Put into `src/images/` only images with a free licence, your own SVG or generated ones.
2. Give `source` as a URL or a note (`eigene Zeichnung`, `KI-generiert`; a language map with several languages), `licence`
   as an SPDX id or `gemeinfrei`.

## Videos

1. Use YouTube only, never in `material`. Copy `title` and `channel` exactly, untranslated.
2. Say in a `text` before it what to watch for.
3. Write `fitness.thirdParty: on-click` and `fitness.storage: device` into the catalog entry.

## Formulas

- LaTeX commands: `\frac`, `\cdot`, `\times`, `\div`, `\%`, `\text`, `^`, `_`, `\sqrt`, `\approx`, `\pm`, `\le`, `\ge`,
  `\neq`, `\,`, `\{`, `\}`, `\sin`, `\cos`, `\tan`, `\arcsin`, `\arccos`, `\arctan`, Greek (`\alpha`, `\varphi`, `\Delta`,
  …), degrees (`30^\circ`), spaces (`\ `, `\quad`, `\qquad`), `\Rightarrow`, `\Leftrightarrow`, `\left(` … `\right)`,
  mhchem (`\ce{…}`, `\pu{…}`).
- One string for all languages; a map only where `\text{…}` differs.

## Languages

1. Declare `languages: [de]` or `[de, en]` in `src/app.yaml` (`learner-text-german`).
2. With more than one, write every learner text as a map (`{ de: …, en: … }`). Ids, numbers, formulas and drawn figures stay
   shared. A missing translation fails the build.

## Rules

### Formulas as formulas

```rule
id: explainer-formulas-static
scope: archetype:explainer
severity: error
```

1. Write every formula as a `formula` block or inline `$…$`, never as plain text (`W = G * p / 100`) or a picture.

### Every page readable without JavaScript

```rule
id: explainer-readable-without-js
scope: archetype:explainer
severity: error
```

1. State every fact in a block that shows without JavaScript, never only inside an exercise or a component.
2. Write solutions, `steps` and `nojs` as part of the page: without JavaScript they are what learners read.

### Quotes exact, with their origin

```rule
id: explainer-quote-sourced
scope: archetype:explainer
severity: warning
```

1. Quote word for word, and name author, work, year, source and licence.
