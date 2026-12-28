# Language tasks

Patterns and principles: `references/foreign-languages.md` of skill `lernapps-exercise-patterns`.

<!-- schema: language-tasks (written by scripts/schema-refs.ts) -->

```ts
type LanguageItem = {
  source?: string
  target?: string
  audio?: string /* <id>.mp3 */
  cue?: string
  marker?: string
  accepted?: string[] /* 1+ */
  mistakes?: { answer: string; message: Text }[] /* 1+ */
  distractors?: (string[] /* 1..4 */)[] /* 1+ */
  examples?: { accepted?: (string | string[] /* 1+ */)[] /* 1+ */; rejected?: (string | string[] /* 1+ */)[] /* 1+ */ }
}
type LanguageTask = {
  type: "language-task"
  id: Id
  task?: Markdown
  languages: { source: Lang; target: Lang }
  direction?: "to-target" | "to-source"
  mode?: "write" | "gap" | "choice" | "table"
  form?: {
    case?: "ok" | "hint" | "partly" | "wrong"
    accents?: "ok" | "hint" | "partly" | "wrong"
    hyphen?: "ok" | "hint" | "partly" | "wrong"
    apostrophe?: "ok" | "hint" | "partly" | "wrong"
    punctuation?: "ok" | "hint" | "partly" | "wrong"
  }
  material?: MaterialBlock[] /* 1+ */
  items?: LanguageItem[] /* 1..20 */
  table?: { caption?: Text; header?: string[] /* 1+ */; rows: (string[] /* 1+ */)[] /* 1..20 */ }
  hint?: Markdown
  explanation?: Markdown
}
type VocabularyForms = { caption: Text; header?: Text[] /* 2+ */; rows: (string[] /* 2+ */)[] /* 1..12 */ }
type VocabularyEntry = {
  target: string
  source: string
  gender?: "m" | "f" | "n"
  forms?: string[] /* 1..6 */
  example?: { target: string; source: string }
  note?: Markdown
  falseFriend?: Markdown
  inflection?: VocabularyForms[] /* 1..4 */
}
type Vocabulary = { type: "vocabulary"; caption: Text; languages: { source: Lang; target: Lang }; entries: VocabularyEntry[] /* 1..50 */ }
type SpeakingTask = {
  type: "speaking-task"
  id: Id
  language: Lang
  task?: Markdown
  items: ({ audio: string /* <id>.mp3 */; text?: string })[] /* 1..10 */
  hint?: Markdown
}
```

<!-- end of schema: language-tasks -->

## `language-task`

The learner writes a word, a form or sentences; the page checks them against the answers the task lists.

1. `languages`: `source` is the language learners know, `target` the one they learn. `direction` says which side they
   write (default `to-target`).
2. `mode`: `write` the whole answer (default), fill each `gap`, `choice` per gap with `distractors`, or a `table` with gaps
   instead of `items` (`rows: [[je, "[suis]"], [tu, "[es]"]]`).
3. Give each item the side the learner writes and one thing to start from:
   - the other side, or a `cue`;
   - `marker`: a label of a `labelled-figure` with `legend: false` in the task's own `material`;
   - `audio`: a file of `src/audio/`, made with skill `lernapps-audio`, that says a right answer in the target language. The
     learner writes `target`, or with `direction: to-source` the item has `source` and no `target`.
4. `form`: how a slip in `case`, `accents`, `hyphen`, `apostrophe` or `punctuation` counts (default `wrong`).
5. Write variants in place: `(a|b)`; `(word |)` for a word that may be left out; brackets without `|` are text. Further
   whole answers go into `accepted`, in mode `write` only. At most 64 versions per item.
6. Write gaps as `[…]` on the side the learner writes, alternatives as `[a|b]`. `distractors` has one list per gap, in
   order, none of them a right answer.
7. Quote a text with `: `, or one that starts with `'` or `[`.

```yaml
- type: language-task
  id: verb-luecken
  languages: { source: de, target: fr }
  mode: choice
  items:
    - source: Ich bin in Berlin.
      target: "Je [suis] à Berlin."
      distractors: [[es, est]]
      mistakes:
        - { answer: est, message: "*est* gehört zu *il/elle*; mit *je* heißt es *suis*." }
```

## `vocabulary`

The new words of a page, in an app for a language only. It is no exercise, since nothing is checked, and has no place in
`material`.

1. Use it instead of a `table` of words.
2. Write `target` and `source` as learners learn them, a noun with its article (`le pain`). Add `gender` where the article
   does not show it (`l'eau`).
3. `forms`: further forms as in a dictionary: plural (`les yeux`), feminine (`belle`), principal parts.
4. `inflection`: tables of forms, only for grammar learners already know. The first cell heads the row, `**…**` marks the
   ending, all rows are equally long.

## `speaking-task`

The learner hears a model, records and rates themself. The page checks nothing, and the recording stays in the browser. It
counts as an exercise. Make the models with skill `lernapps-audio`.
