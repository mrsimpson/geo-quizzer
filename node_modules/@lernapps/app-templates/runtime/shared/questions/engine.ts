// One question in the browser, for every archetype that has questions (@lernapps/app-templates/questions): the page
// has rendered it (render.ts); startQuestion makes it live. A complete answer gets its feedback, right or wrong, with
// the most specific reason of a wrong answer; then the solution shows: the background of every option with the right
// ones and the learner's choice marked, the explanation and further reading. A question can also be tried again
// (retry), as an exercise is; a wrong matching or ordering then marks its wrong pairs or places and says how many are right, without the
// right entries, a wrong categorization marks the items put elsewhere, each with its hint, without the right category, and a wrong multiple choice gives the background of one wrong option chosen at most, so that it tells
// no option as right. The question's own texts are in the page's language (the option `lang`, German by
// default). The browser imports only this module of the questions (@lernapps/app-templates/questions/engine), which
// has no build-time code: its types and the id of a question. Used on the element that renderQuestion rendered:
//
//   startQuestion(element, question);
import { moveFocus } from "@lernapps/tooling/a11y";
import { translator } from "@lernapps/tooling/i18n";
import { textsIn } from "../languages.ts";
import { resetOrdering, startOrdering } from "./order.ts";
import { INCOMPLETE_MESSAGE, QUESTION_MESSAGES } from "./render.ts";
import {
  hash,
  isComplete,
  isCorrect,
  matchedPairs,
  missesRight,
  optionLabel,
  placeTwice,
  retryReasons,
  shuffled,
  wrongReasons,
  type Answer,
  type Categorization,
  type Question,
} from "./question.ts";

/** The learner's answer as the form holds it; undefined when nothing is given yet. */
export function readAnswer(question: Question, form: HTMLFormElement): Answer | undefined {
  const checked = [...form.querySelectorAll<HTMLInputElement>("input:checked")].map((input) => input.value);
  switch (question.type) {
    case "single-choice":
      return checked[0] === undefined ? undefined : Number(checked[0]);
    case "multiple-choice":
      return checked.map(Number);
    case "true-false":
      return checked[0] === undefined ? undefined : checked[0] === "true";
    case "number":
      return form.querySelector<HTMLInputElement>("input")?.value ?? "";
    case "ordering": {
      // the place of each entry is its place in the list the learner arranged; a list left as it was shown is no answer
      const list = form.querySelector<HTMLElement>(".question-order");
      if (list && list.dataset["arranged"] === undefined) return undefined;
      const answer: number[] = [];
      form.querySelectorAll<HTMLElement>(".question-order > li[data-item]").forEach((entry, place) => {
        answer[Number(entry.dataset["item"])] = place;
      });
      return answer;
    }
    case "matching": {
      const answer: number[] = [];
      for (const select of form.querySelectorAll<HTMLSelectElement>("select[data-left]")) {
        answer[Number(select.dataset["left"])] = select.value === "" ? -1 : Number(select.value);
      }
      return answer;
    }
    case "categorization": {
      const answer: number[] = [];
      for (const entry of form.querySelectorAll<HTMLElement>(".question-categorize > li[data-item]")) {
        const checked = entry.querySelector<HTMLInputElement>("input:checked");
        answer[Number(entry.dataset["item"])] = checked === null ? -1 : Number(checked.value);
      }
      return answer;
    }
  }
}

/** The indices of the options the learner chose, for the question types with options. */
function chosenOptions(question: Question, answer: Answer): number[] {
  if (question.type !== "single-choice" && question.type !== "multiple-choice") return [];
  return typeof answer === "number" ? [answer] : typeof answer === "object" ? [...answer] : [];
}

export { questionId, type Answer, type Question } from "./question.ts";

