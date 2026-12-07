import { expect, vi } from "vitest";
import { page, userEvent } from "vitest/browser";

import { mountCommand } from "../../fixtures/effect/command";
import { renderCommandOracle } from "../../fixtures/react/command";
import { differenceCase, forCases, forParts, openedDifferences, upTo } from "../parity-module";
import type { ParityModule } from "../parity-module";
import { settledDialog } from "../settle";
import {
  BASE_UI_FOCUSABLE,
  BASE_UI_MODAL,
  BASE_UI_PORTAL,
  BASE_UI_TRIGGER,
  FOCUS_GUARDS,
  KIT_ARIA_MODAL,
  KIT_BACKDROP,
  KIT_PORTAL,
  KIT_TRIGGER,
  SCRIM_LAYER,
} from "../shared-causes";

const CASES = ["command/inline", "command/empty", "command/dialog", "command/virtual"];

/** The kit's markers that tie an autocomplete's parts to their instance. */
const KIT_COMBOBOX =
  "the kit's markers that tie an autocomplete's group, input and the parts inside it to their instance";

/** The kit's markers on a virtual list's rows. */
const KIT_VIRTUAL_ROW =
  "the kit's VirtualList marks each row with its instance and its key, which `CommandVirtualList` sets to the item's value";

/** Base UI names the highlighted row from the inline listbox as well as from the input. */
const LIST_ACTIVE_DESCENDANT =
  "Base UI also names the highlighted row from an inline listbox; the kit names it from the combobox input, which holds focus, as the ARIA combobox pattern has it";

/** Base UI counts an inline list as an open popup. */
const INLINE_POPUP_OPEN =
  "the kit writes `data-popup-open` from its `open` prop, which an inline list leaves false; Base UI counts an inline list as open. No Fuse class reads it on the input";

const PALETTE_SLOTS = new Set([
  "command-input",
  "input-group-control",
  "input-group-addon",
  "command-empty",
  "command-list",
  "command-item",
  "command-page-trigger",
  "command-shortcut",
  "kbd",
  "command-footer",
  "command-hint",
]);

const DIALOG_SLOTS = new Set([
  ...PALETTE_SLOTS,
  "command-trigger",
  "dialog-portal",
  "dialog-overlay",
  "command-content",
]);

const VIRTUAL_SLOTS = new Set(["command-input", "input-group-control", "command-list", "command-item"]);

/**
 * Waits until a virtual list has measured its rows and filled its window: the 320px list of 32px
 * rows shows ten, and each renderer draws eight more below them.
 */
const windowFilled = async (host: Element): Promise<void> => {
  await vi.waitFor(() => {
    expect([...host.querySelectorAll('[role="option"]')].at(-1)?.textContent).toBe("Meter point 018");
  });
};

/** Waits until a palette's first row is highlighted, which both renderers do once the list shows. */
const highlighted = async (host: Element): Promise<void> => {
  await vi.waitFor(() => {
    expect(host.querySelector('[role="option"][data-highlighted]')).not.toBeNull();
  });
};

/** Types a query that matches no row into a palette's search box and waits until its list empties. */
const emptied = async (host: Element): Promise<void> => {
  const input = host.querySelector('[role="combobox"]');
  if (!(input instanceof HTMLElement)) throw new Error("Expected the palette's search box");
  await userEvent.type(input, "zzz");
  await vi.waitFor(() => {
    expect(host.querySelector('[role="option"]')).toBeNull();
  });
};

