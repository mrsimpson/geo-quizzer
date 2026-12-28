# Architecture Decisions

The explainer's decisions, besides the generic ones.

## The Creator Writes Only Content

The explainer is a deep scaffold. The runtime brings rendering, navigation, formulas, figures, exercises, accessibility,
languages and the page without JavaScript. The creator writes YAML in `src/`, and a Vue component only where no block
fits. The build fails on any other file in `src/`. So the schema fixes the structure, and an explainer app writes no
architecture of its own. Rejected: free code in an explainer, which nobody could check.

```arc42
:::decision
id: dec-explainer-only-content
title: An explainer is its content, components only where no block fits
status: accepted
date: 2026-10-16
addresses: qg-checkable, qg-understandable, con-runtime-unchanged, con-component-rules
:::
```

## Every Page Complete Without JavaScript

Every fact is in a block and rendered at build. An exercise shows its solution folded, a component its `nojs` text. So
the page is complete without JavaScript, and the client only adds to it. `lernapps check` opens every page a second time
with JavaScript off. The optional self-assessment (`dec-self-assessment`) is the one exception: it needs the browser and
holds no content of its own.

Formulas are set at build too; the browser has no formula renderer. So a generated exercise may draw a chemical formula
only from a list, and the page holds it for every value. Rejected: meaning only inside a component or a live exercise;
a formula renderer in the client, which would make every page with an exercise larger.

```arc42
:::decision
id: dec-explainer-complete-without-js
title: Every explainer page is complete without JavaScript
status: accepted
date: 2026-10-16
addresses: qg-explainer-readable-without-js, qg-accessibility
:::
```

## A Fixed Size per Component

Explainer pages are read like text, so they must load quickly. So each component stays within a fixed size of its own
code, and Vue loads once per page. A component that needs more is split or becomes a built-in block. Rejected: no
limit, which suits interactive apps but not text-heavy pages.

```arc42
:::decision
id: dec-explainer-component-size
title: A fixed size per component
status: accepted
date: 2026-10-16
addresses: con-component-rules, qg-explainer-readable-without-js
:::
```

## Task Numbers in the Address

A link shared in class, a deep link and the tutor must name the same task. So every seeded exercise numbers its
distinct tasks, and the page's address holds the number of each exercise.

```arc42
:::decision
id: dec-explainer-task-numbers
title: The task number in the address is the one identifier of a task
status: accepted
date: 2026-10-16
addresses: qg-checkable
:::
```

## One Tutor Page per Page, the One Source, Two Ways to It

A chat assistant fetches only addresses its user wrote into a message, not addresses inside a fetched file. So each
content page has one tutor page that holds everything the tutor needs, and every way to the tutor names just this
address. Its query says where the learner is: the task numbers, and for way B the exercise.

The tutor page is lean HTML with a visible guide, so parents and teachers see what the tutor gets. It says whom the
tutor helps and how it guides, then gives the page's content and its exercises with every task number, all worked out.
So the tutor calculates nothing and can hand out any further task. The guide is the only place with rules: prompts and
lines speak in the learner's voice, and the app writes no `llms.txt`.

Learners come with two needs. Way A, "Mit <name> lernen" beside the page title, asks for help with the page. The tutor
leads through it section by section. Way B, "Hilfe" or "Warum?" in an exercise, names the task, the input and the app's
message. The tutor starts from that message. "Zurück zum Tutor" brings the results back into the running chat. Input and
message leave the page only with the learner's click.

Rejected: one tutor page per chapter (too long); task files or a tutor file beside the page (a second source, not
fetched); a static page per task number (too many); only the values per number (the tutor calculated wrongly); rules
in prompts or in `llms.txt` (they contradicted the tutor page); a prompt that lists every file (unreadable); a Markdown
page alone (browsers download it); hidden instructions (they look like prompt injection).

```arc42
:::decision
id: dec-tutor-page
title: One short tutor page per page, the one source of what the tutor gets, two ways to it
status: accepted
date: 2026-10-26
addresses: qg-privacy, qg-understandable, con-no-request-before-click
:::
```

## The Scope Gives the Tutor the Whole Learning Path

To judge an open answer, a tutor needs the content of the whole learning path: for a test, what the class learnt
counts. The material, such as photos of worksheets, is seen only while building. So the creator's assistant writes the
scope: continuous prose in its own words, beside the content it describes, in each page, optionally each chapter, and
the app. The app's scope also says what does not belong to it. A scope beside its page stays in step with it.

The build writes the scope per page, per chapter and for the app, for no menu and no search engine. Each tutor page
links its page's scope. The tutor reads it before judging an open answer. If it cannot fetch it, it asks the learner to
allow it and does not answer from general knowledge. This revises `dec-tutor-page`: the tutor page is the source of the
task, the scope the source of the content. Rejected: a summary page for the learner (a second page to keep in step); one
file for the whole scope (it drifts from the pages); a list instead of prose (the exact content is missing).

```arc42
:::decision
id: dec-scope
title: The scope, prose of the whole learning path in the creator's own words, gives the tutor the content
status: accepted
date: 2026-10-30
addresses: qg-understandable
:::
```

## An Exercise Component Computes Its Table of Tasks

An exercise component's values and results live in its code, which the build cannot read as a declaration. As prose,
its tasks did not all fit on the tutor page. So the component's logic module may give the tutor what a `generated`
exercise gives: the task once as a template, the inputs of each task, the answer of each typical mistake, and an answer
as text. The build computes the table from these and checks it against the component's check for every task number. So
the table cannot drift from the code. Without these exports the tutor page keeps the prose, and the build gives a hint.
Rejected: outputs as expressions (terms, trees and sets have none); shorter prose (the tutor would still read values
from text); a task file per number (not fetched, `dec-tutor-page`).

```arc42
:::decision
id: dec-component-table
title: An exercise component computes its table of tasks for the tutor, checked against check
status: accepted
date: 2026-10-26
addresses: qg-checkable, qg-understandable
:::
```

## The Explainer Checks an Exercise Component's Answer

