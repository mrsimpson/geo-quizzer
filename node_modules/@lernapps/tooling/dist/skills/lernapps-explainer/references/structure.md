# Structure

## Files

1. Write `src/app.yaml`, `src/<chapter>/chapter.yaml`, `src/<chapter>/<page>.yaml` and `src/data/<name>.yaml`.
2. Write a data file as a list of records with camelCase field names.
3. Do not use as a chapter id: `data`, `texts`, `images`, `models`, `audio`, `medien`, `glossar`, `components`,
   `datasets`, `assets`, `scope`, `einschaetzung`, or two letters (a language).

<!-- schema: structure-v1 (written by scripts/schema-refs.ts) -->

```ts
type Source = { title: Text; url?: string /* https://... */ }
type App = {
  title: Text
  intro: Markdown
  languages: (string /* 2-letter code */)[] /* 1+ */
  chapters: Id[] /* 1+ */
  sources?: Source[] /* 1+ */
  tutor?: { rules?: Markdown }
  tasks?: { start?: "random" | "first" }
  engines?: "sql"[] /* unique */
  scope?: { text?: Markdown; out: Text[] /* 1+ */ }
}
type Chapter = { title: Text; summary?: Markdown; pages: Id[] /* 1+ */; selfAssessment?: SelfAssessment; scope?: Markdown }
type Page = { title: Text; description?: Text; blocks: Block[]; scope?: Markdown }
type DataValue = number | boolean | Text | DataValue[] | Record<string, DataValue>
type DataFile = Record<string, DataValue>[] /* 1+ */
```

<!-- end of schema: structure-v1 -->

### Every chapter and page listed once, two section levels

```rule
id: explainer-structure-complete
scope: archetype:explainer
severity: error
```

1. List every chapter folder in `chapters` and every page file in `pages`, exactly once, in reading order: this is the
   navigation.
2. Write every heading as a `section` with `id` and `title`. A Markdown heading in a text fails the build.
3. Nest sections at most two deep. A box (`example`, `note`) holds none.

### Keep the ids

```rule
id: explainer-stable-ids
scope: archetype:explainer
severity: warning
```

1. Use short ids of lower-case letters, digits and hyphens, unique per level.
2. Keep a published id and never reuse a removed one: teachers and the catalog link to it.

## The place on the learning map (format 2)

<!-- schema: structure-v2 (written by scripts/schema-refs.ts) -->

```ts
type Strand = string /* "<subject>/<strand>" | "none" */
type Subject = string /* id */
type Competency = string /* "<subject>/<competency>" */
type AppV2 = App & { format: 2; strand?: Strand; subject?: Subject } // strand OR subject (not both)
type PageV2 = Page & {
  competencies?: Id[] /* 1+, unique */
  ahead?: Id[] /* 1+, unique */
  recap?: Competency | Competency[] /* 1+, unique */
  recapTitles?: Record<string, Text>
} // competencies OR recap (not both)
```

<!-- end of schema: structure-v2 -->

1. Write `format: 2`, and `strand: <subject>/<strand>` or, for a unit app, `subject: <subject>`.
2. Off the map: write `strand: none`, and leave out `subject`, `competencies`, `ahead` and `recap`.

### A recap page

1. Write `recap: [physik/kraft, physik/masse]` instead of `competencies`.
2. Keep it short, without new content. Let learners check themselves with plain text or a `self-test` block; a third
   exercise fails the build.
3. Follow `recap-names-competencies` and `recap-no-setting` (skill `lernapps-explainer-design`).

## The tutor

The build makes a page for the learner's own AI tutor from each page.

1. Make `alt`, solutions, hints, messages and `steps` complete and right: the tutor knows nothing else.
2. Write the app's own rules for the tutor, if any, into `tutor.rules` in `src/app.yaml`.

### `scope`

What the pages teach, in words. The tutor stays within it and judges open answers by it.

1. Write it when the app has an `open-task` or follows the creator's material. Else it is optional.
2. Write it for the app and for every page, or not at all; in a `chapter.yaml` it is optional.

### The scope says what the pages teach

```rule
id: explainer-scope-matches
scope: archetype:explainer
severity: warning
```

1. On a page, say in your own words what it teaches, with its facts, terms, reasons and examples: no more, no less.
2. In `src/app.yaml`, say in `text` what the app is about, in `out` what a learner might expect but does not find.

## Addresses

- Page `/<chapter>/<page>/`, section `#<section>`, subsection `#<section>/<sub>`, exercise `#<exercise>`.
- Task `<n>` of a generated exercise: `/<chapter>/<page>/?<exercise>=<n>#<exercise>`.
- Glossary `/glossar/`. Another language: the same tree under `/<language>/`.
- Not an exercise id: `seed`, `via`, `uebung`, `abschnitt`. Not a page id: `einschaetzung`, `scope`.
