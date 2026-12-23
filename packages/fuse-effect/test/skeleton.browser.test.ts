import interUrl from "@fontsource/inter/files/inter-latin-400-normal.woff2?url";
import * as Effect from "effect/Effect";
import * as Schema from "effect/Schema";
import * as BrowserHost from "effect/ui/html/BrowserHost";
import * as Html from "effect/ui/html/Html";
import * as HtmlHydrate from "effect/ui/html/HtmlHydrate";
import * as HtmlServer from "effect/ui/html/HtmlServer";
import * as UiSchema from "effect/ui/UiSchema";
import { describe, expect, it, onTestFinished, vi } from "vitest";
import { page } from "vitest/browser";

import { nextFrames, pollFrames, useFakeTimeouts } from "../../fuse/test/animation-frames.ts";
import { assertNoAxeViolations } from "../../fuse/test/axe.ts";
import { clickHeld } from "../../fuse/test/clock-neutral-input.ts";
import { heightAnimation } from "../../fuse/test/height-animation.ts";
import "../dist/styles.css";
import "../dist/themes.css";
import { Button } from "../src/button";
import { LocaleProvider } from "../src/locale-provider";
import { makeSkeletonReveal, Skeleton, SkeletonReveal } from "../src/skeleton";
import { holdFades } from "./hold-fades";
import { serveAndHydrate } from "./hydrate";
import { mountEffect } from "./mount";

// Expectations come from React Fuse's skeleton.browser.test.tsx, skeleton-reveal.browser.test.tsx
// and skeleton-reveal-exclusion.browser.test.tsx: the Skeleton's fill and pulse; a busy, labelled
// reveal whose skeleton assistive technology and the keyboard cannot reach; the smart hold and
// `onReveal` once the content is in; one block bone the size of a block part; the bones following a
// face the document adds; the ghost and outgoing content kept out of their form; and the data
// form, whose skeleton is drawn from the data on screen, the last data shown, the sample or three
// lines, in server HTML as on the client.

const slot = (name: string, within: ParentNode = document): HTMLElement => {
  const element = within.querySelector(`[data-slot="${name}"]`);
  if (!(element instanceof HTMLElement)) throw new Error(`expected [data-slot="${name}"]`);
  return element;
};
const querySlot = (name: string): Element | null => document.querySelector(`[data-slot="${name}"]`);

/** Settles at the first ResizeObserver delivery for `element`, when the browser first measures it. */
const firstResize = (element: Element): Promise<void> =>
  new Promise((resolve) => {
    const observer = new ResizeObserver(() => {
      observer.disconnect();
      resolve();
    });
    observer.observe(element);
  });

/** Finishes every animation on the page, as React Fuse's suite does to skip the reveal's timing. */
const finishAnimations = (): void => {
  for (const animation of document.getAnimations()) {
    if (animation.effect?.getComputedTiming().iterations !== Number.POSITIVE_INFINITY) animation.finish();
  }
};

const RevealProps = Schema.Struct({
  loading: Schema.Boolean,
  label: Schema.NullOr(Schema.String),
  reveal: Schema.Literals(["smart", "together", "sequence"]),
  font: Schema.NullOr(Schema.String),
  form: Schema.Boolean,
  /** Whether the card holds a reveal of its own, always loading. */
  nested: Schema.Boolean,
  /** Whether the consumer's root holds an element of its own before the reveal's. */
  extra: Schema.Boolean,
});
type RevealOptions = typeof RevealProps.Type;

const DEFAULTS: RevealOptions = {
  loading: true,
  label: "Henter faktura",
  reveal: "smart",
  font: null,
  form: false,
  nested: false,
  extra: false,
};

const RevealMessage = UiSchema.TaggedEnum({
  Revealed: {},
  Loaded: { loading: Schema.Boolean },
  SetLabel: {},
});

