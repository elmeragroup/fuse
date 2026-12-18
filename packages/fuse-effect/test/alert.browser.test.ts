import * as Schema from "effect/Schema";
import * as BrowserHost from "effect/ui/html/BrowserHost";
import * as Html from "effect/ui/html/Html";
import * as UiSchema from "effect/ui/UiSchema";
import { describe, expect, it, onTestFinished } from "vitest";
import { page, userEvent } from "vitest/browser";

import { assertNoAxeViolations } from "../../fuse/test/axe.ts";
import { centerY, firstLineCenterY, titleLines } from "../../fuse/test/first-line.ts";
import { fkasPrivate, stampTheme } from "../../fuse/test/theme-fixtures.ts";
import "../dist/styles.css";
import "../dist/themes.css";
import { Alert } from "../src/alert";
import { mountEffect } from "./mount";

// Expectations come from React Fuse's alert.browser.test.tsx and alert.test.ts: the `alert` role by
// default and a consumer's `status` in its place, a level-3 heading in the `item-title` slot unless
// another heading is drawn, a body in a `<div>` that holds a list and shows every line, the decorative
// icon, and an action button of `type="button"` that fires, drawn only when the alert has an action
// whose label is not empty.

const AlertMessage = UiSchema.TaggedEnum({ Retried: {} });

const AlertsProps = Schema.Struct({
  role: Schema.Literals(["alert", "status"]),
  /** No action, a "Retry" action, or an action whose label is empty. */
  action: Schema.Literals(["none", "retry", "empty"]),
});

const SENTENCE = "The supplier switch completes on the first day of next month.";

/** A warning Alert, "Sync delayed", whose action counts its presses in an output named "Retries". */
const Alerts = Html.component({
  name: "Alerts",
  props: AlertsProps,
  model: Schema.Struct({ retries: Schema.Finite }),
  message: AlertMessage,
}).make({
  init: () => ({ retries: 0 }),
  update: { Retried: ($) => $.evolve({ retries: (count) => count + 1 }) },
  view: (h, model) =>
    h.div.attr("style", "width: 240px").children(
      Alert.Root(h, {
        variant: "warning",
        role: h.props.role,
        action:
          h.props.action === "none"
            ? undefined
            : { label: h.props.action === "retry" ? "Retry" : "", onAction: AlertMessage.Retried() },
        children: [
          Alert.Title(h).children("Sync delayed"),
          Alert.Description(h).children(
            h.p.children(SENTENCE),
            h.p.children(SENTENCE),
            h.ul.children(h.li.children("Meter number"), h.li.children("Moving date"))
          ),
        ],
      }),
      Alert.Root(h, {
        role: "status",
        children: Alert.Title(h, { element: h.h2 }).children("Facility status"),
      }),
      h.output.attr("aria-label", "Retries").children(String(model.retries))
    ),
});

/** Mounts the alerts in a scope themed fkas/private, so role tokens resolve. */
function mountAlerts(options: typeof AlertsProps.Type) {
  const scope = document.createElement("div");
  stampTheme(scope, fkasPrivate);
  document.body.append(scope);
  onTestFinished(() => scope.remove());
  return mountEffect((container, key) => BrowserHost.mount(Alerts, options, container, { key }), scope);
}

function element(locator: { element: () => Element }): HTMLElement {
  const found = locator.element();
  if (!(found instanceof HTMLElement)) throw new Error("Expected an HTML element");
  return found;
}

const alertRoot = () => element(page.getByRole("alert"));

/** A title long enough to wrap in a 320px row, and in a 640px row at a 32px root. */
const WRAPPING_TITLE = "Your session expires in five minutes unless you save the open draft now";

const TitleOnlyProps = Schema.Struct({
  /** The row's width, a CSS length. */
  width: Schema.String,
  /** A consumer's `items-center` class on the root's element, or none. */
  consumerClass: Schema.Literals(["none", "items-center"]),
  /** The wrapping title, or an 80px block with no title and no text baseline. */
  content: Schema.Literals(["title", "block"]),
});

