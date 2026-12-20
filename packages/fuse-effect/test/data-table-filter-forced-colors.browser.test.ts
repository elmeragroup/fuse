import { describe, expect, it, onTestFinished, vi } from "vitest";
import { page, userEvent } from "vitest/browser";

import { DENSITIES } from "@elmeragroup/fuse-core/theme/density";

import { nextFrames } from "../../fuse/test/animation-frames.ts";
import { finishMotion } from "../../fuse/test/document-motion.ts";
import { centerY } from "../../fuse/test/first-line.ts";
import { expectFocusInsideFill, expectStateFill } from "../../fuse/test/forced-highlight.ts";
import { withForcedColors } from "../../fuse/test/media-emulation.ts";
import { outlineCut } from "../../fuse/test/outline-cut.ts";
import { roleNamed } from "../../fuse/test/role-named.ts";
import { differsFromCanvas } from "../../fuse/test/screenshot-pixels.ts";
import "../dist/styles.css";
import "../dist/themes.css";
import {
  CUSTOMER_NORD,
  mountSuiteOrders,
  openMenu,
  STATUS_PAID,
  STATUS_THREE,
} from "./data-table-filter-suite-fixture";
import "./mount";

// Ports of React Fuse's forced-colors and density cases for the add menu's rows and the date
// presets, from `data-table-filter.browser.test.tsx`, on the same orders. Their oracle is the
// shared forced-highlight contract: a highlighted or pressed row or preset fills with the system
// highlight, apart from its neighbor, and a mark drawn only by a background still shows.

/** The highlighted field or value row of the add menu, if any. */
const highlightedRow = (): Element | undefined =>
  document.querySelector(
    "[data-slot=data-table-filter-field][data-highlighted], [role=menuitemcheckbox][data-highlighted]"
  ) ?? undefined;

/** Opens Status's value submenu with a press and puts focus in the submenu's own search. */
const openStatusValues = async (): Promise<HTMLElement> => {
  await openMenu();
  await userEvent.click(roleNamed("menuitem", "Status"));
  await expect
    .element(page.getByRole("searchbox", { name: "Search Status", exact: true }))
    .toBeInTheDocument();
  await finishMotion();
  const search = roleNamed("searchbox", "Search Status");
  search.focus();
  return search;
};

describe("DataTableFilter add menu rows in forced-colors mode", () => {
  it("dots a filtered field's row", async () => {
    await withForcedColors("active", async () => {
      mountSuiteOrders({ initial: STATUS_THREE });
      await openMenu();
      await finishMotion();
      const dot = [...roleNamed("menuitem", "Status").children].find(
        (child) =>
          child.tagName === "SPAN" && child.hasAttribute("aria-hidden") && child.childNodes.length === 0
      );
      if (dot === undefined) throw new Error("expected the Status row's dot");
      expect(
        await differsFromCanvas(roleNamed("dialog", "Add filter"), [dot.getBoundingClientRect()])
      ).toEqual([true]);
    });
  });

  it("fills the field row the keyboard highlights, apart from its neighbor", async () => {
    await withForcedColors("active", async () => {
      mountSuiteOrders();
      await openMenu();
      await userEvent.keyboard("{ArrowDown}");
      await vi.waitFor(() => expect(highlightedRow()).toBe(roleNamed("menuitem", "Status")));
      await expectStateFill(
        roleNamed("menuitem", "Status"),
        roleNamed("menuitem", "Tags"),
        "keyboard-highlighted field row"
      );
    });
  });

  it("fills the field row the pointer highlights, apart from its neighbor", async () => {
    await withForcedColors("active", async () => {
      mountSuiteOrders();
      await openMenu();
      // Customer and Amount drill to an editor, so hovering them opens no submenu.
      await userEvent.hover(roleNamed("menuitem", "Customer"));
      await vi.waitFor(() => expect(highlightedRow()).toBe(roleNamed("menuitem", "Customer")));
      await expectStateFill(
        roleNamed("menuitem", "Customer"),
        roleNamed("menuitem", "Amount"),
        "pointer-highlighted field row"
      );
    });
  });

  it("fills the value row the keyboard highlights, apart from its neighbor", async () => {
    await withForcedColors("active", async () => {
      mountSuiteOrders();
      await openStatusValues();
      const draft = roleNamed("menuitemcheckbox", "Draft");
      await userEvent.keyboard("{ArrowDown}");
      await vi.waitFor(() => expect(draft.hasAttribute("data-highlighted")).toBe(true));
      await expectStateFill(
        draft,
        roleNamed("menuitemcheckbox", "Pending"),
        "keyboard-highlighted value row"
      );
    });
  });

  it("fills the value row the pointer highlights, apart from its neighbor", async () => {
    await withForcedColors("active", async () => {
      mountSuiteOrders();
      await openStatusValues();
      const pending = roleNamed("menuitemcheckbox", "Pending");
      await userEvent.hover(pending);
      // The kit keeps the Status row highlighted while its submenu is open, so the check reads the
      // submenu's own highlighted row.
      await vi.waitFor(() =>
        expect(document.querySelector("[role=menuitemcheckbox][data-highlighted]")).toBe(pending)
      );
      await expectStateFill(pending, roleNamed("menuitemcheckbox", "Paid"), "pointer-highlighted value row");
    });
  });

  it("fills the field row whose value submenu is open, apart from a closed one, with focus in the submenu", async () => {
    await withForcedColors("active", async () => {
      mountSuiteOrders();
      const search = await openStatusValues();
      const draft = roleNamed("menuitemcheckbox", "Draft");
      await userEvent.hover(draft);
      const status = roleNamed("menuitem", "Status");
      // React Fuse's Status row loses its highlight here, and the kit's keeps it while its submenu
      // is open, as DataTableFilter's record says. Either way the row fills apart from a closed one.
      await vi.waitFor(() => expect(draft.hasAttribute("data-highlighted")).toBe(true));
      expect(status.hasAttribute("data-popup-open")).toBe(true);
      expect(document.activeElement).toBe(search);
      await expectStateFill(status, roleNamed("menuitem", "Tags"), "open field row");
    });
  });
});

