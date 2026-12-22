import * as DateTime from "effect/DateTime";
import * as Layer from "effect/Layer";
import * as Schema from "effect/Schema";
import * as Component from "effect/ui/Component";
import * as BrowserHost from "effect/ui/html/BrowserHost";
import * as Html from "effect/ui/html/Html";
import * as UiSchema from "effect/ui/UiSchema";
import type * as View from "effect/ui/View";
import { describe, expect, it, onTestFinished } from "vitest";
import { page } from "vitest/browser";

import { nextFrames } from "../../fuse/test/animation-frames.ts";
import "../dist/styles.css";
import "../dist/themes.css";
import { AlertDialog } from "../src/alert-dialog";
import { Autocomplete } from "../src/autocomplete";
import { Combobox } from "../src/combobox";
import { DatePicker } from "../src/date-picker";
import { DateRangePicker } from "../src/date-range-picker";
import { Dialog } from "../src/dialog";
import { DropdownMenu } from "../src/dropdown-menu";
import { NavigationMenu } from "../src/navigation-menu";
import { PhoneNumberField } from "../src/phone-number-field";
import { Popover } from "../src/popover";
import { Select } from "../src/select";
import { Sheet } from "../src/sheet";
import { SkeletonReveal } from "../src/skeleton";
import { Toast } from "../src/toast";
import { Tooltip } from "../src/tooltip";
import {
  initialTourSession,
  memoryTourStorage,
  Tour,
  TourAutoStart,
  TourPopup,
  TourSession,
  TourStore,
} from "../src/tour";
import { datePickerView } from "./date-picker-view";
import { dateRangePickerView } from "./date-range-picker-view";
import { holdFades } from "./hold-fades";
import { mountEffect } from "./mount";
import { welcome } from "./tour-fixtures";

// Expectations come from React Fuse's skeleton-reveal-exclusion.browser.test.tsx: content on its
// way out keeps the selection of its native radios while the ghost draws a copy of them, whatever
// form they belong to, and the ghost and the content on its way out open no overlay.

const slot = (name: string, within: ParentNode = document): HTMLElement => {
  const element = within.querySelector(`[data-slot="${name}"]`);
  if (!(element instanceof HTMLElement)) throw new Error(`expected [data-slot="${name}"]`);
  return element;
};

const LoadMessage = UiSchema.TaggedEnum({ Loaded: { loading: Schema.Boolean } });

const RadiosProps = Schema.Struct({
  /** `forms`: two forms, each with its own group; `group`: one group of the content's own. */
  layout: Schema.Literals(["forms", "group"]),
});

/** A reveal around native radios named `plan`, with buttons that load and reload it. */
const Plans = Html.component({
  name: "SkeletonRevealPlans",
  props: RadiosProps,
  model: Schema.Struct({ loading: Schema.Boolean }),
  message: LoadMessage,
}).make({
  init: () => ({ loading: false }),
  update: { Loaded: ($, { loading }) => $.evolve({ loading }) },
  view: (h, model) => {
    const radios = (checked: string) =>
      ["fixed", "spot"].map((value) =>
        h.label.key(value).children(
          h.input.attrs({
            type: "radio",
            name: "plan",
            value,
            checked: value === checked ? "" : undefined,
          }),
          value
        )
      );
    const content =
      h.props.layout === "forms"
        ? h.div.children(
            h.form.attr("aria-label", "Plan, fixed first").children(radios("fixed")),
            h.form.attr("aria-label", "Plan, spot first").children(radios("spot"))
          )
        : h.div.attr("role", "radiogroup").attr("aria-label", "Plan").children(radios("fixed"));
    return h.div.children(
      SkeletonReveal(h, { props: { loading: model.loading, reveal: "smart" }, label: "Henter", content }),
      h.button.attr("aria-label", "Reload").on("click", LoadMessage.Loaded({ loading: true })),
      h.button.attr("aria-label", "Load").on("click", LoadMessage.Loaded({ loading: false }))
    );
  },
});

const mountPlans = (layout: "forms" | "group", parent?: ParentNode) =>
  mountEffect((container, key) => BrowserHost.mount(Plans, { layout }, container, { key }), parent);

/** The content pane on its way out, after the skeleton that replaced it. */
const leavingPane = (within: ParentNode = document): HTMLElement => {
  const leaving = slot("skeleton-reveal-skeleton", within).nextElementSibling;
  if (!(leaving instanceof HTMLElement) || leaving.dataset.slot !== "skeleton-reveal-content") {
    throw new Error("expected the outgoing content pane");
  }
  if (!leaving.hasAttribute("data-exiting")) throw new Error("expected the pane to be leaving");
  return leaving;
};

