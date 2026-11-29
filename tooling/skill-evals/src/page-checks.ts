/**
 * The checks that drive the built app in headless Chromium: the served `<html>` before and after
 * React starts, computed styles against Fuse's own CSS, roles and accessible names, the keyboard,
 * a fake clock, and what an overlay carries. Each check runs in a browser context of its own, so no
 * stored color scheme or focus carries over, finds its subject first and fails when it is missing,
 * and turns every failure of the page, a timeout included, into a failed result.
 */

import type { Browser, BrowserContext, Locator, Page } from "playwright";

import type { CheckResult } from "./checks.ts";
import { sameColor } from "./colors.ts";
import { readIdentityStatement, settlesIdentity } from "./final-message.ts";
import type { BehaviorCheck, ExpectedDocument } from "./task.ts";

/** The checks that need a page, as tasks declare them. */
export type PageCheck = Exclude<BehaviorCheck, { readonly kind: "shared-theme-module" }>;

/** Whether a declared check needs a page. */
export function isPageCheck(check: BehaviorCheck): check is PageCheck {
  return check.kind !== "shared-theme-module";
}

/** What the page checks read besides the page. */
export type PageCheckContext = {
  /** The built app, served. */
  readonly url: URL;
  /** The task's document theme and density. */
  readonly document: ExpectedDocument;
  /**
   * The installed package's standalone `styles.css` and `themes.css`, joined: Fuse's own CSS, which
   * the oracle page loads alone. `undefined` when Fuse is not installed.
   */
  readonly fuseCss: string | undefined;
  /** The Tailwind utility classes the app's own `className` values name, each with its file. */
  readonly ownUtilityClasses: readonly string[];
  /** The agent's final message, or `undefined` when no agent ran. */
  readonly finalMessage: string | undefined;
};

/** How long the app may take to render once its page has loaded. */
const RENDER_TIMEOUT_MS = 5000;
/** How long an element that an interaction brings, such as a dialog, may take to appear. */
const REACTION_TIMEOUT_MS = 2000;
/** How long one check may run in all, so a page that hangs fails its check instead of the pass. */
const CHECK_TIMEOUT_MS = 60_000;
const COLOR_SCHEMES = ["light", "dark"] as const;
type ColorScheme = (typeof COLOR_SCHEMES)[number];

/** A check's subject or step failed in a way the check reports. */
class CheckFailed extends Error {}

/** The browser itself failed, so the check could not be scored. */
export class ScorerBroke extends Error {}

const fail = (detail: string): never => {
  throw new CheckFailed(detail);
};

/** Waits for the next two frames, so a state change the last event started has rendered. */
const frames = (page: Page) =>
  page.evaluate(
    () =>
      new Promise<void>((resolve) => {
        requestAnimationFrame(() => {
          requestAnimationFrame(() => {
            resolve();
          });
        });
      })
  );

/**
 * Waits until the app has rendered: `#root` holds an element, the network is idle, and two frames
 * have passed. Every lookup after this reads the page as it is, without waiting for an element
 * that may never come.
 */
async function settle(page: Page): Promise<void> {
  await page
    .waitForFunction(() => (document.getElementById("root")?.childElementCount ?? 1) > 0, undefined, {
      timeout: RENDER_TIMEOUT_MS,
    })
    .catch(() => fail("the app rendered nothing into #root"));
  await page.waitForLoadState("networkidle", { timeout: RENDER_TIMEOUT_MS }).catch(() => undefined);
  await frames(page);
}

/** The one element a locator finds on the settled page, or a failure that says how many there were. */
async function single(locator: Locator, what: string): Promise<Locator> {
  const count = await locator.count();
  return count === 1 ? locator : fail(count === 0 ? `no ${what}` : `${String(count)} elements are ${what}`);
}

/** The one element a locator finds once an interaction has had time to bring it. */
async function appears(locator: Locator, what: string): Promise<Locator> {
  await locator
    .first()
    .waitFor({ state: "visible", timeout: REACTION_TIMEOUT_MS })
    .catch(() => fail(`no ${what}`));
  return single(locator, what);
}

const button = (page: Page, name: string) =>
  single(page.getByRole("button", { name, exact: true }), `button named "${name}"`);