describe("DataTableFilter value rows at each density", () => {
  it.each(DENSITIES)("centers the check of a checked value on its row at %s density", async (density) => {
    document.documentElement.setAttribute("data-density", density);
    onTestFinished(() => {
      document.documentElement.removeAttribute("data-density");
    });
    mountSuiteOrders({ initial: STATUS_PAID });
    await openMenu();
    await userEvent.click(roleNamed("menuitem", "Status"));
    await expect.poll(() => page.getByRole("menuitemcheckbox", { name: "Paid" }).query()).not.toBeNull();
    await finishMotion();
    const row = roleNamed("menuitemcheckbox", "Paid");
    const icon = row.querySelector("svg");
    if (icon === null) throw new Error("expected a check icon");
    expect(Math.abs(centerY(icon) - centerY(row))).toBeLessThanOrEqual(0.5);
  });
});

describe("DataTableFilter date presets beside a custom editor in forced-colors mode", () => {
  it("opens again from the keyboard on the pressed preset, filled and outlined inside its fill", async () => {
    vi.setSystemTime(new Date("2026-10-12T12:00:00Z"));
    onTestFinished(async () => {
      vi.useRealTimers();
      await page.viewport(414, 896);
    });
    await withForcedColors("active", async () => {
      mountSuiteOrders({
        initial: [
          {
            id: "created",
            value: { kind: "date", operator: "isBetween", values: ["2026-01-31", "2026-01-31"] },
          },
        ],
        customDate: true,
      });
      await page.viewport(1024, 896);
      await userEvent.click(roleNamed("button", "Jan 31, 2026"));
      await finishMotion();
      await userEvent.click(roleNamed("button", "Today"));
      await finishMotion();
      const value = document.querySelector('[data-slot="data-table-filter-value"]');
      if (!(value instanceof HTMLElement)) throw new Error("expected Created's value");
      value.focus();
      await userEvent.keyboard("{Enter}");
      await finishMotion();
      const pressed = roleNamed("button", "Today");
      expect(pressed.getAttribute("aria-pressed")).toBe("true");
      expect(document.activeElement).toBe(pressed);
      expect(pressed.matches(":focus-visible")).toBe(true);
      await expectStateFill(pressed, roleNamed("button", "Last 7 days"), "focused pressed preset");
      await expectFocusInsideFill(pressed, "focused pressed preset");
    });
  });
});

// Port of React Fuse's chip strip case: the strip clips on both axes inside its 2px ring room.
describe("DataTableFilter chip strip in forced-colors mode", () => {
  it.each(["ltr", "rtl"] as const)(
    "keeps a focused segment's outline inside the strip at both of its ends, %s",
    async (dir) => {
      document.documentElement.dir = dir;
      onTestFinished(() => {
        document.documentElement.removeAttribute("dir");
      });
      await withForcedColors("active", async () => {
        const { host } = mountSuiteOrders({ initial: [...STATUS_THREE, ...CUSTOMER_NORD] });
        // Narrower than the two chips, so the strip scrolls to each end segment as it takes focus.
        host.style.width = "320px";
        const strip = host.querySelector<HTMLElement>('[data-slot="data-table-filter-chips"]');
        if (strip === null) throw new Error("expected the chip strip");
        await nextFrames(2);
        const segments = [...strip.querySelectorAll("button")];
        const ends = [segments.at(0), segments.at(-1)];
        await userEvent.keyboard("{Tab}");
        for (const segment of ends) {
          if (segment === undefined) throw new Error("expected a segment at each end");
          segment.focus();
          await nextFrames(2);
          expect(segment.matches(":focus-visible")).toBe(true);
          expect(outlineCut(segment, strip)).toEqual([0, 0, 0, 0]);
        }
        expect(strip.scrollWidth).toBeGreaterThan(strip.clientWidth);
      });
    }
  );
});