const Invoice = Html.component({
  name: "Invoice",
  props: RevealProps,
  model: Schema.Struct({ loading: Schema.Boolean, revealed: Schema.Finite, customLabel: Schema.Boolean }),
  message: RevealMessage,
}).make({
  init: ({ props }) => ({ loading: props.loading, revealed: 0, customLabel: false }),
  update: {
    Revealed: ($) => $.evolve({ revealed: (count) => count + 1 }),
    Loaded: ($, { loading }) => $.evolve({ loading }),
    SetLabel: ($) => $.evolve({ customLabel: true }),
  },
  view: (h, model) => {
    const p = h.props;
    const card =
      p.font !== null
        ? h.p
            .attr(
              "style",
              `width:320px;height:20px;margin:0;white-space:nowrap;font:16px/20px "${p.font}", monospace`
            )
            .children("Faktura 4711")
        : p.form
          ? h.div
              .class("flex w-72 flex-col gap-2")
              .children(
                h.input.attrs({ name: "reference", "aria-label": "Reference", required: "" }),
                h.label.children(
                  h.input.attrs({ type: "radio", name: "plan", value: "a", checked: "" }),
                  "Plan A"
                ),
                model.loading ? null : h.button.attr("type", "submit").children("Pay")
              )
          : h.div
              .class("flex w-72 flex-col gap-2")
              .children(
                h.h3.children("Invoice 4711"),
                h.p.children("Due 1 February"),
                Button(h).attr("data-slot", "pay-invoice").children("Pay Invoice 4711")
              );
    const reveal = SkeletonReveal(h, {
      props: { loading: model.loading, reveal: p.reveal },
      label: model.customLabel ? "Loading payment" : (p.label ?? undefined),
      onReveal: () => RevealMessage.Revealed(),
      element: p.extra
        ? h.div.children(h.span.attr("data-testid", "root-extra").children("Note"))
        : undefined,
      content: p.nested
        ? h.div.children(
            card,
            SkeletonReveal(h, {
              key: "inner",
              props: { loading: true },
              label: "Henter linjer",
              content: h.p.class("w-48").children("Line 1"),
            })
          )
        : card,
    });
    return h.div.children(
      p.form ? h.form.attr("aria-label", "Payment").children(reveal) : reveal,
      h.button.attr("aria-label", "Load").on("click", RevealMessage.Loaded({ loading: false })),
      h.button.attr("aria-label", "Reload").on("click", RevealMessage.Loaded({ loading: true })),
      h.button
        .attr("aria-pressed", `${model.customLabel}`)
        .on("click", RevealMessage.SetLabel())
        .children("Set loading label"),
      h.output.attr("aria-label", "Revealed").children(String(model.revealed))
    );
  },
});

const mount = (options: Partial<RevealOptions> = {}) =>
  mountEffect((container, key) =>
    BrowserHost.mount(Invoice, { ...DEFAULTS, ...options }, container, { key })
  );

const press = async (name: "Load" | "Reload"): Promise<void> => {
  await page.getByRole("button", { name, exact: true }).click();
};

describe("Skeleton", () => {
  it("fills with the muted token, pulses without end, and stays hidden from assistive technology", async () => {
    const Placeholder = Html.component({
      name: "Placeholder",
      model: Schema.Struct({}),
      message: Schema.Never,
    }).make({
      init: () => ({}),
      update: ($) => $.model,
      view: (h) => Skeleton(h, { element: h.div.class("h-4 w-48 bg-primary").attr("id", "bar") }),
    });
    mountEffect((container, key) => BrowserHost.mount(Placeholder, {}, container, { key }));
    await expect.poll(() => document.getElementById("bar")).not.toBeNull();
    const bar = document.getElementById("bar");
    if (bar === null) throw new Error("expected the skeleton");
    expect(bar.getAttribute("data-slot")).toBe("skeleton");
    expect(bar.getAttribute("aria-hidden")).toBe("true");
    expect(bar.getAttribute("data-skeleton-part")).toBe("skeleton");
    // The consumer's fill wins over the recipe's `muted` one.
    const swatch = document.createElement("div");
    swatch.style.backgroundColor = "var(--primary)";
    document.body.append(swatch);
    expect(getComputedStyle(bar).backgroundColor).toBe(getComputedStyle(swatch).backgroundColor);
    swatch.remove();
    const [pulse] = bar.getAnimations();
    expect(pulse?.effect?.getComputedTiming().iterations).toBe(Number.POSITIVE_INFINITY);
  });
});