Each exercise component drew its own "Prüfen" and reported its own result. Every app built the button anew, the tutor
got the answer only if the component sent it, and a component could report another result than its logic. So a
component is only the input of its task: it reports the learner's answer. The explainer draws "Prüfen" in the row of
the other exercises, checks the answer with the logic module, gives the feedback and passes it on to the tutor. The
old way of reporting a result is an error in the build, with what to do instead. Rejected: the component's own button
with shared CSS (a stopgap); "Prüfen" inside the component, whose DOM Vue owns; two-way binding, since nothing flows
back into the component.

```arc42
:::decision
id: dec-explainer-checks
title: The explainer draws "Prüfen" and checks an exercise component's answer with its logic module
status: accepted
date: 2026-10-26
addresses: qg-checkable, qg-accessibility
:::
```

## Feedback Holds for the Answer It Judged

A child changed a component's answer after "Richtig!" and still saw "Richtig!" beside a wrong answer. And "Prüfen"
without an answer said the same for every kind of exercise. So "Richtig!" and the solution go when the answer changes,
since a component does not lock as a question does once its solution shows. A wrong answer's feedback stays until the
next "Prüfen", since its reason helps to correct, and "Lösung zeigen" offers the solution again. Without an answer, the message says what is
missing for that kind of exercise. The reason also stays while the component emits `undefined`, as a query edited but
not run yet does. Only the component's own "Zurücksetzen" clears it: the component emits `reset` (#295). Rejected:
treating an empty list as no answer (it may be right); clearing a wrong answer's feedback on every change (its reason
would go); reading `undefined` as a reset (a query being edited would lose its reason at the first key).

```arc42
:::decision
id: dec-feedback-for-checked-answer
title: Feedback holds for the answer it judged, and "Prüfen" without an answer says what is missing
status: accepted
date: 2026-11-26
addresses: qg-understandable, qg-checkable
:::
```

## An Ordering Is Arranged, Not Numbered, and Its Wrong Places Are Marked

An ordering is a list that the learner arranges: each entry has a handle to drag and two buttons to move it up or down,
and the handle takes the arrow keys. The list shows the order as it stands, always holds each place once and is always
complete. The entry follows the pointer, a dashed slot shows where it lands and the others glide aside. In an exercise
that may be tried again, a wrong ordering marks the entries in a wrong place by colour, a sign and a hidden text, and
says how many are right. The solution stays hidden. Rejected: a menu of places per entry (the order cannot be seen, a
place can be given twice, and a phone needs many taps); dragging alone (not reachable by keyboard or screen reader, and
unreliable on touch screens); showing the right place (it gives the solution away).

```arc42
:::decision
id: dec-ordering-places
title: An ordering is arranged by dragging or by buttons, and a wrong ordering marks the entries out of place
status: accepted
date: 2026-11-26
addresses: qg-understandable, qg-checkable
:::
```

## A Categorization Names Its One Criterion and Explains Each Item

Apps sorted items with matching and repeated labels, or with their own components. Categories mixed causes, places and
rules, so an item fitted several; labels were cut to one item and gave it away; the feedback gave a count and no reason,
or gave the solution. So a categorization is a question type of its own, shared by quiz and explainer
(`dec-shared-runtime-direction`). It requires the one criterion, which the learner reads, and for every item a hint and
a reason. A borderline item lists the other categories that count. Each item has its own radio group, so the text keeps
the width of a phone. A wrong item is marked with its hint; changing it takes mark, hint and the verdict on the whole
answer away, unlike the other types (`dec-feedback-for-checked-answer`), because a hint beside an item judges only the
choice it was given for. The build rejects what it can decide, also a category without an item: most often an item is
missing, no reason would explain why nothing belongs there, and allowing it later breaks no app. Rejected: matching with
repeated right entries (it cannot take several items per category and has no reason per item); dragging into boxes (not
reachable by keyboard without a second way, poor on a phone); a menu per item (the categories are hidden until opened);
saying how many items belong to a category (the last ones follow by counting); a category that nothing belongs to as a
wrong choice (`distractors` of matching say so explicitly; an empty category does not). With two categories a wrong
item tells the right one; the README says to weigh another type then.

```arc42
:::decision
id: dec-categorization
title: A categorization sorts by one named criterion, with a hint and a reason for every item
status: accepted
date: 2026-12-26
addresses: qg-understandable, qg-checkable
:::
```

## An Exercise Component Is an Exercise Like the Others

An exercise component stood apart: no frame "Aufgabe", no solution after a wrong answer, no explanation after a right
one. So it looks and behaves like every exercise and shows the solution its logic already describes. An app may mark a
prop as no learner text. It may also start its exercises at task number 1, for young learners; a random start stays the
default, so a class does not all get the same task. Rejected: a new contract for explaining a right answer (the solution
is already there); reusing the wrong answer's message (the apps never meant it for that).

```arc42
:::decision
id: dec-component-exercise-like-others
title: An exercise component looks and behaves like every exercise, with its solution
status: accepted
date: 2026-11-26
addresses: qg-understandable, qg-checkable, qg-explainer-readable-without-js
:::
```

## The Learner Switches an Assistant On Once

Not every learner wants a KI tutor; one who does wants it on every page. So the learner chooses once, on the start page
or beside a page title: one of the assistants the runtime offers, or copying the text. The choice stays on the device,
per app, and nothing is sent. While one is on, each content page has the button of way A and each exercise one help
button for way B, marked with the assistant's first letter. While none is on, there is no help button. Both places say
that the learner uses their own account and that the assistant is no offer of lernapps.net.

Some assistants do not load an address that arrives through their own link. For them the click copies the start prompt
and opens the chat with a short message without address; the learner pastes the prompt as their own message.

Rejected: choosing the way anew on every page (a box above every page); help without a tutor (it leads nowhere); the
providers' logos (their marks); assistants per app (a learner should meet the same choice everywhere); one choice for
all apps (each app keeps its data apart); for the paste case, the prompt in the link alone (not fetched) or a plain link
(the learner would write the prompt).

