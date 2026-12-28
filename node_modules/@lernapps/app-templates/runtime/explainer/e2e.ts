// The end-to-end tests of the explainer (@lernapps/app-templates/explainer/e2e), run by `lernapps check --pre-push` on
// the built app with its own content, in two parts. explainerTests() tests the app's content, and every app runs it:
// its e2e/explainer.e2e.ts, part of the scaffold, is
//
//   import { explainerTests } from "@lernapps/app-templates/explainer/e2e";
//   explainerTests();
//
// Without JavaScript every page as its content says, in every language; previous and next (at desktop width); the
// app's own components and the checks of its exercise components. explainerRuntimeTests() tests the runtime, the same
// in every app: the exercises of each type, the videos, covering a vocabulary block, the tutor ways, the start page
// (every chapter with every page shown, with and without JavaScript),
// the self-assessments and what is stored. Only this repo runs it, on the template and its fixtures
// (explainer/e2e/runtime.e2e.ts, not in the scaffold). What follows is what the two parts check together.
// What they expect comes from the content in src/ (outline.ts), not from the rendered pages. Without JavaScript, for
// every page in every language: the heading levels follow the nesting (page h1, section h2, subsection h3, a box one
// below its place), every section heading is visible, the number of <math> elements is the number of formulas in the
// content, every figure is visible with its accessible name, every link to an anchor finds it, and the page has its
// language, its alternates in the other languages, a language switch and the archetype marker. Previous and next
// form one chain over all pages, in the order of the lists. At 360 px with JavaScript, in every language, no table
// makes its page wider, and a table wider than its column shows its note and scrolls by the keyboard. Every exercise shows its text in the page's language, and
// every "Lösung" opens and shows the answer the checker accepts. With JavaScript, in German, one exercise of each type
// per page, at 360 px, after which the page does not scroll sideways, whose solution shows only once it is answered: a question of the question types accepts its right answer
// and then shows its solution; it rejects a wrong one with the most specific reason it has, stays open for another
// try, and shows its solution on "Lösung zeigen"; the feedback each time in view with the focus. A generated exercise
// shows, at its deep link ?seed=<n>#<id>, the task of number n (the seed of its table of distinct tasks), its worked tasks hidden;
// it rejects a wrong one (a mistake, with its message), shows its solution on "Lösung zeigen",
// "Neue Aufgabe" changes the task, and the new task accepts its right answer. Each component hydrates without a
// console error, folds a nojs text it keeps, and an exercise component has the explainer's "Prüfen" under it, styled as
// the questions' (it asks for an answer first when there is none), which checks the first accepted and the first rejected example
// of its block, as the component emits them, and gives the feedback, in view with the focus ("Richtig!" goes when the
// answer changes; a wrong answer's feedback stays); at its address ?<id>=<n> it shows "Aufgabe
// Nr. n" and gets the seed of task number n from its table, and "Neue Aufgabe", the arrow beside the number, moves to
// the next number in the address and on the page.
// Without JavaScript, each component's nojs text is visible and not empty, an exercise component's with its task of
// number 1 and the solution folded, and its island hidden. For a tutor: the start page switches an assistant on for
// every page and off again; a content page has "Mit einem KI-Tutor lernen" folded under its title while none is on, and
// once one is, a bar whose button (way A) names the page's tutor page with the page's task numbers alone, which
// answers, or copies that prompt with the tutor page's Markdown; "Keiner" on the start page
// takes the bar and the help away. Way B: the help button
// in the row of "Prüfen" and "Lösung" of a generated exercise, there only while a tutor is on, "Hilfe" before the first
// input and "Warum?" after a wrong one, opens the assistant with one sentence that names the tutor page with the
// page's task numbers and the task, then the wrong input with its try and the app's message word for word, the
// address answering; before the first input with the sentence alone; on a page a tutor opened it copies the task, the
// lines and the tutor page and opens nothing, and once the solution shows it is "Zurück", which copies the result
// line. "Zurück zum Tutor" on a page a tutor opened copies the result line of a generated exercise and of an exercise
// component, with the task number, the try and the input, and the tutor page with the task, which answers.
// Each video shows its title as a link to YouTube, its channel
// and the note on privacy without JavaScript; with JavaScript it requests nothing of another host before a click (every
// such request is blocked), loads the player of youtube-nocookie.com on "Video abspielen", and "Videos immer direkt
// laden" is kept, loads every player directly, and goes when unticked. A self-assessment is offered on the start page
// or its chapter's page with JavaScript only; a run shows its pages one by one, its exercises without "Prüfen" or
// feedback; one with every answer right says each content page asked is known, the others not asked; one without an
// answer says each page asked is to be read, stays on the device across a reload (the offer then names the last
// result), takes the result to the tutor in the address of its tutor page, which answers, and goes on "Ergebnis
// löschen". Opened by a tutor (via=tutor), a run keeps nothing, and its own "Zurück zum Tutor" copies the result with
// the tutor page; a copy for a running chat keeps the tab open, its button says "✓ Kopiert", and a line below it where to paste. The feedback mode, at desktop width: switched on at the end of a page, by ?feedback or on the start
// page, it opens on its help, keeps notes with the marked text across pages and a reload, copies them in the app's
// order, marks a note whose block changed, deletes one and all after a question, and once ended keeps only that its
// help was seen, so that it does not open on the help again.
// No page stores anything on the device before a choice of the learner. The tests run in parallel, with reduced motion; the preset runs
// them at desktop width and at 360 px; `lernapps check` adds axe and the width on the pages it visits.
import { modelTexts } from "./model/texts.ts";
import { expect, test, type APIRequestContext, type Locator, type Page } from "playwright/test";
import {
  missesRight,
  questionId,
  rightAnswer,
  wrongAnswer,
  optionLabel,
  retryReasons,
  type Answer,
  type Question,
} from "../shared/questions/question.ts";
import { answerQuestion, expectFeedbackInView, expectMaterial, giveAnswer } from "../shared/questions/e2e.ts";
import { questionMessagesIn } from "../shared/questions/render.ts";
import { answerShown } from "./result.ts";
import { answerFor, diagnose, questionFor, taskKey } from "./generated/question.ts";
import { fill, plainText, taskText } from "./generated/texts.ts";
import { generate } from "./generated/values.ts";
import { taskSeeds } from "./exercises.ts";
import { message as messageOf } from "./messages.ts";
import { SELECTION_LENGTH, shorten } from "./feedback.ts";
import { ASSESSMENT_TASK_EVENT, nextTaskNumber, taskNumber } from "./tasks.ts";
import {
  outline,
  shownText,
  type AssessmentOutline,
  type ComponentOutline,
  type ExerciseOutline,
  type Outline,
  type PageOutline,
} from "./outline.ts";
import { embedAddress, watchAddress } from "./video.ts";

/** The key a self-assessment's last result is kept under in localStorage: its key with the app's prefix. */
const storedKeys = (page: Page) =>
  page.evaluate(() => Object.keys(localStorage).filter((key) => /:self-assessment(:|$)/.test(key)));

/**
 * One run of the self-assessment `assessment`, from the page that offers it: each of its pages in turn, with the right
 * answer to each exercise when `right`, else none, and its exercises without "Prüfen"; then "Auswerten".
 */
async function runAssessment(page: Page, app: Outline, assessment: AssessmentOutline, right: boolean): Promise<void> {
  await page.goto(`./${assessment.offer}`);
  const offer = page.locator(".explainer-assessment-offer");
  await expect(offer, "offered with JavaScript").toBeVisible();
  await offer.locator(".explainer-assessment-link").click();
  await expect(page.locator(".explainer-assessment-intro")).toBeVisible();
  expect(await storedKeys(page), "nothing kept before a run").toEqual([]);
  await page.locator(".explainer-assessment-begin").click();
  for (let step = 0; step < assessment.steps; step++) {
    const view = page.locator(`.explainer-assessment-step[data-step="${step}"]`);
    await expect(view).toBeVisible();
    await expect(view.locator("h2")).toBeFocused();
    await expect(view.locator(".question-check:visible"), "no exercise is checked alone").toHaveCount(0);
    for (const item of assessment.items.filter((candidate) => candidate.step === step)) {
      if (!right) continue;
      const content = app.pages["de"]?.find((candidate) => candidate.url === item.page);
      const component = content?.components.find((candidate) => candidate.exercise && candidate.id === item.id);
      if (component !== undefined) {
        // an exercise component: the task of its block's accepted example in place of the one drawn, as the
        // self-assessment gives a task, and that answer, as the component emits it; no "Prüfen", no feedback
        const element = view.locator(`[data-key="${item.key}"] .explainer-component`);
        await expect(element, `${item.key}: ${component.name} hydrates`).toHaveAttribute("data-hydrated", "");
        await expect(element.locator(".question-check, .question-feedback, .explainer-task-controls")).toHaveCount(0);
        const example = component.examples?.accepted;
        if (example === undefined) throw new Error(`${component.name}: its block has no accepted example`);
        await element.evaluate(
          (node, [name, seed]) => node.dispatchEvent(new CustomEvent(String(name), { detail: { seed } })),
          [ASSESSMENT_TASK_EVENT, example.seed ?? 1] as const,
        );
        await answerComponent(element, component, example.answer);
        continue;
      }
      const exercise = content?.exercises.find((candidate) => candidate.id === item.id);
      if (exercise === undefined) throw new Error(`${item.page}#${item.id} is not in the outline`);
      if (exercise.kind === "open") {
        await answerOpenTask(view.locator(`[data-key="${item.key}"]`), exercise, exercise.points.length);
        continue;
      }
      if (exercise.kind === "language") {
        await fillLanguageTask(view.locator(`[data-key="${item.key}"]`), exercise, "right");
        continue;
      }
      // a speaking task is no part of a self-assessment: the build stops it
      if (exercise.kind === "speaking") throw new Error(`${item.page}#${item.id} is a speaking task`);
      let question: Question;
      if (exercise.kind === "question") question = { ...exercise.question, id: item.key };
      else {
        const { spec, data, templates } = exercise;
        const n = Number(await view.locator(`[data-key="${item.key}"]`).getAttribute("data-number"));
        const seeds = taskSeeds(spec, data);
        const task = generate(spec, seeds[taskNumber(n, seeds.length) - 1] ?? n, data);
        question = { ...questionFor(spec, task, "de", templates), id: item.key };
      }
      await giveAnswer(page, question, rightAnswer(question));
    }
    const last = step === assessment.steps - 1;
    await view
      .getByRole("button", { name: messageOf("de", last ? "assessmentFinish" : "assessmentNext"), exact: true })
      .click();
  }
  await expect(page.locator(".explainer-assessment-result h2")).toBeFocused();
}

/** The result of a run: each content page with its band, the pages asked as `band`, the others not asked. */
async function expectResult(page: Page, assessment: AssessmentOutline, band: keyof typeof BAND_WORDS): Promise<void> {
  const lines = page.locator(".explainer-assessment-page");
  await expect(lines).toHaveCount(assessment.pages.length);
  for (const [index, item] of assessment.pages.entries()) {
    const line = lines.nth(index);
    await expect(line.locator("a")).toHaveText(item.title);
    await expect(line.locator("strong")).toHaveText(messageOf("de", BAND_WORDS[item.asked === 0 ? "unasked" : band]));
  }
}

const BAND_WORDS = {
  known: "assessmentKnown",
  read: "assessmentRead",
  unasked: "assessmentUnasked",
} as const;

/**
 * `text` without space. A browser's text of a formula has space between its parts ("2 7" for 2⁷) where the content's
 * has none, so texts with formulas are compared without it (in the order of their characters, which is what counts).
 */
const squash = (text: string): string => text.replace(/\s+/g, "");

/** The task number of the deep link the tests open a generated exercise with. */
const SEED = 7;

/**
 * Every exercise of the page shows its text, and each "Lösung" opens and shows the accepted answer: read in one go,
 * before and after a click on each "Lösung".
 */
async function expectExercises(page: Page, item: PageOutline): Promise<void> {
  if (item.exercises.length === 0) return;
  const main = page.locator("main");
  const expected = item.exercises.map((exercise) =>
    exercise.kind === "question"
      ? { id: exercise.id, texts: [shownText(exercise.question.text)], answers: [exercise.answers] }
      : exercise.kind === "speaking"
        ? { id: exercise.id, texts: [exercise.task], answers: [exercise.solutions] }
        : exercise.kind === "open"
          ? { id: exercise.id, texts: [exercise.task], answers: [exercise.solution] }
          : exercise.kind === "language"
            ? { id: exercise.id, texts: [exercise.task], answers: [exercise.solutions] }
            : {
                id: exercise.id,
                texts: exercise.worked.map((worked) => worked.task),
                answers: exercise.worked.map((worked) => [worked.answer]),
              },
  );
  const read = async () =>
    (
      await main.locator(".explainer-exercise").evaluateAll((elements) =>
        elements.map((element) => {
          const fold = (text: string | null) => (text ?? "").replace(/\s+/g, " ").trim();
          const own = element.classList.contains("explainer-question")
            ? [...element.querySelectorAll("legend.question-text")]
            : element.classList.contains("explainer-open-task")
              ? [...element.querySelectorAll(":scope > .explainer-open-task-text")]
              : element.classList.contains("explainer-language-task")
                ? [...element.querySelectorAll(":scope > .explainer-language-text")]
                : element.classList.contains("explainer-speaking-task")
                  ? [...element.querySelectorAll(":scope > .explainer-speaking-text")]
                  : [...element.querySelectorAll(".explainer-worked-task > .explainer-task")];
          const solutions = [...element.querySelectorAll<HTMLDetailsElement>("details.explainer-solution")];
          return {
            id: element.id,
            texts: own.map((text) => fold(text.textContent)),
            // what a learner sees of each "Lösung": nothing while it is closed (innerText shows a lone variable in the
            // italic of mathematics, U+1D43A for G, which the NFKC form of the comparison folds back)
            shown: solutions.map((details) => (details.open ? fold((details as HTMLElement).innerText) : "")),
          };
        }),
      )
    ).map((item) => ({
      ...item,
      texts: item.texts.map(squash),
      shown: item.shown.map((shown) => squash(shown.normalize("NFKC"))),
    }));
  const before = await read();
  expect(
    before.map(({ id, texts }) => ({ id, texts })),
    `${item.url}: each exercise with its text`,
  ).toEqual(expected.map(({ id, texts }) => ({ id, texts: texts.map(squash) })));
  // a click on each summary, as a learner opens a <details> (its own behaviour, no script of the page)
  await main
    .locator(".explainer-exercise details.explainer-solution > summary")
    .evaluateAll((summaries) => summaries.forEach((summary) => (summary as HTMLElement).click()));
  const after = await read();
  for (const [index, exercise] of expected.entries()) {
    exercise.answers.forEach((answers, at) => {
      for (const answer of answers) {
        expect(
          after[index]?.shown[at] ?? "",
          `${item.url}: ${exercise.id}, Lösung ${at + 1} shows ${answer}`,
        ).toContain(squash(answer.normalize("NFKC")));
      }
    });
  }
}

/** Without JavaScript: each component's nojs text is visible, not empty and as in the content; its island is hidden. */
async function expectNojs(page: Page, item: PageOutline): Promise<void> {
  if (item.components.length === 0) return;
  const components = page.locator("main .explainer-component");
  await expect(components, `${item.url}: one island per component`).toHaveCount(item.components.length);
  for (const [index, component] of item.components.entries()) {
    const element = components.nth(index);
    const nojs = element.locator(":scope > .explainer-nojs");
    await expect(nojs, `${item.url}: the nojs text of ${component.name}`).toBeVisible();
    expect((await nojs.innerText()).trim(), `${item.url}: the nojs text of ${component.name}`).not.toBe("");
    if (component.nojs !== "") await expect(nojs).toContainText(component.nojs);
    if (component.exercise) {
      // the task of number 1, as the component's describe states it, with its solution folded
      await expect(nojs.locator(".explainer-task-number"), `${item.url}: ${component.name}, task 1`).toHaveText(
        messageOf(item.lang, "taskNumber", { n: "1" }),
      );
      await expect(nojs.locator("details.explainer-solution")).not.toHaveAttribute("open");
    }
    await expect(element.locator(".explainer-island")).toBeHidden();
    await expect(element.locator(".question-actions"), "no Prüfen without JavaScript").toBeHidden();
    await expect(element.locator(":scope > .explainer-task-controls")).toBeHidden();
  }
}

/** Without JavaScript: each video shows its title as the link to YouTube, its channel and the note; no player. */
async function expectVideos(page: Page, item: PageOutline): Promise<void> {
  if (item.videos.length === 0) return;
  const videos = page.locator("main figure.explainer-video");
  await expect(videos, `${item.url}: one figure per video`).toHaveCount(item.videos.length);
  for (const [index, video] of item.videos.entries()) {
    const figure = videos.nth(index);
    const link = figure.getByRole("link", { name: video.title, exact: true });
    await expect(link, `${item.url}: the video "${video.title}" as a link`).toBeVisible();
    await expect(link).toHaveAttribute("href", watchAddress(video.youtube));
    await expect(figure.locator(".explainer-video-channel")).toHaveText(
      messageOf(item.lang, "videoChannel", { channel: video.channel }),
    );
    await expect(figure.locator(".explainer-video-note")).toHaveText(messageOf(item.lang, "videoNote"));
    await expect(figure.locator(".explainer-video-controls"), "no button without JavaScript").toBeHidden();
  }
  await expect(page.locator("iframe"), `${item.url}: no player without JavaScript`).toHaveCount(0);
}

/**
 * Without JavaScript: each vocabulary block is its whole table, a row per word, the middle column only when it has
 * one, the tables of forms folded; the buttons to cover a column hidden.
 */
async function expectVocabularies(page: Page, item: PageOutline): Promise<void> {
  if (item.vocabularies.length === 0) return;
  const blocks = page.locator("main .explainer-vocabulary");
  await expect(blocks, `${item.url}: one table per vocabulary block`).toHaveCount(item.vocabularies.length);
  for (const [index, vocabulary] of item.vocabularies.entries()) {
    const block = blocks.nth(index);
    await expect(block.locator("tr.explainer-vocabulary-entry"), "a row per word").toHaveCount(vocabulary.entries);
    await expect(block.locator(".explainer-vocabulary-scroll > table > thead th"), "the columns").toHaveCount(
      vocabulary.middle ? 3 : 2,
    );
    await expect(block.locator("details.explainer-vocabulary-forms"), "the forms, folded").toHaveCount(
      vocabulary.forms,
    );
    await expect(block.locator("details.explainer-vocabulary-forms[open]")).toHaveCount(0);
    await expect(block.locator(".explainer-vocabulary-tools"), "no buttons without JavaScript").toBeHidden();
  }
}