describe("SkeletonReveal", () => {
  it("is busy and labelled while loading, keeps the skeleton from assistive tech and the keyboard, and reaches the content once shown", async () => {
    const { host } = mount();
    await expect.poll(() => querySlot("skeleton-reveal")).not.toBeNull();
    const root = slot("skeleton-reveal");
    expect(root.getAttribute("aria-busy")).toBe("true");
    expect(slot("skeleton-reveal-label").textContent).toBe("Henter faktura");
    const skeleton = slot("skeleton-reveal-skeleton");
    expect(skeleton.getAttribute("aria-hidden")).toBe("true");
    expect(skeleton.inert).toBe(true);
    expect(page.getByRole("button", { name: "Pay Invoice 4711" }).query()).toBeNull();
    const ghostButton = skeleton.querySelector("button");
    ghostButton?.focus();
    expect(document.activeElement).not.toBe(ghostButton);
    await assertNoAxeViolations(host);

    await press("Load");
    await expect.poll(() => root.getAttribute("aria-busy")).toBe("false");
    expect(querySlot("skeleton-reveal-label")).toBeNull();
    const pay = page.getByRole("button", { name: "Pay Invoice 4711" }).element();
    if (!(pay instanceof HTMLElement)) throw new Error("expected the content's button");
    pay.focus();
    expect(document.activeElement).toBe(pay);
    finishAnimations();
    await expect.poll(() => querySlot("skeleton-reveal-skeleton")).toBeNull();
  });

  it("labels the skeleton from the nearest provider's dictionary without a label", async () => {
    const Provided = Html.component({
      name: "Provided",
      model: Schema.Struct({}),
      message: Schema.Never,
    }).make({
      init: () => ({}),
      update: ($) => $.model,
      view: (h) =>
        LocaleProvider(h, {
          props: { locale: "sv-SE" },
          view: () => SkeletonReveal(h, { props: { loading: true }, content: h.p.children("Faktura") }),
        }),
    });
    mountEffect((container, key) => BrowserHost.mount(Provided, {}, container, { key }));
    await expect.poll(() => querySlot("skeleton-reveal-label")?.textContent).toBe("Laddar");
  });

  it("keeps an inline style the app changes while the root eases to its new height", async () => {
    const PanelMessage = UiSchema.TaggedEnum({ Loaded: {}, Scrolled: {} });
    const Panel = Html.component({
      name: "Panel",
      model: Schema.Struct({ loading: Schema.Boolean, overflow: Schema.Literals(["visible", "auto"]) }),
      message: PanelMessage,
    }).make({
      init: () => ({ loading: true, overflow: "visible" }),
      update: {
        Loaded: ($) => $.evolve({ loading: false }),
        Scrolled: ($) => $.evolve({ overflow: "auto" }),
      },
      view: (h, model) =>
        h.div.children(
          SkeletonReveal(h, {
            props: { loading: model.loading, reveal: "together" },
            element: h.div.attr("style", `overflow: ${model.overflow}`),
            content: h.div.attr("style", `height: ${model.loading ? 40 : 240}px`).children("Lines"),
          }),
          h.button.on("click", PanelMessage.Loaded()).children("Load"),
          h.button.on("click", PanelMessage.Scrolled()).children("Scroll")
        ),
    });
    mountEffect((container, key) => BrowserHost.mount(Panel, {}, container, { key }));
    await press("Load");
    const root = slot("skeleton-reveal");
    await expect.poll(() => heightAnimation(root)).toBeDefined();
    const ease = heightAnimation(root);
    // Paused, the ease cannot end before the app's change.
    ease?.pause();
    expect(getComputedStyle(root).overflowY, "while the root eases").toBe("clip");
    await page.getByRole("button", { name: "Scroll" }).click();
    ease?.finish();
    await expect.poll(() => heightAnimation(root)).toBeUndefined();
    expect(getComputedStyle(root).overflowY, "after the ease").toBe("auto");
  });

  it("shows a held skeleton once the hold passes, and sends onReveal once the content is in", async () => {
    mount();
    await expect.poll(() => querySlot("skeleton-reveal-skeleton")).not.toBeNull();
    const skeleton = slot("skeleton-reveal-skeleton");
    expect(getComputedStyle(skeleton).opacity).toBe("0");
    finishAnimations();
    await expect.poll(() => getComputedStyle(skeleton).opacity).toBe("1");
    // The order of what happens, not a moment in it: under load the reveal may land before a check.
    const events: string[] = [];
    const note = (records: ReadonlyArray<MutationRecord>): void => {
      for (const record of records) {
        if (record.type === "characterData" && record.target.parentElement?.matches("output")) {
          events.push(`revealed ${record.target.textContent ?? ""}`);
        }
        for (const node of record.addedNodes) {
          if (node instanceof Element && node.matches('[data-slot="skeleton-reveal-content"]')) {
            events.push("content in");
          }
          if (node instanceof Text && node.parentElement?.matches("output"))
            events.push(`revealed ${node.data}`);
        }
        for (const node of record.removedNodes) {
          if (node instanceof Element && node.matches('[data-slot="skeleton-reveal-skeleton"]')) {
            events.push("skeleton out");
          }
        }
      }
    };
    const observer = new MutationObserver(note);
    observer.observe(document.body, { childList: true, subtree: true, characterData: true });
    onTestFinished(() => {
      observer.disconnect();
    });
    await press("Load");
    await nextFrames(2);
    finishAnimations();
    await expect.element(page.getByRole("status", { name: "Revealed" })).toHaveTextContent("1");
    await expect.poll(() => querySlot("skeleton-reveal-skeleton")).toBeNull();
    note(observer.takeRecords());
    expect(events).toEqual(["content in", "skeleton out", "revealed 1"]);
  });

  it.each(["smart", "together"] as const)(
    "keeps the content shown and sends one onReveal when a %s reload ends the moment its skeleton is drawn",
    async (reveal) => {
      mount({ loading: false, reveal });
      await expect.poll(() => querySlot("skeleton-reveal-content")).not.toBeNull();
      const before = slot("skeleton-reveal-content");
      holdFades();
      const load = page.getByRole("button", { name: "Load", exact: true }).element();
      // The observer runs before the reveal records the skeleton it drew, as a cached answer lands.
      const observer = new MutationObserver(() => {
        if (querySlot("skeleton-reveal-skeleton") === null) return;
        observer.disconnect();
        load.dispatchEvent(new MouseEvent("click", { bubbles: true }));
      });
      observer.observe(slot("skeleton-reveal"), { childList: true });
      onTestFinished(() => {
        observer.disconnect();
      });
      await press("Reload");
      const onScreen = (name: string): Element | null =>
        document.querySelector(`[data-slot="${name}"]:not([data-exiting])`);
      // The content is back once its own pane is in and no skeleton is on screen.
      await expect
        .poll(() => {
          const content = onScreen("skeleton-reveal-content");
          return content !== null && content !== before && onScreen("skeleton-reveal-skeleton") === null;
        })
        .toBe(true);
      const root = slot("skeleton-reveal");
      let opacity = 1;
      let node: Element | null = onScreen("skeleton-reveal-content")?.querySelector("h3") ?? null;
      for (; node !== null && node !== root; node = node.parentElement) {
        opacity *= Number(getComputedStyle(node).opacity);
      }
      expect(opacity).toBe(1);
      await expect
        .poll(() => {
          finishAnimations();
          return page.getByRole("status", { name: "Revealed" }).element().textContent;
        })
        .toBe("1");
      expect(querySlot("skeleton-reveal-skeleton")).toBeNull();
      expect(document.querySelectorAll('[data-slot="skeleton-reveal-content"]')).toHaveLength(1);
    }
  );

  it("lands content at once when it beats the smart hold", async () => {
    // The planner times the skeleton on the page's `performance` clock, which holds still here, so
    // the content beats the hold however slowly the runner presses Load.
    vi.useFakeTimers({ toFake: ["performance"] });
    onTestFinished(() => {
      vi.useRealTimers();
    });
    mount();
    await pollFrames(() => querySlot("skeleton-reveal-skeleton") !== null, true);
    const skeleton = slot("skeleton-reveal-skeleton");
    // The space is reserved, but nothing shows yet.
    expect(skeleton.getBoundingClientRect().height).toBeGreaterThan(0);
    for (const animation of skeleton.getAnimations()) animation.pause();
    // Every fade the reveal runs starts through `animate`, so the spy records a crossfade on the
    // incoming content even if it has finished before the press's round trip returns.
    const animate = vi.spyOn(Element.prototype, "animate");
    onTestFinished(() => {
      animate.mockRestore();
    });
    await clickHeld(page.getByRole("button", { name: "Load", exact: true }).element());
    const content = slot("skeleton-reveal-content");
    expect(
      animate.mock.contexts.filter((target) => target instanceof Node && content.contains(target))
    ).toEqual([]);
    expect(content.getAnimations({ subtree: true })).toEqual([]);
    await pollFrames(() => querySlot("skeleton-reveal-skeleton"), null);
    await pollFrames(() => page.getByRole("status", { name: "Revealed" }).element().textContent, "1");
  });

  it("draws a block part as one bone of its size", async () => {
    mount();
    await expect.poll(() => querySlot("pay-invoice")).not.toBeNull();
    const button = slot("pay-invoice", slot("skeleton-reveal-ghost"));
    const bones = slot("skeleton-reveal-bones");
    // The heading, the line and the button.
    await expect.poll(() => bones.children.length).toBe(3);
    const box = (element: Element | undefined) => {
      const rect = element?.getBoundingClientRect();
      return rect && [rect.left, rect.top, rect.width, rect.height].map(Math.round);
    };
    expect([...bones.children].map((bone) => box(bone))).toContainEqual(box(button));
  });

  it("draws each reveal's bones in its own layer when one reveal holds another", async () => {
    mount({ nested: true });
    await expect
      .poll(() => document.querySelectorAll('[data-slot="skeleton-reveal-skeleton"]').length)
      .toBe(2);
    const [outer, inner] = document.querySelectorAll('[data-slot="skeleton-reveal-skeleton"]');
    const layer = (pane: Element | undefined): Element | null =>
      pane?.querySelector(':scope > [data-slot="skeleton-reveal-bones"]') ?? null;
    // The outer ghost: the card's heading, line and button, and the inner reveal's line, which its
    // ghost lays out. The inner ghost: its one line.
    await expect.poll(() => layer(outer)?.children.length).toBe(4);
    await expect.poll(() => layer(inner)?.children.length).toBe(1);
  });

  it("holds its own first skeleton when the consumer's root holds an element of its own", async () => {
    mount({ extra: true });
    await expect.poll(() => querySlot("skeleton-reveal-skeleton")).not.toBeNull();
    expect(getComputedStyle(slot("skeleton-reveal-skeleton")).opacity).toBe("0");
    expect(page.getByTestId("root-extra").element().getAnimations()).toEqual([]);
  });

  it("moves its own panes when the consumer's root holds an element of its own", async () => {
    mount({ extra: true, reveal: "together" });
    await expect.poll(() => querySlot("skeleton-reveal-skeleton")).not.toBeNull();
    const extra = page.getByTestId("root-extra").element();
    await press("Load");
    // The content's pieces fade in.
    await expect
      .poll(() => querySlot("skeleton-reveal-content")?.getAnimations({ subtree: true }).length ?? 0)
      .toBeGreaterThan(0);
    expect(extra.getAnimations()).toEqual([]);
    finishAnimations();
    await expect.element(page.getByRole("status", { name: "Revealed" })).toHaveTextContent("1");
    expect(getComputedStyle(extra).opacity).toBe("1");
  });

  it("redraws the bones at the font watch's next check when a face that already loaded is added", async () => {
    useFakeTimeouts();
    const family = "Fuse Effect Font Watch";
    const url = new URL(interUrl, location.href);
    url.searchParams.set("family", family);
    const face = new FontFace(family, `url(${url.href})`);
    onTestFinished(() => {
      document.fonts.delete(face);
    });
    await face.load();
    mount({ font: family });
    await pollFrames(() => querySlot("skeleton-reveal-bones")?.children.length, 1);
    // The pane's observer delivers its first size a frame after the mount's measure, and measures
    // again a frame later, in whatever face the line has then.
    await firstResize(slot("skeleton-reveal-skeleton"));
    await nextFrames(1);
    const widths = () => {
      const text = slot("skeleton-reveal-ghost").querySelector("p");
      if (text === null) throw new Error("expected the ghost's line");
      const range = document.createRange();
      range.selectNodeContents(text);
      const bone = slot("skeleton-reveal-bones").children.item(0);
      return {
        bone: Math.round(bone?.getBoundingClientRect().width ?? 0),
        text: Math.round(range.getBoundingClientRect().width),
      };
    };
    const fallback = widths();
    expect(fallback.bone).toBe(fallback.text);
    document.fonts.add(face);
    const loaded = widths().text;
    expect(loaded).not.toBe(fallback.text);
    // No event reports the add, so the measures already due keep the fallback width.
    await nextFrames(3);
    expect(widths().bone).toBe(fallback.bone);
    vi.advanceTimersToNextTimer();
    await pollFrames(() => widths().bone, loaded);
  });

  it("keeps the content and its draft when a label is added", async () => {
    mount({ loading: false, form: true, label: null });
    const field = page.getByRole("textbox", { name: "Reference" });
    await field.fill("Invoice draft");
    const label = page.getByRole("button", { name: "Set loading label" });
    label.element().dispatchEvent(new MouseEvent("click", { bubbles: true }));
    await expect.element(label).toHaveAttribute("aria-pressed", "true");
    const input = field.element();
    if (!(input instanceof HTMLInputElement)) throw new Error("expected the reference field");
    expect(input.value).toBe("Invoice draft");
    expect(document.activeElement).toBe(input);
  });

  it("keeps the ghost and the outgoing content out of their form", async () => {
    mount({ loading: false, form: true });
    await expect.element(page.getByRole("button", { name: "Pay" })).toBeInTheDocument();
    const form = page.getByRole("form", { name: "Payment" }).element();
    if (!(form instanceof HTMLFormElement)) throw new Error("expected a form");
    // While it is the content on screen, the empty required input blocks the form, and its button
    // is the form's default.
    expect(page.getByRole("button", { name: "Pay" }).element().matches(":default")).toBe(true);
    expect(new FormData(form).getAll("reference")).toEqual([""]);
    expect(new FormData(form).getAll("plan")).toEqual(["a"]);
    expect(form.checkValidity()).toBe(false);

    // A refetch: under `smart` the content stays on screen through the skeleton's hold.
    await press("Reload");
    await expect.poll(() => slot("skeleton-reveal-content").hasAttribute("data-exiting")).toBe(true);
    const leaving = slot("skeleton-reveal-content");
    expect(leaving.querySelector("fieldset")?.inert).toBe(true);
    expect(new FormData(form).getAll("reference")).toEqual([]);
    expect(new FormData(form).getAll("plan")).toEqual([]);
    expect(form.checkValidity()).toBe(true);
    // No submit button is the form's default any more.
    expect(form.querySelector("button:default")).toBeNull();
  });
});

