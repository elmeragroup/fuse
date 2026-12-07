import * as Schema from "effect/Schema";
import * as BrowserHost from "effect/ui/html/BrowserHost";
import * as Html from "effect/ui/html/Html";
import { describe, expect, it } from "vitest";
import { page } from "vitest/browser";

import { SUPPORTED_LOCALES } from "@elmeragroup/fuse-core/intl/supported-locale";

import { Dialog } from "../src/dialog";
import { LocaleProvider } from "../src/locale-provider";
import type { SupportedLocale } from "../src/locale-provider";
import { mountEffect } from "./mount";

// Unit under test: how a dialog's close button resolves its locale, through the keyed reader under
// `LocaleProvider`. Oracle: the `overlay.close` row of each locale, written out here.
const CLOSE = {
  "en-US": "Close",
  "fi-FI": "Sulje",
  "nb-NO": "Lukk",
  "sv-SE": "Stäng",
} as const satisfies Readonly<Record<SupportedLocale, string>>;

/** One open dialog, its close button named however its options and providers say. */
const openDialog = <Msg>(
  h: Html.H<Msg>,
  title: string,
  locale: SupportedLocale | undefined,
  closeLabel: string | undefined
) =>
  Dialog(h, {
    key: title,
    props: { open: true },
    onEmit: { RequestedOpen: () => undefined, RequestedClose: () => undefined, Settled: () => undefined },
    locale,
    view: (dialog) => h.div.children(dialog.content({ closeLabel }, dialog.title(h.h2).children(title))),
  });

const Page = Html.component({
  name: "LocalePage",
  props: Schema.Struct({
    outer: Schema.Literals(SUPPORTED_LOCALES),
    inner: Schema.Literals(SUPPORTED_LOCALES),
  }),
  model: Schema.Struct({}),
  message: Schema.Never,
}).make({
  init: () => ({}),
  update: ($) => $.model,
  view: (h) =>
    h.div.children(
      openDialog(h, "No provider", undefined, undefined),
      LocaleProvider(h, {
        props: { locale: h.props.outer },
        view: () =>
          h.div.children(
            // Two localized leaves in one view, so each reader needs its key.
            openDialog(h, "Inherited", undefined, undefined),
            openDialog(h, "Inherited too", undefined, undefined),
            openDialog(h, "Locale option", "fi-FI", undefined),
            openDialog(h, "Explicit", "fi-FI", "Avslutt"),
            LocaleProvider(h, {
              props: { locale: h.props.inner },
              view: () => openDialog(h, "Nested", undefined, undefined),
            })
          ),
      })
    ),
});

/** A provider with the given time zone, its fallback and its content each a line of text. */
const ZonedPage = Html.component({
  name: "ZonedPage",
  props: Schema.Struct({ timeZone: Schema.String }),
  model: Schema.Struct({}),
  message: Schema.Never,
}).make({
  init: () => ({}),
  update: ($) => $.model,
  view: (h) =>
    LocaleProvider(h, {
      props: { locale: "nb-NO", timeZone: h.props.timeZone },
      fallback: () => h.p.children("fallback"),
      view: () => h.p.children("inside"),
    }),
});

/** The close button's name in the dialog titled `title`. */
function closeName(title: string): string | null {
  const dialog = page.getByRole("dialog", { name: title }).element();
  return dialog.querySelector('[data-slot="dialog-close"][aria-label]')?.getAttribute("aria-label") ?? null;
}

describe("LocaleProvider", () => {
  it.each([
    ["nb-NO", "sv-SE"],
    ["sv-SE", "en-US"],
  ] as const)(
    "names close buttons in %s, the nested provider's %s inside it, and lets options win",
    async (outer, inner) => {
      mountEffect((container, key) => BrowserHost.mount(Page, { outer, inner }, container, { key }));
      await expect.element(page.getByRole("dialog", { name: "Nested" })).toBeInTheDocument();
      expect(closeName("No provider")).toBe(CLOSE["en-US"]);
      expect(closeName("Inherited")).toBe(CLOSE[outer]);
      expect(closeName("Inherited too")).toBe(CLOSE[outer]);
      expect(closeName("Locale option")).toBe(CLOSE["fi-FI"]);
      expect(closeName("Explicit")).toBe("Avslutt");
      expect(closeName("Nested")).toBe(CLOSE[inner]);
    }
  );

  // Oracle: React Fuse's provider throws a RangeError for a name that is not an IANA zone and
  // accepts a valid one; here the failure draws the provider's fallback in place of its content.
  it.each([
    ["Europe/Oslo", "inside"],
    ["Europe/Olso", "fallback"],
  ] as const)("takes the time zone %s and draws %s", async (timeZone, drawn) => {
    const { host } = mountEffect((container, key) =>
      BrowserHost.mount(ZonedPage, { timeZone }, container, { key })
    );
    await expect.poll(() => host.textContent).toBe(drawn);
  });
});
