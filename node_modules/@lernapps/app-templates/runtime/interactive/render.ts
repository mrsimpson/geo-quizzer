// Renders the pages of an interactive app at build time from src/app.yaml, in each of its languages (German at the
// root, every other language below /<language>/):
// - the start page (index.html): what the app does, a link into the app, its routes, how to play, what a learner
//   learns, and the background sections; complete static HTML, with a <noscript> note that the app needs JavaScript;
// - the app page (app/index.html): the anchor of each route (#<id>, an empty mark at the top, so that a topic app/#<id>
//   of the catalog entry finds it), a skip link to the app, the heading line (the title, the hidden slot that the
//   app's title component is mounted into, interactive.ts, and "So geht's"), a <noscript> note, the routes
//   (dec-interactive-navigation: none with navigation: none, up to five as tabs, more as a list by group beside the
//   app or a folded menu "Aufgaben (n)"), and the element the app's root component is mounted into (interactive.ts).
// Each page has its language, its alternates, the archetype marker, and the footer with imprint and privacy notice. The
// header holds the language switch of plain links and nothing else (no link with the app's name: the title is the h1,
// and the way back to the catalog is the platform's); an app with one language has no header. The end-to-end tests rely on the classes and ids written here.
import { inLanguage, type Text } from "../shared/languages.ts";
import { alternateLinks, languageRoot, pageFooter, pageHeader, relative } from "../shared/pages.ts";
import { plain, renderMarkdown } from "../shared/text/markdown.ts";
import type { App, Route } from "./load.ts";
import { message, type Messages } from "./messages.ts";

/** The most routes the app page shows as tabs; more are a list beside the app or a menu. */
export const TABS = 5;

/** The address of the app page, from a language tree's root. */
export const APP_PAGE = "app/";

/** A page of the app in one language. */
export interface Page {
  kind: "start" | "app";
  lang: string;
  /** Where the page is, from the app's root: "", "app/", "en/", "en/app/". */
  path: string;
  /** The same page's address within any language tree: "" or "app/". */
  local: string;
}

/** A page, rendered: what goes into the shell's head and body. */
export interface RenderedPage {
  page: Page;
  head: string;
  body: string;
}

/** Every page of the app, in every language. */
export function pages(app: App): Page[] {
  return app.languages.flatMap((lang) =>
    (["start", "app"] as const).map((kind) => {
      const local = kind === "start" ? "" : APP_PAGE;
      return { kind, lang, path: `${languageRoot(lang)}${local}`, local };
    }),
  );
}

/** The ids of the routes, in order: the app page's anchors. */
export const routeIds = (app: App): string[] => (app.routes ?? []).map((route) => route.id);