const ServerInvoice = Schema.Struct({ number: Schema.String });
type ServerInvoice = typeof ServerInvoice.Type;
const InvoiceReveal = makeSkeletonReveal({ data: ServerInvoice });

const StatementProps = Schema.Struct({
  data: Schema.NullOr(ServerInvoice),
  sample: Schema.NullOr(ServerInvoice),
  label: Schema.NullOr(Schema.String),
});

const StatementMessage = UiSchema.TaggedEnum({
  Loaded: { data: Schema.NullOr(ServerInvoice), loading: Schema.Boolean },
});

/** A data reveal of one invoice, with buttons that load data, clear it and refetch it. */
const Statement = Html.component({
  name: "Statement",
  props: StatementProps,
  model: Schema.Struct({ data: Schema.NullOr(ServerInvoice), loading: Schema.Boolean }),
  message: StatementMessage,
}).make({
  init: ({ props }) => ({ data: props.data, loading: false }),
  update: { Loaded: ($, { data, loading }) => $.set({ data, loading }) },
  view: (h, model) =>
    h.div.children(
      InvoiceReveal(h, {
        props: {
          data: model.data,
          sample: h.props.sample ?? undefined,
          loading: model.loading,
          reveal: "together",
        },
        label: h.props.label ?? undefined,
        render: (invoice: ServerInvoice) =>
          h.label.children(invoice.number, h.input.attrs({ name: "invoice", required: "" })),
      }),
      h.button
        .attr("aria-label", "Load 4711")
        .on("click", StatementMessage.Loaded({ data: { number: "Invoice 4711" }, loading: false })),
      h.button
        .attr("aria-label", "Clear")
        .on("click", StatementMessage.Loaded({ data: null, loading: false })),
      h.button
        .attr("aria-label", "Refetch 4712")
        .on("click", StatementMessage.Loaded({ data: { number: "Invoice 4712" }, loading: true }))
    ),
});