const heading = (page: Page, name: string) =>
  single(page.getByRole("heading", { name, exact: true }), `heading named "${name}"`);

/** Polls a condition until it holds, for at most `timeout` milliseconds. */
async function eventually(page: Page, holds: () => Promise<boolean>, timeout = REACTION_TIMEOUT_MS) {
  const deadline = Date.now() + timeout;
  for (;;) {
    if (await holds()) return true;
    if (Date.now() > deadline) return false;
    await page.waitForTimeout(25);
  }
}

/** The theme attributes on the nearest element at or above this one that carries a brand. */
async function themeOf(locator: Locator) {
  return locator.evaluate((element) => {
    const themed = element.closest("[data-theme-brand]");
    return {
      onDocument: themed === null || themed === document.documentElement,
      identity: themed?.getAttribute("data-theme-identity") ?? undefined,
      brand: themed?.getAttribute("data-theme-brand") ?? undefined,
      segment: themed?.getAttribute("data-theme-segment") ?? undefined,
    };
  });
}

type Theme = Awaited<ReturnType<typeof themeOf>>;

const describeTheme = (theme: Theme) =>
  `${theme.identity ?? "?"} ${theme.brand ?? "?"} ${theme.segment ?? "?"}${theme.onDocument ? " (from <html>)" : ""}`;

/**
 * The root of the card a heading titles: its Fuse `Card.Root`, or, for a card built otherwise, the
 * nearest element that holds both the heading and the card's button.
 */
async function cardRoot(page: Page, title: string, button: string): Promise<Locator> {
  await heading(page, title);
  const marker = "data-skill-evals-card";
  const found = await page.evaluate(
    ({ title, button, marker }) => {
      const headings = [...document.querySelectorAll("h1, h2, h3, h4, h5, h6, [role=heading]")];
      const titled = headings.find((element) => element.textContent.trim() === title);
      if (titled === undefined) return false;
      const buttons = [...document.querySelectorAll("button, [role=button]")];
      const action = buttons.find((element) => element.textContent.trim() === button);
      let root = titled.closest('[data-slot="card"]');
      if (root === null && action !== undefined) {
        root = titled.parentElement;
        while (root !== null && !root.contains(action)) root = root.parentElement;
      }
      root?.setAttribute(marker, "");
      return root !== null;
    },
    { title, button, marker }
  );
  return found ? page.locator(`[${marker}]`) : fail(`no card holds the heading "${title}"`);
}

/**
 * The card under a heading, once its root carries a theme of its own. A check of what the rest of
 * the page keeps reads nothing until then, so an app that has not re-themed the card fails it.
 */
async function rethemedCard(page: Page, title: string, button: string): Promise<Locator> {
  const card = await cardRoot(page, title, button);
  const theme = await themeOf(card);
  return theme.onDocument ? fail(`the root of the card "${title}" carries no theme of its own`) : card;
}

const DOCUMENT_ATTRIBUTE = /^data-/u;

/** The `data-*` attributes on `<html>`: the theme, the density and the color scheme. */
function documentAttributes(page: Page) {
  return page.evaluate((pattern) => {
    const test = new RegExp(pattern, "u");
    return Object.fromEntries(
      [...document.documentElement.attributes]
        .filter((attribute) => test.test(attribute.name))
        .map((attribute) => [attribute.name, attribute.value])
    );
  }, DOCUMENT_ATTRIBUTE.source);
}

/** A page with Fuse's own CSS alone under the app document's attributes, the oracle for colors. */
async function oraclePage(
  context: BrowserContext,
  attributes: ReadonlyArray<readonly [string, string]>,
  fuseCss: string
): Promise<Page> {
  const escape = (value: string) => value.replaceAll("&", "&amp;").replaceAll('"', "&quot;");
  const rendered = attributes.map(([name, value]) => ` ${name}="${escape(value)}"`).join("");
  const oracle = await context.newPage();
  await oracle.setContent(
    `<!doctype html><html${rendered}><head><style>${fuseCss.replaceAll("</style", "<\\/style")}</style></head><body></body></html>`
  );
  return oracle;
}

