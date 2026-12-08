import * as Schema from "effect/Schema";
import * as BrowserHost from "effect/ui/html/BrowserHost";
import * as Html from "effect/ui/html/Html";
import * as UiSchema from "effect/ui/UiSchema";
import { describe, expect, it } from "vitest";
import { page, userEvent } from "vitest/browser";

import { assertNoAxeViolations } from "../../fuse/test/axe.ts";
import "../dist/styles.css";
import "../dist/themes.css";
import { LocaleProvider, SupportedLocaleSchema } from "../src/locale-provider";
import type { SupportedLocale } from "../src/locale-provider";
import { Pagination } from "../src/pagination";
import { mountEffect } from "./mount";

// Expectations come from React Fuse's pagination.browser.test.tsx: the landmark and its links by
// name, an aria-label over the label and the dictionary, the copy in every locale with overrides
// winning, the hidden ellipsis icon beside its named text, the outline current page apart from the
// ghost others, and aria-current following the consumer's page after a click. A click handler on a
// link runs beside `onPageChange`, as React Fuse's `onClick` on its anchor runs beside the router's.

const LANDMARK_COPY = {
  "nb-NO": "Sidenavigasjon",
  "sv-SE": "Sidnavigering",
  "en-US": "Pagination",
  "fi-FI": "Sivutus",
} as const;
const PREVIOUS_COPY = {
  "nb-NO": "Forrige",
  "sv-SE": "Föregående",
  "en-US": "Previous",
  "fi-FI": "Edellinen",
} as const;
const NEXT_COPY = { "nb-NO": "Neste", "sv-SE": "Nästa", "en-US": "Next", "fi-FI": "Seuraava" } as const;
const GO_TO_PREVIOUS_COPY = {
  "nb-NO": "Gå til forrige side",
  "sv-SE": "Gå till föregående sida",
  "en-US": "Go to previous page",
  "fi-FI": "Siirry edelliselle sivulle",
} as const;
const GO_TO_NEXT_COPY = {
  "nb-NO": "Gå til neste side",
  "sv-SE": "Gå till nästa sida",
  "en-US": "Go to next page",
  "fi-FI": "Siirry seuraavalle sivulle",
} as const;
const MORE_PAGES_COPY = {
  "nb-NO": "Flere sider",
  "sv-SE": "Fler sidor",
  "en-US": "More pages",
  "fi-FI": "Lisää sivuja",
} as const;
const LOCALES: ReadonlyArray<SupportedLocale> = ["nb-NO", "sv-SE", "en-US", "fi-FI"];

const PagesProps = Schema.Struct({
  page: Schema.Finite,
  provider: Schema.NullOr(SupportedLocaleSchema),
  label: Schema.NullOr(Schema.String),
  ariaLabel: Schema.NullOr(Schema.String),
  overrides: Schema.Boolean,
  /** The page `onPageChange` returns `undefined` for. */
  declined: Schema.NullOr(Schema.Finite),
});
type PagesOptions = typeof PagesProps.Type;

const DEFAULTS: PagesOptions = {
  page: 2,
  provider: null,
  label: null,
  ariaLabel: null,
  overrides: false,
  declined: null,
};

const PagesMessage = UiSchema.TaggedEnum({
  Paged: { page: Schema.Finite },
  Clicked: { page: Schema.Finite },
});

let pageChangeCalls: number[] = [];

const Pages = Html.component({
  name: "Pages",
  props: PagesProps,
  model: Schema.Struct({
    page: Schema.Finite,
    reports: Schema.Array(Schema.Finite),
    clicks: Schema.Array(Schema.Finite),
  }),
  message: PagesMessage,
}).make({
  init: ({ props }) => ({ page: props.page, reports: [], clicks: [] }),
  update: {
    Paged: ($, { page }) => $.evolve({ page, reports: (reports) => [...reports, page] }),
    Clicked: ($, { page }) => $.evolve({ clicks: (clicks) => [...clicks, page] }),
  },
  view: (h, model) => {
    const p = h.props;
    const pages = Pagination(h, {
      props: { page: model.page },
      label: p.label ?? undefined,
      onPageChange: ({ page }) => {
        pageChangeCalls.push(page);
        return page === p.declined ? undefined : PagesMessage.Paged({ page });
      },
      view: (pagination) =>
        pagination.root(p.ariaLabel === null ? h.nav : h.nav.attr("aria-label", p.ariaLabel)).children(
          pagination.content(h.ul).children(
            pagination.item(h.li).children(
              p.overrides
                ? pagination.previous({
                    element: h.a.attr("href", "#previous"),
                    text: "Back",
                    label: "Earlier page",
                  })
                : pagination.previous({ element: h.a.attr("href", "#previous") })
            ),
            [1, 2, 3].map((number) =>
              pagination.item(h.li.key(String(number))).children(
                pagination
                  .pageLink({
                    // The consumer's own click handler, beside `onPageChange`.
                    element: h.a
                      .attr("href", `#page-${String(number)}`)
                      .on("click", PagesMessage.Clicked({ page: number })),
                    page: number,
                  })
                  .children(String(number))
              )
            ),
            pagination
              .item(h.li)
              .children(pagination.ellipsis(h.span, { label: p.overrides ? "Hidden pages" : undefined })),
            pagination.item(h.li).children(
              p.overrides
                ? pagination.next({
                    element: h.a.attrs({ href: "#next", "aria-label": "Later page" }),
                    text: "Forward",
                  })
                : pagination.next({ element: h.a.attr("href", "#next") })
            )
          )
        ),
    });
    return h.div.children(
      p.provider === null ? pages : LocaleProvider(h, { props: { locale: p.provider }, view: () => pages }),
      h.output.attr("aria-label", "Reports").children(JSON.stringify(model.reports)),
      h.output.attr("aria-label", "Clicks").children(JSON.stringify(model.clicks))
    );
  },
});