/** A title-only Alert whose title wraps. */
const TitleOnlyAlert = Html.component({
  name: "TitleOnlyAlert",
  props: TitleOnlyProps,
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: ($) => $.model,
  view: (h) =>
    h.div.attr("style", `width: ${h.props.width}`).children(
      Alert.Root(h, {
        element: h.props.consumerClass === "none" ? h.div : h.div.class(h.props.consumerClass),
        children:
          h.props.content === "title"
            ? Alert.Title(h).children(WRAPPING_TITLE)
            : h.div.attrs({ role: "group", "aria-label": "Block", style: "height: 80px" }),
      })
    ),
});

/** Mounts the title-only Alert in a scope themed fkas/private. */
function mountTitleOnly(options: typeof TitleOnlyProps.Type) {
  const scope = document.createElement("div");
  stampTheme(scope, fkasPrivate);
  document.body.append(scope);
  onTestFinished(() => scope.remove());
  return mountEffect(
    (container, key) => BrowserHost.mount(TitleOnlyAlert, options, container, { key }),
    scope
  );
}

/** The alert's own decorative icon. */
function alertIcon(): Element {
  // DOM audit: the icon is aria-hidden, so its slot is the only locator.
  const icon = alertRoot().querySelector('[data-slot="alert-icon"]');
  if (icon === null) throw new Error("Expected the alert icon");
  return icon;
}

describe("Alert", () => {
  it("is an alert holding its heading and body, with a decorative icon, and passes axe", async () => {
    const { host } = mountAlerts({ role: "alert", action: "none" });
    await expect.element(page.getByRole("alert")).toBeInTheDocument();
    const root = alertRoot();
    const title = element(page.getByRole("heading", { name: "Sync delayed", level: 3 }));
    expect(root.contains(title)).toBe(true);
    expect(title.getAttribute("data-slot")).toBe("item-title");
    expect(root.getAttribute("data-slot")).toBe("item");
    const icon = root.querySelector('[data-slot="alert-icon"]');
    expect(icon?.getAttribute("aria-hidden")).toBe("true");
    expect(root.querySelector('[data-slot="item-actions"]')).toBeNull();
    expect(page.getByRole("button").query()).toBeNull();
    expect(element(page.getByRole("heading", { name: "Facility status", level: 2 })).tagName).toBe("H2");
    await assertNoAxeViolations(host);
  });

  it("holds a list in its body and shows every line instead of clamping it", async () => {
    mountAlerts({ role: "alert", action: "none" });
    await expect.element(page.getByRole("alert")).toBeInTheDocument();
    const description = alertRoot().querySelector('[data-slot="item-description"]');
    if (!(description instanceof HTMLElement)) throw new Error("Expected the alert body");
    expect(description.tagName).toBe("DIV");
    expect(element(page.getByRole("list")).parentElement).toBe(description);
    const lineHeight = Number.parseFloat(getComputedStyle(description).lineHeight);
    expect(description.getBoundingClientRect().height).toBeGreaterThan(lineHeight * 4);
    expect(description.scrollHeight).toBe(description.clientHeight);
  });

  it("takes a status role in place of alert and sends its action's message from a button", async () => {
    mountAlerts({ role: "status", action: "retry" });
    const retry = page.getByRole("button", { name: "Retry" });
    await expect.element(retry).toBeInTheDocument();
    expect(page.getByRole("alert").query()).toBeNull();
    const root = element(page.getByRole("status").filter({ hasText: "Sync delayed" }));
    expect(root.contains(retry.element())).toBe(true);
    await expect.element(retry).toHaveAttribute("type", "button");
    await userEvent.click(retry);
    await expect.element(page.getByRole("status", { name: "Retries" })).toHaveTextContent("1");
  });

  it("draws no action button when the action's label is empty", async () => {
    mountAlerts({ role: "alert", action: "empty" });
    await expect.element(page.getByRole("alert")).toBeInTheDocument();
    expect(alertRoot().querySelector('[data-slot="item-actions"]')).toBeNull();
    expect(page.getByRole("button").query()).toBeNull();
  });
});

