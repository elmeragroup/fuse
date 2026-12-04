import * as DateTime from "effect/DateTime";
import * as Schema from "effect/Schema";
import * as BrowserHost from "effect/ui/html/BrowserHost";
import * as Html from "effect/ui/html/Html";
import * as UiSchema from "effect/ui/UiSchema";
import { afterEach, describe, expect, it, vi } from "vitest";
import { page, userEvent } from "vitest/browser";

import { SUPPORTED_LOCALES } from "@elmeragroup/fuse-core/intl/supported-locale";

import { pollFrames } from "../../fuse/test/animation-frames.ts";
import { Dialog } from "../src/dialog";
import { LocaleProvider } from "../src/locale-provider";
import type { SupportedLocale } from "../src/locale-provider";
import { localeReadersView } from "./locale-readers-view";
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

/** Each zone and today a provider's content received, in order. */
const received: Array<string> = [];

/**
 * A provider whose zone a press on "Switch" changes from `from` to `to`, its content recording each
 * zone and today it receives.
 */
const SwitchingZonePage = Html.component({
  name: "SwitchingZonePage",
  props: Schema.Struct({ from: Schema.String, to: Schema.String }),
  model: Schema.Struct({ switched: Schema.Boolean }),
  message: UiSchema.TaggedEnum({ Switched: {} }),
}).make({
  init: () => ({ switched: false }),
  update: ($) => $.evolve({ switched: true }),
  view: (h, model) =>
    LocaleProvider(h, {
      props: { locale: "en-US", timeZone: model.switched ? h.props.to : h.props.from },
      view: ({ timeZone, today }) => {
        const entry = `${timeZone ?? "none"} ${today === undefined ? "unread" : DateTime.formatIsoDateUtc(today)}`;
        if (received.at(-1) !== entry) received.push(entry);
        return h.div.children(
          h.button
            .attr("type", "button")
            .on("click", { _tag: "Switched" } as const)
            .children("Switch"),
          h.p.children(entry)
        );
      },
    }),
});

/** One unkeyed instance of every family that reads the provider, all in the provider's one view. */
const FamiliesPage = Html.component({
  name: "LocaleFamiliesPage",
  model: Schema.Struct({}),
  message: Schema.Never,
}).make({
  init: () => ({}),
  update: ($) => $.model,
  view: (h) =>
    LocaleProvider(h, {
      props: { locale: "nb-NO" },
      view: () => h.div.children(...localeReadersView(h)),
    }),
});

/** The families `localeReadersView` draws, each in a `<section>` named after it. */
const FAMILIES = [
  "ActionBar",
  "AlertDialog",
  "Autocomplete",
  "Breadcrumb",
  "Calendar",
  "CheckboxItem",
  "Combobox",
  "Command",
  "CommandDialog",
  "DateField",
  "DatePicker",
  "DateRangePicker",
  "Dialog",
  "Item",
  "Loader",
  "Meter",
  "NumberField",
  "Pagination",
  "PhoneNumberField",
  "PopoverInfoButton",
  "RangeCalendar",
  "SearchField",
  "SelectionItem",
  "Sidebar",
  "SkeletonReveal",
  "Slider",
  "TimeField",
  "TimelineList",
  "Toast",
] as const;

afterEach(() => {
  vi.useRealTimers();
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

  // Effect UI fails a view that draws two children at one path, so a reader two families shared
  // left this page empty. Oracle: each family draws its own markup, and the provider's nb-NO
  // strings, the `loader.loading`, `popoverInfoButton.moreInformation` and `sidebar.toggle` rows,
  // name the leaves that read it.
  it("draws every family that reads the provider side by side in one view, unkeyed", async () => {
    const { host } = mountEffect((container, key) => BrowserHost.mount(FamiliesPage, {}, container, { key }));
    await expect.poll(() => host.querySelector('[data-family="Loader"]')?.textContent).toBe("Laster");
    const drawn = [...host.querySelectorAll("section[data-family]")]
      .filter((section) => section.childElementCount > 0)
      .map((section) => section.getAttribute("data-family"));
    expect(drawn).toEqual(FAMILIES);
    await expect.element(page.getByRole("button", { name: "Mer informasjon" })).toBeInTheDocument();
    await expect
      .element(page.getByRole("button", { name: "Vis eller skjul sidepanelet" }))
      .toBeInTheDocument();
  });

  // Oracle: the clock read in each zone. 23:30 UTC on June 15, 2030 is June 16 in Kiritimati
  // (UTC+14) and June 15 in Los Angeles (UTC-7), so Los Angeles paired with June 16 is a day the
  // provider never read there.
  it("never shares a new zone with the old zone's today", async () => {
    vi.setSystemTime(new Date("2030-06-15T23:30:00Z"));
    received.length = 0;
    mountEffect((container, key) =>
      BrowserHost.mount(
        SwitchingZonePage,
        { from: "Pacific/Kiritimati", to: "America/Los_Angeles" },
        container,
        { key }
      )
    );
    await pollFrames(() => received.at(-1), "Pacific/Kiritimati 2030-06-16");

    await userEvent.click(page.getByRole("button", { name: "Switch" }));

    await pollFrames(() => received.at(-1), "America/Los_Angeles 2030-06-15");
    expect(received.filter((entry) => entry.startsWith("America/Los_Angeles"))).not.toContain(
      "America/Los_Angeles 2030-06-16"
    );
  });

  // Oracle: Nuuk's civil dates. America/Nuuk moves its clocks from 23:00 to 24:00 on March 28,
  // 2026, so that day has no 23:30, and a day added to 23:30 on March 27 lands past March 28's
  // start. 01:30 UTC on March 28 is 23:30 on March 27 there, and 02:00 UTC is March 28's midnight.
  it("moves today at midnight before a clock change that skips the day's last hour", async () => {
    vi.useFakeTimers({ toFake: ["Date", "setTimeout", "clearTimeout"] });
    vi.setSystemTime(new Date("2026-03-28T01:30:00Z"));
    received.length = 0;
    mountEffect((container, key) =>
      BrowserHost.mount(SwitchingZonePage, { from: "America/Nuuk", to: "America/Nuuk" }, container, { key })
    );
    await pollFrames(() => received.at(-1), "America/Nuuk 2026-03-27");

    await vi.advanceTimersByTimeAsync(31 * 60_000);

    await pollFrames(() => received.at(-1), "America/Nuuk 2026-03-28");
  });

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
