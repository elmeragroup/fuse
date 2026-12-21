import { describe, expect, it, onTestFinished } from "vitest";
import { page, userEvent } from "vitest/browser";

import { nextFrames } from "../../fuse/test/animation-frames.ts";
import { roleNamed } from "../../fuse/test/role-named.ts";
import { expectTargets, hitAreaOf } from "../../fuse/test/target-size.ts";
import { withTouchscreen } from "../../fuse/test/touch-input.ts";
import "../dist/styles.css";
import "../dist/themes.css";
import {
  announced,
  clickHarness,
  dragHandle,
  handle,
  heard,
  keyAt,
  mountTable,
  nativeKeys,
  nextPointerId,
  PAIR_COLUMN_SIZE,
  pointerAt,
  SELECT_COLUMN_SIZE,
  sizings,
  subjectCellRenders,
  TICKET_COLUMN_SIZE,
  widthOf,
} from "./data-table-sizing-fixture";

// Sizing. Expectations come from React Fuse's "DataTable column resizing" tests and their fixtures,
// which `data-table-sizing-fixture.ts` writes as Effect definitions: the ticket table's 160px Subject
// between 120 and 200px, Status's 100px with the handle's 32px floor, the 10px key step, the
// weighted ticket table's CSS `fr` arithmetic by hand, and the pair tables' 100px columns. Each
// commit records the `columnSizing` it produces, as React Fuse's `onColumnSizingChange` does.
describe("DataTable column resizing", () => {
  it("names each handle after its column, reports its width and bounds, and skips a column that cannot resize", async () => {
    await mountTable("tickets");
    const subject = handle("Subject");
    expect(subject.getAttribute("aria-orientation")).toBe("vertical");
    expect(subject.tabIndex).toBe(0);
    expect(subject.getAttribute("aria-valuenow")).toBe("160");
    expect(subject.getAttribute("aria-valuemin")).toBe("120");
    expect(subject.getAttribute("aria-valuemax")).toBe("200");
    expect(subject.getAttribute("aria-valuetext")).toBe("160 pixels");
    expect(subject.getAttribute("data-slot")).toBe("data-table-resize-handle");
    expect(widthOf("Subject")).toBe(announced(subject));
    // The handle's name and width stay out of the header cell's name.
    expect(subject.closest("th")).toBe(roleNamed("columnheader", "Subject"));
    // The handle's 32px minimum raises TanStack's default `minSize` of 20, and without a `maxSize`
    // the handle announces TanStack's resolved maximum, not ARIA's default of 100.
    expect(handle("Status").getAttribute("aria-valuemin")).toBe("32");
    expect(handle("Status").getAttribute("aria-valuemax")).toBe(String(Number.MAX_SAFE_INTEGER));
    expect(page.getByRole("separator", { name: "Resize Ticket column" }).query()).toBeNull();
    expect(widthOf("Ticket")).toBe(TICKET_COLUMN_SIZE);
    // The selection column is 48px and cannot resize.
    expect(widthOf("Select all rows on this page")).toBe(SELECT_COLUMN_SIZE);
    expect(page.getByRole("separator").elements()).toHaveLength(2);
  });

  it("resizes from the keyboard within the column's bounds, and resets on Enter and double-click", async () => {
    await mountTable("tickets");
    const subject = handle("Subject");
    subject.focus();

    await userEvent.keyboard("{ArrowRight}");
    await expect.poll(() => subject.getAttribute("aria-valuenow")).toBe("170");
    expect(widthOf("Subject")).toBe(announced(subject));

    await userEvent.keyboard("{ArrowLeft}{ArrowLeft}");
    await expect.poll(() => subject.getAttribute("aria-valuenow")).toBe("150");
    expect(widthOf("Subject")).toBe(announced(subject));

    await userEvent.keyboard("{Home}");
    await expect.poll(() => subject.getAttribute("aria-valuenow")).toBe("120");
    await userEvent.keyboard("{ArrowLeft}");
    expect(widthOf("Subject")).toBe(announced(subject));

    await userEvent.keyboard("{End}");
    await expect.poll(() => subject.getAttribute("aria-valuenow")).toBe("200");
    await userEvent.keyboard("{ArrowRight}");
    expect(widthOf("Subject")).toBe(announced(subject));

    // A key at a bound changes nothing, so it reports nothing.
    expect(sizings()).toEqual([
      { subject: 170 },
      { subject: 160 },
      { subject: 150 },
      { subject: 120 },
      { subject: 200 },
    ]);

    await userEvent.keyboard("{Home}{Enter}");
    await expect.poll(() => subject.getAttribute("aria-valuenow")).toBe("160");
    expect(widthOf("Subject")).toBe(announced(subject));
    expect(sizings().slice(-2)).toEqual([{ subject: 120 }, {}]);

    await userEvent.keyboard("{End}");
    await expect.poll(() => subject.getAttribute("aria-valuenow")).toBe("200");
    await userEvent.dblClick(subject);
    await expect.poll(() => subject.getAttribute("aria-valuenow")).toBe("160");
    expect(sizings().slice(-2)).toEqual([{ subject: 200 }, {}]);
  });

  // React Fuse's oracle is an enclosing handler that hears only the key the handle leaves alone. A
  // native listener does. Effect UI gives an event to the innermost element with a handler for it,
  // so the box's own Effect handlers hear no key and no click on the handle, as the kit's Slider
  // input keeps every key from its ancestors; the compatibility record states it.
  it("keeps Enter, Left Arrow, Right Arrow, Home and End and its clicks from an enclosing handler", async () => {
    await mountTable("tickets");
    const keys = nativeKeys();
    handle("Subject").focus();

    await userEvent.keyboard("{ArrowRight}{ArrowLeft}{Home}{End}{Enter}x");
    await userEvent.click(handle("Subject"));
    await userEvent.dblClick(handle("Subject"));
    expect(keys).toEqual(["x"]);
    await expect
      .poll(sizings)
      .toEqual([{ subject: 170 }, { subject: 160 }, { subject: 120 }, { subject: 200 }, {}, {}]);
    expect(heard()).toBe("");
    expect(page.getByTestId("sorts").element().textContent).toBe("");

    await userEvent.click(roleNamed("button", "Subject"));
    await expect.poll(() => page.getByTestId("sorts").element().textContent).toBe("subject");
  });

  it.each([
    ["Alt+Arrow Left", { key: "ArrowLeft", altKey: true }],
    ["Control+Arrow Right", { key: "ArrowRight", ctrlKey: true }],
    ["Meta+Arrow Left", { key: "ArrowLeft", metaKey: true }],
  ] as const)("leaves %s to the browser: no resize, no preventDefault", async (_keys, init) => {
    await mountTable("tickets");
    const keys = nativeKeys();
    const subject = handle("Subject");
    subject.focus();
    const event = new KeyboardEvent("keydown", { ...init, bubbles: true, cancelable: true });
    subject.dispatchEvent(event);
    expect(event.defaultPrevented).toBe(false);
    expect(keys).toEqual([init.key]);
    await nextFrames(2);
    expect(sizings()).toEqual([]);
  });

  it("ignores its keys during a pointer drag, so the release commits the dragged width", async () => {
    await mountTable("tickets");
    const keys = nativeKeys();
    const subject = handle("Subject");

    await dragHandle("Subject", -15, async () => {
      await userEvent.keyboard("{Enter}{ArrowRight}{ArrowLeft}{Home}{End}x");
      await expect.poll(() => subject.getAttribute("aria-valuenow")).toBe("145");
      const end = new KeyboardEvent("keydown", { key: "End", bubbles: true, cancelable: true });
      subject.dispatchEvent(end);
      expect(end.defaultPrevented).toBe(true);
    });

    await expect.poll(sizings).toEqual([{ subject: 145 }]);
    expect(keys).toEqual(["x"]);
    expect(subject.getAttribute("aria-valuenow")).toBe("145");
    expect(widthOf("Subject")).toBe(announced(subject));
  });

  it("previews a pointer drag without drawing a row, commits once on release, and leaves sorting alone", async () => {
    await mountTable("tickets");
    const subject = handle("Subject");
    const startWidth = widthOf("Subject");
    const statusWidth = widthOf("Status");
    const drawsBefore = subjectCellRenders.count;
    await dragHandle("Subject", [-15, -30], async () => {
      await expect.poll(() => subject.getAttribute("aria-valuenow")).toBe("130");
      expect(widthOf("Subject")).toBe(startWidth - 30);
      expect(widthOf("Status")).toBe(statusWidth);
      expect(subject.getAttribute("aria-valuetext")).toBe("130 pixels");
      expect(subject.hasAttribute("data-resizing")).toBe(true);
      expect(subjectCellRenders.count).toBe(drawsBefore);
      expect(sizings()).toEqual([]);
    });

    await expect.poll(sizings).toEqual([{ subject: 130 }]);
    expect(subject.getAttribute("aria-valuenow")).toBe("130");
    expect(subject.hasAttribute("data-resizing")).toBe(false);
    expect(widthOf("Subject")).toBe(announced(subject));
    expect(roleNamed("columnheader", "Subject").getAttribute("aria-sort")).toBe("none");
  });

  // Oracle: the fixture's px sizes, Ticket's 80px and Subject's 160px, which name widths at a 16px
  // root, so a 32px root draws each column twice as wide. The 50px drag is 25px at a 16px root, so
  // it saves 160 + 25 and moves the column's end edge with the pointer.
  it("scales its column widths with the root font size, and saves a drag in px at a 16px root", async () => {
    document.documentElement.style.fontSize = "32px";
    onTestFinished(() => {
      document.documentElement.style.removeProperty("font-size");
    });
    await mountTable("tickets");
    const subject = handle("Subject");
    expect(widthOf("Ticket")).toBe(TICKET_COLUMN_SIZE * 2);
    expect(widthOf("Subject")).toBe(widthOf("Ticket") * 2);

    // At this root the table is wider than the page, so the drag starts from a handle in view.
    subject.scrollIntoView({ block: "nearest", inline: "center" });
    const endBefore = roleNamed("columnheader", "Subject").getBoundingClientRect().right;
    await dragHandle("Subject", 50);

    await expect.poll(sizings).toEqual([{ subject: 185 }]);
    expect(subject.getAttribute("aria-valuenow")).toBe("185");
    const moved = roleNamed("columnheader", "Subject").getBoundingClientRect().right - endBefore;
    expect(Math.abs(moved - 50)).toBeLessThanOrEqual(1);
  });

  it("never shows the column's old width between the release and the commit's render", async () => {
    await mountTable("tickets");
    const startWidth = widthOf("Subject");
    const seen: number[] = [];
    let sampling = true;
    // The frame already queued when sampling stops can fire after the table unmounts, so the
    // check comes before the measurement.
    const sample = () => {
      if (!sampling) return;
      seen.push(widthOf("Subject"));
      requestAnimationFrame(sample);
    };
    await dragHandle("Subject", -30, () => {
      requestAnimationFrame(sample);
    });
    await expect.poll(sizings).toEqual([{ subject: 130 }]);
    await nextFrames(3);
    sampling = false;
    expect(seen.length).toBeGreaterThan(0);
    expect(seen.filter((width) => width === startWidth)).toEqual([]);
    expect(widthOf("Subject")).toBe(startWidth - 30);
  });

  it("previews a plain-parts drag on the dragged column alone", async () => {
    await mountTable("ticketsPlain");
    const subject = handle("Subject");
    const subjectWidth = widthOf("Subject");
    const statusWidth = widthOf("Status");

    await dragHandle("Subject", -30, () => {
      expect(widthOf("Subject")).toBe(subjectWidth - 30);
      expect(widthOf("Status")).toBe(statusWidth);
    });

    await expect.poll(() => subject.getAttribute("aria-valuenow")).toBe("130");
    expect(widthOf("Subject")).toBe(subjectWidth - 30);
    expect(widthOf("Status")).toBe(statusWidth);
  });

  it("takes focus from a pointer press", async () => {
    await mountTable("tickets");
    await userEvent.click(handle("Subject"));
    expect(document.activeElement).toBe(handle("Subject"));
  });

  it("shows the width the State holds again when the consumer refuses a released drag", async () => {
    await mountTable("ticketsLocked");
    const startWidth = widthOf("Subject");

    await dragHandle("Subject", -30);

    await expect.poll(sizings).toEqual([{ subject: 130 }]);
    await expect.poll(() => widthOf("Subject")).toBe(startWidth);
    expect(handle("Subject").getAttribute("aria-valuenow")).toBe("160");
    expect(handle("Subject").hasAttribute("data-resizing")).toBe(false);
  });

  it("drops a drag's preview when resizing is turned off during it", async () => {
    await mountTable("tickets");
    const startWidth = widthOf("Subject");

    await dragHandle("Subject", -20, async () => {
      clickHarness("Stop resizing");
      await expect
        .element(page.getByRole("separator", { name: "Resize Subject column" }))
        .not.toBeInTheDocument();
      expect(widthOf("Subject")).toBe(startWidth);
    });

    expect(widthOf("Subject")).toBe(startWidth);
    expect(sizings()).toEqual([]);
  });

  it("ends a drag without committing when the pointer is canceled", async () => {
    await mountTable("tickets");
    const subject = handle("Subject");
    const startWidth = widthOf("Subject");
    const pointerId = nextPointerId(subject);

    await dragHandle("Subject", -20, async () => {
      subject.dispatchEvent(new PointerEvent("pointercancel", { pointerId: pointerId(), bubbles: true }));
      await expect.poll(() => widthOf("Subject")).toBe(startWidth);
    });

    expect(widthOf("Subject")).toBe(startWidth);
    expect(sizings()).toEqual([]);
  });

  it("ends a drag without committing when the handle loses its pointer capture", async () => {
    await mountTable("tickets");
    const subject = handle("Subject");
    const startWidth = widthOf("Subject");
    const pointerId = nextPointerId(subject);

    await dragHandle("Subject", -20, async () => {
      subject.releasePointerCapture(pointerId());
      // The browser fires `lostpointercapture` before it dispatches the next pointer event.
      await userEvent.hover(roleNamed("columnheader", "Status"));
      await expect.poll(() => widthOf("Subject")).toBe(startWidth);
    });

    expect(widthOf("Subject")).toBe(startWidth);
    expect(sizings()).toEqual([]);
  });

  it("mirrors its keys and its drag in a right-to-left table", async () => {
    await mountTable("tickets", { dir: "rtl" });
    const subject = handle("Subject");
    subject.focus();

    await userEvent.keyboard("{ArrowLeft}");
    await expect.poll(() => subject.getAttribute("aria-valuenow")).toBe("170");
    await userEvent.keyboard("{ArrowRight}");
    await expect.poll(() => subject.getAttribute("aria-valuenow")).toBe("160");
    await dragHandle("Subject", -20);

    await expect.poll(sizings).toEqual([{ subject: 170 }, { subject: 160 }, { subject: 180 }]);
    expect(widthOf("Subject")).toBe(announced(subject));
  });

  it("stops a drag at the column's bounds, and End does nothing without a maximum", async () => {
    await mountTable("tickets");
    const subject = handle("Subject");

    await dragHandle("Subject", -60, () => {
      expect(widthOf("Subject")).toBe(Number(subject.getAttribute("aria-valuemin")));
    });
    await expect.poll(sizings).toEqual([{ subject: 120 }]);
    await dragHandle("Subject", 100, () => {
      expect(widthOf("Subject")).toBe(Number(subject.getAttribute("aria-valuemax")));
    });
    await expect.poll(sizings).toEqual([{ subject: 120 }, { subject: 200 }]);

    const statusWidth = widthOf("Status");
    handle("Status").focus();
    await userEvent.keyboard("{End}");
    expect(widthOf("Status")).toBe(statusWidth);
    // The key stays with the handle. Left to the browser, End scrolls the page to its end.
    const end = new KeyboardEvent("keydown", { key: "End", bubbles: true, cancelable: true });
    handle("Status").dispatchEvent(end);
    expect(end.defaultPrevented).toBe(true);
    expect(sizings()).toHaveLength(2);
  });

  it.each([
    ["Home", "A", { initialSizing: { a: 32.4 } }, { a: 32 }],
    ["End", "B", { initialSizing: { b: 63.75 }, bMax: 64 }, { b: 64 }],
    [-10, "A", { initialSizing: { a: 32.4 } }, { a: 32 }],
    [20, "B", { initialSizing: { b: 63.75 }, bMax: 64 }, { b: 64 }],
  ] as const)("moves a fractional saved width to its bound on %s", async (input, name, props, expected) => {
    await mountTable(
      "pair",
      {
        initialSizing: props.initialSizing,
        bounds: { aMin: null, aMax: null, bMin: null, bMax: "bMax" in props ? props.bMax : null },
      },
      "B"
    );
    if (input === "Home" || input === "End") {
      handle(name).focus();
      await userEvent.keyboard(`{${input}}`);
    } else {
      await dragHandle(name, input);
    }
    await expect.poll(sizings).toEqual([{ ...props.initialSizing, ...expected }]);
  });

  it("lets another handle of a pixel table resize during a drag", async () => {
    await mountTable("pair", {}, "B");

    await dragHandle("A", 20, async () => {
      handle("B").focus();
      await userEvent.keyboard("{ArrowRight}");
      await expect.poll(sizings).toEqual([{ b: 110 }]);
      // The other column's commit draws the table, and the drag keeps its preview, 20px onto 100px.
      expect(widthOf("A")).toBe(PAIR_COLUMN_SIZE + 20);
    });

    await expect.poll(sizings).toEqual([{ b: 110 }, { a: 120, b: 110 }]);
  });

  // Oracle: React Fuse's handle, whose key reads the width the release's render left. 30px onto
  // A's 100px saves 130px, and Arrow Right adds 10px to that.
  it("moves a key pressed before a release's render from the released width", async () => {
    await mountTable("pair", {}, "B");
    const a = handle("A");
    pointerAt(a, "pointerdown", 41, 0);
    pointerAt(a, "pointermove", 41, 30);
    await expect.poll(() => a.getAttribute("aria-valuenow")).toBe("130");

    pointerAt(a, "pointerup", 41, 30);
    keyAt(a, "ArrowRight");

    await expect.poll(sizings).toEqual([{ a: 130 }, { a: 140 }]);
    expect(widthOf("A")).toBe(PAIR_COLUMN_SIZE + 40);
  });

  it("announces TanStack's unbounded maximum for a column whose maxSize is Infinity", async () => {
    await mountTable("assignments", {}, "Channel");
    expect(handle("Channel").getAttribute("aria-valuemax")).toBe(String(Number.MAX_SAFE_INTEGER));
  });

  it("never widens a column narrower than the handle's minimum on a shrink", async () => {
    await mountTable("compact", {}, "Ticket");
    const ticket = handle("Ticket");
    const before = widthOf("Ticket");
    expect(ticket.getAttribute("aria-valuenow")).toBe("24");
    expect(before).toBe(announced(ticket));
    expect(Number(ticket.getAttribute("aria-valuemin"))).toBeLessThanOrEqual(announced(ticket));

    ticket.focus();
    await userEvent.keyboard("{ArrowLeft}");
    await dragHandle("Ticket", -10);
    await nextFrames(2);
    expect(widthOf("Ticket")).toBeLessThanOrEqual(before);
    expect(sizings()).toEqual([]);
  });

  // WCAG 2.5.8's 24px square through the shared target-size check, at the end of a 24px column.
  it("takes presses across the handle's whole 24px square in a 24px column", async () => {
    await mountTable("compact", {}, "Ticket");
    const target = handle("Ticket");
    const [square] = expectTargets([target], "Ticket resize handle");
    expect(square?.right).toBeCloseTo(roleNamed("columnheader", "Ticket").getBoundingClientRect().right, 1);
    const box = hitAreaOf(target);
    const y = box.top + box.height / 2;
    const missed = [box.left + 0.25, box.left + 0.5, box.right - 0.5, box.right - 0.25].filter(
      (x) => !target.contains(document.elementFromPoint(x, y))
    );
    expect(missed.map((x) => x - box.left)).toEqual([]);
  });

  // Oracle: the pair's 100px columns by hand. A finger drags B 20px wider and holds it there while
  // a mouse drags A 30px wider and releases, so B still previews 120px, and the finger's release
  // commits it beside A's 130px.
  it("keeps one pointer's drag preview when another pointer's drag of a pixel table ends", async () => {
    await mountTable("pair", {}, "B");
    const b = handle("B").getBoundingClientRect();
    const finger = { x: b.left + b.width / 2, y: b.top + b.height / 2 };
    const resting = widthOf("B");

    await withTouchscreen(async (screen) => {
      await screen.place([finger]);
      await screen.move([{ ...finger, x: finger.x + 20 }]);
      const previewed = widthOf("B");
      expect(previewed).toBeGreaterThan(resting);

      await dragHandle("A", 30);

      await expect.poll(sizings).toEqual([{ a: 130 }]);
      expect(widthOf("B")).toBe(previewed);
      await screen.lift();
    });

    await expect.poll(sizings).toEqual([{ a: 130 }, { a: 130, b: 120 }]);
  });

  it.each([30, 32])(
    "keeps a handle on a pixel column below the handle's floor with a maxSize of %i",
    async (bMax) => {
      await mountTable(
        "pair",
        { initialSizing: { b: 28 }, bounds: { aMin: null, aMax: null, bMin: null, bMax } },
        "B"
      );
      handle("B").focus();
      await userEvent.keyboard("{End}");
      await expect.poll(sizings).toEqual([{ b: bMax }]);
    }
  );

  describe("with column weights", () => {
    /** The Ticket, Subject and Status header widths. */
    const widths = (): number[] => ["Ticket", "Subject", "Status"].map(widthOf);

    /** The A and B header widths of a pair table. */
    const pairWidths = (): number[] => ["A", "B"].map(widthOf);

    // A box of 401.875px leaves 321.875px beside the 80px Ticket column, which splits 12:3 into
    // 257.5px and 64.375px, both whole 64ths of a pixel.
    const BOX = 401.875;
    const SPLIT = [80, 257.5, 64.375];

    it("keeps the proportions after a click and a canceled drag", async () => {
      await mountTable("weighted", { width: BOX });
      expect(widths()).toEqual(SPLIT);

      await userEvent.click(handle("Subject"));
      expect(widths()).toEqual(SPLIT);

      const subject = handle("Subject");
      const pointerId = nextPointerId(subject);
      await dragHandle("Subject", -30, async () => {
        // The drag previews 30px off Subject's rounded start.
        expect(widthOf("Subject")).toBe(Math.round(257.5) - 30);
        subject.dispatchEvent(new PointerEvent("pointercancel", { pointerId: pointerId(), bubbles: true }));
        await expect.poll(widths).toEqual(SPLIT);
      });
      expect(widths()).toEqual(SPLIT);
      expect(sizings()).toEqual([]);
    });

    it("turns the visible columns into px on the first drag without moving an untouched column", async () => {
      await mountTable("weighted", { width: BOX });
      const subject = handle("Subject");
      // The handle announces the width it measures once its header cell has laid out.
      await expect.poll(() => subject.getAttribute("aria-valuenow")).toBe("257.5");

      await dragHandle("Subject", -30, () => {
        expect(widths()).toEqual([80, 228, 64.375]);
        expect(sizings()).toEqual([]);
      });

      await expect.poll(sizings).toEqual([{ id: 80, subject: 228, status: 64.375 }]);
      expect(widths()).toEqual([80, 228, 64.375]);
      await expect.poll(() => subject.getAttribute("aria-valuenow")).toBe("228");
    });

    // Oracle: the split by hand, with the box and every drawn width scaled by the root: twice at
    // 32px and 1.25 times at 20px. Subject announces 257.5 at either root. A 30px drag is 15 at a
    // 16px root under the 32px root, so the target 242.5 rounds to 243, and 24 under the 20px root,
    // so 233.5 rounds to 234. Ticket's 80 and Status's 64.375 save as they render at a 16px root.
    it.each([
      { root: 32, box: 803.75, drawn: [160, 515, 128.75], subject: 243, dragged: [160, 486, 128.75] },
      {
        root: 20,
        box: 502.343_75,
        drawn: [100, 321.875, 80.468_75],
        subject: 234,
        dragged: [100, 292.5, 80.468_75],
      },
    ] as const)(
      "measures and saves a weighted table's widths in px at a 16px root under a $root px root font",
      async ({ root, box, drawn, subject: saved, dragged }) => {
        document.documentElement.style.fontSize = `${String(root)}px`;
        onTestFinished(() => {
          document.documentElement.style.removeProperty("font-size");
        });
        await mountTable("weighted", { width: box });
        expect(widths()).toEqual(drawn);
        const subject = handle("Subject");
        await expect.poll(() => subject.getAttribute("aria-valuenow")).toBe("257.5");
        // At this root the table may be wider than the page, so the drag starts from a handle in view.
        subject.scrollIntoView({ block: "nearest", inline: "center" });

        await dragHandle("Subject", -30, () => {
          expect(widths()).toEqual(dragged);
        });

        await expect.poll(sizings).toEqual([{ id: 80, subject: saved, status: 64.375 }]);
        await expect.poll(() => subject.getAttribute("aria-valuenow")).toBe(String(saved));
      }
    );

    it("shows the weighted widths again when the consumer refuses the first drag", async () => {
      await mountTable("weightedLocked", { width: BOX });
      await expect.poll(() => handle("Subject").getAttribute("aria-valuenow")).toBe("257.5");

      await dragHandle("Subject", -30);

      await expect.poll(sizings).toEqual([{ id: 80, subject: 228, status: 64.375 }]);
      await expect.poll(widths).toEqual(SPLIT);
      expect(roleNamed("table", "Weighted tickets").hasAttribute("data-resizing")).toBe(false);
    });

    it("resizes a weighted column from its rendered width, and gives it back its weight on Enter", async () => {
      await mountTable("weighted", { width: BOX });
      const status = handle("Status");
      await expect.poll(() => status.getAttribute("aria-valuenow")).toBe("64.375");
      status.focus();

      await userEvent.keyboard("{ArrowRight}");
      await expect.poll(sizings).toEqual([{ id: 80, subject: 257.5, status: 74 }]);
      await expect.poll(widths).toEqual([80, 257.5, 74]);
      await expect.poll(() => status.getAttribute("aria-valuenow")).toBe("74");

      await userEvent.keyboard("{Enter}");
      await expect.poll(() => sizings().at(-1)).toEqual({ id: 80, subject: 257.5 });
      await expect.poll(widths).toEqual(SPLIT);
      await expect.poll(() => status.getAttribute("aria-valuenow")).toBe("64.375");
    });

    it.each([
      ["release", [{ id: 80, subject: 288, status: 64.375 }]],
      ["cancel", []],
    ] as const)("lets one handle resize the table at a time, through a drag's %s", async (end, expected) => {
      await mountTable("weighted", { width: BOX });
      const subject = handle("Subject");
      await expect.poll(() => subject.getAttribute("aria-valuenow")).toBe("257.5");
      const pointerId = nextPointerId(subject);

      await dragHandle("Subject", 30, async () => {
        handle("Status").focus();
        await userEvent.keyboard("{ArrowRight}");
        expect(sizings()).toEqual([]);
        if (end === "cancel") {
          subject.dispatchEvent(new PointerEvent("pointercancel", { pointerId: pointerId(), bubbles: true }));
        }
      });

      await expect.poll(sizings).toEqual(expected);
    });

    // Oracle: the 800px split worked out in "fills a box by weight", 80, 576 and 144px. The consumer
    // refuses Subject's drag of 40px, so Status's drag, pressed before that drag's render, starts
    // from the split the State holds, and its preview stays through that render. Its one move, also
    // before that render, moves it once it starts.
    it("starts a drag pressed before a refused weighted drag's render from the State's widths", async () => {
      await mountTable("weightedLocked", { width: 800 });
      const subject = handle("Subject");
      const status = handle("Status");
      await expect.poll(() => subject.getAttribute("aria-valuenow")).toBe("576");
      pointerAt(subject, "pointerdown", 51, 0);
      pointerAt(subject, "pointermove", 51, 40);
      await expect.poll(widths).toEqual([80, 616, 144]);

      // The pointer moves from where it pressed Status's handle, which the refusal then moves back.
      const pressed = status.getBoundingClientRect();
      pointerAt(subject, "pointerup", 51, 40);
      pointerAt(status, "pointerdown", 52, 0, pressed);
      pointerAt(status, "pointermove", 52, 20, pressed);

      await expect.poll(widths).toEqual([80, 576, 164]);
      expect([subject.hasAttribute("data-resizing"), status.hasAttribute("data-resizing")]).toEqual([
        false,
        true,
      ]);
      expect(roleNamed("table", "Weighted tickets").hasAttribute("data-resizing")).toBe(true);
      pointerAt(status, "pointerup", 52, 20, pressed);
      await expect.poll(sizings).toEqual([
        { id: 80, subject: 616, status: 144 },
        { id: 80, subject: 576, status: 164 },
      ]);
    });

    // Oracle: React Fuse's keys, each of which renders before the next. Arrow Right on Subject saves
    // the 800px split with Subject at 586px, and Arrow Left on Status, pressed before that render,
    // takes 10px off Status's 144px beside it.
    it("moves another column's key pressed before a weighted commit's render from the committed widths", async () => {
      await mountTable("weighted", { width: 800 });
      const subject = handle("Subject");
      await expect.poll(() => subject.getAttribute("aria-valuenow")).toBe("576");

      keyAt(subject, "ArrowRight");
      keyAt(handle("Status"), "ArrowLeft");

      await expect.poll(sizings).toEqual([
        { id: 80, subject: 586, status: 144 },
        { id: 80, subject: 586, status: 134 },
      ]);
      await expect.poll(widths).toEqual([80, 586, 134]);
    });

    // Oracle: React Fuse's batched-drag case, "commits nothing over a width the app batched during a
    // drag", whose recorded widths are the app's 180px for B alone. B's 180px then renders beside A's
    // share of the 800px box.
    it("commits nothing over a width the app saved before the release's render", async () => {
      await mountTable("weightedPair", { width: 800 }, "B");
      const a = handle("A");
      await expect.poll(() => a.getAttribute("aria-valuenow")).toBe("400");
      pointerAt(a, "pointerdown", 61, 0);
      pointerAt(a, "pointermove", 61, 10);
      await expect.poll(pairWidths).toEqual([410, 400]);

      clickHarness("Save B");
      pointerAt(a, "pointerup", 61, 10);

      await expect.poll(sizings).toEqual([{ b: 180 }]);
      await expect.poll(pairWidths).toEqual([620, 180]);
    });

    // Oracle: React Fuse's inputs, each of which renders before the next. Enter on A drops its 410px
    // and gives it back its weight, so A takes the 400px B's saved 400px leaves of the 800px box.
    // Arrow Right on B, pressed before that render, then resizes a weighted table: it saves both
    // widths, with B 10px wider.
    it("moves another column's key pressed before a reset's render from the reset widths", async () => {
      await mountTable("weightedPair", { width: 800, initialSizing: { a: 410, b: 400 } }, "B");
      await expect.poll(pairWidths).toEqual([410, 400]);

      keyAt(handle("A"), "Enter");
      keyAt(handle("B"), "ArrowRight");

      await expect.poll(sizings).toEqual([{ b: 400 }, { a: 400, b: 410 }]);
      await expect.poll(pairWidths).toEqual([400, 410]);
    });

    // Oracle: React Fuse's inputs, each of which renders before the next. A's drag of 10px saves both
    // widths, so the table is all px. B's press, before that render, then drags B alone, and Arrow
    // Right on A, also before that render, moves A 10px from its saved 410px.
    it("lets another column's key resize while a press made before a weighted commit's render drags", async () => {
      await mountTable("weightedPair", { width: 800 }, "B");
      const a = handle("A");
      const b = handle("B");
      await expect.poll(() => a.getAttribute("aria-valuenow")).toBe("400");
      pointerAt(a, "pointerdown", 71, 0);
      pointerAt(a, "pointermove", 71, 10);
      await expect.poll(pairWidths).toEqual([410, 400]);

      pointerAt(a, "pointerup", 71, 10);
      pointerAt(b, "pointerdown", 72, 0);
      keyAt(a, "ArrowRight");
      await expect.poll(() => b.hasAttribute("data-resizing")).toBe(true);
      await expect.poll(sizings).toEqual([
        { a: 410, b: 400 },
        { a: 420, b: 400 },
      ]);
      pointerAt(b, "pointerup", 72, 0);
      await expect.poll(pairWidths).toEqual([420, 400]);
    });

    // Oracle: React Fuse's inputs, each of which renders before the next. The click on B saves nothing.
    // Arrow Right on A then saves the 400px split with A 10px wider, and each of B's two keys adds
    // 10px, though the click's own render lands between them.
    it("moves each of a clicked handle's keys pressed before another column's render from the last commit", async () => {
      await mountTable("weightedPair", { width: 800 }, "B");
      const a = handle("A");
      const b = handle("B");
      await expect.poll(() => [a, b].map(announced)).toEqual([400, 400]);

      pointerAt(b, "pointerdown", 81, 0);
      pointerAt(b, "pointerup", 81, 0);
      keyAt(a, "ArrowRight");
      keyAt(b, "ArrowRight");
      keyAt(b, "ArrowRight");

      await expect.poll(sizings).toEqual([
        { a: 410, b: 400 },
        { a: 410, b: 410 },
        { a: 410, b: 420 },
      ]);
      await expect.poll(pairWidths).toEqual([410, 420]);
    });

    /**
     * Mounts the pair in an 800px box with B's maximum at 700px, which the app lowers to 450px in the
     * update that takes a commit, and drags A 10px, up to its release.
     *
     * @param pointerId - The pointer that drags A.
     * @returns A's and B's handles.
     */
    const dragAWithBCapped = async (pointerId: number) => {
      await mountTable(
        "weightedPair",
        {
          width: 800,
          bounds: { aMin: null, aMax: null, bMin: null, bMax: 700 },
          capOnCommit: { column: "b", max: 450 },
        },
        "B"
      );
      const a = handle("A");
      const b = handle("B");
      // Each handle announces its measured 400px, so no first measurement lands during the inputs.
      await expect.poll(() => [a, b].map(announced)).toEqual([400, 400]);
      pointerAt(a, "pointerdown", pointerId, 0);
      pointerAt(a, "pointermove", pointerId, 10);
      await expect.poll(pairWidths).toEqual([410, 400]);
      // A's header cell measures its preview now, not between the release and the release's render.
      await nextFrames(2);
      return { a, b };
    };

    // Oracle: React Fuse's inputs, each of which renders before the next. A's drag of 10px saves both
    // widths, and the app lowers B's maximum from 700px to 450px in the update that takes the commit.
    // End on B, pressed before that render, then moves B from its saved 400px to its new maximum.
    it("bounds a key pressed before a weighted commit's render by the bounds that render gives", async () => {
      const { a, b } = await dragAWithBCapped(95);

      pointerAt(a, "pointerup", 95, 10);
      keyAt(b, "End");

      await expect.poll(sizings).toEqual([
        { a: 410, b: 400 },
        { a: 410, b: 450 },
      ]);
      await expect.poll(pairWidths).toEqual([410, 450]);
    });

    // Oracle: React Fuse's inputs, each of which renders before the next. A's drag of 10px saves both
    // widths, and the app lowers B's maximum from 700px to 450px in the update that takes the commit.
    // B's press, before that render, then drags B from its saved 400px, and a move of 100px stops at
    // the new maximum.
    it("bounds a drag pressed before a weighted commit's render by the bounds that render gives", async () => {
      const { a, b } = await dragAWithBCapped(91);

      pointerAt(a, "pointerup", 91, 10);
      const pressed = b.getBoundingClientRect();
      pointerAt(b, "pointerdown", 92, 0, pressed);
      await expect.poll(() => b.getAttribute("aria-valuemax")).toBe("450");
      await expect.poll(sizings).toEqual([{ a: 410, b: 400 }]);

      pointerAt(b, "pointermove", 92, 100, pressed);
      await expect.poll(pairWidths).toEqual([410, 450]);
      expect(b.hasAttribute("data-resizing")).toBe(true);
      pointerAt(b, "pointerup", 92, 100, pressed);
      await expect.poll(sizings).toEqual([
        { a: 410, b: 400 },
        { a: 410, b: 450 },
      ]);
    });

    it("ends a drag without a commit when another column's bound changes", async () => {
      await mountTable("weightedPair", { width: 400 }, "B");
      await expect.poll(() => handle("A").getAttribute("aria-valuenow")).toBe("200");

      await dragHandle("A", 40, async () => {
        expect(pairWidths()).toEqual([240, 200]);
        clickHarness("Cap B");
        await expect.poll(pairWidths).toEqual([300, 100]);
      });

      expect(sizings()).toEqual([]);
      await expect.poll(pairWidths).toEqual([300, 100]);
    });

    it("commits nothing when the app changes a saved width during a drag", async () => {
      await mountTable(
        "weightedPair",
        { width: 800, initialSizing: { b: 150 }, bounds: { aMin: null, aMax: null, bMin: null, bMax: 100 } },
        "B"
      );
      await expect.poll(() => handle("A").getAttribute("aria-valuenow")).toBe("700");

      await dragHandle("A", 10, async () => {
        expect(pairWidths()).toEqual([710, 100]);
        clickHarness("Save B");
        // The saved 180px renders at B's 100px maximum, as before.
        await expect.poll(() => handle("B").getAttribute("aria-valuenow")).toBe("100");
      });

      expect(sizings()).toEqual([]);
      await expect.poll(pairWidths).toEqual([700, 100]);
    });

    it("resets no other column on a double-click during a drag", async () => {
      await mountTable("weightedPair", { width: 800, initialSizing: { b: 300 } }, "B");
      await expect.poll(() => handle("A").getAttribute("aria-valuenow")).toBe("500");

      await dragHandle("A", 10, () => {
        handle("B").dispatchEvent(new MouseEvent("dblclick", { bubbles: true }));
        expect(sizings()).toEqual([]);
      });

      await expect.poll(sizings).toEqual([{ a: 510, b: 300 }]);
    });

    // Oracle: A's rendered 200.75px at a 16px root, half of a 401.5px box, or of a box scaled by
    // the root and drawn at the same scale. A press that moves less than 1px on the screen, at any
    // root, and a drag that comes back to where it pressed, change no width, so neither commits.
    it.each([
      { root: 16, box: 401.5, moves: [0.125], drawn: 200.75 },
      { root: 16, box: 401.5, moves: [30, 0], drawn: 200.75 },
      { root: 14, box: 351.3125, moves: [0.9], drawn: 175.656_25 },
    ] as const)(
      "commits nothing for a drag through $moves px at a $root px root that ends where it started",
      async ({ root, box, moves, drawn }) => {
        document.documentElement.style.fontSize = `${String(root)}px`;
        onTestFinished(() => {
          document.documentElement.style.removeProperty("font-size");
        });
        await mountTable("weightedPair", { width: box }, "B");
        await expect.poll(() => handle("A").getAttribute("aria-valuenow")).toBe("200.75");

        await dragHandle("A", moves);

        await nextFrames(2);
        expect(sizings()).toEqual([]);
        expect(pairWidths()).toEqual([drawn, drawn]);
      }
    );

    // Oracle: A's rendered 200.75px at a 16px root, drawn 401.5px wide at a 32px root in a box of
    // twice 401.5px. A 1.5px move passes the 1px the screen needs, and is 0.75 at a 16px root. Every
    // length is a whole 64th of a px, so A's target is exactly 201.5, which rounds to 202, and B saves
    // its 200.75.
    it("commits a drag that moves 1.5px at a 32px root", async () => {
      document.documentElement.style.fontSize = "32px";
      onTestFinished(() => {
        document.documentElement.style.removeProperty("font-size");
      });
      await mountTable("weightedPair", { width: 803 }, "B");
      const a = handle("A");
      await expect.poll(() => a.getAttribute("aria-valuenow")).toBe("200.75");
      // At this root the table is wider than the page, so the drag starts from a handle in view.
      a.scrollIntoView({ block: "nearest", inline: "center" });

      await dragHandle("A", 1.5);

      await expect.poll(sizings).toEqual([{ a: 202, b: 200.75 }]);
    });

    it("saves layout widths, not drawn widths, under a scaled ancestor", async () => {
      await mountTable("weightedPair", { width: 800 }, "B");
      const box = page.getByTestId("box").element();
      if (!(box instanceof HTMLElement)) throw new Error("expected the box");
      box.style.transform = "scale(0.8)";
      const a = handle("A");
      await expect.poll(() => a.getAttribute("aria-valuenow")).toBe("400");

      a.focus();
      await userEvent.keyboard("{ArrowRight}");

      await expect.poll(sizings).toEqual([{ a: 410, b: 400 }]);
    });

    // A difference the compatibility record states: a drag holds its own drawn table, where React
    // Fuse's holds the TanStack table every view shows. Arrow Right on B in the copy commits, which
    // changes the weighted layout both views draw, and that ends the drag without a commit, as any
    // change to its layout does.
    it("ends a drag without a commit when a second view of its table commits during it", async () => {
      await mountTable("sharedPair", { width: 800 }, "B");
      const inView = (label: string, name: string) => {
        const element = page.getByRole("table", { name: label }).getByRole("separator", { name }).element();
        if (!(element instanceof HTMLElement)) throw new Error(`expected ${name} in ${label}`);
        return element;
      };
      await expect.poll(() => inView("Pair", "Resize A column").getAttribute("aria-valuenow")).toBe("400");

      await dragHandle(inView("Pair", "Resize A column"), 10, async () => {
        inView("Pair copy", "Resize B column").focus();
        await userEvent.keyboard("{ArrowRight}");
        await expect.poll(sizings).toEqual([{ a: 400, b: 410 }]);
      });

      await nextFrames(2);
      expect(sizings()).toEqual([{ a: 400, b: 410 }]);
    });
  });
});
