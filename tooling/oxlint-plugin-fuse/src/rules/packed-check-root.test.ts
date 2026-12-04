import { ruleTester } from "../rule-tester.ts";
import { packedCheckRoot } from "./packed-check-root.ts";

ruleTester.run("packed-check-root", packedCheckRoot, {
  valid: [
    'const input = root.getByRole("textbox", { name: "Moving day", exact: true });',
    'const field = root.locator(\'[data-slot="field"]\', { has: page.getByRole("textbox", { name: "Packs" }) });',
    'const row = root.getByRole("listbox").filter({ has: page.getByRole("option", { name: "001" }) });',
    'const row = root.locator("li").filter({ hasNot: page.getByText("Archived") });',
    'const row = root.locator("li").filter({ has: (page.getByText("Open") as Locator) });',
    'const forms = familyRoot(page, "forms");',
    "const focused = await saving.evaluate((button) => button === document.activeElement);",
    'await page.waitForFunction(() => document.activeElement?.textContent === "Duplicate");',
    'const popup = await trigger.evaluate((button) => document.getElementById(button.getAttribute("aria-controls") ?? ""));',
    "const under = await page.evaluate(() => document.elementFromPoint(10, 10)?.tagName);",
    "await page.evaluate(() => Promise.allSettled(document.getAnimations().map((animation) => animation.finished)));",
    'const chooser = page.waitForEvent("filechooser");',
    'await page.keyboard.press("Tab");',
    "await page.mouse.click(10, 10);",
    'const dots = await root.evaluate((element) => element.querySelectorAll("[data-slot=carousel-indicator]").length);',
    'const probe = await page.evaluate(() => document.body.append(document.createElement("div")));',
  ],
  invalid: [
    {
      code: 'const calendar = page.getByRole("group", { name: "Booking", exact: true });',
      errors: [{ messageId: "pageQuery", data: { method: "getByRole" } }],
    },
    {
      code: 'await page.getByRole("button", { name: "Take the tour" }).click();',
      errors: [{ messageId: "pageQuery", data: { method: "getByRole" } }],
    },
    {
      code: 'const wrapper = page.locator(\'[data-slot="sidebar-wrapper"]\').filter({ hasText: "Packed inbox" });',
      errors: [{ messageId: "pageQuery", data: { method: "locator" } }],
    },
    {
      code: 'await page.getByTestId("packed-list-detail").evaluate((frame) => frame.scrollTop);',
      errors: [{ messageId: "pageQuery", data: { method: "getByTestId" } }],
    },
    {
      code: 'const label = page.getByText("Usage card");',
      errors: [{ messageId: "pageQuery", data: { method: "getByText" } }],
    },
    {
      code: 'await page.click("button");',
      errors: [{ messageId: "pageQuery", data: { method: "click" } }],
    },
    {
      code: 'const field = page.locator("div", { has: root.getByRole("textbox") });',
      errors: [{ messageId: "pageQuery", data: { method: "locator" } }],
    },
    {
      code: 'const options = { name: page.getByRole("option") };',
      errors: [{ messageId: "pageQuery", data: { method: "getByRole" } }],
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
