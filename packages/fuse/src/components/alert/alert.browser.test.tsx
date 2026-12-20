import type { ReactElement } from "react";

import { describe, expect, it, onTestFinished, vi } from "vitest";
import { page, userEvent } from "vitest/browser";

import * as CssColor from "@elmeragroup/color/css-color";
import { getOrThrow } from "@elmeragroup/color/result";
import * as Srgb from "@elmeragroup/color/srgb";
import * as Wcag from "@elmeragroup/color/wcag";
import { DENSITIES } from "@elmeragroup/fuse-core/theme/density";

import "../../../dist/styles.css";
import "../../../dist/themes.css";
import { HOSTS, centerY, firstLineCenterY, hostCss, titleLines } from "../../../test/first-line";
import { MUTED, PANEL, describePartPaint } from "../../../test/surface-paint";
import type { PartCase } from "../../../test/surface-paint";
import {
  headingNamed,
  px,
  renderThemed,
  roleNamed,
  stampDensity,
  textNamed,
} from "../../../test/themed-browser-render";
import { PopoverContent, PopoverRoot, PopoverTrigger } from "../popover/popover";
import { Alert } from "./alert";

const VARIANTS = ["default", "destructive", "warning", "success", "info"] as const;

function alertNamed(name: string): HTMLElement {
  const element = page.getByRole("alert").element();
  if (!(element instanceof HTMLElement)) {
    throw new Error(`expected alert ${name}`);
  }
  return element;
}

function descriptionIn(root: HTMLElement): HTMLElement {
  // Item.Media's top alignment keys on the item-description data-slot hook.
  const description = root.querySelector('[data-slot="item-description"]');
  if (!(description instanceof HTMLElement)) {
    throw new Error("expected item-description");
  }
  return description;
}

function iconIn(root: HTMLElement): SVGSVGElement {
  // Variant icons are asserted via the alert-icon data-slot hook.
  const icon = root.querySelector('[data-slot="alert-icon"]');
  if (!(icon instanceof SVGSVGElement)) {
    throw new Error("expected alert-icon");
  }
  return icon;
}

/** A title long enough to wrap in a 320px row, and in a 640px row at a 32px root. */
const WRAPPING_TITLE = "Your session expires in five minutes unless you save the open draft now";

/** WCAG AA for body-size text, the size the sm action label renders at. */
const AA_TEXT_CONTRAST = 4.5;

/** A 1px transparent GIF, so an image's box comes from its width and height, not a network load. */
const PIXEL = "data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7";

function computedSrgb(value: string): Srgb.Srgb {
  return CssColor.toSrgb(getOrThrow(CssColor.parse(value)));
}

/**
 * The action label's contrast against the fill a reader sees: the button's background
 * composited over the alert surface beneath it, as the browser paints a translucent fill,
 * whether Chromium serializes it as a transparent `rgba()` or a `color-mix(in oklab, …)` tint's
 * `oklab()`.
 */
function actionContrast(action: HTMLElement, root: HTMLElement): number {
  const surface = computedSrgb(getComputedStyle(root).backgroundColor);
  const fill = Srgb.compositeOver(computedSrgb(getComputedStyle(action).backgroundColor), surface);
  return getOrThrow(Wcag.contrastRatio(computedSrgb(getComputedStyle(action).color), fill));
}

/** Lets the action's color transition settle, so computed colors are the hover end state. */
async function settled(element: HTMLElement): Promise<void> {
  await Promise.allSettled(element.getAnimations().map((animation) => animation.finished));
}