const ActionLabel = Schema.Literals(["text", "icon-led", "icon-only"]);

/** A one-line title-only Alert whose action label is text, an icon before text, or an icon alone. */
const ActionRowAlert = Html.component({
  name: "ActionRowAlert",
  props: Schema.Struct({ label: ActionLabel }),
  model: Schema.Null,
  message: AlertMessage,
}).make({
  init: () => null,
  update: { Retried: ($) => $.model },
  view: (h) =>
    h.div.attr("style", "width: 320px").children(
      Alert.Root(h, {
        action: {
          label:
            h.props.label === "text"
              ? "Retry"
              : h.props.label === "icon-led"
                ? [h.svg.attrs({ "aria-hidden": "true", width: "16", height: "16" }), "Retry"]
                : h.svg.attrs({ "aria-label": "Dismiss", role: "img", width: "16", height: "16" }),
          onAction: AlertMessage.Retried(),
        },
        children: Alert.Title(h).children("Saved"),
      })
    ),
});

describe("Alert title-only row", () => {
  // Oracle: React Fuse's action-row case. A title-only Alert's icon and action center on the
  // title's one line whatever the action's label holds.
  it.each([
    ["text", "Retry"],
    ["icon-led", "Retry"],
    ["icon-only", "Dismiss"],
  ] as const)("centers a one-line title and its icon on a %s action", async (label, name) => {
    const scope = document.createElement("div");
    stampTheme(scope, fkasPrivate);
    document.body.append(scope);
    onTestFinished(() => scope.remove());
    mountEffect((container, key) => BrowserHost.mount(ActionRowAlert, { label }, container, { key }), scope);
    const button = page.getByRole("button", { name });
    await expect.element(button).toBeInTheDocument();
    const [line] = titleLines(element(page.getByRole("heading", { name: "Saved", level: 3 })));
    const action = centerY(button.element());
    const lineCenter = (line?.top ?? Number.NaN) + (line?.height ?? Number.NaN) / 2;
    expect(Math.abs(lineCenter - action)).toBeLessThanOrEqual(1);
    expect(Math.abs(centerY(alertIcon()) - action)).toBeLessThanOrEqual(1);
  });

  it("centers its icon on the wrapping title's first line at 200% text", async () => {
    // 200% text: a 32px root on a row twice a 320px phone's width.
    document.documentElement.style.fontSize = "32px";
    onTestFinished(() => {
      document.documentElement.style.removeProperty("font-size");
    });
    mountTitleOnly({ width: "640px", consumerClass: "none", content: "title" });
    const title = page.getByRole("heading", { name: WRAPPING_TITLE, level: 3 });
    await expect.element(title).toBeInTheDocument();
    expect(titleLines(title.element()).length).toBeGreaterThan(1);
    // Oracle: the middle of the title's first line box, which holds on any font. The middle of its
    // first text rect moved 0.75px with Linux Chromium's serif font.
    expect(Math.abs(centerY(alertIcon()) - firstLineCenterY(title.element()))).toBeLessThanOrEqual(0.5);
  });

  it("lets a consumer's items-center class center its icon across the wrapping title", async () => {
    mountTitleOnly({ width: "320px", consumerClass: "items-center", content: "title" });
    const title = page.getByRole("heading", { name: WRAPPING_TITLE, level: 3 });
    await expect.element(title).toBeInTheDocument();
    expect(titleLines(title.element()).length).toBeGreaterThan(1);
    expect(Math.abs(centerY(alertIcon()) - centerY(title.element()))).toBeLessThanOrEqual(0.5);
  });

  // Oracle: React Fuse's centered row for content with no title, as base draws it.
  it("centers the icon beside content that holds no title", async () => {
    mountTitleOnly({ width: "320px", consumerClass: "none", content: "block" });
    const block = page.getByRole("group", { name: "Block" });
    await expect.element(block).toBeInTheDocument();
    expect(Math.abs(centerY(alertIcon()) - centerY(block.element()))).toBeLessThanOrEqual(0.5);
  });
});
