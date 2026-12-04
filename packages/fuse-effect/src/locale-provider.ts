/**
 * Fuse's `LocaleProvider` for Effect UI: it shares a supported locale with the Fuse components in
 * its `view`, which resolve their built-in strings in it.
 *
 * **Compatibility with React Fuse**
 *
 * - React Fuse's provider wraps children; this one is a headless component with no element, as the
 *   kit's `DirectionProvider` is. Its `view` closure returns the content.
 * - React Fuse's components throw without a provider. These fall back to `en-US`, the locale whose
 *   dictionaries are Fuse's default copy.
 * - `timeZone`, as in React Fuse, is the IANA zone the calendars read today's date in. Without it,
 *   they read it in the runtime's zone. A name that is not an IANA zone fails the provider with a
 *   `RangeError`, as React Fuse's provider throws one. Effect UI logs the failure and draws the
 *   provider's `fallback` in place of its content, or nothing without one.
 * - Today: the provider reads today's date in its zone once it mounts, and again at each midnight
 *   there and each time the page becomes visible, and shares it with the calendars and pickers
 *   inside, so one left open overnight moves its today marking, as React Fuse's calendars do. A
 *   calendar reads it when the consumer passes no `today`, and before the provider's first read,
 *   as in a server render, reads the clock as it draws. The provider is the source: a calendar
 *   with no provider above it reads the clock in the runtime's zone each time it draws, and does
 *   not move on its own at midnight. The next day starts when the zone's clock reaches its first
 *   instant, so a clock change at the end of a day neither skips nor repeats one. When `timeZone`
 *   changes, the provider shares no today until it has read the clock in the new zone, and the
 *   calendars read the clock there themselves.
 * - A component reads the nearest provider above it at any depth, as React context does, so a
 *   provider around one region overrides the outer one there.
 */
import * as Clock from "effect/Clock";
import * as DateTime from "effect/DateTime";
import * as Effect from "effect/Effect";
import * as Schema from "effect/Schema";
import * as Stream from "effect/Stream";
import type * as Types from "effect/Types";
import * as Html from "effect/ui/html/Html";
import * as HtmlSubscription from "effect/ui/html/HtmlSubscription";
import * as Subscription from "effect/ui/Subscription";
import * as UiSchema from "effect/ui/UiSchema";

import { SUPPORTED_LOCALES } from "@elmeragroup/fuse-core/intl/supported-locale";
import type { SupportedLocale } from "@elmeragroup/fuse-core/intl/supported-locale";

export type { SupportedLocale } from "@elmeragroup/fuse-core/intl/supported-locale";

/** A locale with built-in translations in Fuse, as a Schema. */
export const SupportedLocaleSchema: Schema.Codec<SupportedLocale> = Schema.Literals(SUPPORTED_LOCALES);

/**
 * Props for `LocaleProvider`: the locale the components inside resolve their strings in, and the
 * IANA time zone, such as `"Europe/Oslo"`, they read today's date in. Pass the zone of the market
 * the data describes, not the viewer's, so a server and a browser in different zones mark the same
 * day as today.
 */
export const LocaleProviderProps = Schema.Struct({
  locale: SupportedLocaleSchema,
  timeZone: Schema.optional(Schema.String),
});

/** The props of a `LocaleProvider`. */
export type LocaleProviderProps = typeof LocaleProviderProps.Type;

/** What a provider shares with the components inside it. */
const Shared = Schema.Struct({
  locale: SupportedLocaleSchema,
  timeZone: Schema.optional(Schema.String),
  today: Schema.optional(Schema.DateTimeUtc),
});

/** Today as the provider read it: the midnight-UTC day the kit takes, and the zone it was read in. */
const Reading = Schema.Struct({ today: Schema.DateTimeUtc, zone: Schema.String });

/** The provider's model: its last reading of today, once it has read the clock. */
const Model = Schema.Struct({
  reading: Schema.NullOr(Reading),
  /** How often the page has become visible again, which restarts the clock's read. */
  wakes: Schema.Finite,
});