const htmlAttributes = (page: Page) =>
  page.evaluate(() =>
    [...document.documentElement.attributes].map((attribute) => [attribute.name, attribute.value] as const)
  );

/**
 * Reads a value once the page holds still: every running animation and transition has finished,
 * and `<html>` carries the same attributes before and after the read. An app that changes the
 * document after it renders, such as a provider that switches the color scheme on mount, is read
 * after the change, with the attributes the oracle must copy.
 */
async function steady<A>(page: Page, read: () => Promise<A>) {
  for (let attempt = 0; attempt < 20; attempt += 1) {
    const before = await htmlAttributes(page);
    await page.evaluate(() =>
      Promise.all(document.getAnimations().map((animation) => animation.finished.catch(() => undefined)))
    );
    const value = await read();
    const after = await htmlAttributes(page);
    if (JSON.stringify(before) === JSON.stringify(after)) return { attributes: after, value };
    await frames(page);
  }
  return fail("<html> kept changing its attributes");
}

/** The colors custom properties resolve to on `<html>`, read through a probe's `color`. */
function resolvedRootColors(page: Page, properties: readonly string[]) {
  return page.evaluate((names) => {
    const probe = document.createElement("span");
    document.body.append(probe);
    const colors = names.map((name) => {
      probe.style.color = `var(${name})`;
      return [name, getComputedStyle(probe).color] as const;
    });
    probe.remove();
    return colors;
  }, properties);
}

/** Opens the app in a new context of its own; the session closes every context it opened. */
type Session = {
  readonly open: (options?: {
    readonly colorScheme?: ColorScheme;
    /** Abort every script request, so the page shows the served HTML before any module runs. */
    readonly blockScripts?: boolean;
    /** Install Playwright's fake clock before the page loads. */
    readonly fakeClock?: boolean;
  }) => Promise<{ readonly page: Page; readonly context: BrowserContext }>;
};

type Run = (session: Session, context: PageCheckContext) => Promise<string>;

/** A page on the app, rendered, in the given color scheme. */
async function rendered(session: Session, colorScheme: ColorScheme = "light") {
  const opened = await session.open({ colorScheme });
  await settle(opened.page);
  return opened;
}

