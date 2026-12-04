import * as Schema from "effect/Schema";
import * as BrowserHost from "effect/ui/html/BrowserHost";
import * as Html from "effect/ui/html/Html";
import * as UiSchema from "effect/ui/UiSchema";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { page, userEvent } from "vitest/browser";

import { nextFrames, pendingTimeout, pollFrames, useFakeTimeouts } from "../../fuse/test/animation-frames";
import { assertNoAxeViolations } from "../../fuse/test/axe.ts";
import { hoverHeld } from "../../fuse/test/clock-neutral-input";
import "../dist/styles.css";
import "../dist/themes.css";
import { Carousel } from "../src/carousel";
import { LocaleProvider, SupportedLocaleSchema } from "../src/locale-provider";
import { Popover } from "../src/popover";
import { mountEffect } from "./mount";

// Expectations come from React Fuse's carousel.browser.test.tsx and
// carousel-rotation.browser.test.tsx: the named region of slides named by their place, Previous and
// Next disabled at their ends and still focusable, each page change with its reason, the viewport's
// arrow keys, a field's arrow keys left to the field, slides out of view inert unless they hold
// focus, thumbnail indicators and the page count, the provider's locale, a consumer's own slide
// name, a consumer that keeps its page, and rotation that turns, pauses under hover and stops for
// keyboard focus, a control press and a late start with the pointer already over it.

/** The fixture's slide width, so page N starts N times `WIDTH` into the scroll range. */
const WIDTH = 240;

/** The autoplay delay the rotation fixtures set. */
const DELAY = 200;

const FixtureProps = Schema.Struct({
  count: Schema.Finite,
  /** Whether the consumer stores the page each `RequestedIndex` asks for. */
  follows: Schema.Boolean,
  thumbnails: Schema.Boolean,
  autoplay: Schema.Boolean,
  provider: Schema.NullOr(SupportedLocaleSchema),
  /** Slides that each hold a link named after the slide, or a field in the first. */
  content: Schema.Literals(["text", "links", "field", "named"]),
  /** Whether the third and fourth slides snap only while no ancestor sets `--late-snap: none`. */
  lateSnap: Schema.Boolean,
  /** Whether the first slide holds a Popover with a "Note" field, which "Open note" opens. */
  note: Schema.Boolean,
  /** Whether the first slide holds a custom element whose "Code" field is in an open shadow root. */
  shadow: Schema.Boolean,
});
type FixtureOptions = typeof FixtureProps.Type;

const DEFAULTS: FixtureOptions = {
  count: 4,
  follows: true,
  thumbnails: false,
  autoplay: false,
  provider: null,
  content: "text",
  lateSnap: false,
  note: false,
  shadow: false,
};

const Reason = Schema.Literals(["scroll", "previous", "next", "indicator", "autoplay"]);

const FixtureMessage = UiSchema.TaggedEnum({
  Requested: { index: Schema.Finite, reason: Reason },
  Jumped: { index: Schema.Finite },
  StartedAutoplay: {},
  ChangedNote: { open: Schema.Boolean },
});

/** A custom form control whose field lives in an open shadow root. */
const CODE_FIELD = "fuse-effect-test-code-field";

if (customElements.get(CODE_FIELD) === undefined) {
  customElements.define(
    CODE_FIELD,
    class extends HTMLElement {
      connectedCallback(): void {
        if (this.shadowRoot === null) {
          const field = document.createElement("input");
          field.setAttribute("aria-label", "Code");
          this.attachShadow({ mode: "open" }).append(field);
        }
      }
    }
  );
}

const CodeField = Html.customElement({ tag: CODE_FIELD });

const SLIDE_NAMES = ["First", "Second", "Third", "Fourth", "Fifth", "Sixth"];
const COLORS = ["Red", "Green", "Blue", "Gold"];

