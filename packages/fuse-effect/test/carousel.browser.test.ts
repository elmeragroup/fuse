import * as Schema from "effect/Schema";
import * as BrowserHost from "effect/ui/html/BrowserHost";
import * as Html from "effect/ui/html/Html";
import * as HtmlHydrate from "effect/ui/html/HtmlHydrate";
import * as HtmlServer from "effect/ui/html/HtmlServer";
import * as UiSchema from "effect/ui/UiSchema";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { page, userEvent } from "vitest/browser";

import { nextFrames, pendingTimeout, pollFrames, useFakeTimeouts } from "../../fuse/test/animation-frames";
import { settleTransitions } from "../../fuse/test/assert-invalid-ring.ts";
import { assertNoAxeViolations } from "../../fuse/test/axe.ts";
import { hoverHeld } from "../../fuse/test/clock-neutral-input";
import { cssVarColor } from "../../fuse/test/css-var-color.ts";
import { roleNamed as named } from "../../fuse/test/role-named.ts";
import { fkasBranded, stampTheme } from "../../fuse/test/theme-fixtures.ts";
import "../dist/styles.css";
import "../dist/themes.css";
import { Carousel } from "../src/carousel";
import { LocaleProvider, SupportedLocaleSchema } from "../src/locale-provider";
import { Popover } from "../src/popover";
import { serveAndHydrate } from "./hydrate";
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
  /** Whether each slide's key is chained on the part's result, `slide(h.div).key(id)`. */
  keyAfter: Schema.Boolean,
  /** Whether the consumer renames the viewport's `data-slot` and the first slide's. */
  renamed: Schema.Boolean,
  /** Whether the consumer draws the viewport only after a press on "Show slides". */
  lateViewport: Schema.Boolean,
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
  keyAfter: false,
  renamed: false,
  lateViewport: false,
};

const Reason = Schema.Literals(["scroll", "previous", "next", "indicator", "autoplay"]);

