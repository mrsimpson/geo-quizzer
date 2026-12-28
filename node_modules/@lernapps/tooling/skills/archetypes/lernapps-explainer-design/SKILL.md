---
name: lernapps-explainer-design
description: Use in Explore right after choosing the `explainer` archetype, and again in Plan to map the confirmed content - how the content of a lernapps.net explainer maps onto chapters, pages, blocks and exercises.
license: MIT
---

# Designing an explainer

An explainer is chapters of pages. Each page explains one thing and lets learners practise it. Skill `lernapps-explainer`
says how to write them.

1. [coding-agent] Read what the template can do: `node_modules/@lernapps/app-templates/explainer/README.md`.
2. In Explore, map the content.
3. In Plan, read [references/rules.md](references/rules.md), then plan the chapters and pages.

## Map the content

Read [references/map-rules.md](references/map-rules.md) when a finding names one of its rules.

1. Read `explainerFocus` in `https://lernapps.net/apps/map/<subject>.json`:
   - `strand`: the app takes one strand of the map.
   - `competency`: it may instead be a unit app across strands, around one situation.
   - The content fits no strand: `strand: none`, and the app is not on the map.
2. Give each page one competency, one or two lessons of work (`one-competency-per-page`). Split a large one over several
   pages.
3. Order the pages by the `requires` of their competencies (`prerequisites-in-order`). Competencies that build on each
   other form a chapter.
4. For a prerequisite the app does not practise, plan a link to the map or a recap page before the page that needs it. A
   chapter that needs several gets one recap page at its start ("Das brauchst du hier").
5. Note where a page comes before its prerequisite on purpose (`ahead`).
6. Choose the sections of each page by what it teaches, with the same ids across pages (`einstieg`, `beispiel`, `uebung`).
   Content that needs more than two levels of sections is two apps.
7. Put records that several blocks use into a data file, each fact once.

## Plan the chapters and pages

Write into "Content method" of the plan:

1. The guiding question of the app (`explainer-guiding-question`).
2. One line per chapter: what it takes up from the chapter before, its own question, what it adds to the answer.
3. One line per page, in the order learners meet its parts:
   1. Opening: a situation that needs the topic (`explainer-page-goal`), then a find: material in which learners notice
      something themselves. Ask no quiz question about what the page has yet to teach: they can only guess.
   2. Explanation: of exactly that find, once (`explainer-repetition`).
   3. Practice: exercises from easy to hard (`explainer-exercise-progression`); looking, doing and reading alternate.
   4. Close: what learners made or can do now, and what comes next. A chapter ends with a look back.
4. The step of the story on each page, if there is a story (`explainer-story-carries`).
5. Each component, and why no block fits (`prefer-built-in-block`).
6. Rules for the tutor, only if this app needs special ones.
