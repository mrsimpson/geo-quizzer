# Archetype interactive

One app page where the learner's doing is the content: a game, a trainer, a simulation. A static start page says what
it is and works without JavaScript.

## What it can do

- Any interaction in one page: keys, buttons, touch.
- Timers and moving parts: the runtime's clock ticks the app's core.
- Its own look and colours, images, and libraries with an open licence, bundled.
- Routes for modes or levels, which a link can open.
- Data in the address, which another app can link with: `app/?c=…#<route>`. See
  [Parameters of the address](#parameters-of-the-address).
- The learning state on the learner's device, at most 100 kB.
- German, plus English: texts in message files.
- Playthroughs prove its behaviour: the build plays them against the core, the browser on desktop and at 360 px.

## What it cannot do yet

- No full-screen app page: the runtime always shows its frame; an overlay inside it works.
- No storage beyond 100 kB.
- No property tests of the core over fixed seeds.
- A time limit or a required keyboard deviates from accessibility or from 360 px: the catalog entry says so.

## What the app supplies

- `src/app.yaml` ([schema](../runtime/interactive/interactive.v1.schema.json)).
- The core `src/core/index.ts`. It exports `start(seed, route)`, the first state; `step(state, input)`, the next
  state for a key or an action of the root component; and optionally `tick(state, dt)`, the state after a time step.
- Its Vue components in `src/ui/`, data in `src/data/`, texts in `src/messages/`, playthroughs in
  `src/playthroughs/` ([schema](../runtime/interactive/playthrough.v1.schema.json)), and its part of the
  architecture in `docs/arc42/`.

## The routes on the app page

The app page lists the routes of `src/app.yaml` above the app:

- Up to five routes are tabs.
- More routes are a list, "Aufgaben (n)". From 1024 px it stands beside the app. On a narrower screen it is a menu,
  folded until the learner opens it, and it closes once a route is chosen.
- `groups` and a route's `group` sort the list into groups, such as chapters or levels. Routes without a group come
  first.
- `navigation: none` leaves the list out. Use it for an app with its own overview of its routes, such as a learning
  path. The start page still links every route, and `app/#<route>` still opens one.

The app page has a skip link "Zum Inhalt springen". It is the first stop of the Tab key and leads to the app without
changing the address. Every link of the frame is at least 44 × 44 px, and titles are not hyphenated: the
h1 gets smaller on a narrow screen instead, so an app needs no `hyphens` rule of its own.

## Parameters of the address

The runtime starts the core with `start(seed, route, params)`. `params` holds every search parameter of the address
except `seed`, as text: `app/?c=eJyr…&level=2` gives `{ c: "eJyr…", level: "2" }`. If a name occurs more than once,
the first value counts.

- The parameters are data, not routes. Routes are the hash (`#<route>`), from `src/app.yaml`.
- The runtime only passes them through. It does not check, shorten, log or store them, whatever their length.
- The core checks them itself. If a parameter does not fit, the core starts as it would without it.
- They stay the same for the whole visit. A new route starts the core again with the same parameters.
- The language switch keeps them, with `seed` and the route, so the other language opens the same round.
- If the core calls its own `start` for a new round, it passes the parameters on itself.
- A core that needs no parameters keeps `start(seed, route)`.
- A playthrough names them in `params`. The build and the browser tests start the core with them.
