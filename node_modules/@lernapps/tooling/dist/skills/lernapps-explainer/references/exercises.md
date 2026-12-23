# Exercises

- Every page needs ≥ 1 exercise, except a recap page (`topic-has-exercises`, max 2). An exercise component does not
  count alone.
- Wrong answers show the most specific reason: chosen option's `info`, matching `mistakes` entry, `hint`, else generic.
  Write `info` per option, 2–3 `mistakes`, and a `hint`.

## Questions

- `single-choice`, `multiple-choice`, `true-false`, `number`, `ordering`, `matching`: exact fields in
  `references/question-types.md` of skill `lernapps-content-questions`. After a wrong answer the page shows every
  option's `info`.

## `generated`

- New task per seed (`pick: 1` = one record; `distinct: true` for unique draws; failing `where` draws are redrawn).
- Inline `from:` lists hold numbers or texts only (a map is read as a localized text). Structured records →
  `src/data/<name>.yaml` (`blocks.md`) + `from: { data: <name> }`. Changing figure → exercise component (`components.md`).
- Expressions (no eval): exact fractions, `+ - * /`, `== != < <= > >=`, `and`, `or`, `not`, strings, fields (`e.year`),
  index (`xs[0]`), lists, `round(x, n)`, `decimals`, `map(xs, field)`, `sortBy(xs, field)`, `reverse`, `sqrt`, `pow`,
  `sin`, `cos`, `tan`, `asin`, `acos`, `atan` (degrees; irrational results have 12 decimals → wrap in `round(…, n)` +
  `compare: { number: { decimals: n, tolerance } }`).

### Placeholders, steps & property test (200 seeds)

- Placeholders always use two braces: `{{G}}`, `{{e.name}}`, `{{answer}}` (`$\frac{{{W}}}{{{G}}} \cdot 100$`). One
  brace is literal. Every `given` variable must be used outside `where`.
- A step can name only drawn values (not computed intermediates): for all numbers (`explainer-steps-explain`), draw a
  record from a data file (`pick: 1`) and use `{{e.factor}}`.
- Build checks 200 fixed seeds: `where` holds ≥ 1/10 draws; answer fits its format; **no mistake equals the answer** for
  any seed (e.g. `G - G*p/100 == G*p/100` at `p = 50` → keep `p <= 40`); deterministic per seed.
- Test naive solvers (answer without the page: first or largest number, rule of three): each wrong on ≥ 70 % of 67
  seeds; no fixed answer right on > 30 %, so a choice needs ≥ 4 answers.

```yaml
- type: generated
  id: prozentwert-ueben
  given:
    G: { int: [150, 1500], step: 5 }
    p: { oneOf: [5, 10, 12, 15, 20, 25, 30, 40] }
  where: ["decimals(G * p / 100) <= 2"]
  task: { text: "Ein Fahrrad kostet {{G}} €. Es gibt {{p}} % Rabatt. Wie viel Euro sparst du?" }
  answer: { value: "G * p / 100", compare: { number: { format: money } } }
  mistakes:
    - { value: "G * p", message: "Du hast vergessen, durch 100 zu teilen: {{p}} % sind {{p}} Hundertstel." }
    - { value: "G - G * p / 100", message: "Das ist der neue Preis, nicht der Rabatt." }
  hint: "Rechne erst 1 % aus: {{G}} € geteilt durch 100."
  steps:
    - '$W = \frac{{{G}} \cdot {{p}}}{100} = {{answer}}$, also {{answer}} € Rabatt.'
```

- Data-file example: `given: { events: { pick: 3, distinct: true, from: { data: ereignisse } } }`,
  `where: ["events[0].date != events[1].date"]`, `answer: { value: "map(sortBy(events, date), title)", compare: order }`.

## `open-task`

- For answers in the learner's own words (describe, explain, argue); not for what a quiz type checks. Learner answers
  first (`answer` defaults to `[text, photo]`), then ticks self-check `points` and sees `solution`.
- `points` (2–5): content points link `source` (`/<chapter>/<page>/#<section>`, checked by build); form points use
  `kind: form` without `source`. Only what the material teaches.

```yaml
- type: open-task
  id: tauschen-erklaeren
  task: Erkläre in zwei bis vier Sätzen, warum 20 % von 50 € genauso viel sind wie 50 % von 20 €.
  points:
    - { text: Der Prozentwert ist Grundwert mal Prozentsatz, geteilt durch 100., source: /prozent/prozentwert/#regel }
    - { text: Ganze Sätze mit einer Begründung (weil …, darum …)., kind: form }
  solution: |
    Den Prozentwert rechnet man mit $W = \frac{G \cdot p}{100}$. Weil man beim Malnehmen tauschen darf, kommt bei
    20 % von 50 € und 50 % von 20 € beide Male 10 € heraus.
```

## Examples

- Any exercise: `examples: { accepted, rejected }`, checked by build, never shown (`generated` uses expressions of
  `given` and `answer`, e.g. `reverse(answer)`).

## Exact fields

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