/** Expands all sections when the page's section stepper is active, so block-level checks can reach every section. */
async function showAllSections(page: Page): Promise<void> {
  const button = page.locator("main .explainer-stepper-all");
  if (
    (await button.count()) > 0 &&
    (await button.isVisible()) &&
    (await button.getAttribute("aria-pressed")) === "false"
  ) {
    await button.click();
  }
}

/**
 * With JavaScript: each self-test shows its options as buttons and hides the folded answer; the arrow keys answer
 * nothing, a pick (Enter) says whether it was right and why, and another pick replaces that feedback.
 */
async function checkSelfTests(page: Page, item: PageOutline): Promise<void> {
  await page.goto(`./${item.url}`);
  await showAllSections(page);
  const blocks = page.locator("main .explainer-selftest");
  await expect(blocks, `${item.url}: one block per self-test`).toHaveCount(item.selfTests.length);
  for (const [index, selfTest] of item.selfTests.entries()) {
    const block = blocks.nth(index);
    const picks = block.locator(".explainer-selftest-pick");
    await expect(picks, "an option is a button each").toHaveCount(selfTest.options);
    await expect(picks.first()).toBeVisible();
    await expect(
      block.locator(".explainer-selftest-answer"),
      "the folded answer is for readers without JavaScript",
    ).toBeHidden();
    const feedback = block.locator(".explainer-selftest-feedback");
    await picks.first().focus();
    await page.keyboard.press("ArrowDown");
    await expect(feedback, "an arrow key answers nothing").toHaveText("");
    await page.keyboard.press("Enter");
    await expect(feedback, "a pick gives feedback with the reason").not.toHaveText("");
    await expect(picks.first()).toHaveAttribute("aria-pressed", "true");
    const box = await picks.first().boundingBox();
    expect(box?.height ?? 0, "an option is at least 44 px high").toBeGreaterThanOrEqual(44);
  }
}

/**
 * With JavaScript: the first vocabulary block of a page covers the words of one language and uncovers each on its
 * own, switches to the other language, and uncovers all when its button is pressed again.
 */
async function checkVocabulary(page: Page, item: PageOutline): Promise<void> {
  const [first] = item.vocabularies;
  if (first === undefined) return;
  await page.goto(`./${item.url}`);
  await showAllSections(page);
  const block = page.locator("main .explainer-vocabulary").first();
  const target = block.locator('.explainer-vocabulary-cover[data-side="target"]');
  const source = block.locator('.explainer-vocabulary-cover[data-side="source"]');
  const reveals = block.locator(".explainer-vocabulary-reveal");
  await expect(target, "the buttons show").toBeVisible();
  await target.click();
  await expect(target).toHaveAttribute("aria-pressed", "true");
  await expect(reveals, "a button per covered word").toHaveCount(first.entries);
  const word = block.locator('[data-side="target"][data-row="1"] .explainer-vocabulary-word');
  await expect(word, "the word is covered").toBeHidden();
  await reveals.first().click();
  await expect(word, "uncovered on its own").toBeVisible();
  await expect(reveals).toHaveCount(first.entries - 1);
  await source.click();
  await expect(source).toHaveAttribute("aria-pressed", "true");
  await expect(target).toHaveAttribute("aria-pressed", "false");
  await expect(word, "the other language covered instead").toBeVisible();
  await expect(block.locator('[data-side="source"][data-row="1"] > span'), "its words are covered").toBeHidden();
  await expect(reveals).toHaveCount(first.entries);
  await source.click();
  await expect(source).toHaveAttribute("aria-pressed", "false");
  await expect(reveals, "pressed again, every word shows").toHaveCount(0);
}

/** Whether `url` is of YouTube or Google: a player, a thumbnail, a script or a beacon of theirs. */
const ofYoutubeOrGoogle = (url: string): boolean =>
  /(^|\.)(youtube[a-z-]*\.com|youtu\.be|ytimg\.com|google[a-z-]*\.com|gstatic\.com|ggpht\.com|doubleclick\.net)$/.test(
    new URL(url).hostname,
  );

/**
 * With JavaScript: the audio files of a page are not requested before the learner plays one (`preload="none"`), each
 * has the tempo buttons, and a button sets the tempo of every player of the page, keeping the pitch; the file is served
 * as audio with byte ranges, so that a player can jump in it.
 */
async function checkAudio(page: Page, item: PageOutline): Promise<void> {
  const requested: string[] = [];
  page.on("request", (request) => {
    if (/\/audio\/[^/]+\.mp3$/.test(new URL(request.url()).pathname)) requested.push(request.url());
  });
  await page.goto(`./${item.url}`);
  await showAllSections(page);
  await page.waitForLoadState("networkidle");
  const players = page.locator("main .explainer-audio audio:visible");
  await expect(players, `${item.url}: one player per audio prompt`).toHaveCount(item.audio.length);
  expect(requested, `${item.url}: no audio file is requested before a click`).toEqual([]);
  // the browser's own control has a tempo menu (Chrome's, Safari's): no buttons beside it. A tempo set in the control becomes the page's tempo, every
  // player follows it, and playing does not set it back.
  await expect(
    page.locator("main .explainer-audio-speed:visible"),
    "no buttons where the control has a tempo menu",
  ).toHaveCount(0);
  await players.first().evaluate((audio: HTMLAudioElement) => {
    audio.playbackRate = 1.25;
  });
  for (const index of item.audio.keys()) {
    await expect
      .poll(
        () => players.nth(index).evaluate((audio: HTMLAudioElement) => audio.playbackRate),
        `player ${index} follows`,
      )
      .toBe(1.25);
  }
  await expect(page.locator("main .explainer-audio-speed button[data-speed='1.25']").first()).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await players.first().evaluate((audio: HTMLAudioElement) => {
    audio.playbackRate = 0.5;
  });
  await expect(page.locator("main .explainer-audio-speed button[aria-pressed=true]"), "no button has 0.5").toHaveCount(
    0,
  );
  await players.first().evaluate((audio: HTMLAudioElement) => audio.dispatchEvent(new Event("play")));
  expect(
    await players.first().evaluate((audio: HTMLAudioElement) => audio.playbackRate),
    "playing keeps the tempo",
  ).toBe(0.5);
  // the label of an AI voice is small and says what it is on hover and for a screen reader
  const label = page.locator("main .explainer-audio .explainer-ai-voice:visible").first();
  await expect(label).toHaveText(/^(KI|AI)$/);
  await expect(label).toHaveAttribute("aria-label", /Modell .*Lizenz/);
  // what it says shows at once on hover, in the page's own tooltip, and not before
  const tooltip = () =>
    label.evaluate((element) => {
      const style = getComputedStyle(element, "::after");
      return { shown: style.visibility === "visible" && style.opacity === "1", text: style.content };
    });
  expect((await tooltip()).shown, "no tooltip before the hover").toBe(false);
  await label.hover();
  const hovered = await tooltip();
  expect(hovered.shown, "the tooltip shows on hover").toBe(true);
  expect(hovered.text, "and says the model and the licence").toMatch(/Modell .*Lizenz/);
  await page.mouse.move(0, 0);
  await label.focus();
  expect((await tooltip()).shown, "and on focus, which a tap gives").toBe(true);
  // the file itself: audio, with a range
  const src = await players.first().evaluate((audio: HTMLAudioElement) => audio.src);
  const answer = await page.request.get(src, { headers: { range: "bytes=0-99" } });
  expect(answer.headers()["content-type"], src).toBe("audio/mpeg");
  expect([200, 206], `${src} answers a range request`).toContain(answer.status());
}

/**
 * Where the browser's control has no tempo menu (an iPhone or an iPad: here an iPhone agent), the tempo buttons show in the
 * player's box, below the control, press the tempo, and set it for every player of the page, keeping the pitch.
 */
async function checkTempoButtons(page: Page, item: PageOutline): Promise<void> {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "userAgent", {
      get: () =>
        "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1",
    });
  });
  await page.goto(`./${item.url}`);
  const players = page.locator("main .explainer-audio audio:visible");
  await expect(players).toHaveCount(item.audio.length);
  const speed = page.locator("main .explainer-audio-speed:visible").first();
  await expect(speed, "the tempo buttons show where the control has no tempo menu").toBeVisible();
  const slow = speed.getByRole("button", { name: /^0[.,]75×$/ });
  await slow.click();
  await expect(slow, "the chosen tempo is pressed").toHaveAttribute("aria-pressed", "true");
  await expect(speed.getByRole("button", { name: /^1×$/ })).toHaveAttribute("aria-pressed", "false");
  for (const index of item.audio.keys()) {
    const player = players.nth(index);
    expect(await player.evaluate((audio: HTMLAudioElement) => audio.playbackRate), `${item.url}: player ${index}`).toBe(
      0.75,
    );
    expect(await player.evaluate((audio: HTMLAudioElement) => audio.preservesPitch), "the pitch is kept").toBe(true);
  }
  // one box: the control, the buttons and the label are in it, the buttons below the control
  const box = players.first().locator("xpath=ancestor::*[contains(@class,'explainer-audio')][1]");
  const frame = await box.boundingBox();
  const player = await players.first().boundingBox();
  const buttons = await speed.boundingBox();
  if (frame === null || player === null || buttons === null) throw new Error("no box");
  expect(player.y, "the control is in the box").toBeGreaterThanOrEqual(frame.y);
  expect(buttons.y, "the buttons are below the control").toBeGreaterThanOrEqual(player.y + player.height - 1);
  expect(buttons.y + buttons.height, "and in the box").toBeLessThanOrEqual(frame.y + frame.height + 1);
  expect(buttons.x + buttons.width, "within its width").toBeLessThanOrEqual(frame.x + frame.width + 1);
}

/**
 * With JavaScript: a speaking task records with the microphone (a tone from the page's own audio context in the test), plays the original,
 * the recording or both, and counts the ratings: all "sounds the same" is right, a mix is partly right, all "again"
 * is wrong. Nothing leaves the browser: no request that sends something, none to another host, nothing stored.
 */
async function checkSpeaking(
  page: Page,
  item: PageOutline,
  task: PageOutline["speaking"][number],
  origin: string,
): Promise<void> {
  const requests: { url: string; method: string }[] = [];
  page.on("request", (request) => requests.push({ url: request.url(), method: request.method() }));
  // a microphone of the page's own: a tone, as a stream the browser's recorder takes like a real one
  await page.addInitScript(() => {
    navigator.mediaDevices.getUserMedia = async () => {
      const context = new AudioContext();
      await context.resume();
      const oscillator = context.createOscillator();
      const destination = context.createMediaStreamDestination();
      oscillator.connect(destination);
      oscillator.start();
      return destination.stream;
    };
  });
  await page.goto(`./${item.url}`);
  await showAllSections(page);
  const view = page.locator(`[id="${task.id}"]`);
  const live = view.locator(".explainer-speaking-live");
  await expect(live, `${task.id}: the live task shows with JavaScript`).toBeVisible();
  await expect(view.locator(".explainer-speaking-static"), "the static list goes").toBeHidden();
  await expect(live.locator(".explainer-speaking-privacy")).toHaveText(messageOf("de", "speakPrivacy"));
  const rows = live.locator(".explainer-speaking-item");
  await expect(rows).toHaveCount(task.items.length);
  await expect(live.locator(".explainer-speaking-rate:visible"), "no rating before a recording").toHaveCount(0);
  const rate = (row: Locator, key: "speakSame" | "speakBumpy" | "speakAgain") =>
    row.getByLabel(messageOf("de", key), { exact: true }).check();
  const result = live.locator(".explainer-speaking-result");
  for (const index of task.items.keys()) {
    const row = rows.nth(index);
    await row.getByRole("button", { name: messageOf("de", "speakRecord"), exact: true }).click();
    await expect(row.locator(".explainer-speaking-status")).toHaveText(messageOf("de", "speakRecording"));
    await page.waitForTimeout(800);
    await row.getByRole("button", { name: messageOf("de", "speakStop"), exact: true }).click();
    await expect(row.locator(".explainer-speaking-mine audio"), "the recording plays from memory").toHaveAttribute(
      "src",
      /^blob:/,
    );
    await expect(row.getByRole("button", { name: messageOf("de", "speakRerecord"), exact: true })).toBeVisible();
    await expect(row.locator(".explainer-speaking-rate")).toBeVisible();
    for (const key of ["speakOriginal", "speakMine", "speakBoth"] as const) {
      await row
        .locator(".explainer-speaking-compare")
        .getByRole("button", { name: messageOf("de", key), exact: true })
        .click();
    }
    await rate(row, "speakSame");
    if (index < task.items.length - 1) await expect(result, "no result before every sentence is rated").toHaveText("");
  }
  await expect(result).toHaveText(messageOf("de", "speakAllRight"));
  await rate(rows.first(), "speakBumpy");
  await expect(result).toHaveText(messageOf("de", "speakSomeRight"));
  for (const index of task.items.keys()) await rate(rows.nth(index), "speakAgain");
  await expect(result).toHaveText(messageOf("de", "speakWrong"));
  expect(
    requests.filter((request) => request.method !== "GET"),
    `${task.id}: nothing is sent`,
  ).toEqual([]);
  expect(
    requests.filter((request) => !request.url.startsWith(origin) && !/^(blob|data):/.test(request.url)),
    `${task.id}: nothing is requested from another host`,
  ).toEqual([]);
  expect(
    (await page.evaluate(() => [...Object.keys(localStorage), ...Object.keys(sessionStorage)])).filter(
      (key) => !/^lernapps:[^:]+:read$/.test(key),
    ),
    `${task.id}: the recording is stored nowhere`,
  ).toEqual([]);
}

/** Without a microphone (the browser refuses it): the learner is told, says it aloud, and can still rate. */
async function checkSpeakingWithoutMicrophone(
  page: Page,
  item: PageOutline,
  task: PageOutline["speaking"][number],
): Promise<void> {
  await page.addInitScript(() => {
    navigator.mediaDevices.getUserMedia = () => Promise.reject(new DOMException("refused", "NotAllowedError"));
  });
  await page.goto(`./${item.url}`);
  await showAllSections(page);
  const row = page.locator(`[id="${task.id}"] .explainer-speaking-item`).first();
  await row.getByRole("button", { name: messageOf("de", "speakRecord"), exact: true }).click();
  await expect(row.locator(".explainer-speaking-nomic")).toContainText(messageOf("de", "speakNoMic"));
  await expect(row.locator(".explainer-speaking-rate"), "no rating before the learner says so").toBeHidden();
  await row.getByRole("button", { name: messageOf("de", "speakSpoken"), exact: true }).click();
  await expect(row.locator(".explainer-speaking-rate")).toBeVisible();
}

/**
 * With JavaScript: the videos of a page load nothing of another host before a click (every such request is blocked and
 * recorded); "Video abspielen" puts the player of youtube-nocookie.com, named by the video's title, into its figure
 * and stores nothing; "Videos immer direkt laden" is kept on the device, loads every player without the click from
 * then on, and goes when the learner unticks it.
 */
/**
 * The 3D models of a page (dec-labelled-figure-3d): before the click the figure is its image and nothing of the model or
 * its library loads; the button says the size; the click shows the model, which turns with the keys and the buttons,
 * hides a part with its eye (its marker goes), and "Zurücksetzen" brings back the first view and every part.
 */
async function checkModels(page: Page, item: PageOutline): Promise<void> {
  const requested: string[] = [];
  page.on("request", (request) => requested.push(new URL(request.url()).pathname));
  await page.goto(`./${item.url}`);
  await showAllSections(page);
  const figures = page.locator("main figure[data-model]:not(.question-material *)");
  await expect(figures, `${item.url}: one offer per model`).toHaveCount(item.models.length);
  const figure = figures.first();
  const load = figure.locator(".block-model-load");
  await expect(load, "the offer to load shows").toBeVisible();
  await expect(load, "it says the size the click loads").toContainText(/\d+(,\d)? (kB|MB)/);
  await page.waitForLoadState("networkidle");
  expect(
    requested.filter((path) => path.endsWith(".glb")),
    `${item.url}: no model before a click`,
  ).toEqual([]);
  await expect(figure.locator("canvas"), "no model before a click").toHaveCount(0);
  // the offer is under the image: it covers no marker and no credit; the image is at most 70 % of the window high
  const stage = figure.locator(".block-labelled-image");
  const below = async (what: string) => {
    const [image, button] = await Promise.all([stage.boundingBox(), load.boundingBox()]);
    expect(button?.y ?? 0, `${what} is under the image`).toBeGreaterThanOrEqual(
      (image?.y ?? 0) + (image?.height ?? 0) - 1,
    );
  };
  await below("the offer to load");
  const high = async (what: string) => {
    const window = page.viewportSize()?.height ?? 0;
    expect((await stage.boundingBox())?.height ?? 0, `${what}: at most 70 % of the window high`).toBeLessThanOrEqual(
      window * 0.7 + 1,
    );
  };
  await high("the image");
  await load.click();
  await expect(figure, "the model shows after the click").toHaveAttribute("data-model-state", /live|no-webgl/);
  if ((await figure.getAttribute("data-model-state")) === "no-webgl") {
    await expect(figure.locator(".block-model-note"), "without WebGL the figure says so").toBeVisible();
    await expect(figure.locator("img"), "and keeps its image").toBeVisible();
    return;
  }
  expect(
    requested.filter((path) => path.endsWith(".glb")),
    "the model, from the app's own origin",
  ).toHaveLength(1);
  const canvas = figure.locator("canvas");
  await expect(canvas, "the model takes the focus").toBeFocused();
  await expect(figure.locator("img"), "in place of the image").toBeHidden();
  await high("the model");
  // no two markers on the model cover each other in the first view
  const centres = await figure.locator(".block-marker[data-node]:visible").evaluateAll((markers) =>
    markers.map((marker) => {
      const box = marker.getBoundingClientRect();
      return { x: box.x + box.width / 2, y: box.y + box.height / 2, size: box.width };
    }),
  );
  for (const [index, one] of centres.entries()) {
    for (const other of centres.slice(index + 1)) {
      expect(Math.hypot(one.x - other.x, one.y - other.y), "two markers apart").toBeGreaterThanOrEqual(
        Math.min(one.size, other.size) * 0.9,
      );
    }
  }
  const first = await figure.getAttribute("data-view");
  await page.keyboard.press("ArrowRight");
  await expect(figure, "an arrow key turns it").not.toHaveAttribute("data-view", first ?? "");
  await page.keyboard.press("+");
  const turned = await figure.getAttribute("data-view");
  await figure.getByRole("button", { name: modelTexts("de").modelLeft }).click();
  await expect(figure, "a button turns it").not.toHaveAttribute("data-view", turned ?? "");
  // a part hidden: its eye pressed off, its marker gone
  const [node] = item.models[0]?.nodes ?? [];
  if (node !== undefined) {
    const eye = figure.locator(`.block-legend li[data-node="${node}"] .block-model-eye`);
    if ((await eye.count()) > 0) {
      await expect(eye).toHaveAttribute("aria-pressed", "true");
      await eye.click();
      await expect(eye, "the eye hides its part").toHaveAttribute("aria-pressed", "false");
      await expect(figure.locator(`.block-marker[data-node="${node}"]`), "its marker goes").toBeHidden();
    }
  }
  // to the drawing and back: nothing loads again, the view and the hidden part stay
  const view = await figure.getAttribute("data-view");
  const loaded = requested.filter((path) => path.endsWith(".glb")).length;
  const toggle = figure.getByRole("button", { name: modelTexts("de").modelShowDrawing });
  await toggle.click();
  await expect(figure, "the drawing again").toHaveAttribute("data-model-state", "drawing");
  await expect(figure.locator("img"), "its image").toBeVisible();
  await expect(figure.locator("canvas"), "in the model's place").toBeHidden();
  const back = figure.getByRole("button", { name: modelTexts("de").modelShowModel });
  await expect(back, "the focus stays on the switch").toBeFocused();
  await back.click();
  await expect(figure, "the model again").toHaveAttribute("data-model-state", "live");
  await expect(figure, "in the view it had").toHaveAttribute("data-view", view ?? "");
  if (
    node !== undefined &&
    (await figure.locator(`.block-legend li[data-node="${node}"] .block-model-eye`).count()) > 0
  ) {
    await expect(
      figure.locator(`.block-legend li[data-node="${node}"] .block-model-eye`),
      "the hidden part stays hidden",
    ).toHaveAttribute("aria-pressed", "false");
  }
  expect(
    requested.filter((path) => path.endsWith(".glb")),
    "the model is not loaded again",
  ).toHaveLength(loaded);
  await figure.getByRole("button", { name: modelTexts("de").modelReset }).click();
  await expect(figure, "Zurücksetzen: the first view").toHaveAttribute("data-view", first ?? "");
  await expect(figure.locator('.block-model-eye[aria-pressed="false"]'), "and every part again").toHaveCount(0);
  await expect(figure.locator(".block-marker-off")).toHaveCount(0);
}

