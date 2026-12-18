import * as Schema from "effect/Schema";
import * as BrowserHost from "effect/ui/html/BrowserHost";
import * as Html from "effect/ui/html/Html";
import * as UiSchema from "effect/ui/UiSchema";
import { describe, expect, it, onTestFinished } from "vitest";
import { page, userEvent } from "vitest/browser";

import { assertNoAxeViolations } from "../../fuse/test/axe.ts";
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
