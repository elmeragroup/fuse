import { describe, expect, it, vi } from "vitest";
import { page, userEvent } from "vitest/browser";

import { assertNoAxeViolations } from "../../../packages/fuse/test/axe";
import { roleNamed } from "../../../packages/fuse/test/themed-browser-render";
import "../src/standalone.css";
import { stampDocumentPerTest } from "./document-stamp";
import { FAQ, mountAccordion } from "./fixtures/effect-fixtures";

// Expectations come from React Fuse's accordion.browser.test.tsx.

stampDocumentPerTest();

const [SHIPPING, RETURNS] = FAQ;

/** The values the accordion reported so far, as the fixture prints them. */
function reports(): string {
  return page.getByRole("status", { name: "Reports" }).element().textContent;
}

describe("Accordion on the kit", () => {
  it("wraps each trigger in a heading, labels the open region by its trigger, and passes axe", async () => {
    const { host } = mountAccordion([SHIPPING.id]);
    await expect.element(page.getByRole("region", { name: SHIPPING.question })).toBeInTheDocument();

    const heading = page.getByRole("heading", { level: 3, name: SHIPPING.question }).element();
    const trigger = roleNamed("button", SHIPPING.question);
    expect(heading.contains(trigger)).toBe(true);
    expect(trigger.getAttribute("aria-expanded")).toBe("true");
    const region = page.getByRole("region", { name: SHIPPING.question }).element();
    expect(region.id).toBe(trigger.getAttribute("aria-controls"));
    expect(region.getAttribute("data-slot")).toBe("accordion-content");
    expect(trigger.querySelector("svg")?.getAttribute("aria-hidden")).toBe("true");
    await assertNoAxeViolations(host);
  });

  it("toggles from click, Enter and Space, tracking aria-expanded and the region", async () => {
    mountAccordion([]);
    await expect.element(page.getByRole("button", { name: SHIPPING.question })).toBeInTheDocument();
    const trigger = roleNamed("button", SHIPPING.question);
    expect(trigger.getAttribute("aria-expanded")).toBe("false");
    expect(page.getByRole("region", { name: SHIPPING.question }).query()).toBeNull();

    await userEvent.click(trigger);
    await expect.element(page.getByRole("region", { name: SHIPPING.question })).toBeInTheDocument();
    expect(trigger.getAttribute("aria-expanded")).toBe("true");

    await userEvent.click(trigger);
    await vi.waitFor(() => {
      expect(page.getByRole("region", { name: SHIPPING.question }).query()).toBeNull();
    });
    expect(trigger.getAttribute("aria-expanded")).toBe("false");

    trigger.focus();
    await userEvent.keyboard("{Enter}");
    await vi.waitFor(() => {
      expect(trigger.getAttribute("aria-expanded")).toBe("true");
    });
    await userEvent.keyboard(" ");
    await vi.waitFor(() => {
      expect(page.getByRole("region", { name: SHIPPING.question }).query()).toBeNull();
    });
    expect(trigger.getAttribute("aria-expanded")).toBe("false");
  });

  it("round-trips the controlled value and reports at most one open item", async () => {
    mountAccordion([]);
    await userEvent.click(page.getByRole("button", { name: SHIPPING.question }));
    await expect.element(page.getByRole("region", { name: SHIPPING.question })).toBeInTheDocument();
    expect(reports()).toBe(JSON.stringify([[SHIPPING.id]]));

    await userEvent.click(page.getByRole("button", { name: RETURNS.question }));
    await expect.element(page.getByRole("region", { name: RETURNS.question })).toBeInTheDocument();
    await vi.waitFor(() => {
      expect(page.getByRole("region", { name: SHIPPING.question }).query()).toBeNull();
    });
    expect(reports()).toBe(JSON.stringify([[SHIPPING.id], [RETURNS.id]]));
  });
});