const Fixture = Html.component({
  name: "CarouselFixture",
  props: FixtureProps,
  model: Schema.Struct({
    index: Schema.Finite,
    autoplay: Schema.Boolean,
    noteOpen: Schema.Boolean,
    reports: Schema.Array(Schema.Tuple([Schema.Finite, Reason])),
  }),
  message: FixtureMessage,
}).make({
  init: ({ props }) => ({ index: 0, autoplay: props.autoplay, noteOpen: false, reports: [] }),
  update: {
    Requested: ($, { index, reason }) =>
      $.evolve({
        index: $.props.follows ? index : $.model.index,
        reports: (reports) => [...reports, [index, reason] as const],
      }),
    Jumped: ($, { index }) => $.evolve({ index }),
    StartedAutoplay: ($) => $.evolve({ autoplay: true }),
    ChangedNote: ($, { open }) => $.evolve({ noteOpen: open }),
  },
  view: (h, model) => {
    const p = h.props;
    const slideContent = (place: number) => {
      const name = SLIDE_NAMES[place] ?? String(place);
      if (p.content === "links") return h.a.attr("href", "#offer").children(`${name} offer`);
      if (p.shadow && place === 0) return CodeField(h);
      if (p.note && place === 0)
        return Popover(h, {
          props: { open: model.noteOpen },
          onEmit: {
            RequestedOpen: () => FixtureMessage.ChangedNote({ open: true }),
            RequestedClose: () => FixtureMessage.ChangedNote({ open: false }),
            Settled: () => undefined,
          },
          view: (parts) =>
            h.div.children(
              parts.trigger({ element: h.button }).children("Details"),
              parts.content({}, h.input.attr("aria-label", "Note"))
            ),
        });
      if (p.content === "field" && place === 0)
        return h.input.attrs({ "aria-label": "Postcode", value: "0150" });
      return h.div.attr("style", "height:80px").children(`Slide body ${String(place + 1)}`);
    };
    const carousel = Carousel(h, {
      label: "Offers",
      props: { index: model.index, autoplay: model.autoplay ? { delay: DELAY } : undefined },
      onEmit: { RequestedIndex: ({ index, reason }) => FixtureMessage.Requested({ index, reason }) },
      view: (parts) =>
        parts
          .root(h.div.attr("style", `width:${String(WIDTH)}px`))
          .children(
            parts
              .controls(h.div)
              .children(
                model.autoplay ? parts.autoplay({ element: h.button }) : null,
                parts.previous({ element: h.button }),
                p.thumbnails
                  ? parts
                      .indicators(h.div)
                      .children(
                        COLORS.slice(0, p.count).map((color, index) =>
                          parts.indicator({ element: h.button.key(color), index }).children(color)
                        )
                      )
                  : parts.indicators(h.div),
                parts.next({ element: h.button })
              ),
            parts
              .viewport(h.div)
              .children(
                Array.from({ length: p.count }, (_, place) =>
                  parts
                    .slide(
                      p.content === "named" && place === 0
                        ? h.div.key(String(place)).attr("aria-label", "Welcome")
                        : p.lateSnap && place >= 2
                          ? h.div
                              .key(String(place))
                              .attr("style", "scroll-snap-align: var(--late-snap, start)")
                          : h.div.key(String(place))
                    )
                    .children(slideContent(place))
                )
              ),
            p.thumbnails
              ? h.div.children(
                  parts.status(h.div),
                  h.p.children(`Page ${String(parts.index + 1)} of ${String(parts.pageCount)}`)
                )
              : null
          ),
    });
    return h.div.children(
      h.button
        .attr("type", "button")
        .on("click", FixtureMessage.Jumped({ index: 3 }))
        .children("Jump to last"),
      h.button.attr("type", "button").on("click", FixtureMessage.StartedAutoplay()).children("Outside"),
      p.note
        ? h.button
            .attr("type", "button")
            .on("click", FixtureMessage.ChangedNote({ open: true }))
            .children("Open note")
        : null,
      p.provider === null
        ? carousel
        : LocaleProvider(h, { props: { locale: p.provider }, view: () => carousel }),
      h.output.attr("aria-label", "Reports").children(JSON.stringify(model.reports))
    );
  },
});

const mount = (options: Partial<FixtureOptions> = {}) =>
  mountEffect((container, key) =>
    BrowserHost.mount(Fixture, { ...DEFAULTS, ...options }, container, { key })
  );

const named = (role: Parameters<typeof page.getByRole>[0], name: string): HTMLElement => {
  const element = page.getByRole(role, { name, exact: true }).element();
  if (!(element instanceof HTMLElement)) throw new Error(`expected ${role} ${name}`);
  return element;
};