const mount = (options: Partial<PagesOptions> = {}) => {
  pageChangeCalls = [];
  return mountEffect((container, key) =>
    BrowserHost.mount(Pages, { ...DEFAULTS, ...options }, container, { key })
  );
};

const named = (role: "link" | "navigation", name: string): HTMLElement => {
  const element = page.getByRole(role, { name, exact: true }).element();
  if (!(element instanceof HTMLElement)) throw new Error(`expected ${role} ${name}`);
  return element;
};

const reports = () => page.getByRole("status", { name: "Reports" });

describe("Pagination", () => {
  it("is a navigation landmark named Pagination with its links by name, and passes axe", async () => {
    const { host } = mount();
    await expect.element(page.getByRole("navigation", { name: "Pagination" })).toBeInTheDocument();
    const nav = named("navigation", "Pagination");
    expect(nav.getAttribute("data-slot")).toBe("pagination");
    expect(nav.getAttribute("role")).toBe("navigation");
    expect(named("link", "1").getAttribute("href")).toBe("#page-1");
    expect(named("link", "Go to previous page").getAttribute("data-slot")).toBe("pagination-previous");
    expect(named("link", "Go to next page").getAttribute("data-slot")).toBe("pagination-next");
    expect(named("link", "2").getAttribute("data-skeleton-part")).toBe("pagination-link");
    await assertNoAxeViolations(host);
  });

  it("lets the label win over the dictionary, and an aria-label over both", async () => {
    const labelled = mount({ label: "Pages" });
    await expect.element(page.getByRole("navigation", { name: "Pages", exact: true })).toBeInTheDocument();
    expect(page.getByRole("navigation", { name: "Pagination", exact: true }).query()).toBeNull();
    await labelled.stop();

    mount({ label: "Pages", ariaLabel: "Invoice pages" });
    await expect
      .element(page.getByRole("navigation", { name: "Invoice pages", exact: true }))
      .toBeInTheDocument();
    expect(page.getByRole("navigation", { name: "Pages", exact: true }).query()).toBeNull();
  });

  it.each(LOCALES)(
    "draws the landmark, Previous, Next and the ellipsis from the %s dictionary",
    async (locale) => {
      mount({ provider: locale });
      await expect
        .element(page.getByRole("navigation", { name: LANDMARK_COPY[locale], exact: true }))
        .toBeInTheDocument();
      expect(named("link", GO_TO_PREVIOUS_COPY[locale]).textContent).toContain(PREVIOUS_COPY[locale]);
      expect(named("link", GO_TO_NEXT_COPY[locale]).textContent).toContain(NEXT_COPY[locale]);
      expect(page.getByText(MORE_PAGES_COPY[locale], { exact: true }).element()).toBeTruthy();
    }
  );

  it("lets text, label and an aria-label win over the dictionary", async () => {
    mount({ provider: "nb-NO", overrides: true });
    await expect.element(page.getByRole("link", { name: "Earlier page", exact: true })).toBeInTheDocument();
    expect(named("link", "Earlier page").textContent).toContain("Back");
    expect(named("link", "Later page").textContent).toContain("Forward");
    expect(page.getByRole("link", { name: "Gå til forrige side", exact: true }).query()).toBeNull();
    expect(page.getByRole("link", { name: "Gå til neste side", exact: true }).query()).toBeNull();
    expect(page.getByText("Hidden pages", { exact: true }).element()).toBeTruthy();
    expect(page.getByText("Flere sider", { exact: true }).query()).toBeNull();
  });

  it("hides only the ellipsis icon and keeps its name in the accessibility tree", async () => {
    mount();
    await expect.element(page.getByText("More pages", { exact: true })).toBeInTheDocument();
    const ellipsis = page.getByText("More pages", { exact: true }).element().parentElement;
    if (!(ellipsis instanceof HTMLElement)) throw new Error("expected pagination ellipsis");
    expect(ellipsis.querySelector("svg")?.getAttribute("aria-hidden")).toBe("true");
    expect(ellipsis.getAttribute("aria-hidden")).toBeNull();
    expect(ellipsis.getAttribute("data-slot")).toBe("pagination-ellipsis");
  });

  it("draws the current page in the outline style apart from the ghost others", async () => {
    mount();
    await expect.element(page.getByRole("link", { name: "2" })).toBeInTheDocument();
    const active = named("link", "2");
    const inactive = named("link", "3");
    expect(active.getAttribute("aria-current")).toBe("page");
    expect(inactive.getAttribute("aria-current")).toBeNull();
    expect(getComputedStyle(active).borderTopColor).not.toBe(getComputedStyle(inactive).borderTopColor);
    expect(getComputedStyle(active).boxShadow).not.toBe(getComputedStyle(inactive).boxShadow);
  });

  it("sends the pressed link's page, and moves aria-current with the consumer's page", async () => {
    mount();
    await expect.element(page.getByRole("link", { name: "Go to next page" })).toBeInTheDocument();
    await userEvent.click(named("link", "Go to next page"));
    await expect.element(reports()).toHaveTextContent("[3]");
    await expect.poll(() => named("link", "3").getAttribute("aria-current")).toBe("page");
    expect(named("link", "2").getAttribute("aria-current")).toBeNull();
    await userEvent.click(named("link", "1"));
    await expect.element(reports()).toHaveTextContent("[3,1]");
    await userEvent.click(named("link", "Go to previous page"));
    await expect.element(reports()).toHaveTextContent("[3,1,0]");
    // The press sent a message, so the browser did not follow the link.
    expect(location.hash).toBe("");
  });

  it("runs a click handler on the link beside onPageChange, once each per press", async () => {
    mount();
    await expect.element(page.getByRole("link", { name: "3" })).toBeInTheDocument();
    await userEvent.click(named("link", "3"));
    await expect.element(reports()).toHaveTextContent("[3]");
    await expect.element(page.getByRole("status", { name: "Clicks" })).toHaveTextContent("[3]");
    expect(location.hash).toBe("");
  });

  it("cancels the navigation of a press onPageChange takes, and leaves one it declines to the browser", async () => {
    mount({ declined: 1 });
    await expect.element(page.getByRole("link", { name: "3" })).toBeInTheDocument();
    // Runs after the host's handler, records whether it canceled the press, and keeps the test page.
    const canceled: boolean[] = [];
    const record = (event: Event): void => {
      canceled.push(event.defaultPrevented);
      event.preventDefault();
    };
    window.addEventListener("click", record);
    try {
      await userEvent.click(named("link", "3"));
      await expect.element(reports()).toHaveTextContent("[3]");
      await userEvent.click(named("link", "1"));
      await expect.element(page.getByRole("status", { name: "Clicks" })).toHaveTextContent("[3,1]");
    } finally {
      window.removeEventListener("click", record);
    }
    expect(canceled).toEqual([true, false]);
    expect(pageChangeCalls).toEqual([3, 1]);
    await expect.element(reports()).toHaveTextContent("[3]");
  });

  it("sends the message onPageChange returned for each of two presses made before a redraw", async () => {
    mount();
    await expect.element(page.getByRole("link", { name: "3" })).toBeInTheDocument();
    // Both clicks land before the host draws again, so the second runs against the first's links.
    named("link", "3").click();
    named("link", "1").click();
    await expect.element(reports()).toHaveTextContent("[3,1]");
    expect(pageChangeCalls).toEqual([3, 1]);
  });

  it("leaves a press with a modifier key to the browser", async () => {
    mount();
    await expect.element(page.getByRole("link", { name: "3" })).toBeInTheDocument();
    const link = named("link", "3");
    link.addEventListener("click", (event) => event.preventDefault(), { once: true });
    await userEvent.click(link, { modifiers: ["Shift"] });
    await expect.element(reports()).toHaveTextContent("[]");
  });

  it("moves focus between the links with the arrow keys, the kit's NavigationLinks keys", async () => {
    mount();
    await expect.element(page.getByRole("link", { name: "1" })).toBeInTheDocument();
    named("link", "1").focus();
    await userEvent.keyboard("{ArrowRight}");
    expect(document.activeElement).toBe(named("link", "2"));
    await userEvent.keyboard("{ArrowLeft}{ArrowLeft}");
    expect(document.activeElement).toBe(named("link", "Go to previous page"));
  });
});