async function checkVideos(page: Page, item: PageOutline, origin: string): Promise<void> {
  const requested: string[] = [];
  await page.route(
    (url) => url.origin !== origin,
    async (route) => {
      requested.push(route.request().url());
      await route.abort("blockedbyclient");
    },
  );
  const stored = () =>
    page
      .evaluate(() => [...Object.keys(localStorage), ...Object.keys(sessionStorage)])
      .then((keys) => keys.filter((key) => !/^lernapps:[^:]+:read$/.test(key)));
  await page.goto(`./${item.url}`);
  await showAllSections(page);
  const videos = page.locator("main figure.explainer-video");
  const [first] = item.videos;
  if (first === undefined) return;
  await expect(videos.first().locator(".explainer-video-controls"), "the controls show").toBeVisible();
  await page.waitForLoadState("networkidle");
  expect(requested, `${item.url}: no request to another host before a click`).toEqual([]);
  await expect(page.locator("iframe"), "no player before a click").toHaveCount(0);
  // the click: the player of the first video, from youtube-nocookie.com, starting at once
  await videos
    .first()
    .getByRole("button", { name: messageOf("de", "videoPlay") })
    .click();
  const player = videos.first().locator("iframe");
  await expect(player).toHaveAttribute("src", embedAddress(first.youtube, true));
  await expect(player).toHaveAttribute("title", first.title);
  await expect(player).toBeFocused();
  await expect(videos.first().locator(".explainer-video-play"), "the button goes").toHaveCount(0);
  await expect
    .poll(() => requested.filter(ofYoutubeOrGoogle), "the player loads after the click")
    .toContain(embedAddress(first.youtube, true));
  expect(new Set(requested.map((url) => new URL(url).hostname)), "only the player's host").toEqual(
    new Set(["www.youtube-nocookie.com"]),
  );
  await expect(page.locator("iframe"), "only the clicked video").toHaveCount(1);
  expect(await stored(), "a click on the button stores nothing").toEqual([]);
  // "Videos immer direkt laden": kept, and every player loads without the click
  const always = page.getByRole("checkbox", { name: messageOf("de", "videoAlways") });
  await always.first().check();
  expect(await stored(), "the choice is kept").toHaveLength(1);
  await page.reload();
  await showAllSections(page);
  await expect(page.locator("main figure.explainer-video iframe"), "every player, without a click").toHaveCount(
    item.videos.length,
  );
  for (const [index, video] of item.videos.entries()) {
    await expect(videos.nth(index).locator("iframe")).toHaveAttribute("src", embedAddress(video.youtube, false));
  }
  for (const box of await always.all()) await expect(box).toBeChecked();
  // unticked: nothing is kept, and the next visit waits for the click again
  await always.first().uncheck();
  for (const box of await always.all()) await expect(box).not.toBeChecked();
  expect(await stored(), "the choice goes").toEqual([]);
  requested.length = 0;
  await page.reload();
  await showAllSections(page);
  await expect(videos.first().locator(".explainer-video-play")).toBeVisible();
  await expect(page.locator("iframe")).toHaveCount(0);
  expect(requested, `${item.url}: again no request before a click`).toEqual([]);
}

/** With JavaScript: each component hydrates without a console error; an exercise's "Prüfen" checks its answer. */
async function checkComponents(page: Page, item: PageOutline): Promise<void> {
  const errors: string[] = [];
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text());
  });
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto(`./${item.url}`);
  await showAllSections(page);
  const components = page.locator("main .explainer-component");
  for (const [index, component] of item.components.entries()) {
    const element = components.nth(index);
    await expect(element, `${item.url}: ${component.name} hydrates`).toHaveAttribute("data-hydrated", "");
    await expect(element.locator(".explainer-island")).toBeVisible();
    const nojs = element.locator(":scope > .explainer-nojs");
    if (component.caption) {
      // the nojs text stays as a text description, folded: its summary shows, one click opens it
      const details = nojs.locator(":scope > details");
      await expect(details.locator(":scope > summary"), "the nojs text folds").toHaveText(
        messageOf("de", "textDescription"),
      );
      await expect(details).not.toHaveAttribute("open");
    } else await expect(nojs, "the component replaces its nojs text").toBeHidden();
    if (component.engine === "sql") {
      // the engine and its checks once per page, at its first SQL field; each other field its own markup
      const first = item.components.findIndex((one) => one.engine === "sql") === index;
      await checkSqlComponent(page, item, index, component.name, component.exercise, first);
      await page.goto(`./${item.url}`);
      await expect(element).toHaveAttribute("data-hydrated", "");
    }
    if (component.block === "spreadsheet") {
      await checkSpreadsheetComponent(page, item, index, component.name, component.exercise);
      await page.goto(`./${item.url}`);
      await showAllSections(page);
      await expect(element).toHaveAttribute("data-hydrated", "");
    }
    if (component.block === "annotated-text") {
      await checkAnnotatedTextComponent(page, item, index, component.name, component.exercise);
      await page.goto(`./${item.url}`);
      await showAllSections(page);
      await expect(element).toHaveAttribute("data-hydrated", "");
    }
    if (!component.exercise) continue;
    // a card with the label of an exercise, as every exercise has
    await expect(element.locator(":scope > .explainer-exercise-label")).toHaveText(messageOf("de", "exerciseLabel"));
    // "Prüfen" under it, drawn by the explainer, looks like that of the questions: filled with the accent and at
    // least 44 px high; disabled until the component emits an answer
    const check = element.locator(":scope > form.explainer-component-form > .question-actions .question-check");
    await expect(check, `${component.name}: "Prüfen" under it`).toHaveText(questionMessagesIn("de").check);
    const look = await check.evaluate((node) => {
      const style = getComputedStyle(node);
      const accent = getComputedStyle(document.documentElement).getPropertyValue("--page-accent").trim();
      const probe = document.createElement("span");
      probe.style.color = accent;
      document.body.append(probe);
      const filled = getComputedStyle(probe).color;
      probe.remove();
      return { height: node.getBoundingClientRect().height, background: style.backgroundColor, filled };
    });
    expect(look.height, `${component.name}: "Prüfen" is at least 44 px high`).toBeGreaterThanOrEqual(44);
    expect(look.background, `${component.name}: "Prüfen" is filled with the accent`).toBe(look.filled);
    // as in the questions, "Prüfen" is there without an answer and then says to answer first: in the words of the
    // logic's unanswered, else the explainer's, as the build wrote them
    await expect(check, `${component.name}: "Prüfen" shows before an answer`).toBeEnabled();
    await check.click();
    const unanswered = element.locator(":scope > .question-feedback");
    const asked = (await unanswered.getAttribute("data-incomplete")) ?? "";
    expect(asked.trim(), `${component.name}: a text for "Prüfen" without an answer`).not.toBe("");
    await expect(unanswered, `${component.name}: "Prüfen" without an answer asks for one`).toHaveText(asked);
    // the block's examples, as the component emits them: "Prüfen" checks each with the logic module, one feedback, in
    // view with the focus, and waits for the next answer
    const feedback = element.locator(":scope > .question-feedback");
    for (const kind of ["accepted", "rejected"] as const) {
      const example = component.examples?.[kind];
      if (example === undefined) continue;
      // each example on a fresh page, no solution shown yet: the page without a task number in its address, then
      // the example's (the same address again would only move to its anchor)
      await page.goto(`./${item.url}`);
      await showAllSections(page);
      await expect(element).toHaveAttribute("data-hydrated", "");
      await showSeed(page, component, example.seed);
      await answerComponent(element, component, example.answer);
      await expect(check).toBeEnabled();
      await check.click();
      await expect(feedback, `${component.name}: the feedback on the ${kind} example`).toHaveText(
        new RegExp(
          `^${questionMessagesIn("de")[kind === "accepted" ? "right" : "wrong"].replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}`,
        ),
      );
      await expect(feedback).toBeFocused();
      await expect(feedback).toBeInViewport();
      await expect(check, `${component.name}: "Prüfen" waits for another answer`).toBeDisabled();
      await expect(element.locator(".question-feedback"), "one feedback").toHaveCount(1);
      const said = await feedback.textContent();
      // the solution of the task shown, as its describe states it: after the right answer at once, after a wrong one
      // on "Lösung zeigen", with the focus (#209)
      const solution = element.locator(":scope > .explainer-component-solution");
      const solve = element.locator(":scope > form .question-solve");
      if (kind === "rejected") {
        await expect(solution, `${component.name}: no solution after a wrong answer`).toBeHidden();
        await expect(solve, `${component.name}: "Lösung zeigen" after a wrong answer`).toHaveText(
          questionMessagesIn("de").showSolution,
        );
        await solve.click();
        await expect(solution).toBeFocused();
        await expect(solve).toBeHidden();
      }
      await expect(solution, `${component.name}: the solution after the ${kind} example`).toBeVisible();
      expect((await solution.locator(".explainer-component-solution-text").textContent())?.trim()).not.toBe("");
      // the answer changes: "Prüfen" is ready again; "Richtig!" and the solution go, as they held only for the answer
      // checked, and a wrong answer's feedback stays, as the hint to correct it, with "Lösung zeigen" again
      await answerComponent(element, component, example.answer);
      await expect(check, `${component.name}: "Prüfen" is ready for the changed answer`).toBeEnabled();
      await expect(solution, `${component.name}: the solution goes once the answer changes`).toBeHidden();
      if (kind === "accepted") {
        await expect(feedback, `${component.name}: "Richtig!" goes once the answer changes`).toHaveText("");
        await expect(solve, `${component.name}: no "Lösung zeigen" without a wrong answer`).toBeHidden();
      } else {
        await expect(feedback, `${component.name}: the reason stays while the answer changes`).toHaveText(said ?? "");
        await expect(solve, `${component.name}: "Lösung zeigen" again after the change`).toBeVisible();
      }
      // checked again, the feedback and the solution of that answer show again
      await check.click();
      await expect(feedback).toBeFocused();
      if (kind === "accepted")
        await expect(solution, `${component.name}: the solution after checking again`).toBeVisible();
      // the component's own "Zurücksetzen" (it emits reset): nothing of the last check is left, not even the reason
      if (kind === "rejected") {
        await element.evaluate(emitReset);
        await expect(feedback, `${component.name}: the reason goes on reset`).toHaveText("");
        await expect(solve, `${component.name}: no "Lösung zeigen" after reset`).toBeHidden();
        await expect(solution, `${component.name}: no solution after reset`).toBeHidden();
        await expect(check, `${component.name}: "Prüfen" is ready after reset`).toBeEnabled();
      }
    }
    await checkTaskNumber(page, item, component);
    await showAllSections(page);
  }
  expect(errors, `${item.url}: no console error`).toEqual([]);
}

/**
 * Gives `answer` to the exercise component in `element` as a learner does: an SQL exercise's query typed and run (it
 * emits the query with its results), any other emitted as the component itself emits it.
 */
async function answerComponent(
  element: Locator,
  component: ComponentOutline | undefined,
  answer: unknown,
): Promise<void> {
  if (component?.engine !== "sql" || typeof answer !== "string") {
    await element.evaluate(emitAnswer, answer);
    return;
  }
  const query = element.locator(".explainer-sql");
  const before = Number(await query.getAttribute("data-runs"));
  await element.locator(".explainer-sql-input").fill(answer);
  await element.locator(".explainer-sql-run").click();
  await expect(query, `${component.name}: the query ran`).toHaveAttribute("data-runs", String(before + 1), {
    timeout: 30_000,
  });
}

/**
 * With JavaScript, an SQL component (dec-vetted-engine): nothing of the engine loads with the page, and its size is
 * said before the first run; the first run loads it from the app's own origin and shows the result as a table with
 * its caption; a query with an error says so with the engine's message, also when it is run with Ctrl+Enter; a query
 * that would read from another host fails and sends no request.
 */