describe("SkeletonReveal outgoing radios", () => {
  it("keeps each form's selection in its own native radios while it leaves", async () => {
    mountPlans("forms");
    await expect.element(page.getByRole("radio", { name: "spot" }).first()).toBeInTheDocument();
    await nextFrames(2);
    await page.getByRole("button", { name: "Reload" }).click();
    await expect.poll(() => document.querySelector('[data-slot="skeleton-reveal-skeleton"]')).not.toBeNull();
    const leaving = leavingPane();
    const checked = [...leaving.querySelectorAll("input")].filter((radio) => radio.checked);
    expect(
      checked.map((radio) => `${radio.closest("form")?.getAttribute("aria-label")}: ${radio.value}`)
    ).toEqual(["Plan, fixed first: fixed", "Plan, spot first: spot"]);
  });

  it("keeps the radio the user picked checked while the content leaves", async () => {
    mountPlans("group");
    await nextFrames(2);
    const spot = page.getByRole("radio", { name: "spot" }).element();
    if (!(spot instanceof HTMLInputElement)) throw new Error("expected the Spot radio");
    spot.click();
    expect(spot.checked).toBe(true);
    await page.getByRole("button", { name: "Reload" }).click();
    await expect.poll(() => document.querySelector('[data-slot="skeleton-reveal-skeleton"]')).not.toBeNull();
    const leaving = leavingPane();
    expect(leaving.contains(spot)).toBe(true);
    for (const animation of leaving.getAnimations()) animation.pause();
    const ghostFixed = slot("skeleton-reveal-ghost").querySelector<HTMLInputElement>('input[value="fixed"]');
    expect(ghostFixed?.checked, "the ghost's Fixed radio is checked").toBe(true);
    expect(spot.checked).toBe(true);
    // The outgoing radios keep their name, so author styles that select it still match.
    expect(spot.matches('[name="plan"]')).toBe(true);
  });

  // A form named `host` is a named property of its document, so `document.host` is that form. The
  // frame's nodes come from its own realm, which `instanceof` checks against this one reject, so
  // each mount that checked its node that way did nothing there, and the reveal stalled loading.
  it("reveals in a same-origin frame with a form named host, keeping the picked radio while it leaves", async () => {
    const frame = document.createElement("iframe");
    document.body.append(frame);
    onTestFinished(() => {
      frame.remove();
    });
    const frameDocument = frame.contentDocument;
    if (frameDocument === null) throw new Error("expected a same-origin frame");
    const host = frameDocument.createElement("form");
    host.name = "host";
    frameDocument.body.append(host);
    mountPlans("group", frameDocument.body);
    await expect.poll(() => frameDocument.querySelector('input[value="spot"]')).not.toBeNull();
    await nextFrames(2);
    const spot = frameDocument.querySelector<HTMLInputElement>('input[value="spot"]');
    if (spot === null) throw new Error("expected the Spot radio");
    spot.click();
    frameDocument.querySelector<HTMLButtonElement>('button[aria-label="Reload"]')?.click();
    // The skeleton goes in, and the content leaves after it with the radio the user picked still
    // checked and enabled. The ghost's copy sits in a disabled fieldset, so it cannot pass for it.
    await expect
      .poll(() => frameDocument.querySelector('[data-slot="skeleton-reveal-skeleton"]'))
      .not.toBeNull();
    expect(frameDocument.querySelector('[aria-busy="true"]')?.contains(spot)).toBe(true);
    expect(spot.isConnected).toBe(true);
    expect(spot.checked).toBe(true);
    expect(spot.matches(":enabled")).toBe(true);
    // The load ends the reveal: one content pane, no longer busy.
    frameDocument.querySelector<HTMLButtonElement>('button[aria-label="Load"]')?.click();
    await expect.poll(() => frameDocument.querySelector('[aria-busy="true"]')).toBeNull();
    await expect
      .poll(() => frameDocument.querySelectorAll('[data-slot="skeleton-reveal-content"]').length)
      .toBe(1);
    expect(frameDocument.querySelector('[data-slot="skeleton-reveal-skeleton"]')).toBeNull();
  });

  it("puts the radios back in their own group when the content stays after all", async () => {
    mountPlans("group");
    const picked = page.getByRole("radio", { name: "spot" });
    await expect.element(picked).toBeInTheDocument();
    const spot = picked.element();
    if (!(spot instanceof HTMLInputElement)) throw new Error("expected the Spot radio");
    spot.click();
    expect(spot.checked).toBe(true);
    const reload = page.getByRole("button", { name: "Reload" }).element();
    const load = page.getByRole("button", { name: "Load" }).element();
    if (!(reload instanceof HTMLElement) || !(load instanceof HTMLElement))
      throw new Error("expected the buttons");
    // Isolation assigns the private form before it queues the render that inserts the skeleton.
    // Dispatch Load in the observer so the content stays even if the reload's render was deferred.
    let atLoad: { form: string; skeleton: Element | null } | undefined;
    const observer = new MutationObserver(() => {
      if (spot.form === null) return;
      observer.disconnect();
      atLoad = {
        form: spot.form.id,
        skeleton: document.querySelector('[data-slot="skeleton-reveal-skeleton"]'),
      };
      load.click();
    });
    observer.observe(spot, { attributeFilter: ["form"] });
    onTestFinished(() => observer.disconnect());
    reload.click();

    await expect.poll(() => atLoad?.form).toMatch(/^fuse-skeleton-reveal-radios-/u);
    expect(atLoad?.skeleton).toBeNull();
    await expect.poll(() => spot.getAttribute("form")).toBeNull();
    expect(picked.element()).toBe(spot);
    expect(document.querySelector('[data-slot="skeleton-reveal-skeleton"]')).toBeNull();
    expect(document.querySelectorAll('[data-slot="skeleton-reveal-content"]')).toHaveLength(1);
    const shown = slot("skeleton-reveal-content");
    const radios = [...shown.querySelectorAll("input")];
    expect(
      radios.map((radio) => [radio.value, radio.name, radio.checked, radio.getAttribute("form")])
    ).toEqual([
      ["fixed", "plan", false, null],
      ["spot", "plan", true, null],
    ]);
    expect(document.querySelector('form[id^="fuse-skeleton-reveal-radios-"]')).toBeNull();
  });
});

