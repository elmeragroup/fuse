/**
 * Unit under test: the marks `watchToastOverflow` writes on a toast's content, through
 * `toastOverflowMarks` and the watch's stop. Oracle: the attributes a consumer set on the content
 * before the watch started, which must read the same after every fit, overflow and stop, and the
 * three attributes the ticket names for an overflowing content that had none of its own.
 */
import { describe, expect, it } from "vitest";

import { toastOverflowMarks, watchToastOverflow } from "./toast-overflow";

/** The parts of a content element the watch touches with no window to measure in. */
type FakeElement = Pick<
  HTMLElement,
  "hasAttribute" | "setAttribute" | "removeAttribute" | "toggleAttribute"
> & {
  readonly ownerDocument: Pick<Document, "defaultView">;
};

/** A content element reduced to its attributes, as the marks read and write them. */
function fakeContent(initial: Record<string, string>) {
  const attributes = new Map(Object.entries(initial));
  const element: FakeElement = {
    hasAttribute: (name: string) => attributes.has(name),
    setAttribute: (name: string, value: string) => {
      attributes.set(name, value);
    },
    removeAttribute: (name: string) => {
      attributes.delete(name);
    },
    toggleAttribute: (name: string, force?: boolean) => {
      const on = force ?? !attributes.has(name);
      if (on) attributes.set(name, "");
      else attributes.delete(name);
      return on;
    },
    // An environment with no window, so the watch has no observers and only its stop runs.
    ownerDocument: { defaultView: null },
  };
  return { element, read: () => Object.fromEntries(attributes) };
}

describe("toastOverflowMarks", () => {
  it("marks a content with none of its own while it overflows and clears every mark once it fits", () => {
    const content = fakeContent({ class: "c" });
    const marks = toastOverflowMarks(content.element, "data-swipe-ignore");
    marks.write(true);
    expect(content.read()).toEqual({
      class: "c",
      "data-scrolls": "",
      "data-swipe-ignore": "",
      tabindex: "0",
    });
    marks.write(false);
    expect(content.read()).toEqual({ class: "c" });
  });

  for (const swipeIgnore of ["data-base-ui-swipe-ignore", "data-swipe-ignore"]) {
    it(`keeps a consumer's ${swipeIgnore} through a fit, an overflow, a return to fitting and the clear`, () => {
      const own = { [swipeIgnore]: "", tabindex: "-1" };
      const content = fakeContent(own);
      const marks = toastOverflowMarks(content.element, swipeIgnore);
      marks.write(false);
      expect(content.read(), "fits").toEqual(own);
      marks.write(true);
      expect(content.read(), "overflows").toEqual({ ...own, "data-scrolls": "" });
      marks.write(false);
      expect(content.read(), "fits again").toEqual(own);
      marks.write(true);
      marks.clear();
      expect(content.read(), "cleared").toEqual(own);
    });
  }
});

describe("watchToastOverflow", () => {
  it("leaves a consumer's swipe exclusion on the content when it stops", () => {
    const content = fakeContent({ "data-base-ui-swipe-ignore": "" });
    // SAFETY: the watch reads `ownerDocument.defaultView` and, with no window, touches only the
    // attributes the fake holds.
    const stop = watchToastOverflow(content.element as HTMLElement, "data-base-ui-swipe-ignore");
    stop();
    expect(content.read()).toEqual({ "data-base-ui-swipe-ignore": "" });
  });
});
