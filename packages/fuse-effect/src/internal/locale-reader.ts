import * as Schema from "effect/Schema";
import * as Html from "effect/ui/html/Html";

import type { SupportedLocale } from "@elmeragroup/fuse-core/intl/supported-locale";

import { LocaleProvider } from "../locale-provider";

/** The locale a component resolves its strings in when neither an option nor a provider names one. */
export const DEFAULT_LOCALE: SupportedLocale = "en-US";

/**
 * Makes the reader of the nearest `LocaleProvider` above it for one component family, such as
 * Combobox, or for one part, such as a dialog's close button. The closure gets `locale`, `timeZone`
 * and `today`, the provider's, or `undefined` with none above, and `id`, which gives an id unique to
 * the reader's place in the view.
 *
 * Effect UI fails a view that draws two children at one path, and a path is the child's component
 * name and key. A reader shared by two families would put an unkeyed Combobox and an unkeyed
 * Autocomplete at one path, so each family makes its own, named after it, once at module scope.
 * The `fuse/reader-family` lint rule holds each call to that. Give two instances of one family in a
 * view each their own `key`.
 *
 * @param family - The family's name, in PascalCase, starting with its module's name.
 * @returns The family's reader component.
 */
export const makeLocaleReader = <const Family extends string>(family: Family) =>
  Html.component({
    name: `Fuse${family}LocaleReader`,
    model: Schema.Struct({}),
    message: Schema.Never,
    reads: { provider: { provider: LocaleProvider, optional: true } },
  }).make({
    init: () => ({}),
    update: ($) => $.model,
    parts: (p) => ({
      /**
       * An id unique to this reader's place in the view, the same on every render, for a part the
       * kit would otherwise number by call.
       */
      id: (name: string) => p.id(name),
      locale: p.reads.provider?.locale,
      timeZone: p.reads.provider?.timeZone,
      today: p.reads.provider?.today,
    }),
  });

/** A reader `makeLocaleReader` made, for a shared part that draws its caller's. */
export type LocaleReader = ReturnType<typeof makeLocaleReader<string>>;
