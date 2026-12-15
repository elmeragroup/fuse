import { describe, expect, it, onTestFinished, vi } from "vitest";
import { commands, page, userEvent } from "vitest/browser";

import { nextFrames, pollFrames, recordFrames, useFakeTimeouts } from "../../fuse/test/animation-frames";
import { clickHeld, fillHeld } from "../../fuse/test/clock-neutral-input.ts";
import { finishMotion } from "../../fuse/test/document-motion.ts";
import { whilePointerPressed } from "../../fuse/test/pointer-press.ts";
import { watchPressEndListeners } from "../../fuse/test/press-end-listeners.ts";
import { roleNamed } from "../../fuse/test/role-named.ts";
import { withTouchscreen } from "../../fuse/test/touch-input.ts";
import type { Finger, Touchscreen } from "../../fuse/test/touch-input.ts";
import "../dist/styles.css";
import "../dist/themes.css";
import {
  AMOUNT_OVER_500,
  chipStrip,
  columnFilters,
  CUSTOMER_NORD,
  editFromCode,
  focusIs,
  insideStrip,
  mountSuiteOrders,
  PEEKING_FILTERS,
  popoverOpen,
  pressShownStart,
  shownStart,
  sizeAmountPeeking,
  STATUS_PAID,
  STATUS_THREE,
  tapShownStart,
} from "./data-table-filter-suite-fixture";
import "./mount";

// Ports of React Fuse's chip strip press cases from `data-table-filter.browser.test.tsx`, on the
// same orders: a press or tap on a segment at the strip's end, or on one whose neighbor's draft
// applies as the press blurs its editor, lands on the segment it began on, a press that slides off
// Remove removes nothing, and the strip scrolls into view a segment that focus reaches and a chip
// whose editor code opens. React Fuse's cases that attach the consumer's own pointer
// handlers to the Value have no port: the Effect UI Value part takes no handlers.

/** Restores the suites' viewport after a test that resizes it. */
const restoreViewport = () => {
  onTestFinished(async () => {
    await page.viewport(414, 896);
  });
};

/** Mounts Customer then Amount, sized so Amount's `peeking` segment shows only its start. */
const mountAmountPeeking = async (peeking?: () => HTMLElement) => {
  restoreViewport();
  mountSuiteOrders({ initial: PEEKING_FILTERS });
  await expect.element(page.getByRole("button", { name: "500", exact: true })).toBeInTheDocument();
  return sizeAmountPeeking(peeking);
};

const AMOUNT_WIDE = {
  id: "amount",
  value: { kind: "number", operator: "isGreaterThan", values: [1234567890] },
} as const;

/** Mounts Amount, Customer and `after`, and types `typed` into Amount's editor, a draft that widens Amount. */
const draftWiderAmount = async (typed = "1234567890", after: ReadonlyArray<unknown> = []) => {
  restoreViewport();
  mountSuiteOrders({ initial: [...AMOUNT_OVER_500, ...CUSTOMER_NORD, ...after] });
  await page.viewport(1024, 896);
  await userEvent.click(roleNamed("button", "500"));
  await finishMotion();
  await userEvent.fill(roleNamed("textbox", "Amount"), typed);
};

/** Drags one finger down from `at` in six 20px steps, then lifts it. */
const dragDown = async (screen: Touchscreen, at: Finger) => {
  await screen.place([at]);
  for (const step of [1, 2, 3, 4, 5, 6]) {
    await screen.move([{ x: at.x, y: at.y + step * 20 }]);
  }
  await screen.lift();
};