describe("Alert", () => {
  it("finds Root by alert role for every variant and keeps its heading and body inside it", () => {
    for (const variant of VARIANTS) {
      const { unmount } = renderThemed(
        <Alert.Root variant={variant}>
          <Alert.Title>{variant} title</Alert.Title>
          <Alert.Description>{variant} body</Alert.Description>
        </Alert.Root>
      );
      const root = alertNamed(variant);
      expect(root.contains(headingNamed(`${variant} title`, 3)), variant).toBe(true);
      expect(root.contains(textNamed(`${variant} body`)), variant).toBe(true);
      unmount();
    }
  });

  it("takes a consumer's status role in place of alert and keeps its heading, icon and action", () => {
    renderThemed(
      <Alert.Root variant="info" role="status" onAction={() => undefined} actionLabel="Read more">
        <Alert.Title>Invoice by email</Alert.Title>
        <Alert.Description>The invoice goes to your email address.</Alert.Description>
      </Alert.Root>
    );
    expect(page.getByRole("alert").query()).toBeNull();
    const root = page.getByRole("status").element();
    if (!(root instanceof HTMLElement)) {
      throw new Error("expected status");
    }
    expect(root.contains(headingNamed("Invoice by email", 3))).toBe(true);
    expect(root.contains(textNamed("The invoice goes to your email address."))).toBe(true);
    expect(root.contains(roleNamed("button", "Read more"))).toBe(true);
    expect(iconIn(root).getAttribute("aria-hidden")).toBe("true");
  });

  it("shows every line of a long description instead of clamping it", () => {
    const sentence = "The supplier switch completes on the first day of next month.";
    renderThemed(
      <div style={{ width: "240px" }}>
        <Alert.Root>
          <Alert.Title>Switch scheduled</Alert.Title>
          <Alert.Description>
            <p>{sentence}</p>
            <p>{sentence}</p>
            <p>{sentence}</p>
          </Alert.Description>
        </Alert.Root>
      </div>
    );
    const description = descriptionIn(alertNamed("default"));
    const lineHeight = px(getComputedStyle(description).lineHeight);
    // Three paragraphs wrap to well over two lines at 240px; a two-line clamp would cap the box.
    expect(description.getBoundingClientRect().height).toBeGreaterThan(lineHeight * 4);
    expect(description.scrollHeight).toBe(description.clientHeight);
  });

  it("renders a list inside the description element", () => {
    renderThemed(
      <Alert.Root>
        <Alert.Title>Before you continue</Alert.Title>
        <Alert.Description>
          <ul>
            <li>Meter number</li>
            <li>Moving date</li>
          </ul>
        </Alert.Description>
      </Alert.Root>
    );
    const list = page.getByRole("list").element();
    const description = descriptionIn(alertNamed("default"));
    expect(description.tagName).toBe("DIV");
    expect(list.parentElement).toBe(description);
  });

  /** Block children a description holds after a paragraph, each found by its accessible role. */
  const BLOCKS_AFTER_PARAGRAPH = [
    {
      name: "list",
      block: (
        <ul>
          <li>Meter number</li>
        </ul>
      ),
      find: () => page.getByRole("list").element(),
    },
    {
      name: "disclosure",
      block: (
        <details>
          <summary>More information</summary>
          The meter number is on the meter.
        </details>
      ),
      find: () => page.getByRole("group").element(),
    },
    {
      name: "heading",
      block: <h4>Meter number</h4>,
      find: () => headingNamed("Meter number", 4),
    },
    {
      name: "section",
      block: <section aria-label="Meter">The meter number is on the meter.</section>,
      find: () => roleNamed("region", "Meter"),
    },
    {
      name: "image",
      block: <img src={PIXEL} alt="Meter reading" width={40} height={20} />,
      find: () => roleNamed("img", "Meter reading"),
    },
  ] as const;

  it("spaces each block child below a paragraph in the description under a preflight host", () => {
    for (const { name, block, find } of BLOCKS_AFTER_PARAGRAPH) {
      const { unmount } = renderThemed(
        <>
          {/* Preflight zeroes every margin in the base layer; the step must outlast that reset. */}
          <style>{hostCss("preflight")}</style>
          <Alert.Root>
            <Alert.Title>Before you move</Alert.Title>
            <Alert.Description>
              <p>Have these ready:</p>
              {block}
            </Alert.Description>
          </Alert.Root>
        </>
      );
      const paragraph = textNamed("Have these ready:").getBoundingClientRect();
      expect.soft(find().getBoundingClientRect().top - paragraph.bottom, name).toBeGreaterThan(0);
      unmount();
    }
  });

  it("keeps a link in the description on the surrounding text's line", () => {
    renderThemed(
      <Alert.Root>
        <Alert.Title>Switch scheduled</Alert.Title>
        <Alert.Description>
          Read <a href="#terms">the terms</a> before you sign.
        </Alert.Description>
      </Alert.Root>
    );
    const description = descriptionIn(alertNamed("default"));
    const lineHeight = px(getComputedStyle(description).lineHeight);
    const link = page.getByRole("link", { name: "the terms" }).element().getBoundingClientRect();
    // One short sentence fits one line box; a block or grid row per inline run would stack three.
    expect(description.getBoundingClientRect().height).toBeLessThan(lineHeight * 2);
    expect(Math.abs(link.top - description.getBoundingClientRect().top)).toBeLessThan(lineHeight / 2);
  });

  it("keeps its height when an inline popover trigger in the description opens", async () => {
    renderThemed(
      <Alert.Root variant="warning">
        <Alert.Title>Ongoing activity on the person</Alert.Title>
        <Alert.Description>
          There are orders sold for this person{" "}
          <PopoverRoot>
            <PopoverTrigger>in the last month</PopoverTrigger>
            <PopoverContent>Orders this month</PopoverContent>
          </PopoverRoot>
          .
        </Alert.Description>
      </Alert.Root>
    );
    const root = alertNamed("warning");
    const closedHeight = root.getBoundingClientRect().height;
    await userEvent.click(roleNamed("button", "in the last month"));
    await expect.element(page.getByText("Orders this month")).toBeVisible();
    // Opening a popover changes nothing in the sentence a reader sees, so the alert keeps its box.
    expect(root.getBoundingClientRect().height).toBe(closedHeight);
  });

  it.each(HOSTS)("keeps the action button centered on the row beside a description, in a %s host", (host) => {
    for (const density of DENSITIES) {
      stampDensity(density);
      const { unmount } = renderThemed(
        <div style={{ width: "320px" }}>
          <style>{hostCss(host)}</style>
          <Alert.Root onAction={() => undefined} actionLabel="Retry">
            <Alert.Title>Sync delayed</Alert.Title>
            <Alert.Description>
              Facility data is more than an hour old and may not match the meter.
            </Alert.Description>
          </Alert.Root>
        </div>
      );
      const offset = centerY(roleNamed("button", "Retry")) - centerY(alertNamed("default"));
      expect(Math.abs(offset), density).toBeLessThanOrEqual(0.5);
      unmount();
    }
  });

  // Oracle: the title's one line. A title-only Alert's icon and action center on it whatever the
  // action's label holds, as base's centered row put them.
  it.each([
    { label: "text", actionLabel: "Retry", name: "Retry" },
    {
      label: "an icon before text",
      actionLabel: (
        <>
          <svg aria-hidden="true" width="16" height="16" />
          Retry
        </>
      ),
      name: "Retry",
    },
    {
      label: "an icon alone",
      actionLabel: <svg aria-label="Dismiss" role="img" width="16" height="16" />,
      name: "Dismiss",
    },
  ])("centers a one-line title and its icon on an action whose label is $label", ({ actionLabel, name }) => {
    for (const density of DENSITIES) {
      stampDensity(density);
      const { unmount } = renderThemed(
        <div style={{ width: "320px" }}>
          <Alert.Root onAction={() => undefined} actionLabel={actionLabel}>
            <Alert.Title>Saved</Alert.Title>
          </Alert.Root>
        </div>
      );
      const [line] = titleLines(headingNamed("Saved", 3));
      const action = centerY(roleNamed("button", name));
      const lineCenter = (line?.top ?? Number.NaN) + (line?.height ?? Number.NaN) / 2;
      expect(Math.abs(lineCenter - action), density).toBeLessThanOrEqual(1);
      expect(Math.abs(centerY(iconIn(alertNamed("default"))) - action), density).toBeLessThanOrEqual(1);
      unmount();
    }
  });

  it.each(HOSTS)(
    "centers a title-only Alert's icon on its wrapping title's first line at 200% text, in a %s host",
    (host) => {
      // 200% text: a 32px root on a row twice a 320px phone's width.
      document.documentElement.style.fontSize = "32px";
      onTestFinished(() => {
        document.documentElement.style.removeProperty("font-size");
      });
      for (const density of DENSITIES) {
        stampDensity(density);
        const { unmount } = renderThemed(
          <div style={{ width: "640px" }}>
            <style>{hostCss(host)}</style>
            <Alert.Root onAction={() => undefined} actionLabel="Save">
              <Alert.Title>{WRAPPING_TITLE}</Alert.Title>
            </Alert.Root>
          </div>
        );
        const title = headingNamed(WRAPPING_TITLE, 3);
        expect(titleLines(title).length, density).toBeGreaterThan(1);
        // Oracle: the middle of the title's first line box, which holds on any font. The middle of
        // its first text rect moved 0.75px with Linux Chromium's serif font.
        expect(
          Math.abs(centerY(iconIn(alertNamed("default"))) - firstLineCenterY(title)),
          density
        ).toBeLessThanOrEqual(0.5);
        unmount();
      }
    }
  );

  it("lets a consumer's items-center class center a title-only Alert's icon across its wrapping title", () => {
    renderThemed(
      <div style={{ width: "320px" }}>
        <Alert.Root className="items-center">
          <Alert.Title>{WRAPPING_TITLE}</Alert.Title>
        </Alert.Root>
      </div>
    );
    const title = headingNamed(WRAPPING_TITLE, 3);
    expect(titleLines(title).length).toBeGreaterThan(1);
    expect(Math.abs(centerY(iconIn(alertNamed("default"))) - centerY(title))).toBeLessThanOrEqual(0.5);
  });

  // Oracle: Item's centered row, as base draws it. Content with no title has no text baseline to
  // align on, so the icon centers beside it.
  it("centers the icon beside content that holds no title", () => {
    renderThemed(
      <div style={{ width: "320px" }}>
        <Alert.Root>
          <div role="group" aria-label="Block" style={{ height: 80 }} />
        </Alert.Root>
      </div>
    );
    expect(
      Math.abs(centerY(iconIn(alertNamed("default"))) - centerY(roleNamed("group", "Block")))
    ).toBeLessThanOrEqual(0.5);
  });

  it("keeps the title flush with the content and 4px above the description without preflight", () => {
    renderThemed(
      <Alert.Root>
        <Alert.Title>Switch scheduled</Alert.Title>
        <Alert.Description>The switch completes next month.</Alert.Description>
      </Alert.Root>
    );
    const title = headingNamed("Switch scheduled", 3);
    const content = title.parentElement;
    if (content === null) {
      throw new Error("expected the title inside the alert content");
    }
    const description = descriptionIn(alertNamed("default")).getBoundingClientRect();
    // Only the content column's gap separates the title from the description; an `h3` keeps its
    // user-agent block margins in a preflight-free host unless the title resets them.
    expect(title.getBoundingClientRect().top - content.getBoundingClientRect().top).toBeCloseTo(0, 2);
    expect(description.top - title.getBoundingClientRect().bottom).toBeCloseTo(
      px(getComputedStyle(content).rowGap),
      2
    );
  });

  it("fires the action button and omits it when onAction is unset", async () => {
    const onAction = vi.fn();
    const { unmount } = renderThemed(
      <Alert.Root variant="warning" onAction={onAction} actionLabel="Retry">
        <Alert.Title>Sync delayed</Alert.Title>
        <Alert.Description>Facility data is more than an hour old.</Alert.Description>
      </Alert.Root>
    );
    const action = roleNamed("button", "Retry");
    expect(action.getAttribute("type")).toBe("button");
    await userEvent.click(action);
    expect(onAction).toHaveBeenCalledOnce();
    unmount();

    renderThemed(
      <Alert.Root>
        <Alert.Title>Saved</Alert.Title>
      </Alert.Root>
    );
    expect(page.getByRole("button").query()).toBeNull();
  });

  it("keeps the default action's label legible while hovered", async () => {
    renderThemed(
      <Alert.Root onAction={vi.fn()} actionLabel="Open report">
        <Alert.Title>Report ready</Alert.Title>
      </Alert.Root>
    );
    const action = roleNamed("button", "Open report");
    const restFill = getComputedStyle(action).backgroundColor;
    await userEvent.hover(action);
    await settled(action);
    expect(getComputedStyle(action).backgroundColor).not.toBe(restFill);
    expect(actionContrast(action, alertNamed("default"))).toBeGreaterThanOrEqual(AA_TEXT_CONTRAST);
  });
});

