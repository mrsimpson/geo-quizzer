# Blocks

- A page = list of blocks from a closed set. Every text field: text or language map.
- Prose: restricted Markdown: paragraphs, `**bold**`, `*italics*`, lists, links, line breaks, `$…$`.
- No headings (use `section`), HTML, images, code, quotes, tables in Markdown: each has its block.
- App-internal links start with `/` (`/prozent/grundwert/#regel`); the build checks them.
- Other block types: quiz's six types (`question-types.md`), `generated` and `open-task` (`exercises.md`),
  `vocabulary`, `language-task` and `speaking-task` (`language-tasks.md`), `vue-component` (`components.md`).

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

- `figure`: `bar` is one strip, the whole, with the part shaded and labelled with its percentage — a part of a whole
  only, never two quantities side by side or a value above the whole (use `image` or `table` instead).
- `labelled-figure`: `x`, `y` in %, optional `marker` (else numbered). In a block that explains, the figure shows its
  legend: learners read marker and name. In an exercise (the `material` of a `matching`, `pairsFrom: material`) it has
  `legend: false`: only markers show, and learners name the parts. In both, `alt` describes the whole figure and names
  every marker with its part, even if that gives away the answer of a labelling task: a drawing with markers cannot be
  described without its parts.
- `labelled-figure` + `model`: a 3D model, credit in `models/<name>.yaml`; image = poster, each label its `node`.
- `self-test`: short unchecked check for a recap page (not counted as an exercise). `definition` populates the glossary;
  `timeline` orders dated events earliest first.

```yaml
- type: section
  id: regel
  title: Regel
  blocks:
    - type: formula
      formula: 'W = \frac{G \cdot p}{100}'
    - type: definition
      term: Prozentwert
      explanation: Der Prozentwert $W$ ist der Anteil am Ganzen, in der Einheit des Grundwerts.
    - type: figure
      draw: { kind: hundred-grid, filled: 12 }
      alt: Ein Hunderterfeld mit 100 Kästchen, 12 davon sind gefärbt.
      caption: Die 12 gefärbten Kästchen sind 12 % des Ganzen.
```

- Images in `src/images/`: free licence (e.g. Wikimedia Commons) or own SVG/generated (`source`: URL or citation like
  `eigene Zeichnung`, `KI-generiert`; `licence`: SPDX id or `gemeinfrei`). Multi-language: citation = language map, URL = string.

## Videos

- YouTube only, explainer only (never in `material`). No thumbnail, no video files. `title`/`channel`: exact YouTube
  strings (never translated). Note what to watch for in a `text` block before it.
- Catalog entry needs `fitness.thirdParty: on-click` (and `fitness.storage: device` for "Videos immer direkt laden").
  Example: `{ type: video, youtube: rkLmLaFHodo, title: "...", channel: Lehrerschmidt }`.

## Formulas

- LaTeX subset → MathML (`formula` block or inline `$…$`). Commands: `\frac`, `\cdot`, `\times`, `\div`, `\%`,
  `\text`, `^`, `_`, `\sqrt`, `\approx`, `\pm`, `\le`, `\ge`, `\neq`, `\,`, `\{`, `\}`, `\sin`, `\cos`, `\tan`,
  `\arcsin`, `\arccos`, `\arctan`, Greek (`\alpha`, `\varphi`, `\pi`, `\Delta`, …), degrees (`30^\circ`), spaces
  (`\ `, `\quad`, `\qquad`), `\Rightarrow`, `\Leftrightarrow`, `\left(` … `\right)`, mhchem (`\ce{…}`, `\pu{…}`).
- Single-quote YAML formulas. Same in every language unless `\text{…}` differs (then a map).

## Languages

- `languages` in `src/app.yaml`, German first (`[de]` or `[de, en]`; never English only).
- `[de]` only → plain strings; multi-language → every learner text a map (`{ de: …, en: … }`); ids, numbers, formulas,
  drawn figures stay shared. Trees: German at root, others under `/<language>/`.

## Data files

- `src/data/<name>.yaml`: list of records, camelCase field names (`masse`, `hoeheM`), values number/boolean/Text. Used
  by `timeline` (`data: ereignisse`) and `generated` (`from: { data: elemente }`).
