import type { ThemeInput } from "@elmeragroup/fuse/theme";
import { LEGAL_THEMES, themeAxisAttributes, themeSlug } from "@elmeragroup/fuse/theme-catalog";

import { stopAll } from "../../../../packages/fuse-effect/test/mount-core.ts";
import { unmountAll } from "../../../../packages/fuse/test/browser-render-core";
import { DENSITIES, documentAttributesOf, PAGE_DEFAULTS, stampAttributes } from "../../src/document-theme";
import type { Density } from "../../src/document-theme";
import standaloneEffectCss from "../../src/standalone-effect.css?inline";
import standaloneReactCss from "../../src/standalone-react.css?inline";
import tailwindCss from "../../src/tailwind.css?inline";
import { ENTRIES } from "./registry";
import type { GalleryEntry, GalleryState } from "./registry";

// The component gallery: every fixture pair, React Fuse beside Fuse for Effect UI. Open it with
// `pnpm --filter fuse-parity dev` and `/gallery.html`. The hash names the component and its state,
// such as `#date-picker/invalid`, and the query holds the theme, density and stylesheet.

/** The themes looks captures. */
const THEMES = ["neutral-fkas-private", "branded-guen-private"] as const;

type Sheet = "tailwind" | "standalone";
type Side = "react" | "effect";

/** Each side's sheet in each path, as looks loads them. */
const SHEETS = {
  tailwind: { react: tailwindCss, effect: tailwindCss },
  standalone: { react: standaloneReactCss, effect: standaloneEffectCss },
} as const satisfies Readonly<Record<Sheet, Readonly<Record<Side, string>>>>;

type Selection = {
  readonly entry: GalleryEntry;
  readonly state: GalleryState;
  readonly theme: string;
  readonly density: Density;
  readonly sheet: Sheet;
  /** The renderer a page-level state shows. */
  readonly side: Side;
};

const themeOf = (slug: string): ThemeInput => {
  const theme = LEGAL_THEMES.find((candidate) => themeSlug(candidate) === slug);
  if (theme === undefined) throw new Error(`${slug} is not a legal theme`);
  return theme;
};

const element = <K extends keyof HTMLElementTagNameMap>(
  tag: K,
  attributes: Readonly<Record<string, string>> = {},
  ...children: ReadonlyArray<Node | string>
): HTMLElementTagNameMap[K] => {
  const node = document.createElement(tag);
  for (const [name, value] of Object.entries(attributes)) node.setAttribute(name, value);
  node.append(...children);
  return node;
};

const picker = <V extends string>(
  label: string,
  values: ReadonlyArray<V>,
  onChange: (value: V) => void
): HTMLSelectElement => {
  const select = element("select", { "aria-label": label });
  for (const value of values) select.append(element("option", { value }, value));
  select.addEventListener("change", () => {
    const value = values.find((candidate) => candidate === select.value);
    if (value !== undefined) onChange(value);
  });
  return select;
};

const sheetStyle = element("style", { "data-gallery-sheet": "" });
document.head.append(sheetStyle);

const nav = element("nav", { class: "gallery-nav", "aria-label": "Components" });
const stateBar = element("div", { class: "gallery-states", role: "group", "aria-label": "State" });
const sideBar = element("div", { class: "gallery-states", role: "group", "aria-label": "Renderer" });
const stage = element("main", { class: "gallery-stage" });
const status = element("p", { class: "gallery-status", role: "status" });

const params = new URLSearchParams(location.search);
const pick = <V extends string>(values: ReadonlyArray<V>, value: string | null, fallback: V): V =>
  values.find((candidate) => candidate === value) ?? fallback;

let theme: string = pick(THEMES, params.get("theme"), PAGE_DEFAULTS.theme);
let density: Density = pick(DENSITIES, params.get("density"), PAGE_DEFAULTS.density);
let sheet: Sheet = pick(["tailwind", "standalone"], params.get("sheet"), "tailwind");
let side: Side = "react";

const themePicker = picker("Theme", THEMES, (value) => {
  theme = value;
  show();
});
const densityPicker = picker("Density", DENSITIES, (value) => {
  density = value;
  show();
});
const sheetPicker = picker("Stylesheet", ["tailwind", "standalone"] as const, (value) => {
  sheet = value;
  show();
});
themePicker.value = theme;
densityPicker.value = density;
sheetPicker.value = sheet;

document.body.append(
  element(
    "div",
    { class: "gallery" },
    element(
      "header",
      { class: "gallery-bar" },
      element("strong", {}, "Fuse gallery"),
      element("label", {}, "Theme ", themePicker),
      element("label", {}, "Density ", densityPicker),
      element("label", {}, "Stylesheet ", sheetPicker),
      status
    ),
    nav,
    element(
      "section",
      { class: "gallery-main" },
      element("div", { class: "gallery-tools" }, stateBar, sideBar),
      stage
    )
  )
);