const STATEMENT: typeof StatementProps.Type = {
  data: null,
  sample: { number: "Invoice 0000" },
  label: "Henter faktura",
};

const ghostText = (): string | null | undefined => querySlot("skeleton-reveal-ghost")?.textContent;

describe("SkeletonReveal data form", () => {
  it("draws a reload's skeleton from the last data shown, and a refetch's from the data on screen", async () => {
    mountEffect((container, key) => BrowserHost.mount(Statement, STATEMENT, container, { key }));
    await expect.poll(ghostText).toBe("Invoice 0000");
    await page.getByRole("button", { name: "Load 4711" }).click();
    await expect.poll(() => querySlot("skeleton-reveal-content")?.textContent).toBe("Invoice 4711");
    finishAnimations();
    await expect.poll(() => querySlot("skeleton-reveal-skeleton")).toBeNull();

    await page.getByRole("button", { name: "Clear" }).click();
    await expect.poll(ghostText).toBe("Invoice 4711");
    finishAnimations();
    await expect.poll(() => querySlot("skeleton-reveal-content")).toBeNull();

    await page.getByRole("button", { name: "Refetch 4712" }).click();
    await expect.poll(ghostText).toBe("Invoice 4712");
    expect(slot("skeleton-reveal").getAttribute("aria-busy")).toBe("true");
  });

  it("draws three lines with no data, last data or sample", async () => {
    mountEffect((container, key) =>
      BrowserHost.mount(Statement, { ...STATEMENT, sample: null }, container, { key })
    );
    await expect.poll(() => querySlot("skeleton-reveal-bones")?.children.length).toBe(3);
    const ghost = slot("skeleton-reveal-ghost");
    expect(ghost.querySelectorAll('[data-skeleton="block"]')).toHaveLength(3);
    expect(ghost.querySelector("input")).toBeNull();
  });
});