describe("Alert", () => {
  it("finds Title as a level-3 heading and renders level 2 as h2", () => {
    const { unmount } = renderThemed(
      <Alert.Root>
        <Alert.Title>Sync delayed</Alert.Title>
      </Alert.Root>
    );
    const title = headingNamed("Sync delayed", 3);
    expect(title.tagName).toBe("H3");
    expect(title.getAttribute("data-slot")).toBe("item-title");
    expect(title.getAttribute("variant")).toBeNull();
    unmount();

    renderThemed(
      <Alert.Root>
        <Alert.Title level={2}>Facility status</Alert.Title>
      </Alert.Root>
    );
    const h2 = headingNamed("Facility status", 2);
    expect(h2.tagName).toBe("H2");
    expect(h2.getAttribute("data-slot")).toBe("item-title");
  });
});

// The fill that the default Alert, its icon and its action paint at rest and on hover, the text
// on that fill, and the surface the fill states; see `surface-paint.tsx`.
/** The default Alert with its action, whose button paints on the Alert's panel. */
function ActionAlert(): ReactElement {
  return (
    <Alert.Root actionLabel="Retry" onAction={() => undefined}>
      <Alert.Title>Usage is up</Alert.Title>
    </Alert.Root>
  );
}

/** The consumer's Alert.Icon, the last icon in the Alert. Alert.Root's own icon comes first. */
function consumerAlertIcon(): Element {
  // DOM audit: Alert.Icon is aria-hidden, so its slot is the only locator.
  const icon = [...page.getByRole("alert").element().querySelectorAll('[data-slot="alert-icon"]')].at(-1);
  if (icon === undefined) throw new Error("expected an Alert.Icon");
  return icon;
}

