import type { BrowserContext, ConsoleMessage, Page, Route } from "playwright";
import { describe, expect, it } from "vitest";

import { BOOTSTRAP_MANIFEST_KEY, DOCUMENT_BRAND, INJECTED_BOOTSTRAP_SOURCE_KEY, canvasScheme } from "./html";
import { launchSuiteBrowser } from "./suite-browser";

/**
 * The first-paint probe of the host fixtures: static-theme and the Next Pages, React Router and
 * TanStack Start apps. Each fixture renders the document the theming handbook's recipe for its
 * framework prints, and its suite reads the document through these helpers before and after React
 * runs. Docs-agnostic on purpose, like `suite-browser.ts`: the fixtures borrow it without loading
 * the docs app.
 */

/** The bootstrap manifest the color-scheme script leaves on `globalThis`. */
export type ColorSchemeBootstrapManifest = {
  storageKey: string;
  defaultColorScheme: string;
  enableSystem: boolean;
  forcedColorScheme: string | undefined;
};

/** What the document root shows at one moment: attributes, manifest, canvas and tokens. */
export type FirstPaintProbe = {
  identity: string | null;
  brand: string | null;
  segment: string | null;
  density: string | null;
  dataTheme: string | null;
  manifest: ColorSchemeBootstrapManifest | undefined;
  background: string;
  colorScheme: string;
  computedColorScheme: string;
  brandToken: string;
  brandElma: string;
  bootstrapScriptCount: number;
  reactMounted: boolean;
};

/** One stored preference and system scheme, and the scheme the bootstrap must pick from them. */
export type FirstPaintCase = {
  name: string;
  stored: string | null;
  colorScheme: "light" | "dark";
  expectedTheme: "light" | "dark";
};

/** A stored preference wins over the system scheme; without one, the system scheme applies. */
export const FIRST_PAINT_CASES: ReadonlyArray<FirstPaintCase> = [
  { name: "stored light", stored: "light", colorScheme: "dark", expectedTheme: "light" },
  { name: "stored dark", stored: "dark", colorScheme: "light", expectedTheme: "dark" },
  { name: "missing storage, system light", stored: null, colorScheme: "light", expectedTheme: "light" },
  { name: "missing storage, system dark", stored: null, colorScheme: "dark", expectedTheme: "dark" },
];

// A request the browser makes to load a script, whatever the URL's extension.
function isScriptRequest(route: Route): boolean {
  return route.request().resourceType() === "script";
}

/** A route handler that aborts every script request, so React never runs. */
export async function abortScriptRequests(route: Route): Promise<void> {
  if (isScriptRequest(route)) {
    await route.abort();
    return;
  }
  await route.continue();
}

/**
 * A route handler that holds every script request until `release` runs, so a test reads the
 * document before React and then lets it mount. `held` settles once the first script request
 * arrives, so a test that awaits it before reading knows the handler stood between the page and its
 * client code.
 */
export function holdScriptRequests() {
  const released = Promise.withResolvers<void>();
  const held = Promise.withResolvers<void>();
  return {
    handler: async (route: Route): Promise<void> => {
      if (isScriptRequest(route)) {
        held.resolve();
        await released.promise;
      }
      await route.continue();
    },
    held: held.promise,
    release: (): void => {
      released.resolve();
    },
  };
}

/** Stores `value` under `storageKey` before any page script runs, or clears it for `null`. */
export async function seedStorage(
  context: BrowserContext,
  storageKey: string,
  value: string | null
): Promise<void> {
  await context.addInitScript(
    ({ key, stored }) => {
      if (stored === null) {
        window.localStorage.removeItem(key);
      } else {
        window.localStorage.setItem(key, stored);
      }
    },
    { key: storageKey, stored: value }
  );
}

async function waitForTokenCanvas(page: Page): Promise<void> {
  await page.waitForFunction(() => {
    const styles = getComputedStyle(document.documentElement);
    return (
      styles.getPropertyValue("--background").trim() !== "" &&
      styles.getPropertyValue("--brand-elma").trim() !== ""
    );
  });
}

