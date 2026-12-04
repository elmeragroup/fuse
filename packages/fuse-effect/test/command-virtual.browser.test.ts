import * as Schema from "effect/Schema";
import * as BrowserHost from "effect/ui/html/BrowserHost";
import * as Html from "effect/ui/html/Html";
import * as UiSchema from "effect/ui/UiSchema";
import { beforeEach, describe, expect, it, onTestFinished } from "vitest";
import { commands, page, userEvent } from "vitest/browser";

import { nextFrames } from "../../fuse/test/animation-frames.ts";
import "../dist/styles.css";
import "../dist/themes.css";
import { Command } from "../src/command";
import { CommandVirtualList } from "../src/command-virtual";
import { mountEffect } from "./mount";

// The touch tap from `test/touch-commands.ts`.
declare module "vitest/browser" {
  // oxlint-disable-next-line typescript/consistent-type-definitions -- Vitest registers custom commands by interface declaration merging; a type alias cannot augment.
  interface BrowserCommands {
    touchTap: (x: number, y: number) => Promise<void>;
  }
}

// Expectations come from React Fuse's command-virtual.browser.test.tsx: a window of rows in
// Command.List's listbox, each placed in the full list; ArrowUp wrapping to the last row, which
// scrolls into view and runs on Enter; Enter running the highlighted row after the wheel moved it out
// of view; typing scrolling back to the first match; a page's search virtualized; and a scroll
// rendering a bounded window.

const METER_POINTS = Array.from({ length: 1000 }, (_, index) => {
  const label = `Meter point ${String(index + 1).padStart(4, "0")}`;
  return { value: label, label };
});

const AppMessage = UiSchema.TaggedEnum({ Typed: { value: Schema.String }, Ran: { value: Schema.String } });

const App = Html.component({
  name: "VirtualApp",
  props: Schema.Struct({ hover: Schema.Boolean, paged: Schema.Boolean }),
  model: Schema.Struct({ query: Schema.String, ran: Schema.Array(Schema.String) }),
  message: AppMessage,
}).make({
  init: () => ({ query: "", ran: [] }),
  update: {
    Typed: ($, { value }) => $.evolve({ query: () => value }),
    Ran: ($, { value }) => $.evolve({ ran: (ran) => [...ran, value] }),
  },
  view: (h, model) => {
    const onEmit = {
      Updated: ({ value }: { readonly value: string }) => AppMessage.Typed({ value }),
      Picked: ({ value }: { readonly value: string }) => AppMessage.Ran({ value }),
    };
    const ran = h.output.attr("aria-label", "Ran").children(model.ran.join(","));
    return h.div.children(
      h.props.paged
        ? Command(h, {
            props: {
              value: model.query,
              items: METER_POINTS,
              virtualized: true,
              highlightItemOnHover: h.props.hover,
              pages: ["home", "meters"],
              pageLabel: "Meter points",
            },
            onEmit: { ...onEmit, Pushed: () => undefined, Popped: () => undefined },
            view: (command) =>
              h.div.children(
                command.searchInput(),
                CommandVirtualList(h, {
                  command,
                  row: (item) => command.item({ element: h.div, value: item.value }).children(item.label),
                })
              ),
          })
        : Command(h, {
            props: {
              value: model.query,
              items: METER_POINTS,
              virtualized: true,
              highlightItemOnHover: h.props.hover,
              label: "Meter points",
            },
            onEmit,
            view: (command) =>
              h.div.children(
                command.searchInput(),
                CommandVirtualList(h, {
                  command,
                  row: (item) => command.item({ element: h.div, value: item.value }).children(item.label),
                })
              ),
          }),
      ran
    );
  },
});

const mount = (props: { readonly hover?: boolean; readonly paged?: boolean } = {}) =>
  mountEffect((container, key) =>
    BrowserHost.mount(App, { hover: props.hover ?? true, paged: props.paged ?? false }, container, { key })
  );

const input = () => page.getByRole("combobox", { name: "Meter points", exact: true });

const listbox = (): HTMLElement => {
  const element = page.getByRole("listbox").element();
  if (!(element instanceof HTMLElement)) throw new Error("expected the listbox");
  return element;
};

const highlightedText = (): string | null =>
  page
    .getByRole("option")
    .elements()
    .find((option) => option.hasAttribute("data-highlighted"))?.textContent ?? null;

const option = (name: string) => page.getByRole("option", { name, exact: true });

