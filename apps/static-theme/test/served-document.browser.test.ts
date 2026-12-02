import type { Page } from "playwright";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { canvasStylesheetPaths, servedDocumentProblems } from "../../docs/test/host-first-paint";
import { launchSuiteBrowser } from "../../docs/test/suite-browser";

// Unit under test: the served-document check every host fixture's first-paint suite runs, shared
// from apps/docs/test and exercised here once. Oracle: the HTML parsing rules for these hand-written
// documents. A classic inline script runs where the parser meets it; an `async` or `defer` script
// with a `src` and any module script can run client code before a later bootstrap; text and
// elements in body paint; a stylesheet blocks rendering only as a plain head `rel="stylesheet"`
// link, and neither a comment nor a `<noscript>` fallback loads one in a browser that runs scripts.

const BOOTSTRAP = `<script>(function(){document.documentElement.setAttribute("data-theme","light");globalThis.__ELMERA_COLOR_SCHEME_BOOTSTRAP__={}})()</script>`;
const CANVAS = "/assets/canvas.css";
const CLIENT = `<script type="module" src="/assets/main.js"></script>`;
const PRELOAD_SWAP = `<link rel="preload" as="style" href="${CANVAS}" onload="this.rel='stylesheet'">`;

function documentWith(head: string, body = "<main><h1>Fixture</h1></main>"): string {
  return `<!DOCTYPE html><html lang="nb"><head>${head}</head><body>${body}</body></html>`;
}

const browser = launchSuiteBrowser();
let page: Page;

beforeAll(async () => {
  page = await browser().newPage();
});

afterAll(async () => {
  await page.close();
});

async function problems(html: string, canvasPathnames: ReadonlyArray<string> = []) {
  return await servedDocumentProblems(page, { html, url: "http://fixture.invalid/", canvasPathnames });
}

describe("servedDocumentProblems order", () => {
  it.each([
    {
      name: "Next Pages: classic defer scripts after the bootstrap",
      html: documentWith(
        `<link rel="preload" href="/_next/static/chunks/a.css" as="style"/>${BOOTSTRAP}<link rel="stylesheet" href="/_next/static/chunks/a.css" data-n-g=""/><script>(globalThis.TURBOPACK||(globalThis.TURBOPACK=[])).push({})</script><script src="/_next/static/chunks/main.js" defer=""></script>`
      ),
    },
    {
      name: "React Router: modulepreload hints ahead, the inline module entry at the end of body",
      html: documentWith(
        `<link rel="modulepreload" href="/assets/entry.client.js"/>${BOOTSTRAP}`,
        `<main>x</main><script type="module">import("/assets/entry.client.js")</script>`
      ),
    },
    {
      name: "a commented-out early client script",
      html: documentWith(`<!-- ${CLIENT} -->${BOOTSTRAP}${CLIENT}`),
    },
  ])("finds nothing wrong with $name", async ({ html }) => {
    expect(await problems(html)).toEqual([]);
  });

  it.each([
    {
      name: "an early classic async script",
      html: documentWith(`<script src="/_next/static/chunks/main.js" async=""></script>${BOOTSTRAP}`),
      expected: ["a client script comes before the bootstrap"],
    },
    {
      name: "an early module script",
      html: documentWith(`${CLIENT}${BOOTSTRAP}`),
      expected: ["a client script comes before the bootstrap"],
    },
    {
      name: "a document without client scripts",
      html: documentWith(BOOTSTRAP),
      expected: ["the document loads no client script"],
    },
    {
      name: "the bootstrap after the page content",
      html: documentWith("", `<main>x</main>${BOOTSTRAP}${CLIENT}`),
      expected: ["paintable content comes before the bootstrap"],
    },
    {
      name: "streamed loading text in body before the bootstrap",
      html: documentWith("", `Loading…${BOOTSTRAP}${CLIENT}<main>x</main>`),
      expected: ["paintable content comes before the bootstrap"],
    },
    {
      name: "streamed loading text in head before the bootstrap",
      html: `<!DOCTYPE html><html lang="nb"><head><meta charset="utf-8">Loading…${BOOTSTRAP}${CLIENT}</head><body><main>x</main></body></html>`,
      expected: ["paintable content comes before the bootstrap"],
    },
  ])("reports $name", async ({ html, expected }) => {
    expect(await problems(html)).toEqual(expected);
  });
});

