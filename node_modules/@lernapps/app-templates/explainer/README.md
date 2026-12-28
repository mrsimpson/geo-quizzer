# Archetype explainer

Chapters of pages that explain a topic, with exercises on every page. Every page is complete without JavaScript.

## What it can do

- Text, formulas (also chemistry), drawn figures, tables, timelines, definitions with a glossary, quotes, code, and
  boxes for worked examples and hints.
- Your own images with source, author and licence. An image with words in it can have one file per language:
  `image: { de: images/plan-de.svg, en: images/plan-en.svg }`. Figures can have numbered labels.
- YouTube videos behind two clicks. Before the click, the page shows a link with title and channel and a note on
  privacy, and loads nothing from YouTube or Google. "Video abspielen" loads the player from youtube-nocookie.com.
  The learner may choose to load videos directly from then on. The catalog entry of an app with a video says
  `fitness.thirdParty: on-click`.
- Exercises of the seven question types of the quiz, with feedback, hints and typical mistakes. A question can show
  content between its text and its answers (`material`): figures, tables, quotes and code.
- Sorting items into categories (`categorization`): see [Categorization](#categorization).
- Language tasks (`language-task`): the learner writes a word, a form or sentences, and the page checks it against
  the answers the task lists. An item starts from the other language, a cue or a marker of a labelled figure. The
  modes are `write`, `gap`, `choice` and `table`. Mistakes of form count as wrong unless the task loosens them. The
  example app is [`examples/franzoesisch`](examples/franzoesisch/src/app.yaml).
- Listening and speaking with synthetic voices. They run on the creator's machine, never in the learner's browser
  or on a server. An item of a language task may start from `audio`: a dictation, a gap dictation or a listening
  task. A `speaking-task` lets the learner record themself, compare with the original and rate their pronunciation.
  The recording stays in the browser's memory; it is not stored and not sent.
- The audio files are MP3s in `src/audio/`. The audio skill (`lernapps-audio`) makes them and marks them as
  AI-generated. The build stops when a file lacks that mark. The player shows a small "KI" label.
- A page "Medienübersicht" (`medien/`) lists every image, audio file and video with credit, licence and use. For an
  image it shows author, source and licence as written in the content. The build notes a CC licence with attribution
  without `author`, and a `licence` that is no SPDX identifier.
- A table wider than the screen scrolls sideways. A short note and a shadow show that it goes on. The build notes a
  table that hardly fits a phone.
- Generated exercises (`generated`): each task draws new numbers or records, with typical mistakes, a hint and the
  way to the solution. They can use roots, powers, trigonometry and chemical formulas from a data file. The build
  tests them over fixed seeds. Without JavaScript, three worked tasks show with their solutions. How to write them is
  in the `lernapps-explainer` skill (`references/exercises.md`).
- Formulas in texts are `$…$`. A dollar sign that is no formula is `\$`, in every text, so a cell reference shows as
  `\$D\$4`. In an exercise's texts (question, options, info, explanation, generated, feedback) `` `$D$4` `` shows as
  code and is never a formula either.
- Task numbers: every generated exercise and exercise component numbers its different tasks, up to 67. The page shows
  "Aufgabe Nr. <n>" and "Neue Aufgabe". The address holds the number of each exercise (`?<id>=<n>`), so a link opens
  the same tasks, for example in class. An exercise starts at a random number, or at 1 with `tasks: { start: first }`
  in `app.yaml`.
- Vue components for what no block can show or check, such as reading a scale or labelling a figure. See
  [Components](#components).
- A long text to read closely, with stable line numbers, marks in categories, notes and marking exercises: see
  [Annotated text](#annotated-text). The example is a page of [`examples/franzoesisch`](examples/franzoesisch/src/bonjour/la-cigale.yaml).
- Navigation, contents and glossary are generated.
- An AI tutor that the learner brings: see [AI tutor](#ai-tutor).
- Optional self-assessments: one per chapter (`selfAssessment` in its `chapter.yaml`, at `<chapter>/einschaetzung/`),
  and one for the app at `einschaetzung/` with every chapter's together. It shows two to five exercises per page,
  without "Prüfen", and checks them all together. The result says per page whether the learner probably knows it,
  should look at it again or should read it. The learner can take the result to the tutor. The example chapter has
  one.
- German, plus English: a page tree per language.
- A diff mode for reviewing a change. Build the app with `EXPLAINER_BASE` set to the folder of another version. Every
  page then marks new, changed, moved and removed blocks, and `aenderungen/` lists every change. The preview of a pull
  request is built this way. A production build never sets it.

## Categorization

The learner puts each item into one of 2 to 5 categories. Every category is a value of **one** criterion, which the
learner reads.

### Which type?

| You want the learner to … | Use |
| --- | --- |
| sort several items, and categories take more than one item | `categorization` |
| join each entry with its one partner (a term and its meaning) | `matching` |
| decide about one thing with its own options | `single-choice`, or `multiple-choice` if several are right |
| put items in a sequence (time, size, steps) | `ordering` |

### Example

```yaml
- type: categorization
  id: wirbeltiere
  text: Ordne jedes Tier ein.
  criterion: Wirbeltierklasse # shown to the learner
  categories: [Säugetier, Vogel, Fisch] # 2 to 5, shown in this order
  items: # 3 to 10, shown mixed
    - text: Delfin
      category: Säugetier
      hint: Womit atmet das Tier, und wie ernährt es seine Jungen?
      reason: Der Delfin atmet mit Lungen und säugt seine Jungen.
    - text: Fledermaus
      category: Säugetier
      hint: Fliegen allein entscheidet nicht. Legt das Tier Eier?
      reason: Die Fledermaus bringt lebende Junge zur Welt und säugt sie.
    - text: Pinguin
      category: Vogel
      hint: Achte auf Haut und Fortpflanzung, nicht darauf, wo das Tier schwimmt.
      reason: Der Pinguin hat Federn und legt Eier.
    - text: Hai
      category: Fisch
      hint: Wie bekommt das Tier Sauerstoff?
      reason: Der Hai atmet mit Kiemen.
  explanation: Die Klasse richtet sich nach Körperbau und Fortpflanzung, nicht nach dem Lebensraum.
  examples:
    accepted: [[Säugetier, Säugetier, Vogel, Fisch]]
    rejected: [[Fisch, Vogel, Vogel, Fisch]]
```

### A borderline item

Where two categories are defensible, make that the subject. Say in the question that an item may fit two, and give
the second one in `alsoAccepted` with its reason. Both count as right, and the solution shows both reasons.

```yaml
- type: categorization
  id: ursachen-1789
  text: Ordne die Ursachen der Französischen Revolution. Eine davon passt in zwei Fächer.
  criterion: Art der Ursache
  categories: [wirtschaftlich, politisch, sozial]
  items:
    - text: Der Staat ist hoch verschuldet.
      category: wirtschaftlich
      hint: Geht es um Geld, um Macht oder um die Stellung von Menschengruppen?
      reason: Schulden betreffen Einnahmen und Ausgaben des Staates.
    - text: Der Dritte Stand darf kaum mitbestimmen.
      category: politisch
      hint: Worum wird hier gestritten, wenn nicht um Geld?
      reason: Es geht darum, wer entscheiden darf.
    - text: Adel und Geistliche zahlen fast keine Steuern.
      category: sozial
      hint: Wer wird hier anders behandelt, und warum?
      reason: Das Vorrecht folgt aus dem Stand, in den man geboren ist.
    - text: Brot ist für viele Familien kaum noch bezahlbar.
      category: wirtschaftlich
      alsoAccepted:
        - category: sozial
          reason: Der Hunger trifft vor allem die Armen; so gesehen ist es eine Frage der Schichten.
      hint: Denk an den Preis und daran, wen er trifft.
      reason: Ursache sind Missernten und hohe Preise.
  explanation: Die Arten hängen zusammen. Wer eine Ursache einordnet, muss sagen, worauf er dabei schaut.
```

### Write it well

- **One kind of feature.** All categories answer the same question. Good (geography): criterion "Kontinent",
  categories Afrika, Asien, Europa. Bad (history): categories "Hunger", "Paris", "1789", "König": a cause, a place, a
  time and a person, so an item fits several.
- **Each item fits exactly one category**, by what the page taught. Exceptions go into `alsoAccepted`.
- **A category is a word or a short phrase** (at most 40 characters) and fits no particular item. Good (German):
  "vor einem Nebensatz". Bad: "weil danach „weil“ steht".
- **Definitions decide, or you do.** In mathematics the definition places the item. Good: criterion "größter Winkel",
  categories spitz, recht, stumpf. Bad: "rechtwinklig, gleichschenklig, stumpfwinklig", as a triangle can be two of
  them. In language, history or biology you decide, and you must check it.
- **A hint leads, it does not tell.** Good (biology): "Womit atmet das Tier?" Bad: "Es säugt seine Jungen, also …".
- **With two categories, a wrong answer tells the right one.** Consider `true-false` or `multiple-choice`, or take a
  third category if one fits the subject. Never invent a category to fill up.

### What the learner gets

For each item a group of radio buttons, one per category, usable with keyboard, touch and screen reader. The items
show mixed and never grouped by category. The page does not say how many belong to a category. After a wrong answer
in an explainer, each wrong item is marked and shows its hint, and no category is named. A changed item loses mark
and hint. The reasons show once every item is right, or under "Lösung". In a quiz, one answer shows the solution at
once. Without JavaScript the page is a worksheet with the solution under "Lösung".

The build fails for an unknown, repeated, empty or too long category, a repeated item, items that are really pairs
(one for each category, so use `matching`), an item that counts in every category, and an item or hint that names its
category and no other. Whether categories overlap in the subject, the build cannot know.

## Components

An app's components are Vue single-file components in `src/components/<Name>.vue`, with typed props and a test
`<Name>.test.ts`. A `vue-component` block uses one, with its `props` and a `nojs` text for readers without
JavaScript. The example is `src/components/ProzentFeld` on the page `prozent/prozentwert`: colour p % of a field of G
squares.

- The build checks each block's props against the component's prop types. A string prop is a text to translate,
  unless its doc comment says `@verbatim`, for example for an id. A prop whose doc comment says `@code html` (or
  `css`, `sql` …) holds source code: the same in every language, without the check for HTML and Markdown, at most
  10 000 characters. The component shows it as text, for example `{{ source }}` in a `<pre><code>`; `v-html` stays
  forbidden.
- Prop types may be inline, a local type alias or interface, or a type alias or object type imported from a file of
  `src/components/` (`import type { Level } from "./Types.ts"`; the file's name is in PascalCase, with its extension). Types
  that several components share stand in one file. A type must still reduce to string, number, boolean, literal types,
  and arrays and object types of them; generic types are refused.
- A list prop given as `{ data: <name> }` gets the records of `src/data/<name>.yaml`, cut to the fields its item type
  declares. A field of the file that the type lacks does not arrive; the build warns which one.
- The build also checks the component's code: no network, no `eval` or `innerHTML`, browser globals only after it
  mounts, and at most 20 kB gzip. It may import only from `vue`, this runtime, `@lernapps/tooling/storage`, `i18n`,
  `a11y` and `src/components/` itself.
- Once the component runs, it replaces its `nojs` text. With `defineOptions({ nojs: "caption" })` it keeps the text
  as a folded description below it.

A component that emits `answer` is always an exercise component: the page adds "Prüfen" and needs `examples`. A
component that only shows something must not emit `answer`; give it its own component.

A component that emits `answer` is an exercise component. It is only the input of its task: the page adds "Prüfen",
the feedback and "Lösung zeigen". It emits the learner's answer at each change (`undefined` while there is none). It
may declare the props `checked: boolean` (true while the checked answer stands) and `seed: number` (the seed of its
task number).

After a wrong answer, the reason stays while the learner changes the answer, also when the component emits
`undefined` (for example, a query edited but not run yet, or a sentence half built). It helps to correct the answer.
A component with its own "Zurücksetzen" button also emits `reset`, with no value. Then the page clears the feedback,
the reason and the solution, as for a new start:

```ts
const emit = defineEmits<{ answer: [Answer | undefined]; reset: [] }>();
// on "Zurücksetzen"
emit("answer", undefined);
emit("reset");
```

Its logic module `<Name>.ts` exports:

- `generate(seed, props)`: the task for a seed.
- `check(task, answer)`: whether an answer is right.
- `solution(task)`: the right answer.
- `wrong(task)`: a wrong answer, for the build's tests.
- `reason(task, answer, props, lang)`: the message for a wrong answer, or `undefined`.
- `unanswered` (optional): a function `unanswered(props, lang)` that returns the message when the learner checks
  without an answer, a text that is not empty. A plain string is refused.
- `describe(task, props, lang)`: the task and its solution as text (`{ task, solution }`, restricted Markdown). The
  build writes the page's text without JavaScript from it, so the block needs no `nojs`.
- `about`: what the exercise is for a tutor (`{ task, answer, correct, mistakes }`).
- For a table of all tasks on the tutor page, all four or none: `template(props, lang)`, the task once with `{name}`
  for each input; `params(task, props, lang)`, the inputs of a task by name; `mistakes(task, props)`, the answer each
  typical mistake gives; `show(answer, task, props, lang)`, an answer as text. Without them the build gives a hint.

The build tests these exports over fixed seeds and every task number. The block of an exercise component needs at
least one accepted and one rejected example. An example without `seed` must hold for every seed. An example with
`seed: 1` is bound to the task of seed 1: if you change the stock of tasks, it no longer fits and the build fails
until you work out its answer for the new task again (`solution(generate(1, props))` gives the right one).

A component may also declare `lang: string`: the explainer then gives it the page's language. Each component's ids
from `useId()` are its own, also with several components on a page. An exercise component that cannot run in the
browser dispatches `explainer-component-unavailable` with `detail.message`: the page then shows that message, no
"Prüfen", and "Lösung zeigen".

### SQL engine

One library beyond `vue` is vetted for components: the database engine DuckDB-WASM, for queries on real data
(`dec-vetted-engine`). It is an exception for this one engine, not a general one:

- The app declares it in `app.yaml` with `engines: [sql]` and installs the vetted version:
  `npm install --save-dev --save-exact @duckdb/duckdb-wasm@1.32.0`. Without the declaration, a component that uses
  the engine fails the build. Renovate does not raise the version; a new version needs a new decision.
- A component uses it only through this runtime: `SqlQuery` from `@lernapps/app-templates/explainer/engines/sql`, a
  field for the query, "Ausführen" (also Ctrl+Enter) and the result as a table, with its texts in German and English.
  Its prop `tables` limits the tables it lists to those a task needs. Each database is a database of its own in the
  engine, so a learner's own tables with foreign keys work as they should.
  It imports nothing of DuckDB itself.
- Nothing of the engine loads with the page. The first "Ausführen" loads it, about 8 MB gzipped, and the field says
  so before. The engine's WebAssembly, its worker and the tables come from the app's own origin. After loading the
  tables, the engine allows no extensions, no files and no network.
- The build reports the engine's size; its budget is 10 MB gzipped. The 20 kB budget still holds for the component's
  own code.
- Without WebAssembly, the component says so, the page says it cannot check the query and offers "Lösung zeigen";
  without JavaScript, the page shows the task and the tables from `describe`. "Prüfen" during the first run waits
  for it.

Each database is a folder `src/datasets/<database>/` with a file `<table>.csv` per table, or `<table>.csv.gz`
(gzipped, read as it is), and `dataset.yaml` with its `title`, `source` and `licence`. Without more, a table has
the columns and types the engine reads from its file. `dataset.yaml` may give a table's schema, so that it has the
types and keys an explainer teaches; the build checks it against the file, and data that break a key fail the build:

```yaml
tables:
  stadt:
    columns: { name: VARCHAR, land: VARCHAR, einwohner: INTEGER } # every column of the file, in its order
    primaryKey: [name]
    references: { land: laender.kuerzel } # a foreign key to a table of the same database
``` The build reports each
database's size and warns above 20 MB. Every database must be used.

An SQL exercise is an exercise component whose logic is the runtime's:

```ts
// src/components/SqlUebung.ts
import { sqlExercise } from "@lernapps/app-templates/explainer/engines/sql-logic";
export const { generate, check, solution, wrong, reason, describe, about, unanswered } = sqlExercise(["de", "en"]);
```

Its block gives the props `database`, `hidden` (a database with the same tables that the learner does not see) and
`tasks`, each with its `task`, its `solution` query, `order: exact` when the order of the rows counts, and its
typical `mistakes`, each with its `message`: a query (`sql`), or for a mistake that does not run a pattern of the
engine's error (`error`, a regular expression, case ignored), such as `Referenced column "AT"` for 'AT' written in
double quotes. Its examples are queries. For an error without a mistake of its own, the page explains the common
ones in German and English (a syntax error, an unknown column or table, a missing GROUP BY, types that do not fit,
a key twice) and shows the engine's message beside it as code. The build runs each solution, mistake
and example on both databases with the same engine in Node. The component runs the learner's query on both and
emits the query with both results; it is right when both results equal the solution's (as many columns, the same
rows; the names of the columns do not count). A query that only types in the rows shown is wrong on the hidden
database. The hidden database is not secret: the page ships it. The example is the fixture
[`test/fixtures/explainer-sql`](../test/fixtures/explainer-sql/app.yaml).

### Spreadsheet

A building block for formulas in a spreadsheet, with an exercise and a data-flow view (`dec-spreadsheet`). It needs
no library and no declaration in `app.yaml`. An app wraps its components in thin components of its own, as for the
SQL engine:

- `Spreadsheet` from `@lernapps/app-templates/explainer/components/spreadsheet`: a sheet to look at and try out. Props:
  `cells`, `name` (for a screen reader), `editable`, `copy: { from, to }` (a button copies the formula of `from` into
  the cells `to`), `start` (the cell chosen first). The grid is a table; each cell shows its type by a symbol and a
  label, not by colour alone. A cell is chosen by click or with the arrow keys; arrows and a sentence show which cells
  its formula reads.
- `SpreadsheetExercise`: the input of an exercise. Props: `task` (the task `generate(seed, props)` of the logic
  module gives), `checked`. It shows the sheet and a labelled field for the formula of the target cell, works the
  formula out at once and explains an error. It emits `{ formula, lang }`, `undefined` while the field is empty. The
  cells it is copied to show it after "Prüfen".
- `SpreadsheetFlow`: the data flow. Props: `cells`, `names` (`{ cell, text }`, short names for the boxes), `show`
  (the cells to show), `expand` (a cell whose formula a second view shows step by step), `name`, `nameSteps`,
  `result`. Its arrows are also a list of text.
- Each takes `lang` (the explainer gives it), `texts` (the app's own texts by id, replacing the built-in ones in
  German and English) and `functions`.

A cell is `{ cell, value }` (a number), `{ cell, text }`, `{ cell, bool }` or `{ cell, formula }`. Formulas in props
are written the English way (`=SUM(B2:B5)*$B$7`); `formulaText` is such a formula whose texts are in the page's
language (`{ de: '=IF(B2>=300,"Ziel","weiter")', en: '=IF(B2>=300,"goal","go on")' }`). The page shows formulas in
its language: in German with German function names, `;` and a decimal comma; in English, and in every other
language, the English way. The functions are SUM, IF, AND, OR, NOT, AVERAGE, MIN, MAX, ROUND, COUNT and ABS. An app
may add its own: `{ NAME: { de, en, args: [min, max], evaluate(values) } }`. The parser and evaluator are in
`…/explainer/components/spreadsheet-formula`.

The logic module of the exercise is the runtime's:

```ts
// src/components/FormelAufgabe.ts
import { spreadsheetExercise } from "@lernapps/app-templates/explainer/components/spreadsheet-logic";
export const { generate, check, solution, wrong, reason, describe, about, unanswered, template, params, mistakes, show } =
  spreadsheetExercise(["de", "en"]);
```

`spreadsheetExercise({ languages, functions, texts })` takes the extra functions and the app's texts by language.
The block gives `tasks`, each with `task`, `cells`, `target`, `copyTo` (optional), `solution` (English notation),
`solutionText` (optional, with texts in the page's language), `require` (functions the formula must contain, by
their English names), `vary` (the cells whose numbers change) and `hidden` (hidden sheets, `{ values }` with a
number per cell of `vary`), and optional `mistakes` with the app's `message`, each by a `formula` that works out the
same or a `pattern` of the formula as typed (a regular expression, case ignored). A formula is right when it gives
the solution's values in the target and in every copied cell, in the sheet shown and in every hidden sheet, and
contains the required functions. The built-in reasons explain errors in reading (a missing `=`, brackets, the
separator, a function's name in the other language), error values, a fixed number instead of a reference, a `$`
missing or too many, a wrong copy, a missing function and a different text. Its examples are
`{ formula, lang }` objects. The build reports the building block's size; its budget is 20 kB gzipped, apart from
the component's own 20 kB. `texts` in the block (a list of `{ id, text }`) replaces built-in texts in the feedback
too; `spaced: true` writes the solution with a space after each separator. A short example, the fixture
[`test/fixtures/explainer-spreadsheet`](../test/fixtures/explainer-spreadsheet/app.yaml) in this repository has more:

```vue
<!-- src/components/FormelAufgabe.vue: the props of the tasks as in the fixture, abridged here -->
<script setup lang="ts">
import { computed } from "vue";
import { SpreadsheetExercise, type FormulaAnswer } from "@lernapps/app-templates/explainer/components/spreadsheet";
import { generate } from "./FormelAufgabe.ts";
// tasks: declared inline with its fields, as in the fixture (the build reads the prop types here)
const props = defineProps<{ tasks: { task: string; target: string /* … */ }[]; seed: number; checked: boolean; lang: string }>();
const emit = defineEmits<{ answer: [FormulaAnswer | undefined] }>();
const task = computed(() => generate(props.seed, props));
</script>
<template>
  <SpreadsheetExercise :task="task" :checked="checked" :lang="lang" @answer="(a) => emit('answer', a)" />
</template>
```

```yaml
- type: vue-component
  component: FormelAufgabe
  props:
    tasks:
      - task: { de: Rechne in B4 die Summe von B2 und B3., en: Work out the sum of B2 and B3 in B4. }
        cells: [{ cell: B2, value: 4 }, { cell: B3, value: 6 }]
        target: B4
        solution: =SUM(B2:B3)
        require: [SUM]
        vary: [B2, B3]
        hidden: [{ values: [7, 1] }]
  examples:
    accepted: [{ answer: { formula: "=SUMME(B2:B3)", lang: de } }]
    rejected: [{ answer: { formula: "=10", lang: de } }]
```

The fixture shows the full declaration of the wrapper's props.

### Annotated text

A building block for long texts that learners read closely: a poem, a story, a scene (`dec-annotated-text`). It needs no
library and no declaration in `app.yaml`. An app wraps its components in thin components of its own, as for the
spreadsheet. The example is the page `la-cigale` of [`examples/franzoesisch`](examples/franzoesisch/src/bonjour/la-cigale.yaml):
the fable "La Cigale et la Fourmi" to read, mark and annotate, and marking exercises on it.

- `AnnotatedText` from `@lernapps/app-templates/explainer/components/annotated-text`: a text to read, mark and
  annotate. Props: `text`, `categories` (`{ id, name }` for each, which the content names, for example Figur, Gefühl,
  Ort), `id` (the text's id: with it the device keeps the marks, the notes and the line the learner reached),
  `name` (for a screen reader), `numberEvery` (a line number at every n-th line, 5 by default), `texts`.
- The text is a prop: one text line for each line of the edition, a blank line between stanzas or paragraphs. The line
  numbers count those lines, so "Z. 12" is the same on every screen; a long line wraps on a narrow screen with a hanging
  indent and keeps its number. For a poem the lines are the verses. Without JavaScript the page shows the text.
  Short texts stand in the block as a block scalar, with the same text as `nojs`. A longer text, or one that several
  blocks use, is a text file: see below.
- A text file `src/texts/<name>.md` has front matter, then the text. The front matter is YAML between two lines of
  `---`: `source` and `licence` (as SPDX writes it, or `gemeinfrei`; with the author when the licence asks for one) are
  required, `title`, `author` and `year` optional. A block names it where a text goes, as `text: { file: <name> }`.
  The component shows the credit as one line below the text when the block gives it as `credit: { file: <name>, as: credit }`
  (in each language of the app, from the front matter), and `nojs: { file: <name> }` is the text with its line breaks
  for readers without JavaScript. `as: markdown` gives that in any text prop, `as: text` is the default. The build
  fails for a file that does not exist, one with an incomplete front matter, and one no block names. The page of the
  example, [`la-cigale`](examples/franzoesisch/src/bonjour/la-cigale.yaml), reads its fable from
  [`texts/la-cigale.md`](examples/franzoesisch/src/texts/la-cigale.md) in the reader and in the exercises.
- The learner selects words with the mouse, a finger or the keyboard (arrow keys, Shift to extend) and marks them with a
  category. A mark snaps to whole words, shows its category by colour, underline and a short label, and may carry a note
  of at most 300 characters. A list of the marks with their lines, and a button that copies them as text for a
  reading journal, come below the text. The controls sit in a bar at the bottom of the screen.
- Where the learner's work stays: the marks, the notes and the line reached are kept on the device, per text, through
  `@lernapps/tooling/storage`, within the 100 kB of the app. Nothing is sent. Notes are only a memory aid for the
  learner: never part of an answer, never checked, never shown to a tutor. A marking exercise keeps nothing.
- `AnnotatedTextExercise`: the input of a marking exercise. Props: `text`, `task`, `category` (what the learner marks,
  as the button names it), `checked`, `lang`. It emits `answer`: the marks as `{ from, to }`, the first and the last
  word of each, `undefined` while there are none.

The logic module of the exercise is the runtime's:

```ts
// src/components/MarkingExercise.ts
import { markingExercise } from "@lernapps/app-templates/explainer/components/annotated-text-logic";
export const { generate, check, solution, wrong, reason, describe, about, unanswered } = markingExercise(["de"]);
```

Its block gives the `text` and the `tasks`, each with its `task`, its `category` and its `passages` as quotations from
the text, each as it stands there (punctuation at its ends does not matter). The build fails when a passage is not in the
text or occurs twice, so quote enough words. An answer is right when each passage is marked by a mark that shares at least
`share` of the words with it (0.6 by default), the mark in turn with the passage, so that marking everything does not pass,
and no more than `extra` marks fit no passage (none by default). "Prüfen" says how many passages were found ("2 von 3
Stellen gefunden"), names the missing ones only roughly, by the lines of their stanza, and the marks that fit none. Its
examples may quote: `answer: [{ quote: "was birgst du so bang dein Gesicht" }]`.

## AI tutor

The learner can bring an AI assistant of their own, with their own account. The app does not offer it; lernapps.net
only provides the content and the exercises.

- For every content page the app writes a tutor page (`<chapter>/<page>/tutor/`), as HTML and as Markdown. Parents
  and teachers can read it too. It tells the tutor how to guide a child and holds the page's content and every task of
  its exercises, with solutions and typical mistakes. The app adds its own rules in `tutor.rules` in `app.yaml`.
- The learner switches an assistant on once, on the start page or beside the title of a page. The choice stays on the
  device. "Ein anderer: Text kopieren" works with any assistant.
- Then a button beside the title of each page opens the assistant with the page.
- Every exercise has a help button: "Hilfe", or "Warum?" after a wrong answer. It hands the tutor the task, the
  learner's input and the app's message. Input and message leave the page only with this click.
- A page opened from the tutor shows "Zurück zum Tutor". It copies how each task of the session went, for the learner
  to paste into the chat.
- Without JavaScript, the page has a plain link per assistant.

## What it cannot do

- No speech recognition: nothing judges how a learner speaks. A language task checks only what is written. A right
  version that the task does not list counts as wrong; the page tells the learner they may ask. In a speaking task the
  learner rates their own pronunciation.
- Audio is in four languages for now: English (US, GB), French, Spanish and Italian.
- No own colours or layout: the look is the runtime's, calm like a worksheet. Dark mode follows the device.
- No timer, no game.
- At most two section levels in a page.
- An exercise component does not count as a page's required exercise. Each page also needs a question or a generated
  exercise. A recap page needs none and has at most two.
- Stores only the learner's choice of AI tutor, the choice to load videos directly, the last result of each
  self-assessment, and, in an app with annotated texts, the learner's marks, notes and reading position, on the device.
- A self-assessment needs JavaScript. Without it, it is not offered.
- No video from another platform than YouTube, no thumbnail, no own video files.
- An annotated text has no font size (the browser's zoom does it), no footnotes, no headings in the text and one
  category for each marked passage. Its notes are not checked.

## What the app supplies

- The content as YAML in `src/`: `app.yaml`, a folder per chapter with `chapter.yaml` and its pages, `data/`, `texts/` and
  `images/` (format 2; see the `lernapps-explainer` skill references). Vue components in
  `src/components/` where no block fits.
- Its place on the catalog's learning map (format 2): the app's strand, and the competencies each page practises. A
  unit app may instead name a subject and span its strands, if the subject's map allows it.
- A recap page repeats one or more competencies from elsewhere that the app needs (`recap: physik/kraft`, or
  `recap: [physik/kraft, physik/masse]` for one short recap at the start of a chapter). The runtime links each on the
  learning map, and the page's text names each.
- Format 1 stays valid, without a place on the map.