/** Waits until the bootstrap has run and the token stylesheet applies. */
export async function waitForBootstrap(page: Page): Promise<void> {
  await page.waitForFunction(() => globalThis.__ELMERA_COLOR_SCHEME_BOOTSTRAP__ !== undefined);
  await waitForTokenCanvas(page);
}

/**
 * Reads the document root. `mountedSelector` names an element that exists only once React has
 * run: a client-rendered element for a client-rendered host, an attribute an effect sets for a
 * server-rendered one.
 */
export async function probeFirstPaint(page: Page, mountedSelector: string): Promise<FirstPaintProbe> {
  return await page.evaluate((selector) => {
    const root = document.documentElement;
    const manifest = globalThis.__ELMERA_COLOR_SCHEME_BOOTSTRAP__;
    const styles = getComputedStyle(root);
    return {
      identity: root.getAttribute("data-theme-identity"),
      brand: root.getAttribute("data-theme-brand"),
      segment: root.getAttribute("data-theme-segment"),
      density: root.getAttribute("data-density"),
      dataTheme: root.getAttribute("data-theme"),
      manifest:
        manifest === undefined
          ? undefined
          : {
              storageKey: manifest.storageKey,
              defaultColorScheme: manifest.defaultColorScheme,
              enableSystem: manifest.enableSystem,
              forcedColorScheme: manifest.forcedColorScheme,
            },
      background: styles.backgroundColor,
      colorScheme: root.style.colorScheme,
      computedColorScheme: styles.colorScheme,
      brandToken: styles.getPropertyValue("--brand").trim(),
      brandElma: styles.getPropertyValue("--brand-elma").trim(),
      bootstrapScriptCount: [...document.querySelectorAll("script")].filter((script) =>
        script.textContent.includes("__ELMERA_COLOR_SCHEME_BOOTSTRAP__")
      ).length,
      reactMounted: document.querySelector(selector) !== null,
    };
  }, mountedSelector);
}

/** Expects the fixtures' document theme, neutral/elma/private, on the root. */
export function expectFixedDocumentBrand(
  probe: Pick<FirstPaintProbe, "identity" | "brand" | "segment">
): void {
  expect(probe.identity).toBe(DOCUMENT_BRAND.identity);
  expect(probe.brand).toBe(DOCUMENT_BRAND.brand);
  expect(probe.segment).toBe(DOCUMENT_BRAND.segment);
}

/** Expects `density` stamped on the root. */
export function expectDocumentDensity(
  probe: Pick<FirstPaintProbe, "density">,
  density: "dense" | "comfortable"
): void {
  expect(probe.density).toBe(density);
}

/**
 * Expects the canvas, the native color scheme and the brand token to match the scheme the
 * bootstrap stamped, with no inline `color-scheme` on the root: CSS owns it.
 */
export function expectTokenCanvas(probe: FirstPaintProbe): void {
  const scheme = probe.dataTheme === "dark" ? "dark" : "light";
  expect(canvasScheme(probe.background), `canvas ${JSON.stringify(probe.background)}`).toBe(scheme);
  expect(probe.colorScheme).toBe("");
  expect(probe.computedColorScheme).toBe(scheme);
  expect(probe.brandElma.length).toBeGreaterThan(0);
  expect(probe.brandToken).toBe(probe.brandElma);
}

// A production React build reports a hydration mismatch only by its error code: 418 for mismatched
// markup, 425 for mismatched text and 423 when the root falls back to a client render.
const MINIFIED_HYDRATION_ERROR = /Minified React error #(?:418|423|425)\b/;

/** Whether a console message reads as a hydration or color-scheme warning. */
export function isThemeWarning(text: string): boolean {
  return (
    MINIFIED_HYDRATION_ERROR.test(text) || /hydrat|mismatch|bootstrap|data-theme|color-scheme/i.test(text)
  );
}