const ExitMessage = UiSchema.TaggedEnum({
  Loaded: { loading: Schema.Boolean },
  Rewrote: {},
  Added: {},
});

/**
 * A reveal in a form, whose content the consumer changes while it leaves, beside a form with a
 * checked radio of the content's group name. `Rewrote` points an input and the content's checked
 * radio at that form by their `form` attribute and the label at the input again, and `Added` adds a
 * required input.
 */
const ChangingForm = Html.component({
  name: "SkeletonRevealChangingForm",
  model: Schema.Struct({ loading: Schema.Boolean, rewritten: Schema.Boolean, added: Schema.Boolean }),
  message: ExitMessage,
}).make({
  init: () => ({ loading: false, rewritten: false, added: false }),
  update: {
    Loaded: ($, { loading }) => $.evolve({ loading }),
    Rewrote: ($) => $.evolve({ rewritten: () => true }),
    Added: ($) => $.evolve({ added: () => true }),
  },
  view: (h, model) => {
    const content = h.div.children(
      h.label.attr("for", model.rewritten ? "exit-reference" : "exit-reference-old").children("Reference"),
      h.input.attrs({ id: "exit-reference", name: "reference" }),
      h.input.attrs({ name: "owned", value: "o", form: model.rewritten ? "exit-other" : "exit-payment" }),
      h.input.attrs({
        type: "radio",
        name: "plan",
        value: "a",
        checked: "",
        form: model.rewritten ? "exit-other" : undefined,
      }),
      model.added ? h.input.attrs({ name: "late", required: "" }) : null
    );
    return h.div.children(
      h.form
        .attrs({ id: "exit-payment", "aria-label": "Payment" })
        .children(SkeletonReveal(h, { props: { loading: model.loading }, label: "Henter", content })),
      h.form
        .attrs({ id: "exit-other", "aria-label": "Other" })
        .children(
          h.input.attrs({ type: "radio", name: "plan", value: "b", checked: "", "aria-label": "Other plan" })
        ),
      h.button.attr("aria-label", "Reload").on("click", ExitMessage.Loaded({ loading: true })),
      h.button.attr("aria-label", "Rewrite").on("click", ExitMessage.Rewrote()),
      h.button.attr("aria-label", "Add").on("click", ExitMessage.Added())
    );
  },
});

