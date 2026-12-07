import { beforeAll, describe, expect, it } from "vitest";
import { page, userEvent } from "vitest/browser";

import { consumerCss } from "../../../packages/fuse/test/tailwind-consumer-build";
import "../src/standalone.css";
import { stampDocumentPerTest } from "./document-stamp";
import { mountDialog } from "./fixtures/effect/dialogs";
import { mountSwitch, SWITCH_DEFAULTS } from "./fixtures/effect/form-controls";
import { renderDialogOracle } from "./fixtures/react/dialogs";
import { renderSwitchOracle } from "./fixtures/react/form-controls";

// Row G. Unit under test: the `cn` merge each part registers in `forward`. Oracle: React
// Fuse given the same class through `className`, whose parts merge it after the recipe.

stampDocumentPerTest();

const SWITCH = SWITCH_DEFAULTS;

/** A class that conflicts with the track recipe's `h-[18.4px]`. */
const TALL = "h-7";
/** A class that conflicts with the dialog popup recipe's `gap-6`. */
const TIGHT = "gap-2";

beforeAll(async () => {
  // The consumer's own utilities, compiled as a Tailwind-source consumer would, first in the head:
  // only a recipe class dropped from the element lets them apply.
  const style = document.createElement("style");
  style.textContent = await consumerCss(
    '@import "tailwindcss/theme.css" theme(reference);\n@import "tailwindcss/utilities.css" source(none);',
    [TALL, TIGHT]
  );
  document.head.prepend(style);
});

function heightOf(host: Element): string {
  const track = host.querySelector('[data-slot="switch"]');
  if (track === null) throw new Error("Expected a switch track");
  return getComputedStyle(track).height;
}

describe("Consumer classes on parts", () => {
  it.each(["before", "after"] as const)(
    "lets a conflicting class chained %s the part win, as React Fuse's className does",
    async (at) => {
      const { host: oracle } = renderSwitchOracle({
        ...SWITCH,
        label: "Oracle",
        rootClass: { value: TALL, at },
      });
      const { host: plain } = renderSwitchOracle({ ...SWITCH, label: "Plain" });
      const { host: adapter } = mountSwitch({ ...SWITCH, rootClass: { value: TALL, at } });
      await expect.element(page.getByRole("switch", { name: "Alerts" })).toBeInTheDocument();
      expect(heightOf(oracle)).not.toBe(heightOf(plain));
      expect(heightOf(adapter)).toBe(heightOf(oracle));
    }
  );

  it("lets the Dialog content's class option win over the popup recipe, as React Fuse's className does", async () => {
    const options = { open: false, locale: "en-US", closeLabel: null, popupClass: TIGHT } as const;
    const oracle = renderDialogOracle(options);
    await userEvent.click(page.getByRole("button", { name: "Open terms" }));
    await expect.element(page.getByRole("dialog")).toBeInTheDocument();
    // `rowGap` is what the class sets; `position` is the recipe's, which the class must leave in place.
    const faceOf = (popup: Element) => {
      const { rowGap, position } = getComputedStyle(popup);
      return { rowGap, position };
    };
    const expected = faceOf(page.getByRole("dialog").element());
    oracle.unmount();

    mountDialog(options);
    await userEvent.click(page.getByRole("button", { name: "Open terms" }));
    await expect.element(page.getByRole("dialog")).toBeInTheDocument();
    expect(faceOf(page.getByRole("dialog").element())).toEqual(expected);
  });
});