/** One page of the app. */
export function renderPage(app: App, page: Page): RenderedPage {
  const { lang, path } = page;
  const t = (key: keyof Messages) => plain(message(lang, key));
  const text = (value: Text) => plain(inLanguage(value, lang));
  /** A link from this page to `to` (from the language tree's root). */
  const to = (target: string) => relative(path, `${languageRoot(lang)}${target}`);
  const markdown = (value: Text) =>
    renderMarkdown(inLanguage(value, lang), (href) => (href.startsWith("/") ? to(href.slice(1)) : href));
  const title = text(app.title);
  const header = pageHeader({
    ...page,
    languages: app.languages,
    label: t("languages"),
    name: (other) => plain(message(other, "language")),
  });
  const footer = pageFooter({ footer: t("footer"), imprint: t("imprint"), privacy: t("privacy") });
  const routes = app.routes ?? [];
  let main: string;
  if (page.kind === "start") {
    const routeList =
      routes.length === 0
        ? ""
        : `<section class="interactive-section"><h2>${t("routes")}</h2><ul class="interactive-route-list">${routes
            .map((route) => {
              const description =
                route.description === undefined
                  ? ""
                  : ` <span class="interactive-description">${text(route.description)}</span>`;
              return `<li><a href="${to(`${APP_PAGE}#${route.id}`)}">${text(route.title)}</a>${description}</li>`;
            })
            .join("")}</ul></section>`;
    main = [
      `<h1>${title}</h1>`,
      `<div class="interactive-intro">${markdown(app.description)}</div>`,
      `<noscript><p class="interactive-noscript">${t("noscript")}</p></noscript>`,
      `<p class="interactive-play"><a class="interactive-start" href="${to(APP_PAGE)}">${t("play")}</a></p>`,
      routeList,
      `<section class="interactive-section interactive-howto"><h2>${t("howto")}</h2>${markdown(app.howto)}</section>`,
      `<section class="interactive-section"><h2>${t("competencies")}</h2><ul class="interactive-competencies">${app.competencies
        .map((competency) => `<li>${text(competency)}</li>`)
        .join("")}</ul></section>`,
      ...(app.sections ?? []).map(
        (section) =>
          `<section class="interactive-section"><h2 id="${section.id}">${text(section.title)}</h2>${markdown(section.text)}</section>`,
      ),
    ]
      .filter((part) => part !== "")
      .join("\n");
  } else {
    // the routes (dec-interactive-navigation): none with navigation: none; up to TABS as tabs; more as a list by
    // group, beside the app on a wide screen and a folded menu on a narrow one (the client module opens it there)
    const many = routes.length > TABS;
    const routeLink = (route: Route) =>
      `<li><a href="#${route.id}" data-route="${route.id}">${text(route.title)}</a></li>`;
    const groups = app.groups ?? [];
    const lists = [
      { title: undefined as Text | undefined, routes: routes.filter((route) => route.group === undefined) },
      ...groups.map((group) => ({ title: group.title, routes: routes.filter((route) => route.group === group.id) })),
    ]
      .filter((group) => group.routes.length > 0)
      .map(
        (group) =>
          `${group.title === undefined ? "" : `<h2 class="interactive-route-group">${text(group.title)}</h2>`}<ol>${group.routes.map(routeLink).join("")}</ol>`,
      )
      .join("");
    const tasks = plain(message(lang, "tasks").replace("{count}", String(routes.length)));
    let nav = "";
    if (routes.length > 0 && app.navigation !== "none") {
      nav = many
        ? `<details class="interactive-route-menu"><summary><span>${tasks}</span><span class="interactive-route-current">${text(routes[0]!.title)}</span></summary><nav class="interactive-routes interactive-route-panel" aria-label="${tasks}">${lists}</nav></details>`
        : `<nav class="interactive-routes interactive-route-tabs" aria-label="${t("routes")}"><ul>${routes.map(routeLink).join("")}</ul></nav>`;
    }
    const host = `<div class="interactive-app" id="app-inhalt" tabindex="-1" data-routes="${plain(JSON.stringify(routeIds(app)))}"></div>`;
    main = [
      `<div class="interactive-title"><h1>${title}</h1><div class="interactive-title-slot" hidden></div><a class="interactive-howto-link" href="${to("")}">${t("howto")}</a></div>`,
      `<noscript><p class="interactive-noscript">${t("noscriptApp")} <a href="${to("")}">${t("toStart")}</a></p></noscript>`,
      nav !== "" && many ? `<div class="interactive-layout">${nav}${host}</div>` : `${nav}${host}`,
    ]
      .filter((part) => part !== "")
      .join("\n");
  }
  // on the app page: the anchors of the routes (app/#<id>, a topic of the catalog entry) as empty marks at the top,
  // before the skip link, so that the browser scrolls to none of them and the first Tab reaches the skip link; and the
  // skip link to the app, which the client module follows without changing the address (the hash is the route)
  const appPage = page.kind === "app";
  const anchors =
    appPage && routes.length > 0
      ? `<span class="interactive-route-anchors" aria-hidden="true">${routes.map((route) => `<span id="${route.id}"></span>`).join("")}</span>`
      : "";
  const skip = appPage ? `<a class="page-skip" href="#app-inhalt">${t("skip")}</a>` : "";
  const body = [anchors, skip, header, `<main class="interactive" id="inhalt">`, main, `</main>`, footer]
    .filter((part) => part !== "")
    .join("\n");
  const head = [
    `<title>${page.kind === "start" ? title : `${t("play")} – ${title}`}</title>`,
    `<meta name="description" content="${plain(inLanguage(app.description, lang).replace(/\s+/g, " ").trim())}" />`,
    `<meta name="lernapps-archetype" content="interactive" />`,
    ...alternateLinks({ ...page, languages: app.languages }),
  ].join("\n    ");
  return { page, head, body };
}