async function checkSqlComponent(
  page: Page,
  item: PageOutline,
  index: number,
  name: string,
  exercise: boolean,
  first = true,
): Promise<void> {
  const requests: string[] = [];
  page.on("request", (request) => requests.push(request.url()));
  await page.goto(`./${item.url}`);
  const element = page.locator("main .explainer-component").nth(index);
  await expect(element, `${name} hydrates`).toHaveAttribute("data-hydrated", "");
  // each island has ids of its own (data-island): the page has each id once, however many components it has
  const ids = await page.locator("main [id]").evaluateAll((nodes) => nodes.map((node) => node.id));
  expect(ids.length, `${item.url}: each id once`).toBe(new Set(ids).size);
  const engine = (url: string) => /duckdb|\.wasm(\?|$)/.test(url);
  expect(requests.filter(engine), `${item.url}: ${name} loads no engine before a click`).toEqual([]);
  const query = element.locator(".explainer-sql");
  await expect(query.locator(".explainer-sql-note"), `${name} says what the first run loads`).toContainText("MB");
  const input = query.locator(".explainer-sql-input");
  await expect(input, `${name}: the field has a label`).toHaveAccessibleName(/SQL/);
  // the engine is the same for every field of the page: its runs at the first field
  if (!first) return;
  if (exercise) {
    // "Prüfen" while the first run still loads the engine: it waits, rather than asking for a query
    await input.fill("SELECT 1");
    await query.locator(".explainer-sql-run").click();
    await element.locator(":scope > form .question-check").click();
    await expect(query.locator(".explainer-sql-status"), `${name}: "Prüfen" waits for the first run`).toHaveText(
      /startet noch|still starting/,
    );
    await expect(query).toHaveAttribute("data-runs", "1", { timeout: 30_000 });
    await expect(element.locator(":scope > .question-feedback")).not.toHaveText(/zuerst|First/);
  }
  const run = async (sql: string, keys = false) => {
    const before = Number(await query.getAttribute("data-runs"));
    await input.fill(sql);
    if (keys) await input.press("Control+Enter");
    else await query.locator(".explainer-sql-run").click();
    await expect(query, `${name}: the query ran`).toHaveAttribute("data-runs", String(before + 1), {
      timeout: 30_000,
    });
  };
  // a query with an error, run with Ctrl+Enter: the engine's message, in an alert
  await run("SELEC 1", true);
  await expect(query.locator(".explainer-sql-error[role=alert]"), `${name}: an error says so`).toContainText(
    /syntax|parser/i,
  );
  // a query that would read from another host: an error, and no request leaves the origin
  await run("SELECT * FROM read_csv('https://example.org/x.csv')");
  await expect(query.locator(".explainer-sql-error[role=alert]")).toBeVisible();
  // a learner's own tables with a foreign key, in the database of the field: the key holds (#498)
  await run(
    // names no app's database has (lernapps_e2e_…), so that the test runs on any database; rolled back after the run
    "CREATE TABLE lernapps_e2e_reader (id INTEGER PRIMARY KEY); CREATE TABLE lernapps_e2e_loan (reader INTEGER REFERENCES lernapps_e2e_reader (id)); INSERT INTO lernapps_e2e_reader VALUES (1); INSERT INTO lernapps_e2e_loan VALUES (99)",
  );
  await expect(query.locator(".explainer-sql-error[role=alert]"), `${name}: a foreign key holds`).toContainText(
    /foreign key/i,
  );
  // a query with a result: a table with its caption, a column header per column
  await run("SELECT 1 AS eins, 'a' AS zwei");
  const table = query.locator(".explainer-sql-result table");
  await expect(table.locator("caption"), `${name}: the result has its caption`).toContainText("1");
  await expect(table.locator("th[scope=col]")).toHaveText(["eins", "zwei"]);
  await expect(table.locator("tbody td")).toHaveText(["1", "a"]);
  // the size of the result shows once, in the caption; the status says it to a screen reader alone
  await expect(query.locator(".explainer-sql-status")).toHaveClass(/explainer-sql-only-read/);
  await expect(query.locator(".explainer-sql-status"), `${name}: the status says the query finished`).toHaveText(
    /fertig: 1 Zeile|finished: 1 row/,
  );
  const origin = new URL(page.url()).origin;
  const away = requests.filter((url) => !url.startsWith(origin) && !url.startsWith("data:"));
  expect(away, `${item.url}: ${name} reaches no other host`).toEqual([]);
  expect(requests.some(engine), `${item.url}: ${name} loads the engine from the app's own origin`).toBe(true);
  // another field of the page runs on the same engine: no second load of its WebAssembly (#505)
  const fields = page.locator("main .explainer-sql");
  if ((await fields.count()) > 1) {
    const other =
      (await query.evaluate((node) => [...document.querySelectorAll("main .explainer-sql")].indexOf(node))) === 0
        ? 1
        : 0;
    const field = fields.nth(other);
    const loads = requests.filter((url) => /\.wasm(\?|$)/.test(url)).length;
    await field.locator(".explainer-sql-input").fill("SELECT 2 AS zwei");
    await field.locator(".explainer-sql-run").click();
    await expect(field, `${name}: another field of the page runs too`).toHaveAttribute("data-runs", "1", {
      timeout: 30_000,
    });
    await expect(field.locator(".explainer-sql-result tbody td")).toHaveText(["2"]);
    expect(requests.filter((url) => /\.wasm(\?|$)/.test(url)).length, `${item.url}: one engine for every field`).toBe(
      loads,
    );
  }
  if (!exercise) return;
  // without WebAssembly: the component says so, the explainer cannot check, and "Lösung zeigen" leads to the solution
  const context = await page.context().browser()?.newContext({ viewport: page.viewportSize() });
  if (context === undefined) return;
  const bare = await context.newPage();
  try {
    await bare.addInitScript(() => {
      Reflect.deleteProperty(globalThis, "WebAssembly");
    });
    await bare.goto(new URL(page.url()).href.replace(/[?#].*$/, ""));
    const component = bare.locator("main .explainer-component").nth(index);
    await expect(component).toHaveAttribute("data-hydrated", "");
    await expect(component.locator(".explainer-sql-error[role=alert]"), `${name}: says it cannot run`).toContainText(
      "WebAssembly",
    );
    await expect(component.locator(":scope > .question-feedback"), `${name}: says it cannot be checked`).toHaveText(
      /nicht prüfen|cannot check/,
    );
    await expect(component.locator(":scope > form .question-check")).toBeHidden();
    await component.locator(":scope > form .question-solve").click();
    await expect(component.locator(":scope > .explainer-component-solution"), `${name}: its solution`).toBeVisible();
  } finally {
    await context.close();
  }
}

/**
 * With JavaScript, a component of the annotated text building block (dec-annotated-text), at 360 px: the page does not
 * scroll sideways and has each id once; the text takes the keyboard (arrow keys choose a word, Shift extends, a number
 * key marks), and the marks have a label besides their colour; a text to read opens the note of a mark with N and keeps
 * nothing but what the learner marked (the stored marks are cleared again); an exercise's marks are all it keeps in the
 * page. A component that cannot take a mark fails here with what it did instead.
 */
async function checkAnnotatedTextComponent(
  page: Page,
  item: PageOutline,
  index: number,
  name: string,
  exercise: boolean,
): Promise<void> {
  const viewport = page.viewportSize();
  await page.setViewportSize({ width: 360, height: viewport?.height ?? 800 });
  try {
    await page.goto(`./${item.url}`);
    await showAllSections(page);
    const element = page.locator("main .explainer-component").nth(index);
    await expect(element, `${name} hydrates`).toHaveAttribute("data-hydrated", "");
    const ids = await page.locator("main [id]").evaluateAll((nodes) => nodes.map((node) => node.id));
    expect(ids.length, `${item.url}: each id once`).toBe(new Set(ids).size);
    const sideways = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(sideways, `${item.url}: ${name} does not make the page scroll sideways at 360 px`).toBeLessThanOrEqual(0);
    // the keyboard: the text takes the focus, arrow keys choose words, a number key marks them
    const text = element.locator(".at-text");
    await expect(text, `${name}: the text takes the keyboard`).toHaveAttribute("tabindex", "0");
    await expect(text, `${name}: and is named`).toHaveAccessibleName(/.+/);
    await text.focus();
    await page.keyboard.press("ArrowRight");
    await page.keyboard.press("Shift+ArrowRight");
    await expect(element.locator(".at-cur"), `${name}: the word cursor shows`).toHaveCount(1);
    await expect(element.locator(".at-info"), `${name}: the selection is said`).toContainText("Z. 1");
    await page.keyboard.press("1");
    const marked = element.locator(".at-m");
    await expect(marked.first(), `${name}: a number key marks the selection`).toBeVisible();
    const end = element.locator(".at-end").first();
    const label = await end.evaluate((node) => getComputedStyle(node, "::after").content);
    expect(label, `${name}: a mark has a label besides its colour`).toMatch(/\w/);
    if (exercise) {
      // "Prüfen" can be pressed with a mark, and deleting the mark takes the answer back
      const check = element.locator(":scope > form.explainer-component-form > .question-actions .question-check");
      await expect(check, `${name}: with a mark there is an answer`).toBeEnabled();
      await page.keyboard.press("Delete");
      await expect(element.locator(".at-m"), `${name}: Delete removes the mark at the cursor`).toHaveCount(0);
      // without a mark "Prüfen" asks for one, in the words of the logic's unanswered
      await check.click();
      await expect(
        element.locator(".question-feedback"),
        `${name}: without a mark "Prüfen" asks for one`,
      ).not.toBeEmpty();
      return;
    }
    // a text to read: N opens the note of the mark, which is kept on the device only
    await page.keyboard.press("n");
    const note = element.locator("textarea.at-note");
    await expect(note, `${name}: N opens the note`).toBeVisible();
    await expect(note, `${name}: the note is labelled`).toHaveAccessibleName(/.+/);
    await note.fill("x");
    await element.getByRole("button", { name: /Notiz speichern|Save note/ }).click();
    await expect(element.locator(".at-has-note"), `${name}: a mark with a note shows it`).toHaveCount(1);
    await element.getByRole("button", { name: /Alle Markierungen löschen|Delete all marks/ }).click();
    await expect(element.locator(".at-m"), `${name}: all marks can be deleted`).toHaveCount(0);
    await page.evaluate(() => localStorage.clear());
  } finally {
    await page.setViewportSize(viewport ?? { width: 1280, height: 800 });
  }
}

/**
 * With JavaScript, a component of the spreadsheet building block (dec-spreadsheet), at 360 px: the page does not scroll
 * sideways (a wide grid scrolls in its own wrapper) and has each id once; the arrow keys move the chosen cell; in an
 * exercise a formula typed for the target cell shows its value and its type there at once, and a formula with an
 * error its explanation; in an editable sheet a cell's new formula does the same; a data flow says its arrows as text.
 */
async function checkSpreadsheetComponent(
  page: Page,
  item: PageOutline,
  index: number,
  name: string,
  exercise: boolean,
): Promise<void> {
  const viewport = page.viewportSize();
  await page.setViewportSize({ width: 360, height: viewport?.height ?? 800 });
  try {
    await page.goto(`./${item.url}`);
    await showAllSections(page);
    const element = page.locator("main .explainer-component").nth(index);
    await expect(element, `${name} hydrates`).toHaveAttribute("data-hydrated", "");
    const ids = await page.locator("main [id]").evaluateAll((nodes) => nodes.map((node) => node.id));
    expect(ids.length, `${item.url}: each id once`).toBe(new Set(ids).size);
    const sideways = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(sideways, `${item.url}: ${name} does not make the page scroll sideways at 360 px`).toBeLessThanOrEqual(0);
    if ((await element.locator(".explainer-sheet").count()) === 0) {
      // a data flow: each view with its caption and its arrows as text
      const flow = element.locator(".explainer-sheet-flow figure");
      await expect(flow.first().locator("figcaption"), `${name}: the view has its caption`).not.toBeEmpty();
      await expect(
        flow.first().locator(".explainer-sheet-flow-text li").first(),
        `${name}: its arrows as text`,
      ).toContainText("→");
      return;
    }
    // the keyboard: the chosen cell takes the focus, an arrow key chooses the next cell
    const first = element.locator('.explainer-sheet-cell[tabindex="0"]');
    await expect(first, `${name}: one cell takes the focus`).toHaveCount(1);
    await first.focus();
    const start = await first.getAttribute("data-cell");
    let moved: string | null = null;
    for (const key of ["ArrowRight", "ArrowLeft", "ArrowDown", "ArrowUp"]) {
      await page.keyboard.press(key);
      moved = await page.evaluate(() => document.activeElement?.getAttribute("data-cell") ?? null);
      if (moved !== null && moved !== start) break;
    }
    expect(moved, `${name}: an arrow key moves to another cell`).not.toBe(start);
    const chosen = element.locator(`.explainer-sheet-cell[data-cell="${moved ?? ""}"]`);
    await expect(chosen, `${name}: the cell the arrow key moved to is chosen`).toHaveAttribute("aria-pressed", "true");
    // down and up by their key, also in a sheet of one column (where a row is one cell): at 360 px and wide, where the
    // section may be a tab of its own
    const [, column = "", row = "0"] = /^([A-Z]+)(\d+)$/.exec(start ?? "") ?? [];
    const below = `${column}${Number(row) + 1}`;
    if ((await element.locator(`.explainer-sheet-cell[data-cell="${below}"]`).count()) > 0) {
      for (const width of [1280, 360]) {
        await page.setViewportSize({ width, height: viewport?.height ?? 800 });
        await showAllSections(page);
        await element.locator(`.explainer-sheet-cell[data-cell="${start ?? ""}"]`).click();
        await page.keyboard.press("ArrowDown");
        await expect
          .poll(() => page.evaluate(() => document.activeElement?.getAttribute("data-cell") ?? null), {
            message: `${name}: ArrowDown moves to ${below} at ${width} px`,
          })
          .toBe(below);
        await page.keyboard.press("ArrowUp");
        await expect
          .poll(() => page.evaluate(() => document.activeElement?.getAttribute("data-cell") ?? null))
          .toBe(start);
      }
      // back to the cell chosen before, at 360 px, for the checks below
      await chosen.click();
    }
    const status = element.locator(".explainer-sheet-status");
    const input = element.locator(".explainer-sheet-input");
    if (exercise) {
      const target = (await element.locator(".explainer-sheet-exercise").getAttribute("data-target")) ?? "";
      const cell = element.locator(`.explainer-sheet-cell[data-cell="${target}"]`);
      await expect(input, `${name}: the field is labelled with the target cell`).toHaveAccessibleName(
        new RegExp(target),
      );
      await input.fill("=1+1");
      await expect(cell.locator(".explainer-sheet-value"), `${name}: the target shows the value at once`).toHaveText(
        "2",
      );
      await expect(cell, `${name}: and its type`).toHaveClass(/explainer-sheet-number/);
      await expect(cell.locator(".explainer-sheet-symbol")).toHaveText("#");
      await expect(status).toContainText(/Zahl|number/);
      await input.fill("=1/0");
      await expect(cell.locator(".explainer-sheet-value")).toHaveText("#DIV/0!");
      await expect(cell, `${name}: an error value is marked as one`).toHaveClass(/explainer-sheet-error/);
      await expect(status.locator(".explainer-sheet-reason"), `${name}: an error is explained`).toContainText("0");
      await input.fill("1+");
      await expect(status.locator(".explainer-sheet-reason"), `${name}: a formula without =`).toContainText("=");
      return;
    }
    if ((await input.count()) > 0) {
      await expect(input, `${name}: the field is labelled with the chosen cell`).toHaveAccessibleName(
        new RegExp(moved ?? ""),
      );
      await input.fill("=1/0");
      await input.press("Enter");
      await expect(chosen.locator(".explainer-sheet-value"), `${name}: a new formula works out`).toHaveText("#DIV/0!");
      await expect(status.locator(".explainer-sheet-reason"), `${name}: an error is explained`).toContainText("0");
    } else await expect(status, `${name}: says what the chosen cell shows`).toContainText(moved ?? "");
  } finally {
    if (viewport !== null) await page.setViewportSize(viewport);
  }
}

/** The instance of the component in an island: the child of the explainer's wrapper for an exercise component. */
type Instance = { emit(event: string, payload?: unknown): void; props: Record<string, unknown> };
type Mounted = { _vnode?: { component?: Instance & { subTree?: { component?: Instance } } } };

/** Emits answer with `answer` from the component in the island of `node`, as the component itself does. */
function emitAnswer(node: Element, answer: unknown): void {
  const island = node.querySelector(".explainer-island") as unknown as Mounted;
  const wrapper = island._vnode?.component;
  (wrapper?.subTree?.component ?? wrapper)?.emit("answer", answer);
}

/** Emits reset from the exercise component in `node`, as its own "Zurücksetzen" does. */
function emitReset(node: Element): void {
  const island = node.querySelector(".explainer-island") as unknown as Mounted;
  const wrapper = island._vnode?.component;
  (wrapper?.subTree?.component ?? wrapper)?.emit("reset");
}

/**
 * Opens the page at the task number of `seed` of the exercise component, keeping the rest of its address, or leaves
 * it as it is without one.
 */
async function showSeed(page: Page, component: ComponentOutline, seed: number | undefined): Promise<void> {
  if (seed === undefined || component.id === undefined) return;
  const element = page.locator(`[id="${component.id}"]`);
  const seeds = JSON.parse((await element.getAttribute("data-seeds")) ?? "[1]") as number[];
  const number = seeds.indexOf(seed) + 1;
  if (number === 0) throw new Error(`${component.name}: no task number has the seed ${seed} of an example`);
  const address = new URL(page.url());
  address.searchParams.set(component.id, String(number));
  address.hash = component.id;
  await page.goto(address.href);
  await showAllSections(page);
  await expect(element).toHaveAttribute("data-hydrated", "");
}

/**
 * Answers the exercise component with its block's first rejected example, as the component emits it, and "Prüfen";
 * the task number it is at.
 */
async function answerRejected(page: Page, component: ComponentOutline): Promise<number> {
  const example = component.examples?.rejected;
  if (example === undefined || component.id === undefined) {
    throw new Error(`${component.name}: its block has no rejected example`);
  }
  await showSeed(page, component, example.seed);
  const element = page.locator(`[id="${component.id}"]`);
  await answerComponent(element, component, example.answer);
  await element.locator(":scope > form.explainer-component-form .question-check").click();
  return Number(new URL(page.url()).searchParams.get(component.id));
}

/** The task number the component in the island of `node` was given, as its prop seed. */
function seedOf(node: Element): unknown {
  const island = node.querySelector(".explainer-island") as unknown as Mounted;
  return island._vnode?.component?.subTree?.component?.props["seed"];
}

/**
 * An exercise component at its address ?<id>=<n>: it gets the task number n as its prop seed and shows "Aufgabe
 * Nr. n"; "Neue Aufgabe" moves to the next number, in the address and on the page, with the focus on it.
 */
async function checkTaskNumber(page: Page, item: PageOutline, component: ComponentOutline): Promise<void> {
  if (component.id === undefined) return;
  await page.goto(`./${item.url}?${component.id}=3#${component.id}`);
  const element = page.locator(`[id="${component.id}"]`);
  await expect(element, `${component.name}: hydrates at its address`).toHaveAttribute("data-hydrated", "");
  // the seed of each task number, as the build ships it
  const seeds = JSON.parse((await element.getAttribute("data-seeds")) ?? "[1]") as number[];
  const shown = taskNumber(3, seeds.length);
  const number = element.locator(":scope > .explainer-task-controls .explainer-task-number");
  await expect(number, `${component.name}: the task number of the address`).toHaveText(
    messageOf("de", "taskNumber", { n: String(shown) }),
  );
  await expect
    .poll(() => element.evaluate(seedOf), `${component.name}: gets the seed of number ${shown}`)
    .toBe(seeds[shown - 1]);
  await element.locator(":scope > .explainer-task-controls .explainer-new-task").click();
  const next = Number(new URL(page.url()).searchParams.get(component.id));
  expect(next, `${component.name}: the next task number in the address`).toBe(nextTaskNumber(shown, seeds.length));
  expect(new URL(page.url()).hash).toBe(`#${component.id}`);
  await expect(number).toHaveText(messageOf("de", "taskNumber", { n: String(next) }));
  await expect(number).toBeFocused();
  await expect
    .poll(() => element.evaluate(seedOf), `${component.name}: gets the seed of number ${next}`)
    .toBe(seeds[next - 1]);
}

/** The feedback of the question `id` says `text`. */
const feedback = (page: Page, id: string) => page.locator(`[id="${id}"] .question-feedback`);

/** The first reason the feedback gives for the wrong `answer`: the most specific the question has. */
function reasonFor(question: Question, answer: Answer): string {
  const quiz = questionMessagesIn("de");
  const [first] = retryReasons(question, answer);
  // a categorization gives each hint beside its item, without naming the item
  if (first !== undefined && question.type === "categorization") return shownText(first.text);
  if (first !== undefined) {
    if (first.option === undefined) return shownText(first.text);
    // the option with a colon after it, none when it ends a sentence (engine.ts)
    const colon = optionLabel(first.option).slice(first.option.length);
    return `${shownText(first.option)}${colon} ${shownText(first.text)}`;
  }
  // a multiple choice tells no chosen option as right (lernapps/apps#417)
  if (question.type === "multiple-choice") return quiz.checkEachChoice;
  if (missesRight(question, answer)) return quiz.missingRight;
  // a true/false question is told to read the statement again (engine.ts)
  return question.type === "true-false" ? quiz.lookAgainStatement : quiz.lookAgain;
}

/**
 * A wrong answer to the question in `exercise` (an element's id): the feedback with the reason `reason`, in view
 * with the focus; the solution still hidden and the controls open; then "Lösung zeigen" shows the solution.
 */
async function wrongThenSolution(page: Page, exercise: string, question: Question, reason: string): Promise<void> {
  const item = page.locator(`[id="${questionId(question)}"]`);
  await expect(feedback(page, questionId(question))).toContainText(questionMessagesIn("de").wrong);
  await expect
    .poll(
      async () => squash((await item.locator(".question-diagnosis").first().textContent()) ?? ""),
      `${exercise}: the reason of the wrong answer`,
    )
    .toBe(squash(reason));
  await expectFeedbackInView(page, question);
  await expect(item.locator(".question-reveal"), `${exercise}: no solution after a wrong answer`).toBeHidden();
  await expect(item.locator("input, select, .question-order button").first(), `${exercise}: another try`).toBeEnabled();
  await item.getByRole("button", { name: questionMessagesIn("de").showSolution }).click();
  await expect(item.locator(".question-reveal"), `${exercise}: the solution on Lösung zeigen`).toBeVisible();
  await expect(item.locator(".question-reveal")).toBeFocused();
}

/**
 * A categorization with one item put wrong: that item is marked and has its hint, no reason shows; changing it takes
 * the mark, the hint and the verdict away.
 */
async function expectItemMarked(
  page: Page,
  exercise: string,
  question: Extract<Question, { type: "categorization" }>,
): Promise<void> {
  const item = page.locator(`[id="${questionId(question)}"]`);
  await page.reload();
  const wrong = wrongAnswer(question) as number[];
  const right = rightAnswer(question) as number[];
  const at = wrong.findIndex((category, index) => category !== right[index]);
  const entry = item.locator(`.question-categorize > li[data-item="${at}"]`);
  await answerQuestion(page, question, wrong);
  await expect(item.locator(".question-categorize .question-diagnosis"), `${exercise}: one hint`).toHaveCount(1);
  await expect(entry.locator(".question-diagnosis")).toBeVisible();
  await expect(entry.locator("input").first()).toHaveAttribute("aria-invalid", "true");
  await expect(item.locator(".question-reveal"), `${exercise}: no reason after a wrong answer`).toBeHidden();
  await entry.locator(`input[value="${right[at]}"]`).check();
  await expect(item.locator(".question-categorize .question-diagnosis"), `${exercise}: the hint goes`).toHaveCount(0);
  await expect(entry.locator("input[aria-invalid]")).toHaveCount(0);
  await expect(feedback(page, questionId(question)), `${exercise}: the old verdict goes`).toBeEmpty();
}

/** With JavaScript: a question of the question types, answered before its solution shows, right and wrong. */
async function checkQuestion(
  page: Page,
  url: string,
  exercise: Extract<ExerciseOutline, { kind: "question" }>,
): Promise<void> {
  const { question } = exercise;
  const item = page.locator(`[id="${exercise.id}"]`);
  await page.goto(`./${url}#${exercise.id}`);
  await expectMaterial(page, question);
  await expect(item.locator(".question-reveal"), `${exercise.id}: no solution before the answer`).toBeHidden();
  await expect(item.locator("details.explainer-solution"), `${exercise.id}: no Lösung before the answer`).toBeHidden();
  await answerQuestion(page, question, rightAnswer(question));
  await expect(feedback(page, questionId(question))).toContainText(questionMessagesIn("de").right);
  await expectFeedbackInView(page, question);
  await expect(item.locator(".question-reveal"), `${exercise.id}: the solution after the right answer`).toBeVisible();
  await page.reload();
  const wrong = wrongAnswer(question);
  await answerQuestion(page, question, wrong);
  await wrongThenSolution(page, exercise.id, question, reasonFor(question, wrong));
  if (question.type === "multiple-choice") await expectNoOptionGivenAway(page, exercise.id, question);
  if (question.type === "categorization") await expectItemMarked(page, exercise.id, question);
}

/**
 * A multiple choice with every option ticked: the feedback names one wrong option at most and does not say that one is
 * missing, so that it tells no option as right; the solution stays hidden (lernapps/apps#417).
 */
async function expectNoOptionGivenAway(
  page: Page,
  exercise: string,
  question: Extract<Question, { type: "multiple-choice" }>,
): Promise<void> {
  const item = page.locator(`[id="${questionId(question)}"]`);
  await page.reload();
  const all = question.options.map((_option, index) => index);
  if (!question.options.some((option) => !option.correct)) return;
  await answerQuestion(page, question, all);
  const quiz = questionMessagesIn("de");
  await expect(feedback(page, questionId(question))).toContainText(quiz.checkEachChoice);
  await expect(
    item.locator(".question-feedback .question-diagnosis strong"),
    `${exercise}: every option ticked, the feedback names one wrong option at most`,
  ).toHaveCount(retryReasons(question, all).filter((reason) => reason.option !== undefined).length);
  expect(retryReasons(question, all).length, `${exercise}: one reason at most`).toBeLessThanOrEqual(1);
  await expect(feedback(page, questionId(question))).not.toContainText(quiz.missingRight);
  await expect(item.locator(".question-reveal"), `${exercise}: no solution after a wrong answer`).toBeHidden();
}

/**
 * The tables of the page at `url`, at 360 px: the page does not scroll sideways; a table wider than its box shows the
 * note and the shadow at its right edge, and its box takes the focus and scrolls by the arrow key; a table that fits
 * shows neither (lernapps/apps#417).
 */
async function expectTables(page: Page, url: string): Promise<void> {
  await page.goto(`./${url}`);
  const boxes = page.locator(".block-table-frame .block-table");
  const count = await boxes.count();
  for (let index = 0; index < count; index += 1) {
    const box = boxes.nth(index);
    // the box sits in its view, the view in the frame with the note (shared/blocks/render.ts)
    const frame = box.locator("xpath=../..");
    await box.scrollIntoViewIfNeeded();
    const wide = await box.evaluate((element) => element.scrollWidth - element.clientWidth > 1);
    const name = `${url}: the table "${(await box.getAttribute("aria-label")) ?? index}"`;
    const more = frame.locator(".block-table-more");
    if (!wide) {
      await expect(more, `${name} fits and has no note`).toBeHidden();
      continue;
    }
    await expect(more, `${name} is wider than its column and says so`).toBeVisible();
    await expect(frame, `${name} has a shadow at the edge where it goes on`).toHaveClass(/\bblock-table-wide\b/);
    await expect(frame).not.toHaveClass(/\bblock-table-end\b/);
    await expect(box, `${name} takes the focus`).toHaveAttribute("tabindex", "0");
    await box.focus();
    await page.keyboard.press("ArrowRight");
    await expect
      .poll(() => box.evaluate((element) => element.scrollLeft), `${name} scrolls by the arrow key`)
      .toBeGreaterThan(0);
  }
  const sideways = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(sideways, `${url} does not scroll sideways at 360 px`).toBeLessThanOrEqual(0);
}

/** An example answer to an open task, which the tests type. */
const OPEN_ANSWER = "Meine Antwort in eigenen Worten.";

/**
 * Answers the open task in `item` as text (or, if it takes only photos, with none) and ticks the first `ticks` of its
 * points: in a self-assessment that is the answer.
 */
async function answerOpenTask(
  item: Locator,
  exercise: Extract<ExerciseOutline, { kind: "open" }>,
  ticks: number,
): Promise<void> {
  if (!exercise.answer.includes("text")) return;
  const choice = item.getByRole("radio", { name: messageOf("de", "openTaskType") });
  if ((await choice.count()) > 0) await choice.check();
  await item.getByRole("textbox", { name: messageOf("de", "openTaskAnswer") }).fill(OPEN_ANSWER);
  await item.getByRole("button", { name: messageOf("de", "openTaskCompare") }).click();
  const boxes = item.getByRole("checkbox");
  await expect(boxes, `${exercise.id}: a tick box per point`).toHaveCount(exercise.points.length);
  for (let index = 0; index < ticks; index += 1) await boxes.nth(index).check();
}

/**
 * With JavaScript: an open task is answered before its points and model answer show; "Vergleichen" waits for an
 * answer; the ticks give right or partly right with the missing points; the model answer opens after "Auswerten".
 */
async function checkOpenTask(
  page: Page,
  url: string,
  exercise: Extract<ExerciseOutline, { kind: "open" }>,
): Promise<void> {
  const item = page.locator(`[id="${exercise.id}"]`);
  await page.goto(`./${url}#${exercise.id}`);
  await expect(item.locator("details.explainer-solution"), `${exercise.id}: no Lösung before the answer`).toBeHidden();
  await expect(item.locator(".explainer-open-points"), `${exercise.id}: no points before the answer`).toBeHidden();
  if (!exercise.answer.includes("text")) return;
  await item.getByRole("button", { name: messageOf("de", "openTaskCompare") }).click();
  await expect(item.locator(".explainer-open-need"), `${exercise.id}: compare waits for an answer`).toHaveText(
    messageOf("de", "openTaskWriteFirst"),
  );
  // a reload loses no answer: the tab keeps it
  await item.getByRole("textbox", { name: messageOf("de", "openTaskAnswer") }).fill(OPEN_ANSWER);
  await page.reload();
  await expect(
    item.getByRole("textbox", { name: messageOf("de", "openTaskAnswer") }),
    `${exercise.id}: kept`,
  ).toHaveValue(OPEN_ANSWER);
  await answerOpenTask(item, exercise, exercise.points.length);
  await expect(item.locator("details.explainer-solution"), `${exercise.id}: the Lösung after the answer`).toBeVisible();
  await expect(
    item.locator(".explainer-open-yours-text"),
    `${exercise.id}: the learner's own answer is shown while comparing`,
  ).toHaveText(OPEN_ANSWER);
  await item.getByRole("button", { name: messageOf("de", "openTaskChange") }).click();
  await expect(item.locator("details.explainer-solution"), `${exercise.id}: no Lösung while writing`).toBeHidden();
  await item.getByRole("button", { name: messageOf("de", "openTaskCompare") }).click();
  // each point of the content links its source while the learner compares
  await expect(
    item.locator(".explainer-open-check").getByRole("link", { name: messageOf("de", "openTaskSource") }),
    `${exercise.id}: a link to read up per point of the content`,
  ).toHaveCount(exercise.points.filter((point) => point.source).length);
}

/** Fills every field of the language task in `item` with the right or a wrong answer of the outline. */
async function fillLanguageTask(
  item: Locator,
  exercise: Extract<ExerciseOutline, { kind: "language" }>,
  which: "right" | "wrong",
): Promise<void> {
  for (const [index, unit] of exercise.units.entries()) {
    const fields = item.locator(`.explainer-language-unit[data-unit="${index}"] .explainer-language-field`);
    await expect(fields, `${exercise.id}: a field per answer of unit ${index + 1}`).toHaveCount(unit.right.length);
    for (const [slot, value] of unit[which].entries()) {
      const field = fields.nth(slot);
      if (exercise.mode === "choice") await field.selectOption(value);
      else await field.fill(value);
    }
  }
}

/**
 * With JavaScript: a language task's fields are marked with their language; "Prüfen" waits for every field, says how
 * many units are right, offers "Lösung" after a wrong answer, and closes with the solution after a right one; the bar
 * of special characters inserts into the field.
 */
async function checkLanguageTask(
  page: Page,
  url: string,
  exercise: Extract<ExerciseOutline, { kind: "language" }>,
): Promise<void> {
  const item = page.locator(`[id="${exercise.id}"]`);
  await page.goto(`./${url}#${exercise.id}`);
  await expect(item.locator("details.explainer-solution"), `${exercise.id}: no Lösung before the answer`).toBeHidden();
  const first = item.locator(".explainer-language-field").first();
  await expect(first, `${exercise.id}: the field is marked with its language`).toHaveAttribute("lang", /.+/);
  const check = item.getByRole("button", { name: questionMessagesIn("de").check, exact: true });
  await check.click();
  await expect(item.locator(".question-feedback")).toHaveText(messageOf("de", "languageIncomplete"));
  if (exercise.chars) {
    // the bar is a fallback, folded until the learner opens it
    await expect(item.locator(".explainer-language-chars"), `${exercise.id}: the bar is folded`).toBeHidden();
    await first.fill("");
    await first.focus();
    await item.locator(".explainer-language-chars-toggle button").click();
    await expect(first, `${exercise.id}: opening the bar keeps the focus in the field`).toBeFocused();
    const button = item.locator(".explainer-language-chars button").first();
    const char = (await button.textContent()) ?? "";
    await button.click();
    await expect(first, `${exercise.id}: the bar inserts ${char}`).toHaveValue(char);
  }
  await fillLanguageTask(item, exercise, "wrong");
  await check.click();
  await expect(item.locator(".question-feedback"), `${exercise.id}: wrong`).toHaveClass(/question-wrong/);
  await expect(item.locator(".explainer-language-solve"), `${exercise.id}: Lösung after a wrong answer`).toBeVisible();
  await fillLanguageTask(item, exercise, "right");
  await check.click();
  await expect(item.locator(".question-feedback"), `${exercise.id}: right`).toHaveText(
    messageOf("de", "languageAllRight"),
  );
  await expect(item.locator("details.explainer-solution"), `${exercise.id}: the Lösung after the answer`).toBeVisible();
}

/** With JavaScript: a generated exercise at its deep link, its answers, a mistake, and "Neue Aufgabe". */
async function checkGenerated(
  page: Page,
  url: string,
  exercise: Extract<ExerciseOutline, { kind: "generated" }>,
): Promise<void> {
  const { spec, data, templates } = exercise;
  // the deep link names a task number; its seed comes from the exercise's table of distinct tasks
  const seeds = taskSeeds(spec, data);
  const seedOfNumber = (n: number) => seeds[taskNumber(n, seeds.length) - 1] ?? n;
  const task = generate(spec, seedOfNumber(SEED), data);
  const question = questionFor(spec, task, "de", templates);
  const address = `./${url}?seed=${SEED}#${exercise.id}`;
  const legend = page.locator(`[id="${questionId(question)}"] legend.question-text`);
  const worked = page.locator(`[id="${exercise.id}"] .explainer-worked`);
  await page.goto(address);
  await expect(legend, "the deep link shows the task of its seed").toHaveText(
    plainText(taskText(spec, task, "de", templates)),
  );
  await expect(worked, `${exercise.id}: no worked task before the answer`).toBeHidden();
  // a wrong answer: the first mistake, with its message; the comparator's wrong answer without mistakes
  if (task.mistakes.length > 0) {
    await answerQuestion(page, question, answerFor(spec, task, question, 0));
    const message = fill(templates["de"]?.messages[0] ?? "", spec, task, "de", "text");
    await wrongThenSolution(page, exercise.id, question, message);
  } else {
    const wrong = wrongAnswer(question);
    await answerQuestion(page, question, wrong);
    await wrongThenSolution(page, exercise.id, question, reasonFor(question, wrong));
  }
  // the worked tasks stay hidden with JavaScript
  await expect(worked, `${exercise.id}: the worked tasks stay hidden with JavaScript`).toBeHidden();
  // "Neue Aufgabe": another task, its seed in the address; its right answer counts
  await page.locator(`[id="${exercise.id}"] .explainer-new-task`).click();
  const number = Number(new URL(page.url()).searchParams.get(exercise.id));
  expect(number, "the next task number in the address").toBe(
    nextTaskNumber(taskNumber(SEED, seeds.length), seeds.length),
  );
  const next = generate(spec, seedOfNumber(number), data);
  const nextQuestion = questionFor(spec, next, "de", templates);
  const nextLegend = page.locator(`[id="${questionId(nextQuestion)}"] legend.question-text`);
  await expect(nextLegend).toHaveText(plainText(taskText(spec, next, "de", templates)));
  if (seeds.length > 1) {
    expect(taskKey(spec, next, "de", templates), "a new task").not.toBe(taskKey(spec, task, "de", templates));
  }
  await expect(nextLegend).toBeFocused();
  await answerQuestion(page, nextQuestion, rightAnswer(nextQuestion));
  await expect(feedback(page, questionId(nextQuestion))).toContainText(questionMessagesIn("de").right);
  await expectFeedbackInView(page, nextQuestion);
}

/** Whether the page at `url` (absolute) has an element with the id `id`, fetched once per page. */
const known = new Map<string, Promise<string>>();
async function hasAnchor(page: Page, url: string, id: string): Promise<boolean> {
  let html = known.get(url);
  if (html === undefined) {
    html = page.request.get(url).then((response) => response.text());
    known.set(url, html);
  }
  const escaped = id.replace(/&/g, "&amp;").replace(/"/g, "&quot;");
  return (await html).includes(` id="${escaped}"`);
}

/** Every link of the page to an anchor of this app finds an element with that id. */
async function expectAnchors(page: Page): Promise<void> {
  const here = new URL(page.url());
  const links = await page
    .locator("a[href*='#']")
    .evaluateAll((anchors) => anchors.map((a) => (a as HTMLAnchorElement).href));
  for (const link of new Set(links)) {
    const url = new URL(link);
    if (url.origin !== here.origin || url.hash === "") continue;
    const id = decodeURIComponent(url.hash.slice(1));
    const found =
      url.pathname === here.pathname
        ? (await page.locator(`[id="${id.replace(/"/g, '\\"')}"]`).count()) === 1
        : await hasAnchor(page, url.href.replace(/#.*$/, ""), id);
    expect(found, `${here.pathname}: the link to ${url.pathname}${url.hash} finds its anchor`).toBe(true);
  }
}

/** The page's language, its alternates and a switch to each other language, the archetype marker. */
async function expectLanguages(page: Page, item: PageOutline, languages: readonly string[]): Promise<void> {
  await expect(page.locator("html")).toHaveAttribute("lang", item.lang);
  await expect(page.locator('meta[name="lernapps-archetype"]')).toHaveAttribute("content", "explainer");
  for (const lang of languages) {
    await expect(page.locator(`link[rel="alternate"][hreflang="${lang}"]`)).toHaveCount(1);
    if (lang === item.lang) continue;
    const other = page.locator(`.page-languages a[hreflang="${lang}"]`);
    await expect(other).toBeVisible();
    const response = await page.request.get(await other.evaluate((a) => (a as HTMLAnchorElement).href));
    expect(response.status(), `${item.url}: the switch to ${lang}`).toBe(200);
  }
}

/**
 * The clipboard of the page, recorded in the test (nothing leaves the browser): each text the page writes, kept even
 * when the page goes on right after.
 */
async function recordClipboard(page: Page): Promise<string[]> {
  const copied: string[] = [];
  await page.exposeBinding("lernappsRecordCopy", (_source, text: string) => {
    copied.push(text);
  });
  await page.addInitScript(() => {
    const recorder = window as unknown as { lernappsRecordCopy: (text: string) => Promise<void> };
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: { writeText: (text: string) => recorder.lernappsRecordCopy(text) },
    });
  });
  return copied;
}

/** Records the addresses the page opens with window.open, which opens nothing. */
async function recordOpen(page: Page): Promise<() => Promise<string[]>> {
  await page.addInitScript(() => {
    const opened: string[] = [];
    Object.assign(window, { opened, open: (url?: string | URL) => (opened.push(String(url ?? "")), null) });
  });
  return () => page.evaluate(() => (window as unknown as { opened: string[] }).opened);
}

/**
 * Switches the way `label` to the tutor on under the title of a content page (an assistant's name, or copying the
 * text): "Mit einem KI-Tutor lernen" is folded while none is on; then the bar with its button shows.
 */
async function switchOn(page: Page, label: string): Promise<Locator> {
  const tutor = page.locator(".explainer-tutor");
  const off = tutor.locator("details.explainer-tutor-off");
  await expect(off, "folded at first").not.toHaveAttribute("open");
  await expect(tutor.locator(".explainer-tutor-bar")).toBeHidden();
  await off.locator(":scope > summary").click();
  await tutor.locator(".explainer-tutor-select").selectOption({ label });
  await tutor.locator(".explainer-tutor-on").click();
  await expect(off).toBeHidden();
  await expect(tutor.locator(".explainer-tutor-go")).toBeVisible();
  return tutor;
}

/** The app's first assistant, from the page's tutor section: its name and its address with {prompt}. */
async function firstAssistant(page: Page): Promise<{ name: string; url: string }> {
  const ways = await page
    .locator("script.explainer-tutor-prompt")
    .evaluate((script) => (JSON.parse(script.textContent ?? "{}") as { ways: { name: string; url: string }[] }).ways);
  return ways[0] ?? { name: "", url: "" };
}

/** The prompt in the address `opened` of the assistant `template`. */
function promptOf(template: string, opened: string): string {
  const [before = "", after = ""] = template.split("{prompt}");
  return decodeURIComponent(opened.slice(before.length, opened.length - after.length));
}

/**
 * The address of the page's tutor page with where the learner is, as the ways to the tutor name it from the page
 * `here` (its address before the click): the tutor page beside the page, every task number of `here`, and the exercise
 * `id` at task `n` (none for one without numbers); for way A, without `id`, no exercise and no section.
 */
function expectTutorAddress(address: string, here: string, id: string | undefined, n: number | undefined): void {
  const url = new URL(address);
  expect(`${url.origin}${url.pathname}`, "the page's tutor page").toBe(new URL("tutor/", new URL(".", here)).href);
  for (const [key, value] of new URL(here).searchParams) {
    if (key !== "via") expect(url.searchParams.get(key), `the task number of ${key}`).toBe(value);
  }
  expect(url.searchParams.get("via"), "no via=tutor").toBeNull();
  if (id === undefined) {
    expect(url.searchParams.get("uebung"), "no exercise").toBeNull();
    expect(url.searchParams.get("abschnitt"), "no section").toBeNull();
    return;
  }
  expect(url.searchParams.get("uebung"), "the exercise").toBe(id);
  if (n !== undefined) expect(url.searchParams.get(id), "its task number").toBe(String(n));
}

/**
 * What "Zurück zum Tutor" copies on the page `here` (its address before the click): the page's tutor page with the
 * page's task numbers, which answers and has the exercise `id`; a line with `line` for the task the learner did; the
 * count of the session last.
 */
async function expectSessionLines(
  request: APIRequestContext,
  copied: string[],
  here: string,
  line: string,
  id: string,
): Promise<void> {
  await expect.poll(() => copied.length, "the lines are copied").toBe(1);
  const lines = (copied[0] ?? "").split("\n");
  const [intro, before = "", after = ""] = [lines[0] ?? "", ...messageOf("de", "sessionIntro").split("{url}")];
  expect(intro.startsWith(before) && intro.endsWith(after), "the first line: the page's tutor page").toBe(true);
  const address = intro.slice(before.length, intro.length - after.length);
  expectTutorAddress(address, here, undefined, undefined);
  expect(lines.slice(1, -1), "a line per task").toContainEqual(expect.stringContaining(line));
  expect(lines.at(-1), "the count of the session").toMatch(/^Sitzung: \d+ von \d+ richtig\.$/);
  const response = await request.get(address);
  expect(response.status(), `${address} answers`).toBe(200);
  expect(await response.text(), "the tutor page has the exercise").toContain(id);
}

/**
 * The result line "Zurück zum Tutor" copies on the page `here` (its address before the click): its first line has
 * `first`, then the page's tutor page with the task `n` of the exercise `id`, which answers and has the exercise.
 */
async function expectResultLine(
  request: APIRequestContext,
  copied: string[],
  here: string,
  first: string,
  id: string,
  n: number,
): Promise<void> {
  await expect.poll(() => copied.length, "the result line is copied").toBe(1);
  const lines = (copied[0] ?? "").split("\n");
  expect(lines, "two lines").toHaveLength(2);
  const [line = "", tutor = ""] = lines;
  expect(line, "the first line: exercise, number, how far, the input").toContain(first);
  const prefix = `${messageOf("de", "resultTutor")} `;
  expect(tutor.startsWith(prefix), "the page's tutor page").toBe(true);
  const address = tutor.slice(prefix.length);
  expectTutorAddress(address, here, id, n);
  const response = await request.get(address);
  expect(response.status(), `${address} answers`).toBe(200);
  expect(await response.text(), "the tutor page has the exercise").toContain(id);
}

/**
 * The tests of an explainer's content, for the content in `root`/src: what every app runs (e2e/explainer.e2e.ts).
 * Without JavaScript every page as its content says, previous and next, the app's own components and the checks of
 * its exercise components. What the runtime does the same in every app is explainerRuntimeTests.
 */
export function explainerTests(root = "."): void {
  explainerSuite(root, "content");
}

/**
 * The tests of the explainer's runtime on the content in `root`/src: the exercises of each type, the videos, the tutor
 * ways, the start page, the self-assessments, what is stored. The template folder and the fixtures of
 * lernapps/app-templates run them (e2e/runtime.e2e.ts); an app does not, its scaffold has no such file: they test the
 * runtime, which is the same in every app, not the app's content.
 */
export function explainerRuntimeTests(root = "."): void {
  explainerSuite(root, "runtime");
}

/** The contrast ratio (WCAG 2.1) of two computed `rgb(…)` colours. */
function contrastOf(foreground: string, background: string): number {
  const luminance = (colour: string) => {
    const [red, green, blue] = (colour.match(/[\d.]+/g) ?? ["0", "0", "0"]).slice(0, 3).map((value) => {
      const channel = Number(value) / 255;
      return channel <= 0.03928 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * red! + 0.7152 * green! + 0.0722 * blue!;
  };
  const [light, dark] = [luminance(foreground), luminance(background)].sort((a, b) => b - a);
  return (light! + 0.05) / (dark! + 0.05);
}

/** Only at desktop width, in a test of what does not depend on the width; what a page shows is tested at 360 px too. */
const desktopOnly = (page: Page) => test.skip((page.viewportSize()?.width ?? 0) <= 400, "only at desktop width");

function explainerSuite(root: string, part: "content" | "runtime"): void {
  const app = outline(root);
  const content = part === "content";

  test.describe("explainer", () => {
    test.describe.configure({ mode: "parallel" });
    test.use({ reducedMotion: "reduce" });

    if (content)
      test.describe("without JavaScript", () => {
        test.use({ javaScriptEnabled: false });

        for (const lang of app.languages) {
          for (const item of app.pages[lang] ?? []) {
            test(`${item.url || "./"}: headings, sections, formulas, figures and anchors as in the content`, async ({
              page,
            }) => {
              await page.goto(`./${item.url}`);
              const main = page.locator("main");
              const headings = await main.locator("h1, h2, h3, h4, h5, h6").evaluateAll((elements) =>
                elements.map((element) => ({
                  level: Number(element.tagName.slice(1)),
                  text: (element.textContent ?? "").replace(/\s+/g, " ").trim(),
                })),
              );
              // as the page's text folds: a no-break or narrow no-break space in a title (a protected unit, a grouped
              // number) is white space to the browser, so it is folded in the content's heading too
              const folded = item.headings.map(({ level, text }) => ({
                level,
                text: text.replace(/\s+/g, " ").trim(),
              }));
              expect(headings, "the heading levels follow the nesting").toEqual(folded);
              for (const section of item.sections) {
                const heading = page.locator(`[id="${section.id}"]`);
                await expect(heading, `section ${section.id}`).toBeVisible();
                await expect(heading).toHaveText(section.title);
              }
              // the formulas of the content; an exercise component's no-JS task, from its describe, and what a component draws itself
              // (a fraction as <math> in its island) are not content
              const formulas = await main
                .locator("math")
                .evaluateAll(
                  (elements) =>
                    elements.filter((math) => !math.closest(".explainer-described, .explainer-island")).length,
                );
              expect(formulas, "one <math> per formula").toBe(item.formulas);
              for (const name of item.figures) {
                await expect(
                  main.getByRole("img", { name, exact: true }).first(),
                  `the figure "${name}"`,
                ).toBeVisible();
              }
              await expectAnchors(page);
              await expectLanguages(page, item, app.languages);
              await expectExercises(page, item);
              await expectNojs(page, item);
              await expectVideos(page, item);
              await expectVocabularies(page, item);
            });
          }

          for (const scheme of ["light", "dark"] as const) {
            test.describe(`${scheme} mode`, () => {
              test.use({ colorScheme: scheme });
              for (const item of (app.pages[lang] ?? []).filter((entry) => entry.figures.length > 0)) {
                test(`${item.url || "./"}: the text of the drawn figures has 4.5:1 against the page`, async ({
                  page,
                }) => {
                  await page.goto(`./${item.url}`);
                  const colours = await page.evaluate(() => {
                    const background = getComputedStyle(document.body).backgroundColor;
                    return [...document.querySelectorAll(".block-drawing text")].map((text) => ({
                      text: text.textContent ?? "",
                      fill: getComputedStyle(text).fill,
                      background,
                    }));
                  });
                  for (const { text, fill, background } of colours) {
                    expect(
                      contrastOf(fill, background),
                      `"${text}" (${fill} on ${background}) in ${scheme} mode`,
                    ).toBeGreaterThanOrEqual(4.5);
                  }
                });
              }
            });
          }

          for (const item of app.others[lang] ?? []) {
            test(`${item.url || "./"}: its heading, its links and anchors, its languages`, async ({ page }) => {
              await page.goto(`./${item.url}`);
              await expect(page.locator("main h1")).toHaveText(item.title);
              await expectAnchors(page);
              await expectLanguages(page, item, app.languages);
              // only a content page starts a tutor; the start page says what it is
              await expect(page.locator(".explainer-tutor"), "no way to the tutor here").toHaveCount(0);
              if (item.kind === "start") {
                await expect(page.locator(".explainer-tutor-about h2")).toHaveText(messageOf(item.lang, "tutorTitle"));
              }
            });
          }

          test(`${lang}: previous and next form one chain over all pages`, async ({ page }) => {
            desktopOnly(page);
            const order = (app.pages[lang] ?? []).map((item) => item.url);
            const first = order[0];
            if (first === undefined) throw new Error(`no page in ${lang}`);
            const relative = (url: string) => {
              const path = new URL(url).pathname;
              const at = order.find((candidate) => path.endsWith(`/${candidate}`));
              return at ?? path;
            };
            const forward: string[] = [];
            await page.goto(`./${first}`);
            for (let step = 0; step <= order.length; step++) {
              forward.push(relative(page.url()));
              const next = page.locator('a[rel="next"]');
              if ((await next.count()) === 0) break;
              // the next page before its links count: a large page may still load when the loop looks again
              const here = page.url();
              await next.click();
              await page.waitForURL((url) => url.href !== here);
            }
            expect(forward, "next leads through every page in order").toEqual(order);
            const backward: string[] = [];
            for (let step = 0; step <= order.length; step++) {
              backward.push(relative(page.url()));
              const previous = page.locator('a[rel="prev"]');
              if ((await previous.count()) === 0) break;
              const here = page.url();
              await previous.click();
              await page.waitForURL((url) => url.href !== here);
            }
            expect(backward, "previous leads back through every page").toEqual([...order].reverse());
          });
        }
      });

    // every table of the content at 360 px, in every language: none makes its page wider, and one wider than its box
    // says so and scrolls by the keyboard (lernapps/apps#417)
    if (content)
      test.describe("tables at 360 px", () => {
        test.skip(({ viewport }) => (viewport?.width ?? 0) > 400, "the tables are checked at 360 px");
        for (const lang of app.languages) {
          test(`${lang}: no table makes a page wider; one wider than its column says so and the keyboard scrolls it`, async ({
            page,
          }) => {
            for (const item of app.pages[lang] ?? []) await expectTables(page, item.url);
          });
        }
      });

    // with JavaScript in German, one exercise of each type per page; the other languages render the same code
    test.describe("with JavaScript", () => {
      // at the narrowest width only, where the feedback is hardest to keep in view: the exercises' logic is the same
      // at every width, and the hooks stay fast
      test.skip(({ viewport }) => (viewport?.width ?? 0) > 400, "the exercises run at 360 px");
      if (!content)
        for (const item of app.pages["de"] ?? []) {
          const types = new Map<string, ExerciseOutline>();
          for (const exercise of item.exercises) if (!types.has(exercise.type)) types.set(exercise.type, exercise);
          if (types.size === 0) continue;
          test(`${item.url}: one exercise of each type checks its answers (${[...types.keys()].join(", ")})`, async ({
            page,
          }) => {
            for (const exercise of types.values()) {
              if (exercise.kind === "question") await checkQuestion(page, item.url, exercise);
              else if (exercise.kind === "open") await checkOpenTask(page, item.url, exercise);
              else if (exercise.kind === "language") await checkLanguageTask(page, item.url, exercise);
              else if (exercise.kind === "speaking") continue; // nothing to check: its own tests record and rate
              else await checkGenerated(page, item.url, exercise);
            }
            // with its exercises answered, the page still does not scroll sideways at 360 px: a long inline code in an
            // option or a feedback breaks inside it
            const sideways = await page.evaluate(
              () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
            );
            expect(sideways, `${item.url} does not scroll sideways at 360 px`).toBeLessThanOrEqual(0);
            // only an open task keeps something in sessionStorage, and scrolling to the last exercise may mark the page read
            expect(
              (await page.evaluate(() => Object.keys(localStorage))).filter(
                (key) => !/^lernapps:[^:]+:read$/.test(key),
              ),
            ).toEqual([]);
            const kept = await page.evaluate(() => Object.keys(sessionStorage));
            expect(
              kept.filter((key) => !/^lernapps:[^:]+:antwort:/.test(key)),
              "nothing else in the tab",
            ).toEqual([]);
            expect(kept.length, "an answer per open task").toBe(types.has("open-task") ? 1 : 0);
          });
        }
      if (!content)
        for (const item of app.pages["de"] ?? []) {
          if (item.audio.length === 0) continue;
          test(`${item.url}: the audio loads nothing before a click, and the tempo buttons set the tempo`, async ({
            page,
          }) => {
            await checkAudio(page, item);
          });
          test(`${item.url}: where the control has no tempo menu, buttons beside the player set the tempo`, async ({
            page,
          }) => {
            await checkTempoButtons(page, item);
          });
        }
      if (!content)
        test.describe("speaking tasks", () => {
          for (const item of app.pages["de"] ?? []) {
            for (const task of item.speaking) {
              test(`${item.url}: ${task.id} records, compares and rates, and keeps the recording in memory`, async ({
                page,
                baseURL,
              }) => {
                await checkSpeaking(page, item, task, new URL(baseURL ?? page.url()).origin);
              });
              test(`${item.url}: ${task.id} without a microphone says it aloud and still rates`, async ({ page }) => {
                await checkSpeakingWithoutMicrophone(page, item, task);
              });
            }
          }
        });
      if (!content)
        for (const item of app.pages["de"] ?? []) {
          if (item.videos.length === 0) continue;
          test(`${item.url}: the videos load nothing before a click, the player after it, directly once chosen`, async ({
            page,
            baseURL,
          }) => {
            await checkVideos(page, item, new URL(baseURL ?? page.url()).origin);
          });
        }
      if (!content)
        for (const item of app.pages["de"] ?? []) {
          if (item.models.length === 0) continue;
          test(`${item.url}: a 3D model loads only on the click, turns, hides a part, and resets`, async ({ page }) => {
            await checkModels(page, item);
          });
        }
      if (!content)
        for (const item of app.pages["de"] ?? []) {
          if (item.vocabularies.length === 0) continue;
          test(`${item.url}: a vocabulary block covers a language and uncovers each word`, async ({ page }) => {
            await checkVocabulary(page, item);
          });
        }
      if (!content)
        for (const item of app.pages["de"] ?? []) {
          if (item.selfTests.length === 0) continue;
          test(`${item.url}: a self-test gives feedback on a pick, no arrow key answers`, async ({ page }) => {
            await checkSelfTests(page, item);
          });
        }
      if (content)
        for (const item of app.pages["de"] ?? []) {
          if (item.components.length === 0) continue;
          test(`${item.url}: each component hydrates without a console error (${item.components.map((component) => component.name).join(", ")})`, async ({
            page,
          }) => {
            // an SQL field loads its engine and databases on its first run, each a few seconds with large data
            const sql = item.components.filter((component) => component.engine === "sql").length;
            if (sql > 0) test.setTimeout(30_000 + sql * 30_000);
            await checkComponents(page, item);
            expect(
              (await page.evaluate(() => [...Object.keys(localStorage), ...Object.keys(sessionStorage)])).filter(
                (key) => !/^lernapps:[^:]+:read$/.test(key),
              ),
            ).toEqual([]);
          });
        }
    });

    // everything below tests the runtime
    if (content) return;

    // the start page shows what the app holds: every chapter with every page, without a click, with and without
    // JavaScript, at every width (#255)
    for (const javaScriptEnabled of [true, false]) {
      test.describe(javaScriptEnabled ? "the start page with JavaScript" : "the start page without JavaScript", () => {
        test.use({ javaScriptEnabled });
        for (const lang of app.languages) {
          test(`${lang}: every chapter with every page is visible without a click`, async ({ page }) => {
            const start = (app.others[lang] ?? []).find((item) => item.kind === "start");
            await page.goto(`./${start?.url ?? ""}`);
            for (const item of app.pages[lang] ?? []) {
              const key = item.url.split("/").filter(Boolean).slice(-2).join("/");
              await expect(page.locator(`main a[data-page-key="${key}"]`), `${item.title} is listed`).toBeVisible();
            }
          });
        }
      });
    }

    for (const item of (app.pages["de"] ?? []).filter((candidate) =>
      candidate.exercises.some((exercise) => exercise.kind === "generated"),
    )) {
      test(`${item.url}: the address holds the task of each exercise, and the tutor button gives them to the prompt`, async ({
        page,
      }) => {
        await page.addInitScript(() => {
          const copied: string[] = [];
          Object.assign(window, { copied });
          Object.defineProperty(navigator, "clipboard", {
            configurable: true,
            value: { writeText: (text: string) => (copied.push(text), Promise.resolve()) },
          });
        });
        await page.goto(`./${item.url}`);
        await showAllSections(page);
        const ids = item.exercises.flatMap((exercise) => (exercise.kind === "generated" ? [exercise.id] : []));
        // the task numbers are in the address as soon as the page runs; "Neue Aufgabe" changes only its exercise's
        for (const id of ids) {
          await expect.poll(() => new URL(page.url()).searchParams.get(id), `${id} is in the address`).not.toBeNull();
        }
        const first = ids[0];
        if (first === undefined) return;
        const before = new URL(page.url()).searchParams;
        await page.locator(`[id="${first}"] .explainer-new-task`).click();
        const after = new URL(page.url()).searchParams;
        expect(after.get(first), "the exercise's task changes").not.toBe(before.get(first));
        for (const id of ids.slice(1)) expect(after.get(id), `${id} stays`).toBe(before.get(id));
        // the bar's button copies the prompt with the page's address once copying the text is switched on
        const tutor = await switchOn(page, messageOf("de", "tutorOther"));
        await expect(tutor.locator(".explainer-tutor-go")).toHaveText("Tutor");
        await expect(tutor.locator(".explainer-tutor-go")).toHaveAttribute("aria-label", messageOf("de", "tutorCopy"));
        await tutor.locator(".explainer-tutor-go").click();
        await expect(tutor.locator(".explainer-tutor-status")).toHaveText(messageOf("de", "tutorCopied"));
        const copied = await page.evaluate(() => (window as unknown as { copied: string[] }).copied);
        const [prompt = "", ...markdown] = (copied[0] ?? "").split("\n");
        // the start prompt, the tutor page with the page's task numbers, then the tutor page's Markdown
        const address = /https?:\/\/\S+/.exec(prompt)?.[0] ?? "";
        expect(new URL(address).searchParams.get(first), "the task number in the tutor page's address").toBe(
          after.get(first),
        );
        expect(`${new URL(address).origin}${new URL(address).pathname}`).toBe(new URL("tutor/", page.url()).href);
        expect(markdown.join("\n"), "the tutor page's Markdown, with the guide").toContain("## So leitest du an");
        expect(markdown.join("\n"), "and the exercise").toContain(`### Aufgabe ${first}`);
        // the way stays on, on this device
        await page.reload();
        await expect(tutor.locator(".explainer-tutor-go")).toBeVisible();
      });
    }

    const generatedPage = (app.pages["de"] ?? []).find((candidate) =>
      candidate.exercises.some((exercise) => exercise.kind === "generated"),
    );
    if (generatedPage !== undefined) {
      const exercise = generatedPage.exercises.find((candidate) => candidate.kind === "generated");
      test(`${generatedPage.url}: way A, the provider link names the page's tutor page with the page's task numbers`, async ({
        page,
        request,
      }) => {
        if (exercise?.kind !== "generated") return;
        const opened = await recordOpen(page);
        await page.goto(`./${generatedPage.url}?${exercise.id}=${SEED}#${exercise.id}`);
        const n = taskNumber(SEED, taskSeeds(exercise.spec, exercise.data).length);
        const assistant = await firstAssistant(page);
        const template = assistant.url;
        test.skip(!template.includes("{prompt}"), "the app's first assistant takes no prompt in its address");
        await (await switchOn(page, assistant.name)).locator(".explainer-tutor-go").click();
        const addresses = await opened();
        expect(addresses, "one assistant opens").toHaveLength(1);
        const prompt = promptOf(template, addresses[0] ?? "");
        const found = prompt.match(/https?:\/\/\S+/g) ?? [];
        expect(found, "one address: the tutor page").toHaveLength(1);
        const [address = ""] = found;
        expectTutorAddress(address, page.url(), undefined, undefined);
        expect(new URL(address).searchParams.get(exercise.id), "the task number").toBe(String(n));
        expect(prompt, "in the learner's voice: be my tutor").toContain("Tutor");
        const response = await request.get(address);
        expect(response.status(), "the tutor page answers").toBe(200);
        expect(await response.text()).toContain('<main id="anleitung">');
      });

      /** The first line of way B1: the tutor page and the task in one sentence. */
      const stuckFirst = (line: string, here: string, n: number) => {
        const address = /https?:\/\/\S+/.exec(line)?.[0] ?? "";
        expectTutorAddress(address, here, exercise?.id ?? "", n);
        expect(line).toBe(
          messageOf("de", "stuckAsk", {
            url: address,
            exercise: exercise?.id ?? "",
            number: messageOf("de", "resultNumber", { n: String(n) }),
          }),
        );
        return address;
      };

      test(`${generatedPage.url}: way B1, "Warum?" after a wrong answer opens the assistant with the input and the app's message word for word`, async ({
        page,
        request,
      }) => {
        if (exercise?.kind !== "generated") return;
        const opened = await recordOpen(page);
        const { spec, data, templates } = exercise;
        const seeds = taskSeeds(spec, data);
        const n = taskNumber(SEED, seeds.length);
        const task = generate(spec, seeds[n - 1] ?? n, data);
        const question = questionFor(spec, task, "de", templates);
        await page.goto(`./${generatedPage.url}?${exercise.id}=${SEED}#${exercise.id}`);
        const assistant = await firstAssistant(page);
        const template = assistant.url;
        test.skip(!template.includes("{prompt}"), "the app's first assistant takes no prompt in its address");
        await expect(page.locator(`[id="${questionId(question)}"] legend.question-text`)).toBeVisible();
        await switchOn(page, assistant.name);
        const wrong = task.mistakes.length > 0 ? answerFor(spec, task, question, 0) : wrongAnswer(question);
        await answerQuestion(page, question, wrong);
        await expect(feedback(page, questionId(question))).toContainText(questionMessagesIn("de").wrong);
        // what the app shows under the verdict, without its offer to try again
        const shown = (await feedback(page, questionId(question)).locator(".question-diagnosis").allTextContents())
          .slice(0, -1)
          .join(" ");
        if (task.mistakes.length > 0) {
          expect(shown, "the message of the mistake").toBe(diagnose(spec, task, question, wrong, "de", templates));
        }
        // in the row of "Prüfen" and "Lösung", "Warum?" after the wrong answer
        const help = page.locator(`[id="${exercise.id}"] .question-actions button.explainer-help`);
        await expect(help).toHaveText(`${assistant.name.charAt(0).toUpperCase()}${messageOf("de", "helpWhy")}`);
        await expect(help).toHaveAttribute("aria-label", messageOf("de", "helpWhyLabel", { name: assistant.name }));
        await help.click();
        const addresses = await opened();
        expect(addresses, "one assistant opens").toHaveLength(1);
        const prompt = promptOf(template, addresses[0] ?? "");
        const [first = "", ...rest] = prompt.split("\n");
        const address = stuckFirst(first, page.url(), n);
        expect(rest).toEqual([
          messageOf("de", "stuckInput", {
            input: answerShown(question, wrong, "de"),
            tries: messageOf("de", "resultTry"),
          }),
          messageOf("de", "stuckMessage", { message: shown.replace(/\s+/g, " ").trim() }),
        ]);
        expect((await request.get(address)).status(), `${address} answers`).toBe(200);
      });

      test(`${generatedPage.url}: way B1 before the first input, the sentence with the tutor page and the task alone`, async ({
        page,
      }) => {
        if (exercise?.kind !== "generated") return;
        const opened = await recordOpen(page);
        const n = taskNumber(SEED, taskSeeds(exercise.spec, exercise.data).length);
        await page.goto(`./${generatedPage.url}?${exercise.id}=${SEED}#${exercise.id}`);
        const assistant = await firstAssistant(page);
        const template = assistant.url;
        test.skip(!template.includes("{prompt}"), "the app's first assistant takes no prompt in its address");
        const button = page.locator(`[id="${exercise.id}"] .question-actions button.explainer-help`);
        await expect(button, "no help before a tutor is on").toBeHidden();
        await switchOn(page, assistant.name);
        await expect(button, "there before the first input").toHaveText(
          `${assistant.name.charAt(0).toUpperCase()}${messageOf("de", "help")}`,
        );
        await button.click();
        const addresses = await opened();
        expect(addresses, "one assistant opens").toHaveLength(1);
        const lines = promptOf(template, addresses[0] ?? "").split("\n");
        expect(lines, "the sentence alone").toHaveLength(1);
        stuckFirst(lines[0] ?? "", page.url(), n);
      });

      test(`${generatedPage.url}: way B2, on a page a tutor opened "Warum?" copies the lines and opens nothing`, async ({
        page,
      }) => {
        if (exercise?.kind !== "generated") return;
        const copied = await recordClipboard(page);
        const opened = await recordOpen(page);
        const { spec, data, templates } = exercise;
        const seeds = taskSeeds(spec, data);
        const n = taskNumber(SEED, seeds.length);
        const task = generate(spec, seeds[n - 1] ?? n, data);
        const question = questionFor(spec, task, "de", templates);
        await page.goto(`./${generatedPage.url}?${exercise.id}=${SEED}&via=tutor#${exercise.id}`);
        await expect(page.locator(`[id="${questionId(question)}"] legend.question-text`)).toBeVisible();
        const wrong = task.mistakes.length > 0 ? answerFor(spec, task, question, 0) : wrongAnswer(question);
        await answerQuestion(page, question, wrong);
        await expect(feedback(page, questionId(question))).toContainText(questionMessagesIn("de").wrong);
        // on a page a tutor opened, help is there without switching a tutor on
        await page.locator(`[id="${exercise.id}"] .question-actions button.explainer-help`).click();
        await expect.poll(() => copied.length, "the lines are copied").toBe(1);
        expect(await opened(), "no new chat").toEqual([]);
        const lines = (copied[0] ?? "").split("\n");
        expect(lines[0], "the task first").toBe(
          messageOf("de", "stuckTask", {
            exercise: exercise.id,
            number: messageOf("de", "resultNumber", { n: String(n) }),
          }),
        );
        expect(lines[1]).toBe(
          messageOf("de", "stuckInput", {
            input: answerShown(question, wrong, "de"),
            tries: messageOf("de", "resultTry"),
          }),
        );
        expect(lines[2]).toMatch(/^Die App sagt: „.+“$/);
        const prefix = `${messageOf("de", "resultTutor")} `;
        expect(lines.at(-1)?.startsWith(prefix), "the tutor page last").toBe(true);
        expectTutorAddress((lines.at(-1) ?? "").slice(prefix.length), page.url(), exercise.id, n);
      });

      test(`${generatedPage.url}: on a page a tutor opened, "Zurück" in the row copies the result line once the solution shows`, async ({
        page,
        request,
      }) => {
        if (exercise?.kind !== "generated") return;
        const copied = await recordClipboard(page);
        const { spec, data, templates } = exercise;
        const seeds = taskSeeds(spec, data);
        const n = taskNumber(SEED, seeds.length);
        const task = generate(spec, seeds[n - 1] ?? n, data);
        const question = questionFor(spec, task, "de", templates);
        await page.goto(`./${generatedPage.url}?${exercise.id}=${SEED}&via=tutor#${exercise.id}`);
        await expect(page.locator(`[id="${questionId(question)}"] legend.question-text`)).toBeVisible();
        const wrong = task.mistakes.length > 0 ? answerFor(spec, task, question, 0) : wrongAnswer(question);
        await answerQuestion(page, question, wrong);
        await page.getByRole("button", { name: questionMessagesIn("de").showSolution, exact: true }).click();
        const back = page.locator(`[id="${exercise.id}"] .question-actions button.explainer-help`);
        await expect(back).toHaveAttribute(
          "aria-label",
          messageOf("de", "helpBackLabel", { name: messageOf("de", "tutorSomeone") }),
        );
        const here = page.url();
        await back.click();
        await expectResultLine(
          request,
          copied,
          here,
          `, ${exercise.id}, Nr. ${n}: ${messageOf("de", "resultSolution")}`,
          exercise.id,
          n,
        );
      });

      test(`${generatedPage.url}: "Zurück zum Tutor" copies the tutor page and the tasks of a generated exercise`, async ({
        page,
        request,
      }) => {
        if (exercise?.kind !== "generated") return;
        const copied = await recordClipboard(page);
        const { spec, data, templates } = exercise;
        const seeds = taskSeeds(spec, data);
        const n = taskNumber(SEED, seeds.length);
        const task = generate(spec, seeds[n - 1] ?? n, data);
        const question = questionFor(spec, task, "de", templates);
        await page.goto(`./${generatedPage.url}?${exercise.id}=${SEED}&via=tutor#${exercise.id}`);
        await expect(page.locator(`[id="${questionId(question)}"] legend.question-text`)).toBeVisible();
        const wrong = task.mistakes.length > 0 ? answerFor(spec, task, question, 0) : wrongAnswer(question);
        await answerQuestion(page, question, wrong);
        await expect(feedback(page, questionId(question))).toContainText(questionMessagesIn("de").wrong);
        const here = page.url();
        // at the top and at the end of the page
        await expect(page.getByRole("button", { name: messageOf("de", "backToTutor") })).toHaveCount(2);
        const back = page.locator(".explainer-back-end button");
        await back.click();
        // the tab stays open, and the button says it is copied and where to paste it
        await expect(back).toHaveText(messageOf("de", "backToTutorDone"));
        await expect(page.locator(".explainer-back-end [role=status]")).toHaveText(
          messageOf("de", "backToTutorCopied", { name: messageOf("de", "tutorSomeoneTo") }),
        );
        const status = `${messageOf("de", "resultOpen")} (${messageOf("de", "resultTry")}, ${messageOf("de", "resultInput", { input: answerShown(question, wrong, "de") })})`;
        await expectSessionLines(request, copied, here, `- ${exercise.id}, Nr. ${n}: ${status}.`, exercise.id);
      });
    }

    const firstPage = (app.pages["de"] ?? [])[0];
    if (firstPage !== undefined) {
      test("the start page switches an assistant on for every page, and off again", async ({ page }) => {
        await page.goto("./");
        const choose = page.locator("select.explainer-tutor-choose");
        await expect(choose, "none at first").toHaveValue("");
        const names = await choose
          .locator("option")
          .evaluateAll((options) => options.map((option) => (option as HTMLOptionElement).value));
        const name = names[1] ?? "";
        await choose.selectOption(name);
        await page.goto(`./${firstPage.url}`);
        const tutor = page.locator(".explainer-tutor");
        await expect(tutor.locator(".explainer-tutor-bar")).toBeVisible();
        await expect(tutor.locator("details.explainer-tutor-off")).toBeHidden();
        await expect(tutor.locator(".explainer-tutor-go")).toHaveText("Tutor");
        if (name !== "copy")
          await expect(tutor.locator(".explainer-tutor-go")).toHaveAttribute("aria-label", new RegExp(name));
        await page.goto("./");
        await expect(choose).toHaveValue(name);
        await choose.selectOption("");
        await page.goto(`./${firstPage.url}`);
        await expect(tutor.locator(".explainer-tutor-bar")).toBeHidden();
        await expect(page.locator("button.explainer-help").first(), "no help without a tutor").toBeHidden();
      });

      test("the start page keeps the learner's needs for every explainer or this app; way A names them", async ({
        page,
      }) => {
        await page.goto("./");
        const needs = page.locator("dialog.explainer-tutor-needs");
        await expect(needs, "closed at first").toBeHidden();
        await page.locator("button.explainer-tutor-needs-open").click();
        await expect(needs, "opened by Einstellungen").toBeVisible();
        const language = needs.locator("select.explainer-tutor-language");
        await expect(language, "the first language only with andere-muttersprache").toBeHidden();
        await needs.locator('input.explainer-tutor-need[value="kurze-schritte"]').check();
        await needs.locator('input.explainer-tutor-need[value="andere-muttersprache"]').check();
        await expect(language).toBeVisible();
        await language.selectOption("tr");
        const stored = (key: string) => page.evaluate((name) => localStorage.getItem(name), key);
        expect(
          JSON.parse((await stored("lernapps:settings:explainer:tutor-bedarf")) ?? "null"),
          "for every explainer",
        ).toEqual({
          needs: ["kurze-schritte", "andere-muttersprache"],
          language: "tr",
        });
        await needs.locator('input.explainer-tutor-needs-scope[value="app"]').check();
        const own = await page.evaluate(() =>
          Object.keys(localStorage).find(
            (key) => /^lernapps:[a-z0-9-]+:settings:tutor-bedarf$/.test(key) && !key.startsWith("lernapps:settings:"),
          ),
        );
        expect(own, "for this app only, under its own prefix").toBeDefined();
        await needs.locator("button.explainer-tutor-needs-done").click();
        await expect(needs, "closed by Fertig").toBeHidden();
        await page.reload();
        await page.locator("button.explainer-tutor-needs-open").click();
        await expect(needs.locator('input.explainer-tutor-needs-scope[value="app"]')).toBeChecked();
        await expect(needs.locator('input.explainer-tutor-need[value="kurze-schritte"]')).toBeChecked();

        const opened = await recordOpen(page);
        await page.goto(`./${firstPage.url}`);
        const assistant = await firstAssistant(page);
        test.skip(!assistant.url.includes("{prompt}"), "the app's first assistant takes no prompt in its address");
        await (await switchOn(page, assistant.name)).locator(".explainer-tutor-go").click();
        const prompt = promptOf(assistant.url, (await opened())[0] ?? "");
        const address = /https?:\/\/\S+/.exec(prompt)?.[0] ?? "";
        expect(new URL(address).searchParams.get("bedarf"), "the needs in the tutor page's query").toBe(
          "kurze-schritte,andere-muttersprache",
        );
        expect(prompt, "the first language in the learner's voice").toContain("Meine Muttersprache ist Türkisch.");
      });
    }

    for (const item of app.pages["de"] ?? []) {
      const component = item.components.find((candidate) => candidate.exercise && candidate.id !== undefined);
      if (component?.id === undefined) continue;
      const id = component.id;
      // the client module places the help button of way B; the islands module hydrates the component: held back in
      // turn, so that each loads first once
      for (const [first, held] of [
        ["the component", "**/assets/index-*.js"],
        ["the client module", "**/assets/islands-*.js"],
      ] as const) {
        test(`${item.url}: on a page a tutor opened, ${component.name} has its help button once, ${first} loaded first`, async ({
          page,
        }) => {
          const errors: string[] = [];
          page.on("console", (message) => {
            if (message.type() === "error") errors.push(message.text());
          });
          page.on("pageerror", (error) => errors.push(error.message));
          await page.route(held, async (route) => {
            await new Promise((resolve) => setTimeout(resolve, 500));
            await route.continue();
          });
          await page.goto(`./${item.url}?via=tutor#${id}`);
          const element = page.locator(`[id="${id}"]`);
          await expect(element).toHaveAttribute("data-hydrated", "");
          // outside the component's island, which Vue owns: neither a mismatch nor lost with a new render
          const help = element.locator("button.explainer-help");
          await expect(help, "once").toHaveCount(1);
          await expect(help).toBeVisible();
          await expect(element.locator(".explainer-island button.explainer-help"), "not in the island").toHaveCount(0);
          await element.locator(".explainer-new-task").click();
          await expect(help, "once after a new task").toHaveCount(1);
          await expect(help).toBeVisible();
          await answerRejected(page, component);
          await expect(help, "after a wrong answer").toContainText(messageOf("de", "helpWhy"));
          expect(errors, "no console error").toEqual([]);
        });
      }
    }

    for (const item of app.pages["de"] ?? []) {
      const component = item.components.find((candidate) => candidate.exercise && candidate.id !== undefined);
      if (component?.id === undefined) continue;
      const id = component.id;
      test(`${item.url}: "Zurück zum Tutor" copies the tutor page and the tasks of the exercise component ${component.name}`, async ({
        page,
        request,
      }) => {
        const copied = await recordClipboard(page);
        await page.goto(`./${item.url}?${id}=3&via=tutor#${id}`);
        const element = page.locator(`[id="${id}"]`);
        await expect(element).toHaveAttribute("data-hydrated", "");
        const n = await answerRejected(page, component);
        const here = page.url();
        await page
          .getByRole("button", { name: messageOf("de", "backToTutor") })
          .first()
          .click();
        // and the input, when the logic module has show, as it gives it, which the test does not know
        const status = `${messageOf("de", "resultOpen")} (${messageOf("de", "resultTry")}`;
        await expectSessionLines(request, copied, here, `- ${id}, Nr. ${n}: ${status}`, id);
      });
    }

    test.describe("a self-assessment", () => {
      test.skip(({ viewport }) => (viewport?.width ?? 0) > 400, "the self-assessments run at 360 px");
      for (const assessment of app.assessments) {
        test(`${assessment.url}: a run with every answer right says each page asked is known`, async ({ page }) => {
          await runAssessment(page, app, assessment, true);
          await expectResult(page, assessment, "known");
          const total = String(assessment.items.length);
          await expect(page.locator(".explainer-assessment-score")).toHaveText(
            messageOf("de", "assessmentScore", { right: total, total }),
          );
        });

        test(`${assessment.url}: opened by a tutor, a run keeps nothing and copies its result for the chat`, async ({
          page,
          request,
        }) => {
          const copied = await recordClipboard(page);
          await page.goto(`./${assessment.url}?via=tutor`);
          // its own "Zurück zum Tutor", at the end: none at the top
          await expect(page.locator(".explainer-back")).toHaveCount(0);
          const errors: string[] = [];
          page.on("pageerror", (error) => errors.push(error.message));
          await page.locator(".explainer-assessment-begin").click();
          for (let step = 0; step < assessment.steps; step++) {
            const last = step === assessment.steps - 1;
            const view = page.locator(`.explainer-assessment-step[data-step="${step}"]`);
            // an exercise component answered, then emptied: it counts as not answered
            for (const item of assessment.items.filter((candidate) => candidate.step === step)) {
              const component = app.pages["de"]
                ?.find((candidate) => candidate.url === item.page)
                ?.components.find((candidate) => candidate.exercise && candidate.id === item.id);
              const example = component?.examples?.accepted;
              if (example === undefined) continue;
              const element = view.locator(`[data-key="${item.key}"] .explainer-component`);
              await expect(element).toHaveAttribute("data-hydrated", "");
              await answerComponent(element, component, example.answer);
              if (component?.engine === "sql") await element.locator(".explainer-sql-input").fill("");
              else await element.evaluate(emitAnswer, undefined);
            }
            // each component has ids of its own
            const ids = await view.locator("[id]").evaluateAll((nodes) => nodes.map((node) => node.id));
            expect(ids.length, `step ${step}: ids once`).toBe(new Set(ids).size);
            await view
              .getByRole("button", { name: messageOf("de", last ? "assessmentFinish" : "assessmentNext"), exact: true })
              .click();
          }
          expect(errors, "no error in the page").toEqual([]);
          await expectResult(page, assessment, "read");
          expect(await storedKeys(page), "a run for the tutor keeps nothing").toEqual([]);
          await expect(page.locator(".explainer-assessment-delete")).toHaveCount(0);
          await page.getByRole("button", { name: messageOf("de", "backToTutor"), exact: true }).click();
          await expect.poll(() => copied.length).toBe(1);
          const lines = (copied[0] ?? "").split("\n");
          expect(lines[0]).toBe(messageOf("de", "assessmentBackLine"));
          const prefix = `${messageOf("de", "resultTutor")} `;
          const tutor = lines.find((line) => line.startsWith(prefix))?.slice(prefix.length) ?? "";
          // the link of the next round last: the same self-assessment, opened by the tutor
          const [nextBefore = ""] = messageOf("de", "assessmentNextRound").split("{url}");
          const next = new URL(lines.at(-1)?.slice(nextBefore.length) ?? "");
          expect(next.pathname.endsWith(`/${assessment.url}`), "the next round's link").toBe(true);
          expect(next.searchParams.get("via")).toBe("tutor");
          const url = new URL(tutor);
          expect(url.pathname.endsWith(`/${assessment.url}tutor/`), "the self-assessment's tutor page").toBe(true);
          for (const item of assessment.items) expect(url.searchParams.get(item.key) ?? "").toMatch(/(^|-)offen$/);
          expect((await request.get(tutor)).status(), "the tutor page answers").toBe(200);
        });

        test(`${assessment.url}: a run without an answer stays on the device, goes to the tutor and is deleted`, async ({
          page,
          request,
        }) => {
          const opened = await recordOpen(page);
          await runAssessment(page, app, assessment, false);
          await expectResult(page, assessment, "read");
          expect(await storedKeys(page)).toHaveLength(1);
          // kept: the page shows it again, and the offer names it
          await page.reload();
          await expect(page.locator(".explainer-assessment-result")).toBeVisible();
          await expectResult(page, assessment, "read");
          await page.goto(`./${assessment.offer}`);
          await expect(page.locator(".explainer-assessment-link")).toHaveText(messageOf("de", "assessmentOfferLast"));
          await page.locator(".explainer-assessment-link").click();
          // to the tutor: the tutor page with each exercise's result in its address, which answers
          const select = page.locator(".explainer-assessment-way");
          const first = (await select.locator("option").first().textContent()) ?? "";
          await select.selectOption({ index: 0 });
          await page.locator(".explainer-assessment-go").click();
          const [address = ""] = await opened();
          expect(address, `opens ${first}`).not.toBe("");
          const tutor = /https?:\/\/\S+\/tutor\/\?\S+/.exec(decodeURIComponent(address))?.[0] ?? "";
          const url = new URL(tutor);
          expect(url.pathname.endsWith(`/${assessment.url}tutor/`), "the self-assessment's tutor page").toBe(true);
          for (const item of assessment.items) expect(url.searchParams.get(item.key) ?? "").toMatch(/(^|-)offen$/);
          expect((await request.get(tutor)).status(), "the tutor page answers").toBe(200);
          // deleted
          await page.getByRole("button", { name: messageOf("de", "assessmentDelete"), exact: true }).click();
          await expect(page.locator(".explainer-assessment-intro")).toBeVisible();
          expect(await storedKeys(page)).toEqual([]);
        });
      }
    });

    test.describe("the feedback mode", () => {
      const [first, second] = app.pages["de"] ?? [];
      const notesOf = (page: Page) =>
        page.evaluate(() => {
          const key = Object.keys(localStorage).find((name) => name.endsWith(":feedback-notes"));
          return key === undefined ? [] : (JSON.parse(localStorage.getItem(key) ?? "[]") as { text: string }[]);
        });
      const t = (key: Parameters<typeof messageOf>[1], params?: Record<string, string>) => messageOf("de", key, params);

      test("switched on at the end of a page, notes on two pages, kept, copied in the app's order, deleted, ended", async ({
        page,
      }) => {
        desktopOnly(page);
        test.skip(first === undefined || second === undefined, "needs two content pages");
        if (first === undefined || second === undefined) return;
        const copied = await recordClipboard(page);
        await page.goto(`./${first.url}`);
        const panel = page.locator("aside.explainer-feedback");
        await expect(panel).toBeHidden();
        expect(await page.evaluate(() => Object.keys(localStorage)), "nothing before the switch").toEqual([]);
        // the way in, at the end of the page's content; the first time, the bar opens on its help
        await page.locator("main .explainer-feedback-invite button").click();
        await expect(panel).toBeVisible();
        await expect(panel.locator(".explainer-feedback-help")).toBeVisible();
        await panel.getByRole("button", { name: t("feedbackHelpDone"), exact: true }).click();
        await expect(panel.locator(".explainer-feedback-help")).toBeHidden();
        // a note on the first text block, with the text marked in it as its quote
        const block = page.locator('main .explainer-block[data-block-type="text"]').first();
        const marked = await block.evaluate((element) => {
          const paragraph = element.querySelector("p") ?? element;
          const range = document.createRange();
          range.selectNodeContents(paragraph);
          const selection = document.getSelection();
          selection?.removeAllRanges();
          selection?.addRange(range);
          return selection?.toString().replace(/\s+/g, " ").trim() ?? "";
        });
        expect(marked, "the block has text to mark").not.toBe("");
        await block.hover();
        await block.locator(":scope > .explainer-feedback-add").click();
        const form = panel.locator("form.explainer-feedback-form");
        await expect(form).toBeVisible();
        await expect(form.locator(".explainer-feedback-quote")).toContainText(marked.slice(0, 40));
        await form.getByLabel(t("feedbackYourNote")).fill("Erste Notiz");
        await form.getByRole("button", { name: t("feedbackSave"), exact: true }).click();
        await expect(form).toBeHidden();
        await expect(panel.locator(".explainer-feedback-note")).toHaveCount(1);
        await expect(block.locator(":scope > .explainer-feedback-add .explainer-feedback-badge")).toHaveText("1");
        // on the next page the mode is still on, and the note is listed
        await page.goto(`./${second.url}`);
        await expect(panel).toBeVisible();
        await expect(panel.locator(".explainer-feedback-help")).toBeHidden();
        await expect(panel.locator(".explainer-feedback-note")).toHaveCount(1);
        const other = page.locator("main .explainer-block").first();
        await other.hover();
        await other.locator(":scope > .explainer-feedback-add").click();
        await expect(form.locator(".explainer-feedback-quote")).toBeHidden();
        await form.getByLabel(t("feedbackYourNote")).fill("Zweite Notiz");
        await form.getByRole("button", { name: t("feedbackSave"), exact: true }).click();
        await page.reload();
        await expect(panel.locator(".explainer-feedback-note")).toHaveCount(2);
        // copied: the first page before the second, the marked text quoted, then the note
        await panel.getByRole("button", { name: t("feedbackCopy"), exact: true }).click();
        await expect(panel.locator(".explainer-feedback-status")).not.toBeEmpty();
        const text = copied.at(-1) ?? "";
        expect(text).toContain(t("feedbackCount", { count: "2" }));
        expect(text.indexOf(`### ${first.title}`), "the first page first").toBeGreaterThan(-1);
        expect(text.indexOf(`### ${first.title}`)).toBeLessThan(text.indexOf(`### ${second.title}`));
        expect(text).toContain(`> ${t("feedbackMarked", { text: shorten(marked, SELECTION_LENGTH) })}`);
        expect(text.indexOf("Erste Notiz")).toBeLessThan(text.indexOf("Zweite Notiz"));
        // the link to a new issue, where the build found the repository: it copies the notes at once and opens the
        // issue with a comment in its body that says to paste them (nothing is loaded from GitHub here)
        const issue = panel.locator("a.explainer-feedback-issue");
        if ((await issue.count()) > 0) {
          const href = new URL((await issue.getAttribute("href")) ?? "");
          expect(href.pathname).toMatch(/^\/[^/]+\/[^/]+\/issues\/new$/);
          expect(href.searchParams.get("title")).toMatch(/^Feedback: /);
          expect(href.searchParams.get("body")).toBe(t("feedbackIssueBody"));
          await page.context().route("https://github.com/**", (route) => route.abort());
          const before = copied.length;
          const opened = page.context().waitForEvent("page");
          await issue.click();
          await (await opened).close();
          await expect(panel.locator(".explainer-feedback-status")).toHaveText(t("feedbackCopiedForIssue"));
          expect(copied.slice(before), "copied on opening the issue").toEqual([text]);
        }
        // one deleted, then all, after the question
        await panel
          .locator(".explainer-feedback-note")
          .first()
          .getByRole("button", { name: t("feedbackDelete") })
          .click();
        await expect(panel.locator(".explainer-feedback-note")).toHaveCount(1);
        page.once("dialog", (dialog) => void dialog.accept());
        await panel.getByRole("button", { name: t("feedbackDeleteAll"), exact: true }).click();
        await expect(panel.locator(".explainer-feedback-note")).toHaveCount(0);
        expect(await notesOf(page)).toEqual([]);
        // ended: the bar and the buttons go; only that the help was seen stays on the device
        await panel.getByRole("button", { name: t("feedbackOff"), exact: true }).click();
        await expect(panel).toBeHidden();
        await expect(page.locator(".explainer-feedback-add")).toHaveCount(0);
        const kept = await page.evaluate(() =>
          Object.keys(localStorage).map((key) => [
            key.replace(/^.*:/, ""),
            JSON.parse(localStorage.getItem(key) ?? ""),
          ]),
        );
        expect(kept.filter(([name]) => name !== "read")).toEqual([["feedback", { on: false, seen: true }]]);
        // switched on again, the bar does not open on its help
        await page.locator("main .explainer-feedback-invite button").click();
        await expect(panel).toBeVisible();
        await expect(panel.locator(".explainer-feedback-help")).toBeHidden();
      });

      test("?feedback switches it on; a note whose block changed is marked so", async ({ page }) => {
        desktopOnly(page);
        if (first === undefined) return;
        await page.goto(`./${first.url}?feedback`);
        const panel = page.locator("aside.explainer-feedback");
        await expect(panel).toBeVisible();
        expect(new URL(page.url()).searchParams.has("feedback"), "the address without the parameter").toBe(false);
        await page.evaluate(() => {
          const key = Object.keys(localStorage).find((name) => name.endsWith(":feedback"));
          if (key === undefined) throw new Error("the mode's state is not kept");
          const notes = [
            {
              id: "x",
              created: "2026-01-01T00:00:00.000Z",
              lang: "de",
              url: `${location.origin}${location.pathname}`,
              page: document.title,
              pageOrder: 0,
              position: "1",
              blockId: "00000000",
              blockType: "text",
              blockOrder: 1,
              excerpt: "",
              text: "Zu einem alten Stand",
            },
          ];
          localStorage.setItem(key.replace(/:feedback$/, ":feedback-notes"), JSON.stringify(notes));
        });
        await page.reload();
        await expect(panel.locator(".explainer-feedback-note[data-changed] .explainer-feedback-changed")).toHaveText(
          t("feedbackChanged"),
        );
      });

      test("the start page offers it to teachers and parents", async ({ page }) => {
        desktopOnly(page);
        await page.goto("./");
        const about = page.locator("main .explainer-feedback-about");
        await expect(about.getByRole("heading", { name: t("feedbackStartTitle") })).toBeVisible();
        await about.getByRole("button", { name: t("feedbackStartOn") }).click();
        await expect(page.locator("aside.explainer-feedback")).toBeVisible();
      });
    });

    const multiSection = (app.pages["de"] ?? []).find((candidate) => candidate.sections.length >= 2);
    if (multiSection !== undefined) {
      test("the section stepper shows one section at a time on desktop, scrolls on mobile, and updates the progress bar", async ({
        page,
      }) => {
        await page.goto(`./${multiSection.url}`);
        const sections = page.locator("main.explainer > section.explainer-section");
        const progress = page.locator(".explainer-progress");
        // the progress bar is a page's place among the app's content pages: an app with one has none
        const lessons = (app.pages["de"] ?? []).filter((candidate) => candidate.kind === "page").length;
        if (lessons < 2) await expect(progress, "one content page, no progress bar").toHaveCount(0);
        const wide = (page.viewportSize()?.width ?? 1280) >= 768;
        if (wide) {
          await expect(sections.nth(0)).toBeVisible();
          await expect(sections.nth(1)).toBeHidden();
          if (lessons >= 2) await expect(progress).toHaveAttribute("aria-valuenow", "1");
          await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
          await page.locator("main .explainer-step-next").click();
          await expect(sections.nth(0)).toBeHidden();
          await expect(sections.nth(1)).toBeVisible();
          if (lessons >= 2) await expect(progress).toHaveAttribute("aria-valuenow", "2");
          await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);
          await page.locator("main .explainer-stepper-step").first().click();
          await expect(sections.nth(0)).toBeVisible();
          await expect(sections.nth(1)).toBeHidden();
          await page.locator("main .explainer-stepper-all").click();
          await expect(sections.nth(0)).toBeVisible();
          await expect(sections.nth(1)).toBeVisible();
          // opening with a hash jumps straight to that section on desktop
          const secondHeading = sections.nth(1).locator(":scope > h2");
          const secondId = await secondHeading.getAttribute("id");
          if (secondId) {
            await page.goto(`./${multiSection.url}#${secondId}`);
            await expect(sections.nth(0)).toBeHidden();
            await expect(sections.nth(1)).toBeVisible();
          }
        } else {
          // mobile hides the stepper bar for natural vertical scrolling, and scrolling advances the progress bar
          await expect(page.locator("main .explainer-stepper")).toBeHidden();
          await expect(sections.nth(0)).toBeVisible();
          await expect(sections.nth(1)).toBeVisible();
          await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
          if (lessons >= 2) {
            await expect(progress.locator(".explainer-progress-fill")).toHaveAttribute("style", /width:\s*100%/);
          }
        }
      });
    }

    test("nothing is stored on the device", async ({ page, context }) => {
      const urls = app.languages.flatMap((lang) => [...(app.others[lang] ?? []), ...(app.pages[lang] ?? [])]);
      for (const item of urls) {
        await page.goto(`./${item.url}`);
        const stored = await page.evaluate(() => [...Object.keys(localStorage), ...Object.keys(sessionStorage)]);
        expect(stored, `${item.url} stores nothing`).toEqual([]);
      }
      expect(await context.cookies()).toEqual([]);
    });
  });
}