const ALERT_PARTS: readonly PartCase[] = [
  {
    label: "the default Alert",
    node: (className) => (
      <Alert.Root className={className}>
        <Alert.Title>Usage is up</Alert.Title>
      </Alert.Root>
    ),
    text: () => textNamed("Usage is up"),
    role: "--panel-foreground",
    fill: PANEL,
  },
  {
    // Alert.Root draws its own icon; a consumer's Alert.Icon takes the same recipe and a className.
    label: "an Alert.Icon in the default Alert",
    node: (className) => (
      <Alert.Root>
        <Alert.Title>Usage is up</Alert.Title>
        <Alert.Icon variant="default" className={className} />
      </Alert.Root>
    ),
    text: consumerAlertIcon,
    role: "--panel-foreground",
    fill: PANEL,
  },
  {
    label: "the default Alert's action button",
    node: () => <ActionAlert />,
    text: () => roleNamed("button", "Retry"),
    role: "--panel-foreground",
    fill: PANEL,
    takesClassName: false,
  },
  {
    label: "the default Alert's hovered action button",
    node: () => <ActionAlert />,
    text: () => roleNamed("button", "Retry"),
    role: "--foreground",
    fill: MUTED,
    hover: () => roleNamed("button", "Retry"),
    takesClassName: false,
  },
];

describePartPaint(ALERT_PARTS);