/** Collects the page's warnings, errors, uncaught exceptions and theme messages from now on. */
export function collectThemeWarnings(page: Page): string[] {
  const warnings: string[] = [];
  const onConsole = (message: ConsoleMessage) => {
    const text = message.text();
    if (message.type() === "warning" || message.type() === "error" || isThemeWarning(text)) {
      warnings.push(text);
    }
  };
  page.on("console", onConsole);
  page.on("pageerror", (error) => {
    warnings.push(error.message);
  });
  return warnings;
}

/** What {@link servedDocumentProblems} reads: the served HTML and where its URLs resolve. */
export type ServedDocument = {
  /** The navigation response's body, as the server sent it. */
  html: string;
  /** The document's URL, which relative `href` values resolve against. */
  url: string;
  /** The paths of the stylesheets that must block the first paint; see {@link canvasStylesheetPaths}. */
  canvasPathnames: ReadonlyArray<string>;
};

type ServedDocumentInput = ServedDocument & {
  manifestKey: string;
  injectedKey: string;
};

// Runs in the page through `page.evaluate`, which sends the function's source, so it reads only its
// argument and the page's globals. `DOMParser` parses with scripting off, so it builds elements
// inside `<noscript>`. A browser that runs scripts never renders or runs them, so every check skips
// that subtree. In head, that parse keeps only `link`, `style` and `meta` inside `<noscript>` and
// moves anything else after it; the probe's wait for the manifest still fails a bootstrap that a
// browser would leave unrun there.
function analyzeServedDocument(input: ServedDocumentInput): Array<string> {
  const parsed = new DOMParser().parseFromString(input.html, "text/html");
  const active = (element: Element): boolean => element.closest("noscript") === null;
  const scriptType = (script: Element): string => (script.getAttribute("type") ?? "").trim().toLowerCase();
  const isClassic = (script: Element): boolean =>
    ["", "text/javascript", "application/javascript"].includes(scriptType(script));
  const scripts = [...parsed.querySelectorAll("script")].filter((script) => active(script));
  // A host-placed bootstrap carries the manifest and stamps the root. ThemeProvider's injected copy
  // is not one, nor the text Next App Router's flight payload repeats inside `self.__next_f`.
  const bootstraps = scripts.filter((script) => {
    const source = script.textContent;
    return (
      !script.hasAttribute("src") &&
      source.includes(input.manifestKey) &&
      source.includes("document.documentElement.setAttribute") &&
      !source.includes(input.injectedKey) &&
      !source.includes("self.__next_f")
    );
  });
  const bootstrap = bootstraps[0];
  if (bootstrap === undefined || bootstraps.length > 1) {
    return [`expected one host bootstrap, found ${String(bootstraps.length)}`];
  }
  const problems: Array<string> = [];
  const precedesBootstrap = (node: Node): boolean =>
    (bootstrap.compareDocumentPosition(node) & Node.DOCUMENT_POSITION_PRECEDING) !== 0;

  if (!isClassic(bootstrap)) {
    problems.push("the bootstrap is not a classic inline script");
  }

  // Paintable means an element that renders or text that is not whitespace. The parser moves text
  // and elements that a stream writes into head over to body, so walking body finds them too.
  const unpainted = new Set(["SCRIPT", "STYLE", "LINK", "META", "NOSCRIPT", "TEMPLATE", "TITLE", "BASE"]);
  const walker = parsed.createTreeWalker(parsed.body, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT, {
    acceptNode: (node) => {
      if (node instanceof Element) {
        return unpainted.has(node.tagName) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT;
      }
      return (node.textContent ?? "").trim() === "" ? NodeFilter.FILTER_SKIP : NodeFilter.FILTER_ACCEPT;
    },
  });
  const paintable: Array<Node> = [];
  for (let node = walker.nextNode(); node !== null; node = walker.nextNode()) {
    paintable.push(node);
  }
  if (paintable.length === 0) {
    problems.push("the document renders no paintable content");
  } else if (paintable.some((node) => precedesBootstrap(node))) {
    problems.push("paintable content comes before the bootstrap");
  }

  // Client code is any module script, inline or external, and any classic script with a `src`,
  // whether `defer`, `async` or neither. Each can run before a later bootstrap.
  const clientScripts = scripts.filter(
    (script) => scriptType(script) === "module" || (isClassic(script) && script.hasAttribute("src"))
  );
  if (clientScripts.length === 0) {
    problems.push("the document loads no client script");
  } else if (clientScripts.some((script) => precedesBootstrap(script))) {
    problems.push("a client script comes before the bootstrap");
  }

  // A stylesheet holds the first paint only as a head `<link rel="stylesheet">` that no `media`
  // query, `disabled` or `onload` swap defers. A `preload` hint or a commented-out link does not.
  for (const pathname of input.canvasPathnames) {
    const links = [...parsed.head.querySelectorAll("link[href]")].filter(
      (link) => active(link) && new URL(link.getAttribute("href") ?? "", input.url).pathname === pathname
    );
    if (links.length === 0) {
      problems.push(`the head does not link ${pathname}`);
      continue;
    }
    const blocking = links.some((link) => {
      const rel = (link.getAttribute("rel") ?? "").toLowerCase().split(/\s+/);
      const media = (link.getAttribute("media") ?? "").trim().toLowerCase();
      return (
        rel.includes("stylesheet") &&
        !rel.includes("alternate") &&
        (media === "" || media === "all") &&
        !link.hasAttribute("disabled") &&
        !link.hasAttribute("onload")
      );
    });
    if (!blocking) {
      problems.push(
        `the head links ${pathname} only without blocking rendering: ${links.map((link) => link.outerHTML).join(" | ")}`
      );
    }
  }
  return problems;
}