const viewportOf = (): HTMLElement => {
  const viewport = named("region", "Offers").querySelector("[tabindex='0'][aria-live]");
  if (!(viewport instanceof HTMLElement)) throw new Error("expected the carousel's focusable viewport");
  return viewport;
};

const indicators = (name = "Choose slide to display"): HTMLElement[] => [
  ...named("group", name).querySelectorAll<HTMLElement>("button"),
];

const currentIndicator = (): number =>
  indicators().findIndex((button) => button.getAttribute("aria-disabled") === "true");

const settledOn = (viewport: HTMLElement, left: number) =>
  pollFrames(() => Math.round(viewport.scrollLeft), left, 180);

/** The consumer's record of every `RequestedIndex`, as `[index, reason]` pairs in JSON. */
const reports = (): string | null => named("status", "Reports").textContent;

describe("Carousel roles and controls", () => {
  it("is a named carousel region of slides named by their place, and passes axe", async () => {
    const { host } = mount();
    await expect.element(page.getByRole("group", { name: "1 of 4", exact: true })).toBeInTheDocument();
    expect(named("region", "Offers").getAttribute("aria-roledescription")).toBe("carousel");
    for (const name of ["1 of 4", "2 of 4", "3 of 4", "4 of 4"]) {
      expect(named("group", name).getAttribute("aria-roledescription")).toBe("slide");
      expect(named("group", name).getAttribute("data-slot")).toBe("carousel-slide");
    }
    await assertNoAxeViolations(host);
  });

  it("disables Previous on the first page and Next on the last, keeping focus on Next", async () => {
    mount({ count: 3 });
    await pollFrames(() => indicators().length, 3);
    const viewport = viewportOf();
    const previous = named("button", "Previous slide");
    const next = named("button", "Next slide");
    expect(previous.getAttribute("aria-disabled")).toBe("true");

    await userEvent.click(next);
    await settledOn(viewport, WIDTH);
    await userEvent.click(next);
    await settledOn(viewport, 2 * WIDTH);
    expect(next.getAttribute("aria-disabled")).toBe("true");
    expect(previous.getAttribute("aria-disabled")).not.toBe("true");
    // Playwright will not click an aria-disabled button, so the click is the element's own.
    next.click();
    await nextFrames(2);
    await settledOn(viewport, 2 * WIDTH);
    expect(document.activeElement).toBe(next);
    expect(reports()).toBe(
      JSON.stringify([
        [1, "next"],
        [2, "next"],
      ])
    );
  });

  it("reports each change with its reason and scrolls to an index the consumer sets", async () => {
    mount();
    await pollFrames(() => indicators().length, 4);
    const viewport = viewportOf();

    await userEvent.click(named("button", "Next slide"));
    await settledOn(viewport, WIDTH);
    await userEvent.click(named("button", "Slide 3 of 4"));
    await settledOn(viewport, 2 * WIDTH);
    expect(named("button", "Slide 3 of 4").getAttribute("aria-disabled")).toBe("true");
    expect(named("button", "Slide 3 of 4").hasAttribute("data-current")).toBe(true);
    await userEvent.click(named("button", "Previous slide"));
    await settledOn(viewport, WIDTH);
    viewport.scrollTo({ left: 0, behavior: "instant" });
    await pollFrames(currentIndicator, 0);
    expect(reports()).toBe(
      JSON.stringify([
        [1, "next"],
        [2, "indicator"],
        [1, "previous"],
        [0, "scroll"],
      ])
    );

    await userEvent.click(named("button", "Jump to last"));
    await settledOn(viewport, 3 * WIDTH);
    expect(currentIndicator()).toBe(3);
  });

  it("resolves a press against the pages as they are after a layout change nothing reported", async () => {
    const { host } = mount({ lateSnap: true });
    await pollFrames(() => indicators().length, 4);
    // An inherited property stops the last two slides snapping, so two pages remain, at 0 and 240px.
    // The change is outside the viewport and resizes nothing, so no observer reports it.
    host.style.setProperty("--late-snap", "none");
    await nextFrames(2);
    expect(indicators()).toHaveLength(4);
    // The fourth indicator names a page the viewport no longer has, so the press clamps to the last
    // page there is, as React Fuse's Root measures before it resolves a press.
    await userEvent.click(named("button", "Slide 4 of 4"));
    await pollFrames(currentIndicator, 1);
    expect(indicators()).toHaveLength(2);
    expect(reports()).toBe(JSON.stringify([[1, "indicator"]]));
    await settledOn(viewportOf(), WIDTH);
  });

  it("scrolls back to its page when the consumer keeps it", async () => {
    mount({ follows: false });
    await pollFrames(() => indicators().length, 4);
    const viewport = viewportOf();
    viewport.scrollTo({ left: 2 * WIDTH, behavior: "instant" });
    await pollFrames(() => reports() !== "[]", true);
    expect(reports()).toBe(JSON.stringify([[2, "scroll"]]));
    await settledOn(viewport, 0);
    expect(currentIndicator()).toBe(0);
  });
});