describe("SkeletonReveal outgoing controls", () => {
  it("keeps the live radio checked and the leaving content out of every form while the content changes", async () => {
    mountEffect((container, key) => BrowserHost.mount(ChangingForm, {}, container, { key }));
    await expect.element(page.getByRole("form", { name: "Payment" })).toBeInTheDocument();
    await nextFrames(2);
    const [payment, other] = document.querySelectorAll("form[aria-label]");
    if (!(payment instanceof HTMLFormElement) || !(other instanceof HTMLFormElement))
      throw new Error("expected the two forms");
    const live = page.getByRole("radio", { name: "Other plan" }).element();
    if (!(live instanceof HTMLInputElement)) throw new Error("expected the Other form's radio");
    await page.getByRole("button", { name: "Reload" }).click();
    await expect.poll(() => document.querySelector('[data-slot="skeleton-reveal-skeleton"]')).not.toBeNull();
    const leaving = leavingPane();
    for (const animation of leaving.getAnimations({ subtree: true })) animation.pause();
    expect([...new FormData(payment).keys()]).toEqual([]);
    const own = <E extends Element>(selector: string, type: new () => E): E => {
      const found = leaving.querySelector(selector);
      if (!(found instanceof type)) throw new Error(`expected ${selector} in the leaving pane`);
      return found;
    };
    const press = (name: "Rewrite" | "Add"): void => {
      page
        .getByRole("button", { name })
        .element()
        .dispatchEvent(new MouseEvent("click", { bubbles: true }));
    };

    // The skeleton's ghost and the leaving content each hold a checked copy of the radio. Pointed
    // at the Other form, either copy would join its group and uncheck the radio there.
    press("Rewrite");
    await expect
      .poll(() => slot("skeleton-reveal-ghost").querySelector('input[name="owned"]')?.getAttribute("form"))
      .toBe("exit-other");
    await nextFrames(1);
    expect(live.checked, "the Other form's radio").toBe(true);
    // The leaving content keeps what it last drew.
    expect(own('input[type="radio"]', HTMLInputElement).form?.id).toMatch(/^fuse-skeleton-reveal-radios-/u);
    expect(own('input[name="owned"]', HTMLInputElement).form).toBeNull();
    expect(own("label", HTMLLabelElement).control, "the leaving label's control").toBeNull();
    expect([...new FormData(other).keys()], "the Other form").toEqual(["plan"]);

    press("Add");
    await expect.poll(() => slot("skeleton-reveal-ghost").querySelector('input[name="late"]')).not.toBeNull();
    await nextFrames(1);
    expect(leaving.isConnected).toBe(true);
    expect(leaving.querySelector('input[name="late"]'), "the leaving content's copy").toBeNull();
    expect([...new FormData(payment).keys()], "the Payment form").toEqual([]);
    expect(payment.checkValidity(), "the added required input").toBe(true);
    expect(live.checked, "the Other form's radio").toBe(true);

    // A component in the content that redraws itself still writes into the leaving pane, which
    // these writes stand in for.
    own('input[name="owned"]', HTMLInputElement).setAttribute("form", "exit-payment");
    const late = document.createElement("input");
    late.name = "late";
    late.required = true;
    own("div", HTMLDivElement).append(late);
    await expect.poll(() => own('input[name="owned"]', HTMLInputElement).form).toBeNull();
    expect(late.form).toBeNull();
    expect(payment.checkValidity(), "the inserted required input").toBe(true);
  });
});

const NestedMessage = UiSchema.TaggedEnum({ InnerLoaded: { loading: Schema.Boolean } });

/** A loading reveal whose content is a second reveal around a checked native radio. */
const NestedReveals = Html.component({
  name: "SkeletonRevealNested",
  model: Schema.Struct({ inner: Schema.Boolean }),
  message: NestedMessage,
}).make({
  init: () => ({ inner: false }),
  update: { InnerLoaded: ($, { loading }) => $.evolve({ inner: () => loading }) },
  view: (h, model) =>
    h.form.children(
      SkeletonReveal(h, {
        key: "outer",
        props: { loading: true },
        label: "Henter",
        content: SkeletonReveal(h, {
          key: "inner",
          props: { loading: model.inner, reveal: "together" },
          label: "Henter",
          content: h.input.attrs({ type: "radio", name: "plan", value: "a", checked: "" }),
        }),
      }),
      h.button
        .attrs({ type: "button", "aria-label": "Reload inner" })
        .on("click", NestedMessage.InnerLoaded({ loading: true }))
    ),
});