/** The palette inline, also with no results, in its dialog opened from its trigger, and as a virtual list. */
export const parity: ParityModule = {
  order: 1000,
  cases: [
    differenceCase("Command inline", "command/inline", async (compare) => {
      const { host: oracle } = renderCommandOracle({ palette: "inline" });
      const { host: effect } = mountCommand({ palette: "inline" });
      await highlighted(oracle);
      await highlighted(effect);
      return compare.differences(
        compare.describe([oracle], PALETTE_SLOTS),
        compare.describe([effect], PALETTE_SLOTS)
      );
    }),
    differenceCase("Command inline, no results", "command/empty", async (compare) => {
      const { host: oracle } = renderCommandOracle({ palette: "inline" });
      const { host: effect } = mountCommand({ palette: "inline" });
      await highlighted(oracle);
      await highlighted(effect);
      await emptied(oracle);
      await emptied(effect);
      return compare.differences(
        compare.describe([oracle], PALETTE_SLOTS),
        compare.describe([effect], PALETTE_SLOTS)
      );
    }),
    differenceCase("Command in its dialog, open", "command/dialog", (compare) =>
      openedDifferences({
        compare,
        slots: DIALOG_SLOTS,
        oracle: () => renderCommandOracle({ palette: "dialog" }),
        effect: () => mountCommand({ palette: "dialog" }),
        ready: () => expect.element(page.getByRole("button", { name: "Open palette" })).toBeInTheDocument(),
        open: async () => {
          await userEvent.click(page.getByRole("button", { name: "Open palette" }));
          await settledDialog();
          await highlighted(document.body);
        },
      })
    ),
    differenceCase("CommandVirtual list", "command/virtual", async (compare) => {
      const { host: oracle } = renderCommandOracle({ palette: "virtual" });
      const { host: effect } = mountCommand({ palette: "virtual" });
      await highlighted(oracle);
      await highlighted(effect);
      await windowFilled(oracle);
      await windowFilled(effect);
      return compare.differences(
        compare.describe([oracle], VIRTUAL_SLOTS),
        compare.describe([effect], VIRTUAL_SLOTS)
      );
    }),
  ],
  expected: {
    'command/inline command-list: aria-activedescendant="→command-page-trigger" only in React':
      LIST_ACTIVE_DESCENDANT,
    'command/inline input-group-control: data-popup-open="" only in React': INLINE_POPUP_OPEN,
    'command/empty input-group-control: data-popup-open="" only in React': INLINE_POPUP_OPEN,
    'command/dialog command-list: aria-activedescendant="→command-page-trigger" only in React':
      LIST_ACTIVE_DESCENDANT,
    'command/dialog input-group-control: data-popup-open="" only in React': INLINE_POPUP_OPEN,
    'command/dialog command-content: aria-modal="true" only in Effect': KIT_ARIA_MODAL,
    'command/dialog command-trigger: aria-hidden="true" only in React': BASE_UI_MODAL,
    'command/dialog dialog-overlay: aria-hidden="true" only in React': BASE_UI_MODAL,
    'command/virtual command-list: aria-activedescendant="→command-item #1" only in React':
      LIST_ACTIVE_DESCENDANT,
    'command/virtual input-group-control: data-popup-open="" only in React': INLINE_POPUP_OPEN,
  },
  recorded: {
    ...forCases(CASES, 'command-input: data-combobox-group="→?" only in Effect', KIT_COMBOBOX),
    ...forCases(CASES, 'command-input: data-combobox-inside="→?" only in Effect', KIT_COMBOBOX),
    ...forCases(CASES, 'input-group-control: data-combobox-input="→?" only in Effect', KIT_COMBOBOX),
    ...forCases(CASES, 'input-group-control: data-combobox-inside="→?" only in Effect', KIT_COMBOBOX),
    ...forCases(
      CASES,
      'input-group-control: data-pressed="" only in React',
      "Base UI marks the input of an inline list pressed, as an open popup's; the kit writes `data-pressed` from its `open` prop"
    ),
    'command/empty command-input: data-list-empty="" only in Effect':
      "the kit marks the autocomplete's group while its list is empty; Base UI marks no part of the palette so, and no Fuse class reads it",
    "command/dialog command-content > div: 0 in React, 1 in Effect":
      "an Effect UI view returns one element, so the fixture's palette parts sit in one element, where React's render a fragment",
    "command/dialog command-content > input: 1 in React, 0 in Effect":
      "Base UI's Autocomplete renders a hidden input for its form value; the kit's input is the form control itself",
    'command/dialog command-content: data-base-ui-focusable="" only in React': BASE_UI_FOCUSABLE,
    'command/dialog command-trigger: data-base-ui-click-trigger="" only in React': BASE_UI_TRIGGER,
    'command/dialog command-trigger: data-base-ui-inert="" only in React': BASE_UI_MODAL,
    'command/dialog command-trigger: data-dialog-trigger="→command-content" only in Effect': KIT_TRIGGER,
    'command/dialog dialog-overlay: data-base-ui-inert="" only in React': BASE_UI_MODAL,
    'command/dialog dialog-overlay: data-dialog-backdrop="→command-content" only in Effect': KIT_BACKDROP,
    'command/dialog dialog-portal > div: aria-hidden="true" only in React': BASE_UI_MODAL,
    'command/dialog dialog-portal > div: data-base-ui-inert="" only in React': BASE_UI_MODAL,
    'command/dialog dialog-portal > div: data-dialog-blocker="" only in Effect': SCRIM_LAYER,
    "command/dialog dialog-portal > span: 2 in React, 0 in Effect": FOCUS_GUARDS,
    'command/dialog dialog-portal: data-base-ui-portal="" only in React': BASE_UI_PORTAL,
    'command/dialog dialog-portal: data-dialog-portal="→command-content" only in Effect': KIT_PORTAL,
    'command/virtual command-list: data-virtual-list-viewport="→?" only in Effect':
      "the kit's VirtualList marks its scroll element with its instance",
    ...forParts(
      "command/virtual command-item",
      upTo(18),
      'data-virtual-list-item="→?" only in Effect',
      KIT_VIRTUAL_ROW
    ),
    ...Object.fromEntries(
      upTo(18).map((part) => [
        `command/virtual command-item #${String(part)}: data-key="Meter point ${String(part).padStart(3, "0")}" only in Effect`,
        KIT_VIRTUAL_ROW,
      ])
    ),
  },
  idReferences: [
    // The kit's markers that tie an autocomplete's group, input and the parts inside it to the
    // instance, and a virtual list's viewport and rows to theirs. Each carries the mount's generated key.
    "data-combobox-group",
    "data-combobox-inside",
    "data-combobox-input",
    "data-virtual-list-viewport",
    "data-virtual-list-item",
    // The palette dialog's markers, as `dialog.ts` reads them.
    "data-dialog-trigger",
    "data-dialog-portal",
    "data-dialog-backdrop",
  ],
  // The list's recipe drops its padding while `data-empty` marks it empty, and both renderers write
  // each virtual row's `data-index`.
  gatedData: ["data-empty", "data-index"],
};
