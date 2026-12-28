---
name: lernapps-explainer-self-assessment
description: Use in Commit of a lernapps.net explainer, once its content and its forms of teaching are final, to add, change or leave out its self-assessment - which exercises it asks and how many. Also when a build problem names selfAssessment.
license: MIT
---

# Self-assessment of an explainer

Before learning, learners may answer some exercises of a chapter without their pages, a few on each step, checked all
together at the end. The result says for each content page whether they probably know it (all right), should look at it
again (at least half) or read it closely.

Each chapter declares its own in its `chapter.yaml`. The build joins them to the one of the app and tells the tutor.

## Decide

1. Give every chapter a self-assessment.
2. Leave it out where no exercise can check what the pages teach (making something, a discussion). If no chapter has one,
   write the reason under "Key decisions" and tell the creator.

## Choose the exercises

1. For each content page, take 2 or 3 exercises that check its competency best; with one alone the page is never
   "known". Leave out a page whose competency no exercise checks.
2. Prefer `generated` or an exercise component, which draw a new task in each run. At least one per page cannot be guessed.
3. If a page has only one that fits, list it twice, provided it draws new tasks.
4. Take only exercises that are clear without their page: no "wie im Beispiel oben", the figure in their own `material`, the
   task of a component inside the component.
5. Never take one of a recap page, nor a `speaking-task`.

## Write it

1. Put 2 to 5 exercises on each step, best 3, in the order of the course.
2. Keep to 3 to 8 per chapter and about 15 to 20 in the app: ten minutes.
3. Name each by its address: `/<chapter>/<page>/#<exercise>`, of the same chapter. After a rename, change it here too.
4. [coding-agent] Add this step to the procedure for a new page in `.agents/skills/app-content/SKILL.md`, or say there why the
   app has no self-assessment.

<!-- schema: self-assessment (written by scripts/schema-refs.ts) -->

```ts
type SelfAssessment = { pages: ({ exercises: (string /* "/<chapter>/<page>/#<id>" */)[] /* 1+ */ })[] /* 1+ */ }
```

<!-- end of schema: self-assessment -->

## Check

1. [coding-agent] Do one run in `npm run dev` at `/einschaetzung/`, and one at `/<chapter>/einschaetzung/?via=tutor`, which ends
   in "Zurück zum Tutor". Look at each exercise as "Choose the exercises" says. Then commit.