/** What a page that runs one question may set. */
export interface StartQuestionOptions {
  /** Shows the options of a choice in an order given by this seed and the question; as rendered without one. */
  seed?: number;
  /** The page's language, for the feedback (German by default; the question is already in it). */
  lang?: string;
  /** What went wrong in a wrong answer, e.g. a typical mistake; shown under the feedback before any other reason. */
  diagnose?: (answer: Answer) => string | undefined;
  /**
   * A wrong answer may be tried again, as an exercise does: the controls stay open, the feedback says why the answer
   * is wrong and offers "Lösung zeigen"; the solution shows only after the right answer or that button. Without it,
   * as in a quiz round, every complete answer locks the question and shows its solution at once.
   */
  retry?: boolean;
  /**
   * Called on each complete answer, right or wrong; once in a quiz round, where the answer locks the question. `said`
   * is what the feedback says about a wrong answer, word for word as the question's texts have it (its formulas as
   * written): the reasons, each with its option, without the verdict, the count of right pairs or places and the offer
   * to try again; "" for a right one.
   */
  onAnswer?: (answer: Answer, right: boolean, said: string) => void;
  /** Called once, when the solution shows. */
  onReveal?: () => void;
  /** How a text of the question that the feedback quotes becomes HTML (its formulas); plain text without it. */
  format?: (text: string) => string;
}

/**
 * Makes the ordering list of a rendered question live (handle and buttons) and, with `again`, mixes it anew and
 * unanswers it first, for a page that asks the same question in several runs (the self-assessment). Does nothing for
 * another type of question. A wrong entry's mark goes when the learner moves it.
 */
export function startOrderingIn(item: HTMLElement, lang?: string, again = false): void {
  const list = item.querySelector<HTMLElement>(".question-order");
  const status = item.querySelector<HTMLElement>(".question-order-status");
  if (!list || !status) return;
  const t = translator(textsIn(QUESTION_MESSAGES, lang ?? "de"));
  if (again) resetOrdering(list);
  startOrdering(list, status, {
    announce: (name, place, total) => t("orderPlace", { item: name, place, total }),
    onMove: (entry) => {
      entry.classList.remove("question-pair-wrong");
      entry.querySelector(".question-order-wrong")?.remove();
    },
  });
}

/**
 * Makes one rendered question (`item`, the element of renderQuestion) live: the button to check it shows; a complete
 * answer gets its feedback, with a wrong one the most specific reason the question gives (the diagnosis, the
 * background of each wrong option chosen, a number's typical mistake, else its hint). Then the solution shows: the
 * background of every option with the right ones and the learner's choice marked, the explanation and further
 * reading; the controls are locked, the button to the next question shows if there is one, and the focus moves to the
 * feedback. With `retry`, a wrong answer keeps the controls open and offers "Lösung zeigen" instead; its feedback
 * stays while the learner changes the answer, as the hint to correct it, until the next check. An incomplete answer
 * is asked to be completed, in the words of the question's type.
 */
