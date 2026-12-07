import { expect, vi } from "vitest";

import { mountScrollArea, SCROLL_AREA_DEFAULTS } from "../../fixtures/effect/scroll-area";
import type { ScrollAreaFixtureOptions } from "../../fixtures/effect/scroll-area";
import { renderScrollAreaOracle } from "../../fixtures/react/scroll-area";
import { differenceCase } from "../parity-module";
import type { ParityModule } from "../parity-module";

const SLOTS = new Set([
  "scroll-area",
  "scroll-area-viewport",
  "scroll-area-content",
  "scroll-area-scrollbar",
  "scroll-area-thumb",
  "scroll-area-focus-indicator",
]);

const STATES: ReadonlyArray<readonly [string, ScrollAreaFixtureOptions]> = [
  ["always", SCROLL_AREA_DEFAULTS],
  ["hover", { ...SCROLL_AREA_DEFAULTS, type: "hover" }],
  ["auto-short", { ...SCROLL_AREA_DEFAULTS, type: "auto", rows: 1 }],
  ["horizontal", { ...SCROLL_AREA_DEFAULTS, orientation: "horizontal" }],
];

/** The overflow attribute each state settles on, once both renderers have measured. */
const settled = (options: ScrollAreaFixtureOptions): string =>
  options.rows === 1
    ? '[data-slot="scroll-area-viewport"][tabindex="-1"]'
    : options.orientation === "horizontal"
      ? '[data-slot="scroll-area"][data-has-overflow-x]'
      : '[data-slot="scroll-area"][data-has-overflow-y]';

const NAMES = STATES.map(([state]) => `scroll-area/${state}`);

/** The states that draw a scrollbar: the ones whose content overflows. */
const BARS: ReadonlyArray<readonly [string, "x" | "y"]> = [
  ["scroll-area/always", "y"],
  ["scroll-area/hover", "y"],
  ["scroll-area/horizontal", "x"],
];

const BASE_UI_ID =
  "Base UI's marker that keys a part to its root's generated id, which names no element; the kit keys its parts with markers of its own";

const KIT_MARKER =
  "the kit's marker that finds the part from the root's mount, keyed by the instance's id, which names no element; Base UI keys its parts with `data-id`";

/**
 * The state the scrollbar's `type` classes and a consumer's edge fades select, wherever ScrollArea
 * parts are drawn.
 */
export const SCROLL_AREA_GATED_DATA = [
  "data-hovering",
  "data-scrolling",
  "data-has-overflow-x",
  "data-has-overflow-y",
  "data-overflow-x-start",
  "data-overflow-x-end",
  "data-overflow-y-start",
  "data-overflow-y-end",
];

/** The ScrollArea's Root composite with each scrollbar type and orientation. */
export const parity: ParityModule = {
  order: 1000,
  cases: STATES.map(([state, options]) =>
    differenceCase(`ScrollArea ${state}`, `scroll-area/${state}`, async (compare) => {
      const { host: oracle } = renderScrollAreaOracle(options);
      const { host: effect } = mountScrollArea(options);
      await vi.waitFor(() => {
        expect(oracle.querySelector(settled(options))).not.toBeNull();
        expect(effect.querySelector(settled(options))).not.toBeNull();
      });
      return compare.differences(compare.describe([oracle], SLOTS), compare.describe([effect], SLOTS));
    })
  ),
  expected: {},
  recorded: {
    ...Object.fromEntries(
      NAMES.flatMap((name) => [
        [`${name} scroll-area-viewport: data-id="→?" only in React`, BASE_UI_ID],
        [`${name} scroll-area-viewport: data-scroll-area-viewport="→?" only in Effect`, KIT_MARKER],
        [`${name} scroll-area-content: data-scroll-area-content="→?" only in Effect`, KIT_MARKER],
      ])
    ),
    ...Object.fromEntries(
      BARS.flatMap(([name, axis]) => [
        [`${name} scroll-area-scrollbar: data-id="→?" only in React`, BASE_UI_ID],
        [`${name} scroll-area-scrollbar: data-scroll-area-scrollbar-${axis}="→?" only in Effect`, KIT_MARKER],
        [`${name} scroll-area-thumb: data-scroll-area-thumb-${axis}="→?" only in Effect`, KIT_MARKER],
      ])
    ),
  },
  idReferences: [
    // Markers whose raw value carries the mount's generated id.
    "data-id",
    "data-scroll-area-viewport",
    "data-scroll-area-content",
    "data-scroll-area-scrollbar-x",
    "data-scroll-area-scrollbar-y",
    "data-scroll-area-thumb-x",
    "data-scroll-area-thumb-y",
  ],
  gatedData: SCROLL_AREA_GATED_DATA,
};