```arc42
:::decision
id: dec-tutor-assistant
title: The learner switches an assistant on once, kept on the device; help only while one is on
status: accepted
date: 2026-10-26
addresses: qg-privacy, qg-understandable, con-no-request-before-click
:::
```

## The Learner Names What Helps; the Tutor Page Holds a Short Section for Each

Some learners learn better when the tutor talks to them in a particular way. So the learner may choose needs, each named
by what helps, never by a diagnosis: short steps, little to read, more depth, another first language, clear and literal
words, numbers as amounts. The choice holds for every explainer or for one app, and is sent only with a click. Every
address that starts a chat carries the needs in the tutor page's query. The static tutor page holds a short section for
each need, which holds when the query names it. The sections draw on research on teaching and feedback and are checked
by hand tests. Rejected: a page per need (more addresses to fetch); needs as rules in the prompt (they would contradict
the tutor page); free text (nothing to check); diagnoses (health data in an address sent to a provider); learning
styles (no evidence).

```arc42
:::decision
id: dec-tutor-needs
title: The learner chooses needs named by what helps; the tutor page holds a short section for each, chosen by its query
status: accepted
date: 2026-10-30
addresses: qg-privacy, qg-understandable, qg-accessibility, con-no-request-before-click, con-state-on-device
:::
```

## A Video Loads Only After a Click

A video is a link to YouTube until the learner asks for the player. Before the click the page shows the title, the
channel and a note that playing sends data to YouTube/Google. It requests nothing from another host, so it needs no
consent banner. The click is consent for this one video. The player then loads from youtube-nocookie.com, with only the
app's origin as referrer. "Videos immer direkt laden" is a standing consent, kept on the device until unticked. An app
with a video says so in its catalog entry (`fitness.thirdParty: on-click`). Rejected: a direct embed (requests on
opening, a banner); only a link (the learner leaves for YouTube's recommendations); the video in the bundle (rights,
size).

```arc42
:::decision
id: dec-explainer-video-two-click
title: A video is a link until the learner's click loads its player from youtube-nocookie.com
status: accepted
date: 2026-10-26
addresses: qg-privacy, qg-explainer-readable-without-js, con-no-request-before-click, con-state-on-device, risk-explainer-video-after-click
:::
```

## Feedback Is Noted on the Device and Handed Over as One Issue

Teachers and parents who know the subject find what is wrong or unclear. The feedback mode lets them note it where it
is and hand all notes over as one issue in the app's repository, where the creator works. The notes stay on the device,
and the person hands them over with their own GitHub account. A note keeps its place when the content around it
changes. Rejected: a server that collects feedback (accounts, data, cost); an issue template in every repository; the
notes in the issue's address (too long).

```arc42
:::decision
id: dec-explainer-feedback-issue
title: Feedback is noted block by block on the device and handed over as the text of one new issue
status: accepted
date: 2026-11-22
addresses: qg-privacy, qg-explainer-readable-without-js, con-state-on-device, con-no-request-before-click
:::
```

## A Pull Request's Change Is Shown in the Running App, Block by Block

A change to an explainer is hard to check in the YAML diff: it spreads over blocks and pages, and the learner sees the
rendered page. So the build can compare the content with a base and mark the difference in the pages: new, changed,
moved and removed blocks and pages. Blocks are matched by identity, not by place, so one added block does not mark the
rest as changed. The marks use words, never colour alone. It is a build option for previews; a production build never
sets it. The base is a folder, so it also works locally. Rejected: a text report (the reviewer must find each place);
comparing the built HTML (it changes with every hash); a diff of two deployed apps (more requests and runtime); matching
by place (see above).

```arc42
:::decision
id: dec-explainer-diff-mode
title: The build writes a version's pages with its difference to a base marked in them
status: accepted
date: 2026-11-24
addresses: qg-explainer-readable-without-js, con-frontend-only
:::
```

## A Self-Assessment Checked Only as a Whole

A learner may want to know before learning which pages they can skim. So an explainer may offer a self-assessment, per
chapter; the app's covers all chapters. It shows a few exercises of each content page and checks them only all
together. The result is per content page: probably known, look at it again, or read it. One right task alone is too
little for "known". Each run draws new tasks, so a second run asks the question, not the place of the answer. Exercise
components take part too, as they often check a page best. It needs JavaScript; without it the offer stays hidden.

