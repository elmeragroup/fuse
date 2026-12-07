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
 * - React Fuse's provider also takes a `timeZone` for date formatting. None of the components here
 *   formats a date, so it takes none yet.
 * - A component reads the nearest provider above it at any depth, as React context does, so a
 *   provider around one region overrides the outer one there.
 */
import * as Schema from "effect/Schema";
import * as Html from "effect/ui/html/Html";

import { SUPPORTED_LOCALES } from "@elmeragroup/fuse-core/intl/supported-locale";
import type { SupportedLocale } from "@elmeragroup/fuse-core/intl/supported-locale";

export type { SupportedLocale } from "@elmeragroup/fuse-core/intl/supported-locale";

/** A locale with built-in translations in Fuse, as a Schema. */
export const SupportedLocaleSchema: Schema.Codec<SupportedLocale> = Schema.Literals(SUPPORTED_LOCALES);

/** Props for `LocaleProvider`: the locale the components inside resolve their strings in. */
export const LocaleProviderProps = Schema.Struct({ locale: SupportedLocaleSchema });

/** The props of a `LocaleProvider`. */
export type LocaleProviderProps = typeof LocaleProviderProps.Type;

/**
 * A headless provider of the locale. Call it with the consumer's `h`, the `props`, and a `view`
 * closure that returns the content. The closure gets `locale`.
 */
export const LocaleProvider = Html.component({
  name: "FuseLocaleProvider",
  props: LocaleProviderProps,
  model: Schema.Struct({}),
  message: Schema.Never,
  shares: {
    value: ({ props }) => ({ locale: props.locale }),
    schema: Schema.Struct({ locale: SupportedLocaleSchema }),
  },
}).make({
  init: () => ({}),
  update: ($) => $.model,
  parts: (p) => ({ locale: p.props.locale }),
});
