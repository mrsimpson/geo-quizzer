# Rules for planning and writing a page

## How a page teaches

### One question holds the app together

```rule
id: explainer-guiding-question
scope: archetype:explainer
severity: hint
```

1. Choose one question learners would ask and every chapter answers in part. Fractions: "Wie teile ich etwas gerecht,
   das nicht aufgeht?"
2. Ask it in `intro`.
3. On the first learning page of each chapter, say what the chapter before found out and what is still open.
4. On the last page of each chapter, say what it adds to the answer; on the last page of the app, answer the question.
5. Leave out an exercise or component that serves neither the question of its page nor the guiding one.

### A page says why its topic matters

```rule
id: explainer-page-goal
scope: archetype:explainer
severity: hint
```

1. Take up the page before, or on the first page of a chapter what learners know.
2. Show in a situation from their life what goes wrong or stays open without the topic. "Danach kannst du …" may follow
   it, never replace it.
3. Let the exercises settle this situation or one like it.
4. End with what comes next.

### Start where learners stand

```rule
id: explainer-learner-start
scope: archetype:explainer
severity: hint
```

1. Start the explanation from what learners know: the competencies this one `requires`, or their everyday life.
2. Link the new idea to it with a situation or an analogy. Say where the analogy stops.
3. Explain a term where it is first needed.

### One new step per page

```rule
id: explainer-one-step
scope: archetype:explainer
severity: hint
```

1. Teach one new idea: one statement that the exercises check.
2. Use nothing of a later page or competency, not even among the options of an exercise.
3. Put one example into a box. A second way to the same result needs its own derivation and example.

### Exercises go from recognising to applying

```rule
id: explainer-exercise-progression
scope: archetype:explainer
severity: hint
```

1. Order the exercises: recognise what the page showed, apply it with other values, use it in a new situation (another
   context, the reverse question).
2. Make the last checked exercise the hardest by its thinking (a borderline case, a reason, two rules at once), not by
   more items.
3. Count a `generated` exercise by the range of its tasks: one kind of task is one level.

### A story carries the pages

```rule
id: explainer-story-carries
scope: archetype:explainer
severity: hint
```

Only for an app with a story. Its form by age: "Propose a story" of skill `lernapps-map-assignment`.

1. Take the story on from the page before, and end each page with its next step.
2. Make the tasks steps of the story that use what is learned.

## What a page holds

### Every page has exercises

```rule
id: topic-has-exercises
scope: archetype:explainer
severity: error
```

1. Give every page at least one exercise that practises what the page explains.
2. A recap page needs none and may have two that check what it repeats.

### A component only where no block fits

```rule
id: prefer-built-in-block
scope: archetype:explainer
severity: hint
```

1. Write a component only for what no block or exercise can show or check, such as reading a value off a scale.

`lernapps check` (`validate.mjs`) counts the next five.

### A page is not mostly text

```rule
id: explainer-text-load
scope: tooling
severity: hint
```

1. At most 350 words to read, and 350 in tasks and feedback.
2. At most 4 text blocks in a row.
3. A figure, table or exercise within the first 4 blocks.
4. Put the comment line `# reading-text` directly above the block (or section) of a text the page is about. It counts
   apart, with at most 600 words.

### Each thing explained once

```rule
id: explainer-repetition
scope: tooling
severity: hint
```

1. Explain a thing in one running text, not again in a table, a box "Merke" or a box of typical mistakes.
2. Repeat it only in exercises, each time with a new case.
3. The check finds the same words only: more than 10 phrases of five words in two text blocks, or in two exercises of
   one type.

### Learners do more than tick

```rule
id: explainer-interaction
scope: tooling
severity: hint
```

1. At least four exercises on a page; a component counts.
2. Not all of one kind.
3. Without a component, fewer than three quarters `single-choice`, `multiple-choice` or `true-false`.

### Pages do not all practise alike

```rule
id: explainer-page-variety
scope: tooling
severity: hint
```

1. From four pages on, use the same set of exercise kinds on fewer than half of the pages.

### Something to look at

```rule
id: explainer-visual
scope: tooling
severity: hint
```

1. Give at least half of the pages a figure, formula, code, quote, timeline, video or component; no table.

## Figures and components

### Each figure and model says what it means

```rule
id: explainer-representation-explained
scope: archetype:explainer
severity: hint
```

1. Before a figure, table or component, write the question it answers.
2. Before learners use it, say what applies: the whole, the meaning of parts, colours and marks, how it leads to the
   statement of the page, what to enter afterwards.
3. Say in the caption what to look at, in `alt` what the figure shows.
4. Use the same names in legend, marks and text. Label each of several figures. Values to read off need a scale.
5. Name a common misreading of the figure before the exercises.

### Every control has a visible purpose

```rule
id: explainer-control-purpose
scope: archetype:explainer
severity: hint
```

1. On every page with the component, name each control (but not a reset or a "next"), what to do with it and what to watch.
2. Let each control change something visible, or say why nothing changes.
3. Show in the start state what stays the same.
4. Keep labels, limits and positions in agreement after each change, and what learners compare in view.

### Text, figure and task tell the same

```rule
id: explainer-text-figure-agree
scope: archetype:explainer
severity: hint
```

1. Use the same numbers and the same whole in text, figure and task. Announce a switch.
2. Name only views, tools and controls the page has.

### The figure does not give the answer away

```rule
id: explainer-figure-hides-answer
scope: archetype:explainer
severity: error
```

1. In the figure of a task, its caption and `alt`, show what is given, never what to find. Only the `alt` of a
   `labelled-figure` names every marker with its part.
2. In an exercise component, show nothing before "Prüfen" that states or marks what is checked.
3. Do not repeat an option in the text of the task.