Rejected: feedback after each exercise (it would teach, not assess); a result per chapter (too coarse); a separate list
for the app (two lists to keep in step); exercises of its own (they would duplicate the pages').

```arc42
:::decision
id: dec-self-assessment
title: An optional self-assessment checks its exercises only as a whole and says per content page where to start
status: accepted
date: 2026-10-28
addresses: qg-understandable, qg-explainer-readable-without-js
:::
```

## A Partly Right Answer Counts Half

An open answer may have some, not all, points of a good answer. It counts half in the self-assessment, and its result
names the points it missed, as a wrong one names its mistake. An exercise component may report it too. Rejected:
counting it as wrong (half an answer would count as none) or as right (a page would be "known" with points missing).

```arc42
:::decision
id: dec-self-assessment-partly
title: A partly right answer counts half and names the points it missed
status: accepted
date: 2026-10-30
addresses: qg-understandable
:::
```

## An Open Task Is Answered First, Then Compared With Points

Some subjects need answers in the learner's own words. An example with a model answer was only read. So an open task
asks for the answer first, typed or written on paper and photographed. Only then it shows two to five points of a good
answer, each with its source in the app. The learner ticks the points the answer has; that gives right, partly right or
wrong. Without JavaScript the page shows the task, the points and the model answer. The tutor page gives the tutor the
points and the model answer. The answer stays on the device while the tab is open; a photo is never stored or sent.
Rejected: grading by a model (none runs in the browser, `dec-tutor-variant`; a server would collect what learners
write); a model answer without the learner's own first (it is only read); a word search (easy to fool).

```arc42
:::decision
id: dec-open-task
title: An open task is answered first, then compared with points that name their sources
status: accepted
date: 2026-10-30
addresses: qg-understandable, qg-privacy, qg-explainer-readable-without-js
:::
```

## The Last Result of a Self-Assessment Stays on the Device

The learner should find their result again, and a tutor should be able to work from it. So the last run's result stays
on the device, one per self-assessment. A new run replaces it, and the learner can delete it. A run a tutor opened keeps
nothing. The result holds only the exercises and how they went, nothing about the learner, and nothing is sent. The
learner takes it to a tutor with a click, as on the content pages. Rejected: keeping every run (a history about the
learner); a result only in memory (lost on the way to the tutor); sending the result anywhere (`qg-privacy`).

```arc42
:::decision
id: dec-self-assessment-result
title: The last result of a self-assessment stays on the device and goes to a tutor only with a click
status: accepted
date: 2026-10-28
addresses: qg-privacy, con-state-on-device, con-no-request-before-click
:::
```

## The Tutor Guides Through Chapters and Rounds

After a self-assessment the tutor is a guide, not a teacher: explaining and practising happen on the pages. Its tutor
page tells the tutor to go chapter by chapter. It sends the learner to the pages that do not stick, then into a new
round, which draws other tasks. After each round it decides on the next chapter or another round. On pages a tutor
opened, the clipboard is the way back into the running chat. The tutor page holds no address, because a static page
does not know where the app is served; the learner's first message lists every address. Rejected: the tutor explaining
the tasks itself (a second place to teach, solutions in view); a new chat per round (the tutor would lose the course).

```arc42
:::decision
id: dec-self-assessment-tutor
title: After a self-assessment the tutor guides chapter by chapter, with rounds whose result comes back through the clipboard
status: accepted
date: 2026-10-28
addresses: qg-understandable, qg-privacy, con-no-request-before-click
:::
```

## Format 2 Places the App on the Learning Map

The catalog's learning map shows which apps practise which competencies. The app owns where it belongs. It names one
strand, or `none`, or for a unit app the subject, never both; each page names the competencies it practises. The build
hands this to the catalog (`if-page-list`), which owns and checks the ids. The fields are required, so this is a new
format; format 1 stays valid, without a place on the map. Rejected: the place in the catalog entry (the pages would be
listed twice); optional fields in format 1 (an app could forget them).

```arc42
:::decision
id: dec-explainer-format-2
title: Explainer format 2 names the app's strand or subject and each page's competencies, and the build lists the pages
status: accepted
date: 2026-11-03
addresses: qg-checkable, con-runtime-unchanged
:::
```

## A Recap Page Repeats Competencies the App Does Not Practise

A competency may require others the app does not practise. A recap page repeats one or several of them at the start of
the chapter that needs them. It is mostly descriptive, with at most two exercises; practising stays with the apps the
map lists. The runtime links each competency on the map, so no link is missing. The author writes what the learner
should already know, and `lernapps check` warns when a competency is not named in it. Rejected: more exercises (the app
would practise what the map does not show; with none, authors built full pages instead); links by the author (missing
or wrong); names taken from the map (the build would depend on it); several competencies per page for one purpose.

```arc42
:::decision
id: dec-explainer-recap-page
title: A recap page repeats one or several competencies of other strands without exercises and links each on the learning map
status: accepted
date: 2026-11-17
addresses: qg-understandable, qg-checkable, con-no-request-before-click
:::
```

## The App's Intro Stands Above Its First Learning Page

The catalog's "Loslegen" leads to the first page that is not a recap page and skips the start page, where the intro
stood, and the recap pages. What the first page may take for granted (the setting, the characters, the material) then
reached no one. The first learning page shows the app's `intro` in an open box above its content, and the schema says
what `intro` is for: the app's own world in two to four sentences, not what the map lists as a prerequisite, which
belongs on a recap page. Rejected: the intro on every page (it would repeat itself); a closed box (nobody opens it,
and the learner has just skipped it); a second field for the box (authors would write the same text twice); the
setting on the recap page (it is skipped, and it is no prerequisite of the map).

```arc42
:::decision
id: dec-explainer-intro-box
title: The app's intro stands in an open box above the first learning page, because "Loslegen" skips the start page and the recap pages
status: accepted
date: 2026-11-30
addresses: qg-understandable, con-no-request-before-click
:::
```

## A Recap Page Offers the Way to the Next Lesson Page

The catalog's "Loslegen" skipped the recap pages, and with them what some of them carried. It now leads to the first
page of the app, a recap page included. A banner above the title of each recap page says "Wiederholung" and asks
whether the learner knows this already; its button leads to the next page that is not a recap page, which shows the
app's intro in its box (dec-explainer-intro-box). A recap page with no lesson page after it has no banner. The build
writes `recapSkip: true` into lernapps-pages.json, so the catalog leads to the first page only for apps whose recap pages
have the banner and keeps the old target for the others. Rejected: skipping by the catalog alone (it took the recap
away from those who need it); a quiet line instead of a banner (it is easily missed on a phone); remembering on the
device that a learner skipped (it does not work for everyone, and a banner costs little).

```arc42
:::decision
id: dec-explainer-recap-skip
title: A recap page carries a banner with a button to the next lesson page, and the catalog leads to the first page
status: accepted
date: 2026-12-01
addresses: qg-understandable, con-no-request-before-click
:::
```

## A Language Task Is Written, Then Checked Against the Answers It Lists

Foreign-language learners should write words, forms and sentences, not only choose. Their textbooks differ, so a task
carries what it asks: each item names what the learner starts from and its answer with variants. One block has four
modes: writing, gaps, choice and table. The check is deterministic and the same in browser and build. It ignores what is
no mistake, then finds mistakes of form, then the item's typical mistakes. Rejected: grading by a model
(`dec-tutor-variant`); a class for typing errors (it would hide wrong endings); mistakes of form right by default; the
learner choosing the direction; a textbook's word list (a basic vocabulary guides creators instead).

```arc42
:::decision
id: dec-language-task
title: A language task is written by the learner and checked deterministically against the answers it lists
status: accepted
date: 2026-11-08
addresses: qg-understandable, qg-checkable, qg-accessibility, qg-privacy, qg-explainer-readable-without-js
:::
```

## Audio Is Synthetic, Marked in Its File, and Made While the App Is Written

Foreign-language learners must hear the language. So the creator makes each sentence as an MP3 file in `src/audio/` with
the audio skill and commits it. The skill offers a fixed list of voices whose licences allow the content's licence. The
EU AI Act asks to mark generated speech machine-readably. So each file says that a model made it, which model and voice,
the licence, the credit and the text. The build stops when one is missing. MP3 plays in every browser and keeps the
marking. The marking is not signed yet; whether a creator counts as a bound provider is open. Rejected: the browser's
speech synthesis (voices may be remote); a check by speech recognition (the creator listens); a cloud service (text
would leave the device); a model in the browser (too large); the approval in the file (it is the git commit).

```arc42
:::decision
id: dec-audio-marking
title: Audio is synthetic speech made while the app is written, and its file carries the marking the build requires
status: accepted
date: 2026-11-12
addresses: qg-privacy, qg-checkable, qg-accessibility
:::
```

## A Dictation Is a Language Task That Starts From Audio, Played by the Browser's Own Player

A dictation is a language task item that starts from audio, so it shares the check and the self-assessment
(`dec-language-task`). The file's text must be a right answer, or the build stops. The browser's own player works
without JavaScript, is accessible and loads nothing before play. The tempo is set in the player with the pitch kept, so
one file serves every pace. Where the player has no tempo menu, the page adds tempo buttons. A synthetic voice is
labelled "KI", with model, voice and licence at hand. The file's text is the task's "Lösung".

```arc42
:::decision
id: dec-audio-player
title: A dictation is a language task item that starts from an audio file, played by the browser's player with the tempo set in the player
status: accepted
date: 2026-11-12
addresses: qg-understandable, qg-accessibility, qg-privacy, qg-explainer-readable-without-js
:::
```

## A Speaking Task Records in Memory and the Learner Rates It

Speaking is practised by comparing, not by grading. The learner hears a model, records themself, plays both and rates
the pronunciation as right, partly right or wrong, as in the open task (`dec-open-task`). The microphone is asked for
only on "Aufnehmen" and released after it. The recording stays in memory: never stored, never sent. Without a microphone
the learner speaks aloud and still rates. No model judges, since none runs on the device (`dec-tutor-variant`) and
recognition would hide errors. A self-assessment does not ask speaking tasks: a rating of a rating tells nothing.

```arc42
:::decision
id: dec-speaking-task
title: A speaking task records in the browser's memory, plays the recording against the original, and the learner rates it
status: accepted
date: 2026-11-12
addresses: qg-privacy, qg-understandable, qg-accessibility, qg-explainer-readable-without-js
:::
```

## The Media Overview Lists Every Medium of the App

Creators and reviewers check images, audio and videos best when they see all of them. So every explainer with media has
the page "Medienübersicht", linked from the start page. It lists each medium with its credit, licence and the pages that
use it; for an AI voice also model, voice and text. It is readable without JavaScript. Unused audio is listed too, so it
is not forgotten. Approval is not shown: it is the git history.

```arc42
:::decision
id: dec-media-overview
title: Every explainer with media has a media overview page that lists them with their credit and use
status: accepted
date: 2026-11-12
addresses: qg-checkable, qg-understandable
:::
```

## Vocabulary Is a Block of the Page, Shown as Written

Language explainers listed words in tables. A table knows neither the languages of its columns nor what a cell holds: a
screen reader read French with a German voice. So a vocabulary block holds a page's words in both languages, each with
optional forms, gender, example, note and false friend. It shows them like a vocabulary book, every word with its
language. Words are shown as written, a noun with its article, since no rule derives the article in every language.
Practising means covering one column, unchecked; checked writing is a language task (`dec-language-task`). Rejected:
deriving the article from the gender; a part of speech; a table block with a language per column (it knows no forms).

```arc42
:::decision
id: dec-vocabulary
title: Vocabulary is a block of the page that shows each word as written, with its language and optional forms
status: accepted
date: 2026-11-22
addresses: qg-understandable, qg-accessibility, qg-explainer-readable-without-js
:::
```

## An Image May Be Given by Language

An image was one file for every language, so its words stayed German on the English page. So an image may be given per
language, like a text, and then for every language of the app. One file for all stays valid. Rejected: finding the file
by its name (the content would not show it); translating the image at build (fails for photos, breaks drawings).

```arc42
:::decision
id: dec-image-per-language
title: The image of a figure is one path for every language or a map of paths by language, like a text
status: accepted
date: 2026-11-26
addresses: qg-understandable, qg-accessibility, qg-checkable
:::
```

## Generic Read-Aloud Mode for Readable Blocks

Children with reading difficulties benefit from hearing explanations and tasks read aloud while following along. Mirroring
the AI tutor section on the start page, the explainer offers a read-aloud section with a voice selector and a gear
button opening a configuration dialog (kept in a `<template>` until JavaScript runs). The dialog explains the two
local speech backends—the device's own `speechSynthesis` (instant, no download) and a local Piper/WASM AI voice
(`de_DE-thorsten-medium` for German, `en_GB-alba-medium` for English; ~80 MB one-time same-origin download from
`/app-templates/assets/tts/` into `CacheStorage`, shared across all apps on the origin)—including the transparent disclosure that a
spoken "KI-Stimme" announcement is intentionally omitted during playback so learners are not interrupted. At the bottom
of the dialog sits the activation toggle (disabled with an explanation until the AI model is fully downloaded), along
with speed (`0.75×`, `1×`, `1.25×`), optional read-along highlighting (`CSS.highlights` with an element-class fallback)
and scope (all explainers or this app, `createSettings`). Content pages stay completely calm (no top toolbar or header
button); only while read-aloud is active does every readable prose block (`text`, `definition`, `quote`, `note`/`example`
as one unit, `timeline`, `formula`, `self-test` and exercise prompts) show a play button—strictly reading only the
textual prose (excluding tables, figures/captions, answer options, form controls, and closed solution/hint details).
Formulas carry their spoken words from the build (`data-speech` via Speech Rule Engine), and read-aloud pauses `<audio>`
players and stops when one starts. Rejected: a permanent toolbar on every content page (visual clutter); pre-generated
MP3s for every text block (storage and maintenance per text edit); a server-side TTS API (`con-frontend-only`,
`con-apps-collect-nothing`).

```arc42
:::decision
id: dec-explainer-read-aloud
title: Start-page read-aloud activation with device and local Piper/WASM AI voices, keeping content pages calm
status: accepted
date: 2026-11-27
addresses: qg-accessibility, qg-explainer-readable-without-js, con-frontend-only, con-no-request-before-click, con-state-on-device
:::
```

## One Vetted Engine for Queries on Data, Not a General Exception

Explainers on databases and on large datasets need real queries on real data. The rules of components forbid every
library but `vue` (`con-component-rules`), and a database engine is far beyond 20 kB. So the explainer vets one
engine, DuckDB-WASM (MIT) in version 1.32.0, pinned exactly: the last version without a dev suffix, checked in the
build's Node, with its eh build and with CSV, also gzipped. A component uses it only through this runtime
(`engines/sql`, `engines/sql-logic`), and only in an app that declares `engines: [sql]` in `app.yaml`; any other app
builds nothing of it and fails when a component imports it. Renovate does not raise it.

Nothing of it loads with a page. The first "Ausführen" imports it, starts its worker and loads its WebAssembly, all
from the app's own origin; the field says the size before (`con-no-request-before-click`). Once the tables are loaded,
the engine allows no extensions, no files and no network, and locks that (`con-frontend-only`). Only the eh build
ships, 8 MB gzipped; the build measures the engine and fails above its budget of 10 MB, while 20 kB still holds for a
component's own code. The databases are CSV files in `src/datasets/`, each with its source and licence; the build
reports their size and warns above 20 MB.

An SQL exercise stays checkable as every exercise is (`dec-explainer-checks`): the logic is synchronous. The build runs
each solution, typical mistake and example on the database shown and on a hidden one with the same tables, with the
same engine in Node, and gives the logic the results. The component runs the learner's query on both and emits it with
both results; check compares them with the solution's. A query that types in the rows shown is wrong on the hidden
database, which is not secret: the page ships it. Without WebAssembly the component says so; without JavaScript the
page shows the task and the tables.

The apps set no Content-Security-Policy today. Should one come, only an app with `engines: [sql]` needs
`'wasm-unsafe-eval'` in `script-src` and `worker-src 'self'`; `eval` and `new Function` stay forbidden in every
component.

Open: Parquet. Its reader is an extension of the engine that only extensions.duckdb.org serves. Shipping that signed
file from the app's own origin would allow it; it needs its own approval. Rejected: allowing libraries in components
in general (each would need the review this one had); a CDN (`con-no-request-before-click`); the mvp and coi builds
(41 MB more); sql.js (small, but no large data and no columnar files); checking the answer in the browser against the
solution run there (the build could not test the exercise).

```arc42
:::decision
id: dec-vetted-engine
title: One vetted engine, DuckDB-WASM, for queries on data, declared by the app and loaded on the first run
status: accepted
date: 2026-11-29
addresses: con-component-rules, con-frontend-only, con-no-request-before-click, qg-checkable, qg-accessibility, qg-explainer-readable-without-js
:::
```

## A Spreadsheet Building Block in the Runtime, Not a Copy per App

Explainers on spreadsheets need a sheet that works formulas out, an exercise that checks a formula by what it works out
rather than by its text, and a view of the data flow. The app lernapps/informatik-tabellen built these as its own
components (informatik-tabellen@de43f65, MIT). Every other app on spreadsheets would copy them, and each copy would
count against the 20 kB of its components (`dec-explainer-component-size`). So the runtime holds them as one general
building block, with an English API: `components/spreadsheet-formula` (parser and evaluator, a notation per
language: German with German names, `;` and a decimal comma, English for every other language; the built-in
functions and those an app adds), `components/spreadsheet` (the components `Spreadsheet`, `SpreadsheetExercise` and
`SpreadsheetFlow`, with their texts in German and English, which an app may replace) and
`components/spreadsheet-logic` (`spreadsheetExercise`, the exercise contract). An app wraps them in thin components of
its own and gives only the content: the sheets, the tasks and its own texts.

The exercise stays checkable as every exercise is (`dec-explainer-checks`): the logic is synchronous and pure. A
formula is right when it gives the solution's values in the target and every copied cell, in the sheet shown and in
hidden sheets with other numbers, and contains the functions a task requires. A typed-in result is right only for
the numbers shown, and the hidden sheet rejects it. Formulas in a block are written the English way, so the build
reads them without knowing the page's language; the page shows them in its own. Each cell's type has a symbol and a
label besides its colour, the grid is a table that the arrow keys move through, and the arrows of a formula are a
sentence too (`qg-accessibility`). Without JavaScript the page shows the task and its sheet as a list from `describe`.

The build reports the size of the building block's code in the app's bundle, gzipped, and fails above its budget of
20 kB; a component's own 20 kB leave it out. Rejected: keeping a copy per app (each would drift, and each would
spend its component's budget); a third-party spreadsheet library (far beyond the budget, and a library in components
needs its own review, `con-component-rules`).