/**
 * What keeps a served document from painting themed on its first frame, one message per problem.
 * The page parses `document.html` with the browser's HTML parser, so comments, `<noscript>`
 * fallbacks and text a stream writes early land where the browser puts them. The document must
 * hold one classic host bootstrap, paintable content and a client script, with the bootstrap ahead
 * of all paintable content and every client script. Its head must link each of `canvasPathnames`
 * as a plain `<link rel="stylesheet">`. An empty list means the parser runs the bootstrap first and
 * holds the first paint for the canvas.
 */
export async function servedDocumentProblems(
  page: Page,
  document: ServedDocument
): Promise<ReadonlyArray<string>> {
  return await page.evaluate(analyzeServedDocument, {
    ...document,
    manifestKey: BOOTSTRAP_MANIFEST_KEY,
    injectedKey: INJECTED_BOOTSTRAP_SOURCE_KEY,
  });
}

/**
 * The paths of the stylesheets the page loaded for its canvas: each one that declares the canvas
 * token, `--background`, and each one with a rule for the root or body that sets its `background`,
 * `background-color` or `color-scheme`. The canvas paints themed on the first frame only when every
 * one of them blocks rendering.
 */
export async function canvasStylesheetPaths(page: Page): Promise<ReadonlyArray<string>> {
  return await page.evaluate(() => {
    const canvasTargets = [document.documentElement, document.body];
    const canvasProperties = ["--background", "background", "background-color", "color-scheme"];
    // `matches` throws on a selector it cannot take alone, such as a nested one that starts with `&`.
    const appliesToCanvas = (selector: string): boolean =>
      canvasTargets.some((element) => {
        try {
          return element.matches(selector);
        } catch {
          return false;
        }
      });
    const paintsCanvas = (rules: CSSRuleList): boolean =>
      [...rules].some((rule) => {
        if (rule instanceof CSSStyleRule) {
          if (rule.style.getPropertyValue("--background") !== "") {
            return true;
          }
          if (
            appliesToCanvas(rule.selectorText) &&
            canvasProperties.some((property) => rule.style.getPropertyValue(property) !== "")
          ) {
            return true;
          }
        }
        // An `@import` blocks with the sheet that imports it, so its rules count as that sheet's.
        if (rule instanceof CSSImportRule) {
          return rule.styleSheet !== null && paintsCanvas(rule.styleSheet.cssRules);
        }
        return "cssRules" in rule && rule.cssRules instanceof CSSRuleList && paintsCanvas(rule.cssRules);
      });
    return [...document.styleSheets].flatMap((sheet) =>
      sheet.href !== null && paintsCanvas(sheet.cssRules) ? [new URL(sheet.href).pathname] : []
    );
  });
}

