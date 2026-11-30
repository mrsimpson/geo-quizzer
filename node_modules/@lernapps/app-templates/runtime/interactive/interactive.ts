// The client module of an interactive app (@lernapps/app-templates/interactive), started by the app's src/main.ts:
//
//   import "@lernapps/app-templates/interactive/style.css";
//   import { startInteractive } from "@lernapps/app-templates/interactive";
//   import * as core from "./core/index.ts";
//   import App from "./ui/App.vue";
//   startInteractive(core, App);
//
// An app that wants a small control in the heading line (next to the h1: "Help", "Sound off") passes a component for
// it as the option `title`: startInteractive(core, App, { title: Controls }). It gets the same props and emits the
// same input as the root component, and is mounted into the slot of the heading line, which stays hidden (and empty)
// without it.
//
// On the app page it keeps the core's state (contract.ts): it starts it with the seed of the address (?seed=<n>, else
// a random one), the route of the address (#<id>, else the first route) and the other parameters of the address
// (Params: every search parameter but seed, passed through unchanged), gives every key typed on the page to
// step as a key input (not a key typed on a link, button or form field, which is theirs, nor one with Ctrl, Alt or
// Meta), and calls tick every TICK ms when the core has it (the end-to-end tests step the ticks themselves:
// CLOCK_PROPERTY). A key that changes the state loses its default (the space bar does not scroll). A new route in the
// address starts the core again with it, with the same seed and parameters. The links of the language switch get the
// search and the hash of the address (languageHref), so that the other language opens the same round. It mounts the app's root component into the page with the props state (the
// core's state) and lang (the page's language), and steps every input the component emits as input (an action of a
// button or a tap, or a key it stands for). It marks the route of the address in the list of the routes, keeps that
// list's menu open on a wide screen and closes it on a narrow one when a route is chosen, and follows the skip link to
// the app without changing the address. The start page loads no script; the build removes it there.
import { createApp, h, shallowRef, type Component } from "vue";
import {
  CLOCK_PROPERTY,
  languageHref,
  paramsOf,
  STATE_PROPERTY,
  TICK,
  type Core,
  type Input,
  type Params,
} from "./contract.ts";

export {
  TICK,
  type ActionInput,
  type Core,
  type Input,
  type Json,
  type KeyInput,
  type Params,
  type Playthrough,
  type PlaythroughStep,
} from "./contract.ts";

/** The width from which the list of the routes stands beside the app (interactive.css). */
const WIDE = "(min-width: 64rem)";

/** Where a key belongs to the page's own controls, not to the app. */
const CONTROLS = "a[href], button, input, select, textarea, summary, [contenteditable]";

/** What an app may add to the shell. */
export interface InteractiveOptions {
  /**
   * A component for the slot in the heading line, beside the h1. It is given the props of the root component, `state`
   * and `lang`, and emits `input` the same way.
   */
  title?: Component;
}

/**
 * Starts the app on the app page: its state from `core`, shown by the component `root`, and in the heading line the
 * component `options.title` if there is one. Nothing on another page.
 */
export function startInteractive<S>(core: Core<S>, root: Component, options: InteractiveOptions = {}): void {
  const host = document.querySelector<HTMLElement>(".interactive-app");
  if (host === null) return;
  const routes = JSON.parse(host.dataset["routes"] ?? "[]") as string[];
  const search = new URL(location.href).searchParams;
  const seedParam = Number(search.get("seed"));
  const seed = Number.isInteger(seedParam) && seedParam > 0 ? seedParam : 1 + Math.floor(Math.random() * 2 ** 31 - 1);
  // read once: the same for every start of this visit, kept nowhere but here
  const params: Params = paramsOf(search);
  const routeOf = (): string => {
    const id = decodeURIComponent(location.hash.slice(1));
    return routes.includes(id) ? id : (routes[0] ?? "");
  };
  let route = routeOf();
  const state = shallowRef(core.start(seed, route, params));
  const set = (next: S): void => {
    state.value = next;
    Object.assign(host, { [STATE_PROPERTY]: next });
  };
  set(state.value);
  // the list of the routes (dec-interactive-navigation): beside the app on a wide screen, where its menu stays open, a
  // folded menu on a narrow one, which closes once a route is chosen; its summary names the route
  const menu = document.querySelector<HTMLDetailsElement>(".interactive-route-menu");
  const wide = matchMedia(WIDE);
  const markRoute = (): void => {
    for (const link of document.querySelectorAll<HTMLAnchorElement>(".interactive-routes a[data-route]")) {
      if (link.dataset["route"] === route) {
        link.setAttribute("aria-current", "page");
        const current = document.querySelector(".interactive-route-current");
        if (current !== null) current.textContent = link.textContent;
      } else link.removeAttribute("aria-current");
    }
    if (menu !== null) {
      menu.open = wide.matches;
      // beside the app the summary is the list's heading, not a control
      menu.querySelector("summary")?.setAttribute("tabindex", wide.matches ? "-1" : "0");
    }
  };
  wide.addEventListener("change", markRoute);
  // the skip link goes to the app and leaves the address alone: its hash is the route
  document.querySelector(".page-skip")?.addEventListener("click", (event) => {
    event.preventDefault();
    host.focus();
  });
  markRoute();
  // the language switch opens the same round in the other language: the links as the build wrote them, with the
  // search and the hash of the address
  const switches = [...document.querySelectorAll<HTMLAnchorElement>(".page-languages a")].map((link) => ({
    link,
    built: link.getAttribute("href") ?? "",
  }));
  const keepAddress = (): void => {
    const address = new URL(location.href);
    for (const { link, built } of switches) link.href = languageHref(built, address);
  };
  keepAddress();
  /** Gives `given` to the core; whether it changed the state. */
  const input = (given: Input): boolean => {
    const next = core.step(state.value, given);
    if (next === state.value) return false;
    set(next);
    return true;
  };
  document.addEventListener("keydown", (event) => {
    if (event.ctrlKey || event.altKey || event.metaKey || event.isComposing) return;
    if (event.target instanceof Element && event.target.closest(CONTROLS) !== null) return;
    if (input({ kind: "key", key: event.key })) event.preventDefault();
  });
  addEventListener("hashchange", () => {
    if (routeOf() === route) return;
    route = routeOf();
    set(core.start(seed, route, params));
    markRoute();
    keepAddress();
  });
  const tick = (): void => set(core.tick?.(state.value, TICK) ?? state.value);
  const clock: unknown = Reflect.get(globalThis, CLOCK_PROPERTY);
  if (typeof clock === "object" && clock !== null) {
    // the end-to-end tests' clock: no time passes but the ticks they step
    Object.assign(clock, {
      tick: (count: number) => {
        for (let at = 0; at < count; at++) tick();
      },
    });
  } else if (core.tick !== undefined) setInterval(tick, TICK);
  const lang = document.documentElement.lang || "de";
  const mount = (component: Component, into: HTMLElement): void => {
    createApp({ render: () => h(component, { state: state.value, lang, onInput: input }) }).mount(into);
  };
  const slot = document.querySelector<HTMLElement>(".interactive-title-slot");
  if (options.title !== undefined && slot !== null) {
    mount(options.title, slot);
    slot.hidden = false;
  }
  mount(root, host);
  host.dataset["mounted"] = "";
}