describe("Carousel keyboard and focus", () => {
  it("scrolls one page per arrow key once the viewport has focus", async () => {
    mount();
    await pollFrames(() => indicators().length, 4);
    const viewport = viewportOf();
    viewport.focus();
    await userEvent.keyboard("{ArrowRight}");
    await pollFrames(currentIndicator, 1, 180);
    await settledOn(viewport, WIDTH);
  });

  it("leaves a field's arrow keys to the field", async () => {
    mount({ count: 2, content: "field" });
    await expect.element(page.getByRole("textbox", { name: "Postcode" })).toBeInTheDocument();
    const field = named("textbox", "Postcode");
    await userEvent.click(field);
    await userEvent.keyboard("{End}{ArrowLeft}{ArrowLeft}{ArrowRight}");
    expect(field instanceof HTMLInputElement ? field.selectionStart : null).toBe(3);
    expect(viewportOf().scrollLeft).toBe(0);
  });

  it("keeps slides out of view inert, and the ones in view or holding focus reachable", async () => {
    mount({ count: 3, content: "links" });
    await expect.element(page.getByRole("group", { name: "3 of 3", exact: true })).toBeInTheDocument();
    const inert = () =>
      ["1 of 3", "2 of 3", "3 of 3"].map((name) => named("group", name).hasAttribute("inert"));
    await pollFrames(inert, [false, true, true]);

    // A slide that holds focus stays reachable while it scrolls out, and turns inert once focus
    // leaves it.
    named("link", "First offer").focus();
    viewportOf().scrollTo({ left: WIDTH, behavior: "instant" });
    await pollFrames(inert, [false, false, true]);
    expect(document.activeElement).toBe(named("link", "First offer"));
    named("button", "Next slide").focus();
    await pollFrames(inert, [true, false, true]);
  });
});

describe("Carousel custom parts", () => {
  it("lets a consumer draw thumbnails as indicators and read the state from the parts", async () => {
    mount({ count: 3, thumbnails: true });
    await expect.element(page.getByText("Page 1 of 3", { exact: true })).toBeInTheDocument();
    expect(named("button", "Red").getAttribute("aria-disabled")).toBe("true");
    await userEvent.click(named("button", "Blue"));
    await settledOn(viewportOf(), 2 * WIDTH);
    await expect.element(page.getByText("Page 3 of 3", { exact: true })).toBeInTheDocument();
    expect(page.getByText("3 of 3", { exact: true }).query()).not.toBeNull();
    expect(named("button", "Blue").getAttribute("aria-disabled")).toBe("true");
  });

  it("keeps a consumer's own slide name", async () => {
    mount({ count: 2, content: "named" });
    await expect.element(page.getByRole("group", { name: "2 of 2", exact: true })).toBeInTheDocument();
    expect(named("group", "Welcome").getAttribute("aria-roledescription")).toBe("slide");
    expect(page.getByRole("group", { name: "1 of 2", exact: true }).query()).toBeNull();
  });

  it("speaks the provider's locale", async () => {
    mount({ count: 2, provider: "nb-NO" });
    await expect.element(page.getByRole("group", { name: "1 av 2", exact: true })).toBeInTheDocument();
    expect(named("region", "Offers").getAttribute("aria-roledescription")).toBe("karusell");
    expect(named("group", "1 av 2").getAttribute("aria-roledescription")).toBe("lysbilde");
    expect(named("button", "Forrige lysbilde")).toBeInstanceOf(HTMLButtonElement);
    expect(named("button", "Neste lysbilde")).toBeInstanceOf(HTMLButtonElement);
    expect(named("button", "Lysbilde 2 av 2")).toBeInstanceOf(HTMLButtonElement);
    expect(named("group", "Velg lysbilde")).toBeInstanceOf(HTMLDivElement);
  });
});