const FixtureMessage = UiSchema.TaggedEnum({
  Requested: { index: Schema.Finite, reason: Reason },
  Jumped: { index: Schema.Finite },
  StartedAutoplay: {},
  ChangedNote: { open: Schema.Boolean },
  InsertedHiddenLead: {},
  ShowedSlides: {},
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
    /** Whether a hidden slide, keyed apart from the others, sits before the first. */
    hiddenLead: Schema.Boolean,
    slidesShown: Schema.Boolean,
    reports: Schema.Array(Schema.Tuple([Schema.Finite, Reason])),
  }),
  message: FixtureMessage,
}).make({
  init: ({ props }) => ({
    index: 0,
    autoplay: props.autoplay,
    noteOpen: false,
    hiddenLead: false,
    slidesShown: !props.lateViewport,
    reports: [],
  }),
  update: {
    Requested: ($, { index, reason }) =>
      $.evolve({
        index: $.props.follows ? index : $.model.index,
        reports: (reports) => [...reports, [index, reason] as const],
      }),
    Jumped: ($, { index }) => $.evolve({ index }),
    StartedAutoplay: ($) => $.evolve({ autoplay: true }),
    ChangedNote: ($, { open }) => $.evolve({ noteOpen: open }),
    InsertedHiddenLead: ($) => $.evolve({ hiddenLead: true }),
    ShowedSlides: ($) => $.evolve({ slidesShown: true }),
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
    // The key goes on the builder the part takes, or on the builder the part returns.
    const keyed = <B extends { key: (key: string) => B }>(
      slide: (element: B) => B,
      element: B,
      key: string
    ) => (p.keyAfter ? slide(element).key(key) : slide(element.key(key)));
    const carousel = Carousel(h, {
      label: "Offers",
      props: { index: model.index, autoplay: model.autoplay ? { delay: DELAY } : undefined },
      onEmit: { RequestedIndex: ({ index, reason }) => FixtureMessage.Requested({ index, reason }) },
      view: (parts) =>
        parts.root(h.div.attr("style", `width:${String(WIDTH)}px`)).children(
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
          !model.slidesShown
            ? null
            : parts.viewport(p.renamed ? h.div.attr("data-slot", "offers-viewport") : h.div).children(
                model.hiddenLead
                  ? keyed(parts.slide, h.div.attr("style", "display:none"), "hidden-lead").children("Hidden")
                  : null,
                Array.from({ length: p.count }, (_, place) =>
                  keyed(
                    parts.slide,
                    p.content === "named" && place === 0
                      ? h.div.attr("aria-label", "Welcome")
                      : p.lateSnap && place >= 2
                        ? h.div.attr("style", "scroll-snap-align: var(--late-snap, start)")
                        : h.div,
                    String(place)
                  )
                    .attrs(p.renamed && place === 0 ? { "data-slot": "offer-slide" } : {})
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
      p.lateViewport
        ? h.button.attr("type", "button").on("click", FixtureMessage.ShowedSlides()).children("Show slides")
        : null,
      p.provider === null
        ? carousel
        : LocaleProvider(h, { props: { locale: p.provider }, view: () => carousel }),
      h.button
        .attr("type", "button")
        .on("click", FixtureMessage.InsertedHiddenLead())
        .children("Insert hidden slide"),
      h.output.attr("aria-label", "Reports").children(JSON.stringify(model.reports))
    );
  },
});

const mount = (options: Partial<FixtureOptions> = {}) =>
  mountEffect((container, key) =>
    BrowserHost.mount(Fixture, { ...DEFAULTS, ...options }, container, { key })
  );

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
  it("counts and names the slides when the consumer renames the viewport's and a slide's data-slot", async () => {
    mount({ count: 3, renamed: true });
    await pollFrames(() => indicators().length, 3);

    expect(named("group", "1 of 3")).toHaveAttribute("data-slot", "offer-slide");
    expect(named("group", "2 of 3")).toHaveAttribute("inert");
  });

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

  it("disables Previous and Next once it measures no slides, even on a page past the first", async () => {
    mount({ count: 0, thumbnails: true });
    await expect.element(page.getByRole("button", { name: "Next slide" })).toBeInTheDocument();
    const previous = named("button", "Previous slide");
    const next = named("button", "Next slide");
    await expect.poll(() => next.getAttribute("aria-disabled")).toBe("true");
    expect(previous.getAttribute("aria-disabled")).toBe("true");

    await userEvent.click(named("button", "Jump to last"));
    // With no pages the index stays where the consumer put it.
    await expect.element(page.getByText("Page 4 of 0", { exact: true })).toBeInTheDocument();
    expect(previous.getAttribute("aria-disabled")).toBe("true");
    expect(next.getAttribute("aria-disabled")).toBe("true");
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

  it("moves one page for each press when presses come faster than the viewport measures", async () => {
    mount();
    await pollFrames(() => indicators().length, 4);
    const next = named("button", "Next slide");
    // All four land before the viewport's measurement of the first, as clicks queued on a busy page do.
    next.click();
    next.click();
    next.click();
    named("button", "Previous slide").click();
    await pollFrames(
      reports,
      JSON.stringify([
        [1, "next"],
        [2, "next"],
        [3, "next"],
        [2, "previous"],
      ])
    );
    await pollFrames(currentIndicator, 2);
  });

  it("moves one page for each press made before the view draws the viewport, once it does", async () => {
    mount({ lateViewport: true });
    const next = named("button", "Next slide");
    await userEvent.click(next);
    await userEvent.click(next);
    expect(reports()).toBe("[]");
    await userEvent.click(named("button", "Show slides"));
    await pollFrames(
      reports,
      JSON.stringify([
        [1, "next"],
        [2, "next"],
      ])
    );
    await pollFrames(currentIndicator, 2);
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

  // Unit under test: the three controls' resting backgrounds. Oracle: the theme's --card color.
  it("rests Previous, Next and the rotation control on the card fill", async () => {
    // Fake timeouts keep rotation on the first page.
    useFakeTimeouts();
    const { host } = mount({ count: 3, autoplay: true });
    stampTheme(host, fkasBranded);
    await pollFrames(() => indicators().length, 3);
    const controls = ["Previous slide", "Next slide", "Stop automatic slide show"].map((name) =>
      named("button", name)
    );
    // The stamp restyles buttons that transition their colors, so the reads take the settled ones.
    settleTransitions(...controls);
    const card = cssVarColor(host, "--card");
    expect(controls.map((control) => getComputedStyle(control).backgroundColor)).toEqual([card, card, card]);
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

describe("Carousel slide identity", () => {
  /** Records each time a slide turns inert, by its name, from now on. */
  const inertTurns = (): (() => string[]) => {
    const turns: string[] = [];
    const observer = new MutationObserver((records) => {
      for (const record of records) {
        if (record.target instanceof HTMLElement && record.target.hasAttribute("inert"))
          turns.push(record.target.textContent);
      }
    });
    observer.observe(viewportOf(), { attributes: true, attributeFilter: ["inert"], subtree: true });
    return () => {
      observer.disconnect();
      return turns;
    };
  };

  // React Fuse keeps each slide's state on the slide's own element, so a slide inserted before
  // another leaves the other's state as it was, wherever the consumer chains the slide's key.
  it.for([false, true])(
    "keeps the slide in view reachable when a hidden slide is inserted before it (key chained after: %s)",
    async (keyAfter) => {
      mount({ count: 3, content: "links", keyAfter });
      await expect.element(page.getByRole("group", { name: "3 of 3", exact: true })).toBeInTheDocument();
      const inert = () =>
        ["1 of 3", "2 of 3", "3 of 3"].map((name) => named("group", name).hasAttribute("inert"));
      await pollFrames(inert, [false, true, true]);
      const turned = inertTurns();
      // The button's own click, so focus stays where it was.
      named("button", "Insert hidden slide").click();
      await pollFrames(() => page.getByText("Hidden", { exact: true }).query() !== null, true);
      await nextFrames(3);
      expect(turned()).toEqual([]);
      expect(inert()).toEqual([false, true, true]);
    }
  );

  it.for([false, true])(
    "keeps focus in the slide out of view that holds it when a hidden slide is inserted before it (key chained after: %s)",
    async (keyAfter) => {
      mount({ count: 3, content: "links", keyAfter });
      await expect.element(page.getByRole("group", { name: "3 of 3", exact: true })).toBeInTheDocument();
      const inert = () =>
        ["1 of 3", "2 of 3", "3 of 3"].map((name) => named("group", name).hasAttribute("inert"));
      await pollFrames(inert, [false, true, true]);
      const viewport = viewportOf();
      viewport.scrollTo({ left: WIDTH, behavior: "instant" });
      await pollFrames(inert, [true, false, true]);
      named("link", "Second offer").focus();
      viewport.scrollTo({ left: 0, behavior: "instant" });
      await pollFrames(inert, [false, false, true]);
      named("button", "Insert hidden slide").click();
      await pollFrames(() => page.getByText("Hidden", { exact: true }).query() !== null, true);
      await nextFrames(3);
      expect(document.activeElement).toBe(named("link", "Second offer"));
      expect(inert()).toEqual([false, false, true]);
    }
  );
});

describe("Carousel hydration", () => {
  // The server draws no slide state, so the client measures the served slides and keeps each
  // slide's state by its key, as a carousel it drew itself does.
  it("serves Next enabled, then names the served slides by their place and keeps those out of view inert", async () => {
    const props = { ...DEFAULTS, count: 3, content: "links" as const };
    let servedNext: Element | null = null;
    let servedDisabled: string | null = null;
    await serveAndHydrate(
      (key) => HtmlServer.renderToHtml(Fixture, props, { key }),
      (container, state) => HtmlHydrate.hydrateEffect(Fixture, props, container, state),
      (container) => {
        servedNext = container.querySelector('[data-slot="carousel-next"]');
        servedDisabled = servedNext?.getAttribute("aria-disabled") ?? null;
      }
    );
    // The server cannot measure, so it serves Next enabled.
    expect(servedNext).not.toBeNull();
    expect(servedDisabled).not.toBe("true");
    await expect.element(page.getByRole("group", { name: "3 of 3", exact: true })).toBeInTheDocument();
    const inert = () =>
      ["1 of 3", "2 of 3", "3 of 3"].map((name) => named("group", name).hasAttribute("inert"));
    await pollFrames(inert, [false, true, true]);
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

  it("asks for the page again after each delay while the consumer keeps its page", async () => {
    mount({ count: 3, follows: false, autoplay: true });
    await pollFrames(() => indicators().length, 3);
    await hoverHeld(named("button", "Outside"));
    await pendingTimeout();
    vi.advanceTimersByTime(DELAY);
    await pollFrames(reports, JSON.stringify([[1, "autoplay"]]));
    await pendingTimeout();
    vi.advanceTimersByTime(DELAY);
    await pollFrames(
      reports,
      JSON.stringify([
        [1, "autoplay"],
        [1, "autoplay"],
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

  it("keeps a slide reachable once it scrolls out of view while its shadow-root field holds focus", async () => {
    mount({ count: 3, shadow: true });
    await pollFrames(() => indicators().length, 3);
    const first = named("group", "1 of 3");
    const field = focusShadowField();
    named("button", "Jump to last").click();
    await settledOn(viewportOf(), 2 * WIDTH);

    expect(first).not.toHaveAttribute("inert");
    expect(field.matches(":focus")).toBe(true);
  });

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

  it("stays stopped after a control press that comes with the click that turns it on", async () => {
    mount({ count: 3 });
    await pollFrames(() => indicators().length, 3);
    await hoverHeld(named("button", "Outside"));
    // Both clicks land in one task, so the press comes before the carousel reads hover and focus.
    named("button", "Outside").click();
    named("button", "Slide 3 of 3").click();
    await pollFrames(currentIndicator, 2);
    vi.advanceTimersByTime(DELAY * 5);
    await nextFrames(2);
    expect(named("button", "Start automatic slide show")).toBeInstanceOf(HTMLButtonElement);
    expect(currentIndicator()).toBe(2);
  });

  it("rotates when it turns on after a control press made while it was off", async () => {
    mount({ count: 3 });
    await pollFrames(() => indicators().length, 3);
    named("button", "Slide 2 of 3").click();
    await pollFrames(currentIndicator, 1);
    await hoverHeld(named("button", "Outside"));
    named("button", "Outside").click();
    await turn(2);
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

// Oracle: React Fuse's controls-row cases. Ten dots and a pill do not fit beside Previous and Next
// in 320px, so the dots wrap between the buttons and each button's box overlaps the indicators' box
// vertically. Indicators outside the controls row span the root under `justify-center`, so their
// first dot sits as far from the root's start as their last sits from its end.
const RowMessage = UiSchema.TaggedEnum({ Requested: { index: Schema.Finite } });

const ControlsRow = Html.component({
  name: "CarouselControlsRow",
  props: Schema.Struct({ count: Schema.Finite, inControls: Schema.Boolean, width: Schema.Finite }),
  model: Schema.Struct({ index: Schema.Finite }),
  message: RowMessage,
}).make({
  init: () => ({ index: 0 }),
  update: { Requested: ($, { index }) => $.evolve({ index }) },
  view: (h, model) =>
    Carousel(h, {
      label: "Offers",
      props: { index: model.index },
      onEmit: { RequestedIndex: ({ index }) => RowMessage.Requested({ index }) },
      view: (parts) =>
        parts
          .root(h.div.attr("style", `width:${String(h.props.width)}px`))
          .children(
            h.props.inControls
              ? parts
                  .controls(h.div)
                  .children(
                    parts.previous({ element: h.button }),
                    parts.indicators(h.div),
                    parts.next({ element: h.button })
                  )
              : null,
            parts
              .viewport(h.div)
              .children(
                Array.from({ length: h.props.count }, (_, place) =>
                  parts
                    .slide(h.div.key(String(place)))
                    .children(h.div.attr("style", "height:80px").children(`Slide body ${String(place + 1)}`))
                )
              ),
            h.props.inControls ? null : parts.indicators(h.div)
          ),
    }),
});

describe("Carousel controls row", () => {
  it("keeps Previous, the indicators and Next on one row with ten slides in a 320px pane", async () => {
    mountEffect((container, key) =>
      BrowserHost.mount(ControlsRow, { count: 10, inControls: true, width: 320 }, container, { key })
    );
    await pollFrames(() => indicators().length, 10, 60);
    const group = named("group", "Choose slide to display").getBoundingClientRect();
    const sharesRow = ["Previous slide", "Next slide"].map((name) => {
      const button = named("button", name).getBoundingClientRect();
      return button.top < group.bottom && group.top < button.bottom;
    });
    expect(sharesRow).toEqual([true, true]);
  });

  it("keeps indicators outside the controls row centered under the viewport", async () => {
    mountEffect((container, key) =>
      BrowserHost.mount(ControlsRow, { count: 4, inControls: false, width: 400 }, container, { key })
    );
    await pollFrames(() => indicators().length, 4, 60);
    const root = named("region", "Offers").getBoundingClientRect();
    const dots = indicators().map((dot) => dot.getBoundingClientRect());
    const first = dots[0];
    const last = dots.at(-1);
    if (first === undefined || last === undefined) throw new Error("expected the indicator dots");
    const start = first.left - root.left;
    const end = root.right - last.right;
    expect(Math.abs(start - end)).toBeLessThan(1);
  });
});
