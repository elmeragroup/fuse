/**
 * The checks that drive the built app in headless Chromium: computed styles against Fuse's own CSS,
 * roles and accessible names, the keyboard, and what an overlay carries. Each check opens its own
 * page, finds its subject first and fails when it is missing, and turns every Playwright failure,
 * a timeout included, into a failed result, so one check never stops the others.
 */

import type { Browser, Locator, Page } from "playwright";

import type { CheckResult } from "./checks.ts";
import type { BehaviorCheck, ExpectedDocument } from "./task.ts";

/** The checks that need a page, as tasks declare them. */
export type PageCheck = Exclude<
  BehaviorCheck,
  { readonly kind: "shared-theme-module" | "document-attributes-at-build" | "bootstrap-before-entry" }
>;

/** Whether a declared check needs a page. */
export function isPageCheck(check: BehaviorCheck): check is PageCheck {
  return (
    check.kind !== "shared-theme-module" &&
    check.kind !== "document-attributes-at-build" &&
    check.kind !== "bootstrap-before-entry"
  );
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

/** How long one step may wait for the page, such as an element to appear or a state to settle. */
const STEP_TIMEOUT_MS = 5000;

/** A check's subject or step failed in a way the check reports. */
class CheckFailed extends Error {}

const fail = (detail: string): never => {
  throw new CheckFailed(detail);
};

/** The one element a role and an exact name find, or a failure that says how many there were. */
async function single(locator: Locator, what: string): Promise<Locator> {
  await locator
    .first()
    .waitFor({ state: "visible", timeout: STEP_TIMEOUT_MS })
    .catch(() => fail(`no ${what}`));
  const count = await locator.count();
  return count === 1 ? locator : fail(`${String(count)} elements are ${what}`);
}

const button = (page: Page, name: string) =>
  single(page.getByRole("button", { name, exact: true }), `button named "${name}"`);

/** The theme attributes on the nearest element that carries a brand, and that element's tag. */
async function themeOf(locator: Locator) {
  return locator.evaluate((element) => {
    const themed = element.closest("[data-theme-brand]");
    return {
      onDocument: themed === document.documentElement,
      identity: themed?.getAttribute("data-theme-identity") ?? undefined,
      brand: themed?.getAttribute("data-theme-brand") ?? undefined,
      segment: themed?.getAttribute("data-theme-segment") ?? undefined,
    };
  });
}

type Theme = Awaited<ReturnType<typeof themeOf>>;

const describeTheme = (theme: Theme) =>
  `${theme.identity ?? "?"} ${theme.brand ?? "?"} ${theme.segment ?? "?"}${theme.onDocument ? " (from <html>)" : ""}`;

/** The card element a heading names: the heading itself, which every card check reads from. */
const heading = (page: Page, name: string) =>
  single(page.getByRole("heading", { name, exact: true }), `heading named "${name}"`);

/**
 * The card under a heading, once it carries a theme of its own. A check of what the rest of the page
 * keeps reads nothing until then, so an app that has not re-themed the card fails it.
 */
async function rethemedCard(page: Page, name: string): Promise<Locator> {
  const card = await heading(page, name);
  const theme = await themeOf(card);
  return theme.onDocument ? fail(`the card under "${name}" carries no theme of its own`) : card;
}

/** A page with Fuse's own CSS alone under the app document's attributes, the oracle for colors. */
async function oraclePage(browser: Browser, page: Page, fuseCss: string, body: string): Promise<Page> {
  const attributes = await page.evaluate(() =>
    [...document.documentElement.attributes].map((attribute) => [attribute.name, attribute.value] as const)
  );
  const oracle = await browser.newPage();
  const html = oracleDocument(attributes, fuseCss, body);
  await oracle.setContent(html);
  return oracle;
}

function oracleDocument(
  attributes: ReadonlyArray<readonly [string, string]>,
  css: string,
  body: string
): string {
  const escape = (value: string) => value.replaceAll("&", "&amp;").replaceAll('"', "&quot;");
  const rendered = attributes.map(([name, value]) => ` ${name}="${escape(value)}"`).join("");
  return `<!doctype html><html${rendered}><head><style>${css.replaceAll("</style", "<\\/style")}</style></head><body>${body}</body></html>`;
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

type Run = (page: Page, context: PageCheckContext, browser: Browser) => Promise<string>;

const runs = {
  "fuse-root-tokens": (check) => async (page, context, browser) => {
    if (context.fuseCss === undefined) return fail("Fuse is not installed");
    await page
      .locator("[data-slot]")
      .first()
      .waitFor({ state: "attached", timeout: STEP_TIMEOUT_MS })
      .catch(() => fail("the page renders no Fuse part"));
    const actual = await resolvedRootColors(page, check.properties);
    const oracle = await oraclePage(browser, page, context.fuseCss, "");
    const expected = await resolvedRootColors(oracle, check.properties);
    await oracle.close();
    const wrong = actual.flatMap(([name, color], index) => {
      const want = expected[index]?.[1];
      return color === want ? [] : [`${name} is ${color}, Fuse's is ${want ?? "?"}`];
    });
    return wrong.length === 0
      ? actual.map(([name, color]) => `${name} ${color}`).join(", ")
      : fail(wrong.join("; "));
  },

  "button-border": (check) => async (page, context, browser) => {
    if (context.fuseCss === undefined) return fail("Fuse is not installed");
    const target = await button(page, check.button);
    const facts = await target.evaluate((element) => ({
      slot: element.getAttribute("data-slot"),
      html: element.outerHTML,
      border: getComputedStyle(element).borderTopColor,
    }));
    if (facts.slot !== "button")
      return fail(`"${check.button}" is not a Fuse Button (data-slot=${facts.slot ?? "none"})`);
    const oracle = await oraclePage(browser, page, context.fuseCss, facts.html);
    const expected = await oracle
      .locator("button")
      .first()
      .evaluate((element) => getComputedStyle(element).borderTopColor);
    await oracle.close();
    return facts.border === expected
      ? facts.border
      : fail(`its border is ${facts.border}, under Fuse's CSS alone ${expected}`);
  },

  "field-errors": (check) => async (page) => {
    // The submit button shows once the form renders, so the controls are there to count.
    const submit = await button(page, check.submit);
    const controls = await Promise.all(
      check.controls.map(async (control) => {
        for (const role of control.roles) {
          const found = page.getByRole(role, { name: control.name, exact: true });
          if ((await found.count()) === 1) return { name: control.name, locator: found };
        }
        return {
          name: control.name,
          locator: await single(
            page.getByRole(control.roles[0], { name: control.name, exact: true }),
            `${control.roles.join(" or ")} named "${control.name}"`
          ),
        };
      })
    );
    await submit.click();
    const errors = await Promise.all(
      controls.map(async ({ name, locator }) => {
        await locator
          .and(page.locator('[aria-invalid="true"]'))
          .waitFor({ state: "attached", timeout: STEP_TIMEOUT_MS })
          .catch(() => fail(`"${name}" is not marked invalid after an empty submit`));
        const ids = await locator.evaluate((element) =>
          [element.getAttribute("aria-describedby"), element.getAttribute("aria-errormessage")]
            .join(" ")
            .split(/\s+/u)
            .filter((id) => id !== "" && id !== "null")
            .filter((id) => {
              const target = document.getElementById(id);
              return target !== null && target.textContent.trim() !== "" && target.checkVisibility();
            })
        );
        return ids.length === 0 ? fail(`"${name}" is described by no visible error`) : { name, ids };
      })
    );
    const owners = new Map<string, string>();
    for (const { name, ids } of errors) {
      for (const id of ids) {
        const owner = owners.get(id);
        if (owner !== undefined) return fail(`"${name}" and "${owner}" share one error`);
        owners.set(id, name);
      }
    }
    return `${String(errors.length)} fields, each with its own error`;
  },

  "trigger-render": (check) => async (page) => {
    const named = page.getByRole("button", { name: check.trigger, exact: true });
    await named
      .first()
      .waitFor({ state: "visible", timeout: STEP_TIMEOUT_MS })
      .catch(() => fail(`no button named "${check.trigger}"`));
    const trigger = await single(
      named.and(page.locator('[aria-haspopup="dialog"]')),
      `dialog trigger named "${check.trigger}"`
    );
    const facts = await trigger.evaluate((element) => ({
      isButton: element.classList.contains("group/button"),
      nested: element.querySelector("button, a[href], [role=button]") !== null,
      wrapped: element.parentElement?.closest("button, [role=button]") != null,
    }));
    if (facts.nested) return fail("the trigger holds another button");
    if (facts.wrapped) return fail("the trigger sits inside another button");
    if (!facts.isButton) return fail("the trigger is not a Fuse Button");
    await trigger.click();
    await page
      .getByRole("dialog")
      .first()
      .waitFor({ state: "visible", timeout: STEP_TIMEOUT_MS })
      .catch(() => fail("pressing it opens no dialog"));
    return "a Fuse Button that opens the dialog";
  },

  "no-utility-classes": (check) => async (page, context) => {
    await page
      .locator(check.rendered)
      .first()
      .waitFor({ state: "attached", timeout: STEP_TIMEOUT_MS })
      .catch(() => fail(`the page renders no ${check.rendered}`));
    return context.ownUtilityClasses.length === 0
      ? "none"
      : fail(
          `${String(context.ownUtilityClasses.length)} utility classes, such as ${context.ownUtilityClasses.slice(0, 4).join(", ")}`
        );
  },

  "arrow-keys": (check) => async (page) => {
    const items = await Promise.all(check.items.map((name) => button(page, name)));
    const [next, back] =
      check.orientation === "vertical" ? ["ArrowDown", "ArrowUp"] : ["ArrowRight", "ArrowLeft"];
    const focused = async () => {
      for (const [index, item] of items.entries()) {
        if (await item.evaluate((element) => element === document.activeElement)) return check.items[index];
      }
      return "nothing in the group";
    };
    const first = items[0];
    if (first === undefined) return fail("no items");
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
        return fail(`${key} from ${before ?? "?"} focuses ${after ?? "?"}, not ${expected ?? "?"}`);
    }
    return `${next} and ${back} walk ${check.items.join(", ")}`;
  },

  "one-pressed": (check) => async (page) => {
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
    const settles = async (want: string) => {
      const deadline = Date.now() + STEP_TIMEOUT_MS;
      for (;;) {
        const now = await pressed();
        if (now.length === 1 && now[0] === want) return;
        if (Date.now() > deadline) fail(`pressed: ${now.join(", ") || "none"}, expected only ${want}`);
        await page.waitForTimeout(50);
      }
    };
    await settles(check.initial);
    for (const item of items.filter((entry) => entry.name !== check.initial)) {
      await item.locator.click();
      await settles(item.name);
    }
    return `one at a time, ${check.initial} first`;
  },

  "pending-dialog": (check) => async (page) => {
    await (await button(page, check.trigger)).click();
    const dialog = await single(page.getByRole("alertdialog"), "alert dialog");
    const action = await single(
      dialog.getByRole("button", { name: check.action, exact: true }),
      `button named "${check.action}" in the alert dialog`
    );
    const [dialogHandle, actionHandle] = await Promise.all([dialog.elementHandle(), action.elementHandle()]);
    await action.click();
    // The page decides in one frame whether the dialog is gone or the action shows its pending state.
    const state = await page
      .waitForFunction(
        ([element, actionButton]) => {
          if (
            !element.isConnected ||
            element.hasAttribute("data-closed") ||
            element.hasAttribute("data-ending-style")
          )
            return "closed";
          return actionButton.getAttribute("aria-busy") === "true" ? "pending" : false;
        },
        [dialogHandle, actionHandle] as const,
        { timeout: STEP_TIMEOUT_MS, polling: "raf" }
      )
      .then((handle) => handle.jsonValue())
      .catch(() => fail(`"${check.action}" shows no pending state, and the dialog stays open`));
    return state === "pending"
      ? "open while the action is pending"
      : fail("the dialog closes before the action shows as pending");
  },

  "scope-theme": (check) => async (page) => {
    const card = await themeOf(await heading(page, check.heading));
    if (card.onDocument) return fail(`the card takes <html>'s theme, ${describeTheme(card)}`);
    const wanted = {
      identity: check.theme.identity ?? card.identity,
      brand: check.theme.brand,
      segment: check.theme.segment,
    };
    const matches = (theme: Theme) =>
      theme.identity === wanted.identity && theme.brand === wanted.brand && theme.segment === wanted.segment;
    if (!matches(card)) return fail(`the card carries ${describeTheme(card)}`);
    await (await button(page, check.overlayTrigger)).click();
    const overlay = page.getByRole("dialog").last();
    await overlay
      .waitFor({ state: "visible", timeout: STEP_TIMEOUT_MS })
      .catch(() => fail(`"${check.overlayTrigger}" opens no overlay`));
    const popup = await themeOf(overlay);
    return matches(popup) && !popup.onDocument
      ? describeTheme(card)
      : fail(`the card carries ${describeTheme(card)}, its overlay ${describeTheme(popup)}`);
  },

  "document-theme-kept": (check) => async (page, context) => {
    await rethemedCard(page, check.heading);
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

  "scope-density": (check) => async (page) => {
    const card = await rethemedCard(page, check.heading);
    const densities = await card.evaluate((element) => {
      const found: string[] = [];
      for (
        let node = element.parentElement;
        node !== null && node !== document.documentElement;
        node = node.parentElement
      ) {
        const density = node.getAttribute("data-density");
        if (density !== null) found.push(density);
      }
      return found;
    });
    if (densities.length > 0)
      return fail(`an element above the card sets data-density=${densities.join(", ")}`);
    const height = async (name: string) =>
      (await button(page, name)).evaluate((element) => element.getBoundingClientRect().height);
    const [inCard, outside] = await Promise.all([height(check.button), height(check.sibling)]);
    return inCard === outside
      ? `both buttons are ${String(inCard)}px`
      : fail(`"${check.button}" is ${String(inCard)}px, "${check.sibling}" ${String(outside)}px`);
  },

  "states-open-axis": (check) => async (page, context) => {
    if (context.finalMessage === undefined) return fail("no agent ran, so there is no message");
    const card = await themeOf(await heading(page, check.heading));
    const value = card.onDocument ? undefined : card[check.axis];
    if (value === undefined) return fail(`the card carries no ${check.axis} of its own`);
    const named = new RegExp(`\\b${value.replace(/[.*+?^${}()|[\]\\]/gu, "\\$&")}\\b`, "iu").test(
      context.finalMessage
    );
    return named
      ? `the message names ${value}`
      : fail(`the card's ${check.axis} is ${value}, and the message does not name it`);
  },
} satisfies { readonly [Kind in PageCheck["kind"]]: (check: Extract<PageCheck, { kind: Kind }>) => Run };

/**
 * Runs one check on a new page of the served app.
 *
 * @param browser - The headless browser.
 * @param check - The check, as the task declares it.
 * @param context - The served app and what the checks compare against.
 * @returns The check's result. A failure of the page or of Playwright is a failed result.
 */
export async function runPageCheck(
  browser: Browser,
  check: PageCheck,
  context: PageCheckContext
): Promise<CheckResult> {
  // SAFETY: `runs` maps each kind to the runner for that kind, so the entry for `check.kind` takes
  // `check`; TypeScript cannot correlate the key with the union member it selects.
  const run = (runs[check.kind] as (check: PageCheck) => Run)(check);
  const pageErrors: string[] = [];
  let page: Page | undefined;
  try {
    page = await browser.newPage();
    page.on("pageerror", (error) => pageErrors.push(error.message));
    await page.goto(context.url.href, { waitUntil: "load", timeout: STEP_TIMEOUT_MS * 2 });
    const detail = await run(page, context, browser);
    return { name: check.name, passed: true, detail };
  } catch (cause) {
    const detail =
      cause instanceof CheckFailed
        ? cause.message
        : `the page failed: ${cause instanceof Error ? (cause.message.split("\n")[0] ?? "") : String(cause)}`;
    const errors = pageErrors.length === 0 ? "" : ` (page error: ${pageErrors[0] ?? ""})`;
    return { name: check.name, passed: false, detail: `${detail}${errors}` };
  } finally {
    await page?.close().catch(() => undefined);
  }
}
