// The end-to-end tests of every interactive app (@lernapps/app-templates/interactive/e2e), run by `lernapps check
// --pre-push` on the built app. An app's e2e/interactive.e2e.ts is
//
//   import { interactiveTests } from "@lernapps/app-templates/interactive/e2e";
//   interactiveTests();
//
// What they expect comes from src/app.yaml and src/playthroughs/ (load.ts), not from the rendered pages. Without
// JavaScript, in every language: the start page shows the title, what the app does, the note that the app needs
// JavaScript, the link into the app, a link to each route, how to play, each competency and each background section,
// and loads no script; the app page shows the title, the note with a link back to the start page, an element with
// each route's id and, unless navigation: none, a link to each route; each page has its language, its alternates, a
// language switch and the archetype marker. The frame of the app page (dec-interactive-navigation): the first Tab
// reaches the skip link, which leads to the app and keeps the address; each link of the frame is at least 44 × 44 px,
// and the h1 fits without hyphens; the routes are none with navigation: none, up to five tabs, more a list beside the
// app from 1024 px, else a folded menu that names their number and the current route and closes once one is chosen;
// in light and dark mode the current route reads with 4.5:1. With
// JavaScript, in German: the app page mounts the app without a console error, and every playthrough plays at its
// address (app/?seed=<seed>&<params>#<route>), starts the same after a new route and back in an app with routes (the
// same seed and params) and in each other language through the language switch, which keeps the address; on the
// tests' clock (CLOCK_PROPERTY), on which no time passes but the ticks a step names, as in the build: each step's inputs one after the other, a key pressed on the keyboard with the focus
// on the page, an action emitted as input by the app's root component, as the component itself does; then its ticks,
// stepped through the runtime's own tick; after each step the state it expects (the fields it names, read from the
// runtime) and the announcement it expects (the polite live region of @lernapps/tooling/a11y). The tests run in
// parallel, with reduced motion; the preset runs them at desktop width and at 360 px; `lernapps check` adds axe and
// the width on the pages it visits.
import { expect, test, type Page } from "playwright/test";
import { inLanguage } from "../shared/languages.ts";
import { languageRoot } from "../shared/pages.ts";
import { addressOf, CLOCK_PROPERTY, doingText, inputsOf, mismatch, STATE_PROPERTY } from "./contract.ts";
import { loadInteractive } from "./load.ts";
import { message } from "./messages.ts";
import { APP_PAGE, TABS } from "./render.ts";

/** The page's language, its alternates and a switch to each other language, the archetype marker. */
async function expectFrame(page: Page, lang: string, languages: readonly string[]): Promise<void> {
  await expect(page.locator("html")).toHaveAttribute("lang", lang);
  await expect(page.locator('meta[name="lernapps-archetype"]')).toHaveAttribute("content", "interactive");
  for (const other of languages) {
    await expect(page.locator(`link[rel="alternate"][hreflang="${other}"]`)).toHaveCount(1);
    if (other === lang) continue;
    const link = page.locator(`.page-languages a[hreflang="${other}"]`);
    await expect(link).toBeVisible();
    const response = await page.request.get(await link.evaluate((a) => (a as HTMLAnchorElement).href));
    expect(response.status(), `the switch to ${other}`).toBe(200);
  }
}