const Message = UiSchema.TaggedEnum({
  ReadToday: { reading: Reading },
  ChangedVisibility: { visible: Schema.Boolean },
});

/** The runtime's zone, which today is read in without a `timeZone`. */
const runtimeZone = (): string => new Intl.DateTimeFormat().resolvedOptions().timeZone;

/**
 * The provider's shared value. `Intl` throws a `RangeError` for a name that is not an IANA zone,
 * and accepts a missing one. Today is shared only while it was read in the zone the props name, so
 * a zone that changes is never paired with the old zone's day: until the clock's read in the new
 * zone lands, the calendars read the clock themselves.
 *
 * @param props - The provider's props.
 * @param reading - Today and its zone, once the provider has read them.
 * @returns The locale, the time zone and today.
 */
const shared = (props: LocaleProviderProps, reading: typeof Reading.Type | null): typeof Shared.Type => {
  Intl.DateTimeFormat("en-US", { timeZone: props.timeZone });
  const value: Types.Mutable<typeof Shared.Type> = { locale: props.locale };
  if (props.timeZone !== undefined) value.timeZone = props.timeZone;
  if (reading?.zone === (props.timeZone ?? runtimeZone())) value.today = reading.today;
  return value;
};

/**
 * Today's date in a zone at an instant, and the milliseconds until the next day starts there. The
 * next day is the civil date after today, and its start is resolved in the zone, so a day that a
 * clock change shortens, lengthens or starts after its midnight ends when it ends there.
 *
 * @param millis - The instant, in epoch milliseconds.
 * @param zone - An IANA time zone.
 * @returns Today, and the wait until tomorrow.
 */
const dayAt = (millis: number, zone: string) => {
  const today = DateTime.removeTime(DateTime.makeZonedUnsafe(millis, { timeZone: zone }));
  const tomorrow = DateTime.makeZonedUnsafe(DateTime.toDateUtc(DateTime.add(today, { days: 1 })), {
    timeZone: zone,
    adjustForTimeZone: true,
  });
  return { today, wait: DateTime.toEpochMillis(tomorrow) - millis };
};

/**
 * Today in a zone from Effect's clock: read at once, then again after each midnight there. Each
 * wake reads the clock again rather than adding a day, so a late timer still names the right day.
 *
 * @param zone - An IANA time zone.
 * @returns The stream of todays.
 */
const todays = (zone: string) =>
  Stream.unfold(0, (wait: number) =>
    Effect.gen(function* () {
      if (wait > 0) yield* Effect.sleep(wait);
      const read = dayAt(yield* Clock.currentTimeMillis, zone);
      return [{ today: read.today, zone }, Math.max(1, read.wait)] as const;
    })
  );

/**
 * A headless provider of the locale, the time zone and today. Call it with the consumer's `h`, the
 * `props`, and a `view` closure that returns the content. The closure gets `locale`, `timeZone`
 * and `today`, which is absent until the provider has read the clock. Today is not restored from
 * history, since a restored one would be stale.
 */
export const LocaleProvider = Html.component({
  name: "FuseLocaleProvider",
  props: LocaleProviderProps,
  model: Model,
  message: Message,
  restore: false,
  shares: { value: ({ props, model }) => shared(props, model.reading), schema: Shared },
}).make({
  init: () => ({ reading: null, wakes: 0 }),
  update: {
    ReadToday: ($, { reading }) =>
      $.model.reading !== null &&
      $.model.reading.zone === reading.zone &&
      DateTime.Equivalence($.model.reading.today, reading.today)
        ? $.model
        : $.evolve({ reading }),
    ChangedVisibility: ($, { visible }) => (visible ? $.evolve({ wakes: (wakes) => wakes + 1 }) : $.model),
  },
  subscriptions: ({ props, model }) => [
    Subscription.make("today", [props.timeZone ?? runtimeZone(), model.wakes], ([zone]) =>
      Stream.map(todays(zone), (reading) => Message.ReadToday({ reading }))
    ),
    HtmlSubscription.onVisibility((visible) => Message.ChangedVisibility({ visible })),
  ],
  parts: (p, model) => shared(p.props, model.reading),
});