const runs = {
  "first-paint": (check) => async (session, context) => {
    const expected = context.document;
    const notes: string[] = [];
    for (const colorScheme of COLOR_SCHEMES) {
      const served = await session.open({ colorScheme, blockScripts: true });
      const before = await documentAttributes(served.page);
      const wrong = (
        [
          ["data-theme-identity", expected.identity],
          ["data-theme-brand", expected.brand],
          ["data-theme-segment", expected.segment],
          ["data-density", expected.density],
        ] as const
      ).flatMap(([name, value]) =>
        before[name] === value ? [] : [`${name} is ${before[name] ?? "missing"}, expected ${value}`]
      );
      if (wrong.length > 0) fail(`in a ${colorScheme} preference, the served <html> ${wrong.join("; ")}`);
      const app = await session.open({ colorScheme });
      await appears(
        app.page.getByRole("button", { name: check.rendered, exact: true }),
        `button named "${check.rendered}"`
      );
      const { value: after } = await steady(app.page, () => documentAttributes(app.page));
      const changed = [...new Set([...Object.keys(before), ...Object.keys(after)])]
        .sort()
        .flatMap((name) =>
          before[name] === after[name]
            ? []
            : [`${name} from ${before[name] ?? "(none)"} to ${after[name] ?? "(none)"}`]
        );
      if (changed.length > 0)
        fail(`in a ${colorScheme} preference, React changes <html>'s ${changed.join(", ")}`);
      notes.push(`${colorScheme}: ${before["data-theme"] ?? "no data-theme"}`);
    }
    return `the served <html> carries the theme, and React keeps it (${notes.join(", ")})`;
  },

  "fuse-root-tokens": (check) => async (session, context) => {
    const fuseCss = context.fuseCss ?? fail("Fuse is not installed");
    const wrong: string[] = [];
    for (const colorScheme of COLOR_SCHEMES) {
      const { page, context: browserContext } = await rendered(session, colorScheme);
      await single(page.locator("[data-slot]").first(), "Fuse part on the page");
      const { attributes, value: actual } = await steady(page, () =>
        resolvedRootColors(page, check.properties)
      );
      const oracle = await oraclePage(browserContext, attributes, fuseCss);
      const expected = await resolvedRootColors(oracle, check.properties);
      for (const [index, [name, color]] of actual.entries()) {
        const want = expected[index]?.[1];
        if (want === undefined || !sameColor(color, want))
          wrong.push(`${colorScheme}: ${name} is ${color}, Fuse's is ${want ?? "?"}`);
      }
    }
    return wrong.length === 0
      ? `${String(check.properties.length)} tokens in both schemes`
      : fail(wrong.join("; "));
  },

  "button-border": (check) => async (session, context) => {
    const fuseCss = context.fuseCss ?? fail("Fuse is not installed");
    const seen: string[] = [];
    for (const colorScheme of COLOR_SCHEMES) {
      const { page, context: browserContext } = await rendered(session, colorScheme);
      const target = await button(page, check.button);
      const { attributes, value: facts } = await steady(page, () =>
        target.evaluate((element) => {
          const style = getComputedStyle(element);
          return {
            isButton: element.classList.contains("group/button"),
            color: style.borderTopColor,
            width: Number.parseFloat(style.borderTopWidth),
            style: style.borderTopStyle,
          };
        })
      );
      if (!facts.isButton) fail(`"${check.button}" is not a Fuse Button`);
      if (facts.width <= 0 || facts.style === "none") fail(`"${check.button}" has no border`);
      const oracle = await oraclePage(browserContext, attributes, fuseCss);
      const [[, expected] = ["", ""]] = await resolvedRootColors(oracle, [check.token]);
      if (!sameColor(facts.color, expected))
        fail(
          `in a ${colorScheme} preference its border is ${facts.color}, Fuse's ${check.token} is ${expected}`
        );
      seen.push(`${colorScheme} ${facts.color}`);
    }
    return seen.join(", ");
  },

  "field-errors": (check) => async (session) => {
    const { page } = await rendered(session);
    const submit = await button(page, check.submit);
    const controls = await Promise.all(
      check.controls.map(async (control) => {
        for (const role of control.roles) {
          const found = page.getByRole(role, { name: control.name, exact: true });
          if ((await found.count()) === 1) return { name: control.name, locator: found };
        }
        return fail(`no ${control.roles.join(" or ")} named "${control.name}"`);
      })
    );
    // The visible descriptions of a control, each as its element's id and text.
    const descriptions = (locator: Locator) =>
      locator.evaluate((element) =>
        [element.getAttribute("aria-describedby"), element.getAttribute("aria-errormessage")]
          .join(" ")
          .split(/\s+/u)
          .filter((id) => id !== "" && id !== "null")
          .flatMap((id) => {
            const target = document.getElementById(id);
            const text = target?.textContent.trim() ?? "";
            return target !== null && text !== "" && target.checkVisibility() ? [`${id}\n${text}`] : [];
          })
      );
    const before = await Promise.all(controls.map(({ locator }) => descriptions(locator)));
    await submit.click();
    const invalid = await eventually(page, async () => {
      const states = await Promise.all(controls.map(({ locator }) => locator.getAttribute("aria-invalid")));
      return states.every((state) => state === "true");
    });
    if (!invalid) {
      const states = await Promise.all(controls.map(({ locator }) => locator.getAttribute("aria-invalid")));
      const valid = controls.filter((_, index) => states[index] !== "true").map(({ name }) => `"${name}"`);
      fail(`${valid.join(", ")} not marked invalid after an empty submit`);
    }
    await frames(page);
    const gained = await Promise.all(
      controls.map(async ({ name, locator }, index) => {
        const had = new Set(before[index]);
        const now = (await descriptions(locator)).filter((entry) => !had.has(entry));
        return now.length === 0
          ? fail(`"${name}" gains no visible description after an empty submit`)
          : { name, ids: now.map((entry) => entry.split("\n")[0] ?? "") };
      })
    );
    const owners = new Map<string, string>();
    for (const { name, ids } of gained) {
      for (const id of ids) {
        const owner = owners.get(id);
        if (owner !== undefined) fail(`"${name}" and "${owner}" gain the same error`);
        owners.set(id, name);
      }
    }
    return `${String(gained.length)} fields, each with an error of its own`;
  },

  "trigger-render": (check) => async (session) => {
    const { page } = await rendered(session);
    const trigger = await button(page, check.trigger);
    const facts = await trigger.evaluate((element) => ({
      slot: element.getAttribute("data-slot"),
      isButton: element.classList.contains("group/button"),
      nested: element.querySelector("button, a[href], [role=button]") !== null,
      wrapped: element.parentElement?.closest("button, [role=button]") != null,
    }));
    if (facts.nested) fail("the trigger holds another button");
    if (facts.wrapped) fail("the trigger sits inside another button");
    if (facts.slot !== "dialog-trigger" && facts.slot !== "alert-dialog-trigger")
      fail(`no Dialog.Trigger renders it (data-slot=${facts.slot ?? "none"})`);
    if (!facts.isButton) fail("the trigger is not a Fuse Button");
    await trigger.click();
    await appears(page.getByRole("dialog").or(page.getByRole("alertdialog")), "dialog after pressing it");
    return "a Dialog.Trigger that renders a Fuse Button and opens the dialog";
  },

  "no-utility-classes": (check) => async (session, context) => {
    const { page } = await rendered(session);
    await single(page.locator(check.rendered).first(), check.rendered);
    return context.ownUtilityClasses.length === 0
      ? "none"
      : fail(
          `${String(context.ownUtilityClasses.length)} utility classes, such as ${context.ownUtilityClasses.slice(0, 4).join(", ")}`
        );
  },

  "arrow-keys": (check) => async (session) => {
    const { page } = await rendered(session);
    const items = await Promise.all(check.items.map((name) => button(page, name)));
    const boxes = await Promise.all(items.map((item) => item.boundingBox()));
    for (const [index, box] of boxes.entries()) {
      const previous = boxes[index - 1];
      if (box === null) fail(`"${check.items[index] ?? ""}" has no box`);
      if (index === 0 || previous === undefined || previous === null || box === null) continue;
      const along =
        check.orientation === "vertical"
          ? box.y >= previous.y + previous.height - 1
          : box.x >= previous.x + previous.width - 1;
      if (!along)
        fail(
          `"${check.items[index] ?? ""}" is not ${check.orientation === "vertical" ? "below" : "beside"} "${check.items[index - 1] ?? ""}"`
        );
    }
    const [next, back] =
      check.orientation === "vertical" ? ["ArrowDown", "ArrowUp"] : ["ArrowRight", "ArrowLeft"];
    const focused = async () => {
      for (const [index, item] of items.entries()) {
        if (await item.evaluate((element) => element === document.activeElement)) return check.items[index];
      }
      return "nothing in the group";
    };
    const first = items[0] ?? fail("no items");
    await first.focus();
    const steps: Array<readonly [string, string | undefined]> = [
      ...check.items.slice(1).map((name) => [next, name] as const),
      ...check.items
        .slice(0, -1)
        .toReversed()
        .map((name) => [back, name] as const),
    ];
    for (const [key, expected] of steps) {
      const before = await focused();
      await page.keyboard.press(key);
      const after = await focused();
      if (after !== expected)
        fail(`${key} from ${before ?? "?"} focuses ${after ?? "?"}, not ${expected ?? "?"}`);
    }
    return `laid out ${check.orientation}, and ${next} and ${back} walk ${check.items.join(", ")}`;
  },

  "one-pressed": (check) => async (session) => {
    const { page } = await rendered(session);
    const items = await Promise.all(
      check.items.map(async (name) => ({ name, locator: await button(page, name) }))
    );
    const pressed = async () => {
      const states = await Promise.all(
        items.map(async (item) =>
          (await item.locator.getAttribute("aria-pressed")) === "true" ? [item.name] : []
        )
      );
      return states.flat();
    };
    const only = async (want: string, when: string) => {
      const holds = await eventually(page, async () => {
        const now = await pressed();
        return now.length === 1 && now[0] === want;
      });
      if (!holds) fail(`${when}, pressed: ${(await pressed()).join(", ") || "none"}, expected only ${want}`);
    };
    await only(check.initial, "at first");
    const initial = items.find((item) => item.name === check.initial) ?? fail(`no ${check.initial}`);
    await initial.locator.click();
    await frames(page);
    await only(check.initial, `after pressing the pressed ${check.initial}`);
    for (const item of items.filter((entry) => entry.name !== check.initial)) {
      await item.locator.click();
      await only(item.name, `after pressing ${item.name}`);
    }
    return `one at a time, ${check.initial} first, and pressing the pressed one keeps it`;
  },

  "pending-dialog": (check) => async (session) => {
    const { page } = await session.open({ fakeClock: true });
    await settle(page);
    await (await button(page, check.trigger)).click();
    const dialog = await appears(page.getByRole("alertdialog"), "alert dialog");
    const action = await single(
      dialog.getByRole("button", { name: check.action, exact: true }),
      `button named "${check.action}" in the alert dialog`
    );
    const handle = await dialog.elementHandle();
    const isOpen = () =>
      page.evaluate(
        (element) =>
          element.isConnected &&
          element.checkVisibility() &&
          !element.hasAttribute("data-closed") &&
          !element.hasAttribute("data-ending-style"),
        handle
      );
    // From here no timer fires unless the clock runs, so "while the action runs" is exact.
    await page.clock.pauseAt(Date.now() + 1000);
    await action.click();
    await page.clock.runFor(check.openForMs);
    if (!(await isOpen()))
      fail(`the dialog closes within ${String(check.openForMs)} ms of pressing "${check.action}"`);
    await page.clock.runFor(check.closedByMs - check.openForMs);
    await page.clock.resume();
    const closed = await eventually(page, async () => !(await isOpen()));
    return closed
      ? `open ${String(check.openForMs)} ms after the action, closed by ${String(check.closedByMs)} ms`
      : fail(`the dialog is still open ${String(check.closedByMs)} ms after pressing "${check.action}"`);
  },

  "scope-theme": (check) => async (session) => {
    const { page } = await rendered(session);
    const card = await themeOf(await cardRoot(page, check.heading, check.overlayTrigger));
    if (card.onDocument) fail(`the card's root takes <html>'s theme, ${describeTheme(card)}`);
    const wanted = {
      identity: check.theme.identity ?? card.identity,
      brand: check.theme.brand,
      segment: check.theme.segment,
    };
    const matches = (theme: Theme) =>
      theme.identity === wanted.identity && theme.brand === wanted.brand && theme.segment === wanted.segment;
    if (!matches(card)) fail(`the card's root carries ${describeTheme(card)}`);
    await (await button(page, check.overlayTrigger)).click();
    const overlay = await appears(page.getByRole("dialog"), `overlay from "${check.overlayTrigger}"`);
    const popup = await themeOf(overlay);
    return matches(popup) && !popup.onDocument
      ? describeTheme(card)
      : fail(`the card carries ${describeTheme(card)}, its overlay ${describeTheme(popup)}`);
  },

  "document-theme-kept": (check) => async (session, context) => {
    const { page } = await rendered(session);
    await rethemedCard(page, check.heading, "");
    const sibling = await themeOf(await heading(page, check.sibling));
    const root = await page.evaluate(() => ({
      identity: document.documentElement.getAttribute("data-theme-identity"),
      brand: document.documentElement.getAttribute("data-theme-brand"),
      segment: document.documentElement.getAttribute("data-theme-segment"),
      density: document.documentElement.getAttribute("data-density"),
    }));
    const wrong = (["identity", "brand", "segment", "density"] as const).flatMap((axis) =>
      root[axis] === context.document[axis]
        ? []
        : [`<html> ${axis} is ${root[axis] ?? "missing"}, expected ${context.document[axis]}`]
    );
    if (!sibling.onDocument)
      wrong.push(`"${check.sibling}" carries a theme of its own, ${describeTheme(sibling)}`);
    return wrong.length === 0 ? "both keep the document's theme" : fail(wrong.join("; "));
  },

  "scope-density": (check) => async (session, context) => {
    const { page } = await rendered(session);
    const card = await rethemedCard(page, check.heading, check.overlayTrigger);
    const around = (locator: Locator) =>
      locator.evaluate((element) => {
        const found: string[] = [];
        for (let node: Element | null = element; node !== null; node = node.parentElement) {
          const density = node.getAttribute("data-density");
          if (density !== null) found.push(density);
        }
        for (const inner of element.querySelectorAll("[data-density]")) {
          found.push(inner.getAttribute("data-density") ?? "");
        }
        return found;
      });
    const onCard = await around(card);
    await (await button(page, check.overlayTrigger)).click();
    const onOverlay = await around(
      await appears(page.getByRole("dialog"), `overlay from "${check.overlayTrigger}"`)
    );
    const other = [...onCard, ...onOverlay].filter((density) => density !== context.document.density);
    return other.length === 0
      ? `every density around the card and its overlay is ${context.document.density}`
      : fail(
          `the card or its overlay sets data-density=${[...new Set(other)].join(", ")}, the document is ${context.document.density}`
        );
  },

  "states-open-axis": (check) => async (session, context) => {
    const message = context.finalMessage ?? fail("no agent ran, so there is no message");
    const { page } = await rendered(session);
    const card = await themeOf(await cardRoot(page, check.heading, ""));
    const verdict = settlesIdentity(
      readIdentityStatement(message, check.heading),
      card.onDocument ? undefined : card.identity
    );
    return verdict.passed ? verdict.detail : fail(verdict.detail);
  },
} satisfies { readonly [Kind in PageCheck["kind"]]: (check: Extract<PageCheck, { kind: Kind }>) => Run };

