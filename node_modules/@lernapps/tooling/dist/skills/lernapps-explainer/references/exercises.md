# Exercises

Question types: skill `lernapps-content-questions`. A page needs an exercise besides its components.

<!-- schema: exercises (written by scripts/schema-refs.ts) -->

```ts
type Literal = number | string | Record<string, string>
type List = Literal[] /* 1+ */ | { data: Id }
type Arbitrary = {
  int?: [number, number]
  decimal?: [number, number]
  step?: number /* >0 */
  oneOf?: Literal[] /* 1+ */
  pick?: number /* >=1 */
  from?: List
  distinct?: boolean
}
type NumberCompare = {
  format?: "integer" | "decimal" | "money" | "percent"
  decimals?: number /* 0..6 */
  tolerance?: number /* >=0 */
  unit?: Text
}
type Compare = "number" | "order" | "pairs" | { number?: NumberCompare; choice?: Literal[] /* 2+ */ | string; pairs?: { left: string; right: string } }
type Generated = {
  type: "generated"
  id: Id
  given: Record<string, Arbitrary>
  where?: Expression[] /* 1+ */
  task: { text: Markdown }
  answer: { value: Expression; compare: Compare }
  mistakes?: { value: Expression; message: Text }[] /* 1+ */
  practice?: Text
  hint?: Markdown
  steps?: Markdown[] /* 1+ */
  examples?: { accepted?: Expression[] /* 1+ */; rejected?: Expression[] /* 1+ */ }
}
type OpenTaskPoint = { text: Text; kind?: "content" | "form"; source?: string /* "/<chapter>/<page>/#<id>" */ }
type OpenTask = {
  type: "open-task"
  id: Id
  task: Markdown
  material?: MaterialBlock[] /* 1+ */
  answer?: ("text" | "photo")[] /* 1+, unique */
  points: OpenTaskPoint[] /* 2..5 */
  solution: Markdown
  hint?: Markdown
}
```

<!-- end of schema: exercises -->

## `generated`

A new task per seed; example in `SKILL.md`. A figure that changes with the task needs a component.

1. `given`: draw numbers, or from a list (`oneOf`, `from`). An inline list holds numbers or texts only; records come from
   a data file: `{ pick: 3, distinct: true, from: { data: ereignisse } }`. `pick: 1` is one record.
2. Use every variable of `given` outside `where` too.
3. Placeholders have two braces, one brace is literal: `{{G}}`, `{{e.name}}`, `{{answer}}`,
   `$\frac{{{W}}}{{{G}}} \cdot 100$`. They name drawn values and `answer`, no intermediate result.
4. Expressions: exact fractions, `+ - * /`, `== != < <= > >=`, `and`, `or`, `not`, strings, fields (`e.year`), index
   (`xs[0]`), lists, `round(x, n)`, `decimals`, `map(xs, field)`, `sortBy(xs, field)`, `reverse`, `sqrt`, `pow`, `sin`,
   `cos`, `tan`, `asin`, `acos`, `atan` (in degrees).
5. Wrap an irrational result in `round(…, n)` and write `compare: { number: { decimals: n, tolerance: … } }`.
6. Order: `value: "map(sortBy(events, date), title)"`, `compare: order`.
7. `examples`: other right answers and typical wrong ones as expressions, such as `reverse(answer)`, for the build to test.

### The property test passes

```rule
id: explainer-generated-sound
scope: archetype:explainer
severity: error
```

1. Let `where` hold in at least one of ten draws.
2. Keep every answer within the format it declares (`where: ["decimals(…) <= 2"]`).
3. Let no mistake give the same value as the answer: `G - G * p / 100` equals `G * p / 100` at `p = 50`, so keep
   `p <= 40`.
4. Let every shortcut (the first number, the largest, the rule of three, always the same answer) fail on at least 70 % of the
   seeds. A choice therefore needs four answers.
5. The build draws 200 tasks. Fix a failure in `given` or the mistake, never by loosening the comparison.

### Numbers that fit the story

```rule
id: explainer-plausible-numbers
scope: archetype:explainer
severity: warning
```

1. Choose ranges that fit the thing: prices in whole cents, whole people.

### Typical mistakes with their message

```rule
id: explainer-mistakes-diagnosed
scope: archetype:explainer
severity: hint
```

1. List two or three `mistakes` learners really make, and a `hint`.
2. Say in each `message`, and in the `reason` of a component, what went wrong ("Du hast vergessen, durch 100 zu teilen",
   not "Falsch"), never the solution (`quiz-feedback-explains`).

### A solution step explains

```rule
id: explainer-steps-explain
scope: archetype:explainer
severity: hint
```

1. Use the numbers of the task in each step and give its reason. "Setze die Angaben in die Regel ein" explains nothing.
2. Show given values worked out, unless that is the exercise. Draw an intermediate number from a record (`{{e.factor}}`).

## `open-task`

The learner answers in their own words, ticks the `points`, then sees the `solution`. The app needs `scope`
(`structure.md`).

### An open task checks what the material teaches

```rule
id: explainer-open-points
scope: archetype:explainer
severity: warning
```

1. Set a situation, say whom the learner writes to or for, and print the material to work on.
2. Ask for more than the exercises before it.
3. Write 2 to 5 points that a learner can decide with yes or no and that together make a good answer.
4. Name in a content point what must be in the answer for this material ("Du nennst beide Preise: 60 € und 60,80 €"), not
   a quality ("Du begründest gut"). Link the section that teaches it (`source: /prozent/grundwert/#regel`). A point of
   form has `kind: form` instead.
5. Where several answers are defensible, let the point ask for the reason, not for one answer.
6. Put every point into the `solution`.