```arc42
:::decision
id: dec-spreadsheet
title: A general spreadsheet building block in the runtime, from informatik-tabellen, within 20 kB
status: accepted
date: 2026-11-29
addresses: con-component-rules, qg-checkable, qg-accessibility, qg-explainer-readable-without-js
:::
```

## A Labelled Figure May Show a 3D Model, Loaded on a Click

Where space is the content, a learner understands more by turning a model than by reading a drawing. A labelled
figure already has what a model needs: an image, markers at its parts, a legend, and the use as material of a matching
exercise. So the model is an option of the labelled figure: its image is the poster, each label names its part of the
model. The model only shows; an exercise stays a matching. Without JavaScript, before the click and where no viewer
comes with the page, the figure is its image, so every page stays complete.

The model is a file of the app with its credit, as an image is. The build checks that it holds everything it shows,
stays within a size a school tablet on a mobile network can load and draw, and has each part a label names. The library
is the exception to the budget of a component (the human's decision): it loads only on the learner's click, from the
app's own origin, within a budget of its own that the build measures; the button says the size before. The learner
turns and zooms with pointer, keyboard or buttons, hides parts, resets the view, and switches back to the drawing and
to the model again without loading it again; nothing moves by itself.

Where a marker sits on the model does not depend on the poster, which may show another view (a section): on a point of
its part that the model's first view shows, near the part's middle (a shell one sees through, on its rim), apart from
the other markers. A label may fix it on an empty of the model (`at`): a node, not coordinates, as 3D programs differ
in their axes and scale. The offer to load stands under the image, so that it covers nothing; a figure with a model is
at most 70 % of the window high, with its legend beside it where there is room.

Alternatives:

- A block of its own beside the labelled figure: a second way to say the same, and an exercise of its own.
- Markers placed where the poster shows them: the model's view and the poster's must then agree, which a section breaks.
- A ready-made web component for 3D models: little code to write, but hiding single parts is not what it is made for,
  and it may load decoders from elsewhere.
- Pre-rendered views from several sides: small and simple, but no free turning and no hidden parts.
- The library with every page, or from a CDN: every reader would load it, or a request would leave before a click.

Next: an exercise "Zeige auf …" on a labelled figure (lernapps/app-templates#278).

```arc42
:::decision
id: dec-labelled-figure-3d
title: A labelled figure may show a 3D model, its library loaded on a click within its own budget
status: accepted
date: 2026-12-08
addresses: con-component-rules, con-no-request-before-click, con-frontend-only, qg-explainer-readable-without-js, qg-accessibility, qg-checkable, risk-explainer-3d-on-tablets
:::
```

## Source Code as a Prop, Shown as Text

An explainer on HTML or CSS shows the code it explains: a component gets the markup `<h1>Hallo</h1>` as a prop and
shows it. The build checks every string prop as a learner text, and a learner text may not hold raw HTML. So a prop
whose doc comment says `@code <language>` (`@code html`, `@code css` …) holds source code: it is the same in every
language, as with `@verbatim`, the build checks neither its HTML nor its Markdown, only that it has at most 10 000
characters, and so it is in a page's YAML and in a data file in `src/data/`. The component shows the code as text,
with `{{ }}`, which Vue escapes; `v-html` and `innerHTML` stay forbidden and checked (`con-component-rules`), so the
code is never markup of the page. Rejected: allowing HTML in `@verbatim` (an id would hide HTML too); escaping the
code in the YAML (an author would write `&lt;h1&gt;`).

```arc42
:::decision
id: dec-code-props
title: A prop marked @code holds source code, checked only for its length and shown as text
status: accepted
date: 2026-11-30
addresses: con-component-rules, qg-checkable
:::
```

## The Start Page Shows Every Chapter With Every Page

The start page shows what the app holds. Learners and teachers should see every chapter and its pages without
unfolding anything first. Version 0.25.0 (#221, a better way into the app) made the chapters `<details>` groups with
only the first one open. That hid the rest of the app, and some readers did not notice that they could unfold it
(#255). So every chapter group is open: the start page lists every chapter with every page, with and without
JavaScript, at every width. A learner may still fold a group. Rejected: only the first chapter open (it hides what the
app holds); an option per app to fold the chapters (no app needs it yet; it can come with the first app that does).

```arc42
:::decision
id: dec-start-outline-open
title: The start page shows every chapter open, with every page
status: accepted
date: 2026-11-30
addresses: qg-explainer-readable-without-js
:::
```

## One Shared Validation and Rendering Core for Build and Browser

Casual users need to check and open explainer content directly in a static browser page without a local build
environment. Rather than maintaining a separate browser validator or renderer that would drift from the build, the
explainer exposes a browser runtime (`if-explainer-browser`) backed by the same validation and rendering core as the
build. It produces one self-contained output usable for both isolated playback and offline use. Custom components remain
outside this path until a dedicated sandboxed execution model exists. Rejected: a separate browser-only validator (drift
from build rules); server-side compilation (`con-frontend-only`).

```arc42
:::decision
id: dec-explainer-browser-runtime
title: One shared validation and rendering core for build and browser
status: accepted
date: 2026-11-28
addresses: qg-checkable, qg-understandable, qg-privacy, con-frontend-only, con-no-request-before-click
:::
```

## A Wrong Multiple Choice Tells No Option as Right

After a wrong multiple choice, the feedback gave the background of every wrong option chosen. A child who ticked all
options learnt which were right from the first try; "Es fehlt noch mindestens eine richtige Antwort" told the chosen
ones as right too. So a multiple choice that may be tried again gives the background of one wrong option chosen at most,
and says that an answer may be wrong or missing, not which. The solution shows on "Lösung zeigen" only. A single choice
gives nothing away (one option). A matching or ordering still marks its wrong pairs and counts the right ones: the
entries stay to be found. Rejected: no background at all (a child learns from it); a count of right options (it narrows
the solution down).

```arc42
:::decision
id: dec-multiple-choice-tells-no-option
title: A wrong multiple choice gives the background of one wrong option at most and tells no option as right
status: accepted
date: 2026-12-08
addresses: qg-understandable
:::
```

## A Table Wider Than the Column Says So

Biology tables of seven columns were cut off at 360 px; the box scrolled, but nothing showed that it did. So a table
wider than its column shows a short note above it ("Die Tabelle geht weiter: seitlich wischen") and a shadow at the edge
where it goes on. Its box keeps the focus for the arrow keys. The cells wrap between words but do not hyphenate: every
column squeezed to a syllable read worse than scrolling. The browser decides when it is wider (a phone turned may fit
it); without JavaScript the box scrolls as before. The build notes a table that hardly fits a phone, as a hint. Rejected:
shrinking the font (unreadable); turning the table into a list on narrow screens (loses the columns' comparison).

```arc42
:::decision
id: dec-wide-table-says-so
title: A table wider than its column shows a note and a shadow where it goes on, and the build notes it
status: accepted
date: 2026-12-08
addresses: qg-accessibility, qg-understandable
:::
```

## The Credit of an Image Names Its Author

The media overview showed only the licence of an image; its source was in a tooltip, and there was no field for the
author. Creators wrote the author into the licence. CC BY and CC BY-SA ask to name the author. So the credit has
`author` beside `source` and `licence`, and the media overview lists all three as text, the source as a link when it is
a URL, as it does for a 3D model. The tooltip on the image names the author too. The build notes, as a hint, a licence
with attribution without an author, and a licence that is no SPDX identifier. Not an error: published apps keep
building. Rejected: the author in source (not checkable); requiring author for every image (own drawings need none).

```arc42
:::decision
id: dec-image-credit-author
title: The credit of an image has its author, and the media overview lists author, source and licence as text
status: accepted
date: 2026-12-08
addresses: qg-checkable, qg-understandable
:::
```

## An Annotated Text Building Block in the Runtime: Reading, Marking and a Marking Exercise

Subjects that work with long texts, German above all (stories, non-fiction, poems, scenes), need a learner to read a
text closely, cite it ("Z. 12"), mark passages and note thoughts, and to practise finding evidence in it. No block
shows a long text with stable line numbers, and a component that does it would be copied by every app and count
against the 20 kB of its components each time (`dec-explainer-component-size`). So the runtime holds one building
block with an English API, as for the spreadsheet (`dec-spreadsheet`): `components/annotated-text` (the components
`AnnotatedText`, to read, mark and annotate, and `AnnotatedTextExercise`, the input of a marking exercise, with their
texts in German and English that an app may replace), `components/annotated-text-model` (lines, words, quotations and
marks, shared) and `components/annotated-text-logic` (`markingExercise`, the exercise contract). An app wraps them in
thin components of its own and gives only the content. It is a shared component rather than a block type: blocks are
static and complete without JavaScript, while marking needs it, and the exercise runs through the contract that
exercise components already have.

The text is a prop of the block, a learner text like every other, so it has a language and the build checks it: one
text line for each line of the edition, a blank line between stanzas or paragraphs. Line numbers count those lines,
every n-th shown (5 by default), so "Z. 12" is the same on every screen; a long line wraps with a hanging indent and keeps
its number. Without JavaScript the page shows the text as paragraphs with line breaks. A longer text may be a file
(`dec-annotated-text-file`). A mark is a run of words, snapped to word boundaries, of one category that the content names,
shown by its colour, its underline and a short label (`qg-accessibility`). The learner selects with the pointer, a
finger or the keyboard (arrow keys, Shift to extend, a number key to mark). The controls sit in a bar at the bottom of
the screen, so that nobody scrolls back to the top to mark.

A marking exercise lists its passages as quotations from the text. The build fails where a passage is missing or occurs
more than once, so a task cannot be unsolvable or ambiguous (`dec-explainer-checks`). `check` is true when each passage
is covered by a mark that shares at least `share` (60 % by default) of the words with it, and the mark of the same
words in turn, so marking everything does not pass, and when no more than `extra` marks fit no passage. `reason` says how
many passages were found, names the missing ones only roughly, by the lines of their stanza, never the passage, and
names the marks that fit none. Notes are a memory aid for the learner: never part of an answer, never checked, never sent
to a tutor or a teacher.

What the learner marks and writes stays on the device (`qg-privacy`, `con-no-request-before-click`): the marks, the
notes (at most 300 characters each) and the line reached, per text, through `@lernapps/tooling/storage`, which keeps
them under the app's prefix within its quota (`con-storage-quota`) and tolerates a browser that refuses it. A marking
exercise keeps nothing. Nothing is requested from another server; copying the marks as text, with their lines and
categories, happens on a click.

The build reports the size of the building block's code in the app's bundle and fails above its budget of 20 kB; a
component's own 20 kB leave it out, as for the spreadsheet (the budget plugin is shared, `block-budget.ts`). Out of
the first version: a font size (the browser's zoom does it, and the platform has no settings yet), footnotes, headings
in the text, several categories for one passage, an overview of all notes, a side-by-side view of two texts. Rejected:
a block type (see above); the text as a Markdown file with front matter in the first version (a prop needs no new loader,
and the credit is the page's); free-text answers checked by the build (it cannot judge them, `dec-open-task`).

```arc42
:::decision
id: dec-annotated-text
title: A general annotated text building block in the runtime, with a marking exercise that quotes its passages, within 20 kB
status: accepted
date: 2026-12-13
addresses: con-component-rules, con-storage-quota, con-no-request-before-click, qg-privacy, qg-checkable, qg-accessibility, qg-explainer-readable-without-js
:::
```

## A Long Text May Be a Markdown File with Its Credit in the Front Matter

A poem or a story in a block's YAML is hard to read and edit, and a text that a reader and its exercises both show would
stand there twice. The credit of a text (author, source, licence) belongs to the text, as an image's belongs to the image
(`dec-image-credit-author`), and a text that someone else wrote needs it. So a text may be a file `src/texts/<name>.md`:
YAML front matter with `source` and `licence` (as SPDX writes it, or gemeinfrei, with the author when the licence asks for
it) and optional `title`, `author` and `year`, then the text. A block names it where a text goes, `{ file: <name> }`, and the
build replaces the reference by what it gives, before the props are checked against the component: the text, the text with
its line breaks as Markdown (`as: markdown`, the default of `nojs`), or the credit as one line in each language of the app
(`as: credit`). The component needs to know nothing of files; the annotated text shows a credit it is given below the text.

The build fails for a reference to a file that does not exist, a front matter without source or licence, a licence that is no
SPDX identifier or asks for an author that is missing, an empty text and a file that no block names, as for a data file
(`explainer-unused-data`). A file with problems stands in with no text, so that only its own problems are reported. Rejected:
a prop that takes a path (it would need a loader in every component, and the build could not check it); the credit in the
block next to the text (it would not travel with the text to the other blocks that use it); a front matter per page.

```arc42
:::decision
id: dec-annotated-text-file
title: A long text may be a Markdown file in src/texts/ with its credit in the front matter
status: accepted
date: 2026-12-13
addresses: con-component-rules, qg-checkable, qg-understandable
:::
```