describe("servedDocumentProblems canvas stylesheet", () => {
  it.each([
    {
      name: "a plain stylesheet link beside Next's preload hint",
      head: `<link rel="preload" href="/_next/static/chunks/a.css" as="style"/><link rel="stylesheet" href="/_next/static/chunks/a.css" data-n-g=""/>`,
      pathname: "/_next/static/chunks/a.css",
    },
    {
      name: "an absolute href with media all",
      head: `<link rel="stylesheet" media="all" href="http://127.0.0.1:4173${CANVAS}">`,
      pathname: CANVAS,
    },
  ])("accepts $name", async ({ head, pathname }) => {
    expect(await problems(documentWith(`${BOOTSTRAP}${head}${CLIENT}`), [pathname])).toEqual([]);
  });

  it.each([
    {
      name: "the print-media swap",
      head: `<link rel="stylesheet" href="${CANVAS}" media="print" onload="this.media='all'">`,
    },
    { name: "the preload-and-swap pattern", head: PRELOAD_SWAP },
    { name: "a disabled stylesheet", head: `<link rel="stylesheet" href="${CANVAS}" disabled>` },
    {
      name: "a noscript fallback beside the preload swap",
      head: `${PRELOAD_SWAP}<noscript><link rel="stylesheet" href="${CANVAS}"></noscript>`,
    },
    {
      name: "a commented-out link beside the preload swap",
      head: `${PRELOAD_SWAP}<!-- <link rel="stylesheet" href="${CANVAS}"> -->`,
    },
  ])("rejects $name", async ({ head }) => {
    expect(await problems(documentWith(`${BOOTSTRAP}${head}${CLIENT}`), [CANVAS])).toEqual([
      expect.stringContaining(`the head links ${CANVAS} only without blocking rendering`),
    ]);
  });

  it("rejects a stylesheet linked only in body", async () => {
    const html = documentWith(
      `${BOOTSTRAP}${CLIENT}`,
      `<main>x</main><link rel="stylesheet" href="${CANVAS}">`
    );
    expect(await problems(html, [CANVAS])).toEqual([`the head does not link ${CANVAS}`]);
  });
});

describe("servedDocumentProblems split canvas stylesheets", () => {
  // Unit under test: the stylesheets the check requires to block, which canvasStylesheetPaths finds
  // in the loaded page. Oracle: the canvas paints themed on the first frame only when both the sheet
  // that declares `--background` and the sheet that paints html and body with it block rendering.
  const ORIGIN = "http://fixture.invalid";
  const SHEETS = new Map([
    ["/tokens.css", ":root { --background: rgb(1, 2, 3); }"],
    ["/canvas.css", "html, body { background: var(--background); color-scheme: light; }"],
  ]);

  async function splitProblems(head: string) {
    const html = documentWith(`${BOOTSTRAP}${head}${CLIENT}`);
    const tab = await browser().newPage();
    await tab.route(`${ORIGIN}/**`, async (route) => {
      const { pathname } = new URL(route.request().url());
      const sheet = SHEETS.get(pathname);
      if (pathname === "/") {
        await route.fulfill({ contentType: "text/html", body: html });
      } else if (sheet === undefined) {
        await route.fulfill({ contentType: "text/javascript", body: "" });
      } else {
        await route.fulfill({ contentType: "text/css", body: sheet });
      }
    });
    await tab.goto(`${ORIGIN}/`);
    // The swapped sheet joins `document.styleSheets` once it loads, after the first paint.
    await tab.waitForFunction(
      () => [...document.styleSheets].filter((sheet) => sheet.href !== null).length === 2
    );
    const canvasPathnames = await canvasStylesheetPaths(tab);
    const found = await servedDocumentProblems(tab, { html, url: `${ORIGIN}/`, canvasPathnames });
    await tab.close();
    return found;
  }

  it("accepts a blocking token sheet and a blocking canvas sheet", async () => {
    expect(
      await splitProblems(
        `<link rel="stylesheet" href="/tokens.css"><link rel="stylesheet" href="/canvas.css">`
      )
    ).toEqual([]);
  });

  it("rejects a blocking token sheet beside a preload-and-swap canvas sheet", async () => {
    expect(
      await splitProblems(
        `<link rel="stylesheet" href="/tokens.css"><link rel="preload" as="style" href="/canvas.css" onload="this.rel='stylesheet'">`
      )
    ).toEqual([expect.stringContaining("the head links /canvas.css only without blocking rendering")]);
  });
});