// Expectations come from React Fuse's skeleton-reveal.browser.test.tsx, "server HTML".
describe("SkeletonReveal server HTML", () => {
  /** Server-renders a tree and parses the HTML without running or hydrating anything in it. */
  const serverDocument = async (props: typeof StatementProps.Type): Promise<Document> => {
    const rendered = await Effect.runPromise(HtmlServer.renderToHtml(Statement, props));
    expect(rendered.failures).toEqual([]);
    return new DOMParser().parseFromString(`<body>${rendered.html}</body>`, "text/html");
  };
  const within = (document: Document, name: string): Element | null =>
    document.querySelector(`[data-slot="${name}"]`);

  it("is busy and labelled, with an inert skeleton hidden from assistive tech and no bones yet", async () => {
    const document = await serverDocument(STATEMENT);
    expect(within(document, "skeleton-reveal")?.getAttribute("aria-busy")).toBe("true");
    expect(within(document, "skeleton-reveal-label")?.textContent).toBe("Henter faktura");
    const skeleton = within(document, "skeleton-reveal-skeleton");
    expect(skeleton?.getAttribute("aria-hidden")).toBe("true");
    expect(skeleton?.hasAttribute("inert")).toBe(true);
    // Not measured: the stylesheet's first-paint fallback applies until the client draws bones.
    expect(skeleton?.hasAttribute("data-measured")).toBe(false);
    expect(within(document, "skeleton-reveal-bones")?.children).toHaveLength(0);
    expect(within(document, "skeleton-reveal-ghost")?.textContent).toBe("Invoice 0000");
    expect(within(document, "skeleton-reveal-content")).toBeNull();
  });

  it.each(["children", "data"] as const)(
    "draws sibling %s reveals told apart by their roots' keys, one with its own label",
    async (form) => {
      const Siblings = Html.component({
        name: "SiblingsServer",
        model: Schema.Null,
        message: Schema.Never,
      }).make({
        init: () => null,
        update: ($) => $.model,
        view: (h) =>
          form === "children"
            ? h.div.children(
                SkeletonReveal(h, {
                  props: { loading: true },
                  label: "Loading orders",
                  element: h.div.key("orders"),
                  content: h.p.children("Orders"),
                }),
                SkeletonReveal(h, {
                  props: { loading: true },
                  element: h.div.key("invoices"),
                  content: h.p.children("Invoices"),
                })
              )
            : h.div.children(
                InvoiceReveal(h, {
                  props: { data: null },
                  label: "Loading orders",
                  element: h.div.key("orders"),
                  render: (invoice) => h.p.children(invoice.number),
                }),
                InvoiceReveal(h, {
                  props: { data: null },
                  element: h.div.key("invoices"),
                  render: (invoice) => h.p.children(invoice.number),
                })
              ),
      });
      const rendered = await Effect.runPromise(HtmlServer.renderToHtml(Siblings, {}));
      expect(rendered.failures).toEqual([]);
      const labels = new DOMParser()
        .parseFromString(`<body>${rendered.html}</body>`, "text/html")
        .querySelectorAll('[data-slot="skeleton-reveal-label"]');
      expect([...labels].map((label) => label.textContent)).toEqual(["Loading orders", "Loading"]);
    }
  );

  it("defaults the label to the locale dictionary", async () => {
    const Provided = Html.component({
      name: "ProvidedServer",
      props: Schema.Struct({ locale: Schema.Literals(["nb-NO", "en-US"]) }),
      model: Schema.Struct({}),
      message: Schema.Never,
    }).make({
      init: () => ({}),
      update: ($) => $.model,
      view: (h) =>
        LocaleProvider(h, {
          props: { locale: h.props.locale },
          view: () => SkeletonReveal(h, { props: { loading: true }, content: h.p.children("Sum") }),
        }),
    });
    const label = async (locale: "nb-NO" | "en-US") => {
      const rendered = await Effect.runPromise(HtmlServer.renderToHtml(Provided, { locale }));
      return new DOMParser()
        .parseFromString(`<body>${rendered.html}</body>`, "text/html")
        .querySelector('[data-slot="skeleton-reveal-label"]')?.textContent;
    };
    expect([await label("nb-NO"), await label("en-US")]).toEqual(["Laster", "Loading"]);
  });

  it("keeps the ghost's controls out of their form from the first paint", async () => {
    const document = await serverDocument(STATEMENT);
    const input = within(document, "skeleton-reveal-ghost")?.querySelector("input");
    expect(input?.closest("fieldset")?.disabled).toBe(true);
    expect(input?.matches(":disabled")).toBe(true);
  });

  it("renders data as enabled content, not busy, with no label or skeleton", async () => {
    const document = await serverDocument({ ...STATEMENT, data: { number: "Invoice 4711" } });
    expect(within(document, "skeleton-reveal")?.getAttribute("aria-busy")).toBe("false");
    const content = within(document, "skeleton-reveal-content");
    expect(content?.textContent).toBe("Invoice 4711");
    expect(content?.querySelector("input")?.matches(":disabled")).toBe(false);
    expect(within(document, "skeleton-reveal-label")).toBeNull();
    expect(within(document, "skeleton-reveal-skeleton")).toBeNull();
  });
});

