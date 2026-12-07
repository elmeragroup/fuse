import { afterAll, describe, expect, it, vi } from "vitest";
import { commands, page, userEvent, utils } from "vitest/browser";

import "../src/standalone.css";
import "./browser-commands";
import { stampDocumentPerTest } from "./document-stamp";
import { mountAccordion } from "./fixtures/effect/accordion";
import { mountPopover, mountPopoverInfoButton, mountTooltip } from "./fixtures/effect/anchored-popups";
import { mountAlertDialog, mountDialog, mountTriggerButton } from "./fixtures/effect/dialogs";
import { mountSwitch, mountTextField, SWITCH_DEFAULTS } from "./fixtures/effect/form-controls";
import type { SwitchFixtureOptions } from "./fixtures/effect/form-controls";
import { mountDropdownMenu, mountSelect } from "./fixtures/effect/menus";
import {
  mountNavigationMenu,
  mountNavigationMenuInline,
  mountNavigationMenuNested,
} from "./fixtures/effect/navigation-menu";
import { mountSheet } from "./fixtures/effect/sheet";
import { mountToast } from "./fixtures/effect/toast";
import {
  renderAccordionOracle,
  renderAlertDialogOracle,
  renderDialogOracle,
  renderDropdownMenuOracle,
  renderNavigationMenuInlineOracle,
  renderNavigationMenuNestedOracle,
  renderNavigationMenuOracle,
  renderPopoverInfoButtonOracle,
  renderPopoverOracle,
  renderSelectOracle,
  renderSheetOracle,
  renderSwitchOracle,
  renderTextFieldOracle,
  renderToastOracle,
  renderTooltipOracle,
  renderTriggerButtonOracle,
} from "./fixtures/react-fixtures";
import { EXPECTED_DIFFERENCES, RECORDED_CAUSES } from "./parity/expected-differences";
import { describeParts, partDifferences } from "./parity/part-differences";
import type { PartDifference } from "./parity/part-differences";