/** Where a fixture serves the page a suite probes, and how it shows that React ran. */
export type HostPage = {
  /** The page's absolute URL on the fixture server. */
  url: string;
  /**
   * The bootstrap manifest the page must leave, written out in the suite rather than read from the
   * fixture, so a recipe that drops a forwarded option fails. Its `storageKey` is where the suite
   * seeds the stored preference.
   */
  manifest: ColorSchemeBootstrapManifest;
  /** An element that exists only once React has run; see {@link probeFirstPaint}. */
  mountedSelector: string;
  /**
   * How many bootstrap scripts the DOM keeps after they ran: 1, or 0 for a host whose script
   * removes its own tag, as TanStack Start's `ScriptOnce` does. The served HTML holds one either
   * way; see {@link servedDocumentProblems}.
   */
  keptBootstrapScripts: 0 | 1;
};

/** Opens a browser context in a system color scheme. */
export type OpenContext = (options: { colorScheme: "light" | "dark" }) => Promise<BrowserContext>;

/**
 * Opens `page.url` with every script request aborted and reads the document the navigation
 * received, streamed or not. Expects the bootstrap before the first paint and before any client
 * script, and each stylesheet that paints the canvas linked in head so it blocks rendering;
 * see {@link servedDocumentProblems}. The probe waits for the manifest and the tokens, which a late
 * script and a stylesheet that loads later also leave, so only the parsed document shows the order.
 */
export async function expectServedDocument(openContext: OpenContext, page: HostPage): Promise<void> {
  const context = await openContext({ colorScheme: "light" });
  const tab = await context.newPage();
  await tab.route("**/*", abortScriptRequests);
  const response = await tab.goto(page.url, { waitUntil: "commit" });
  if (response === null) {
    throw new Error(`The navigation to ${page.url} received no response.`);
  }
  await waitForBootstrap(tab);
  const html = await response.text();

  const canvasPathnames = await canvasStylesheetPaths(tab);
  expect(canvasPathnames.length, "a loaded stylesheet paints the canvas").toBeGreaterThan(0);
  expect(await servedDocumentProblems(tab, { html, url: response.url(), canvasPathnames })).toEqual([]);

  await context.close();
}

/**
 * Opens `page.url` in `colorScheme` with `stored` in storage and every script request aborted, then
 * expects the document theme, `density`, the `expectedTheme` marker, the page's manifest, the
 * matching canvas and the kept bootstrap scripts, all without React.
 */
export async function expectFirstPaintWithoutReact(
  openContext: OpenContext,
  page: HostPage,
  density: "dense" | "comfortable",
  { stored, colorScheme, expectedTheme }: FirstPaintCase
): Promise<void> {
  const context = await openContext({ colorScheme });
  await seedStorage(context, page.manifest.storageKey, stored);
  const tab = await context.newPage();
  await tab.route("**/*", abortScriptRequests);
  await tab.goto(page.url, { waitUntil: "commit" });
  await waitForBootstrap(tab);

  const probe = await probeFirstPaint(tab, page.mountedSelector);
  expectFixedDocumentBrand(probe);
  expectDocumentDensity(probe, density);
  expect(probe.dataTheme).toBe(expectedTheme);
  expect(probe.manifest).toEqual(page.manifest);
  expectTokenCanvas(probe);
  expect(probe.bootstrapScriptCount).toBe(page.keptBootstrapScripts);
  expect(probe.reactMounted).toBe(false);

  await context.close();
}