describe("Carousel autoplay", () => {
  // The page's timeouts are fake, so rotation turns a page only when a test moves the clock.
  beforeEach(() => {
    useFakeTimeouts();
  });

  /** Waits for rotation to arm its next turn, moves the clock past one delay, then waits for the page. */
  async function turn(expected: number): Promise<void> {
    await pendingTimeout();
    vi.advanceTimersByTime(DELAY);
    await pollFrames(currentIndicator, expected);
  }

  async function staysOnFirstPage(): Promise<void> {
    vi.advanceTimersByTime(DELAY * 5);
    await nextFrames(2);
    expect(currentIndicator()).toBe(0);
  }

  it("rotates every delay, rewinds from the last page, and silences the live region meanwhile", async () => {
    mount({ count: 3, autoplay: true });
    await pollFrames(() => indicators().length, 3);
    await hoverHeld(named("button", "Outside"));
    expect(named("button", "Stop automatic slide show").hasAttribute("aria-pressed")).toBe(false);
    await pollFrames(() => viewportOf().getAttribute("aria-live"), "off");
    await turn(1);
    await turn(2);
    await turn(0);
    expect(reports()).toBe(
      JSON.stringify([
        [1, "autoplay"],
        [2, "autoplay"],
        [0, "autoplay"],
      ])
    );
  });

  it("pauses while hovered and resumes when the pointer leaves", async () => {
    mount({ count: 3, autoplay: true });
    await pollFrames(() => indicators().length, 3);
    await hoverHeld(viewportOf());
    await pollFrames(() => viewportOf().getAttribute("aria-live"), "polite");
    await staysOnFirstPage();
    expect(named("button", "Stop automatic slide show")).toBeInstanceOf(HTMLButtonElement);
    await hoverHeld(named("button", "Outside"));
    await pollFrames(() => viewportOf().getAttribute("aria-live"), "off");
    await turn(1);
  });

  it("stops for good when keyboard focus lands in it, until the rotation control starts it", async () => {
    mount({ count: 3, autoplay: true });
    await pollFrames(() => indicators().length, 3);
    await hoverHeld(named("button", "Outside"));
    named("button", "Outside").focus();
    await userEvent.keyboard("{Tab}");
    await pollFrames(
      () => page.getByRole("button", { name: "Start automatic slide show" }).query() !== null,
      true
    );
    expect(document.activeElement).toBe(named("button", "Start automatic slide show"));
    await userEvent.keyboard("{Shift>}{Tab}{/Shift}");
    await staysOnFirstPage();
    expect(viewportOf().getAttribute("aria-live")).toBe("polite");

    // The press is the explicit restart, which keyboard focus on the control no longer stops.
    named("button", "Start automatic slide show").focus();
    await userEvent.keyboard("{Enter}");
    await pollFrames(
      () => page.getByRole("button", { name: "Stop automatic slide show" }).query() !== null,
      true
    );
    await turn(1);
  });

  it("stops when a control changes the page", async () => {
    mount({ count: 3, autoplay: true });
    await pollFrames(() => indicators().length, 3);
    await hoverHeld(named("button", "Outside"));
    named("button", "Slide 3 of 3").click();
    await pollFrames(
      () => page.getByRole("button", { name: "Start automatic slide show" }).query() !== null,
      true
    );
    await pollFrames(currentIndicator, 2);
    vi.advanceTimersByTime(DELAY * 5);
    await nextFrames(2);
    expect(currentIndicator()).toBe(2);
  });

  /** Opens the first slide's note from outside the carousel and returns its field. */
  async function openNote(): Promise<HTMLElement> {
    named("button", "Open note").click();
    await pollFrames(() => page.getByRole("textbox", { name: "Note" }).query() !== null, true);
    const note = named("textbox", "Note");
    // React Fuse's case portals the field out of the carousel. The kit's popover draws it in place,
    // in the top layer, so it stays inside the carousel's element.
    expect(note.closest(":popover-open")).not.toBeNull();
    expect(named("region", "Offers").contains(note)).toBe(true);
    // The kit moves the popup's initial focus on the frame after it shows, unless focus is already
    // inside it. Wait for that move, so a test's own focus call cannot be undone by it.
    const popup = note.closest(":popover-open");
    await pollFrames(() => popup?.contains(document.activeElement) ?? false, true);
    return note;
  }

  it("stops when keyboard focus lands in a field a slide's popover draws in the top layer", async () => {
    mount({ count: 3, autoplay: true, note: true });
    await pollFrames(() => indicators().length, 3);
    await hoverHeld(named("button", "Outside"));
    expect(page.getByRole("button", { name: "Stop automatic slide show" }).query()).not.toBeNull();
    const note = await openNote();
    note.focus();
    expect(note.matches(":focus-visible")).toBe(true);
    await pollFrames(
      () => page.getByRole("button", { name: "Start automatic slide show" }).query() !== null,
      true
    );
    await staysOnFirstPage();
  });

  it("starts stopped when it turns on with keyboard focus already in a slide's popover", async () => {
    mount({ count: 3, note: true });
    await pollFrames(() => indicators().length, 3);
    await hoverHeld(named("button", "Outside"));
    const note = await openNote();
    note.focus();
    expect(note.matches(":focus-visible")).toBe(true);
    // A click that moves no focus turns rotation on.
    named("button", "Outside").click();
    await pollFrames(
      () => page.getByRole("button", { name: "Start automatic slide show" }).query() !== null,
      true
    );
    expect(document.activeElement).toBe(note);
    await staysOnFirstPage();
  });

  /** The first slide's shadow field, focused, which a plain `contains` from the carousel misses. */
  function focusShadowField(): HTMLElement {
    const host = named("region", "Offers").querySelector(CODE_FIELD);
    const field = host?.shadowRoot?.querySelector("input");
    if (!(field instanceof HTMLElement)) throw new Error("expected the code field's shadow input");
    field.focus();
    expect(field.matches(":focus-visible")).toBe(true);
    expect(named("region", "Offers").contains(field)).toBe(false);
    return field;
  }

  it("stops when keyboard focus lands inside a shadow root after mount", async () => {
    mount({ count: 3, autoplay: true, shadow: true });
    await pollFrames(() => indicators().length, 3);
    await hoverHeld(named("button", "Outside"));
    expect(page.getByRole("button", { name: "Stop automatic slide show" }).query()).not.toBeNull();
    focusShadowField();
    await pollFrames(
      () => page.getByRole("button", { name: "Start automatic slide show" }).query() !== null,
      true
    );
    await staysOnFirstPage();
  });

  it("starts stopped when it turns on while keyboard focus is inside a shadow root", async () => {
    mount({ count: 3, shadow: true });
    await pollFrames(() => indicators().length, 3);
    await hoverHeld(named("button", "Outside"));
    const field = focusShadowField();
    named("button", "Outside").click();
    await pollFrames(
      () => page.getByRole("button", { name: "Start automatic slide show" }).query() !== null,
      true
    );
    await staysOnFirstPage();
    const shadow = field.getRootNode();
    expect(shadow instanceof ShadowRoot ? shadow.activeElement : null).toBe(field);
  });

  it("starts paused when it turns on with the pointer already over the carousel", async () => {
    mount({ count: 3 });
    await pollFrames(() => indicators().length, 3);
    await hoverHeld(viewportOf());
    // The control outside the carousel turns rotation on, from a click that leaves the pointer
    // over it, so the pointer goes back over the carousel first.
    named("button", "Outside").click();
    await pollFrames(
      () => page.getByRole("button", { name: "Stop automatic slide show" }).query() !== null,
      true
    );
    expect(viewportOf().getAttribute("aria-live")).toBe("polite");
    await staysOnFirstPage();
    await hoverHeld(named("button", "Jump to last"));
    await turn(1);
  });
});
