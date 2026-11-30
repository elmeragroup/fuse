import { afterAll, describe, expect, it, vi } from "vitest";
import { commands, page, userEvent } from "vitest/browser";

import "../src/standalone.css";
import "./browser-commands";
import { stampDocumentPerTest } from "./document-stamp";
import { mountAccordion, mountDialog, mountSwitch, SWITCH_DEFAULTS } from "./fixtures/effect-fixtures";
import type { SwitchFixtureOptions } from "./fixtures/effect-fixtures";
import { renderAccordionOracle, renderDialogOracle, renderSwitchOracle } from "./fixtures/react-fixtures";
import { EXPECTED_DIFFERENCES, RECORDED_CAUSES } from "./parity/expected-differences";
import { describeParts, partDifferences } from "./parity/part-differences";
import type { PartDifference } from "./parity/part-differences";

// Row F. Unit under test: the adapter's DOM for each part. Oracle: React Fuse's DOM for the same
// state. Each case's gated differences, on what Fuse owns, must be the reviewed ones in
// `parity/expected-differences.ts`, each with its cause: a new one goes red, and so does a reviewed
// one no longer found. Every difference, gated or not, goes to `.artifacts/parity.md`.

stampDocumentPerTest();

const SWITCH_SLOTS = new Set(["switch", "switch-thumb"]);
const ACCORDION_SLOTS = new Set([
  "accordion",
  "accordion-item",
  "accordion-header",
  "accordion-trigger",
  "accordion-content",
]);
const DIALOG_SLOTS = new Set([
  "dialog-trigger",
  "dialog-portal",
  "dialog-overlay",
  "dialog-content",
  "dialog-header",
  "dialog-title",
  "dialog-description",
  "dialog-close",
]);

const SWITCH = SWITCH_DEFAULTS;

const SWITCH_STATES: ReadonlyArray<readonly [string, SwitchFixtureOptions]> = [
  ["off", SWITCH],
  ["on", { ...SWITCH, checked: true }],
  ["disabled", { ...SWITCH, disabled: true, fieldDisabled: true }],
  ["invalid", { ...SWITCH, invalid: true }],
];

const found: Array<{ readonly line: string; readonly gated: boolean }> = [];
const reviewed = new Map(Object.entries(EXPECTED_DIFFERENCES));
const recorded = new Map(Object.entries(RECORDED_CAUSES));

/** Waits for the open dialog's enter transition to start, so neither side shows its first frame. */
async function settledDialog(): Promise<void> {
  await expect.element(page.getByRole("dialog")).toBeInTheDocument();
  await vi.waitFor(() => {
    expect(document.querySelector("[data-starting-style]")).toBeNull();
  });
}

/** Records a case's differences and holds the gated ones to the reviewed list's entries for that case. */
function expectReviewed(state: string, differences: ReadonlyArray<PartDifference>): void {
  const all = differences.map(({ line, gated }) => ({ line: `${state} ${line}`, gated }));
  found.push(...all);
  const keyed = all.filter(({ gated }) => gated).map(({ line }) => line);
  expect(keyed.filter((line) => !reviewed.has(line))).toEqual([]);
  expect(
    [...reviewed.keys()].filter((line) => line.startsWith(`${state} `) && !keyed.includes(line))
  ).toEqual([]);
}

afterAll(async () => {
  const list = (gated: boolean, causes: ReadonlyMap<string, string>, missing: string): string =>
    found
      .filter((difference) => difference.gated === gated)
      .map(({ line }) => `- ${line}: ${causes.get(line) ?? missing}`)
      .join("\n");
  await commands.writeArtifact(
    "parity.md",
    [
      "# Element differences, React Fuse against the adapter",
      "",
      "## Gated: tag, role, ARIA and styled state on each `data-slot` element",
      "",
      list(true, reviewed, "NOT REVIEWED"),
      "",
      "## Recorded, not gated: private markers and elements without a `data-slot`",
      "",
      list(false, recorded, "no cause on file"),
      "",
    ].join("\n")
  );
});

describe("Element parity with React Fuse", () => {
  it.each(SWITCH_STATES)("Switch %s", async (state, options) => {
    const { host: oracle } = renderSwitchOracle(options);
    const { host: adapter } = mountSwitch(options);
    await vi.waitFor(() => {
      expect(adapter.querySelector('[data-slot="switch"]')).not.toBeNull();
    });
    expectReviewed(
      `switch/${state}`,
      partDifferences(describeParts([oracle], SWITCH_SLOTS), describeParts([adapter], SWITCH_SLOTS))
    );
  });

  it("Accordion, first item open", async () => {
    const { host: oracle } = renderAccordionOracle(["shipping"]);
    const { host: adapter } = mountAccordion(["shipping"]);
    await vi.waitFor(() => {
      expect(adapter.querySelector('[data-slot="accordion-content"]')).not.toBeNull();
    });
    expectReviewed(
      "accordion/open",
      partDifferences(describeParts([oracle], ACCORDION_SLOTS), describeParts([adapter], ACCORDION_SLOTS))
    );
  });

  it("Dialog, open", async () => {
    const options = { open: false, locale: "en-US", closeLabel: null, popupClass: null } as const;
    const oracle = renderDialogOracle(options);
    await userEvent.click(page.getByRole("button", { name: "Open terms" }));
    await settledDialog();
    const react = describeParts([oracle.host], DIALOG_SLOTS);
    oracle.unmount();

    const adapter = mountDialog(options);
    await expect.element(page.getByRole("button", { name: "Open terms" })).toBeInTheDocument();
    await userEvent.click(page.getByRole("button", { name: "Open terms" }));
    await settledDialog();
    expectReviewed("dialog/open", partDifferences(react, describeParts([adapter.host], DIALOG_SLOTS)));
  });
});