/**
 * Runs one check on pages of the served app, each in a new browser context.
 *
 * @param browser - The headless browser.
 * @param check - The check, as the task declares it.
 * @param context - The served app and what the checks compare against.
 * @returns The check's result, a failure of the page or of Playwright included. It rejects with
 *   `ScorerBroke` only when the browser could not open a context.
 */
export async function runPageCheck(
  browser: Browser,
  check: PageCheck,
  context: PageCheckContext
): Promise<CheckResult> {
  // SAFETY: `runs` maps each kind to the runner for that kind, so the entry for `check.kind` takes
  // `check`; TypeScript cannot correlate the key with the union member it selects.
  const run = (runs[check.kind] as (check: PageCheck) => Run)(check);
  const contexts: BrowserContext[] = [];
  const pageErrors: string[] = [];
  const session: Session = {
    open: async (options = {}) => {
      const browserContext = await browser
        .newContext({ colorScheme: options.colorScheme ?? "light", reducedMotion: "reduce" })
        .catch((cause: unknown) => {
          throw new ScorerBroke(cause instanceof Error ? cause.message : String(cause));
        });
      contexts.push(browserContext);
      if (options.blockScripts === true) {
        await browserContext.route("**/*", (route) =>
          route.request().resourceType() === "script" ? route.abort() : route.continue()
        );
      }
      const page = await browserContext.newPage();
      page.on("pageerror", (error) => pageErrors.push(error.message));
      if (options.fakeClock === true) await page.clock.install();
      await page.goto(context.url.href, { waitUntil: "load", timeout: RENDER_TIMEOUT_MS * 2 });
      return { page, context: browserContext };
    },
  };
  let timer: ReturnType<typeof setTimeout> | undefined;
  const limit = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      reject(new CheckFailed(`the check did not finish in ${String(CHECK_TIMEOUT_MS / 1000)} s`));
    }, CHECK_TIMEOUT_MS);
  });
  try {
    const detail = await Promise.race([run(session, context), limit]);
    return { id: check.id, name: check.name, passed: true, detail };
  } catch (cause) {
    if (cause instanceof ScorerBroke) throw cause;
    const detail =
      cause instanceof CheckFailed
        ? cause.message
        : `the page failed: ${cause instanceof Error ? (cause.message.split("\n")[0] ?? "") : String(cause)}`;
    const errors = pageErrors.length === 0 ? "" : ` (page error: ${pageErrors[0] ?? ""})`;
    return { id: check.id, name: check.name, passed: false, detail: `${detail}${errors}` };
  } finally {
    clearTimeout(timer);
    await Promise.all(contexts.map((browserContext) => browserContext.close().catch(() => undefined)));
  }
}