describe("SkeletonReveal nested reveals", () => {
  // Each guard of a reveal's radios moves a radio another guard holds back to its own group, so two
  // that both claimed the inner reveal's radios would wake each other's observer without end.
  it("settles each radio in one private group when a reveal's skeleton holds another reveal", async () => {
    mountEffect((container, key) => BrowserHost.mount(NestedReveals, {}, container, { key }));
    await expect
      .poll(() => document.querySelector('[data-slot="skeleton-reveal-ghost"] input'))
      .not.toBeNull();
    const groups = () => [
      ...[...document.querySelectorAll<HTMLInputElement>('input[type="radio"]')].map((radio) => radio.name),
      document.querySelectorAll('form[id^="fuse-skeleton-reveal-radios-"]').length,
    ];
    await nextFrames(3);
    const settled = groups();
    await nextFrames(3);
    expect(groups()).toEqual(settled);

    // The inner reveal loads too: its leaving content and its ghost sit in the outer ghost. The
    // content stays only while its fade runs, which a slow machine finishes within a few frames.
    holdFades();
    page
      .getByRole("button", { name: "Reload inner" })
      .element()
      .dispatchEvent(new MouseEvent("click", { bubbles: true }));
    await expect.poll(() => document.querySelectorAll('input[type="radio"]').length).toBeGreaterThan(1);
    await nextFrames(3);
    const reloaded = groups();
    await nextFrames(3);
    expect(groups()).toEqual(reloaded);
  });
});

/** Each overlay a case draws held open in the reveal's content, one per row. */
const OVERLAYS = [
  "dialog",
  "alert-dialog",
  "sheet",
  "popover",
  "dropdown-menu",
  "dropdown-menu-backdrop",
  "select",
  "select-backdrop",
  "tooltip",
  "phone-number-field",
  "navigation-menu",
  "combobox",
  "autocomplete",
  "date-picker",
  "date-range-picker",
  "toast",
] as const;

type OverlayName = (typeof OVERLAYS)[number];

const OverlaysProps = Schema.Struct({ overlay: Schema.Literals(OVERLAYS), loading: Schema.Boolean });

const IGNORE = { RequestedOpen: () => undefined, RequestedClose: () => undefined, Settled: () => undefined };

const FRUITS = [{ value: "apple", label: "Apple" }];

const day = (iso: string): DateTime.Utc => DateTime.makeUnsafe(`${iso}T00:00:00Z`);