const SecondMessage = UiSchema.TaggedEnum({ Shown: {} });

/** A reveal the server renders, and a second one the client adds after hydration. */
const Twice = Html.component({
  name: "Twice",
  props: Schema.Struct({ label: Schema.NullOr(Schema.String) }),
  model: Schema.Struct({ second: Schema.Boolean }),
  message: SecondMessage,
}).make({
  init: () => ({ second: false }),
  update: { Shown: ($) => $.set({ second: true }) },
  view: (h, model) => {
    const reveal = (key: string) =>
      SkeletonReveal(h, {
        key,
        props: { loading: true },
        label: h.props.label ?? undefined,
        content: h.p.attr("data-testid", key).children("Faktura 4711"),
      });
    return h.div.children(
      reveal("served"),
      model.second ? reveal("client") : null,
      h.button.attr("aria-label", "Second").on("click", SecondMessage.Shown())
    );
  },
});

/** The skeleton pane of the reveal whose content carries `testId`. */
const skeletonOf = (testId: string): HTMLElement => {
  const pane = document
    .querySelector(`[data-testid="${testId}"]`)
    ?.closest('[data-slot="skeleton-reveal-skeleton"]');
  if (!(pane instanceof HTMLElement)) throw new Error(`expected the skeleton of ${testId}`);
  return pane;
};

