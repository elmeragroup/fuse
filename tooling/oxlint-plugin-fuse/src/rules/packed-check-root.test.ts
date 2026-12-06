import { ruleTester } from "../rule-tester.ts";
import { packedCheckRoot } from "./packed-check-root.ts";

ruleTester.run("packed-check-root", packedCheckRoot, {
  valid: [
    'const input = root.getByRole("textbox", { name: "Moving day", exact: true });',
    'const field = containing(root.locator(\'[data-slot="field"]\'), "textbox", { name: "Packs" });',
    'const list = containing(root.getByRole("listbox"), "option", { name: "001" });',
    'const forms = familyRoot("forms");',
    "const focused = await saving.evaluate((button) => button === document.activeElement);",
    'await page.waitForFunction(() => document.activeElement?.textContent === "Duplicate");',
    'const popup = await trigger.evaluate((button) => document.getElementById(button.getAttribute("aria-controls") ?? ""));',
    "const under = await page.evaluate(() => document.elementFromPoint(10, 10)?.tagName);",
    "await page.evaluate(() => Promise.allSettled(document.getAnimations().map((animation) => animation.finished)));",
    "const chooser = await openFileChooser(trigger);",
    'await page.keyboard.press("Tab");',
    "await page.mouse.click(10, 10);",
    'const dots = await root.evaluate((element) => element.querySelectorAll("[data-slot=carousel-indicator]").length);',
    'const probe = await page.evaluate(() => document.body.append(document.createElement("div")));',
    'import type { FileChooser, Locator } from "playwright";',
    // An id reference through the element's document, as through `document`.
    'const popup = await trigger.evaluate((button) => button.ownerDocument.getElementById("popup"));',
  ],
  invalid: [
    {
      code: 'await root.evaluate((family) => family.ownerDocument.querySelector("[role=listbox]"));',
      errors: [{ messageId: "documentQuery", data: { chain: "family.ownerDocument.querySelector" } }],
    },
    {
      code: 'await root.evaluate((family) => family.ownerDocument?.body.querySelectorAll("button").length);',
      errors: [{ messageId: "documentQuery", data: { chain: "family.ownerDocument.body.querySelectorAll" } }],
    },
    {
      code: 'await page.evaluate(() => document.evaluate("//button", document, null, 9, null).singleNodeValue);',
      errors: [{ messageId: "documentQuery", data: { chain: "document.evaluate" } }],
    },
    {
      code: 'await page.evaluate(() => window.document.getElementsByClassName("listbox").length);',
      errors: [{ messageId: "documentQuery", data: { chain: "window.document.getElementsByClassName" } }],
    },
    {
      code: "const browserPage = root.page();",
      errors: [{ messageId: "pageEscape", data: { method: "page" } }],
    },
    {
      code: 'await root.page().getByRole("button", { name: "Take the tour" }).click();',
      errors: [{ messageId: "pageEscape", data: { method: "page" } }],
    },
    {
      code: "const frame = page.mainFrame();",
      errors: [{ messageId: "pageEscape", data: { method: "mainFrame" } }],
    },
    {
      code: 'const webkit = root.page().context().browser()?.browserType().name() === "webkit";',
      errors: [
        { messageId: "pageEscape", data: { method: "browser" } },
        { messageId: "pageEscape", data: { method: "context" } },
        { messageId: "pageEscape", data: { method: "page" } },
      ],
    },
    {
      code: "const frame = await (await root.elementHandle())?.ownerFrame();",
      errors: [{ messageId: "pageEscape", data: { method: "ownerFrame" } }],
    },
    {
      code: [
        'import type { Page } from "playwright";',
        "async function pressAll(browserPage: Page) {",
        '  await browserPage.getByRole("button").click();',
        "}",
      ].join("\n"),
      errors: [{ messageId: "pageType", data: { name: "Page" } }],
    },
    {
      code: 'import type { Frame as Window } from "playwright";',
      errors: [{ messageId: "pageType", data: { name: "Frame" } }],
    },
    {
      code: 'import { chromium } from "playwright";',
      errors: [{ messageId: "pageType", data: { name: "chromium" } }],
    },
    {
      code: "const popup = await page.evaluate(() => document.querySelector('[data-slot=\"tour-popup\"]'));",
      errors: [{ messageId: "documentQuery", data: { chain: "document.querySelector" } }],
    },
    {
      code: 'const cards = await page.evaluate(() => [...document.querySelectorAll("p")].length);',
      errors: [{ messageId: "documentQuery", data: { chain: "document.querySelectorAll" } }],
    },
    {
      code: 'const items = await page.evaluate(() => document.body.getElementsByTagName("li").length);',
      errors: [{ messageId: "documentQuery", data: { chain: "document.body.getElementsByTagName" } }],
    },
  ],
});