/** One overlay the consumer's model holds open. */
const overlayView = <Msg>(h: Html.H<Msg>, overlay: OverlayName): View.Content<Msg> => {
  switch (overlay) {
    case "dialog":
      return Dialog(h, {
        props: { open: true },
        onEmit: IGNORE,
        view: (dialog) => h.div.children(dialog.content({}, dialog.title(h.h2).children("Confirm plan"))),
      });
    case "alert-dialog":
      return AlertDialog(h, {
        props: { open: true },
        onEmit: IGNORE,
        view: (alert) =>
          h.div.children(
            alert.content(
              { title: "Cancel the contract?", actionLabel: "Cancel contract" },
              "The contract ends on 1 June."
            )
          ),
      });
    case "sheet":
      return Sheet(h, {
        props: { open: true },
        onEmit: { ...IGNORE, Snapped: () => undefined },
        view: (sheet) => h.div.children(sheet.panel({}, sheet.title(h.h2).children("Filters"))),
      });
    case "popover":
      return Popover(h, {
        props: { open: true },
        onEmit: IGNORE,
        view: (popover) =>
          h.div.children(
            popover.trigger({ element: h.button }).children("Plan"),
            popover.content({}, popover.title(h.h2).children("Fixed price"))
          ),
      });
    case "dropdown-menu":
    case "dropdown-menu-backdrop":
      return DropdownMenu(h, {
        props: { open: true, items: [{ value: "profile", label: "Profile" }] },
        onEmit: {
          ...IGNORE,
          Picked: () => undefined,
          Highlighted: () => undefined,
          RequestedQuery: () => undefined,
        },
        view: (menu) =>
          h.div.children(
            menu.trigger({ element: h.button }).children("Account"),
            // A consumer may draw the backdrop beside the popup, a popover of its own.
            overlay === "dropdown-menu-backdrop" ? menu.backdrop(h.div) : null,
            menu.content({}, menu.item({ element: h.div, value: "profile" }).children("Profile"))
          ),
      });
    case "select":
    case "select-backdrop":
      return Select(h, {
        props: {
          open: true,
          value: null,
          items: [{ value: "apple", label: "Apple" }],
          placeholder: "Pick a fruit",
        },
        onEmit: { ...IGNORE, Picked: () => undefined },
        view: (select) =>
          h.div.children(
            select.triggerWithCaret(h.button.attr("aria-label", "Fruit"), {}).children(select.value(h.span)),
            overlay === "select-backdrop" ? select.backdrop(h.div) : null,
            select.content({}, [select.itemRow({ element: h.div, value: "apple" })])
          ),
      });
    case "tooltip":
      return Tooltip(h, {
        props: { open: true },
        onEmit: { RequestedOpen: () => undefined, RequestedClose: () => undefined },
        view: (tooltip) =>
          h.span.children(tooltip.trigger(h.button).children("Hint"), tooltip.content({}, "A hint")),
      });
    case "phone-number-field":
      return PhoneNumberField(h, {
        props: { value: "", open: true },
        onEmit: {
          Updated: () => undefined,
          UpdatedCountry: () => undefined,
          RequestedOpen: () => undefined,
          RequestedClose: () => undefined,
        },
        input: h.input.attr("aria-label", "Phone"),
      });
    case "navigation-menu":
      return NavigationMenu(h, {
        props: { value: "products" },
        onEmit: IGNORE,
        view: (menu) =>
          menu
            .root(h.nav.attr("aria-label", "Site"))
            .children(
              menu
                .list(h.ul)
                .children(
                  menu
                    .item(h.li)
                    .children(menu.trigger({ element: h.button, value: "products" }).children("Products"))
                ),
              menu.panelPopup(
                {},
                menu
                  .content(h.div)
                  .children(menu.link({ element: h.a.attr("href", "#power") }).children("Power"))
              )
            ),
      });
    case "combobox":
      return Combobox(h, {
        props: { open: true, value: null, inputValue: "", items: FRUITS },
        onEmit: {
          ...IGNORE,
          Picked: () => undefined,
          RequestedInputValue: () => undefined,
          Highlighted: () => undefined,
        },
        view: (parts) =>
          h.div.children(
            parts.inputWithButtons(h.input.attr("aria-label", "Fruit")),
            parts.content({}, parts.list(h.div).children(parts.itemRow({ element: h.div, value: "apple" })))
          ),
      });
    case "autocomplete":
      return Autocomplete(h, {
        props: { open: true, value: "", items: FRUITS },
        onEmit: { ...IGNORE, Updated: () => undefined, Highlighted: () => undefined },
        view: (parts) =>
          h.div.children(
            parts.inputWithButtons(h.input.attr("aria-label", "Fruit")),
            parts.content({}, parts.list(h.div).children(parts.itemRow({ element: h.div, value: "apple" })))
          ),
      });
    case "date-picker":
      return DatePicker(h, {
        label: "Moving date",
        props: { value: null, open: true, month: day("2030-06-01"), today: day("2030-06-15") },
        onEmit: { ...IGNORE, Picked: () => undefined, RequestedMonth: () => undefined },
        view: (parts) => datePickerView(h, parts),
      });
    case "date-range-picker":
      return DateRangePicker(h, {
        label: "Nights",
        props: { value: null, open: true, month: day("2030-06-01"), today: day("2030-06-15") },
        onEmit: {
          ...IGNORE,
          Picked: () => undefined,
          Cleared: () => undefined,
          RequestedMonth: () => undefined,
        },
        view: (parts) => dateRangePickerView(h, parts),
      });
    case "toast":
      // The viewport is the kit's manual popover, shown while the provider is drawn.
      return Toast(h, {
        props: { timeout: 0 },
        onEmit: { Dismissed: () => undefined },
        view: (toasts) => toasts.viewport(h.div),
      });
  }
};

/** A reveal around an overlay the consumer's model holds open, with buttons that load and reload it. */
const Overlays = Html.component({
  name: "SkeletonRevealOverlays",
  props: OverlaysProps,
  model: Schema.Struct({ loading: Schema.Boolean }),
  message: LoadMessage,
}).make({
  init: ({ props }) => ({ loading: props.loading }),
  update: { Loaded: ($, { loading }) => $.evolve({ loading }) },
  view: (h, model) =>
    h.div.children(
      SkeletonReveal(h, {
        props: { loading: model.loading, reveal: "together" },
        label: "Henter",
        content: h.div.class("w-72").children(overlayView(h, h.props.overlay)),
      }),
      h.button.attr("aria-label", "Load").on("click", LoadMessage.Loaded({ loading: false })),
      h.button.attr("aria-label", "Reload").on("click", LoadMessage.Loaded({ loading: true }))
    ),
});

