# [coding-agent] Components

<!-- schema: components (written by scripts/schema-refs.ts) -->

```ts
type ComponentExample = { answer: unknown; seed?: number /* >=1 */ }
type VueComponent = {
  type: "vue-component"
  id?: Id
  component: string /* PascalCase */
  props?: Record<string, unknown>
  nojs?: Markdown | { file: Id; as?: "text" | "markdown" | "credit" }
  examples?: { accepted?: ComponentExample[]; rejected?: ComponentExample[] }
}
```

<!-- end of schema: components -->

## Write a component

1. Create `src/components/<Name>.vue` (PascalCase, `<script setup lang="ts">`) and `<Name>.test.ts`; for an exercise also its
   logic `<Name>.ts`. Helpers are further `.ts` files there, imported with their extension. No subfolders.
2. Take every text from props, never from the code. Put no headings into the markup, not even hidden ones.
3. Render the same on server and browser first: `generate(1, props)`, randomness only in `onMounted`.

## Look and layout

1. For surfaces and text use only the explainer's variables, without a fallback; they follow the dark mode:
   `--page-text`, `--page-muted`, `--page-background`, `--page-surface`, `--page-border`, `--page-accent` with
   `--page-on-accent` (a control and its text), `--page-right`, `--page-right-background`, `--page-wrong`,
   `--page-wrong-background`.
2. Give your own colours (two factors, a selected part) enough contrast in light and dark, and a second mark besides.
3. Give the component classes of its own, never the explainer's (`.question-actions` …).
4. Name each field by a `<label>`. Every control works with the keyboard and is at least 44 px high.

## Rules

### Props as the component declares them

```rule
id: vue-component-props-valid
scope: archetype:explainer
severity: error
```

1. Declare `defineProps<{ … }>()` with `string`, `number`, `boolean`, literals, unions, arrays and object types of them,
   inline, as a local alias, or imported from a file of `src/components/`. Not `null`; an optional prop instead of
   `undefined`.
2. Pass exactly the declared props. A `string` prop is a learner text: a map with several languages.
3. Give a list from a data file as `{ data: <name> }`: the records, cut to the fields the item type declares. Each record
   needs these fields; a field may itself be a list or a record. Never copy records into `props`.
4. Give a long text, or a long `nojs`, as `{ file: <name> }`: `src/texts/<name>.md`, with `source` and `licence` (and
   `title`, `author`, `year`) in its front matter. `as: markdown` keeps line breaks, `as: credit` gives the credit.

### Every component block has its `nojs` text

```rule
id: vue-component-nojs
scope: archetype:explainer
severity: error
```

1. Give every block that is no exercise a `nojs` that carries the meaning alone: what the component shows, with its content.
2. The running component replaces it. `defineOptions({ nojs: "caption" })` keeps it folded below.
3. Give an exercise none: its text comes from `describe`.

### An exercise component has its logic module

```rule
id: vue-component-exercise-contract
scope: archetype:explainer
severity: error
```

A component that emits `answer` is an exercise, and only the input of its task. The explainer draws "Prüfen" and "Neue
Aufgabe", checks and shows the feedback.

1. Emit `answer` on every change, `undefined` while there is none. Emit no `answered`, draw no "Prüfen" and no `<form>`,
   and do not call `check`. Your own buttons are `type="button"`.
2. Declare the prop `seed: number` and show `generate(seed, props)`; never draw a seed. Optional: `checked: boolean`, true
   once the current answer is checked.
3. Export from `<Name>.ts`, as pure functions:
   - `generate(seed, props)`: the task;
   - `check(task, answer)`: true for every right answer, not only for `solution`;
   - `solution(task)` and `wrong(task)`: a right and a wrong answer;
   - `reason(task, answer, props, lang)`: what does not fit in a wrong answer, never the solution; `undefined` for none;
   - `describe(task, props, lang)`: `{ task, solution }` in restricted Markdown, the task exactly as shown;
   - `about`: `{ task, answer, correct, mistakes }`, texts by language for the tutor; `answer` says what the learner does,
     `mistakes` match `examples.rejected`.
4. Give the block `examples` with at least one `accepted` and one `rejected`, `{ answer, seed? }`, among them another right
   answer where the task allows one. Without `seed` the example must hold for seeds 1 to 50.
5. Where it offers categories, levels or features, follow `quiz-clean-categories` and test every item with every category.

### An exercise component declares its exercise for the tutor

```rule
id: vue-component-tutor-table
scope: archetype:explainer
severity: hint
```

1. Export all four or none:
   - `template(props, lang)`: the task once, with `{name}` for each input;
   - `params(task, props, lang)`: the inputs by name (`{ G: 1260, p: 15 }`), the same names for every task. One that is not
     in `template` shows as "(verdeckt)": the tutor knows it, the learner does not;
   - `mistakes(task, props)`: per entry of `about.mistakes`, in order, the answer it gives, `undefined` where none is
     fixed;
   - `show(answer, task, props, lang)`: an answer as short text ("C", "3 Kästchen").
2. Keep one kind of task per block; else make the sentence that changes an input (`{Aufgabe}`).
3. Example: `node_modules/@lernapps/app-templates/explainer/src/components/ProzentFeld.ts`.

### A test per component

```rule
id: vue-component-tested
scope: archetype:explainer
severity: error
```

1. Test the logic: other right answers, typical wrong ones with their reasons, edge cases.

### No network

```rule
id: vue-component-no-network
scope: [archetype:explainer, archetype:interactive]
severity: error
```

1. Make no request and import no URL.

### No code or HTML from strings

```rule
id: vue-component-no-html-injection
scope: [archetype:explainer, archetype:interactive]
severity: error
```

1. Use no `eval`, `new Function`, `innerHTML` or `v-html`.

### Imports only from the allowed packages

```rule
id: vue-component-imports
scope: [archetype:explainer, archetype:interactive]
severity: error
```

1. Import only from `vue`, `@lernapps/app-templates`, `@lernapps/tooling/storage`, `i18n`, `a11y` and your own folder; types
   from anywhere.
2. Interactive: also the app's `src/` files and its `dependencies`.

### Browser globals only once mounted

```rule
id: vue-component-browser-globals
scope: [archetype:explainer, archetype:interactive]
severity: error
```

1. Use `window`, `document`, `localStorage` and the like only in `onMounted` or later hooks.

### Within 20 kB

```rule
id: vue-component-size
scope: archetype:explainer
severity: error
```

1. Keep its own code within 20 kB gzip.