export function startQuestion(item: HTMLElement, question: Question, options: StartQuestionOptions = {}): void {
  const t = translator(textsIn(QUESTION_MESSAGES, options.lang ?? "de"));
  const form = item.querySelector("form");
  const feedback = item.querySelector<HTMLElement>(".question-feedback");
  const check = item.querySelector<HTMLButtonElement>(".question-check");
  const next = item.querySelector<HTMLButtonElement>(".question-next");
  if (!form || !feedback || !check) return;
  const doc = item.ownerDocument;
  // the options of a choice in an order of their own, from the seed and the question
  const fieldset = item.querySelector("fieldset");
  if (
    options.seed !== undefined &&
    fieldset &&
    (question.type === "single-choice" || question.type === "multiple-choice")
  ) {
    const labels = [...fieldset.querySelectorAll(".question-option")];
    for (const index of shuffled(labels.length, options.seed ^ hash(question.id))) {
      const label = labels[index];
      if (label) fieldset.append(label);
    }
  }
  const actions = item.querySelector<HTMLElement>(".question-actions");
  if (actions) actions.hidden = false;
  // "Lösung zeigen", after a wrong answer of a question that may be tried again
  let solve: HTMLButtonElement | undefined;
  if (options.retry === true) {
    solve = doc.createElement("button");
    solve.type = "button";
    solve.className = "question-solve";
    solve.textContent = t("showSolution");
    solve.hidden = true;
    check.after(" ", solve);
  }
  // what the feedback says about the answer, for onAnswer
  let said: string[] = [];
  // `told`: whether it is a reason, which onAnswer passes on; a count of right pairs or places is none
  const line = (text: string, option?: string, told = true) => {
    if (told) said.push(option === undefined ? text : `${optionLabel(option)} ${text}`);
    const why = doc.createElement("p");
    why.className = told ? "question-diagnosis" : "question-count";
    if (option !== undefined) {
      const name = doc.createElement("strong");
      const colon = optionLabel(option).slice(option.length);
      if (options.format) name.innerHTML = `${options.format(option)}${colon}`;
      else name.textContent = optionLabel(option);
      why.append(name, " ");
    }
    if (options.format) why.insertAdjacentHTML("beforeend", options.format(text));
    else why.append(text);
    feedback.append(why);
  };
  let answered = false;
  let last: Answer | undefined;

  // an ordering: the learner arranges the list, which always gives each place once
  startOrderingIn(item, options.lang);
  /** Unmarks an entry of an ordering that was marked wrong, e.g. after the learner moved it. */
  const unmarkPlace = (entry: HTMLElement) => {
    entry.classList.remove("question-pair-wrong");
    entry.querySelector(".question-order-wrong")?.remove();
  };
  /** Unmarks an item of a categorization that was marked wrong, and takes its hint away. */
  const unmarkItem = (entry: HTMLElement) => {
    entry.classList.remove("question-pair-wrong");
    for (const mark of entry.querySelectorAll(".question-item-wrong, .question-diagnosis")) mark.remove();
    for (const control of entry.querySelectorAll("input")) control.removeAttribute("aria-invalid");
    entry.querySelector("fieldset")?.removeAttribute("aria-describedby");
  };
  /**
   * Marks the items of a categorization put elsewhere, each with its hint beside it, and says how many are right. No
   * category is named. The hints are what the feedback says about the answer (onAnswer).
   */
  const markItems = (categorization: Categorization, answer: Answer) => {
    const matched = matchedPairs(categorization, answer);
    for (const entry of form.querySelectorAll<HTMLElement>(".question-categorize > li[data-item]")) {
      unmarkItem(entry);
      const index = Number(entry.dataset["item"]);
      const item = categorization.items[index];
      if (matched[index] !== false || item === undefined) continue;
      entry.classList.add("question-pair-wrong");
      for (const control of entry.querySelectorAll("input")) control.setAttribute("aria-invalid", "true");
      // a mark for a screen reader in the group's name, beside the ✗ that the stylesheet draws
      const mark = doc.createElement("span");
      mark.className = "question-item-wrong question-sr";
      mark.textContent = ` (${t("categorizedWrong")})`;
      entry.querySelector("legend")?.append(mark);
      const hint = doc.createElement("p");
      hint.className = "question-diagnosis";
      hint.id = `${entry.closest(".question")?.id ?? categorization.id}-hinweis-${index}`;
      if (options.format) hint.innerHTML = options.format(item.hint);
      else hint.textContent = item.hint;
      entry.append(hint);
      entry.querySelector("fieldset")?.setAttribute("aria-describedby", hint.id);
      said.push(`${optionLabel(item.text)} ${item.hint}`);
    }
    line(t("categorizedRight", { right: matched.filter(Boolean).length, total: matched.length }), undefined, false);
  };
  /**
   * Marks the pairs of a matching answer, or the items of an ordering, that are wrong and says how many are right;
   * unmarks one on a change.
   */
  const markPairs = (answer: Answer) => {
    const matched = matchedPairs(question, answer);
    if (matched.length === 0) return;
    for (const select of form.querySelectorAll<HTMLSelectElement>("select[data-left]")) {
      const wrong = matched[Number(select.dataset["left"])] === false;
      select.closest("li")?.classList.toggle("question-pair-wrong", wrong);
      if (wrong) select.setAttribute("aria-invalid", "true");
      else select.removeAttribute("aria-invalid");
    }
    for (const entry of form.querySelectorAll<HTMLElement>(".question-order > li[data-item]")) {
      unmarkPlace(entry);
      if (matched[Number(entry.dataset["item"])] !== false) continue;
      // a mark for a screen reader, beside the ✗ that the stylesheet draws
      const mark = doc.createElement("span");
      mark.className = "question-order-wrong question-sr";
      mark.textContent = ` (${t("placedWrong")})`;
      entry.classList.add("question-pair-wrong");
      entry.append(mark);
    }
    const right = matched.filter(Boolean).length;
    line(
      t(question.type === "ordering" ? "placesRight" : "pairsRight", { right, total: matched.length }),
      undefined,
      false,
    );
  };
  // a changed item of a categorization: its mark and hint go, and the verdict on the whole answer with its count
  form.addEventListener("change", (event) => {
    const input = event.target;
    if (question.type !== "categorization" || !(input instanceof HTMLInputElement)) return;
    const entry = input.closest<HTMLElement>(".question-categorize > li");
    if (entry) unmarkItem(entry);
    feedback.textContent = "";
    feedback.className = "question-feedback";
  });
  form.addEventListener("change", (event) => {
    const select = event.target;
    if (!(select instanceof HTMLSelectElement) || select.dataset["left"] === undefined) return;
    select.closest("li")?.classList.remove("question-pair-wrong");
    select.removeAttribute("aria-invalid");
  });

  /**
   * The solution: every option's background, the right ones marked, the learner's last choice marked too. A right
   * answer to a question with options needs no background of the options: it would only repeat what the learner knew,
   * so only the explanation and the links show.
   */
  const reveal = (right = false) => {
    answered = true;
    const solution = item.querySelector<HTMLElement>(".question-reveal");
    if (right && (question.type === "single-choice" || question.type === "multiple-choice")) {
      const infos = solution?.querySelector<HTMLElement>(".question-infos");
      if (infos) infos.hidden = true;
    }
    // a categorization: each item's line of the category the learner chose, if it is one that counts
    if (question.type === "categorization" && Array.isArray(last)) {
      (last as readonly number[]).forEach((category, index) => {
        const entry = solution?.querySelector<HTMLElement>(`[data-item="${index}"]`);
        if (!entry) return;
        const badge = doc.createElement("span");
        badge.className = "question-badge question-badge-chosen";
        badge.textContent = t("yourChoice");
        const counted = entry.querySelector<HTMLElement>(`[data-category="${category}"]`);
        if (counted) {
          counted.append(" ", badge);
          return;
        }
        // a choice that does not count: the item is marked, and the badge says what was chosen
        const name = question.categories[category] ?? "";
        if (options.format) badge.insertAdjacentHTML("beforeend", `: ${options.format(name)}`);
        else badge.append(`: ${name}`);
        entry.classList.replace("question-info-right", "question-info-chosen");
        entry.querySelector(".question-info-head")?.append(" ", badge);
      });
    }
    for (const index of last === undefined ? [] : chosenOptions(question, last)) {
      const option = solution?.querySelector<HTMLElement>(`[data-option="${index}"]`);
      if (!option) continue;
      option.classList.add("question-info-chosen");
      const badge = doc.createElement("span");
      badge.className = "question-badge question-badge-chosen";
      badge.textContent = t("yourChoice");
      option.querySelector(".question-info-head")?.append(" ", badge);
    }
    if (solution) solution.hidden = false;
    // further reading: a small "i" at the right of the feedback's first line, its words its name and tooltip; beside
    // the feedback, not in it, so that the status a screen reader announces is the feedback alone
    const more = solution?.querySelector<HTMLElement>(".question-more");
    const row = feedback.parentElement;
    row?.querySelector(".question-more-early")?.remove();
    if (more && row?.classList.contains("question-feedback-row") && feedback.textContent !== "") row.append(more);
    for (const control of form.querySelectorAll<HTMLInputElement | HTMLSelectElement | HTMLButtonElement>(
      "input, select, .question-order button",
    )) {
      control.disabled = true;
    }
    check.hidden = true;
    if (solve) solve.hidden = true;
    if (next) next.hidden = false;
    options.onReveal?.();
  };

  form.addEventListener("submit", (event) => {
    event.preventDefault();
    if (answered) return;
    const answer = readAnswer(question, form);
    if (!isComplete(question, answer)) {
      // what is missing, in the words of the question's type; an ordering also says when it gives a place twice, a
      // number field when what it has is no number ("1/6", "115 Grad"), with an example of the kind of number asked
      // for that is not the answer
      const given = readAnswer(question, form);
      const typed = question.type === "number" && typeof given === "string" ? given.trim() : "";
      if (question.type === "number" && typed !== "") {
        const whole = Number.isInteger(question.answer);
        const value = whole ? (question.answer === 12 ? 7 : 12) : question.answer === 2.5 ? 1.5 : 2.5;
        const example = (options.lang ?? "de") === "de" ? String(value).replace(".", ",") : String(value);
        feedback.textContent = t(whole ? "unreadableWholeNumber" : "unreadableNumber", { example });
      } else feedback.textContent = t(placeTwice(question, given) ? "placeTwice" : INCOMPLETE_MESSAGE[question.type]);
      feedback.className = "question-feedback";
      return;
    }
    last = answer;
    said = [];
    const right = isCorrect(question, answer);
    feedback.className = `question-feedback ${right ? "question-right" : "question-wrong"}`;
    feedback.textContent = t(right ? "right" : "wrong");
    if (!right) {
      // the most specific reason: the diagnosis, else what the question says about this answer; the background of a
      // chosen option only where the solution does not show it right away
      const diagnosis = options.diagnose?.(answer);
      // a categorization that may be tried again gives each hint beside its item (markItems)
      const beside = options.retry === true && question.type === "categorization";
      const reasons =
        diagnosis !== undefined
          ? [{ text: diagnosis }]
          : beside
            ? []
            : options.retry === true
              ? retryReasons(question, answer)
              : wrongReasons(question, answer).filter((reason) => reason.option === undefined);
      for (const reason of reasons) line(reason.text, reason.option);
      // a multiple choice that may be tried again says neither which chosen options are right nor that one is missing
      // (missingRight would tell the chosen ones as right): only that each needs another look (lernapps/apps#417)
      const choices = options.retry === true && question.type === "multiple-choice";
      const missing = !choices && missesRight(question, answer);
      if (diagnosis === undefined && missing) line(t("missingRight"));
      if (choices) line(t("checkEachChoice"));
      else if (options.retry === true && !beside && reasons.length === 0 && !missing) {
        line(t(question.type === "true-false" ? "lookAgainStatement" : "lookAgain"));
      }
      // a matching or ordering question that may be tried again: how many pairs or places are right, and the wrong ones
      // marked; the solution stays hidden, so the right entries are not given away
      if (beside) markItems(question as Categorization, answer);
      else if (options.retry === true) markPairs(answer);
    }
    // further reading shows at once after a wrong answer too, not only under "Lösung"
    if (!right && options.retry === true && !item.querySelector(".question-feedback-row > .question-more")) {
      const more = item.querySelector<HTMLElement>(".question-reveal .question-more");
      const row = feedback.parentElement;
      if (more && row?.classList.contains("question-feedback-row")) {
        const copy = more.cloneNode(true) as HTMLElement;
        copy.classList.add("question-more-early");
        row.append(copy);
      }
    }
    const told = said.join(" ");
    if (!right && options.retry === true) line(t("tryAgain"));
    options.onAnswer?.(answer, right, told);
    if (right || options.retry !== true) reveal(right);
    else if (solve) solve.hidden = false;
    // the focus on the feedback, not on the button below the background: the feedback stays in view, a screen
    // reader reads it, and the next tab stops are the links of the background, then the button
    moveFocus(feedback);
  });
  solve?.addEventListener("click", () => {
    if (answered) return;
    reveal();
    // the focus on the solution, which shows below the feedback in place of the button
    moveFocus(item.querySelector<HTMLElement>(".question-reveal") ?? feedback);
  });
}