/** The page's scroll lock: the inline styles and overflow of the root and the body. */
const pageScrollState = (): string => {
  const { documentElement: html, body } = document;
  return [
    html.getAttribute("style"),
    body.getAttribute("style"),
    getComputedStyle(html).overflowY,
    getComputedStyle(body).overflowY,
  ].join("|");
};

/** The elements a modal made inert, or hid from assistive technology, outside itself. */
const inertOutside = (): number =>
  document.querySelectorAll("body > [inert], body > [aria-hidden='true']").length;

/** A button outside the reveal, focused before it mounts. */
const focusOutside = (): HTMLButtonElement => {
  const outside = document.createElement("button");
  outside.type = "button";
  outside.textContent = "Outside";
  document.body.append(outside);
  onTestFinished(() => {
    outside.remove();
  });
  outside.focus();
  return outside;
};

/** The parts each wrapped overlay draws only while its popup shows. */
const POPUP_SLOTS = [
  "dialog-content",
  "sheet-content",
  "popover-content",
  "dropdown-menu-content",
  "select-content",
  "tooltip-content",
  "navigation-menu-popup",
  "combobox-content",
  "autocomplete-content",
  "date-picker-popup",
  "toast-viewport",
] as const;

/**
 * The popups on the page: each popup part that renders a box, open popover and open `<dialog>`. A
 * menu, select or tooltip in excluded content keeps its popup part inside a hidden positioner.
 */
const openPopups = (): ReadonlyArray<string> => [
  ...POPUP_SLOTS.filter((name) =>
    [...document.querySelectorAll(`[data-slot="${name}"]`)].some((element) => element.checkVisibility())
  ),
  ...[...document.querySelectorAll(":popover-open")].map((element) => `popover ${element.localName}`),
  ...[...document.querySelectorAll("dialog[open]")].map(() => "dialog"),
];

/** Sends a click to a button that a modal popup has hidden and made inert with the rest of the page. */
const pressThrough = (name: "Load" | "Reload"): void => {
  const button = document.querySelector(`button[aria-label="${name}"]`);
  if (!(button instanceof HTMLButtonElement)) throw new Error(`expected the ${name} button`);
  button.dispatchEvent(new MouseEvent("click", { bubbles: true }));
};

/**
 * Mounts a reveal around `overlays` held open, checks that the ghost opens none of them, then that
 * the content opens them for real and that a refetch's ghost and leaving content close them all.
 */
const expectOnlyContentOpens = async (overlay: OverlayName): Promise<void> => {
  const outside = focusOutside();
  const scroll = pageScrollState();
  mountEffect((container, key) =>
    BrowserHost.mount(Overlays, { overlay, loading: true }, container, { key })
  );
  await expect.poll(() => document.querySelector('[data-slot="skeleton-reveal-ghost"]')).not.toBeNull();
  await nextFrames(3);
  expect(openPopups(), "from the ghost").toEqual([]);
  for (const role of ["dialog", "alertdialog", "menu", "listbox", "tooltip"] as const) {
    expect(page.getByRole(role).query(), role).toBeNull();
  }
  expect(document.activeElement).toBe(outside);
  expect(inertOutside()).toBe(0);
  expect(pageScrollState()).toBe(scroll);

  // The content opens them for real.
  pressThrough("Load");
  await expect.poll(() => openPopups().length).toBeGreaterThan(0);
  // A refetch: the skeleton drawn from it, and the content on its way out, close every copy.
  pressThrough("Reload");
  await expect.poll(openPopups).toEqual([]);
  await expect.poll(inertOutside).toBe(0);
  await expect.poll(pageScrollState).toBe(scroll);
};

const TourMessage = UiSchema.TaggedEnum({
  Changed: { session: TourSession },
  Loaded: { loading: Schema.Boolean },
});

/**
 * A tour that starts on its own, outside the reveal, with its popup in the reveal's content, and
 * buttons that load and reload it.
 */
