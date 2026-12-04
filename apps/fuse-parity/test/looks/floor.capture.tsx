import { afterEach, expect, it, vi } from "vitest";
import { commands, page, server, userEvent } from "vitest/browser";

import { themeAxisAttributes } from "@elmeragroup/fuse/theme-catalog";

import "../../src/standalone-effect.css";
import "../browser-commands";
import { stampDocumentPerTest } from "../document-stamp";
import { mountDialog } from "../fixtures/effect/dialogs";
import { animationsSettled } from "../settled-animations";

// Row E records, it does not gate. The kit draws its dialog portal as a manual popover in the top
// layer, and without the Popover API it draws it in place (`effect`'s ui/html/internal/dom.ts reads
// `showPopover` and `hidePopover` on each element when it shows one). Fuse's floor is Chrome 111 and
// Safari 16.4; the Popover API arrived in Chrome 114 and Safari 17. This capture opens the dialog
// inside an ancestor that is transformed, clipped and themed apart from the document, with the API
// present and with it removed, and records clipping and theme apart.

stampDocumentPerTest();

const ANCESTOR_THEME = { identity: "branded", brand: "guen", segment: "private" } as const;

const prototype = HTMLElement.prototype;
const ownShow = Object.getOwnPropertyDescriptor(prototype, "showPopover");
const ownHide = Object.getOwnPropertyDescriptor(prototype, "hidePopover");

afterEach(() => {
  if (ownShow !== undefined) Object.defineProperty(prototype, "showPopover", ownShow);
  if (ownHide !== undefined) Object.defineProperty(prototype, "hidePopover", ownHide);
});

function ancestor(): HTMLElement {
  const frame = document.createElement("div");
  for (const [name, value] of Object.entries(themeAxisAttributes(ANCESTOR_THEME)))
    frame.setAttribute(name, value);
  frame.style.cssText =
    "transform: translate(24px, 24px); overflow: hidden; width: 280px; height: 160px; outline: 2px dashed red";
  document.body.append(frame);
  return frame;
}

function visibleFraction(popup: DOMRect, clip: DOMRect): number {
  const width = Math.max(0, Math.min(popup.right, clip.right) - Math.max(popup.left, clip.left));
  const height = Math.max(0, Math.min(popup.bottom, clip.bottom) - Math.max(popup.top, clip.top));
  return popup.width * popup.height === 0 ? 0 : (width * height) / (popup.width * popup.height);
}

async function record(
  label: string
): Promise<{ readonly lines: string; readonly stop: () => Promise<void> }> {
  const frame = ancestor();
  const { stop } = mountDialog({ open: false, locale: "en-US", closeLabel: null, popupClass: null }, frame);
  await userEvent.click(page.getByRole("button", { name: "Open terms" }), { force: true });
  await vi.waitFor(() => {
    expect(document.querySelector('[data-slot="dialog-content"]')).not.toBeNull();
  });
  const popup = document.querySelector('[data-slot="dialog-content"]');
  const portal = document.querySelector('[data-slot="dialog-portal"]');
  if (!(popup instanceof HTMLElement) || !(portal instanceof HTMLElement))
    throw new Error("Expected the dialog");
  await vi.waitFor(() => {
    expect(document.querySelector("[data-starting-style]")).toBeNull();
  });
  await animationsSettled();
  const rect = popup.getBoundingClientRect();
  const viewport = new DOMRect(0, 0, window.innerWidth, window.innerHeight);
  const centre = document.elementFromPoint(rect.left + rect.width / 2, rect.top + rect.height / 2);
  const primary = (element: Element): string =>
    getComputedStyle(element).getPropertyValue("--primary").trim();
  let inTopLayer = "no";
  try {
    inTopLayer = portal.matches(":popover-open") ? "yes" : "no";
  } catch {
    inTopLayer = "no (`:popover-open` is not a selector here)";
  }
  const shot = await commands.shoot("body", `floor/${server.browser}-${label}.png`);
  const lines = [
    `## ${label}`,
    "",
    `- Portal has \`popover\`: ${portal.hasAttribute("popover") ? "yes" : "no"}; shown in the top layer: ${inTopLayer}; \`hidden\`: ${portal.hasAttribute("hidden") ? "yes" : "no"}`,
    `- Clipping: ${Math.round(visibleFraction(rect, frame.getBoundingClientRect()) * 100)}% of the popup inside the clipped ancestor, ${Math.round(visibleFraction(rect, viewport) * 100)}% inside the viewport; popup box ${String(Math.round(rect.width))}×${String(Math.round(rect.height))} at ${String(Math.round(rect.left))},${String(Math.round(rect.top))}; the point at its centre hits ${centre === null ? "nothing" : popup.contains(centre) ? "the popup" : `<${centre.localName}> outside it`}`,
    `- Theme: popup --primary ${primary(popup)}; ancestor (guen branded) ${primary(frame)}; document (fkas neutral) ${primary(document.documentElement)}; the popup follows the ${primary(popup) === primary(frame) ? "ancestor" : primary(popup) === primary(document.documentElement) ? "document" : "neither"}`,
    `- Focus moved into the popup: ${popup.contains(document.activeElement) ? "yes" : "no"}`,
    `- Screenshot: ${shot}`,
    "",
  ];
  return {
    lines: lines.join("\n"),
    // The mount's own cleanup runs first, so it cannot reach the next measurement; then its frame goes.
    stop: async () => {
      await stop();
      frame.remove();
    },
  };
}

it("records the dialog inside a transformed, clipped, themed ancestor, with and without the Popover API", async () => {
  const withApi = await record("with-popover-api");
  await page.getByRole("button", { name: "Close", exact: true }).click({ force: true });
  await withApi.stop();

  Reflect.deleteProperty(prototype, "showPopover");
  Reflect.deleteProperty(prototype, "hidePopover");
  const withoutApi = await record("without-popover-api");
  await commands.writeArtifact(
    `floor-${server.browser}.md`,
    `# Row E in ${server.browser}\n\n${withApi.lines}\n${withoutApi.lines}`
  );
});