/** Whether the element's box lies wholly inside the list's scrollport. */
const isInView = (element: Element): boolean => {
  const list = listbox().getBoundingClientRect();
  const row = element.getBoundingClientRect();
  return row.top >= list.top - 0.5 && row.bottom <= list.bottom + 0.5;
};

const ranText = () => page.getByRole("status", { name: "Ran" }).element().textContent;

/** Focuses the input and waits for the first match's highlight. */
const focusInput = async (): Promise<void> => {
  input().element().focus();
  await expect.poll(highlightedText).toBe("Meter point 0001");
};

/** Highlights the third row with the arrows, then wheels the list far past it. */
const highlightThirdRowAndWheelAway = async (): Promise<void> => {
  await userEvent.keyboard("{ArrowDown}{ArrowDown}");
  await expect.poll(highlightedText).toBe("Meter point 0003");
  await userEvent.wheel(listbox(), { delta: { y: 4000 } });
  await expect.poll(() => listbox().scrollTop).toBeGreaterThan(2000);
};

declare module "vitest/browser" {
  // oxlint-disable-next-line typescript/consistent-type-definitions -- Vitest registers custom commands by interface declaration merging; a type alias cannot augment.
  interface BrowserCommands {
    /** Moves the pointer off the page, from `../../fuse/test/pointer-commands.ts`. */
    parkPointer: () => Promise<void>;
  }
}

// Each test starts with the pointer off the page. A pointer that an earlier test file left where a
// row is drawn would hover that row as the list mounts, and the row would take the highlight.
beforeEach(async () => {
  await commands.parkPointer();
});

