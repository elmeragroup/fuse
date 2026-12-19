import { ruleTester } from "../rule-tester.ts";
import { saveFailureFirst } from "./save-failure-first.ts";

/** The imports every case starts with. */
const IMPORTS =
  'import { afterEach, it, vi } from "vitest"; import { saveFailure } from "../../fuse/test/failure-capture.ts";';

/** A fuse-effect browser test, where the config runs the rule. */
const FILE = "/repo/packages/fuse-effect/test/pie-chart.engines.browser.test.ts";

ruleTester.run("save-failure-first", saveFailureFirst, {
  valid: [
    // The capture first, then the teardown.
    `${IMPORTS} afterEach(async ({ task }) => { await saveFailure(task); document.querySelector("#served")?.remove(); });`,
    `${IMPORTS} afterEach(async ({ task }) => { await saveFailure(task); resetThemeDocument(); });`,
    // The setup file's own hook.
    `${IMPORTS} afterEach(({ task }) => saveFailure(task));`,
    // A hook that resets only mocks, timers or globals, none of which is on the page.
    `${IMPORTS} afterEach(() => { vi.useRealTimers(); vi.restoreAllMocks(); });`,
    `${IMPORTS} afterEach(() => vi.unstubAllGlobals());`,
    // A teardown outside afterEach is out of the rule's reach.
    `${IMPORTS} it("renders", () => { try { render(); } finally { host.remove(); } });`,
  ].map((code) => ({ code, filename: FILE })),
  invalid: [
    // No capture: a helper's reset, a style rule's removal, an unmount, a pointer park.
    { code: `${IMPORTS} afterEach(() => { resetThemeDocument(); });`, messageId: "saveFailureFirst" },
    { code: `${IMPORTS} afterEach(() => { sheet?.remove(); });`, messageId: "saveFailureFirst" },
    { code: `${IMPORTS} afterEach(async () => { await stopAll(); });`, messageId: "saveFailureFirst" },
    {
      code: `${IMPORTS} afterEach(async () => { await commands.parkPointer(); });`,
      messageId: "saveFailureFirst",
    },
    // A `vi` call beside anything else.
    {
      code: `${IMPORTS} afterEach(() => { vi.restoreAllMocks(); restore(); });`,
      messageId: "saveFailureFirst",
    },
    // The capture second, so the hook's first call has run before it.
    {
      code: `${IMPORTS} afterEach(async ({ task }) => { restoreDocumentTheme(); await saveFailure(task); });`,
      messageId: "saveFailureFirst",
    },
    // A capture not awaited runs on after the teardown.
    {
      code: `${IMPORTS} afterEach(({ task }) => { saveFailure(task); root.unmount(); });`,
      messageId: "saveFailureFirst",
    },
    // A callback the rule cannot read.
    { code: `${IMPORTS} afterEach(clear);`, messageId: "unreadableCallback" },
    { code: `${IMPORTS} afterEach(helpers.clear);`, messageId: "unreadableCallback" },
  ].map(({ code, messageId }) => ({ code, filename: FILE, errors: [{ messageId }] })),
});