const TourOverlay = Html.component({
  name: "SkeletonRevealTour",
  model: Schema.Struct({ loading: Schema.Boolean, session: TourSession }),
  message: TourMessage,
}).make({
  init: () => ({ loading: true, session: initialTourSession() }),
  update: {
    Changed: ($, { session }) => $.evolve({ session }),
    Loaded: ($, { loading }) => $.evolve({ loading }),
  },
  view: (h, model) =>
    Tour(h, {
      props: { session: model.session },
      onEmit: {
        Changed: ({ session }) => TourMessage.Changed({ session }),
        Reported: () => undefined,
        Failed: () => undefined,
      },
      view: () =>
        h.div.children(
          TourAutoStart(h, { props: { tour: welcome, delayMs: 0 } }),
          SkeletonReveal(h, {
            props: { loading: model.loading, reveal: "together" },
            label: "Henter",
            content: h.div.children(
              TourPopup(h, {
                props: { tour: welcome },
                view: (parts) => parts.content({}, parts.title(h.h2)),
              })
            ),
          }),
          h.button.attr("aria-label", "Load").on("click", TourMessage.Loaded({ loading: false })),
          h.button.attr("aria-label", "Reload").on("click", TourMessage.Loaded({ loading: true }))
        ),
    }),
});

describe("SkeletonReveal overlays", () => {
  it.each(OVERLAYS)(
    "opens no %s from the ghost or from leaving content: no popup, popover, focus move, inert page or scroll lock",
    async (overlay) => {
      await expectOnlyContentOpens(overlay);
    }
  );

  it("opens no tour popup from the ghost or from leaving content", async () => {
    const outside = focusOutside();
    mountEffect((container, key) =>
      BrowserHost.mount(
        Component.provide(TourOverlay, Layer.succeed(TourStore, memoryTourStorage())),
        {},
        container,
        { key }
      )
    );
    await expect.poll(() => document.querySelector('[data-slot="skeleton-reveal-ghost"]')).not.toBeNull();
    // The run starts while the reveal loads, so only the ghost holds a popup to show it in.
    await nextFrames(3);
    expect(openPopups(), "from the ghost").toEqual([]);
    expect(page.getByRole("dialog").query()).toBeNull();
    expect(document.activeElement).toBe(outside);
    pressThrough("Load");
    await expect.element(page.getByRole("dialog", { name: "Welcome" })).toBeInTheDocument();
    pressThrough("Reload");
    await expect.poll(openPopups).toEqual([]);
  });
});

const GhostRadioProps = Schema.Struct({
  /** Whether the live radio and the reveal sit in one form, or in none. */
  inForm: Schema.Boolean,
});

/**
 * A live radio named `plan`, checked, then a reveal whose loading content draws a checked radio of
 * the same name, so the ghost's copy goes in checked. `Reload` asks for the skeleton.
 */
const GhostRadio = Html.component({
  name: "SkeletonRevealGhostRadio",
  props: GhostRadioProps,
  model: Schema.Struct({ loading: Schema.Boolean }),
  message: LoadMessage,
}).make({
  init: () => ({ loading: false }),
  update: { Loaded: ($, { loading }) => $.evolve({ loading }) },
  view: (h, model) => {
    const content = model.loading
      ? h.input.attrs({
          type: "radio",
          name: "plan",
          value: "sample",
          checked: "",
          "aria-label": "Sample plan",
        })
      : h.p.children("Fixed price");
    const body = [
      h.input.attrs({ type: "radio", name: "plan", value: "live", checked: "", "aria-label": "Live plan" }),
      SkeletonReveal(h, { props: { loading: model.loading }, label: "Henter", content }),
    ];
    return h.div.children(
      h.props.inForm ? h.form.attr("aria-label", "Plans").children(body) : h.div.children(body),
      h.button.attr("aria-label", "Reload").on("click", LoadMessage.Loaded({ loading: true }))
    );
  },
});

describe("SkeletonReveal ghost radios", () => {
  it.for([true, false])(
    "keeps the live radio checked when the ghost draws a checked copy of its group (in a form: %s)",
    async (inForm) => {
      mountEffect((container, key) => BrowserHost.mount(GhostRadio, { inForm }, container, { key }));
      const live = page.getByRole("radio", { name: "Live plan" }).element();
      if (!(live instanceof HTMLInputElement)) throw new Error("expected the live radio");
      expect(live.checked).toBe(true);
      // Records the moment the live radio is unchecked, whatever restores it later.
      let unchecked = false;
      const observer = new MutationObserver(() => {
        if (!live.checked) unchecked = true;
      });
      observer.observe(document.body, { childList: true, subtree: true });
      onTestFinished(() => observer.disconnect());
      await page.getByRole("button", { name: "Reload" }).click();
      await expect.poll(() => slot("skeleton-reveal-ghost").querySelector("input")).not.toBeNull();
      await nextFrames(2);
      expect(unchecked, "the live radio was unchecked").toBe(false);
      expect(live.checked, "the live radio").toBe(true);
    }
  );
});
