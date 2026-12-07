import { describe, expect, it, onTestFinished } from "vitest";
import { page, userEvent } from "vitest/browser";

import { isHTMLElement } from "@elmeragroup/fuse-core/dom/dom-node";

import { nextFrames } from "../../fuse/test/animation-frames.ts";
import { withForcedColors } from "../../fuse/test/media-emulation.ts";
import { roleNamed } from "../../fuse/test/role-named.ts";
import { expectTargets, expectUnclipped, hitAreaOf } from "../../fuse/test/target-size.ts";
import "../dist/styles.css";
import "../dist/themes.css";
import {
  announced,
  clickHarness,
  dragHandle,
  handle,
  mountSizing,
  mountTable,
  sizings,
  widthOf,
} from "./data-table-sizing-fixture";

// Sizing. Expectations come from React Fuse's "DataTable column resizing" tests and their fixtures,
// which `data-table-sizing-fixture.ts` writes as Effect definitions: the ticket table's 160px Subject
// between 120 and 200px, Status's 100px with the handle's 32px floor, the 10px key step, the
// weighted ticket table's CSS `fr` arithmetic by hand, and the pair tables' 100px columns. Each
// commit records the `columnSizing` it produces, as React Fuse's `onColumnSizingChange` does.
describe("DataTable column resizing", () => {
  it("clips a plain-parts body cell wider than its column with an ellipsis", async () => {
    await mountTable("ticketsPlain");
    handle("Status").focus();
    await userEvent.keyboard("{Home}");
    await expect.poll(() => handle("Status").getAttribute("aria-valuenow")).toBe("32");

    const cell = roleNamed("cell", "Waiting");
    expect(cell.scrollWidth).toBeGreaterThan(cell.clientWidth);
    expect(getComputedStyle(cell).overflowX).toBe("hidden");
    expect(getComputedStyle(cell).textOverflow).toBe("ellipsis");
  });

  it("cuts a header wider than its column short with an ellipsis, clear of the handle", async () => {
    await mountTable("assignments", {}, "Channel");

    const sortButton = roleNamed("button", "Queue");
    const label = page.getByText("Assigned support queue", { exact: true }).element();
    expect(label.scrollWidth).toBeGreaterThan(label.clientWidth);
    expect(getComputedStyle(label).textOverflow).toBe("ellipsis");
    expect(sortButton.getBoundingClientRect().right).toBeLessThanOrEqual(hitAreaOf(handle("Queue")).left);

    // A plain-text label wider than its column stops inside the cell, before the handle.
    const channel = roleNamed("columnheader", "Channel");
    const clip = channel.querySelector("[data-slot=data-table-head-label]");
    if (clip === null) throw new Error("expected the header's label block");
    expect(clip.textContent).toContain("Preferred reply channel");
    expect(clip.scrollWidth).toBeGreaterThan(clip.clientWidth);
    const clipStyle = getComputedStyle(clip);
    const clipBox = clip.getBoundingClientRect();
    const cell = channel.getBoundingClientRect();
    expect(clipStyle.textOverflow).toBe("ellipsis");
    expect(clipBox.left).toBeGreaterThanOrEqual(cell.left);
    expect(clipBox.right - Number.parseFloat(clipStyle.paddingRight)).toBeLessThanOrEqual(
      hitAreaOf(handle("Channel")).left
    );
    expect(clipBox.right).toBeLessThanOrEqual(cell.right);
  });

  /** Sets the document's density for the rest of the test. */
  const stampDensity = (density: "dense" | "comfortable") => {
    document.documentElement.setAttribute("data-density", density);
    onTestFinished(() => {
      document.documentElement.removeAttribute("data-density");
    });
  };

  // Oracle: each handle's hit area, which ends at its column's end. Ticket's column is 20px wide, so
  // a 24px handle at its end would reach 4px into Subject's column, over the end of Subject's handle.
  // A press a fraction of a pixel before the shared edge lands on Subject's handle, and one after it
  // on Ticket's.
  it("keeps a handle inside a column narrower than the handle", async () => {
    await mountTable("narrow", {}, "Ticket");
    // The fixture's 20px `size`, which the cell keeps.
    expect(handle("Ticket").getAttribute("aria-valuenow")).toBe("20");
    expect(widthOf("Ticket")).toBe(announced(handle("Ticket")));

    const subject = handle("Subject");
    const ticket = handle("Ticket");
    const edge = hitAreaOf(subject).right;
    expect(hitAreaOf(ticket).left).toBeCloseTo(edge, 1);
    const area = hitAreaOf(subject);
    const y = area.top + area.height / 2;
    const owners = [-4, -3, -2, -1, -0.5, -0.25, 0.25, 0.5, 1].map((offset) => {
      const hit = document.elementFromPoint(edge + offset, y);
      return [offset, subject.contains(hit) ? "Subject" : ticket.contains(hit) ? "Ticket" : "neither"];
    });
    expect(owners).toEqual([
      [-4, "Subject"],
      [-3, "Subject"],
      [-2, "Subject"],
      [-1, "Subject"],
      [-0.5, "Subject"],
      [-0.25, "Subject"],
      [0.25, "Ticket"],
      [0.5, "Ticket"],
      [1, "Ticket"],
    ]);
  });

  // Oracle: the header cell's own box and the table container's own width. The 120px box is as wide
  // as the two columns, and a header cell's start padding and the handle's width together exceed the
  // last column's 20px.
  it("keeps a header cell's content inside a column narrower than its padding", async () => {
    stampDensity("dense");
    await mountTable("narrow", { width: 120 }, "Ticket");

    const table = roleNamed("table", "Narrow tickets");
    const viewport = table.closest("[data-slot=table-viewport]");
    if (viewport === null) throw new Error("expected the table's viewport");
    expect(viewport.clientWidth).toBe(table.getBoundingClientRect().width);
    expect(viewport.scrollWidth).toBe(viewport.clientWidth);
    const cell = roleNamed("columnheader", "Ticket").getBoundingClientRect();
    const label = page.getByText("Ticket", { exact: true }).element().getBoundingClientRect();
    expect(label.left).toBeGreaterThanOrEqual(cell.left);
    expect(label.right).toBeLessThanOrEqual(cell.right);
  });

  // Oracle: the header cell's own box and the table container's own width. The Status header's
  // absolutely positioned button starts 40px before the column and ends 60px past the 200px table.
  it("clips a header's absolutely positioned content to its column", async () => {
    await mountTable("overhang", { width: 200 });

    const table = roleNamed("table", "Overhang tickets");
    const viewport = table.closest("[data-slot=table-viewport]");
    if (viewport === null) throw new Error("expected the table's viewport");
    expect(table.getBoundingClientRect().width).toBe(viewport.clientWidth);
    expect(viewport.scrollWidth).toBe(viewport.clientWidth);
    const subject = roleNamed("columnheader", "Subject");
    const cell = subject.getBoundingClientRect();
    const hit = document.elementFromPoint(cell.right - 20, cell.top + cell.height / 2);
    expect(hit !== null && subject.contains(hit), "a press 20px before the Subject header's end").toBe(true);
  });

  // Oracle: WCAG 2.5.8's 24px square, through the shared target-size check. The header cell's
  // content block clips its content sideways, and the checkbox's hit area reaches past it above and
  // below.
  it("keeps the select-all checkbox's 24px target whole in a sized header", async () => {
    await mountTable("tickets");
    expectTargets([roleNamed("checkbox", "Select all rows on this page")], "Select-all checkbox", "::after");
  });

  // Oracle: the cell's own box. A Frame pads a table's first and last cell with its text inset, 25px at
  // comfortable density, and the fixed sizes leave room for it beside the checkbox and the trigger.
  it("fits the selection checkbox and the row-actions trigger inside their cells in a Frame", async () => {
    stampDensity("comfortable");
    await mountTable("framed");

    for (const control of [
      roleNamed("checkbox", "Select ticket 101"),
      roleNamed("button", "Actions for Invoice copy"),
    ]) {
      const cell = control.closest("td");
      if (cell === null) throw new Error("expected the control's cell");
      const inner = control.getBoundingClientRect();
      const outer = cell.getBoundingClientRect();
      expect(inner.left).toBeGreaterThanOrEqual(outer.left);
      expect(inner.right).toBeLessThanOrEqual(outer.right);
    }
  });

  // Oracle: CSS 2's painting order, which `elementFromPoint` reports. A host's sticky bar with a
  // `z-index` of 1 that comes before the table stays above the table that scrolls beneath it.
  it("keeps the handle beneath a host's sticky bar", async () => {
    const { host } = await mountTable("tickets");
    const bar = document.createElement("header");
    bar.style.cssText = "position:sticky;top:0;z-index:1;height:80px";
    const spacer = document.createElement("div");
    spacer.style.height = "2000px";
    host.before(bar);
    host.after(spacer);
    onTestFinished(() => {
      window.scrollTo(0, 0);
      bar.remove();
      spacer.remove();
    });
    window.scrollTo(0, 40);
    const at = handle("Subject").getBoundingClientRect();
    const hit = document.elementFromPoint(at.left + at.width / 2, at.top + at.height / 2);
    expect(at.bottom).toBeLessThan(bar.getBoundingClientRect().bottom);
    expect(hit).toBe(bar);
  });

  // Oracle: the ticket rows by hand. A shows each ticket's subject and B its status, so every body
  // cell must sit under the header of its own column, before and after A is hidden.
  it("keeps the body under its headers when a column of a sized table is hidden", async () => {
    await mountTable("hidingPair", {}, "B");
    const byColumn = new Map([
      ["A", ["Invoice copy", "Change of address"]],
      ["B", ["Open", "Waiting"]],
    ]);
    const cellsUnderTheirHeaders = () => {
      const table = roleNamed("table", "Pair");
      const headers = [...table.querySelectorAll("thead th")].map((cell) => cell.getAttribute("aria-label"));
      const rows = [...table.querySelectorAll("tbody tr")].map((row) =>
        [...row.querySelectorAll("td")].map((cell) => cell.textContent)
      );
      return {
        rows,
        expected: [0, 1].map((index) => headers.map((name) => byColumn.get(name ?? "")?.[index])),
      };
    };
    const before = cellsUnderTheirHeaders();
    expect(before.rows).toEqual(before.expected);
    expect(roleNamed("table", "Pair").querySelectorAll("col")).toHaveLength(2);

    clickHarness("Hide A");

    await expect.poll(() => roleNamed("table", "Pair").querySelectorAll("col").length).toBe(1);
    const after = cellsUnderTheirHeaders();
    expect(after.rows).toEqual([["Open"], ["Waiting"]]);
    expect(after.rows).toEqual(after.expected);
  });

  describe("with column weights", () => {
    /** The Ticket, Subject and Status header widths. */
    const widths = (): number[] => ["Ticket", "Subject", "Status"].map(widthOf);

    /** The A and B header widths of a pair table. */
    const pairWidths = (): number[] => ["A", "B"].map(widthOf);

    // A box of 401.875px leaves 321.875px beside the 80px Ticket column, which splits 12:3 into
    // 257.5px and 64.375px, both whole 64ths of a pixel.
    const BOX = 401.875;
    const SPLIT = [80, 257.5, 64.375];

    it.each([
      ["content", 800, [80, 576, 144]],
      ["content", 1200, [80, 896, 224]],
      ["root", 800, [80, 576, 144]],
    ] as const)("fills a %s box of %ipx by weight", async (part, width, expected) => {
      await mountTable(part === "content" ? "weighted" : "weightedPlain", { width });
      expect(widths()).toEqual(expected);
      expect(page.getByTestId("box").element().scrollWidth).toBe(width);
    });

    it("overflows a box narrower than its minimum instead of shrinking a weighted column below its bound", async () => {
      await mountTable("weighted", { width: 200 });
      expect(widths()).toEqual([80, 120, 32]);
      const scroller = roleNamed("table", "Weighted tickets").closest("[data-slot=table-viewport]");
      if (!(scroller instanceof HTMLElement)) throw new Error("expected the table viewport");
      expect(scroller.scrollWidth).toBe(widths().reduce((sum, width) => sum + width, 0));
      expect(scroller.scrollWidth).toBeGreaterThan(scroller.clientWidth);
    });

    it("lays the minimum out anew when the columns stop resizing", async () => {
      await mountTable("weighted", { width: 200 });
      expect(widths()).toEqual([80, 120, 32]);
      clickHarness("Stop resizing");
      await expect.poll(widths).toEqual([80, 120, 20]);
    });

    it("holds a capped weighted column at its maxSize and gives the width left to the other", async () => {
      await mountTable("weightedCapped", { width: 800 });
      expect(widths()).toEqual([80, 620, 100]);
    });

    // Oracle: the table's viewport, which clips at its padding edge, the shared 2px focus ring, and in
    // forced-colors mode, which drops box-shadow, CSS UI 4's outline, drawn outside the border box at
    // its offset. A weighted table fills its viewport, so the Status column ends where the viewport does.
    it("keeps the last handle's keyboard focus ring whole in a table that fills its viewport", async () => {
      await mountTable("weighted");
      const status = handle("Status");
      const viewport = status.closest("[data-slot=table-viewport]");
      if (viewport === null) throw new Error("expected the table's viewport");
      const viewportEnd =
        viewport.getBoundingClientRect().right -
        Number.parseFloat(getComputedStyle(viewport).borderRightWidth);
      expect(hitAreaOf(status).right).toBeCloseTo(viewportEnd, 1);

      handle("Subject").focus();
      await userEvent.keyboard("{Tab}");
      expect(document.activeElement).toBe(status);
      expect(status.matches(":focus-visible")).toBe(true);
      expect(getComputedStyle(status).boxShadow).not.toBe("none");
      const box = status.getBoundingClientRect();
      // The shared focus ring reaches 2px past the border box.
      expectUnclipped(
        status,
        new DOMRect(box.left - 2, box.top - 2, box.width + 4, box.height + 4),
        "Status handle's focus ring"
      );

      await withForcedColors("active", async () => {
        const style = getComputedStyle(status);
        await expect.poll(() => style.outlineStyle).not.toBe("none");
        const reach = Number.parseFloat(style.outlineOffset) + Number.parseFloat(style.outlineWidth);
        const outline = new DOMRect(
          box.left - reach,
          box.top - reach,
          box.width + 2 * reach,
          box.height + 2 * reach
        );
        expectUnclipped(status, outline, "Status handle's forced-colors outline");
      });
    });

    // Oracle: the split by hand, and Subject's 160px `size`, which the handle announces while it
    // cannot measure the header cell. jsdom, which apps run unit tests in, has no `ResizeObserver`.
    it("renders and announces TanStack's width in a window without ResizeObserver", async () => {
      const { ResizeObserver } = window;
      Reflect.deleteProperty(window, "ResizeObserver");
      onTestFinished(() => {
        window.ResizeObserver = ResizeObserver;
      });
      await mountTable("weighted", { width: BOX });
      expect(widths()).toEqual(SPLIT);
      expect(handle("Subject").getAttribute("aria-valuenow")).toBe("160");
    });

    // Oracle: the inner table's own column sizes, 70px and 90px, which the outer table's weights and
    // column ids must not reach.
    it("lays out a table nested in a weighted table's cell from its own columns", async () => {
      await mountTable("nested", { width: 800 }, "Y");
      expect(["X", "Y"].map(widthOf)).toEqual([70, 90]);
    });

    // Oracle: the commit by hand, 10px onto A's 400px half of the box, and B's 400px kept. The table
    // is composed from `root`, `header` and `body`, and `root` draws its `<colgroup>`.
    it("lays out a composed root anew when a commit changes the widths", async () => {
      await mountTable("weightedPairPlain", { width: 800 }, "B");
      expect(pairWidths()).toEqual([400, 400]);
      await expect.poll(() => handle("A").getAttribute("aria-valuenow")).toBe("400");

      handle("A").focus();
      await userEvent.keyboard("{ArrowRight}");

      await expect.poll(sizings).toEqual([{ a: 410, b: 400 }]);
      await expect.poll(pairWidths).toEqual([410, 400]);
    });

    // Oracle: TanStack's order by hand. It raises a width to `minSize` first and caps it at
    // `maxSize` last, so B's 24px `maxSize` wins over the handle's 32px floor. B renders 24px beside
    // A's 776px and has one width, so it has no handle. A drag of A saves B at the 24px it showed,
    // so B never moves.
    it("keeps a column whose maxSize is below the handle's floor at that maxSize, without a handle", async () => {
      await mountTable(
        "weightedPair",
        { width: 800, bounds: { aMin: null, aMax: null, bMin: null, bMax: 24 } },
        "B"
      );
      const separators = () =>
        page
          .getByRole("separator")
          .elements()
          .map((separator) => separator.getAttribute("aria-label"));
      expect(pairWidths()).toEqual([776, 24]);
      expect(separators()).toEqual(["Resize A column"]);
      await expect.poll(() => handle("A").getAttribute("aria-valuenow")).toBe("776");

      await dragHandle("A", 10, () => {
        expect(pairWidths()).toEqual([786, 24]);
      });

      await expect.poll(sizings).toEqual([{ a: 786, b: 24 }]);
      expect(pairWidths()).toEqual([786, 24]);
      expect(separators()).toEqual(["Resize A column"]);
    });

    // Oracle: the bounds by hand. A 100.1px bound is not a whole 64th of a px, so layout draws the
    // bounded column a fraction off it. A 100.03125px bound is a whole 64th. In an 800px box the
    // capped column sits at its maximum, and in a 150px box the 1:1 split of 75px puts the column
    // with the 100.1px minimum at that minimum. A key toward the bound it sits at saves no width and
    // moves no column.
    it.each([
      ["End", "B", { bMax: 100.1 }, 800],
      ["End", "B", { bMax: 100.03125 }, 800],
      ["ArrowRight", "B", { bMax: 100.1 }, 800],
      ["End", "A", { aMax: 100.1 }, 800],
      ["ArrowRight", "A", { aMax: 100.1 }, 800],
      ["Home", "B", { bMin: 100.1 }, 150],
      ["ArrowLeft", "B", { bMin: 100.1 }, 150],
      ["Home", "A", { aMin: 100.1 }, 150],
      ["ArrowLeft", "A", { aMin: 100.1 }, 150],
    ] as const)(
      "leaves a column at a fractional bound where it is on %s, column %s",
      async (key, name, bound, width) => {
        await mountTable(
          "weightedPair",
          { width, bounds: { aMin: null, aMax: null, bMin: null, bMax: null, ...bound } },
          "B"
        );
        const bounded = handle(name);
        await expect.poll(() => bounded.getAttribute("aria-valuetext")).toBe("100 pixels");
        const before = pairWidths();

        bounded.focus();
        await userEvent.keyboard(`{${key}}`);
        await nextFrames(2);

        expect(sizings()).toEqual([]);
        expect(pairWidths()).toEqual(before);
      }
    );

    // Oracle: the layout by hand, as in the 800px box above. The frame's nodes and computed styles
    // come from its own realm, and the first resize still saves B's 400px beside A's 410px.
    it("saves every visible column's width for a table in a same-origin frame", async () => {
      const frame = document.createElement("iframe");
      const loaded = new Promise((resolve) => frame.addEventListener("load", resolve, { once: true }));
      frame.srcdoc = "<!doctype html><body></body>";
      frame.style.width = "900px";
      document.body.append(frame);
      onTestFinished(() => {
        frame.remove();
      });
      await loaded;
      const view = frame.contentWindow;
      if (view === null) throw new Error("expected the frame's window");
      // The frame lays out Fuse's styles, from the page's own sheets.
      for (const sheet of document.querySelectorAll("style"))
        view.document.head.append(sheet.cloneNode(true));
      mountSizing("weightedPair", { width: 800 }, view.document.body);
      // The frame's nodes are out of the page locator's reach, so these find them by name.
      const headerInFrame = (name: string): Element => {
        const header = [...view.document.querySelectorAll("th")].find(
          (cell) => cell.getAttribute("aria-label") === name
        );
        if (header === undefined) throw new Error(`expected the ${name} column header in the frame`);
        return header;
      };
      const framePairWidths = (): number[] =>
        ["A", "B"].map((name) => headerInFrame(name).getBoundingClientRect().width);
      await expect.poll(() => view.document.querySelectorAll("th").length).toBe(2);
      await expect.poll(framePairWidths).toEqual([400, 400]);
      const a = view.document.querySelector('[role="separator"][aria-label="Resize A column"]');
      if (!isHTMLElement(a)) throw new Error("expected the A column's handle in the frame");
      // The premise: the frame's nodes are not this window's elements.
      expect(a instanceof HTMLElement).toBe(false);
      // The frame's own `ResizeObserver` announces the rendered width.
      await expect.poll(() => a.getAttribute("aria-valuenow")).toBe("400");

      a.focus();
      await userEvent.keyboard("{ArrowRight}");

      const output = view.document.querySelector("[data-testid=sizings]");
      await expect.poll(() => output?.textContent).toBe(JSON.stringify([{ a: 410, b: 400 }]));
      await expect.poll(framePairWidths).toEqual([410, 400]);
    });
  });
});
