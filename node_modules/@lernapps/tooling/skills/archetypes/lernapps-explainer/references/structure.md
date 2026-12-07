# Structure

## Files (Format 1)

- `src/app.yaml` (`App`), `src/<chapter>/chapter.yaml` (`Chapter`), `src/<chapter>/<page>.yaml` (`Page`), `src/data/<name>.yaml` (`DataFile`).
- `chapters` and `pages` list every folder and file exactly once, in reading order. Nothing is sorted by name.
- An app with one chapter hides it in the navigation; the addresses keep it (`/<chapter>/<page>/`).
- Ids: lower-case letters, digits and hyphens, unique per level, kept once published. Reserved chapter ids:
  `data`, `images`, `audio`, `medien`, `glossar`, `components`, `datasets`, `assets`, `scope`, `einschaetzung`.
- Depth: page, section, subsection. Headings follow from the nesting. A box (`example`, `note`) holds no sections.
- The runtime generates navigation, breadcrumbs, contents (from 3 sections on), and glossary from `definition` blocks.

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

## The place on the learning map (Format 2)

An app that is not on the map has `format: 2` and `strand: none` and omits `competencies`, `ahead`, `recap` and `subject`.
Which strand, competency and order: skill `lernapps-explainer-design` ("Map the content").

[coding-agent] `lernapps check` compares ids with the map before the push.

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

- `strand`: `<subject>/<strand>` or `none` (not on the map). `subject`: unit app across strands instead of `strand`
  (only where the map says `explainerFocus: competency`).
- `competencies`: map ids practised by the page (usually one; omit with `strand: none`). `ahead`: prerequisite ids placed
  later on purpose. `recap`: `<subject>/<competency>` (or list) instead of `competencies`.

```yaml
# src/app.yaml
format: 2
strand: mathematik/stochastik
title: Stochastik
```

```yaml
# src/zufall/laplace.yaml
title: Laplace-Wahrscheinlichkeit
competencies: [laplace]
blocks: [...]
```

### A recap page

A recap page repeats what the app needs but does not practise. It stands before the first page that needs it; a
chapter that needs several such competencies gets one recap page at its start, not one each.

```yaml
title: Das brauchst du hier
recap: [physik/kraft, physik/masse]   # one competency: recap: physik/kraft
blocks:
  - type: text
    text: |
      Kannst du das schon? Ich kann eine Kraft mit ihrem Betrag und ihrer Richtung angeben. Ich kann die Masse
      eines Körpers in Kilogramm angeben.
```

- It is short and has no new content. It needs no exercise: a self-check can be plain text or a `self-test` block
  (`blocks.md`, unchecked and stored nowhere). One or two exercises to check what it repeats are allowed, a third is a
  build problem; they are not part of a self-assessment. Do not build a normal page with exercises that says it repeats
  something: use a recap page.
- Its text names each competency of `recap`, with its name or its "Ich kann …" sentence from
  `https://lernapps.net/apps/map/<subject>.json` (`recap-names-competencies`). The runtime adds the link to each
  competency on the map by itself.
- A competency the app practises on a page of its own gets no recap page.
- "Loslegen" skips the start page and the recap pages at the start: the app's setting, characters and material go in
  `intro` in `src/app.yaml` (shown above the first learning page), not on a recap page (`recap-no-setting`).

## `scope`

- All or nothing: `scope` in `src/app.yaml` makes the build require a `scope` on every page; without it no page has
  one.
- The app needs it when it has an `open-task` (the tutor judges open answers by the scope, never from general
  knowledge) or when it follows the creator's material (the scope keeps the tutor to it). Else it is optional.
- How to write it: [runtime.md](runtime.md) ("Tutor") and rule `explainer-scope-matches`.

## What the build writes for the catalog

- `lernapps-pages.json`, beside `index.html`: the strand or subject and, per page in the app's order, its path, title
  and `competencies`, `ahead` or `recap`. The catalog lists the pages from it; you write no list of topics.
- An app made before the learning map has no `format` in `src/app.yaml`. `lernapps update` moves it to `format: 2`
  with `strand: none`.