// Row F. Unit under test: the DOM of @elmeragroup/fuse-effect's parts. Oracle: React Fuse's DOM for the same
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
const SHEET_SLOTS = new Set([
  "sheet-trigger",
  "sheet-portal",
  "sheet-overlay",
  "sheet-viewport",
  "sheet-content",
  "sheet-content-inner",
  "sheet-header",
  "sheet-title",
  "sheet-description",
  "sheet-body",
  "sheet-footer",
  "sheet-close",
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

/** The parts of the alert dialog: Dialog's, its footer, and Cancel and the action as Buttons. */
const ALERT_DIALOG_SLOTS = new Set([
  "alert-dialog-trigger",
  "dialog-portal",
  "dialog-overlay",
  "dialog-content",
  "dialog-header",
  "dialog-title",
  "dialog-description",
  "dialog-footer",
  "button",
]);

/** The parts of the popover. Its portal, positioner and arrow carry no slot on either side. */
const POPOVER_SLOTS = new Set([
  "popover-trigger",
  "popover-content",
  "popover-header",
  "popover-title",
  "popover-description",
]);

/** The parts of the PopoverInfoButton: Popover's trigger as a Button, its popup and the body. */
const POPOVER_INFO_BUTTON_SLOTS = new Set([
  "popover-trigger",
  "button",
  "popover-content",
  "popover-info-button-body",
]);

/** The parts of the dropdown menu and its submenu. Their positioners carry no slot on either side. */
const DROPDOWN_MENU_SLOTS = new Set([
  "dropdown-menu-trigger",
  "dropdown-menu-portal",
  "dropdown-menu-content",
  "dropdown-menu-group",
  "dropdown-menu-label",
  "dropdown-menu-item",
  "dropdown-menu-shortcut",
  "dropdown-menu-separator",
  "dropdown-menu-checkbox-item",
  "dropdown-menu-checkbox-item-indicator",
  "dropdown-menu-radio-group",
  "dropdown-menu-radio-item",
  "dropdown-menu-radio-item-indicator",
  "dropdown-menu-link-item",
  "dropdown-menu-sub-trigger",
  "dropdown-menu-sub-content",
]);

/**
 * The parts of the navigation menu. Its portal, positioner and popup viewport carry no slot on
 * either side; an inline menu's viewport carries one.
 */
const NAVIGATION_MENU_SLOTS = new Set([
  "navigation-menu-viewport",
  "navigation-menu",
  "navigation-menu-list",
  "navigation-menu-item",
  "navigation-menu-trigger",
  "navigation-menu-indicator",
  "navigation-menu-link",
  "navigation-menu-popup",
  "navigation-menu-content",
]);

/** The parts of the select. Its positioner and list carry no slot on either side. */
const SELECT_SLOTS = new Set([
  "select-trigger",
  "select-value",
  "select-content",
  "select-scroll-up-button",
  "select-scroll-down-button",
  "select-group",
  "select-label",
  "select-item",
  "select-separator",
]);

/** The parts of the toast stack, and the Buttons its action and close button are drawn as. */
const TOAST_SLOTS = new Set([
  "toast-viewport",
  "toast-root",
  "toast-content",
  "toast-title",
  "toast-description",
  "toast-action",
  "toast-close",
  "button",
]);

/** The parts of the tooltip. Its positioner and arrow carry no slot on either side. */
const TOOLTIP_SLOTS = new Set(["tooltip-trigger", "tooltip-content"]);

/** The parts of the Form, Field, Input and Button that the text field fixture draws. */
const TEXT_FIELD_SLOTS = new Set([
  "form",
  "field",
  "field-label",
  "input",
  "field-description",
  "field-error",
  "button",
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
async function settledDialog(role: "dialog" | "alertdialog" = "dialog"): Promise<void> {
  await expect.element(page.getByRole(role)).toBeInTheDocument();
  await vi.waitFor(() => {
    expect(document.querySelector("[data-starting-style]")).toBeNull();
  });
}

/** Waits for the open menus' enter transitions to finish, so neither side shows its first frame. */
async function settledMenu(): Promise<void> {
  await expect.element(page.getByRole("menu").first()).toBeInTheDocument();
  await vi.waitFor(() => {
    expect(document.querySelector("[data-starting-style]")).toBeNull();
  });
  await Promise.allSettled(document.getAnimations().map((animation) => animation.finished));
}

/** Waits for the open select's enter transition to finish, so neither side shows its first frame. */
async function settledSelect(): Promise<void> {
  await expect.element(page.getByRole("listbox")).toBeInTheDocument();
  await vi.waitFor(() => {
    expect(document.querySelector("[data-starting-style]")).toBeNull();
  });
  await Promise.allSettled(document.getAnimations().map((animation) => animation.finished));
}

/**
 * Waits for the open navigation menu's popup and the subtree's animations, so neither side shows its
 * first frame.
 *
 * @param shown - A link in the last panel to open.
 */
async function settledNavigationMenu(shown = "Electricity"): Promise<void> {
  await expect.element(page.getByRole("link", { name: shown })).toBeVisible();
  await vi.waitFor(() => {
    expect(document.querySelector("[data-starting-style]")).toBeNull();
  });
  await Promise.allSettled(document.getAnimations().map((animation) => animation.finished));
}

/** Posts the toast fixture's stack and waits for both toasts to finish sliding in. */
async function postToasts(): Promise<void> {
  await userEvent.click(page.getByRole("button", { name: "Post", exact: true }));
  await vi.waitFor(() => {
    expect(document.querySelectorAll('[data-slot="toast-root"]')).toHaveLength(2);
  });
  await commands.parkPointer();
  await vi.waitFor(() => {
    expect(document.querySelector("[data-starting-style]")).toBeNull();
  });
  await Promise.allSettled(document.getAnimations().map((animation) => animation.finished));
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
      "# Element differences, React Fuse against @elmeragroup/fuse-effect",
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
    const { host: effect } = mountSwitch(options);
    await vi.waitFor(() => {
      expect(effect.querySelector('[data-slot="switch"]')).not.toBeNull();
    });
    expectReviewed(
      `switch/${state}`,
      partDifferences(describeParts([oracle], SWITCH_SLOTS), describeParts([effect], SWITCH_SLOTS))
    );
  });

  it("Accordion, first item open", async () => {
    const { host: oracle } = renderAccordionOracle(["shipping"]);
    const { host: effect } = mountAccordion(["shipping"]);
    await vi.waitFor(() => {
      expect(effect.querySelector('[data-slot="accordion-content"]')).not.toBeNull();
    });
    expectReviewed(
      "accordion/open",
      partDifferences(describeParts([oracle], ACCORDION_SLOTS), describeParts([effect], ACCORDION_SLOTS))
    );
  });

  it.each([
    ["valid", false],
    ["invalid", true],
  ] as const)("Form, Field, Input and Button, %s", async (state, invalid) => {
    const { host: oracle } = renderTextFieldOracle({ invalid });
    const { host: effect } = mountTextField({ invalid });
    await vi.waitFor(() => {
      expect(effect.querySelector('[data-slot="input"]')).not.toBeNull();
    });
    expectReviewed(
      `text-field/${state}`,
      partDifferences(describeParts([oracle], TEXT_FIELD_SLOTS), describeParts([effect], TEXT_FIELD_SLOTS))
    );
  });

  it("Dialog trigger composed with Button", async () => {
    const { host: oracle } = renderTriggerButtonOracle();
    const { host: effect } = mountTriggerButton();
    await vi.waitFor(() => {
      expect(effect.querySelector("button")).not.toBeNull();
    });
    expectReviewed(
      "dialog/trigger-button",
      partDifferences(
        describeParts([oracle], new Set(["dialog-trigger", "button"])),
        describeParts([effect], new Set(["dialog-trigger", "button"]))
      )
    );
  });

  it("Dialog, open", async () => {
    const options = { open: false, locale: "en-US", closeLabel: null, popupClass: null } as const;
    const oracle = renderDialogOracle(options);
    await userEvent.click(page.getByRole("button", { name: "Open terms" }));
    await settledDialog();
    const react = describeParts([oracle.host], DIALOG_SLOTS);
    oracle.unmount();

    const effect = mountDialog(options);
    await expect.element(page.getByRole("button", { name: "Open terms" })).toBeInTheDocument();
    await userEvent.click(page.getByRole("button", { name: "Open terms" }));
    await settledDialog();
    expectReviewed("dialog/open", partDifferences(react, describeParts([effect.host], DIALOG_SLOTS)));
  });

  it("Sheet, open", async () => {
    const options = { side: "right", locale: "en-US" } as const;
    const oracle = renderSheetOracle(options);
    await userEvent.click(page.getByRole("button", { name: "Open details" }));
    await settledDialog();
    const react = describeParts([oracle.host], SHEET_SLOTS);
    oracle.unmount();

    const effect = mountSheet(options);
    await expect.element(page.getByRole("button", { name: "Open details" })).toBeInTheDocument();
    await userEvent.click(page.getByRole("button", { name: "Open details" }));
    await settledDialog();
    expectReviewed("sheet/open", partDifferences(react, describeParts([effect.host], SHEET_SLOTS)));
  });

  it.each(["destructive", "neutral"] as const)("AlertDialog, open, %s", async (variant) => {
    const options = { variant, locale: "en-US" } as const;
    const oracle = renderAlertDialogOracle(options);
    await userEvent.click(page.getByRole("button", { name: "Delete order" }));
    await settledDialog("alertdialog");
    const react = describeParts([oracle.host], ALERT_DIALOG_SLOTS);
    oracle.unmount();

    const effect = mountAlertDialog(options);
    await expect.element(page.getByRole("button", { name: "Delete order" })).toBeInTheDocument();
    await userEvent.click(page.getByRole("button", { name: "Delete order" }));
    await settledDialog("alertdialog");
    expectReviewed(
      `alert-dialog/${variant}`,
      partDifferences(react, describeParts([effect.host], ALERT_DIALOG_SLOTS))
    );
  });
  it("Popover, open, with its arrow", async () => {
    const options = { showArrow: true } as const;
    const oracle = renderPopoverOracle(options);
    await userEvent.click(page.getByRole("button", { name: "Details" }));
    await settledDialog();
    const react = describeParts([oracle.host], POPOVER_SLOTS);
    oracle.unmount();

    const effect = mountPopover(options);
    await expect.element(page.getByRole("button", { name: "Details" })).toBeInTheDocument();
    await userEvent.click(page.getByRole("button", { name: "Details" }));
    await settledDialog();
    expectReviewed("popover/open", partDifferences(react, describeParts([effect.host], POPOVER_SLOTS)));
  });

  it("PopoverInfoButton, open", async () => {
    const oracle = renderPopoverInfoButtonOracle();
    await userEvent.click(page.getByRole("button", { name: "More information" }));
    await settledDialog();
    const react = describeParts([oracle.host], POPOVER_INFO_BUTTON_SLOTS);
    oracle.unmount();

    const effect = mountPopoverInfoButton();
    await expect.element(page.getByRole("button", { name: "More information" })).toBeInTheDocument();
    await userEvent.click(page.getByRole("button", { name: "More information" }));
    await settledDialog();
    expectReviewed(
      "popover-info-button/open",
      partDifferences(react, describeParts([effect.host], POPOVER_INFO_BUTTON_SLOTS))
    );
  });

  it("DropdownMenu, open", async () => {
    const oracle = renderDropdownMenuOracle();
    await userEvent.click(page.getByRole("button", { name: "Open" }));
    await settledMenu();
    const react = describeParts([oracle.host], DROPDOWN_MENU_SLOTS);
    oracle.unmount();

    const effect = mountDropdownMenu();
    await expect.element(page.getByRole("button", { name: "Open" })).toBeInTheDocument();
    await userEvent.click(page.getByRole("button", { name: "Open" }));
    await settledMenu();
    expectReviewed(
      "dropdown-menu/open",
      partDifferences(react, describeParts([effect.host], DROPDOWN_MENU_SLOTS))
    );
  });

  // Unit under test: the Effect UI menu's accessibility tree. Oracles: React Fuse's tree for the same
  // menu, and Base UI's labelling, written out by hand: the group takes its label's text as its name,
  // and the label is not exposed again as text of its own.
  it("DropdownMenu, the accessibility tree of a labelled group", async () => {
    const groupTree = () =>
      utils.aria.renderAriaTree(
        utils.aria.generateAriaTree(page.getByRole("group", { name: "Account", exact: true }).element())
      );
    const oracle = renderDropdownMenuOracle();
    await userEvent.click(page.getByRole("button", { name: "Open" }));
    await settledMenu();
    const react = groupTree();
    oracle.unmount();

    mountDropdownMenu();
    await expect.element(page.getByRole("button", { name: "Open" })).toBeInTheDocument();
    await userEvent.click(page.getByRole("button", { name: "Open" }));
    await settledMenu();
    const tree = groupTree();
    expect(tree.split("\n")[0]).toBe('- group "Account":');
    expect(tree).not.toContain("text: Account");
    expect(tree).toBe(react);
  });

  it("DropdownMenu, submenu open from the keyboard", async () => {
    const openSubmenu = async (): Promise<void> => {
      const trigger = page.getByRole("button", { name: "Open" }).element();
      if (!(trigger instanceof HTMLElement)) throw new Error("Expected the trigger");
      trigger.focus();
      await userEvent.keyboard("{ArrowDown}");
      await settledMenu();
      await userEvent.keyboard("{End}{ArrowRight}");
      await expect.element(page.getByRole("menuitem", { name: "Team" })).toHaveFocus();
      await settledMenu();
    };
    const oracle = renderDropdownMenuOracle();
    await openSubmenu();
    const react = describeParts([oracle.host], DROPDOWN_MENU_SLOTS);
    oracle.unmount();

    const effect = mountDropdownMenu();
    await expect.element(page.getByRole("button", { name: "Open" })).toBeInTheDocument();
    await openSubmenu();
    expectReviewed(
      "dropdown-menu/submenu",
      partDifferences(react, describeParts([effect.host], DROPDOWN_MENU_SLOTS))
    );
  });

  it("NavigationMenu, a panel open from a press", async () => {
    const oracle = renderNavigationMenuOracle();
    await userEvent.click(page.getByRole("button", { name: "Products" }));
    await settledNavigationMenu();
    const react = describeParts([oracle.host], NAVIGATION_MENU_SLOTS);
    oracle.unmount();

    const effect = mountNavigationMenu();
    await expect.element(page.getByRole("button", { name: "Products" })).toBeInTheDocument();
    await userEvent.click(page.getByRole("button", { name: "Products" }));
    await settledNavigationMenu();
    expectReviewed(
      "navigation-menu/open",
      partDifferences(react, describeParts([effect.host], NAVIGATION_MENU_SLOTS))
    );
  });

  it("NavigationMenu, a submenu open in a panel", async () => {
    const open = async (): Promise<void> => {
      await expect.element(page.getByRole("button", { name: "Products" })).toBeInTheDocument();
      await userEvent.click(page.getByRole("button", { name: "Products" }));
      await settledNavigationMenu();
      await userEvent.click(page.getByRole("button", { name: "Business" }));
      await settledNavigationMenu("Power contracts");
    };
    const oracle = renderNavigationMenuNestedOracle();
    await open();
    const react = describeParts([oracle.host], NAVIGATION_MENU_SLOTS);
    oracle.unmount();

    const effect = mountNavigationMenuNested();
    await open();
    expectReviewed(
      "navigation-menu/nested",
      partDifferences(react, describeParts([effect.host], NAVIGATION_MENU_SLOTS))
    );
  });

  it("NavigationMenu, an inline menu open in a panel", async () => {
    const oracle = renderNavigationMenuInlineOracle();
    await userEvent.click(page.getByRole("button", { name: "Audiences" }));
    await settledNavigationMenu("Spot price");
    const react = describeParts([oracle.host], NAVIGATION_MENU_SLOTS);
    oracle.unmount();

    const effect = mountNavigationMenuInline();
    await expect.element(page.getByRole("button", { name: "Audiences" })).toBeInTheDocument();
    await userEvent.click(page.getByRole("button", { name: "Audiences" }));
    await settledNavigationMenu("Spot price");
    expectReviewed(
      "navigation-menu/inline",
      partDifferences(react, describeParts([effect.host], NAVIGATION_MENU_SLOTS))
    );
  });

  it("Select, open over its trigger with an option selected", async () => {
    const oracle = renderSelectOracle();
    await userEvent.click(page.getByRole("combobox", { name: "Fruit" }));
    await settledSelect();
    const react = describeParts([oracle.host], SELECT_SLOTS);
    oracle.unmount();

    const effect = mountSelect();
    await expect.element(page.getByRole("combobox", { name: "Fruit" })).toBeInTheDocument();
    await userEvent.click(page.getByRole("combobox", { name: "Fruit" }));
    await settledSelect();
    expectReviewed("select/open", partDifferences(react, describeParts([effect.host], SELECT_SLOTS)));
  });

  it("Toast, a stack of two posted toasts", async () => {
    const oracle = renderToastOracle();
    await postToasts();
    const react = describeParts([oracle.host], TOAST_SLOTS);
    oracle.unmount();

    const effect = mountToast();
    await expect.element(page.getByRole("button", { name: "Post", exact: true })).toBeInTheDocument();
    await postToasts();
    expectReviewed("toast/stack", partDifferences(react, describeParts([effect.host], TOAST_SLOTS)));
  });

  it("Tooltip, open", async () => {
    const oracle = renderTooltipOracle();
    await expect.element(page.getByRole("tooltip", { name: "Add to library" })).toBeInTheDocument();
    const react = describeParts([oracle.host], TOOLTIP_SLOTS);
    oracle.unmount();

    const effect = mountTooltip();
    await vi.waitFor(() => {
      expect(page.getByRole("tooltip", { name: "Add to library" }).element().checkVisibility()).toBe(true);
    });
    expectReviewed("tooltip/open", partDifferences(react, describeParts([effect.host], TOOLTIP_SLOTS)));
  });
});
