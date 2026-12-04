import * as Schema from "effect/Schema";
import * as Html from "effect/ui/html/Html";

import type { SupportedLocale } from "@elmeragroup/fuse-core/intl/supported-locale";

import { LocaleProvider } from "../locale-provider";

/** The locale a component resolves its strings in when neither an option nor a provider names one. */
export const DEFAULT_LOCALE: SupportedLocale = "en-US";

/**
 * Reads the nearest `LocaleProvider` above it, for a localized leaf such as a dialog's close
 * button. Give each instance a `key`: two leaves in one view are then two distinct children. The
 * closure gets `locale`, `timeZone` and `today`, the provider's, or `undefined` with none above.
 */
export const LocaleReader = Html.component({
  name: "FuseLocaleReader",
  model: Schema.Struct({}),
  message: Schema.Never,
  reads: { provider: { owner: LocaleProvider, optional: true } },
}).make({
  init: () => ({}),
  update: ($) => $.model,
  parts: (p) => ({
    locale: p.reads.provider?.locale,
    timeZone: p.reads.provider?.timeZone,
    today: p.reads.provider?.today,
  }),
});