// Expectations come from React Fuse's SkeletonReveal: a skeleton the server rendered is already on
// screen, so hydration shows it at once and counts it as shown long enough, while a skeleton the
// client mounts is held back under `smart`.
describe("SkeletonReveal hydration", () => {
  it.each([
    { label: "Henter faktura", reader: "a label" },
    { label: null, reader: "the provider's dictionary" },
  ])(
    "shows the server's skeleton at once, named by $reader, and holds one the client adds",
    async ({ label }) => {
      const { rebuilt } = await serveAndHydrate(
        (key) => HtmlServer.renderToHtml(Twice, { label }, { key }),
        (container, state) => HtmlHydrate.hydrateEffect(Twice, { label }, container, state)
      );
      // The bones are the client's own drawing, measured once the page has adopted the ghost.
      expect(rebuilt().filter((element) => !element.matches("[data-skeleton-bone]"))).toEqual([]);
      expect(getComputedStyle(skeletonOf("served")).opacity).toBe("1");
      expect(skeletonOf("served").getAnimations()).toEqual([]);

      // The hold lasts 150 ms, which a loaded machine can spend before the press returns.
      holdFades();
      await page.getByRole("button", { name: "Second" }).click();
      await expect.poll(() => document.querySelector('[data-testid="client"]')).not.toBeNull();
      expect(getComputedStyle(skeletonOf("client")).opacity).toBe("0");
    }
  );

  it("brings the content in over a hydrated skeleton instead of landing it at once", async () => {
    await serveAndHydrate(
      (key) => HtmlServer.renderToHtml(Invoice, DEFAULTS, { key }),
      (container, state) => HtmlHydrate.hydrateEffect(Invoice, DEFAULTS, container, state)
    );
    await press("Load");
    const content = slot("skeleton-reveal-content");
    expect(content.getAnimations({ subtree: true }).length).toBeGreaterThan(0);
  });
});