describe("DataTableFilter strip presses", () => {
  it("opens the list of a partly hidden chip's pressed Operator", async () => {
    const { segment: operator } = await mountAmountPeeking(() => roleNamed("combobox", "Amount operator"));
    await pressShownStart(operator, () => nextFrames(3));
    await finishMotion();
    await expect.element(page.getByRole("listbox")).toBeVisible();
    expect(operator.getAttribute("aria-expanded")).toBe("true");
  });

  it("opens the popover for a pressed Value while the strip itself has focus", async () => {
    const { strip, segment: amountValue } = await mountAmountPeeking();
    strip.tabIndex = -1;
    strip.focus({ preventScroll: true });
    expect(document.activeElement).toBe(strip);
    await pressShownStart(amountValue, () => nextFrames(3));
    await finishMotion();
    expect(popoverOpen("Amount")).toBe(true);
    expect(insideStrip(strip, amountValue)).toBe(true);
  });

  it("moves from one chip to a partly hidden chip's pressed Value without drawing the popover left of the strip", async () => {
    const { strip, segment: amountValue } = await mountAmountPeeking();
    // Fake timeouts from here: the typing pause runs out only when the test moves the clock past it.
    useFakeTimeouts();
    const customerChip = roleNamed("group", "Customer filter");
    await clickHeld(roleNamed("button", "“nord”"));
    await finishMotion();
    const positioner = () =>
      document.querySelector('[data-slot="data-table-filter-value-content"]')?.parentElement ?? null;
    const left = () => positioner()?.getBoundingClientRect().left;
    const stripLeft = strip.getBoundingClientRect().left;
    const clamped = (at: number | undefined) => at === undefined || at < stripLeft - 0.5;
    expect(clamped(left())).toBe(false);
    // A draft the move settles widens Customer's chip, which pushes Amount's further out. The typing
    // pause has not run out, so the summary still shows the applied value.
    const customer = roleNamed("textbox", "Customer");
    if (!(customer instanceof HTMLInputElement)) throw new Error("expected the Customer input");
    await fillHeld(customer, "nordlys og fjellvind");
    expect(page.getByRole("button", { name: "“nord”", exact: true }).query()).not.toBeNull();

    let released = false;
    // Unit under test: the popover's drawn left edge on each frame of the move. Oracle: the strip's
    // start, since the popover lines up with its chip, which sits inside the strip at both ends. A
    // popover that followed Customer's chip out of the strip would draw left of it.
    const frames = recordFrames(left, () => clamped(left()) || (released && popoverOpen("Amount")));
    await pressShownStart(amountValue, () => nextFrames(3));
    released = true;
    await finishMotion();
    expect((await frames).filter(clamped)).toEqual([]);
    expect(roleNamed("button", "“nordlys og fjellvind”")).toBeTruthy();
    // The strip scrolled Amount's chip into view and Customer's out past its start.
    expect(customerChip.getBoundingClientRect().left).toBeLessThan(strip.getBoundingClientRect().left);
    expect(insideStrip(strip, amountValue)).toBe(true);
  });

  it.each([
    { segment: "Value", peeking: () => roleNamed("button", "500"), opened: () => popoverOpen("Amount") },
    {
      segment: "Operator",
      peeking: () => roleNamed("combobox", "Amount operator"),
      opened: () => page.getByRole("listbox").query() !== null,
    },
  ])("opens a partly hidden chip's tapped $segment", async ({ peeking, opened }) => {
    const { strip, segment } = await mountAmountPeeking(peeking);
    const scrollLeft = strip.scrollLeft;
    let scrollAtMouseUp = Number.NaN;
    document.addEventListener(
      "mouseup",
      () => {
        scrollAtMouseUp = strip.scrollLeft;
      },
      { capture: true, once: true }
    );
    await tapShownStart(segment);
    await finishMotion();
    expect({ opened: opened(), scrollAtMouseUp }).toEqual({ opened: true, scrollAtMouseUp: scrollLeft });
  });

  it.each([
    {
      gesture: "a two-finger tap with one finger outside the strip",
      peeking: () => roleNamed("button", "500"),
      end: "pointerup",
      focusIn: "afterwards",
      run: async (screen: Touchscreen, at: Finger, strip: Element) => {
        await screen.place([at]);
        await screen.place([{ x: 20, y: strip.getBoundingClientRect().bottom + 200 }]);
        await screen.lift();
      },
    },
    {
      gesture: "a vertical drag on an Operator in a strip that pans only sideways",
      peeking: () => roleNamed("combobox", "Amount operator"),
      end: "pointerup",
      focusIn: "touchend",
      run: async (screen: Touchscreen, at: Finger, strip: HTMLElement) => {
        // Chromium cancels a touch whose drag pans, so the strip allows no vertical pan.
        strip.style.touchAction = "pan-x";
        await dragDown(screen, at);
      },
    },
    {
      gesture: "a vertical drag on a Value that the browser cancels to pan",
      peeking: () => roleNamed("button", "500"),
      end: "pointercancel",
      focusIn: "pointercancel",
      run: dragDown,
    },
  ])("scrolls a segment into view on a focus as $gesture ends", async ({ peeking, end, focusIn, run }) => {
    const { strip, segment } = await mountAmountPeeking(peeking);
    const at = shownStart(segment);
    let pressing: number | undefined;
    const ends: Array<string> = [];
    segment.addEventListener("pointerdown", (event) => {
      pressing = event.pointerId;
    });
    // With `preventScroll`, only the strip's own scroll can bring the segment into view.
    let focusedBefore = false;
    const restore = () => {
      focusedBefore = document.activeElement === segment;
      segment.focus({ preventScroll: true });
    };
    const onEnd = (event: PointerEvent) => {
      if (event.pointerId !== pressing) return;
      ends.push(event.type);
      if (event.type === focusIn) restore();
    };
    const onTouchEnd = (event: TouchEvent) => {
      if (event.touches.length === 0 && focusIn === "touchend") restore();
    };
    document.addEventListener("pointerup", onEnd);
    document.addEventListener("pointercancel", onEnd);
    document.addEventListener("touchend", onTouchEnd);
    onTestFinished(() => {
      document.removeEventListener("pointerup", onEnd);
      document.removeEventListener("pointercancel", onEnd);
      document.removeEventListener("touchend", onTouchEnd);
    });
    const pressEndListeners = await watchPressEndListeners();
    await withTouchscreen((screen) => run(screen, at, strip));
    const leftListeners = await pressEndListeners();
    if (focusIn === "afterwards") restore();
    expect({
      ends,
      focusedBefore,
      focused: document.activeElement === segment,
      visible: insideStrip(strip, segment),
      pressEndListeners: leftListeners,
    }).toEqual({ ends: [end], focusedBefore: false, focused: true, visible: true, pressEndListeners: 0 });
  });

  it("leaves the strip where it is when a press on the open chip's Value closes the popover", async () => {
    const { strip } = await mountAmountPeeking();
    const customerValue = roleNamed("button", "“nord”");
    await userEvent.click(customerValue);
    await finishMotion();
    strip.scrollLeft = 35;
    expect(roleNamed("group", "Customer filter").getBoundingClientRect().left).toBeLessThan(
      strip.getBoundingClientRect().left
    );
    expect(insideStrip(strip, customerValue)).toBe(true);

    await userEvent.click(customerValue);
    await finishMotion();
    expect({ open: popoverOpen("Customer"), scrollLeft: strip.scrollLeft }).toEqual({
      open: false,
      scrollLeft: 35,
    });
  });

  it("reveals the open chip's Value again when code asks for the field already open", async () => {
    const { strip, segment: amountValue } = await mountAmountPeeking();
    editFromCode("amount");
    await expect.poll(() => popoverOpen("Amount")).toBe(true);
    await finishMotion();
    strip.scrollLeft = 0;
    expect(insideStrip(strip, amountValue)).toBe(false);

    editFromCode("amount");
    await expect.poll(() => insideStrip(strip, amountValue)).toBe(true);
    expect(popoverOpen("Amount")).toBe(true);
  });

  it("reveals the pressed Value of a chip wider than the strip", async () => {
    restoreViewport();
    mountSuiteOrders({
      initial: [
        ...AMOUNT_OVER_500,
        {
          id: "customer",
          value: {
            kind: "text",
            operator: "contains",
            values: ["nordlys og fjellvind og havbris i nord og sør"],
          },
        },
      ],
    });
    await page.viewport(360, 896);
    const strip = chipStrip();
    const customerChip = page.getByRole("group", { name: "Customer filter" });
    const customerValue = customerChip.getByRole("button").first().element();
    strip.scrollLeft = customerValue.getBoundingClientRect().left - strip.getBoundingClientRect().right + 30;
    expect(customerChip.element().getBoundingClientRect().width).toBeGreaterThan(strip.clientWidth);
    expect(insideStrip(strip, customerValue)).toBe(false);

    await pressShownStart(customerValue);
    await finishMotion();
    expect(popoverOpen("Customer")).toBe(true);
    expect(insideStrip(strip, customerValue)).toBe(true);
  });

  it.each([
    {
      segment: "Operator",
      input: "mouse",
      press: () => roleNamed("combobox", "Customer operator"),
      landed: () => page.getByRole("listbox").query() !== null,
    },
    ...(["mouse", "touch"] as const).flatMap((input) => [
      {
        segment: "Value",
        input,
        press: () => roleNamed("button", "“nord”"),
        landed: () => popoverOpen("Customer"),
      },
      {
        segment: "Remove",
        input,
        press: () => roleNamed("button", "Remove Customer filter"),
        landed: () => page.getByRole("group", { name: "Customer filter" }).query() === null,
      },
    ]),
  ])(
    "A $input press on Customer's $segment lands when applying Amount's draft widens Amount",
    async ({ input, press, landed }) => {
      await draftWiderAmount();
      expect(insideStrip(chipStrip(), press())).toBe(true);

      const appliedWhileDown: Array<unknown> = [];
      await (input === "mouse"
        ? pressShownStart(press(), async () => {
            await nextFrames(3);
            appliedWhileDown.push(columnFilters());
          })
        : tapShownStart(press()));
      await nextFrames(2);
      const amountChip = roleNamed("group", "Amount filter");
      const amountWhole = amountChip.scrollWidth <= amountChip.clientWidth;
      await finishMotion();
      await pollFrames(
        () => ({
          landed: landed(),
          amount: page.getByRole("button", { name: "1,234,567,890" }).query() !== null,
          amountWhole,
          appliedWhileDown,
        }),
        {
          landed: true,
          amount: true,
          amountWhole: true,
          appliedWhileDown: input === "mouse" ? [[AMOUNT_WIDE, ...CUSTOMER_NORD]] : [],
        }
      );
    }
  );

  // The test reads where the tap's click lands as it dispatches, not whether Customer's popover is
  // open after it: the kit can deliver the close that `strip.click()` brings Amount's popover after
  // the tap's click opens Customer, as the module's compatibility record says.
  it("A tap on Customer's Value lands when its pointerup handler clicks the strip as Amount widens", async () => {
    await draftWiderAmount();
    const customerValue = roleNamed("button", "“nord”");
    const strip = chipStrip();
    customerValue.addEventListener("pointerup", () => {
      strip.click();
    });
    const trustedClicks: Array<EventTarget | null> = [];
    const onClick = (event: MouseEvent) => {
      if (event.isTrusted) trustedClicks.push(event.target);
    };
    document.addEventListener("click", onClick, true);
    onTestFinished(() => {
      document.removeEventListener("click", onClick, true);
    });

    await tapShownStart(customerValue);
    await finishMotion();
    expect({
      landed: trustedClicks,
      amount: page.getByRole("button", { name: "1,234,567,890" }).query() !== null,
    }).toEqual({ landed: [customerValue], amount: true });
  });

  it("reveals Status's Value for code's edit during a touch on Customer that holds Amount's width", async () => {
    await draftWiderAmount("1234567890123", STATUS_THREE);
    const strip = chipStrip();
    await page.viewport(window.innerWidth - 120, 896);
    const at = shownStart(roleNamed("button", "“nord”"));

    await withTouchscreen(async (screen) => {
      await screen.place([at]);
      await nextFrames(2);
      editFromCode("status");
      await nextFrames(2);
      for (const step of [1, 2, 3, 4, 5, 6]) {
        await screen.move([{ x: at.x, y: at.y + step * 20 }]);
      }
      await screen.lift();
    });
    await finishMotion();
    expect(popoverOpen("Status")).toBe(true);
    expect(insideStrip(strip, roleNamed("button", "Paid, Pending +1"))).toBe(true);
  });

  it("A press on Customer's Value lands when a date field's blur widens Created", async () => {
    restoreViewport();
    mountSuiteOrders({
      initial: [
        {
          id: "created",
          value: { kind: "date", operator: "isBetween", values: ["2026-01-31", "2026-01-31"] },
        },
        ...CUSTOMER_NORD,
      ],
    });
    await page.viewport(1024, 896);
    await userEvent.click(roleNamed("button", "Jan 31, 2026"));
    await finishMotion();
    await userEvent.fill(roleNamed("textbox", "To"), "2026-02-28");

    const appliedWhileDown: Array<unknown> = [];
    await pressShownStart(roleNamed("button", "“nord”"), async () => {
      await nextFrames(3);
      appliedWhileDown.push(columnFilters());
    });
    await finishMotion();
    await pollFrames(() => ({ opened: popoverOpen("Customer"), appliedWhileDown }), {
      opened: true,
      appliedWhileDown: [
        [
          {
            id: "created",
            value: { kind: "date", operator: "isBetween", values: ["2026-01-31", "2026-02-28"] },
          },
          ...CUSTOMER_NORD,
        ],
      ],
    });
  });

  it("lands a press on Customer's Value when Amount's draft shrinks Amount on a strip scrolled to its end", async () => {
    onTestFinished(async () => {
      await page.viewport(414, 896);
    });
    mountSuiteOrders({ initial: [...CUSTOMER_NORD, AMOUNT_WIDE] });
    await expect
      .element(page.getByRole("button", { name: "1,234,567,890", exact: true }))
      .toBeInTheDocument();
    const strip = chipStrip();
    // Widens the page until the strip hides 30px of its chips, so Customer's Value stays in view.
    await page.viewport(window.innerWidth + strip.scrollWidth - strip.clientWidth - 30, 896);
    await userEvent.click(roleNamed("button", "1,234,567,890"));
    await userEvent.fill(roleNamed("textbox", "Amount"), "5");
    strip.scrollLeft = strip.scrollWidth;
    const scrolled = strip.scrollLeft;
    const customerValue = roleNamed("button", "“nord”");
    expect(scrolled).toBeGreaterThan(0);
    expect(insideStrip(strip, customerValue)).toBe(true);

    const box = customerValue.getBoundingClientRect();
    await commands.movePointerTo(box.left + 4, box.top + box.height / 2);
    const scrolledWhileDown = await whilePointerPressed(async () => {
      await nextFrames(3);
      return strip.scrollLeft;
    });
    await expect.poll(() => popoverOpen("Customer")).toBe(true);
    expect({
      amount: page.getByRole("button", { name: "5", exact: true }).query() !== null,
      scrolledWhileDown,
    }).toEqual({ amount: true, scrolledWhileDown: scrolled });
  });

  it("drops the typed text of a press on Remove that slides off before its click, and keeps every filter", async () => {
    // Fake timeouts: the typing pause runs out only when the test moves the clock past it.
    useFakeTimeouts();
    mountSuiteOrders({ initial: [...CUSTOMER_NORD, ...STATUS_PAID] });
    await clickHeld(roleNamed("button", "“nord”"));
    await pollFrames(() => focusIs("textbox", "Customer"), true);
    const customer = roleNamed("textbox", "Customer");
    if (!(customer instanceof HTMLInputElement)) throw new Error("expected the Customer input");
    await fillHeld(customer, "aurora");
    const remove = roleNamed("button", "Remove Customer filter").getBoundingClientRect();
    await commands.movePointerTo(remove.left + remove.width / 2, remove.top + remove.height / 2);
    await whilePointerPressed(async () => {
      const after = roleNamed("button", "After the bar").getBoundingClientRect();
      await commands.movePointerTo(after.left + 2, after.top + 2);
    });
    await pollFrames(() => popoverOpen("Customer"), false);
    // Past the typing pause too.
    await vi.advanceTimersByTimeAsync(400);
    expect(columnFilters()).toEqual([...CUSTOMER_NORD, ...STATUS_PAID]);
  });

  it("reveals the chip whose editor code opens, when the strip hides it", async () => {
    onTestFinished(async () => {
      await page.viewport(414, 896);
    });
    await page.viewport(360, 896);
    mountSuiteOrders({
      initial: [
        ...STATUS_THREE,
        ...CUSTOMER_NORD,
        { id: "amount", value: { kind: "number", operator: "isBetween", values: [120, 950] } },
      ],
    });
    const strip = chipStrip();
    const amount = roleNamed("group", "Amount filter");
    expect(insideStrip(strip, amount)).toBe(false);
    editFromCode("amount");
    await expect.poll(() => popoverOpen("Amount")).toBe(true);
    await expect.poll(() => insideStrip(strip, amount)).toBe(true);
  });
});