describe("CommandVirtualList", () => {
  it("mounted inside a frame, starts observing its viewport and rows with no ResizeObserver loop", async () => {
    // The browser reports a loop as a window error event, which fails no test by itself.
    const loops: string[] = [];
    const listen = (event: ErrorEvent): void => {
      if (event.message.includes("ResizeObserver loop")) loops.push(event.message);
    };
    window.addEventListener("error", listen);
    const frame = () => new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
    try {
      // Mounted in a frame's callbacks, the list gets its first resize notification in that frame,
      // before the kit's forked first sync runs.
      await new Promise<void>((resolve) =>
        requestAnimationFrame(() => {
          mount();
          resolve();
        })
      );
      await focusInput();
      await frame();
      await frame();
    } finally {
      window.removeEventListener("error", listen);
    }
    expect(loops).toEqual([]);
  });

  it("renders a window of rows in the search's listbox, each placed in the full list", async () => {
    mount();
    await focusInput();
    expect(listbox().dataset.slot).toBe("command-list");
    await expect.element(input()).toHaveAttribute("aria-controls", listbox().id);
    const rows = page.getByRole("option").elements();
    expect(rows.length).toBeGreaterThan(0);
    expect(rows.length).toBeLessThan(60);
    expect(rows[0]?.getAttribute("aria-setsize")).toBe("1000");
    expect(rows[0]?.getAttribute("aria-posinset")).toBe("1");
  });

  it("keeps the first match highlighted under a resting pointer, and a move highlights the row under it", async () => {
    const first = mount();
    await focusInput();
    const box = option("Meter point 0002").element().getBoundingClientRect();
    await first.stop();
    const x = box.x + box.width / 2;
    const y = box.y + box.height / 2;
    await commands.movePointerTo(x, y);
    mount();
    await focusInput();
    // The browser sends the row its `pointerenter` when it takes `:hover`, a frame or so after layout.
    await expect.poll(() => option("Meter point 0002").element().matches(":hover")).toBe(true);
    await nextFrames(2);
    expect(highlightedText()).toBe("Meter point 0001");
    await commands.movePointerTo(x + 3, y);
    await expect.poll(highlightedText).toBe("Meter point 0002");
  });

  it("sends a row one pointerenter for moves inside it while hover highlights nothing", async () => {
    mount({ hover: false });
    await focusInput();
    const row = option("Meter point 0002").element();
    let enters = 0;
    row.addEventListener("pointerenter", () => {
      enters += 1;
    });
    const box = row.getBoundingClientRect();
    const y = box.y + box.height / 2;
    for (const x of [8, 16, 24, 32]) await commands.movePointerTo(box.x + x, y);
    await nextFrames(2);
    expect(highlightedText()).toBe("Meter point 0001");
    expect(enters).toBe(1);
  });

  it("keeps a resting mouse's row for its first move after a touch taps another row", async () => {
    const first = mount();
    await focusInput();
    const box = option("Meter point 0002").element().getBoundingClientRect();
    const tapped = option("Meter point 0004").element().getBoundingClientRect();
    await first.stop();
    const x = box.x + box.width / 2;
    const y = box.y + box.height / 2;
    await commands.movePointerTo(x, y);
    mount();
    await focusInput();
    await expect.poll(() => option("Meter point 0002").element().matches(":hover")).toBe(true);
    // The tap's own `pointerenter` on the other row proves the page saw a second, touch pointer.
    let touched = false;
    const listening = new AbortController();
    onTestFinished(() => listening.abort());
    document.addEventListener(
      "pointerenter",
      (event) => {
        if (event.pointerType === "touch") touched = true;
      },
      { capture: true, signal: listening.signal }
    );
    await commands.touchTap(tapped.x + tapped.width / 2, tapped.y + tapped.height / 2);
    await expect.poll(() => touched).toBe(true);
    await nextFrames(2);
    await commands.movePointerTo(x + 3, y);
    await expect.poll(highlightedText).toBe("Meter point 0002");
  });

  it("wraps ArrowUp from the first row to the last, scrolls it into view and runs it on Enter", async () => {
    mount();
    await focusInput();
    await userEvent.keyboard("{ArrowUp}");
    await expect.poll(highlightedText).toBe("Meter point 1000");
    await expect.poll(() => isInView(option("Meter point 1000").element())).toBe(true);
    await expect.element(option("Meter point 1000")).toHaveAttribute("aria-posinset", "1000");
    await userEvent.keyboard("{Enter}");
    await expect.poll(ranText).toBe("Meter point 1000");
  });

  it("runs the highlighted row on Enter after the wheel scrolls it out of view", async () => {
    // The wheel needs the pointer over the list, and a hovered row would take the highlight.
    mount({ hover: false });
    await focusInput();
    await highlightThirdRowAndWheelAway();
    await expect.poll(() => option("Meter point 0004").elements()).toEqual([]);
    await userEvent.keyboard("{Enter}");
    await expect.poll(ranText).toBe("Meter point 0003");
  });

  it("keeps the highlighted row mounted and named after the wheel scrolls it out of view", async () => {
    mount({ hover: false });
    await focusInput();
    await highlightThirdRowAndWheelAway();
    await expect.poll(() => option("Meter point 0004").elements()).toEqual([]);
    const highlighted = option("Meter point 0003").element();
    await expect.element(input()).toHaveAttribute("aria-activedescendant", highlighted.id);
  });

  it("adds no Tab stop on the listbox once its rows overflow", async () => {
    mount({ hover: false });
    await focusInput();
    await expect.poll(() => listbox().scrollHeight).toBeGreaterThan(listbox().clientHeight);
    await nextFrames(2);
    await userEvent.tab();
    expect(document.activeElement).not.toBe(listbox());
  });

  it("runs a row whose label the query spells in full, on Enter and on a click", async () => {
    mount({ hover: false });
    await focusInput();
    // The query equals the row's value, so the kit's pick changes no text.
    await userEvent.keyboard("Meter point 0003");
    await expect.poll(highlightedText).toBe("Meter point 0003");
    await userEvent.keyboard("{Enter}");
    await expect.poll(ranText).toBe("Meter point 0003");
    await userEvent.click(option("Meter point 0003"));
    await expect.poll(ranText).toBe("Meter point 0003,Meter point 0003");
  });

  it("scrolls back to the first match when typing moves the highlight", async () => {
    mount({ hover: false });
    await focusInput();
    await highlightThirdRowAndWheelAway();
    // "point 0" matches 999 rows, so the list stays long and the first match is far above.
    await userEvent.keyboard("point 0");
    await expect.poll(highlightedText).toBe("Meter point 0001");
    await expect.poll(() => isInView(option("Meter point 0001").element())).toBe(true);
  });

  it("virtualizes a page's search", async () => {
    mount({ hover: false, paged: true });
    await focusInput();
    expect(page.getByRole("option").elements().length).toBeLessThan(60);
    await userEvent.keyboard("{ArrowUp}");
    await expect.poll(() => isInView(option("Meter point 1000").element())).toBe(true);
  });

  it("keeps the rendered window bounded as the list scrolls", async () => {
    mount({ hover: false });
    await focusInput();
    await userEvent.wheel(listbox(), { delta: { y: 8000 } });
    await expect.poll(() => listbox().scrollTop).toBeGreaterThan(4000);
    // The first row stays mounted while it is highlighted, so the window is checked one row on.
    await expect.poll(() => option("Meter point 0002").elements()).toEqual([]);
    expect(page.getByRole("option").elements().length).toBeLessThan(60);
  });
});