/**
 * Stores light under a dark system scheme and holds every script request back. Once the page has
 * asked for a script, expects the bootstrap's light document, lets React mount and expects the same document with no hydration or theme warning,
 * then switches to dark through the page's "Use dark color scheme" button and expects the provider
 * to restamp the root and report the new preference.
 */
export async function expectDelayedMountKeepsBootstrap(
  openContext: OpenContext,
  page: HostPage
): Promise<void> {
  const context = await openContext({ colorScheme: "dark" });
  await seedStorage(context, page.manifest.storageKey, "light");
  const tab = await context.newPage();
  const warnings = collectThemeWarnings(tab);
  const scripts = holdScriptRequests();
  await tab.route("**/*", scripts.handler);

  await tab.goto(page.url, { waitUntil: "commit" });
  await scripts.held;
  await waitForBootstrap(tab);

  const beforeReact = await probeFirstPaint(tab, page.mountedSelector);
  expectFixedDocumentBrand(beforeReact);
  expectDocumentDensity(beforeReact, "dense");
  expect(beforeReact.dataTheme).toBe("light");
  expect(beforeReact.manifest).toEqual(page.manifest);
  expectTokenCanvas(beforeReact);
  expect(beforeReact.reactMounted).toBe(false);
  expect(beforeReact.bootstrapScriptCount).toBe(page.keptBootstrapScripts);

  scripts.release();
  await tab.locator(page.mountedSelector).waitFor({ state: "attached" });

  const afterMount = await probeFirstPaint(tab, page.mountedSelector);
  expectFixedDocumentBrand(afterMount);
  expectDocumentDensity(afterMount, "dense");
  expect(afterMount.dataTheme).toBe("light");
  expect(afterMount.manifest).toEqual(page.manifest);
  expectTokenCanvas(afterMount);
  expect(afterMount.reactMounted).toBe(true);
  expect(afterMount.bootstrapScriptCount).toBe(page.keptBootstrapScripts);
  expect(warnings.filter((text) => isThemeWarning(text))).toEqual([]);

  await tab.getByRole("button", { name: "Use dark color scheme" }).click();
  const afterToggle = await probeFirstPaint(tab, page.mountedSelector);
  expectFixedDocumentBrand(afterToggle);
  expectDocumentDensity(afterToggle, "dense");
  expect(afterToggle.dataTheme).toBe("dark");
  expectTokenCanvas(afterToggle);
  expect(afterToggle.bootstrapScriptCount).toBe(page.keptBootstrapScripts);
  await tab.getByText("Color scheme preference dark").waitFor();
  await tab.getByText("Resolved color scheme dark").waitFor();

  await context.close();
}

/**
 * Registers the first-paint suite of a server-rendered host fixture under `title`: the served
 * document's order and stylesheet, the four stored and system cases with React blocked, and the
 * delayed hydration case. `page` runs inside each test, once globalSetup has started the server.
 */
export function describeHostFirstPaint(title: string, page: () => HostPage): void {
  describe(title, () => {
    const browser = launchSuiteBrowser();
    const openContext: OpenContext = async (options) => await browser().newContext(options);

    it("serves the bootstrap before paint and client scripts, and a render-blocking canvas stylesheet", async () => {
      await expectServedDocument(openContext, page());
    });

    it.each(FIRST_PAINT_CASES)(
      "$name sets brand, marker, manifest, and the matching canvas with React blocked",
      async (firstPaintCase) => {
        await expectFirstPaintWithoutReact(openContext, page(), "dense", firstPaintCase);
      }
    );

    it("keeps the bootstrap values through delayed hydration, then switches scheme", async () => {
      await expectDelayedMountKeepsBootstrap(openContext, page());
    });
  });
}