for (const { id, label } of ENTRIES) {
  nav.append(element("a", { href: `#${id}`, "data-entry": id }, label));
}

/** The component and state the hash names, the first of each when it names none. */
const selected = () => {
  const [id = "", stateName] = decodeURIComponent(location.hash.slice(1)).split("/");
  const entry = ENTRIES.find((candidate) => candidate.id === id) ?? ENTRIES[0];
  if (entry === undefined) throw new Error("The gallery has no entries");
  const state = entry.states.find((candidate) => candidate.name === stateName) ?? entry.states[0];
  if (state === undefined) throw new Error(`${entry.id} has no states`);
  return { entry, state };
};

let stamped: ReadonlyArray<string> = Object.keys(
  documentAttributesOf(PAGE_DEFAULTS.theme, PAGE_DEFAULTS.density) ?? {}
);

/** Writes the theme and density on `<html>`, first removing what the last stamp wrote. */
const stampDocument = (slug: string, next: Density): void => {
  const attributes = documentAttributesOf(slug, next);
  if (attributes === undefined) throw new Error(`${slug} is not a legal theme`);
  for (const name of stamped) document.documentElement.removeAttribute(name);
  stampAttributes(document.documentElement, attributes);
  stamped = Object.keys(attributes);
};

/** A pane for one side, themed as a ThemeScope is, as looks draws its columns. */
const pane = (which: Side, slug: string): HTMLElement => {
  const node = element("div", { class: "gallery-pane", "data-side": which });
  for (const [name, value] of Object.entries(themeAxisAttributes(themeOf(slug))))
    node.setAttribute(name, value);
  return node;
};

/** Draws one side into its pane, and shows a failure in the pane instead of the page breaking. */
const drawSide = (target: HTMLElement, draw: () => void): void => {
  try {
    draw();
  } catch (error) {
    console.error(error);
    target.setAttribute("data-gallery-error", "");
    target.append(element("pre", { class: "gallery-error" }, String(error)));
  }
};

const column = (which: Side, current: Selection): HTMLElement => {
  const title = which === "react" ? "React Fuse" : "Fuse for Effect UI";
  const body = pane(which, current.theme);
  drawSide(body, () => {
    if (which === "react") body.append(current.state.react(themeOf(current.theme)).host);
    else current.state.effect(body);
  });
  return element("div", { class: "gallery-column" }, element("h2", {}, title), body);
};

/** Removes both renderers' mounts: the Effect fibers first, then the React roots. */
const teardown = async (): Promise<void> => {
  await stopAll();
  unmountAll();
  stage.replaceChildren();
};

const draw = async (current: Selection): Promise<void> => {
  await teardown();
  stampDocument(current.theme, current.density);
  const { react, effect } = SHEETS[current.sheet];
  if (current.state.page) {
    sheetStyle.textContent = SHEETS[current.sheet][current.side];
    stage.append(column(current.side, current));
  } else {
    sheetStyle.textContent = react === effect ? react : `${react}\n${effect}`;
    stage.append(column("react", current), column("effect", current));
  }
  stage.setAttribute("data-layout", current.state.page ? "page" : "columns");
  stage.setAttribute("data-ready", `${current.entry.id}/${current.state.name}`);
};

const segment = (
  bar: HTMLElement,
  values: ReadonlyArray<string>,
  active: string,
  onPick: (value: string) => void
): void => {
  bar.replaceChildren(
    ...values.map((value) => {
      const button = element("button", { type: "button", "aria-pressed": String(value === active) }, value);
      button.addEventListener("click", () => {
        onPick(value);
      });
      return button;
    })
  );
};

/** Bumped on every request, so a draw queued behind a slower one is skipped when newer ones follow. */
let wanted = 0;
let queue: Promise<void> = Promise.resolve();

/** Redraws the stage for the hash and the controls, after any draw already running. */
function show(): void {
  wanted += 1;
  const token = wanted;
  const { entry, state } = selected();
  const current: Selection = { entry, state, theme, density, sheet, side };
  history.replaceState(
    null,
    "",
    `?${new URLSearchParams({ theme, density, sheet }).toString()}${location.hash}`
  );
  for (const link of nav.querySelectorAll("a")) {
    if (link.dataset.entry === entry.id) link.setAttribute("aria-current", "page");
    else link.removeAttribute("aria-current");
  }
  segment(
    stateBar,
    entry.states.map(({ name }) => name),
    state.name,
    (name) => {
      location.hash = `${entry.id}/${name}`;
    }
  );
  stateBar.hidden = entry.states.length < 2;
  segment(sideBar, ["react", "effect"], side, (value) => {
    side = value === "effect" ? "effect" : "react";
    show();
  });
  sideBar.hidden = !state.page;
  status.textContent = state.page ? "Draws on the page, one renderer at a time." : "";
  stage.removeAttribute("data-ready");
  queue = queue
    .then(async () => {
      if (token === wanted) await draw(current);
    })
    .catch(reportError);
}

window.addEventListener("hashchange", show);
show();