/** The contrast ratio (WCAG 2.1) of two computed `rgb(…)` colours. */
function contrastOf(foreground: string, background: string): number {
  const luminance = (colour: string) => {
    const [red = 0, green = 0, blue = 0] = (colour.match(/[\d.]+/g) ?? []).slice(0, 3).map((value) => {
      const channel = Number(value) / 255;
      return channel <= 0.03928 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
  };
  const [light = 0, dark = 0] = [luminance(foreground), luminance(background)].sort((a, b) => b - a);
  return (light + 0.05) / (dark + 0.05);
}

/** Collects the page's console errors and uncaught exceptions. */
function consoleErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on("console", (entry) => {
    if (entry.type() === "error") errors.push(entry.text());
  });
  page.on("pageerror", (error) => errors.push(error.message));
  return errors;
}

/** The instance of a component, as Vue mounts it. */
type Instance = { emit(event: string, payload: unknown): void; subTree?: { component?: Instance } };

/** Emits `input` (an Input) as input from the app's root component in `host`, as the component itself does. */
function emitInput(host: Element, input: unknown): void {
  const wrapper = (host as unknown as { _vnode?: { component?: Instance } })._vnode?.component;
  const root = wrapper?.subTree?.component;
  if (root === undefined) throw new Error("the app's root component is not mounted");
  root.emit("input", input);
}

/** Steps `count` ticks on the tests' clock of the page, the global `property`. */
function stepTicks({ count, property }: { count: number; property: string }): void {
  (Reflect.get(globalThis, property) as { tick(count: number): void }).tick(count);
}

/**
 * Presses `key` as the learner does. Playwright knows only the keys of a US keyboard by name; any other character
 * (ä, ö, ü, ß, é) goes as the keydown event the runtime listens to, with that key.
 */
async function pressKey(page: Page, key: string): Promise<void> {
  if (key.length === 1 && key > "~")
    await page.evaluate((pressed) => {
      document.dispatchEvent(new KeyboardEvent("keydown", { key: pressed, bubbles: true, cancelable: true }));
    }, key);
  else await page.keyboard.press(key);
}

/** The interactive app's tests, for the app in `root`. */
export function interactiveTests(root = "."): void {
  const { app, playthroughs } = loadInteractive(root);
  const routes = app.routes ?? [];

  test.describe("interactive", () => {
    test.describe.configure({ mode: "parallel" });
    test.use({ reducedMotion: "reduce" });

    test.describe("without JavaScript", () => {
      test.use({ javaScriptEnabled: false });

      for (const lang of app.languages) {
        const start = languageRoot(lang);
        const text = (value: Parameters<typeof inLanguage>[0]) => inLanguage(value, lang).replace(/\s+/g, " ").trim();

        test(`${start || "./"}: the start page says what the app does, how to play and what one learns`, async ({
          page,
        }) => {
          await page.goto(`./${start}`);
          await expectFrame(page, lang, app.languages);
          const main = page.locator("main");
          await expect(main.locator("h1")).toHaveText(text(app.title));
          await expect(main.locator(".interactive-intro")).toBeVisible();
          await expect(main.locator(".interactive-noscript"), "the note that the app needs JavaScript").toBeVisible();
          const play = main.locator("a.interactive-start");
          await expect(play).toBeVisible();
          const response = await page.request.get(await play.evaluate((a) => (a as HTMLAnchorElement).href));
          expect(response.status(), "the link into the app").toBe(200);
          for (const route of routes) {
            const link = main.locator(`a[href$="${APP_PAGE}#${route.id}"]`);
            await expect(link, `the link to the route ${route.id}`).toHaveText(text(route.title));
          }
          await expect(
            main.getByRole("heading", { level: 2, name: message(lang, "howto"), exact: true }),
          ).toBeVisible();
          for (const competency of app.competencies) {
            await expect(main.locator(".interactive-competencies li", { hasText: text(competency) })).toBeVisible();
          }
          for (const section of app.sections ?? []) {
            await expect(main.locator(`h2[id="${section.id}"]`), `the section ${section.id}`).toHaveText(
              text(section.title),
            );
          }
          expect(await page.locator("script").count(), "the start page loads no script").toBe(0);
        });

        test(`${start}${APP_PAGE}: the app page says that the app needs JavaScript and has each route's anchor`, async ({
          page,
        }) => {
          await page.goto(`./${start}${APP_PAGE}`);
          await expectFrame(page, lang, app.languages);
          const main = page.locator("main");
          await expect(main.locator("h1"), "one h1: the title").toHaveText(text(app.title));
          await expect(page.locator(".interactive-title-slot"), "the slot of the heading line").toBeHidden();
          const note = main.locator(".interactive-noscript");
          await expect(note, "the note that the app needs JavaScript").toBeVisible();
          const back = await note.locator("a").evaluate((a) => (a as HTMLAnchorElement).href);
          expect(back, "the note links the start page").toBe(new URL("../", page.url()).href);
          for (const route of routes) {
            await expect(page.locator(`[id="${route.id}"]`), `the anchor of the route ${route.id}`).toBeAttached();
            const link = main.locator(`.interactive-routes a[data-route="${route.id}"]`);
            if (app.navigation === "none") await expect(link, "navigation: none lists no route").toHaveCount(0);
            else await expect(link, `the link of the route ${route.id}`).toHaveText(text(route.title));
          }
        });
      }
    });

    // the frame of the app page (dec-interactive-navigation), at the preset's widths (desktop and 360 px)
    test.describe("the frame of the app page", () => {
      const second = routes[1]?.id ?? routes[0]?.id;
      const address = `./${APP_PAGE}${second === undefined ? "" : `#${second}`}`;

      test(`${APP_PAGE}: the first Tab reaches the skip link, which leads to the app and keeps the address`, async ({
        page,
      }) => {
        await page.goto(address);
        await expect(page.locator(".interactive-app")).toHaveAttribute("data-mounted", "");
        const before = page.url();
        await page.keyboard.press("Tab");
        const skip = page.locator(".page-skip");
        await expect(skip, "the skip link has the focus").toBeFocused();
        await expect(skip).toBeInViewport();
        await expect(skip).toHaveText(message(app.languages[0] ?? "de", "skip"));
        await page.keyboard.press("Enter");
        await expect(page.locator(".interactive-app"), "the app has the focus").toBeFocused();
        expect(page.url(), "the address, and so the route, stays").toBe(before);
      });

      test(`${APP_PAGE}: every link of the frame is at least 44 × 44 px, and the h1 fits without hyphens`, async ({
        page,
      }) => {
        await page.goto(address);
        await expect(page.locator(".interactive-app")).toHaveAttribute("data-mounted", "");
        const summary = page.locator(".interactive-route-menu > summary");
        if ((await summary.isVisible()) && !(await page.locator(".interactive-route-panel").isVisible())) {
          await summary.click();
        }
        const targets = page.locator(
          ".page-languages a, .interactive-howto-link, .interactive-routes a, .interactive-route-menu > summary",
        );
        for (const target of await targets.all()) {
          if (!(await target.isVisible())) continue;
          const box = await target.boundingBox();
          const name = (await target.textContent())?.trim();
          expect(box?.height, `the height of "${name}"`).toBeGreaterThanOrEqual(44);
          expect(box?.width, `the width of "${name}"`).toBeGreaterThanOrEqual(44);
        }
        const h1 = page.locator("main h1");
        await expect(h1).toHaveCSS("hyphens", "manual");
        expect(
          await h1.evaluate((element) => element.scrollWidth - element.clientWidth),
          "the h1 fits its width",
        ).toBeLessThanOrEqual(0);
      });

      test(`${APP_PAGE}: the routes as the app has them: none, tabs, or a list beside the app or in a menu`, async ({
        page,
      }) => {
        await page.goto(address);
        await expect(page.locator(".interactive-app")).toHaveAttribute("data-mounted", "");
        const links = page.locator(".interactive-routes a[data-route]");
        if (app.navigation === "none" || routes.length === 0) {
          await expect(page.locator(".interactive-routes"), "no list of the routes").toHaveCount(0);
          return;
        }
        const current = page.locator(`.interactive-routes a[data-route="${second}"]`);
        if (routes.length <= TABS) {
          await expect(page.locator(".interactive-route-tabs a"), "the routes as tabs").toHaveCount(routes.length);
          for (const link of await links.all()) await expect(link).toBeVisible();
          await expect(current).toHaveAttribute("aria-current", "page");
          return;
        }
        const wide = (page.viewportSize()?.width ?? 0) >= 1024;
        const summary = page.locator(".interactive-route-menu > summary");
        if (wide) {
          // beside the app, open without a click
          for (const link of await links.all()) await expect(link).toBeVisible();
          await expect(current).toHaveAttribute("aria-current", "page");
          return;
        }
        // a folded menu that names the number of routes and the current one
        await expect(summary).toContainText(String(routes.length));
        await expect(summary.locator(".interactive-route-current")).toHaveText((await current.textContent()) ?? "");
        await expect(links.first(), "folded").toBeHidden();
        await summary.click();
        for (const link of await links.all()) await expect(link).toBeVisible();
        await expect(current).toHaveAttribute("aria-current", "page");
        const first = routes[0]!.id;
        await page.locator(`.interactive-routes a[data-route="${first}"]`).click();
        await expect(page).toHaveURL(new RegExp(`#${first}$`));
        await expect(links.first(), "the menu closes once a route is chosen").toBeHidden();
      });

      for (const colorScheme of ["light", "dark"] as const)
        test(`${APP_PAGE}: in ${colorScheme} mode the current route reads with 4.5:1 against its background`, async ({
          page,
        }) => {
          test.skip(app.navigation === "none" || routes.length === 0, "the app lists no routes");
          await page.emulateMedia({ colorScheme });
          await page.goto(address);
          await expect(page.locator(".interactive-app")).toHaveAttribute("data-mounted", "");
          const summary = page.locator(".interactive-route-menu > summary");
          if ((await summary.isVisible()) && !(await page.locator(".interactive-route-panel").isVisible())) {
            await summary.click();
          }
          const current = page.locator('.interactive-routes a[aria-current="page"]');
          await expect(current).toBeVisible();
          const [foreground, background] = await current.evaluate((element) => {
            let behind: Element | null = element;
            let fill = "rgba(0, 0, 0, 0)";
            while (behind !== null && /rgba\(\d+, \d+, \d+, 0\)|transparent/.test(fill)) {
              fill = getComputedStyle(behind).backgroundColor;
              behind = behind.parentElement;
            }
            return [getComputedStyle(element).color, fill];
          });
          expect(contrastOf(foreground!, background!), `${foreground} on ${background}`).toBeGreaterThanOrEqual(4.5);
        });
    });

    test.describe("with JavaScript", () => {
      test(`${APP_PAGE}: the app mounts without a console error`, async ({ page }) => {
        const errors = consoleErrors(page);
        await page.goto(`./${APP_PAGE}`);
        await expect(page.locator(".interactive-app")).toHaveAttribute("data-mounted", "");
        await expect(page.locator(".interactive-app")).not.toBeEmpty();
        expect(errors, "no console error").toEqual([]);
      });

      for (const { yaml, playthrough } of playthroughs) {
        const route = playthrough.route ?? routes[0]?.id;
        const other = routes.find((each) => each.id !== route)?.id;
        // the core is deterministic, so a new start with the same seed, route and params gives the same state
        if (route !== undefined && other !== undefined)
          test(`${yaml.file}: a new route starts the core again with the same seed and parameters`, async ({
            page,
          }) => {
            await page.addInitScript((property) => Reflect.set(globalThis, property, {}), CLOCK_PROPERTY);
            await page.goto(`./${APP_PAGE}${addressOf(playthrough, route)}`);
            const host = page.locator(".interactive-app");
            await expect(host).toHaveAttribute("data-mounted", "");
            const read = () =>
              host.evaluate(
                (element, property) => JSON.stringify((element as unknown as Record<string, unknown>)[property]),
                STATE_PROPERTY,
              );
            const started = await read();
            for (const next of [other, route]) {
              await page.evaluate((hash) => (location.hash = hash), next);
              await expect.poll(async () => (JSON.parse(await read()) as { route?: unknown }).route ?? next).toBe(next);
            }
            await expect.poll(read, `${yaml.file}: the state after ${other} and back`).toBe(started);
          });
        // the language switch opens the same round in each other language: the same seed, route and parameters
        for (const lang of app.languages.slice(1))
          test(`${yaml.file}: the switch to ${lang} keeps the address`, async ({ page }) => {
            await page.addInitScript((property) => Reflect.set(globalThis, property, {}), CLOCK_PROPERTY);
            const address = `${APP_PAGE}${addressOf(playthrough, route)}`;
            await page.goto(`./${address}`);
            const host = page.locator(".interactive-app");
            await expect(host).toHaveAttribute("data-mounted", "");
            const read = () =>
              host.evaluate(
                (element, property) => JSON.stringify((element as unknown as Record<string, unknown>)[property]),
                STATE_PROPERTY,
              );
            const started = await read();
            const link = page.locator(`.page-languages a[hreflang="${lang}"]`);
            const href = await link.evaluate((a) => (a as HTMLAnchorElement).href);
            expect(href, "the switch").toBe(
              new URL(`${languageRoot(lang)}${address}`, new URL("../", page.url())).href,
            );
            await link.click();
            await expect(page.locator("html")).toHaveAttribute("lang", lang);
            await expect(host).toHaveAttribute("data-mounted", "");
            expect(await read(), `the state on the ${lang} page`).toBe(started);
          });
        test(`${yaml.file}: played with its inputs and ticks`, async ({ page }) => {
          const errors = consoleErrors(page);
          // before the client module runs: the runtime then starts no interval, and time passes only by stepTicks
          await page.addInitScript((property) => Reflect.set(globalThis, property, {}), CLOCK_PROPERTY);
          await page.goto(`./${APP_PAGE}${addressOf(playthrough, route)}`);
          const host = page.locator(".interactive-app");
          await expect(host).toHaveAttribute("data-mounted", "");
          // the polite live region of @lernapps/tooling/a11y, which announce() fills
          const live = page.locator('body > [aria-live="polite"]');
          for (const [index, step] of playthrough.steps.entries()) {
            for (const input of inputsOf(step)) {
              if (input.kind === "key") await pressKey(page, input.key);
              else await host.evaluate(emitInput, input as unknown);
            }
            if (step.ticks !== undefined)
              await page.evaluate(stepTicks, { count: step.ticks, property: CLOCK_PROPERTY });
            const where = `${yaml.file}: steps[${index}] after ${doingText(step).join(", ")}`;
            if (step.state !== undefined) {
              const state = await host.evaluate(
                (element, property) => (element as unknown as Record<string, unknown>)[property],
                STATE_PROPERTY,
              );
              expect(mismatch(state, step.state), `${where}: the state`).toBeUndefined();
            }
            if (step.announce !== undefined) await expect(live, `${where}: the announcement`).toHaveText(step.announce);
          }
          expect(errors, "no console error").toEqual([]);
        });
      }
    });
  });
}
