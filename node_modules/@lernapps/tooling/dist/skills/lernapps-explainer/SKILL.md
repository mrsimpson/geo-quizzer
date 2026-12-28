---
name: lernapps-explainer
description: Use in Code of a lernapps.net explainer whenever you write or change its content in src/ - a page, block, figure, exercise, data file, language or component - or a build or runtime test of the explainer fails. Steps, rules and the YAML notation.
license: MIT
---

# Explainer

You write the content as YAML in `src/`: `app.yaml`, a folder per chapter with its `chapter.yaml` and one file per page.
The runtime `@lernapps/app-templates` makes the app from it.

[coding-agent] Replace the placeholder that `create` wrote. A complete chapter is in
`node_modules/@lernapps/app-templates/explainer/src/prozent/`.

## Write a page

1. Take its line from "Content method" of the plan, and the rules in `references/rules.md` of skill
   `lernapps-explainer-design`.
2. List a new page in `pages` of its `chapter.yaml`, a new chapter in `chapters` of `src/app.yaml`.
3. Write its sections and blocks, then its exercises.
4. [coding-agent] Run `npx vp build`. Each problem is one line `file:line: place (language): what to do`: fix it there.
5. [coding-agent] Run `npx vp check --fix` before each commit: the hook rejects unformatted YAML. `npx --no -- lernapps check`
   runs everything and names the rule of each finding.

After the pattern page, give each chapter to a sub-agent of its own where you have them ("Parallel slices" of skill
`lernapps-content-growth`).

## Read when

- [references/structure.md](references/structure.md): before a new chapter or page; fields of the learning map, recap
  pages, `scope`, addresses.
- [references/blocks.md](references/blocks.md): before the first page.
- [references/exercises.md](references/exercises.md): before the first exercise. Questions with options: skill
  `lernapps-content-questions`.
- [references/language-tasks.md](references/language-tasks.md): before an exercise or the words of a page in a foreign
  language.
- [references/components.md](references/components.md): only when the plan names a component.

## Example

```yaml
title: Prozentwert
competencies: [prozent-prozentwert]
blocks:
  - type: section
    id: beispiel
    title: Beispiel
    blocks:
      - type: text
        text: 'Ein Skateboard kostet 250 €. Bei 12 % Rabatt sparst du 30 €: $W = \frac{250 \cdot 12}{100} = 30$.'
      - type: figure
        draw: { kind: hundred-grid, filled: 12 }
        alt: Ein Hunderterfeld mit 100 Kästchen, 12 davon sind gefärbt.
        caption: Die 12 gefärbten Kästchen sind 12 % des Ganzen.
  - type: section
    id: uebung
    title: Übung
    blocks:
      - type: generated
        id: prozentwert-ueben
        given:
          G: { int: [150, 1500], step: 5 }
          p: { oneOf: [5, 10, 12, 15, 20, 25, 30, 40] }
        where: ["decimals(G * p / 100) <= 2"]
        task:
          text: "Ein Fahrrad kostet {{G}} €. Es gibt {{p}} % Rabatt. Wie viel Euro sparst du?"
        answer: { value: "G * p / 100", compare: { number: { format: money } } }
        mistakes:
          - value: "G * p"
            message: "Du hast vergessen, durch 100 zu teilen: {{p}} % sind {{p}} Hundertstel."
        hint: "Rechne erst 1 % aus: {{G}} € geteilt durch 100."
        steps:
          - '$W = \frac{{{G}} \cdot {{p}}}{100} = {{answer}}$, also {{answer}} € Rabatt.'
```

## What most often fails

1. Put a text with `: ` in double quotes, also one with a comma inside `{ … }` or `[ … ]`, and one that looks like a
   number (`"8."`).
2. Write formulas in single quotes, only with the commands of `blocks.md`: `\overline`, `\cdots` and `\ldots` fail.
3. Leave no table cell empty, nor a header cell.
4. Split a table with more than three columns and a long formula: both overflow at 360 px.
5. Add a word to a side of a `matching` that is only a formula.
6. Writing through the shell, use `<<'EOF'`: an unquoted heredoc replaces `$…` and `\`.

## Rules

### German that fits the age

```rule
id: explainer-age-appropriate
scope: archetype:explainer
severity: hint
```

1. Write all texts for learners in German that fits their age, after Wolf Schneider.

### Write only the content

```rule
id: explainer-only-content
scope: archetype:explainer
severity: error
```

1. Write in `src/` only the YAML of app, chapters, pages and `data/`, and files in `images/`, `audio/`, `texts/`, `models/`,
   `datasets/` and `components/`. Any other file fails the build.
2. Leave `src/main.ts`, `index.html`, `e2e/explainer.e2e.ts` and the configuration as generated (`keep-the-preset`).
3. Note what the notation cannot express under "Where I had to guess" in the plan. Never change the runtime or code
   around it.
4. When the build passes and a runtime test still fails, it is a bug of the template: go on as "A check fails" of skill
   `lernapps-cli` says.

### The content validates

```rule
id: explainer-content-valid
scope: archetype:explainer
severity: error
```

1. Use only the fields of the types in the references.
2. Point every link, data file, image and component to something that exists.

